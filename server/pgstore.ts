/** Postgres storage: the whole database object is one row, like the file and Redis stores. */
import pg from 'pg'

export interface PgStore {
  get(): Promise<string | null>
  set(value: string): Promise<void>
  /** Runs `fn` while holding a database-wide lock, so only one change happens at a time (across processes too). */
  locked<T>(fn: () => Promise<T>): Promise<T>
}

const stores = new Map<string, PgStore>()
const LOCK_ID = 727274
const ROW = 'db'

export function connectPg(url: string): PgStore {
  const known = stores.get(url)
  if (known) return known
  const pool = new pg.Pool({ connectionString: url, max: 5 })
  const ready = pool.query('CREATE TABLE IF NOT EXISTS equalchat_kv (key text PRIMARY KEY, value text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())')
  const store: PgStore = {
    async get() {
      await ready
      const r = await pool.query('SELECT value FROM equalchat_kv WHERE key = $1', [ROW])
      return (r.rows[0]?.value as string | undefined) ?? null
    },
    async set(value) {
      await ready
      await pool.query('INSERT INTO equalchat_kv (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = now()', [ROW, value])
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
  }
  stores.set(url, store)
  return store
}
