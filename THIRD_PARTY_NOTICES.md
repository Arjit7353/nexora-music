# Third-Party Notices & Open-Source Attribution

**NEXORA MUSIC** is built with permissively licensed libraries and clean-room implementations of public API specifications. No GPL-3.0 source files have been copied into the web or Android codebase by default.

If you choose to enable optional GPL-3.0 dependencies (such as `org.jellyfin.media3:media3-ffmpeg-decoder`) or vendor source code directly from any GPL-3.0 repository below, you **must** distribute the affected binary and its complete corresponding source code under the terms of **GPL-3.0-or-later** and preserve all original copyright notices.

---

## 1. Referenced Open-Source Projects (Architectural Study Only — No Source Copied)

| Project | Repository | License | How Referenced |
| :--- | :--- | :--- | :--- |
| PixelPlayerOSS | https://github.com/PixelPlayerHQ/PixelPlayerOSS | GPL-3.0-or-later | Architectural study of clean Jetpack Compose + Media3 + Room + DataStore separation |
| PixelMusic | https://github.com/ianshulyadav/PixelMusic | GPL-3.0 | Concept study of ExoPlayer `audioSessionId` equalizer binding and `MediaLibraryService` |
| Noctune | https://github.com/camachomorales/Noctune | GPL-3.0-or-later | Concept inspiration for legitimate open streaming integrations (Audius, Internet Archive) |
| OuterTune | https://github.com/OuterTune/OuterTune | GPL-3.0 | Concept study of `core` vs. optional `full` decoder Gradle flavors only (Innertube excluded) |
| RetroMusicPlayer | https://github.com/RetroMusicPlayer/RetroMusicPlayer | GPL-3.0 | UX reference for MediaStore library flows, headset unplug handling, and previous-track threshold |

---

## 2. Core Web & Server Dependencies

- **React & React DOM** — MIT License (Meta Platforms, Inc.)
- **Vite** — MIT License (Evan You & Vite contributors)
- **Tailwind CSS** — MIT License (Tailwind Labs, Inc.)
- **Lucide React** — ISC License (Lucide contributors)
- **Firebase JS SDK** — Apache-2.0 License (Google LLC)
- **Express** — MIT License (OpenJS Foundation)
- **Helmet** — MIT License (Evan Hahn & contributors)
- **express-rate-limit** — MIT License (Nathan Friedly & contributors)
- **Zod** — MIT License (Colin McDonnell)
- **idb** — ISC License (Jake Archibald)
- **vite-plugin-pwa / Workbox** — MIT License

---

## 3. Core Android Dependencies (Apache-2.0 Default Stack)

- **AndroidX Media3 (`media3-exoplayer`, `media3-session`, `media3-ui`)** — Apache-2.0 License (Google LLC)
- **Jetpack Compose & Material 3** — Apache-2.0 License (Google LLC)
- **AndroidX Room & DataStore** — Apache-2.0 License (Google LLC)
- **OkHttp** — Apache-2.0 License (Square, Inc.)
- **Kotlin Coroutines & Serialization** — Apache-2.0 License (JetBrains s.r.o.)
- **Firebase Android BoM (Auth & Firestore)** — Apache-2.0 License (Google LLC)
- **Coil (optional image loading)** — Apache-2.0 License (Coil contributors)

---

## 4. Music Discovery & Media API Attribution

- **Audius** (`https://api.audius.co`): Independent decentralized artist catalog accessed via the public v1 REST API with `app_name` identification. Individual track copyrights remain with their creators.
- **Internet Archive** (`https://archive.org`): Audio items discovered via the official Advanced Search and Metadata APIs. Always inspect and display each item's creator and `licenseurl` (e.g., Public Domain, Creative Commons, Live Music Archive).
- **Jamendo API v3.0** (`https://developer.jamendo.com/`): Creative Commons independent music (requires server-side `JAMENDO_CLIENT_ID`).
- **YouTube API Services**: Public music video discovery via YouTube Data API v3 (requires server-side `YOUTUBE_DATA_API_KEY`) and playback strictly inside the official visible YouTube embedded player.
