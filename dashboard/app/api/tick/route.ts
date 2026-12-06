import { db, isDemo } from '@/lib/db';
import { kickWorker } from '@/lib/kick';
import { sendAlerts } from '@/lib/alerts';

/**
 * The worker's clock: Supabase pg_cron (job feedloop-tick) pings this at the top of every hour.
 * It only starts the worker when the last run started 45+ minutes ago, so calling it more often
 * (or by anyone) can never cause more than ~1 run an hour.
 */
export async function GET() {
  if (isDemo) return Response.json({ started: false, reason: 'demo' });
  const [{ data }, { data: rs }] = await Promise.all([
    db().from('worker_heartbeats').select('seen_at').order('seen_at', { ascending: false }).limit(1).maybeSingle(),
    db().from('worker_state').select('value').eq('key', 'run_started').maybeSingle(),
  ]);
  const seen = (data as { seen_at: string } | null)?.seen_at;
  const age = seen ? Date.now() - new Date(seen).getTime() : Infinity;
  const started = (rs as { value?: { at?: string } } | null)?.value?.at ?? seen;
  const sinceStart = started ? Date.now() - new Date(started).getTime() : Infinity;
  // phone/email alerts: System health changes, plus "the worker stopped" (2+ missed hourly runs), which only this clock can see
  const hours = Math.round(age / 3600_000);
  await sendAlerts([age > 150 * 60_000
    ? { key: 'worker', area: 'Worker', status: 'error', message: seen ? `The worker hasn't run for ${hours} hours. Nothing is being made or posted.` : 'The worker has never run.', fix: 'Open GitHub → Actions → worker and look at the latest run. Check that FEEDLOOP_ENABLED is still true and you have Actions minutes left.' }
    : { key: 'worker', area: 'Worker', status: 'ok', message: 'The worker is running hourly again.' }]);
  // runs start on the hour; skip only if one already started in the last 45 min (e.g. "Run agents now")
  if (sinceStart < 45 * 60_000) return Response.json({ started: false, reason: 'ran recently', minutes_ago: Math.round(sinceStart / 60_000) });
  const kicked = await kickWorker();
  return Response.json({ started: kicked });
}
