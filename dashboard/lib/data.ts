import 'server-only';
import { cache } from 'react';
import { connection } from 'next/server';
import { db, isDemo, must } from './db';
import { demo } from './demo';
import { FORMATS } from './formats';
import { ago } from './format';
import { restartOf, type Restart, type RestartTrack } from './restart';
import { weightOf, type PlanCalibration } from './plan';
import type { AgentEvent, AgentRun, Channel, ChannelFormat, ChannelSummary, Cost, Iteration, Lesson, PlanUsage, RunWithEvents, SystemCheck, FormatInfo, Metric, OverseerCase, OverseerState, Platform, PlatformAccount, Post, Publication, Footage, Payout, PaySite, Ref, WaitingPayout } from './types';

const PIPELINE = ['queued', 'ideating', 'rendering', 'awaiting_approval', 'scheduled', 'publishing'];
const DAY = 86400_000;
/** What the pages show. A post's full spec and idea are most of its size and never shown, so only the bits used are fetched. */
const POST_COLUMNS = 'id,channel_id,origin,prompt,post_now,priority,status,title,caption,why:idea->>why_viral,template:spec->>template,video_url,thumbnail_url,scheduled_for,published_at,error,created_at,perf,reviewed_at,review,series_id,episode,publications(*),iterations:post_iterations(id,post_id,attempt,video_url,thumbnail_url,score,issues,created_at),series(title,total_episodes)';

/**
 * All rows of a query, page by page: the database returns at most 1000 at a time and says nothing about the rest,
 * whatever .limit() asks for. The query needs a fixed order that ends in a unique column, or pages can overlap.
 */
async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>, max = 20000): Promise<T[]> {
  const out: T[] = [];
  while (out.length < max) {
    const rows = must(await page(out.length, Math.min(max, out.length + 1000) - 1)) as T[];
    out.push(...rows);
    if (rows.length < 1000) break;
  }
  return out;
}

function latestFollowers(metrics: Metric[], before = Infinity) {
  const byPlat = new Map<string, Metric>();
  for (const m of metrics) {
    const t = new Date(m.captured_at).getTime();
    if (t > before) continue;
    const cur = byPlat.get(m.platform);
    if (!cur || new Date(cur.captured_at).getTime() < t) byPlat.set(m.platform, m);
  }
  return [...byPlat.values()].reduce((s, m) => s + (m.followers ?? 0), 0);
}

function summarize(c: Channel, posts: Post[], pubs: Publication[], metrics: Metric[], accounts: PlatformAccount[]): ChannelSummary {
  const weekAgo = Date.now() - 7 * DAY;
  const recentPostIds = new Set(posts.filter((p) => p.published_at && new Date(p.published_at).getTime() > weekAgo).map((p) => p.id));
  const mineIds = new Set(posts.map((p) => p.id));
  // last time anything about this channel was fetched: follower counts (metrics) or a video's views (publications)
  const stamps = [...metrics.map((m) => m.captured_at), ...pubs.filter((p) => mineIds.has(p.post_id)).map((p) => p.stats_at)]
    .filter((t): t is string => !!t).map((t) => new Date(t).getTime());
  const statsAt = stamps.length ? new Date(Math.max(...stamps)).toISOString() : null;
  return {
    ...c,
    followers: latestFollowers(metrics),
    followers7dAgo: latestFollowers(metrics, weekAgo),
    views7d: pubs.filter((p) => recentPostIds.has(p.post_id)).reduce((s, p) => s + (p.views ?? 0), 0),
    pipeline: posts.filter((p) => PIPELINE.includes(p.status)).length,
    published: posts.filter((p) => p.status === 'published').length,
    accounts: accounts.filter((a) => a.enabled).map((a) => a.platform),
    statsAt,
  };
}

