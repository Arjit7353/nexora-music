import type { MoodFilterId, Track } from '../types/music';

export interface TasteProfile {
  genres: Record<string, number>;
  artists: Record<string, number>;
  moods: Record<string, number>;
  providers: Record<string, number>;
  downloadedTrackIds: string[];
  completedTrackIds: Record<string, number>;
  recentQueries: string[];
  skippedTrackIds: Record<string, number>;
  totalEvents: number;
  updatedAt: string;
}

export interface RecommendedTrack {
  track: Track;
  score: number;
  reason: string;
}

export const TASTE_STORAGE_KEY = 'nexora_taste_profile_v1';

export const MOOD_OPTIONS: Array<{ id: MoodFilterId; label: string; query: string }> = [
  { id: 'for-you', label: 'For You', query: '' },
  { id: 'hindi', label: 'Hindi & India', query: 'hindi bollywood' },
  { id: 'chill', label: 'Chill', query: 'chill lofi' },
  { id: 'energize', label: 'Energize', query: 'electronic dance' },
  { id: 'romantic', label: 'Romantic', query: 'romantic love songs' },
  { id: 'focus', label: 'Focus & Lo-Fi', query: 'lofi study beats' },
  { id: 'workout', label: 'Workout', query: 'workout hip hop bass' },
  { id: 'party', label: 'Party', query: 'party club remix' },
  { id: 'retro', label: 'Retro', query: 'retro classic 90s' },
];

export function createEmptyTasteProfile(): TasteProfile {
  return {
    genres: {},
    artists: {},
    moods: {},
    providers: {},
    downloadedTrackIds: [],
    completedTrackIds: {},
    recentQueries: [],
    skippedTrackIds: {},
    totalEvents: 0,
    updatedAt: new Date().toISOString(),
  };
}

