import { db, must, type Channel } from '../db.js';
import { notify } from '../alerts.js';
import { displayTz } from '../limits.js';

export type Overseer = 'channel' | 'engine' | 'workflow';
/** The Merge overseer has no cases of its own: its work is the `fix` of the others' cases. */
export type OverseerKey = Overseer | 'merge';
export type CaseStatus = 'open' | 'working' | 'needs_you' | 'yours' | 'resolved';
export interface Analysis { headline: string; happening: string; causes: { cause: string; evidence: string; confidence: string }[]; plan: string[]; owner_todo: string[] }
export interface Done { at: string; round: number; type: string; text: string; why: string; undo?: Record<string, unknown> | null; undone?: string }
/**
 * requested -> running (a job is writing it) -> proposed (pull request open, being checked) -> merged -> watched for two days.
 * refused by the check, or undoing -> undone after the merge broke something: requested again, or failed when out of tries.
 * closed = the owner closed it.
 */
export interface Fix { state: 'requested' | 'running' | 'proposed' | 'merged' | 'undoing' | 'closed' | 'failed'; title: string; brief: string; format_id?: string | null; branch: string; tries: number; at: string; url?: string; number?: number;
  checks?: number; // times an open pull request was handed to the check
  sha?: string; files?: string[]; merged_at?: string; self?: boolean; // self = merged by the Merge overseer, not the owner
  watched?: boolean; cleared?: string[]; // done watching; signs it looked into that weren't this merge's fault
  undo?: { why: string; at: string; asked: number } }
export interface Case {
  id: string; overseer: Overseer; channel_id: string | null; key: string; status: CaseStatus; title: string;
  signal: Record<string, any>; analysis: Analysis | null; actions: Done[]; fix: Fix | null; rounds: number;
  act_at: string | null; acted_at: string | null; check_at: string | null; outcome: string | null;
  opened_at: string; updated_at: string; resolved_at: string | null;
}

export const DAY = 86400_000;
export const iso = (ms = Date.now()) => new Date(ms).toISOString();
export const day = (at: string | number) => new Date(at).toLocaleDateString('en-US', { timeZone: displayTz, weekday: 'short', month: 'short', day: 'numeric' });

export const caseText = (c: Case) => c.analysis?.happening ?? c.signal.text ?? c.title;
export const openCases = async () => must(await db.from('overseer_cases').select('*').neq('status', 'resolved').order('opened_at')) as Case[];
export async function pastCases(key: string) {
  return must(await db.from('overseer_cases').select('*').eq('key', key).eq('status', 'resolved').order('opened_at', { ascending: false }).limit(3)) as Case[];
}
export async function openCase(c: Pick<Case, 'overseer' | 'key' | 'title'> & Partial<Case>): Promise<Case> {
  return must(await db.from('overseer_cases').insert(c).select('*').single()) as Case;
}
export async function save(c: Case, patch: Partial<Case>) {
  Object.assign(c, patch, { updated_at: iso() });
  must(await db.from('overseer_cases').update({ ...patch, updated_at: c.updated_at }).eq('id', c.id).select('id'));
}

/** The owner's switches (Overseers page). `act` off = it only tells him what it found. Both are on until he changes them. */
export interface Switches { on: boolean; act: boolean }
export const STATE_KEY = 'overseers';
export interface State { switches?: Partial<Record<OverseerKey, Partial<Switches>>>; checked?: Partial<Record<OverseerKey, string>>; audits?: Record<string, string> }
export async function loadState(): Promise<State> {
  const { data } = await db.from('worker_state').select('value').eq('key', STATE_KEY).maybeSingle();
  return ((data as any)?.value ?? {}) as State;
}
/** Re-reads first: the dashboard writes the switches in the same row. */
export async function patchState(p: Partial<State>) {
  const cur = await loadState();
  await db.from('worker_state').upsert({ key: STATE_KEY, value: { ...cur, ...p, checked: { ...cur.checked, ...p.checked }, audits: { ...cur.audits, ...p.audits }, switches: cur.switches }, updated_at: iso() });
}
export const switchesOf = (s: State, o: OverseerKey): Switches => ({ on: s.switches?.[o]?.on !== false, act: s.switches?.[o]?.act !== false });

const page = () => `${process.env.APP_URL || 'https://feedloop-lyart.vercel.app'}/overseers`;
/** One Telegram message in the same layout as every other alert: what happened, why, what's next. */
export async function tell(head: string, parts: [string, string | string[] | null | undefined][]) {
  const body = parts.filter(([, v]) => (Array.isArray(v) ? v.length : v)).map(([k, v]) => (Array.isArray(v) ? `${k}:\n${v.map((x) => `• ${x}`).join('\n')}` : `${k}: ${v}`));
  await notify(`${head}\n\n${body.join('\n\n')}\n\nDashboard: ${page()}`);
}

/** Re-reads a channel in place, so later steps of the same run don't write back what they loaded earlier. */
export async function freshen(ch: Channel) {
  const { data } = await db.from('channels').select('*').eq('id', ch.id).single();
  if (data) Object.assign(ch, data);
  return ch;
}
