# Equal Chat add-ons: validation

Checked against the code in this repo on 11 Dec 2026. "Built" means it compiles and is covered by tests or a build; "On a real phone" is still to do.

| # | Add-on | Verdict | State |
|---|---|---|---|
| P0-1 | Android APK shell (Capacitor) | Aligns, buildable | **Built**: debug APK (58 MB), camera/mic/vibrate/notification permissions, models and wasm bundled for offline signs. Not done: signed release (needs your keystore), Firebase push (needs your Firebase project), real-phone test |
| P0-2 | Equal Room (QR join, mode per person) | Aligns, buildable | **Not built.** Reuses groups, pairing QR, per-person modes and language. New screen, per-member prefs, Nexconn group wiring |
| P0-3 | Sarvam voice pipeline | Aligns, buildable | **Server built and tested**: `/api/voice/stt`, `/speak`, `/relay`, `/status`; key stays on the server; falls back to the device voice and the normal translator. Client not wired. **Live test blocked: the Sarvam account has no credits** |
| P0-4 | Message cards | Partly exists | Sender and how-it-was-sent exist (`src/origin.ts`). Need one card with translation plus original |
| P0-5 | Confirm before send | Partly exists | Sign flow already shows before sending. Voice needs Send / Retry / Edit and distinct vibrations |
| P1 | Offline table mode, quick phrases, turn indicator, blind controls | Mixed | Face-to-face mode, phrase board and "Hey Chat" exist. Offline signs now work (wasm bundled). Offline voice needs an installed device voice. Turn indicator not built |

## Corrections to the brief

- **Sarvam model names move.** `bulbul:v2` is rejected as deprecated; `bulbul:v3`, `saaras:v3` and the translate models are accepted. Mayura only covers English to or from an Indian language, so Tamil to Hindi uses Sarvam-Translate (implemented that way). Override with `SARVAM_STT_MODEL`, `SARVAM_TTS_MODEL`, `SARVAM_TTS_SPEAKER`.
- **Capacitor and the native app.** The repo also has a native Kotlin app (`android/`), which reads signs only. For this brief, Capacitor is the right base: it carries chat, rooms and calls on day one. Keep the native app as the fast-sign-reader reference, or remove it.
- **Licence.** The repo is GPL-3.0 (README, LICENSE) but `docs/write-up.html` says MIT. Fix the write-up before submitting.
- **Eligibility.** The base is declared in the README. Get the organisers' written answer on reuse, as the brief says.

## Risks to test on a real iQOO phone

1. Sign reading speed inside WebView (wasm, CPU). If it lags, switch the reader to the native module.
2. MediaPipe's GPU delegate inside WebView; fall back to CPU if it fails.
3. Microphone capture and `MediaRecorder` formats for the push-to-talk clips Sarvam receives.
