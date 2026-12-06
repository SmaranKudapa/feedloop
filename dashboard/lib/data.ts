import 'server-only';
import { connection } from 'next/server';
import { db, isDemo, must } from './db';
import { demo } from './demo';
import { FORMATS } from './formats';
import type { AgentEvent, AgentRun, Channel, ChannelFormat, ChannelSummary, Cost, FormatInfo, Metric, Platform, PlatformAccount, Post, Publication, Ref } from './types';

const PIPELINE = ['queued', 'ideating', 'rendering', 'awaiting_approval', 'scheduled', 'publishing'];
const DAY = 86400_000;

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
  return {
    ...c,
    followers: latestFollowers(metrics),
    followers7dAgo: latestFollowers(metrics, weekAgo),
    views7d: pubs.filter((p) => recentPostIds.has(p.post_id)).reduce((s, p) => s + (p.views ?? 0), 0),
    pipeline: posts.filter((p) => PIPELINE.includes(p.status)).length,
    published: posts.filter((p) => p.status === 'published').length,
    accounts: accounts.filter((a) => a.enabled).map((a) => a.platform),
  };
}

export async function listChannels(): Promise<ChannelSummary[]> {
  await connection();
  if (isDemo) {
    const s = demo();
    return s.channels.map((c) => summarize(c, s.posts.filter((p) => p.channel_id === c.id), s.publications, s.metrics.filter((m) => m.channel_id === c.id), s.accounts.filter((a) => a.channel_id === c.id)));
  }
  const since = new Date(Date.now() - 40 * DAY).toISOString();
  const [channels, posts, pubs, metrics, accounts] = await Promise.all([
    db().from('channels').select('*').order('created_at'),
    db().from('posts').select('id,channel_id,status,published_at'),
    db().from('publications').select('post_id,views').gte('published_at', since),
    db().from('metrics').select('channel_id,platform,followers,captured_at').gte('captured_at', since),
    db().from('platform_accounts').select('id,channel_id,platform,enabled'),
  ]);
  const P = must(posts) as Post[], M = must(metrics) as Metric[], A = must(accounts) as PlatformAccount[], U = must(pubs) as Publication[];
  return (must(channels) as Channel[]).map((c) => summarize(c, P.filter((p) => p.channel_id === c.id), U, M.filter((m) => m.channel_id === c.id), A.filter((a) => a.channel_id === c.id)));
}

export async function getChannel(id: string): Promise<Channel | null> {
  await connection();
  if (isDemo) return demo().channels.find((c) => c.id === id) ?? null;
  return (await db().from('channels').select('*').eq('id', id).maybeSingle()).data as Channel | null;
}

export async function getPosts(channelId: string, limit = 60): Promise<Post[]> {
  await connection();
  if (isDemo) {
    const s = demo();
    return s.posts.filter((p) => p.channel_id === channelId).map((p) => ({ ...p, publications: s.publications.filter((x) => x.post_id === p.id) }))
      .sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at)).slice(0, limit);
  }
  return must(await db().from('posts').select('*,publications(*)').eq('channel_id', channelId).order('created_at', { ascending: false }).limit(limit)) as Post[];
}

export async function getActivity(channelId: string): Promise<{ runs: AgentRun[]; events: AgentEvent[] }> {
  await connection();
  if (isDemo) {
    const s = demo();
    return {
      runs: s.runs.filter((r) => r.channel_id === channelId).sort((a, b) => +new Date(b.started_at) - +new Date(a.started_at)).slice(0, 200),
      events: s.events.filter((e) => e.channel_id === channelId).sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at)).slice(0, 60),
    };
  }
  const [runs, events] = await Promise.all([
    db().from('agent_runs').select('*').eq('channel_id', channelId).order('started_at', { ascending: false }).limit(200),
    db().from('agent_events').select('*').eq('channel_id', channelId).order('created_at', { ascending: false }).limit(60),
  ]);
  return { runs: must(runs) as AgentRun[], events: must(events) as AgentEvent[] };
}

export async function getRefs(channelId: string): Promise<Ref[]> {
  await connection();
  if (isDemo) return demo().refs.filter((r) => r.channel_id === channelId && r.active);
  return must(await db().from('refs').select('*').eq('channel_id', channelId).eq('active', true)
    .order('pinned', { ascending: false }).order('score', { ascending: false, nullsFirst: false }).limit(80)) as Ref[];
}

export async function getMetrics(channelId: string): Promise<Metric[]> {
  await connection();
  if (isDemo) return demo().metrics.filter((m) => m.channel_id === channelId);
  return must(await db().from('metrics').select('*').eq('channel_id', channelId).gte('captured_at', new Date(Date.now() - 90 * DAY).toISOString()).order('captured_at')) as Metric[];
}

export async function getAccounts(channelId: string): Promise<PlatformAccount[]> {
  await connection();
  if (isDemo) return demo().accounts.filter((a) => a.channel_id === channelId);
  return must(await db().from('platform_accounts').select('id,channel_id,platform,handle,external_id,enabled,privacy,created_at').eq('channel_id', channelId)) as PlatformAccount[];
}

/** Spend records for one channel, or every channel when channelId is null. */
export async function getCosts(channelId: string | null, days = 30): Promise<Cost[]> {
  await connection();
  const since = Date.now() - days * DAY;
  if (isDemo) return demo().costs.filter((c) => (!channelId || c.channel_id === channelId) && new Date(c.created_at).getTime() >= since);
  let q = db().from('costs').select('channel_id,post_id,kind,provider,units,unit_label,usd,created_at').gte('created_at', new Date(since).toISOString()).order('created_at').limit(20000);
  if (channelId) q = q.eq('channel_id', channelId);
  const { data, error } = await q;
  return error ? [] : (data as Cost[]);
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
  return must(await db().from('posts').select('id,channel_id,origin,status,published_at,created_at,publications(views)').order('published_at', { ascending: false, nullsFirst: false }).limit(2000)) as Post[];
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

/** Online if any worker checked in within the last 2 minutes. */
export async function workerStatus(): Promise<{ online: boolean; seenAt: string | null; demo: boolean; scheduled: boolean }> {
  await connection();
  if (isDemo) return { online: true, seenAt: new Date().toISOString(), demo: true, scheduled: false };
  const { data } = await db().from('worker_heartbeats').select('worker_id,seen_at').order('seen_at', { ascending: false }).limit(1).maybeSingle();
  const row = data as { worker_id: string; seen_at: string } | null;
  const seenAt = row?.seen_at ?? null;
  // the free GitHub runner checks in once an hour, so "online" means it ran within the last ~70 minutes
  const scheduled = !!row?.worker_id?.startsWith('github');
  const window = scheduled ? 70 * 60_000 : 120_000;
  return { online: !!seenAt && Date.now() - new Date(seenAt).getTime() < window, seenAt, demo: false, scheduled };
}

export type { Platform };
