import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Headphones,
  ListPlus,
  Loader2,
  Play,
  Plus,
  Radio,
  Search,
  ShieldCheck,
  SkipBack,
  SkipForward,
  Trash2,
  Video,
} from 'lucide-react';
import type { ProviderSearchResponse, Track } from '../../types/music';
import { buildSafeYouTubeEmbedUrl, formatDuration, validateYouTubeVideoId } from '../../utils/audioLogic';
import { canDownloadTrackOffline } from '../../utils/offlineDownloads';
import { Artwork } from '../Artwork';

interface VideoPlayerViewProps {
  video: Track | null;
  videoQueue: Track[];
  onPlayVideo: (video: Track, queue?: Track[]) => void;
  onAddVideoToQueue: (video: Track) => void;
  onRemoveVideoFromQueue: (index: number) => void;
  onPauseBackgroundAudio: () => void;
  onPlayAudioTrack: (track: Track, queue?: Track[]) => void;
  onOpenRadio: () => void;
  onDownloadTrack?: (track: Track) => void;
  getDownloadStatus?: (track: Track) => { status: 'idle' | 'downloading' | 'downloaded'; percent?: number };
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: string | HTMLElement,
        config: {
          videoId: string;
          host?: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onStateChange?: (event: { data: number }) => void;
          };
        }
      ) => {
        destroy: () => void;
        loadVideoById: (id: string) => void;
      };
      PlayerState?: { ENDED: number };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

function extractVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (validateYouTubeVideoId(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.hostname.includes('youtu.be')) {
      const candidate = parsed.pathname.replace(/^\//, '').slice(0, 11);
      return validateYouTubeVideoId(candidate) ? candidate : null;
    }
    const v = parsed.searchParams.get('v');
    if (v && validateYouTubeVideoId(v)) return v;
    const match = /\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{11})/.exec(parsed.pathname);
    if (match) return match[1];
    return null;
  } catch {
    return null;
  }
}

function makeManualVideo(videoId: string, label?: string): Track {
  return {
    id: `youtube_${videoId}`,
    title: label?.trim() || `YouTube Video (${videoId})`,
    artist: 'Official YouTube Player',
    album: 'Watch Queue',
    artworkUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    duration: 0,
    sourceProvider: 'youtube',
    sourceId: videoId,
    mediaKind: 'video',
    licenseType: 'YouTube Standard Embed (Policy Compliant)',
    isDownloadable: false,
    supportsBackgroundPlayback: false,
    supportsEqualizer: false,
    metadata: {
      attribution: 'Official YouTube Embedded Player',
    },
  };
}

