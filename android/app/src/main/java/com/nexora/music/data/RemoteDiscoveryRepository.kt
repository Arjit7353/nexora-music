package com.nexora.music.data

import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import java.util.concurrent.TimeUnit

/**
 * Shared backend discovery repository for Android.
 * Queries NEXORA MUSIC's Express /api/search proxy so both Android and Web/PWA share
 * identical Audius, Internet Archive, Jamendo, and YouTube metadata normalization
 * without embedding any third-party API secrets inside the APK.
 */
class RemoteDiscoveryRepository(
    private val apiBaseUrl: String,
    private val client: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(8, TimeUnit.SECONDS)
        .readTimeout(12, TimeUnit.SECONDS)
        .build()
) {
    fun search(
        query: String,
        filter: String = "songs",
        provider: String = "all",
        limit: Int = 12
    ): List<TrackEntity> {
        val base = apiBaseUrl.trimEnd('/').toHttpUrlOrNull() ?: return emptyList()
        val url = base.newBuilder()
            .addPathSegments("api/search")
            .addQueryParameter("q", query.trim())
            .addQueryParameter("filter", filter)
            .addQueryParameter("provider", provider)
            .addQueryParameter("limit", limit.coerceIn(1, 25).toString())
            .build()

        val request = Request.Builder()
            .url(url)
            .header("Accept", "application/json")
            .build()

        client.newCall(request).execute().use { response ->
            if (!response.isSuccessful) {
                throw IllegalStateException("NEXORA search API responded with HTTP ${response.code}")
            }
            val raw = response.body?.string() ?: return emptyList()
            val root = JSONObject(raw)
            val tracksArray = root.optJSONArray("tracks") ?: return emptyList()
            val now = System.currentTimeMillis()
            val out = ArrayList<TrackEntity>(tracksArray.length())

            for (i in 0 until tracksArray.length()) {
                val obj = tracksArray.optJSONObject(i) ?: continue
                val playbackUrl = obj.optString("playbackUrl").takeIf { it.startsWith("https://") }
                    ?: continue
                val sourceProvider = obj.optString("sourceProvider", "audius")
                // Policy guard: never queue YouTube items into the background audio database
                if (sourceProvider == "youtube") continue

                out.add(
                    TrackEntity(
                        id = obj.optString("id"),
                        title = obj.optString("title", "Untitled"),
                        artist = obj.optString("artist", "Unknown Artist"),
                        album = obj.optString("album", "Single"),
                        artworkUrl = obj.optString("artworkUrl").takeIf { it.isNotBlank() },
                        durationSec = obj.optLong("duration", 0L),
                        sourceProvider = sourceProvider,
                        sourceId = obj.optString("sourceId"),
                        contentUri = playbackUrl,
                        licenseType = obj.optString("licenseType", "Authorized stream"),
                        isDownloadable = obj.optBoolean("isDownloadable", false),
                        supportsBackgroundPlayback = obj.optBoolean("supportsBackgroundPlayback", true),
                        addedAtMs = now
                    )
                )
            }
            return out
        }
    }

    /**
     * Fetches verified HTTPS live FM radio stations from NEXORA's shared /api/radio/stations route.
     * Plays natively in background-capable Media3 ExoPlayer with lock-screen controls.
     */
    fun fetchRadioStations(
        country: String = "IN",
        tag: String = "all",
        query: String = "",
        limit: Int = 24
    ): List<TrackEntity> {
        val base = apiBaseUrl.trimEnd('/').toHttpUrlOrNull() ?: return emptyList()
        val url = base.newBuilder()
            .addPathSegments("api/radio/stations")
            .addQueryParameter("country", country)
            .addQueryParameter("tag", tag)
            .addQueryParameter("q", query.trim())
            .addQueryParameter("limit", limit.coerceIn(1, 40).toString())
            .build()

        val request = Request.Builder()
            .url(url)
            .header("Accept", "application/json")
            .build()

        client.newCall(request).execute().use { response ->
            if (!response.isSuccessful) {
                throw IllegalStateException("NEXORA radio API responded with HTTP ${response.code}")
            }
            val raw = response.body?.string() ?: return emptyList()
            val root = JSONObject(raw)
            val stationsArray = root.optJSONArray("stations") ?: return emptyList()
            val now = System.currentTimeMillis()
            val out = ArrayList<TrackEntity>(stationsArray.length())

            for (i in 0 until stationsArray.length()) {
                val obj = stationsArray.optJSONObject(i) ?: continue
                val streamUrl = obj.optString("playbackUrl").takeIf { it.startsWith("https://") }
                    ?: continue
                out.add(
                    TrackEntity(
                        id = obj.optString("id"),
                        title = obj.optString("title", "Live FM Station"),
                        artist = obj.optString("artist", "Live Broadcast"),
                        album = "Live FM Radio",
                        artworkUrl = obj.optString("artworkUrl").takeIf { it.isNotBlank() },
                        durationSec = 0L,
                        sourceProvider = "radio",
                        sourceId = obj.optString("sourceId"),
                        contentUri = streamUrl,
                        licenseType = "Public Live Radio Broadcast",
                        isDownloadable = false,
                        supportsBackgroundPlayback = true,
                        addedAtMs = now
                    )
                )
            }
            return out
        }
    }
}
