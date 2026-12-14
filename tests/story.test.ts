import { describe, expect, it } from 'vitest'
import { assemble, cleanText } from '../server/story.ts'
import { startApi, type TestApi } from './helpers/api.ts'

const room = (api: TestApi, session: string, code: string, action: string, body: object = {}) => api.call('POST', `/story/rooms/${code}/${action}`, { session, body })

async function threePlayers() {
  const api = await startApi()
  const [a, b, c] = [await api.signup('priya', 'deaf'), await api.signup('arjun', 'blind'), await api.signup('meera', 'speech')]
  const made = await api.call('POST', '/story/rooms', { session: a, body: { mode: 'funny' } })
  const code = made.body.room.code as string
  await room(api, b, code, 'join')
  await room(api, c, code, 'join')
  return { api, a, b, c, code }
}

describe('story text', () => {
  it('joins the starter and parts into one sentence', () => {
    const t = assemble({ mode: 'funny', starter: 'One day, a monkey', contributions: [
      { n: 1, user: 'a', text: 'stole a spaceship', input: 'signed', time: 0 },
      { n: 2, user: 'b', text: '', input: 'typed', skipped: true, time: 0 },
      { n: 3, user: 'c', text: 'to visit Mars', input: 'tapped', time: 0 },
    ] })
    expect(t).toBe('One day, a monkey stole a spaceship to visit Mars!')
  })
  it('cleans, limits and filters contributions', () => {
    expect(cleanText('  a   monkey \n')).toBe('a monkey')
    expect(cleanText('x'.repeat(500))).toHaveLength(200)
    expect(() => cleanText('   ')).toThrow()
    expect(() => cleanText('what the fuck')).toThrow(/kind/)
  })
})

