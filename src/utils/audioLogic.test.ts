import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSafeYouTubeEmbedUrl,
  canDownloadOffline,
  canUseBackgroundAudio,
  canUseEqualizer,
  clampGain,
  clampPlaybackSpeed,
  cycleRepeatMode,
  detectDuplicateTracks,
  EQ_PRESETS,
  formatDuration,
  getNextTrackIndex,
  getPreviousTrackIndex,
  normalizeEqBands,
  sanitizeExternalUrl,
  sortTracks,
  validateYouTubeVideoId,
} from './audioLogic';
import type { Track } from '../types/music';

test('formatDuration handles normal and edge values', () => {
  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(65), '1:05');
  assert.equal(formatDuration(243.9), '4:03');
  assert.equal(formatDuration(-5), '0:00');
  assert.equal(formatDuration(Number.NaN), '0:00');
});

test('repeat mode cycles off -> all -> one -> off', () => {
  assert.equal(cycleRepeatMode('off'), 'all');
  assert.equal(cycleRepeatMode('all'), 'one');
  assert.equal(cycleRepeatMode('one'), 'off');
});

test('queue next/previous transitions respect repeat and shuffle', () => {
  assert.equal(
    getNextTrackIndex({ queueLength: 4, currentIndex: 1, repeatMode: 'off', shuffle: false }),
    2
  );
  assert.equal(
    getNextTrackIndex({ queueLength: 4, currentIndex: 3, repeatMode: 'off', shuffle: false }),
    -1
  );
  assert.equal(
    getNextTrackIndex({ queueLength: 4, currentIndex: 3, repeatMode: 'all', shuffle: false }),
    0
  );
  assert.equal(
    getNextTrackIndex({ queueLength: 4, currentIndex: 2, repeatMode: 'one', shuffle: false, manualSkip: false }),
    2
  );
  assert.equal(
    getNextTrackIndex({ queueLength: 4, currentIndex: 2, repeatMode: 'one', shuffle: false, manualSkip: true }),
    3
  );
  const shuffled = getNextTrackIndex({
    queueLength: 4,
    currentIndex: 1,
    repeatMode: 'off',
    shuffle: true,
    randomValue: 0.4,
  });
  assert.notEqual(shuffled, 1);
  assert.ok(shuffled >= 0 && shuffled < 4);

  assert.equal(
    getPreviousTrackIndex({ queueLength: 4, currentIndex: 2, currentTime: 8, repeatMode: 'off' }),
    'restart'
  );
  assert.equal(
    getPreviousTrackIndex({ queueLength: 4, currentIndex: 0, currentTime: 1, repeatMode: 'all' }),
    3
  );
});

test('YouTube policy enforcement blocks background audio, EQ, and offline download', () => {
  const ytTrack: Pick<Track, 'sourceProvider' | 'mediaKind' | 'supportsBackgroundPlayback' | 'supportsEqualizer' | 'isDownloadable'> = {
    sourceProvider: 'youtube',
    mediaKind: 'video',
    supportsBackgroundPlayback: true, // even if misconfigured, guard denies it
    supportsEqualizer: true,
    isDownloadable: true,
  };
  assert.equal(canUseBackgroundAudio(ytTrack), false);
  assert.equal(canUseEqualizer(ytTrack), false);
  assert.equal(canDownloadOffline(ytTrack), false);

  const localTrack: typeof ytTrack = {
    sourceProvider: 'local',
    mediaKind: 'audio',
    supportsBackgroundPlayback: true,
    supportsEqualizer: true,
    isDownloadable: true,
  };
  assert.equal(canUseBackgroundAudio(localTrack), true);
  assert.equal(canUseEqualizer(localTrack), true);
  assert.equal(canDownloadOffline(localTrack), true);
});

test('equalizer clamps gains and normalizes presets', () => {
  assert.equal(clampGain(20), 12);
  assert.equal(clampGain(-18), -12);
  assert.equal(clampGain(Number.NaN), 0);
  assert.deepEqual(normalizeEqBands(EQ_PRESETS['bass-boost'].gains), [7, 4.5, 0, 0, 1]);
  assert.equal(clampPlaybackSpeed(1.3), 1.25);
});

