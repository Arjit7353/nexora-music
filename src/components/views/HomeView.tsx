import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Heart,
  Loader2,
  Play,
  Radio,
  RotateCcw,
  Sparkles,
  Tv,
  Upload,
  WifiOff,
} from 'lucide-react';
import type {
  Album,
  Artist,
  CuratedPlaylist,
  HomeDiscoverFeed,
  MoodFilterId,
  PlaybackHistoryItem,
  Playlist,
  Track,
} from '../../types/music';
import { getGreetingByHour } from '../../utils/audioLogic';
import { canDownloadTrackOffline } from '../../utils/offlineDownloads';
import {
  buildPersonalizedSeedQuery,
  buildSmartRadioQueue,
  getTopAffinityLabels,
  MOOD_OPTIONS,
  rankTracksForYou,
  type TasteProfile,
} from '../../utils/recommendationEngine';
import { GENRE_SHELVES } from '../../utils/starterCatalog';
import { Artwork } from '../Artwork';
import { TrackRow } from '../TrackRow';

interface HomeViewProps {
  tracks: Track[];
  albums: Album[];
  artists: Artist[];
  featuredPlaylists: Playlist[];
  history: PlaybackHistoryItem[];
  favoriteIds: Set<string>;
  currentTrackId?: string;
  isPlaying: boolean;
  tasteProfile: TasteProfile;
  getDownloadStatus?: (track: Track) => { status: 'idle' | 'downloading' | 'downloaded'; percent?: number };
  onDownloadTrack?: (track: Track) => void;
  onOpenDownloads?: () => void;
  onMoodSelect: (mood: MoodFilterId) => void;
  onResetTaste: () => void;
  onPlayTrack: (track: Track, queue?: Track[]) => void;
  onToggleFavorite: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onOpenPlaylistModal: (track: Track) => void;
  onOpenCuratedPlaylist: (playlist: CuratedPlaylist) => void;
  onSelectAlbum: (album: Album) => void;
  onSelectArtist: (artist: Artist) => void;
  onSelectPlaylist: (playlist: Playlist) => void;
  onSelectGenre: (genre: string) => void;
  onOpenImport: () => void;
  onOpenRadio: () => void;
  onOpenVideos: () => void;
  userName?: string;
}

const FEED_CACHE_PREFIX = 'nexora_feed_swr_v1_';

