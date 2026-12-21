import { db, must, type Channel } from './db.js';
import { notify } from './alerts.js';
import { displayTz, pausedUntil } from './limits.js';

/**
 * The morning summary on Telegram (owner, Dec 21 2026): once a day, on the first run from 8 AM in the dashboard's
 * time zone. Numbers from the database only, no AI, so it also arrives while the Claude plan is used up.
 * Problems get their own messages as they happen (alerts.ts, overseers); this only lists what is still open.
 */
const HOUR = 8, LATEST = 14, KEY = 'digest'; // no run between 8 AM and 2 PM: skip the day rather than send a "morning" summary at night
const DAY = 86400_000;

export interface DigestData {
  channels: Pick<Channel, 'id' | 'name' | 'status'>[];
  metrics: { channel_id: string; platform: string; followers: number | null; total_views: number | null; captured_at: string }[]; // oldest first
  posted: { channel_id: string; title: string | null; published_at: string; views: number }[]; // last two days
  scheduled: { channel_id: string; scheduled_for: string }[];
  checks: { area: string; status: string; message: string; fix: string | null }[];
  cases: { title: string; status: string; act_at: string | null; fix: { state: string; url?: string } | null }[];
  aiPaused: Date | null;
}

const num = (n: number) => Math.round(n).toLocaleString('en-US');
const gain = (n: number) => `${n < 0 ? '−' : '+'}${num(Math.abs(n))}`;
const many = (n: number, one: string, more = `${one}s`) => `${num(n)} ${n === 1 ? one : more}`;
const cut = (s: string, n: number) => (s.length > n ? `${[...s].slice(0, n - 1).join('').trimEnd()}…` : s);

/** Latest count and how much it grew in a day, over all platforms. Null growth: no reading from a day ago to compare with. */
function growth(d: DigestData, id: string, key: 'followers' | 'total_views', now: number) {
  let total: number | null = null, plus: number | null = null;
  for (const p of new Set(d.metrics.filter((m) => m.channel_id === id).map((m) => m.platform))) {
    const rows = d.metrics.filter((m) => m.channel_id === id && m.platform === p && m[key] != null);
    const last = rows.at(-1), before = rows.filter((m) => { const age = now - Date.parse(m.captured_at); return age >= 22 * 3600_000 && age < 36 * 3600_000; }).at(-1);
    if (!last) continue;
    total = (total ?? 0) + last[key]!;
    if (before) plus = (plus ?? 0) + last[key]! - before[key]!;
  }
  return { total, plus };
}

export function digestText(d: DigestData, now: number, tz: string): string {
  const at = (x: string | Date, o: Intl.DateTimeFormatOptions) => new Date(x).toLocaleString('en-US', { timeZone: tz, ...o });
  const time = { hour: 'numeric', minute: '2-digit' } as const, date = (x: string | Date) => at(x, { year: 'numeric', month: 'numeric', day: 'numeric' });
  const running = d.channels.filter((c) => c.status === 'active'), paused = d.channels.filter((c) => c.status !== 'active');
  const lately = d.posted.filter((p) => now - Date.parse(p.published_at) < DAY);
  const all: { views: number | null; followers: number | null } = { views: null, followers: null }; // null: nothing to compare with, so say nothing
  const lines = running.map((c) => {
    const v = growth(d, c.id, 'total_views', now), f = growth(d, c.id, 'followers', now);
    if (v.plus != null) all.views = (all.views ?? 0) + v.plus;
    if (f.plus != null) all.followers = (all.followers ?? 0) + f.plus;
    const facts = [
      v.plus != null ? `${gain(v.plus)} views` : v.total != null ? `${num(v.total)} views in total` : '',
      f.total != null ? `${many(f.total, 'follower')}${f.plus ? ` (${gain(f.plus)})` : ''}` : '',
      `${lately.filter((p) => p.channel_id === c.id).length} posted`,
    ];
    return `${c.name}: ${facts.filter(Boolean).join(', ')}`;
  });
  const best = [...d.posted].sort((a, b) => b.views - a.views)[0];
  const today = d.scheduled.filter((p) => running.some((c) => c.id === p.channel_id) && Date.parse(p.scheduled_for) >= now - 3600_000 && date(p.scheduled_for) === date(new Date(now))).sort((a, b) => Date.parse(a.scheduled_for) - Date.parse(b.scheduled_for));

  const needs = [
    ...d.cases.filter((c) => c.status === 'needs_you').map((c) => (c.fix?.state === 'proposed' && c.fix.url ? `${c.title}. A fix is ready to merge: ${c.fix.url}` : c.title)),
    ...d.checks.filter((c) => c.status !== 'ok').sort((a, b) => Number(b.status === 'error') - Number(a.status === 'error')).map((c) => `${c.area}: ${cut(c.message, 160)}${c.fix ? ` ${cut(c.fix, 200)}` : ''}`),
  ];
  const handled = d.cases.filter((c) => c.status === 'open' || c.status === 'working')
    .map((c) => `${c.title} (${c.status === 'working' ? 'working on it' : c.act_at && Date.parse(c.act_at) > now ? `steps in ${at(c.act_at, { weekday: 'short' })} if it lasts` : 'watching'})`);
  const list = (xs: string[]) => [...xs.slice(0, 5).map((x) => `• ${x}`), ...(xs.length > 5 ? [`• and ${xs.length - 5} more`] : [])].join('\n');

  return [
    `☀️ GOOD MORNING: ${at(new Date(now), { weekday: 'long', month: 'short', day: 'numeric' })}`,
    `Last 24 hours: ${[all.views != null ? `${gain(all.views)} views` : '', all.followers != null ? `${gain(all.followers)} followers` : '', `${many(lately.length, 'video')} posted`].filter(Boolean).join(', ')}.`,
    [...lines, ...(paused.length ? [`Paused: ${paused.map((c) => c.name).join(', ')}`] : [])].join('\n'),
    best && best.views > 0 ? `Best new video: “${best.title ?? 'Untitled'}” (${d.channels.find((c) => c.id === best.channel_id)?.name}), ${many(best.views, 'view')}.` : '',
    `Today: ${today.length ? `${many(today.length, 'video')} ready so far, next at ${at(today[0].scheduled_for, time)}.` : 'no videos ready yet.'}${d.aiPaused ? ` The agents can’t think until ${at(d.aiPaused, { weekday: 'short', ...time })}, because your Claude plan limit is used up.` : ''}`,
    needs.length ? `Needs you:\n${list(needs)}` : 'Needs you: nothing.',
    handled.length ? `The overseers are on:\n${list(handled)}` : '',
  ].filter(Boolean).join('\n\n');
}

