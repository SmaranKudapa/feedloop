/**
 * How good was a video? Two parts, kept separate so a small video with a great audience reaction
 * isn't buried under bigger ones:
 *
 *  - reach:   log10 of views, adjusted for age (most Shorts views land in week one).
 *  - quality: how viewers reacted, per view, compared with this channel's typical video.
 *             Each signal is log2(rate / typical), so 0 = typical, +1 = twice as good, clipped to +-2,
 *             then averaged with weights. Rates on a few views are noisy, so each one is pulled
 *             toward typical until the video has a few hundred views.
 *
 *  score = reach + QUALITY_WEIGHT * quality
 *
 * With QUALITY_WEIGHT 0.6, a video that is twice as good on every signal beats one with 3-4x its views.
 * A video below the channel's median reach but clearly above typical quality is flagged "potential":
 * the idea works, it just wasn't shown to enough people yet.
 */

export interface Counts {
  views: number; likes: number; comments: number;
  /** shares, and the views of the platforms that report them (YouTube only does through Analytics) */
  shares: number | null; shareViews: number;
  /** YouTube Analytics numbers with YouTube's own views, so rates aren't diluted by other platforms */
  yt: { views: number; engaged_views: number; avg_view_pct: number; subs_gained: number } | null;
}

/** Sum a post's publications into Counts. */
export function countsOf(pubs: any[]): Counts {
  const n = (x: any) => Number(x ?? 0);
  const views = pubs.reduce((m, x) => m + n(x.views), 0);
  const sharing = pubs.filter((x) => x.platform !== 'youtube' || x.engaged_views != null);
  const yt = pubs.find((x) => x.platform === 'youtube' && x.engaged_views != null);
  return {
    views, likes: pubs.reduce((m, x) => m + n(x.likes), 0), comments: pubs.reduce((m, x) => m + n(x.comments), 0),
    shares: sharing.length ? sharing.reduce((m, x) => m + n(x.shares), 0) : null, shareViews: sharing.reduce((m, x) => m + n(x.views), 0),
    yt: yt ? { views: n(yt.views), engaged_views: n(yt.engaged_views), avg_view_pct: n(yt.avg_view_pct), subs_gained: n(yt.subs_gained) } : null,
  };
}
export interface Perf {
  score: number; reach: number; quality: number; potential: boolean;
  /** each signal's raw value and its log2 vs typical, for the dashboard and the strategist's prompt */
  signals: Record<string, { value: number; vs: number }>;
}

export const QUALITY_WEIGHT = 0.6;
const PRIOR_VIEWS = 300; // a rate needs about this many views before it's trusted
const POTENTIAL_QUALITY = 0.5; // ~1.4x typical across the board

/** weight; typical value used until the channel has 5 videos with the signal; how to read it from counts */
const SIGNALS: Record<string, { w: number; fallback: number; rate: (c: Counts) => number | null; label: string }> = {
  retention: { w: 3, fallback: 0.75, label: 'watched', rate: (c) => (c.yt && c.yt.avg_view_pct > 0 ? c.yt.avg_view_pct / 100 : null) },
  shares: { w: 2, fallback: 0.004, label: 'share rate', rate: (c) => (c.shares != null && c.shareViews ? c.shares / c.shareViews : null) },
  subs: { w: 2, fallback: 0.001, label: 'subs per view', rate: (c) => (c.yt?.views ? c.yt.subs_gained / c.yt.views : null) },
  likes: { w: 1.5, fallback: 0.04, label: 'like rate', rate: (c) => (c.views ? c.likes / c.views : null) },
  stayed: { w: 1, fallback: 0.7, label: 'did not swipe away', rate: (c) => (c.yt?.views ? Math.min(1, c.yt.engaged_views / c.yt.views) : null) },
  comments: { w: 0.5, fallback: 0.002, label: 'comment rate', rate: (c) => (c.views ? c.comments / c.views : null) },
};
export const SIGNAL_LABEL = Object.fromEntries(Object.entries(SIGNALS).map(([k, s]) => [k, s.label]));

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/** Typical value of each signal on this channel (median of videos with enough views), else a generic Shorts benchmark. */
export function baselines(all: Counts[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, s] of Object.entries(SIGNALS)) {
    const xs = all.filter((c) => c.views >= 50).map(s.rate).filter((x): x is number => x != null && x > 0);
    out[k] = xs.length >= 5 ? median(xs) : s.fallback;
  }
  return out;
}

export function score(c: Counts, ageDays: number, base: Record<string, number>, medianReach: number | null): Perf {
  const age = Math.max(0.5, ageDays);
  const views7 = age >= 7 ? c.views : c.views * Math.min(3, 7 / age) ** 0.5;
  const reach = Math.log10(1 + views7);
  const trust = c.views / (c.views + PRIOR_VIEWS);
  const signals: Perf['signals'] = {};
  let sum = 0, wsum = 0;
  for (const [k, s] of Object.entries(SIGNALS)) {
    const r = s.rate(c);
    if (r == null) continue;
    const vs = Math.max(-2, Math.min(2, Math.log2(Math.max(r, base[k] / 8) / base[k]))) * trust;
    signals[k] = { value: r, vs };
    sum += s.w * vs; wsum += s.w;
  }
  const quality = wsum ? sum / wsum : 0;
  const potential = quality >= POTENTIAL_QUALITY && c.views >= 100 && medianReach != null && reach < medianReach;
  return { score: reach + QUALITY_WEIGHT * quality, reach, quality, potential, signals };
}

/** "watched 92% · share rate 2.1x typical" style summary of the strongest signals. */
export function describe(p: Perf): string {
  return Object.entries(p.signals).sort((a, b) => Math.abs(b[1].vs) - Math.abs(a[1].vs)).slice(0, 3)
    .map(([k, s]) => `${SIGNALS[k].label} ${k === 'retention' || k === 'stayed' ? `${Math.round(s.value * 100)}%` : `${(s.value * 100).toFixed(1)}%`} (${(2 ** s.vs).toFixed(1)}x typical)`).join(', ');
}
