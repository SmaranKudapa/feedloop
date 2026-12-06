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