function normKey(value?: string): string {
  return (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function bump(
  map: Record<string, number>,
  rawKey: string | undefined,
  delta: number
): Record<string, number> {
  const key = normKey(rawKey);
  if (!key || key === 'unknown artist' || key === 'live radio') return map;
  const next = { ...map };
  const updated = Number(((next[key] ?? 0) + delta).toFixed(2));
  if (updated <= 0) {
    delete next[key];
  } else {
    next[key] = Math.min(updated, 120);
  }
  return next;
}

// Gentle decay keeps the algorithm responsive to what you enjoy right now
function applyDecay(map: Record<string, number>, factor = 0.96): Record<string, number> {
  const next: Record<string, number> = {};
  for (const [k, v] of Object.entries(map)) {
    const decayed = Number((v * factor).toFixed(2));
    if (decayed >= 0.25) next[k] = decayed;
  }
  return next;
}

export function loadTasteProfile(): TasteProfile {
  if (typeof window === 'undefined') return createEmptyTasteProfile();
  try {
    const raw = window.localStorage.getItem(TASTE_STORAGE_KEY);
    if (!raw) return createEmptyTasteProfile();
    const parsed = JSON.parse(raw) as Partial<TasteProfile>;
    return {
      genres: parsed.genres && typeof parsed.genres === 'object' ? parsed.genres : {},
      artists: parsed.artists && typeof parsed.artists === 'object' ? parsed.artists : {},
      moods: parsed.moods && typeof parsed.moods === 'object' ? parsed.moods : {},
      providers: parsed.providers && typeof parsed.providers === 'object' ? parsed.providers : {},
      downloadedTrackIds: Array.isArray(parsed.downloadedTrackIds)
        ? parsed.downloadedTrackIds.slice(0, 200)
        : [],
      completedTrackIds:
        parsed.completedTrackIds && typeof parsed.completedTrackIds === 'object'
          ? parsed.completedTrackIds
          : {},
      recentQueries: Array.isArray(parsed.recentQueries) ? parsed.recentQueries.slice(0, 8) : [],
      skippedTrackIds:
        parsed.skippedTrackIds && typeof parsed.skippedTrackIds === 'object'
          ? parsed.skippedTrackIds
          : {},
      totalEvents: typeof parsed.totalEvents === 'number' ? parsed.totalEvents : 0,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return createEmptyTasteProfile();
  }
}

export function saveTasteProfile(profile: TasteProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TASTE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors safely
  }
}

export type TasteSignal =
  | { type: 'play'; track: Pick<Track, 'id' | 'artist' | 'sourceProvider' | 'metadata'> }
  | { type: 'complete'; track: Pick<Track, 'id' | 'artist' | 'sourceProvider' | 'metadata'> }
  | { type: 'download'; track: Pick<Track, 'id' | 'artist' | 'sourceProvider' | 'metadata'> }
  | { type: 'favorite'; track: Pick<Track, 'id' | 'artist' | 'sourceProvider' | 'metadata'> }
  | { type: 'unfavorite'; track: Pick<Track, 'id' | 'artist' | 'sourceProvider' | 'metadata'> }
  | { type: 'skip'; track: Pick<Track, 'id' | 'artist' | 'sourceProvider' | 'metadata'> }
  | { type: 'mood'; mood: MoodFilterId }
  | { type: 'search'; query: string };

export function recordTasteSignal(profile: TasteProfile, signal: TasteSignal): TasteProfile {
  const now = new Date().toISOString();
  const shouldDecay = profile.totalEvents > 0 && profile.totalEvents % 15 === 0;
  const baseGenres = shouldDecay ? applyDecay(profile.genres) : profile.genres;
  const baseArtists = shouldDecay ? applyDecay(profile.artists) : profile.artists;
  const baseMoods = shouldDecay ? applyDecay(profile.moods) : profile.moods;

  if (signal.type === 'mood') {
    if (signal.mood === 'for-you') return profile;
    return {
      ...profile,
      genres: baseGenres,
      artists: baseArtists,
      moods: bump(baseMoods, signal.mood, 2.5),
      totalEvents: profile.totalEvents + 1,
      updatedAt: now,
    };
  }

  if (signal.type === 'search') {
    const clean = signal.query.trim();
    if (clean.length < 2) return profile;
    const deduped = [
      clean,
      ...profile.recentQueries.filter((q) => q.toLowerCase() !== clean.toLowerCase()),
    ].slice(0, 8);
    return {
      ...profile,
      genres: baseGenres,
      artists: baseArtists,
      moods: baseMoods,
      recentQueries: deduped,
      totalEvents: profile.totalEvents + 1,
      updatedAt: now,
    };
  }

  const { track } = signal;
  const genre = track.metadata?.genre;
  const artist = track.artist;
  const provider = track.sourceProvider;

  switch (signal.type) {
    case 'play':
      return {
        ...profile,
        genres: bump(baseGenres, genre, 2),
        artists: bump(baseArtists, artist, 2.5),
        moods: baseMoods,
        providers: bump(profile.providers, provider, 0.8),
        totalEvents: profile.totalEvents + 1,
        updatedAt: now,
      };
    case 'complete': {
      const count = (profile.completedTrackIds[track.id] ?? 0) + 1;
      return {
        ...profile,
        genres: bump(baseGenres, genre, 3.2),
        artists: bump(baseArtists, artist, 4),
        moods: baseMoods,
        providers: bump(profile.providers, provider, 1.2),
        completedTrackIds: {
          ...profile.completedTrackIds,
          [track.id]: Math.min(count, 25),
        },
        totalEvents: profile.totalEvents + 1,
        updatedAt: now,
      };
    }
    case 'download': {
      const downloads = profile.downloadedTrackIds.includes(track.id)
        ? profile.downloadedTrackIds
        : [track.id, ...profile.downloadedTrackIds].slice(0, 200);
      return {
        ...profile,
        genres: bump(baseGenres, genre, 4),
        artists: bump(baseArtists, artist, 4.5),
        moods: baseMoods,
        providers: bump(profile.providers, provider, 1.5),
        downloadedTrackIds: downloads,
        totalEvents: profile.totalEvents + 1,
        updatedAt: now,
      };
    }
    case 'favorite':
      return {
        ...profile,
        genres: bump(baseGenres, genre, 3.5),
        artists: bump(baseArtists, artist, 4),
        moods: baseMoods,
        providers: bump(profile.providers, provider, 1.5),
        totalEvents: profile.totalEvents + 1,
        updatedAt: now,
      };
    case 'unfavorite':
      return {
        ...profile,
        genres: bump(profile.genres, genre, -2),
        artists: bump(profile.artists, artist, -2.5),
      };
    case 'skip': {
      const skipCount = (profile.skippedTrackIds[track.id] ?? 0) + 1;
      return {
        ...profile,
        genres: bump(baseGenres, genre, -1),
        artists: bump(baseArtists, artist, -1.5),
        moods: baseMoods,
        skippedTrackIds: {
          ...profile.skippedTrackIds,
          [track.id]: Math.min(skipCount, 12),
        },
        totalEvents: profile.totalEvents + 1,
        updatedAt: now,
      };
    }
  }
}

function topEntries(map: Record<string, number>, limit: number): Array<[string, number]> {
  return Object.entries(map)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);
}

export function getTopAffinityLabels(profile: TasteProfile): {
  topGenres: string[];
  topArtists: string[];
  topMoods: string[];
} {
  const titleCase = (s: string) =>
    s
      .split(' ')
      .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
      .join(' ');
  return {
    topGenres: topEntries(profile.genres, 3).map(([k]) => titleCase(k)),
    topArtists: topEntries(profile.artists, 3).map(([k]) => titleCase(k)),
    topMoods: topEntries(profile.moods, 2).map(([k]) => titleCase(k)),
  };
}

export function buildPersonalizedSeedQuery(profile: TasteProfile): string {
  const topArtist = topEntries(profile.artists, 1)[0]?.[0];
  const topGenre = topEntries(profile.genres, 1)[0]?.[0];
  const topMood = topEntries(profile.moods, 1)[0]?.[0];
  if (topMood) {
    const moodSpec = MOOD_OPTIONS.find((m) => m.id === topMood);
    if (moodSpec?.query) return moodSpec.query;
  }
  if (topGenre && topGenre.length > 2) return topGenre;
  if (topArtist && topArtist.length > 2 && !topArtist.includes('india')) return topArtist;
  if (profile.recentQueries[0]) return profile.recentQueries[0];
  return 'lofi chill';
}

// Time-of-day mood hints help zero-history users immediately feel tailored picks
export function getTimeOfDayMoodHint(hour: number): string[] {
  if (hour >= 5 && hour < 12) return ['acoustic', 'focus', 'lofi', 'chill', 'morning', 'classical'];
  if (hour >= 12 && hour < 17) return ['pop', 'bollywood', 'hindi', 'electronic', 'dance', 'energize'];
  if (hour >= 17 && hour < 22) return ['romantic', 'retro', 'r&b', 'party', 'mashup', 'groove'];
  return ['lofi', 'ambient', 'chill', 'slow', 'sleep', 'night', 'downtempo'];
}

export function scoreTrackForProfile(
  track: Track,
  profile: TasteProfile,
  hourOfDay?: number
): { score: number; reason: string } {
  const genreKey = normKey(track.metadata?.genre);
  const artistKey = normKey(track.artist);
  const titleLower = track.title.toLowerCase();
  const providerKey = normKey(track.sourceProvider);

  const genreScore = (profile.genres[genreKey] ?? 0) * 1.4;
  const artistScore = (profile.artists[artistKey] ?? 0) * 1.85;
  const providerScore = (profile.providers[providerKey] ?? 0) * 0.45;
  const completionBoost = Math.min((profile.completedTrackIds[track.id] ?? 0) * 2.2, 6.6);
  const isDownloaded = profile.downloadedTrackIds.includes(track.id);
  const downloadBoost = isDownloaded ? 2.8 : 0;
  const skipPenalty = (profile.skippedTrackIds[track.id] ?? 0) * 4.5;

  let moodScore = 0;
  let matchedMoodLabel = '';
  for (const [moodId, weight] of topEntries(profile.moods, 3)) {
    const keywords = MOOD_OPTIONS.find((m) => m.id === moodId)?.query.split(' ') ?? [moodId];
    if (
      keywords.some(
        (kw) =>
          kw.length >= 3 &&
          (genreKey.includes(kw) || titleLower.includes(kw) || artistKey.includes(kw))
      )
    ) {
      moodScore += weight * 1.35;
      matchedMoodLabel = moodId;
    }
  }

  let queryScore = 0;
  if (profile.recentQueries.length > 0) {
    for (let i = 0; i < Math.min(profile.recentQueries.length, 3); i++) {
      const qTerm = profile.recentQueries[i].toLowerCase();
      if (qTerm.length >= 2 && (titleLower.includes(qTerm) || artistKey.includes(qTerm) || genreKey.includes(qTerm))) {
        queryScore += i === 0 ? 3 : 1.5;
        break;
      }
    }
  }

  const effectiveHour = typeof hourOfDay === 'number' ? hourOfDay : new Date().getHours();
  const timeHints = getTimeOfDayMoodHint(effectiveHour);
  const matchesTime = timeHints.some(
    (kw) => genreKey.includes(kw) || titleLower.includes(kw)
  );
  const timeBoost = matchesTime ? 1.1 : 0;
  const officialCatalogBoost = track.sourceProvider === 'jiosaavn' ? 2.6 : 0;

  const total = Number(
    (
      genreScore +
      artistScore +
      moodScore +
      providerScore +
      completionBoost +
      downloadBoost +
      queryScore +
      timeBoost +
      officialCatalogBoost -
      skipPenalty
    ).toFixed(2)
  );

  let reason = 'Trending this week';
  if (isDownloaded) {
    reason = 'Ready offline · instant play';
  } else if (completionBoost >= 2.2) {
    reason = 'Heavy rotation for you';
  } else if (artistScore >= 2.5) {
    reason = `Because you like ${track.artist}`;
  } else if (genreScore >= 2 && track.metadata?.genre) {
    reason = `Matches your ${track.metadata.genre} taste`;
  } else if (matchedMoodLabel) {
    reason = `Picked for your ${matchedMoodLabel} vibe`;
  } else if (queryScore > 0) {
    reason = `Based on your search "${profile.recentQueries[0]}"`;
  } else if (matchesTime && effectiveHour >= 22) {
    reason = 'Late-night chill pick';
  } else if (matchesTime && effectiveHour >= 5 && effectiveHour < 12) {
    reason = 'Fresh morning vibe';
  } else if (track.sourceProvider === 'radio') {
    reason = 'Live on air now';
  } else if (track.metadata?.isDemoSynth) {
    reason = 'Offline studio ready';
  }

  return { score: total, reason };
}

export function rankTracksForYou(
  candidates: Track[],
  profile: TasteProfile,
  limit = 12,
  maxPerArtist = 2,
  hourOfDay?: number
): RecommendedTrack[] {
  const seenIds = new Set<string>();
  const seenTitles = new Set<string>();
  const scored: RecommendedTrack[] = [];

  for (const track of candidates) {
    if (seenIds.has(track.id)) continue;
    seenIds.add(track.id);
    const normTitle = track.title
      .toLowerCase()
      .replace(/\([^)]*\)/g, ' ')
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (normTitle && seenTitles.has(normTitle)) continue;
    if (normTitle) seenTitles.add(normTitle);
    const { score, reason } = scoreTrackForProfile(track, profile, hourOfDay);
    scored.push({ track, score, reason });
  }

  scored.sort((a, b) => b.score - a.score);

  const artistCounts = new Map<string, number>();
  const diversified: RecommendedTrack[] = [];
  const overflow: RecommendedTrack[] = [];

  for (const item of scored) {
    const key = normKey(item.track.artist) || item.track.id;
    const count = artistCounts.get(key) ?? 0;
    if (count < maxPerArtist) {
      artistCounts.set(key, count + 1);
      diversified.push(item);
    } else {
      overflow.push(item);
    }
    if (diversified.length >= limit) break;
  }

  for (const item of overflow) {
    if (diversified.length >= limit) break;
    diversified.push(item);
  }

  return diversified;
}

