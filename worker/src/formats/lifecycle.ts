/**
 * Format lifecycle, per channel. Results decide everything; nothing is hand-picked:
 *
 *   experimental ──(4 videos, at or above average)──▶ active ──(6+ videos, clearly below average)──▶ faded
 *        │                                              ▲                                            │
 *        └──(4 videos, clearly below average)──▶ retired ◀──(still below average after 7 days)────────┘
 *                                                       (faded that recovers goes back to active)
 *
 * Only JUDGED videos count (scoring.ts): one YouTube barely showed, or that is too new, is no evidence for or
 * against its format. A trial that YouTube never shows ends as active at an ordinary share, so it doesn't block the lab.
 *
 * Share of upcoming videos: active formats split ~75% by performance, each experiment gets a fixed
 * 12%, faded formats get a small and shrinking share. The Format Lab adds new experiments.
 *
 * Faded for another reason than its results: a format the Reviewer paused over a drawing bug stays paused until its
 * engine is fixed (engine-recover, engine-repair), whatever its score. One the Channel overseer rested keeps resting
 * for REST_DAYS; after that its results decide.
 *
 * Locked in (channel_formats.locked, the owner's "Lock in" button): results can promote it but never
 * fade or retire it, so a slow starter keeps its share. A renderer bug can still pause it (engine-repair
 * keeps a locked format paused instead of retiring it).
 */
import { db, type Channel } from '../db.js';
import { allFormats, CONCEPT_TAG, CRUSH_FAMILY, FORMATS, loadRegistry, type FormatDef } from './index.js';
import { askJSON } from '../llm.js';
import { FAMILIES, NO_FAMILY } from '../families.js';
import { ENGINE_PAUSE } from './engine-recover.js';

/**
 * Which engine family a channel uses (channels.style.format_family; families are in worker/src/families.ts).
 * Fun Sims 'physics-sim', Crush Labs 'crush-sim', Math War 'math-duel'. A channel never gets another family's
 * built-ins, and a channel whose kind of video matches no family is 'none' ("needs an engine"); it is never
 * forced into the closest sim family (owner, Dec 8). resolveFamily picks it every run.
 */
export const channelFamily = (channel: Channel) => ((channel.style as any)?.format_family as string | undefined) || 'none';

const FAMILY_ABOUT: Record<string, string> = { ...Object.fromEntries(Object.values(FAMILIES).map((f) => [f.id, f.about])), none: NO_FAMILY.about };

/**
 * Sets channels.style.format_family by itself, so the Format Lab and the ideator always work in the right kind of
 * video. 1) The one format of a Solo channel decides. 2) Otherwise the built-in formats the channel already uses
 * (not retired) decide, by majority: this corrects a wrong family (Math War was stuck on crushers, Dec 8).
 * 3) A brand-new channel with no formats: Claude reads its niche + twist and picks the closest family, once.
 * Returns the channel with the family it should use. Never throws: on any error the channel is unchanged.
 */
export async function resolveFamily(channel: Channel, askAI = true): Promise<Channel> {
  try {
    const style = (channel.style ?? {}) as Record<string, any>;
    const stored = typeof style.format_family === 'string' && style.format_family ? style.format_family : null;
    const familyOf = (id: string) => FORMATS.find((f) => f.id === id)?.family;
    let pick: string | undefined;
    const single = typeof style.single_format === 'string' && style.single_format ? style.single_format : null;
    if (single) pick = familyOf(single);
    if (!pick) {
      const { data } = await db.from('channel_formats').select('format_id,status').eq('channel_id', channel.id);
      const votes = new Map<string, number>();
      for (const r of (data ?? []) as { format_id: string; status: Status }[]) {
        const fam = r.status !== 'retired' ? familyOf(r.format_id) : undefined;
        if (fam) votes.set(fam, (votes.get(fam) ?? 0) + 1);
      }
      const top = [...votes].sort((a, b) => b[1] - a[1]);
      if (top.length && (top.length === 1 || top[0][1] > top[1][1])) pick = top[0][0];
      else if (!top.length && !stored && askAI) {
        const fams = Object.keys(FAMILY_ABOUT);
        const out = await askJSON<{ family: string }>(
          `A short-video channel needs one kind of video engine.\nCHANNEL: ${channel.name}\nNICHE: ${channel.niche}\nTWIST: ${channel.twist ?? '-'}\n\nENGINES:\n${fams.map((f) => `- ${f}: ${FAMILY_ABOUT[f]}`).join('\n')}\n\nPick the engine that fits this channel. If none of them really makes this kind of video, pick "none" (the channel then gets its own engine built); don't force a channel into an engine that makes a different kind of video.`,
          { type: 'object', properties: { family: { type: 'string', enum: fams } }, required: ['family'] },
          undefined, 200, { channelId: channel.id, agent: 'strategist' });
        if (fams.includes(out.family)) pick = out.family;
      }
    }
    if (!pick || pick === stored) return channel;
    const { data: fresh } = await db.from('channels').select('style').eq('id', channel.id).single();
    const now = ((fresh as any)?.style ?? style) as Record<string, any>, starter = FAMILIES[pick]?.starterRules, blank = !stored && starter && !now.instructions?.house?.length;
    const next = { ...now, format_family: pick, ...(blank ? { instructions: { ...(now.instructions ?? {}), house: starter, updated_at: new Date().toISOString() } } : {}) };
    await db.from('channels').update({ style: next }).eq('id', channel.id);
    console.log(`format family for ${channel.name}: ${stored ?? '(none)'} -> ${pick}`);
    return { ...channel, style: next } as Channel;
  } catch (e) {
    console.error('resolveFamily failed', channel.name, e instanceof Error ? e.message : e);
    return channel;
  }
}
/** Built-ins of another family are not this channel's (invented formats are per channel, so they always count). */
const ownFamily = (channel: Channel, def: FormatDef | undefined) => !!def && (def.kind !== 'builtin' || def.family === channelFamily(channel));

