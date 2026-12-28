import { useState } from 'react';
import { AlertCircle, Search, Video } from 'lucide-react';
import type {
  Album,
  Artist,
  Playlist,
  ProviderSearchResponse,
  SearchFilter,
  SourceProviderId,
  Track,
} from '../../types/music';
import { Artwork } from '../Artwork';
import { TrackRow } from '../TrackRow';

interface SearchViewProps {
  initialQuery?: string;
  localTracks: Track[];
  albums: Album[];
  artists: Artist[];
  playlists: Playlist[];
  favoriteIds: Set<string>;
  currentTrackId?: string;
  isPlaying: boolean;
  onPlayTrack: (track: Track, queue?: Track[]) => void;
  onOpenVideo: (video: Track) => void;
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

const FILTER_TABS: Array<{ id: SearchFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'songs', label: 'Songs' },
  { id: 'artists', label: 'Artists' },
  { id: 'albums', label: 'Albums' },
  { id: 'videos', label: 'Videos' },
  { id: 'playlists', label: 'Playlists' },
];

const PROVIDER_FILTERS: Array<{ id: 'all' | SourceProviderId; label: string }> = [
  { id: 'all', label: 'All sources' },
  { id: 'local', label: 'Local' },
  { id: 'radio', label: 'Live FM' },
  { id: 'audius', label: 'Audius' },
  { id: 'archive', label: 'Internet Archive' },
  { id: 'jamendo', label: 'Jamendo' },
  { id: 'youtube', label: 'YouTube' },
];

