package com.nexora.music.ui

import android.content.ComponentName
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.nexora.music.data.TrackEntity
import com.nexora.music.playback.MediaPlaybackService

private val CharcoalBg = Color(0xFF0E0E13)
private val SurfaceCard = Color(0xFF15151C)
private val ElectricPurple = Color(0xFF8B5CF6)
private val SubtleCyan = Color(0xFF22D3EE)

@Composable
fun NexoraApp(tracks: List<TrackEntity>) {
    val context = LocalContext.current
    var controller by remember { mutableStateOf<MediaController?>(null) }
    var currentTitle by remember { mutableStateOf<String?>(null) }
    var isPlaying by remember { mutableStateOf(false) }

    // Connect cleanly to background MediaPlaybackService via MediaController
    DisposableEffect(context) {
        val token = SessionToken(context, ComponentName(context, MediaPlaybackService::class.java))
        val future = MediaController.Builder(context, token).buildAsync()
        future.addListener(
            {
                controller = future.get()
            },
            ContextCompat.getMainExecutor(context)
        )
        onDispose {
            MediaController.releaseFuture(future)
        }
    }

    MaterialTheme(
        colorScheme = darkColorScheme(
            background = CharcoalBg,
            surface = SurfaceCard,
            primary = ElectricPurple,
            secondary = SubtleCyan
        )
    ) {
        Scaffold(
            containerColor = CharcoalBg,
            bottomBar = {
                currentTitle?.let { title ->
                    Surface(color = SurfaceCard, tonalElevation = 4.dp) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 16.dp, vertical = 12.dp),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(title, color = Color.White, maxLines = 1)
                            TextButton(onClick = {
                                controller?.let {
                                    if (it.isPlaying) {
                                        it.pause()
                                        isPlaying = false
                                    } else {
                                        it.play()
                                        isPlaying = true
                                    }
                                }
                            }) {
                                Text(if (isPlaying) "Pause" else "Play", color = SubtleCyan)
                            }
                        }
                    }
                }
            }
        ) { padding ->
            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .background(CharcoalBg)
                    .padding(padding)
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                item {
                    Text(
                        text = "NEXORA MUSIC",
                        style = MaterialTheme.typography.headlineSmall,
                        color = Color.White
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = "Background-capable Media3 ExoPlayer library",
                        style = MaterialTheme.typography.bodySmall,
                        color = Color(0xFF9A9AB0)
                    )
                    Spacer(Modifier.height(12.dp))
                }
                items(tracks, key = { it.id }) { track ->
                    Surface(
                        color = SurfaceCard,
                        shape = MaterialTheme.shapes.medium,
                        onClick = {
                            val uri = track.contentUri ?: return@Surface
                            val item = MediaItem.Builder()
                                .setMediaId(track.id)
                                .setUri(uri)
                                .setMediaMetadata(
                                    MediaMetadata.Builder()
                                        .setTitle(track.title)
                                        .setArtist(track.artist)
                                        .setAlbumTitle(track.album)
                                        .build()
                                )
                                .build()
                            controller?.setMediaItem(item)
                            controller?.prepare()
                            controller?.play()
                            currentTitle = track.title
                            isPlaying = true
                        }
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(14.dp)
                        ) {
                            Text(track.title, color = Color.White, style = MaterialTheme.typography.bodyMedium)
                            Text(
                                "${track.artist} · ${track.album}",
                                color = Color(0xFF9A9AB0),
                                style = MaterialTheme.typography.bodySmall
                            )
                        }
                    }
                }
            }
        }
    }
}
