/**
 * Trying things out for clip channels: which format a slot tests, which game comes back sooner, and what kind of
 * opening line a clip has. Pure functions; the results come from the strategist (channels.style.strategy).
 */
export const FAIR_TRIES = 8; // videos every format gets before its results decide its share
const LOOK_BACK = 10;

export interface Kind { id: string; weight: number; faded?: boolean }
/**
 * The format this slot is for. While a format still has fewer than FAIR_TRIES videos they all get the same share, so
 * each gets a fair test; after that the strategist's shares count. The one furthest behind its share in the last
 * videos is next, and never the same one twice in a row. recent = formats of the last videos, newest first.
 */
export function slotFormat(kinds: Kind[], recent: string[], made: Map<string, number>): string | null {
  if (!kinds.length) return null;
  const testing = kinds.filter((k) => !k.faded), even = testing.some((k) => (made.get(k.id) ?? 0) < FAIR_TRIES);
  const weight = (k: Kind) => (even ? (k.faded ? 0 : 1) : k.weight), all = kinds.reduce((n, k) => n + weight(k), 0) || 1;
  const last = recent.slice(0, LOOK_BACK), behind = (k: Kind) => (weight(k) / all) * (last.length + 1) - last.filter((id) => id === k.id).length;
  const open = kinds.length > 1 ? kinds.filter((k) => k.id !== recent[0]) : kinds;
  return [...open].sort((a, b) => behind(b) - behind(a) || (made.get(a.id) ?? 0) - (made.get(b.id) ?? 0))[0].id;
}

export interface GameResult { game: string; judged: number; lift: number }
/** How soon a game may come back: videos since it was last on (never = 12), a few sooner or later once 3 videos of it were judged. */
export function gameTurn(since: number | null, r?: Pick<GameResult, 'judged' | 'lift'>): number {
  const wait = since == null ? 12 : Math.min(since, 12);
  return wait === 0 ? 0 : wait + (r && r.judged >= 3 ? Math.max(-3, Math.min(3, r.lift * 10)) : 0);
}

/** The kind of opening line, so results can be compared: a question, a calm joke ("just a normal cleaning job"), or a plain statement. */
export function openingKind(line: string | null | undefined): 'question' | 'calm joke' | 'statement' | 'none' {
  const s = (line ?? '').replace(/\*/g, '').trim().toLowerCase();
  if (!s) return 'none';
  if (/\?/.test(s)) return 'question';
  return /^(just|only|a (quiet|calm|relaxing|normal|very normal|very ordinary|nice|little|peaceful))\b/.test(s) || /\b(quiet|calm|relaxing|peaceful|normal)\b/.test(s) ? 'calm joke' : 'statement';
}
