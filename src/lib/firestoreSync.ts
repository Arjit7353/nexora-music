import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  DeviceInfo,
  FavoriteItem,
  PlaybackHistoryItem,
  Playlist,
  Track,
  UserSettings,
} from '../types/music';

function safeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || 'item';
}

function clampStr(val: string | undefined, max: number): string {
  return (val ?? '').slice(0, max);
}

export async function syncUserProfileOnSignIn(user: {
  uid: string;
  displayName: string | null;
  photoURL: string | null;
  email: string | null;
  emailVerified: boolean;
}): Promise<void> {
  if (!user.emailVerified) return;
  const profilePath = `users/${user.uid}`;
  try {
    const profileRef = doc(db, 'users', user.uid);
    const snap = await getDocs(query(collection(db, 'users', user.uid, 'devices'), limit(1)));
    const payload: Record<string, unknown> = {
      uid: user.uid,
      displayName: clampStr(user.displayName || 'Nexora Listener', 80),
      updatedAt: serverTimestamp(),
    };
    if (user.photoURL && user.photoURL.startsWith('http')) {
      payload.photoURL = clampStr(user.photoURL, 500);
    }
    if (snap.empty) {
      payload.createdAt = serverTimestamp();
      await setDoc(profileRef, payload, { merge: false });
    } else {
      await setDoc(profileRef, { ...payload, createdAt: serverTimestamp() }, { merge: true });
    }

    if (user.email) {
      await setDoc(
        doc(db, 'users', user.uid, 'private', 'info'),
        {
          email: clampStr(user.email, 200),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }
}

export async function registerCurrentDevice(
  uid: string,
  deviceId: string,
  name: string,
  platform: DeviceInfo['platform']
): Promise<void> {
  const id = safeDocId(deviceId);
  const path = `users/${uid}/devices/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'devices', id), {
      ownerId: uid,
      name: clampStr(name, 100),
      platform,
      createdAt: serverTimestamp(),
      lastActiveAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadCloudLibrary(uid: string): Promise<{
  playlists: Playlist[];
  favorites: FavoriteItem[];
  history: PlaybackHistoryItem[];
  devices: DeviceInfo[];
}> {
  try {
    const [plSnap, favSnap, histSnap, devSnap] = await Promise.all([
      getDocs(query(collection(db, 'users', uid, 'playlists'), where('ownerId', '==', uid), limit(50))),
      getDocs(query(collection(db, 'users', uid, 'favorites'), where('ownerId', '==', uid), orderBy('addedAt', 'desc'), limit(100))),
      getDocs(query(collection(db, 'users', uid, 'history'), where('ownerId', '==', uid), orderBy('playedAt', 'desc'), limit(50))),
      getDocs(query(collection(db, 'users', uid, 'devices'), where('ownerId', '==', uid), limit(20))),
    ]);

    const playlists: Playlist[] = plSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId || uid),
        name: String(data.name || 'Untitled'),
        description: String(data.description || ''),
        artworkUrl: typeof data.artworkUrl === 'string' ? data.artworkUrl : undefined,
        trackCount: Number(data.trackCount || 0),
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
        updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
        synced: true,
      };
    });

    const favorites: FavoriteItem[] = favSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        trackId: String(data.trackId),
        title: String(data.title),
        artist: String(data.artist),
        album: String(data.album || ''),
        artworkUrl: String(data.artworkUrl || ''),
        duration: Number(data.duration || 0),
        sourceProvider: data.sourceProvider || 'local',
        sourceId: String(data.sourceId || d.id),
        mediaKind: data.mediaKind === 'video' ? 'video' : 'audio',
        addedAt: data.addedAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
      };
    });

    const history: PlaybackHistoryItem[] = histSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        trackId: String(data.trackId),
        title: String(data.title),
        artist: String(data.artist),
        album: String(data.album || ''),
        artworkUrl: String(data.artworkUrl || ''),
        duration: Number(data.duration || 0),
        sourceProvider: data.sourceProvider || 'local',
        sourceId: String(data.sourceId || d.id),
        mediaKind: data.mediaKind === 'video' ? 'video' : 'audio',
        playedAt: data.playedAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
      };
    });

    const devices: DeviceInfo[] = devSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name || 'Device'),
        platform: data.platform || 'web',
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
        lastActiveAt: data.lastActiveAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
      };
    });

    return { playlists, favorites, history, devices };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}`);
  }
}

export async function saveCloudPlaylist(uid: string, playlist: Playlist): Promise<void> {
  const id = safeDocId(playlist.id);
  const path = `users/${uid}/playlists/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'playlists', id), {
      ownerId: uid,
      name: clampStr(playlist.name, 100),
      description: clampStr(playlist.description, 400),
      ...(playlist.artworkUrl && playlist.artworkUrl.length <= 500
        ? { artworkUrl: playlist.artworkUrl }
        : {}),
      trackCount: Math.max(0, Math.min(5000, Math.round(playlist.trackCount))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudPlaylist(
  uid: string,
  playlistId: string,
  patch: { name?: string; description?: string; trackCount?: number }
): Promise<void> {
  const id = safeDocId(playlistId);
  const path = `users/${uid}/playlists/${id}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.name !== undefined) clean.name = clampStr(patch.name, 100);
    if (patch.description !== undefined) clean.description = clampStr(patch.description, 400);
    if (patch.trackCount !== undefined) {
      clean.trackCount = Math.max(0, Math.min(5000, Math.round(patch.trackCount)));
    }
    await updateDoc(doc(db, 'users', uid, 'playlists', id), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudPlaylist(uid: string, playlistId: string): Promise<void> {
  const id = safeDocId(playlistId);
  const path = `users/${uid}/playlists/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'playlists', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function toggleCloudFavorite(
  uid: string,
  track: Track,
  add: boolean
): Promise<void> {
  const id = safeDocId(track.id);
  const path = `users/${uid}/favorites/${id}`;
  try {
    const ref = doc(db, 'users', uid, 'favorites', id);
    if (!add) {
      await deleteDoc(ref);
      return;
    }
    await setDoc(ref, {
      ownerId: uid,
      trackId: clampStr(track.id, 160),
      title: clampStr(track.title, 180),
      artist: clampStr(track.artist, 140),
      album: clampStr(track.album, 140),
      ...(track.artworkUrl && !track.artworkUrl.startsWith('blob:') && track.artworkUrl.length <= 500
        ? { artworkUrl: track.artworkUrl }
        : {}),
      duration: Math.max(0, Math.min(86400, Math.round(track.duration))),
      sourceProvider: track.sourceProvider,
      sourceId: clampStr(track.sourceId, 160),
      mediaKind: track.mediaKind,
      addedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, add ? OperationType.CREATE : OperationType.DELETE, path);
  }
}

export async function pushCloudHistory(uid: string, track: Track): Promise<void> {
  const id = safeDocId(`h_${track.id}`);
  const path = `users/${uid}/history/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'history', id), {
      ownerId: uid,
      trackId: clampStr(track.id, 160),
      title: clampStr(track.title, 180),
      artist: clampStr(track.artist, 140),
      album: clampStr(track.album, 140),
      ...(track.artworkUrl && !track.artworkUrl.startsWith('blob:') && track.artworkUrl.length <= 500
        ? { artworkUrl: track.artworkUrl }
        : {}),
      duration: Math.max(0, Math.min(86400, Math.round(track.duration))),
      sourceProvider: track.sourceProvider,
      sourceId: clampStr(track.sourceId, 160),
      mediaKind: track.mediaKind,
      playedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCloudSettings(uid: string, settings: UserSettings): Promise<void> {
  const path = `users/${uid}/private/settings`;
  try {
    await setDoc(doc(db, 'users', uid, 'private', 'settings'), {
      audioQuality: settings.audioQuality,
      playbackSpeed: settings.playbackSpeed,
      equalizerEnabled: settings.equalizerEnabled,
      equalizerPreset: settings.equalizerPreset,
      equalizerBands: settings.equalizerBands.slice(0, 5),
      crossfadeSeconds: Math.max(0, Math.min(12, settings.crossfadeSeconds)),
      privacyAnalyticsOptOut: settings.privacyAnalyticsOptOut,
      resumeOnStartup: settings.resumeOnStartup,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudDevice(uid: string, deviceId: string): Promise<void> {
  const id = safeDocId(deviceId);
  const path = `users/${uid}/devices/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'devices', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteAllUserCloudData(uid: string): Promise<void> {
  const batch = writeBatch(db);
  const subcollections = ['playlists', 'favorites', 'history', 'devices'] as const;
  try {
    for (const sub of subcollections) {
      const snap = await getDocs(query(collection(db, 'users', uid, sub), where('ownerId', '==', uid), limit(100)));
      snap.docs.forEach((d) => batch.delete(d.ref));
    }
    batch.delete(doc(db, 'users', uid, 'private', 'info'));
    batch.delete(doc(db, 'users', uid, 'private', 'settings'));
    batch.delete(doc(db, 'users', uid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}
