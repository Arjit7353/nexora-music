import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookmarkPlus,
  Check,
  Download,
  Loader2,
  Play,
  Shuffle,
} from 'lucide-react';
import type { CuratedPlaylist, Track } from '../../types/music';
import { formatDuration } from '../../utils/audioLogic';
import { Artwork } from '../Artwork';
import { TrackRow } from '../TrackRow';

interface CuratedPlaylistViewProps {
  playlist: CuratedPlaylist;
  favoriteIds: Set<string>;
  currentTrackId?: string;
  isPlaying: boolean;
  getDownloadStatus?: (track: Track) => { status: 'idle' | 'downloading' | 'downloaded'; percent?: number };
  onDownloadTrack?: (track: Track) => void;
  onDownloadAll?: (tracks: Track[]) => void;
  onBack: () => void;
  onPlayTrack: (track: Track, queue?: Track[]) => void;
  onToggleFavorite: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onOpenPlaylistModal: (track: Track) => void;
  onSaveToLibrary: (playlist: CuratedPlaylist, tracks: Track[]) => void;
}

function formatCompactCount(count?: number): string | null {
  if (!count || count <= 0) return null;
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, '')}M plays`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1).replace(/\.0$/, '')}K plays`;
  return `${count} plays`;
}

export function CuratedPlaylistView({
  playlist,
  favoriteIds,
  currentTrackId,
  isPlaying,
  getDownloadStatus,
  onDownloadTrack,
  onDownloadAll,
  onBack,
  onPlayTrack,
  onToggleFavorite,
  onAddToQueue,
  onOpenPlaylistModal,
  onSaveToLibrary,
}: CuratedPlaylistViewProps) {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setSaved(false);
    fetch(`/api/playlists/${encodeURIComponent(playlist.sourceId)}/tracks`)
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error || `Could not load playlist (${res.status}).`);
        }
        return res.json() as Promise<{ tracks?: Track[] }>;
      })
      .then((data) => {
        if (!active) return;
        setTracks(data.tracks ?? []);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to fetch playlist tracks right now.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [playlist.sourceId]);

  const totalSeconds = tracks.reduce((sum, t) => sum + (t.duration || 0), 0);
  const playsLabel = formatCompactCount(playlist.playCount);
  const downloadedCount = getDownloadStatus
    ? tracks.filter((t) => getDownloadStatus(t).status === 'downloaded').length
    : 0;
  const anyDownloading = getDownloadStatus
    ? tracks.some((t) => getDownloadStatus(t).status === 'downloading')
    : false;

  const handleShufflePlay = () => {
    if (tracks.length === 0) return;
    const shuffled = [...tracks].sort(() => Math.random() - 0.5);
    onPlayTrack(shuffled[0], shuffled);
  };

  const handleSave = () => {
    if (tracks.length === 0 || saved) return;
    onSaveToLibrary(playlist, tracks);
    setSaved(true);
  };

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs font-medium text-[#9A9AB0] transition-colors hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Home
      </button>

      {/* Hero Header */}
      <section className="relative overflow-hidden rounded-2xl border border-[#252536] bg-[#14141D]">
        {playlist.artworkUrl && (
          <div
            className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-20 blur-3xl"
            style={{ backgroundImage: `url(${playlist.artworkUrl})` }}
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111119] via-[#111119]/85 to-[#111119]/65" />

        <div className="relative flex flex-col gap-6 p-6 sm:flex-row sm:items-end sm:p-8">
          <Artwork
            src={playlist.artworkUrl}
            alt={playlist.title}
            rounded="rounded-2xl"
            className="h-44 w-44 shrink-0 shadow-2xl shadow-black/50 sm:h-52 sm:w-52"
          />

          <div className="min-w-0 flex-1 space-y-3">
            <div className="text-xs font-medium text-[#22D3EE]">
              Curated Playlist · Free Stream ({playlist.sourceProvider})
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              {playlist.title}
            </h1>
            {playlist.description && (
              <p className="line-clamp-3 max-w-2xl text-sm leading-relaxed text-[#C7C7D6]">
                {playlist.description}
              </p>
            )}
            <div className="text-xs text-[#9A9AB0] tabular-nums">
              By {playlist.creator}
              {tracks.length > 0 ? ` · ${tracks.length} songs` : playlist.trackCount ? ` · ${playlist.trackCount} songs` : ''}
              {totalSeconds > 0 ? ` · ${formatDuration(totalSeconds)}` : ''}
              {playsLabel ? ` · ${playsLabel}` : ''}
              {downloadedCount > 0 ? ` · ${downloadedCount} offline` : ''}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                disabled={tracks.length === 0 || loading}
                onClick={() => tracks[0] && onPlayTrack(tracks[0], tracks)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#7C3AED] disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Play className="h-4 w-4 fill-white" />
                Play All
              </button>
              <button
                type="button"
                disabled={tracks.length === 0 || loading}
                onClick={handleShufflePlay}
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-[#F4F4F7] transition-colors hover:bg-white/10 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Shuffle className="h-4 w-4" />
                Shuffle
              </button>
              {onDownloadAll && (
                <button
                  type="button"
                  disabled={tracks.length === 0 || loading || anyDownloading || downloadedCount === tracks.length}
                  onClick={() => onDownloadAll(tracks)}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#22D3EE]/35 bg-[#0D2129] px-4 py-2.5 text-sm font-medium text-[#22D3EE] transition-colors hover:bg-[#13303C] disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {anyDownloading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  {downloadedCount === tracks.length && tracks.length > 0
                    ? 'All Saved Offline'
                    : anyDownloading
                    ? `Saving (${downloadedCount}/${tracks.length})…`
                    : 'Download All'}
                </button>
              )}
              <button
                type="button"
                disabled={tracks.length === 0 || loading || saved}
                onClick={handleSave}
                className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  saved
                    ? 'border-[#22D3EE]/50 bg-[#0D252C] text-[#22D3EE]'
                    : 'border-[#2D2D42] bg-[#191926] text-[#E4E4EC] hover:bg-[#222234] disabled:opacity-50'
                }`}
              >
                {saved ? <Check className="h-4 w-4" /> : <BookmarkPlus className="h-4 w-4" />}
                {saved ? 'Saved to Library' : 'Save Copy'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Tracks List */}
      {loading ? (
        <div className="space-y-2 rounded-2xl border border-[#232333] bg-[#14141C] p-4">
          <div className="flex items-center gap-2 pb-2 text-xs text-[#9A9AB0]">
            <Loader2 className="h-4 w-4 animate-spin text-[#22D3EE]" />
            Loading real playable tracks…
          </div>
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="flex items-center gap-3 rounded-xl px-2 py-2">
              <div className="h-10 w-10 animate-pulse rounded-lg bg-[#202030]" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-48 animate-pulse rounded bg-[#202030]" />
                <div className="h-2.5 w-32 animate-pulse rounded bg-[#1A1A27]" />
              </div>
              <div className="h-3 w-10 animate-pulse rounded bg-[#202030]" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-red-500/30 bg-red-950/30 p-5 text-sm text-red-200"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-medium">Could not load this playlist</p>
            <p className="mt-1 text-xs text-red-200/80">{error}</p>
          </div>
        </div>
      ) : tracks.length === 0 ? (
        <div className="rounded-2xl border border-[#232333] bg-[#14141C] p-8 text-center text-sm text-[#9A9AB0]">
          This playlist currently has no streamable tracks available.
        </div>
      ) : (
        <div className="rounded-2xl border border-[#232333] bg-[#14141C] p-2">
          {tracks.map((track, idx) => {
            const dl = getDownloadStatus ? getDownloadStatus(track) : undefined;
            return (
              <TrackRow
                key={`${track.id}-${idx}`}
                track={track}
                index={idx}
                isCurrent={currentTrackId === track.id}
                isPlaying={isPlaying}
                isFavorite={favoriteIds.has(track.id)}
                downloadStatus={dl?.status}
                downloadPercent={dl?.percent}
                onPlay={() => onPlayTrack(track, tracks)}
                onToggleFavorite={() => onToggleFavorite(track)}
                onDownload={onDownloadTrack ? () => onDownloadTrack(track) : undefined}
                onAddToQueue={() => onAddToQueue(track)}
                onAddToPlaylist={() => onOpenPlaylistModal(track)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
