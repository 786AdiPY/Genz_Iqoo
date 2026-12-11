import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, BookOpen, Check, Copy, Flag, Grid2x2, Hand, Keyboard, LogOut, Mic, Share2, SkipForward, Undo2, Volume2 } from 'lucide-react'
import { useAuth, type Mode } from '../state'
import { announce, canListen, listenOnce, speak, type Listening } from '../speech'
import { apiBase } from '../apiBase'
import SignCamera from '../components/SignCamera'
import PhraseBoard from '../components/PhraseBoard'
import { QrCode } from '../components/PairModal'

type Way = 'type' | 'voice' | 'sign' | 'pictures'
type Kind = 'typed' | 'spoken' | 'signed' | 'tapped' | 'quick'
type StoryMode = 'funny' | 'adventure' | 'friendship' | 'random'
interface Player { id: string; name: string; input: string; output: string[]; left: boolean }
interface Part { n: number; user: string; name: string; text: string; input: Kind; skipped: boolean }
interface Room {
  member: true; code: string; v: number; mode: StoryMode; status: 'lobby' | 'playing' | 'done'; starter: string; host: string; current: string | null
  players: Player[]; contributions: Part[]; endVotes: string[]; final: { original: string; final: string } | null; story: string; max: number; min: number
}
interface Preview { member: false; code: string; status: string; host: string; count: number; joinable: boolean }
interface Saved { id: string; title: string; original: string; createdAt: number; players: { name: string }[] }

const MODES: Record<StoryMode, { label: string; blurb: string }> = {
  funny: { label: 'Funny', blurb: 'The more unexpected, the better.' },
  adventure: { label: 'Adventure', blurb: 'Heroes, monsters and twists.' },
  friendship: { label: 'Friendship', blurb: 'Kindness and teamwork.' },
  random: { label: 'Surprise me', blurb: 'Any starter, anything can happen.' },
}
const WAYS: Record<Way, { label: string; icon: typeof Mic }> = {
  type: { label: 'Type', icon: Keyboard },
  voice: { label: 'Voice', icon: Mic },
  sign: { label: 'Sign', icon: Hand },
  pictures: { label: 'Pictures', icon: Grid2x2 },
}
const FIRST: Record<Mode, Way> = { blind: 'voice', deaf: 'sign', speech: 'pictures', standard: 'type' }
const HOW: Record<Kind, string> = { typed: 'typed', spoken: 'spoken', signed: 'signed', tapped: 'tapped', quick: 'picked' }
const OUTPUTS: { id: string; label: string }[] = [
  { id: 'narration', label: 'Read the story aloud' },
  { id: 'large-text', label: 'Large text' },
  { id: 'captions', label: 'Show who is acting (text, no sound)' },
  { id: 'simple', label: 'Simple words' },
  { id: 'switch', label: 'Bigger buttons (switch access)' },
  { id: 'braille', label: 'Braille display: plain text only' },
]
const CARDS: { icon: string; text: string }[] = [
  { icon: '🐒', text: 'a monkey' }, { icon: '🐉', text: 'a friendly dragon' }, { icon: '👵', text: 'a clever grandmother' },
  { icon: '🚀', text: 'stole a spaceship' }, { icon: '🗺️', text: 'found a secret map' }, { icon: '🎂', text: 'baked a giant cake' },
  { icon: '🪐', text: 'to visit Mars' }, { icon: '🏝️', text: 'on a tiny island' }, { icon: '🥞', text: 'and opened a dosa restaurant' },
  { icon: '😂', text: 'and everyone laughed' }, { icon: '🤝', text: 'and they became friends' }, { icon: '🌈', text: 'and lived happily ever after' },
]
const origin = () => apiBase || location.origin

