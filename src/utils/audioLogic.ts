import type {
  EqualizerBandSpec,
  EqualizerPresetId,
  RepeatMode,
  Track,
} from '../types/music';

export const EQ_BANDS: EqualizerBandSpec[] = [
  { frequency: 60, label: '60 Hz', type: 'lowshelf' },
  { frequency: 230, label: '230 Hz', type: 'peaking' },
  { frequency: 910, label: '910 Hz', type: 'peaking' },
  { frequency: 3600, label: '3.6 kHz', type: 'peaking' },
  { frequency: 14000, label: '14 kHz', type: 'highshelf' },
];

export const EQ_PRESETS: Record<
  Exclude<EqualizerPresetId, 'custom'>,
  { name: string; gains: number[] }
> = {
  flat: { name: 'Flat', gains: [0, 0, 0, 0, 0] },
  'bass-boost': { name: 'Bass Boost', gains: [7, 4.5, 0, 0, 1] },
  pop: { name: 'Pop', gains: [-1.5, 2.5, 4.5, 2.5, -1] },
  rock: { name: 'Rock', gains: [4.5, 2, -1.5, 3, 5] },
  classical: { name: 'Classical', gains: [3.5, 2, -1, 2.5, 4] },
  jazz: { name: 'Jazz', gains: [3.5, 1.5, 1.5, 2.5, 3.5] },
  vocal: { name: 'Vocal', gains: [-2.5, -1, 4.5, 3.5, 0.5] },
};

export function clampGain(gain: number): number {
  if (!Number.isFinite(gain)) return 0;
  return Math.max(-12, Math.min(12, Math.round(gain * 2) / 2));
}

export function normalizeEqBands(gains: number[]): number[] {
  return EQ_BANDS.map((_, index) => clampGain(gains[index] ?? 0));
}

export function clampVolume(volume: number): number {
  if (!Number.isFinite(volume)) return 0.8;
  return Math.max(0, Math.min(1, Number(volume.toFixed(2))));
}

export function clampPlaybackSpeed(speed: number): number {
  const allowed = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
  if (!Number.isFinite(speed)) return 1;
  let closest = 1;
  let minDiff = Infinity;
  for (const val of allowed) {
    const diff = Math.abs(val - speed);
    if (diff < minDiff) {
      minDiff = diff;
      closest = val;
    }
  }
  return closest;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function cycleRepeatMode(current: RepeatMode): RepeatMode {
  if (current === 'off') return 'all';
  if (current === 'all') return 'one';
  return 'off';
}

export function getNextTrackIndex(params: {
  queueLength: number;
  currentIndex: number;
  repeatMode: RepeatMode;
  shuffle: boolean;
  randomValue?: number;
  manualSkip?: boolean;
}): number {
  const {
    queueLength,
    currentIndex,
    repeatMode,
    shuffle,
    randomValue = Math.random(),
    manualSkip = false,
  } = params;
  if (queueLength <= 0) return -1;
  if (repeatMode === 'one' && !manualSkip && currentIndex >= 0 && currentIndex < queueLength) {
    return currentIndex;
  }
  if (shuffle && queueLength > 1) {
    const safeRand = Math.max(0, Math.min(0.999999, randomValue));
    let next = Math.floor(safeRand * (queueLength - 1));
    if (next >= currentIndex) next += 1;
    return next;
  }
  const candidate = currentIndex + 1;
  if (candidate < queueLength) return candidate;
  if (repeatMode === 'all' || (manualSkip && repeatMode === 'one')) return 0;
  return -1;
}

export function getPreviousTrackIndex(params: {
  queueLength: number;
  currentIndex: number;
  currentTime: number;
  repeatMode: RepeatMode;
}): number | 'restart' {
  const { queueLength, currentIndex, currentTime, repeatMode } = params;
  if (queueLength <= 0) return -1;
  if (currentTime > 3) return 'restart';
  if (currentIndex > 0) return currentIndex - 1;
  if (repeatMode === 'all') return queueLength - 1;
  return 0;
}

export function canUseBackgroundAudio(track: Pick<Track, 'sourceProvider' | 'mediaKind' | 'supportsBackgroundPlayback'>): boolean {
  if (track.sourceProvider === 'youtube' || track.mediaKind === 'video') return false;
  return track.supportsBackgroundPlayback === true;
}

export function canUseEqualizer(track: Pick<Track, 'sourceProvider' | 'mediaKind' | 'supportsEqualizer'>): boolean {
  if (track.sourceProvider === 'youtube' || track.mediaKind === 'video') return false;
  return track.supportsEqualizer === true;
}

export function canDownloadOffline(track: Pick<Track, 'sourceProvider' | 'mediaKind' | 'isDownloadable'>): boolean {
  if (track.sourceProvider === 'youtube' || track.mediaKind === 'video') return false;
  return track.isDownloadable === true;
}

export function makeTrackFingerprint(title: string, artist: string, duration: number, fileSize?: number): string {
  const cleanTitle = title.trim().toLowerCase().replace(/\s+/g, ' ');
  const cleanArtist = artist.trim().toLowerCase().replace(/\s+/g, ' ');
  const durBucket = Math.round(Number.isFinite(duration) ? duration : 0);
  const sizePart = fileSize && fileSize > 0 ? String(fileSize) : 'na';
  return `${cleanTitle}|${cleanArtist}|${durBucket}|${sizePart}`;
}

export function detectDuplicateTracks(
  existingTracks: Pick<Track, 'title' | 'artist' | 'duration' | 'metadata'>[],
  candidate: Pick<Track, 'title' | 'artist' | 'duration' | 'metadata'>
): boolean {
  const target = makeTrackFingerprint(
    candidate.title,
    candidate.artist,
    candidate.duration,
    candidate.metadata?.fileSize
  );
  return existingTracks.some(
    (t) =>
      makeTrackFingerprint(t.title, t.artist, t.duration, t.metadata?.fileSize) === target
  );
}

export function getGreetingByHour(hour: number): string {
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  if (hour >= 17 && hour < 22) return 'Good evening';
  return 'Late-night listening';
}

export function sortTracks(
  tracks: Track[],
  sortBy: 'title' | 'artist' | 'album' | 'duration' | 'recent'
): Track[] {
  const copy = [...tracks];
  switch (sortBy) {
    case 'title':
      return copy.sort((a, b) => a.title.localeCompare(b.title));
    case 'artist':
      return copy.sort((a, b) => a.artist.localeCompare(b.artist));
    case 'album':
      return copy.sort((a, b) => a.album.localeCompare(b.album));
    case 'duration':
      return copy.sort((a, b) => b.duration - a.duration);
    case 'recent':
    default:
      return copy.sort((a, b) => (b.addedAt ?? '').localeCompare(a.addedAt ?? ''));
  }
}

export function validateYouTubeVideoId(videoId: string): boolean {
  return /^[a-zA-Z0-9_-]{11}$/.test(videoId);
}

export function buildSafeYouTubeEmbedUrl(videoId: string): string | null {
  if (!validateYouTubeVideoId(videoId)) return null;
  const params = new URLSearchParams({
    rel: '0',
    modestbranding: '1',
    playsinline: '1',
    enablejsapi: '1',
  });
  return `https://www.youtube-nocookie.com/embed/${videoId}?${params.toString()}`;
}

export function sanitizeExternalUrl(url?: string): string | undefined {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}
