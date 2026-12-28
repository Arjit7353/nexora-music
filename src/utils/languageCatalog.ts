import type { LanguageFilterId, Track } from '../types/music';

export interface LanguageOption {
  id: LanguageFilterId;
  label: string;
  query: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { id: 'all', label: 'All', query: '' },
  { id: 'english', label: 'English', query: 'pop' },
  { id: 'hindi', label: 'Hindi', query: 'hindi bollywood' },
  { id: 'punjabi', label: 'Punjabi', query: 'punjabi' },
  { id: 'bhojpuri', label: 'Bhojpuri', query: 'bhojpuri' },
  { id: 'haryanvi', label: 'Haryanvi', query: 'haryanvi' },
  { id: 'south', label: 'South', query: 'tamil telugu' },
];

export interface SingerPreset {
  name: string;
  language: Exclude<LanguageFilterId, 'all'>;
  query: string;
  tag: string;
  gradient: string;
}

export const SINGERS_CATALOG: SingerPreset[] = [
  // Hindi & Bollywood
  { name: 'Arijit Singh', language: 'hindi', query: 'Arijit Singh', tag: 'Hindi Romantic', gradient: 'from-[#5B21B6] to-[#1E1B4B]' },
  { name: 'Shreya Ghoshal', language: 'hindi', query: 'Shreya Ghoshal', tag: 'Bollywood Melody', gradient: 'from-[#BE185D] to-[#3B0764]' },
  { name: 'Atif Aslam', language: 'hindi', query: 'Atif Aslam', tag: 'Soul & Classics', gradient: 'from-[#0E7490] to-[#164E63]' },
  { name: 'Jubin Nautiyal', language: 'hindi', query: 'Jubin Nautiyal', tag: 'Hindi Acoustic', gradient: 'from-[#0F766E] to-[#134E4A]' },
  { name: 'Neha Kakkar', language: 'hindi', query: 'Neha Kakkar', tag: 'Bollywood Party', gradient: 'from-[#C2410C] to-[#451A03]' },
  { name: 'Pritam', language: 'hindi', query: 'Pritam', tag: 'Bollywood Hits', gradient: 'from-[#6D28D9] to-[#1E1B4B]' },
  // Punjabi
  { name: 'Diljit Dosanjh', language: 'punjabi', query: 'Diljit Dosanjh', tag: 'Punjabi Pop', gradient: 'from-[#D97706] to-[#451A03]' },
  { name: 'Sidhu Moose Wala', language: 'punjabi', query: 'Sidhu Moose Wala', tag: 'Punjabi Hip-Hop', gradient: 'from-[#334155] to-[#0F172A]' },
  { name: 'AP Dhillon', language: 'punjabi', query: 'AP Dhillon', tag: 'Punjabi Urban', gradient: 'from-[#7E22CE] to-[#1E1B4B]' },
  { name: 'Karan Aujla', language: 'punjabi', query: 'Karan Aujla', tag: 'Punjabi Hits', gradient: 'from-[#0369A1] to-[#0C4A6E]' },
  { name: 'Honey Singh', language: 'punjabi', query: 'Honey Singh', tag: 'Desi Party', gradient: 'from-[#B91C1C] to-[#450A0A]' },
  { name: 'Shubh', language: 'punjabi', query: 'Shubh punjabi', tag: 'Punjabi Vibe', gradient: 'from-[#1D4ED8] to-[#172554]' },
  // Bhojpuri
  { name: 'Pawan Singh', language: 'bhojpuri', query: 'Pawan Singh bhojpuri', tag: 'Bhojpuri Power', gradient: 'from-[#B45309] to-[#451A03]' },
  { name: 'Khesari Lal Yadav', language: 'bhojpuri', query: 'Khesari Lal bhojpuri', tag: 'Bhojpuri Beats', gradient: 'from-[#9D174D] to-[#3B0764]' },
  { name: 'Dinesh Lal Nirahua', language: 'bhojpuri', query: 'Nirahua bhojpuri', tag: 'Bhojpuri Classic', gradient: 'from-[#047857] to-[#064E3B]' },
  { name: 'Ritesh Pandey', language: 'bhojpuri', query: 'Ritesh Pandey bhojpuri', tag: 'Bhojpuri DJ', gradient: 'from-[#4338CA] to-[#1E1B4B]' },
  { name: 'Shilpi Raj', language: 'bhojpuri', query: 'Shilpi Raj bhojpuri', tag: 'Bhojpuri Trending', gradient: 'from-[#BE123C] to-[#4C0519]' },
  // Haryanvi
  { name: 'Sapna Choudhary', language: 'haryanvi', query: 'Sapna Choudhary haryanvi', tag: 'Haryanvi Dance', gradient: 'from-[#A21CAF] to-[#4A044E]' },
  { name: 'Renuka Panwar', language: 'haryanvi', query: 'Renuka Panwar haryanvi', tag: 'Haryanvi Hits', gradient: 'from-[#0E7490] to-[#083344]' },
  { name: 'Masoom Sharma', language: 'haryanvi', query: 'Masoom Sharma haryanvi', tag: 'Haryanvi Beats', gradient: 'from-[#374151] to-[#111827]' },
  { name: 'Khasa Aala Chahar', language: 'haryanvi', query: 'Khasa Aala Chahar', tag: 'Haryanvi Folk', gradient: 'from-[#B45309] to-[#451A03]' },
  // South (Tamil / Telugu)
  { name: 'Anirudh', language: 'south', query: 'Anirudh tamil', tag: 'Tamil Mass', gradient: 'from-[#DC2626] to-[#450A0A]' },
  { name: 'A. R. Rahman', language: 'south', query: 'AR Rahman', tag: 'Legend', gradient: 'from-[#0891B2] to-[#164E63]' },
  { name: 'Sid Sriram', language: 'south', query: 'Sid Sriram', tag: 'Telugu & Tamil', gradient: 'from-[#7C3AED] to-[#2E1065]' },
  { name: 'DSP (Devi Sri Prasad)', language: 'south', query: 'Devi Sri Prasad', tag: 'Telugu Party', gradient: 'from-[#EA580C] to-[#431407]' },
  // English
  { name: 'The Weeknd', language: 'english', query: 'The Weeknd', tag: 'Pop & R&B', gradient: 'from-[#991B1B] to-[#1F1218]' },
  { name: 'Drake', language: 'english', query: 'Drake', tag: 'Hip-Hop', gradient: 'from-[#1E3A8A] to-[#0F172A]' },
  { name: 'Dua Lipa', language: 'english', query: 'Dua Lipa', tag: 'Dance Pop', gradient: 'from-[#BE185D] to-[#312E81]' },
  { name: 'Coldplay', language: 'english', query: 'Coldplay', tag: 'Alt Rock', gradient: 'from-[#0284C7] to-[#0F172A]' },
  { name: 'Ed Sheeran', language: 'english', query: 'Ed Sheeran', tag: 'Acoustic Pop', gradient: 'from-[#059669] to-[#064E3B]' },
  { name: 'Travis Scott', language: 'english', query: 'Travis Scott', tag: 'Trap', gradient: 'from-[#52525B] to-[#18181B]' },
];

