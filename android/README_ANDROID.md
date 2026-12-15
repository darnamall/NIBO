# NIBO Android Studio Project

> **Build Status Disclosure**  
> This sandbox environment does **not** include Java/JDK, Gradle, Android SDK, `adb`, or an Android emulator. **No APK or AAB binary has been compiled here.**  
> Everything below is a complete, ready-to-compile Gradle Kotlin DSL Android Studio project with generated NIBO icons, splash screen, localized resources, network security policies, runtime permission flows, and the native `FloatingNiboService` overlay.

---

## Project Specifications

| Setting | Value |
| --- | --- |
| Application ID | `com.nibo.companion` (debug suffix: `.debug`) |
| App Name | `NIBO` |
| Version | `1.0.0` (`versionCode = 1`) |
| Android Gradle Plugin | `8.7.2` |
| Kotlin | `2.0.21` |
| Gradle Wrapper Target | `8.9` |
| `compileSdk` / `targetSdk` | `35` (Android 15) |
| `minSdk` | `26` (Android 8.0) |
| Default `NIBO_APP_URL` | `https://ais-pre-pkna7jcfipeprnbpa7ae7y-623278137648.europe-west2.run.app` |

---

## What Is Included

- **Gradle Build System**: `settings.gradle.kts`, `build.gradle.kts`, `gradle.properties`, `gradle/wrapper/gradle-wrapper.properties`, `app/build.gradle.kts`, `app/proguard-rules.pro`, `keystore.properties.example`.
- **Native Kotlin Host**:
  - `MainActivity.kt` — AndroidX `AppCompatActivity` + `installSplashScreen()`, hardened `WebView` (`MIXED_CONTENT_NEVER_ALLOW`, SSL errors strictly cancelled), Firebase Auth Google Sign-In popup support, `OnBackPressedCallback`, offline fallback screen with Retry, runtime `RECORD_AUDIO` and `POST_NOTIFICATIONS` prompts with rationale dialogs, and origin-checked `NiboAndroid` JS bridge.
  - `FloatingNiboService.kt` — Draggable circular NIBO bubble (`TYPE_APPLICATION_OVERLAY`), clamped to screen bounds, quick action pill (**Talk** / **NIBO** / **Hide**), API 34+ `FOREGROUND_SERVICE_TYPE_SPECIAL_USE`, ongoing silent notification with custom monochrome vector icon.
- **Generated Launcher & Splash Assets**:
  - `mipmap-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/ic_launcher.png`
  - `mipmap-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/ic_launcher_round.png`
  - `mipmap-anydpi-v26/ic_launcher.xml` & `ic_launcher_round.xml`
  - `drawable-nodpi/ic_nibo_foreground.png` (432×432 adaptive icon safe zone)
  - `drawable-nodpi/ic_nibo_splash.png` (512×512 circular splash emblem)
  - `drawable/ic_floating_notification.xml` (24dp monochrome vector icon)
- **Localization & Themes**:
  - `values/strings.xml` (English), `values-ar/strings.xml` (Arabic), `values-fr/strings.xml` (French)
  - `values/colors.xml`, `values/themes.xml`, `values-night/themes.xml`
- **Network Security**:
  - Release (`src/main/res/xml/network_security_config.xml`): HTTPS-only (`cleartextTrafficPermitted="false"`).
  - Debug (`src/debug/res/xml/network_security_config.xml`): Permits cleartext only for `localhost`, `127.0.0.1`, and `10.0.2.2`.

---

## 1. Prerequisites

Install on your development machine:
- **Android Studio Ladybug (2024.2+)** (includes JDK 17)
- **Android SDK Platform 35** & **Build Tools 35.0.0**
- Optional CLI tools: `gradle` 8.9+ and `adb` (Android Platform Tools)

> Note: A binary `gradle-wrapper.jar` is not committed in this repo. Opening `/android` in Android Studio automatically downloads Gradle 8.9 using `gradle/wrapper/gradle-wrapper.properties`. To generate CLI wrapper scripts locally, run `gradle wrapper` inside `/android`.

---

## 2. Configure Your Live NIBO Server URL

The Android app loads the full-stack NIBO web application (which serves Gemini AI, TTS, and Firebase integration securely from the backend).

Default URL in `android/app/build.gradle.kts`:
```
https://ais-pre-pkna7jcfipeprnbpa7ae7y-623278137648.europe-west2.run.app
```

To point to a custom production URL without editing Gradle files, pass `-PNIBO_APP_URL`:
```bash
./gradlew assembleRelease -PNIBO_APP_URL=https://your-nibo-domain.example
```

---

## 3. Build a Debug APK

From Android Studio:
1. **File → Open** → select the `/android` folder.
2. Wait for Gradle Sync to complete.
3. **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
4. Output path:
   ```
   android/app/build/outputs/apk/debug/app-debug.apk
   ```

Or from the command line (inside `/android` after running `gradle wrapper` or using Android Studio's Gradle):
```bash
./gradlew assembleDebug
```

---

## 4. Build a Signed Release APK & Google Play AAB

1. Create an upload keystore (keep it private, never commit it):
   ```bash
   keytool -genkey -v -keystore nibo-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias nibo
   ```
2. Copy `android/keystore.properties.example` to `android/keystore.properties` and fill in your paths and passwords.
3. Build:
   ```bash
   # Release APK (direct install)
   ./gradlew assembleRelease
   # -> android/app/build/outputs/apk/release/app-release.apk

   # Android App Bundle (Google Play Store)
   ./gradlew bundleRelease
   # -> android/app/build/outputs/bundle/release/app-release.aab
   ```

---

## 5. Install on an Android Phone

Using `adb`:
```bash
adb devices
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

Or copy `app-debug.apk` to your phone, tap it, and allow **Install unknown apps** for your file manager.

---

## 6. Verification Checklist on a Physical Device

- **Splash & Icon**: Confirm NIBO circular emblem appears on launch and in the app launcher.
- **Gemini AI Chat**: Send a message in Home / Chat and verify backend reply returns.
- **Voice Chat & Microphone**: Tap Talk → verify native rationale dialog appears → grant `RECORD_AUDIO` → test speech input and audio output.
- **Firebase Auth**: Sign in with Google → confirm popup dialog opens and closes cleanly back to NIBO.
- **Floating NIBO Overlay**: Open **Profile → Android & Floating NIBO Module** → tap **Enable Floating NIBO** → grant **Display over other apps** in Android Settings → grant notification permission (Android 13+) → drag the floating bubble, tap **Talk** to return straight to Voice Chat, tap **Hide** to stop the service.
- **Offline Fallback**: Enable Airplane Mode and reload → verify native offline screen with **Retry** button appears.

---

## 7. Remaining External Configuration Needed

1. **Signing Keystore**: Create `nibo-release.jks` and `android/keystore.properties` for release APK/AAB signing.
2. **Firebase Auth Authorized Domains**: In Firebase Console → Authentication → Settings → Authorized domains, ensure your production HTTPS domain (matching `NIBO_APP_URL`) is listed. (If you ever migrate from WebView Firebase Auth to native Android Google Sign-In SDK, add `google-services.json` and your debug/release SHA-1 fingerprints in Firebase Console.)
3. **Live Payment Provider**: Web subscriptions remain clearly marked as pending until a live billing provider (or Google Play Billing for Play Store builds) is configured.