// cache(): the top bar, the channel's block and the page often need the same rows; each is fetched once per request
export const listChannels = cache(async (): Promise<ChannelSummary[]> => {
  await connection();
  if (isDemo) {
    const s = demo();
    return s.channels.map((c) => summarize(c, s.posts.filter((p) => p.channel_id === c.id), s.publications, s.metrics.filter((m) => m.channel_id === c.id), s.accounts.filter((a) => a.channel_id === c.id)));
  }
  const since = new Date(Date.now() - 40 * DAY).toISOString();
  const [channels, P, U, M, accounts] = await Promise.all([
    db().from('channels').select('*').order('created_at'),
    allRows<Post>((a, b) => db().from('posts').select('id,channel_id,status,published_at').order('created_at').order('id').range(a, b)),
    allRows<Publication>((a, b) => db().from('publications').select('post_id,views,stats_at').gte('published_at', since).order('published_at').order('id').range(a, b)),
    allRows<Metric>((a, b) => db().from('metrics').select('channel_id,platform,followers,captured_at').gte('captured_at', since).order('captured_at').order('id').range(a, b)),
    db().from('platform_accounts').select('id,channel_id,platform,enabled'),
  ]);
  const A = must(accounts) as PlatformAccount[];
  return (must(channels) as Channel[]).map((c) => summarize(c, P.filter((p) => p.channel_id === c.id), U, M.filter((m) => m.channel_id === c.id), A.filter((a) => a.channel_id === c.id)));
});

export const getChannel = cache(async (id: string): Promise<Channel | null> => {
  await connection();
  if (isDemo) return demo().channels.find((c) => c.id === id) ?? null;
  return (await db().from('channels').select('*').eq('id', id).maybeSingle()).data as Channel | null;
});

export const getPosts = cache(async (channelId: string, limit = 300): Promise<Post[]> => {
  await connection();
  if (isDemo) {
    const s = demo();
    return s.posts.filter((p) => p.channel_id === channelId).map((p) => ({ ...p, publications: s.publications.filter((x) => x.post_id === p.id), iterations: s.iterations.filter((x) => x.post_id === p.id) }))
      .sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at)).slice(0, limit);
  }
  const { data, error } = await db().from('posts').select(POST_COLUMNS).eq('channel_id', channelId).order('created_at', { ascending: false }).limit(limit);
  return (must({ data, error }) as unknown as (Post & { why: string | null; template: string | null })[]).map(({ why, template, ...p }) => ({ ...p, idea: why ? { why_viral: why } : null, spec: template ? { template } : null }));
});

/** A channel's latest agent runs, newest first. */
export async function getLastRuns(channelId: string): Promise<AgentRun[]> {
  await connection();
  if (isDemo) return demo().runs.filter((r) => r.channel_id === channelId).sort((a, b) => +new Date(b.started_at) - +new Date(a.started_at)).slice(0, 200);
  return must(await db().from('agent_runs').select('id,channel_id,post_id,agent,status,summary,started_at,finished_at').eq('channel_id', channelId).order('started_at', { ascending: false }).limit(200)) as AgentRun[];
}

export async function getRefs(channelId: string): Promise<Ref[]> {
  await connection();
  if (isDemo) return demo().refs.filter((r) => r.channel_id === channelId && r.active);
  return must(await db().from('refs').select('*').eq('channel_id', channelId).eq('active', true)
    .order('pinned', { ascending: false }).order('score', { ascending: false, nullsFirst: false }).limit(80)) as Ref[];
}

/** Clip channels: the recordings videos are cut from, newest first. */
export async function getFootage(channelId: string): Promise<Footage[]> {
  await connection();
  if (isDemo) return [];
  return must(await db().from('footage').select('id,channel_id,url,title,creator,permission,status,error,moments,created_at,paid,pay_site,pay_campaign').eq('channel_id', channelId).neq('status', 'removed').order('created_at', { ascending: false }).limit(100)) as Footage[];
}

