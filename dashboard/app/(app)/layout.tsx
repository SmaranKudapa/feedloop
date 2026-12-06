import Link from 'next/link';
import { Suspense } from 'react';
import { logout } from '@/app/actions';
import { authMode } from '@/lib/auth';
import { getHealth, getRunPlan, listChannels, workerStatus } from '@/lib/data';
import { getTimezone } from '@/lib/settings';
import { ago, clock } from '@/lib/format';
import { Logo } from '@/components/bits';
import { ChannelSwitcher } from '@/components/nav';

// Everything here is live data, so the static shell is just the frame; content streams in.
async function TopbarLive() {
  const [channels, worker, health, tz, plan] = await Promise.all([listChannels(), workerStatus(), getHealth(), getTimezone(), getRunPlan()]);
  const issues = health.checks.filter((c) => c.status !== 'ok');
  return (
    <>
      <ChannelSwitcher channels={channels.map((c) => ({ id: c.id, name: c.name }))} />
      <span className="worker" title={worker.seenAt ? `Last heartbeat ${clock(worker.seenAt, tz, true)}` : 'No heartbeat yet'}>
        <span className={`dot ${worker.demo ? '' : plan.running ? 'on pulse' : plan.aiPausedUntil ? 'wait' : worker.online ? 'on' : 'off'}`} aria-hidden="true" />
        {worker.demo ? 'Demo data'
          : plan.running ? 'Agents running now'
          : plan.aiPausedUntil ? `Claude limit · AI resumes ${clock(plan.aiPausedUntil, tz, true)}`
          : worker.seenAt ? `Next run ${clock(plan.next!, tz)} · last ${ago(worker.seenAt)} ago`
          : 'Worker not started'}
      </span>
      {issues.length > 0 && <Link href="/#health" className={`issues ${issues.some((c) => c.status === 'error') ? 'error' : 'warn'}`}>{issues.length} issue{issues.length > 1 ? 's' : ''}</Link>}
      {authMode() === 'password' && <form action={logout}><button className="btn ghost sm">Sign out</button></form>}
    </>
  );
}

async function DemoBanner() {
  const worker = await workerStatus();
  if (!worker.demo) return null;
  return (
    <div className="banner" role="note">
      You’re looking at sample data. Add your Supabase keys to the dashboard’s environment to connect your real channels (README, step 2).
    </div>
  );
}

function Skeleton() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div style={{ height: 34, width: 260, background: 'var(--slab)', borderRadius: 8, marginBottom: 24 }} />
      <div className="panel" style={{ height: 180 }} />
      <div className="panel" style={{ height: 260 }} />
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="topbar">
        <Link href="/" className="brand"><Logo /> Feedloop</Link>
        <Suspense fallback={<div style={{ flex: 1 }} />}><TopbarLive /></Suspense>
      </header>
      <main>
        <Suspense fallback={null}><DemoBanner /></Suspense>
        <Suspense fallback={<Skeleton />}>{children}</Suspense>
      </main>
    </>
  );
}
