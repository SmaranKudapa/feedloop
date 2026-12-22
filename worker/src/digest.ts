import { db, must, type Channel } from './db.js';
import { notify, type Seen } from './alerts.js';
import { CHANGELOG_KEY, type Changelog } from './changelog.js';
import { getFormat } from './formats/index.js';
import { displayTz, pausedUntil } from './limits.js';
import { growth as growthPoints, videoStats } from './overseers/channel.js';
import { MATURE, median, subsSignal, viewsSignal, type VideoStat } from './overseers/signals.js';

/**
 * The morning summary on Telegram (owner, Dec 21 2026): once a day, on the first run from 8 AM in the dashboard's
 * time zone. Numbers from the database only, no AI, so it also arrives while the Claude plan is used up.
 * The title's emojis are Feedloop's status at a glance: the first one's colour is the overall state, each of the
 * others comes back at the line that explains it.
 */
const HOUR = 8, LATEST = 14, KEY = 'digest'; // no run between 8 AM and 2 PM: skip the day rather than send a "morning" summary at night
const H = 3600_000, DAY = 24 * H;

export interface DigestData {
  channels: Pick<Channel, 'id' | 'name' | 'status'>[];
  metrics: { channel_id: string; platform: string; followers: number | null; total_views: number | null; captured_at: string }[]; // oldest first
  posted: { channel_id: string; published_at: string; views: number }[]; // last two days
  dropped: { channel_id: string; error: string | null }[]; // videos given up on in the last day
  scheduled: { channel_id: string; scheduled_for: string }[];
  checks: { key: string; area: string; status: string; message: string; fix: string | null }[]; // not ok now
  seen: Seen; // alerts.ts: the last problem of every check and when it was solved
  trouble: Record<string, string[]>; // running channels going wrong, by the overseer's own measure (signals.ts)
  wins: Record<string, string>; // running channels doing exceptionally well
  cases: { key: string; overseer: string; channel_id: string | null; signal: { problem?: string; usual?: number | null } | null; title: string; status: string; act_at: string | null; resolved_at: string | null; fix: { state: string; url?: string } | null }[]; // open, or solved in the last day
  changes: string[]; // code, engines, formats and rules changed in the last day, in plain words
  aiPaused: Date | null;
}

const num = (n: number) => Math.round(n).toLocaleString('en-US');
const gain = (n: number) => `${n < 0 ? '−' : '+'}${num(Math.abs(n))}`;
const many = (n: number, one: string, more = `${one}s`) => `${num(n)} ${n === 1 ? one : more}`;
const cut = (s: string, n: number) => ([...s].length > n ? `${[...s].slice(0, n - 1).join('').trimEnd()}…` : s);

/** Latest count and how much it grew in a day, over all platforms. Null: no reading, or none from a day ago to compare with. */
function growth(d: DigestData, id: string, key: 'followers' | 'total_views', now: number) {
  let total: number | null = null, plus: number | null = null, usual: number | null = null;
  for (const p of new Set(d.metrics.filter((m) => m.channel_id === id).map((m) => m.platform))) {
    const rows = d.metrics.filter((m) => m.channel_id === id && m.platform === p && m[key] != null);
    const newestIn = (from: number, to: number) => rows.filter((m) => { const age = now - Date.parse(m.captured_at); return age >= from && age < to; }).at(-1);
    const last = rows.at(-1), before = newestIn(22 * H, 36 * H), week = newestIn(7 * DAY, 9 * DAY);
    if (!last) continue;
    total = (total ?? 0) + last[key]!;
    if (before) plus = (plus ?? 0) + last[key]! - before[key]!;
    // a normal day: the week before the last 24 hours
    if (before && week) usual = (usual ?? 0) + (before[key]! - week[key]!) / ((Date.parse(before.captured_at) - Date.parse(week.captured_at)) / DAY);
  }
  return { total, plus, usual };
}

/** Far above what the channel usually gets, in plain words. Null: nothing out of the ordinary, or too few videos to say. */
export function standsOut(all: VideoStat[], now: number): string | null {
  const videos = [...all].sort((a, b) => a.at - b.at), mature = videos.filter((v) => now - v.at > MATURE);
  const last = mature.slice(-6), before = mature.slice(0, -6);
  if (before.length >= 6 && now - last[0].at < 10 * DAY) {
    const m = median(last.map((v) => v.views)), usual = median(before.map((v) => v.views));
    if (m >= 500 && m >= usual * 1.75) return `the last 6 videos got about ${num(m)} views each, up from about ${num(usual)}.`;
  }
  const fresh = videos.filter((v) => now - v.at < 2 * DAY), top = [...fresh].sort((a, b) => b.views - a.views)[0], usual = median(mature.filter((v) => now - v.at >= 2 * DAY).slice(-20).map((v) => v.views));
  if (mature.length >= 10 && top && top.views >= 1000 && top.views >= usual * 2.5) return `a new video already has ${num(top.views)} views; its videos usually get about ${num(usual)}.`;
  return null;
}