/** Paid clips: what is posted for which campaign, plus the ones still waiting to post. */
export async function getPayouts(channelId: string): Promise<{ rows: Payout[]; waiting: WaitingPayout[] }> {
  await connection();
  if (isDemo) return { rows: [], waiting: [] };
  const [rows, posts] = await Promise.all([
    allRows<Payout>((a, b) => db().from('payouts').select('*').eq('channel_id', channelId).order('posted_at', { ascending: false }).order('id').range(a, b)),
    db().from('posts').select('id,title,spec,scheduled_for').eq('channel_id', channelId).in('status', ['scheduled', 'awaiting_approval', 'publishing']).order('scheduled_for').then(must) as Promise<{ id: string; title: string | null; spec: unknown; scheduled_for: string | null }[]>,
  ]);
  const views = new Map<string, number>(), ids = [...new Set(rows.map((r) => r.post_id).filter(Boolean))] as string[];
  for (let i = 0; i < ids.length; i += 100) {
    const pubs = must(await db().from('publications').select('post_id,platform,views').in('post_id', ids.slice(i, i + 100))) as { post_id: string; platform: string; views: number }[];
    for (const p of pubs) views.set(`${p.post_id}:${p.platform}`, Number(p.views ?? 0));
  }
  const payOf = (spec: unknown) => (spec as { custom?: { clip?: { pay?: { campaign: string; url: string; site: PaySite } } } } | null)?.custom?.clip?.pay;
  return {
    rows: rows.map((r) => ({ ...r, received: Number(r.received), views: views.get(`${r.post_id}:${r.platform}`) ?? null })),
    waiting: posts.flatMap((p) => {
      const pay = payOf(p.spec), at = p.scheduled_for;
      // Content Rewards takes a clip for 30 minutes after it goes up (keep in step with submitBy in worker/src/clips/payouts.ts)
      return pay ? [{ id: p.id, title: p.title, campaign: pay.campaign, campaign_url: pay.url, at, due: at && pay.site === 'content-rewards' ? new Date(new Date(at).getTime() + 30 * 60_000).toISOString() : null }] : [];
    }),
  };
}

export async function getMetrics(channelId: string): Promise<Metric[]> {
  await connection();
  if (isDemo) return demo().metrics.filter((m) => m.channel_id === channelId);
  const since = new Date(Date.now() - 90 * DAY).toISOString();
  return allRows<Metric>((a, b) => db().from('metrics').select('*').eq('channel_id', channelId).gte('captured_at', since).order('captured_at').order('id').range(a, b));
}

/** Every channel's readings for the last 90 days, oldest first. */
export async function getAllMetrics(): Promise<Metric[]> {
  await connection();
  if (isDemo) return demo().metrics;
  const since = new Date(Date.now() - 90 * DAY).toISOString();
  return allRows<Metric>((a, b) => db().from('metrics').select('channel_id,platform,followers,total_views,captured_at').gte('captured_at', since).order('captured_at').order('id').range(a, b));
}

export const getAccounts = cache(async (channelId: string): Promise<PlatformAccount[]> => {
  await connection();
  if (isDemo) return demo().accounts.filter((a) => a.channel_id === channelId);
  return must(await db().from('platform_accounts').select('id,channel_id,platform,handle,external_id,enabled,privacy,created_at').eq('channel_id', channelId)) as PlatformAccount[];
});

/** Spend records for one channel, or every channel when channelId is null. */
export async function getCosts(channelId: string | null, days = 30): Promise<Cost[]> {
  await connection();
  const since = Date.now() - days * DAY;
  if (isDemo) return demo().costs.filter((c) => (!channelId || c.channel_id === channelId) && new Date(c.created_at).getTime() >= since);
  const query = () => {
    const q = db().from('costs').select('channel_id,post_id,kind,provider,units,unit_label,usd,created_at,meta').gte('created_at', new Date(since).toISOString());
    return channelId ? q.eq('channel_id', channelId) : q;
  };
  try { return await allRows<Cost>((a, b) => query().order('created_at').order('id').range(a, b)); } catch { return []; }
}

