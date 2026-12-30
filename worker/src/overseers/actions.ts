import { db, must, type Channel } from '../db.js';
import { nextSlot, slotTimes } from '../agents/schedule.js';
import { singleFormatId } from '../agents/themes.js';
import { AGENT_LABEL, type AgentKey } from '../instructions.js';
import { getFormat, CLIP_FAMILY, MATH_FAMILY, NEWS_FAMILY, KATHA_FAMILY, STUDIO_FAMILY, ITHIHASA_FAMILY, TOON_FAMILY } from '../formats/index.js';
import { channelFamily, channelFormats } from '../formats/lifecycle.js';
import { ENGINE_PAUSE } from '../formats/engine-recover.js';
import { DAY, freshen, iso, type Done } from './store.js';

/**
 * Everything an overseer may change by itself. A fixed list on purpose: Claude picks from it and fills in the values,
 * this file checks them and applies them. Each one is small, shows on the Overseers page and can be undone there.
 * Never on the list: the owner's channel instructions, posting MORE, pausing or deleting a channel, locked formats,
 * publishing or deleting anything on YouTube, accounts, keys. Code changes go through fixes.ts, which has its own checks.
 */
export interface Step {
  type: string; why: string;
  notes?: { agent: AgentKey; note: string }[];
  posts_per_day?: number; times?: string[];
  format_id?: string; brief?: string; post_ids?: string[];
  lesson_id?: string; line?: string; agent?: string;
}

export const CHANNEL_STEPS = `- guide_agents {notes: [{agent: ideator|strategist|scout|formatLab|reviewer, note}]}: a recovery plan those agents follow for the next two weeks (what to make, try, avoid; concrete: topics, openings, lengths, titles). It ranks below the owner's channel rules, so it must not contradict them, nor what a format can do (its guide). Notes can't set how often a format is made: shares come from results, so never write a mix ("3 of 6 from ..."); use rest_format and bring_back_format for that. The strongest lever for content problems.
- post_less {posts_per_day, times: ["HH:MM"]}: fewer videos a day (at least 1). You can never raise the pace. times = the channel's local posting times to keep, one per video.
- move_times {times: ["HH:MM"]}: other posting times, same number of videos.
- rest_format {format_id}: make far fewer videos with a format that does badly (not one that is locked in), for the two weeks a recovery plan runs. Formats are scored on how many viewers stay and how much they watch, not on views: don't rest one that scores above average unless you say why its score misleads.
- bring_back_format {format_id}: give a format that was retired on results another trial.
- new_format {brief}: ask the Format Lab for a new kind of video (or new idea themes on a one-format channel); brief = what to aim for and why.
- drop_queued {post_ids}: take up to 5 waiting videos out of the queue because they repeat what is failing.`;

export const STEP_FIELDS = {
  type: { type: 'string' }, why: { type: 'string', description: 'One plain sentence for the owner' },
  notes: { type: 'array', items: { type: 'object', required: ['agent', 'note'], properties: { agent: { type: 'string', enum: Object.keys(AGENT_LABEL).filter((k) => k !== 'overseer') }, note: { type: 'string' } } } },
  posts_per_day: { type: 'number' }, times: { type: 'array', items: { type: 'string' } }, format_id: { type: 'string' }, brief: { type: 'string' },
  post_ids: { type: 'array', items: { type: 'string' } }, lesson_id: { type: 'string' }, line: { type: 'string' }, agent: { type: 'string' },
};

export const RECOVERY_DAYS = 14;
async function setStyle(ch: Channel, patch: Record<string, unknown>) {
  await freshen(ch); // another agent may have saved something meanwhile
  const style = { ...ch.style, ...patch };
  for (const k of Object.keys(style)) if (style[k] === undefined || style[k] === null) delete style[k];
  must(await db.from('channels').update({ style }).eq('id', ch.id).select('id'));
  ch.style = style;
}
async function setSchedule(ch: Channel, patch: { posts_per_day: number; post_times: string[] }) {
  must(await db.from('channels').update(patch).eq('id', ch.id).select('id'));
  await freshen(ch);
  // videos already waiting move to the new times, in the same order
  const { data } = await db.from('posts').select('id,series_id,scheduled_for').eq('channel_id', ch.id).eq('status', 'scheduled').eq('post_now', false).gt('scheduled_for', iso()).order('scheduled_for');
  const waiting = (data ?? []) as { id: string; series_id: string | null }[];
  if (!waiting.length) return;
  await db.from('posts').update({ scheduled_for: null }).in('id', waiting.map((p) => p.id)).eq('status', 'scheduled');
  for (const p of waiting) await db.from('posts').update({ scheduled_for: (await nextSlot(ch, p)).toISOString() }).eq('id', p.id).eq('status', 'scheduled');
}
const cleanTimes = (t: unknown) => [...new Set((Array.isArray(t) ? t : []).map(String).filter((x) => /^([01]?\d|2[0-3]):[0-5]\d$/.test(x)).map((x) => x.padStart(5, '0')))].sort();
const label = (id: string) => getFormat(id)?.label ?? id;

