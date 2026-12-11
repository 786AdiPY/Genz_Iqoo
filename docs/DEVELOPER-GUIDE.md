# Equal Chat: developer guide

Handoff doc for co-developers. Read this first, then [README.md](../README.md) (product and model card) and [CONTRIBUTING.md](../CONTRIBUTING.md) (PR rules).

Branch: `equal-story` (on top of `equal-chat-android`) · Base: `main` · Licence: GPL-3.0 · Last updated: 11 Dec 2026
## 1. What this is

One chat where deaf, blind and non-speaking people talk with anyone, each in their own way. Every message carries *how it was made* (signed, spoken, tapped, typed), and each reader receives it in their own form (signs, speech, text, captions), translated into their language.

The repo holds **three clients and one server**:

| Piece | Folder | Status |
| --- | --- | --- |
| Web app (React 19 + Vite, PWA) | `src/`, `index.html` | Complete. This is the main product |
| API server (Node, no framework) | `server/`, `api/` | Complete, including Sarvam voice routes and Equal Story |
| Equal Story (shared storytelling game) | `server/story.ts`, `server/storystore.ts`, `src/screens/Story.tsx` | MVP built and tested end to end (type, pictures; voice and sign reuse the chat inputs) |
| Android app, Capacitor shell (the web app in a WebView) | `mobile/`, `capacitor.config.json` | Debug APK builds and runs on an Android 15 emulator. Camera, microphone and real-phone paths are not tested yet |
| Android app, native Kotlin (sign reader only) | `android/` | Reference port of the sign reader. Not the shipping app |

The project started from the open-source *AnyWay Chat* (GPL-3.0). The Android apps, the Sarvam voice pipeline and Equal Room are the new work for the iQOO Builders Cup. Keep them in separate commits.

## 2. Repo map

```
src/                  Web app (TypeScript, React)
  screens/            Pages: Home, Chat, Calls, Go (face to face), SignLab, VoiceAssistant, Try, Admin ...
  components/         SignCamera, CallCaptions, PhraseBoard, VoiceNote, LangMenu, PairModal ...
  nexconn.ts          Nexconn Chat SDK: one connection per signed-in person
  calls.ts            Nexconn Call SDK: 1-to-1 voice/video
  useChat.ts          Chat state hook
  sign.ts             On-device ISL sign reader (MediaPipe -> ONNX -> top-3 words)
  speech.ts           Speech in/out (browser APIs, Kokoro voice)
  voice.ts, voiceIntents.ts, voiceListener.ts   "Hey Chat" assistant for blind users
  origin.ts           "How was this message made" labels (signed / spoken / tapped / typed)
  apiBase.ts          Rewrites /api/* to VITE_API_BASE in the Android app (empty on the web)
  workers/            Whisper, Florence-2, Kokoro, vision, each in a background worker
server/
  api.ts              The whole API (~1,500 lines): accounts, guests, tokens, groups, translate, voice, story routes
  sarvam.ts           Sarvam AI client (speech to text, translate, text to speech)
  story.ts            Equal Story engine: rooms, turns, rules (pure functions, no storage)
  storystore.ts       Where story rooms live: Postgres tables, or the legacy single record
  pgstore.ts          Postgres: versioned migrations, the legacy record with a read cache, transactions
api/router.ts         Vercel entry; vercel.json rewrites /api/* here
public/models/        isl_signs.onnx (~20 MB), hand_landmarker.task, pose_landmarker_lite.task, vocab/labels
public/signs/         ISL sign videos (INCLUDE dataset)
mobile/               Capacitor Android project (Gradle). Generated pieces are git-ignored
android/              Native Kotlin/Compose app (sign reader only)
scripts/copy-wasm.mjs Copies onnxruntime + MediaPipe wasm into dist/ for offline signs
tests/                Vitest. tests/api/* start the real server on a temp DB
docs/                 ADDONS-VALIDATION.md (status of the iQOO add-ons), write-up
```

## 3. Run it

Needs Node 20+ (CI uses 22) and a free Nexconn app.

```bash
npm install
cp .env.example .env.local        # fill in the values below
npm run dev                       # http://localhost:5173  (Vite also serves /api/*)
```

Fastest way to try every mode: **http://localhost:5173/try** makes a guest account with three demo friends.

