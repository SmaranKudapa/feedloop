import { db, isDemo } from '@/lib/db';
import { kickWorker } from '@/lib/kick';
import { sendAlerts } from '@/lib/alerts';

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
  // phone/email alerts: System health changes, plus "the worker stopped" (2+ missed hourly runs), which only this clock can see
  const hours = Math.round(age / 3600_000);
  await sendAlerts([age > 150 * 60_000
    ? { key: 'worker', area: 'Worker', status: 'error', message: seen ? `The worker hasn't run for ${hours} hours. Nothing is being made or posted.` : 'The worker has never run.', fix: 'Open GitHub → Actions → worker and look at the latest run. Check that FEEDLOOP_ENABLED is still true and you have Actions minutes left.' }
    : { key: 'worker', area: 'Worker', status: 'ok', message: 'The worker is running hourly again.' }]);
  if (age < 50 * 60_000) return Response.json({ started: false, reason: 'ran recently', minutes_ago: Math.round(age / 60_000) });
  const started = await kickWorker();
  return Response.json({ started });
}
