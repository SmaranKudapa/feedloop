import type { AgentRun, Channel, PlatformAccount, Post, Ref } from './types';

/**
 * The game layer. Everything is derived from real channel data, nothing is stored:
 * XP = 1 per 10 views + 5 per follower + 100 per video posted.
 */
export const XP_RULES = '1 XP per 10 views, 5 per follower, 100 per video posted';

const TITLES: [number, string][] = [[1, 'Rookie'], [3, 'Regular'], [5, 'Rising'], [8, 'Trending'], [12, 'Viral'], [17, 'Famous'], [23, 'Legend'], [30, 'Icon']];
export const xpForLevel = (level: number) => Math.round(1000 * Math.pow(level - 1, 2.25));

export interface Level { level: number; title: string; xp: number; floor: number; next: number; pct: number }
export function levelFor(xp: number): Level {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  const floor = xpForLevel(level), next = xpForLevel(level + 1);
  const title = [...TITLES].reverse().find(([l]) => level >= l)![1];
  return { level, title, xp, floor, next, pct: Math.min(1, (xp - floor) / (next - floor)) };
}

export const views = (p: Post) => (p.publications ?? []).reduce((s, x) => s + (x.views ?? 0), 0);

export function xpFor(posts: Post[], followers: number) {
  const published = posts.filter((p) => p.status === 'published');
  const v = published.reduce((s, p) => s + views(p), 0);
  return Math.round(v / 10 + followers * 5 + published.length * 100);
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

export interface Quest { id: string; label: string; progress: number; goal: number; xp: number; done: boolean; hint: string }
export function dailyQuests(channel: Channel, posts: Post[], refs: Ref[]): Quest[] {
  const today = dayKey(new Date(), channel.timezone);
  const isToday = (iso: string | null) => !!iso && dayKey(iso, channel.timezone) === today;
  const postedToday = posts.filter((p) => isToday(p.published_at));
  const goalPosts = Math.max(1, channel.posts_per_day);
  // views goal scales with the channel: 1.2x the average first-day views of the last 10 videos
  const recent = posts.filter((p) => p.status === 'published').slice(0, 10);
  const avg = recent.length ? recent.reduce((s, p) => s + views(p), 0) / recent.length : 0;
  const goalViews = Math.max(1000, Math.round((avg * 1.2) / 500) * 500);
  const viewsToday = postedToday.reduce((s, p) => s + views(p), 0);
  const refsToday = refs.filter((r) => r.source === 'user' && isToday(r.created_at)).length;
  const briefs = posts.filter((p) => p.origin === 'user' && isToday(p.created_at)).length;
  const q = (id: string, label: string, progress: number, goal: number, xp: number, hint: string): Quest => ({ id, label, progress: Math.min(progress, goal), goal, xp, done: progress >= goal, hint });
  return [
    q('post', `Post ${goalPosts} video${goalPosts > 1 ? 's' : ''} today`, postedToday.length, goalPosts, 150, 'The agents handle this on autopilot.'),
    q('views', `${goalViews.toLocaleString('en-US')} views on today’s videos`, viewsToday, goalViews, 200, 'Scales with your channel: 1.2× your recent average.'),
    q('scout', 'Feed the scout one reference', refsToday, 1, 50, 'Paste a video you like on the References tab.'),
    q('direct', 'Direct one video yourself', briefs, 1, 75, 'Write a brief in “Make the next video yourself”.'),
  ];
}

export interface Achievement { id: string; label: string; desc: string; done: boolean; progress: number; goal: number; tier: 'bronze' | 'silver' | 'gold' }
export function achievements(posts: Post[], followers: number, accounts: PlatformAccount[], bestStreak: number, hasStrategy: boolean): Achievement[] {
  const pub = posts.filter((p) => p.status === 'published');
  const top = Math.max(0, ...pub.map(views));
  const mine = pub.filter((p) => p.origin === 'user').length;
  const a = (id: string, label: string, desc: string, progress: number, goal: number, tier: Achievement['tier']): Achievement => ({ id, label, desc, progress: Math.min(progress, goal), goal, done: progress >= goal, tier });
  return [
    a('first', 'First upload', 'Post your first video', pub.length, 1, 'bronze'),
    a('ten', 'Ten down', 'Post 10 videos', pub.length, 10, 'bronze'),
    a('fifty', 'Half century', 'Post 50 videos', pub.length, 50, 'silver'),
    a('10k', '10K club', 'One video passes 10,000 views', top, 10_000, 'bronze'),
    a('100k', '100K club', 'One video passes 100,000 views', top, 100_000, 'silver'),
    a('1m', 'Million club', 'One video passes 1,000,000 views', top, 1_000_000, 'gold'),
    a('f1k', '1K fans', 'Reach 1,000 followers', followers, 1_000, 'bronze'),
    a('f10k', '10K fans', 'Reach 10,000 followers', followers, 10_000, 'silver'),
    a('f100k', '100K fans', 'Reach 100,000 followers', followers, 100_000, 'gold'),
    a('streak', 'On fire', 'Post 7 days in a row', bestStreak, 7, 'silver'),
    a('everywhere', 'Everywhere', 'Connect YouTube, TikTok and Instagram', accounts.filter((x) => x.enabled).length, 3, 'bronze'),
    a('director', 'Director', 'Post 5 videos from your own briefs', mine, 5, 'silver'),
    a('brain', 'Big brain', 'Get your first strategist report', hasStrategy ? 1 : 0, 1, 'bronze'),
  ];
}

export const AGENTS: { key: AgentRun['agent']; name: string; role: string; color: string }[] = [
  { key: 'scout', name: 'Scout', role: 'Finds what’s trending', color: '#2fa597' },
  { key: 'strategist', name: 'Strategist', role: 'Learns what wins', color: '#a97fe0' },
  { key: 'planner', name: 'Planner', role: 'Keeps the queue full', color: '#8fa0b8' },
  { key: 'ideator', name: 'Ideator', role: 'Writes each idea', color: '#e8b04b' },
  { key: 'renderer', name: 'Renderer', role: 'Builds the video', color: '#e0603f' },
  { key: 'publisher', name: 'Publisher', role: 'Posts everywhere', color: '#5aa0e6' },
  { key: 'analyst', name: 'Analyst', role: 'Pulls the stats', color: '#7fd3a0' },
];
export const agentColor = (k: string | null) => AGENTS.find((a) => a.key === k)?.color ?? 'var(--trace)';
