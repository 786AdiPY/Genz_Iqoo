# Equal Chat: Android app (Capacitor shell)

The same web app, packaged as an APK so it installs like any app. Camera, microphone, vibration and notification
permissions are declared; the sign reader's models **and** WebAssembly files are inside the APK, so signs are read with no internet.

```bash
npm ci
npm run mobile:apk        # builds the web app (mobile mode), syncs it into mobile/, runs Gradle
# -> mobile/app/build/outputs/apk/debug/app-debug.apk
```

- `mobile/local.properties` needs `sdk.dir=<Android SDK>` (Android Studio or `android/setup.sh` writes it). JDK 17-21.
- `.env.mobile` sets `VITE_API_BASE`, the server the app talks to (accounts, Nexconn tokens, Sarvam voice). The server lets
  the app's origin (`https://localhost`) through CORS. Change it to your own deployment before shipping.
- The app calls the server only for account, chat and voice features. Camera pictures never leave the phone.
- Open `mobile/` in Android Studio to run or debug (`npx cap open android`).
- To publish: create a keystore (kept out of git), add a `signingConfigs` block in `mobile/app/build.gradle`, then `./gradlew assembleRelease`.

## Known gaps

- **Push notifications:** web push does not work inside an Android WebView. Needs Firebase Cloud Messaging and your own `google-services.json`.
- **Browser speech recognition** is missing in WebView; use the server's Sarvam routes (`/api/voice/*`).
- Voice notes and photo descriptions download their AI models on first use (needs internet once).
