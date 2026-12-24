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
// area, what and solved_at: the last problem and when it went away, for the morning summary (worker/src/digest.ts)
export type Seen = Record<string, { status: Check['status']; at: string; quiet?: boolean; area?: string; what?: string; solved_at?: string }>;
export type AlertSettings = { telegram_token?: string | null; telegram_chat_id?: string | number | null; mute_posts?: boolean; mute_paid?: boolean };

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

/** A plain Telegram message (e.g. "video published"), if Telegram is connected. Never throws. `kind`: one the owner can
 *  switch off on Home → Telegram alerts: 'posts' = a video went out, 'paid' = a paid clip has to be handed in. */
export async function notify(text: string, kind?: 'posts' | 'paid'): Promise<boolean> {
  try {
    const { data } = await db.from('worker_state').select('value').eq('key', 'alerts').maybeSingle();
    const s = ((data as any)?.value ?? {}) as AlertSettings;
    if ((kind === 'posts' && s.mute_posts) || (kind === 'paid' && s.mute_paid)) return false;
    return s.telegram_token && s.telegram_chat_id ? await telegram(s.telegram_token, s.telegram_chat_id, text) : false;
  } catch { return false; }
}

/**
 * Telegram message whenever a format changes lifecycle status on a channel (new trial, active,
 * paused/fading, retired), with the reason in plain words. One place for every path: the lifecycle,
 * the reviewer's engine pause, engine self-repair, the Format Lab. Diffs channel_formats against
 * worker_state 'format_state'. Changes the owner made on the dashboard aren't echoed back.
 */
export async function formatChanges(): Promise<number> {
  try {
    const [{ data: rows }, { data: st }, { data: fmts }, { data: chans }] = await Promise.all([
      db.from('channel_formats').select('channel_id,format_id,status,reason,videos'),
      db.from('worker_state').select('value').eq('key', 'format_state').maybeSingle(),
      db.from('formats').select('id,label,pitch'),
      db.from('channels').select('id,name'),
    ]);
    const prev = (st as any)?.value as Record<string, string> | undefined;
    const next: Record<string, string> = {};
    for (const r of (rows ?? []) as any[]) next[`${r.channel_id}:${r.format_id}`] = r.status;
    let sent = 0;
    if (prev) {
      const label = (id: string) => (fmts ?? []).find((f: any) => f.id === id)?.label ?? id;
      const pitch = (id: string) => (fmts ?? []).find((f: any) => f.id === id)?.pitch as string | undefined;
      const chan = (id: string) => (chans ?? []).find((c: any) => c.id === id)?.name ?? 'Channel';
      for (const r of (rows ?? []) as any[]) {
        const was = prev[`${r.channel_id}:${r.format_id}`];
        if (was === r.status) continue;
        if (!was && r.status !== 'experimental') continue; // a new channel's starting line-up, not news
        const why = plainReason(r.reason);
        if (/ by you\b/.test(why)) continue; // the owner did it on the dashboard
        const name = label(r.format_id), ch = chan(r.channel_id);
        const msg = {
          experimental: { head: '🧪 NEW FORMAT', what: `${ch} is trying out ${name}${pitch(r.format_id) ? ` (${pitch(r.format_id)})` : ''}. It gets a few videos to prove itself.` },
          active: { head: '✅ FORMAT ACTIVE', what: `${name} is now a regular format on ${ch}.` },
          faded: { head: '🟠 FORMAT PAUSED', what: /^Reviewer: renderer problems/.test(r.reason ?? '') ? `${ch} has paused ${name} videos until the bug is fixed. Other formats keep posting.` : `${ch} is phasing out ${name}, so it will only come up now and then.` },
          retired: { head: '🔴 FORMAT RETIRED', what: `${ch} has stopped making ${name} videos.` },
        }[r.status as 'experimental' | 'active' | 'faded' | 'retired'];
        if (!msg) continue;
        sent += +(await notify(`${msg.head}: ${name}\n\nWhat happened: ${msg.what}${why ? `\n\nWhy: ${why}` : ''}`));
      }
    }
    await db.from('worker_state').upsert({ key: 'format_state', value: next, updated_at: new Date().toISOString() });
    return sent;
  } catch (e) {
    console.error('format alerts failed', e);
    return 0;
  }
}

/** The lifecycle's reason, minus internal tags, in owner-friendly words. */
function plainReason(reason: string | null): string {
  let r = (reason ?? '').replace(/\s*\[engine [^\]]*\]/g, '').trim();
  r = r.replace(/^Reviewer: renderer problems \((.*)\)\. Needs a code fix\.?$/s, 'The reviewer kept rejecting its videos because of a bug in how this format is drawn ($1). It needs a code fix.');
  r = r.replace(/^New experiment:\s*/, '');
  r = r.replace(/vs (channel )?average/g, 'views vs the channel average');
  return r;
}
