/**
 * What counts as a channel in trouble. Pure number checks (no AI, no database), so they can run every hour for free
 * and be tested on real data. Two problems, each its own case:
 *  - views: the last videos are not shown at all, or get far fewer views than this channel usually gets
 *  - subs:  people watch but (almost) nobody subscribes
 */
export interface VideoStat { id: string; title: string; format: string; at: number; views: number; subs: number | null; watched: number | null; stayed: number | null; likes: number }
export interface GrowthPoint { at: number; followers: number; views: number }
export interface Signal {
  problem: 'views' | 'subs';
  kind: 'not_shown' | 'falling' | 'no_subs' | 'few_subs';
  /** plain words, with the numbers */
  text: string;
  since: number;
  now: number; usual: number | null;
}

const H = 3600_000, DAY = 24 * H;
export const MATURE = 36 * H; // a Short gets most of its first test audience in a day and a half
const RECENT = 6, MIN_VIDEOS = 4;
export const NOT_SHOWN = 100; // a video that got a real test audience has hundreds of views or more (scoring.ts uses it too)
const FALL = 0.55, RECOVERED = 0.75; // opens below 55% of the usual views, closes at 75%, so it doesn't flap
const SUBS_PER_1K = 0.5, SUBS_OK = 0.7, SUBS_MIN_VIEWS = 10_000, SUBS_STALL_VIEWS = 2000;

export const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return !s.length ? 0 : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/** The channel's usual views: its best stretch of six videos (median, so one viral video doesn't set the bar). */
export function usualViews(videos: VideoStat[]): number | null {
  const v = videos.map((x) => x.views);
  if (v.length < RECENT + MIN_VIDEOS) return null;
  let best = 0;
  for (let i = 0; i + RECENT <= v.length; i++) best = Math.max(best, median(v.slice(i, i + RECENT)));
  return best;
}

/**
 * open: the case already exists (its usual views are kept, because a long slump would lower the bar).
 * after: only judge videos posted since then (to measure whether a step worked). 'wait' = too few videos to say.
 */
export function viewsSignal(all: VideoStat[], now: number, o: { open?: { usual: number | null }; after?: number } = {}): Signal | null | 'wait' {
  const mature = all.filter((v) => now - v.at > MATURE).sort((a, b) => a.at - b.at);
  const pool = o.after ? mature.filter((v) => v.at > o.after!) : mature;
  const recent = pool.slice(-RECENT);
  if (recent.length < MIN_VIDEOS || now - recent.at(-1)!.at > 10 * DAY) return 'wait';
  const usual = o.open?.usual ?? usualViews(mature);
  const m = Math.round(median(recent.map((v) => v.views)));
  const bar = usual == null ? NOT_SHOWN : Math.max(NOT_SHOWN, usual * (o.open ? RECOVERED : FALL));
  if (m >= bar) return null;
  let i = mature.length;
  while (i > 0 && mature[i - 1].views < bar) i--;
  const since = mature[i]?.at ?? recent[0].at;
  const was = usual != null && usual >= NOT_SHOWN ? ` It used to get about ${Math.round(usual).toLocaleString('en-US')}.` : '';
  return m < NOT_SHOWN
    ? { problem: 'views', kind: 'not_shown', since, now: m, usual, text: `The last ${recent.length} videos got about ${m} view${m === 1 ? '' : 's'} each, so they are barely being shown to anyone.${was}` }
    : { problem: 'views', kind: 'falling', since, now: m, usual, text: `The last ${recent.length} videos got about ${m.toLocaleString('en-US')} views each, ${Math.round(100 * (1 - m / usual!))}% below usual.${was}` };
}

export function subsSignal(points: GrowthPoint[], now: number, open = false): Signal | null | 'wait' {
  const ps = points.filter((p) => now - p.at < 21 * DAY).sort((a, b) => a.at - b.at);
  const last = ps.at(-1), start = [...ps].reverse().find((p) => now - p.at >= 7 * DAY);
  if (!last || !start || now - last.at > 2 * DAY) return 'wait';
  const gained = last.followers - start.followers, views = last.views - start.views;
  const per1k = views > 0 ? (gained / views) * 1000 : 0;
  if (gained <= 0 && views >= SUBS_STALL_VIEWS) return { problem: 'subs', kind: 'no_subs', since: start.at, now: gained, usual: null, text: `${views.toLocaleString('en-US')} views in the last 7 days, but no new subscribers.` };
  if (views >= SUBS_MIN_VIEWS && per1k < (open ? SUBS_OK : SUBS_PER_1K)) return { problem: 'subs', kind: 'few_subs', since: start.at, now: gained, usual: null, text: `${views.toLocaleString('en-US')} views in the last 7 days brought only ${gained} subscriber${gained === 1 ? '' : 's'} (1 per ${Math.round(views / Math.max(1, gained)).toLocaleString('en-US')} views).` };
  return null;
}

/** The same error with different numbers, ids or names counts as the same problem. */
export const sameError = (m: string) => m.toLowerCase().replace(/"[^"]*"/g, '""').replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, '#').replace(/\d+/g, '#').replace(/\s+/g, ' ').trim().slice(0, 90);
