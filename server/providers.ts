import type {
  Album,
  Artist,
  CuratedPlaylist,
  ProviderInfo,
  SearchFilter,
  SourceProviderId,
  Track,
} from '../src/types/music.ts';
import {
  computeSearchRelevance,
  expandSearchVariants,
  foldIndicSpelling,
  isLikelyNonMusicItem,
  matchesArtistQuery,
} from '../src/utils/languageCatalog.ts';
import { decryptSaavnMediaUrl } from './jiosaavnDes.ts';

export interface MusicProviderAdapter {
  getInfo(): ProviderInfo;
  search(query: string, filter: SearchFilter, limit: number): Promise<{
    tracks: Track[];
    videos: Track[];
    artists: Artist[];
    albums: Album[];
    warning?: string;
  }>;
}

function parseIsoDuration(iso: string): number {
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso);
  if (!match) return 0;
  return (
    (Number(match[1] || 0) * 3600) +
    (Number(match[2] || 0) * 60) +
    Number(match[3] || 0)
  );
}

function isAllowedPartnerHost(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function safeHttpsUrl(rawUrl?: string): string {
  if (!rawUrl) return '';
  return isAllowedPartnerHost(rawUrl)?.toString() ?? '';
}

function parseFlexibleDuration(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return Math.round(value);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d+(\.\d+)?$/.test(trimmed)) {
      return Math.round(Number(trimmed));
    }
    const parts = trimmed.split(':').map((p) => Number(p));
    if (parts.length === 2 && parts.every(Number.isFinite)) {
      return Math.round(parts[0] * 60 + parts[1]);
    }
    if (parts.length === 3 && parts.every(Number.isFinite)) {
      return Math.round(parts[0] * 3600 + parts[1] * 60 + parts[2]);
    }
  }
  return 0;
}

function firstString(value: unknown, fallback = ''): string {
  if (typeof value === 'string' && value.trim().length > 0) return value.trim();
  if (Array.isArray(value)) {
    const first = value.find((v) => typeof v === 'string' && v.trim().length > 0);
    if (typeof first === 'string') return first.trim();
  }
  return fallback;
}

const RADIO_BROWSER_MIRRORS = [
  'https://de1.api.radio-browser.info',
  'https://nl1.api.radio-browser.info',
  'https://fr1.api.radio-browser.info',
];

interface RadioBrowserStation {
  stationuuid?: string;
  name?: string;
  url?: string;
  url_resolved?: string;
  homepage?: string;
  favicon?: string;
  country?: string;
  countrycode?: string;
  state?: string;
  language?: string;
  tags?: string;
  codec?: string;
  bitrate?: number;
  votes?: number;
  clickcount?: number;
  hls?: number;
  lastcheckok?: number;
  ssl_error?: number;
}

export class RadioBrowserProvider implements MusicProviderAdapter {
  private readonly userAgent = 'NEXORA_MUSIC/1.0';

  getInfo(): ProviderInfo {
    return {
      id: 'radio',
      name: 'Live FM Radio',
      description: '40,000+ live FM & internet radio stations worldwide (India, Hindi, Lo-Fi, Pop, News, Jazz) via Radio Browser API.',
      configured: true,
      status: 'active',
      attribution: 'Live station directory by Radio Browser (radio-browser.info)',
      licenseSummary: 'Direct live public broadcast streams (HTTPS only). Individual broadcasters own stream content.',
      supportsAudio: true,
      supportsVideo: false,
      supportsBackgroundPlayback: true,
      supportsEqualizer: false,
      supportsOfflineDownload: false,
    };
  }

  private async fetchFromMirrors<T>(pathAndQuery: string): Promise<T> {
    let lastError: unknown = new Error('Radio directory mirrors unavailable.');
    for (const mirror of RADIO_BROWSER_MIRRORS) {
      try {
        const res = await fetch(`${mirror}${pathAndQuery}`, {
          headers: {
            Accept: 'application/json',
            'User-Agent': this.userAgent,
          },
          signal: AbortSignal.timeout(6500),
        });
        if (!res.ok) {
          lastError = new Error(`Radio mirror responded with status ${res.status}`);
          continue;
        }
        return (await res.json()) as T;
      } catch (err) {
        lastError = err;
      }
    }
    throw lastError instanceof Error ? lastError : new Error('Unable to reach live FM radio directory.');
  }

  async fetchStations(params: {
    query?: string;
    countryCode?: string;
    tag?: string;
    limit?: number;
  }): Promise<Track[]> {
    const qs = new URLSearchParams({
      order: 'clickcount',
      reverse: 'true',
      hidebroken: 'true',
      limit: String(Math.min(Math.max((params.limit ?? 24) * 2, 10), 60)), // overfetch so HTTPS filtering still leaves rich results
    });

    const trimmedQuery = (params.query ?? '').trim();
    if (trimmedQuery) {
      qs.set('name', trimmedQuery);
    }

    const code = (params.countryCode ?? '').trim().toUpperCase();
    if (code && code !== 'ALL' && /^[A-Z]{2}$/.test(code)) {
      qs.set('countrycode', code);
    }

    const tag = (params.tag ?? '').trim().toLowerCase();
    if (tag && tag !== 'all') {
      qs.set('tag', tag);
    }

    const raw = await this.fetchFromMirrors<RadioBrowserStation[]>(
      `/json/stations/search?${qs.toString()}`
    );

    const maxOut = Math.min(Math.max(params.limit ?? 24, 1), 40);
    const seenUrls = new Set<string>();
    const tracks: Track[] = [];

    for (const st of raw) {
      if (tracks.length >= maxOut) break;
      const uuid = st.stationuuid?.trim() ?? '';
      if (!/^[a-fA-F0-9-]{36}$/.test(uuid)) continue;
      if (st.hls === 1) continue; // Prefer native MP3/AAC streams for universal browser + ExoPlayer playback
      if (st.ssl_error === 1) continue;

      const streamCandidate = st.url_resolved?.trim() || st.url?.trim() || '';
      const safeStream = safeHttpsUrl(streamCandidate);
      if (!safeStream || seenUrls.has(safeStream)) continue;
      seenUrls.add(safeStream);

      const name = (st.name ?? '').trim() || 'Live FM Station';
      const country = (st.country ?? '').trim();
      const countryCode = (st.countrycode ?? '').trim().toUpperCase();
      const language = (st.language ?? '').trim();
      const codec = (st.codec ?? '').trim().toUpperCase();
      const bitrate = Number.isFinite(st.bitrate) && (st.bitrate ?? 0) > 0 ? Math.round(st.bitrate!) : undefined;
      const tagFirst = (st.tags ?? '')
        .split(',')
        .map((t) => t.trim())
        .find((t) => t.length > 0);
      const artistLine = [country || countryCode || 'Live Radio', language || tagFirst].filter(Boolean).join(' · ');

      const rawFavicon = safeHttpsUrl(st.favicon);
      const safeFavicon =
        rawFavicon &&
        !rawFavicon.includes('liveradios.in') &&
        !rawFavicon.includes('bigfmindia.com') &&
        !rawFavicon.includes('mypinata.cloud')
          ? rawFavicon
          : '';

      tracks.push({
        id: `radio_${uuid}`,
        title: name,
        artist: artistLine || 'Live FM Broadcast',
        album: 'Live FM Radio',
        artworkUrl: safeFavicon,
        duration: 0,
        sourceProvider: 'radio',
        sourceId: uuid,
        playbackUrl: safeStream,
        mediaKind: 'audio',
        licenseType: 'Public Live Radio Broadcast',
        isDownloadable: false,
        supportsBackgroundPlayback: true,
        supportsEqualizer: false,
        metadata: {
          isLive: true,
          genre: tagFirst || 'Live Radio',
          country: country || undefined,
          countryCode: countryCode || undefined,
          language: language || undefined,
          bitrate,
          codec: codec || undefined,
          votes: Number.isFinite(st.votes) ? st.votes : undefined,
          stationUrl: safeHttpsUrl(st.homepage) || undefined,
          attribution: `Radio Browser · ${country || 'Global'}`,
        },
      });
    }

    return tracks;
  }

