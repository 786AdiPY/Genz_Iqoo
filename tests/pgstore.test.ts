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
})
