import test from 'node:test';
import assert from 'node:assert/strict';
import type { Track } from '../types/music.ts';
import {
  buildSearchSuggestions,
  filterAndSortSearchTracks,
  fuzzyMatchScore,
} from './searchUtils.ts';

function makeTrack(partial: Partial<Track>): Track {
  return {
    id: partial.id ?? 't1',
    title: partial.title ?? 'Song',
    artist: partial.artist ?? 'Artist',
    album: partial.album ?? 'Album',
    artworkUrl: '',
    duration: partial.duration ?? 200,
    sourceProvider: partial.sourceProvider ?? 'audius',
    sourceId: partial.sourceId ?? 's1',
    mediaKind: 'audio',
    licenseType: 'CC',
    isDownloadable: partial.isDownloadable ?? true,
    supportsBackgroundPlayback: true,
    supportsEqualizer: true,
    playCount: partial.playCount ?? 100,
  };
}

test('fuzzyMatchScore matches typos and prefixes', () => {
  assert.equal(fuzzyMatchScore('Arijit Singh', 'Arijit Singh'), 1);
  assert.ok(fuzzyMatchScore('arij', 'Arijit Singh') > 0.8);
  assert.ok(fuzzyMatchScore('arijt sing', 'Arijit Singh') > 0.5);
  assert.equal(fuzzyMatchScore('zzzzzz', 'Arijit Singh'), 0);
});

test('filterAndSortSearchTracks filters duration and downloadable and sorts', () => {
  const tracks = [
    makeTrack({ id: 'a', title: 'Alpha', duration: 120, playCount: 50, isDownloadable: false }),
    makeTrack({ id: 'b', title: 'Beta', duration: 240, playCount: 500, isDownloadable: true }),
    makeTrack({ id: 'c', title: 'Gamma', duration: 420, playCount: 200, isDownloadable: true }),
  ];

  const shortOnly = filterAndSortSearchTracks(tracks, {
    duration: 'short',
    downloadableOnly: false,
    sortBy: 'relevance',
  });
  assert.deepEqual(shortOnly.map((t) => t.id), ['a']);

  const dlByPlays = filterAndSortSearchTracks(tracks, {
    duration: 'all',
    downloadableOnly: true,
    sortBy: 'plays',
  });
  assert.deepEqual(dlByPlays.map((t) => t.id), ['b', 'c']);
});

test('buildSearchSuggestions ranks singers, recents, and tracks', () => {
  const suggestions = buildSearchSuggestions({
    query: 'arij',
    recentSearches: ['Arijit Singh Romantic'],
    singers: [{ name: 'Arijit Singh', genre: 'Bollywood' }],
    localTracks: [makeTrack({ id: 'l1', title: 'Tum Hi Ho', artist: 'Arijit Singh' })],
    genres: ['Lo-Fi', 'Bollywood'],
  });
  assert.ok(suggestions.length >= 2);
  assert.ok(suggestions.some((s) => s.label === 'Arijit Singh'));
});
