import type { TrackMetadata } from '../types/music';

type Mood = NonNullable<TrackMetadata['synthMood']>;

const MOOD_CONFIG: Record<
  Mood,
  { chords: number[][]; bpm: number; durationSec: number; warmth: number; shimmer: number; pulse: number }
> = {
  horizon: {
    chords: [
      [146.83, 220.0, 261.63, 329.63], // Dm9 feel
      [110.0, 196.0, 246.94, 329.63],  // Am9
      [130.81, 196.0, 246.94, 293.66], // Cmaj9
      [98.0, 174.61, 220.0, 293.66],   // G6
    ],
    bpm: 78,
    durationSec: 28,
    warmth: 0.28,
    shimmer: 0.14,
    pulse: 0.18,
  },
  obsidian: {
    chords: [
      [110.0, 164.81, 207.65, 261.63],
      [98.0, 146.83, 196.0, 246.94],
      [87.31, 130.81, 174.61, 220.0],
      [123.47, 185.0, 220.0, 293.66],
    ],
    bpm: 96,
    durationSec: 26,
    warmth: 0.24,
    shimmer: 0.18,
    pulse: 0.34,
  },
  velvet: {
    chords: [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [146.83, 174.61, 220.0, 261.63], // Dm7
      [130.81, 196.0, 246.94, 329.63], // Cmaj7
    ],
    bpm: 84,
    durationSec: 30,
    warmth: 0.32,
    shimmer: 0.1,
    pulse: 0.22,
  },
  nordic: {
    chords: [
      [130.81, 196.0, 293.66, 392.0],
      [116.54, 174.61, 261.63, 349.23],
      [103.83, 155.56, 233.08, 311.13],
      [116.54, 174.61, 261.63, 392.0],
    ],
    bpm: 66,
    durationSec: 32,
    warmth: 0.35,
    shimmer: 0.16,
    pulse: 0.08,
  },
  solar: {
    chords: [
      [164.81, 246.94, 311.13, 392.0],
      [146.83, 220.0, 293.66, 349.23],
      [130.81, 196.0, 261.63, 329.63],
      [146.83, 220.0, 293.66, 369.99],
    ],
    bpm: 108,
    durationSec: 24,
    warmth: 0.22,
    shimmer: 0.2,
    pulse: 0.38,
  },
};

const blobCache = new Map<Mood, { url: string; blob: Blob }>();

function encodeWavStereo(left: Float32Array, right: Float32Array, sampleRate: number): Blob {
  const numFrames = left.length;
  const numChannels = 2;
  const bytesPerSample = 2;
  const dataSize = numFrames * numChannels * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(offset, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    offset += 2;
    view.setInt16(offset, r < 0 ? r * 0x8000 : r * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export function getOrSynthesizeMoodAudio(mood: Mood): { url: string; blob: Blob } {
  const existing = blobCache.get(mood);
  if (existing) return existing;

  const cfg = MOOD_CONFIG[mood];
  const sampleRate = 22050; // Crisp, compact, instant synthesis
  const numFrames = Math.floor(cfg.durationSec * sampleRate);
  const left = new Float32Array(numFrames);
  const right = new Float32Array(numFrames);

  const chordLen = numFrames / cfg.chords.length;
  const beatSec = 60 / cfg.bpm;
  const twoPi = Math.PI * 2;

  for (let i = 0; i < numFrames; i++) {
    const t = i / sampleRate;
    const chordPos = i / chordLen;
    const chordIdx = Math.min(cfg.chords.length - 1, Math.floor(chordPos));
    const chordFrac = chordPos - chordIdx;
    const chord = cfg.chords[chordIdx];

    // Smooth crossfade envelope per chord
    const env = Math.min(1, chordFrac * 6) * Math.min(1, (1 - chordFrac) * 6);

    // Master fade in/out for seamless replay
    const masterEnv =
      Math.min(1, t / 0.8) * Math.min(1, (cfg.durationSec - t) / 1.4);

    // Sub bass gentle pulse
    const beatPhase = (t % beatSec) / beatSec;
    const sidechain = 1 - cfg.pulse * Math.exp(-beatPhase * 5.2);
    const subFreq = chord[0] * 0.5;
    const sub = Math.sin(twoPi * subFreq * t) * cfg.warmth * 0.65 * sidechain;

    let padL = 0;
    let padR = 0;
    for (let v = 0; v < chord.length; v++) {
      const f = chord[v];
      const detune = (v % 2 === 0 ? 1 : -1) * 0.35;
      const lfo = 0.72 + 0.28 * Math.sin(twoPi * (0.14 + v * 0.05) * t + v);
      const voiceL = Math.sin(twoPi * (f + detune) * t) * lfo;
      const voiceR = Math.sin(twoPi * (f - detune) * t + 0.5) * lfo;
      padL += voiceL;
      padR += voiceR;
    }
    padL = (padL / chord.length) * cfg.warmth;
    padR = (padR / chord.length) * cfg.warmth;

    // Gentle arpeggio shimmer note
    const stepIdx = Math.floor(t / (beatSec * 0.5));
    const arpFreq = chord[stepIdx % chord.length] * 2;
    const stepFrac = (t % (beatSec * 0.5)) / (beatSec * 0.5);
    const arpEnv = Math.exp(-stepFrac * 4.5);
    const arp = Math.sin(twoPi * arpFreq * t) * arpEnv * cfg.shimmer;
    const pan = 0.5 + 0.35 * Math.sin(stepIdx * 1.1);

    // Subtle analog kick on beat for pulsed tracks
    const kick =
      cfg.pulse > 0.15
        ? Math.sin(twoPi * (58 * Math.exp(-beatPhase * 12) + 38) * beatPhase * beatSec) *
          Math.exp(-beatPhase * 11) *
          cfg.pulse *
          0.35
        : 0;

    left[i] = (sub + padL * sidechain + arp * (1 - pan) + kick) * env * masterEnv;
    right[i] = (sub + padR * sidechain + arp * pan + kick) * env * masterEnv;
  }

  const blob = encodeWavStereo(left, right, sampleRate);
  const url = URL.createObjectURL(blob);
  const entry = { url, blob };
  blobCache.set(mood, entry);
  return entry;
}