  async registerClick(stationUuid: string): Promise<void> {
    if (!/^[a-fA-F0-9-]{36}$/.test(stationUuid)) return;
    await this.fetchFromMirrors(`/json/url/${encodeURIComponent(stationUuid)}`).catch(() => undefined);
  }

  async search(query: string, filter: SearchFilter, limit: number) {
    if (filter === 'videos' || filter === 'playlists' || filter === 'albums') {
      return { tracks: [], videos: [], artists: [], albums: [] };
    }
    const tracks = await this.fetchStations({ query, limit: Math.min(limit, 10) });
    return {
      tracks,
      videos: [],
      artists: [],
      albums: [],
    };
  }
}

interface AudiusRawTrack {
  id?: string;
  title?: string;
  genre?: string;
  mood?: string;
  duration?: number;
  release_date?: string;
  play_count?: number;
  is_downloadable?: boolean;
  is_stream_gated?: boolean;
  artwork?: { '150x150'?: string; '480x480'?: string; '1000x1000'?: string };
  user?: {
    id?: string;
    name?: string;
    handle?: string;
    bio?: string;
    profile_picture?: { '150x150'?: string; '480x480'?: string };
  };
}

interface AudiusRawPlaylist {
  id?: string;
  playlist_name?: string;
  description?: string;
  total_play_count?: number;
  track_count?: number;
  is_private?: boolean;
  is_delete?: boolean;
  is_stream_gated?: boolean;
  artwork?: { '150x150'?: string; '480x480'?: string; '1000x1000'?: string };
  user?: {
    name?: string;
    handle?: string;
  };
}

function safeAudiusArtwork(raw?: string): string {
  const safe = safeHttpsUrl(raw);
  if (!safe) return '';
  // Skip flaky IPFS/mirror hosts that consistently return 403/502/503/tunnel errors in browsers
  if (
    safe.includes('mypinata.cloud') ||
    safe.includes('zeogrid.com') ||
    safe.includes('mainnet.audiusindex.org') ||
    safe.includes('audius-nodes.com') ||
    safe.includes('audius-creator-10.theblueprint.xyz')
  ) {
    return '';
  }
  return safe;
}

export class AudiusProvider implements MusicProviderAdapter {
  private readonly appName: string;