/** How much of each free/included plan Feedloop is using: Claude plan status, GitHub Actions minutes, Supabase storage. */
export async function getPlanUsage(): Promise<PlanUsage> {
  await connection();
  if (isDemo) return { plan: { key: 'claude_plan', area: 'Claude plan', status: 'ok', message: 'Your Claude plan has room: Feedloop’s last request went through.', fix: null, channel_id: null, updated_at: new Date().toISOString() }, planInfo: { status: 'allowed', kind: '5-hour', resets_at: new Date(Date.now() + 3 * 3600_000).toISOString(), pct: null }, minutesMonth: 412, storageBytes: 142 * 1024 * 1024 };
  const monthStart = new Date(); monthStart.setUTCDate(1); monthStart.setUTCHours(0, 0, 0, 0);
  const units = (page: Parameters<typeof allRows>[0]) => allRows<{ units: number }>(page).then((rows) => rows.reduce((s, x) => s + Number(x.units || 0), 0), () => 0);
  const [plan, beat, mins, storage, uploaded] = await Promise.all([
    db().from('system_checks').select('*').eq('key', 'claude_plan').maybeSingle(),
    db().from('worker_heartbeats').select('info').order('seen_at', { ascending: false }).limit(1).maybeSingle(),
    units((a, b) => db().from('costs').select('units').eq('kind', 'hosting').eq('provider', 'github-actions').gte('created_at', monthStart.toISOString()).order('created_at').order('id').range(a, b)),
    db().rpc('video_storage_bytes'),
    units((a, b) => db().from('costs').select('units').eq('kind', 'storage').order('created_at').order('id').range(a, b)),
  ]);
  return { plan: (plan.data as SystemCheck | null) ?? null, planInfo: ((beat.data as { info?: { plan?: PlanUsage['planInfo'] } } | null)?.info?.plan) ?? null, minutesMonth: mins, storageBytes: storage.error ? uploaded : Number(storage.data ?? 0) }; // fallback: bytes ever uploaded, until migration 0005 is applied
}

/** Feedloop's total plan weight (all channels) between two times. */
export async function planWeightBetween(since: Date, until: Date): Promise<number> {
  if (isDemo) return demo().costs.filter((c) => c.kind === 'llm' && +new Date(c.created_at) >= +since && +new Date(c.created_at) <= +until).reduce((s, c) => s + weightOf(c), 0);
  const rows = await allRows<Cost>((a, b) => db().from('costs').select('kind,units,meta,created_at,post_id,channel_id,provider,unit_label,usd').eq('kind', 'llm')
    .gte('created_at', since.toISOString()).lte('created_at', until.toISOString()).order('created_at').order('id').range(a, b)).catch(() => []);
  return rows.reduce((s, c) => s + weightOf(c), 0);
}

/**
 * The newest calibration point for turning request weights into % of the weekly limit: either the
 * weekly % you typed in from claude.ai, or a weekly % Claude Code itself reported (it only does so
 * sometimes, usually near a limit).
 */
export async function getPlanCalibration(): Promise<PlanCalibration | null> {
  await connection();
  if (isDemo) {
    const until = new Date(), since = new Date(Date.now() - 7 * DAY);
    const weight = await planWeightBetween(since, until);
    return weight ? { pct: 22, at: until.toISOString(), weight, since: since.toISOString(), source: 'you' } : null;
  }
  const [mine, seen] = await Promise.all([
    db().from('worker_state').select('value').eq('key', 'plan_calibration').maybeSingle(),
    db().from('worker_state').select('value').eq('key', 'plan_pct_weekly').maybeSingle(),
  ]);
  const manual = (mine.data?.value as PlanCalibration | undefined) ?? null;
  const snap = seen.data?.value as { pct?: number; at?: string; resets_at?: string | null } | undefined;
  if (snap?.pct && snap.at && (!manual || +new Date(snap.at) > +new Date(manual.at))) {
    const at = new Date(snap.at);
    const since = snap.resets_at ? new Date(+new Date(snap.resets_at) - 7 * DAY) : new Date(+at - 7 * DAY);
    const weight = await planWeightBetween(since, at);
    if (weight > 0) return { pct: snap.pct, at: at.toISOString(), weight, since: since.toISOString(), source: 'claude' };
  }
  return manual && manual.weight > 0 ? manual : null;
}