// Build a smart auto-radio queue anchored around a seed track + taste profile
export function buildSmartRadioQueue(
  seedTrack: Track,
  pool: Track[],
  profile: TasteProfile,
  limit = 18
): Track[] {
  const seedGenre = normKey(seedTrack.metadata?.genre);
  const seedArtist = normKey(seedTrack.artist);

  const rest = pool
    .filter((t) => t.id !== seedTrack.id && t.mediaKind === 'audio')
    .map((track) => {
      const base = scoreTrackForProfile(track, profile).score;
      const g = normKey(track.metadata?.genre);
      const a = normKey(track.artist);
      const sameGenreBoost = seedGenre && g === seedGenre ? 5 : 0;
      const sameArtistBoost = seedArtist && a === seedArtist ? 2 : 0;
      return { track, score: base + sameGenreBoost + sameArtistBoost };
    })
    .sort((a, b) => b.score - a.score);

  const artistCounts = new Map<string, number>([[seedArtist, 1]]);
  const queue: Track[] = [seedTrack];

  for (const item of rest) {
    if (queue.length >= limit) break;
    const key = normKey(item.track.artist) || item.track.id;
    const count = artistCounts.get(key) ?? 0;
    if (count < 2) {
      artistCounts.set(key, count + 1);
      queue.push(item.track);
    }
  }
  return queue;
}
