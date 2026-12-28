# NEXORA MUSIC — Open-Source Repository Analysis & Architecture Report

> **Date:** December 2026  
> **Scope:** Evaluation of six Android music player repositories to determine the safest, legally compliant, and most maintainable architecture for **NEXORA MUSIC** across **Android (Kotlin + Jetpack Compose + Media3)**, **Web / Windows (React + TypeScript + PWA)**, and a **shared Express + Firebase backend**.

---

## 1. Repository Comparison Matrix

| Repository | Verified License | Language & UI Stack | Audio Engine & Core Features | Streaming / Discovery Sources | YouTube / Policy Compliance | Strengths & Risks |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **[PixelPlayerHQ/PixelPlayerOSS](https://github.com/PixelPlayerHQ/PixelPlayerOSS)** *(FOSS edition; main `PixelPlayer` shifted proprietary around v0.7.0-beta)* | **GPL-3.0-or-later** *(optional `media3-ffmpeg-decoder` is GPL-3.0; TagLib wrapper Apache-2.0)* | 100% Kotlin, Coroutines/Flows, **Jetpack Compose + Material 3**, Hilt, Room, DataStore, WorkManager | **AndroidX Media3 ExoPlayer** (+ optional FFmpeg/MIDI), gapless, crossfade, speed/pitch, MP3/FLAC/AAC/OGG/Opus/WAV/ALAC | Local library, self-hosted **Subsonic / Navidrome / Jellyfin** (Retrofit/OkHttp) | **Compliant** (no unofficial YouTube extraction) | **Strongest architecture blueprint.** Clean modern Compose + Media3 + Room + Hilt separation. Copyleft GPLv3 applies if source code is copied directly. |
| **[ianshulyadav/PixelMusic](https://github.com/ianshulyadav/PixelMusic)** | **GPL-3.0** | 100% Kotlin, Coroutines/Flows, **Jetpack Compose Material 3 Expressive**, Coil, WorkManager | **Media3 ExoPlayer** + FFmpeg (up to 24-bit/192 kHz), gapless, crossfade, 10-band EQ, bass boost, ReplayGain / EBU R128, `MediaLibraryService` (Auto/Cast/Wear OS) | Local files, plus **unofficial YouTube Music & Telegram layers** | **Non-compliant modules present** (unofficial YouTube Music / Telegram audio layers) | Excellent Media3/EQ/ReplayGain/Android Auto reference ideas, **but strictly reject** its unofficial YouTube and Telegram extraction code. |
| **[camachomorales/Noctune](https://github.com/camachomorales/Noctune)** *(lineage: OpenTune / InnerTune / ViMusic)* | **GPL-3.0-or-later** | Kotlin, Material You, ad-free, tracker-free, no Play Services requirement | Local & streaming client; favorites, playlists, listening stats, **LRCLIB** synced lyrics | **Audius** (decentralized independent artists) & **Internet Archive** (public domain / live audio) | **Mixed** — Audius & Internet Archive are legitimate open sources; legacy InnerTune/ViMusic lineage must **not** be copied | **Best legal open-streaming blueprint** for NEXORA. Inspired NEXORA's real `AudiusProvider` and `InternetArchiveProvider` adapters. |
| **[OuterTune/OuterTune](https://github.com/OuterTune/OuterTune)** *(fork of InnerTune)* | **GPL-3.0** | Kotlin, **Jetpack Compose Material 3**, ViewModel, Coroutines/Flow, Room | **Media3 ExoPlayer** (`core` vs `full` build flavors with FFmpeg decoder for ALAC), custom `ffMetadataEx` metadata extractor, Android Auto | Local audio + reverse-engineered **Innertube** (YouTube Music) | **Non-compliant** (reverse-engineered Innertube streaming/caching/downloads) | Clean `core`/`full` flavor idea and metadata extractor concept; **strictly exclude** all Innertube networking, extraction, and caching code. Upstream shows community fork fragmentation/deprecation notices. |
| **Sounder** *(`Sounder-Music-Player/Sounder` requested; search resolved only to [nov0caina/Sounder](https://github.com/nov0caina/Sounder))* | **Unverified** — exact `LICENSE` file could not be confirmed from public search metadata | Kotlin, **Material Design** | Local audio management + online music exploration | Online discovery (exact APIs unverified without inspecting repo root) | Unverified | **Do not copy code** until the repository URL, exact commit history, and root `LICENSE` file are directly audited and confirmed. |
| **[RetroMusicPlayer/RetroMusicPlayer](https://github.com/RetroMusicPlayer/RetroMusicPlayer)** | **GPL-3.0** | Kotlin, MVVM, Coroutines/Flow, **Koin** DI, **XML Views** (not Compose) | Mature ExoPlayer/Media3 local playback, gapless, lock-screen controls, headset/Bluetooth handling, Android Auto/Chromecast | **Strictly local MediaStore** (no online streaming or downloads) | **Compliant** (local only) | Battle-tested UX and playback edge-case reference; XML layout architecture does not align with NEXORA's Jetpack Compose stack. |

*Note on verification scope:* All license tags and stack summaries above were verified from public GitHub metadata and documentation indexed via web search. GitHub tarball/source cloning is not executed in this workspace, so **no code was blindly copied** from any GPL-3.0 or unverified repository.

---

## 2. License Compatibility Report

### Strong Copyleft Warning (GPL-3.0 / GPL-3.0-or-later)
Five of the six repositories (`PixelPlayerOSS`, `PixelMusic`, `Noctune`, `OuterTune`, `RetroMusicPlayer`) are licensed under **GPL-3.0** or **GPL-3.0-or-later**, and the sixth (`Sounder`) has an **unverified license**.

1. **If NEXORA copies or adapts source files from any GPL-3.0 repository directly:**
   - The **entire derived Android application** must be distributed under **GPL-3.0-or-later**.
   - Full corresponding source code, build scripts, and installation instructions must be made available to every APK recipient.
   - Original copyright headers, modification notices, and the full GPL-3.0 license text must be preserved.
   - GPL-3.0 code cannot be combined with proprietary closed-source modules inside the same APK binary.
2. **Optional FFmpeg Decoder Warning:**
   - `org.jellyfin.media3:media3-ffmpeg-decoder` is commonly compiled with **GPL-3.0** flags. Enabling it inside an Android release flavor triggers GPL-3.0 distribution obligations even if all app Kotlin code is clean-room.
   - **Decision:** Keep the FFmpeg decoder **disabled by default** in `android/app/build.gradle.kts` (`enableFfmpegDecoder = false` / `core` flavor). Use Android's built-in hardware/platform codecs via Apache-2.0 **AndroidX Media3** unless you deliberately choose to release the Android app under GPL-3.0.
3. **Why NEXORA Uses Clean-Room Reimplementation + Permissive Dependencies:**
   - Architectural patterns (clean `MediaSessionService`, Room schema, DataStore settings, `Equalizer` effect lifecycle, Audius/Internet Archive REST adapters) are implemented cleanly from official specifications and SDK docs using **Apache-2.0 / MIT / BSD** libraries.
   - This keeps **NEXORA MUSIC** free to distribute under **Apache-2.0** or a commercial license without copyleft conflicts, while keeping full transparency in `THIRD_PARTY_NOTICES.md`.
   - *Note:* If you later decide to distribute NEXORA's Android app exclusively as open-source GPL-3.0 software, you may optionally vendor individual modules from `PixelPlayerOSS` (with copyright notices preserved).

### Third-Party Media & API Terms
- **Audius (`api.audius.co`):** Decentralized public REST API (`v1`). Requires passing an identifying `app_name` query parameter (`NEXORA_MUSIC` or configured `AUDIUS_APP_NAME`). Content rights remain with each creator/artist. Only stream directly from official Audius endpoints; honor artist attribution and track availability.
- **Internet Archive (`archive.org`):** Public `advancedsearch.php` + `/metadata/{identifier}` APIs. **Important:** Not every audio upload on `archive.org` is public domain—check item `licenseurl` / `collection` metadata (`etree`, `librivoxaudio`, Creative Commons, Public Domain) and always display creator/license attribution without promising universal free rights.
- **YouTube Data API v3 & IFrame Player API:** Strict policy compliance: official search API only, **visible foreground embedded player (`youtube-nocookie.com`)**, no audio extraction, no MP3 conversion, no offline downloading, no background playback, no Web Audio EQ hijacking.
- **Jamendo API v3.0:** Requires server-side `JAMENDO_CLIENT_ID` for Creative Commons independent music search/streaming; never bundle keys in web JS or Android APK.

---

## 3. Recommended Final Architecture

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                       NEXORA MUSIC — Shared Backend                     │
│  Express API (server.ts) + Server-Side Provider Proxy (providers.ts)    │
│  • AudiusProvider (public v1 REST, app_name=NEXORA_MUSIC)               │
│  • InternetArchiveProvider (advancedsearch + metadata MP3/OGG resolver) │
│  • JamendoProvider (requires server JAMENDO_CLIENT_ID)                  │
│  • YouTubeDataProvider (requires server YOUTUBE_DATA_API_KEY)           │
│  • LicensedCatalogProvider & FutureAuthorizedProvider (HTTPS contracts) │
│  • Helmet, rate limiting, Zod validation, SSRF host allowlist           │
└──────────────────────────┬───────────────────────────┬──────────────────┘
                           │ HTTPS JSON                │ HTTPS JSON
             ┌─────────────▼─────────────┐  ┌──────────▼─────────────────┐
             │   Web / Windows (PWA)     │  │   Native Android App       │
             │   React 19 + TS + Vite    │  │   Kotlin + Jetpack Compose │
             │   Tailwind v4 + Workbox   │  │   Material 3 (NEXORA UI)   │
             │   IndexedDB + Web Audio   │  │   Media3 ExoPlayer (Core)  │
             │   5-Band EQ + MediaSess.  │  │   MediaSessionService      │
             │   Official YT Embed View  │  │   Native Equalizer Effect  │
             │   (Optional Tauri shell)  │  │   Room + DataStore         │
             └─────────────┬─────────────┘  └──────────┬─────────────────┘
                           │                           │
                           └───────────┬───────────────┘
                                       ▼
                   ┌───────────────────────────────────────┐
                   │   Firebase Auth + Cloud Firestore     │
                   │   Shared Playlists, Favorites,        │
                   │   History, Synced EQ Settings,        │
                   │   Device Registry (Owner-isolated     │
                   │   firestore.rules, PII separated)     │
                   └───────────────────────────────────────┘
```

### Key Architectural Decisions
1. **Native Android playback stays 100% independent of WebView.** `MediaPlaybackService` runs as a dedicated Android foreground `MediaSessionService` backed by **AndroidX Media3 ExoPlayer** (Apache-2.0), handling lock-screen controls, Bluetooth/headset media keys, audio focus ducking, `ACTION_AUDIO_BECOMING_NOISY` unplug pause, and `EqualizerController` bound to ExoPlayer's audio session ID.
2. **Android shares the exact same backend provider proxy.** `RemoteDiscoveryRepository` queries `/api/search` and `/api/providers` on NEXORA's server so API keys never ship inside the APK and both platforms share normalized track schemas and policy flags (`supportsBackgroundPlayback`, `supportsEqualizer`, `isDownloadable`).
3. **Original NEXORA UI across both platforms.** Deep charcoal surfaces (`#0E0E13` / `#15151C` / `#1C1C26`), restrained electric purple (`#8B5CF6`) and subtle cyan (`#22D3EE`) accents, unboxed typographic metadata, zero ad surfaces.
4. **Legitimate free streaming out of the box.** Inspired by Noctune, **Audius** and **Internet Archive** work via public official HTTPS APIs without requiring paid keys, while **Local/Offline** files always work with zero network connection.

---

## 4. Reusable Modules vs. Excluded Modules

### Permissively Licensed Libraries Adopted Directly
- **AndroidX Media3 (`exoplayer`, `session`, `ui`)** — Apache-2.0 (native background audio, lock-screen, Bluetooth, queue).
- **Jetpack Compose + Material 3** — Apache-2.0 (original NEXORA native UI).
- **Room Database & DataStore Preferences** — Apache-2.0 (offline cache, playlists, synced settings).
- **OkHttp + kotlinx.coroutines / kotlinx.serialization** — Apache-2.0 (calling shared NEXORA `/api/*` backend).
- **Firebase BoM (Auth + Firestore)** — Apache-2.0 (cross-device playlists/favorites sync).
- **Web Stack:** React 19, Vite, Tailwind CSS v4, Lucide React, `idb`, `vite-plugin-pwa`, Express, Zod, Helmet — MIT/ISC/Apache-2.0.

### Architectural Patterns Studied (Clean-Room Reimplemented)
- From **PixelPlayerOSS**: Clean separation between `MediaSessionService`, Room metadata persistence, DataStore preferences, and local library scanning.
- From **Noctune**: Public discovery adapter contracts for **Audius** (`v1/tracks/search` + `/stream`), **Internet Archive** (`advancedsearch.php` + `/metadata/{id}`), and future opt-in **LRCLIB** synced lyrics hook.
- From **PixelMusic**: Attaching Android `Equalizer` / `AudioEffect` strictly to ExoPlayer's `audioSessionId` and only for permitted local/licensed audio streams.
- From **OuterTune**: Separating `core` (Apache-2.0 codecs) and optional `full` (FFmpeg decoder) build concepts so copyleft risk stays isolated.
- From **RetroMusicPlayer**: Clear handling of headset unplug, audio focus loss, and seek-vs-previous-track threshold (3 seconds).

### Strictly Excluded (Policy / Legal / Verification Risk)
- **InnerTune / ViMusic / OuterTune Innertube clients** — reverse-engineered YouTube Music APIs; violates YouTube Terms of Service.
- **PixelMusic unofficial YouTube Music & Telegram audio scrapers** — unauthorized content access.
- **Hidden/background YouTube audio playback, MP3 conversion, or offline video caching** — blocked in UI, engine guards (`audioLogic.ts`), and backend policy endpoints.
- **Any source code from `Sounder`** — license unverified.
- **Proprietary `PixelPlayer` (v0.7.0-beta+)** — closed license, not FOSS.

---

## 5. Implementation Roadmap

| Phase | Scope | Status |
| :--- | :--- | :--- |
| **Phase 1 — Foundation & Sync** | Web/PWA app, Express proxy, Firebase Auth + Cloud Firestore owner-isolated rules, IndexedDB local library, Web Audio 5-band EQ, YouTube official embed policy guards | **Completed** |
| **Phase 2 — OSS Audit & Legal Discovery** | 6-repo evaluation, license report, `THIRD_PARTY_NOTICES.md`, real **AudiusProvider** & **InternetArchiveProvider** server adapters, UI + Firestore allowlist updates | **Completed (this milestone)** |
| **Phase 3 — Native Android Build** | Gradle project files (`settings.gradle.kts`, `build.gradle.kts`, `app/build.gradle.kts`), `MainActivity.kt`, `EqualizerController.kt`, `RemoteDiscoveryRepository.kt` (compile APK in Android Studio / SDK) | **Scaffolded & ready for Android Studio build** |
| **Phase 4 — Hardware QA & Polish** | Physical Android device testing (audio focus calls, Bluetooth AVRCP, headset unplug, background lock-screen MediaSession, Android Auto `MediaLibraryService`), optional **LRCLIB** lyrics client, optional `TagLib` metadata reader | **Next (requires Android SDK / device)** |
| **Phase 5 — Packaging & Release** | Signed Android release APK/AAB, Windows desktop packaging via Edge/Chrome PWA install or Tauri v2 wrapper, server deployment with `JAMENDO_CLIENT_ID` / `YOUTUBE_DATA_API_KEY`, privacy policy & Play Store / F-Droid compliance check | **Planned** |