export function getSingersForLanguage(language: LanguageFilterId, limit = 12): SingerPreset[] {
  if (language === 'all') {
    const picks: SingerPreset[] = [];
    const buckets: Array<Exclude<LanguageFilterId, 'all'>> = [
      'hindi',
      'punjabi',
      'bhojpuri',
      'english',
      'haryanvi',
      'south',
    ];
    for (let round = 0; round < 3; round++) {
      for (const lang of buckets) {
        const list = SINGERS_CATALOG.filter((s) => s.language === lang);
        if (list[round]) picks.push(list[round]);
      }
    }
    return picks.slice(0, limit);
  }
  return SINGERS_CATALOG.filter((s) => s.language === language).slice(0, limit);
}

export function getSingerInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '♪';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export interface BrowseCategory {
  id: string;
  label: string;
  subtitle: string;
  query: string;
  language: LanguageFilterId;
  tone: string;
}

export const BROWSE_CATEGORIES: BrowseCategory[] = [
  { id: 'english-pop', label: 'English Pop', subtitle: 'Chart vibes & remixes', query: 'pop hits', language: 'english', tone: 'from-[#4F46E5] to-[#1E1B4B]' },
  { id: 'bollywood', label: 'Bollywood', subtitle: 'Hindi melodies & mashups', query: 'bollywood hindi', language: 'hindi', tone: 'from-[#BE185D] to-[#3B0764]' },
  { id: 'punjabi', label: 'Punjabi Beats', subtitle: 'Dhol, hip-hop & urban', query: 'punjabi', language: 'punjabi', tone: 'from-[#D97706] to-[#451A03]' },
  { id: 'bhojpuri', label: 'Bhojpuri Hits', subtitle: 'Power songs & DJ mixes', query: 'bhojpuri', language: 'bhojpuri', tone: 'from-[#B45309] to-[#3F1616]' },
  { id: 'haryanvi', label: 'Haryanvi', subtitle: 'Folk bass & dance hits', query: 'haryanvi', language: 'haryanvi', tone: 'from-[#9333EA] to-[#2E1065]' },
  { id: 'south', label: 'Tamil & Telugu', subtitle: 'Kollywood & Tollywood', query: 'tamil telugu', language: 'south', tone: 'from-[#DC2626] to-[#450A0A]' },
  { id: 'hip-hop', label: 'Hip-Hop & Rap', subtitle: 'Trap, desi & global bars', query: 'hip hop rap', language: 'english', tone: 'from-[#0369A1] to-[#0C4A6E]' },
  { id: 'romantic', label: 'Romantic', subtitle: 'Late night love songs', query: 'romantic love', language: 'hindi', tone: 'from-[#E11D48] to-[#4C0519]' },
  { id: 'lofi', label: 'Lo-Fi Chill', subtitle: 'Study & rainy-day beats', query: 'lofi chill', language: 'all', tone: 'from-[#0F766E] to-[#134E4A]' },
  { id: 'edm', label: 'EDM & Party', subtitle: 'Festival drops & club', query: 'electronic dance party', language: 'english', tone: 'from-[#7C3AED] to-[#111827]' },
  { id: 'rnb', label: 'R&B & Soul', subtitle: 'Smooth late-night grooves', query: 'rnb soul', language: 'english', tone: 'from-[#475569] to-[#0F172A]' },
  { id: 'retro', label: '90s Retro', subtitle: 'Classic golden era', query: 'retro classic 90s', language: 'hindi', tone: 'from-[#0D9488] to-[#1E293B]' },
];