/** Room state from the server, refreshed every couple of seconds (only changes are sent back). */
function useRoom(code: string | undefined) {
  const { api } = useAuth()
  const [room, setRoom] = useState<Room | Preview | null>(null)
  const [error, setError] = useState('')
  const v = useRef(0)
  const apply = useCallback((r: Room | Preview) => {
    v.current = r.member ? r.v : 0
    setRoom(r)
  }, [])
  useEffect(() => {
    if (!code) return
    let alive = true
    let timer: ReturnType<typeof setTimeout>
    const tick = async () => {
      try {
        const r = await api<{ room?: Room | Preview; unchanged?: boolean }>(`/story/rooms/${code}?since=${v.current}`)
        if (alive && r.room) apply(r.room)
        if (alive) setError('')
      } catch (e) {
        if (alive) setError((e as Error).message)
      }
      if (alive) timer = setTimeout(tick, document.hidden ? 6000 : 2000)
    }
    void tick()
    return () => { alive = false; clearTimeout(timer) }
  }, [api, code, apply])
  const act = useCallback(async (action: string, body: object = {}) => {
    const r = await api<{ room: Room | Preview }>(`/story/rooms/${code}/${action}`, { method: 'POST', body })
    apply(r.room)
    return r.room
  }, [api, code, apply])
  return { room, error, act }
}

export default function Story() {
  const { code } = useParams()
  return code ? <StoryRoom code={code.toUpperCase()} /> : <StoryHome />
}

function Header({ title, sub, back }: { title: string; sub?: string; back: () => void }) {
  return (
    <header className="topbar">
      <button className="icon-btn back-btn" style={{ display: 'grid' }} aria-label="Back" onClick={back}><ArrowLeft size={20} aria-hidden="true" /></button>
      <div className="topbar-title"><h1 className="topbar-name">{title}</h1>{sub && <span>{sub}</span>}</div>
    </header>
  )
}