export async function loadDigest(now: number): Promise<DigestData> {
  const ago = (ms: number) => new Date(now - ms).toISOString();
  const channels = must(await db.from('channels').select('id,name,status').order('created_at')) as DigestData['channels'];
  const [metrics, posted, scheduled, checks, cases, aiPaused] = await Promise.all([
    db.from('metrics').select('channel_id,platform,followers,total_views,captured_at').gte('captured_at', ago(3 * DAY)).order('captured_at', { ascending: false }).limit(1000),
    db.from('posts').select('channel_id,title,published_at,publications(status,views)').eq('status', 'published').gte('published_at', ago(2 * DAY)),
    db.from('posts').select('channel_id,scheduled_for').eq('status', 'scheduled').not('video_url', 'is', null).not('scheduled_for', 'is', null).lt('scheduled_for', ago(-DAY)),
    db.from('system_checks').select('area,status,message,fix').neq('status', 'ok'),
    db.from('overseer_cases').select('title,status,act_at,fix').neq('status', 'resolved').order('opened_at'),
    pausedUntil(),
  ]);
  return {
    channels, aiPaused,
    metrics: (must(metrics) as DigestData['metrics']).reverse(),
    posted: (must(posted) as any[]).map((p) => ({ channel_id: p.channel_id, title: p.title, published_at: p.published_at, views: (p.publications ?? []).filter((x: any) => x.status === 'published').reduce((s: number, x: any) => s + Number(x.views ?? 0), 0) })),
    scheduled: must(scheduled) as DigestData['scheduled'], checks: must(checks) as DigestData['checks'], cases: must(cases) as DigestData['cases'],
  };
}

/** Whether the summary is due: its day, or null. */
export function digestDay(now: number, tz: string, sentOn?: string): string | null {
  const hour = Number(new Date(now).toLocaleString('en-US', { timeZone: tz, hour: 'numeric', hourCycle: 'h23' }));
  const day = new Date(now).toLocaleDateString('en-CA', { timeZone: tz });
  return hour >= HOUR && hour < LATEST && sentOn !== day ? day : null;
}

export async function morningDigest(now = Date.now()): Promise<void> {
  const { data } = await db.from('worker_state').select('value').eq('key', KEY).maybeSingle();
  const day = digestDay(now, displayTz, (data as any)?.value?.day);
  if (!day) return;
  // noted only once Telegram took it, so a failed send is tried again on the next run
  if (await notify(`${digestText(await loadDigest(now), now, displayTz)}\n\nDashboard: ${process.env.APP_URL || 'https://feedloop-lyart.vercel.app'}`))
    must(await db.from('worker_state').upsert({ key: KEY, value: { day }, updated_at: new Date().toISOString() }).select('key'));
}
