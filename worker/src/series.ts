import { db, type Channel, type Post } from './db.js';
import { localDay, seriesDays } from './agents/schedule.js';

/**
 * Series (owner, Dec 8 2026): a run of videos that belong together, e.g. a Math War tournament or a
 * multi-part Guru Tales story. Episodes are ordinary posts with series_id + episode (migration 0009).
 *
 * Rules, so a series always posts in order and never takes over the channel:
 * 1. One episode at a time: the next episode is only made once every earlier episode is PUBLISHED.
 * 2. Never back to back: if the channel's latest video is an episode of this series, the next video is
 *    something else. Normal formats keep their usual share; a series is one more thing in the mix.
 * 3. Order guard at publish time: an episode never publishes while an earlier one hasn't (it moves to the
 *    next slot instead), even after manual changes.
 * 4. At most ONE post of a given series per day (channel time zone), no matter what (owner, Dec 8 2026):
 *    nextSlot skips days that already have an episode, and the publish guard moves an episode whose day
 *    already has one (e.g. after "post now" or a manual re-time) to the next free day.
 * Failed or removed episodes don't count; their place is simply made again.
 */
export interface Series { id: string; channel_id: string; kind: string; title: string; format_id: string | null; status: 'active' | 'done' | 'stopped'; total_episodes: number | null; data: any; created_at: string }
export interface Episode { id: string; status: string; episode: number | null; title: string | null; scheduled_for: string | null; published_at: string | null; created_at: string }

const IN_PIPELINE = ['queued', 'ideating', 'rendering', 'awaiting_approval', 'scheduled', 'publishing'];

export async function activeSeries(channel: Channel, kind?: string): Promise<Series[]> {
  let q = db.from('series').select('*').eq('channel_id', channel.id).eq('status', 'active').order('created_at');
  if (kind) q = q.eq('kind', kind);
  const { data } = await q;
  return (data ?? []) as Series[];
}

export async function episodesOf(seriesId: string): Promise<Episode[]> {
  const { data } = await db.from('posts').select('id,status,episode,title,scheduled_for,published_at,created_at').eq('series_id', seriesId).not('status', 'in', '(failed,rejected)').order('episode', { ascending: true, nullsFirst: false });
  return (data ?? []) as Episode[];
}

/** Can the next episode of this series be made now? (rules 1 and 2). `except` = the post being made. */
export async function canContinue(channel: Channel, s: Series, except?: string): Promise<{ ok: boolean; why: string }> {
  const eps = (await episodesOf(s.id)).filter((e) => e.id !== except);
  const waiting = eps.find((e) => IN_PIPELINE.includes(e.status));
  if (waiting) return { ok: false, why: `episode ${waiting.episode ?? '?'} hasn't posted yet` };
  if (s.total_episodes && eps.filter((e) => e.status === 'published').length >= s.total_episodes) return { ok: false, why: 'all episodes are out' };
  const { data: last } = await db.from('posts').select('id,series_id').eq('channel_id', channel.id).not('status', 'in', '(failed,rejected)').neq('id', except ?? '00000000-0000-0000-0000-000000000000').order('created_at', { ascending: false }).limit(1);
  if ((last ?? [])[0]?.series_id === s.id) return { ok: false, why: 'the last video was already an episode of it' };
  return { ok: true, why: '' };
}

/** Links a post to a series as its next episode (keeps the number if the post is already linked). */
export async function attachEpisode(postId: string, seriesId: string): Promise<number> {
  const { data: cur } = await db.from('posts').select('series_id,episode').eq('id', postId).single();
  if ((cur as any)?.series_id === seriesId && (cur as any)?.episode) return (cur as any).episode;
  const eps = (await episodesOf(seriesId)).filter((e) => e.id !== postId);
  const n = eps.reduce((m, e) => Math.max(m, e.episode ?? 0), 0) + 1;
  await db.from('posts').update({ series_id: seriesId, episode: n }).eq('id', postId);
  return n;
}

export async function startSeries(channel: Channel, s: { kind: string; title: string; format_id: string; total_episodes?: number | null; data?: any }): Promise<Series> {
  const { data, error } = await db.from('series').insert({ channel_id: channel.id, kind: s.kind, title: s.title.slice(0, 80), format_id: s.format_id, total_episodes: s.total_episodes ?? null, data: s.data ?? {} }).select('*').single();
  if (error) throw new Error(`Couldn't start the series: ${error.message}`);
  return data as Series;
}

export async function finishSeries(seriesId: string, data?: any) {
  await db.from('series').update({ status: 'done', done_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...(data ? { data } : {}) }).eq('id', seriesId);
}

