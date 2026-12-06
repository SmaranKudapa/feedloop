import { notFound } from 'next/navigation';
import Link from 'next/link';
import { getAccounts, getChannel, getHealth, getPosts, listChannels } from '@/lib/data';
import { streaks } from '@/lib/game';
import { brandOf } from '@/lib/types';
import { FlagSwitch, LiveRefresh, PauseButton } from '@/components/client';
import { PlayerCard } from '@/components/game';
import { Tabs } from '@/components/nav';

export default async function ChannelLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const channel = await getChannel(id);
  if (!channel) notFound();
  const [posts, accounts, summaries, health] = await Promise.all([getPosts(id, 300), getAccounts(id), listChannels(), getHealth()]);
  // system problems that affect this channel: its own checks plus shared ones (worker, Claude plan, keys)
  const issues = health.checks.filter((c) => c.status !== 'ok' && (!c.channel_id || c.channel_id === id));
  const worst = issues.some((c) => c.status === 'error') ? 'error' : 'warn';
  const sum = summaries.find((c) => c.id === id);
  const followers = sum?.followers ?? 0;
  const brand = brandOf(channel);
  // the channel's own colours theme its pages, so it's obvious whose channel this is
  const theme = { '--ball': brand.primary, '--ball-dim': `${brand.primary}26`, '--brand-2': brand.secondary } as React.CSSProperties;
  return (
    <div style={theme} className="themed">
      <LiveRefresh />
      <PlayerCard
        name={channel.name} brand={brand} niche={channel.niche} accounts={accounts.filter((a) => a.enabled)}
        streak={streaks(posts, channel.timezone)} views7d={sum?.views7d ?? 0} posted={posts.filter((p) => p.status === 'published').length}
        followers={followers} delta={followers - (sum?.followers7dAgo ?? 0)}
        controls={<>
          {issues.length > 0 && (
            <Link href="/#health" className={`issues ${worst}`} title={issues.map((c) => `${c.area}: ${c.message}`).join('\n')}>
              <span aria-hidden>●</span> {issues.length} system issue{issues.length > 1 ? 's' : ''}
            </Link>
          )}
          {channel.status === 'paused' && <span className="tag wait">Paused</span>}
          <FlagSwitch channelId={id} flag="autopilot" value={channel.autopilot} label="Autopilot" />
          <PauseButton channelId={id} paused={channel.status === 'paused'} />
        </>}
      />
      <Tabs base={`/channels/${id}`} />
      {children}
    </div>
  );
}
