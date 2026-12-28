import 'dotenv/config';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import {
  AudiusProvider,
  createProviders,
  getLocalProviderInfo,
  RadioBrowserProvider,
} from './server/providers.ts';
import type {
  Album,
  Artist,
  HomeDiscoverFeed,
  LanguageFilterId,
  MoodFilterId,
  ProviderSearchResponse,
  SearchFilter,
  SourceProviderId,
  Track,
} from './src/types/music.ts';
import { filterAndRankSearchTracks } from './src/utils/languageCatalog.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProd = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;

const app = express();
app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: false, // Allows Vite dev module scripts, Firebase Auth popups, and YouTube iframe embeds
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    frameguard: false, // Required for AI Studio preview iframe
  })
);

app.use(express.json({ limit: '100kb' }));

const apiLimiter = rateLimit({
  windowMs: Number(process.env.API_RATE_LIMIT_WINDOW_MS) || 60_000,
  max: Number(process.env.API_RATE_LIMIT_MAX) || 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please wait a moment and try again.' },
});

app.use('/api', apiLimiter);

const searchSchema = z.object({
  q: z.string().trim().min(1).max(120),
  filter: z
    .enum(['all', 'songs', 'artists', 'albums', 'videos', 'playlists'])
    .default('all'),
  provider: z
    .enum(['all', 'local', 'radio', 'audius', 'archive', 'jamendo', 'youtube', 'licensed', 'future'])
    .default('all'),
  limit: z.coerce.number().int().min(1).max(25).default(12),
});

const radioQuerySchema = z.object({
  country: z.string().trim().max(8).default('IN'),
  tag: z.string().trim().max(40).default('all'),
  q: z.string().trim().max(80).default(''),
  limit: z.coerce.number().int().min(1).max(40).default(24),
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'nexora-music-api',
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/providers', (_req, res) => {
  const providers = createProviders();
  res.json({
    providers: [
      getLocalProviderInfo(),
      providers.radio.getInfo(),
      providers.audius.getInfo(),
      providers.archive.getInfo(),
      providers.jamendo.getInfo(),
      providers.youtube.getInfo(),
      providers.licensed.getInfo(),
      providers.future.getInfo(),
    ],
  });
});

app.get('/api/radio/stations', async (req, res) => {
  const parsed = radioQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid radio query parameters.' });
    return;
  }
  const radio = new RadioBrowserProvider();
  try {
    const stations = await radio.fetchStations({
      countryCode: parsed.data.country,
      tag: parsed.data.tag,
      query: parsed.data.q,
      limit: parsed.data.limit,
    });
    res.json({
      country: parsed.data.country,
      tag: parsed.data.tag,
      query: parsed.data.q,
      stations,
    });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Unable to reach live FM radio directory.',
      stations: [],
    });
  }
});

app.post('/api/radio/click/:uuid', async (req, res) => {
  const uuid = String(req.params.uuid ?? '').trim();
  if (!/^[a-fA-F0-9-]{36}$/.test(uuid)) {
    res.status(400).json({ error: 'Invalid station UUID.' });
    return;
  }
  const radio = new RadioBrowserProvider();
  await radio.registerClick(uuid);
  res.json({ ok: true });
});

const FEED_CACHE_TTL_MS = 5 * 60 * 1000;
const SEARCH_CACHE_TTL_MS = 3 * 60 * 1000;
const feedCache = new Map<string, { expiresAt: number; payload: HomeDiscoverFeed }>();
const playlistTracksCache = new Map<string, { expiresAt: number; tracks: Track[] }>();
const searchCache = new Map<string, { expiresAt: number; payload: ProviderSearchResponse }>();

function filterSingleSongs(tracks: Track[], maxSeconds = 900): Track[] {
  const seen = new Set<string>();
  const out: Track[] = [];
  for (const t of tracks) {
    if (t.duration > maxSeconds) continue; // Keep long DJ sets out of quick single shelves
    const key = `${t.title.toLowerCase().trim()}::${t.artist.toLowerCase().trim()}`;
    if (seen.has(t.id) || seen.has(key)) continue;
    seen.add(t.id);
    seen.add(key);
    out.push(t);
  }
  return out;
}