export function digestText(d: DigestData, now: number, tz: string): string {
  const at = (x: string | Date, o: Intl.DateTimeFormatOptions) => new Date(x).toLocaleString('en-US', { timeZone: tz, ...o });
  const time = { hour: 'numeric', minute: '2-digit' } as const, date = (x: string | Date) => at(x, { year: 'numeric', month: 'numeric', day: 'numeric' });
  const running = d.channels.filter((c) => c.status === 'active'), paused = d.channels.filter((c) => c.status !== 'active');
  const list = (xs: string[], max = 6) => [...xs.slice(0, max).map((x) => `• ${x}`), ...(xs.length > max ? [`• and ${xs.length - max} more`] : [])].join('\n');

  const lately = d.posted.filter((p) => now - Date.parse(p.published_at) < DAY);
  const all: { views: number | null; followers: number | null } = { views: null, followers: null }; // null: nothing to compare with, so say nothing
  let compared = 0, usual = 0; // only channels with a week of readings
  const lines = running.map((c) => {
    const v = growth(d, c.id, 'total_views', now), f = growth(d, c.id, 'followers', now);
    if (v.plus != null) all.views = (all.views ?? 0) + v.plus;
    if (f.plus != null) all.followers = (all.followers ?? 0) + f.plus;
    if (v.plus != null && v.usual != null) { compared += v.plus; usual += v.usual; }
    const facts = [
      v.plus != null ? `${gain(v.plus)} views` : v.total != null ? `${num(v.total)} views in total` : '',
      f.total != null ? `${many(f.total, 'follower')}${f.plus ? ` (${gain(f.plus)})` : ''}` : '',
      `${lately.filter((p) => p.channel_id === c.id).length} posted`,
    ];
    return `${c.name}: ${facts.filter(Boolean).join(', ')}`;
  });
  const trend = usual < 100 ? '' : compared >= usual * 1.25 ? '📈' : compared <= usual * 0.75 ? '📉' : '';
  const pct = trend ? Math.round(Math.abs(compared / usual - 1) * 100) : 0;
  const best = [...d.posted].sort((a, b) => b.views - a.views)[0];
  const today = d.scheduled.filter((p) => running.some((c) => c.id === p.channel_id) && Date.parse(p.scheduled_for) >= now - H && date(p.scheduled_for) === date(new Date(now))).sort((a, b) => Date.parse(a.scheduled_for) - Date.parse(b.scheduled_for));

  // every problem is listed once: an overseer's case says more than the health check behind it
  const open = d.cases.filter((c) => c.status !== 'resolved'), yours = open.filter((c) => c.status === 'needs_you');
  const checks = d.checks.filter((c) => !open.some((o) => o.key === c.key)), broken = checks.filter((c) => c.status === 'error');
  const needs = [
    ...yours.map((c) => (c.fix?.state === 'proposed' && c.fix.url ? `${c.title}. A fix is ready to merge: ${c.fix.url}` : c.title)),
    ...broken.map((c) => `${c.area}: ${cut(c.message, 160)}${c.fix ? ` ${cut(c.fix, 200)}` : ''}`),
  ];
  const drops = new Map<string, number>();
  for (const p of d.dropped) {
    const what = `${d.channels.find((c) => c.id === p.channel_id)?.name ?? 'Channel'}|${/^Didn't pass review/.test(p.error ?? '') ? 'dropped because the reviewer kept rejecting' : 'lost to an error while making or posting'}`;
    drops.set(what, (drops.get(what) ?? 0) + 1);
  }
  const doing = (c: DigestData['cases'][number]) => (c.status === 'working' ? 'an overseer is on it' : c.status === 'yours' ? 'left to you, as you asked' : c.act_at && Date.parse(c.act_at) > now ? `an overseer steps in ${at(c.act_at, { weekday: 'long' })} if it lasts` : 'an overseer is watching it');
  // a channel in trouble gets its own section; with an open case, also what the overseer does about it
  const wrong = running.flatMap((ch) => {
    const mine = open.filter((c) => c.overseer === 'channel' && c.channel_id === ch.id);
    const what = d.trouble[ch.id] ?? [];
    return what.length ? [`🔻 ${ch.name} is going wrong: ${what.join(' ')}${mine[0] ? ` (${mine[0].status === 'needs_you' ? 'needs you, see above' : doing(mine[0])})` : ''}`] : [];
  });
  const great = running.filter((ch) => d.wins[ch.id]).map((ch) => `🚀 ${ch.name} is doing exceptionally well: ${d.wins[ch.id]}`);
  const others = open.filter((c) => c.status !== 'needs_you' && !(c.overseer === 'channel' && d.trouble[c.channel_id ?? '']?.length)), warns = checks.filter((c) => c.status !== 'error');
  const issues = [
    ...others.map((c) => `${c.title} (${doing(c)})`),
    ...warns.map((c) => `${c.area}: ${cut(c.message, 200)}`),
    ...[...drops].map(([k, n]) => { const [ch, what] = k.split('|'); return `${ch}: ${many(n, 'video')} ${what} ${n === 1 ? 'it' : 'them'}`; }),
  ];
  const bad = new Set(d.checks.map((c) => c.key)), solvedCases = d.cases.filter((c) => c.status === 'resolved');
  const solved = [
    ...solvedCases.map((c) => c.title),
    ...Object.entries(d.seen).filter(([k, s]) => s.solved_at && now - Date.parse(s.solved_at) < DAY && !bad.has(k) && !solvedCases.some((c) => c.key === k)).map(([, s]) => (s.what ? `${s.area}: ${cut(s.what, 160)}` : s.area!)),
  ];

  // a video the reviewer drops now and then is normal, and so is what the owner chose to leave: listed, but no reason for orange
  const shaky = wrong.length || warns.length || d.aiPaused || others.some((c) => c.status !== 'yours');
  const [colour, state] = needs.length ? ['🔴', `${many(needs.length, 'thing needs', 'things need')} you.`] : shaky ? ['🟠', 'Running, but not everything is fine.'] : ['🟢', issues.length ? 'Running well.' : 'All good.'];
  const emojis = [colour, trend, great.length ? '🚀' : '', wrong.length ? '🔻' : '', d.aiPaused ? '⏸️' : '', needs.length ? '👉' : '', issues.length ? '⚠️' : '', solved.length ? '✅' : '', d.changes.length ? '🛠️' : ''].filter(Boolean).join(' ');
  return [
    `${emojis} FEEDLOOP, ${at(new Date(now), { weekday: 'long', month: 'short', day: 'numeric' })}\n${state}`,
    needs.length ? `👉 Needs you:\n${list(needs)}` : '',
    d.aiPaused ? `⏸️ The agents can’t think until ${at(d.aiPaused, { weekday: 'short', ...time })}, because your Claude plan limit is used up.` : '',
    [
      `Last 24 hours: ${[all.views != null ? `${gain(all.views)} views` : '', all.followers != null ? `${gain(all.followers)} followers` : '', `${many(lately.length, 'video')} posted`].filter(Boolean).join(', ')}.`,
      trend ? `${trend} Views are ${pct}% ${trend === '📈' ? 'above' : 'below'} a usual day.` : '',
      ...lines, paused.length ? `Paused: ${paused.map((c) => c.name).join(', ')}` : '',
    ].filter(Boolean).join('\n'),
    [...great, ...wrong].join('\n') || 'Channels: none going wrong, none standing out.',
    [
      best && best.views > 0 ? `Best new video: ${many(best.views, 'view')} (${d.channels.find((c) => c.id === best.channel_id)?.name}).` : '',
      `Today: ${today.length ? `${many(today.length, 'video')} ready so far, next at ${at(today[0].scheduled_for, time)}.` : 'no videos ready yet.'}`,
    ].filter(Boolean).join('\n'),
    issues.length ? `⚠️ Issues:\n${list(issues)}` : needs.length ? '' : 'Issues: none.',
    solved.length ? `✅ Solved (this was wrong):\n${list(solved)}` : 'Solved: nothing new.',
    d.changes.length ? `🛠️ Code and engine changes:\n${list(d.changes, 8)}` : 'Code and engine changes: none.',
  ].filter(Boolean).join('\n\n');
}

