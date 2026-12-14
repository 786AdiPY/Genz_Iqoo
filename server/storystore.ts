/** Where Equal Story rooms live: Postgres tables (row locks, indexed reads), or the legacy single record. */
import type pg from 'pg'
import * as story from './story.ts'
import type { PgStore } from './pgstore.ts'

/** All accounts (read-only, cached). Fetched before a transaction opens, never inside one, so a busy pool can't deadlock. */
type Names = () => Promise<story.StoryDb['users']>

export interface StoryStore {
  /** Cheap poll check: the room's version and whether this user is in it. Null if there is no such room. */
  peek(code: string, user: string): Promise<{ v: number; member: boolean } | null>
  read<T>(code: string, fn: (db: story.StoryDb, r: story.StoryRoom) => T): Promise<T>
  create(host: string, mode: unknown): Promise<story.StoryRoom & { _view: ReturnType<typeof story.view> }>
  act<T>(code: string, fn: (db: story.StoryDb, r: story.StoryRoom) => T): Promise<T>
  shelf(user: string): Promise<story.SavedStory[]>
}

/** The legacy store: rooms inside the single database record. */
export function blobStories(deps: { load: () => Promise<story.StoryDb>; mutate: <T>(fn: (d: story.StoryDb) => T | Promise<T>) => Promise<T> }): StoryStore {
  return {
    async peek(code, user) {
      const r = (await deps.load()).games?.[story.normCode(code)]
      return r ? { v: r.v, member: r.players.some((p) => p.id === user && !p.left) } : null
    },
    async read(code, fn) {
      const d = await deps.load()
      return fn(d, story.getRoom(d, code))
    },
    create: (host, mode) => deps.mutate((d) => { const r = story.createRoom(d, host, mode); return Object.assign(r, { _view: story.view(d, r, host) }) }),
    act: (code, fn) => deps.mutate((d) => fn(d, story.getRoom(d, code))),
    async shelf(user) {
      return story.shelf(await deps.load(), user)
    },
  }
}

const ms = (d: Date | null) => (d ? d.getTime() : 0)

