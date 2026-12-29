import type { AgentRun, Post } from './types';

/** Small derived stats for the channel header and agent cards. */
export const views = (p: Post) => (p.publications ?? []).reduce((s, x) => s + (x.views ?? 0), 0);
/** The strategist's score (what viewers did). Videos it couldn't judge come after every judged one, most viewed first. */
export const best = (p: Post) => (p.perf && (p.perf.verdict ?? 'judged') === 'judged' ? p.perf.score : -100 + Math.log10(1 + views(p)));

const SIG: Record<string, [string, (v: number) => string]> = {
  retention: ['watched', (v) => `${Math.round(v * 100)}%`],
  shares: ['shares', (v) => `${(v * 100).toFixed(1)}%`],
  subs: ['subs/view', (v) => `${(v * 100).toFixed(2)}%`],
  likes: ['likes', (v) => `${(v * 100).toFixed(1)}%`],
  stayed: ['stayed', (v) => `${Math.round(v * 100)}%`],
  comments: ['comments', (v) => `${(v * 100).toFixed(1)}%`],
};
/** e.g. "92% watched · 2.1% shares": the strongest two signals, as rates per view. */
export function reaction(p: Post): { text: string; title: string } | null {
  const s = p.perf?.signals;
  if (!s || !Object.keys(s).length) return null;
  const order = ['stayed', 'retention', 'shares', 'subs', 'likes', 'comments'].filter((k) => s[k]);
  const fmt = (k: string) => `${SIG[k][1](s[k].value)} ${SIG[k][0]}`;
  const title = order.map((k) => `${fmt(k)} (${(2 ** s[k].vs).toFixed(1)}x typical)`).join(' · ');
  return { text: order.slice(0, 2).map(fmt).join(' · '), title: `Per view, vs this channel's typical video: ${title}` };
}

const dayKey = (iso: string | Date, tz: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: tz });

/** Days in a row with at least one video posted, ending today (or yesterday, so it isn't lost before today's post). */
export function streaks(posts: Post[], tz: string) {
  const days = new Set(posts.filter((p) => p.published_at).map((p) => dayKey(p.published_at!, tz)));
  const D = 86400_000;
  let current = 0;
  let t = Date.now();
  if (!days.has(dayKey(new Date(t), tz))) t -= D;
  while (days.has(dayKey(new Date(t), tz))) { current++; t -= D; }
  const sorted = [...days].sort();
  let best = 0, run = 0, prev = '';
  for (const d of sorted) {
    run = prev && (new Date(d).getTime() - new Date(prev).getTime()) === D ? run + 1 : 1;
    best = Math.max(best, run); prev = d;
  }
  return { current, best, postedToday: days.has(dayKey(new Date(), tz)) };
}

export const AGENTS: { key: AgentRun['agent']; name: string; role: string; color: string }[] = [
  { key: 'scout', name: 'Scout', role: 'Finds what’s trending', color: '#2fa597' },
  { key: 'inventor', name: 'Format Lab', role: 'Invents formats and themes', color: '#e86fb0' },
  { key: 'strategist', name: 'Strategist', role: 'Learns what wins', color: '#a97fe0' },
  { key: 'planner', name: 'Planner', role: 'Keeps the queue full', color: '#8fa0b8' },
  { key: 'ideator', name: 'Ideator', role: 'Writes each idea', color: '#e8b04b' },
  { key: 'renderer', name: 'Renderer', role: 'Builds the video', color: '#e0603f' },
  { key: 'reviewer', name: 'Reviewer', role: 'Checks every video', color: '#f2c94c' },
  { key: 'publisher', name: 'Publisher', role: 'Posts everywhere', color: '#5aa0e6' },
  { key: 'overseer', name: 'Overseer', role: 'Steps in on problems', color: '#f0f3e4' },
  { key: 'analyst', name: 'Analyst', role: 'Pulls the stats', color: '#7fd3a0' },
];
export const agentColor = (k: string | null) => AGENTS.find((a) => a.key === k)?.color ?? 'var(--trace)';
