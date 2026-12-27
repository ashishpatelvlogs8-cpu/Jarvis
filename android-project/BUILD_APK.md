# Building the Real JARVIS Android APK

This package contains the complete Android build project for **JARVIS Voice Assistant** (`v1.2.0`, package ID `com.jarvis.voiceassistant`).

No API keys or secrets are stored inside this Android project. All AI requests stay securely on the hosted HTTPS server:
`https://ais-pre-qghxo4mxpjtrsmzilgzzrw-1004977718669.asia-southeast1.run.app`

## What's Inside
- `settings.gradle.kts`, `build.gradle.kts`, `gradle.properties` — Gradle 8.9 / Kotlin 2.0 / SDK 35 config
- `app/build.gradle.kts` — App ID, version `1.2.0` (`versionCode 10200`), signing support via env vars
- `app/src/main/AndroidManifest.xml` — HTTPS-only (`usesCleartextTraffic="false"`), `INTERNET`, `RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS`, `POST_NOTIFICATIONS`, `VIBRATE`
- `app/src/main/java/com/jarvis/voiceassistant/MainActivity.kt` — Secure WebView wrapper with origin-scoped mic permission prompt & external link routing
- `app/src/main/assets/offline.html` — Offline fallback page
- `app/src/main/res/mipmap-xxhdpi/` & `mipmap-xxxhdpi/` — JARVIS launcher icons
- `app/src/main/res/xml/network_security_config.xml` — HTTPS enforcement
- `twa-manifest.json` — Optional Bubblewrap Trusted Web Activity config
- `.github/workflows/build-apk.yml` — Automated cloud APK build on GitHub Actions

---

## Option 1: Easiest — Build on GitHub Actions (No Local Install Needed)
1. Unzip this archive and upload its contents to a new GitHub repository (including the hidden `.github/workflows/build-apk.yml` file).
2. Open the **Actions** tab on GitHub — the **Build JARVIS Android APK** workflow runs automatically (or click **Run workflow**).
3. When it finishes (~2–3 minutes), download **`JARVIS-debug-apk`** (`app-debug.apk`) from the **Artifacts** section.
4. *(Optional for signed release APK)* Add these 4 GitHub Repository Secrets under **Settings → Secrets and variables → Actions**:
   - `ANDROID_KEYSTORE_BASE64` — base64 string of your `.keystore` file
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_KEY_ALIAS`
   - `ANDROID_KEY_PASSWORD`

---

## Option 2: Build with Android Studio
1. Install **Android Studio** (with Android SDK 35 & JDK 17).
2. Open this folder (`File → Open…`).
3. Wait for Gradle sync to finish.
4. Build an installable APK:
   - **Test APK:** `Build → Build Bundle(s) / APK(s) → Build APK(s)`
   - **Signed Release APK:** `Build → Generate Signed Bundle / APK → APK` (create or select your `.jks`/`.keystore` file).

---

## Option 3: Build via Command Line (JDK 17 + Gradle 8.9 + Android SDK 35)
```bash
# Generate a signing keystore once (keep this file private!)
keytool -genkeypair -v -keystore jarvis-release.keystore \
  -alias jarvis -keyalg RSA -keysize 2048 -validity 10000

# Build a debug APK (no keystore required)
gradle assembleDebug

# OR build a signed release APK
export ANDROID_KEYSTORE_PATH="$PWD/jarvis-release.keystore"
export ANDROID_KEYSTORE_PASSWORD="your-keystore-password"
export ANDROID_KEY_ALIAS="jarvis"
export ANDROID_KEY_PASSWORD="your-key-password"
gradle assembleRelease
```
Output APK path:
- Debug: `app/build/outputs/apk/debug/app-debug.apk`
- Release: `app/build/outputs/apk/release/app-release.apk`

---

## Option 4: Build as a Trusted Web Activity (Bubblewrap)
```bash
npm install -g @bubblewrap/cli
bubblewrap build
```
Uses `twa-manifest.json` in this folder.

---

## Installing the APK on Your Android Phone
1. Copy or download the `.apk` file onto your Android device.
2. Tap the `.apk` file in **Downloads** or **Files**.
3. If prompted, allow **Install unknown apps** for Chrome or Files.
4. Tap **Install**, open **JARVIS**, and grant **Microphone** permission when asked.
