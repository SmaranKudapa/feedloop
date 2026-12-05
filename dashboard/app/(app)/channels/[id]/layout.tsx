import { notFound } from 'next/navigation';
import { getAccounts, getChannel, getPosts, listChannels } from '@/lib/data';
import { levelFor, streaks, xpFor } from '@/lib/game';
import { brandOf } from '@/lib/types';
import { FlagSwitch, LiveRefresh, PauseButton } from '@/components/client';
import { PlayerCard } from '@/components/game';
import { Tabs } from '@/components/nav';

export default async function ChannelLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const channel = await getChannel(id);
  if (!channel) notFound();
  const [posts, accounts, summaries] = await Promise.all([getPosts(id, 300), getAccounts(id), listChannels()]);
  const sum = summaries.find((c) => c.id === id);
  const followers = sum?.followers ?? 0;
  const brand = brandOf(channel);
  const needsOk = posts.filter((p) => p.status === 'awaiting_approval').length;
  // the channel's own colours theme its pages, so it's obvious whose channel this is
  const theme = { '--ball': brand.primary, '--ball-dim': `${brand.primary}26`, '--brand-2': brand.secondary } as React.CSSProperties;
  return (
    <div style={theme} className="themed">
      <LiveRefresh />
      <PlayerCard
        name={channel.name} brand={brand} niche={channel.niche} accounts={accounts.filter((a) => a.enabled)}
        lvl={levelFor(xpFor(posts, followers))} streak={streaks(posts, channel.timezone)}
        followers={followers} delta={followers - (sum?.followers7dAgo ?? 0)}
        controls={<>
          {channel.status === 'paused' && <span className="tag wait">Paused</span>}
          <FlagSwitch channelId={id} flag="autopilot" value={channel.autopilot} label="Autopilot" />
          <PauseButton channelId={id} paused={channel.status === 'paused'} />
        </>}
      />
      <Tabs base={`/channels/${id}`} needsOk={needsOk} />
      {children}
    </div>
  );
}
