import 'server-only';
import { db as client } from './db';
const db = { from: (t: string) => client().from(t) };

/**
 * Phone alerts for System health, sent by the owner's own Telegram bot.
 * The owner connects them on the dashboard (Home → System health → Alerts); settings live in worker_state 'alerts'.
 * One alert when a check goes bad (or gets worse), one when it recovers. Never every run.
 *
 * Copy of worker/src/alerts.ts; keep the two in step. The hourly /api/tick sends from here,
 * which also covers "the worker stopped running" (the worker can't report that about itself).
 */
export type Check = { key: string; area: string; status: 'ok' | 'warn' | 'error'; message: string; fix?: string | null };
// area, what and solved_at: the last problem and when it went away, for the morning summary (worker/src/digest.ts)
export type Seen = Record<string, { status: Check['status']; at: string; quiet?: boolean; area?: string; what?: string; solved_at?: string }>;
export type AlertSettings = { telegram_token?: string | null; telegram_chat_id?: string | number | null };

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
    if (!(settings.telegram_token && settings.telegram_chat_id)) return { sent: 0 }; // not set up: remember nothing, so current problems alert once it is
    const seen = { ...(((st as any)?.value ?? {}) as Seen) };
    const checks = [...((rows ?? []) as Check[]), ...extra];
    const now = Date.now();
    const bad: Check[] = [], fixed: Check[] = [];
    for (const c of checks) {
      const prev = seen[c.key];
      const was = prev?.status ?? 'ok';
      if (c.status !== 'ok' && RANK[c.status] > RANK[was]) {
        if (transient(c)) continue;
        if (was === 'ok' && prev && now - new Date(prev.at).getTime() < QUIET_MS) { seen[c.key] = { ...prev, status: c.status, quiet: true }; continue; }
        bad.push(c); seen[c.key] = { status: c.status, at: new Date(now).toISOString(), area: c.area, what: c.message };
      } else if (c.status === 'ok' && was !== 'ok') {
        if (!prev?.quiet) fixed.push(c);
        seen[c.key] = { status: 'ok', at: prev!.at, area: c.area, what: prev?.what, solved_at: prev?.quiet ? prev.solved_at : new Date(now).toISOString() };
      } else if (prev && c.status !== was) seen[c.key] = { ...prev, status: c.status }; // got milder: no ping
    }
    // one message per problem, severity first, so each one reads on its own
    let sent = 0;
    for (const c of bad) {
      sent += +(await push(settings, {
        title: `${c.status === 'error' ? '🔴 ERROR' : '🟠 WARNING'}: ${c.area}`,
        message: `What happened: ${c.message}${c.fix ? `\n\nWhat to do: ${c.fix}` : ''}`,
        priority: c.status === 'error' ? 5 : 4,
      }));
    }
    for (const c of fixed) {
      sent += +(await push(settings, { title: `✅ RESOLVED: ${c.area}`, message: `Now: ${c.message}`, priority: 2 }));
    }
    await db.from('worker_state').upsert({ key: 'alert_state', value: seen, updated_at: new Date().toISOString() });
    return { sent };
  } catch (e) {
    console.error('alerts failed', e); // alerts must never break the pipeline
    return { sent: 0 };
  }
}

const dashboard = () => process.env.APP_URL || 'https://feedloop-lyart.vercel.app';

/** One alert to the owner's Telegram bot chat. Always with sound (the owner uses Do Not Disturb to silence). */
export async function push(s: AlertSettings, m: { title: string; message: string; priority: number }): Promise<boolean> {
  if (!s.telegram_token || !s.telegram_chat_id) return false;
  return telegram(s.telegram_token, s.telegram_chat_id, `${m.title}\n\n${m.message}\n\nDashboard: ${dashboard()}/#health`);
}

/** One Telegram message from the owner's bot to their chat. */
export async function telegram(token: string, chatId: string | number, text: string): Promise<boolean> {
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: text.slice(0, 4000), link_preview_options: { is_disabled: true } }),
    });
    return r.ok;
  } catch { return false; }
}