const MOOD_QUERY_MAP: Record<MoodFilterId, { query: string; genre?: string }> = {
  'for-you': { query: 'lofi chill' },
  hindi: { query: 'hindi bollywood' },
  chill: { query: 'chill ambient', genre: 'Ambient' },
  energize: { query: 'electronic dance', genre: 'Electronic' },
  romantic: { query: 'romantic love songs', genre: 'R&B/Soul' },
  focus: { query: 'lofi study beats', genre: 'Lo-Fi' },
  workout: { query: 'workout hip hop bass', genre: 'Hip-Hop/Rap' },
  party: { query: 'party club remix', genre: 'Dance' },
  retro: { query: 'retro classic 90s' },
};

const discoverSchema = z.object({
  mood: z
    .enum(['for-you', 'hindi', 'chill', 'energize', 'romantic', 'focus', 'workout', 'party', 'retro'])
    .default('for-you'),
  lang: z
    .enum(['all', 'english', 'hindi', 'punjabi', 'bhojpuri', 'haryanvi', 'south'])
    .default('all'),
  seed: z.string().trim().max(60).optional(),
});

app.get('/api/discover/feed', async (req, res) => {
  const parsed = discoverSchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid feed filter.' });
    return;
  }

  const mood = parsed.data.mood;
  const language: LanguageFilterId = parsed.data.lang;
  const seed = (parsed.data.seed ?? '').trim().toLowerCase();
  const cacheKey = `${language}::${mood}::${seed || 'default'}`;
  const cached = feedCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    res.json(cached.payload);
    return;
  }

  const audius = new AudiusProvider(process.env.AUDIUS_APP_NAME);
  const radio = new RadioBrowserProvider();
  const moodSpec = MOOD_QUERY_MAP[mood];

  const [
    trendingPlaylistsRes,
    moodPlaylistsRes,
    quickPicksRes,
    indiaPicksRes,
    englishPopRes,
    englishHipHopRes,
    punjabiRes,
    bhojpuriRes,
    haryanviRes,
    southRes,
    seedTracksRes,
    radioIndiaRes,
    radioGlobalRes,
  ] = await Promise.allSettled([
    audius.fetchTrendingPlaylists(10),
    audius.searchPlaylists(
      language === 'punjabi'
        ? 'punjabi'
        : language === 'bhojpuri'
        ? 'bhojpuri'
        : language === 'haryanvi'
        ? 'haryanvi'
        : language === 'south'
        ? 'tamil'
        : language === 'english'
        ? 'pop hits'
        : moodSpec.query,
      10,
      language !== 'all' ? language : mood === 'for-you' ? 'Chill' : mood
    ),
    mood === 'for-you'
      ? audius.fetchTrendingTracks(undefined, 18)
      : mood === 'hindi' || mood === 'retro'
      ? audius.search(moodSpec.query, 'songs', 18).then((r) => r.tracks)
      : audius.fetchTrendingTracks(moodSpec.genre, 18),
    audius.search('hindi bollywood', 'songs', 14).then((r) => r.tracks),
    audius.fetchTrendingTracks('Pop', 12),
    audius.fetchTrendingTracks('Hip-Hop/Rap', 12),
    audius.search('punjabi', 'songs', 14).then((r) => r.tracks),
    audius.search('bhojpuri', 'songs', 14).then((r) => r.tracks),
    audius.search('haryanvi', 'songs', 12).then((r) => r.tracks),
    audius.search('tamil', 'songs', 12).then((r) => r.tracks),
    seed
      ? audius.search(seed, 'songs', 12).then((r) => r.tracks)
      : Promise.resolve([] as Track[]),
    radio.fetchStations({
      countryCode: 'IN',
      query:
        language === 'punjabi'
          ? 'punjabi'
          : language === 'bhojpuri'
          ? 'bhojpuri'
          : language === 'haryanvi'
          ? 'haryanvi'
          : language === 'south'
          ? 'tamil'
          : '',
      limit: 10,
    }),
    radio.fetchStations({ countryCode: 'ALL', tag: language === 'english' ? 'pop' : 'lofi', limit: 6 }),
  ]);

  const englishMerged = filterSingleSongs([
    ...(englishPopRes.status === 'fulfilled' ? englishPopRes.value : []),
    ...(englishHipHopRes.status === 'fulfilled' ? englishHipHopRes.value : []),
  ]);

  const payload: HomeDiscoverFeed = {
    mood,
    language,
    seed: seed || undefined,
    trendingPlaylists: trendingPlaylistsRes.status === 'fulfilled' ? trendingPlaylistsRes.value : [],
    moodPlaylists: moodPlaylistsRes.status === 'fulfilled' ? moodPlaylistsRes.value : [],
    quickPicks: filterSingleSongs(quickPicksRes.status === 'fulfilled' ? quickPicksRes.value : []),
    indiaPicks: filterSingleSongs(indiaPicksRes.status === 'fulfilled' ? indiaPicksRes.value : []),
    englishPicks: englishMerged,
    punjabiPicks: filterSingleSongs(punjabiRes.status === 'fulfilled' ? punjabiRes.value : []),
    bhojpuriPicks: filterSingleSongs(bhojpuriRes.status === 'fulfilled' ? bhojpuriRes.value : []),
    haryanviPicks: filterSingleSongs(haryanviRes.status === 'fulfilled' ? haryanviRes.value : []),
    southPicks: filterSingleSongs(southRes.status === 'fulfilled' ? southRes.value : []),
    seedTracks: filterSingleSongs(seedTracksRes.status === 'fulfilled' ? seedTracksRes.value : []),
    liveRadioIndia: radioIndiaRes.status === 'fulfilled' ? radioIndiaRes.value : [],
    liveRadioGlobal: radioGlobalRes.status === 'fulfilled' ? radioGlobalRes.value : [],
    generatedAt: new Date().toISOString(),
  };

  if (
    payload.quickPicks.length > 0 ||
    payload.trendingPlaylists.length > 0 ||
    (payload.englishPicks?.length ?? 0) > 0 ||
    payload.liveRadioIndia.length > 0
  ) {
    feedCache.set(cacheKey, { expiresAt: Date.now() + FEED_CACHE_TTL_MS, payload });
  }

  res.json(payload);
});

