import { getChannel } from '@/lib/data';
import { brandOf } from '@/lib/types';
import { BrandForm } from '@/components/brand-form';
import { ScheduleForm } from '@/components/schedule-form';
import { ChannelForm } from '@/components/channel-form';
import { DeleteChannel, FlagSwitch } from '@/components/client';

export default async function Settings({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const channel = await getChannel(id);
  if (!channel) return null;
  return (
    <div style={{ maxWidth: 900 }} className="stack">
      <section className="panel" aria-labelledby="sc-h">
        <h2 id="sc-h" style={{ marginBottom: 12 }}>Posting schedule</h2>
        <ScheduleForm channel={channel} />
      </section>
      <section className="panel" aria-labelledby="b-h">
        <h2 id="b-h" style={{ marginBottom: 4 }}>Channel signature</h2>
        <p className="muted" style={{ marginBottom: 16, fontSize: 14 }}>No logos or slogans on screen. What makes a video yours is the host who reacts in the corner and the jingle at the start.</p>
        <BrandForm channelId={id} brand={brandOf(channel)} />
      </section>
      <section className="panel" aria-labelledby="s-h">
        <h2 id="s-h" style={{ marginBottom: 16 }}>Channel settings</h2>
        <ChannelForm channel={channel} />
      </section>
      <section className="panel" aria-labelledby="q-h">
        <h2 id="q-h" style={{ marginBottom: 8 }}>Autopilot</h2>
        <p className="muted" style={{ marginBottom: 12, fontSize: 14 }}>On: the agents make and post videos on the schedule above with no approval step. Off: only videos you ask for get made.</p>
        <FlagSwitch channelId={id} flag="autopilot" value={channel.autopilot} label="Autopilot" />
      </section>
      <section className="panel" aria-labelledby="d-h">
        <h2 id="d-h" style={{ marginBottom: 8 }}>Delete channel</h2>
        <p className="muted" style={{ marginBottom: 16, fontSize: 14 }}>Removes it from Feedloop. Videos already posted stay on the platforms.</p>
        <DeleteChannel channelId={id} name={channel.name} />
      </section>
    </div>
  );
}
