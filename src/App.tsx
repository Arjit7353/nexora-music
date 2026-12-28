import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  deleteUser,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  Compass,
  Download,
  Home,
  Library,
  ListMusic,
  PlaySquare,
  Radio,
  Search,
  Settings,
} from 'lucide-react';
import type {
  Album,
  AppRoute,
  Artist,
  CuratedPlaylist,
  DeviceInfo,
  EqualizerPresetId,
  FavoriteItem,
  LanguageFilterId,
  MoodFilterId,
  PlaybackHistoryItem,
  Playlist,
  Track,
  UserSettings,
} from './types/music';
import { auth, googleProvider } from './lib/firebase';
import {
  deleteAllUserCloudData,
  deleteCloudDevice,
  deleteCloudPlaylist,
  loadCloudLibrary,
  pushCloudHistory,
  registerCurrentDevice,
  saveCloudPlaylist,
  saveCloudSettings,
  syncUserProfileOnSignIn,
  toggleCloudFavorite,
  updateCloudPlaylist,
} from './lib/firestoreSync';
import { useAudioEngine } from './hooks/useAudioEngine';
import { detectDuplicateTracks, EQ_PRESETS } from './utils/audioLogic';
import {
  isSupportedAudioFile,
  parseId3v2Buffer,
  SUPPORTED_AUDIO_ACCEPT,
} from './utils/audioMetadata';
import {
  clearAllLocalLibraryData,
  clearLocalHistory,
  deleteLocalFavorite,
  deleteLocalPlaylist,
  deleteLocalTrackBlob,
  deletePlaylistTrack,
  getOrCreateDeviceId,
  loadAllLocalTracks,
  loadLocalFavorites,
  loadLocalHistory,
  loadLocalPlaylists,
  loadPlaylistTracks,
  loadSettingsKV,
  saveLocalFavorite,
  saveLocalHistory,
  saveLocalPlaylist,
  saveLocalTrackBlob,
  savePlaylistTrack,
  saveSettingsKV,
} from './utils/indexedDb';
import {
  FEATURED_PLAYLISTS,
  STARTER_ALBUMS,
  STARTER_ARTISTS,
  STARTER_TRACKS,
} from './utils/starterCatalog';
import {
  canDownloadTrackOffline,
  downloadTrackForOffline,
  exportSavedTrackToDevice,
  makeOfflineTrackId,
} from './utils/offlineDownloads';
import {
  createEmptyTasteProfile,
  loadTasteProfile,
  recordTasteSignal,
  saveTasteProfile,
  type TasteProfile,
  type TasteSignal,
} from './utils/recommendationEngine';
import { AddToPlaylistModal } from './components/AddToPlaylistModal';
import { FullScreenPlayer } from './components/FullScreenPlayer';
import { MiniPlayer } from './components/MiniPlayer';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstallButton';
import { CuratedPlaylistView } from './components/views/CuratedPlaylistView';
import { AlbumDetailView, ArtistDetailView } from './components/views/DetailViews';
import { ExploreView } from './components/views/ExploreView';
import { HomeView } from './components/views/HomeView';
import { LibraryView } from './components/views/LibraryView';
import { PlaylistsView } from './components/views/PlaylistsView';
import { RadioView } from './components/views/RadioView';
import { SearchView } from './components/views/SearchView';
import { SettingsView } from './components/views/SettingsView';
import { VideoPlayerView } from './components/views/VideoPlayerView';

const DEFAULT_SETTINGS: UserSettings = {
  audioQuality: 'auto',
  playbackSpeed: 1,
  equalizerEnabled: true,
  equalizerPreset: 'flat',
  equalizerBands: [...EQ_PRESETS.flat.gains],
  crossfadeSeconds: 0,
  privacyAnalyticsOptOut: true,
  resumeOnStartup: true,
  sleepTimerMinutes: null,
};

function BrandLogo() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#8B5CF6] to-[#22D3EE] p-[1px]">
        <div className="flex h-full w-full items-center justify-center rounded-[7px] bg-[#12121A]">
          <div className="flex items-end gap-[2px]">
            <span className="h-2.5 w-[2.5px] rounded-full bg-[#8B5CF6]" />
            <span className="h-4 w-[2.5px] rounded-full bg-[#F4F4F7]" />
            <span className="h-3 w-[2.5px] rounded-full bg-[#22D3EE]" />
          </div>
        </div>
      </div>
      <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
        NEXORA
      </span>
    </div>
  );
}

async function readAudioDuration(file: Blob): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const probe = new Audio();
    probe.preload = 'metadata';
    const done = (val: number) => {
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(val) && val > 0 ? val : 0);
    };
    probe.addEventListener('loadedmetadata', () => done(probe.duration), { once: true });
    probe.addEventListener('error', () => done(0), { once: true });
    probe.src = url;
  });
}