/** Applies one step. Returns what was done (with how to undo it), or a reason why it isn't allowed. */
export async function apply(ch: Channel, s: Step, round: number, caseId: string): Promise<Done | string> {
  const done = (text: string, undo: Record<string, unknown> | null = null): Done => ({ at: iso(), round, type: s.type, text, why: String(s.why ?? '').slice(0, 300), undo });
  await freshen(ch);
  switch (s.type) {
    case 'guide_agents': {
      const notes: Record<string, string> = {};
      for (const n of s.notes ?? []) if (n.agent in AGENT_LABEL && n.note?.trim()) notes[n.agent] = n.note.trim().slice(0, 1200);
      if (!Object.keys(notes).length) return 'no notes given';
      const before = (ch.style as any).recovery ?? null;
      const at = iso();
      await setStyle(ch, { recovery: { at, until: iso(Date.now() + RECOVERY_DAYS * DAY), case_id: caseId, notes } });
      return done(`New directions for the ${Object.keys(notes).map((k) => AGENT_LABEL[k as AgentKey].split(' (')[0]).join(', ')}: ${Object.values(notes).join(' ')}`.slice(0, 900), { recovery: before, at });
    }
    case 'post_less': case 'move_times': {
      const times = cleanTimes(s.times);
      const n = s.type === 'post_less' ? Math.round(Number(s.posts_per_day)) : ch.posts_per_day;
      if (s.type === 'post_less' && !(n >= 1 && n < ch.posts_per_day)) return `posting pace can only go down (now ${ch.posts_per_day} a day)`;
      if (s.type === 'move_times' && times.length !== n) return `needs exactly ${n} times`;
      const next = slotTimes({ posts_per_day: n, post_times: times.length === n ? times : pickSpread(slotTimes(ch), n) });
      if (s.type === 'move_times' && next.join() === slotTimes(ch).join()) return 'those are already the posting times';
      const undo = { posts_per_day: ch.posts_per_day, post_times: ch.post_times };
      await setSchedule(ch, { posts_per_day: n, post_times: next });
      return done(s.type === 'post_less' ? `${undo.posts_per_day} videos a day → ${n} (${next.join(', ')})` : `Posting times moved to ${next.join(', ')}`, undo);
    }
    case 'rest_format': case 'bring_back_format': {
      if (singleFormatId(ch)) return 'this channel has one fixed format';
      const rows = await channelFormats(ch), row = rows.find((r) => r.format_id === s.format_id);
      if (!row) return `unknown format ${s.format_id}`;
      const rest = s.type === 'rest_format';
      if (rest && (row.locked || !['active', 'experimental'].includes(row.status))) return `${label(row.format_id)} is ${row.locked ? 'locked in by the owner' : row.status}`;
      if (rest && rows.filter((r) => r.status === 'active' || r.status === 'experimental').length <= 2) return 'too few formats left to rest one';
      // one paused or retired over a drawing bug comes back when its engine is fixed, never like this
      if (!rest && (row.gone || row.status !== 'retired' || /^Retired: self-repair/.test(row.reason ?? '') || row.reason?.startsWith(ENGINE_PAUSE) || /Older format|by you\b/.test(row.reason ?? ''))) return `${label(row.format_id)} can't be brought back`;
      const undo = { format: { format_id: row.format_id, status: row.status, weight: row.weight, reason: row.reason, status_since: row.status_since } };
      await db.from('channel_formats').update(rest ? { status: 'faded', weight: 0.03, reason: `Channel overseer: ${s.why}`.slice(0, 400), status_since: iso() } : { status: 'experimental', weight: 0.12, reason: `Channel overseer: another trial. ${s.why}`.slice(0, 400), status_since: iso() })
        .eq('channel_id', ch.id).eq('format_id', row.format_id);
      return done(rest ? `Far fewer ${label(row.format_id)} videos` : `${label(row.format_id)} gets another trial`, undo);
    }
    case 'new_format': {
      if (!s.brief?.trim()) return 'no brief given';
      if (!singleFormatId(ch) && [MATH_FAMILY, CLIP_FAMILY, NEWS_FAMILY, KATHA_FAMILY, ITHIHASA_FAMILY, TOON_FAMILY, STUDIO_FAMILY].includes(channelFamily(ch))) return 'this channel\'s formats are fixed';
      await db.from('commands').insert({ channel_id: ch.id, type: 'invent_format', payload: { brief: s.brief.slice(0, 1500), from: 'overseer' } });
      return done(`Asked the Format Lab for something new: ${s.brief}`.slice(0, 500));
    }
    case 'drop_queued': {
      const { data } = await db.from('posts').select('id,title,scheduled_for').eq('channel_id', ch.id).eq('status', 'scheduled').eq('origin', 'agent').is('series_id', null).in('id', (s.post_ids ?? []).filter((x) => /^[0-9a-f-]{36}$/.test(x)).slice(0, 5));
      const posts = (data ?? []) as { id: string; title: string }[];
      if (!posts.length) return 'none of those videos are waiting';
      await db.from('posts').update({ status: 'rejected', scheduled_for: null }).in('id', posts.map((p) => p.id)).eq('status', 'scheduled');
      return done(`Took ${posts.length} waiting video${posts.length > 1 ? 's' : ''} out of the queue: ${posts.map((p) => `“${p.title}”`).join(', ')}`, { posts: posts.map((p) => p.id) });
    }
    // ---- Workflow overseer
    case 'retire_lesson': {
      const { data } = await db.from('lessons').select('id,rule').eq('id', String(s.lesson_id)).eq('channel_id', ch.id).eq('source', 'reviewer').eq('kind', 'rule').eq('active', true).maybeSingle();
      if (!data) return 'no such reviewer lesson';
      await db.from('lessons').update({ active: false }).eq('id', (data as any).id);
      return done(`Dropped a learned rule: “${(data as any).rule}”`, { lesson: (data as any).id });
    }
    case 'drop_playbook_line': {
      const strategy = (ch.style as any).strategy, pb = strategy?.playbook, line = String(s.line ?? '').trim();
      const key = ['insights', 'do', 'dont', 'next_ideas'].find((k) => (pb?.[k] ?? []).some((x: string) => x.trim() === line));
      if (!line || !key) return 'no such playbook line';
      await setStyle(ch, { strategy: { ...strategy, playbook: { ...pb, [key]: pb[key].filter((x: string) => x.trim() !== line) } } });
      return done(`Dropped a strategist rule: “${line}”`, { playbook: { key, line } });
    }
    case 'run_agent': {
      const type = ({ scout: 'scout_now', analyst: 'analyze_now', strategist: 'strategize_now' } as Record<string, string>)[String(s.agent)];
      if (!type) return `can't start ${s.agent}`;
      await db.from('commands').insert({ channel_id: ch.id, type, payload: { from: 'overseer' } });
      return done(`Started the ${s.agent} again`);
    }
    case 'requeue': {
      const { data } = await db.from('posts').update({ status: 'queued', locked_by: null, updated_at: iso() }).eq('channel_id', ch.id).in('status', ['ideating', 'rendering']).or('locked_by.is.null,locked_by.neq.roblox-studio').lt('updated_at', iso(Date.now() - 3 * 3600_000)).select('id');
      return data?.length ? done(`Put ${data.length} stuck video${data.length > 1 ? 's' : ''} back in the queue`) : 'nothing is stuck';
    }
  }
  return `"${s.type}" is not something an overseer may do`;
}

