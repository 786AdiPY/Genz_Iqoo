#!/usr/bin/env bash
# Equal Chat (Android) — one-shot local setup for macOS. Safe to re-run.
#   chmod +x android/setup.sh && android/setup.sh
set -uo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
info() { printf "\n\033[1;34m==> %s\033[0m\n" "$*"; }
ok()   { printf "\033[1;32m  ✓ %s\033[0m\n" "$*"; }

[[ "$(uname)" == "Darwin" ]] || { echo "macOS only; see android/README.md for other systems."; exit 1; }
command -v brew >/dev/null 2>&1 || { info "Installing Homebrew"; /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"; eval "$(/opt/homebrew/bin/brew shellenv 2>/dev/null || /usr/local/bin/brew shellenv)"; }
BREW_PREFIX="$(brew --prefix)"

# JDK 17-21 (Gradle / AGP do not support 22+)
need_jdk=1
JHOME="$(/usr/libexec/java_home 2>/dev/null || true)"
if [[ -n "$JHOME" ]]; then
  JV="$("$JHOME/bin/java" -version 2>&1 | head -1 | grep -oE '[0-9]+' | head -1)"
  [[ "${JV:-0}" -ge 17 && "${JV:-0}" -le 21 ]] && need_jdk=0
fi
[[ $need_jdk -eq 1 ]] && { info "Installing Temurin JDK 21"; brew install --cask temurin@21; }
ok "JDK: $(/usr/libexec/java_home 2>/dev/null)"

# Android SDK command-line tools + the exact components the app needs
command -v sdkmanager >/dev/null 2>&1 || { info "Installing Android command-line tools"; brew install --cask android-commandlinetools; }
export ANDROID_SDK_ROOT="${ANDROID_SDK_ROOT:-$BREW_PREFIX/share/android-commandlinetools}"
info "Installing SDK components (platform-tools, android-36, build-tools 36)"
yes | sdkmanager --sdk_root="$ANDROID_SDK_ROOT" "platform-tools" "platforms;android-36" "build-tools;36.0.0"
yes | sdkmanager --sdk_root="$ANDROID_SDK_ROOT" --licenses >/dev/null 2>&1
ok "SDK ready at $ANDROID_SDK_ROOT"

# Tell Gradle / Android Studio where the SDK is
echo "sdk.dir=$ANDROID_SDK_ROOT" > "$HERE/local.properties"
ok "Wrote android/local.properties"

cat <<MSG

────────────────────────────────────────────────────────────────
✅ Setup complete.
  Build the APK:   cd android && ./gradlew assembleDebug
  Install on phone: cd android && ./gradlew installDebug
  Or open the android/ folder in Android Studio and press Run.
  APK: build/app/outputs/apk/debug/app-debug.apk
────────────────────────────────────────────────────────────────
MSG
