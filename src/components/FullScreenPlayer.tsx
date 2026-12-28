import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  FileText,
  Headphones,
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
  Sparkles,
  Trash2,
  Video,
  Waves,
} from 'lucide-react';
import type { AmbientSoundMode, DspVibeMode } from '../hooks/useAudioEngine';
import type { EqualizerPresetId, RepeatMode, Track } from '../types/music';
import { formatDuration } from '../utils/audioLogic';
import { getActiveLyricIndex, parseLrcLyrics, type LyricLine } from '../utils/lyricsParser';
import { canDownloadTrackOffline } from '../utils/offlineDownloads';
import { Artwork } from './Artwork';
import { AudioVisualizer, type VisualizerMode } from './AudioVisualizer';
import { EqualizerPanel } from './EqualizerPanel';
import { TiltCard } from './TiltCard';

interface LyricsPayload {
  found: boolean;
  source?: string;
  plainLyrics?: string;
  syncedLyrics?: string;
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
  downloadPercent?: number;
  onDownload?: () => void;
  eqEnabled: boolean;
  eqPreset: EqualizerPresetId;
  eqBands: number[];
  activeEqStatus: 'active' | 'bypassed-source' | 'off';
  sleepSecondsLeft: number | null;
  sleepOnTrackEnd?: boolean;
  dspMode?: DspVibeMode;
  ambientMode?: AmbientSoundMode;
  autoPlayEnabled?: boolean;
  getFrequencyData?: (target: Uint8Array<ArrayBuffer>) => boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onToggleShuffle: () => void;
  onToggleRepeat: () => void;
  onToggleFavorite: () => void;
  onSpeedChange: (speed: number) => void;
  onSleepTimer: (minutes: number | null) => void;
  onSleepOnTrackEnd?: (enabled: boolean) => void;
  onDspModeChange?: (mode: DspVibeMode) => void;
  onAmbientModeChange?: (mode: AmbientSoundMode) => void;
  onToggleAutoPlay?: (enabled: boolean) => void;
  onStartRadio?: (track: Track) => void;
  onSwitchToVideo?: (track: Track) => void;
  onPlayQueueItem: (track: Track) => void;
  onMoveQueueItem?: (fromIndex: number, toIndex: number) => void;
  onRemoveQueueItem: (index: number) => void;
  onClearQueue: () => void;
  onToggleEq: (enabled: boolean) => void;
  onSelectEqPreset: (preset: EqualizerPresetId) => void;
  onChangeEqBand: (index: number, gain: number) => void;
}

type DrawerTab = 'queue' | 'eq' | 'lyrics';