  constructor(appName?: string) {
    const cleaned = (appName ?? '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
    this.appName = cleaned || 'NEXORA_MUSIC';
  }

  getInfo(): ProviderInfo {
    return {
      id: 'audius',
      name: 'Audius',
      description: 'Decentralized public catalog for independent artists & curated playlists via Audius v1 REST API.',
      configured: true,
      status: 'active',
      attribution: `Streamed via Audius public API (app_name=${this.appName})`,
      licenseSummary: 'Artist-published streaming via Audius. Rights remain with respective creators.',
      supportsAudio: true,
      supportsVideo: false,
      supportsBackgroundPlayback: true,
      supportsEqualizer: false,
      supportsOfflineDownload: false,
    };
  }

  private mapTrack(item: AudiusRawTrack): Track {
    const trackId = item.id!;
    const streamUrl = new URL(`https://api.audius.co/v1/tracks/${encodeURIComponent(trackId)}/stream`);
    streamUrl.searchParams.set('app_name', this.appName);

    const artistName = item.user?.name || item.user?.handle || 'Audius Artist';
    const artworkUrl = safeAudiusArtwork(
      item.artwork?.['480x480'] || item.artwork?.['1000x1000'] || item.artwork?.['150x150']
    );
    const releaseYear = item.release_date
      ? Number(item.release_date.slice(0, 4)) || undefined
      : undefined;

    return {
      id: `audius_${trackId}`,
      title: item.title!,
      artist: artistName,
      album: 'Audius Single',
      artworkUrl,
      duration: parseFlexibleDuration(item.duration),
      sourceProvider: 'audius',
      sourceId: trackId,
      playbackUrl: streamUrl.toString(),
      mediaKind: 'audio',
      licenseType: 'Audius Public Stream (Artist-owned)',
      isDownloadable: Boolean(item.is_downloadable),
      supportsBackgroundPlayback: true,
      supportsEqualizer: false,
      playCount: Number.isFinite(item.play_count) ? item.play_count : undefined,
      metadata: {
        genre: item.genre || item.mood || undefined,
        year: releaseYear,
        attribution: `Audius · ${item.user?.handle ? `@${item.user.handle}` : artistName}`,
      },
    };
  }

  private mapPlaylist(item: AudiusRawPlaylist, moodTag?: string): CuratedPlaylist {
    const playlistId = item.id!;
    return {
      id: `audius_pl_${playlistId}`,
      sourceId: playlistId,
      title: item.playlist_name || 'Curated Playlist',
      description: (item.description ?? '').trim() || 'Community-curated free playlist streaming on Audius.',
      creator: item.user?.name || item.user?.handle || 'Audius Curator',
      artworkUrl: safeAudiusArtwork(
        item.artwork?.['480x480'] || item.artwork?.['1000x1000'] || item.artwork?.['150x150']
      ),
      trackCount: Number.isFinite(item.track_count) ? item.track_count : undefined,
      playCount: Number.isFinite(item.total_play_count) ? item.total_play_count : undefined,
      sourceProvider: 'audius',
      moodTag,
    };
  }

  private filterRawTracks(raw?: AudiusRawTrack[]): AudiusRawTrack[] {
    return (raw ?? []).filter(
      (item) =>
        item.id &&
        /^[a-zA-Z0-9_-]{1,64}$/.test(item.id) &&
        !item.is_stream_gated &&
        Boolean(item.title)
    );
  }

  private filterRawPlaylists(raw?: AudiusRawPlaylist[]): AudiusRawPlaylist[] {
    return (raw ?? []).filter(
      (item) =>
        item.id &&
        /^[a-zA-Z0-9_-]{1,64}$/.test(item.id) &&
        !item.is_private &&
        !item.is_delete &&
        !item.is_stream_gated &&
        Boolean(item.playlist_name)
    );
  }

  async fetchTrendingTracks(genre?: string, limit = 16): Promise<Track[]> {
    const endpoint = new URL('https://api.audius.co/v1/tracks/trending');
    endpoint.searchParams.set('time', 'week');
    endpoint.searchParams.set('app_name', this.appName);
    endpoint.searchParams.set('limit', String(Math.min(Math.max(limit, 1), 25)));
    if (genre && genre.trim()) endpoint.searchParams.set('genre', genre.trim());

    const res = await fetch(endpoint.toString(), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`Audius trending responded with status ${res.status}`);
    const payload = (await res.json()) as { data?: AudiusRawTrack[] };
    return this.filterRawTracks(payload.data).map((t) => this.mapTrack(t));
  }

  async fetchTrendingPlaylists(limit = 12): Promise<CuratedPlaylist[]> {
    const endpoint = new URL('https://api.audius.co/v1/playlists/trending');
    endpoint.searchParams.set('time', 'week');
    endpoint.searchParams.set('app_name', this.appName);
    endpoint.searchParams.set('limit', String(Math.min(Math.max(limit, 1), 20)));

    const res = await fetch(endpoint.toString(), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`Audius playlists responded with status ${res.status}`);
    const payload = (await res.json()) as { data?: AudiusRawPlaylist[] };
    return this.filterRawPlaylists(payload.data).map((p) => this.mapPlaylist(p, 'Trending'));
  }

  async searchPlaylists(query: string, limit = 10, moodTag?: string): Promise<CuratedPlaylist[]> {
    const endpoint = new URL('https://api.audius.co/v1/playlists/search');
    endpoint.searchParams.set('query', query);
    endpoint.searchParams.set('app_name', this.appName);
    endpoint.searchParams.set('limit', String(Math.min(Math.max(limit, 1), 20)));

    const res = await fetch(endpoint.toString(), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`Audius playlist search responded with status ${res.status}`);
    const payload = (await res.json()) as { data?: AudiusRawPlaylist[] };
    return this.filterRawPlaylists(payload.data).map((p) => this.mapPlaylist(p, moodTag));
  }

  async fetchPlaylistTracks(playlistId: string): Promise<Track[]> {
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(playlistId)) {
      throw new Error('Invalid Audius playlist ID.');
    }
    const endpoint = new URL(`https://api.audius.co/v1/playlists/${encodeURIComponent(playlistId)}/tracks`);
    endpoint.searchParams.set('app_name', this.appName);

    const res = await fetch(endpoint.toString(), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) throw new Error(`Audius playlist tracks responded with status ${res.status}`);
    const payload = (await res.json()) as { data?: AudiusRawTrack[] };
    return this.filterRawTracks(payload.data).map((t) => this.mapTrack(t));
  }

  private async searchSingleVariant(query: string, limit: number): Promise<AudiusRawTrack[]> {
    const endpoint = new URL('https://api.audius.co/v1/tracks/search');
    endpoint.searchParams.set('query', query);
    endpoint.searchParams.set('app_name', this.appName);
    endpoint.searchParams.set('limit', String(Math.min(Math.max(limit, 1), 25)));

    const res = await fetch(endpoint.toString(), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      throw new Error(`Audius API responded with status ${res.status}`);
    }

    const payload = (await res.json()) as { data?: AudiusRawTrack[] };
    return this.filterRawTracks(payload.data);
  }

