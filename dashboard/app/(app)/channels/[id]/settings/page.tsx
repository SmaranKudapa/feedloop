import { getChannel } from '@/lib/data';
import { ChannelForm } from '@/components/channel-form';
import { DeleteChannel, FlagSwitch } from '@/components/client';

export default async function Settings({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const channel = await getChannel(id);
  if (!channel) return null;
  return (
    <div style={{ maxWidth: 760 }} className="stack">
      <section className="panel" aria-labelledby="s-h">
        <h2 id="s-h" style={{ marginBottom: 16 }}>Channel settings</h2>
        <ChannelForm channel={channel} />
      </section>
      <section className="panel" aria-labelledby="q-h">
        <h2 id="q-h" style={{ marginBottom: 8 }}>Quick switches</h2>
        <p className="muted" style={{ marginBottom: 12, fontSize: 14 }}>These apply instantly.</p>
        <div className="row" style={{ gap: 24 }}>
          <FlagSwitch channelId={id} flag="autopilot" value={channel.autopilot} label="Autopilot (agent makes its own videos)" />
          <FlagSwitch channelId={id} flag="require_approval" value={channel.require_approval} label="Hold videos for my OK" />
        </div>
      </section>
      <section className="panel" aria-labelledby="d-h">
        <h2 id="d-h" style={{ marginBottom: 8 }}>Delete channel</h2>
        <p className="muted" style={{ marginBottom: 16, fontSize: 14 }}>Removes it from Feedloop. Videos already posted stay on the platforms.</p>
        <DeleteChannel channelId={id} name={channel.name} />
      </section>
    </div>
  );
}