app.get('/api/playlists/search', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
  if (!q) {
    res.json({ playlists: [] });
    return;
  }
  const audius = new AudiusProvider(process.env.AUDIUS_APP_NAME);
  try {
    const playlists = await audius.searchPlaylists(q, 10);
    res.json({ playlists });
  } catch {
    res.json({ playlists: [] });
  }
});

app.get('/api/playlists/:sourceId/tracks', async (req, res) => {
  const sourceId = String(req.params.sourceId ?? '').trim();
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(sourceId)) {
    res.status(400).json({ error: 'Invalid playlist ID.' });
    return;
  }
  const cached = playlistTracksCache.get(sourceId);
  if (cached && cached.expiresAt > Date.now()) {
    res.json({ tracks: cached.tracks });
    return;
  }
  const audius = new AudiusProvider(process.env.AUDIUS_APP_NAME);
  try {
    const tracks = await audius.fetchPlaylistTracks(sourceId);
    playlistTracksCache.set(sourceId, { expiresAt: Date.now() + FEED_CACHE_TTL_MS, tracks });
    res.json({ tracks });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Unable to load playlist tracks.',
      tracks: [],
    });
  }
});

// Free community synced/plain lyrics via LRCLIB (only displayed when available)
app.get('/api/lyrics', async (req, res) => {
  const artist = typeof req.query.artist === 'string' ? req.query.artist.trim().slice(0, 120) : '';
  const title = typeof req.query.title === 'string' ? req.query.title.trim().slice(0, 140) : '';
  if (!title) {
    res.status(400).json({ error: 'Track title is required.' });
    return;
  }
  try {
    const url = new URL('https://lrclib.net/api/get');
    url.searchParams.set('track_name', title);
    if (artist) url.searchParams.set('artist_name', artist);
    const lrcRes = await fetch(url.toString(), {
      headers: { 'User-Agent': 'NEXORA_MUSIC/1.0' },
      signal: AbortSignal.timeout(5000),
    });
    if (!lrcRes.ok) {
      res.status(404).json({ found: false, plainLyrics: null, syncedLyrics: null });
      return;
    }
    const data = (await lrcRes.json()) as { plainLyrics?: string; syncedLyrics?: string };
    res.json({
      found: Boolean(data.plainLyrics || data.syncedLyrics),
      plainLyrics: data.plainLyrics ?? null,
      syncedLyrics: data.syncedLyrics ?? null,
    });
  } catch {
    res.status(404).json({ found: false, plainLyrics: null, syncedLyrics: null });
  }
});

