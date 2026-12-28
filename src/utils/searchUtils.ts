import type { Track } from '../types/music';

export type DurationFilter = 'all' | 'short' | 'medium' | 'long';
export type SearchSortBy = 'relevance' | 'plays' | 'duration-asc' | 'duration-desc' | 'title';

export interface SearchAdvancedFilters {
  duration: DurationFilter;
  downloadableOnly: boolean;
  sortBy: SearchSortBy;
}

export interface SearchSuggestionItem {
  id: string;
  label: string;
  sublabel?: string;
  kind: 'recent' | 'singer' | 'track' | 'genre';
  query: string;
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getBigrams(str: string): Set<string> {
  const out = new Set<string>();
  if (str.length < 2) {
    if (str.length === 1) out.add(str);
    return out;
  }
  for (let i = 0; i < str.length - 1; i++) {
    out.add(str.slice(i, i + 2));
  }
  return out;
}

/**
 * Compute a typo-tolerant similarity score in [0, 1] between query and candidate text.
 */
export function fuzzyMatchScore(query: string, candidate: string): number {
  const q = normalize(query);
  const c = normalize(candidate);
  if (!q || !c) return 0;
  if (c === q) return 1;
  if (c.startsWith(q)) return 0.94;
  if (c.includes(q)) return 0.85;

  const qTokens = q.split(' ');
  const cTokens = c.split(' ');
  let tokenHits = 0;
  for (const qt of qTokens) {
    if (cTokens.some((ct) => ct.startsWith(qt) || ct.includes(qt))) {
      tokenHits += 1;
    }
  }
  if (tokenHits === qTokens.length && qTokens.length > 0) return 0.8;

  const qBigrams = getBigrams(q.replace(/\s+/g, ''));
  const cBigrams = getBigrams(c.replace(/\s+/g, ''));
  if (qBigrams.size === 0 || cBigrams.size === 0) return 0;

  let intersection = 0;
  for (const bg of qBigrams) {
    if (cBigrams.has(bg)) intersection += 1;
  }
  const dice = (2 * intersection) / (qBigrams.size + cBigrams.size);
  return dice >= 0.35 ? dice * 0.78 : 0;
}

/**
 * Apply duration, downloadable, and sort filters to search tracks.
 */
export function filterAndSortSearchTracks(
  tracks: Track[],
  filters: SearchAdvancedFilters
): Track[] {
  const filtered = tracks.filter((t) => {
    if (filters.downloadableOnly && !t.isDownloadable && t.sourceProvider !== 'local') {
      return false;
    }
    if (filters.duration === 'short') return t.duration > 0 && t.duration < 180;
    if (filters.duration === 'medium') return t.duration >= 180 && t.duration <= 360;
    if (filters.duration === 'long') return t.duration > 360;
    return true;
  });

  if (filters.sortBy === 'relevance') return filtered;

  return [...filtered].sort((a, b) => {
    switch (filters.sortBy) {
      case 'plays':
        return (b.playCount ?? 0) - (a.playCount ?? 0);
      case 'duration-asc':
        return (a.duration || 0) - (b.duration || 0);
      case 'duration-desc':
        return (b.duration || 0) - (a.duration || 0);
      case 'title':
        return a.title.localeCompare(b.title);
      default:
        return 0;
    }
  });
}

/**
 * Build instant autocomplete suggestions from recent searches, singers, genres, and local tracks.
 */
export function buildSearchSuggestions(params: {
  query: string;
  recentSearches: string[];
  singers: Array<{ name: string; genre?: string; language?: string }>;
  localTracks: Track[];
  genres: string[];
  limit?: number;
}): SearchSuggestionItem[] {
  const { query, recentSearches, singers, localTracks, genres, limit = 8 } = params;
  const q = query.trim();
  if (!q) return [];

  const scored: Array<{ item: SearchSuggestionItem; score: number }> = [];
  const seenKeys = new Set<string>();

  const pushUnique = (item: SearchSuggestionItem, score: number) => {
    const key = item.query.toLowerCase().trim();
    if (!key || seenKeys.has(key) || score <= 0.25) return;
    seenKeys.add(key);
    scored.push({ item, score });
  };

  for (const term of recentSearches) {
    const score = fuzzyMatchScore(q, term);
    if (score > 0) {
      pushUnique(
        { id: `recent_${term}`, label: term, sublabel: 'Recent search', kind: 'recent', query: term },
        score + 0.08
      );
    }
  }

  for (const singer of singers) {
    const score = fuzzyMatchScore(q, singer.name);
    if (score > 0) {
      pushUnique(
        {
          id: `singer_${singer.name}`,
          label: singer.name,
          sublabel: singer.genre ? `Singer · ${singer.genre}` : 'Singer',
          kind: 'singer',
          query: singer.name,
        },
        score + 0.05
      );
    }
  }

  for (const track of localTracks) {
    const titleScore = fuzzyMatchScore(q, track.title);
    const artistScore = fuzzyMatchScore(q, track.artist) * 0.9;
    const score = Math.max(titleScore, artistScore);
    if (score > 0) {
      pushUnique(
        {
          id: `track_${track.id}`,
          label: track.title,
          sublabel: `Track · ${track.artist}`,
          kind: 'track',
          query: `${track.title} ${track.artist}`.trim(),
        },
        score
      );
    }
  }

  for (const genre of genres) {
    const score = fuzzyMatchScore(q, genre);
    if (score > 0) {
      pushUnique(
        { id: `genre_${genre}`, label: genre, sublabel: 'Genre / Mood', kind: 'genre', query: genre },
        score - 0.02
      );
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.item);
}