/** Postgres: one transaction per change, the room row locked while it changes. */
export function pgStories(pgs: PgStore, names: Names): StoryStore {
  async function loadRoom(c: pg.Pool | pg.PoolClient, code: string, lock: boolean): Promise<story.StoryRoom | null> {
    const room = await c.query(`SELECT * FROM game_rooms WHERE code = $1${lock ? ' FOR UPDATE' : ''}`, [story.normCode(code)])
    const g = room.rows[0]
    if (!g) return null
    const [pl, parts] = await Promise.all([
      c.query('SELECT * FROM game_participants WHERE room_code = $1 ORDER BY turn_order', [g.code]),
      c.query('SELECT * FROM story_contributions WHERE room_code = $1 ORDER BY turn_number', [g.code]),
    ])
    return {
      code: g.code, host: g.host_id, mode: g.mode, status: g.status, starter: g.starter, current: g.current_user_id ?? '', v: g.v,
      endVotes: g.end_votes, createdAt: ms(g.created_at),
      players: pl.rows.map((p) => ({ id: p.user_id, input: p.input_preference, output: p.output_preferences, ...(p.left_at ? { left: true } : {}) })),
      contributions: parts.rows.map((p) => ({ n: p.turn_number, user: p.user_id, text: p.content, input: p.input_type, ...(p.skipped ? { skipped: true } : {}), time: ms(p.created_at) })),
      ...(g.final_story ? { final: { original: g.final_original, final: g.final_story } } : {}),
    }
  }

  async function saveRoom(c: pg.PoolClient, r: story.StoryRoom) {
    await c.query(
      'UPDATE game_rooms SET host_id=$2, mode=$3, status=$4, starter=$5, current_user_id=$6, end_votes=$7, v=$8, final_original=$9, final_story=$10 WHERE code=$1',
      [r.code, r.host, r.mode, r.status, r.starter, r.current || null, r.endVotes, r.v, r.final?.original ?? null, r.final?.final ?? null],
    )
    for (const [i, p] of r.players.entries()) {
      await c.query(
        `INSERT INTO game_participants (room_code, user_id, input_preference, output_preferences, turn_order, left_at) VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (room_code, user_id) DO UPDATE SET input_preference=$3, output_preferences=$4, turn_order=$5, left_at=$6`,
        [r.code, p.id, p.input, p.output, i, p.left ? new Date() : null],
      )
    }
    await c.query('DELETE FROM story_contributions WHERE room_code = $1 AND turn_number > $2', [r.code, r.contributions.length])
    for (const p of r.contributions) {
      await c.query(
        `INSERT INTO story_contributions (room_code, turn_number, user_id, content, input_type, skipped, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7)
         ON CONFLICT (room_code, turn_number) DO UPDATE SET user_id=$3, content=$4, input_type=$5, skipped=$6`,
        [r.code, p.n, p.user, p.text, p.input, !!p.skipped, new Date(p.time)],
      )
    }
  }

  async function saveStories(c: pg.PoolClient, list: story.SavedStory[]) {
    for (const s of list) {
      await c.query('INSERT INTO stories (id, room_code, mode, title, original_story, final_story, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7)', [s.id, s.room, s.mode, s.title, s.original, s.final, new Date(s.createdAt)])
      for (const p of s.players) await c.query('INSERT INTO story_players (story_id, user_id, name) VALUES ($1,$2,$3)', [s.id, p.id, p.name])
      for (const [i, p] of s.contributions.entries()) await c.query('INSERT INTO story_parts (story_id, n, name, content, input_type) VALUES ($1,$2,$3,$4,$5)', [s.id, i + 1, p.name, p.text, p.input])
    }
  }

  /** A StoryDb holding just this room, with the names of the people in it. */
  function shim(r: story.StoryRoom, users: story.StoryDb['users']): story.StoryDb {
    return { games: { [r.code]: r }, stories: [], users }
  }

  return {
    async peek(code, user) {
      const r = await pgs.pool.query(
        'SELECT g.v, EXISTS (SELECT 1 FROM game_participants p WHERE p.room_code = g.code AND p.user_id = $2 AND p.left_at IS NULL) AS member FROM game_rooms g WHERE g.code = $1',
        [story.normCode(code), user],
      )
      return r.rows[0] ? { v: r.rows[0].v, member: r.rows[0].member } : null
    },
    async read(code, fn) {
      const r = await loadRoom(pgs.pool, code, false)
      if (!r) throw new story.StoryError(404, 'This story room was not found. Check the code.')
      return fn(shim(r, await names()), r)
    },
    async create(host, mode) {
      await pgs.pool.query("DELETE FROM game_rooms WHERE created_at < now() - interval '48 hours'")
      for (let tries = 0; tries < 8; tries++) {
        const db: story.StoryDb = { games: {}, users: await names() }
        const r = story.createRoom(db, host, mode)
        const made = await pgs.tx(async (c) => {
          const ins = await c.query(
            'INSERT INTO game_rooms (code, host_id, mode, status, starter, current_user_id, v, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING RETURNING code',
            [r.code, r.host, r.mode, r.status, r.starter, r.current, r.v, new Date(r.createdAt)],
          )
          if (!ins.rowCount) return false
          await saveRoom(c, r)
          return true
        })
        if (made) return Object.assign(r, { _view: story.view(db, r, host) })
      }
      throw new story.StoryError(503, 'Could not make a room code. Try again.')
    },
    async act(code, fn) {
      const users = await names()
      return pgs.tx(async (c) => {
        const r = await loadRoom(c, code, true)
        if (!r) throw new story.StoryError(404, 'This story room was not found. Check the code.')
        const db = shim(r, users)
        const out = fn(db, r)
        await saveRoom(c, r)
        await saveStories(c, db.stories ?? [])
        return out
      })
    },
    async shelf(user) {
      const s = await pgs.pool.query('SELECT s.* FROM stories s WHERE s.id IN (SELECT story_id FROM story_players WHERE user_id = $1) ORDER BY s.created_at DESC LIMIT 100', [user])
      if (!s.rowCount) return []
      const ids = s.rows.map((x) => x.id as string)
      const [pl, parts] = await Promise.all([
        pgs.pool.query('SELECT story_id, user_id, name FROM story_players WHERE story_id = ANY($1)', [ids]),
        pgs.pool.query('SELECT story_id, n, name, content, input_type FROM story_parts WHERE story_id = ANY($1) ORDER BY n', [ids]),
      ])
      return s.rows.map((x) => ({
        id: x.id, room: x.room_code, mode: x.mode, title: x.title, original: x.original_story, final: x.final_story, createdAt: ms(x.created_at),
        players: pl.rows.filter((p) => p.story_id === x.id).map((p) => ({ id: p.user_id, name: p.name })),
        contributions: parts.rows.filter((p) => p.story_id === x.id).map((p) => ({ name: p.name, text: p.content, input: p.input_type })),
      }))
    },
  }
}
