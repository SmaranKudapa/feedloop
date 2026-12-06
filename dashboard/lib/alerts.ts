import 'server-only';
import { db as client } from './db';
const db = { from: (t: string) => client().from(t) };

/**
 * Phone / email alerts for System health, sent through ntfy (free, no account or key).
 * The owner sets an ntfy topic and/or an email address on the dashboard (Home → Alerts).
 * One alert when a check goes bad (or gets worse), one when it recovers. Never every run.
 *
 * Copy of worker/src/alerts.ts; keep the two in step. The hourly /api/tick sends from here,
 * which also covers "the worker stopped running" (the worker can't report that about itself).
 */
export type Check = { key: string; area: string; status: 'ok' | 'warn' | 'error'; message: string; fix?: string | null };
type Seen = Record<string, { status: Check['status']; at: string; quiet?: boolean }>;
export type AlertSettings = { ntfy_topic?: string | null; email?: string | null };

const QUIET_MS = 3 * 3600_000; // the same problem coming back within 3 hours doesn't ping again
const RANK = { ok: 0, warn: 1, error: 2 } as const;
// "retrying on the next run" blips sort themselves out; only real problems ping
const transient = (c: Check) => c.status === 'warn' && /Temporary network problem/i.test(c.message);

export async function sendAlerts(extra: Check[] = []): Promise<{ sent: number }> {
  try {
    const [{ data: s }, { data: st }, { data: rows }] = await Promise.all([
      db.from('worker_state').select('value').eq('key', 'alerts').maybeSingle(),
      db.from('worker_state').select('value').eq('key', 'alert_state').maybeSingle(),
      db.from('system_checks').select('key,area,status,message,fix'),
    ]);
    const settings = ((s as any)?.value ?? {}) as AlertSettings;
    if (!settings.ntfy_topic && !settings.email) return { sent: 0 }; // not set up: remember nothing, so current problems alert once it is
    const seen = { ...(((st as any)?.value ?? {}) as Seen) };
    const checks = [...((rows ?? []) as Check[]), ...extra];
    const now = Date.now();
    const bad: Check[] = [], fixed: Check[] = [];
    for (const c of checks) {
      const prev = seen[c.key];
      const was = prev?.status ?? 'ok';
      if (c.status !== 'ok' && RANK[c.status] > RANK[was]) {
        if (transient(c)) continue;
        if (was === 'ok' && prev && now - new Date(prev.at).getTime() < QUIET_MS) { seen[c.key] = { status: c.status, at: prev.at, quiet: true }; continue; }
        bad.push(c); seen[c.key] = { status: c.status, at: new Date(now).toISOString() };
      } else if (c.status === 'ok' && was !== 'ok') {
        if (!prev?.quiet) fixed.push(c);
        seen[c.key] = { status: 'ok', at: prev!.at };
      } else if (prev && c.status !== was) seen[c.key] = { ...prev, status: c.status }; // got milder: no ping
    }
    let sent = 0;
    if (bad.length) {
      const err = bad.some((c) => c.status === 'error');
      sent += +(await push(settings, {
        title: bad.length === 1 ? `Feedloop: ${bad[0].area}` : `Feedloop: ${bad.length} new problems`,
        message: bad.map((c) => `${bad.length > 1 ? `• ${c.area}: ` : ''}${c.message}${c.fix ? `\nFix: ${c.fix}` : ''}`).join('\n\n'),
        priority: err ? 5 : 4, tags: [err ? 'rotating_light' : 'warning'],
      }));
    }
    if (fixed.length) {
      sent += +(await push(settings, {
        title: fixed.length === 1 ? `Feedloop: ${fixed[0].area} is OK again` : `Feedloop: ${fixed.length} problems cleared`,
        message: fixed.map((c) => `${fixed.length > 1 ? `• ${c.area}: ` : ''}${c.message}`).join('\n'),
        priority: 2, tags: ['white_check_mark'], noEmail: true,
      }));
    }
    await db.from('worker_state').upsert({ key: 'alert_state', value: seen, updated_at: new Date().toISOString() });
    return { sent };
  } catch (e) {
    console.error('alerts failed', e); // alerts must never break the pipeline
    return { sent: 0 };
  }
}

const dashboard = () => process.env.APP_URL || 'https://feedloop-lyart.vercel.app';

/**
 * One ntfy phone push. Email goes in a separate request so a refused email can never block the push
 * (ntfy.sh only emails addresses verified on an ntfy account, so a plain address is usually refused).
 */
export async function push(s: AlertSettings, m: { title: string; message: string; priority: number; tags: string[]; noEmail?: boolean }): Promise<boolean> {
  const send = async (body: Record<string, unknown>) => {
    try {
      const r = await fetch('https://ntfy.sh/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      return r.ok;
    } catch { return false; }
  };
  const base = { title: m.title, message: m.message.slice(0, 3500), priority: m.priority, tags: m.tags, click: `${dashboard()}/#health` };
  const pushed = s.ntfy_topic ? await send({ topic: s.ntfy_topic, ...base }) : false;
  const mailed = s.email && !m.noEmail ? await send({ topic: `feedloop-mail-${Math.random().toString(36).slice(2, 12)}`, ...base, email: s.email }) : false;
  return pushed || mailed;
}