// Safe, authorized media download proxy for free/open audio & video (Audius & Internet Archive only).
// Strictly prohibits YouTube extraction, private IPs, arbitrary hosts, or oversized downloads.
const MAX_DOWNLOAD_BYTES = 120 * 1024 * 1024; // 120 MB cap
const downloadLimiter = rateLimit({
  windowMs: 60_000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Download rate limit reached. Please wait a moment.' },
});

function isBlockedHostname(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (
    h === 'localhost' ||
    h.endsWith('.localhost') ||
    h.endsWith('.local') ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h.startsWith('127.') ||
    h.startsWith('10.') ||
    h.startsWith('192.168.') ||
    h.startsWith('169.254.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h)
  ) {
    return true;
  }
  return false;
}

function sanitizeDownloadFilename(rawTitle: string, ext: string): string {
  const cleaned = rawTitle
    .replace(/[^\w\s.-]+/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 72);
  const safeExt = /^[a-z0-9]{2,5}$/i.test(ext) ? ext.toLowerCase() : 'mp3';
  return `${cleaned || 'nexora_track'}.${safeExt}`;
}

async function fetchMediaWithSafeRedirects(startUrl: string, maxRedirects = 4): Promise<Response> {
  let current = startUrl;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const parsed = new URL(current);
    if (parsed.protocol !== 'https:' || isBlockedHostname(parsed.hostname)) {
      throw new Error('Blocked unsafe redirect target.');
    }
    const upstream = await fetch(parsed.toString(), {
      redirect: 'manual',
      headers: {
        'User-Agent': 'NEXORA_MUSIC/1.0',
        Accept: 'audio/*,video/*,application/octet-stream;q=0.8',
      },
      signal: AbortSignal.timeout(25_000),
    });
    if (upstream.status >= 300 && upstream.status < 400) {
      const location = upstream.headers.get('location');
      if (!location) throw new Error('Invalid redirect response.');
      current = new URL(location, parsed).toString();
      continue;
    }
    return upstream;
  }
  throw new Error('Too many redirects while fetching media.');
}