export type Status = 'experimental' | 'active' | 'faded' | 'retired';
export interface ChannelFormat {
  channel_id: string; format_id: string; status: Status; weight: number; videos: number; avg_views: number | null;
  lift: number | null; reason: string | null; locked: boolean; status_since: string; updated_at: string;
  /** the owner retired it for good: a database trigger keeps it retired (migration 0013) */
  gone?: boolean;
}
/** n = judged videos, which the verdict rests on; posted = all of them; lift = their score vs the channel average */
export interface FormatStats { n: number; lift: number; avgViews: number; posted: number }

export const TRIAL_VIDEOS = 4;
const UNSEEN_TRIAL = 8; // posted this many and still not enough judged: stop waiting
const FADE_AFTER = 6, FADE_LIFT = -0.2, KEEP_LIFT = -0.1, RECOVER_LIFT = -0.05, RETIRE_DAYS = 7;
const REST_DAYS = 14; // as long as the recovery plan it was rested for (RECOVERY_DAYS in overseers/actions.ts)
const EXPERIMENT_SHARE = 0.12, MAX_EXPERIMENTS = 2;
export const MIN_LIVE_FORMATS = 4;

/** Make sure the channel has a row for every built-in format (new built-ins start active if tagged v1). */
export async function channelFormats(channel: Channel): Promise<ChannelFormat[]> {
  await loadRegistry();
  const { data } = await db.from('channel_formats').select('*').eq('channel_id', channel.id);
  const rows = (data ?? []) as ChannelFormat[];
  // one-format channel (channels.style.single_format): only that format, always on, never faded or retired
  // on results. No other formats are added, and the Format Lab stays off (agents/themes.ts tests ideas instead).
  const single = (channel.style as any)?.single_format;
  if (typeof single === 'string' && single) {
    const mine = rows.find((r) => r.format_id === single);
    if (!mine || !mine.locked || mine.status === 'retired' || mine.status === 'experimental') {
      const row = { channel_id: channel.id, format_id: single, status: mine?.status === 'faded' ? 'faded' : 'active', weight: mine?.status === 'faded' ? mine.weight : 1, locked: true, reason: mine?.status === 'faded' ? mine.reason : 'The only format on this channel', status_since: new Date().toISOString() };
      const { data: up } = await db.from('channel_formats').upsert(row, { onConflict: 'channel_id,format_id' }).select('*');
      return [...rows.filter((r) => r.format_id !== single), ...((up ?? []) as ChannelFormat[])];
    }
    return rows;
  }
  const missing = FORMATS.filter((f) => f.family === channelFamily(channel) && !rows.some((r) => r.format_id === f.id));
  if (missing.length) {
    // a new channel starts with every v1 format active; a built-in added later joins a running channel as an
    // experiment (its trial share, and the ideator makes its first video next: see debutFormat)
    const fresh = rows.length === 0;
    // formats marked locked (e.g. Guru Tales' sagas) start locked in: results can't fade or retire them
    const add = missing.map((f) => !f.tags.includes('v1') ? { channel_id: channel.id, format_id: f.id, status: 'retired', weight: 0, reason: 'Older format, not in use', locked: false }
      : fresh ? { channel_id: channel.id, format_id: f.id, status: 'active', weight: 0, reason: f.locked ? 'Starting format (locked in)' : 'Starting format', locked: !!f.locked }
      : { channel_id: channel.id, format_id: f.id, status: 'experimental', weight: EXPERIMENT_SHARE, reason: 'New format: on trial (first video comes next)', locked: !!f.locked });
    const { data: ins } = await db.from('channel_formats').upsert(add, { onConflict: 'channel_id,format_id' }).select('*');
    rows.push(...((ins ?? []) as ChannelFormat[]));
  }
  return rows;
}

