/**
 * Sarvam AI client for Equal Room: speech to text (Saaras), translation (Mayura / Sarvam-Translate) and
 * text to speech (Bulbul). It runs on the server only: the API key never goes to the web app or the Android app.
 * Every call can fail (no key, no credits, no network); callers fall back to the device's own voice and the
 * existing translator, so a conversation never stops because Sarvam is unavailable.
 */
const BASE = 'https://api.sarvam.ai'

/** Equal Chat language codes -> Sarvam codes. Tamil, Hindi and English first; the rest Sarvam also supports. */
export const SARVAM_LANG: Record<string, string> = {
  en: 'en-IN', hi: 'hi-IN', ta: 'ta-IN', te: 'te-IN', kn: 'kn-IN', ml: 'ml-IN', bn: 'bn-IN', mr: 'mr-IN', gu: 'gu-IN', pa: 'pa-IN', od: 'od-IN',
}
const code = (l: string) => SARVAM_LANG[l.split('-')[0].toLowerCase()]

export class SarvamError extends Error {
  status: number
  kind: 'no-key' | 'quota' | 'bad-language' | 'upstream'
  constructor(message: string, status: number, kind: 'no-key' | 'quota' | 'bad-language' | 'upstream') {
    super(message)
    this.status = status
    this.kind = kind
  }
}

type Fetch = typeof fetch
export interface Sarvam {
  configured: boolean
  transcribe(audio: Uint8Array, mime: string, lang?: string): Promise<{ text: string; lang: string }>
  translate(text: string, from: string, to: string): Promise<string>
  speak(text: string, lang: string): Promise<{ audio: string; mime: string }>
}

export function createSarvam(env: Record<string, string | undefined>, doFetch: Fetch = fetch): Sarvam {
  const key = env.SARVAM_AI_API_KEY
  const sttModel = env.SARVAM_STT_MODEL || 'saaras:v3'
  const ttsModel = env.SARVAM_TTS_MODEL || 'bulbul:v3'
  const speaker = env.SARVAM_TTS_SPEAKER || 'shubh'

  async function call(path: string, init: RequestInit): Promise<Record<string, unknown>> {
    if (!key) throw new SarvamError('Sarvam is not set up on this server.', 503, 'no-key')
    let r: Response
    try {
      r = await doFetch(BASE + path, { ...init, headers: { ...(init.headers as Record<string, string>), 'api-subscription-key': key }, signal: AbortSignal.timeout(15_000) })
    } catch {
      throw new SarvamError('Could not reach Sarvam.', 502, 'upstream')
    }
    const j = (await r.json().catch(() => ({}))) as { error?: { message?: string; code?: string } } & Record<string, unknown>
    if (!r.ok) {
      const quota = r.status === 429 || j.error?.code === 'insufficient_quota_error'
      throw new SarvamError(j.error?.message ?? `Sarvam error ${r.status}`, quota ? 503 : 502, quota ? 'quota' : 'upstream')
    }
    return j
  }

  return {
    configured: !!key,

    async transcribe(audio, mime, lang) {
      const form = new FormData()
      form.append('file', new Blob([audio as unknown as ArrayBuffer], { type: mime || 'audio/wav' }), mime.includes('webm') ? 'clip.webm' : mime.includes('ogg') ? 'clip.ogg' : 'clip.wav')
      form.append('model', sttModel)
      const lc = lang ? code(lang) : undefined
      if (lang && !lc) throw new SarvamError(`Language "${lang}" is not supported for speech.`, 400, 'bad-language')
      if (lc) form.append('language_code', lc)
      const j = await call('/speech-to-text', { method: 'POST', body: form })
      return { text: String(j.transcript ?? '').trim(), lang: String(j.language_code ?? lc ?? '').split('-')[0] }
    },

    async translate(text, from, to) {
      const [s, t] = [code(from), code(to)]
      if (!s || !t) throw new SarvamError(`Cannot translate ${from} to ${to}.`, 400, 'bad-language')
      if (s === t) return text
      // Mayura handles English <-> Indian language pairs; Sarvam-Translate covers Indian <-> Indian.
      const model = s === 'en-IN' || t === 'en-IN' ? 'mayura:v1' : 'sarvam-translate:v1'
      const j = await call('/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: text, source_language_code: s, target_language_code: t, model, ...(model === 'mayura:v1' ? { mode: 'formal' } : {}) }),
      })
      return String(j.translated_text ?? '')
    },

    async speak(text, lang) {
      const lc = code(lang)
      if (!lc) throw new SarvamError(`Language "${lang}" is not supported for speech.`, 400, 'bad-language')
      const j = await call('/text-to-speech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text.slice(0, 1000), target_language_code: lc, model: ttsModel, speaker }),
      })
      const audio = (j.audios as string[] | undefined)?.[0]
      if (!audio) throw new SarvamError('Sarvam sent no audio.', 502, 'upstream')
      return { audio, mime: 'audio/wav' }
    },
  }
}