const SEARCH_STOP_WORDS = new Set(['the', 'a', 'an', 'of', 'in', 'on', 'for', 'to', 'by', 'and', 'x', 'ft', 'feat', 'song', 'songs', 'music', 'official', 'video', 'audio', 'full', 'mp3']);

const KNOWN_QUERY_VARIANTS: Record<string, string[]> = {
  ranjha: ['raanjha', 'raanjhan'],
  raanjha: ['ranjha', 'raanjhan'],
  raanjhan: ['ranjha', 'raanjhana'],
  raanjhana: ['ranjha', 'raanjhanaa'],
  ranjhana: ['raanjhana', 'raanjhan'],
  diljit: ['diljeet', 'diljit dosanjh'],
  diljeet: ['diljit'],
  arijit: ['arijit singh', 'arjit'],
  kesariya: ['kesariyaa', 'kesariya brahmastra'],
  bhojpuri: ['pawan singh', 'khesari lal'],
  haryanvi: ['renuka panwar', 'sapna choudhary'],
  punjabi: ['punjabi hits', 'diljit'],
};

const NON_MUSIC_PATTERNS = [
  /\bgov\.uscourts\b/i,
  /\bv\.\s+[a-z0-9]/i,
  /\bproperties,\s*inc\b/i,
  /\bcourt\s+(opinion|ruling|case)\b/i,
  /\baudiobook\b/i,
  /\blibrivox\b/i,
  /\bpodcast\s+episode\b/i,
  /\bfull\s+movie\b/i,
  /\bfolk\s+tale\b/i,
  /\bvol\.\s*(i|ii|iii|iv|v|\d+)\b/i,
  /\ba\s+talk\s+with\b/i,
];