export function SearchView({
  initialQuery = '',
  localTracks,
  albums,
  artists,
  playlists,
  favoriteIds,
  currentTrackId,
  isPlaying,
  onPlayTrack,
  onOpenVideo,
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
  const [filter, setFilter] = useState<SearchFilter>('all');
  const [providerFilter, setProviderFilter] = useState<'all' | SourceProviderId>('all');
  const [loading, setLoading] = useState(false);
  const [remoteResult, setRemoteResult] = useState<ProviderSearchResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const q = query.trim().toLowerCase();

  const matchedLocalTracks = q
    ? localTracks.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.artist.toLowerCase().includes(q) ||
          t.album.toLowerCase().includes(q) ||
          (t.metadata?.genre ?? '').toLowerCase().includes(q)
      )
    : localTracks;

  const matchedArtists = q
    ? artists.filter(
        (a) => a.name.toLowerCase().includes(q) || a.genre.toLowerCase().includes(q)
      )
    : artists;

  const matchedAlbums = q
    ? albums.filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.artist.toLowerCase().includes(q) ||
          a.genre.toLowerCase().includes(q)
      )
    : albums;

  const matchedPlaylists = q
    ? playlists.filter(
        (p) =>
          p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)
      )
    : playlists;

  const handleSubmit = async (
    e?: React.FormEvent,
    overrideFilter?: SearchFilter,
    overrideProvider?: 'all' | SourceProviderId
  ) => {
    e?.preventDefault();
    const term = query.trim();
    if (!term) {
      setRemoteResult(null);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    onSearchSubmitted?.(term);
    try {
      const f = overrideFilter ?? filter;
      const p = overrideProvider ?? providerFilter;
      const params = new URLSearchParams({ q: term, filter: f, provider: p, limit: '12' });
      const res = await fetch(`/api/search?${params.toString()}`);
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || `Search request failed (${res.status}).`);
      }
      const data = (await res.json()) as ProviderSearchResponse;
      setRemoteResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach provider search API.');
    } finally {
      setLoading(false);
    }
  };

  const includeLocal = providerFilter === 'all' || providerFilter === 'local';
  const combinedSongs = [...(includeLocal ? matchedLocalTracks : []), ...(remoteResult?.tracks ?? [])];
  const remoteVideos = remoteResult?.videos ?? [];
  const combinedArtists = [...(includeLocal ? matchedArtists : []), ...(remoteResult?.artists ?? [])];
  const combinedAlbums = [...(includeLocal ? matchedAlbums : []), ...(remoteResult?.albums ?? [])];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[#F4F4F7] sm:text-3xl">Unified Search</h1>
        <p className="mt-1 text-sm text-[#9A9AB0]">
          Search your offline library alongside Audius, Internet Archive, and configured APIs. Missing keys display status instead of fabricated results.
        </p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7E7E96]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search songs, artists, albums, live archives, or videos..."
            aria-label="Search music catalog"
            className="w-full rounded-xl border border-[#2A2A3B] bg-[#15151C] py-3 pl-10 pr-4 text-sm text-[#F4F4F7] placeholder:text-[#6E6E85] focus:border-[#8B5CF6] focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-[#8B5CF6] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[#7C3AED] disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          {loading ? 'Searching…' : 'Search'}
        </button>
      </form>

      {/* Filters */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Search filters">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => {
                setFilter(tab.id);
                if (query.trim()) void handleSubmit(undefined, tab.id);
              }}
              className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-[#8B5CF6]/20 text-[#DDD6FE] ring-1 ring-[#8B5CF6]/50'
                  : 'bg-[#171722] text-[#9A9AB0] hover:bg-[#222230] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs" role="group" aria-label="Filter by source provider">
          {PROVIDER_FILTERS.map((pf) => (
            <button
              key={pf.id}
              type="button"
              onClick={() => {
                setProviderFilter(pf.id);
                if (query.trim()) void handleSubmit(undefined, undefined, pf.id);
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

      {/* Provider Errors / Warnings */}
      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-950/30 p-4 text-sm text-red-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {remoteResult && remoteResult.warnings.length > 0 && (
        <div className="space-y-2 rounded-xl border border-[#2A2A3B] bg-[#15151C] p-4">
          <div className="text-xs font-medium text-[#22D3EE]">Provider connection status</div>
          {remoteResult.warnings.map((w) => (
            <p key={`${w.providerId}-${w.message}`} className="text-xs text-[#9A9AB0]">
              <strong className="text-[#C7C7D6] capitalize">{w.providerId}:</strong> {w.message}
            </p>
          ))}
        </div>
      )}

      {/* Results: Songs */}
      {(filter === 'all' || filter === 'songs') && (
        <section>
          <h2 className="mb-3 text-base font-semibold text-[#F4F4F7]">
            Songs ({combinedSongs.length})
          </h2>
          {combinedSongs.length === 0 ? (
            <div className="rounded-xl border border-[#232333] bg-[#14141C] p-6 text-sm text-[#9A9AB0]">
              No matching audio tracks found in your local library or connected providers.
            </div>
          ) : (
            <div className="rounded-2xl border border-[#232333] bg-[#14141C] p-2">
              {combinedSongs.map((track, idx) => {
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
          )}
        </section>
      )}

      {/* Results: Videos */}
      {(filter === 'all' || filter === 'videos') && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#F4F4F7]">
              Videos ({remoteVideos.length})
            </h2>
            <span className="text-xs text-[#7E7E96]">
              Official YouTube embedded player only
            </span>
          </div>
          {remoteVideos.length === 0 ? (
            <div className="rounded-xl border border-[#232333] bg-[#14141C] p-6 text-sm text-[#9A9AB0]">
              {remoteResult
                ? 'No YouTube videos returned. Configure YOUTUBE_DATA_API_KEY on the server to enable live video search.'
                : 'Submit a search query to check YouTube Data API video results.'}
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
                    <div className="mt-1 text-xs text-[#9A9AB0]">
                      {video.artist} · YouTube
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Results: Artists */}
      {(filter === 'all' || filter === 'artists') && combinedArtists.length > 0 && (
        <section>
          <h2 className="mb-3 text-base font-semibold text-[#F4F4F7]">
            Artists ({combinedArtists.length})
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-5">
            {combinedArtists.map((artist) => (
              <button
                key={artist.id}
                type="button"
                onClick={() => onSelectArtist(artist)}
                className="flex flex-col items-center rounded-xl border border-[#232333] bg-[#15151C] p-4 text-center transition-colors hover:bg-[#1C1C27]"
              >
                <Artwork src={artist.artworkUrl} alt={artist.name} className="h-20 w-20" rounded="rounded-full" />
                <div className="mt-3 text-sm font-medium text-[#F4F4F7]">{artist.name}</div>
                <div className="text-xs text-[#9A9AB0]">{artist.genre}</div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Results: Albums */}
      {(filter === 'all' || filter === 'albums') && combinedAlbums.length > 0 && (
        <section>
          <h2 className="mb-3 text-base font-semibold text-[#F4F4F7]">
            Albums ({combinedAlbums.length})
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-5">
            {combinedAlbums.map((album) => (
              <button
                key={album.id}
                type="button"
                onClick={() => onSelectAlbum(album)}
                className="rounded-xl border border-[#232333] bg-[#15151C] p-3 text-left transition-colors hover:bg-[#1C1C27]"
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

      {/* Results: Playlists */}
      {(filter === 'all' || filter === 'playlists') && matchedPlaylists.length > 0 && (
        <section>
          <h2 className="mb-3 text-base font-semibold text-[#F4F4F7]">
            Playlists ({matchedPlaylists.length})
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {matchedPlaylists.map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => onSelectPlaylist(pl)}
                className="flex items-center gap-3 rounded-xl border border-[#232333] bg-[#15151C] p-3 text-left transition-colors hover:bg-[#1C1C27]"
              >
                <Artwork src={pl.artworkUrl} alt={pl.name} className="h-14 w-14" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-[#F4F4F7]">{pl.name}</div>
                  <div className="truncate text-xs text-[#9A9AB0]">{pl.trackCount} tracks</div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
