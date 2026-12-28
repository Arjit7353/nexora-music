import {
  CheckCircle2,
  Download,
  Heart,
  Loader2,
  Maximize2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Sliders,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Track } from '../types/music';
import { formatDuration } from '../utils/audioLogic';
import { canDownloadTrackOffline } from '../utils/offlineDownloads';
import { Artwork } from './Artwork';

interface MiniPlayerProps {
  track: Track | null;
  isPlaying: boolean;
  isBuffering?: boolean;
  isOffline?: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  isFavorite: boolean;
  downloadStatus?: 'idle' | 'downloading' | 'downloaded';
  onDownload?: () => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onVolume: (vol: number) => void;
  onToggleMute: () => void;
  onToggleFavorite: () => void;
  onExpand: () => void;
}

export function MiniPlayer({
  track,
  isPlaying,
  isBuffering = false,
  isOffline = false,
  currentTime,
  duration,
  volume,
  isMuted,
  isFavorite,
  downloadStatus = 'idle',
  onDownload,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolume,
  onToggleMute,
  onToggleFavorite,
  onExpand,
}: MiniPlayerProps) {
  if (!track) return null;

  const isLive = Boolean(track.metadata?.isLive || track.sourceProvider === 'radio');
  const showDownload = Boolean(onDownload && canDownloadTrackOffline(track));
  const progress = isLive
    ? isPlaying
      ? 100
      : 0
    : duration > 0
    ? Math.min(100, (currentTime / duration) * 100)
    : 0;

  return (
    <div
      data-testid="mini-player"
      className="liquid-glass relative z-30 mx-2 mb-2 overflow-hidden rounded-2xl sm:mx-4 sm:mb-2.5"
    >
      {/* Subtle dynamic artwork aura glow */}
      {track.artworkUrl && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-[0.14] blur-2xl"
          style={{ backgroundImage: `url(${track.artworkUrl})` }}
        />
      )}
      {/* Interactive hairline top progress / buffering indicator */}
      <div
        role={!isLive && duration > 0 ? 'slider' : undefined}
        aria-label={!isLive && duration > 0 ? 'Seek track progress' : undefined}
        aria-valuemin={0}
        aria-valuemax={duration || 100}
        aria-valuenow={Math.round(currentTime)}
        onClick={(e) => {
          if (isLive || duration <= 0) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          onSeek(ratio * duration);
        }}
        className={`group h-[3px] w-full overflow-hidden bg-[#222232] transition-all ${
          !isLive && duration > 0 ? 'cursor-pointer hover:h-[5px]' : ''
        }`}
      >
        <div
          className={`h-full bg-gradient-to-r from-[#8B5CF6] to-[#22D3EE] transition-[width] duration-150 ${
            isBuffering || (isLive && isPlaying) ? 'animate-pulse' : ''
          }`}
          style={{ width: isBuffering ? '100%' : `${progress}%` }}
        />
      </div>

      <div className="mx-auto flex h-[64px] items-center justify-between gap-4 px-3 sm:h-[76px] sm:px-6">
        {/* Track Info */}
        <div className="flex min-w-0 flex-1 items-center gap-3 md:w-[320px] md:flex-none">
          <button
            type="button"
            onClick={onExpand}
            aria-label="Open full-screen player"
            className="shrink-0 rounded-lg focus-visible:ring-2 focus-visible:ring-[#8B5CF6]"
          >
            <Artwork
              src={track.artworkUrl}
              alt={track.title}
              className="h-10 w-10 sm:h-12 sm:w-12"
            />
          </button>
          <button
            type="button"
            onClick={onExpand}
            className="min-w-0 flex-1 text-left"
          >
            <div className="flex items-center gap-2 truncate text-sm font-medium text-[#F4F4F7]">
              <span className="truncate">{track.title}</span>
              {isPlaying && (
                <span className="inline-flex h-3 shrink-0 items-end gap-[2px]" aria-hidden="true">
                  <span className="h-2 w-[2px] rounded-full bg-[#8B5CF6] animate-nexora-eq-1" />
                  <span className="h-3 w-[2px] rounded-full bg-[#38BDF8] animate-nexora-eq-2" />
                  <span className="h-1.5 w-[2px] rounded-full bg-[#A855F7] animate-nexora-eq-3" />
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 truncate text-xs text-[#9A9AB0]">
              <span className="truncate">{track.artist}</span>
              {isOffline && (
                <span className="shrink-0 text-[10px] font-medium text-[#22D3EE]">· Offline</span>
              )}
            </div>
          </button>
          <button
            type="button"
            onClick={onToggleFavorite}
            aria-label={isFavorite ? 'Remove current track from favorites' : 'Save current track to favorites'}
            className={`hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-[#232333] sm:flex ${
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
              aria-label="Download current track for offline playback"
              title={
                downloadStatus === 'downloaded'
                  ? 'Saved offline'
                  : downloadStatus === 'downloading'
                  ? 'Downloading…'
                  : 'Download offline'
              }
              className={`hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-[#232333] sm:flex ${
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
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        {/* Center Controls + Seek (Desktop) */}
        <div className="flex flex-col items-center gap-1 md:flex-1 md:max-w-[520px]">
          <div className="flex items-center gap-1.5 sm:gap-3">
            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous track"
              className="hidden h-9 w-9 items-center justify-center rounded-full text-[#C7C7D6] transition-colors hover:bg-[#222230] hover:text-white sm:flex"
            >
              <SkipBack className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause playback' : 'Start playback'}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F4F4F7] text-[#0E0E13] transition-transform hover:scale-105 active:scale-95"
            >
              {isBuffering ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#0E0E13]" />
              ) : isPlaying ? (
                <Pause className="h-4 w-4 fill-[#0E0E13]" />
              ) : (
                <Play className="h-4 w-4 fill-[#0E0E13] translate-x-[1px]" />
              )}
            </button>
            <button
              type="button"
              onClick={onNext}
              aria-label="Next track"
              className="flex h-9 w-9 items-center justify-center rounded-full text-[#C7C7D6] transition-colors hover:bg-[#222230] hover:text-white"
            >
              <SkipForward className="h-4 w-4" />
            </button>
          </div>

          {isLive ? (
            <div className="hidden items-center gap-2 text-[11px] font-medium text-[#22D3EE] md:flex">
              <span
                className={`h-1.5 w-1.5 rounded-full bg-[#22D3EE] ${
                  isPlaying ? 'animate-pulse' : 'opacity-40'
                }`}
              />
              <span>{isPlaying ? 'LIVE FM BROADCAST' : 'LIVE FM PAUSED'}</span>
            </div>
          ) : (
            <div className="hidden w-full items-center gap-2.5 md:flex">
              <span className="w-9 text-right font-mono text-[11px] text-[#7E7E96] tabular-nums">
                {formatDuration(currentTime)}
              </span>
              <input
                type="range"
                aria-label="Seek playback position"
                min={0}
                max={duration || 1}
                step={0.1}
                value={Math.min(currentTime, duration || 1)}
                onChange={(e) => onSeek(Number(e.target.value))}
                className="nexora-range h-1 flex-1"
              />
              <span className="w-9 font-mono text-[11px] text-[#7E7E96] tabular-nums">
                {formatDuration(duration)}
              </span>
            </div>
          )}
        </div>

        {/* Right Controls */}
        <div className="hidden items-center justify-end gap-2 md:flex md:max-w-[260px] md:flex-1">
          <button
            type="button"
            onClick={onExpand}
            aria-label="Open equalizer and player details"
            title="Equalizer, Lyrics & Queue"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#8C8CA3] transition-colors hover:bg-[#222230] hover:text-white"
          >
            <Sliders className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted || volume === 0 ? 'Unmute audio' : 'Mute audio'}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#8C8CA3] transition-colors hover:bg-[#222230] hover:text-white"
          >
            {isMuted || volume === 0 ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>
          <input
            type="range"
            aria-label="Volume"
            min={0}
            max={1}
            step={0.01}
            value={isMuted ? 0 : volume}
            onChange={(e) => onVolume(Number(e.target.value))}
            className="nexora-range w-24"
          />
          <button
            type="button"
            onClick={onExpand}
            aria-label="Expand player"
            title="Full-screen player"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#8C8CA3] transition-colors hover:bg-[#222230] hover:text-white"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