export function normalizeTextKey(raw: string): string {
  return raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/**
 * Folds common Hindi/Punjabi/Bhojpuri Romanized spelling variations (e.g., raanjha <-> ranjha,
 * ranzha <-> ranjha, diljeet <-> diljit) without over-collapsing unrelated consonants.
 */
export function foldIndicSpelling(raw: string): string {
  return normalizeTextKey(raw)
    .replace(/zh/g, 'jh')
    .replace(/z/g, 'j')
    .replace(/ph/g, 'f')
    .replace(/w/g, 'v')
    .replace(/a{2,}/g, 'a')
    .replace(/e{2,}/g, 'i')
    .replace(/i{2,}/g, 'i')
    .replace(/o{2,}/g, 'u')
    .replace(/u{2,}/g, 'u');
}

export function expandSearchVariants(query: string, maxVariants = 3): string[] {
  const cleaned = query.trim().replace(/\s+/g, ' ');
  if (!cleaned) return [];
  const lower = cleaned.toLowerCase();
  const seen = new Set<string>([lower]);
  const out: string[] = [cleaned];

  const add = (candidate: string) => {
    const trimmed = candidate.trim().replace(/\s+/g, ' ');
    const key = trimmed.toLowerCase();
    if (!trimmed || seen.has(key) || out.length >= maxVariants) return;
    seen.add(key);
    out.push(trimmed);
  };

  const curated = KNOWN_QUERY_VARIANTS[lower];
  if (curated) {
    for (const v of curated) add(v);
  }

  // Automatic single-token vowel expansion/collapse for Romanized Indian song queries
  if (out.length < maxVariants && !/\s/.test(lower) && lower.length >= 4) {
    if (lower.includes('aa')) add(lower.replace(/aa/g, 'a'));
    else if (/^[a-z]*[bcdfghjklmnpqrstvwxyz]a[bcdfghjklmnpqrstvwxyz]/.test(lower)) {
      add(lower.replace(/([bcdfghjklmnpqrstvwxyz])a/, '$1aa'));
    }
    if (lower.includes('ee')) add(lower.replace(/ee/g, 'i'));
    if (lower.includes('oo')) add(lower.replace(/oo/g, 'u'));
    if (lower.endsWith('ha')) add(`${lower}n`);
  }

  return out;
}

export function dedupeTracks(tracks: Track[]): Track[] {
  const seen = new Set<string>();
  const out: Track[] = [];
  for (const t of tracks) {
    const key = `${normalizeTextKey(t.title)}::${normalizeTextKey(t.artist)}`;
    if (seen.has(t.id) || (key !== '::' && seen.has(key))) continue;
    seen.add(t.id);
    if (key !== '::') seen.add(key);
    out.push(t);
  }
  return out;
}

function tokenMatchesText(tok: string, foldedTok: string, words: string[], foldedWords: string[], haystack: string, foldedHaystack: string): number {
  if (!tok) return 0;
  // Exact word match (strongest)
  if (words.includes(tok) || foldedWords.includes(foldedTok)) return 3;
  // Exact word starts with query token (e.g. "ranjha" -> "ranjhan" / "ranjhana", but NOT "ranjith" since folded "ranjha" != prefix of "ranjith")
  if (foldedTok.length >= 4 && foldedWords.some((w) => w.startsWith(foldedTok))) return 2;
  // Exact phrase/token substring for longer tokens (>=5 chars)
  if (foldedTok.length >= 5 && (haystack.includes(tok) || foldedHaystack.includes(foldedTok))) return 1;
  return 0;
}

export function isLikelyNonMusicItem(text: string, sourceId = ''): boolean {
  const combined = `${text} ${sourceId}`;
  return NON_MUSIC_PATTERNS.some((re) => re.test(combined));
}

export function computeSearchRelevance(track: Track, query: string): number {
  const q = normalizeTextKey(query);
  if (!q) return 1;
  const fq = foldIndicSpelling(query);

  const rawTokens = q.split(' ').filter(Boolean);
  const meaningfulTokens = rawTokens.filter((t) => !SEARCH_STOP_WORDS.has(t));
  const tokens = meaningfulTokens.length > 0 ? meaningfulTokens : rawTokens;
  const foldedTokens = tokens.map(foldIndicSpelling);

  const title = normalizeTextKey(track.title);
  const artist = normalizeTextKey(track.artist);
  const album = normalizeTextKey(track.album);
  const genre = normalizeTextKey(track.metadata?.genre ?? '');
  const language = normalizeTextKey(track.metadata?.language ?? '');
  const country = normalizeTextKey(track.metadata?.country ?? '');

  if (isLikelyNonMusicItem(`${track.title} ${track.album}`, track.sourceId)) {
    return 0;
  }

  const fTitle = foldIndicSpelling(track.title);
  const fArtist = foldIndicSpelling(track.artist);
  const fAlbum = foldIndicSpelling(track.album);

  const combinedRaw = [title, artist, album, genre, language, country].filter(Boolean).join(' ');
  const combinedFolded = foldIndicSpelling(combinedRaw);
  const rawWords = combinedRaw.split(' ').filter(Boolean);
  const foldedWords = combinedFolded.split(' ').filter(Boolean);

  // Strict token gating: reject fuzzy noise like "Raztha", "Bacon Ranch", "Raja The Tiger", "Ranji", "Ranjith"
  let matchedTokens = 0;
  let matchWeight = 0;
  for (let i = 0; i < tokens.length; i++) {
    const strength = tokenMatchesText(tokens[i], foldedTokens[i], rawWords, foldedWords, combinedRaw, combinedFolded);
    if (strength > 0) {
      matchedTokens += 1;
      matchWeight += strength;
    }
  }

  const minRequired = tokens.length === 1 ? 1 : Math.ceil(tokens.length * 0.65);
  if (matchedTokens < minRequired) {
    return 0;
  }

  let score = matchWeight * 16;

  // Phrase / exact field boosts
  const titleWords = fTitle.split(' ').filter(Boolean);
  const artistWords = fArtist.split(' ').filter(Boolean);

  if (title === q || fTitle === fq) score += 140;
  else if (fTitle.startsWith(fq)) score += 90;
  else if (titleWords.includes(fq)) score += 75;
  else if (fq.length >= 4 && titleWords.some((w) => w.startsWith(fq))) score += 55;
  else if (fq.length >= 4 && fTitle.includes(fq)) score += 40;

  if (artist === q || fArtist === fq) score += 110;
  else if (fArtist.startsWith(fq)) score += 75;
  else if (artistWords.includes(fq)) score += 60;
  else if (fq.length >= 4 && fArtist.includes(fq)) score += 35;

  if (fAlbum.includes(fq) && fq.length >= 4) score += 18;
  if (matchedTokens === tokens.length && tokens.length > 1) score += 30;

  // Prefer playable full-length songs over <45s clips or huge talks/movies
  if (track.sourceProvider !== 'radio' && track.duration > 0) {
    if (track.duration >= 90 && track.duration <= 480) score += 26;
    else if (track.duration >= 60 && track.duration <= 900) score += 16;
    else if (track.duration < 45) score -= 45;
    else if (track.duration > 1500) score -= 50;
  }

  if (track.sourceProvider === 'local') score += 14;
  if (track.sourceProvider === 'audius') score += 10;
  if (track.sourceProvider === 'archive') score += 4;
  if (track.artworkUrl && !track.artworkUrl.includes('archive.org/services/img/')) score += 8;
  if (track.playCount && track.playCount > 0) {
    score += Math.min(18, Math.round(Math.log10(track.playCount + 1) * 4));
  }

  // Slight penalty if track looks like a mashup/bootleg/cover when cleaner titles compete
  if (/\b(mashup|bootleg|short edit|8d|slowed|reverb|instrumental|flute cover)\b/i.test(track.title)) {
    score -= 6;
  }

  return Math.max(score, 1);
}

export function filterAndRankSearchTracks(tracks: Track[], query: string): Track[] {
  const q = normalizeTextKey(query);
  if (!q) return dedupeTracks(tracks);

  const scored: Array<{ track: Track; score: number }> = [];
  for (const track of dedupeTracks(tracks)) {
    const score = computeSearchRelevance(track, query);
    if (score > 0) scored.push({ track, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map((s) => s.track);
}

export function rankSearchTracks(tracks: Track[], query: string): Track[] {
  return filterAndRankSearchTracks(tracks, query);
}

export function matchesArtistQuery(name: string, genre: string, query: string): boolean {
  const q = normalizeTextKey(query);
  if (!q) return true;
  const fq = foldIndicSpelling(query);
  const combined = `${normalizeTextKey(name)} ${normalizeTextKey(genre)}`;
  const foldedCombined = foldIndicSpelling(combined);
  const tokens = q.split(' ').filter((t) => t && !SEARCH_STOP_WORDS.has(t));
  if (tokens.length === 0) return true;
  const rawWords = combined.split(' ').filter(Boolean);
  const foldedWords = foldedCombined.split(' ').filter(Boolean);
  return tokens.some((tok) => tokenMatchesText(tok, foldIndicSpelling(tok), rawWords, foldedWords, combined, foldedCombined) > 0) || foldedCombined.includes(fq);
}