export function VideoPlayerView({
  video,
  videoQueue,
  onPlayVideo,
  onAddVideoToQueue,
  onRemoveVideoFromQueue,
  onPauseBackgroundAudio,
  onPlayAudioTrack,
  onOpenRadio,
  onDownloadTrack,
  getDownloadStatus,
}: VideoPlayerViewProps) {
  const [input, setInput] = useState('');
  const [searchBusy, setSearchBusy] = useState(false);
  const [audioResolveBusy, setAudioResolveBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ytWarning, setYtWarning] = useState<string | null>(null);
  const [ytResults, setYtResults] = useState<Track[]>([]);
  const [audioMatches, setAudioMatches] = useState<Track[]>([]);
  const [resolvedAudio, setResolvedAudio] = useState<Track[]>([]);
  const [autoNext, setAutoNext] = useState(true);
  const [iframeApiReady, setIframeApiReady] = useState(Boolean(window.YT?.Player));
  const [useFallbackIframe, setUseFallbackIframe] = useState(false);

  const playerHostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<{ destroy: () => void; loadVideoById: (id: string) => void } | null>(null);
  const queueRef = useRef(videoQueue);
  const activeVideoRef = useRef(video);
  const autoNextRef = useRef(autoNext);

  queueRef.current = videoQueue;
  activeVideoRef.current = video;
  autoNextRef.current = autoNext;

  const activeId = video?.sourceProvider === 'youtube' ? video.sourceId : null;
  const fallbackEmbedUrl = activeId ? buildSafeYouTubeEmbedUrl(activeId) : null;
  const currentIdx = activeId ? videoQueue.findIndex((v) => v.sourceId === activeId) : -1;

  // Auto-resolve authorized audio match for the active video so Song/Audio switching & offline save are instant
  useEffect(() => {
    if (!video?.title) {
      setResolvedAudio([]);
      return;
    }
    let active = true;
    setAudioResolveBusy(true);
    const params = new URLSearchParams({
      title: video.title,
      artist: video.artist || '',
      target: 'audio',
    });
    fetch(`/api/resolve-match?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : { alternatives: [] }))
      .then((data: { alternatives?: Track[] }) => {
        if (!active) return;
        setResolvedAudio(Array.isArray(data.alternatives) ? data.alternatives : []);
      })
      .catch(() => {
        if (active) setResolvedAudio([]);
      })
      .finally(() => {
        if (active) setAudioResolveBusy(false);
      });
    return () => {
      active = false;
    };
  }, [video?.id, video?.title, video?.artist]);

  // Load official YouTube IFrame Player API once for compliant Up Next auto-advance
  useEffect(() => {
    if (window.YT?.Player) {
      setIframeApiReady(true);
      return;
    }
    const existing = document.getElementById('nexora-yt-iframe-api');
    if (existing) return;

    const timer = window.setTimeout(() => {
      if (!window.YT?.Player) {
        setUseFallbackIframe(true);
      }
    }, 3500);

    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timer);
      setIframeApiReady(true);
      setUseFallbackIframe(false);
      prevCallback?.();
    };

    const script = document.createElement('script');
    script.id = 'nexora-yt-iframe-api';
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = () => {
      window.clearTimeout(timer);
      setUseFallbackIframe(true);
    };
    document.head.appendChild(script);

    return () => {
      window.clearTimeout(timer);
    };
  }, []);

  // Mount or update official visible YouTube IFrame Player
  useEffect(() => {
    if (!activeId || !iframeApiReady || useFallbackIframe || !playerHostRef.current || !window.YT?.Player) {
      return;
    }
    onPauseBackgroundAudio();

    if (playerRef.current) {
      try {
        playerRef.current.loadVideoById(activeId);
        return;
      } catch {
        playerRef.current.destroy();
        playerRef.current = null;
      }
    }

    playerRef.current = new window.YT.Player(playerHostRef.current, {
      videoId: activeId,
      host: 'https://www.youtube-nocookie.com',
      playerVars: {
        autoplay: 1,
        rel: 0,
        modestbranding: 1,
        playsinline: 1,
      },
      events: {
        onStateChange: (event) => {
          // YT.PlayerState.ENDED === 0
          if (event.data === 0 && autoNextRef.current) {
            const list = queueRef.current;
            const idx = list.findIndex((item) => item.sourceId === activeVideoRef.current?.sourceId);
            if (idx >= 0 && idx + 1 < list.length) {
              onPlayVideo(list[idx + 1], list);
            }
          }
        },
      },
    });
  }, [activeId, iframeApiReady, onPauseBackgroundAudio, onPlayVideo, useFallbackIframe]);

  useEffect(() => {
    return () => {
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // Ignore teardown errors from third-party iframe
        }
        playerRef.current = null;
      }
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent, queueOnly = false) => {
    e.preventDefault();
    const raw = input.trim();
    if (!raw) return;

    const extracted = extractVideoId(raw);
    if (extracted) {
      setError(null);
      const item = makeManualVideo(extracted);
      if (queueOnly) {
        onAddVideoToQueue(item);
      } else {
        onPauseBackgroundAudio();
        onPlayVideo(item, videoQueue.some((v) => v.sourceId === extracted) ? videoQueue : [...videoQueue, item]);
      }
      setInput('');
      return;
    }

    // Otherwise run unified search: YouTube Data API + real background-playable Audius/FM alternatives
    setSearchBusy(true);
    setError(null);
    setYtWarning(null);
    try {
      const [ytRes, audiusRes] = await Promise.all([
        fetch(`/api/search?${new URLSearchParams({ q: raw, filter: 'videos', provider: 'youtube', limit: '8' }).toString()}`),
        fetch(`/api/search?${new URLSearchParams({ q: raw, filter: 'songs', provider: 'audius', limit: '6' }).toString()}`),
      ]);
      const ytJson = (await ytRes.json()) as ProviderSearchResponse;
      const audiusJson = (await audiusRes.json()) as ProviderSearchResponse;
      setYtResults(ytJson.videos ?? []);
      setAudioMatches(audiusJson.tracks ?? []);
      const warn = ytJson.warnings?.find((w) => w.providerId === 'youtube')?.message;
      if (warn) {
        setYtWarning(warn);
      } else if ((ytJson.videos ?? []).length === 0) {
        setYtWarning('No embeddable YouTube music videos returned for that query.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach search API right now.');
    } finally {
      setSearchBusy(false);
    }
  };

  const handlePrev = () => {
    if (currentIdx > 0) {
      onPlayVideo(videoQueue[currentIdx - 1], videoQueue);
    }
  };

  const handleNext = () => {
    if (currentIdx >= 0 && currentIdx + 1 < videoQueue.length) {
      onPlayVideo(videoQueue[currentIdx + 1], videoQueue);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Mode Switcher */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#F4F4F7] sm:text-3xl">Watch & Music Studio</h1>
          <p className="mt-1 max-w-2xl text-sm text-[#9A9AB0]">
            YT Music-style visible player with an Up Next queue. Switch to Live FM Radio or Audius anytime for screen-off background audio.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenRadio}
          className="inline-flex items-center gap-2 rounded-lg border border-[#2C2C3E] bg-[#171722] px-4 py-2 text-xs font-medium text-[#22D3EE] transition-colors hover:bg-[#222230] whitespace-nowrap shrink-0"
        >
          <Radio className="h-3.5 w-3.5" />
          Switch to Live FM Radio
        </button>
      </div>

      {/* Unified Search / Instant YouTube URL Input */}
      <form onSubmit={(e) => void handleSubmit(e, false)} className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7E7E96]" />
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Paste any YouTube URL / Video ID or search songs & artists..."
            aria-label="YouTube URL, video ID, or search query"
            className="w-full rounded-xl border border-[#2A2A3B] bg-[#15151C] py-2.5 pl-10 pr-4 text-sm text-[#F4F4F7] placeholder:text-[#6E6E85] focus:border-[#8B5CF6] focus:outline-none"
          />
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={searchBusy}
            className="inline-flex items-center gap-2 rounded-xl bg-[#8B5CF6] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#7C3AED] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Play className="h-3.5 w-3.5 fill-white" />
            {searchBusy ? 'Searching…' : 'Play / Search'}
          </button>
          <button
            type="button"
            onClick={(e) => void handleSubmit(e, true)}
            title="Queue YouTube URL without interrupting current video"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#2C2C3E] bg-[#171722] px-3.5 py-2.5 text-xs font-medium text-[#C7C7D6] transition-colors hover:bg-[#222230] hover:text-white whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Queue URL
          </button>
        </div>
      </form>

      {error && <p role="alert" className="text-xs text-red-300">{error}</p>}

      {ytWarning && (
        <div className="rounded-xl border border-[#2A2A3B] bg-[#15151C] p-3.5 text-xs text-[#9A9AB0]">
          <span className="font-medium text-[#22D3EE]">YouTube Search Status: </span>
          {ytWarning} Paste any public YouTube URL or 11-character video ID above to watch immediately inside the official player, or play the matching Audius audio tracks shown below.
        </div>
      )}

      {/* Main Two-Column YT Music Stage */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Official Visible Video Stage */}
        <div className="space-y-4">
          {activeId ? (
            <>
              <div className="aspect-video w-full overflow-hidden rounded-2xl border border-[#282839] bg-black">
                {useFallbackIframe && fallbackEmbedUrl ? (
                  <iframe
                    src={fallbackEmbedUrl}
                    title={video?.title || 'YouTube Video Player'}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    className="h-full w-full"
                    referrerPolicy="strict-origin-when-cross-origin"
                  />
                ) : (
                  <div ref={playerHostRef} className="h-full w-full" />
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#232333] bg-[#14141C] p-4">
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-base font-semibold text-[#F4F4F7]">
                    {video?.title || `YouTube Video (${activeId})`}
                  </h2>
                  <p className="mt-0.5 truncate text-xs text-[#9A9AB0]">
                    {video?.artist || 'Official YouTube Embedded Player'} · Visible foreground playback only
                  </p>
                </div>

                {/* YT Music-Style Song / Video Switcher + Offline Download */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-xl border border-[#2B2B40] bg-[#101017] p-0.5 text-xs">
                    <button
                      type="button"
                      disabled={audioResolveBusy || resolvedAudio.length === 0}
                      onClick={() => {
                        if (resolvedAudio[0]) {
                          onPlayAudioTrack(resolvedAudio[0], resolvedAudio);
                        }
                      }}
                      title={
                        resolvedAudio.length > 0
                          ? `Switch to Audio Mode (${resolvedAudio[0].title})`
                          : 'Searching authorized audio match...'
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium text-[#C7C7D6] transition-colors hover:bg-[#1D1D2C] hover:text-white disabled:opacity-45"
                    >
                      {audioResolveBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#22D3EE]" />
                      ) : (
                        <Headphones className="h-3.5 w-3.5 text-[#22D3EE]" />
                      )}
                      <span>Audio</span>
                    </button>
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#8B5CF6] px-3 py-1.5 font-semibold text-white">
                      <Video className="h-3.5 w-3.5" />
                      <span>Video</span>
                    </span>
                  </div>

                  {resolvedAudio[0] && onDownloadTrack && canDownloadTrackOffline(resolvedAudio[0]) && (() => {
                    const dl = getDownloadStatus?.(resolvedAudio[0]);
                    return (
                      <button
                        type="button"
                        disabled={dl?.status === 'downloading'}
                        onClick={() => onDownloadTrack(resolvedAudio[0])}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                          dl?.status === 'downloaded'
                            ? 'border-[#22D3EE]/40 bg-[#0D2129] text-[#22D3EE]'
                            : 'border-[#2C2C3E] bg-[#181824] text-[#E4E4F0] hover:border-[#22D3EE]/60 hover:text-white'
                        }`}
                      >
                        {dl?.status === 'downloaded' ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : dl?.status === 'downloading' ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Download className="h-3.5 w-3.5 text-[#22D3EE]" />
                        )}
                        <span>
                          {dl?.status === 'downloaded'
                            ? 'Saved Offline'
                            : dl?.status === 'downloading'
                            ? 'Downloading…'
                            : 'Download Audio'}
                        </span>
                      </button>
                    );
                  })()}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrev}
                    disabled={currentIdx <= 0}
                    aria-label="Previous video"
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#2C2C3E] text-[#C7C7D6] transition-colors hover:bg-[#222230] disabled:opacity-40"
                  >
                    <SkipBack className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    disabled={currentIdx < 0 || currentIdx + 1 >= videoQueue.length}
                    aria-label="Next video"
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#2C2C3E] text-[#C7C7D6] transition-colors hover:bg-[#222230] disabled:opacity-40"
                  >
                    <SkipForward className="h-4 w-4" />
                  </button>
                  <a
                    href={`https://www.youtube.com/watch?v=${activeId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#2C2C3E] px-3 py-2 text-xs font-medium text-[#22D3EE] transition-colors hover:bg-[#222230]"
                  >
                    Open on YouTube
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </>
          ) : (
            <div className="flex aspect-video w-full flex-col items-center justify-center rounded-2xl border border-dashed border-[#2C2C3F] bg-[#14141C] p-8 text-center">
              <Video className="h-8 w-8 text-[#8B5CF6]" />
              <p className="mt-3 text-base font-medium text-[#F4F4F7]">Ready to watch official music videos</p>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#9A9AB0]">
                Paste any YouTube watch URL, Shorts URL, or 11-character video ID above to play with Up Next auto-advance — or search to discover background-playable Audius tracks alongside YouTube results.
              </p>
            </div>
          )}

          {/* Honest Policy Bar */}
          <div className="flex items-start gap-2.5 rounded-xl border border-[#232333] bg-[#121219] px-4 py-3 text-xs text-[#9A9AB0]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#22D3EE]" />
            <span>
              <strong className="text-[#E5E5EF]">Policy compliant:</strong> NEXORA&apos;s own interface is 100% ad-free, while YouTube controls ads inside its official player (use YouTube Premium for ad-free YouTube). Downloading, ad-bypassing, or background audio extraction from YouTube is not supported — use <strong className="text-[#C4B5FD]">Audius</strong>, <strong className="text-[#C4B5FD]">Internet Archive</strong>, <strong className="text-[#C4B5FD]">Live FM</strong>, or your <strong className="text-[#C4B5FD]">Offline Vault</strong> for ad-free background &amp; offline listening.
            </span>
          </div>
        </div>

        {/* Right Rail: Up Next Video Queue */}
        <aside className="flex flex-col rounded-2xl border border-[#232333] bg-[#14141C] p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#F4F4F7]">
                Up Next Queue ({videoQueue.length})
              </h2>
              <p className="text-[11px] text-[#7E7E96]">Continuous official video playback</p>
            </div>
            <button
              type="button"
              onClick={() => setAutoNext((prev) => !prev)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                autoNext
                  ? 'bg-[#8B5CF6]/20 text-[#DDD6FE] ring-1 ring-[#8B5CF6]/40'
                  : 'bg-[#1D1D2A] text-[#8C8CA3]'
              }`}
            >
              Auto-next {autoNext ? 'On' : 'Off'}
            </button>
          </div>

          {videoQueue.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[#2A2A3B] p-6 text-center text-xs text-[#8C8CA3]">
              <ListPlus className="mb-2 h-5 w-5 text-[#6E6E85]" />
              Paste YouTube URLs with “Queue URL” or select search results to build a continuous watch queue.
            </div>
          ) : (
            <div className="max-h-[420px] space-y-1.5 overflow-y-auto pr-1">
              {videoQueue.map((item, idx) => {
                const active = item.sourceId === activeId;
                return (
                  <div
                    key={`${item.sourceId}-${idx}`}
                    className={`flex items-center gap-2.5 rounded-xl p-2 transition-colors ${
                      active ? 'bg-[#201C33]' : 'hover:bg-[#1B1B26]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onPauseBackgroundAudio();
                        onPlayVideo(item, videoQueue);
                      }}
                      className="relative shrink-0 overflow-hidden rounded-lg"
                    >
                      <Artwork
                        src={item.artworkUrl}
                        alt={item.title}
                        className="h-11 w-16"
                        rounded="rounded-lg"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onPauseBackgroundAudio();
                        onPlayVideo(item, videoQueue);
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div
                        className={`truncate text-xs font-medium ${
                          active ? 'text-[#DDD6FE]' : 'text-[#F4F4F7]'
                        }`}
                      >
                        {item.title}
                      </div>
                      <div className="truncate text-[11px] text-[#8C8CA3]">
                        {item.artist}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveVideoFromQueue(idx)}
                      aria-label={`Remove ${item.title} from watch queue`}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#7E7E96] hover:bg-red-500/15 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      </div>

      {/* YouTube Search Results (when YOUTUBE_DATA_API_KEY is configured) */}
      {ytResults.length > 0 && (
        <section>
          <h2 className="mb-3 text-base font-semibold text-[#F4F4F7]">
            YouTube Music Videos ({ytResults.length})
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {ytResults.map((item) => (
              <div
                key={item.id}
                className="flex flex-col overflow-hidden rounded-xl border border-[#232333] bg-[#15151C]"
              >
                <button
                  type="button"
                  onClick={() => {
                    onPauseBackgroundAudio();
                    onPlayVideo(item, ytResults);
                  }}
                  className="group relative aspect-video w-full overflow-hidden bg-black text-left"
                >
                  <Artwork
                    src={item.artworkUrl}
                    alt={item.title}
                    className="h-full w-full"
                    rounded="rounded-none"
                  />
                  <span className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                    <Play className="h-8 w-8 fill-white text-white" />
                  </span>
                </button>
                <div className="flex flex-1 flex-col justify-between p-3">
                  <div>
                    <div className="line-clamp-2 text-xs font-medium text-[#F4F4F7]">{item.title}</div>
                    <div className="mt-1 text-[11px] text-[#9A9AB0]">
                      {item.artist}
                      {item.duration > 0 ? ` · ${formatDuration(item.duration)}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAddVideoToQueue(item)}
                    className="mt-2.5 inline-flex items-center gap-1 self-start text-[11px] font-medium text-[#22D3EE] hover:underline"
                  >
                    <Plus className="h-3 w-3" />
                    Add to Up Next
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Background-Playable Audius Alternatives */}
      {audioMatches.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#F4F4F7]">
                Listen in background instead — Audius ({audioMatches.length})
              </h2>
              <p className="text-xs text-[#9A9AB0]">
                Play these full audio tracks continuously with lock-screen & MiniPlayer controls.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {audioMatches.map((track) => (
              <button
                key={track.id}
                type="button"
                onClick={() => onPlayAudioTrack(track, audioMatches)}
                className="flex items-center gap-3 rounded-xl border border-[#232333] bg-[#15151C] p-3 text-left transition-colors hover:border-[#34344C] hover:bg-[#1B1B26]"
              >
                <Artwork src={track.artworkUrl} alt={track.title} className="h-12 w-12" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-[#F4F4F7]">{track.title}</div>
                  <div className="truncate text-xs text-[#9A9AB0]">
                    {track.artist} · Audius · {formatDuration(track.duration)}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
