import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Clock,
  Mic2,
  Play,
  Search,
  Sparkles,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import type {
  Album,
  Artist,
  CuratedPlaylist,
  LanguageFilterId,
  Playlist,
  ProviderSearchResponse,
  SearchFilter,
  SourceProviderId,
  Track,
} from '../../types/music';
import {
  BROWSE_CATEGORIES,
  getSingerInitials,
  getSingersForLanguage,
  LANGUAGE_OPTIONS,
  rankSearchTracks,
} from '../../utils/languageCatalog';
import { Artwork } from '../Artwork';
import { TrackRow } from '../TrackRow';

interface SearchViewProps {
  initialQuery?: string;
  initialLanguage?: LanguageFilterId;
  localTracks: Track[];
  albums: Album[];
  artists: Artist[];
  playlists: Playlist[];
  favoriteIds: Set<string>;
  currentTrackId?: string;
  isPlaying: boolean;
  onPlayTrack: (track: Track, queue?: Track[]) => void;
  onOpenVideo: (video: Track) => void;
  onOpenCuratedPlaylist?: (playlist: CuratedPlaylist) => void;
  onToggleFavorite: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onOpenPlaylistModal: (track: Track) => void;
  onSelectAlbum: (album: Album) => void;
  onSelectArtist: (artist: Artist) => void;
  onSelectPlaylist: (playlist: Playlist) => void;
  onSearchSubmitted?: (query: string) => void;
  getDownloadStatus?: (track: Track) => { status: 'idle' | 'downloading' | 'downloaded'; percent?: number };
  onDownloadTrack?: (track: Track) => void;
}

const RECENT_SEARCHES_KEY = 'nexora_recent_searches_v1';

const FILTER_TABS: Array<{ id: SearchFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'songs', label: 'Songs' },
  { id: 'artists', label: 'Singers' },
  { id: 'playlists', label: 'Playlists' },
  { id: 'albums', label: 'Albums' },
  { id: 'videos', label: 'Videos' },
];

const PROVIDER_FILTERS: Array<{ id: 'all' | SourceProviderId; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'audius', label: 'Online' },
  { id: 'radio', label: 'Live FM' },
  { id: 'local', label: 'Offline' },
  { id: 'archive', label: 'Archive' },
];

function readRecentSearches(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string').slice(0, 8) : [];
  } catch {
    return [];
  }
}

function writeRecentSearches(items: string[]): void {
  try {
    window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(items.slice(0, 8)));
  } catch {
    // Ignore storage errors
  }
}

