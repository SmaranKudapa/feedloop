import { getChannel, getChannelFormats, getFormats } from '@/lib/data';
import { brandOf, FORMAT_FAMILIES, formatFamilyOf, inFamily, singleFormatOf } from '@/lib/types';
import { BrandForm } from '@/components/brand-form';
import { ScheduleForm } from '@/components/schedule-form';
import { ChannelForm } from '@/components/channel-form';
import { DeleteChannel, FlagSwitch, FormatFamily, FormatMode } from '@/components/client';

export default async function Settings({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [channel, formats, rows] = await Promise.all([getChannel(id), getFormats(), getChannelFormats(id)]);
  if (!channel) return null;
  const family = formatFamilyOf(channel);
  // Solo can only pick this channel's own formats: its non-retired formats of its family (or, before its first
  // run, the built-ins of its family). Never another channel's formats.
  const own = new Set(rows.filter((r) => r.status !== 'retired').map((r) => r.format_id));
  const soloChoices = formats.filter((f) => !(f.tags ?? []).includes('legacy') && inFamily(f, family) && (own.size ? own.has(f.id) : f.family === family && (f.tags ?? []).includes('v1')));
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
      <section className="panel" aria-labelledby="fm-h">
        <h2 id="ff-h" style={{ marginBottom: 8 }}>Format family</h2>
        <p className="muted" style={{ marginBottom: 12, fontSize: 14, maxWidth: '75ch' }}>Which kind of videos this channel makes. It only uses (and invents) formats of its family.</p>
        <FormatFamily channelId={id} value={family} families={FORMAT_FAMILIES} />
        <h2 id="fm-h" style={{ margin: '20px 0 8px' }}>Format mode</h2>
        <p className="muted" style={{ marginBottom: 12, fontSize: 14, maxWidth: '75ch' }}>Mix: several formats, and the Format Lab invents new ones. Solo: every video uses one format. The Format Lab then turns off, and the strategist tests idea themes instead (for example which stories or match-ups do best). You can see them on the Strategy tab.</p>
        <FormatMode channelId={id} value={singleFormatOf(channel)} formats={soloChoices.map((f) => ({ id: f.id, label: f.label }))} />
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
