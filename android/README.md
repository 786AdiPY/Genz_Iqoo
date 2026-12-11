# Equal Chat: native Android app

Native Android port of the on-device **ISL sign reader** from the web app. Same models, same pipeline, no browser.

| Layer | Tech | Where |
| --- | --- | --- |
| App + UI | Kotlin + Jetpack Compose (Material 3) | `MainActivity.kt`, `ui/SignScreen.kt` |
| Live camera | CameraX (`Preview` + `ImageAnalysis`, RGBA frames) | `ui/SignScreen.kt`, `SignViewModel.kt` |
| Hand + body points | MediaPipe Tasks Vision (same `.task` files as the web app) | `sign/SignModel.kt` |
| Sign model | ONNX Runtime Mobile running `isl_signs.onnx` | `sign/SignModel.kt` |
| Sign logic | Ports of `src/sign.ts` (segmenting, `rawPoints`, top-3 guesses, framing tips) | `sign/SignReader.kt`, `sign/SignMath.kt` |
| Build / debug / deploy | Android Studio + Gradle (Kotlin DSL, wrapper included) | this folder |

Camera frames are processed on the phone; nothing is uploaded.

## Model files: one copy

The models are **not** duplicated. Gradle's `copyModels` task copies them from `../public/models` into the APK's
`assets/models/` at build time, so the web app and the Android app always ship the same model.

## Build the APK (same flow as `myserver_app`)

```bash
android/setup.sh                      # once: JDK 21 + Android SDK 36 + writes local.properties
cd android
./gradlew assembleDebug               # -> ../build/app/outputs/apk/debug/app-debug.apk
./gradlew installDebug                # build + install on the connected phone
./gradlew testDebugUnitTest           # JVM unit tests (SignMath)
```

- The build output is redirected to `<repo>/build/` (git-ignored), so the APK is at
  **`build/app/outputs/apk/debug/app-debug.apk`**, like `myserver_app`. APKs are never committed.
- To share a build: send `app-debug.apk`; on the phone allow *Install unknown apps* for the app you open it from.
- **Android Studio:** *File → Open →* the `android/` folder (not the repo root), let Gradle sync, pick the phone, press Run.
  `local.properties` (SDK path) is machine-specific and git-ignored; `setup.sh` or Android Studio creates it.
- Needs JDK 17–21 (Gradle/AGP do not support 22+) and Android SDK platform 36. Phone: Android 8.0+ (API 26), 64-bit ARM.
- Xiaomi / POCO / HyperOS: turn on *Developer options → Install via USB*, or installs fail with `INSTALL_FAILED_USER_RESTRICTED`.
- Release: `./gradlew assembleRelease` currently signs with the debug key. Add a real keystore through the git-ignored
  `key.properties` before publishing.

## Not yet ported from the web app

This first migration covers the camera → points → ONNX → words → sentence → speech path. Still web-only:
Nexconn chat and calls, accounts, the demo "Try" flow, the blind voice assistant, speech-to-text, picture-phrase board,
the sign dictionary/lab, "learns your own signs", and push notifications.