app.get('/api/media/download', downloadLimiter, async (req, res) => {
  const provider = String(req.query.provider ?? '').trim().toLowerCase();
  const sourceId = String(req.query.sourceId ?? '').trim();
  const rawTitle = typeof req.query.title === 'string' ? req.query.title : 'nexora_track';
  const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';

  if (provider === 'youtube' || provider === 'radio') {
    res.status(403).json({
      error: 'Downloading YouTube videos or live radio streams is not supported.',
    });
    return;
  }

  let targetUrl = '';
  let defaultExt = 'mp3';

  if (provider === 'audius') {
    if (!/^[a-zA-Z0-9]{1,32}$/.test(sourceId)) {
      res.status(400).json({ error: 'Invalid Audius track ID.' });
      return;
    }
    const audiusUrl = new URL(`https://api.audius.co/v1/tracks/${encodeURIComponent(sourceId)}/stream`);
    audiusUrl.searchParams.set('app_name', process.env.AUDIUS_APP_NAME || 'NEXORA_MUSIC');
    targetUrl = audiusUrl.toString();
    defaultExt = 'mp3';
  } else if (provider === 'archive') {
    if (!rawUrl) {
      res.status(400).json({ error: 'Archive media URL is required.' });
      return;
    }
    try {
      const parsed = new URL(rawUrl);
      const isArchiveHost =
        parsed.hostname === 'archive.org' || parsed.hostname.endsWith('.archive.org');
      if (parsed.protocol !== 'https:' || !isArchiveHost || isBlockedHostname(parsed.hostname)) {
        res.status(403).json({ error: 'Only verified Internet Archive HTTPS media is allowed.' });
        return;
      }
      targetUrl = parsed.toString();
      if (/\.mp4($|\?)/i.test(parsed.pathname)) defaultExt = 'mp4';
      else if (/\.webm($|\?)/i.test(parsed.pathname)) defaultExt = 'webm';
      else if (/\.ogg($|\?)/i.test(parsed.pathname)) defaultExt = 'ogg';
      else if (/\.flac($|\?)/i.test(parsed.pathname)) defaultExt = 'flac';
      else if (/\.wav($|\?)/i.test(parsed.pathname)) defaultExt = 'wav';
    } catch {
      res.status(400).json({ error: 'Invalid Archive media URL.' });
      return;
    }
  } else {
    res.status(400).json({ error: 'Provider does not support offline download.' });
    return;
  }

  try {
    const upstream = await fetchMediaWithSafeRedirects(targetUrl);
    if (!upstream.ok || !upstream.body) {
      res.status(502).json({ error: `Media server responded with HTTP ${upstream.status}.` });
      return;
    }

    const contentLengthHeader = upstream.headers.get('content-length');
    const contentLength = contentLengthHeader ? Number(contentLengthHeader) : 0;
    if (contentLength > MAX_DOWNLOAD_BYTES) {
      res.status(413).json({ error: 'File exceeds the 120 MB offline download limit.' });
      return;
    }

    const contentType = (upstream.headers.get('content-type') || 'audio/mpeg').toLowerCase();
    const isMedia =
      contentType.startsWith('audio/') ||
      contentType.startsWith('video/') ||
      contentType === 'application/octet-stream';
    if (!isMedia) {
      res.status(415).json({ error: 'Source did not return a valid audio or video file.' });
      return;
    }

    let ext = defaultExt;
    if (contentType.includes('mp4')) ext = 'mp4';
    else if (contentType.includes('webm')) ext = 'webm';
    else if (contentType.includes('ogg')) ext = 'ogg';
    else if (contentType.includes('flac')) ext = 'flac';
    else if (contentType.includes('wav')) ext = 'wav';
    else if (contentType.includes('mpeg') || contentType.includes('mp3')) ext = 'mp3';

    const filename = sanitizeDownloadFilename(rawTitle, ext);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    if (contentLength > 0 && Number.isFinite(contentLength)) {
      res.setHeader('Content-Length', String(contentLength));
    }

    const reader = upstream.body.getReader();
    let streamedBytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      streamedBytes += value.byteLength;
      if (streamedBytes > MAX_DOWNLOAD_BYTES) {
        await reader.cancel();
        res.destroy();
        return;
      }
      if (!res.write(value)) {
        await new Promise<void>((resolve) => res.once('drain', resolve));
      }
    }
    res.end();
  } catch (err) {
    if (!res.headersSent) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to download media file right now.',
      });
    } else {
      res.end();
    }
  }
});

