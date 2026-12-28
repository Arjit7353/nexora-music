import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  FileText,
  Heart,
  ListMusic,
  Loader2,
  Pause,
  Play,
  Radio,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Trash2,
} from 'lucide-react';
import type { EqualizerPresetId, RepeatMode, Track } from '../types/music';
import { formatDuration } from '../utils/audioLogic';
import { canDownloadTrackOffline } from '../utils/offlineDownloads';
import { Artwork } from './Artwork';
import { EqualizerPanel } from './EqualizerPanel';

interface LyricsPayload {
  found: boolean;
  source?: string;
  plainLyrics?: string;
  syncedLyrics?: string;
}

function stripLrcTimestamps(synced: string): string {
  return synced
    .split('\n')
    .map((line) => line.replace(/^\s*\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]\s*/g, '').trim())
    .filter(Boolean)
    .join('\n');
}

interface FullScreenPlayerProps {
  open: boolean;
  onClose: () => void;
  track: Track | null;
  queue: Track[];
  currentIndex: number;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  shuffle: boolean;
  repeatMode: RepeatMode;
  playbackSpeed: number;
  isFavorite: boolean;
  downloadStatus?: 'idle' | 'downloading' | 'downloaded';
  onDownload?: () => void;
  eqEnabled: boolean;
  eqPreset: EqualizerPresetId;
  eqBands: number[];
  activeEqStatus: 'active' | 'bypassed-source' | 'off';
  sleepSecondsLeft: number | null;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onToggleShuffle: () => void;
  onToggleRepeat: () => void;
  onToggleFavorite: () => void;
  onSpeedChange: (speed: number) => void;
  onSleepTimer: (minutes: number | null) => void;
  onPlayQueueItem: (track: Track) => void;
  onRemoveQueueItem: (index: number) => void;
  onClearQueue: () => void;
  onToggleEq: (enabled: boolean) => void;
  onSelectEqPreset: (preset: EqualizerPresetId) => void;
  onChangeEqBand: (index: number, gain: number) => void;
}

type DrawerTab = 'queue' | 'eq' | 'lyrics';

