import type { Channel } from '../db.js';
import { db } from '../db.js';
import { isPlanLimit, pausedUntil } from '../limits.js';
import { act, videoStats, watchChannel } from './channel.js';
import { undo } from './actions.js';
import { followFixes, handOver } from './fixes.js';
import { watchMerges } from './merges.js';
import { auditPlans, watchSystem } from './system.js';
import { iso, loadState, openCases, patchState, save, switchesOf, type Case, type OverseerKey } from './store.js';
import { viewsSignal, type Signal } from './signals.js';

/**
 * The overseers (owner, Dec 21 2026): three agents above the channels' own agents, with access to all of them.
 *  - channel.ts  a channel losing views or not gaining subscribers: tell the owner why, step in when it lasts
 *  - system.ts   engines that stay broken, and workflows or instructions that don't work
 *  - merges.ts   code fixes merge by themselves after a check of their own; this watches what happens next and undoes bad ones
 * What they may change is the fixed list in actions.ts; code changes go through fixes.ts. Their cases are
 * the overseer_cases table, shown on the dashboard's Overseers page. Looking costs nothing; Claude is asked at most
 * MAX_AI times per run.
 */
const MAX_AI = 2, MIN_MINUTES = 6;
let lastLook = 0; // once per run (a worker that keeps running: once an hour)

export async function oversee(chans: Channel[], minutesLeft: number): Promise<void> {
  if (Date.now() - lastLook < 50 * 60_000) return;
  lastLook = Date.now();
  const cases = await openCases();
  const state = await loadState(), merge = switchesOf(state, 'merge');
  await followFixes(cases, merge.on && merge.act).catch((e) => console.error('overseer fixes', e));
  if (await pausedUntil() || minutesLeft < MIN_MINUTES) return;
  let asked = 0;
  const step = async (o: OverseerKey, job: () => Promise<boolean>) => {
    if (!switchesOf(state, o).on || asked >= MAX_AI) return;
    try { if (await job()) asked++; } catch (e) { if (isPlanLimit(e)) throw e; asked++; console.error(`${o} overseer`, e); }
  };
  try {
    await step('merge', () => watchMerges(merge));
    for (const ch of chans) await step('channel', () => watchChannel(ch, chans, cases, switchesOf(state, 'channel')));
    await step('engine', () => watchSystem('engine', chans, cases, switchesOf(state, 'engine')));
    await step('workflow', () => watchSystem('workflow', chans, cases, switchesOf(state, 'workflow')));
    await step('workflow', () => auditPlans(chans, cases, state, switchesOf(state, 'workflow')));
    const at = iso();
    await patchState({ checked: Object.fromEntries((['channel', 'engine', 'workflow', 'merge'] as const).filter((o) => switchesOf(state, o).on).map((o) => [o, at])) });
  } catch (e) { if (!isPlanLimit(e)) throw e; } // picks up where it stopped once the Claude plan resets
}

/** The last thing a run does: give the workflow's other jobs one thing to do (undo a merge, check a fix, or write one). */
export async function finishOverseers() {
  const merge = switchesOf(await loadState(), 'merge');
  await handOver(await openCases(), merge.on && merge.act);
}

/** Buttons on the Overseers page: "Step in now" and "Undo". */
export async function overseerCommand(type: string, payload: { case_id?: string; action?: number }, chans: Channel[]) {
  const { data } = await db.from('overseer_cases').select('*').eq('id', String(payload.case_id)).maybeSingle();
  const c = data as Case | null, ch = chans.find((x) => x.id === c?.channel_id);
  if (!c || !ch) return;
  if (type === 'overseer_undo') {
    const i = Number(payload.action), d = c.actions[i];
    if (!d || d.undone) return;
    const problem = await undo(ch, d);
    if (problem) throw new Error(problem);
    await save(c, { actions: c.actions.map((a, k) => (k === i ? { ...a, undone: iso() } : a)) });
  } else if (c.overseer === 'channel' && c.status !== 'resolved') {
    const s = c.key.startsWith('views:') ? viewsSignal(await videoStats(ch.id), Date.now(), { open: { usual: c.signal.usual ?? null } }) : null;
    await act(ch, chans, c, s && s !== 'wait' ? s : (c.signal as Signal));
  }
}