app.get('/api/search', async (req, res) => {
  const parsed = searchSchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid search parameters. Query must be 1–120 characters.',
      details: parsed.error.flatten(),
    });
    return;
  }

  const { q, filter, provider, limit } = parsed.data;
  const searchKey = `${q.toLowerCase()}::${filter}::${provider}::${limit}`;
  const cachedSearch = searchCache.get(searchKey);
  if (cachedSearch && cachedSearch.expiresAt > Date.now()) {
    res.json(cachedSearch.payload);
    return;
  }

  const adapters = createProviders();
  const providerList = [
    getLocalProviderInfo(),
    adapters.radio.getInfo(),
    adapters.audius.getInfo(),
    adapters.archive.getInfo(),
    adapters.jamendo.getInfo(),
    adapters.youtube.getInfo(),
    adapters.licensed.getInfo(),
    adapters.future.getInfo(),
  ];

  const tracks: Track[] = [];
  const videos: Track[] = [];
  const artists: Artist[] = [];
  const albums: Album[] = [];
  const warnings: { providerId: SourceProviderId; message: string }[] = [];

  const targetKeys: Array<Exclude<SourceProviderId, 'local'>> =
    provider === 'all'
      ? ['radio', 'audius', 'archive', 'jamendo', 'youtube', 'licensed', 'future']
      : provider === 'local'
      ? []
      : [provider];

  await Promise.all(
    targetKeys.map(async (key) => {
      const adapter = adapters[key];
      const info = adapter.getInfo();
      if (!info.configured) {
        return; // Keep listener-facing search clean without env-var setup banners
      }
      try {
        const result = await adapter.search(q, filter as SearchFilter, limit);
        tracks.push(...result.tracks);
        videos.push(...result.videos);
        artists.push(...result.artists);
        albums.push(...result.albums);
        if (result.warning) {
          warnings.push({ providerId: key, message: result.warning });
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : `Failed to reach ${info.name}.`;
        warnings.push({ providerId: key, message });
      }
    })
  );

  const rankedTracks = filterAndRankSearchTracks(tracks, q);

  const response: ProviderSearchResponse = {
    query: q,
    filter,
    tracks: rankedTracks,
    videos,
    artists,
    albums,
    providers: providerList,
    warnings,
  };

  if (rankedTracks.length > 0 || videos.length > 0 || artists.length > 0) {
    searchCache.set(searchKey, { expiresAt: Date.now() + SEARCH_CACHE_TTL_MS, payload: response });
  }

  res.json(response);
});

app.get('/api/youtube/embed-policy', (req, res) => {
  const videoId = typeof req.query.videoId === 'string' ? req.query.videoId.trim() : '';
  const valid = /^[a-zA-Z0-9_-]{11}$/.test(videoId);
  if (!valid) {
    res.status(400).json({ error: 'Invalid YouTube video ID format.' });
    return;
  }
  res.json({
    videoId,
    embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1&enablejsapi=1`,
    policy: {
      mustRemainVisible: true,
      backgroundAudioAllowed: false,
      audioExtractionAllowed: false,
      offlineDownloadAllowed: false,
      equalizerPipelineAllowed: false,
    },
  });
});

app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

async function startServer() {
  if (!isProd) {
    if (process.env.ENABLE_HMR !== 'true') {
      // Preview environments disable HMR WebSockets; stub /@vite/client with full
      // style-injection and hot-context exports so no failing WebSocket is opened.
      app.get('/@vite/client', (_req, res) => {
        res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function injectQuery(url, queryToInject) {
  if (!url.startsWith('.') && !url.startsWith('/')) return url;
  const [pathname, hash] = url.split('#');
  const [base, search] = pathname.split('?');
  const nextSearch = search ? queryToInject + '&' + search : queryToInject;
  return base + '?' + nextSearch + (hash !== undefined ? '#' + hash : '');
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay extends HTMLElement {}
`);
      });
    }
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: {
        middlewareMode: true,
        hmr: process.env.ENABLE_HMR === 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NEXORA MUSIC server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NEXORA MUSIC server:', err);
  process.exit(1);
});