export function FullScreenPlayer({
  open,
  onClose,
  track,
  queue,
  currentIndex,
  isPlaying,
  currentTime,
  duration,
  shuffle,
  repeatMode,
  playbackSpeed,
  isFavorite,
  downloadStatus = 'idle',
  onDownload,
  eqEnabled,
  eqPreset,
  eqBands,
  activeEqStatus,
  sleepSecondsLeft,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onToggleShuffle,
  onToggleRepeat,
  onToggleFavorite,
  onSpeedChange,
  onSleepTimer,
  onPlayQueueItem,
  onRemoveQueueItem,
  onClearQueue,
  onToggleEq,
  onSelectEqPreset,
  onChangeEqBand,
}: FullScreenPlayerProps) {
  const [tab, setTab] = useState<DrawerTab>('queue');
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [lyricsText, setLyricsText] = useState<string | null>(null);
  const [lyricsSource, setLyricsSource] = useState<string | null>(null);
  const [lyricsLoadedKey, setLyricsLoadedKey] = useState<string>('');

  const isLive = Boolean(track?.metadata?.isLive || track?.sourceProvider === 'radio');

  useEffect(() => {
    if (!open || !track || tab !== 'lyrics') return;
    if (isLive) {
      setLyricsText(null);
      setLyricsSource(null);
      setLyricsLoading(false);
      return;
    }
    if (track.metadata?.lyrics && track.metadata.lyricsLicensed) {
      setLyricsText(track.metadata.lyrics);
      setLyricsSource('Embedded / licensed metadata');
      setLyricsLoading(false);
      return;
    }
    const key = `${track.id}::${track.artist}::${track.title}`;
    if (lyricsLoadedKey === key) return;

    let active = true;
    setLyricsLoading(true);
    setLyricsText(null);
    setLyricsSource(null);
    const params = new URLSearchParams({
      artist: track.artist || '',
      title: track.title || '',
    });
    fetch(`/api/lyrics?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : { found: false }))
      .then((data: LyricsPayload) => {
        if (!active) return;
        const resolved = data.plainLyrics?.trim()
          ? data.plainLyrics.trim()
          : data.syncedLyrics?.trim()
            ? stripLrcTimestamps(data.syncedLyrics)
            : null;
        setLyricsText(resolved);
        setLyricsSource(resolved ? data.source || 'LRCLIB' : null);
        setLyricsLoadedKey(key);
      })
      .catch(() => {
        if (active) {
          setLyricsText(null);
          setLyricsLoadedKey(key);
        }
      })
      .finally(() => {
        if (active) setLyricsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isLive, lyricsLoadedKey, open, tab, track]);

  if (!open || !track) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Now Playing"
      className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-[#0D0D12]"
    >
      {/* Subtle atmospheric backdrop */}
      <div
        className="pointer-events-none fixed inset-0 bg-cover bg-center opacity-15 blur-3xl"
        style={{ backgroundImage: track.artworkUrl ? `url(${track.artworkUrl})` : undefined }}
      />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#0E0E13]/80 via-[#0E0E13]/92 to-[#0E0E13]" />

      {/* Top Bar */}
      <div className="relative z-10 flex items-center justify-between border-b border-[#232333] px-5 py-4 sm:px-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Minimize player"
          className="flex h-10 w-10 items-center justify-center rounded-lg text-[#C7C7D6] transition-colors hover:bg-[#1E1E2C] hover:text-white"
        >
          <ChevronDown className="h-5 w-5" />
        </button>

        <div className="text-center">
          <div className="text-xs text-[#9A9AB0]">Now playing</div>
          <div className="max-w-[200px] truncate text-sm font-medium text-[#F4F4F7] sm:max-w-xs">
            {track.album}
          </div>
        </div>

        <div className="flex items-center gap-1">
          {onDownload && canDownloadTrackOffline(track) && (
            <button
              type="button"
              disabled={downloadStatus === 'downloading'}
              onClick={onDownload}
              aria-label={
                downloadStatus === 'downloaded'
                  ? 'Saved offline'
                  : downloadStatus === 'downloading'
                  ? 'Downloading track'
                  : 'Download track for offline listening'
              }
              title={
                downloadStatus === 'downloaded'
                  ? 'Saved offline'
                  : downloadStatus === 'downloading'
                  ? 'Downloading…'
                  : 'Download offline'
              }
              className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors hover:bg-[#1E1E2C] ${
                downloadStatus === 'downloaded'
                  ? 'text-[#22D3EE]'
                  : downloadStatus === 'downloading'
                  ? 'text-[#C4B5FD]'
                  : 'text-[#C7C7D6]'
              }`}
            >
              {downloadStatus === 'downloaded' ? (
                <CheckCircle2 className="h-5 w-5" />
              ) : downloadStatus === 'downloading' ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Download className="h-5 w-5" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onToggleFavorite}
            aria-label={isFavorite ? 'Remove from favorites' : 'Save to favorites'}
            className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors hover:bg-[#1E1E2C] ${
              isFavorite ? 'text-[#22D3EE]' : 'text-[#C7C7D6]'
            }`}
          >
            <Heart className={`h-5 w-5 ${isFavorite ? 'fill-[#22D3EE]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Main Split Content */}
      <div className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 gap-8 px-5 py-8 lg:grid-cols-12 lg:items-start lg:px-8">
        {/* Left: Artwork & Transport */}
        <div className="flex flex-col items-center lg:col-span-5">
          <Artwork
            src={track.artworkUrl}
            alt={track.title}
            rounded="rounded-2xl"
            className="aspect-square w-full max-w-[360px] shadow-2xl shadow-black/50"
          />

          <div className="mt-6 w-full max-w-[360px] text-center lg:text-left">
            <h2 className="text-2xl font-semibold text-[#F4F4F7]">{track.title}</h2>
            <p className="mt-1 text-sm text-[#9A9AB0]">
              {track.artist} · {track.sourceProvider === 'local' ? 'Local Audio' : track.sourceProvider}
            </p>
            <p className="mt-1 text-xs text-[#6E6E85]">{track.licenseType}</p>
          </div>

          {/* Progress / Live Broadcast Indicator */}
          <div className="mt-6 w-full max-w-[360px]">
            {isLive ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-[#22D3EE]/35 bg-[#0D2129]/80 px-4 py-2.5 text-xs font-medium tracking-wide text-[#22D3EE]">
                <Radio className="h-4 w-4 animate-pulse" />
                <span>LIVE FM BROADCAST</span>
              </div>
            ) : (
              <>
                <input
                  type="range"
                  aria-label="Playback progress"
                  min={0}
                  max={duration || 1}
                  step={0.1}
                  value={Math.min(currentTime, duration || 1)}
                  onChange={(e) => onSeek(Number(e.target.value))}
                  className="nexora-range w-full"
                />
                <div className="mt-1.5 flex justify-between font-mono text-xs text-[#8C8CA3] tabular-nums">
                  <span>{formatDuration(currentTime)}</span>
                  <span>{formatDuration(duration)}</span>
                </div>
              </>
            )}
          </div>

          {/* Primary Transport Controls */}
          <div className="mt-5 flex items-center gap-5">
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-label="Toggle shuffle"
              aria-pressed={shuffle}
              className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-[#1E1E2C] ${
                shuffle ? 'text-[#22D3EE]' : 'text-[#9A9AB0]'
              }`}
            >
              <Shuffle className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous track"
              className="flex h-11 w-11 items-center justify-center rounded-full text-[#F4F4F7] transition-colors hover:bg-[#1E1E2C]"
            >
              <SkipBack className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="flex h-14 w-14 items-center justify-center rounded-full bg-[#8B5CF6] text-white transition-transform hover:scale-105 hover:bg-[#7C3AED] active:scale-95"
            >
              {isPlaying ? (
                <Pause className="h-6 w-6 fill-white" />
              ) : (
                <Play className="h-6 w-6 fill-white translate-x-[1px]" />
              )}
            </button>

            <button
              type="button"
              onClick={onNext}
              aria-label="Next track"
              className="flex h-11 w-11 items-center justify-center rounded-full text-[#F4F4F7] transition-colors hover:bg-[#1E1E2C]"
            >
              <SkipForward className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={onToggleRepeat}
              aria-label={`Repeat mode: ${repeatMode}`}
              className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-[#1E1E2C] ${
                repeatMode !== 'off' ? 'text-[#22D3EE]' : 'text-[#9A9AB0]'
              }`}
            >
              {repeatMode === 'one' ? (
                <Repeat1 className="h-4 w-4" />
              ) : (
                <Repeat className="h-4 w-4" />
              )}
            </button>
          </div>

          {/* Speed & Sleep Timer */}
          <div className="mt-6 flex w-full max-w-[360px] flex-wrap items-center justify-between gap-3 border-t border-[#232333] pt-4 text-xs text-[#9A9AB0]">
            {isLive ? (
              <span className="text-xs text-[#7E7E96]">Real-time stream · speed locked at 1x</span>
            ) : (
              <label className="flex items-center gap-2">
                <span>Speed</span>
                <select
                  aria-label="Playback speed"
                  value={playbackSpeed}
                  onChange={(e) => onSpeedChange(Number(e.target.value))}
                  className="rounded-lg border border-[#2C2C3E] bg-[#181823] px-2.5 py-1.5 font-mono text-xs text-[#F4F4F7] tabular-nums"
                >
                  {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((s) => (
                    <option key={s} value={s}>
                      {s}x
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="flex items-center gap-2">
              <Clock className="h-3.5 w-3.5 text-[#22D3EE]" />
              <select
                aria-label="Sleep timer"
                value={sleepSecondsLeft ? 'active' : 'off'}
                onChange={(e) => {
                  const val = e.target.value;
                  onSleepTimer(val === 'off' ? null : Number(val));
                }}
                className="rounded-lg border border-[#2C2C3E] bg-[#181823] px-2.5 py-1.5 text-xs text-[#F4F4F7]"
              >
                <option value="off">Sleep off</option>
                {sleepSecondsLeft && (
                  <option value="active">
                    {formatDuration(sleepSecondsLeft)} left
                  </option>
                )}
                <option value="15">15 min</option>
                <option value="30">30 min</option>
                <option value="60">60 min</option>
              </select>
            </label>
          </div>
        </div>

        {/* Right: Tabbed Queue / EQ / Lyrics */}
        <div className="lg:col-span-7">
          <div className="flex items-center gap-1 border-b border-[#242434] pb-3" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'queue'}
              onClick={() => setTab('queue')}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                tab === 'queue'
                  ? 'bg-[#201D31] text-white'
                  : 'text-[#9A9AB0] hover:bg-[#191924] hover:text-white'
              }`}
            >
              <ListMusic className="h-4 w-4" />
              Queue ({queue.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'eq'}
              onClick={() => setTab('eq')}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                tab === 'eq'
                  ? 'bg-[#201D31] text-white'
                  : 'text-[#9A9AB0] hover:bg-[#191924] hover:text-white'
              }`}
            >
              <Sliders className="h-4 w-4" />
              Equalizer
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'lyrics'}
              onClick={() => setTab('lyrics')}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                tab === 'lyrics'
                  ? 'bg-[#201D31] text-white'
                  : 'text-[#9A9AB0] hover:bg-[#191924] hover:text-white'
              }`}
            >
              <FileText className="h-4 w-4" />
              Lyrics
            </button>
          </div>

          <div className="mt-5">
            {tab === 'queue' && (
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-sm font-medium text-[#C7C7D6]">Up next</span>
                  {queue.length > 0 && (
                    <button
                      type="button"
                      onClick={onClearQueue}
                      className="text-xs text-[#9A9AB0] hover:text-white"
                    >
                      Clear queue
                    </button>
                  )}
                </div>
                <div className="max-h-[420px] space-y-1 overflow-y-auto pr-1">
                  {queue.map((item, idx) => (
                    <div
                      key={`${item.id}-${idx}`}
                      className={`flex items-center gap-3 rounded-xl px-3 py-2 transition-colors ${
                        idx === currentIndex ? 'bg-[#1F1B30]' : 'hover:bg-[#181823]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onPlayQueueItem(item)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <Artwork src={item.artworkUrl} alt={item.title} className="h-10 w-10" />
                        <div className="min-w-0 flex-1">
                          <div className={`truncate text-sm font-medium ${idx === currentIndex ? 'text-[#C4B5FD]' : 'text-[#F4F4F7]'}`}>
                            {item.title}
                          </div>
                          <div className="truncate text-xs text-[#9A9AB0]">{item.artist}</div>
                        </div>
                      </button>
                      <span className="font-mono text-xs text-[#7E7E96] tabular-nums">
                        {formatDuration(item.duration)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveQueueItem(idx)}
                        aria-label={`Remove ${item.title} from queue`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[#7E7E96] hover:bg-red-500/15 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'eq' && (
              <EqualizerPanel
                enabled={eqEnabled}
                preset={eqPreset}
                bands={eqBands}
                activeStatus={activeEqStatus}
                onToggleEnabled={onToggleEq}
                onSelectPreset={onSelectEqPreset}
                onChangeBand={onChangeEqBand}
              />
            )}

            {tab === 'lyrics' && (
              <div className="max-h-[420px] overflow-y-auto rounded-xl border border-[#242434] bg-[#14141C] p-6">
                {isLive ? (
                  <div className="space-y-2 text-sm text-[#9A9AB0]">
                    <p className="font-medium text-[#F4F4F7]">Live FM broadcast</p>
                    <p>Synced lyrics are not available for continuous live radio streams.</p>
                  </div>
                ) : lyricsLoading ? (
                  <div className="flex items-center gap-2.5 text-sm text-[#9A9AB0]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#22D3EE]" />
                    Searching community lyrics via LRCLIB…
                  </div>
                ) : lyricsText ? (
                  <div className="space-y-4">
                    <div className="text-[11px] font-medium text-[#22D3EE]">
                      Source: {lyricsSource || 'LRCLIB'}
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-sm leading-7 text-[#E4E4EC]">
                      {lyricsText}
                    </pre>
                  </div>
                ) : (
                  <div className="space-y-2 text-sm text-[#9A9AB0]">
                    <p className="font-medium text-[#F4F4F7]">No lyrics found for this track</p>
                    <p>
                      NEXORA checks embedded licensed tags and the open LRCLIB lyrics directory without scraping restricted sites.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
