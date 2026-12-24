import 'server-only';
import { cache } from 'react';
import { connection } from 'next/server';
import { db, isDemo } from './db';

export const ZONES = ['America/Los_Angeles', 'America/Denver', 'America/Chicago', 'America/New_York', 'America/Sao_Paulo', 'Europe/London', 'Europe/Berlin', 'Asia/Dubai', 'Asia/Kolkata', 'Asia/Singapore', 'Asia/Tokyo', 'Australia/Sydney', 'UTC'];
export const DEFAULT_TZ = 'America/Los_Angeles';

/** The one time zone for the whole dashboard: every displayed time and every channel's posting times. */
export const getTimezone = cache(async (): Promise<string> => {
  await connection();
  if (isDemo) return DEFAULT_TZ;
  const { data } = await db().from('worker_state').select('value').eq('key', 'settings').maybeSingle();
  const tz = (data as { value?: { timezone?: string } } | null)?.value?.timezone;
  return tz && valid(tz) ? tz : DEFAULT_TZ;
});

export function valid(tz: string) {
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch { return false; }
}

/** Where System health alerts go (Home → Alerts). */
export async function getAlerts(): Promise<{ telegram: { bot: string | null; connected: boolean; posts: boolean; paid: boolean } }> {
  await connection();
  if (isDemo) return { telegram: { bot: null, connected: false, posts: true, paid: true } };
  const { data } = await db().from('worker_state').select('value').eq('key', 'alerts').maybeSingle();
  const v = (data as { value?: Record<string, any> } | null)?.value ?? {};
  // never send the bot token to the browser
  return { telegram: { bot: v.telegram_bot ?? null, connected: !!(v.telegram_token && v.telegram_chat_id), posts: !v.mute_posts, paid: !v.mute_paid } };
}
