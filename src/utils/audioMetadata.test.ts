import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isSupportedAudioFile,
  parseFilenameMetadata,
  parseId3v2Buffer,
} from './audioMetadata';

function encodeSynchsafe(value: number): number[] {
  return [
    (value >> 21) & 0x7f,
    (value >> 14) & 0x7f,
    (value >> 7) & 0x7f,
    value & 0x7f,
  ];
}

function makeTextFrame(id: string, text: string): number[] {
  const idBytes = [...id].map((c) => c.charCodeAt(0));
  const payload = [0x03, ...Buffer.from(text, 'utf8')]; // UTF-8
  const len = encodeSynchsafe(payload.length);
  return [...idBytes, ...len, 0x00, 0x00, ...payload];
}

test('isSupportedAudioFile accepts required formats and rejects unsupported', () => {
  assert.equal(isSupportedAudioFile('song.mp3'), true);
  assert.equal(isSupportedAudioFile('song.FLAC'), true);
  assert.equal(isSupportedAudioFile('voice.m4a'), true);
  assert.equal(isSupportedAudioFile('track.ogg'), true);
  assert.equal(isSupportedAudioFile('master.wav'), true);
  assert.equal(isSupportedAudioFile('clip.aac'), true);
  assert.equal(isSupportedAudioFile('malware.exe'), false);
  assert.equal(isSupportedAudioFile('notes.txt'), false);
});

test('parseFilenameMetadata extracts artist and title', () => {
  assert.deepEqual(parseFilenameMetadata('Kora Vey - Midnight Horizon.mp3'), {
    artist: 'Kora Vey',
    title: 'Midnight Horizon',
  });
  assert.deepEqual(parseFilenameMetadata('quiet_demo_track.wav'), {
    artist: 'Local Artist',
    title: 'quiet demo track',
  });
});

test('parseId3v2Buffer reads ID3v2.4 TIT2, TPE1, TALB, TDRC frames', () => {
  const frames = [
    ...makeTextFrame('TIT2', 'Glass Horizon'),
    ...makeTextFrame('TPE1', 'Soren Lin'),
    ...makeTextFrame('TALB', 'Quiet Studies'),
    ...makeTextFrame('TDRC', '2026'),
  ];
  const header = [
    0x49, 0x44, 0x33, // ID3
    0x04, 0x00,       // v2.4.0
    0x00,             // flags
    ...encodeSynchsafe(frames.length),
  ];
  const arr = new Uint8Array([...header, ...frames]);
  const meta = parseId3v2Buffer(arr.buffer, 'fallback.mp3');
  assert.equal(meta.title, 'Glass Horizon');
  assert.equal(meta.artist, 'Soren Lin');
  assert.equal(meta.album, 'Quiet Studies');
  assert.equal(meta.year, 2026);
  assert.equal(meta.format, 'MP3');
});

test('parseId3v2Buffer falls back gracefully when no ID3 header exists', () => {
  const arr = new Uint8Array([0x00, 0x01, 0x02, 0x03]);
  const meta = parseId3v2Buffer(arr.buffer, 'Solis - Dusk.flac');
  assert.equal(meta.title, 'Dusk');
  assert.equal(meta.artist, 'Solis');
  assert.equal(meta.album, 'Local Library');
  assert.equal(meta.format, 'FLAC');
});
