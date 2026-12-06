import { db } from './db.js';

/**
 * Your Claude plan's usage limit. When it's hit, every AI step is paused until the reset time:
 * nothing calls Claude again (no retry spam), runs that need Claude are skipped quietly, and the
 * only notice is one line in System health. Publishing already-made videos keeps going.
 */
export class PlanLimitError extends Error {
  constructor(public until: Date, public fresh: boolean, detail = '') {
    super(`Claude usage limit reached; AI work resumes ${fmt(until)}.${detail ? ` (${detail})` : ''}`);
    this.name = 'PlanLimitError';
  }
}

export const isPlanLimit = (e: unknown): e is PlanLimitError => e instanceof PlanLimitError || (e as any)?.name === 'PlanLimitError';

/** The dashboard's time zone setting (Home page), used for times written into messages. */
export let displayTz = 'America/Los_Angeles';
export async function loadSettings() {
  const { data } = await db.from('worker_state').select('value').eq('key', 'settings').maybeSingle();
  const tz = (data as any)?.value?.timezone;
  if (tz) { try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); displayTz = tz; } catch { /* keep default */ } }
}

const fmt = (d: Date) => d.toLocaleString('en-US', { timeZone: displayTz, weekday: 'short', hour: 'numeric', minute: '2-digit' });

let cached: Date | null = null;
let loaded = false;

export async function pausedUntil(): Promise<Date | null> {
  if (!loaded) {
    loaded = true;
    const { data } = await db.from('worker_state').select('value').eq('key', 'llm_paused_until').maybeSingle();
    const v = (data as any)?.value?.until;
    cached = v ? new Date(v) : null;
  }
  if (cached && cached.getTime() <= Date.now()) cached = null;
  return cached;
}

/** Throw (without calling Claude) if we're still inside a limit window. */
export async function assertNotPaused() {
  const until = await pausedUntil();
  if (until) throw new PlanLimitError(until, false);
}

export async function pause(until: Date) {
  cached = until; loaded = true;
  await db.from('worker_state').upsert({ key: 'llm_paused_until', value: { until: until.toISOString() }, updated_at: new Date().toISOString() });
}

/**
 * When does the limit reset? Uses the plan's own reset time if Claude Code gave one, else parses
 * messages like "resets 7:20am (UTC)" / "resets 11pm", else assumes one hour.
 */
export function resetTime(msg: string, resetsAt?: unknown): Date {
  if (resetsAt != null) {
    const d = new Date(typeof resetsAt === 'number' && resetsAt < 1e12 ? resetsAt * 1000 : (resetsAt as any));
    if (!isNaN(+d) && d.getTime() > Date.now()) return d;
  }
  const m = /resets?\s+(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?:\s*\(([^)]+)\))?/i.exec(msg);
  if (m) {
    let h = Number(m[1]) % 12; const min = Number(m[2] ?? 0);
    if (m[3]?.toLowerCase() === 'pm') h += 12; else if (!m[3]) h = Number(m[1]);
    let tz = m[4] && m[4] !== 'UTC' ? m[4] : 'UTC';
    try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); } catch { tz = 'UTC'; }
    const now = new Date();
    // build today's HH:MM in that zone, then move forward a day if it has passed
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(now).map((p) => [p.type, p.value]));
    const offset = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute) - Math.floor(now.getTime() / 60_000) * 60_000;
    let t = Date.UTC(+parts.year, +parts.month - 1, +parts.day, h, min) - offset;
    while (t <= now.getTime() + 60_000) t += 86400_000;
    if (t - now.getTime() < 8 * 86400_000) return new Date(t + 60_000); // a minute of slack
  }
  return new Date(Date.now() + 3600_000);
}
