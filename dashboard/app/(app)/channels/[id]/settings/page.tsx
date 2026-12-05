import { getChannel, getFormats } from '@/lib/data';
import { DEFAULT_FORMATS } from '@/lib/formats';
import { brandOf, formatsOf } from '@/lib/types';
import { BrandForm, FormatsForm } from '@/components/brand-form';
import { ChannelForm } from '@/components/channel-form';
import { DeleteChannel, FlagSwitch } from '@/components/client';

export default async function Settings({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [channel, formats] = await Promise.all([getChannel(id), getFormats()]);
  if (!channel) return null;
  return (
    <div style={{ maxWidth: 900 }} className="stack">
      <section className="panel" aria-labelledby="b-h">
        <h2 id="b-h" style={{ marginBottom: 4 }}>Brand kit</h2>
        <p className="muted" style={{ marginBottom: 16, fontSize: 14 }}>What makes every video recognisably yours: the intro sting, the host who reacts, and the catchphrase on the end card.</p>
        <BrandForm channelId={id} brand={brandOf(channel)} />
      </section>
      <section className="panel" aria-labelledby="f-h">
        <h2 id="f-h" style={{ marginBottom: 4 }}>Video formats</h2>
        <p className="muted" style={{ marginBottom: 16, fontSize: 14 }}>The strategist splits each day’s videos between the formats you allow here, leaning toward what performs. New formats added to the worker appear here automatically.</p>
        <FormatsForm channelId={id} formats={formats} enabled={formatsOf(channel) ?? DEFAULT_FORMATS} />
      </section>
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