/** Format catalog the worker publishes on boot; falls back to the built-in list. */
export async function getFormats(): Promise<FormatInfo[]> {
  await connection();
  if (isDemo) return FORMATS;
  const { data, error } = await db().from('formats').select('id,family,label,pitch,tags').order('id');
  return error || !data?.length ? FORMATS : (data as FormatInfo[]);
}

/** Every channel's posts with publications (for the overview's player cards). */
export async function allPosts(): Promise<Post[]> {
  await connection();
  if (isDemo) { const s = demo(); return s.posts.map((p) => ({ ...p, publications: s.publications.filter((x) => x.post_id === p.id) })); }
  return allRows<Post>((a, b) => db().from('posts').select('id,channel_id,origin,status,published_at,created_at,publications(views)').order('published_at', { ascending: false, nullsFirst: false }).order('id').range(a, b), 2000);
}

/** This channel's formats with their lifecycle status, share of videos and results. */
export async function getChannelFormats(channelId: string): Promise<ChannelFormat[]> {
  await connection();
  if (isDemo) return demo().channelFormats;
  const { data, error } = await db().from('channel_formats')
    .select('format_id,status,weight,videos,avg_views,lift,reason,locked,status_since,format:formats(label,pitch,origin,base,sample_url,created_at)')
    .eq('channel_id', channelId);
  if (error) return [];
  const order = { experimental: 1, active: 0, faded: 2, retired: 3 } as Record<string, number>;
  return (data as unknown as ChannelFormat[]).sort((a, b) => order[a.status] - order[b.status] || b.weight - a.weight);
}

/** Agent runs with every step they logged (newest first). */
export async function getRuns(channelId: string, opts: { limit?: number; agent?: string; failed?: boolean } = {}): Promise<RunWithEvents[]> {
  await connection();
  const limit = opts.limit ?? 30;
  if (isDemo) {
    const s = demo();
    return s.runs.filter((r) => r.channel_id === channelId && (!opts.agent || r.agent === opts.agent) && (!opts.failed || r.status === 'failed'))
      .sort((a, b) => +new Date(b.started_at) - +new Date(a.started_at)).slice(0, limit)
      .map((r) => ({ ...r, events: s.events.filter((e) => e.run_id === r.id).sort((a, b) => a.id - b.id) }));
  }
  let q = db().from('agent_runs').select('*').eq('channel_id', channelId).order('started_at', { ascending: false }).limit(limit);
  if (opts.agent) q = q.eq('agent', opts.agent);
  if (opts.failed) q = q.eq('status', 'failed');
  const runs = must(await q) as AgentRun[];
  if (!runs.length) return [];
  const { data } = await db().from('agent_events').select('id,run_id,channel_id,agent,level,message,detail,created_at').in('run_id', runs.map((r) => r.id)).order('id');
  const byRun = new Map<string, AgentEvent[]>();
  for (const e of (data ?? []) as AgentEvent[]) byRun.set(e.run_id!, [...(byRun.get(e.run_id!) ?? []), e]);
  return runs.map((r) => ({ ...r, events: byRun.get(r.id) ?? [] }));
}

