import { describe, it } from 'vitest'
import { startApi } from './helpers/api.ts'

// Opt-in: EQUALCHAT_BENCH=1 npm test (add EQUALCHAT_TEST_PG=... to try Postgres). Prints how long story polls take.
describe.skipIf(!process.env.EQUALCHAT_BENCH)('poll cost', () => {
  it('300 polls while 4000 other accounts exist', async () => {
    const api = await startApi()
    const a = await api.signup('benchhost')
    const b = await api.signup('benchpal')
    const db = api.readDb()
    for (let i = 0; i < Number(process.env.BENCH_USERS ?? 4000); i++) db.users[`fake${i}`] = { id: `fake${i}`, name: `Fake ${i}`, mode: 'standard', salt: 'x'.repeat(32), hash: 'y'.repeat(128), contacts: [], createdAt: 0, prefs: { pad: 'z'.repeat(300) } }
    api.writeDb(db)
    const code = (await api.call('POST', '/story/rooms', { session: a, body: {} })).body.room.code
    await api.call('POST', `/story/rooms/${code}/join`, { session: b })
    const v = (await api.call('GET', `/story/rooms/${code}`, { session: a })).body.room.v
    const n = 300
    const t = performance.now()
    await Promise.all(Array.from({ length: n }, (_, i) => api.call('GET', `/story/rooms/${code}?since=${v}`, { session: i % 2 ? a : b })))
    const ms = performance.now() - t
    console.log(`BENCH ${process.env.EQUALCHAT_TEST_PG ? 'postgres' : 'file'}: ${n} polls, ${ms.toFixed(0)} ms total, ${(ms / n).toFixed(2)} ms each, record ${(JSON.stringify(db).length / 1e6).toFixed(1)} MB`)
    await api.close()
  }, 120000)
})
