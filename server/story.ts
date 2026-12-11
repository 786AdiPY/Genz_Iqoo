/** Equal Story engine: rooms, turns and saved stories. Pure functions over the database object. */
import { randomBytes } from 'node:crypto'

export type StoryMode = 'funny' | 'adventure' | 'friendship' | 'random'
export type InputKind = 'typed' | 'spoken' | 'signed' | 'tapped' | 'quick'
export const MODES: StoryMode[] = ['funny', 'adventure', 'friendship', 'random']
const INPUTS: InputKind[] = ['typed', 'spoken', 'signed', 'tapped', 'quick']
export const MIN_PLAYERS = 2
export const MAX_PLAYERS = 6
const MAX_TEXT = 200

export interface StoryPlayer {
  id: string
  /** How they like to contribute: type, voice, sign, pictures. */
  input: string
  /** Accommodations for receiving the story (any mix): narration, large-text, captions, simple, braille, switch. */
  output: string[]
  left?: boolean
}
export interface Contribution {
  n: number
  user: string
  text: string
  input: InputKind
  skipped?: boolean
  time: number
}
export interface StoryRoom {
  code: string
  host: string
  mode: StoryMode
  status: 'lobby' | 'playing' | 'done'
  starter: string
  players: StoryPlayer[]
  /** User id whose turn it is. */
  current: string
  contributions: Contribution[]
  /** Players who agreed to finish. */
  endVotes: string[]
  /** Bumps on every change, so clients only download what is new. */
  v: number
  createdAt: number
  final?: { original: string; final: string }
}
export interface SavedStory {
  id: string
  room: string
  mode: StoryMode
  title: string
  original: string
  final: string
  /** Who took part, with the way each contributed. */
  players: { id: string; name: string }[]
  contributions: { name: string; text: string; input: InputKind }[]
  createdAt: number
}
export interface StoryDb {
  games?: Record<string, StoryRoom>
  stories?: SavedStory[]
  users: Record<string, { id: string; name: string }>
}

export class StoryError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const STARTERS: Record<StoryMode, string[]> = {
  funny: ['One day, a penguin walked into a supermarket and', 'Nobody expected the grandmother to', 'The goat wearing sunglasses decided to'],
  adventure: ['The old map led the heroes to a cave where', 'At midnight, the bridge began to glow and', 'The ship sailed into a storm and'],
  friendship: ['Two neighbours who never spoke found a lost kitten and', 'On the first day at the new school,', 'When the lights went out, everyone in the building'],
  random: [],
}
STARTERS.random = [...STARTERS.funny, ...STARTERS.adventure, ...STARTERS.friendship]

const BLOCKED = /\b(fuck\w*|shit\w*|bitch\w*|asshole|bastard|cunt|slut|whore|nigg\w+|fag+ot|retard\w*|rape\w*|kill yourself)\b/i
/** A basic filter; the Report button covers the rest. */
export function cleanText(raw: unknown): string {
  const t = String(raw ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT)
  if (!t) throw new StoryError(400, 'Add a word or a few words first.')
  if (BLOCKED.test(t)) throw new StoryError(400, 'Please keep the story kind. Try different words.')
  return t
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const newCode = (taken: Record<string, unknown>) => {
  for (;;) {
    const b = randomBytes(6)
    const c = Array.from(b, (x) => CODE_CHARS[x % CODE_CHARS.length]).join('')
    if (!taken[c]) return c
  }
}
export const normCode = (v: unknown) => String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)

const active = (r: StoryRoom) => r.players.filter((p) => !p.left)
const touch = (r: StoryRoom) => void (r.v += 1)

export function getRoom(db: StoryDb, code: string): StoryRoom {
  const r = db.games?.[normCode(code)]
  if (!r) throw new StoryError(404, 'This story room was not found. Check the code.')
  return r
}
function playerOf(r: StoryRoom, id: string) {
  const p = r.players.find((x) => x.id === id && !x.left)
  if (!p) throw new StoryError(403, 'You are not in this story room.')
  return p
}