/** What changed behind the channels since `from`: code (from the changelog), then the agents' own work, rules and format moves. */
async function changesSince(from: string, channels: DigestData['channels']): Promise<string[]> {
  const [log, runs, moves] = await Promise.all([
    db.from('worker_state').select('value').eq('key', CHANGELOG_KEY).maybeSingle(),
    db.from('agent_runs').select('channel_id,summary').eq('agent', 'inventor').eq('status', 'succeeded').gte('finished_at', from).order('finished_at', { ascending: false }),
    db.from('channel_formats').select('channel_id,format_id,status,reason').gte('status_since', from),
  ]);
  const name = (id: string | null) => channels.find((c) => c.id === id)?.name ?? 'All channels';
  const v = (must(log) as { value?: Partial<Changelog> } | null)?.value;
  const out = (v?.code ?? []).filter((c) => c.at >= from).map((c) => cut(c.title.replace(/\s*\(#\d+\)$/, ''), 120));
  const told = new Set<string>(); // formats a Format Lab line already covers
  for (const r of must(runs) as { channel_id: string | null; summary: string | null }[]) {
    const s = r.summary ?? '', made = s.match(/^New format [“"](.+?)[”"]/), fixed = s.match(/^Fixed (.+?) \(try \d+\)/);
    if (made) out.push(`${name(r.channel_id)}: new format on trial, “${made[1]}”`);
    if (fixed) out.push(`${name(r.channel_id)}: the agents fixed a drawing bug in “${fixed[1]}”`);
    const label = (made ?? fixed)?.[1];
    if (label) told.add(label);
  }
  const ruled = new Set((v?.rules ?? []).filter((r) => r.at >= from && (r.added.length || r.removed.length)).map((r) => r.channel_id));
  if (ruled.size) out.push(`Channel instructions edited: ${[...ruled].map(name).join(', ')}`);
  const moved = { active: 'is a regular format now', experimental: 'is on trial', faded: 'is paused or shown less', retired: 'was retired' } as Record<string, string>;
  for (const m of must(moves) as { channel_id: string; format_id: string; status: string; reason: string | null }[]) {
    const label = getFormat(m.format_id)?.label ?? m.format_id;
    if (!(told.has(label) && (m.status === 'experimental' || m.status === 'active'))) out.push(`${name(m.channel_id)}: “${label}” ${moved[m.status] ?? m.status}`);
  }
  return out;
}

export async function loadDigest(now: number): Promise<DigestData> {
  const ago = (ms: number) => new Date(now - ms).toISOString();
  const channels = must(await db.from('channels').select('id,name,status').order('created_at')) as DigestData['channels'];
  const [metrics, posted, dropped, scheduled, checks, seen, cases, changes, aiPaused] = await Promise.all([
    db.from('metrics').select('channel_id,platform,followers,total_views,captured_at').gte('captured_at', ago(9 * DAY)).order('captured_at', { ascending: false }).limit(1000),
    db.from('posts').select('channel_id,published_at,publications(status,views)').eq('status', 'published').gte('published_at', ago(2 * DAY)),
    db.from('posts').select('channel_id,error').eq('status', 'failed').gte('updated_at', ago(DAY)),
    db.from('posts').select('channel_id,scheduled_for').eq('status', 'scheduled').not('video_url', 'is', null).not('scheduled_for', 'is', null).lt('scheduled_for', ago(-DAY)),
    db.from('system_checks').select('key,area,status,message,fix').neq('status', 'ok'),
    db.from('worker_state').select('value').eq('key', 'alert_state').maybeSingle(),
    db.from('overseer_cases').select('key,overseer,channel_id,signal,title,status,act_at,resolved_at,fix').or(`status.neq.resolved,resolved_at.gte.${ago(DAY)}`).order('opened_at'),
    changesSince(ago(DAY), channels),
    pausedUntil(),
  ]);
  const open = must(cases) as DigestData['cases'], trouble: DigestData['trouble'] = {}, wins: DigestData['wins'] = {};
  for (const ch of channels.filter((c) => c.status === 'active')) {
    const [videos, points] = await Promise.all([videoStats(ch.id), growthPoints(ch.id)]);
    const known = open.find((c) => c.status !== 'resolved' && c.overseer === 'channel' && c.channel_id === ch.id && c.signal?.problem === 'views');
    const found = [viewsSignal(videos, now, known ? { open: { usual: known.signal?.usual ?? null } } : {}), subsSignal(points, now)];
    trouble[ch.id] = found.flatMap((x) => (x && x !== 'wait' && x.kind !== 'few_subs' ? [x.text] : [])); // slow subscriber growth alone isn't a channel going wrong; its case is listed under Issues
    const win = standsOut(videos, now);
    if (win) wins[ch.id] = win;
  }
  return {
    channels, aiPaused, changes, trouble, wins,
    metrics: (must(metrics) as DigestData['metrics']).reverse(),
    posted: (must(posted) as any[]).map((p) => ({ channel_id: p.channel_id, published_at: p.published_at, views: (p.publications ?? []).filter((x: any) => x.status === 'published').reduce((s: number, x: any) => s + Number(x.views ?? 0), 0) })),
    dropped: must(dropped) as DigestData['dropped'], scheduled: must(scheduled) as DigestData['scheduled'], checks: must(checks) as DigestData['checks'],
    seen: (must(seen) as { value?: Seen } | null)?.value ?? {}, cases: open,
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