/** n times spread over the day out of the channel's current ones. */
export const pickSpread = (times: string[], n: number) => (n === 1 ? [times[times.length >> 1]] : Array.from({ length: n }, (_, i) => times[Math.round((i * (times.length - 1)) / (n - 1))]));

/** Puts back what a step changed (the Undo button). */
export async function undo(ch: Channel, d: Done): Promise<string | null> {
  const u = d.undo as any;
  if (!u) return 'this step has nothing to undo';
  await freshen(ch);
  if ('recovery' in u && (ch.style as any).recovery?.at === u.at) await setStyle(ch, { recovery: u.recovery });
  if (u.post_times) await setSchedule(ch, { posts_per_day: u.posts_per_day, post_times: u.post_times });
  if (u.format) { const { format_id, ...row } = u.format; await db.from('channel_formats').update(row).eq('channel_id', ch.id).eq('format_id', format_id); }
  if (u.lesson) await db.from('lessons').update({ active: true }).eq('id', u.lesson);
  if (u.playbook) {
    const strategy = (ch.style as any).strategy ?? {}, list = strategy.playbook?.[u.playbook.key] ?? [];
    if (!list.includes(u.playbook.line)) await setStyle(ch, { strategy: { ...strategy, playbook: { ...strategy.playbook, [u.playbook.key]: [...list, u.playbook.line] } } });
  }
  if (u.posts) await db.from('posts').update({ status: 'scheduled', scheduled_for: null }).in('id', u.posts).eq('status', 'rejected').not('video_url', 'is', null); // the next step gives them a slot
  return null;
}