/** Formats the ideator may use right now, with their share of videos. */
export async function liveFormats(channel: Channel): Promise<{ def: FormatDef; row: ChannelFormat; weight: number }[]> {
  const rows = await channelFormats(channel);
  const single = (channel.style as any)?.single_format;
  if (typeof single === 'string' && single) {
    const row = rows.find((r) => r.format_id === single);
    const def = allFormats().find((f) => f.id === single);
    return row && def ? [{ def, row, weight: 1 }] : [];
  }
  const live = rows.filter((r) => r.status !== 'retired').map((row) => ({ row, def: allFormats().find((f) => f.id === row.format_id) })).filter((x): x is { row: ChannelFormat; def: FormatDef } => ownFamily(channel, x.def));
  if (!live.length) return FORMATS.filter((f) => f.tags.includes('v1') && f.family === channelFamily(channel)).map((def) => ({ def, row: null as unknown as ChannelFormat, weight: 1 }));
  const sum = live.reduce((m, x) => m + (x.row.weight || 0), 0);
  return live.map((x) => ({ ...x, weight: sum > 0 ? (x.row.weight || 0) / sum : 1 / live.length }));
}

/**
 * A live experimental format this channel has never made a video in (e.g. a built-in just added). The
 * ideator gives it the next automatic slot so a new format gets its first video within a day, instead of
 * waiting for a weighted pick. After that first video, normal shares apply.
 */
export async function debutFormat(channel: Channel, live: { def: FormatDef; row: ChannelFormat }[]): Promise<FormatDef | null> {
  for (const x of live) {
    if (x.row?.status !== 'experimental' || (x.row.videos ?? 0) > 0) continue;
    const { count } = await db.from('posts').select('id', { count: 'exact', head: true }).eq('channel_id', channel.id).eq('spec->>template', x.def.id);
    if (!count) return x.def;
  }
  return null;
}

/** Paused over a drawing bug: its score can't bring it back or retire it, only a fixed engine (or a failed repair) can. */
const enginePaused = (r: ChannelFormat) => r.status === 'faded' && !!r.reason?.startsWith(ENGINE_PAUSE);
const rested = (r: ChannelFormat, days: number) => r.status === 'faded' && !!r.reason?.startsWith('Channel overseer:') && days < REST_DAYS;
const ENGINE_PAUSED_SHARE = 0.02; // the share the producer pauses it with

