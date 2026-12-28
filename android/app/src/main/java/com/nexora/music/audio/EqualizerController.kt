package com.nexora.music.audio

import android.media.audiofx.Equalizer

/**
 * Native hardware/software equalizer controller bound strictly to ExoPlayer's audioSessionId.
 * Uses Android's built-in AudioEffect API (no GPL/native DSP dependency required).
 *
 * Only attach for local user-owned files and permitted audio streams.
 */
class EqualizerController {
    private var equalizer: Equalizer? = null
    private var currentSessionId: Int = 0

    fun attach(audioSessionId: Int, enabled: Boolean = false) {
        if (audioSessionId == 0) return
        if (currentSessionId == audioSessionId && equalizer != null) {
            equalizer?.enabled = enabled
            return
        }
        release()
        runCatching {
            equalizer = Equalizer(0, audioSessionId).apply {
                this.enabled = enabled
            }
            currentSessionId = audioSessionId
        }
    }

    fun setEnabled(enabled: Boolean) {
        runCatching { equalizer?.enabled = enabled }
    }

    /**
     * Applies normalized gain values in dB (clamped to [-12f, +12f]) across device EQ bands.
     */
    fun applyBandGainsDb(gainsDb: List<Float>) {
        val eq = equalizer ?: return
        val range = eq.bandLevelRange
        val minMb = range.getOrNull(0)?.toInt() ?: -1500
        val maxMb = range.getOrNull(1)?.toInt() ?: 1500
        val bandCount = eq.numberOfBands.toInt()

        for (band in 0 until bandCount) {
            val targetDb = gainsDb.getOrElse(band) { 0f }.coerceIn(-12f, 12f)
            val levelMb = (targetDb * 100f).toInt().coerceIn(minMb, maxMb).toShort()
            runCatching { eq.setBandLevel(band.toShort(), levelMb) }
        }
    }

    fun getBandCount(): Int = equalizer?.numberOfBands?.toInt() ?: 0

    fun release() {
        runCatching { equalizer?.release() }
        equalizer = null
        currentSessionId = 0
    }
}
