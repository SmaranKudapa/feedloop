import 'server-only';
import { connection } from 'next/server';
import { db, isDemo } from './db';

export const ZONES = ['America/Los_Angeles', 'America/Denver', 'America/Chicago', 'America/New_York', 'America/Sao_Paulo', 'Europe/London', 'Europe/Berlin', 'Asia/Dubai', 'Asia/Kolkata', 'Asia/Singapore', 'Asia/Tokyo', 'Australia/Sydney', 'UTC'];
export const DEFAULT_TZ = 'America/Los_Angeles';

/** The one time zone for the whole dashboard: every displayed time and every channel's posting times. */
export async function getTimezone(): Promise<string> {
  await connection();
  if (isDemo) return DEFAULT_TZ;
  const { data } = await db().from('worker_state').select('value').eq('key', 'settings').maybeSingle();
  const tz = (data as { value?: { timezone?: string } } | null)?.value?.timezone;
  return tz && valid(tz) ? tz : DEFAULT_TZ;
}

export function valid(tz: string) {
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch { return false; }
}

/** Where System health alerts go (Home → Alerts). */
export async function getAlerts(): Promise<{ ntfy_topic: string | null; email: string | null; telegram: { bot: string | null; connected: boolean } }> {
  await connection();
  if (isDemo) return { ntfy_topic: null, email: null, telegram: { bot: null, connected: false } };
  const { data } = await db().from('worker_state').select('value').eq('key', 'alerts').maybeSingle();
  const v = (data as { value?: Record<string, any> } | null)?.value ?? {};
  // never send the bot token to the browser
  return { ntfy_topic: v.ntfy_topic ?? null, email: v.email ?? null, telegram: { bot: v.telegram_bot ?? null, connected: !!(v.telegram_token && v.telegram_chat_id) } };
}
