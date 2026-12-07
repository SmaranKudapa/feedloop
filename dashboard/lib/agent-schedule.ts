import 'server-only';
import { db, isDemo } from './db';
import { getRunPlan } from './data';
import type { Channel } from './types';

/**
 * When the agents that run on their own clock (not per video) will next run.
 * Mirrors the worker's throttles; keep these in step with worker/src/config.ts,
 * worker/src/cleanup.ts and worker/src/formats/lifecycle.ts.
 */
const H = 3600_000;
const EVERY = { scout: 6 * H, analyst: 3 * H, strategist: 24 * H, cleanup: 6 * H }; // SCOUT/ANALYZE/STRATEGIZE_EVERY_HOURS defaults
const INVENT_WEEKLY = 7 * 24 * H, MAX_EXPERIMENTS = 2, MIN_LIVE_FORMATS = 4;
// an agent's clock is checked a minute or so into a run, so a run starting just before it's due still counts
const SLACK = 60_000;

/** at: when it should next run (null = no set time, see note). note: short reason shown on hover/next to it. */
export type NextRun = { at: string | null; now?: boolean; note: string };
export type AgentSchedule = { scout?: NextRun; analyst?: NextRun; strategist?: NextRun; inventor?: NextRun; cleanup?: NextRun };

export async function getAgentSchedule(channel: Channel): Promise<AgentSchedule> {
  if (isDemo) {
    const t = (h: number) => new Date(Math.ceil((Date.now() + h * H) / H) * H).toISOString();
    return { scout: { at: t(2), note: 'Every 6 hours' }, analyst: { at: t(1), note: 'Every 3 hours' }, strategist: { at: t(14), note: 'Once a day' }, inventor: { at: t(86), note: 'Weekly experiment' }, cleanup: { at: t(4), note: 'Every 6 hours' } };
  }
  const last = async (agent: string) => {
    const { data } = await db().from('agent_runs').select('started_at').eq('agent', agent).eq('channel_id', channel.id).order('started_at', { ascending: false }).limit(1).maybeSingle();
    return data ? new Date((data as { started_at: string }).started_at).getTime() : 0;
  };
  const [plan, scoutAt, analystAt, strategistAt, fmts, st] = await Promise.all([
    getRunPlan(), last('scout'), last('analyst'), last('strategist'),
    db().from('channel_formats').select('status').eq('channel_id', channel.id),
    db().from('worker_state').select('value').eq('key', 'storage_cleanup').maybeSingle(),
  ]);

  const now = Date.now();
  const nextTick = plan.next ? new Date(plan.next).getTime() : Math.ceil(now / H) * H;
  const aiFrom = plan.aiPausedUntil ? new Date(plan.aiPausedUntil).getTime() : 0;
  const aiNote = aiFrom ? ' (after the Claude limit resets)' : '';

  /** First hourly run at which `due` has passed. Already due during a live run = it runs in this run. */
  const at = (due: number, note: string): NextRun => {
    if (plan.running && due <= now) return { at: new Date(now).toISOString(), now: true, note };
    const t = Math.max(Math.ceil((due - SLACK) / H) * H, nextTick);
    return { at: new Date(t).toISOString(), note };
  };

  const cleanupAt = new Date((st.data as { value?: { at?: string } } | null)?.value?.at ?? 0).getTime();
  const out: AgentSchedule = { cleanup: at(cleanupAt + EVERY.cleanup, 'Clears old video files every 6 hours') };
  if (channel.status !== 'active') {
    const paused: NextRun = { at: null, note: 'Channel paused' };
    return { ...out, scout: paused, analyst: paused, strategist: paused, inventor: paused };
  }

  out.scout = at(Math.max(scoutAt + EVERY.scout, aiFrom), `Every 6 hours${aiNote}`);
  out.analyst = at(analystAt + EVERY.analyst, 'Every 3 hours');
  out.strategist = at(Math.max(strategistAt + EVERY.strategist, aiFrom), `Once a day${aiNote}`);

  // Format Lab: the strategist calls it when the rotation is thin, views slide, or weekly if no experiment is running
  // one-format channel: the Idea Lab adds idea themes on the same rules (worker/src/agents/themes.ts)
  const ideas = (channel.style as { single_format?: string; ideas?: { themes?: { status: string }[]; last_lab_at?: number } });
  const single = !!ideas?.single_format;
  const statuses = single ? (ideas.ideas?.themes ?? []).map((t) => t.status) : ((fmts.data ?? []) as { status: string }[]).map((r) => r.status);
  const what = single ? 'idea themes' : 'formats';
  const exps = statuses.filter((s) => s === 'experimental').length;
  const live = statuses.filter((s) => s === 'active' || s === 'experimental').length;
  const strat = out.strategist.at ? new Date(out.strategist.at).getTime() : nextTick;
  const lastInv = single ? Number(ideas.ideas?.last_lab_at ?? 0) : Number((channel.style as { strategy?: { last_invention_at?: number } })?.strategy?.last_invention_at ?? 0);
  if (exps >= MAX_EXPERIMENTS) out.inventor = { at: null, note: `Waits until one of the ${exps} experiments finishes` };
  else if (live < MIN_LIVE_FORMATS) out.inventor = { ...out.strategist, note: `With the strategist: only ${live} ${what} in rotation` };
  else if (exps > 0) out.inventor = { at: null, note: 'Only if views drop while the current experiment runs' };
  else {
    let t = strat;
    // only strategist runs can start it, and the strategist goes last in a run (often 10+ minutes in)
    while (t < lastInv + INVENT_WEEKLY - 15 * 60_000) t += EVERY.strategist;
    out.inventor = { at: new Date(t).toISOString(), now: t === strat ? out.strategist.now : false, note: 'Weekly experiment, with the strategist (sooner if views drop)' };
  }
  return out;
}
