import test from 'node:test';
import assert from 'node:assert/strict';
import type { Track } from '../types/music';
import {
  computeSearchRelevance,
  expandSearchVariants,
  filterAndRankSearchTracks,
  foldIndicSpelling,
  matchesArtistQuery,
} from './languageCatalog';

function makeTrack(overrides: Partial<Track>): Track {
  return {
    id: overrides.id ?? `t_${Math.random().toString(36).slice(2, 8)}`,
    title: overrides.title ?? 'Untitled',
    artist: overrides.artist ?? 'Unknown',
    album: overrides.album ?? 'Single',
    artworkUrl: overrides.artworkUrl ?? 'https://cdn.example.com/art.jpg',
    duration: overrides.duration ?? 210,
    sourceProvider: overrides.sourceProvider ?? 'audius',
    sourceId: overrides.sourceId ?? 'src1',
    playbackUrl: overrides.playbackUrl ?? 'https://cdn.example.com/song.mp3',
    mediaKind: 'audio',
    licenseType: 'Public',
    isDownloadable: false,
    supportsBackgroundPlayback: true,
    supportsEqualizer: false,
    metadata: overrides.metadata,
    playCount: overrides.playCount,
  };
}

test('foldIndicSpelling collapses Romanized Hindi/Punjabi vowel variations without breaking consonants', () => {
  assert.equal(foldIndicSpelling('Raanjha'), foldIndicSpelling('ranjha'));
  assert.equal(foldIndicSpelling('Ranzha'), foldIndicSpelling('ranjha'));
  assert.equal(foldIndicSpelling('Diljeet'), foldIndicSpelling('diljit'));
  assert.notEqual(foldIndicSpelling('Raztha'), foldIndicSpelling('ranjha'));
  assert.notEqual(foldIndicSpelling('Ranch'), foldIndicSpelling('ranjha'));
});

test('expandSearchVariants includes helpful alternates for Indian queries', () => {
  const variants = expandSearchVariants('ranjha');
  assert.ok(variants.includes('ranjha'));
  assert.ok(variants.includes('raanjha'));
  assert.ok(variants.length <= 3);
});

test('filterAndRankSearchTracks drops fuzzy noise and keeps genuine ranjha matches', () => {
  const tracks: Track[] = [
    makeTrack({ id: 'bad1', title: 'POP DAT (RAZTHA CUMBIA EDIT)', artist: 'Raztha' }),
    makeTrack({ id: 'bad2', title: 'RAZTHA X ACKO - FANTA', artist: 'Raztha' }),
    makeTrack({ id: 'bad3', title: 'Ranji & Jilax - Away', artist: 'Jilax' }),
    makeTrack({ id: 'bad4', title: 'Bacon Ranch', artist: 'Brentin Davis' }),
    makeTrack({ id: 'bad5', title: 'Kanye x3 (Mauled Up By Raja The Tiger)', artist: 'Raja The Tiger' }),
    makeTrack({ id: 'bad6', title: '2012-09-17 Hasrat Jaipuri Sahab', artist: 'Ranjith Daluwatta', duration: 1550, sourceProvider: 'archive' }),
    makeTrack({ id: 'bad7', title: 'Ranjha v. BJB Properties, Inc.', artist: 'Court', sourceProvider: 'archive', sourceId: 'gov.uscourts.illappct.1-12-2155' }),
    makeTrack({ id: 'good_short', title: 'Ranjha ! Kaka Punjabi Song', artist: 'Internet Archive Contributor', duration: 39, sourceProvider: 'archive', artworkUrl: '' }),
    makeTrack({ id: 'good_1', title: 'SHKHR X SNI - Raanjha', artist: 'Chakra Records', duration: 228 }),
    makeTrack({ id: 'good_2', title: 'Raanjhan', artist: 'Hizbullah channa', duration: 252 }),
    makeTrack({ id: 'good_3', title: 'Heer Ranzha', artist: 'Lata Mangeshkar', duration: 297, sourceProvider: 'archive' }),
  ];

  const ranked = filterAndRankSearchTracks(tracks, 'ranjha');
  const ids = ranked.map((t) => t.id);

  for (const badId of ['bad1', 'bad2', 'bad3', 'bad4', 'bad5', 'bad6', 'bad7']) {
    assert.equal(ids.includes(badId), false, `Expected noise track ${badId} to be filtered out`);
  }

  assert.ok(ids.includes('good_1'));
  assert.ok(ids.includes('good_2'));
  assert.ok(ids.includes('good_3'));
  assert.ok(ids.indexOf('good_1') < ids.indexOf('good_short'), 'Full-length track should outrank 39s clip');
  assert.ok(ids.indexOf('good_2') < ids.indexOf('good_short'), 'Full-length Raanjhan should outrank 39s clip');
});

test('filterAndRankSearchTracks returns empty array when nothing matches', () => {
  const tracks = [makeTrack({ title: 'Summer Breeze', artist: 'Ocean Wave' })];
  assert.deepEqual(filterAndRankSearchTracks(tracks, 'xyzzy999'), []);
});

test('multi-word artist query scores exact match highest and excludes unrelated tracks', () => {
  const exact = makeTrack({ id: 'exact', title: 'Tum Hi Ho', artist: 'Arijit Singh' });
  const unrelated = makeTrack({ id: 'nope', title: 'Random Beat', artist: 'DJ Mike' });
  assert.ok(computeSearchRelevance(exact, 'arijit singh') > 100);
  assert.equal(computeSearchRelevance(unrelated, 'arijit singh'), 0);
  assert.equal(matchesArtistQuery('Raztha', 'Cumbia', 'ranjha'), false);
  assert.equal(matchesArtistQuery('Arijit Singh', 'Bollywood', 'arijit'), true);
});
