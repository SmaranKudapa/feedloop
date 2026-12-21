import { notFound } from 'next/navigation';
import Link from 'next/link';
import { getAccounts, getChannel, getHealth, getPosts, getRunPlan, listChannels } from '@/lib/data';
import { getChanges } from '@/lib/changelog';
import { clock } from '@/lib/format';
import { streaks } from '@/lib/game';
import { themeOf } from '@/lib/theme';
import { brandOf } from '@/lib/types';
import { FlagSwitch, LiveRefresh, PauseButton } from '@/components/client';
import { ChannelHero, EngineUpdated } from '@/components/game';
import { Icon } from '@/components/icons';
import { Tabs } from '@/components/nav';

export default async function ChannelLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const channel = await getChannel(id);
  if (!channel) notFound();
  const [posts, accounts, summaries, health, plan, changes] = await Promise.all([getPosts(id, 300), getAccounts(id), listChannels(), getHealth(), getRunPlan(), getChanges()]);
  // system problems that affect this channel: its own checks plus shared ones (worker, Claude plan, keys)
  const issues = health.checks.filter((c) => c.status !== 'ok' && (!c.channel_id || c.channel_id === id));
  const tz = channel.timezone;
  const breaker = health.checks.find((c) => c.key === `breaker:${id}` && c.status !== 'ok');
  // when this channel's agents work next, and why if they're held back
  const run = channel.status === 'paused' ? { text: 'Paused', why: 'You paused this channel’s agents.' }
    : plan.running ? { text: 'Working now', why: 'A run is in progress.' }
    : plan.aiPausedUntil ? { text: `AI back ${clock(plan.aiPausedUntil, tz, true)}`, why: 'Your Claude plan limit was reached. Scheduled videos still post; new ones are made after the reset.' }
    : breaker ? { text: `New videos ${clock(plan.next!, tz)}`, why: breaker.message }
    : { text: `Next run ${clock(plan.next!, tz)}`, why: 'The agents run every hour.' };
  const sum = summaries.find((c) => c.id === id);
  const followers = sum?.followers ?? 0;
  const brand = brandOf(channel);
  const base = `/channels/${id}`;
  return (
    // the channel's own colours theme its pages, so it's obvious whose channel this is
    <div style={themeOf(brand)} className="themed">
      <LiveRefresh />
      <ChannelHero
        base={base} name={channel.name} brand={brand} accounts={accounts.filter((a) => a.enabled)}
        streak={streaks(posts, tz)} views7d={sum?.views7d ?? 0} posted={sum?.published ?? 0}
        followers={followers} delta={followers - (sum?.followers7dAgo ?? 0)} statsAt={sum?.statsAt ?? null} tz={tz}
        engine={<EngineUpdated channelId={id} last={changes.of(id)[0] ?? null} tz={tz} />}
        controls={<>
          <FlagSwitch channelId={id} flag="autopilot" value={channel.autopilot} label="Autopilot" />
          <PauseButton channelId={id} paused={channel.status === 'paused'} />
          <span className="hero-run" title={run.why}><Icon name="clock" size={15} />{run.text}</span>
          {issues.length > 0 && <Link href="/#health" className="hero-run" title={issues.map((c) => `${c.area}: ${c.message}`).join('\n')}><Icon name="alert" size={15} />{issues.length} issue{issues.length > 1 ? 's' : ''}</Link>}
        </>}
      />
      <Tabs base={base} />
      <div className="page">{children}</div>
    </div>
  );
}