export function createRoom(db: StoryDb, host: string, mode: unknown, now = Date.now()): StoryRoom {
  db.games ??= {}
  for (const [k, g] of Object.entries(db.games)) if (now - g.createdAt > 48 * 3600_000) delete db.games[k]
  const m = MODES.includes(mode as StoryMode) ? (mode as StoryMode) : 'funny'
  const code = newCode(db.games)
  const r: StoryRoom = {
    code, host, mode: m, status: 'lobby', starter: '', players: [{ id: host, input: 'type', output: [] }],
    current: host, contributions: [], endVotes: [], v: 1, createdAt: now,
  }
  db.games[code] = r
  return r
}

export function join(db: StoryDb, code: string, user: string): StoryRoom {
  const r = getRoom(db, code)
  const had = r.players.find((p) => p.id === user)
  if (had && !had.left) return r
  if (r.status === 'done') throw new StoryError(409, 'This story is finished.')
  if (active(r).length >= MAX_PLAYERS) throw new StoryError(409, 'This room is full (6 people).')
  if (had) had.left = false
  else r.players.push({ id: user, input: 'type', output: [] })
  touch(r)
  return r
}

const OUTPUTS = ['narration', 'large-text', 'captions', 'simple', 'braille', 'switch']
export function setPrefs(r: StoryRoom, user: string, input: unknown, output: unknown) {
  const p = playerOf(r, user)
  if (typeof input === 'string' && ['type', 'voice', 'sign', 'pictures'].includes(input)) p.input = input
  if (Array.isArray(output)) p.output = output.map(String).filter((o) => OUTPUTS.includes(o))
  touch(r)
}

export function start(r: StoryRoom, user: string) {
  if (r.host !== user) throw new StoryError(403, 'Only the host can start.')
  if (r.status !== 'lobby') throw new StoryError(409, 'The story has already started.')
  if (active(r).length < MIN_PLAYERS) throw new StoryError(400, 'You need at least 2 people to start.')
  const pool = STARTERS[r.mode]
  r.starter = pool[randomBytes(1)[0] % pool.length]
  r.status = 'playing'
  r.current = active(r)[0].id
  touch(r)
}

/** The next player after `from`, in joining order, skipping anyone who left. */
function nextAfter(r: StoryRoom, from: string): string {
  const a = active(r)
  if (!a.length) return from
  const i = a.findIndex((p) => p.id === from)
  if (i >= 0) return a[(i + 1) % a.length].id
  // `from` left: take the first player who joined after them
  const order = r.players.map((p) => p.id)
  const at = order.indexOf(from)
  for (let k = 1; k <= order.length; k++) {
    const id = order[(at + k) % order.length]
    if (a.some((p) => p.id === id)) return id
  }
  return a[0].id
}

function playing(r: StoryRoom) {
  if (r.status !== 'playing') throw new StoryError(409, r.status === 'lobby' ? 'The story has not started yet.' : 'This story is finished.')
}

export function contribute(r: StoryRoom, user: string, text: unknown, input: unknown, now = Date.now()) {
  playing(r)
  playerOf(r, user)
  if (r.current !== user) throw new StoryError(409, 'It is not your turn yet.')
  const t = cleanText(text)
  const kind = INPUTS.includes(input as InputKind) ? (input as InputKind) : 'typed'
  r.contributions.push({ n: r.contributions.length + 1, user, text: t, input: kind, time: now })
  r.endVotes = []
  r.current = nextAfter(r, user)
  touch(r)
}

/** Skip your own turn, with no penalty. The host can also skip for someone who has gone quiet. */
export function skip(r: StoryRoom, user: string, now = Date.now()) {
  playing(r)
  playerOf(r, user)
  if (r.current !== user && r.host !== user) throw new StoryError(403, 'Only the person whose turn it is, or the host, can skip.')
  r.contributions.push({ n: r.contributions.length + 1, user: r.current, text: '', input: 'typed', skipped: true, time: now })
  r.current = nextAfter(r, r.current)
  touch(r)
}

/** Take back your own last contribution, if nobody has added after it, to say it differently. */
export function undo(r: StoryRoom, user: string) {
  playing(r)
  playerOf(r, user)
  const last = r.contributions[r.contributions.length - 1]
  if (!last || last.user !== user || last.skipped) throw new StoryError(409, 'You can only take back your own latest part.')
  r.contributions.pop()
  r.current = user
  r.endVotes = []
  touch(r)
}

