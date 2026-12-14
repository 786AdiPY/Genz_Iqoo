<div align="center">

<img src=".github/assets/logo.svg" alt="Equal Chat logo" width="96" height="96" />

# Equal Chat

### One room. Everyone talks their way.

Deaf, blind and non-speaking people chat, call and play with anyone, each in their own way.<br/>
Signs become text. Text becomes speech. Taps become sentences. Nobody is left out.

<br/>

[![CI](https://img.shields.io/github/actions/workflow/status/786AdiPY/Genz_Iqoo/ci.yml?branch=main&label=CI&style=for-the-badge)](https://github.com/786AdiPY/Genz_Iqoo/actions/workflows/ci.yml)
[![License: GPL v3](https://img.shields.io/badge/license-GPL--3.0-D7322A?style=for-the-badge)](LICENSE)
[![Platforms](https://img.shields.io/badge/platforms-Web%20%C2%B7%20PWA%20%C2%B7%20Android-16161D?style=for-the-badge)](#android)
[![On-device AI](https://img.shields.io/badge/sign%20reader-on--device-2E7D32?style=for-the-badge)](#isl-sign-reader)
[![Accessibility first](https://img.shields.io/badge/accessibility-first-1F3A93?style=for-the-badge)](ACCESSIBILITY.md)

[**Try it in 2 minutes**](#try-it-in-2-minutes) ·
[**Features**](#features) ·
[**Architecture**](#architecture) ·
[**Quick start**](#quick-start) ·
[**Android**](#android) ·
[**API**](#api-reference) ·
[**Contributing**](#contributing)

<br/>

<img src=".github/assets/landing.png" alt="Equal Chat home page showing a message arriving as sound for a blind reader, as signs for a deaf reader and as picture taps for a non-speaking reader" width="900" />

</div>

<br/>

## Why Equal Chat

Chat apps assume everyone can see, hear, speak and type. Hundreds of millions of people can't.

<table>
  <tr>
    <td align="center" width="25%"><h3>430 M</h3>people with disabling hearing loss<br/><sub>WHO</sub></td>
    <td align="center" width="25%"><h3>2.2 B</h3>people with a vision impairment<br/><sub>WHO</sub></td>
    <td align="center" width="25%"><h3>97 M</h3>people who can't rely on speech alone<br/><sub>ASHA</sub></td>
    <td align="center" width="25%"><h3>~250</h3>certified sign interpreters for ~18 M deaf people in India<br/><sub>GSMA, older estimate</sub></td>
  </tr>
</table>

Today a blind teenager waits for a parent to read his messages. A deaf customer writes on paper at the counter. A grandmother whose eyes and ears are fading stops reading the family group. India's Supreme Court has held that digital accessibility is a fundamental right ([Rajive Raturi v. Union of India, 2024](https://api.sci.gov.in/supremecourt/2005/9321/9321_2005_1_1503_56986_Judgement_08-Nov-2024.pdf)).

**Equal Chat translates between ways of communicating, inside one conversation.** Every message carries *how it was made* (signed, spoken, tapped or typed), and every reader gets it in their own form.

<div align="center">

| You are | You send by | You receive as |
| :--- | :--- | :--- |
| 🤟 **Deaf** | Signing to the camera (Indian Sign Language), typing, picking signs, video messages | Text, ISL sign videos, written-out voice notes, screen flashes and vibration |
| 🔊 **Blind** | Talking: *"Hey Chat, tell Priya I'm on my way"* | Every message read aloud, with who sent it and how, photos described |
| 👆 **Non-speaking** | Tapping a picture phrase board (AAC), typing, or typed words sent as voice | Text, read aloud if you like |
| 💬 **Talk & type** | Typing or talking, as in any chat | Messages labelled with how they were made |

</div>

Every message is also **translated into the reader's language** (11 Indian languages), with the original underneath. Older people losing sight or hearing get the same tools with nothing new to learn: text up to *Huge*, high contrast, messages read aloud and live captions on calls.

<br/>

## Try it in 2 minutes

No sign-up. No second person needed.

1. Open **`/try`** and pick a way of talking: **I'm deaf**, **I'm blind**, **I can't speak** or **I talk and type**. One tap makes a guest account.
2. Three demo friends are already waiting, each answering in their own way: **Priya** is deaf and signs, **Arjun** is blind and talks, **Meera** can't speak and taps.
3. Follow the **"Things to try"** card for your mode. Deaf: raise your hands and sign HELLO. Blind: say *"Hey Chat, read my messages"*. Non-speaking: tap a phrase and hear it spoken.
4. **Call yourself from your phone.** Scan the QR code, pick a different way of talking on the phone and press **Video call** on the laptop. Watch live captions, signs and translations cross between screens.
5. Like it? **Keep** the guest account with a username and password.

<div align="center">
<table>
  <tr>
    <td align="center"><img src=".github/assets/try-page.png" alt="Try page: pick I'm deaf, I'm blind, I don't speak or I talk and type" width="440" /><br/><sub><b>One tap to start</b></sub></td>
    <td align="center"><img src=".github/assets/blind-home.png" alt="Blind mode in high contrast with a Things to try card" width="440" /><br/><sub><b>Blind mode: high contrast, "Hey Chat" always ready</b></sub></td>
  </tr>
</table>
</div>

<br/>

## Product tour

<div align="center">
<table>
  <tr>
    <td align="center" width="50%"><img src=".github/assets/deaf-chat-read.png" alt="Deaf user signing HELLO to the camera while Equal Chat reads the sign and shows the text to send" /><br/><sub><b>Sign it. It's read on your device.</b> The signer checks the word before sending.</sub></td>
    <td align="center" width="50%"><img src=".github/assets/call-laptop.png" alt="Video call with live captions, a signed word shown as text and quick reply chips" /><br/><sub><b>Calls with live captions both ways.</b> Signs become text; quick taps are spoken aloud.</sub></td>
  </tr>
  <tr>
    <td align="center"><img src=".github/assets/speech-chat.png" alt="Non-speaking mode with a picture phrase board" /><br/><sub><b>Picture phrase board (AAC).</b> Tap it, Equal Chat says it.</sub></td>
    <td align="center"><img src=".github/assets/pair-qr.png" alt="Pairing QR code to call yourself from your phone" /><br/><sub><b>Pair a phone with a QR code.</b> Try calls on your own.</sub></td>
  </tr>
</table>

<table>
  <tr>
    <td align="center"><img src=".github/assets/phone-home.png" alt="Phone home screen with Things to try" width="200" /></td>
    <td align="center"><img src=".github/assets/phone-join.png" alt="Phone joining a call from a QR code" width="200" /></td>
    <td align="center"><img src=".github/assets/call-phone.png" alt="Phone video call with captions" width="200" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Chats</sub></td>
    <td align="center"><sub>Join by QR</sub></td>
    <td align="center"><sub>Call</sub></td>
  </tr>
</table>
</div>

<br/>

## Features

<table>
  <tr>
    <td width="50%" valign="top">

### 🤟 Sign language, on the device
An Indian Sign Language reader runs entirely on the phone or laptop. MediaPipe tracks hands and body, our own model reads the sign, and nothing leaves the device. When it isn't sure it asks *"Did you sign…?"*. Sign a word a few times to **teach it your signs**.

### 🔊 "Hey Chat" for blind users
Voice control on every screen: messages, calls, groups, contacts and settings. Every message is read aloud with who sent it and how (*"Priya signed…"*). Photos are described.

### 👆 Picture phrase board
Non-speaking people tap phrases that are spoken aloud and sent. Typed words can go out as voice messages.

    </td>
    <td width="50%" valign="top">

### 📞 Calls with live captions
Voice and video calls where speech becomes captions (and signs) for a deaf person, signs on camera become captions read aloud on the other side, and captions are translated between languages. "… is calling you" push notifications work with the app closed.

### 🌐 Translation in 11 Indian languages
Every message shows in the reader's language with the original underneath. Sarvam AI powers server-side speech and translation, with fallback to the device voice and the standard translator.

### 🧑‍🤝‍🧑 Face to face
One phone between two people interprets both ways. The other person needs no app.

    </td>
  </tr>
</table>

**Everything in chat:** direct and group chats, text, photos, files, voice notes, video messages, replies, edits, delete for everyone, reactions, read receipts, typing, online status, search, block and report.

**On-device AI:** voice notes written out (Whisper), photo descriptions (Florence-2) and an optional natural voice (Kokoro), each in a background worker so the app never freezes.

**Accessibility for everyone:** text size up to Huge, high contrast, light and dark, screen reader labels and focus order, vibration patterns, flash alerts, installable PWA.

<br/>

## Equal Story

*Different ways to communicate. One story created together.*

A host opens a story room and friends join by QR code. Each person adds one part in their own way (type, voice, sign, picture cards or the phrase board), checks the words and sends. Everyone sees the same story grow, then it is saved to a shared memory shelf.

- **2 to 6 players**, turns in joining order, skip any time, take back your last part, everyone can vote to finish
- **No timers, no scores, no flashing.** Every control is a named button; the story is a live region for screen readers
- **Choose how you receive it:** read aloud, large text, plain text for a braille display, bigger buttons, simple words
- **Honest and kind:** parts are kept exactly as written with how they were made; a basic filter and a Report button keep it safe
- **Same sign reader as chat.** It never sends video

<sub>Not built yet: AI finale, story poster, reactions, switch scanning (the phone's own Switch Access works with the buttons). Server: [`server/story.ts`](server/story.ts) · UI: [`src/screens/Story.tsx`](src/screens/Story.tsx).</sub>

<br/>

## ISL sign reader

<div align="center">

| **97.8%** | **97.9%** | **84–96%** | **263** |
| :---: | :---: | :---: | :---: |
| held-out accuracy<br/>laptop camera | held-out accuracy<br/>phone camera | real-browser test<br/>44 chat words | everyday words<br/>in the vocabulary |

</div>

<details>
<summary><b>Model card</b></summary>

<br/>

| | |
| --- | --- |
| **What it does** | Reads one Indian Sign Language sign at a time from a camera and returns the top 3 words with scores |
| **Where it runs** | Entirely in the browser or WebView, on the person's device ([`src/sign.ts`](src/sign.ts)). No video or points leave the device |
| **Pipeline** | Camera → MediaPipe Hand + Pose Landmarker (67 points per frame: 25 body, 21 per hand) → sign model → words |
| **Model** | v4: 1D convolution + transformer, an ensemble of 3, exported to ONNX (`public/models/isl_signs.onnx`, about 20 MB), run with ONNX Runtime Web. Up to 200 frames per sign |
| **Vocabulary** | 263 everyday words (greetings, people, time, places, home, adjectives and more); 262 are offered in the app |
| **Training data** | All 4,257 clips of the INCLUDE dataset (AI4Bharat, CC BY 4.0), with simulated laptop and phone camera framing |
| **Held-out accuracy** | 97.8% (laptop-style view), 97.9% (phone-style view) |
| **Real-browser test** | 44 chat words signed to a live camera: 84–89% on a laptop, 93–96% on a phone |
| **When unsure** | Below a clear lead it asks *"Did you sign…?"* with its top 3 guesses instead of guessing |
| **Learns your signs** | In the Sign lab, sign a word a few times. Your examples stay on your device and are used when the model is unsure |
| **Limitations** | One sign at a time; no full ISL sentences, grammar or fingerspelling yet. Trained on few signers, so lighting, distance and personal signing style lower accuracy; regional variants may not be recognised |
| **Intended use** | Helping deaf people type faster in chat and calls, always shown before sending so the signer can correct it. **Not** a replacement for a qualified interpreter in medical, legal or emergency settings |

</details>

<br/>

## Architecture

```mermaid
flowchart LR
  subgraph Device["On the device (nothing uploaded)"]
    D["🤟 Deaf: camera"] --> SR["Sign reader<br/>MediaPipe + ONNX"]
    B["🔊 Blind: voice"] --> ST["Speech to text"]
    N["👆 Non-speaking: taps"] --> PB["Phrase board"]
    T["💬 Talk & type"]
  end
  SR & ST & PB & T --> M["Message + how it was made"]
  M --> NX[("Nexconn<br/>Chat SDK · Call SDK")]
  NX --> R["Each reader's way:<br/>signs · speech · text · captions"]
  API["Node API (Vercel or Vite)<br/>accounts · tokens · groups"] -. tokens .-> NX
  API --- DB[("Storage<br/>file · Redis · Postgres<br/>AES-256-GCM")]
  API --- SV["Sarvam AI<br/>STT · translate · TTS"]
```

| Layer | Technology |
| --- | --- |
| **Web app** | React 19, React Router 7, TypeScript, Vite, installable PWA |
| **On-device AI** | MediaPipe Tasks Vision, ONNX Runtime Web, Transformers.js (Whisper, Florence-2), Kokoro |
| **Messaging and calls** | Nexconn Chat SDK and Call SDK |
| **API** | Dependency-light Node server ([`server/api.ts`](server/api.ts)), runs as Vite middleware locally and as a Vercel function in production |
| **Storage** | Local JSON file, Upstash Redis or Postgres, encrypted at rest when `DATA_KEY` is set |
| **Voice and translation** | Sarvam AI (Saaras, Mayura, Sarvam-Translate, Bulbul) with Google Translate fallback |
| **Android** | Capacitor shell (shipping) and a native Kotlin sign reader (reference) |
| **Quality** | Vitest, TypeScript build, oxlint, GitHub Actions CI |

<details>
<summary><b>How Equal Chat uses Nexconn</b></summary>

<br/>

| Nexconn | Where |
| --- | --- |
| **Chat SDK** `NCEngine.initialize` / `connect` | One connection per signed-in person ([`src/nexconn.ts`](src/nexconn.ts)) |
| `DirectChannel` / `GroupChannel` `sendMessage`, `sendMediaMessage` | Text, photos, files, HD voice notes, video messages |
| Message `extra` | How a message was made (signed, spoken, tapped) and the signs used |
| Reference messages, `updateMessage`, `deleteMessageForAll` | Replies, edits, delete for everyone, reactions |
| Read receipts, typing status, `userModule.subscribeEvent` | Ticks, "typing…", online dots |
| Custom non-stored message type `anyway:caption` | Live call captions, signs and translations ([`src/components/CallCaptions.tsx`](src/components/CallCaptions.tsx)) |
| **Call SDK** `NCCallEngine` | 1-to-1 voice and video calls ([`src/calls.ts`](src/calls.ts)) |
| **Platform Chat API** | Access tokens (App Secret stays on the server), groups, blocklist, demo-friend messages ([`server/api.ts`](server/api.ts)) |

</details>

<br/>

## Quick start

**Requirements:** Node 20+ (CI uses 22) and a free Nexconn app.

```bash
git clone https://github.com/786AdiPY/Genz_Iqoo.git
cd Genz_Iqoo
npm install
cp .env.example .env.local     # add your Nexconn App Key and App Secret
npm run dev                    # http://localhost:5173  (the API runs inside Vite)
```

Open **http://localhost:5173/try** to experience every mode with a guest account.

<details>
<summary><b>Environment variables</b></summary>

<br/>

| Variable | Required | Purpose |
| --- | :---: | --- |
| `VITE_NEXCONN_APP_KEY`, `NEXCONN_APP_KEY` | ✅ | Public Nexconn App Key |
| `NEXCONN_APP_SECRET` | ✅ | Nexconn App Secret. **Server only, never in a client** |
| `NEXCONN_API_BASE_URL` | ✅ | Region host (default Singapore) |
| `DATA_KEY` | Prod | Encrypts stored data (`openssl rand -base64 32`). Never change it once set |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Prod | Upstash Redis (or `UPSTASH_REDIS_REST_*`) |
| `DATABASE_URL` | Optional | Postgres storage (`postgres://localhost:5432/equalchat`) |
| `SARVAM_AI_API_KEY` | Optional | Enables `/api/voice/*`. **Server only** |
| `SARVAM_STT_MODEL`, `SARVAM_TTS_MODEL`, `SARVAM_TTS_SPEAKER` | Optional | Defaults `saaras:v3`, `bulbul:v3`, `shubh` |
| `GOOGLE_TRANSLATE_API_KEY` | Optional | Official Google Cloud Translation. Without it, free endpoints are used |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Optional | Web push notifications |
| `EQUALCHAT_DB_PATH` | Optional | Local database file (default `data/db.json`) |
| `VITE_API_BASE` | Android | Set in `.env.mobile`: the server the APK talks to |

Storage priority: Redis, then Postgres, then the local file. Never commit `.env.local` or `data/`.

</details>

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Web app and API with hot reload |
| `npm run typecheck` | TypeScript build check |
| `npm run lint` | oxlint |
| `npm test` | Vitest suite (API tests start the real server on a temporary database) |
| `npm run build` | Typecheck and production build |
| `npm run mobile:apk` | Build the web app, sync it into the Android project and assemble a debug APK |

<br/>

## Android

The same app, packaged as an APK so it installs like any other app. Camera, microphone, vibration and notification permissions are declared, and the sign reader's models **and** WebAssembly files ship inside the APK, so **signs are read with no internet**.

```bash
npm ci
npm run mobile:apk
# → mobile/app/build/outputs/apk/debug/app-debug.apk
```

| | Capacitor shell · [`mobile/`](mobile/README.md) | Native Kotlin · [`android/`](android/README.md) |
| --- | --- | --- |
| **Purpose** | The shipping app: chat, calls, signs | Reference port of the sign reader |
| **Tech** | Capacitor 7, WebView | Kotlin, Jetpack Compose, CameraX, MediaPipe, ONNX Runtime Mobile |
| **Includes** | Everything the web app does | Camera → points → ONNX → words → speech |
| **Min Android** | 8.0 (API 26) | 8.0 (API 26), 64-bit ARM |

**Known gaps:** push notifications need Firebase Cloud Messaging and your own `google-services.json`; browser speech recognition is missing in WebView, so the Sarvam voice routes are the replacement; a signed release build needs your own keystore.

<br/>

## API reference

All routes live under `/api` and need a signed-in session unless noted.

<details>
<summary><b>Voice (Sarvam) and translation</b></summary>

<br/>

Limited to 30 calls per minute per person. If Sarvam fails, the response includes `fallback: "device"` so the client switches to the device voice.

| Route | Body | Returns |
| --- | --- | --- |
| `GET /api/voice/status` | none | `{ sarvam: boolean }` |
| `POST /api/voice/stt?lang=ta` | Raw audio (`webm`, `ogg`, `wav`, up to 1.5 MB) | `{ text, lang }` |
| `POST /api/voice/speak` | `{ text, lang }` | `{ audio (base64 wav), mime }` |
| `POST /api/voice/relay` | `{ text, from, targets: [{ id, lang, audio? }] }` | One translated (and optionally spoken) version per target |
| `POST /api/translate` | `{ text, to, from? }` | `{ text }` |

Languages: `en hi ta te kn ml bn mr gu pa od`.

</details>

<details>
<summary><b>Accounts, contacts and groups</b></summary>

<br/>

`POST /signup` · `POST /login` · `POST /logout` · `POST /guest` · `POST /guest/keep` · `GET /me` · `PATCH /me` · `POST /me/delete` · `GET /bootstrap` · `GET /nexconn-token` · `GET /contacts` · `POST /contacts` · `GET /users/search` · `POST /pair` · `GET /groups` · `POST /groups` · `POST /block` · `POST /report` · `GET /phrases` · `POST /push/subscribe`

</details>

<details>
<summary><b>Equal Story</b></summary>

<br/>

`GET /api/story/shelf` · `POST /api/story/rooms` · `POST /api/story/rooms/:code/:action` where action is `join`, `prefs`, `start`, `contribute`, `report` and more. See [`server/story.ts`](server/story.ts).

</details>

<br/>

## Privacy and security

- **On-device by default.** Sign reading, voice-note transcription, photo descriptions and the natural voice all run on the device. Equal Chat's server never receives camera frames or microphone audio for these.
- **What does leave the device.** Messages, photos, voice notes, video messages and calls go through Nexconn. Translation sends message text to Google Cloud Translation or Sarvam. When Sarvam voice is used, a short audio clip goes to Sarvam **through our server**. "Hey Chat" and live captions use the browser's built-in speech recognition, which in Chrome and Edge may process audio on Google's or Microsoft's servers. See [PRIVACY.md](PRIVACY.md).
- **Encrypted at rest.** With `DATA_KEY` set, all stored data is AES-256-GCM encrypted. Passwords are scrypt hashes. Logins are stored only as SHA-256 hashes, so a database copy can't be used to sign in.
- **Safe concurrency.** Every write to stored data runs under a lock, so many people signing up at once can't overwrite each other.
- **Secrets stay server-side.** Only the Nexconn App Key is public. The App Secret, `DATA_KEY` and the Sarvam key never go to a client.
- **Guests are temporary.** Limited per network address and removed after 14 days unless kept.
- **Abuse controls.** Rate limits on logins and voice, an age question at sign-up, block and report, and a "Delete my account" button.

Report vulnerabilities privately: see [SECURITY.md](SECURITY.md).

<br/>

## Quality

CI runs the type check, lint, tests and build on every push and pull request ([workflow](.github/workflows/ci.yml)).

| Area | What the tests cover |
| --- | --- |
| Accounts | Sign-up rules, login, hashed passwords and logins, guests, demo friends, per-address limits, 14-day clean-up |
| Pairing | "Call yourself from your phone" codes: joining, expiry, owner-only status |
| Voice | Sarvam client, relay, fallbacks and rate limits, with Sarvam faked so no key is needed |
| Sign reader | Guesses, "Did you sign…?", learning your signs, framing tips |
| Assistant | "Hey Chat" commands, filler words, misheard words |
| Equal Story | Rooms, turns, voting, saved stories |
| Storage | Postgres store |

An end-to-end run in real Chrome (laptop and phone as two sessions, the camera playing an INCLUDE clip of HELLO) checks the whole path: one tap in, the sign reader reading HELLO, QR pairing, a video call on both screens, blind and non-speaking modes, and keeping a guest account.

<br/>

## Repository layout

```text
src/                 Web app (React + TypeScript)
  screens/           Home, Chat, Calls, Go (face to face), Sign lab, Story, Try ...
  components/        Sign camera, call captions, phrase board, voice notes ...
  workers/           On-device AI in background workers
  sign.ts            ISL sign reader
  nexconn.ts         Chat SDK         calls.ts   Call SDK
server/              API, Sarvam client, Equal Story engine, storage
api/                 Vercel entry point
public/models/       Sign model, MediaPipe tasks, vocabulary
mobile/              Capacitor Android project
android/             Native Kotlin sign reader
tests/               Vitest suites
docs/                Developer guide, add-on status, write-up
```

New here? Start with the **[Developer guide](docs/DEVELOPER-GUIDE.md)**.

<br/>

## Roadmap

| Status | Item |
| :---: | --- |
| ✅ | Chat, calls, live captions, translation, guest demo, PWA |
| ✅ | On-device ISL reader with personal sign learning |
| ✅ | Sarvam voice API with automatic fallback |
| ✅ | Android APK (Capacitor), offline sign reading |
| ✅ | Equal Story |
| 🚧 | Wire the voice pipeline into the client (push-to-talk, Send / Retry / Edit) |
| 🚧 | Equal Room: QR join with a mode per person |
| 🚧 | Firebase push and signed release APK |
| 🔭 | Sign sentences and fingerspelling, more signers, other sign languages |
| 🔭 | Group calls with captions, iOS app, counter tablets for banks and hospitals |

The full list, with what works today, is in [ROADMAP.md](ROADMAP.md).

<br/>

## Contributing

We want help from developers, designers, sign language users, blind and deaf testers, translators and researchers. You don't need to write code to help.

- [CONTRIBUTING.md](CONTRIBUTING.md): set up the project and send a pull request
- [ACCESSIBILITY.md](ACCESSIBILITY.md): the rules every change must follow
- [GOVERNANCE.md](GOVERNANCE.md) · [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) · [SECURITY.md](SECURITY.md) · [PRIVACY.md](PRIVACY.md)

Before opening a pull request:

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

<br/>

## Credits

Built for the **Nexconn Build Challenge 2026** and extended for the **iQOO Builders Cup**. ISL sign videos and training data come from the [INCLUDE dataset](https://zenodo.org/records/4010759) by AI4Bharat (CC BY 4.0).

**Based on AnyWay Chat.** Equal Chat started from the open-source AnyWay Chat project (GPL-3.0) and keeps its history and licence. The Android apps, the Sarvam voice pipeline and Equal Story are new work, kept in separate commits.

<details>
<summary><b>Open-source licences</b></summary>

<br/>

| Part | Used for | Licence |
| --- | --- | --- |
| INCLUDE dataset (AI4Bharat) | Sign model training data and ISL sign videos | CC BY 4.0 |
| MediaPipe Hand and Pose Landmarker (Google) | Hand and body tracking | Apache 2.0 |
| ONNX Runtime Web (Microsoft) | Running the sign model | MIT |
| Whisper (OpenAI) via Transformers.js | Voice notes written out | MIT / Apache 2.0 |
| Florence-2 (Microsoft) | Photo descriptions | MIT |
| Kokoro (hexgrad) via kokoro-js | Optional natural voice | Apache 2.0 |
| React, React Router, Vite, Lucide | The app | MIT / ISC |
| qrcode-generator | QR codes | MIT |
| Nexconn Chat SDK and Call SDK | Messaging and calls | Nexconn's terms of service |

</details>

<br/>

<div align="center">

### Licence

Free and open source under the **[GNU General Public License v3.0](LICENSE)**.<br/>
Use it, study it, change it, share it. If you share a changed version, it stays open under the same licence.

<br/>

**Made in India. Built for everyone.**

</div>
