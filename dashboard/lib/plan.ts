import type { Cost } from './types';

/**
 * Estimating how much of the Claude plan each request uses.
 *
 * Claude Code doesn't tell background runs a per-request percentage. What we do know per request:
 * its tokens and the CLI's API-equivalent figure (`meta.equiv`), which weighs cache reads, fresh input
 * and output the way Anthropic prices compute. Plan limits track compute, so that figure is a good
 * relative weight. One calibration point ("the weekly limit was at X% when Feedloop had used W")
 * turns weights into % of the weekly limit. The weight is internal only: never shown as money.
 */
export interface PlanCalibration { pct: number; at: string; weight: number; since: string; source: 'you' | 'claude' }

// Older requests (before `equiv` was recorded) are weighed from tokens at Sonnet-like relative rates.
// Their input includes cache reads, so they come out somewhat high.
const IN_RATE = 3 / 1e6, OUT_RATE = 15 / 1e6;

export function weightOf(c: Cost): number {
  if (c.kind !== 'llm') return 0;
  const m = c.meta ?? {};
  if (typeof m.equiv === 'number' && m.equiv > 0) return m.equiv;
  if (typeof m.fresh === 'number') return m.fresh * IN_RATE + (m.cache_write ?? 0) * IN_RATE * 1.25 + (m.cache_read ?? 0) * IN_RATE * 0.1 + (m.output ?? 0) * OUT_RATE;
  if (typeof m.input === 'number') return m.input * IN_RATE + (m.output ?? 0) * OUT_RATE;
  return Number(c.units) * IN_RATE;
}

/** Weight that equals 100% of the weekly limit, or null before any calibration. */
export const capacityOf = (cal: PlanCalibration | null) => (cal && cal.pct > 0 && cal.weight > 0 ? cal.weight / (cal.pct / 100) : null);

/** % of the weekly limit that `weight` represents. */
export const pctOf = (weight: number, cap: number | null) => (cap ? (weight / cap) * 100 : null);

export function fmtPct(p: number | null | undefined): string {
  if (p == null || !isFinite(p)) return '-';
  if (p === 0) return '0%';
  if (p < 0.01) return '<0.01%';
  if (p < 1) return `${p.toFixed(2)}%`;
  if (p < 10) return `${p.toFixed(1)}%`;
  return `${Math.round(p)}%`;
}

/** Each video's direct plan weight (ideator, reviewer, revisions), plus requests tied to no video (overhead). */
export function videoWeights(costs: Cost[]) {
  const byVideo = new Map<string, number>();
  let overhead = 0;
  for (const c of costs) {
    if (c.kind !== 'llm') continue;
    const w = weightOf(c);
    if (c.post_id) byVideo.set(c.post_id, (byVideo.get(c.post_id) ?? 0) + w);
    else overhead += w;
  }
  return { byVideo, overhead };
}