/** Everything that can break outside the code, worst first. Includes whether the worker is running at all. */
export const getHealth = cache(async (): Promise<{ checks: SystemCheck[]; failed24h: { agent: string; summary: string | null; started_at: string; channel_id: string | null }[] }> => {
  await connection();
  const since = new Date(Date.now() - 86400_000).toISOString();
  const [worker, checks, failed] = await Promise.all([
    workerStatus(),
    isDemo ? null : db().from('system_checks').select('*').order('updated_at', { ascending: false }),
    isDemo ? null : db().from('agent_runs').select('agent,summary,started_at,channel_id').eq('status', 'failed').gte('started_at', since).order('started_at', { ascending: false }).limit(20),
  ]);
  const rank = { error: 0, warn: 1, ok: 2 } as const;
  const workerCheck: SystemCheck = worker.demo ? { key: 'worker', area: 'Worker', status: 'ok', message: 'Sample data.', fix: null, channel_id: null, updated_at: new Date().toISOString() }
    : !worker.seenAt ? { key: 'worker', area: 'Worker', status: 'error', message: 'The worker has never run, so no videos are being made.', fix: 'In GitHub: repo Settings → Secrets and variables → Actions → Variables, set FEEDLOOP_ENABLED = true, then Actions → worker → Run workflow.', channel_id: null, updated_at: new Date().toISOString() }
    : worker.online ? { key: 'worker', area: 'Worker', status: 'ok', message: worker.scheduled ? `Running hourly on GitHub Actions (last run ${ago(worker.seenAt)} ago).` : `Online (last heartbeat ${ago(worker.seenAt)} ago).`, fix: null, channel_id: null, updated_at: worker.seenAt }
    : { key: 'worker', area: 'Worker', status: 'error', message: `The worker hasn't run for ${ago(worker.seenAt)}. Nothing is being made or posted.`, fix: worker.scheduled ? 'Open GitHub → Actions → worker and look at the latest run. Check that FEEDLOOP_ENABLED is still true and you have Actions minutes left (Settings → Billing).' : 'Restart the worker on your host.', channel_id: null, updated_at: worker.seenAt };
  if (isDemo) {
    const s = demo();
    return { checks: [workerCheck, ...s.checks].sort((a, b) => rank[a.status] - rank[b.status]), failed24h: s.runs.filter((r) => r.status === 'failed').map((r) => ({ agent: r.agent, summary: r.summary, started_at: r.started_at, channel_id: r.channel_id })) };
  }
  return { checks: [workerCheck, ...((checks?.data ?? []) as SystemCheck[])].sort((a, b) => rank[a.status] - rank[b.status]), failed24h: (failed?.data ?? []) as any };
});

/** The overseers: problems they are on, the ones they closed lately, and their switches. `ready` is false until their table exists. */
export async function getOverseers(): Promise<{ ready: boolean; cases: OverseerCase[]; state: OverseerState }> {
  await connection();
  if (isDemo) { const s = demo(); return { ready: true, cases: s.overseerCases, state: s.overseerState }; }
  const [open, closed, st] = await Promise.all([
    db().from('overseer_cases').select('*').neq('status', 'resolved').order('opened_at', { ascending: false }),
    db().from('overseer_cases').select('*').eq('status', 'resolved').order('resolved_at', { ascending: false }).limit(15),
    db().from('worker_state').select('value').eq('key', 'overseers').maybeSingle(),
  ]);
  return { ready: !open.error, cases: [...(open.data ?? []), ...(closed.data ?? [])] as OverseerCase[], state: ((st.data as { value?: OverseerState } | null)?.value ?? {}) };
}

/** How many problems the overseers are on, and how many wait for the owner (nav and Home). */
export const overseerCount = cache(async (): Promise<{ open: number; needsYou: number }> => {
  await connection();
  const rows = isDemo ? demo().overseerCases.filter((c) => c.status !== 'resolved') : (await db().from('overseer_cases').select('status').neq('status', 'resolved')).data ?? [];
  return { open: rows.length, needsYou: rows.filter((r) => (r as { status: string }).status === 'needs_you').length };
});

/** Rules learned from reviewing videos, plus the owner's own. */
export async function getLessons(channelId: string): Promise<Lesson[]> {
  await connection();
  if (isDemo) return demo().lessons.filter((l) => l.channel_id === channelId && l.active);
  const { data } = await db().from('lessons').select('*').eq('channel_id', channelId).eq('active', true).order('source').order('hits', { ascending: false });
  return (data ?? []) as Lesson[];
}

