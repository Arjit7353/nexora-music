package com.nexora.music.playback

import android.app.PendingIntent
import android.content.Intent
import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService
import com.nexora.music.MainActivity

/**
 * Dedicated background playback service backed by AndroidX Media3 ExoPlayer.
 * Only local user-owned files and explicitly licensed audio streams may be queued here.
 * YouTube audiovisual content is strictly excluded and must use the foreground official embed.
 */
class MediaPlaybackService : MediaSessionService() {

    private var mediaSession: MediaSession? = null
    private lateinit var player: ExoPlayer
    private val equalizerController = com.nexora.music.audio.EqualizerController()

    @OptIn(UnstableApi::class)
    override fun onCreate() {
        super.onCreate()

        val audioAttributes = AudioAttributes.Builder()
            .setUsage(C.USAGE_MEDIA)
            .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
            .build()

        player = ExoPlayer.Builder(this)
            // Handles audio focus automatically (ducking / pause on incoming calls)
            .setAudioAttributes(audioAttributes, true)
            // Pauses playback automatically when wired headphones or Bluetooth output disconnects
            .setHandleAudioBecomingNoisy(true)
            // Keeps CPU awake for continuous locked-screen audio playback
            .setWakeMode(C.WAKE_MODE_NETWORK)
            .build()

        player.addListener(object : Player.Listener {
            override fun onAudioSessionIdChanged(audioSessionId: Int) {
                equalizerController.attach(audioSessionId)
            }
        })

        val sessionActivityPendingIntent = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

        mediaSession = MediaSession.Builder(this, player)
            .setSessionActivity(sessionActivityPendingIntent)
            .setCallback(NexoraSessionCallback())
            .build()
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? {
        return mediaSession
    }

    override fun onTaskRemoved(rootIntent: Intent?) {
        val current = mediaSession?.player
        if (current == null || !current.playWhenReady || current.mediaItemCount == 0 ||
            current.playbackState == Player.STATE_ENDED
        ) {
            stopSelf()
        }
    }

    override fun onDestroy() {
        equalizerController.release()
        mediaSession?.run {
            player.release()
            release()
            mediaSession = null
        }
        super.onDestroy()
    }

    private class NexoraSessionCallback : MediaSession.Callback {
        override fun onAddMediaItems(
            mediaSession: MediaSession,
            controller: MediaSession.ControllerInfo,
            mediaItems: MutableList<MediaItem>
        ): com.google.common.util.concurrent.ListenableFuture<MutableList<MediaItem>> {
            // Policy guard: reject YouTube URIs from entering the background audio service
            val safeItems = mediaItems.filterNot { item ->
                val uri = item.localConfiguration?.uri?.toString().orEmpty()
                uri.contains("youtube.com", ignoreCase = true) ||
                    uri.contains("youtu.be", ignoreCase = true)
            }.toMutableList()
            return com.google.common.util.concurrent.Futures.immediateFuture(safeItems)
        }
    }
}
