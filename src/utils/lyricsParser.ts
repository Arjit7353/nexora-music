export interface LyricLine {
  timeSeconds: number;
  text: string;
}

const LRC_TAG_REGEX = /\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]/g;

/**
 * Parse LRC-formatted synced lyrics into sorted { timeSeconds, text } entries.
 * Supports multiple timestamps on a single line (e.g. [00:12.00][01:05.00]Chorus).
 */
export function parseLrcLyrics(lrc: string): LyricLine[] {
  if (!lrc || !lrc.trim()) return [];
  const entries: LyricLine[] = [];

  for (const rawLine of lrc.split(/\r?\n/)) {
    const timestamps: number[] = [];
    let match: RegExpExecArray | null;
    LRC_TAG_REGEX.lastIndex = 0;

    while ((match = LRC_TAG_REGEX.exec(rawLine)) !== null) {
      const minutes = Number(match[1]);
      const seconds = Number(match[2]);
      const fracRaw = match[3] ?? '0';
      const frac = fracRaw.length === 3 ? Number(fracRaw) / 1000 : Number(fracRaw) / 100;
      const timeSeconds = minutes * 60 + seconds + frac;
      if (Number.isFinite(timeSeconds)) {
        timestamps.push(timeSeconds);
      }
    }

    if (timestamps.length === 0) continue;
    const text = rawLine.replace(LRC_TAG_REGEX, '').trim();
    if (!text) continue;

    for (const timeSeconds of timestamps) {
      entries.push({ timeSeconds, text });
    }
  }

  entries.sort((a, b) => a.timeSeconds - b.timeSeconds);
  return entries;
}

/**
 * Return the index of the currently active lyric line for `currentTime` seconds,
 * or -1 if playback hasn't reached the first line yet.
 */
export function getActiveLyricIndex(lines: LyricLine[], currentTime: number): number {
  if (lines.length === 0 || currentTime < lines[0].timeSeconds) return -1;

  let lo = 0;
  let hi = lines.length - 1;
  let ans = 0;

  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].timeSeconds <= currentTime + 0.15) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  return ans;
}
