export const SUPPORTED_AUDIO_EXTENSIONS = [
  'mp3',
  'aac',
  'm4a',
  'wav',
  'flac',
  'ogg',
] as const;

export const SUPPORTED_AUDIO_ACCEPT =
  '.mp3,.aac,.m4a,.wav,.flac,.ogg,audio/mpeg,audio/aac,audio/mp4,audio/x-m4a,audio/wav,audio/x-wav,audio/flac,audio/ogg';

export interface ParsedAudioMeta {
  title: string;
  artist: string;
  album: string;
  genre?: string;
  year?: number;
  format: string;
  artworkBytes?: Uint8Array;
  artworkMime?: string;
}

export function getAudioExtension(fileName: string): string {
  const parts = fileName.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

export function isSupportedAudioFile(fileName: string, mimeType = ''): boolean {
  const ext = getAudioExtension(fileName);
  if ((SUPPORTED_AUDIO_EXTENSIONS as readonly string[]).includes(ext)) {
    return true;
  }
  const mime = mimeType.toLowerCase();
  return (
    mime === 'audio/mpeg' ||
    mime === 'audio/mp3' ||
    mime === 'audio/aac' ||
    mime === 'audio/mp4' ||
    mime === 'audio/x-m4a' ||
    mime === 'audio/wav' ||
    mime === 'audio/x-wav' ||
    mime === 'audio/flac' ||
    mime === 'audio/ogg'
  );
}

export function parseFilenameMetadata(fileName: string): { title: string; artist: string } {
  const withoutExt = fileName.replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim();
  const dashSplit = withoutExt.split(/\s+-\s+/);
  if (dashSplit.length >= 2) {
    return {
      artist: dashSplit[0].trim() || 'Unknown Artist',
      title: dashSplit.slice(1).join(' - ').trim() || withoutExt,
    };
  }
  return {
    artist: 'Local Artist',
    title: withoutExt || 'Untitled Track',
  };
}

function decodeTextFrame(bytes: Uint8Array): string {
  if (bytes.length <= 1) return '';
  const encoding = bytes[0];
  const content = bytes.subarray(1);
  let text = '';
  try {
    if (encoding === 0) {
      text = new TextDecoder('iso-8859-1').decode(content);
    } else if (encoding === 1) {
      text = new TextDecoder('utf-16').decode(content);
    } else if (encoding === 2) {
      text = new TextDecoder('utf-16be').decode(content);
    } else {
      text = new TextDecoder('utf-8').decode(content);
    }
  } catch {
    text = new TextDecoder('utf-8', { fatal: false }).decode(content);
  }
  return text.replace(/\0/g, '').trim();
}

function readSynchsafeInt(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] & 0x7f) << 21) |
    ((bytes[offset + 1] & 0x7f) << 14) |
    ((bytes[offset + 2] & 0x7f) << 7) |
    (bytes[offset + 3] & 0x7f)
  );
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) >>> 0) +
    (bytes[offset + 1] << 16) +
    (bytes[offset + 2] << 8) +
    bytes[offset + 3]
  );
}

function parseApicFrame(data: Uint8Array): { mime: string; bytes: Uint8Array } | null {
  if (data.length < 10) return null;
  const encoding = data[0];
  let idx = 1;
  while (idx < data.length && data[idx] !== 0) idx++;
  if (idx >= data.length) return null;
  const mimeRaw = new TextDecoder('iso-8859-1').decode(data.subarray(1, idx)).trim();
  const mime = mimeRaw || 'image/jpeg';
  idx += 1; // skip null
  idx += 1; // skip picture type byte
  // skip description (null-terminated)
  if (encoding === 1 || encoding === 2) {
    while (idx + 1 < data.length && !(data[idx] === 0 && data[idx + 1] === 0)) {
      idx += 2;
    }
    idx += 2;
  } else {
    while (idx < data.length && data[idx] !== 0) idx++;
    idx += 1;
  }
  if (idx >= data.length) return null;
  return { mime, bytes: data.subarray(idx) };
}

export function parseId3v2Buffer(buffer: ArrayBuffer, fileName: string): ParsedAudioMeta {
  const fallback = parseFilenameMetadata(fileName);
  const ext = getAudioExtension(fileName).toUpperCase() || 'AUDIO';
  const result: ParsedAudioMeta = {
    title: fallback.title,
    artist: fallback.artist,
    album: 'Local Library',
    format: ext,
  };

  const bytes = new Uint8Array(buffer);
  if (
    bytes.length < 10 ||
    bytes[0] !== 0x49 || // I
    bytes[1] !== 0x44 || // D
    bytes[2] !== 0x33    // 3
  ) {
    return result;
  }

  const versionMajor = bytes[3];
  if (versionMajor !== 3 && versionMajor !== 4) {
    return result;
  }

  const tagSize = Math.min(readSynchsafeInt(bytes, 6) + 10, bytes.length);
  let offset = 10;

  // Skip extended header if present
  const flags = bytes[5];
  if ((flags & 0x40) !== 0 && offset + 4 <= tagSize) {
    const extSize =
      versionMajor === 4
        ? readSynchsafeInt(bytes, offset)
        : readUint32BE(bytes, offset) + 4;
    offset += Math.max(0, extSize);
  }

  while (offset + 10 <= tagSize) {
    const frameId = String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3]
    );
    if (!/^[A-Z0-9]{4}$/.test(frameId)) break;

    const frameSize =
      versionMajor === 4
        ? readSynchsafeInt(bytes, offset + 4)
        : readUint32BE(bytes, offset + 4);
    if (frameSize <= 0 || offset + 10 + frameSize > tagSize) break;

    const frameData = bytes.subarray(offset + 10, offset + 10 + frameSize);

    if (frameId === 'TIT2') {
      const val = decodeTextFrame(frameData);
      if (val) result.title = val;
    } else if (frameId === 'TPE1') {
      const val = decodeTextFrame(frameData);
      if (val) result.artist = val;
    } else if (frameId === 'TALB') {
      const val = decodeTextFrame(frameData);
      if (val) result.album = val;
    } else if (frameId === 'TCON') {
      const val = decodeTextFrame(frameData).replace(/^\(\d+\)/, '').trim();
      if (val) result.genre = val;
    } else if (frameId === 'TYER' || frameId === 'TDRC') {
      const val = decodeTextFrame(frameData);
      const yr = parseInt(val.slice(0, 4), 10);
      if (Number.isFinite(yr) && yr >= 1900 && yr <= 2100) {
        result.year = yr;
      }
    } else if (frameId === 'APIC' && !result.artworkBytes) {
      const apic = parseApicFrame(frameData);
      if (apic && apic.bytes.length > 0 && apic.bytes.length <= 2 * 1024 * 1024) {
        result.artworkBytes = apic.bytes;
        result.artworkMime = apic.mime;
      }
    }

    offset += 10 + frameSize;
  }

  return result;
}
