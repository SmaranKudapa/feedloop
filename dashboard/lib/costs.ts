import type { Cost, Post } from './types';
import type { DayCost } from './cost-kinds';

export const KINDS = ['llm', 'render', 'storage', 'tts', 'api'] as const;
const dayKey = (d: Date, tz: string) => d.toLocaleDateString('en-CA', { timeZone: tz });

export function byDay(costs: Cost[], tz: string, days = 30, measure: 'usd' | 'units' | ((c: Cost) => number) = 'usd', key: (c: Cost) => string = (c) => c.kind): DayCost[] {
  const out: DayCost[] = [];
  const idx = new Map<string, DayCost>();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400_000);
    const row: DayCost = { day: dayKey(d, tz), label: d.toLocaleDateString('en-US', { timeZone: tz, month: 'short', day: 'numeric' }), byKind: {}, total: 0, videos: 0 };
    out.push(row); idx.set(row.day, row);
  }
  const vids = new Map<string, Set<string>>();
  for (const c of costs) {
    const row = idx.get(dayKey(new Date(c.created_at), tz));
    if (!row || c.kind === 'hosting') continue;
    const v = typeof measure === 'function' ? measure(c) : measure === 'usd' ? Number(c.usd) : Number(c.units);
    const k = key(c);
    row.byKind[k] = (row.byKind[k] ?? 0) + v;
    row.total += v;
    if (c.post_id) { const s = vids.get(row.day) ?? new Set(); s.add(c.post_id); vids.set(row.day, s); }
  }
  for (const r of out) r.videos = vids.get(r.day)?.size ?? 0;
  return out;
}

export function perPost(costs: Cost[]) {
  const m = new Map<string, Record<string, number>>();
  for (const c of costs) {
    if (!c.post_id) continue;
    const r = m.get(c.post_id) ?? {};
    r[c.kind] = (r[c.kind] ?? 0) + Number(c.usd);
    r.total = (r.total ?? 0) + Number(c.usd);
    m.set(c.post_id, r);
  }
  return m;
}

export function summary(costs: Cost[], posts: Post[], tz: string) {
  const total = costs.reduce((s, c) => s + Number(c.usd), 0);
  const today = dayKey(new Date(), tz);
  const spentToday = costs.filter((c) => dayKey(new Date(c.created_at), tz) === today).reduce((s, c) => s + Number(c.usd), 0);
  const pp = perPost(costs);
  const made = pp.size;
  const videoSpend = [...pp.values()].reduce((s, r) => s + r.total, 0);
  const overhead = total - videoSpend; // scouting, strategist, analyst: not tied to one video
  const ids = new Set(pp.keys());
  const views = posts.filter((p) => ids.has(p.id)).reduce((s, p) => s + (p.publications ?? []).reduce((a, x) => a + (x.views ?? 0), 0), 0);
  const days = Math.max(1, Math.min(30, (Date.now() - Math.min(Date.now(), ...costs.map((c) => +new Date(c.created_at)))) / 86400_000));
  const hosting = Number(process.env.HOSTING_USD_PER_MONTH ?? 0);
  return {
    total, spentToday, made, overhead,
    perVideo: made ? total / made : 0, perVideoDirect: made ? videoSpend / made : 0,
    per1k: views ? (total / views) * 1000 : 0, views,
    monthly: (total / days) * 30 + hosting, hosting,
    byKind: Object.fromEntries(KINDS.map((k) => [k, costs.filter((c) => c.kind === k).reduce((s, c) => s + Number(c.usd), 0)])) as Record<string, number>,
  };
}