function StoryHome() {
  const { api } = useAuth()
  const nav = useNavigate()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [shelf, setShelf] = useState<Saved[]>([])
  useEffect(() => { void api<{ stories: Saved[] }>('/story/shelf').then((r) => setShelf(r.stories)).catch(() => {}) }, [api])

  const create = async (mode: StoryMode) => {
    setBusy(true)
    setError('')
    try {
      const r = await api<{ room: Room }>('/story/rooms', { method: 'POST', body: { mode } })
      nav(`/story/${r.room.code}`)
    } catch (e) { setError((e as Error).message) }
    setBusy(false)
  }
  return (
    <div className="screen">
      <Header title="Equal Story" sub="Different ways to communicate. One story created together." back={() => nav('/home')} />
      <div className="scroll">
        <section className="section">
          <h2 className="story-h">Start a story</h2>
          <p className="hint" style={{ textAlign: 'left' }}>Friends join with a QR code. Each person adds a part in their own way: type, voice, sign or pictures. No timers, no scores.</p>
          <div className="story-modes">
            {(Object.keys(MODES) as StoryMode[]).map((m) => (
              <button key={m} className="story-mode" disabled={busy} onClick={() => void create(m)}>
                <strong>{MODES[m].label}</strong><span>{MODES[m].blurb}</span>
              </button>
            ))}
          </div>
        </section>
        <form className="section" onSubmit={(e) => { e.preventDefault(); if (code.trim()) nav(`/story/${code.trim().toUpperCase()}`) }}>
          <h2 className="story-h">Join with a code</h2>
          <label className="field-label">Room code
            <input className="input" value={code} onChange={(e) => setCode(e.target.value)} maxLength={8} autoCapitalize="characters" autoComplete="off" />
          </label>
          <button className="btn primary block" disabled={!code.trim()}>Join</button>
        </form>
        {error && <p className="form-error" role="alert">{error}</p>}
        <section className="section">
          <h2 className="story-h">Memory shelf</h2>
          {!shelf.length && <p className="hint" style={{ textAlign: 'left' }}>Finished stories you took part in are kept here.</p>}
          <ul className="story-shelf">
            {shelf.map((s) => (
              <li key={s.id}>
                <strong>{s.title}</strong>
                <p>{s.original}</p>
                <span className="hint">{new Date(s.createdAt).toLocaleDateString()} · with {s.players.map((p) => p.name).join(', ')}</span>
                <button className="pill" onClick={() => speak(s.original, true)}><Volume2 size={14} aria-hidden="true" />Listen</button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}

function StoryRoom({ code }: { code: string }) {
  const { user } = useAuth()
  const nav = useNavigate()
  const { room, error, act } = useRoom(code)
  const [msg, setMsg] = useState('')
  const me = user?.id ?? ''
  const mine = room?.member ? room.players.find((p) => p.id === me && !p.left) : undefined
  const large = !!mine?.output.includes('large-text')
  const big = !!mine?.output.includes('switch')
  const narrate = !!mine?.output.includes('narration') || user?.mode === 'blind'

  // First visit: join, then set my way of contributing from my way of talking.
  const setup = useRef(false)
  useEffect(() => {
    if (setup.current || !room) return
    setup.current = true
    const defaults = async () => {
      const first = FIRST[user?.mode ?? 'standard']
      await act('prefs', { input: first, output: user?.mode === 'blind' ? ['narration'] : user?.mode === 'deaf' ? ['captions'] : [] })
    }
    if (!room.member && room.joinable) void act('join').then(defaults).catch((e) => setMsg((e as Error).message))
  }, [room, act, user?.mode])

  // Say what changed: new parts and my turn (vibration too, with a pattern that is different from a message).
  const seen = useRef(0)
  const wasMine = useRef(false)
  useEffect(() => {
    if (!room?.member) return
    const parts = room.contributions
    if (seen.current && parts.length > seen.current) {
      const p = parts[parts.length - 1]
      if (p.user !== me && !p.skipped && narrate) announce(`${p.name} ${HOW[p.input]}: ${p.text}`)
      if (p.skipped && p.user !== me && narrate) announce(`${p.name} skipped.`)
    }
    seen.current = parts.length
    const myTurn = room.status === 'playing' && room.current === me
    if (myTurn && !wasMine.current) {
      navigator.vibrate?.([200, 100, 200])
      if (narrate || user?.mode === 'blind') announce('Your turn. Add the next part of the story.', true)
    }
    wasMine.current = myTurn
  }, [room, me, narrate, user?.mode])

  const run = async (action: string, body: object = {}) => {
    setMsg('')
    try { return await act(action, body) } catch (e) { setMsg((e as Error).message); return null }
  }

  if (!room) return <div className="screen"><Header title="Equal Story" back={() => nav('/story')} /><div className="scroll"><p className="hint" role="status">{error || 'Opening the story room…'}</p></div></div>
  if (!room.member) {
    return (
      <div className="screen"><Header title="Equal Story" back={() => nav('/story')} />
        <div className="scroll"><section className="section">
          <p role="status">{room.joinable ? 'Joining…' : room.status === 'done' ? 'This story is finished.' : 'This room is full.'}</p>
          {msg && <p className="form-error" role="alert">{msg}</p>}
        </section></div>
      </div>
    )
  }

  const nameOf = (id: string | null) => room.players.find((p) => p.id === id)?.name ?? ''
  const active = room.players.filter((p) => !p.left)
  const isHost = room.host === me
  const link = `${origin()}/story/${room.code}`
  const cls = `screen story${large ? ' story-large' : ''}${big ? ' story-big' : ''}`

  return (
    <div className={cls}>
      <Header title="Equal Story" sub={`${MODES[room.mode].label} · room ${room.code}`} back={() => nav('/story')} />
      <div className="scroll">
        {msg && <p className="form-error" role="alert">{msg}</p>}

        {room.status === 'lobby' && (
          <section className="section">
            <h2 className="story-h">Waiting for friends</h2>
            <p className="hint" style={{ textAlign: 'left' }}>Scan the QR code, or open the link, or type the code <strong>{room.code}</strong>.</p>
            <QrCode text={link} label={`QR code to join story room ${room.code}`} />
            <ShareRow link={link} />
            <ul className="story-players" aria-label="People in the room">
              {active.map((p) => <li key={p.id}><strong>{p.name}</strong>{p.id === room.host ? ' (host)' : ''} <span className="hint">· {WAYS[p.input as Way]?.label ?? 'Type'}</span></li>)}
            </ul>
            {isHost
              ? <button className="btn primary block" disabled={active.length < room.min} onClick={() => void run('start')}>{active.length < room.min ? `Waiting for ${room.min - active.length} more` : 'Start the story'}</button>
              : <p role="status" className="hint">Waiting for {nameOf(room.host)} to start.</p>}
          </section>
        )}

        {room.status !== 'lobby' && (
          <section className="section" aria-label="The story so far">
            <h2 className="story-h">{room.status === 'done' ? 'The finished story' : 'The story so far'}</h2>
            <p className="story-line story-starter">{/[,.!?]$/.test(room.starter) ? room.starter : `${room.starter}…`}</p>
            <ol className="story-parts" aria-live="polite" aria-relevant="additions">
              {room.contributions.map((c) => (
                <li key={c.n} className={c.skipped ? 'skipped' : ''}>
                  {c.skipped ? <em>{c.name} skipped this turn.</em> : <><span className="story-text">{c.text}</span> <span className="story-by">— {c.name}, {HOW[c.input]}</span></>}
                  {!c.skipped && c.user !== me && room.status === 'playing' && (
                    <button className="story-flag" aria-label={`Report ${c.name}'s part`} onClick={() => { if (window.confirm('Report this part as unkind or unsafe?')) void run('report', { n: c.n, reason: 'inappropriate' }).then(() => setMsg('Thank you. We will look at it.')) }}><Flag size={14} aria-hidden="true" /></button>
                  )}
                </li>
              ))}
            </ol>
          </section>
        )}

        {room.status === 'playing' && (
          <>
            <div className={`story-turn${room.current === me ? ' mine' : ''}`} role="status" aria-live="assertive">
              {room.current === me ? '👉 Your turn. Add the next part.' : `⏳ Waiting for ${nameOf(room.current)}. Take your time.`}
            </div>
            {room.current === me && <Composer onSend={(text, input) => run('contribute', { text, input })} onSkip={() => void run('skip')} first={FIRST[user?.mode ?? 'standard']} />}
            {room.current !== me && isHost && <button className="btn block" onClick={() => void run('skip')}><SkipForward size={16} aria-hidden="true" /> Skip {nameOf(room.current)}'s turn</button>}
            <section className="section story-actions">
              {room.contributions.at(-1)?.user === me && !room.contributions.at(-1)?.skipped && <button className="btn" onClick={() => void run('undo')}><Undo2 size={16} aria-hidden="true" /> Take back my last part</button>}
              <button className="btn" aria-pressed={room.endVotes.includes(me)} onClick={() => void run('vote-end')}><Check size={16} aria-hidden="true" /> {room.endVotes.includes(me) ? 'I agreed to finish (tap to undo)' : 'Finish the story'} ({room.endVotes.length}/{active.length})</button>
              {isHost && <button className="btn" onClick={() => void run('end')}>End now (host)</button>}
              <button className="btn" onClick={() => { void run('leave').then(() => nav('/story')) }}><LogOut size={16} aria-hidden="true" /> Leave</button>
            </section>
            <Accessibility mine={mine} onSave={(input, output) => void run('prefs', { input, output })} />
          </>
        )}

        {room.status === 'done' && room.final && (
          <section className="section">
            <p className="story-final">{room.final.final}</p>
            <div className="story-actions">
              <button className="btn primary" onClick={() => speak(room.final!.final, true)}><Volume2 size={16} aria-hidden="true" /> Listen</button>
              <ShareRow link={link} text={room.final.final} />
              <button className="btn" onClick={() => nav('/story')}><BookOpen size={16} aria-hidden="true" /> Memory shelf</button>
            </div>
            <p className="hint" style={{ textAlign: 'left' }}>Saved to everyone's memory shelf. Each part is kept exactly as it was written.</p>
          </section>
        )}
      </div>
    </div>
  )
}

function ShareRow({ link, text }: { link: string; text?: string }) {
  const [copied, setCopied] = useState(false)
  const body = text ? `${text}\n${link}` : link
  return (
    <div className="story-actions">
      <button className="btn" onClick={() => { void navigator.clipboard?.writeText(body).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) }) }}><Copy size={16} aria-hidden="true" /> {copied ? 'Copied' : text ? 'Copy story' : 'Copy link'}</button>
      {'share' in navigator && <button className="btn" onClick={() => void navigator.share({ title: 'Equal Story', text: text ?? 'Join my Equal Story', url: link }).catch(() => {})}><Share2 size={16} aria-hidden="true" /> Share</button>}
    </div>
  )
}

/** Four ways to add a part. Whatever way is used, the words are shown first: edit them, retry, or send. */
function Composer({ onSend, onSkip, first }: { onSend: (text: string, input: Kind) => Promise<unknown>; onSkip: () => void; first: Way }) {
  const { user } = useAuth()
  const [way, setWay] = useState<Way>(first)
  const [draft, setDraft] = useState('')
  const [kind, setKind] = useState<Kind>('typed')
  const [heard, setHeard] = useState('')
  const [listening, setListening] = useState(false)
  const [err, setErr] = useState('')
  const rec = useRef<Listening | null>(null)
  const box = useRef<HTMLTextAreaElement>(null)

  const put = (text: string, k: Kind) => {
    setDraft((d) => (k === 'signed' || k === 'quick' || k === 'tapped') && d.trim() ? `${d.trim()} ${text}` : text)
    setKind(k)
    setErr('')
    if (user?.mode === 'blind') announce(`I have: ${text}. Say or tap Send, or Retry.`)
    navigator.vibrate?.(60)
  }
  const talk = () => {
    if (listening) { rec.current?.stop(); return }
    setHeard('')
    rec.current = listenOnce(setHeard, (final) => { setListening(false); setHeard(''); if (final.trim()) put(final.trim(), 'spoken') }, (e) => { setListening(false); setErr(e) })
    setListening(!!rec.current)
  }
  const send = async () => {
    const r = await onSend(draft, kind)
    if (r) { setDraft(''); setKind('typed') }
  }

  return (
    <section className="section story-composer" aria-label="Add your part">
      <div className="mode-bar" role="group" aria-label="How do you want to add your part?">
        {(Object.keys(WAYS) as Way[]).map((w) => {
          const I = WAYS[w].icon
          return <button key={w} type="button" className="pill" aria-pressed={way === w} onClick={() => setWay(w)}><I size={14} aria-hidden="true" />{WAYS[w].label}</button>
        })}
      </div>

      {way === 'voice' && (
        <div className="review-way">
          <button type="button" className={`talk-btn${listening ? ' live' : ''}`} onClick={talk} disabled={!canListen} aria-label={listening ? 'Listening. Tap to stop.' : 'Tap to speak your part'}>
            <Mic size={22} aria-hidden="true" />{listening ? heard || 'Listening…' : 'Tap to speak'}
          </button>
          {!canListen && <p className="hint">Speaking is not supported on this device. Please type, or use pictures.</p>}
        </div>
      )}
      {way === 'sign' && (
        <div className="review-way">
          <p className="hint" style={{ textAlign: 'left', margin: 0 }}>Sign one word at a time, or pick signs. Your words appear below to check.</p>
          <SignCamera context="A monkey stole a spaceship to visit Mars." onSend={(t) => put(t, 'signed')} />
        </div>
      )}
      {way === 'pictures' && (
        <div className="review-way">
          <div className="story-cards" role="group" aria-label="Story picture cards">
            {CARDS.map((c) => <button key={c.text} type="button" className="story-card" onClick={() => put(c.text, 'quick')}><span aria-hidden="true">{c.icon}</span>{c.text}</button>)}
          </div>
          <PhraseBoard onPick={(t) => put(t, 'tapped')} />
        </div>
      )}

      <label className="field-label">Your part
        <textarea ref={box} className="input" dir="auto" rows={2} maxLength={200} value={draft} onChange={(e) => { setDraft(e.target.value); if (kind !== 'spoken' && kind !== 'signed') setKind('typed') }} placeholder="For example: stole a spaceship" />
      </label>
      {err && <p className="form-error" role="alert">{err}</p>}
      <div className="story-actions">
        <button className="btn primary" disabled={!draft.trim()} onClick={() => void send()}>Send</button>
        <button className="btn" disabled={!draft.trim()} onClick={() => { setDraft(''); setKind('typed'); if (user?.mode === 'blind') announce('Cleared. Try again.') }}>Retry</button>
        <button className="btn" onClick={() => box.current?.focus()}>Edit</button>
        <button className="btn" onClick={onSkip}><SkipForward size={16} aria-hidden="true" /> Skip my turn</button>
      </div>
    </section>
  )
}

function Accessibility({ mine, onSave }: { mine?: Player; onSave: (input: string, output: string[]) => void }) {
  if (!mine) return null
  const toggle = (id: string) => onSave(mine.input, mine.output.includes(id) ? mine.output.filter((o) => o !== id) : [...mine.output, id])
  return (
    <details className="section">
      <summary>How I read the story</summary>
      {OUTPUTS.map((o) => (
        <label key={o.id} className="check-row"><input type="checkbox" checked={mine.output.includes(o.id)} onChange={() => toggle(o.id)} />{o.label}</label>
      ))}
    </details>
  )
}
