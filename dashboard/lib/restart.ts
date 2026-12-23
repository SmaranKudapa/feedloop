import type { Channel } from './types';

/** Math War's restart (worker/src/math/season.ts): each video's numbers at 7 days old, s = 1 before, 2 after. */
export interface Snap { s: number; at: string; v: number; l: number; c: number; w: number | null; g: number | null; d: number }
export interface RestartTrack { after: string; videos: Record<string, Snap> }
export interface RestartRow { label: string; before: number | null; after: number | null; unit: '' | '%'; digits: number }
export interface Restart { started: string | null; on: boolean; after: string; n: [number, number]; rows: RestartRow[]; verdict: 'waiting' | 'early' | 'better' | 'worse' | 'same'; note: string }

/** A fair call needs four weeks and enough videos that a single hit can't decide it. */
export const MIN_DAYS = 28, MIN_VIDEOS = 40;
const DAY = 86400_000;
const median = (xs: number[]) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function restartOf(channel: Pick<Channel, 'style'>, track: RestartTrack | null, now = Date.now()): Restart {
  const st = (channel.style as { math?: { season?: { n?: number; startedAt?: string } } } | null)?.math?.season;
  const all = Object.values(track?.videos ?? {});
  const side = (s: number) => all.filter((x) => x.s === s);
  const A = side(1), B = side(2);
  const per = (xs: Snap[], f: (x: Snap) => number | null, of = 1) => { const ok = xs.filter((x) => f(x) != null), v = ok.reduce((t, x) => t + x.v, 0); return v ? (ok.reduce((t, x) => t + f(x)!, 0) / v) * of : null; };
  const row = (label: string, f: (xs: Snap[]) => number | null, digits = 0, unit: '' | '%' = ''): RestartRow => ({ label, before: f(A), after: f(B), unit, digits });
  const rows = [
    row('Typical views', (xs) => median(xs.map((x) => x.v))),
    row('Watched', (xs) => mean(xs.flatMap((x) => (x.w == null ? [] : [x.w]))), 0, '%'),
    row('Likes per 1,000 views', (xs) => per(xs, (x) => x.l, 1000), 1),
    row('Comments per 1,000 views', (xs) => per(xs, (x) => x.c, 1000), 1),
    row('Subscribers per 10 videos', (xs) => { const m = mean(xs.flatMap((x) => (x.g == null ? [] : [x.g]))); return m == null ? null : m * 10; }, 1),
  ];
  const base = { started: st?.startedAt ?? null, on: Number(st?.n) >= 2, after: track?.after ?? 'the current tournament', n: [A.length, B.length] as [number, number], rows };
  if (!st?.startedAt) return { ...base, verdict: 'waiting', note: `Starts by itself when ${base.after} is over.` };
  const days = Math.floor((now - Date.parse(st.startedAt)) / DAY);
  if (days < MIN_DAYS || B.length < MIN_VIDEOS) return { ...base, verdict: 'early', note: `Too early to call: day ${days} of ${MIN_DAYS}, ${B.length} of ${MIN_VIDEOS} videos.` };
  // views decide; how much gets watched and subscribers settle it when views barely moved
  const ch = (r: RestartRow) => (r.before && r.after != null ? r.after / r.before - 1 : 0);
  const v = ch(rows[0]), rest = (ch(rows[1]) + ch(rows[4])) / 2;
  const verdict = v >= 0.15 ? 'better' : v <= -0.15 ? 'worse' : rest >= 0.15 ? 'better' : rest <= -0.15 ? 'worse' : 'same';
  return { ...base, verdict, note: { better: 'The new videos do better.', worse: 'The old videos did better. You can ask Claude to switch back.', same: 'No clear difference.' }[verdict] };
}