`npm run dev` mounts the API as Vite middleware (`vite.config.ts` -> `createApi(env)`), so there is no separate server process locally. On Vercel the same `createApi` runs through `api/router.ts`.

### Environment variables

| Variable | Needed | Notes |
| --- | --- | --- |
| `VITE_NEXCONN_APP_KEY`, `NEXCONN_APP_KEY` | Yes | Public App Key from the Nexconn Console |
| `NEXCONN_APP_SECRET` | Yes | **Server only.** Never ship it in a client |
| `NEXCONN_API_BASE_URL` | Yes | Region host, default Singapore (`https://api.sg-light-api.com`) |
| `DATA_KEY` | Prod | AES-256-GCM key for stored data (`openssl rand -base64 32`). Never change it once set, or old data is unreadable |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Prod | Upstash Redis (wins if set). Without it and `DATABASE_URL`, data goes to `data/db.json` |
| `DATABASE_URL` | Optional | Postgres, for example `postgres://localhost:5432/equalchat`. Tables are created by migrations on first connect. See section 4b |
| `EQUALCHAT_TEST_PG`, `EQUALCHAT_BENCH` | Tests only | Run the suite on Postgres; run the poll benchmark. See section 3 |
| `GOOGLE_TRANSLATE_API_KEY` | Optional | Without it, free public translate endpoints are used |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Optional | Web push (`npx web-push generate-vapid-keys`) |
| `SARVAM_AI_API_KEY` | Optional | **Server only.** Enables `/api/voice/*`. See section 5 |
| `SARVAM_STT_MODEL`, `SARVAM_TTS_MODEL`, `SARVAM_TTS_SPEAKER` | Optional | Defaults `saaras:v3`, `bulbul:v3`, `shubh` |
| `EQUALCHAT_DB_PATH` | Optional | Local DB path (tests use a temp one) |
| `VITE_API_BASE` | Android | Set in `.env.mobile`. The server the APK talks to |

Never commit `.env.local` or `data/`.

### Checks (same as CI)

```bash
npm run typecheck && npm run lint && npm test && npx vite build
```

CI (`.github/workflows/ci.yml`) runs these on every push to `main` and every PR, using `npm ci --ignore-scripts` (the AI packages try to download Node GPU binaries the web app never uses).

**Tests on Postgres.** The same suite runs against a real Postgres. Each test server gets its own schema, so nothing is shared:

```bash
createdb equalchat_test
EQUALCHAT_TEST_PG=postgres://localhost:5432/equalchat_test npx vitest run --no-file-parallelism
EQUALCHAT_BENCH=1 EQUALCHAT_TEST_PG=... npx vitest run tests/bench.test.ts --reporter=verbose   # poll speed
```

Test schemas (`t_...`) pile up in that database. Drop the test database now and then. On macOS there is no `timeout` command, so do not wrap test runs in it.

## 4. How the pieces fit

- **Auth and storage.** `server/api.ts` owns accounts, guests (limited per IP, auto-removed after 14 days unless kept), contacts, groups, blocklist and pairing codes. Passwords are scrypt hashes, logins are stored as SHA-256 hashes, and everything at rest is encrypted when `DATA_KEY` is set. Writes run under a lock (`mutate`), so use it for any change to stored data.
- **Nexconn.** The server signs Platform API calls (SHA-1 over secret + nonce + timestamp) and issues access tokens at `GET /api/nexconn-token`. Clients connect with the SDK. Message `extra` carries *how a message was made* and the signs used. Live call captions use a custom non-stored message type `anyway:caption`.
- **Sign reader.** Runs fully on the device (`src/sign.ts`): camera -> MediaPipe hand + pose (67 points/frame) -> ONNX ensemble -> top-3 words. Below a clear lead it asks "Did you sign...?". No video or points leave the device. Model card is in the README.
- **Translation.** `POST /api/translate` (Google, with free fallbacks). The voice relay (below) prefers Sarvam and falls back to this.
- **On-device AI** (Whisper, Florence-2, Kokoro) downloads models on first use and runs in workers under `src/workers/`.

## 4b. Storage: Postgres, Redis or a file

The server picks one store at startup: **Redis** (`KV_REST_API_URL`) first, then **Postgres** (`DATABASE_URL`), else the file `data/db.json`.

