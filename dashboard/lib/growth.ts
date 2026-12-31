import type { Metric, Platform } from './types';

export const RANGES = [7, 30, 90] as const;
export type Range = (typeof RANGES)[number];
export type Measure = 'followers' | 'views';
/** One channel's growth, all its platforms added up. `lines` is what it had gained by each of the period's days, from 0 (null before its first reading). */
export interface ChannelGrowth { now: Record<Measure, number>; gained: Record<Range, Record<Measure, number>>; lines: Record<Range, Record<Measure, (number | null)[]>> }
export interface Growth { days: string[]; byChannel: Record<string, ChannelGrowth> }

const DAY = 86400_000;
const FIELD = { followers: 'followers', views: 'total_views' } as const;

/**
 * Readings (oldest first) as one line per channel. A platform keeps its last known value on days it wasn't read, so a
 * missed run never looks like a drop. What was there at a platform's first reading isn't counted as gained: a
 * channel that joins Feedloop with an audience didn't grow by all of it that day.
 */
export function growthOf(metrics: Metric[], tz: string, now = Date.now()): Growth {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' });
  const rows = metrics.map((m) => ({ m, at: Date.parse(m.captured_at), day: fmt.format(new Date(m.captured_at)) }));
  const days: string[] = [];
  if (rows.length) {
    const last = fmt.format(now);
    for (let d = rows[0].day; d <= last; d = new Date(Date.parse(d) + DAY).toISOString().slice(0, 10)) days.push(d);
  }
  const byChannel: Growth['byChannel'] = {};
  for (const id of new Set(metrics.map((m) => m.channel_id))) {
    const mine = rows.filter((r) => r.m.channel_id === id);
    const platforms = [...new Set(mine.map((r) => r.m.platform))].map((p: Platform) => mine.filter((r) => r.m.platform === p));
    const each = <T>(f: (k: Measure) => T) => ({ followers: f('followers'), views: f('views') });
    const known = (k: Measure) => platforms.map((p) => p.filter((r) => r.m[FIELD[k]] != null));
    const value = (r: (typeof mine)[number] | undefined, k: Measure) => Number(r?.m[FIELD[k]] ?? 0);
    const total = (k: Measure) => known(k).reduce((s, p) => s + value(p.at(-1), k), 0);
    // where a period counts from: the reading when it began, or the platform's first one if it joined later
    const from = (p: typeof mine, n: Range) => p.findLast((r) => r.at <= now - n * DAY) ?? p[0];
    const byRange = <T>(f: (n: Range, k: Measure) => T) => Object.fromEntries(RANGES.map((n) => [n, each((k) => f(n, k))])) as Record<Range, Record<Measure, T>>;
    byChannel[id] = {
      now: each(total),
      gained: byRange((n, k) => known(k).reduce((s, p) => s + value(p.at(-1), k) - value(from(p, n), k), 0)),
      lines: byRange((n, k) => days.slice(-(n + 1)).map((d) => (d < mine[0].day ? null : known(k).reduce((s, p) => {
        const r = p.findLast((x) => x.day <= d), start = from(p, n);
        return r && r.at > start.at ? s + value(r, k) - value(start, k) : s;
      }, 0)))),
    };
  }
  return { days, byChannel };
}