export default function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [route, setRoute] = useState<AppRoute>('home');
  const [searchSeed, setSearchSeed] = useState('');
  const [searchLanguage, setSearchLanguage] = useState<LanguageFilterId>('all');
  const [playerExpanded, setPlayerExpanded] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [deviceId, setDeviceId] = useState('dev_local');
  const [devices, setDevices] = useState<DeviceInfo[]>([]);

  const [importedTracks, setImportedTracks] = useState<Track[]>([]);
  const [userPlaylists, setUserPlaylists] = useState<Playlist[]>([]);
  const [playlistTrackMap, setPlaylistTrackMap] = useState<Record<string, Track[]>>({});
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [history, setHistory] = useState<PlaybackHistoryItem[]>([]);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);

  const [selectedPlaylist, setSelectedPlaylist] = useState<Playlist | null>(null);
  const [selectedCuratedPlaylist, setSelectedCuratedPlaylist] = useState<CuratedPlaylist | null>(null);
  const [selectedAlbum, setSelectedAlbum] = useState<Album | null>(null);
  const [selectedArtist, setSelectedArtist] = useState<Artist | null>(null);
  const [activeVideo, setActiveVideo] = useState<Track | null>(null);
  const [videoQueue, setVideoQueue] = useState<Track[]>([]);
  const [playlistModalTrack, setPlaylistModalTrack] = useState<Track | null>(null);
  const [tasteProfile, setTasteProfile] = useState<TasteProfile>(() => loadTasteProfile());

  const [toast, setToast] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [activeDownloads, setActiveDownloads] = useState<Record<string, number>>({});

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  const applyTasteSignal = useCallback((signal: TasteSignal) => {
    setTasteProfile((prev) => {
      const next = recordTasteSignal(prev, signal);
      saveTasteProfile(next);
      return next;
    });
  }, []);

  const handleResetTaste = useCallback(() => {
    const empty = createEmptyTasteProfile();
    saveTasteProfile(empty);
    setTasteProfile(empty);
    showToast('Taste profile reset — your feed will learn fresh.');
  }, [showToast]);

  const allLocalTracks = useMemo(
    () => [...importedTracks, ...STARTER_TRACKS],
    [importedTracks]
  );

  const allPlaylists = useMemo(
    () => [...FEATURED_PLAYLISTS.map((f) => f.playlist), ...userPlaylists],
    [userPlaylists]
  );

  const favoriteIds = useMemo(
    () => new Set(favorites.map((f) => f.trackId)),
    [favorites]
  );

  const persistSettings = useCallback(
    (next: UserSettings) => {
      setSettings(next);
      void saveSettingsKV(next);
      if (user?.emailVerified) {
        void saveCloudSettings(user.uid, next).catch(() => undefined);
      }
    },
    [user]
  );

  const handleTrackPlayed = useCallback(
    (track: Track) => {
      const entry: PlaybackHistoryItem = {
        id: `h_${track.id}`,
        trackId: track.id,
        title: track.title,
        artist: track.artist,
        album: track.album,
        artworkUrl: track.artworkUrl,
        duration: track.duration,
        sourceProvider: track.sourceProvider,
        sourceId: track.sourceId,
        mediaKind: track.mediaKind,
        playedAt: new Date().toISOString(),
      };
      setHistory((prev) => [entry, ...prev.filter((h) => h.trackId !== track.id)].slice(0, 40));
      void saveLocalHistory(entry);
      applyTasteSignal({ type: 'play', track });
      if (user?.emailVerified) {
        void pushCloudHistory(user.uid, track).catch(() => undefined);
      }
    },
    [applyTasteSignal, user]
  );

  const offlineUrlMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const t of importedTracks) {
      if (!t.playbackUrl) continue;
      map[t.id] = t.playbackUrl;
      if (t.id.startsWith('offline_audius_')) {
        map[`audius_${t.sourceId}`] = t.playbackUrl;
      } else if (t.id.startsWith('offline_archive_')) {
        map[`archive_${t.sourceId}`] = t.playbackUrl;
      }
    }
    return map;
  }, [importedTracks]);

  const downloadedIdSet = useMemo(() => new Set(importedTracks.map((t) => t.id)), [importedTracks]);

  const getDownloadStatus = useCallback(
    (track: Track): { status: 'idle' | 'downloading' | 'downloaded'; percent?: number } => {
      const offlineId = makeOfflineTrackId(track);
      if (downloadedIdSet.has(offlineId) || downloadedIdSet.has(track.id)) {
        return { status: 'downloaded', percent: 100 };
      }
      if (Object.prototype.hasOwnProperty.call(activeDownloads, offlineId)) {
        return { status: 'downloading', percent: activeDownloads[offlineId] };
      }
      return { status: 'idle' };
    },
    [activeDownloads, downloadedIdSet]
  );

  const handleTrackComplete = useCallback(
    (track: Track) => {
      applyTasteSignal({ type: 'complete', track });
    },
    [applyTasteSignal]
  );

  const handleDownloadTrack = useCallback(
    async (track: Track): Promise<boolean> => {
      if (!canDownloadTrackOffline(track)) {
        showToast(
          track.sourceProvider === 'youtube'
            ? 'YouTube downloads are not permitted by API policy.'
            : track.sourceProvider === 'radio'
            ? 'Live FM streams cannot be downloaded as files.'
            : 'This track is already on your device or unavailable offline.'
        );
        return false;
      }
      const offlineId = makeOfflineTrackId(track);
      if (downloadedIdSet.has(offlineId)) {
        showToast(`"${track.title}" is already saved offline.`);
        return true;
      }
      if (Object.prototype.hasOwnProperty.call(activeDownloads, offlineId)) {
        return false;
      }

      setActiveDownloads((prev) => ({ ...prev, [offlineId]: 0 }));
      try {
        const saved = await downloadTrackForOffline(track, (progress) => {
          setActiveDownloads((prev) => ({
            ...prev,
            [offlineId]: progress.percent,
          }));
        });
        setImportedTracks((prev) => [saved, ...prev.filter((t) => t.id !== saved.id)]);
        applyTasteSignal({ type: 'download', track });
        showToast(`Saved "${track.title}" offline for instant playback.`);
        return true;
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : `Could not save "${track.title}" offline.`
        );
        return false;
      } finally {
        setActiveDownloads((prev) => {
          const next = { ...prev };
          delete next[offlineId];
          return next;
        });
      }
    },
    [activeDownloads, applyTasteSignal, downloadedIdSet, showToast]
  );

  const handleDownloadAll = useCallback(
    async (tracksToSave: Track[]) => {
      const candidates = tracksToSave.filter(
        (t) =>
          canDownloadTrackOffline(t) &&
          !downloadedIdSet.has(makeOfflineTrackId(t))
      );
      if (candidates.length === 0) {
        showToast('All eligible tracks in this playlist are already saved offline.');
        return;
      }
      let savedCount = 0;
      for (const t of candidates) {
        const ok = await handleDownloadTrack(t);
        if (ok) savedCount += 1;
      }
      if (savedCount > 0) {
        showToast(`Saved ${savedCount} song${savedCount === 1 ? '' : 's'} offline.`);
      }
    },
    [downloadedIdSet, handleDownloadTrack, showToast]
  );

  const handleExportTrack = useCallback(
    async (track: Track) => {
      try {
        await exportSavedTrackToDevice(track);
        showToast(`Exported "${track.title}" to your device.`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to export offline file.');
      }
    },
    [showToast]
  );

  const handleEarlySkip = useCallback(
    (track: Track) => {
      applyTasteSignal({ type: 'skip', track });
    },
    [applyTasteSignal]
  );

  const engine = useAudioEngine({
    initialEqEnabled: settings.equalizerEnabled,
    initialEqPreset: settings.equalizerPreset,
    initialEqBands: settings.equalizerBands,
    initialPlaybackSpeed: settings.playbackSpeed,
    offlineUrlMap,
    onTrackPlayed: handleTrackPlayed,
    onTrackComplete: handleTrackComplete,
    onEarlySkip: handleEarlySkip,
    onEqChange: (enabled, preset, bands) => {
      persistSettings({
        ...settings,
        equalizerEnabled: enabled,
        equalizerPreset: preset,
        equalizerBands: bands,
      });
    },
    onSpeedChange: (speed) => {
      persistSettings({ ...settings, playbackSpeed: speed });
    },
  });

  // Load IndexedDB state on startup
  useEffect(() => {
    let active = true;
    (async () => {
      const [devId, localT, localP, localF, localH, storedSettings] = await Promise.all([
        getOrCreateDeviceId(),
        loadAllLocalTracks(),
        loadLocalPlaylists(),
        loadLocalFavorites(),
        loadLocalHistory(),
        loadSettingsKV(),
      ]);
      if (!active) return;
      setDeviceId(devId);
      setImportedTracks(localT);
      setUserPlaylists(localP);
      setFavorites(localF);
      setHistory(localH);
      if (storedSettings) {
        setSettings(storedSettings);
        engine.setEqEnabled(storedSettings.equalizerEnabled);
        engine.setEqPreset(storedSettings.equalizerPreset);
        engine.setPlaybackSpeed(storedSettings.playbackSpeed);
      }

      const trackMap: Record<string, Track[]> = {};
      for (const f of FEATURED_PLAYLISTS) {
        trackMap[f.playlist.id] = f.trackIds
          .map((id) => STARTER_TRACKS.find((t) => t.id === id))
          .filter((t): t is Track => Boolean(t));
      }
      const combinedLookup = new Map<string, Track>();
      [...localT, ...STARTER_TRACKS].forEach((t) => combinedLookup.set(t.id, t));
      for (const pl of localP) {
        const entries = await loadPlaylistTracks(pl.id);
        trackMap[pl.id] = entries.map((e) => {
          const live = combinedLookup.get(e.trackId);
          return live ?? { ...e.trackSnapshot };
        });
      }
      setPlaylistTrackMap(trackMap);
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Firebase Auth listener & cloud sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
      if (!fbUser || !fbUser.emailVerified) {
        setDevices([]);
        return;
      }
      try {
        await syncUserProfileOnSignIn({
          uid: fbUser.uid,
          displayName: fbUser.displayName,
          photoURL: fbUser.photoURL,
          email: fbUser.email,
          emailVerified: fbUser.emailVerified,
        });
        const devId = await getOrCreateDeviceId();
        const isStandalone = window.matchMedia('(display-mode: standalone)').matches;
        await registerCurrentDevice(
          fbUser.uid,
          devId,
          isStandalone ? 'NEXORA PWA' : 'Web Browser',
          isStandalone ? 'pwa' : 'web'
        );
        const cloud = await loadCloudLibrary(fbUser.uid);
        setDevices(cloud.devices);
        if (cloud.playlists.length > 0) {
          setUserPlaylists((prev) => {
            const byId = new Map(prev.map((p) => [p.id, p]));
            cloud.playlists.forEach((p) => byId.set(p.id, p));
            return Array.from(byId.values());
          });
        }
        if (cloud.favorites.length > 0) {
          setFavorites((prev) => {
            const byId = new Map(prev.map((f) => [f.trackId, f]));
            cloud.favorites.forEach((f) => byId.set(f.trackId, f));
            return Array.from(byId.values());
          });
        }
        if (cloud.history.length > 0) {
          setHistory((prev) => {
            const byId = new Map(prev.map((h) => [h.trackId, h]));
            cloud.history.forEach((h) => byId.set(h.trackId, h));
            return Array.from(byId.values()).slice(0, 40);
          });
        }
      } catch (err) {
        console.error('Cloud sync notice:', err);
      }
    });
    return unsub;
  }, []);

  const handleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in — cloud sync active.');
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to complete Google Sign-In.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
      showToast('Signed out. Local library remains on this device.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleImportFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    let added = 0;
    let skippedDup = 0;
    let unsupported = 0;
    const newlyAdded: Track[] = [];

    for (const file of Array.from(files)) {
      if (!isSupportedAudioFile(file.name, file.type)) {
        unsupported += 1;
        continue;
      }
      const headerSlice = await file.slice(0, 512 * 1024).arrayBuffer();
      const parsed = parseId3v2Buffer(headerSlice, file.name);
      const duration = await readAudioDuration(file);

      if (
        detectDuplicateTracks([...importedTracks, ...newlyAdded], {
          title: parsed.title,
          artist: parsed.artist,
          duration,
          metadata: { fileSize: file.size },
        })
      ) {
        skippedDup += 1;
        continue;
      }

      const id = `local_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
      const artworkBlob = parsed.artworkBytes
        ? new Blob([parsed.artworkBytes as BlobPart], {
            type: parsed.artworkMime || 'image/jpeg',
          })
        : undefined;

      const trackRecord: Omit<Track, 'playbackUrl'> = {
        id,
        title: parsed.title,
        artist: parsed.artist,
        album: parsed.album,
        artworkUrl: '',
        duration,
        sourceProvider: 'local',
        sourceId: id,
        mediaKind: 'audio',
        licenseType: 'User-Owned Local File',
        isDownloadable: true,
        supportsBackgroundPlayback: true,
        supportsEqualizer: true,
        addedAt: new Date().toISOString(),
        metadata: {
          genre: parsed.genre,
          year: parsed.year,
          fileSize: file.size,
          mimeType: file.type || undefined,
          format: parsed.format,
          attribution: 'Stored locally in browser IndexedDB',
        },
      };

      await saveLocalTrackBlob(trackRecord, file, artworkBlob);

      const audioUrl = URL.createObjectURL(file);
      const artUrl = artworkBlob ? URL.createObjectURL(artworkBlob) : '';
      newlyAdded.push({ ...trackRecord, playbackUrl: audioUrl, artworkUrl: artUrl });
      added += 1;
    }

    if (newlyAdded.length > 0) {
      setImportedTracks((prev) => [...newlyAdded, ...prev]);
    }

    const parts: string[] = [];
    if (added > 0) parts.push(`Imported ${added} track${added === 1 ? '' : 's'}`);
    if (skippedDup > 0) parts.push(`${skippedDup} duplicate${skippedDup === 1 ? '' : 's'} skipped`);
    if (unsupported > 0) parts.push(`${unsupported} unsupported file${unsupported === 1 ? '' : 's'} ignored`);
    const summary = parts.join(' · ') || 'No audio files imported.';
    setImportNotice(summary);
    showToast(summary);
    setRoute('library');
  };

  const handleDeleteLocalTrack = async (trackId: string) => {
    await deleteLocalTrackBlob(trackId);
    setImportedTracks((prev) => prev.filter((t) => t.id !== trackId));
    showToast('Removed local file from device storage.');
  };

  const handleToggleFavorite = (track: Track) => {
    const exists = favoriteIds.has(track.id);
    if (exists) {
      setFavorites((prev) => prev.filter((f) => f.trackId !== track.id));
      void deleteLocalFavorite(track.id);
      applyTasteSignal({ type: 'unfavorite', track });
      if (user?.emailVerified) void toggleCloudFavorite(user.uid, track, false).catch(() => undefined);
      showToast(`Removed "${track.title}" from favorites.`);
    } else {
      const fav: FavoriteItem = {
        id: track.id,
        trackId: track.id,
        title: track.title,
        artist: track.artist,
        album: track.album,
        artworkUrl: track.artworkUrl,
        duration: track.duration,
        sourceProvider: track.sourceProvider,
        sourceId: track.sourceId,
        mediaKind: track.mediaKind,
        addedAt: new Date().toISOString(),
      };
      setFavorites((prev) => [fav, ...prev]);
      void saveLocalFavorite(fav);
      applyTasteSignal({ type: 'favorite', track });
      if (user?.emailVerified) void toggleCloudFavorite(user.uid, track, true).catch(() => undefined);
      showToast(`Saved "${track.title}" to favorites.`);
    }
  };

  const handleCreatePlaylist = (name: string, description: string): Playlist => {
    const now = new Date().toISOString();
    const pl: Playlist = {
      id: `pl_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
      ownerId: user?.uid || 'local',
      name,
      description,
      trackCount: 0,
      createdAt: now,
      updatedAt: now,
      synced: Boolean(user?.emailVerified),
    };
    setUserPlaylists((prev) => [pl, ...prev]);
    setPlaylistTrackMap((prev) => ({ ...prev, [pl.id]: [] }));
    void saveLocalPlaylist(pl);
    if (user?.emailVerified) void saveCloudPlaylist(user.uid, pl).catch(() => undefined);
    showToast(`Created playlist "${name}".`);
    return pl;
  };

  const handleAddTrackToPlaylist = (playlistId: string, track: Track) => {
    const existing = playlistTrackMap[playlistId] ?? [];
    if (existing.some((t) => t.id === track.id)) {
      showToast('Track is already in that playlist.');
      return;
    }
    const updatedList = [...existing, track];
    setPlaylistTrackMap((prev) => ({ ...prev, [playlistId]: updatedList }));
    const entryId = `${playlistId}_${track.id}`;
    void savePlaylistTrack({
      id: entryId,
      playlistId,
      trackId: track.id,
      position: existing.length,
      addedAt: new Date().toISOString(),
      trackSnapshot: {
        id: track.id,
        title: track.title,
        artist: track.artist,
        album: track.album,
        artworkUrl: track.artworkUrl,
        duration: track.duration,
        sourceProvider: track.sourceProvider,
        sourceId: track.sourceId,
        mediaKind: track.mediaKind,
        licenseType: track.licenseType,
        isDownloadable: track.isDownloadable,
        supportsBackgroundPlayback: track.supportsBackgroundPlayback,
        supportsEqualizer: track.supportsEqualizer,
      },
    });
    setUserPlaylists((prev) =>
      prev.map((p) => {
        if (p.id !== playlistId) return p;
        const next = {
          ...p,
          trackCount: updatedList.length,
          artworkUrl: p.artworkUrl || track.artworkUrl,
          updatedAt: new Date().toISOString(),
        };
        void saveLocalPlaylist(next);
        if (user?.emailVerified) {
          void updateCloudPlaylist(user.uid, p.id, { trackCount: next.trackCount }).catch(() => undefined);
        }
        return next;
      })
    );
    showToast(`Added "${track.title}" to playlist.`);
  };

  const handleRemoveTrackFromPlaylist = (playlistId: string, trackId: string) => {
    const updated = (playlistTrackMap[playlistId] ?? []).filter((t) => t.id !== trackId);
    setPlaylistTrackMap((prev) => ({ ...prev, [playlistId]: updated }));
    void deletePlaylistTrack(`${playlistId}_${trackId}`);
    setUserPlaylists((prev) =>
      prev.map((p) => {
        if (p.id !== playlistId) return p;
        const next = { ...p, trackCount: updated.length, updatedAt: new Date().toISOString() };
        void saveLocalPlaylist(next);
        if (user?.emailVerified) {
          void updateCloudPlaylist(user.uid, p.id, { trackCount: next.trackCount }).catch(() => undefined);
        }
        return next;
      })
    );
  };

  const handleDeletePlaylist = (playlistId: string) => {
    setUserPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
    void deleteLocalPlaylist(playlistId);
    if (user?.emailVerified) void deleteCloudPlaylist(user.uid, playlistId).catch(() => undefined);
    showToast('Playlist deleted.');
  };

  const handleSaveCuratedToLibrary = (curated: CuratedPlaylist, tracksToSave: Track[]) => {
    const now = new Date().toISOString();
    const pl: Playlist = {
      id: `pl_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
      ownerId: user?.uid || 'local',
      name: curated.title,
      description: curated.description || `Curated by ${curated.creator} (${curated.sourceProvider})`,
      artworkUrl: curated.artworkUrl || tracksToSave[0]?.artworkUrl,
      trackCount: tracksToSave.length,
      createdAt: now,
      updatedAt: now,
      synced: Boolean(user?.emailVerified),
    };
    setUserPlaylists((prev) => [pl, ...prev]);
    setPlaylistTrackMap((prev) => ({ ...prev, [pl.id]: tracksToSave }));
    void saveLocalPlaylist(pl);
    if (user?.emailVerified) void saveCloudPlaylist(user.uid, pl).catch(() => undefined);
    tracksToSave.forEach((track, position) => {
      void savePlaylistTrack({
        id: `${pl.id}_${track.id}`,
        playlistId: pl.id,
        trackId: track.id,
        position,
        addedAt: now,
        trackSnapshot: {
          id: track.id,
          title: track.title,
          artist: track.artist,
          album: track.album,
          artworkUrl: track.artworkUrl,
          duration: track.duration,
          sourceProvider: track.sourceProvider,
          sourceId: track.sourceId,
          mediaKind: track.mediaKind,
          licenseType: track.licenseType,
          isDownloadable: track.isDownloadable,
          supportsBackgroundPlayback: track.supportsBackgroundPlayback,
          supportsEqualizer: track.supportsEqualizer,
        },
      });
    });
    showToast(`Saved "${curated.title}" (${tracksToSave.length} songs) to your playlists.`);
  };

  const handleOpenVideo = (video: Track, nextQueue?: Track[]) => {
    engine.pauseAudio(); // Strictly stop background audio when opening visible YouTube player
    setActiveVideo(video);
    if (nextQueue && nextQueue.length > 0) {
      setVideoQueue(nextQueue);
    } else {
      setVideoQueue((prev) =>
        prev.some((v) => v.sourceId === video.sourceId) ? prev : [video, ...prev]
      );
    }
    setRoute('video-player');
  };

  const handleAddVideoToQueue = (video: Track) => {
    setVideoQueue((prev) => {
      if (prev.some((v) => v.sourceId === video.sourceId)) {
        showToast('Video is already in Up Next.');
        return prev;
      }
      showToast(`Added "${video.title}" to Up Next.`);
      return [...prev, video];
    });
  };

  const handleRemoveVideoFromQueue = (index: number) => {
    setVideoQueue((prev) => prev.filter((_, i) => i !== index));
  };

  const handleClearLocalData = async () => {
    engine.clearQueue();
    await clearAllLocalLibraryData();
    setImportedTracks([]);
    setUserPlaylists([]);
    setFavorites([]);
    setHistory([]);
    setImportNotice(null);
    showToast('Local library and cached metadata cleared.');
  };

  const handleDeleteAccountData = async () => {
    if (!user) return;
    try {
      await deleteAllUserCloudData(user.uid);
      await deleteUser(user).catch(() => signOut(auth));
      showToast('Cloud account data deleted.');
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Please sign in again before deleting your account.'
      );
    }
  };

  const desktopNav: Array<{ id: AppRoute; label: string; icon: typeof Home }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'radio', label: 'FM Radio', icon: Radio },
    { id: 'video-player', label: 'Watch', icon: PlaySquare },
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'search', label: 'Search', icon: Search },
    { id: 'library', label: 'Library', icon: Library },
    { id: 'playlists', label: 'Playlists', icon: ListMusic },
    { id: 'downloads', label: 'Downloads', icon: Download },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const mobileNav: Array<{ id: AppRoute; label: string; icon: typeof Home }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'radio', label: 'Radio', icon: Radio },
    { id: 'search', label: 'Search', icon: Search },
    { id: 'video-player', label: 'Watch', icon: PlaySquare },
    { id: 'library', label: 'Library', icon: Library },
  ];

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0E0E13] text-[#F4F4F7]">
      {/* Hidden global file picker for quick Import triggers */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={SUPPORTED_AUDIO_ACCEPT}
        onChange={(e) => {
          void handleImportFiles(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />

      <OfflineBanner />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop Sidebar */}
        <aside className="hidden w-[240px] shrink-0 flex-col justify-between border-r border-[#222231] bg-[#111118] px-4 py-5 md:flex">
          <div className="space-y-7">
            <button
              type="button"
              onClick={() => setRoute('home')}
              className="px-2 text-left"
              aria-label="NEXORA MUSIC Home"
            >
              <BrandLogo />
            </button>

            <nav className="space-y-1" aria-label="Primary navigation">
              {desktopNav.map((item) => {
                const Icon = item.icon;
                const active =
                  route === item.id ||
                  (item.id === 'playlists' && route === 'playlist-detail') ||
                  (item.id === 'settings' && route === 'profile');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.id === 'playlists') setSelectedPlaylist(null);
                      setRoute(item.id);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#1F1C30] text-white'
                        : 'text-[#9A9AB0] hover:bg-[#191924] hover:text-[#F4F4F7]'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#22D3EE]' : ''}`} />
                    <span className="flex-1 text-left">{item.label}</span>
                    {item.id === 'downloads' && importedTracks.length > 0 && (
                      <span className="rounded-md bg-[#22D3EE]/15 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[#22D3EE]">
                        {importedTracks.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="space-y-3 border-t border-[#222231] pt-4">
            <PWAInstallButton />
            {authReady && (
              <button
                type="button"
                onClick={() => setRoute('settings')}
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[#1A1A25]"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#24203B] text-xs font-semibold text-[#DDD6FE]">
                  {(user?.displayName || 'G').charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium text-[#F4F4F7]">
                    {user ? user.displayName || 'Listener' : 'Sign in'}
                  </div>
                  <div className="truncate text-[11px] text-[#7E7E96]">
                    {user ? 'Synced' : 'Local mode'}
                  </div>
                </div>
              </button>
            )}
          </div>
        </aside>

        {/* Main Scrollable Viewport */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {/* Compact Mobile Header */}
          <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#222231] bg-[#111118]/90 px-4 backdrop-blur-md md:hidden">
            <BrandLogo />
            <PWAInstallButton compact />
          </header>

          <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8">
            <div className="mx-auto w-full max-w-6xl pb-6">
              {route === 'home' && (
                <HomeView
                  tracks={allLocalTracks}
                  albums={STARTER_ALBUMS}
                  artists={STARTER_ARTISTS}
                  featuredPlaylists={FEATURED_PLAYLISTS.map((f) => f.playlist)}
                  history={history}
                  favoriteIds={favoriteIds}
                  currentTrackId={engine.currentTrack?.id}
                  isPlaying={engine.isPlaying}
                  tasteProfile={tasteProfile}
                  getDownloadStatus={getDownloadStatus}
                  onDownloadTrack={(t) => void handleDownloadTrack(t)}
                  onOpenDownloads={() => setRoute('downloads')}
                  onSearchSinger={(q, lang) => {
                    setSearchSeed(q);
                    setSearchLanguage(lang ?? 'all');
                    setRoute('search');
                  }}
                  onMoodSelect={(mood: MoodFilterId) => applyTasteSignal({ type: 'mood', mood })}
                  onResetTaste={handleResetTaste}
                  onPlayTrack={(t, q) => engine.playTrack(t, q)}
                  onToggleFavorite={handleToggleFavorite}
                  onAddToQueue={(t) => {
                    engine.addToQueue(t);
                    showToast(`Queued "${t.title}".`);
                  }}
                  onOpenPlaylistModal={(t) => setPlaylistModalTrack(t)}
                  onOpenCuratedPlaylist={(pl) => {
                    setSelectedCuratedPlaylist(pl);
                    setRoute('curated-playlist');
                  }}
                  onSelectAlbum={(album) => {
                    setSelectedAlbum(album);
                    setRoute('album-detail');
                  }}
                  onSelectArtist={(artist) => {
                    setSelectedArtist(artist);
                    setRoute('artist-detail');
                  }}
                  onSelectPlaylist={(pl) => {
                    setSelectedPlaylist(pl);
                    setRoute('playlists');
                  }}
                  onSelectGenre={(genre) => {
                    setSearchSeed(genre);
                    setRoute('search');
                  }}
                  onOpenImport={() => fileInputRef.current?.click()}
                  onOpenRadio={() => setRoute('radio')}
                  onOpenVideos={() => {
                    engine.pauseAudio();
                    setRoute('video-player');
                  }}
                  userName={user?.displayName ?? undefined}
                />
              )}

              {route === 'curated-playlist' && selectedCuratedPlaylist && (
                <CuratedPlaylistView
                  playlist={selectedCuratedPlaylist}
                  favoriteIds={favoriteIds}
                  currentTrackId={engine.currentTrack?.id}
                  isPlaying={engine.isPlaying}
                  getDownloadStatus={getDownloadStatus}
                  onDownloadTrack={(t) => void handleDownloadTrack(t)}
                  onDownloadAll={(list) => void handleDownloadAll(list)}
                  onBack={() => setRoute('home')}
                  onPlayTrack={(t, q) => engine.playTrack(t, q)}
                  onToggleFavorite={handleToggleFavorite}
                  onAddToQueue={(t) => {
                    engine.addToQueue(t);
                    showToast(`Queued "${t.title}".`);
                  }}
                  onOpenPlaylistModal={(t) => setPlaylistModalTrack(t)}
                  onSaveToLibrary={handleSaveCuratedToLibrary}
                />
              )}

              {route === 'radio' && (
                <RadioView
                  currentTrack={engine.currentTrack}
                  isPlaying={engine.isPlaying}
                  favorites={favorites}
                  favoriteIds={favoriteIds}
                  onPlayStation={(st, q) => engine.playTrack(st, q)}
                  onTogglePlay={() => void engine.togglePlay()}
                  onPrev={engine.previousTrack}
                  onNext={engine.nextTrack}
                  onToggleFavorite={handleToggleFavorite}
                  offlineCount={importedTracks.length}
                  onOpenOffline={() => setRoute('downloads')}
                />
              )}

              {route === 'explore' && (
                <ExploreView
                  onSelectGenre={(genre) => {
                    setSearchSeed(genre);
                    setRoute('search');
                  }}
                  onOpenVideoPlayer={() => {
                    engine.pauseAudio();
                    setRoute('video-player');
                  }}
                />
              )}

              {route === 'search' && (
                <SearchView
                  key={`${searchLanguage}_${searchSeed}`}
                  initialQuery={searchSeed}
                  initialLanguage={searchLanguage}
                  localTracks={allLocalTracks}
                  albums={STARTER_ALBUMS}
                  artists={STARTER_ARTISTS}
                  playlists={allPlaylists}
                  favoriteIds={favoriteIds}
                  currentTrackId={engine.currentTrack?.id}
                  isPlaying={engine.isPlaying}
                  onPlayTrack={(t, q) => engine.playTrack(t, q)}
                  onOpenVideo={handleOpenVideo}
                  onOpenCuratedPlaylist={(pl) => {
                    setSelectedCuratedPlaylist(pl);
                    setRoute('curated-playlist');
                  }}
                  onToggleFavorite={handleToggleFavorite}
                  onAddToQueue={(t) => {
                    engine.addToQueue(t);
                    showToast(`Queued "${t.title}".`);
                  }}
                  onOpenPlaylistModal={(t) => setPlaylistModalTrack(t)}
                  onSelectAlbum={(album) => {
                    setSelectedAlbum(album);
                    setRoute('album-detail');
                  }}
                  onSelectArtist={(artist) => {
                    setSelectedArtist(artist);
                    setRoute('artist-detail');
                  }}
                  onSelectPlaylist={(pl) => {
                    setSelectedPlaylist(pl);
                    setRoute('playlists');
                  }}
                  onSearchSubmitted={(q) => applyTasteSignal({ type: 'search', query: q })}
                  getDownloadStatus={getDownloadStatus}
                  onDownloadTrack={(t) => void handleDownloadTrack(t)}
                />
              )}

              {(route === 'library' || route === 'downloads') && (
                <LibraryView
                  mode={route}
                  localTracks={allLocalTracks}
                  allTracks={allLocalTracks}
                  favoriteIds={favoriteIds}
                  history={history}
                  currentTrackId={engine.currentTrack?.id}
                  isPlaying={engine.isPlaying}
                  importNotice={importNotice}
                  onImportFiles={(files) => void handleImportFiles(files)}
                  onPlayTrack={(t, q) => engine.playTrack(t, q)}
                  onToggleFavorite={handleToggleFavorite}
                  onExportTrack={(t) => void handleExportTrack(t)}
                  onAddToQueue={(t) => {
                    engine.addToQueue(t);
                    showToast(`Queued "${t.title}".`);
                  }}
                  onOpenPlaylistModal={(t) => setPlaylistModalTrack(t)}
                  onDeleteLocalTrack={(id) => void handleDeleteLocalTrack(id)}
                  onClearHistory={() => {
                    setHistory([]);
                    void clearLocalHistory();
                    showToast('Listening history cleared.');
                  }}
                />
              )}

              {route === 'playlists' && (
                <PlaylistsView
                  playlists={allPlaylists}
                  selectedPlaylist={selectedPlaylist}
                  selectedTracks={selectedPlaylist ? playlistTrackMap[selectedPlaylist.id] ?? [] : []}
                  favoriteIds={favoriteIds}
                  currentTrackId={engine.currentTrack?.id}
                  isPlaying={engine.isPlaying}
                  onCreatePlaylist={handleCreatePlaylist}
                  onDeletePlaylist={handleDeletePlaylist}
                  onSelectPlaylist={setSelectedPlaylist}
                  onPlayTrack={(t, q) => engine.playTrack(t, q)}
                  onToggleFavorite={handleToggleFavorite}
                  onAddToQueue={(t) => {
                    engine.addToQueue(t);
                    showToast(`Queued "${t.title}".`);
                  }}
                  onRemoveTrackFromPlaylist={handleRemoveTrackFromPlaylist}
                />
              )}

              {route === 'album-detail' && selectedAlbum && (
                <AlbumDetailView
                  album={selectedAlbum}
                  tracks={allLocalTracks.filter(
                    (t) => selectedAlbum.trackIds.includes(t.id) || t.album === selectedAlbum.title
                  )}
                  favoriteIds={favoriteIds}
                  currentTrackId={engine.currentTrack?.id}
                  isPlaying={engine.isPlaying}
                  onBack={() => setRoute('home')}
                  onPlayTrack={(t, q) => engine.playTrack(t, q)}
                  onToggleFavorite={handleToggleFavorite}
                  onAddToQueue={(t) => {
                    engine.addToQueue(t);
                    showToast(`Queued "${t.title}".`);
                  }}
                  onOpenPlaylistModal={(t) => setPlaylistModalTrack(t)}
                />
              )}

              {route === 'artist-detail' && selectedArtist && (
                <ArtistDetailView
                  artist={selectedArtist}
                  tracks={allLocalTracks.filter((t) => t.artist === selectedArtist.name)}
                  favoriteIds={favoriteIds}
                  currentTrackId={engine.currentTrack?.id}
                  isPlaying={engine.isPlaying}
                  onBack={() => setRoute('home')}
                  onPlayTrack={(t, q) => engine.playTrack(t, q)}
                  onToggleFavorite={handleToggleFavorite}
                  onAddToQueue={(t) => {
                    engine.addToQueue(t);
                    showToast(`Queued "${t.title}".`);
                  }}
                  onOpenPlaylistModal={(t) => setPlaylistModalTrack(t)}
                />
              )}

              {route === 'video-player' && (
                <VideoPlayerView
                  video={activeVideo}
                  videoQueue={videoQueue}
                  onPlayVideo={(v, q) => handleOpenVideo(v, q)}
                  onAddVideoToQueue={handleAddVideoToQueue}
                  onRemoveVideoFromQueue={handleRemoveVideoFromQueue}
                  onPauseBackgroundAudio={() => engine.pauseAudio()}
                  onPlayAudioTrack={(t, q) => engine.playTrack(t, q)}
                  onOpenRadio={() => setRoute('radio')}
                />
              )}

              {(route === 'settings' || route === 'profile') && (
                <SettingsView
                  user={user}
                  authBusy={authBusy}
                  authError={authError}
                  settings={{
                    ...settings,
                    equalizerEnabled: engine.eqEnabled,
                    equalizerPreset: engine.eqPreset,
                    equalizerBands: engine.eqBands,
                    playbackSpeed: engine.playbackSpeed,
                  }}
                  devices={devices}
                  currentDeviceId={deviceId}
                  activeEqStatus={engine.activeEqStatus}
                  onSignIn={() => void handleSignIn()}
                  onSignOut={() => void handleSignOut()}
                  onUpdateSettings={(patch) => persistSettings({ ...settings, ...patch })}
                  onToggleEq={(en) => engine.setEqEnabled(en)}
                  onSelectEqPreset={(p: EqualizerPresetId) => engine.setEqPreset(p)}
                  onChangeEqBand={(i, g) => engine.setEqBandGain(i, g)}
                  onRemoveDevice={(id) => {
                    if (!user) return;
                    setDevices((prev) => prev.filter((d) => d.id !== id));
                    void deleteCloudDevice(user.uid, id).catch(() => undefined);
                  }}
                  onClearLocalData={() => void handleClearLocalData()}
                  onDeleteAccountData={() => void handleDeleteAccountData()}
                />
              )}
            </div>
          </main>
        </div>
      </div>

      {/* Persistent Audio Mini Player */}
      <MiniPlayer
        track={engine.currentTrack}
        isPlaying={engine.isPlaying}
        isBuffering={engine.isBuffering}
        isOffline={Boolean(
          engine.currentTrack &&
            (engine.currentTrack.id.startsWith('offline_') ||
              (engine.currentTrack.sourceProvider === 'local' &&
                !engine.currentTrack.metadata?.isDemoSynth) ||
              offlineUrlMap[engine.currentTrack.id] ||
              offlineUrlMap[
                `${engine.currentTrack.sourceProvider}_${engine.currentTrack.sourceId}`
              ])
        )}
        currentTime={engine.currentTime}
        duration={engine.duration}
        volume={engine.volume}
        isMuted={engine.isMuted}
        isFavorite={engine.currentTrack ? favoriteIds.has(engine.currentTrack.id) : false}
        downloadStatus={
          engine.currentTrack ? getDownloadStatus(engine.currentTrack).status : 'idle'
        }
        onDownload={() => engine.currentTrack && void handleDownloadTrack(engine.currentTrack)}
        onTogglePlay={() => void engine.togglePlay()}
        onPrev={engine.previousTrack}
        onNext={engine.nextTrack}
        onSeek={engine.seek}
        onVolume={engine.setVolume}
        onToggleMute={engine.toggleMute}
        onToggleFavorite={() => engine.currentTrack && handleToggleFavorite(engine.currentTrack)}
        onExpand={() => setPlayerExpanded(true)}
      />

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="grid shrink-0 grid-cols-5 border-t border-[#222231] bg-[#111118]/95 pb-safe backdrop-blur-md md:hidden"
      >
        {mobileNav.map((item) => {
          const Icon = item.icon;
          const active = route === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setRoute(item.id)}
              className={`flex min-h-[52px] flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
                active ? 'text-[#22D3EE]' : 'text-[#8C8CA3]'
              }`}
            >
              <Icon className="h-[20px] w-[20px]" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Full Screen Player Modal */}
      <FullScreenPlayer
        open={playerExpanded}
        onClose={() => setPlayerExpanded(false)}
        track={engine.currentTrack}
        queue={engine.queue}
        currentIndex={engine.currentIndex}
        isPlaying={engine.isPlaying}
        currentTime={engine.currentTime}
        duration={engine.duration}
        shuffle={engine.shuffle}
        repeatMode={engine.repeatMode}
        playbackSpeed={engine.playbackSpeed}
        isFavorite={engine.currentTrack ? favoriteIds.has(engine.currentTrack.id) : false}
        downloadStatus={
          engine.currentTrack ? getDownloadStatus(engine.currentTrack).status : 'idle'
        }
        onDownload={() => engine.currentTrack && void handleDownloadTrack(engine.currentTrack)}
        eqEnabled={engine.eqEnabled}
        eqPreset={engine.eqPreset}
        eqBands={engine.eqBands}
        activeEqStatus={engine.activeEqStatus}
        sleepSecondsLeft={engine.sleepSecondsLeft}
        onTogglePlay={() => void engine.togglePlay()}
        onPrev={engine.previousTrack}
        onNext={engine.nextTrack}
        onSeek={engine.seek}
        onToggleShuffle={engine.toggleShuffle}
        onToggleRepeat={engine.toggleRepeat}
        onToggleFavorite={() => engine.currentTrack && handleToggleFavorite(engine.currentTrack)}
        onSpeedChange={engine.setPlaybackSpeed}
        onSleepTimer={engine.setSleepTimer}
        onPlayQueueItem={(t) => engine.playTrack(t, engine.queue)}
        onRemoveQueueItem={engine.removeFromQueue}
        onClearQueue={engine.clearQueue}
        onToggleEq={engine.setEqEnabled}
        onSelectEqPreset={engine.setEqPreset}
        onChangeEqBand={engine.setEqBandGain}
      />

      {/* Add to Playlist Modal */}
      <AddToPlaylistModal
        track={playlistModalTrack}
        playlists={allPlaylists}
        onClose={() => setPlaylistModalTrack(null)}
        onAdd={handleAddTrackToPlaylist}
        onCreateAndAdd={(name, track) => {
          const pl = handleCreatePlaylist(name, '');
          handleAddTrackToPlaylist(pl.id, track);
        }}
      />

      {/* Subtle Toast */}
      {toast && (
        <div
          role="status"
          className="fixed right-5 top-5 z-50 rounded-xl border border-[#34344C] bg-[#1A1A26] px-4 py-2.5 text-xs font-medium text-[#F4F4F7] shadow-xl shadow-black/40"
        >
          {toast}
        </div>
      )}

      {/* Playback Error Toast */}
      {engine.playbackError && (
        <div
          role="alert"
          className="fixed left-1/2 top-5 z-50 -translate-x-1/2 rounded-xl border border-red-500/40 bg-red-950/90 px-4 py-2.5 text-xs font-medium text-red-100 shadow-xl"
        >
          {engine.playbackError}
        </div>
      )}
    </div>
  );
}
