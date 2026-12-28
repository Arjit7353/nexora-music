package com.nexora.music

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.core.content.ContextCompat
import com.nexora.music.data.LocalMediaScanner
import com.nexora.music.data.RemoteDiscoveryRepository
import com.nexora.music.data.TrackEntity
import com.nexora.music.ui.NexoraApp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * Native Compose entry point for NEXORA MUSIC.
 * Audio playback runs natively inside MediaPlaybackService (Media3 ExoPlayer),
 * completely independent from any WebView.
 */
class MainActivity : ComponentActivity() {

    private val requestPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            permissionGrantedState.value = true
        }
    }

    private val permissionGrantedState = mutableStateOf(false)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val audioPermission = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            Manifest.permission.READ_MEDIA_AUDIO
        } else {
            Manifest.permission.READ_EXTERNAL_STORAGE
        }

        val hasPermission = ContextCompat.checkSelfPermission(
            this,
            audioPermission
        ) == PackageManager.PERMISSION_GRANTED
        permissionGrantedState.value = hasPermission

        if (!hasPermission) {
            requestPermissionLauncher.launch(audioPermission)
        }

        val scanner = LocalMediaScanner(applicationContext)
        val remoteRepo = RemoteDiscoveryRepository(BuildConfig.NEXORA_API_BASE_URL)

        setContent {
            var tracks by remember { mutableStateOf<List<TrackEntity>>(emptyList()) }
            val hasMediaPermission by permissionGrantedState

            LaunchedEffect(hasMediaPermission) {
                val localTracks = if (hasMediaPermission) {
                    withContext(Dispatchers.IO) { scanner.scanDeviceAudio() }
                } else {
                    emptyList()
                }
                val discoveredTracks = withContext(Dispatchers.IO) {
                    runCatching { remoteRepo.search("ambient", provider = "audius", limit = 10) }
                        .getOrDefault(emptyList())
                }
                tracks = localTracks + discoveredTracks
            }

            NexoraApp(tracks = tracks)
        }
    }
}