- **Legacy record.** Accounts, sessions, contacts, groups, calls, reviews, reports and push subscriptions are still one JSON record (in Postgres: table `equalchat_kv`, row `db`). Changes go through `mutate()`, which holds a lock (`pg_advisory_lock` in Postgres) and rewrites the record.
- **Read cache (Postgres).** Requests read the record through `load()`, which keeps the parsed record until its `version` changes (one tiny query per request). The cached record is deep-frozen, so code that tries to change it outside `mutate()` throws. Refreshes are shared, so a burst of requests parses the record once.
- **Real tables (Equal Story only, for now).** `game_rooms`, `game_participants`, `story_contributions`, `stories`, `story_players`, `story_parts`. A change opens a transaction and locks only that room's row (`SELECT ... FOR UPDATE`). Polls read a single indexed row. Rooms older than 48 hours are deleted when a new room is made; saved stories stay.
- **Migrations** live in `server/pgstore.ts` (`MIGRATIONS`), run under an advisory lock, and are recorded in `schema_migrations`. Add a new entry with the next `id`; never edit an old one.
- **Names are fetched before a transaction opens** (`names()` in `storystore.ts`). Doing it inside a transaction can use up the connection pool and deadlock under load.
- **Measured** (300 concurrent story polls, one process, local Postgres): 14.6 ms each on the file store with 4,000 accounts; 0.8 ms on Postgres with 4,000 accounts and 1.2 ms with 20,000.
- **Not done:** users, sessions, groups and the rest are not tables yet. That is the next storage step. The test suite (`tests/api/*`) will catch regressions on both stores.

## 4c. Equal Story

A turn-based storytelling game inside Equal Chat. A host makes a room, friends join by QR code or code, and each person adds a part in their own way (type, voice, sign, picture cards or the phrase board).

| Route | Who | Does |
| --- | --- | --- |
| `POST /api/story/rooms` `{ mode }` | anyone signed in | Make a room (`funny`, `adventure`, `friendship`, `random`) |
| `GET /api/story/rooms/:code?since=v` | anyone signed in | The room. Members get `{ unchanged: true }` if `v` matches. Outsiders get a small preview |
| `POST /api/story/rooms/:code/join` | anyone | Join (2 to 6 people) |
| `.../prefs` `{ input, output[] }` | member | Their way of contributing and how they receive the story |
| `.../start` | host | Needs at least 2 people. Picks a starter sentence |
| `.../contribute` `{ text, input }` | the person whose turn it is | Add a part (200 characters, basic word filter) |
| `.../skip`, `.../undo` | skip: current player or host; undo: author of the latest part | No penalty; take back your last part |
| `.../vote-end`, `.../end`, `.../leave` | member / host / member | Everyone agreeing, or the host, finishes and saves the story |
| `.../report` `{ n, reason }` | member | Goes to the admin reports list |
| `GET /api/story/shelf` | anyone | Stories the person took part in |

The engine in `server/story.ts` is plain functions over a room object, so rules are easy to test (`tests/story.test.ts`). The web screen (`src/screens/Story.tsx`) polls every 2 seconds. Rules baked in: no timers, no scores, no flashing, every control a real button, the story is an `aria-live` region, and each part keeps how it was made. Not built: AI finale, poster, reactions, in-app switch scanning, push instead of polling.

## 5. Sarvam voice API (server done, client not wired)

All routes need a signed-in user and are limited to **30 calls/minute per person**. `SARVAM_AI_API_KEY` stays on the server.

| Route | Body | Returns |
| --- | --- | --- |
| `GET /api/voice/status` | none | `{ sarvam: boolean }` (is a key configured) |
| `POST /api/voice/stt?lang=ta` | Raw audio (`audio/webm`, `ogg` or `wav`, max 1.5 MB) | `{ text, lang }` |
| `POST /api/voice/speak` | `{ text, lang }` (text capped at 1,000 chars) | `{ audio (base64 wav), mime }` |
| `POST /api/voice/relay` | `{ text, from, targets: [{ id, lang, audio? }] }` (max 12 targets) | `{ original, from, results: [{ id, lang, text, via, audio?, mime?, audioFallback? }] }` |

