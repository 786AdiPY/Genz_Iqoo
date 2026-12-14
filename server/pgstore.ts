/** Postgres: versioned migrations, the legacy single-record store (with a read cache) and a transaction helper for tables. */
import pg from 'pg'

export interface PgStore {
  pool: pg.Pool
  /** The legacy record. With `known` set, an unchanged version returns { unchanged: true } without sending the data. */
  get(known?: number): Promise<{ value: string | null; version: number; unchanged?: boolean }>
  set(value: string): Promise<void>
  /** Runs `fn` holding a database-wide lock (legacy record changes, one at a time across processes). */
  locked<T>(fn: () => Promise<T>): Promise<T>
  /** One transaction on one connection. */
  tx<T>(fn: (c: pg.PoolClient) => Promise<T>): Promise<T>
}

const MIGRATIONS: { id: number; sql: string }[] = [
  {
    id: 1,
    sql: `
      CREATE SEQUENCE equalchat_version;
      CREATE TABLE IF NOT EXISTS equalchat_kv (
        key text PRIMARY KEY,
        value text NOT NULL,
        version bigint NOT NULL DEFAULT nextval('equalchat_version'),
        updated_at timestamptz NOT NULL DEFAULT now()
      );`,
  },
  {
    id: 2,
    sql: `
      CREATE TABLE game_rooms (
        code text PRIMARY KEY,
        host_id text NOT NULL,
        game_type text NOT NULL DEFAULT 'story',
        mode text NOT NULL,
        status text NOT NULL CHECK (status IN ('lobby','playing','done')),
        starter text NOT NULL DEFAULT '',
        current_user_id text,
        end_votes text[] NOT NULL DEFAULT '{}',
        v integer NOT NULL DEFAULT 1,
        final_original text,
        final_story text,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX game_rooms_created_idx ON game_rooms (created_at);
      CREATE TABLE game_participants (
        room_code text NOT NULL REFERENCES game_rooms(code) ON DELETE CASCADE,
        user_id text NOT NULL,
        input_preference text NOT NULL DEFAULT 'type',
        output_preferences text[] NOT NULL DEFAULT '{}',
        turn_order integer NOT NULL,
        left_at timestamptz,
        PRIMARY KEY (room_code, user_id)
      );
      CREATE TABLE story_contributions (
        room_code text NOT NULL REFERENCES game_rooms(code) ON DELETE CASCADE,
        turn_number integer NOT NULL,
        user_id text NOT NULL,
        content text NOT NULL,
        input_type text NOT NULL,
        skipped boolean NOT NULL DEFAULT false,
        created_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (room_code, turn_number)
      );
      CREATE TABLE stories (
        id text PRIMARY KEY,
        room_code text NOT NULL,
        mode text NOT NULL,
        title text NOT NULL,
        original_story text NOT NULL,
        final_story text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE story_players (
        story_id text NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
        user_id text NOT NULL,
        name text NOT NULL,
        PRIMARY KEY (story_id, user_id)
      );
      CREATE INDEX story_players_user_idx ON story_players (user_id);
      CREATE TABLE story_parts (
        story_id text NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
        n integer NOT NULL,
        name text NOT NULL,
        content text NOT NULL,
        input_type text NOT NULL,
        PRIMARY KEY (story_id, n)
      );`,
  },
]

const stores = new Map<string, PgStore>()
const LOCK_ID = 727274
const MIGRATE_LOCK = 727275
const ROW = 'db'

async function migrate(pool: pg.Pool) {
  const c = await pool.connect()
  try {
    await c.query('SELECT pg_advisory_lock($1)', [MIGRATE_LOCK])
    await c.query('CREATE TABLE IF NOT EXISTS schema_migrations (id integer PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())')
    const done = new Set((await c.query('SELECT id FROM schema_migrations')).rows.map((r) => r.id as number))
    for (const m of MIGRATIONS) {
      if (done.has(m.id)) continue
      await c.query('BEGIN')
      try {
        // Version 0.x databases already have equalchat_kv without a version column: add it.
        if (m.id === 1) {
          const had = await c.query("SELECT to_regclass('equalchat_kv') AS t")
          if (had.rows[0].t) {
            await c.query("CREATE SEQUENCE IF NOT EXISTS equalchat_version; ALTER TABLE equalchat_kv ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT nextval('equalchat_version')")
            await c.query('INSERT INTO schema_migrations (id) VALUES ($1)', [m.id])
            await c.query('COMMIT')
            continue
          }
        }
        await c.query(m.sql)
        await c.query('INSERT INTO schema_migrations (id) VALUES ($1)', [m.id])
        await c.query('COMMIT')
      } catch (e) {
        await c.query('ROLLBACK')
        throw e
      }
    }
  } finally {
    await c.query('SELECT pg_advisory_unlock($1)', [MIGRATE_LOCK]).catch(() => {})
    c.release()
  }
}

export function connectPg(url: string): PgStore {
  const known = stores.get(url)
  if (known) return known
  const pool = new pg.Pool({ connectionString: url, max: 10 })
  const ready = migrate(pool)
  const store: PgStore = {
    pool,
    async get(have) {
      await ready
      if (have !== undefined) {
        const v = await pool.query('SELECT version FROM equalchat_kv WHERE key = $1', [ROW])
        if (v.rows[0] && Number(v.rows[0].version) === have) return { value: null, version: have, unchanged: true }
      }
      const r = await pool.query('SELECT value, version FROM equalchat_kv WHERE key = $1', [ROW])
      return r.rows[0] ? { value: r.rows[0].value as string, version: Number(r.rows[0].version) } : { value: null, version: 0 }
    },
    async set(value) {
      await ready
      await pool.query(
        "INSERT INTO equalchat_kv (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = $2, version = nextval('equalchat_version'), updated_at = now()",
        [ROW, value],
      )
    },
    async locked(fn) {
      await ready
      const c = await pool.connect()
      try {
        await c.query('SELECT pg_advisory_lock($1)', [LOCK_ID])
        try {
          return await fn()
        } finally {
          await c.query('SELECT pg_advisory_unlock($1)', [LOCK_ID])
        }
      } finally {
        c.release()
      }
    },
    async tx(fn) {
      await ready
      const c = await pool.connect()
      try {
        await c.query('BEGIN')
        const out = await fn(c)
        await c.query('COMMIT')
        return out
      } catch (e) {
        await c.query('ROLLBACK').catch(() => {})
        throw e
      } finally {
        c.release()
      }
    },
  }
  stores.set(url, store)
  return store
}
