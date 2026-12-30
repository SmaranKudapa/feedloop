import Link from 'next/link';
import { Suspense } from 'react';
import { allPosts, getHealth, getRunPlan, listChannels, overseerCount, workerStatus } from '@/lib/data';
import { getChanges } from '@/lib/changelog';
import { getTimezone } from '@/lib/settings';
import { ago, clock } from '@/lib/format';
import { streaks } from '@/lib/game';
import { brandOf, retiredOf } from '@/lib/types';
import { themeOf } from '@/lib/theme';
import { ChannelAvatar } from '@/components/avatars';
import { Logo } from '@/components/bits';
import { OverviewProvider, type Overview } from '@/components/channel-frame';
import { EngineUpdated, StatsUpdated, Streak } from '@/components/game';
import { HealthPanel } from '@/components/health-panel';
import { Icon } from '@/components/icons';
import { PullToRefresh } from '@/components/pull-to-refresh';
import { ChannelSwitcher } from '@/components/nav';
import { OperatorPill } from '@/components/operator';
import { getOperator } from '@/lib/operator';

/** Loaded once with the frame and again on every live refresh; Home and each channel's block draw straight from it. */
async function loadOverview(): Promise<Overview> {
  const [channels, posts, health, tz, plan, changes, seers] = await Promise.all([listChannels(), allPosts(), getHealth(), getTimezone(), getRunPlan(), getChanges(), overseerCount()]);
  return {
    channels: channels.map((c) => ({
      id: c.id, name: c.name, brand: brandOf(c), paused: c.status === 'paused', retired: retiredOf(c), autopilot: c.autopilot,
      followers: c.followers, delta: c.followers - c.followers7dAgo, views7d: c.views7d, published: c.published, platforms: c.accounts,
      streak: <Streak {...streaks(posts.filter((p) => p.channel_id === c.id), c.timezone)} />,
      fresh: <span className="fresh"><StatsUpdated at={c.statsAt} tz={tz} /><EngineUpdated channelId={c.id} last={changes.of(c.id)[0] ?? null} tz={tz} link={false} /></span>,
    })),
    health: <><HealthPanel checks={health.checks.filter((x) => !channels.some((c) => c.id === x.channel_id && retiredOf(c)))} failed24h={health.failed24h} channels={channels.map((c) => ({ id: c.id, name: c.name }))} next={plan.running ? 'Working now' : plan.next ? `Next run ${clock(plan.next, tz)}` : null} />
      {seers.open > 0 && <Link href="/overseers" className="seer-line"><Icon name="eye" size={18} /><b>{seers.open} problem{seers.open > 1 ? 's' : ''} being handled</b>{seers.needsYou > 0 && <span className="tag wait">{seers.needsYou} need{seers.needsYou > 1 ? '' : 's'} you</span>}<span className="chev side"><Icon name="chevron" size={18} /></span></Link>}</>,
  };
}

// Everything here is live data, so the static shell is just the frame; content streams in.
async function TopbarLive() {
  const [channels, worker, health, tz, plan, seers, op] = await Promise.all([listChannels(), workerStatus(), getHealth(), getTimezone(), getRunPlan(), overseerCount(), getOperator()]);
  const gone = new Set(channels.filter(retiredOf).map((c) => c.id));
  const issues = health.checks.filter((c) => c.status !== 'ok' && !gone.has(c.channel_id ?? ''));
  const [cls, text, title] = worker.demo ? ['', 'Demo', 'Sample data. Add your Supabase keys to connect your real channels (README, step 2).']
    : plan.running ? ['on pulse', 'Working', 'The agents are working now']
    : plan.aiPausedUntil && op.who === 'nobody' ? ['wait', `AI back ${clock(plan.aiPausedUntil, tz, true)}`, 'Your Claude plan limit was reached']
    : worker.seenAt ? [worker.online ? 'on' : 'off', clock(plan.next!, tz), `Next run. Last one ${ago(worker.seenAt)} ago`]
    : ['off', 'Not started', 'The worker hasn’t started'];
  return (
    <>
      <ChannelSwitcher waiting={seers.needsYou} channels={channels.filter((c) => !retiredOf(c)).map((c) => ({ id: c.id, name: c.name, theme: themeOf(brandOf(c)), face: <ChannelAvatar brand={brandOf(c)} size={30} /> }))} />
      {issues.length > 0 && <Link href="/#health" className={`issues ${issues.some((c) => c.status === 'error') ? 'error' : 'warn'}`} aria-label={`${issues.length} issue${issues.length > 1 ? 's' : ''}`}><Icon name="alert" size={15} />{issues.length}</Link>}
      <OperatorPill op={op} back={op.pausedUntil && clock(op.pausedUntil, tz, true)} last={op.last && `${op.last.who === 'duet' ? 'Duet' : 'Claude'}, ${ago(op.last.at)} ago`} />
      <span className={`worker ${/^(on|)$/.test(cls) ? 'calm' : ''}`} title={title}><span className={`dot ${cls}`} aria-hidden="true" /><span className="sr-only">{title}.</span><span className="worker-t">{text}</span></span>
    </>
  );
}

function Skeleton() {
  return <div className="skel" aria-busy="true" aria-label="Loading"><i style={{ height: 190 }} /><i style={{ height: 120 }} /><i style={{ height: 260 }} /></div>;
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <OverviewProvider value={loadOverview()}>
      <PullToRefresh />
      <header className="topbar">
        <Link href="/" transitionTypes={['open']} className="brand" aria-label="Feedloop home"><Logo size={26} /><span>Feedloop</span></Link>
        <Suspense fallback={<div style={{ flex: 1 }} />}><TopbarLive /></Suspense>
      </header>
      <main>
        <Suspense fallback={<Skeleton />}>{children}</Suspense>
      </main>
    </OverviewProvider>
  );
}
