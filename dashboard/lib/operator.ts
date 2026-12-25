import 'server-only';
import { cache } from 'react';
import { connection } from 'next/server';
import { db, isDemo } from './db';

export type Mode = 'auto' | 'claude' | 'duet';
/** who: does the thinking for videos right now. ready: false when it's Duet's job and Duet isn't there. */
export interface Operator { mode: Mode; who: 'claude' | 'duet' | 'nobody'; ready: boolean; pausedUntil: string | null; last: { who: 'claude' | 'duet'; at: string } | null }

const FRESH = 10 * 60_000; // same as worker/src/duet.ts
let demoMode: Mode = 'auto';
export const setDemoMode = (m: Mode) => { demoMode = m; };

/** The same rules the worker follows before every question (worker/src/duet.ts). Keep the two in step. */
export function operatorOf(rows: { key: string; value: any; updated_at: string }[], now = Date.now()): Operator {
  const row = (k: string) => rows.find((r) => r.key === k), at = (t?: string) => (t ? Date.parse(t) || 0 : 0);
  const m = row('operator')?.value?.mode, mode: Mode = m === 'claude' || m === 'duet' ? m : 'auto';
  const until = row('llm_paused_until')?.value?.until, pausedUntil = at(until) > now ? (until as string) : null;
  // a run that got no answer doesn't ask Duet again; the next run does
  const missed = at(row('duet_missed')?.value?.at) > at(row('run_started')?.value?.at);
  const here = now - at(row('duet')?.updated_at) < FRESH && !missed;
  const l = row('operator_last')?.value;
  return {
    mode, pausedUntil, last: l?.at ? { who: l.who === 'duet' ? 'duet' : 'claude', at: l.at } : null,
    ...(mode === 'duet' ? { who: 'duet' as const, ready: here }
      : !pausedUntil ? { who: 'claude' as const, ready: true }
      : mode === 'auto' && here ? { who: 'duet' as const, ready: true }
      : { who: 'nobody' as const, ready: false }),
  };
}

export const getOperator = cache(async (): Promise<Operator> => {
  await connection();
  const now = new Date().toISOString();
  if (isDemo) return operatorOf([{ key: 'operator', value: { mode: demoMode }, updated_at: now }, { key: 'duet', value: {}, updated_at: now }, { key: 'operator_last', value: { who: 'claude', at: now }, updated_at: now }]);
  const { data, error } = await db().from('worker_state').select('key,value,updated_at').in('key', ['operator', 'llm_paused_until', 'duet', 'duet_missed', 'run_started', 'operator_last']);
  if (error) throw new Error(error.message);
  return operatorOf((data ?? []) as { key: string; value: any; updated_at: string }[]);
});
