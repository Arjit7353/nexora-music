import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Heart,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Search,
  SkipBack,
  SkipForward,
  WifiOff,
} from 'lucide-react';
import type { FavoriteItem, Track } from '../../types/music';
import { Artwork } from '../Artwork';

interface RadioViewProps {
  currentTrack: Track | null;
  isPlaying: boolean;
  favorites: FavoriteItem[];
  favoriteIds: Set<string>;
  onPlayStation: (station: Track, queue: Track[]) => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleFavorite: (station: Track) => void;
  offlineCount?: number;
  onOpenOffline?: () => void;
}

const COUNTRIES = [
  { code: 'IN', label: 'India' },
  { code: 'ALL', label: 'Global' },
  { code: 'US', label: 'USA' },
  { code: 'GB', label: 'UK' },
  { code: 'JP', label: 'Japan' },
  { code: 'DE', label: 'Germany' },
];

const GENRE_TAGS = [
  { id: 'all', label: 'All' },
  { id: 'hindi', label: 'Hindi' },
  { id: 'bollywood', label: 'Bollywood' },
  { id: 'punjabi', label: 'Punjabi' },
  { id: 'retro', label: 'Retro' },
  { id: 'lofi', label: 'Lo-Fi' },
  { id: 'pop', label: 'Pop' },
  { id: 'electronic', label: 'Electronic' },
  { id: 'classical', label: 'Classical' },
  { id: 'jazz', label: 'Jazz' },
  { id: 'rock', label: 'Rock' },
  { id: 'news', label: 'News' },
];

function formatStationMeta(station: Track): string {
  const parts: string[] = [];
  if (station.metadata?.countryCode) parts.push(station.metadata.countryCode);
  if (station.metadata?.language) {
    parts.push(station.metadata.language.charAt(0).toUpperCase() + station.metadata.language.slice(1));
  }
  if (station.metadata?.bitrate) {
    parts.push(`${station.metadata.bitrate} kbps`);
  }
  if (station.metadata?.codec) parts.push(station.metadata.codec);
  return parts.join(' · ') || 'Live broadcast';
}

