/**
 * How good was a video? Judged by what viewers did, not by how many YouTube happened to send:
 *
 *  - stayed:    share of viewers who didn't swipe away (weight 2)
 *  - retention: average % watched, compared with videos of about the same length (weight 1)
 *
 * Each is measured against this channel's own videos: 0 = typical, +1 = one usual step above typical
 * (the channel's own spread), clipped to +-2.5, and pulled toward 0 while the video has few views.
 *
 *  quality = weighted average of the two;  score = SCORE_SCALE * quality
 *
 * Views, likes, shares and subs are kept for display but don't score a video. Tested on 278 real posts (Dec 29 2026):
 * views land in the same place whatever the format, and most videos get 0 shares and 0 subs, so scoring on
 * them ranked formats almost at random. They are still watched per channel (strategist's trend, overseers).
 *
 * A video is only JUDGED when viewers have had their say. Otherwise it says nothing about its format:
 *  - 'not_shown': under NOT_SHOWN views, YouTube barely showed it
 *  - 'too_new':   under SETTLE_DAYS old. YouTube's swipe and retention numbers lag its view counter, so a
 *                 2-day-old video looks like half its viewers swiped away
 *  - 'no_data':   shown and old enough, but the platform gave no viewer numbers
 */
import { NOT_SHOWN } from './overseers/signals.js';
export { NOT_SHOWN };
export const SETTLE_DAYS = 4;
/** Score units: a lift of 0.2 is about 20 places better out of 100 of the channel's videos. lifecycle.ts thresholds rely on it. */
export const SCORE_SCALE = 0.4;
const PRIOR_VIEWS = 100; // a rate needs about this many views before it's trusted
const CLIP = 2.5;
const POTENTIAL_QUALITY = 0.75;
const MIN_FOR_BASE = 5, MIN_FOR_LENGTH = 12;

export interface Counts {
  views: number; likes: number; comments: number;
  /** the most views on any one platform: did anyone get shown this? */
  shownViews: number;
  /** shares, and the views of the platforms that report them (YouTube only does through Analytics) */
  shares: number | null; shareViews: number;
  /** real length in seconds, when known */
  length: number | null;
  /** YouTube Analytics numbers with YouTube's own views, so rates aren't diluted by other platforms */
  yt: { views: number; engaged_views: number; avg_view_pct: number; subs_gained: number } | null;
}

/** Sum a post's publications into Counts. plannedSec: the planned length, used until YouTube tells the real one. */
export function countsOf(pubs: any[], plannedSec?: number | null): Counts {
  const n = (x: any) => Number(x ?? 0);
  const views = pubs.reduce((m, x) => m + n(x.views), 0);
  const sharing = pubs.filter((x) => x.platform !== 'youtube' || x.engaged_views != null);
  const yt = pubs.find((x) => x.platform === 'youtube' && x.engaged_views != null);
  const real = yt && n(yt.avg_view_pct) > 0 && n(yt.avg_view_sec) > 0 ? n(yt.avg_view_sec) / (n(yt.avg_view_pct) / 100) : 0;
  return {
    views, likes: pubs.reduce((m, x) => m + n(x.likes), 0), comments: pubs.reduce((m, x) => m + n(x.comments), 0),
    shownViews: pubs.reduce((m, x) => Math.max(m, n(x.views)), 0),
    shares: sharing.length ? sharing.reduce((m, x) => m + n(x.shares), 0) : null, shareViews: sharing.reduce((m, x) => m + n(x.views), 0),
    length: real || n(plannedSec) || null,
    yt: yt ? { views: n(yt.views), engaged_views: n(yt.engaged_views), avg_view_pct: n(yt.avg_view_pct), subs_gained: n(yt.subs_gained) } : null,
  };
}

export type Verdict = 'judged' | 'not_shown' | 'too_new' | 'no_data';
export interface Perf {
  score: number; reach: number; quality: number; potential: boolean; verdict: Verdict;
  /** each signal's raw value and its log2 vs typical, for the dashboard and the strategist's prompt */
  signals: Record<string, { value: number; vs: number }>;
}

const rates: Record<string, { fallback: number; label: string; rate: (c: Counts) => number | null }> = {
  stayed: { fallback: 0.5, label: 'did not swipe away', rate: (c) => (c.yt?.views && c.yt.engaged_views > 0 ? Math.min(1, c.yt.engaged_views / c.yt.views) : null) },
  retention: { fallback: 0.7, label: 'watched', rate: (c) => (c.yt && c.yt.avg_view_pct > 0 ? c.yt.avg_view_pct / 100 : null) },
  shares: { fallback: 0.004, label: 'share rate', rate: (c) => (c.shares != null && c.shareViews ? c.shares / c.shareViews : null) },
  subs: { fallback: 0.001, label: 'subs per view', rate: (c) => (c.yt?.views ? c.yt.subs_gained / c.yt.views : null) },
  likes: { fallback: 0.04, label: 'like rate', rate: (c) => (c.views ? c.likes / c.views : null) },
  comments: { fallback: 0.002, label: 'comment rate', rate: (c) => (c.views ? c.comments / c.views : null) },
};
export const SIGNAL_LABEL = Object.fromEntries(Object.entries(rates).map(([k, s]) => [k, s.label]));

/** The signals that score a video. floor: smallest spread to divide by, so tiny differences don't look big. */
const SCORED: Record<'stayed' | 'retention', { w: number; spread: number; floor: number }> = {
  stayed: { w: 2, spread: 0.08, floor: 0.03 },
  retention: { w: 1, spread: 0.18, floor: 0.06 },
};

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
/** Spread that one freak video can't blow up (median distance from the median, scaled to a standard deviation). */
const spreadOf = (xs: number[]) => { const m = median(xs); return 1.4826 * median(xs.map((x) => Math.abs(x - m))); };

