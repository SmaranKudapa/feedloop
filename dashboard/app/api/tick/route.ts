import { db, isDemo } from '@/lib/db';
import { kickWorker } from '@/lib/kick';

/**
 * Backup clock for the worker. GitHub's hourly cron is best-effort (it can be late or skip runs),
 * so Supabase pings this every hour too. It only starts the worker when the last run is over
 * 50 minutes old, so calling it more often (or by anyone) can never cause more than ~1 run an hour.
 */
export async function GET() {
  if (isDemo) return Response.json({ started: false, reason: 'demo' });
  const { data } = await db().from('worker_heartbeats').select('seen_at').order('seen_at', { ascending: false }).limit(1).maybeSingle();
  const seen = (data as { seen_at: string } | null)?.seen_at;
  const age = seen ? Date.now() - new Date(seen).getTime() : Infinity;
  if (age < 50 * 60_000) return Response.json({ started: false, reason: 'ran recently', minutes_ago: Math.round(age / 60_000) });
  const started = await kickWorker();
  return Response.json({ started });
}