export function leave(r: StoryRoom, user: string) {
  const p = r.players.find((x) => x.id === user && !x.left)
  if (!p) return
  const wasCurrent = r.current === user
  const nextId = wasCurrent ? nextAfter(r, user) : r.current
  p.left = true
  r.endVotes = r.endVotes.filter((x) => x !== user)
  if (r.host === user) {
    const heir = active(r)[0]
    if (heir) r.host = heir.id
  }
  r.current = active(r).some((x) => x.id === nextId) ? nextId : (active(r)[0]?.id ?? user)
  touch(r)
}

const sentence = (parts: string[], mode: StoryMode) => {
  let t = parts.join(' ').replace(/\s+/g, ' ').trim()
  if (!t) return ''
  t = t[0].toUpperCase() + t.slice(1)
  return /[.!?…]$/.test(t) ? t : t + (mode === 'funny' ? '!' : '.')
}
/** The story exactly as people wrote it: the starter, then each part in order. */
export function assemble(r: Pick<StoryRoom, 'starter' | 'contributions' | 'mode'>): string {
  return sentence([r.starter, ...r.contributions.filter((c) => !c.skipped).map((c) => c.text)], r.mode)
}

function finish(db: StoryDb, r: StoryRoom, now = Date.now()): SavedStory {
  r.status = 'done'
  const original = assemble(r)
  r.final = { original, final: original }
  const name = (id: string) => db.users[id]?.name ?? id
  const first = r.contributions.find((c) => !c.skipped)
  const saved: SavedStory = {
    id: randomBytes(6).toString('hex'),
    room: r.code,
    mode: r.mode,
    title: (first ? `${r.starter} ${first.text}` : r.starter).slice(0, 48).replace(/\s+\S*$/, '') + '…',
    original,
    final: original,
    players: r.players.map((p) => ({ id: p.id, name: name(p.id) })),
    contributions: r.contributions.filter((c) => !c.skipped).map((c) => ({ name: name(c.user), text: c.text, input: c.input })),
    createdAt: now,
  }
  ;(db.stories ??= []).push(saved)
  touch(r)
  return saved
}

export function end(db: StoryDb, r: StoryRoom, user: string) {
  playing(r)
  if (r.host !== user) throw new StoryError(403, 'Only the host can end the story. Everyone else can vote to finish.')
  if (!r.contributions.some((c) => !c.skipped)) throw new StoryError(400, 'Add at least one part first.')
  return finish(db, r)
}

/** Everyone agreeing finishes the story. Voting again withdraws the vote. */
export function voteEnd(db: StoryDb, r: StoryRoom, user: string) {
  playing(r)
  playerOf(r, user)
  r.endVotes = r.endVotes.includes(user) ? r.endVotes.filter((x) => x !== user) : [...r.endVotes, user]
  touch(r)
  if (active(r).every((p) => r.endVotes.includes(p.id)) && r.contributions.some((c) => !c.skipped)) finish(db, r)
}

/** What a player may see. Non-members only get a small preview, to decide whether to join. */
export function view(db: StoryDb, r: StoryRoom, user: string) {
  const name = (id: string) => db.users[id]?.name ?? id
  const member = r.players.some((p) => p.id === user && !p.left)
  if (!member) {
    return { code: r.code, status: r.status, host: name(r.host), count: active(r).length, joinable: r.status !== 'done' && active(r).length < MAX_PLAYERS, member: false as const }
  }
  return {
    code: r.code,
    member: true as const,
    v: r.v,
    mode: r.mode,
    status: r.status,
    starter: r.starter,
    host: r.host,
    current: r.status === 'playing' ? r.current : null,
    players: r.players.map((p) => ({ id: p.id, name: name(p.id), input: p.input, output: p.output, left: !!p.left })),
    contributions: r.contributions.map((c) => ({ n: c.n, user: c.user, name: name(c.user), text: c.text, input: c.input, skipped: !!c.skipped })),
    endVotes: r.endVotes,
    final: r.final ?? null,
    story: assemble(r),
    max: MAX_PLAYERS,
    min: MIN_PLAYERS,
  }
}

export const shelf = (db: StoryDb, user: string) =>
  (db.stories ?? []).filter((s) => s.players.some((p) => p.id === user)).sort((a, b) => b.createdAt - a.createdAt).slice(0, 100)
