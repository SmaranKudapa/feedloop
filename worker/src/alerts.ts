import { db } from './db.js';

/**
 * Phone alerts for System health, sent by the owner's own Telegram bot.
 * The owner connects them on the dashboard (Home → System health → Alerts); settings live in worker_state 'alerts'.
 * One alert when a check goes bad (or gets worse), one when it recovers. Never every run.
 *
 * Keep this file in step with dashboard/lib/alerts.ts (the hourly /api/tick sends the same way,
 * and also covers "the worker stopped running", which the worker can't report about itself).
 */
export type Check = { key: string; area: string; status: 'ok' | 'warn' | 'error'; message: string; fix?: string | null };
type Seen = Record<string, { status: Check['status']; at: string; quiet?: boolean }>;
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
        priority: err ? 5 : 4,
      }));
    }
    if (fixed.length) {
      sent += +(await push(settings, {
        title: fixed.length === 1 ? `Feedloop: ${fixed[0].area} is OK again` : `Feedloop: ${fixed.length} problems cleared`,
        message: fixed.map((c) => `${fixed.length > 1 ? `• ${c.area}: ` : ''}${c.message}`).join('\n'),
        priority: 2,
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

/** One alert to the owner's Telegram bot chat. Low priority (recoveries) arrives silently. */
export async function push(s: AlertSettings, m: { title: string; message: string; priority: number }): Promise<boolean> {
  if (!s.telegram_token || !s.telegram_chat_id) return false;
  return telegram(s.telegram_token, s.telegram_chat_id, `${m.title}\n\n${m.message}\n\n${dashboard()}/#health`, m.priority <= 2);
}

/** One Telegram message from the owner's bot to their chat. */
export async function telegram(token: string, chatId: string | number, text: string, silent = false): Promise<boolean> {
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: text.slice(0, 4000), disable_notification: silent, link_preview_options: { is_disabled: true } }),
    });
    return r.ok;
  } catch { return false; }
}

/** A plain Telegram message (e.g. "video published"), if Telegram is connected. Never throws. */
export async function notify(text: string, silent = false): Promise<boolean> {
  try {
    const { data } = await db.from('worker_state').select('value').eq('key', 'alerts').maybeSingle();
    const s = ((data as any)?.value ?? {}) as AlertSettings;
    return s.telegram_token && s.telegram_chat_id ? await telegram(s.telegram_token, s.telegram_chat_id, text, silent) : false;
  } catch { return false; }
}
