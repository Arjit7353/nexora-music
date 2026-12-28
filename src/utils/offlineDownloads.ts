import type { Track } from '../types/music';
import { getLocalTrackBlob, saveLocalTrackBlob } from './indexedDb';

export function canDownloadTrackOffline(track: Track): boolean {
  if (track.sourceProvider === 'youtube' || track.sourceProvider === 'radio' || track.metadata?.isLive) {
    return false;
  }
  if (track.sourceProvider === 'local') return false; // Already stored on device
  if (track.sourceProvider === 'audius' && /^[a-zA-Z0-9]{1,32}$/.test(track.sourceId)) {
    return true;
  }
  if (track.sourceProvider === 'jiosaavn' && track.playbackUrl?.startsWith('https://')) {
    try {
      const host = new URL(track.playbackUrl).hostname.toLowerCase();
      return host === 'saavncdn.com' || host.endsWith('.saavncdn.com');
    } catch {
      return false;
    }
  }
  if (track.sourceProvider === 'archive' && track.playbackUrl?.startsWith('https://')) {
    try {
      const host = new URL(track.playbackUrl).hostname.toLowerCase();
      return host === 'archive.org' || host.endsWith('.archive.org');
    } catch {
      return false;
    }
  }
  return false;
}

export function buildDownloadEndpointUrl(track: Track): string | null {
  if (!canDownloadTrackOffline(track)) return null;
  const params = new URLSearchParams({
    provider: track.sourceProvider,
    sourceId: track.sourceId,
    title: `${track.artist} - ${track.title}`.slice(0, 80),
  });
  if ((track.sourceProvider === 'archive' || track.sourceProvider === 'jiosaavn') && track.playbackUrl) {
    params.set('url', track.playbackUrl);
  }
  return `/api/media/download?${params.toString()}`;
}

export function makeOfflineTrackId(track: Track): string {
  if (track.id.startsWith('offline_')) return track.id;
  return `offline_${track.sourceProvider}_${track.sourceId}`;
}

export interface DownloadProgress {
  loaded: number;
  total: number;
  percent: number; // 0..100, or -1 if total unknown
}

export async function downloadTrackForOffline(
  track: Track,
  onProgress?: (progress: DownloadProgress) => void
): Promise<Track> {
  const endpoint = buildDownloadEndpointUrl(track);
  if (!endpoint) {
    throw new Error(
      track.sourceProvider === 'youtube'
        ? 'YouTube downloads are not allowed by API policy.'
        : track.sourceProvider === 'radio'
        ? 'Live FM streams cannot be downloaded as files.'
        : 'This track does not provide an authorized offline download.'
    );
  }

  const res = await fetch(endpoint);
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || `Download failed (HTTP ${res.status}).`);
  }

  const total = Number(res.headers.get('content-length')) || 0;
  const contentType = res.headers.get('content-type') || 'audio/mpeg';

  let blob: Blob;
  if (res.body && typeof res.body.getReader === 'function') {
    const reader = res.body.getReader();
    const chunks: BlobPart[] = [];
    let loaded = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.byteLength;
      const percent = total > 0 ? Math.min(99, Math.round((loaded / total) * 100)) : -1;
      onProgress?.({ loaded, total, percent });
    }
    blob = new Blob(chunks, { type: contentType });
  } else {
    blob = await res.blob();
  }

  onProgress?.({ loaded: blob.size, total: blob.size, percent: 100 });

  // Best-effort artwork caching (non-blocking if remote host blocks CORS)
  let artworkBlob: Blob | undefined;
  if (track.artworkUrl && track.artworkUrl.startsWith('https://')) {
    try {
      const artRes = await fetch(track.artworkUrl, { signal: AbortSignal.timeout(4000) });
      if (artRes.ok) {
        const candidate = await artRes.blob();
        if (candidate.size > 0 && candidate.size < 2 * 1024 * 1024) {
          artworkBlob = candidate;
        }
      }
    } catch {
      artworkBlob = undefined;
    }
  }

  const offlineId = makeOfflineTrackId(track);
  const ext = contentType.includes('mp4')
    ? 'MP4'
    : contentType.includes('webm')
    ? 'WEBM'
    : contentType.includes('ogg')
    ? 'OGG'
    : contentType.includes('flac')
    ? 'FLAC'
    : contentType.includes('wav')
    ? 'WAV'
    : 'MP3';

  const savedRecord: Omit<Track, 'playbackUrl'> = {
    id: offlineId,
    title: track.title,
    artist: track.artist,
    album: track.album,
    artworkUrl: track.artworkUrl,
    duration: track.duration,
    sourceProvider: 'local',
    sourceId: track.sourceId,
    mediaKind: contentType.startsWith('video/') ? 'video' : 'audio',
    licenseType: `${track.licenseType} · Saved Offline`,
    isDownloadable: true,
    supportsBackgroundPlayback: !contentType.startsWith('video/'),
    supportsEqualizer: !contentType.startsWith('video/'),
    addedAt: new Date().toISOString(),
    metadata: {
      ...track.metadata,
      fileSize: blob.size,
      mimeType: contentType,
      format: ext,
      attribution: `Downloaded from ${track.sourceProvider} for offline listening`,
    },
  };

  await saveLocalTrackBlob(savedRecord, blob, artworkBlob);

  return {
    ...savedRecord,
    playbackUrl: URL.createObjectURL(blob),
    artworkUrl: artworkBlob ? URL.createObjectURL(artworkBlob) : track.artworkUrl,
  };
}

export async function exportSavedTrackToDevice(track: Track): Promise<void> {
  const blob = await getLocalTrackBlob(track.id);
  if (!blob) {
    throw new Error('Offline audio file not found on this device.');
  }
  const mime = blob.type || track.metadata?.mimeType || 'audio/mpeg';
  const ext = mime.includes('mp4')
    ? 'mp4'
    : mime.includes('webm')
    ? 'webm'
    : mime.includes('ogg')
    ? 'ogg'
    : mime.includes('flac')
    ? 'flac'
    : mime.includes('wav')
    ? 'wav'
    : 'mp3';
  const safeName = `${track.artist} - ${track.title}`
    .replace(/[^\w\s.-]+/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 72);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName || 'nexora_track'}.${ext}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function getOfflineStorageEstimate(): Promise<{ usedBytes: number; quotaBytes: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
  try {
    const est = await navigator.storage.estimate();
    return {
      usedBytes: est.usage ?? 0,
      quotaBytes: est.quota ?? 0,
    };
  } catch {
    return null;
  }
}