/** Apply the rules above. Pure: returns the new status/weight for each row plus what changed. */
export function evolve(rows: ChannelFormat[], stats: Map<string, FormatStats>, now = Date.now()) {
  const changes: string[] = [];
  const next = rows.map((r) => {
    const s = stats.get(r.format_id) ?? { n: 0, lift: 0, avgViews: 0, posted: 0 };
    let status = r.status, reason = r.reason;
    const days = (now - new Date(r.status_since).getTime()) / 86400_000;
    const pct = (x: number) => `${x >= 0 ? '+' : ''}${Math.round(x * 100)}%`;
    if (enginePaused(r) || rested(r, days)) {
      // not its results' call yet: status and reason stay
    } else if (status === 'experimental' && s.n >= TRIAL_VIDEOS && s.lift >= KEEP_LIFT) {
      status = 'active'; reason = `Passed its trial: ${s.n} videos, ${pct(s.lift)} vs channel average`;
    } else if (status === 'experimental' && s.n < TRIAL_VIDEOS && s.posted >= UNSEEN_TRIAL) {
      status = 'active'; reason = `Trial ended without a verdict: YouTube barely showed ${s.posted - s.n} of its ${s.posted} videos`;
    } else if (status === 'faded' && s.n > 0 && s.lift > RECOVER_LIFT) {
      status = 'active'; reason = `Recovered (${pct(s.lift)} vs average)`;
    } else if (r.locked) {
      // locked in: never faded or retired on results. A trial that ends below average still graduates to
      // active (its share then follows its results) so it doesn't hold an experiment slot forever.
      if (status === 'experimental' && s.n >= TRIAL_VIDEOS) { status = 'active'; reason = `Locked in by you: kept after its trial (${s.n} videos, ${pct(s.lift)} vs channel average)`; }
    } else {
      if (status === 'experimental' && s.n >= TRIAL_VIDEOS) {
        status = 'retired'; reason = `Failed its trial: ${s.n} videos, ${pct(s.lift)} vs channel average`;
      } else if (status === 'active' && s.n >= FADE_AFTER && s.lift < FADE_LIFT) {
        status = 'faded'; reason = `Underperforming (${pct(s.lift)} vs average over ${s.n} videos), being phased out`;
      } else if (status === 'faded' && days >= RETIRE_DAYS && s.lift < KEEP_LIFT) {
        status = 'retired'; reason = `Retired: still ${pct(s.lift)} vs average after ${Math.round(days)} days fading`;
      }
    }
    if (status !== r.status) changes.push(`${r.format_id}: ${r.status} → ${status}`);
    return { ...r, status, reason, videos: s.posted, avg_views: s.avgViews, lift: s.n ? s.lift : null, status_since: status !== r.status ? new Date(now).toISOString() : r.status_since };
  });

  // shares
  const active = next.filter((r) => r.status === 'active');
  const exps = next.filter((r) => r.status === 'experimental');
  const faded = next.filter((r) => r.status === 'faded');
  // more than the usual two trials (a channel branching out into new kinds of videos) get up to half the videos
  const expShare = Math.min(exps.length * EXPERIMENT_SHARE, exps.length > MAX_EXPERIMENTS ? 0.5 : 0.3);
  const fadedRaw = faded.map((r) => {
    const days = (now - new Date(r.status_since).getTime()) / 86400_000;
    return Math.min(enginePaused(r) ? ENGINE_PAUSED_SHARE : 1, 0.06 * Math.pow(0.6, days)); // shrinks every day it stays faded
  });
  const fadedShare = Math.min(0.15, fadedRaw.reduce((m, x) => m + x, 0));
  const activeRaw = active.map((r) => Math.exp(3 * (r.lift ?? 0)));
  const activeSum = activeRaw.reduce((m, x) => m + x, 0) || 1;
  const rest = Math.max(0, 1 - expShare - fadedShare);
  for (const r of next) r.weight = 0;
  active.forEach((r, i) => { r.weight = (activeRaw[i] / activeSum) * (active.length ? rest : 0); });
  exps.forEach((r) => { r.weight = active.length ? expShare / exps.length : (1 - fadedShare) / exps.length; });
  faded.forEach((r, i) => { r.weight = active.length || exps.length ? fadedRaw[i] : 1 / faded.length; });
  return { next, changes };
}

/**
 * Crush Labs (Smaran, Dec 21 2026): it had a dozen formats that were all the same video with another machine, and two
 * more machines on trial blocked the Format Lab. So it invents new CONCEPTS (formats tagged 'concept') until
 * WANT_CONCEPTS are in rotation, whatever machines are on trial, with at most MAX_CONCEPT_TRIALS at once and
 * one a day (the strategist's rhythm). A concept that fails its trial frees its place for a new idea.
 */
const WANT_CONCEPTS = 6, MAX_CONCEPT_TRIALS = 3;
export function needsConcept(channel: Channel, rows: ChannelFormat[]) {
  if (channelFamily(channel) !== CRUSH_FAMILY) return null;
  const mine = rows.filter((r) => (r.status === 'active' || r.status === 'experimental') && allFormats().find((f) => f.id === r.format_id)?.tags.includes(CONCEPT_TAG));
  if (mine.length >= WANT_CONCEPTS || mine.filter((r) => r.status === 'experimental').length >= MAX_CONCEPT_TRIALS) return null;
  return `only ${mine.length} kinds of videos besides the ring crushers`;
}

/** Should the Format Lab invent something now? */
export function needsInvention(rows: ChannelFormat[], lastInventionAt: number, trendDown: boolean) {
  const exps = rows.filter((r) => r.status === 'experimental').length;
  const live = rows.filter((r) => r.status === 'active' || r.status === 'experimental').length;
  if (exps >= MAX_EXPERIMENTS) return null;
  const days = (Date.now() - lastInventionAt) / 86400_000;
  if (live < MIN_LIVE_FORMATS) return `only ${live} formats in rotation`;
  if (trendDown && days >= 3) return 'views are trending down';
  if (exps === 0 && days >= 7) return 'weekly experiment';
  return null;
}

export async function saveRows(rows: ChannelFormat[]) {
  if (!rows.length) return;
  await db.from('channel_formats').upsert(rows.map(({ gone: _gone, ...r }) => ({ ...r, updated_at: new Date().toISOString() })), { onConflict: 'channel_id,format_id' });
}