export function SearchView({
  initialQuery = '',
  initialLanguage = 'all',
  localTracks,
  albums,
  artists,
  playlists,
  favoriteIds,
  currentTrackId,
  isPlaying,
  onPlayTrack,
  onOpenVideo,
  onOpenCuratedPlaylist,
  onToggleFavorite,
  onAddToQueue,
  onOpenPlaylistModal,
  onSelectAlbum,
  onSelectArtist,
  onSelectPlaylist,
  onSearchSubmitted,
  getDownloadStatus,
  onDownloadTrack,
}: SearchViewProps) {
  const [query, setQuery] = useState(initialQuery);
  const [language, setLanguage] = useState<LanguageFilterId>(initialLanguage);
  const [filter, setFilter] = useState<SearchFilter>('all');
  const [providerFilter, setProviderFilter] = useState<'all' | SourceProviderId>('all');
  const [loading, setLoading] = useState(false);
  const [remoteResult, setRemoteResult] = useState<ProviderSearchResponse | null>(null);
  const [remotePlaylists, setRemotePlaylists] = useState<CuratedPlaylist[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => readRecentSearches());
  const requestIdRef = useRef(0);

  const q = query.trim().toLowerCase();

  const saveRecent = useCallback((term: string) => {
    const cleaned = term.trim();
    if (!cleaned || cleaned.length < 2) return;
    setRecentSearches((prev) => {
      const next = [cleaned, ...prev.filter((item) => item.toLowerCase() !== cleaned.toLowerCase())].slice(0, 8);
      writeRecentSearches(next);
      return next;
    });
  }, []);

  const executeSearch = useCallback(
    async (
      rawTerm: string,
      overrideFilter?: SearchFilter,
      overrideProvider?: 'all' | SourceProviderId,
      recordRecent = false
    ) => {
      const term = rawTerm.trim();
      if (!term) {
        requestIdRef.current += 1;
        setRemoteResult(null);
        setRemotePlaylists([]);
        setError(null);
        setLoading(false);
        return;
      }

      const reqId = ++requestIdRef.current;
      setLoading(true);
      setError(null);
      if (recordRecent) {
        saveRecent(term);
        onSearchSubmitted?.(term);
      }

      try {
        const f = overrideFilter ?? filter;
        const p = overrideProvider ?? providerFilter;
        const params = new URLSearchParams({ q: term, filter: f, provider: p, limit: '16' });
        const [searchRes, plRes] = await Promise.all([
          fetch(`/api/search?${params.toString()}`),
          p === 'local' || p === 'radio'
            ? Promise.resolve(null)
            : fetch(`/api/playlists/search?q=${encodeURIComponent(term)}`).catch(() => null),
        ]);
        if (reqId !== requestIdRef.current) return;

        if (!searchRes.ok) {
          const body = (await searchRes.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error || 'Search temporarily unavailable.');
        }
        const data = (await searchRes.json()) as ProviderSearchResponse;
        setRemoteResult(data);

        if (plRes && plRes.ok) {
          const plJson = (await plRes.json()) as { playlists?: CuratedPlaylist[] };
          setRemotePlaylists(Array.isArray(plJson.playlists) ? plJson.playlists : []);
        } else {
          setRemotePlaylists([]);
        }
      } catch (err) {
        if (reqId !== requestIdRef.current) return;
        setError(err instanceof Error ? err.message : 'Unable to complete search right now.');
      } finally {
        if (reqId === requestIdRef.current) setLoading(false);
      }
    },
    [filter, onSearchSubmitted, providerFilter, saveRecent]
  );

  // Instant debounced live search as user types (300ms)
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setRemoteResult(null);
      setRemotePlaylists([]);
      setError(null);
      return;
    }
    const timer = window.setTimeout(() => {
      void executeSearch(trimmed, undefined, undefined, false);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query, executeSearch]);

  // Run initial query immediately when navigating from Home (singer / genre / browse tile)
  useEffect(() => {
    if (initialQuery.trim()) {
      setQuery(initialQuery);
      void executeSearch(initialQuery, 'all', 'all', true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void executeSearch(query, undefined, undefined, true);
  };

  const handleQuickQuery = (term: string, nextLang?: LanguageFilterId) => {
    if (nextLang) setLanguage(nextLang);
    setQuery(term);
    setFilter('all');
    void executeSearch(term, 'all', providerFilter, true);
  };

  const handleLanguageChange = (langId: LanguageFilterId) => {
    setLanguage(langId);
    const opt = LANGUAGE_OPTIONS.find((l) => l.id === langId);
    if (langId === 'all') {
      if (!query.trim()) {
        setRemoteResult(null);
        setRemotePlaylists([]);
      }
      return;
    }
    if (opt?.query && !query.trim()) {
      setQuery(opt.query);
      void executeSearch(opt.query, 'all', providerFilter, false);
    }
  };

  const languageSingers = useMemo(() => getSingersForLanguage(language, 12), [language]);

  const matchedLocalTracks = useMemo(() => {
    if (!q) return localTracks;
    return localTracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q) ||
        (t.metadata?.genre ?? '').toLowerCase().includes(q)
    );
  }, [localTracks, q]);

  const matchedArtists = useMemo(() => {
    if (!q) return artists;
    return artists.filter(
      (a) => a.name.toLowerCase().includes(q) || a.genre.toLowerCase().includes(q)
    );
  }, [artists, q]);

  const matchedAlbums = useMemo(() => {
    if (!q) return albums;
    return albums.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.artist.toLowerCase().includes(q) ||
        a.genre.toLowerCase().includes(q)
    );
  }, [albums, q]);

  const matchedPlaylists = useMemo(() => {
    if (!q) return playlists;
    return playlists.filter(
      (p) =>
        p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)
    );
  }, [playlists, q]);

  const includeLocal = providerFilter === 'all' || providerFilter === 'local';
  const combinedSongs = useMemo(
    () =>
      rankSearchTracks(
        [...(includeLocal ? matchedLocalTracks : []), ...(remoteResult?.tracks ?? [])],
        query
      ),
    [includeLocal, matchedLocalTracks, query, remoteResult?.tracks]
  );

  const remoteVideos = remoteResult?.videos ?? [];
  const combinedArtists = useMemo(() => {
    const seen = new Set<string>();
    const out: Artist[] = [];
    for (const a of [...(includeLocal ? matchedArtists : []), ...(remoteResult?.artists ?? [])]) {
      const key = a.name.toLowerCase().trim();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(a);
    }
    return out;
  }, [includeLocal, matchedArtists, remoteResult?.artists]);

  const combinedAlbums = [...(includeLocal ? matchedAlbums : []), ...(remoteResult?.albums ?? [])];
  const topSong = combinedSongs[0];
  const hasActiveQuery = Boolean(query.trim());

  const tabCount = (id: SearchFilter): number | null => {
    if (!hasActiveQuery) return null;
    switch (id) {
      case 'songs':
        return combinedSongs.length;
      case 'artists':
        return combinedArtists.length;
      case 'playlists':
        return remotePlaylists.length + matchedPlaylists.length;
      case 'albums':
        return combinedAlbums.length;
      case 'videos':
        return remoteVideos.length;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          Search songs, singers & playlists
        </h1>
        <p className="text-sm text-[#9A9AB0]">
          Find English, Hindi, Punjabi, Bhojpuri, Haryanvi, South Indian tracks, live FM stations, and your offline vault.
        </p>
      </div>

      {/* Live Search Bar */}
      <form onSubmit={handleSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7E7E96]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search singer, song, Punjabi, Bhojpuri, Bollywood, English..."
            aria-label="Search music catalog"
            className="w-full rounded-xl border border-[#2C2C40] bg-[#15151E] py-3 pl-10 pr-10 text-sm text-[#F4F4F7] placeholder:text-[#6E6E85] focus:border-[#8B5CF6] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setRemoteResult(null);
                setRemotePlaylists([]);
                setError(null);
              }}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#7E7E96] hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-[#8B5CF6] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[#7C3AED] disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          {loading ? 'Searching…' : 'Search'}
        </button>
      </form>

      {/* Language Selector Chips */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none]" role="group" aria-label="Filter singers and discovery by language">
        {LANGUAGE_OPTIONS.map((lang) => {
          const active = language === lang.id;
          return (
            <button
              key={lang.id}
              type="button"
              onClick={() => handleLanguageChange(lang.id)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#22D3EE] text-[#0E0E13] shadow-md shadow-[#22D3EE]/20'
                  : 'border border-[#262638] bg-[#15151E] text-[#C7C7D6] hover:border-[#3A3A54] hover:text-white'
              }`}
            >
              {lang.label}
            </button>
          );
        })}
      </div>

      {/* Popular Singers for Selected Language */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Mic2 className="h-4 w-4 text-[#22D3EE]" />
            <h2 className="text-sm font-semibold text-[#F4F4F7]">
              {language === 'all'
                ? 'Popular singers across languages'
                : `${LANGUAGE_OPTIONS.find((l) => l.id === language)?.label} singers`}
            </h2>
          </div>
          <span className="text-[11px] text-[#7E7E96]">Tap any singer to find tracks</span>
        </div>
        <div className="flex gap-3 overflow-x-auto pb-2 [scrollbar-width:none]">
          {languageSingers.map((singer) => (
            <button
              key={singer.name}
              type="button"
              onClick={() => handleQuickQuery(singer.query)}
              className="group flex w-[88px] shrink-0 flex-col items-center gap-2 text-center"
            >
              <div
                className={`flex h-16 w-16 items-center justify-center rounded-full border border-white/10 bg-gradient-to-br ${singer.gradient} text-sm font-bold text-white shadow-lg transition-transform group-hover:scale-105 group-hover:border-[#22D3EE]/70`}
              >
                {getSingerInitials(singer.name)}
              </div>
              <div className="w-full">
                <div className="truncate text-xs font-medium text-[#E4E4EC] group-hover:text-white">
                  {singer.name}
                </div>
                <div className="truncate text-[10px] text-[#7E7E96]">{singer.tag}</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Recent Searches (when empty) */}
      {!hasActiveQuery && recentSearches.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#9A9AB0]">
              <Clock className="h-3.5 w-3.5" />
              Recent searches
            </div>
            <button
              type="button"
              onClick={() => {
                setRecentSearches([]);
                writeRecentSearches([]);
              }}
              className="inline-flex items-center gap-1 text-[11px] text-[#7E7E96] hover:text-white"
            >
              <Trash2 className="h-3 w-3" />
              Clear
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {recentSearches.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => handleQuickQuery(term)}
                className="rounded-lg border border-[#28283B] bg-[#161621] px-3 py-1.5 text-xs text-[#D4D4E2] transition-colors hover:border-[#8B5CF6]/60 hover:text-white"
              >
                {term}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Filter & Source Bar (when searching) */}
      {hasActiveQuery && (
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Search filters">
            {FILTER_TABS.map((tab) => {
              const count = tabCount(tab.id);
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === tab.id}
                  onClick={() => {
                    setFilter(tab.id);
                    void executeSearch(query, tab.id, undefined, false);
                  }}
                  className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    filter === tab.id
                      ? 'bg-[#8B5CF6]/20 text-[#DDD6FE] ring-1 ring-[#8B5CF6]/50'
                      : 'bg-[#171722] text-[#9A9AB0] hover:bg-[#222230] hover:text-white'
                  }`}
                >
                  {tab.label}
                  {count !== null && count > 0 ? ` (${count})` : ''}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs" role="group" aria-label="Filter by source">
            {PROVIDER_FILTERS.map((pf) => (
              <button
                key={pf.id}
                type="button"
                onClick={() => {
                  setProviderFilter(pf.id);
                  void executeSearch(query, undefined, pf.id, false);
                }}
                className={`transition-colors whitespace-nowrap ${
                  providerFilter === pf.id
                    ? 'font-medium text-[#22D3EE] underline decoration-[#22D3EE]/60 underline-offset-4'
                    : 'text-[#8C8CA3] hover:text-[#F4F4F7]'
                }`}
              >
                {pf.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-950/30 p-4 text-sm text-red-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Empty State: Colorful Spotify-style Browse & Discover Grid */}
      {!hasActiveQuery && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#8B5CF6]" />
            <h2 className="text-lg font-semibold text-[#F4F4F7]">Browse all languages & moods</h2>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {BROWSE_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleQuickQuery(cat.query, cat.language)}
                className={`group flex h-24 flex-col justify-between rounded-2xl border border-white/10 bg-gradient-to-br ${cat.tone} p-4 text-left transition-all hover:-translate-y-0.5 hover:border-white/25 hover:shadow-xl`}
              >
                <span className="text-sm font-semibold text-white">{cat.label}</span>
                <span className="text-[11px] text-white/75">{cat.subtitle}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Loading Skeleton */}
      {hasActiveQuery && loading && !remoteResult && (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 rounded-xl border border-[#222232] bg-[#14141D] p-3">
              <div className="h-11 w-11 animate-pulse rounded-lg bg-[#232334]" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-48 animate-pulse rounded bg-[#232334]" />
                <div className="h-2.5 w-32 animate-pulse rounded bg-[#1B1B28]" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Spotify-style Top Result Card */}
      {hasActiveQuery && filter === 'all' && topSong && (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <h2 className="mb-3 text-base font-semibold text-[#F4F4F7]">Top result</h2>
            <button
              type="button"
              onClick={() => onPlayTrack(topSong, combinedSongs)}
              className="group relative flex h-[196px] w-full flex-col justify-between overflow-hidden rounded-2xl border border-[#2A2A40] bg-gradient-to-br from-[#1D1635] via-[#151520] to-[#111D24] p-5 text-left transition-all hover:border-[#8B5CF6]/60"
            >
              <Artwork
                src={topSong.artworkUrl}
                alt={topSong.title}
                className="h-20 w-20 shadow-xl"
                rounded="rounded-xl"
              />
              <div className="min-w-0 pr-14">
                <div className="truncate text-lg font-semibold text-white">{topSong.title}</div>
                <div className="mt-0.5 truncate text-xs text-[#A3A3BA]">
                  {topSong.artist} · {topSong.sourceProvider === 'radio' ? 'Live FM' : topSong.sourceProvider === 'local' ? 'Offline' : 'Song'}
                </div>
              </div>
              <span className="absolute bottom-5 right-5 flex h-12 w-12 items-center justify-center rounded-full bg-[#8B5CF6] text-white shadow-lg shadow-[#8B5CF6]/35 transition-transform group-hover:scale-105">
                <Play className="h-5 w-5 fill-white translate-x-[1px]" />
              </span>
            </button>
          </div>

          <div className="lg:col-span-3">
            <h2 className="mb-3 text-base font-semibold text-[#F4F4F7]">Top songs</h2>
            <div className="rounded-2xl border border-[#232333] bg-[#14141C] p-2">
              {combinedSongs.slice(0, 4).map((track, idx) => {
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
                    onPlay={() => onPlayTrack(track, combinedSongs)}
                    onToggleFavorite={() => onToggleFavorite(track)}
                    onDownload={onDownloadTrack ? () => onDownloadTrack(track) : undefined}
                    onAddToQueue={() => onAddToQueue(track)}
                    onAddToPlaylist={() => onOpenPlaylistModal(track)}
                  />
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Empty Search Result State */}
      {hasActiveQuery &&
        !loading &&
        !error &&
        combinedSongs.length === 0 &&
        combinedArtists.length === 0 &&
        combinedAlbums.length === 0 &&
        remotePlaylists.length === 0 &&
        matchedPlaylists.length === 0 &&
        remoteVideos.length === 0 && (
          <div className="rounded-2xl border border-[#232333] bg-[#14141C] p-8 text-center">
            <div className="text-base font-medium text-[#F4F4F7]">
              No matching songs found for “{query.trim()}”
            </div>
            <p className="mt-1.5 text-sm text-[#9A9AB0]">
              Try checking the spelling, searching by singer name, or picking a language chip above.
            </p>
          </div>
        )}

      {/* Results: All Songs */}
      {hasActiveQuery && (filter === 'songs' || (filter === 'all' && combinedSongs.length > 4)) && (
        <section>
          <h2 className="mb-3 text-base font-semibold text-[#F4F4F7]">
            Songs ({combinedSongs.length})
          </h2>
          {combinedSongs.length === 0 ? (
            <div className="rounded-xl border border-[#232333] bg-[#14141C] p-6 text-sm text-[#9A9AB0]">
              No matching songs found. Try a different singer name or pick a language chip above.
            </div>
          ) : (
            <div className="rounded-2xl border border-[#232333] bg-[#14141C] p-2">
              {(filter === 'all' ? combinedSongs.slice(4) : combinedSongs).map((track, idx) => {
                const dl = getDownloadStatus ? getDownloadStatus(track) : undefined;
                return (
                  <TrackRow
                    key={track.id}
                    track={track}
                    index={filter === 'all' ? idx + 4 : idx}
                    isCurrent={currentTrackId === track.id}
                    isPlaying={isPlaying}
                    isFavorite={favoriteIds.has(track.id)}
                    downloadStatus={dl?.status}
                    downloadPercent={dl?.percent}
                    onPlay={() => onPlayTrack(track, combinedSongs)}
                    onToggleFavorite={() => onToggleFavorite(track)}
                    onDownload={onDownloadTrack ? () => onDownloadTrack(track) : undefined}
                    onAddToQueue={() => onAddToQueue(track)}
                    onAddToPlaylist={() => onOpenPlaylistModal(track)}
                  />
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Results: Live Playlists */}
      {hasActiveQuery && (filter === 'all' || filter === 'playlists') && (remotePlaylists.length > 0 || matchedPlaylists.length > 0) && (
        <section>
          <h2 className="mb-3 text-base font-semibold text-[#F4F4F7]">
            Playlists ({remotePlaylists.length + matchedPlaylists.length})
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {remotePlaylists.map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => onOpenCuratedPlaylist?.(pl)}
                className="group rounded-2xl border border-[#232333] bg-[#15151D] p-3 text-left transition-colors hover:border-[#3A3A54] hover:bg-[#1B1B27]"
              >
                <Artwork src={pl.artworkUrl} alt={pl.title} className="aspect-square w-full" rounded="rounded-xl" />
                <div className="mt-2.5 truncate text-sm font-medium text-[#F4F4F7]">{pl.title}</div>
                <div className="truncate text-xs text-[#9A9AB0]">
                  {pl.creator}
                  {pl.trackCount ? ` · ${pl.trackCount} songs` : ''}
                </div>
              </button>
            ))}
            {matchedPlaylists.map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => onSelectPlaylist(pl)}
                className="rounded-2xl border border-[#232333] bg-[#15151D] p-3 text-left transition-colors hover:bg-[#1B1B27]"
              >
                <Artwork src={pl.artworkUrl} alt={pl.name} className="aspect-square w-full" rounded="rounded-xl" />
                <div className="mt-2.5 truncate text-sm font-medium text-[#F4F4F7]">{pl.name}</div>
                <div className="truncate text-xs text-[#9A9AB0]">{pl.trackCount} songs · Library</div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Results: Singers / Artists */}
      {hasActiveQuery && (filter === 'all' || filter === 'artists') && combinedArtists.length > 0 && (
        <section>
          <h2 className="mb-3 text-base font-semibold text-[#F4F4F7]">
            Singers ({combinedArtists.length})
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
            {combinedArtists.slice(0, 10).map((artist) => (
              <button
                key={artist.id}
                type="button"
                onClick={() =>
                  artist.sourceProvider === 'audius'
                    ? handleQuickQuery(artist.name)
                    : onSelectArtist(artist)
                }
                className="flex flex-col items-center rounded-2xl border border-[#232333] bg-[#15151C] p-4 text-center transition-colors hover:border-[#3A3A54] hover:bg-[#1C1C27]"
              >
                <Artwork src={artist.artworkUrl} alt={artist.name} className="h-20 w-20" rounded="rounded-full" />
                <div className="mt-3 w-full truncate text-sm font-medium text-[#F4F4F7]">{artist.name}</div>
                <div className="w-full truncate text-xs text-[#9A9AB0]">{artist.genre}</div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Results: Albums */}
      {hasActiveQuery && (filter === 'all' || filter === 'albums') && combinedAlbums.length > 0 && (
        <section>
          <h2 className="mb-3 text-base font-semibold text-[#F4F4F7]">
            Albums ({combinedAlbums.length})
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
            {combinedAlbums.map((album) => (
              <button
                key={album.id}
                type="button"
                onClick={() => onSelectAlbum(album)}
                className="rounded-2xl border border-[#232333] bg-[#15151C] p-3 text-left transition-colors hover:bg-[#1C1C27]"
              >
                <Artwork src={album.artworkUrl} alt={album.title} className="aspect-square w-full" />
                <div className="mt-2.5 truncate text-sm font-medium text-[#F4F4F7]">
                  {album.title}
                </div>
                <div className="truncate text-xs text-[#9A9AB0]">
                  {album.artist} · {album.year}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Results: Videos (only shown when results exist or Videos tab explicitly selected) */}
      {hasActiveQuery && (filter === 'videos' || (filter === 'all' && remoteVideos.length > 0)) && (
        <section>
          <h2 className="mb-3 text-base font-semibold text-[#F4F4F7]">
            Videos ({remoteVideos.length})
          </h2>
          {remoteVideos.length === 0 ? (
            <div className="rounded-xl border border-[#232333] bg-[#14141C] p-6 text-sm text-[#9A9AB0]">
              No music videos returned for this search. Paste any official YouTube link directly in the Watch tab to play it.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {remoteVideos.map((video) => (
                <button
                  key={video.id}
                  type="button"
                  onClick={() => onOpenVideo(video)}
                  className="group overflow-hidden rounded-xl border border-[#232333] bg-[#15151C] text-left transition-colors hover:bg-[#1C1C27]"
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-[#101016]">
                    <Artwork
                      src={video.artworkUrl}
                      alt={video.title}
                      className="h-full w-full"
                      rounded="rounded-none"
                    />
                    <div className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity group-hover:opacity-100">
                      <Video className="h-8 w-8 text-[#22D3EE]" />
                    </div>
                  </div>
                  <div className="p-3">
                    <div className="line-clamp-2 text-sm font-medium text-[#F4F4F7]">
                      {video.title}
                    </div>
                    <div className="mt-1 text-xs text-[#9A9AB0]">{video.artist}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
