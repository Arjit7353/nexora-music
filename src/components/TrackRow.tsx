import {
  CheckCircle2,
  Download,
  Heart,
  ListPlus,
  Loader2,
  Pause,
  Play,
  Plus,
  Trash2,
  Video,
} from 'lucide-react';
import type { Track } from '../types/music';
import { formatDuration } from '../utils/audioLogic';
import { canDownloadTrackOffline } from '../utils/offlineDownloads';
import { Artwork } from './Artwork';

interface TrackRowProps {
  track: Track;
  index?: number;
  isCurrent?: boolean;
  isPlaying?: boolean;
  isFavorite?: boolean;
  downloadStatus?: 'idle' | 'downloading' | 'downloaded';
  downloadPercent?: number;
  onPlay: () => void;
  onToggleFavorite: () => void;
  onDownload?: () => void;
  onExport?: () => void;
  onAddToQueue?: () => void;
  onAddToPlaylist?: () => void;
  onDelete?: () => void;
}

function providerLabel(provider: Track['sourceProvider']): string {
  switch (provider) {
    case 'local':
      return 'Offline';
    case 'radio':
      return 'Live FM';
    case 'audius':
      return 'Audius';
    case 'archive':
      return 'Internet Archive';
    case 'jamendo':
      return 'Jamendo';
    case 'youtube':
      return 'YouTube Video';
    case 'licensed':
      return 'Licensed';
    default:
      return 'Partner';
  }
}

export function TrackRow({
  track,
  index,
  isCurrent = false,
  isPlaying = false,
  isFavorite = false,
  downloadStatus = 'idle',
  downloadPercent,
  onPlay,
  onToggleFavorite,
  onDownload,
  onExport,
  onAddToQueue,
  onAddToPlaylist,
  onDelete,
}: TrackRowProps) {
  const isVideo = track.mediaKind === 'video' || track.sourceProvider === 'youtube';
  const showDownload = Boolean(onDownload && canDownloadTrackOffline(track));
  const isOfflineLocal =
    downloadStatus === 'downloaded' ||
    (track.sourceProvider === 'local' && !track.metadata?.isDemoSynth);

  return (
    <div
      className={`group flex min-h-[60px] items-center gap-3 rounded-xl px-3 py-2 transition-colors ${
        isCurrent
          ? 'bg-[#1F1B33] ring-1 ring-[#8B5CF6]/30'
          : 'hover:bg-[#171722]'
      }`}
    >
      {typeof index === 'number' && (
        <span className="hidden w-5 shrink-0 text-right font-mono text-xs text-[#6E6E85] tabular-nums sm:inline">
          {index + 1}
        </span>
      )}

      <button
        type="button"
        onClick={onPlay}
        aria-label={`${isCurrent && isPlaying ? 'Pause' : 'Play'} ${track.title} by ${track.artist}`}
        className="relative shrink-0 overflow-hidden rounded-lg focus-visible:ring-2 focus-visible:ring-[#8B5CF6]"
      >
        <Artwork src={track.artworkUrl} alt={`${track.title} cover`} className="h-11 w-11" />
        <span
          className={`absolute inset-0 flex items-center justify-center bg-black/55 text-white transition-opacity ${
            isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          {isVideo ? (
            <Video className="h-4 w-4 text-[#22D3EE]" />
          ) : isCurrent && isPlaying ? (
            <Pause className="h-4 w-4 fill-white" />
          ) : (
            <Play className="h-4 w-4 fill-white translate-x-[1px]" />
          )}
        </span>
      </button>

      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={onPlay}
          className={`block max-w-full truncate text-left text-sm font-medium transition-colors ${
            isCurrent ? 'text-[#C4B5FD]' : 'text-[#F4F4F7] hover:text-white'
          }`}
        >
          {track.title}
        </button>
        <div className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-[#9A9AB0]">
          <span className="truncate">{track.artist}</span>
          <span aria-hidden="true">·</span>
          <span className="hidden truncate sm:inline">{track.album}</span>
          <span className="hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <span className={`shrink-0 ${isOfflineLocal ? 'text-[#22D3EE]' : 'text-[#7E7E96]'}`}>
            {isOfflineLocal ? 'Offline ready' : providerLabel(track.sourceProvider)}
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={onToggleFavorite}
          aria-label={`${isFavorite ? 'Remove' : 'Add'} ${track.title} ${isFavorite ? 'from' : 'to'} favorites`}
          className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors hover:bg-[#252536] ${
            isFavorite ? 'text-[#22D3EE]' : 'text-[#8C8CA3] hover:text-white'
          }`}
        >
          <Heart className={`h-4 w-4 ${isFavorite ? 'fill-[#22D3EE]' : ''}`} />
        </button>

        {showDownload && (
          <button
            type="button"
            disabled={downloadStatus === 'downloading'}
            onClick={onDownload}
            aria-label={
              downloadStatus === 'downloaded'
                ? `${track.title} saved offline`
                : downloadStatus === 'downloading'
                ? `Downloading ${track.title}`
                : `Download ${track.title} for offline playback`
            }
            title={
              downloadStatus === 'downloaded'
                ? 'Saved offline — instant playback'
                : downloadStatus === 'downloading'
                ? downloadPercent && downloadPercent > 0
                  ? `Downloading ${downloadPercent}%`
                  : 'Downloading…'
                : 'Save offline'
            }
            className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors hover:bg-[#252536] ${
              downloadStatus === 'downloaded'
                ? 'text-[#22D3EE]'
                : downloadStatus === 'downloading'
                ? 'text-[#C4B5FD]'
                : 'text-[#8C8CA3] hover:text-white'
            }`}
          >
            {downloadStatus === 'downloaded' ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : downloadStatus === 'downloading' ? (
              <span className="flex items-center gap-0.5 text-[10px] font-mono tabular-nums">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              </span>
            ) : (
              <Download className="h-4 w-4" />
            )}
          </button>
        )}

        {onExport && track.sourceProvider === 'local' && !track.metadata?.isDemoSynth && (
          <button
            type="button"
            onClick={onExport}
            aria-label={`Save ${track.title} file to device`}
            title="Save file (.mp3 / .mp4) to device"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#8C8CA3] transition-colors hover:bg-[#252536] hover:text-[#22D3EE]"
          >
            <Download className="h-4 w-4" />
          </button>
        )}

        {!isVideo && onAddToQueue && (
          <button
            type="button"
            onClick={onAddToQueue}
            aria-label={`Queue ${track.title}`}
            title="Add to queue"
            className="hidden h-9 w-9 items-center justify-center rounded-lg text-[#8C8CA3] transition-colors hover:bg-[#252536] hover:text-white sm:flex"
          >
            <ListPlus className="h-4 w-4" />
          </button>
        )}

        {onAddToPlaylist && (
          <button
            type="button"
            onClick={onAddToPlaylist}
            aria-label={`Add ${track.title} to playlist`}
            title="Add to playlist"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#8C8CA3] transition-colors hover:bg-[#252536] hover:text-white"
          >
            <Plus className="h-4 w-4" />
          </button>
        )}

        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete ${track.title}`}
            title="Remove from local library"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#8C8CA3] transition-colors hover:bg-red-500/15 hover:text-red-300"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}

        <span className="ml-1 w-10 text-right font-mono text-xs tabular-nums">
          {track.metadata?.isLive || track.sourceProvider === 'radio' ? (
            <span className="text-[#22D3EE]">LIVE</span>
          ) : (
            <span className="text-[#7E7E96]">{formatDuration(track.duration)}</span>
          )}
        </span>
      </div>
    </div>
  );
}