- **Relay** translates once per target language (cached within the request) and optionally speaks each version. `via` is `sarvam`, `same` (same language, no call) or `fallback` (Sarvam failed, so the normal translator was used).
- **Failure contract.** On a Sarvam failure the response includes `fallback: 'device'` (except for `bad-language`). **The client must then use the browser or device voice.** Error `kind` is one of `no-key`, `quota`, `bad-language`, `upstream`.
- **Languages** (`SARVAM_LANG` in `server/sarvam.ts`): en, hi, ta, te, kn, ml, bn, mr, gu, pa, od.
- **Models.** English to or from Indian language uses `mayura:v1`; Indian to Indian uses `sarvam-translate:v1` (Mayura only covers English pairs). Model names move: `bulbul:v2` is rejected as deprecated. Override with the env vars above.
- **Tests:** [tests/voice.test.ts](../tests/voice.test.ts) fakes `https://api.sarvam.ai`, so no key or credits are needed.
- **Blocker:** the Sarvam account has no credits, so there has been **no live test yet**. Top up, then test each route with a real clip.
- **Not done:** nothing in `src/` calls `/api/voice/*` yet. Wiring the client (push-to-talk recording, Send/Retry/Edit confirm, playback with device-voice fallback) is the main open task.

## 6. Android

### 6a. Capacitor shell (`mobile/`): the shipping path

The same web app packaged as an APK. Camera, mic, vibration and notification permissions are declared. Models and wasm are bundled, so signs are read offline.

```bash
npm ci
npm run mobile:apk     # vite build --mode mobile -> copy wasm -> cap sync -> gradlew assembleDebug
# -> mobile/app/build/outputs/apk/debug/app-debug.apk   (~58 MB)
```

- App id `app.equalchat.room`, WebView scheme `https` (origin `https://localhost`). The server already allows these origins through CORS (`APP_ORIGINS` in `server/api.ts`).
- `.env.mobile` -> `VITE_API_BASE` is currently the old AnyWay deployment. **Change it to your own deployment before shipping.**
- `src/apiBase.ts` rewrites every `/api/...` fetch to `VITE_API_BASE`.
- Needs `mobile/local.properties` with `sdk.dir=<Android SDK>` (git-ignored; `android/setup.sh` writes it), JDK 17-21.
- Debug with Android Studio: `npx cap open android`.
- **Test without a phone (Android emulator, Apple Silicon):**

```bash
sdkmanager "emulator" "system-images;android-35;google_apis;arm64-v8a"
avdmanager create avd -n equalchat_api35 -k "system-images;android-35;google_apis;arm64-v8a" -d pixel_7
emulator -avd equalchat_api35 -no-audio &       # first boot takes about 30 s, the app a little longer to draw
adb install -r mobile/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n app.equalchat.room/.MainActivity
adb exec-out screencap -p > shot.png            # look at the screen
adb logcat -d | grep -i chromium                # WebView errors
```

  Checked this way: the APK installs, launches and draws the landing page. Edge-to-edge is forced on (`adjustMarginsForEdgeToEdge: "force"` in `capacitor.config.json`) because Android 15 draws apps under the status bar. Still to check: the status bar icon colour on a light page, the camera and microphone prompts, and the sign reader.
- **"Failed to fetch" in the app** means the APK cannot reach its server. The shipped `.env.mobile` points at the old AnyWay deployment, which has no CORS headers for the app (its preflight gets a 401), so the WebView blocks every call. Point the app at a server that runs this repo's code. To test on the emulator against your own computer:

```bash
echo 'VITE_API_BASE=http://localhost:5173' > .env.mobile.local   # git-ignored, overrides .env.mobile
npm run dev -- --host 127.0.0.1 &                                # API + web, on your Postgres if DATABASE_URL is set
adb reverse tcp:5173 tcp:5173                                    # the emulator's localhost -> this computer
npm run mobile:apk && adb install -r mobile/app/build/outputs/apk/debug/app-debug.apk
```

  Debug builds allow cleartext HTTP (`mobile/app/src/debug/AndroidManifest.xml`); release builds do not. Verified this way on the emulator: one-tap guest account, chat list, Nexconn connect, Equal Story room with QR. Before shipping, deploy the server and set `VITE_API_BASE` in `.env.mobile` to its HTTPS address.
- Release: create a keystore (never commit it), add a `signingConfigs` block in `mobile/app/build.gradle`, then `./gradlew assembleRelease`.

**Known gaps**

