# NEXORA MUSIC — Setup, Packaging, Compliance & Test Plan

## 1. Architecture Summary
- **Web / PWA (`src/`, `public/`, `vite.config.ts`)**: React 19, TypeScript, Vite, Tailwind CSS v4, IndexedDB (`idb`), Web Audio API 5-band Equalizer, HTMLAudioElement, Media Session API, and `vite-plugin-pwa`.
- **Shared Backend (`server.ts`, `server/providers.ts`)**: Express API proxy with `helmet`, `express-rate-limit`, `zod` validation, and SSRF protection. Provider API keys remain strictly server-side.
- **Cloud Sync (`firebase-applet-config.json`, `firestore.rules`)**: Firebase Authentication (Google Sign-In) and Cloud Firestore with owner-scoped rules, PII isolation (`/users/{uid}/private/info`), and server timestamps.
- **Android Native (`android/`)**: Kotlin, Jetpack Compose, AndroidX Media3 `ExoPlayer` + `MediaSessionService`, Room database, and Scoped Storage `MediaStore` scanner.

## 2. Music Provider Configuration Guide
Set credentials strictly in server environment variables (never prefix with `VITE_` or bundle into APKs):
- `JAMENDO_CLIENT_ID`: Register at https://developer.jamendo.com/ for Creative Commons API v3.0 search.
- `YOUTUBE_DATA_API_KEY`: Enable YouTube Data API v3 in Google Cloud Console. Used strictly for video search; playback uses the official visible `youtube-nocookie.com/embed/{videoId}` player only.
- `LICENSED_CATALOG_API_URL` & `LICENSED_CATALOG_API_KEY`: Partner HTTPS endpoint for authorized commercial catalogs.
- `FUTURE_PROVIDER_NAME`, `FUTURE_PROVIDER_API_URL`, `FUTURE_PROVIDER_API_KEY`: Extensible contract for future authorized APIs.

## 3. Android APK Build Instructions
1. Open `/android` in Android Studio Ladybug+ (JDK 17, Gradle 8.7+, `minSdk = 26`, `targetSdk = 35`).
2. Add your `google-services.json` (from Firebase Console) into `android/app/` to share the same Firebase project.
3. Add dependencies: `media3-exoplayer`, `media3-session`, `room-runtime`, `room-ktx`, `compose-material3`, `firebase-auth`, `firebase-firestore`.
4. Build debug APK: `./gradlew assembleDebug` → `android/app/build/outputs/apk/debug/app-debug.apk`.
5. For Play Store release, configure signing keystore and run `./gradlew bundleRelease`.

## 4. Windows Desktop Installation & Optional Tauri Strategy
- **Recommended (Zero Install Overhead)**: Open the deployed HTTPS URL in Microsoft Edge or Google Chrome → click **Install App** in the NEXORA sidebar (or address bar install icon) to launch as a standalone Windows desktop app with Media Session keys support.
- **Optional Tauri v2 Wrapper**: Initialize `src-tauri` pointing `frontendDist` to `../dist` and `devUrl` to `http://localhost:3000`. Note: Tauri desktop builds still require running the shared Express backend remotely via HTTPS so API keys stay off the client binary.

## 5. Privacy Policy Template
- **No ads, no third-party ad trackers, no unauthorized scraping or DRM circumvention.**
- **Local audio files**: Stay exclusively in your device storage / browser IndexedDB and are never uploaded.
- **Account data (optional Google Sign-In)**: Only display name, verified email (isolated in `/private/info`), playlists, favorites, history metadata, devices, and equalizer preferences are stored in Cloud Firestore.
- **Account deletion**: Users can clear local storage or delete all cloud Firestore records directly from **Settings → Privacy & Security**.

## 6. Known Limitations
- Browsers cannot guarantee screen-off background playback identically across all mobile OS power-saving policies; the native Android `MediaSessionService` is required for dependable locked-screen playback.
- Cross-origin streaming audio without permissive CORS headers and YouTube iframe embeds intentionally bypass the Web Audio 5-band Equalizer.
- Browser storage clearing removes IndexedDB-stored imported files; users should retain original copies of local media.
- Live Jamendo and YouTube results require configuring server-side API keys; Nexora never fabricates streaming URLs when keys are absent.
- Optional email/password authentication requires enabling the Email/Password provider in Firebase Console (only Google Sign-In is provisioned automatically).

## 7. Test Execution Status
- **Automated Web/Logic Unit Tests**: Executed via `npx tsx --test` (audio state machine, queue/repeat/shuffle math, YouTube compliance guards, duplicate detection, ID3v2 parser).
- **Android Hardware Checklist (Not Executed in Web Container)**: Physical device verification required for locked-screen playback, Bluetooth headset controls, incoming call audio focus interruption, wired headphone disconnect (`ACTION_AUDIO_BECOMING_NOISY`), and OEM battery optimization behavior.