function readCachedFeed(mood: MoodFilterId): HomeDiscoverFeed | null {
  try {
    const raw = window.localStorage.getItem(`${FEED_CACHE_PREFIX}${mood}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as HomeDiscoverFeed;
    if (!parsed || (!Array.isArray(parsed.quickPicks) && !Array.isArray(parsed.trendingPlaylists))) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedFeed(mood: MoodFilterId, payload: HomeDiscoverFeed): void {
  try {
    window.localStorage.setItem(`${FEED_CACHE_PREFIX}${mood}`, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors safely
  }
}

function formatPlays(count?: number): string | null {
  if (!count || count <= 0) return null;
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, '')}M plays`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1).replace(/\.0$/, '')}K plays`;
  return `${count} plays`;
}

function PlaylistShelfCard({
  playlist,
  onOpen,
}: {
  playlist: CuratedPlaylist;
  onOpen: () => void;
}) {
  const plays = formatPlays(playlist.playCount);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex flex-col rounded-2xl border border-[#232333] bg-[#15151D] p-3 text-left transition-all hover:border-[#393954] hover:bg-[#1B1B27]"
    >
      <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-[#101016]">
        <Artwork
          src={playlist.artworkUrl}
          alt={playlist.title}
          className="h-full w-full transition-transform duration-300 group-hover:scale-[1.04]"
          rounded="rounded-xl"
        />
        <span className="pointer-events-none absolute bottom-2.5 right-2.5 flex h-10 w-10 translate-y-1 items-center justify-center rounded-full bg-[#8B5CF6] text-white opacity-0 shadow-lg shadow-black/60 transition-all group-hover:translate-y-0 group-hover:opacity-100">
          <Play className="h-4 w-4 fill-white translate-x-[1px]" />
        </span>
      </div>
      <div className="mt-3 line-clamp-1 text-sm font-medium text-[#F4F4F7] group-hover:text-white">
        {playlist.title}
      </div>
      <div className="mt-0.5 line-clamp-1 text-xs text-[#9A9AB0]">
        {playlist.creator}
        {plays ? ` · ${plays}` : playlist.trackCount ? ` · ${playlist.trackCount} songs` : ''}
      </div>
    </button>
  );
}

export function HomeView({
  tracks,
  albums,
  artists,
  featuredPlaylists,
  history,
  favoriteIds,
  currentTrackId,
  isPlaying,
  tasteProfile,
  getDownloadStatus,
  onDownloadTrack,
  onOpenDownloads,
  onMoodSelect,
  onResetTaste,
  onPlayTrack,
  onToggleFavorite,
  onAddToQueue,
  onOpenPlaylistModal,
  onOpenCuratedPlaylist,
  onSelectAlbum,
  onSelectArtist,
  onSelectPlaylist,
  onSelectGenre,
  onOpenImport,
  onOpenRadio,
  onOpenVideos,
  userName,
}: HomeViewProps) {
  const greeting = getGreetingByHour(new Date().getHours());
  const [selectedMood, setSelectedMood] = useState<MoodFilterId>('for-you');
  const [feed, setFeed] = useState<HomeDiscoverFeed | null>(() => readCachedFeed('for-you'));
  const [loading, setLoading] = useState(() => !readCachedFeed('for-you'));
  const [feedError, setFeedError] = useState<string | null>(null);

  const seedQuery = useMemo(
    () => buildPersonalizedSeedQuery(tasteProfile),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tasteProfile.updatedAt]
  );

  useEffect(() => {
    let active = true;
    // Fast-start stale-while-revalidate: render cached mood immediately if present
    const cached = readCachedFeed(selectedMood);
    if (cached) {
      setFeed(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setFeedError(null);

    const params = new URLSearchParams({
      mood: selectedMood,
      seed: selectedMood === 'for-you' ? seedQuery : '',
    });
    fetch(`/api/discover/feed?${params.toString()}`)
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error || `Feed unavailable (${res.status}).`);
        }
        return res.json() as Promise<HomeDiscoverFeed>;
      })
      .then((data) => {
        if (!active) return;
        setFeed(data);
        writeCachedFeed(selectedMood, data);
      })
      .catch((err) => {
        if (active && !cached) {
          setFeedError(
            err instanceof Error ? err.message : 'Unable to load live music feed right now.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedMood, seedQuery]);

  const savedOfflineTracks = useMemo(
    () => tracks.filter((t) => !t.metadata?.isDemoSynth),
    [tracks]
  );

  const affinities = useMemo(() => getTopAffinityLabels(tasteProfile), [tasteProfile]);
  const affinitySummary = useMemo(() => {
    const items = [...affinities.topMoods, ...affinities.topGenres, ...affinities.topArtists].slice(0, 4);
    return items.join(' · ');
  }, [affinities]);

  // Rank Quick Picks using upgraded taste algorithm + time-of-day hints
  const quickPickItems = useMemo(() => {
    const pool: Track[] = [
      ...(feed?.seedTracks ?? []),
      ...(selectedMood === 'hindi' ? feed?.indiaPicks ?? [] : []),
      ...(feed?.quickPicks ?? []),
      ...(selectedMood === 'for-you' ? feed?.indiaPicks ?? [] : []),
      ...savedOfflineTracks.slice(0, 4),
      ...tracks.slice(0, 4),
    ];
    return rankTracksForYou(pool, tasteProfile, 12, 2);
  }, [feed, savedOfflineTracks, selectedMood, tasteProfile, tracks]);

  const quickPickQueue = useMemo(() => quickPickItems.map((i) => i.track), [quickPickItems]);

  const allPoolForRadio = useMemo(
    () => [
      ...(feed?.seedTracks ?? []),
      ...(feed?.quickPicks ?? []),
      ...(feed?.indiaPicks ?? []),
      ...tracks,
    ],
    [feed, tracks]
  );

  const liveStations = useMemo(() => {
    const combined = [...(feed?.liveRadioIndia ?? []), ...(feed?.liveRadioGlobal ?? [])];
    const seen = new Set<string>();
    return combined
      .filter((st) => {
        if (seen.has(st.id)) return false;
        seen.add(st.id);
        return true;
      })
      .slice(0, 8);
  }, [feed]);

  const activeMoodLabel = MOOD_OPTIONS.find((m) => m.id === selectedMood)?.label ?? 'For You';

  const handleMoodClick = (moodId: MoodFilterId) => {
    setSelectedMood(moodId);
    onMoodSelect(moodId);
  };

  const handlePlaySmartPick = (track: Track) => {
    const smartQueue = buildSmartRadioQueue(track, allPoolForRadio, tasteProfile, 20);
    onPlayTrack(track, smartQueue);
  };

  return (
    <div className="space-y-9">
      {/* Greeting & Horizontal Mood Filter Bar */}
      <header className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#22D3EE]">
              {greeting}
              {userName ? `, ${userName.split(' ')[0]}` : ''}
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              {selectedMood === 'for-you' ? 'Listen Free, Tuned To You' : `${activeMoodLabel} Mix`}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onOpenDownloads && (
              <button
                type="button"
                onClick={onOpenDownloads}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A2A3D] bg-[#161622] px-3 py-2 text-xs font-medium text-[#E4E4EC] transition-colors hover:bg-[#202030] whitespace-nowrap shrink-0"
              >
                <WifiOff className="h-3.5 w-3.5 text-[#22D3EE]" />
                Offline{savedOfflineTracks.length > 0 ? ` (${savedOfflineTracks.length})` : ''}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenRadio}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#22D3EE]/35 bg-[#0E2028] px-3 py-2 text-xs font-medium text-[#22D3EE] transition-colors hover:bg-[#14303B] whitespace-nowrap shrink-0"
            >
              <Radio className="h-3.5 w-3.5" />
              Live FM
            </button>
            <button
              type="button"
              onClick={onOpenVideos}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A2A3D] bg-[#161622] px-3 py-2 text-xs font-medium text-[#E4E4EC] transition-colors hover:bg-[#202030] whitespace-nowrap shrink-0"
            >
              <Tv className="h-3.5 w-3.5 text-[#8B5CF6]" />
              Watch
            </button>
          </div>
        </div>

        <nav
          aria-label="Mood and language filters"
          className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]"
        >
          {MOOD_OPTIONS.map((mood) => {
            const active = selectedMood === mood.id;
            return (
              <button
                key={mood.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleMoodClick(mood.id)}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#8B5CF6] text-white shadow-lg shadow-[#8B5CF6]/20'
                    : 'border border-[#262638] bg-[#15151E] text-[#C7C7D6] hover:border-[#393954] hover:text-white'
                }`}
              >
                {mood.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Made For You · Taste Engine Spotlight */}
      <section className="relative overflow-hidden rounded-2xl border border-[#2E2748] bg-gradient-to-r from-[#1D1635] via-[#151521] to-[#101D26] p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#22D3EE]/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-12 left-16 h-40 w-40 rounded-full bg-[#8B5CF6]/15 blur-3xl" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-medium text-[#C4B5FD]">
              <Sparkles className="h-3.5 w-3.5 text-[#22D3EE]" />
              <span>Made For You · Smart Radio Engine</span>
            </div>
            <h2 className="text-lg font-semibold text-white sm:text-xl">
              {affinitySummary
                ? `Tuned for: ${affinitySummary}`
                : 'Play, download, or skip — your feed learns live'}
            </h2>
            <p className="text-xs text-[#A3A3BA]">
              {tasteProfile.totalEvents > 0
                ? `${tasteProfile.totalEvents} listening ${tasteProfile.totalEvents === 1 ? 'signal' : 'signals'} learned on this device · instant preload & offline playback.`
                : 'Real Audius playlists & Hindi picks, warm preloading for fast skips, and one-tap offline downloads.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={quickPickQueue.length === 0}
              onClick={() => quickPickQueue[0] && onPlayTrack(quickPickQueue[0], quickPickQueue)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-[#8B5CF6]/25 transition-colors hover:bg-[#7C3AED] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Play className="h-4 w-4 fill-white" />
              Play My Mix
            </button>
            {tasteProfile.totalEvents > 0 && (
              <button
                type="button"
                onClick={onResetTaste}
                title="Reset learned listening preferences"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/25 px-3 py-2.5 text-xs font-medium text-[#C7C7D6] transition-colors hover:bg-black/45 hover:text-white whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Taste
              </button>
            )}
          </div>
        </div>
      </section>

      {feedError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-950/25 p-4 text-xs text-amber-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {feedError} Showing your offline vault tracks below until live discovery reconnects.
          </span>
        </div>
      )}

      {/* Quick Picks (Dense 3-column grid with Smart Radio + Download) */}
      <section>
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-[#F4F4F7]">Quick picks</h2>
            <p className="mt-0.5 text-xs text-[#9A9AB0]">
              Tap any song to start an adaptive Smart Radio queue — or download it offline.
            </p>
          </div>
          {quickPickQueue.length > 0 && (
            <button
              type="button"
              onClick={() => onPlayTrack(quickPickQueue[0], quickPickQueue)}
              className="text-xs font-medium text-[#22D3EE] hover:underline whitespace-nowrap shrink-0"
            >
              Play all
            </button>
          )}
        </div>

        {loading && !feed ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 9 }).map((_, idx) => (
              <div
                key={idx}
                className="flex items-center gap-3 rounded-xl border border-[#20202E] bg-[#14141C] p-2.5"
              >
                <div className="h-12 w-12 shrink-0 animate-pulse rounded-lg bg-[#202030]" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-36 animate-pulse rounded bg-[#202030]" />
                  <div className="h-2.5 w-24 animate-pulse rounded bg-[#1A1A26]" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {quickPickItems.map(({ track, reason }) => {
              const active = currentTrackId === track.id;
              const fav = favoriteIds.has(track.id);
              const dl = getDownloadStatus ? getDownloadStatus(track) : undefined;
              const canDl = Boolean(
                onDownloadTrack &&
                  (dl?.status === 'downloaded' ||
                    dl?.status === 'downloading' ||
                    canDownloadTrackOffline(track))
              );
              return (
                <div
                  key={track.id}
                  className={`group flex items-center gap-2 rounded-xl border p-2.5 transition-all ${
                    active
                      ? 'border-[#8B5CF6]/60 bg-[#1F1936] shadow-md shadow-[#8B5CF6]/10'
                      : 'border-[#222232] bg-[#14141D] hover:border-[#373752] hover:bg-[#1A1A27]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handlePlaySmartPick(track)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg">
                      <Artwork src={track.artworkUrl} alt={track.title} className="h-full w-full" />
                      <span
                        className={`absolute inset-0 flex items-center justify-center bg-black/45 transition-opacity ${
                          active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                        }`}
                      >
                        <Play className="h-4 w-4 fill-white text-white" />
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div
                        className={`truncate text-sm font-medium ${
                          active ? 'text-[#C4B5FD]' : 'text-[#F4F4F7]'
                        }`}
                      >
                        {track.title}
                      </div>
                      <div className="truncate text-xs text-[#9A9AB0]">{track.artist}</div>
                      <div className="truncate text-[11px] text-[#7E7E96]">{reason}</div>
                    </div>
                  </button>

                  {canDl && (
                    <button
                      type="button"
                      disabled={dl?.status === 'downloading'}
                      onClick={() => onDownloadTrack?.(track)}
                      aria-label={
                        dl?.status === 'downloaded'
                          ? `${track.title} saved offline`
                          : `Download ${track.title} offline`
                      }
                      title={
                        dl?.status === 'downloaded'
                          ? 'Saved offline'
                          : dl?.status === 'downloading'
                          ? 'Downloading…'
                          : 'Download offline'
                      }
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-white/5 ${
                        dl?.status === 'downloaded'
                          ? 'text-[#22D3EE]'
                          : dl?.status === 'downloading'
                          ? 'text-[#C4B5FD]'
                          : 'text-[#7E7E96] hover:text-white'
                      }`}
                    >
                      {dl?.status === 'downloaded' ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : dl?.status === 'downloading' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onToggleFavorite(track)}
                    aria-label={fav ? `Remove ${track.title} from favorites` : `Like ${track.title}`}
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-white/5 ${
                      fav ? 'text-[#22D3EE]' : 'text-[#7E7E96] hover:text-white'
                    }`}
                  >
                    <Heart className={`h-4 w-4 ${fav ? 'fill-[#22D3EE]' : ''}`} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Saved Offline Shelf (only when user has downloaded or imported tracks) */}
      {savedOfflineTracks.length > 0 && (
        <section>
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-[#F4F4F7]">Ready offline</h2>
              <p className="mt-0.5 text-xs text-[#9A9AB0]">
                Instant 0ms playback from your device vault — works even with zero internet.
              </p>
            </div>
            {onOpenDownloads && (
              <button
                type="button"
                onClick={onOpenDownloads}
                className="text-xs font-medium text-[#22D3EE] hover:underline whitespace-nowrap shrink-0"
              >
                Manage offline
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {savedOfflineTracks.slice(0, 5).map((track) => (
              <button
                key={track.id}
                type="button"
                onClick={() => onPlayTrack(track, savedOfflineTracks)}
                className="group rounded-xl border border-[#22343D] bg-[#121920] p-3 text-left transition-colors hover:border-[#22D3EE]/50 hover:bg-[#16222B]"
              >
                <Artwork
                  src={track.artworkUrl}
                  alt={track.title}
                  className="aspect-square w-full"
                  rounded="rounded-lg"
                />
                <div className="mt-2.5 truncate text-xs font-medium text-[#F4F4F7]">
                  {track.title}
                </div>
                <div className="truncate text-[11px] text-[#22D3EE]">
                  {track.artist} · Offline
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Trending Playlists */}
      {(feed?.trendingPlaylists?.length ?? 0) > 0 && (
        <section>
          <div className="mb-4">
            <h2 className="text-xl font-semibold text-[#F4F4F7]">Trending playlists</h2>
            <p className="mt-0.5 text-xs text-[#9A9AB0]">
              Live community-curated playlists from Audius — open any playlist to stream or download all offline.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {feed!.trendingPlaylists.slice(0, 8).map((pl) => (
              <PlaylistShelfCard
                key={pl.id}
                playlist={pl}
                onOpen={() => onOpenCuratedPlaylist(pl)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Mood Playlists */}
      {(feed?.moodPlaylists?.length ?? 0) > 0 && (
        <section>
          <div className="mb-4">
            <h2 className="text-xl font-semibold text-[#F4F4F7]">
              {selectedMood === 'for-you'
                ? 'Mood & vibe playlists'
                : `${activeMoodLabel} playlists`}
            </h2>
            <p className="mt-0.5 text-xs text-[#9A9AB0]">
              Updated dynamically based on your selected mood filter.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {feed!.moodPlaylists.slice(0, 8).map((pl) => (
              <PlaylistShelfCard
                key={pl.id}
                playlist={pl}
                onOpen={() => onOpenCuratedPlaylist(pl)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Hindi & Bollywood Picks */}
      {(feed?.indiaPicks?.length ?? 0) > 0 && (
        <section>
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-[#F4F4F7]">Hindi & Bollywood picks</h2>
              <p className="mt-0.5 text-xs text-[#9A9AB0]">
                Free-to-stream Desi, Bollywood, and Indie India tracks — tap download to save offline.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectGenre('hindi bollywood')}
              className="text-xs font-medium text-[#22D3EE] hover:underline whitespace-nowrap shrink-0"
            >
              Search more
            </button>
          </div>
          <div className="rounded-2xl border border-[#232333] bg-[#14141C] p-2">
            {feed!.indiaPicks.slice(0, 6).map((track, idx) => {
              const dl = getDownloadStatus ? getDownloadStatus(track) : undefined;
              return (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={idx}
                  isCurrent={currentTrackId === track.id}
                  isPlaying={isPlaying}
                  isFavorite={favoriteIds.has(track.id)}
                  downloadStatus={dl?.status}
                  downloadPercent={dl?.percent}
                  onPlay={() => onPlayTrack(track, feed!.indiaPicks)}
                  onToggleFavorite={() => onToggleFavorite(track)}
                  onDownload={onDownloadTrack ? () => onDownloadTrack(track) : undefined}
                  onAddToQueue={() => onAddToQueue(track)}
                  onAddToPlaylist={() => onOpenPlaylistModal(track)}
                />
              );
            })}
          </div>
        </section>
      )}

      {/* Live FM Radio Shelf */}
      {liveStations.length > 0 && (
        <section>
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-[#F4F4F7]">Live FM on air now</h2>
              <p className="mt-0.5 text-xs text-[#9A9AB0]">
                Real Indian & global broadcast streams — requires internet connection.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenRadio}
              className="text-xs font-medium text-[#22D3EE] hover:underline whitespace-nowrap shrink-0"
            >
              Open FM Tuner
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {liveStations.map((station) => {
              const active = currentTrackId === station.id;
              return (
                <button
                  key={station.id}
                  type="button"
                  onClick={() => onPlayTrack(station, liveStations)}
                  className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition-colors ${
                    active
                      ? 'border-[#22D3EE]/50 bg-[#141F27]'
                      : 'border-[#232333] bg-[#15151C] hover:border-[#34344C] hover:bg-[#1A1A25]'
                  }`}
                >
                  <Artwork src={station.artworkUrl} alt={station.title} className="h-12 w-12" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#22D3EE] animate-pulse" />
                      <span className="truncate text-sm font-medium text-[#F4F4F7]">
                        {station.title}
                      </span>
                    </div>
                    <div className="truncate text-xs text-[#9A9AB0]">
                      {station.metadata?.countryCode || 'LIVE'}
                      {station.metadata?.bitrate ? ` · ${station.metadata.bitrate} kbps` : ''}
                      {station.metadata?.language ? ` · ${station.metadata.language}` : ''}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Recently Played */}
      {history.length > 0 && (
        <section>
          <h2 className="mb-4 text-xl font-semibold text-[#F4F4F7]">Recently played</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {history.slice(0, 5).map((item) => {
              const matched =
                tracks.find((t) => t.id === item.trackId) ||
                feed?.quickPicks.find((t) => t.id === item.trackId) ||
                feed?.indiaPicks.find((t) => t.id === item.trackId) ||
                liveStations.find((t) => t.id === item.trackId);
              return (
                <button
                  key={`${item.trackId}-${item.playedAt}`}
                  type="button"
                  onClick={() => matched && onPlayTrack(matched, [matched, ...quickPickQueue])}
                  disabled={!matched}
                  className="group rounded-xl border border-[#232333] bg-[#15151C] p-3 text-left transition-colors hover:bg-[#1C1C27] disabled:opacity-60"
                >
                  <Artwork
                    src={item.artworkUrl}
                    alt={item.title}
                    className="aspect-square w-full"
                    rounded="rounded-lg"
                  />
                  <div className="mt-3 truncate text-sm font-medium text-[#F4F4F7]">
                    {item.title}
                  </div>
                  <div className="truncate text-xs text-[#9A9AB0]">{item.artist}</div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Genres */}
      <section>
        <h2 className="mb-4 text-xl font-semibold text-[#F4F4F7]">Browse by genre</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {GENRE_SHELVES.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => onSelectGenre(g.id)}
              className={`flex h-20 items-end rounded-xl border border-white/5 bg-gradient-to-br ${g.tone} p-3.5 text-left text-sm font-medium text-[#F4F4F7] transition-transform hover:-translate-y-0.5`}
            >
              {g.label}
            </button>
          ))}
        </div>
      </section>

      {/* Compact Offline Studio Section */}
      <section className="space-y-6 rounded-2xl border border-[#232333] bg-[#12121A] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#F4F4F7]">Your offline studio</h2>
            <p className="mt-0.5 text-xs text-[#9A9AB0]">
              Import MP3, FLAC, WAV, or OGG files with full 5-band Web Audio EQ — works 100% offline.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-[#F4F4F7] transition-colors hover:bg-white/10 whitespace-nowrap shrink-0"
          >
            <Upload className="h-4 w-4" />
            Import Audio
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {featuredPlaylists.map((pl) => (
            <button
              key={pl.id}
              type="button"
              onClick={() => onSelectPlaylist(pl)}
              className="group flex items-center gap-3.5 rounded-xl border border-[#232333] bg-[#16161F] p-3 text-left transition-colors hover:border-[#34344C] hover:bg-[#1C1C28]"
            >
              <Artwork src={pl.artworkUrl} alt={pl.name} className="h-14 w-14" rounded="rounded-lg" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-[#F4F4F7]">{pl.name}</div>
                <div className="truncate text-xs text-[#9A9AB0]">
                  {pl.trackCount} tracks · Offline ready
                </div>
              </div>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {albums.map((album) => (
            <button
              key={album.id}
              type="button"
              onClick={() => onSelectAlbum(album)}
              className="rounded-xl border border-[#232333] bg-[#16161F] p-2.5 text-left transition-colors hover:bg-[#1E1E2B]"
            >
              <Artwork
                src={album.artworkUrl}
                alt={album.title}
                className="aspect-square w-full"
                rounded="rounded-lg"
              />
              <div className="mt-2 truncate text-xs font-medium text-[#F4F4F7]">
                {album.title}
              </div>
              <div className="truncate text-[11px] text-[#8C8CA3]">{album.artist}</div>
            </button>
          ))}
        </div>

        {artists.length > 0 && (
          <div className="flex flex-wrap gap-3 pt-1">
            {artists.map((artist) => (
              <button
                key={artist.id}
                type="button"
                onClick={() => onSelectArtist(artist)}
                className="inline-flex items-center gap-2 rounded-full border border-[#262638] bg-[#16161F] py-1 pl-1 pr-3 text-xs text-[#C7C7D6] transition-colors hover:border-[#3A3A54] hover:text-white"
              >
                <Artwork src={artist.artworkUrl} alt={artist.name} className="h-6 w-6" rounded="rounded-full" />
                <span>{artist.name}</span>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