- Push: web push does not work in a WebView. Needs Firebase Cloud Messaging and your own `google-services.json`.
- Browser speech recognition is missing in WebView. This is the reason for the Sarvam routes.
- Voice notes and photo descriptions download their AI models on first use (internet needed once).

### 6b. Native Kotlin app (`android/`): reference only

Kotlin + Compose + CameraX + MediaPipe Tasks + ONNX Runtime Mobile. It ports only the camera -> points -> ONNX -> words path from `src/sign.ts`. No chat, calls or accounts. Keep it as the fast-sign-reader reference, or remove it. Models are not duplicated: Gradle's `copyModels` copies them from `public/models` at build time.

```bash
android/setup.sh                 # once: JDK 21 + Android SDK 36 + local.properties
cd android && ./gradlew assembleDebug      # -> build/app/outputs/apk/debug/app-debug.apk
./gradlew testDebugUnitTest      # SignMath unit tests
```

Phone needs Android 8.0+ and 64-bit ARM. On Xiaomi/POCO/HyperOS, enable *Install via USB* or you will see `INSTALL_FAILED_USER_RESTRICTED`.

## 7. Work left (from [docs/ADDONS-VALIDATION.md](ADDONS-VALIDATION.md))

| # | Item | State |
| --- | --- | --- |
| P0-1 | Android APK shell | Built. Needs a signed release, Firebase push, and a real-phone test |
| P0-2 | **Equal Room** (QR join, mode per person) | **Not built as a chat room.** Equal Story (section 4c) already has QR joining, per-person ways of contributing and per-person output settings; Equal Room still needs the Nexconn group chat wiring and message translation per person |
| P0-3 | Sarvam voice pipeline | Server built and tested. Client not wired. Live test blocked on credits |
| P0-4 | Message cards | Sender and "how it was sent" exist (`src/origin.ts`). Need one card showing translation plus original |
| P0-5 | Confirm before send | Sign flow already confirms. Voice needs Send / Retry / Edit and distinct vibrations |
| P1 | Offline table mode, quick phrases, turn indicator, blind controls | Mixed. Turn indicator not built |

### Risks to test on a real iQOO phone

1. Sign-reading speed inside WebView (wasm on CPU). If it lags, move the reader to the native module (`android/`).
2. MediaPipe GPU delegate inside WebView. Fall back to CPU if it fails.
3. Microphone capture and `MediaRecorder` formats for the clips sent to Sarvam (`webm`/`ogg` accepted; check each device).

### Housekeeping

- **Licence mismatch:** the repo is GPL-3.0, but `docs/write-up.html` says MIT. Fix before submitting.
- **Eligibility:** the AnyWay Chat base is declared in the README. Get the organisers' written answer on reuse.
- `CONTRIBUTING.md` still has the old clone URL and `cd Equal Chat-Chat`. Fix the paths.
- The README says "103 automated tests". Re-count: there are now about 123 (120 pass on the file store; 122 on Postgres).
- Production readiness gaps: users and sessions are not tables; story rooms use polling, not push; rate limits are in memory per process (not shared across serverless instances); no monitoring or CI build for the APKs; accessibility not yet validated with disabled users.

## 8. Rules of the road

- **Accessibility is the product.** Read [ACCESSIBILITY.md](../ACCESSIBILITY.md). Test any UI change in all four modes (deaf, blind, can't speak, talk & type), on a phone-sized screen and by keyboard.
- **No camera or microphone data leaves the device** unless the feature clearly needs it, and the README privacy section must stay true. Sarvam voice sends audio to Sarvam through our server, so say so in [PRIVACY.md](../PRIVACY.md) when the client ships.
- **Secrets stay on the server.** Only the Nexconn App Key is public. Never put the App Secret, `DATA_KEY` or the Sarvam key in `src/`, `mobile/` or `android/`.
- **Be honest in the UI and docs.** Don't describe a feature as working until it is.
- Plain words in the UI. Keep PRs to one change, with screenshots for visual ones and a note on how you tested.
- Commit style so far: short, imperative, one thing per commit (for example "Add Sarvam voice API").

## 9. Quick start for a new developer

1. Clone, `npm install`, fill `.env.local`, `npm run dev`, open `/try`.
2. Run `npm run typecheck && npm run lint && npm test`.
3. Read `server/api.ts` (routes) and `src/sign.ts` (sign reader) first.
4. Pick from section 7. The best first task is wiring the client to `/api/voice/*`.