describe('Equal Story rooms', () => {
  it('needs a login and two players to start', async () => {
    const api = await startApi()
    try {
      expect((await api.call('POST', '/story/rooms', { body: {} })).status).toBe(401)
      const a = await api.signup('priya')
      const code = (await api.call('POST', '/story/rooms', { session: a, body: {} })).body.room.code
      expect((await room(api, a, code, 'start')).status).toBe(400)
      expect((await api.call('GET', '/story/rooms/ZZZZZZ', { session: a })).status).toBe(404)
    } finally { await api.close() }
  })

  it('plays a full game: three ways of contributing, turns in order, saved to the shelf', async () => {
    const { api, a, b, c, code } = await threePlayers()
    try {
      // the host starts; the first turn is the host's
      const started = await room(api, a, code, 'start')
      expect(started.status).toBe(200)
      expect(started.body.room.status).toBe('playing')
      expect(started.body.room.current).toBe('priya')
      expect(started.body.room.starter.length).toBeGreaterThan(5)

      // not your turn
      expect((await room(api, b, code, 'contribute', { text: 'too early' })).status).toBe(409)
      expect((await room(api, a, code, 'contribute', { text: 'a monkey', input: 'signed' })).status).toBe(200)
      expect((await room(api, b, code, 'contribute', { text: 'stole a spaceship', input: 'spoken' })).body.room.current).toBe('meera')
      // Meera skips with no penalty, so it comes back to Priya
      expect((await room(api, c, code, 'skip')).body.room.current).toBe('priya')
      // Priya takes her part back and says it again
      expect((await room(api, a, code, 'undo')).status).toBe(409) // Meera's skip came after, so it can't be undone
      const t3 = await room(api, a, code, 'contribute', { text: 'to visit Mars', input: 'tapped' })
      expect(t3.body.room.contributions.map((x: { text: string }) => x.text)).toEqual(['a monkey', 'stole a spaceship', '', 'to visit Mars'])

      // everyone agrees to finish
      expect((await room(api, a, code, 'vote-end')).body.room.status).toBe('playing')
      await room(api, b, code, 'vote-end')
      const done = await room(api, c, code, 'vote-end')
      expect(done.body.room.status).toBe('done')
      expect(done.body.room.final.original).toMatch(/a monkey stole a spaceship to visit Mars/)

      // every player finds it on their shelf, and it can't be changed any more
      for (const s of [a, b, c]) {
        const shelf = await api.call('GET', '/story/shelf', { session: s })
        expect(shelf.body.stories).toHaveLength(1)
        expect(shelf.body.stories[0].contributions.map((x: { input: string }) => x.input)).toEqual(['signed', 'spoken', 'tapped'])
      }
      expect((await room(api, a, code, 'contribute', { text: 'late' })).status).toBe(409)
    } finally { await api.close() }
  })

  it('lets the author take back their last part before anyone adds', async () => {
    const { api, a, b, code } = await threePlayers()
    try {
      await room(api, a, code, 'start')
      await room(api, a, code, 'contribute', { text: 'a mnkey' })
      expect((await room(api, b, code, 'undo')).status).toBe(409) // not his part
      const r = await room(api, a, code, 'undo')
      expect(r.status).toBe(200)
      expect(r.body.room.current).toBe('priya')
      expect(r.body.room.contributions).toHaveLength(0)
    } finally { await api.close() }
  })

  it('keeps the story moving when someone leaves, and passes the host on', async () => {
    const { api, a, b, c, code } = await threePlayers()
    try {
      await room(api, a, code, 'start')
      const left = await room(api, a, code, 'leave')
      expect(left.status).toBe(200)
      // Priya (host, current) left: Arjun is next, and becomes host
      const view = await api.call('GET', `/story/rooms/${code}`, { session: b })
      expect(view.body.room.current).toBe('arjun')
      expect(view.body.room.host).toBe('arjun')
      expect((await api.call('GET', `/story/rooms/${code}`, { session: a })).body.room.member).toBe(false)
      void c
    } finally { await api.close() }
  })

  it('shows outsiders only a preview, limits the room to six, and tells pollers nothing changed', async () => {
    const api = await startApi()
    try {
      const host = await api.signup('host1')
      const code = (await api.call('POST', '/story/rooms', { session: host, body: {} })).body.room.code
      const outsider = await api.signup('outsider')
      const peek = await api.call('GET', `/story/rooms/${code}`, { session: outsider })
      expect(peek.body.room).toMatchObject({ member: false, joinable: true, count: 1 })
      expect(peek.body.room.players).toBeUndefined()
      for (let i = 0; i < 5; i++) expect((await room(api, await api.signup(`player${i}`), code, 'join')).status).toBe(200)
      expect((await room(api, outsider, code, 'join')).status).toBe(409)
      const v = (await api.call('GET', `/story/rooms/${code}`, { session: host })).body.room.v
      expect((await api.call('GET', `/story/rooms/${code}?since=${v}`, { session: host })).body).toEqual({ unchanged: true })
    } finally { await api.close() }
  })

  it('stores each person\'s way of contributing and how they want to receive the story', async () => {
    const { api, a, code } = await threePlayers()
    try {
      const r = await room(api, a, code, 'prefs', { input: 'sign', output: ['captions', 'large-text', 'nonsense'] })
      const me = r.body.room.players.find((p: { id: string }) => p.id === 'priya')
      expect(me).toMatchObject({ input: 'sign', output: ['captions', 'large-text'] })
    } finally { await api.close() }
  })

  it('can report a part (it reaches the admin reports)', async () => {
    const { api, a, b, code } = await threePlayers()
    try {
      await room(api, a, code, 'start')
      await room(api, a, code, 'contribute', { text: 'a monkey' })
      expect((await room(api, b, code, 'report', { n: 1, reason: 'unkind' })).status).toBe(200)
      expect((await room(api, a, code, 'report', { n: 1 })).status).toBe(400) // not your own
      expect(api.readDb().reports[0]).toMatchObject({ from: 'arjun', about: 'priya' })
    } finally { await api.close() }
  })
})