const DSP_MODES: Array<{ id: DspVibeMode; label: string }> = [
  { id: 'normal', label: 'Studio' },
  { id: 'slowed-reverb', label: 'Slowed + Reverb' },
  { id: 'nightcore', label: 'Nightcore' },
  { id: 'bass-warmth', label: 'Bass Warmth' },
  { id: 'spatial', label: 'Spatial 3D' },
];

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
  downloadPercent,
  onDownload,
  eqEnabled,
  eqPreset,
  eqBands,
  activeEqStatus,
  sleepSecondsLeft,
  sleepOnTrackEnd = false,
  dspMode = 'normal',
  ambientMode = 'off',
  autoPlayEnabled = true,
  getFrequencyData,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onToggleShuffle,
  onToggleRepeat,
  onToggleFavorite,
  onSpeedChange,
  onSleepTimer,
  onSleepOnTrackEnd,
  onDspModeChange,
  onAmbientModeChange,
  onToggleAutoPlay,
  onStartRadio,
  onSwitchToVideo,
  onPlayQueueItem,
  onMoveQueueItem,
  onRemoveQueueItem,
  onClearQueue,
  onToggleEq,
  onSelectEqPreset,
  onChangeEqBand,
}: FullScreenPlayerProps) {
  const [tab, setTab] = useState<DrawerTab>('queue');
  const [vizMode, setVizMode] = useState<VisualizerMode>('bars');
  const [showViz, setShowViz] = useState(true);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [lyricsText, setLyricsText] = useState<string | null>(null);
  const [syncedLines, setSyncedLines] = useState<LyricLine[]>([]);
  const [lyricsSource, setLyricsSource] = useState<string | null>(null);
  const [lyricsLoadedKey, setLyricsLoadedKey] = useState<string>('');
  const activeLyricRef = useRef<HTMLButtonElement | null>(null);

  const isLive = Boolean(track?.metadata?.isLive || track?.sourceProvider === 'radio');

  useEffect(() => {
    if (!open || !track || tab !== 'lyrics') return;
    if (isLive) {
      setLyricsText(null);
      setSyncedLines([]);
      setLyricsSource(null);
      setLyricsLoading(false);
      return;
    }
    if (track.metadata?.lyrics && track.metadata.lyricsLicensed) {
      const parsed = parseLrcLyrics(track.metadata.lyrics);
      setSyncedLines(parsed);
      setLyricsText(parsed.length === 0 ? track.metadata.lyrics : null);
      setLyricsSource('Embedded / licensed metadata');
      setLyricsLoading(false);
      return;
    }
    const key = `${track.id}::${track.artist}::${track.title}`;
    if (lyricsLoadedKey === key) return;

    let active = true;
    setLyricsLoading(true);
    setLyricsText(null);
    setSyncedLines([]);
    setLyricsSource(null);
    const params = new URLSearchParams({
      artist: track.artist || '',
      title: track.title || '',
    });
    fetch(`/api/lyrics?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : { found: false }))
      .then((data: LyricsPayload) => {
        if (!active) return;
        const parsed = data.syncedLyrics?.trim() ? parseLrcLyrics(data.syncedLyrics) : [];
        if (parsed.length > 0) {
          setSyncedLines(parsed);
          setLyricsText(null);
          setLyricsSource(`${data.source || 'LRCLIB'} · Synced Karaoke`);
        } else {
          const plain = data.plainLyrics?.trim() || null;
          setSyncedLines([]);
          setLyricsText(plain);
          setLyricsSource(plain ? data.source || 'LRCLIB' : null);
        }
        setLyricsLoadedKey(key);
      })
      .catch(() => {
        if (active) {
          setLyricsText(null);
          setSyncedLines([]);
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

  const activeLyricIndex = useMemo(
    () => (syncedLines.length > 0 ? getActiveLyricIndex(syncedLines, currentTime) : -1),
    [currentTime, syncedLines]
  );

  useEffect(() => {
    if (tab === 'lyrics' && activeLyricIndex >= 0 && activeLyricRef.current) {
      activeLyricRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeLyricIndex, tab]);

  if (!open || !track) return null;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Now Playing"
      initial={{ opacity: 0, y: 24, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-[#0D0D12] lg:overflow-hidden"
    >
      {/* Dynamic Atmospheric Backdrop */}
      <div
        className="pointer-events-none fixed inset-0 bg-cover bg-center opacity-20 blur-3xl transition-all duration-700"
        style={{ backgroundImage: track.artworkUrl ? `url(${track.artworkUrl})` : undefined }}
      />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#0E0E13]/75 via-[#0E0E13]/90 to-[#0E0E13]" />

      {/* Sticky Top Bar */}
      <div className="sticky top-0 z-20 flex shrink-0 items-center justify-between border-b border-[#232333] bg-[#0D0D12]/80 px-4 py-3 backdrop-blur-md sm:px-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Minimize player"
          className="flex h-10 w-10 items-center justify-center rounded-lg text-[#C7C7D6] transition-colors hover:bg-[#1E1E2C] hover:text-white"
        >
          <ChevronDown className="h-5 w-5" />
        </button>

        {onSwitchToVideo && !isLive ? (
          <div className="inline-flex items-center rounded-xl border border-[#2B2B40] bg-[#12121A] p-0.5 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#8B5CF6] px-3 py-1.5 font-semibold text-white">
              <Headphones className="h-3.5 w-3.5" />
              <span>Song</span>
            </span>
            <button
              type="button"
              onClick={() => onSwitchToVideo(track)}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium text-[#C7C7D6] transition-colors hover:bg-[#1E1E2E] hover:text-white"
            >
              <Video className="h-3.5 w-3.5 text-[#22D3EE]" />
              <span>Video</span>
            </button>
          </div>
        ) : (
          <div className="text-center">
            <div className="text-[11px] font-medium uppercase tracking-wider text-[#22D3EE]">
              Now Playing
            </div>
            <div className="max-w-[200px] truncate text-sm font-medium text-[#F4F4F7] sm:max-w-xs">
              {track.album}
            </div>
          </div>
        )}

        <div className="flex items-center gap-1">
          {onStartRadio && !isLive && (
            <button
              type="button"
              onClick={() => onStartRadio(track)}
              title="Start Song Radio"
              aria-label="Start Song Radio"
              className="hidden h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-[#C7C7D6] transition-colors hover:bg-[#1E1E2C] hover:text-[#22D3EE] sm:flex"
            >
              <Sparkles className="h-4 w-4 text-[#22D3EE]" />
              <span>Song Radio</span>
            </button>
          )}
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
                <span className="flex items-center gap-1 text-[10px] font-semibold">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {typeof downloadPercent === 'number' && downloadPercent >= 0 ? `${downloadPercent}%` : ''}
                </span>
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
      <div className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 gap-6 px-4 py-4 sm:px-8 lg:min-h-0 lg:grid-cols-12 lg:gap-8 lg:py-5">
        {/* Left: Artwork, Live Visualizer & Transport */}
        <div className="flex flex-col items-center lg:col-span-5 lg:justify-center">
          <div className="relative w-full max-w-[230px] sm:max-w-[260px] xl:max-w-[300px]">
            <TiltCard maxTilt={9} floating gyro className="rounded-2xl">
              <Artwork
                src={track.artworkUrl}
                alt={track.title}
                rounded="rounded-2xl"
                className={`aspect-square w-full shadow-2xl shadow-black/60 transition-transform duration-500 ${
                  isPlaying ? 'scale-[1.01]' : 'scale-[0.98] opacity-90'
                }`}
              />
            </TiltCard>
            {showViz && getFrequencyData && (
              <div className="liquid-glass mt-2 rounded-xl px-2.5 py-1.5">
                <div className="mb-0.5 flex items-center justify-between text-[10px] text-[#8C8CA3]">
                  <span className="flex items-center gap-1 font-medium text-[#38BDF8]">
                    <Waves className="h-3 w-3" />
                    SPECTRUM
                  </span>
                  <div className="flex gap-1">
                    {(['bars', '3d', 'wave', 'orb'] as VisualizerMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setVizMode(m)}
                        className={`rounded px-1.5 py-0.5 uppercase transition-colors ${
                          vizMode === m ? 'bg-[#8B5CF6] text-white' : 'hover:text-white'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
                <AudioVisualizer
                  isPlaying={isPlaying}
                  mode={vizMode}
                  getFrequencyData={getFrequencyData}
                  className="h-9"
                />
              </div>
            )}
          </div>

          <div className="mt-3 w-full max-w-[320px] text-center lg:text-left">
            <h2 className="truncate text-lg font-semibold text-[#F4F4F7] sm:text-xl">{track.title}</h2>
            <p className="mt-0.5 truncate text-xs text-[#9A9AB0] sm:text-sm">
              {track.artist} · {track.sourceProvider === 'local' ? 'Local Audio' : track.sourceProvider}
            </p>
          </div>

          {/* Progress / Live Broadcast Indicator */}
          <div className="mt-3 w-full max-w-[320px]">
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
          <div className="mt-3 flex items-center gap-4">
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
              className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[#8B5CF6] to-[#6366F1] text-white shadow-lg shadow-[#8B5CF6]/30 transition-transform hover:scale-105 active:scale-95"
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

          {/* One-Tap DSP Vibe Modes */}
          {onDspModeChange && (
            <div className="mt-3 w-full max-w-[320px]">
              <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[#7E7E96]">
                <span>Sound Vibe Mode</span>
                <button
                  type="button"
                  onClick={() => setShowViz((v) => !v)}
                  className="text-[#22D3EE] hover:underline"
                >
                  {showViz ? 'Hide Spectrum' : 'Show Spectrum'}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {DSP_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onDspModeChange(m.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-all ${
                      dspMode === m.id
                        ? 'bg-[#22D3EE] text-[#0E0E13] shadow-sm shadow-[#22D3EE]/30'
                        : 'border border-[#262638] bg-[#161622] text-[#B5B5CA] hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              {onAmbientModeChange && (
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#7E7E96]">
                    Ambience
                  </span>
                  <div className="flex gap-1">
                    {(['off', 'rain', 'vinyl'] as AmbientSoundMode[]).map((amb) => (
                      <button
                        key={amb}
                        type="button"
                        onClick={() => onAmbientModeChange(amb)}
                        className={`rounded-md px-2 py-0.5 text-[10px] font-medium capitalize transition-colors ${
                          ambientMode === amb
                            ? 'bg-[#8B5CF6] text-white'
                            : 'border border-[#262638] bg-[#161622] text-[#9A9AB0] hover:text-white'
                        }`}
                      >
                        {amb === 'off' ? 'Off' : amb === 'rain' ? 'Rain' : 'Vinyl'}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Speed & Sleep Timer */}
          <div className="mt-3 flex w-full max-w-[320px] flex-wrap items-center justify-between gap-2 border-t border-[#232333] pt-3 text-xs text-[#9A9AB0]">
            {isLive ? (
              <span className="text-xs text-[#7E7E96]">Real-time stream · 1x</span>
            ) : (
              <label className="flex items-center gap-2">
                <span>Speed</span>
                <select
                  aria-label="Playback speed"
                  value={playbackSpeed}
                  onChange={(e) => onSpeedChange(Number(e.target.value))}
                  className="rounded-lg border border-[#2C2C3E] bg-[#181823] px-2.5 py-1.5 font-mono text-xs text-[#F4F4F7] tabular-nums"
                >
                  {[0.5, 0.75, 0.84, 1, 1.18, 1.25, 1.5, 1.75, 2].map((s) => (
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
                value={sleepOnTrackEnd ? 'track-end' : sleepSecondsLeft ? 'active' : 'off'}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'track-end') {
                    onSleepOnTrackEnd?.(true);
                  } else if (val === 'off') {
                    onSleepTimer(null);
                  } else {
                    onSleepTimer(Number(val));
                  }
                }}
                className="rounded-lg border border-[#2C2C3E] bg-[#181823] px-2.5 py-1.5 text-xs text-[#F4F4F7]"
              >
                <option value="off">Sleep off</option>
                {sleepSecondsLeft && (
                  <option value="active">{formatDuration(sleepSecondsLeft)} left</option>
                )}
                {!isLive && onSleepOnTrackEnd && (
                  <option value="track-end">End of track</option>
                )}
                <option value="15">15 min</option>
                <option value="30">30 min</option>
                <option value="60">60 min</option>
              </select>
            </label>
          </div>
        </div>

        {/* Right: Tabbed Queue / EQ / Synced Lyrics */}
        <div className="flex min-h-0 flex-col lg:col-span-7">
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
              Equalizer & FX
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
              Live Lyrics
            </button>
          </div>

          <div className="mt-5">
            {tab === 'queue' && (
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-[#C7C7D6]">Up next</span>
                  <div className="flex items-center gap-3">
                    {onToggleAutoPlay && (
                      <button
                        type="button"
                        onClick={() => onToggleAutoPlay(!autoPlayEnabled)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          autoPlayEnabled
                            ? 'bg-[#22D3EE]/20 text-[#22D3EE]'
                            : 'bg-[#1D1D2B] text-[#8C8CA3]'
                        }`}
                      >
                        Autoplay {autoPlayEnabled ? 'On' : 'Off'}
                      </button>
                    )}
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
                </div>
                <div className="max-h-[460px] space-y-1 overflow-y-auto pr-1">
                  {queue.map((item, idx) => (
                    <div
                      key={`${item.id}-${idx}`}
                      className={`flex items-center gap-2 rounded-xl px-3 py-2 transition-colors ${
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
                          <div
                            className={`truncate text-sm font-medium ${
                              idx === currentIndex ? 'text-[#C4B5FD]' : 'text-[#F4F4F7]'
                            }`}
                          >
                            {item.title}
                          </div>
                          <div className="truncate text-xs text-[#9A9AB0]">{item.artist}</div>
                        </div>
                      </button>
                      <span className="font-mono text-xs text-[#7E7E96] tabular-nums">
                        {formatDuration(item.duration)}
                      </span>
                      {onMoveQueueItem && idx > 0 && (
                        <button
                          type="button"
                          onClick={() => onMoveQueueItem(idx, idx - 1)}
                          aria-label={`Move ${item.title} up`}
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-[#7E7E96] hover:bg-white/10 hover:text-white"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {onMoveQueueItem && idx < queue.length - 1 && (
                        <button
                          type="button"
                          onClick={() => onMoveQueueItem(idx, idx + 1)}
                          aria-label={`Move ${item.title} down`}
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-[#7E7E96] hover:bg-white/10 hover:text-white"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onRemoveQueueItem(idx)}
                        aria-label={`Remove ${item.title} from queue`}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-[#7E7E96] hover:bg-red-500/15 hover:text-red-300"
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
              <div className="max-h-[460px] overflow-y-auto rounded-xl border border-[#242434] bg-[#14141C] p-6">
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
                ) : syncedLines.length > 0 ? (
                  <div className="space-y-2">
                    <div className="mb-3 flex items-center justify-between text-[11px] font-medium text-[#22D3EE]">
                      <span>{lyricsSource || 'Synced Karaoke'}</span>
                      <span className="text-[#7E7E96]">Tap any line to jump</span>
                    </div>
                    {syncedLines.map((line, i) => {
                      const isActive = i === activeLyricIndex;
                      const isPast = activeLyricIndex >= 0 && i < activeLyricIndex;
                      return (
                        <button
                          key={`${line.timeSeconds}-${i}`}
                          ref={isActive ? activeLyricRef : undefined}
                          type="button"
                          onClick={() => onSeek(line.timeSeconds)}
                          className={`block w-full rounded-lg px-3 py-2 text-left transition-all ${
                            isActive
                              ? 'bg-[#8B5CF6]/20 text-lg font-semibold text-white shadow-sm'
                              : isPast
                              ? 'text-sm text-[#6E6E85] hover:bg-white/5 hover:text-[#B5B5CA]'
                              : 'text-base text-[#9A9AB0] hover:bg-white/5 hover:text-white'
                          }`}
                        >
                          {line.text}
                        </button>
                      );
                    })}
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
    </motion.div>
  );
}
