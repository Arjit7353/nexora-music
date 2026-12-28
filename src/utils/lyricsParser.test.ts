import test from 'node:test';
import assert from 'node:assert/strict';
import { getActiveLyricIndex, parseLrcLyrics } from './lyricsParser.ts';

test('parseLrcLyrics parses and sorts multi-timestamp LRC lines', () => {
  const sample = `
[00:10.50]First line
[00:05.00][00:25.00]Chorus line
[00:15.250]Second line
[00:20.00]
`;
  const parsed = parseLrcLyrics(sample);
  assert.equal(parsed.length, 4);
  assert.deepEqual(
    parsed.map((l) => [l.timeSeconds, l.text]),
    [
      [5, 'Chorus line'],
      [10.5, 'First line'],
      [15.25, 'Second line'],
      [25, 'Chorus line'],
    ]
  );
});

test('getActiveLyricIndex returns active line using binary search', () => {
  const lines = parseLrcLyrics(`
[00:05.00]Line 1
[00:12.00]Line 2
[00:20.00]Line 3
`);
  assert.equal(getActiveLyricIndex(lines, 1.0), -1);
  assert.equal(getActiveLyricIndex(lines, 5.0), 0);
  assert.equal(getActiveLyricIndex(lines, 11.5), 0);
  assert.equal(getActiveLyricIndex(lines, 12.1), 1);
  assert.equal(getActiveLyricIndex(lines, 30.0), 2);
});
