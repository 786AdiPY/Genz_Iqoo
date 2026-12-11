import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSarvam, SarvamError } from '../server/sarvam.ts'
import { startApi } from './helpers/api.ts'

const realFetch = globalThis.fetch
type Seen = { url: string; body?: unknown; headers: Record<string, string> }

/** Pretends to be Sarvam. Anything else (the local test server) goes to the real fetch. */
function fakeSarvam(handler: (path: string, body: any) => Response) {
  const seen: Seen[] = []
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (!String(url).startsWith('https://api.sarvam.ai')) return realFetch(url, init)
    const path = String(url).replace('https://api.sarvam.ai', '')
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body
    seen.push({ url: path, body, headers: init?.headers as Record<string, string> })
    return handler(path, body)
  })
  return seen
}
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } })

afterEach(() => vi.unstubAllGlobals())

describe('Sarvam client', () => {
  it('has no key: says so instead of calling out', async () => {
    const s = createSarvam({})
    expect(s.configured).toBe(false)
    await expect(s.translate('hi', 'en', 'ta')).rejects.toMatchObject({ kind: 'no-key' })
  })

  it('picks Mayura for English pairs and Sarvam-Translate for Indian-to-Indian', async () => {
    const seen = fakeSarvam(() => json({ translated_text: 'x' }))
    const s = createSarvam({ SARVAM_AI_API_KEY: 'k' })
    await s.translate('hello', 'en', 'ta')
    await s.translate('வணக்கம்', 'ta', 'hi')
    expect(seen.map((r) => (r.body as { model: string }).model)).toEqual(['mayura:v1', 'sarvam-translate:v1'])
    expect(seen[0].headers['api-subscription-key']).toBe('k')
    expect((seen[1].body as { source_language_code: string; target_language_code: string }).source_language_code).toBe('ta-IN')
    expect((seen[1].body as { target_language_code: string }).target_language_code).toBe('hi-IN')
  })

  it('does not call Sarvam when the language is the same, and rejects languages it cannot do', async () => {
    const seen = fakeSarvam(() => json({}))
    const s = createSarvam({ SARVAM_AI_API_KEY: 'k' })
    expect(await s.translate('hello', 'en', 'en')).toBe('hello')
    await expect(s.translate('hello', 'en', 'xx')).rejects.toMatchObject({ kind: 'bad-language' })
    expect(seen).toHaveLength(0)
  })

  it('turns "No credits" into a quota error and speech into audio', async () => {
    fakeSarvam((path) => (path === '/text-to-speech' ? json({ audios: ['QUJD'] }) : json({ error: { message: 'No credits available.', code: 'insufficient_quota_error' } }, 403)))
    const s = createSarvam({ SARVAM_AI_API_KEY: 'k' })
    await expect(s.translate('hi', 'en', 'ta')).rejects.toBeInstanceOf(SarvamError)
    await expect(s.translate('hi', 'en', 'ta')).rejects.toMatchObject({ kind: 'quota', status: 503 })
    expect(await s.speak('Hello', 'en')).toEqual({ audio: 'QUJD', mime: 'audio/wav' })
  })
})

describe('Equal Room voice API', () => {
  it('needs a login', async () => {
    const api = await startApi({ SARVAM_AI_API_KEY: 'k' })
    try {
      expect((await api.call('POST', '/voice/speak', { body: { text: 'hi', lang: 'en' } })).status).toBe(401)
    } finally {
      await api.close()
    }
  })

  it('relays one message to each person in their own language, with audio only for who asks', async () => {
    fakeSarvam((path, body) => {
      if (path === '/translate') return json({ translated_text: `[${body.target_language_code}] ${body.input}` })
      if (path === '/text-to-speech') return json({ audios: ['QUJD'] })
      return json({})
    })
    const api = await startApi({ SARVAM_AI_API_KEY: 'k' })
    try {
      const me = await api.signup('priya', 'deaf')
      const r = await api.call('POST', '/voice/relay', {
        session: me,
        body: { text: 'வணக்கம்', from: 'ta', targets: [{ id: 'arjun', lang: 'en', audio: true }, { id: 'meera', lang: 'hi' }, { id: 'kiran', lang: 'ta', audio: true }] },
      })
      expect(r.status).toBe(200)
      const [arjun, meera, kiran] = r.body.results
      expect(arjun).toMatchObject({ id: 'arjun', lang: 'en', text: '[en-IN] வணக்கம்', via: 'sarvam', audio: 'QUJD' })
      expect(meera).toMatchObject({ lang: 'hi', text: '[hi-IN] வணக்கம்' })
      expect(meera.audio).toBeUndefined()
      expect(kiran).toMatchObject({ lang: 'ta', text: 'வணக்கம்', via: 'same', audio: 'QUJD' })
    } finally {
      await api.close()
    }
  })

  it('falls back to the normal translator and the device voice when Sarvam has no credits', async () => {
    fakeSarvam((path) => (path === '/translate' || path === '/text-to-speech' ? json({ error: { message: 'No credits available.', code: 'insufficient_quota_error' } }, 403) : json({})))
    const api = await startApi({ SARVAM_AI_API_KEY: 'k' })
    try {
      const me = await api.signup('arjun', 'blind')
      const r = await api.call('POST', '/voice/relay', { session: me, body: { text: 'hello', from: 'en', targets: [{ id: 'a', lang: 'hi', audio: true }] } })
      expect(r.status).toBe(200)
      expect(r.body.results[0].audioFallback).toBe('device')
      expect(r.body.results[0].audio).toBeUndefined()
      const s = await api.call('POST', '/voice/speak', { session: me, body: { text: 'hello', lang: 'en' } })
      expect(s.status).toBe(503)
      expect(s.body).toMatchObject({ kind: 'quota', fallback: 'device' })
    } finally {
      await api.close()
    }
  })

  it('reports whether Sarvam is set up, and rejects empty relays', async () => {
    const api = await startApi({})
    try {
      const me = await api.signup('meera', 'speech')
      expect((await api.call('GET', '/voice/status', { session: me })).body).toEqual({ sarvam: false })
      expect((await api.call('POST', '/voice/relay', { session: me, body: { text: '', targets: [] } })).status).toBe(400)
    } finally {
      await api.close()
    }
  })
})
