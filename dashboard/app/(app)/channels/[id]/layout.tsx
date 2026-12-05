import { notFound } from 'next/navigation';
import { getChannel, getPosts } from '@/lib/data';
import { FlagSwitch, LiveRefresh, PauseButton } from '@/components/client';
import { Tabs } from '@/components/nav';

export default async function ChannelLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const channel = await getChannel(id);
  if (!channel) notFound();
  const posts = await getPosts(id, 100);
  const needsOk = posts.filter((p) => p.status === 'awaiting_approval').length;
  return (
    <>
      <LiveRefresh />
      <div className="chead">
        <div>
          <div className="row" style={{ gap: 10 }}>
            <h1>{channel.name}</h1>
            {channel.status === 'paused' && <span className="tag wait">Paused</span>}
          </div>
          <p className="twist"><strong style={{ color: 'var(--chalk)', fontWeight: 600 }}>{channel.niche}.</strong> {channel.twist ?? 'No twist set yet. The agent will invent one; you can change it in Settings.'}</p>
        </div>
        <div className="controls">
          <FlagSwitch channelId={id} flag="autopilot" value={channel.autopilot} label="Autopilot" />
          <PauseButton channelId={id} paused={channel.status === 'paused'} />
        </div>
      </div>
      <Tabs base={`/channels/${id}`} needsOk={needsOk} />
      {children}
    </>
  );
}