export interface Baseline {
  /** the channel's usual value of every signal */
  typical: Record<string, number>;
  /** centre and spread of the scored ones (retention: after taking length out) */
  scored: Record<'stayed' | 'retention', { mid: number; spread: number }>;
  /** how % watched changes with length on this channel (per doubling, never positive), around refLen */
  length: { slope: number; ref: number };
}

const settled = (c: Counts, ageDays: number) => c.shownViews >= NOT_SHOWN && ageDays >= SETTLE_DAYS;

/** What is typical on this channel, from the videos YouTube really showed. */
export function baselines(all: { c: Counts; age: number }[]): Baseline {
  const seen = all.filter((x) => settled(x.c, x.age)).map((x) => x.c);
  const typical: Record<string, number> = {};
  for (const [k, s] of Object.entries(rates)) {
    const xs = seen.map(s.rate).filter((x): x is number => x != null && x > 0);
    typical[k] = xs.length >= MIN_FOR_BASE ? median(xs) : s.fallback;
  }
  // longer videos get a lower % watched: fit that on the channel's own videos (values capped, since a loop can read 1000%)
  const pts = seen.map((c) => ({ x: c.length ? Math.log2(c.length) : null, y: rates.retention.rate(c) })).filter((p): p is { x: number; y: number } => p.x != null && p.y != null)
    .map((p) => ({ x: p.x, y: Math.min(p.y, 2 * typical.retention) }));
  const length = { slope: 0, ref: pts.length ? median(pts.map((p) => p.x)) : 0 };
  if (pts.length >= MIN_FOR_LENGTH) {
    const mx = pts.reduce((m, p) => m + p.x, 0) / pts.length, my = pts.reduce((m, p) => m + p.y, 0) / pts.length;
    const sxx = pts.reduce((m, p) => m + (p.x - mx) ** 2, 0);
    if (sxx / pts.length > 0.01) length.slope = Math.min(0, pts.reduce((m, p) => m + (p.x - mx) * (p.y - my), 0) / sxx);
  }
  const base: Baseline = { typical, length, scored: {} as Baseline['scored'] };
  for (const k of ['stayed', 'retention'] as const) {
    const xs = seen.map((c) => measure(k, c, base)).filter((x): x is number => x != null);
    base.scored[k] = xs.length >= MIN_FOR_BASE ? { mid: median(xs), spread: Math.max(SCORED[k].floor, spreadOf(xs)) } : { mid: rates[k].fallback, spread: SCORED[k].spread };
  }
  return base;
}

/** The value a scored signal is compared on: retention as if the video had the channel's usual length. */
function measure(k: 'stayed' | 'retention', c: Counts, b: Pick<Baseline, 'length'>): number | null {
  const v = rates[k].rate(c);
  if (v == null || k === 'stayed' || !c.length) return v;
  return v - b.length.slope * (Math.log2(c.length) - b.length.ref);
}

/** log10 of views, adjusted for age (most Shorts views land in week one). For the channel's trend, not for scoring. */
export function reachOf(c: Counts, ageDays: number) {
  const age = Math.max(0.5, ageDays);
  return Math.log10(1 + (age >= 7 ? c.views : c.views * Math.min(3, 7 / age) ** 0.5));
}

export function score(c: Counts, ageDays: number, base: Baseline, medianReach: number | null): Perf {
  const reach = reachOf(c, ageDays);
  const trust = c.shownViews / (c.shownViews + PRIOR_VIEWS);
  const signals: Perf['signals'] = {};
  for (const [k, s] of Object.entries(rates)) {
    const r = s.rate(c);
    if (r != null) signals[k] = { value: r, vs: Math.max(-2, Math.min(2, Math.log2(Math.max(r, base.typical[k] / 8) / base.typical[k]))) * trust };
  }
  let sum = 0, wsum = 0;
  for (const k of ['stayed', 'retention'] as const) {
    const v = measure(k, c, base);
    if (v == null) continue;
    const { mid, spread } = base.scored[k];
    sum += SCORED[k].w * Math.max(-CLIP, Math.min(CLIP, (v - mid) / spread)); wsum += SCORED[k].w;
  }
  const verdict: Verdict = ageDays < SETTLE_DAYS ? 'too_new' : c.shownViews < NOT_SHOWN ? 'not_shown' : wsum ? 'judged' : 'no_data';
  const quality = verdict === 'judged' ? (sum / wsum) * trust : 0;
  return { score: SCORE_SCALE * quality, reach, quality, verdict, signals, potential: verdict === 'judged' && quality >= POTENTIAL_QUALITY && medianReach != null && reach < medianReach };
}

/** "did not swipe away 55% (1.2x typical), ..." the numbers that scored it, then the strongest other signal. */
export function describe(p: Perf): string {
  const other = Object.entries(p.signals).filter(([k, s]) => !(k in SCORED) && s.value > 0).sort((a, b) => Math.abs(b[1].vs) - Math.abs(a[1].vs)).slice(0, 1).map(([k]) => k);
  return ['stayed', 'retention', ...other].filter((k) => p.signals[k]).map((k) => {
    const s = p.signals[k];
    return `${rates[k].label} ${k in SCORED ? `${Math.round(s.value * 100)}%` : `${(s.value * 100).toFixed(1)}%`} (${(2 ** s.vs).toFixed(1)}x typical)`;
  }).join(', ');
}