  async search(query: string, filter: SearchFilter, limit: number) {
    if (filter === 'videos' || filter === 'playlists') {
      return { tracks: [], videos: [], artists: [], albums: [] };
    }

    const variants = expandSearchVariants(query, 3);
    const settled = await Promise.allSettled(
      variants.map((variant) => this.searchSingleVariant(variant, Math.max(limit, 20)))
    );

    const hasFulfilled = settled.some((r) => r.status === 'fulfilled');
    if (!hasFulfilled) {
      const firstErr = settled.find((r) => r.status === 'rejected') as PromiseRejectedResult | undefined;
      throw firstErr?.reason instanceof Error
        ? firstErr.reason
        : new Error('Audius API is temporarily unavailable.');
    }

    const seenIds = new Set<string>();
    const items: AudiusRawTrack[] = [];
    for (const r of settled) {
      if (r.status !== 'fulfilled') continue;
      for (const item of r.value) {
        if (!item.id || seenIds.has(item.id)) continue;
        seenIds.add(item.id);
        items.push(item);
      }
    }

    const allMapped = items.map((item) => this.mapTrack(item));
    const scoredTracks = allMapped
      .map((track) => ({ track, score: computeSearchRelevance(track, query) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score);

    const tracks: Track[] = scoredTracks.slice(0, Math.min(Math.max(limit, 1), 25)).map((e) => e.track);
    const matchedArtistNames = new Set(tracks.map((t) => t.artist.toLowerCase()));

    const artistMap = new Map<string, Artist>();
    for (const item of items) {
      const userId = item.user?.id;
      const artistName = item.user?.name || item.user?.handle || '';
      if (!userId || !artistName || artistMap.has(userId)) continue;
      const genre = item.genre || 'Independent';
      // Only expose singers who actually match the query or have a relevant track in results
      if (
        !matchesArtistQuery(artistName, genre, query) &&
        !matchedArtistNames.has(artistName.toLowerCase())
      ) {
        continue;
      }
      artistMap.set(userId, {
        id: `audius_artist_${userId}`,
        name: artistName,
        artworkUrl: safeAudiusArtwork(
          item.user?.profile_picture?.['480x480'] ||
            item.user?.profile_picture?.['150x150'] ||
            item.artwork?.['480x480']
        ),
        genre,
        bio: item.user?.bio || 'Independent artist streaming via Audius.',
        sourceProvider: 'audius',
      });
    }

    return {
      tracks,
      videos: [],
      artists: Array.from(artistMap.values()),
      albums: [],
    };
  }
}

export class InternetArchiveProvider implements MusicProviderAdapter {
  getInfo(): ProviderInfo {
    return {
      id: 'archive',
      name: 'Internet Archive',
      description: 'Public audio items, live recordings, and open collections via official archive.org APIs.',
      configured: true,
      status: 'active',
      attribution: 'Hosted by Internet Archive (archive.org)',
      licenseSummary: 'Respect each item’s creator credit & licenseurl (Public Domain, CC, or Live Music Archive).',
      supportsAudio: true,
      supportsVideo: false,
      supportsBackgroundPlayback: true,
      supportsEqualizer: false,
      supportsOfflineDownload: false,
    };
  }

  async search(query: string, filter: SearchFilter, limit: number) {
    if (filter === 'videos' || filter === 'playlists') {
      return { tracks: [], videos: [], artists: [], albums: [] };
    }

    const variants = expandSearchVariants(query, 3)
      .map((v) => v.replace(/[()[\]{}"\\:]/g, ' ').trim())
      .filter(Boolean);
    if (variants.length === 0) {
      return { tracks: [], videos: [], artists: [], albums: [] };
    }

    const titleClauses = variants.map((v) => `title:("${v}")`).join(' OR ');
    const creatorClauses = variants.map((v) => `creator:("${v}")`).join(' OR ');
    const archiveQuery =
      `mediatype:audio AND (${titleClauses} OR ${creatorClauses})` +
      ` AND -collection:(gov.uscourts OR librivoxaudio OR audio_bookspoetry OR newsandpublicaffairs)`;

    const searchUrl = new URL('https://archive.org/advancedsearch.php');
    searchUrl.searchParams.set('q', archiveQuery);
    searchUrl.searchParams.append('fl[]', 'identifier');
    searchUrl.searchParams.append('fl[]', 'title');
    searchUrl.searchParams.append('fl[]', 'creator');
    searchUrl.searchParams.append('fl[]', 'year');
    searchUrl.searchParams.append('fl[]', 'licenseurl');
    searchUrl.searchParams.append('fl[]', 'collection');
    searchUrl.searchParams.append('fl[]', 'subject');
    searchUrl.searchParams.append('sort[]', 'downloads desc');
    searchUrl.searchParams.set('rows', String(Math.min(Math.max(limit, 6), 14)));
    searchUrl.searchParams.set('page', '1');
    searchUrl.searchParams.set('output', 'json');

    const res = await fetch(searchUrl.toString(), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      throw new Error(`Internet Archive search responded with status ${res.status}`);
    }

    const payload = (await res.json()) as {
      response?: {
        docs?: Array<{
          identifier?: string;
          title?: string | string[];
          creator?: string | string[];
          year?: number | string;
          licenseurl?: string;
          collection?: string | string[];
          subject?: string | string[];
        }>;
      };
    };

    const docs = (payload.response?.docs ?? []).filter((doc) => {
      if (!doc.identifier || !/^[a-zA-Z0-9._-]{1,120}$/.test(doc.identifier)) return false;
      const itemTitle = firstString(doc.title, doc.identifier);
      const collectionStr = Array.isArray(doc.collection) ? doc.collection.join(' ') : doc.collection ?? '';
      return !isLikelyNonMusicItem(`${itemTitle} ${collectionStr}`, doc.identifier);
    });

    const tracks: Track[] = [];
    const albums: Album[] = [];
    const artistMap = new Map<string, Artist>();
    const foldedQuery = foldIndicSpelling(query);

    await Promise.all(
      docs.slice(0, 8).map(async (doc) => {
        const identifier = doc.identifier!;
        try {
          const metaRes = await fetch(
            `https://archive.org/metadata/${encodeURIComponent(identifier)}/files`,
            {
              headers: { Accept: 'application/json' },
              signal: AbortSignal.timeout(6000),
            }
          );
          if (!metaRes.ok) return;

          const meta = (await metaRes.json()) as {
            result?: Array<{
              name?: string;
              title?: string;
              artist?: string;
              album?: string;
              format?: string;
              length?: string | number;
              size?: string | number;
            }>;
          };

          const files = (meta.result ?? []).filter((f) => {
            const name = (f.name ?? '').toLowerCase();
            return (
              f.name &&
              !name.includes('__ia_') &&
              (name.endsWith('.mp3') || name.endsWith('.ogg'))
            );
          });
          if (files.length === 0) return;

          // Prefer a full-length song whose title/filename matches the search query
          const rankedFiles = files
            .map((f) => {
              const dur = parseFlexibleDuration(f.length);
              const text = foldIndicSpelling(`${f.title ?? ''} ${f.name ?? ''}`);
              let score = 0;
              if (foldedQuery && text.includes(foldedQuery)) score += 60;
              if (dur >= 90 && dur <= 480) score += 35;
              else if (dur >= 60 && dur <= 900) score += 20;
              else if (dur > 0 && dur < 45) score -= 40;
              else if (dur > 1500) score -= 40;
              if ((f.name ?? '').toLowerCase().endsWith('.mp3')) score += 5;
              return { file: f, score };
            })
            .sort((a, b) => b.score - a.score);

          const playable = rankedFiles[0]?.file;
          if (!playable?.name) return;

          const encodedPath = playable.name
            .split('/')
            .map((segment) => encodeURIComponent(segment))
            .join('/');
          const playbackUrl = safeHttpsUrl(
            `https://archive.org/download/${encodeURIComponent(identifier)}/${encodedPath}`
          );
          if (!playbackUrl) return;

          const artworkUrl = safeHttpsUrl(
            `https://archive.org/services/img/${encodeURIComponent(identifier)}`
          );
          const itemTitle = firstString(doc.title, identifier);
          const creator = firstString(doc.creator, 'Internet Archive Contributor');
          const trackTitle = playable.title?.trim() || itemTitle;
          const collectionLabel = firstString(doc.collection, 'archive.org');
          const genre = firstString(doc.subject) || undefined;
          const year = Number(doc.year) || undefined;
          const licenseUrl = safeHttpsUrl(doc.licenseurl);
          const licenseType = licenseUrl || `Internet Archive (${collectionLabel})`;
          const trackId = `archive_${identifier}`;

          const mappedTrack: Track = {
            id: trackId,
            title: trackTitle,
            artist: playable.artist?.trim() || creator,
            album: playable.album?.trim() || itemTitle,
            artworkUrl,
            duration: parseFlexibleDuration(playable.length),
            sourceProvider: 'archive',
            sourceId: identifier,
            playbackUrl,
            mediaKind: 'audio',
            licenseType,
            isDownloadable: false,
            supportsBackgroundPlayback: true,
            supportsEqualizer: false,
            metadata: {
              genre,
              year,
              format: playable.format,
              fileSize: playable.size ? Number(playable.size) || undefined : undefined,
              attribution: `Internet Archive · ${identifier}`,
            },
          };

          if (computeSearchRelevance(mappedTrack, query) <= 0) return;

          tracks.push(mappedTrack);

          albums.push({
            id: `archive_album_${identifier}`,
            title: itemTitle,
            artist: creator,
            artworkUrl,
            year: year || new Date().getFullYear(),
            genre: genre || 'Archive Audio',
            sourceProvider: 'archive',
            trackIds: [trackId],
            licenseType,
          });

          if (!artistMap.has(creator) && matchesArtistQuery(creator, genre || '', query)) {
            artistMap.set(creator, {
              id: `archive_artist_${identifier}`,
              name: creator,
              artworkUrl,
              genre: genre || 'Archive Audio',
              bio: 'Creator indexed from Internet Archive audio collections.',
              sourceProvider: 'archive',
            });
          }
        } catch {
          // Skip individual slow/unavailable archive item without failing the entire search.
        }
      })
    );

    return {
      tracks,
      videos: [],
      artists: Array.from(artistMap.values()),
      albums,
    };
  }
}

export class JamendoProvider implements MusicProviderAdapter {
  private readonly clientId: string;

  constructor(clientId?: string) {
    this.clientId = (clientId ?? '').trim();
  }

  getInfo(): ProviderInfo {
    const configured = this.clientId.length > 0;
    return {
      id: 'jamendo',
      name: 'Jamendo',
      description: 'Independent music licensed under Creative Commons via the official Jamendo API v3.0.',
      configured,
      status: configured ? 'active' : 'unconfigured',
      attribution: 'Music provided by Jamendo (Creative Commons)',
      licenseSummary: 'Creative Commons licensed streaming & permitted downloads only.',
      supportsAudio: true,
      supportsVideo: false,
      supportsBackgroundPlayback: true,
      supportsEqualizer: false, // cross-origin audio without CORS headers may bypass Web Audio EQ safely
      supportsOfflineDownload: false,
      configHint: configured
        ? undefined
        : 'Set JAMENDO_CLIENT_ID in server environment variables to enable live Jamendo search.',
    };
  }

  async search(query: string, filter: SearchFilter, limit: number) {
    if (!this.clientId) {
      return {
        tracks: [],
        videos: [],
        artists: [],
        albums: [],
        warning: 'Jamendo is not configured. Add JAMENDO_CLIENT_ID on the server to search Creative Commons tracks.',
      };
    }
    if (filter === 'videos') {
      return { tracks: [], videos: [], artists: [], albums: [] };
    }

    const endpoint = new URL('https://api.jamendo.com/v3.0/tracks/');
    endpoint.searchParams.set('client_id', this.clientId);
    endpoint.searchParams.set('format', 'json');
    endpoint.searchParams.set('limit', String(Math.min(Math.max(limit, 1), 25)));
    endpoint.searchParams.set('search', query);
    endpoint.searchParams.set('audioformat', 'mp32');
    endpoint.searchParams.set('include', 'licenses+musicinfo');

    const res = await fetch(endpoint.toString(), { signal: AbortSignal.timeout(8000) });
    if (!res.ok) {
      throw new Error(`Jamendo API responded with status ${res.status}`);
    }
    const payload = (await res.json()) as {
      headers?: { status?: string; error_message?: string };
      results?: Array<{
        id: string;
        name: string;
        artist_name: string;
        artist_id: string;
        album_name: string;
        album_id: string;
        album_image?: string;
        image?: string;
        duration: number;
        audio?: string;
        audiodownload_allowed?: boolean;
        license_ccurl?: string;
        releasedate?: string;
        musicinfo?: { tags?: { genres?: string[] } };
      }>;
    };

    if (payload.headers?.status === 'failed') {
      throw new Error(payload.headers.error_message || 'Jamendo returned an error.');
    }

    const items = payload.results ?? [];
    const tracks: Track[] = items
      .filter((item) => Boolean(item.audio))
      .map((item) => ({
        id: `jamendo_${item.id}`,
        title: item.name,
        artist: item.artist_name,
        album: item.album_name || 'Single',
        artworkUrl: item.album_image || item.image || '',
        duration: Number(item.duration) || 0,
        sourceProvider: 'jamendo',
        sourceId: String(item.id),
        playbackUrl: item.audio,
        mediaKind: 'audio',
        licenseType: item.license_ccurl || 'Creative Commons (Jamendo)',
        isDownloadable: Boolean(item.audiodownload_allowed),
        supportsBackgroundPlayback: true,
        supportsEqualizer: false,
        metadata: {
          genre: item.musicinfo?.tags?.genres?.[0],
          year: item.releasedate ? Number(item.releasedate.slice(0, 4)) || undefined : undefined,
          attribution: 'Jamendo API v3.0',
        },
      }));

    const artistMap = new Map<string, Artist>();
    const albumMap = new Map<string, Album>();
    for (const item of items) {
      if (!artistMap.has(item.artist_id)) {
        artistMap.set(item.artist_id, {
          id: `jamendo_artist_${item.artist_id}`,
          name: item.artist_name,
          artworkUrl: item.image || item.album_image || '',
          genre: item.musicinfo?.tags?.genres?.[0] || 'Independent',
          bio: 'Independent artist indexed via the official Jamendo API.',
          sourceProvider: 'jamendo',
        });
      }
      if (item.album_id && !albumMap.has(item.album_id)) {
        albumMap.set(item.album_id, {
          id: `jamendo_album_${item.album_id}`,
          title: item.album_name || 'Release',
          artist: item.artist_name,
          artworkUrl: item.album_image || item.image || '',
          year: item.releasedate ? Number(item.releasedate.slice(0, 4)) || new Date().getFullYear() : new Date().getFullYear(),
          genre: item.musicinfo?.tags?.genres?.[0] || 'Independent',
          sourceProvider: 'jamendo',
          trackIds: [`jamendo_${item.id}`],
          licenseType: item.license_ccurl || 'Creative Commons',
        });
      }
    }

    return {
      tracks,
      videos: [],
      artists: Array.from(artistMap.values()),
      albums: Array.from(albumMap.values()),
    };
  }
}

function parseLengthText(text?: string): number {
  if (!text) return 0;
  const parts = text.trim().split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

function collectVideoRenderers(node: unknown, out: Array<Record<string, unknown>>, limit: number): void {
  if (!node || typeof node !== 'object' || out.length >= limit) return;
  if (Array.isArray(node)) {
    for (const item of node) {
      collectVideoRenderers(item, out, limit);
      if (out.length >= limit) return;
    }
    return;
  }
  const obj = node as Record<string, unknown>;
  if (obj.videoRenderer && typeof obj.videoRenderer === 'object') {
    out.push(obj.videoRenderer as Record<string, unknown>);
    if (out.length >= limit) return;
  }
  for (const val of Object.values(obj)) {
    if (val && typeof val === 'object') {
      collectVideoRenderers(val, out, limit);
      if (out.length >= limit) return;
    }
  }
}

export class YouTubeDataProvider implements MusicProviderAdapter {
  private readonly apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = (apiKey ?? '').trim();
  }

  getInfo(): ProviderInfo {
    return {
      id: 'youtube',
      name: 'YouTube Music & Videos',
      description: 'Public music video discovery played strictly in the official visible YouTube embedded player.',
      configured: true,
      status: 'active',
      attribution: this.apiKey
        ? 'Video search & playback powered by YouTube API Services'
        : 'Public YouTube video search · Official Embedded Player',
      licenseSummary: 'Foreground embedded audiovisual playback only. No extraction, downloads, or background audio.',
      supportsAudio: false,
      supportsVideo: true,
      supportsBackgroundPlayback: false,
      supportsEqualizer: false,
      supportsOfflineDownload: false,
    };
  }

  private async searchPublicYouTube(query: string, limit: number): Promise<Track[]> {
    const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
    const res = await fetch(searchUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      throw new Error(`YouTube search responded with status ${res.status}`);
    }
    const html = await res.text();
    const match = html.match(/var ytInitialData = (\{.+?\});<\/script>/);
    if (!match?.[1]) return [];

    const data = JSON.parse(match[1]) as unknown;
    const renderers: Array<Record<string, unknown>> = [];
    collectVideoRenderers(data, renderers, Math.min(Math.max(limit, 1), 18));

    const seen = new Set<string>();
    const videos: Track[] = [];
    for (const r of renderers) {
      const videoId = typeof r.videoId === 'string' ? r.videoId : '';
      if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId) || seen.has(videoId)) continue;
      seen.add(videoId);

      const titleObj = r.title as { runs?: Array<{ text?: string }>; simpleText?: string } | undefined;
      const title =
        titleObj?.runs?.map((x) => x.text ?? '').join('').trim() ||
        titleObj?.simpleText?.trim() ||
        'YouTube Video';

      const ownerObj =
        (r.ownerText as { runs?: Array<{ text?: string }> } | undefined) ||
        (r.longBylineText as { runs?: Array<{ text?: string }> } | undefined);
      const channel = ownerObj?.runs?.[0]?.text?.trim() || 'YouTube';

      const thumbList = (r.thumbnail as { thumbnails?: Array<{ url?: string }> } | undefined)?.thumbnails ?? [];
      const artworkUrl =
        thumbList[thumbList.length - 1]?.url ||
        `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

      const lengthObj = r.lengthText as { simpleText?: string } | undefined;
      const duration = parseLengthText(lengthObj?.simpleText);

      videos.push({
        id: `youtube_${videoId}`,
        title,
        artist: channel,
        album: 'YouTube Video',
        artworkUrl,
        duration,
        sourceProvider: 'youtube',
        sourceId: videoId,
        mediaKind: 'video',
        licenseType: 'YouTube Standard Embed (Policy Compliant)',
        isDownloadable: false,
        supportsBackgroundPlayback: false,
        supportsEqualizer: false,
        metadata: {
          channelTitle: channel,
          attribution: 'Official YouTube Embedded Player',
        },
      });
    }
    return videos;
  }

  async search(query: string, filter: SearchFilter, limit: number) {
    if (filter !== 'all' && filter !== 'videos' && filter !== 'songs') {
      return { tracks: [], videos: [], artists: [], albums: [] };
    }
    if (!this.apiKey) {
      const videos = await this.searchPublicYouTube(query, limit);
      return { tracks: [], videos, artists: [], albums: [] };
    }

    const searchUrl = new URL('https://www.googleapis.com/youtube/v3/search');
    searchUrl.searchParams.set('part', 'snippet');
    searchUrl.searchParams.set('type', 'video');
    searchUrl.searchParams.set('videoEmbeddable', 'true');
    searchUrl.searchParams.set('videoCategoryId', '10'); // Music category
    searchUrl.searchParams.set('maxResults', String(Math.min(Math.max(limit, 1), 15)));
    searchUrl.searchParams.set('q', query);
    searchUrl.searchParams.set('key', this.apiKey);

    const searchRes = await fetch(searchUrl.toString(), { signal: AbortSignal.timeout(8000) });
    if (!searchRes.ok) {
      throw new Error(`YouTube Data API responded with status ${searchRes.status}`);
    }
    const searchData = (await searchRes.json()) as {
      items?: Array<{
        id?: { videoId?: string };
        snippet?: {
          title?: string;
          channelTitle?: string;
          description?: string;
          thumbnails?: {
            high?: { url?: string };
            medium?: { url?: string };
          };
        };
      }>;
    };

    const rawItems = (searchData.items ?? []).filter((i) => i.id?.videoId && /^[a-zA-Z0-9_-]{11}$/.test(i.id.videoId));
    if (rawItems.length === 0) {
      return { tracks: [], videos: [], artists: [], albums: [] };
    }

    const durations = new Map<string, number>();
    try {
      const ids = rawItems.map((i) => i.id!.videoId!).join(',');
      const detailsUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
      detailsUrl.searchParams.set('part', 'contentDetails');
      detailsUrl.searchParams.set('id', ids);
      detailsUrl.searchParams.set('key', this.apiKey);
      const detailsRes = await fetch(detailsUrl.toString(), { signal: AbortSignal.timeout(6000) });
      if (detailsRes.ok) {
        const detailsJson = (await detailsRes.json()) as {
          items?: Array<{ id?: string; contentDetails?: { duration?: string } }>;
        };
        for (const d of detailsJson.items ?? []) {
          if (d.id && d.contentDetails?.duration) {
            durations.set(d.id, parseIsoDuration(d.contentDetails.duration));
          }
        }
      }
    } catch {
      // Duration lookup is optional; preserve search results safely.
    }

    const videos: Track[] = rawItems.map((item) => {
      const videoId = item.id!.videoId!;
      const title = item.snippet?.title || 'YouTube Video';
      const channel = item.snippet?.channelTitle || 'YouTube Artist';
      return {
        id: `youtube_${videoId}`,
        title,
        artist: channel,
        album: 'YouTube Video',
        artworkUrl: item.snippet?.thumbnails?.high?.url || item.snippet?.thumbnails?.medium?.url || '',
        duration: durations.get(videoId) ?? 0,
        sourceProvider: 'youtube',
        sourceId: videoId,
        mediaKind: 'video',
        licenseType: 'YouTube Standard Embed (Policy Compliant)',
        isDownloadable: false,
        supportsBackgroundPlayback: false,
        supportsEqualizer: false,
        metadata: {
          channelTitle: channel,
          description: item.snippet?.description,
          attribution: 'Official YouTube Embedded Player',
        },
      };
    });

    return { tracks: [], videos, artists: [], albums: [] };
  }
}

export class LicensedCatalogProvider implements MusicProviderAdapter {
  private readonly apiUrl: string;
  private readonly apiKey: string;

  constructor(apiUrl?: string, apiKey?: string) {
    this.apiUrl = (apiUrl ?? '').trim();
    this.apiKey = (apiKey ?? '').trim();
  }

  getInfo(): ProviderInfo {
    const validUrl = this.apiUrl ? isAllowedPartnerHost(this.apiUrl) : null;
    const configured = Boolean(validUrl && this.apiKey.length > 0);
    return {
      id: 'licensed',
      name: 'Licensed Partner Catalog',
      description: 'Connect an authorized label, aggregator, or direct-licensing catalog API via HTTPS.',
      configured,
      status: configured ? 'active' : 'unconfigured',
      attribution: 'Partner-issued licensed catalog',
      licenseSummary: 'Commercial/direct license governed by partner agreement.',
      supportsAudio: true,
      supportsVideo: false,
      supportsBackgroundPlayback: true,
      supportsEqualizer: false,
      supportsOfflineDownload: false,
      configHint: configured
        ? undefined
        : 'Set LICENSED_CATALOG_API_URL (HTTPS) and LICENSED_CATALOG_API_KEY on the server.',
    };
  }

  async search() {
    if (!this.getInfo().configured) {
      return {
        tracks: [],
        videos: [],
        artists: [],
        albums: [],
      };
    }
    return {
      tracks: [],
      videos: [],
      artists: [],
      albums: [],
      warning: 'Licensed partner adapter endpoint is configured. Map your partner JSON schema inside server/providers.ts.',
    };
  }
}

export class FutureAuthorizedProvider implements MusicProviderAdapter {
  private readonly name: string;
  private readonly apiUrl: string;

  constructor(name?: string, apiUrl?: string) {
    this.name = (name ?? '').trim() || 'Future Authorized Provider';
    this.apiUrl = (apiUrl ?? '').trim();
  }

  getInfo(): ProviderInfo {
    const configured = Boolean(this.apiUrl && isAllowedPartnerHost(this.apiUrl));
    return {
      id: 'future',
      name: this.name,
      description: 'Extensible adapter contract reserved for additional authorized streaming or podcast APIs.',
      configured,
      status: configured ? 'active' : 'unconfigured',
      attribution: 'Authorized third-party provider',
      licenseSummary: 'Requires explicit partner license and API credentials.',
      supportsAudio: true,
      supportsVideo: false,
      supportsBackgroundPlayback: true,
      supportsEqualizer: false,
      supportsOfflineDownload: false,
      configHint: configured
        ? undefined
        : 'Configure FUTURE_PROVIDER_NAME, FUTURE_PROVIDER_API_URL, and FUTURE_PROVIDER_API_KEY on the server.',
    };
  }

  async search() {
    return { tracks: [], videos: [], artists: [], albums: [] };
  }
}

export function getLocalProviderInfo(): ProviderInfo {
  return {
    id: 'local',
    name: 'Local & Offline Library',
    description: 'User-owned audio files (MP3, AAC, M4A, WAV, FLAC, OGG) stored in browser IndexedDB, plus synthesized demo tracks.',
    configured: true,
    status: 'active',
    attribution: 'User-owned files & Nexora locally synthesized starter audio',
    licenseSummary: 'Personal offline playback with full Web Audio EQ and Media Session support.',
    supportsAudio: true,
    supportsVideo: false,
    supportsBackgroundPlayback: true,
    supportsEqualizer: true,
    supportsOfflineDownload: true,
  };
}

function decodeSaavnEntities(value?: string): string {
  if (!value) return '';
  return value
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#039;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

export class JioSaavnProvider implements MusicProviderAdapter {
  getInfo(): ProviderInfo {
    return {
      id: 'jiosaavn',
      name: 'JioSaavn Catalog',
      description: 'Hindi, Punjabi, Bhojpuri, South Indian & English songs with 320kbps AAC streaming and offline vault caching.',
      configured: true,
      status: 'active',
      attribution: 'JioSaavn Public Catalog (Personal Mode)',
      licenseSummary: 'Personal local use only.',
      supportsAudio: true,
      supportsVideo: false,
      supportsBackgroundPlayback: true,
      supportsEqualizer: false,
      supportsOfflineDownload: true,
    };
  }

  async search(query: string, filter: SearchFilter, limit: number) {
    if (filter === 'videos' || filter === 'playlists') {
      return { tracks: [], videos: [], artists: [], albums: [] };
    }

    const endpoint = new URL('https://www.jiosaavn.com/api.php');
    endpoint.searchParams.set('__call', 'search.getResults');
    endpoint.searchParams.set('_format', 'json');
    endpoint.searchParams.set('_marker', '0');
    endpoint.searchParams.set('cc', 'in');
    endpoint.searchParams.set('includeMetaTags', '1');
    endpoint.searchParams.set('q', query);
    endpoint.searchParams.set('n', String(Math.min(Math.max(limit, 8), 25)));

    const res = await fetch(endpoint.toString(), {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      throw new Error(`JioSaavn API responded with status ${res.status}`);
    }

    const payload = (await res.json()) as {
      results?: Array<{
        id?: string;
        song?: string;
        title?: string;
        album?: string;
        primary_artists?: string;
        singers?: string;
        image?: string;
        encrypted_media_url?: string;
        more_info?: {
          duration?: string | number;
          singers?: string;
          language?: string;
          year?: string | number;
          label?: string;
        };
      }>;
    };

    const tracks: Track[] = [];
    const artistMap = new Map<string, Artist>();

    for (const item of payload.results ?? []) {
      const id = String(item.id ?? '').trim();
      const enc = item.encrypted_media_url;
      if (!id || !enc) continue;
      const playbackUrl = decryptSaavnMediaUrl(enc);
      if (!playbackUrl.startsWith('https://')) continue;

      const title = decodeSaavnEntities(item.song || item.title) || 'Untitled';
      const artist =
        decodeSaavnEntities(item.primary_artists || item.more_info?.singers || item.singers) ||
        'Unknown Artist';
      const album = decodeSaavnEntities(item.album) || 'Single';
      const artworkUrl = (item.image || '')
        .replace(/150x150/i, '500x500')
        .replace(/^http:\/\//i, 'https://');
      const duration = Number(item.more_info?.duration) || 0;

      tracks.push({
        id: `jiosaavn_${id}`,
        title,
        artist,
        album,
        artworkUrl,
        duration,
        sourceProvider: 'jiosaavn',
        sourceId: id,
        playbackUrl,
        mediaKind: 'audio',
        licenseType: 'JioSaavn 320kbps AAC (Personal Mode)',
        isDownloadable: true,
        supportsBackgroundPlayback: true,
        supportsEqualizer: false,
        playCount: 10000,
        metadata: {
          language: item.more_info?.language,
          year: item.more_info?.year ? Number(item.more_info.year) || undefined : undefined,
          attribution: item.more_info?.label || 'JioSaavn',
        },
      });

      const primaryArtist = artist.split(',')[0]?.trim();
      if (primaryArtist && !artistMap.has(primaryArtist.toLowerCase())) {
        artistMap.set(primaryArtist.toLowerCase(), {
          id: `jiosaavn_artist_${encodeURIComponent(primaryArtist.toLowerCase())}`,
          name: primaryArtist,
          artworkUrl,
          genre: item.more_info?.language || 'Indian Music',
          bio: `${primaryArtist} on JioSaavn`,
          sourceProvider: 'jiosaavn',
        });
      }
    }

    return {
      tracks,
      videos: [],
      artists: Array.from(artistMap.values()),
      albums: [],
    };
  }

  async searchPlaylists(query: string, limit = 10, moodTag?: string): Promise<CuratedPlaylist[]> {
    const endpoint = new URL('https://www.jiosaavn.com/api.php');
    endpoint.searchParams.set('__call', 'search.getPlaylistResults');
    endpoint.searchParams.set('_format', 'json');
    endpoint.searchParams.set('_marker', '0');
    endpoint.searchParams.set('cc', 'in');
    endpoint.searchParams.set('q', query);
    endpoint.searchParams.set('n', String(Math.min(Math.max(limit, 4), 16)));

    const res = await fetch(endpoint.toString(), {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];

    const payload = (await res.json()) as {
      results?: Array<{
        listid?: string;
        listname?: string;
        image?: string;
        count?: string | number;
        firstname?: string;
        language?: string;
      }>;
    };

    const out: CuratedPlaylist[] = [];
    for (const item of payload.results ?? []) {
      const id = String(item.listid ?? '').trim();
      const title = decodeSaavnEntities(item.listname);
      if (!id || !title) continue;
      out.push({
        id: `jiosaavn_pl_${id}`,
        sourceId: id,
        sourceProvider: 'jiosaavn',
        title,
        creator: decodeSaavnEntities(item.firstname) || 'JioSaavn',
        description: item.language ? `${item.language} curated mix` : 'Curated JioSaavn playlist',
        artworkUrl: (item.image || '')
          .replace(/150x150/i, '500x500')
          .replace(/^http:\/\//i, 'https://'),
        trackCount: Number(item.count) || 0,
        moodTag: moodTag || item.language || 'Featured',
      });
    }
    return out;
  }

  async fetchPlaylistTracks(listId: string): Promise<Track[]> {
    const cleanId = listId.replace(/^jiosaavn_pl_/, '').trim();
    if (!/^[0-9]{1,20}$/.test(cleanId)) {
      throw new Error('Invalid JioSaavn playlist ID.');
    }
    const endpoint = new URL('https://www.jiosaavn.com/api.php');
    endpoint.searchParams.set('__call', 'playlist.getDetails');
    endpoint.searchParams.set('_format', 'json');
    endpoint.searchParams.set('_marker', '0');
    endpoint.searchParams.set('cc', 'in');
    endpoint.searchParams.set('listid', cleanId);

    const res = await fetch(endpoint.toString(), {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) throw new Error(`JioSaavn playlist details responded with ${res.status}`);

    const payload = (await res.json()) as {
      songs?: Array<{
        id?: string;
        song?: string;
        title?: string;
        album?: string;
        primary_artists?: string;
        singers?: string;
        image?: string;
        encrypted_media_url?: string;
        duration?: string | number;
        language?: string;
        year?: string | number;
        label?: string;
      }>;
    };

    const tracks: Track[] = [];
    for (const item of payload.songs ?? []) {
      const id = String(item.id ?? '').trim();
      const enc = item.encrypted_media_url;
      if (!id || !enc) continue;
      const playbackUrl = decryptSaavnMediaUrl(enc);
      if (!playbackUrl.startsWith('https://')) continue;

      tracks.push({
        id: `jiosaavn_${id}`,
        title: decodeSaavnEntities(item.song || item.title) || 'Untitled',
        artist: decodeSaavnEntities(item.primary_artists || item.singers) || 'Unknown Artist',
        album: decodeSaavnEntities(item.album) || 'Single',
        artworkUrl: (item.image || '')
          .replace(/150x150/i, '500x500')
          .replace(/^http:\/\//i, 'https://'),
        duration: Number(item.duration) || 0,
        sourceProvider: 'jiosaavn',
        sourceId: id,
        playbackUrl,
        mediaKind: 'audio',
        licenseType: 'JioSaavn 320kbps AAC (Personal Mode)',
        isDownloadable: true,
        supportsBackgroundPlayback: true,
        supportsEqualizer: false,
        playCount: 10000,
        metadata: {
          language: item.language,
          year: item.year ? Number(item.year) || undefined : undefined,
          attribution: item.label || 'JioSaavn',
        },
      });
    }
    return tracks;
  }
}

export function createProviders(): Record<Exclude<SourceProviderId, 'local'>, MusicProviderAdapter> {
  return {
    radio: new RadioBrowserProvider(),
    jiosaavn: new JioSaavnProvider(),
    audius: new AudiusProvider(process.env.AUDIUS_APP_NAME),
    archive: new InternetArchiveProvider(),
    jamendo: new JamendoProvider(process.env.JAMENDO_CLIENT_ID),
    youtube: new YouTubeDataProvider(process.env.YOUTUBE_DATA_API_KEY),
    licensed: new LicensedCatalogProvider(
      process.env.LICENSED_CATALOG_API_URL,
      process.env.LICENSED_CATALOG_API_KEY
    ),
    future: new FutureAuthorizedProvider(
      process.env.FUTURE_PROVIDER_NAME,
      process.env.FUTURE_PROVIDER_API_URL
    ),
  };
}