/** Rules 3 and 4: true if every earlier episode of this post's series is already published and no other
 *  episode of it posts or posted today (channel time zone). */
export async function episodeReady(channel: Channel, post: Post & { series_id?: string | null; episode?: number | null }): Promise<boolean> {
  if (!post.series_id) return true;
  if ((await seriesDays(channel, post.series_id, post.id)).has(localDay(Date.now(), channel.timezone))) return false;
  if (!post.episode) return true;
  const { data } = await db.from('posts').select('id').eq('series_id', post.series_id).lt('episode', post.episode).not('status', 'in', '(failed,rejected,published)').limit(1);
  if ((data ?? []).length) return false;
  // story series never skip a part (Smaran, Dec 9: "Part 2 shouldn't be published until Part 1 is"): every earlier
  // part must actually be live. (Tournaments re-render around a missing match instead, so they keep the rule above.)
  if (await strictSeries(post.series_id)) {
    const { data: pub } = await db.from('posts').select('episode').eq('series_id', post.series_id).eq('status', 'published').lt('episode', post.episode);
    const live = new Set(((pub ?? []) as { episode: number | null }[]).map((e) => e.episode));
    for (let n = 1; n < post.episode; n++) if (!live.has(n)) return false;
  }
  return true;
}

/** Series whose parts must all go out, in order, with none skipped: every kind except Math War tournaments. */
export async function strictSeries(seriesId: string | null | undefined): Promise<boolean> {
  if (!seriesId) return false;
  const { data } = await db.from('series').select('kind').eq('id', seriesId).maybeSingle();
  return !!data && (data as { kind: string }).kind !== 'tournament';
}

/**
 * Generic series for formats marked `series: true` (e.g. future Guru Tales stories). The ideator sees the
 * channel's series; a plan may continue one (custom.series = { continue: "<id>" }) or start one
 * (custom.series = { start: { title, total_episodes } }).
 */
export async function seriesPrompt(channel: Channel, formatId: string): Promise<string> {
  const list = (await activeSeries(channel)).filter((s) => s.format_id === formatId && s.kind !== 'tournament');
  const lines: string[] = [];
  for (const s of list) {
    const eps = await episodesOf(s.id);
    const can = await canContinue(channel, s);
    lines.push(`- "${s.title}" (id ${s.id}): ${eps.filter((e) => e.status === 'published').length}${s.total_episodes ? ` of ${s.total_episodes}` : ''} episodes out${eps.length ? `; so far: ${eps.map((e) => `${e.episode}. ${e.title ?? '?'}`).join(' | ')}` : ''}. ${can.ok ? `Episode ${eps.length + 1} can be made now.` : `Can't continue right now (${can.why}): make a stand-alone video or start nothing new.`}`);
  }
  return `SERIES (a run of videos that post in order; they alternate with normal videos, never back to back):
${lines.join('\n') || '(none running)'}
To continue one, set custom.series = { "continue": "<id>" } (its title is set for you: "Day N of <series title>", and the narration opens with it). To start a new one (only if it's worth several parts), set custom.series = { "start": { "title": "...", "total_episodes": 2-8 } } and make this video part 1; the series title must read naturally after "Day 1 of", e.g. "Explaining the churning of the ocean". Most videos are stand-alone: leave custom.series out.`;
}

/** After planning: links a post to the series its plan asked for (generic formats only). */
export async function linkPlannedSeries(channel: Channel, postId: string, formatId: string, ask: any): Promise<void> {
  if (!ask || typeof ask !== 'object') return;
  if (typeof ask.continue === 'string') {
    const s = (await activeSeries(channel)).find((x) => x.id === ask.continue);
    if (!s) throw new Error('The plan continues a series that is not running.');
    const can = await canContinue(channel, s, postId);
    if (!can.ok) throw new Error(`Series "${s.title}" can't continue right now (${can.why}).`);
    await attachEpisode(postId, s.id);
  } else if (ask.start && typeof ask.start.title === 'string') {
    const s = await startSeries(channel, { kind: 'story', title: ask.start.title, format_id: formatId, total_episodes: Math.max(2, Math.min(8, Number(ask.start.total_episodes) || 3)) });
    await attachEpisode(postId, s.id);
  }
}

/** Marks generic series done once all their episodes are published. */
export async function closeFinishedSeries(channel: Channel) {
  for (const s of await activeSeries(channel)) {
    if (!s.total_episodes || s.kind === 'tournament') continue;
    const eps = await episodesOf(s.id);
    if (eps.filter((e) => e.status === 'published').length >= s.total_episodes) await finishSeries(s.id);
  }
}
