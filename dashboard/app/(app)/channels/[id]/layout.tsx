import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Suspense } from 'react';
import { getAccounts, getChannel, getHealth, getRunPlan, listChannels } from '@/lib/data';
import { getChanges } from '@/lib/changelog';
import { clock } from '@/lib/format';
import { ChannelFrame } from '@/components/channel-frame';
import { FlagSwitch, LiveRefresh, PauseButton, RetireButton } from '@/components/client';
import { EngineUpdated, PlatformLinks, StatsUpdated } from '@/components/game';
import { Icon } from '@/components/icons';
import { retiredOf } from '@/lib/types';
import Loading from './loading';

/** The part of the channel's block that needs the server: switches, next run, links. */
async function Controls({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [channel, accounts, summaries, health, plan, changes] = await Promise.all([getChannel(id), getAccounts(id), listChannels(), getHealth(), getRunPlan(), getChanges()]);
  if (!channel) notFound();
  // system problems that affect this channel: its own checks plus shared ones (worker, Claude plan, keys)
  const issues = health.checks.filter((c) => c.status !== 'ok' && (!c.channel_id || c.channel_id === id));
  const tz = channel.timezone;
  const breaker = health.checks.find((c) => c.key === `breaker:${id}` && c.status !== 'ok');
  // when this channel's agents work next, and why if they're held back
  const retired = retiredOf(channel);
  const run = retired ? { text: 'Retired', why: 'Put away: nothing is made or posted, and nothing is deleted.' } : channel.status === 'paused' ? { text: 'Paused', why: 'You paused this channel’s agents.' }
    : plan.running ? { text: 'Working now', why: 'A run is in progress.' }
    : plan.aiPausedUntil ? { text: `AI back ${clock(plan.aiPausedUntil, tz, true)}`, why: 'Your Claude plan limit was reached. Scheduled videos still post; new ones are made after the reset.' }
    : breaker ? { text: `New videos ${clock(plan.next!, tz)}`, why: breaker.message }
    : { text: `Next run ${clock(plan.next!, tz)}`, why: 'The agents run every hour.' };
  return (
    <div className="hero-in">
      <div className="hero-ctl">
        {retired ? <RetireButton channelId={id} retired /> : <><FlagSwitch channelId={id} flag="autopilot" value={channel.autopilot} label="Autopilot" />
        <PauseButton channelId={id} paused={channel.status === 'paused'} /></>}
        <span className="hero-run" title={run.why}><Icon name="clock" size={15} />{run.text}</span>
        {issues.length > 0 && <Link href="/#health" className="hero-run" title={issues.map((c) => `${c.area}: ${c.message}`).join('\n')}><Icon name="alert" size={15} />{issues.length} issue{issues.length > 1 ? 's' : ''}</Link>}
      </div>
      <div className="hero-foot">
        <PlatformLinks accounts={accounts.filter((a) => a.enabled)} base={`/channels/${id}`} />
        <span className="fresh"><StatsUpdated at={summaries.find((c) => c.id === id)?.statsAt ?? null} tz={tz} /><EngineUpdated channelId={id} last={changes.of(id)[0] ?? null} tz={tz} /></span>
      </div>
    </div>
  );
}

// Nothing here waits for data: the frame draws from what the dashboard already knows, so a tapped channel opens at once.
export default function ChannelLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  return (
    <>
      <LiveRefresh />
      <Suspense fallback={<Loading />}>
        <ChannelFrame more={<Controls params={params} />}>{children}</ChannelFrame>
      </Suspense>
    </>
  );
}
