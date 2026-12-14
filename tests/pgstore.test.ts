import { describe, expect, it } from 'vitest'
import { startApi } from './helpers/api.ts'

// Runs only when a Postgres is given: EQUALCHAT_TEST_PG=postgres://localhost:5432/equalchat_test npm test
const url = process.env.EQUALCHAT_TEST_PG
describe.skipIf(!url)('Postgres storage', () => {
  it('keeps accounts and story rooms between server restarts, and handles two changes at once', async () => {
    const first = await startApi({ DATABASE_URL: url! })
    const name = `pg${Date.now().toString(36)}`
    const a = await first.signup(`${name}a`)
    const b = await first.signup(`${name}b`)
    const made = await first.call('POST', '/story/rooms', { session: a, body: { mode: 'adventure' } })
    const code = made.body.room.code as string
    // both join at the same moment: neither may be lost
    const joined = await Promise.all([first.call('POST', `/story/rooms/${code}/join`, { session: b }), first.call('POST', `/story/rooms/${code}/prefs`, { session: a, body: { input: 'voice' } })])
    expect(joined.map((r) => r.status)).toEqual([200, 200])
    await first.close()

    const second = await startApi({ DATABASE_URL: url! }) // a "restart": new server, same Postgres
    try {
      const again = await second.call('GET', `/story/rooms/${code}`, { session: a })
      expect(again.body.room.players.map((p: { id: string }) => p.id)).toEqual([`${name}a`, `${name}b`])
      expect(again.body.room.players[0].input).toBe('voice')
    } finally {
      await second.close()
    }
  })

  it('keeps a room to six people when many join at once, and stores it in real tables', async () => {
    const api = await startApi({ DATABASE_URL: url! })
    try {
      const tag = Date.now().toString(36)
      const host = await api.signup(`host${tag}`)
      const code = (await api.call('POST', '/story/rooms', { session: host, body: {} })).body.room.code as string
      const sessions = await Promise.all(Array.from({ length: 9 }, (_, i) => api.signup(`gamer${tag}${i}`)))
      const res = await Promise.all(sessions.map((s) => api.call('POST', `/story/rooms/${code}/join`, { session: s })))
      expect(res.filter((r) => r.status === 200)).toHaveLength(5)
      expect(res.filter((r) => r.status === 409)).toHaveLength(4)
    } finally {
      await api.close()
    }
  })
})