/** Online if any worker checked in within the last 2 minutes. */
export const workerStatus = cache(async (): Promise<{ online: boolean; seenAt: string | null; demo: boolean; scheduled: boolean }> => {
  await connection();
  if (isDemo) return { online: true, seenAt: new Date().toISOString(), demo: true, scheduled: false };
  const { data } = await db().from('worker_heartbeats').select('worker_id,seen_at').order('seen_at', { ascending: false }).limit(1).maybeSingle();
  const row = data as { worker_id: string; seen_at: string } | null;
  const seenAt = row?.seen_at ?? null;
  // the free GitHub runner checks in once an hour, but a manual "Run agents now" makes the next hourly tick skip
  // (it waits 45+ min after a run), so gaps of ~1h45m are normal. Flag it only after 2+ missed runs (150 min),
  // the same rule the Telegram alert in /api/tick uses.
  const scheduled = !!row?.worker_id?.startsWith('github');
  const window = scheduled ? 150 * 60_000 : 120_000;
  return { online: !!seenAt && Date.now() - new Date(seenAt).getTime() < window, seenAt, demo: false, scheduled };
});

export type { Platform };

/**
 * When the agents run next. The worker is started at the top of every hour (Supabase pings /api/tick, which only
 * starts it if the last run started 45+ min ago), right away by "Run agents now" / saving a schedule /
 * resuming, and AI work waits out a Claude plan limit.
 */
export const getRunPlan = cache(async (): Promise<{ running: boolean; next: string | null; aiPausedUntil: string | null; lastSeen: string | null }> => {
  await connection();
  if (isDemo) return { running: false, next: new Date(Date.now() + 40 * 60_000).toISOString(), aiPausedUntil: null, lastSeen: new Date().toISOString() };
  const [hb, ev, st, rs] = await Promise.all([
    db().from('worker_heartbeats').select('seen_at').order('seen_at', { ascending: false }).limit(1).maybeSingle(),
    db().from('agent_events').select('created_at').order('created_at', { ascending: false }).limit(1).maybeSingle(),
    db().from('worker_state').select('value').eq('key', 'llm_paused_until').maybeSingle(),
    db().from('worker_state').select('value').eq('key', 'run_started').maybeSingle(),
  ]);
  const lastStart = (rs.data as { value?: { at?: string } } | null)?.value?.at ?? null;
  const lastSeen = (hb.data as { seen_at: string } | null)?.seen_at ?? null;
  const lastEvent = (ev.data as { created_at: string } | null)?.created_at ?? null;
  const now = Date.now();
  // a run logs every few seconds to a couple of minutes (rendering is quiet for ~30 s at a time)
  const running = !!lastEvent && now - new Date(lastEvent).getTime() < 4 * 60_000 && !!lastSeen && now - new Date(lastSeen).getTime() < 50 * 60_000;
  const until = (st.data as { value?: { until?: string } } | null)?.value?.until ?? null;
  const aiPausedUntil = until && new Date(until).getTime() > now ? until : null;
  // next top of the hour that's at least 45 min after the last run started
  const last = lastStart ?? lastSeen;
  const earliest = Math.max(now, last ? new Date(last).getTime() + 45 * 60_000 : now);
  const d = new Date(earliest); d.setUTCMinutes(0, 0, 0);
  if (d.getTime() < earliest) d.setUTCHours(d.getUTCHours() + 1);
  return { running, next: d.toISOString(), aiPausedUntil, lastSeen };
});

/** Math War roster (table math_balls, worker/src/math/store.ts). */
export interface MathBallRow { key: string; wins: number; losses: number; uses: number; created_by: string; created_at: string; ball: { symbol: string; name: string; field: string; color: string; concept: string; stats: { hp: number; speed: number; size: number }; abilities: { type: string; name: string; what?: string; fn?: string; mode?: string; pattern?: string }[]; passive?: { name: string } | null } }
export async function getRoster(channelId: string): Promise<MathBallRow[]> {
  await connection();
  if (isDemo) return [];
  const { data } = await db().from('math_balls').select('key,wins,losses,uses,created_by,created_at,ball').eq('channel_id', channelId).eq('active', true).order('uses', { ascending: false });
  return (data ?? []) as MathBallRow[];
}

/** Math War's numbers before and after its restart (worker_state season_track, worker/src/math/season.ts). */
export async function getRestart(channel: Channel): Promise<Restart | null> {
  if (isDemo || (channel.style as { format_family?: string })?.format_family !== 'math-duel') return null;
  const { data } = await db().from('worker_state').select('value').eq('key', `season_track:${channel.id}`).maybeSingle();
  return restartOf(channel, ((data as { value?: RestartTrack } | null)?.value ?? null));
}

