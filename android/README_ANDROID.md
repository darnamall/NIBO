# NIBO Android Studio Project

> **Build status:** The source project is prepared, but no APK/AAB has been compiled or tested on a physical device yet. Use the Android Studio steps or the GitHub Actions workflow below to produce a debug APK.

## Project specifications

| Setting | Value |
| --- | --- |
| Application ID | `com.nibo.companion` (debug suffix: `.debug`) |
| App name | `NIBO` |
| Version | `1.0.0` |
| Android Gradle Plugin | `8.7.2` |
| Kotlin | `2.0.21` |
| Gradle | `8.9` |
| compileSdk / targetSdk | `35` |
| minSdk | `26` |

## Floating NIBO interaction

The Android overlay is designed around the selected minimal interaction:

1. When enabled, only the small circular NIBO robot is visible above other apps.
2. Drag the robot to move it around the screen.
3. Tap the robot once to expand the compact NIBO panel.
4. The expanded panel offers **Talk** (opens NIBO voice chat), **Open chat**, **Collapse**, and **Hide**.
5. **Collapse** returns to the single-robot bubble. **Hide** stops the foreground service and removes the overlay.
6. The overlay does not secretly activate the microphone. Voice interaction happens in the main NIBO app after the user taps Talk and grants microphone permission if needed.

The overlay requires the user to explicitly grant Android's **Display over other apps** permission. Android 13+ may also request notification permission for the foreground service notification.

## Included native files

- `MainActivity.kt`: WebView host, hardened HTTPS handling, permission prompts, voice deep-link event, and origin-checked JavaScript bridge.
- `FloatingNiboService.kt`: draggable robot bubble and expandable native companion panel.
- `AndroidManifest.xml`: overlay and foreground-service declarations.
- Localized strings: English, Arabic and French.
- Launcher and splash assets.

## Build locally with Android Studio

1. Install Android Studio with JDK 17.
2. Install Android SDK Platform 35 and Build Tools 35.0.0.
3. Open the repository's `android/` directory in Android Studio.
4. Wait for Gradle sync.
5. Choose **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

Expected debug APK:
`android/app/build/outputs/apk/debug/app-debug.apk`

The project does not commit the binary Gradle wrapper JAR. Android Studio can import the Gradle project; alternatively install Gradle 8.9 and run these commands from `android/`:

```bash
gradle :app:assembleDebug
gradle :app:bundleRelease
```

## Build with GitHub Actions

A workflow is included at `.github/workflows/android-debug.yml`. Push this branch or open a pull request to run the Android debug build. If successful, download the `nibo-debug-apk` artifact from the workflow run.

## Server URL

The app uses `NIBO_APP_URL` from `android/app/build.gradle.kts`. Set a production HTTPS URL when building:

```bash
gradle :app:assembleDebug -PNIBO_APP_URL=https://your-nibo-domain.example
```

Do not place Gemini API keys or other private credentials in this Android project.

## Release signing

For a signed release, create a private upload keystore and configure `android/keystore.properties` locally. Never commit the keystore or its passwords. Then run:

```bash
gradle :app:assembleRelease
gradle :app:bundleRelease
```

## Physical-device test checklist

- Install the debug APK.
- Open NIBO and sign in or continue as guest.
- In Profile, enable Floating NIBO and grant overlay permission.
- Return to another app: only the small NIBO robot should remain visible.
- Drag the robot, tap it to expand the panel, test Talk and Open chat, collapse it, and Hide it.
- Confirm the microphone is requested only after choosing Talk.
- Test on Android 8 through a recent Android version where possible.

## Remaining external setup

- Deploy the NIBO web app/backend to a stable HTTPS URL and set `NIBO_APP_URL` to that URL.
- Confirm the production hostname is authorized in Firebase Authentication.
- Configure real billing only when a payment provider is selected.
- Generate and securely store a release signing keystore before distributing a release build.