export function RadioView({
  currentTrack,
  isPlaying,
  favorites,
  favoriteIds,
  onPlayStation,
  onTogglePlay,
  onPrev,
  onNext,
  onToggleFavorite,
  offlineCount = 0,
  onOpenOffline,
}: RadioViewProps) {
  const [country, setCountry] = useState('IN');
  const [tag, setTag] = useState('all');
  const [query, setQuery] = useState('');
  const [stations, setStations] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStations = useCallback(async (c: string, t: string, q: string) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        country: c,
        tag: t,
        q: q.trim(),
        limit: '24',
      });
      const res = await fetch(`/api/radio/stations?${params.toString()}`);
      const data = (await res.json()) as { stations?: Track[]; error?: string };
      if (!res.ok) {
        throw new Error(data.error || `Radio directory returned HTTP ${res.status}.`);
      }
      setStations(data.stations ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not reach the live FM radio directory right now.'
      );
      setStations([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStations(country, tag, '');
  }, [country, tag, loadStations]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    void loadStations(country, tag, query);
  };

  const handleTune = (station: Track) => {
    if (currentTrack?.id === station.id) {
      onTogglePlay();
      return;
    }
    onPlayStation(station, stations);
    // Register click asynchronously to support accurate community popularity rankings
    void fetch(`/api/radio/click/${encodeURIComponent(station.sourceId)}`, {
      method: 'POST',
    }).catch(() => undefined);
  };

  const activeRadio =
    currentTrack?.sourceProvider === 'radio' || currentTrack?.metadata?.isLive
      ? currentTrack
      : null;
  const savedRadioCount = favorites.filter((f) => f.sourceProvider === 'radio').length;

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#F4F4F7] sm:text-3xl">Live FM Radio</h1>
          <p className="mt-1 text-sm text-[#9A9AB0]">
            Real live broadcast streams from India and around the world with background playback and lock-screen controls.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadStations(country, tag, query)}
          className="inline-flex items-center gap-2 rounded-lg border border-[#2C2C3E] bg-[#171722] px-3.5 py-2 text-xs font-medium text-[#C7C7D6] transition-colors hover:bg-[#222230] hover:text-white whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh dial
        </button>
      </div>

      {/* Honest Offline FM Note + Instant Offline Fallback */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#232333] bg-[#12121A] px-4 py-3 text-xs text-[#9A9AB0]">
        <div className="flex items-start gap-2.5">
          <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-[#22D3EE]" />
          <span>
            Live internet FM requires connectivity in web browsers and most modern phones without hardware FM chips. Save songs offline for guaranteed zero-internet listening.
          </span>
        </div>
        {onOpenOffline && (
          <button
            type="button"
            onClick={onOpenOffline}
            className="rounded-lg border border-[#22D3EE]/35 bg-[#0E2028] px-3 py-1.5 font-medium text-[#22D3EE] transition-colors hover:bg-[#14303B] whitespace-nowrap shrink-0"
          >
            Open Offline Vault{offlineCount > 0 ? ` (${offlineCount})` : ''}
          </button>
        )}
      </div>

      {/* Live On-Air Tuner Deck */}
      {activeRadio && (
        <section className="flex flex-col gap-4 rounded-2xl border border-[#2E2A47] bg-gradient-to-r from-[#1A162A] via-[#151520] to-[#121D24] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <div className="relative shrink-0">
              <Artwork
                src={activeRadio.artworkUrl}
                alt={activeRadio.title}
                className="h-16 w-16"
                rounded="rounded-xl"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-medium text-[#22D3EE]">
                <span
                  className={`h-2 w-2 rounded-full bg-[#22D3EE] ${isPlaying ? 'animate-pulse' : 'opacity-40'}`}
                />
                <span>{isPlaying ? 'LIVE ON AIR' : 'PAUSED'}</span>
              </div>
              <h2 className="mt-0.5 truncate text-lg font-semibold text-white">
                {activeRadio.title}
              </h2>
              <p className="truncate text-xs text-[#9A9AB0] tabular-nums">
                {formatStationMeta(activeRadio)}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleFavorite(activeRadio)}
              aria-label={favoriteIds.has(activeRadio.id) ? 'Remove station from favorites' : 'Save station to favorites'}
              className={`flex h-10 w-10 items-center justify-center rounded-full border border-white/10 transition-colors hover:bg-white/10 ${
                favoriteIds.has(activeRadio.id) ? 'text-[#22D3EE]' : 'text-[#C7C7D6]'
              }`}
            >
              <Heart className={`h-4 w-4 ${favoriteIds.has(activeRadio.id) ? 'fill-[#22D3EE]' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous radio station"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-[#E5E5EF] transition-colors hover:bg-white/10"
            >
              <SkipBack className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause radio' : 'Play radio'}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[#8B5CF6] text-white transition-transform hover:scale-105 hover:bg-[#7C3AED]"
            >
              {isPlaying ? (
                <Pause className="h-5 w-5 fill-white" />
              ) : (
                <Play className="h-5 w-5 fill-white translate-x-[1px]" />
              )}
            </button>
            <button
              type="button"
              onClick={onNext}
              aria-label="Next radio station"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-[#E5E5EF] transition-colors hover:bg-white/10"
            >
              <SkipForward className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* Search + Country + Genre Dial */}
      <div className="space-y-4">
        <form onSubmit={handleSearch} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7E7E96]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search FM frequency or station (e.g. 92.7, Mirchi, Hindi Gold, Lofi, AIR)..."
              aria-label="Search live FM radio stations"
              className="w-full rounded-xl border border-[#2A2A3B] bg-[#15151C] py-2.5 pl-10 pr-4 text-sm text-[#F4F4F7] placeholder:text-[#6E6E85] focus:border-[#8B5CF6] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-[#8B5CF6] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#7C3AED] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            Tune
          </button>
        </form>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Radio country">
            {COUNTRIES.map((c) => (
              <button
                key={c.code}
                type="button"
                onClick={() => setCountry(c.code)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  country === c.code
                    ? 'bg-[#8B5CF6]/20 text-[#DDD6FE] ring-1 ring-[#8B5CF6]/50'
                    : 'bg-[#171722] text-[#9A9AB0] hover:bg-[#222230] hover:text-white'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          {savedRadioCount > 0 && (
            <span className="text-xs text-[#7E7E96] tabular-nums">
              {savedRadioCount} favorite station{savedRadioCount === 1 ? '' : 's'} saved
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-[#222231] pb-3 text-xs" role="group" aria-label="Radio genre">
          {GENRE_TAGS.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setTag(g.id)}
              className={`transition-colors whitespace-nowrap ${
                tag === g.id
                  ? 'font-medium text-[#22D3EE] underline decoration-[#22D3EE]/60 underline-offset-4'
                  : 'text-[#8C8CA3] hover:text-[#F4F4F7]'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-950/30 p-4 text-sm text-red-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Stations Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-[88px] animate-pulse rounded-2xl border border-[#232333] bg-[#14141C]"
            />
          ))}
        </div>
      ) : stations.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#2C2C3F] bg-[#14141C] p-12 text-center">
          <Radio className="mx-auto h-7 w-7 text-[#6E6E85]" />
          <p className="mt-3 text-base font-medium text-[#F4F4F7]">No live HTTPS stations found</p>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#9A9AB0]">
            Try switching to Global or clearing the genre filter. Only verified HTTPS streams are shown for browser playback reliability.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {stations.map((station) => {
            const isCurrent = currentTrack?.id === station.id;
            const isStationPlaying = isCurrent && isPlaying;
            const isFav = favoriteIds.has(station.id);

            return (
              <div
                key={station.id}
                className={`group flex items-center gap-3.5 rounded-2xl border p-3.5 transition-colors ${
                  isCurrent
                    ? 'border-[#8B5CF6]/55 bg-[#1B1829]'
                    : 'border-[#232333] bg-[#15151C] hover:border-[#34344C] hover:bg-[#1A1A25]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleTune(station)}
                  aria-label={`${isStationPlaying ? 'Pause' : 'Play'} ${station.title}`}
                  className="relative shrink-0 overflow-hidden rounded-xl focus-visible:ring-2 focus-visible:ring-[#8B5CF6]"
                >
                  <Artwork
                    src={station.artworkUrl}
                    alt={`${station.title} logo`}
                    className="h-14 w-14"
                    rounded="rounded-xl"
                  />
                  <span
                    className={`absolute inset-0 flex items-center justify-center bg-black/55 text-white transition-opacity ${
                      isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                    }`}
                  >
                    {isStationPlaying ? (
                      <Pause className="h-5 w-5 fill-white" />
                    ) : (
                      <Play className="h-5 w-5 fill-white translate-x-[1px]" />
                    )}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleTune(station)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-1.5">
                    {isStationPlaying && (
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#22D3EE] animate-pulse" />
                    )}
                    <span
                      className={`truncate text-sm font-medium ${
                        isCurrent ? 'text-[#DDD6FE]' : 'text-[#F4F4F7]'
                      }`}
                    >
                      {station.title}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-xs text-[#9A9AB0] tabular-nums">
                    {formatStationMeta(station)}
                  </div>
                  {station.metadata?.genre && (
                    <div className="mt-0.5 truncate text-[11px] text-[#73738C] capitalize">
                      {station.metadata.genre}
                    </div>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onToggleFavorite(station)}
                  aria-label={`${isFav ? 'Remove' : 'Save'} ${station.title} ${isFav ? 'from' : 'to'} favorites`}
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-[#252536] ${
                    isFav ? 'text-[#22D3EE]' : 'text-[#8C8CA3] hover:text-white'
                  }`}
                >
                  <Heart className={`h-4 w-4 ${isFav ? 'fill-[#22D3EE]' : ''}`} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <p className="text-xs text-[#73738C]">
        Live FM stations are sourced from the open Radio Browser directory (HTTPS streams only). If an individual broadcaster stream buffers or blocks web CORS decoding, press Next to tune the next station immediately.
      </p>
    </div>
  );
}