/** Series (a run of videos that post in order, e.g. a Math War tournament): worker/src/series.ts. */
export interface SeriesRow { id: string; kind: string; title: string; status: 'active' | 'done' | 'stopped'; total_episodes: number | null; data: any; created_at: string; done_at: string | null; episodes: { id: string; status: string; episode: number | null; title: string | null; scheduled_for: string | null; published_at: string | null }[] }
export async function getSeries(channelId: string): Promise<SeriesRow[]> {
  await connection();
  if (isDemo) return [];
  const { data } = await db().from('series').select('id,kind,title,status,total_episodes,data,created_at,done_at,episodes:posts(id,status,episode,title,scheduled_for,published_at)').eq('channel_id', channelId).order('created_at', { ascending: false }).limit(12);
  return ((data ?? []) as SeriesRow[]).map((s) => ({ ...s, episodes: (s.episodes ?? []).filter((e) => !['failed', 'rejected'].includes(e.status)).sort((a, b) => (a.episode ?? 0) - (b.episode ?? 0)) }));
}

/** What each agent is told for this channel (saved by the worker each run: worker/src/instructions.ts savePromptPreview). */
export async function getPromptPreview(channelId: string): Promise<Record<string, string> | null> {
  await connection();
  if (isDemo) return null;
  const { data } = await db().from('worker_state').select('value').eq('key', `prompts:${channelId}`).maybeSingle();
  return (data?.value as Record<string, string> | undefined) ?? null;
}

/** Guru Tales characters (table story_characters) with their dashboard portraits (worker/src/story/portraits.ts). */
export interface StoryCharacterRow { key: string; uses: number; created_by: string; created_at: string; portrait_url: string | null; character: { name: string; from?: string; about?: string } }
export async function getStoryCharacters(channelId: string): Promise<StoryCharacterRow[]> {
  await connection();
  if (isDemo) return [];
  const { data } = await db().from('story_characters').select('key,uses,created_by,created_at,portrait_url,character').eq('channel_id', channelId).eq('active', true).order('created_at');
  return (data ?? []) as StoryCharacterRow[];
}
/** The story library (table story_assets): things stories needed that the engine didn't have, saved for reuse. */
export interface StoryAssetRow { kind: string; key: string; uses: number; created_at: string; asset: { about?: string; name?: string } }
export async function getStoryAssets(channelId: string): Promise<StoryAssetRow[]> {
  await connection();
  if (isDemo) return [];
  const { data } = await db().from('story_assets').select('kind,key,uses,created_at,asset').eq('channel_id', channelId).eq('active', true).order('created_at', { ascending: false });
  return (data ?? []) as StoryAssetRow[];
}

/** Country balls of a country-sim channel (Fun Sims): every country that has competed, with how many made videos it was in. */
export interface CountryBallRow { code: string; label: string; color: string; videos: number }
export async function getCountryBalls(channelId: string): Promise<CountryBallRow[]> {
  await connection();
  if (isDemo) return [];
  const { data } = await db().from('posts').select('status,competitors:spec->competitors').eq('channel_id', channelId).in('status', ['published', 'scheduled']).limit(2000);
  const m = new Map<string, CountryBallRow>();
  for (const p of (data ?? []) as { competitors: { code?: string; label?: string; color?: string }[] | null }[]) {
    const seen = new Set<string>();
    for (const c of p.competitors ?? []) {
      const code = (c?.code ?? '').toLowerCase();
      if (!/^[a-z]{2}$/.test(code) || seen.has(code)) continue;
      seen.add(code);
      const r = m.get(code) ?? { code, label: c.label ?? code.toUpperCase(), color: c.color ?? '#888', videos: 0 };
      r.videos++; m.set(code, r);
    }
  }
  return [...m.values()].sort((a, b) => b.videos - a.videos || a.label.localeCompare(b.label));
}
