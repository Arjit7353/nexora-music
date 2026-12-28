import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  FavoriteItem,
  PlaybackHistoryItem,
  Playlist,
  PlaylistTrack,
  Track,
  UserSettings,
} from '../types/music';

interface LocalAudioRecord {
  id: string;
  track: Omit<Track, 'playbackUrl'>;
  blob: Blob;
  artworkBlob?: Blob;
}

interface NexoraDBSchema extends DBSchema {
  localTracks: {
    key: string;
    value: LocalAudioRecord;
  };
  playlists: {
    key: string;
    value: Playlist;
  };
  playlistTracks: {
    key: string;
    value: PlaylistTrack;
    indexes: { 'by-playlist': string };
  };
  favorites: {
    key: string;
    value: FavoriteItem;
  };
  history: {
    key: string;
    value: PlaybackHistoryItem;
  };
  kv: {
    key: string;
    value: unknown;
  };
}

let dbPromise: Promise<IDBPDatabase<NexoraDBSchema>> | null = null;

function getDb(): Promise<IDBPDatabase<NexoraDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<NexoraDBSchema>('nexora-music-db', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('localTracks')) {
          db.createObjectStore('localTracks', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('playlists')) {
          db.createObjectStore('playlists', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('playlistTracks')) {
          const store = db.createObjectStore('playlistTracks', { keyPath: 'id' });
          store.createIndex('by-playlist', 'playlistId');
        }
        if (!db.objectStoreNames.contains('favorites')) {
          db.createObjectStore('favorites', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('history')) {
          db.createObjectStore('history', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('kv')) {
          db.createObjectStore('kv');
        }
      },
    });
  }
  return dbPromise;
}

export async function saveLocalTrackBlob(
  track: Omit<Track, 'playbackUrl'>,
  blob: Blob,
  artworkBlob?: Blob
): Promise<void> {
  const db = await getDb();
  await db.put('localTracks', {
    id: track.id,
    track,
    blob,
    artworkBlob,
  });
}

export async function loadAllLocalTracks(): Promise<Track[]> {
  const db = await getDb();
  const records = await db.getAll('localTracks');
  return records.map((rec) => {
    const audioUrl = URL.createObjectURL(rec.blob);
    const artUrl = rec.artworkBlob
      ? URL.createObjectURL(rec.artworkBlob)
      : rec.track.artworkUrl;
    return {
      ...rec.track,
      playbackUrl: audioUrl,
      artworkUrl: artUrl,
    };
  });
}

export async function deleteLocalTrackBlob(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('localTracks', id);
}

export async function getLocalTrackBlob(id: string): Promise<Blob | null> {
  const db = await getDb();
  const rec = await db.get('localTracks', id);
  return rec?.blob ?? null;
}

export async function saveLocalPlaylist(playlist: Playlist): Promise<void> {
  const db = await getDb();
  await db.put('playlists', playlist);
}

export async function loadLocalPlaylists(): Promise<Playlist[]> {
  const db = await getDb();
  return db.getAll('playlists');
}

export async function deleteLocalPlaylist(id: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['playlists', 'playlistTracks'], 'readwrite');
  await tx.objectStore('playlists').delete(id);
  const items = await tx.objectStore('playlistTracks').index('by-playlist').getAll(id);
  for (const item of items) {
    await tx.objectStore('playlistTracks').delete(item.id);
  }
  await tx.done;
}

export async function savePlaylistTrack(entry: PlaylistTrack): Promise<void> {
  const db = await getDb();
  await db.put('playlistTracks', entry);
}

export async function loadPlaylistTracks(playlistId: string): Promise<PlaylistTrack[]> {
  const db = await getDb();
  const items = await db.getAllFromIndex('playlistTracks', 'by-playlist', playlistId);
  return items.sort((a, b) => a.position - b.position);
}

export async function deletePlaylistTrack(entryId: string): Promise<void> {
  const db = await getDb();
  await db.delete('playlistTracks', entryId);
}

export async function saveLocalFavorite(fav: FavoriteItem): Promise<void> {
  const db = await getDb();
  await db.put('favorites', fav);
}

export async function deleteLocalFavorite(trackId: string): Promise<void> {
  const db = await getDb();
  await db.delete('favorites', trackId);
}

export async function loadLocalFavorites(): Promise<FavoriteItem[]> {
  const db = await getDb();
  const all = await db.getAll('favorites');
  return all.sort((a, b) => b.addedAt.localeCompare(a.addedAt));
}

export async function saveLocalHistory(item: PlaybackHistoryItem): Promise<void> {
  const db = await getDb();
  await db.put('history', item);
}

export async function loadLocalHistory(): Promise<PlaybackHistoryItem[]> {
  const db = await getDb();
  const all = await db.getAll('history');
  return all.sort((a, b) => b.playedAt.localeCompare(a.playedAt)).slice(0, 40);
}

export async function clearLocalHistory(): Promise<void> {
  const db = await getDb();
  await db.clear('history');
}

export async function saveSettingsKV(settings: UserSettings): Promise<void> {
  const db = await getDb();
  await db.put('kv', settings, 'userSettings');
}

export async function loadSettingsKV(): Promise<UserSettings | null> {
  const db = await getDb();
  const res = await db.get('kv', 'userSettings');
  return (res as UserSettings) ?? null;
}

export async function saveResumeState(state: {
  trackId: string;
  position: number;
}): Promise<void> {
  const db = await getDb();
  await db.put('kv', state, 'resumeState');
}

export async function loadResumeState(): Promise<{
  trackId: string;
  position: number;
} | null> {
  const db = await getDb();
  const res = await db.get('kv', 'resumeState');
  return (res as { trackId: string; position: number }) ?? null;
}

export async function getOrCreateDeviceId(): Promise<string> {
  const db = await getDb();
  const existing = await db.get('kv', 'deviceId');
  if (typeof existing === 'string' && existing.length > 0) return existing;
  const fresh = `dev_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  await db.put('kv', fresh, 'deviceId');
  return fresh;
}

export async function clearAllLocalLibraryData(): Promise<void> {
  const db = await getDb();
  const stores = ['localTracks', 'playlists', 'playlistTracks', 'favorites', 'history', 'kv'] as const;
  for (const s of stores) {
    await db.clear(s);
  }
}
