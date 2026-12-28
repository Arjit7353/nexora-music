import assert from 'node:assert/strict';
import test from 'node:test';
import type { Track } from '../types/music';
import {
  buildPersonalizedSeedQuery,
  buildSmartRadioQueue,
  createEmptyTasteProfile,
  getTopAffinityLabels,
  rankTracksForYou,
  recordTasteSignal,
} from './recommendationEngine';

function makeTrack(id: string, artist: string, genre: string, title = id): Track {
  return {
    id,
    title,
    artist,
    album: 'Test Album',
    artworkUrl: '',
    duration: 210,
    sourceProvider: 'audius',
    sourceId: id,
    mediaKind: 'audio',
    licenseType: 'Free Stream',
    isDownloadable: true,
    supportsBackgroundPlayback: true,
    supportsEqualizer: false,
    metadata: { genre },
  };
}

test('recommendation engine boosts favorited/played/completed/downloaded tracks and penalizes skips', () => {
  let profile = createEmptyTasteProfile();
  const bollywood = makeTrack('t1', 'Arijit Style', 'Bollywood');
  const techno = makeTrack('t2', 'Club DJ', 'Techno');
  const ambient = makeTrack('t3', 'Calm Wave', 'Ambient');

  profile = recordTasteSignal(profile, { type: 'favorite', track: bollywood });
  profile = recordTasteSignal(profile, { type: 'complete', track: bollywood });
  profile = recordTasteSignal(profile, { type: 'download', track: bollywood });
  profile = recordTasteSignal(profile, { type: 'play', track: bollywood });
  profile = recordTasteSignal(profile, { type: 'skip', track: techno });
  profile = recordTasteSignal(profile, { type: 'skip', track: techno });

  const ranked = rankTracksForYou([techno, ambient, bollywood], profile, 5, 2, 14);
  assert.equal(ranked[0].track.id, 't1');
  assert.equal(ranked[ranked.length - 1].track.id, 't2');
  assert.match(ranked[0].reason, /offline/i);
});

test('recommendation engine enforces artist diversity cap', () => {
  const profile = createEmptyTasteProfile();
  const pool = [
    makeTrack('a1', 'Same Artist', 'Electronic'),
    makeTrack('a2', 'Same Artist', 'Electronic'),
    makeTrack('a3', 'Same Artist', 'Electronic'),
    makeTrack('b1', 'Other Artist', 'Pop'),
  ];

  const ranked = rankTracksForYou(pool, profile, 3, 2, 14);
  const sameCount = ranked.filter((r) => r.track.artist === 'Same Artist').length;
  assert.equal(sameCount, 2);
  assert.equal(ranked.some((r) => r.track.artist === 'Other Artist'), true);
});

test('taste profile builds personalized seed query and affinity labels', () => {
  let profile = createEmptyTasteProfile();
  profile = recordTasteSignal(profile, { type: 'mood', mood: 'hindi' });
  profile = recordTasteSignal(profile, {
    type: 'play',
    track: makeTrack('h1', 'Desi Mix', 'Bollywood'),
  });
  profile = recordTasteSignal(profile, { type: 'search', query: 'retro 90s' });

  const labels = getTopAffinityLabels(profile);
  assert.deepEqual(labels.topMoods, ['Hindi']);
  assert.deepEqual(labels.topGenres, ['Bollywood']);
  assert.equal(buildPersonalizedSeedQuery(profile), 'hindi bollywood');
});

test('buildSmartRadioQueue anchors seed track and prioritizes matching genre', () => {
  const profile = createEmptyTasteProfile();
  const seed = makeTrack('seed', 'Indie India', 'Lo-Fi', 'Rainy Chai');
  const pool = [
    seed,
    makeTrack('x1', 'Heavy Metal Band', 'Metal'),
    makeTrack('x2', 'Chill Beatmaker', 'Lo-Fi', 'Midnight Study'),
    makeTrack('x3', 'Indie India', 'Lo-Fi', 'Monsoon Dusk'),
    makeTrack('x4', 'Indie India', 'Lo-Fi', 'Train Window'),
    makeTrack('x5', 'Indie India', 'Lo-Fi', 'Quiet Roof'),
  ];

  const radioQueue = buildSmartRadioQueue(seed, pool, profile, 4);
  assert.equal(radioQueue[0].id, 'seed');
  assert.equal(radioQueue[1].metadata?.genre, 'Lo-Fi');
  // Seed artist capped at 2 total tracks (seed + 1 more)
  assert.equal(radioQueue.filter((t) => t.artist === 'Indie India').length <= 2, true);
});