test('duplicate track detection matches normalized title, artist, duration, and size', () => {
  const existing = [
    { title: 'Midnight Horizon', artist: 'Kora Vey', duration: 214.2, metadata: { fileSize: 5120000 } },
  ];
  assert.equal(
    detectDuplicateTracks(existing, { title: '  midnight   horizon ', artist: 'kora vey', duration: 214, metadata: { fileSize: 5120000 } }),
    true
  );
  assert.equal(
    detectDuplicateTracks(existing, { title: 'Midnight Horizon', artist: 'Kora Vey', duration: 214, metadata: { fileSize: 999999 } }),
    false
  );
});

test('YouTube embed URL builder validates video IDs strictly', () => {
  assert.equal(validateYouTubeVideoId('dQw4w9WgXcQ'), true);
  assert.equal(validateYouTubeVideoId('bad<script>'), false);
  assert.equal(buildSafeYouTubeEmbedUrl('javascript:alert(1)'), null);
  const safe = buildSafeYouTubeEmbedUrl('dQw4w9WgXcQ');
  assert.ok(safe?.startsWith('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?'));
});

test('sortTracks orders by title and duration correctly', () => {
  const base = {
    album: 'A',
    artworkUrl: '',
    sourceProvider: 'local' as const,
    sourceId: 's',
    mediaKind: 'audio' as const,
    licenseType: 'Local',
    isDownloadable: true,
    supportsBackgroundPlayback: true,
    supportsEqualizer: true,
  };
  const list: Track[] = [
    { ...base, id: '1', title: 'Zephyr', artist: 'B', duration: 120 },
    { ...base, id: '2', title: 'Amber', artist: 'A', duration: 300 },
  ];
  assert.equal(sortTracks(list, 'title')[0].id, '2');
  assert.equal(sortTracks(list, 'duration')[0].id, '2');
});

test('Audius and Internet Archive capability guards and URL sanitization', () => {
  const audiusTrack: Pick<Track, 'sourceProvider' | 'mediaKind' | 'supportsBackgroundPlayback' | 'supportsEqualizer' | 'isDownloadable'> = {
    sourceProvider: 'audius',
    mediaKind: 'audio',
    supportsBackgroundPlayback: true,
    supportsEqualizer: false,
    isDownloadable: false,
  };
  assert.equal(canUseBackgroundAudio(audiusTrack), true);
  assert.equal(canUseEqualizer(audiusTrack), false);
  assert.equal(canDownloadOffline(audiusTrack), false);

  const archiveTrack: typeof audiusTrack = {
    sourceProvider: 'archive',
    mediaKind: 'audio',
    supportsBackgroundPlayback: true,
    supportsEqualizer: false,
    isDownloadable: false,
  };
  assert.equal(canUseBackgroundAudio(archiveTrack), true);
  assert.equal(canUseEqualizer(archiveTrack), false);
  assert.equal(canDownloadOffline(archiveTrack), false);

  assert.equal(sanitizeExternalUrl('https://archive.org/download/item/track.mp3'), 'https://archive.org/download/item/track.mp3');
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), undefined);
  assert.equal(sanitizeExternalUrl('data:text/html,<script>'), undefined);
});

test('Live FM radio allows background playback and disables EQ and offline download', () => {
  const radioTrack: Pick<Track, 'sourceProvider' | 'mediaKind' | 'supportsBackgroundPlayback' | 'supportsEqualizer' | 'isDownloadable'> = {
    sourceProvider: 'radio',
    mediaKind: 'audio',
    supportsBackgroundPlayback: true,
    supportsEqualizer: false,
    isDownloadable: false,
  };
  assert.equal(canUseBackgroundAudio(radioTrack), true);
  assert.equal(canUseEqualizer(radioTrack), false);
  assert.equal(canDownloadOffline(radioTrack), false);
});
