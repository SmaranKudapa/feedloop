import { getChannel, getChannelFormats, getFormats, getPromptPreview } from '@/lib/data';
import { AGENT_KEYS, AGENT_LABEL, brandOf, formatFamilyOf, inFamily, instructionsOf, singleFormatOf, storyVoiceOf, reviewerOn } from '@/lib/types';
import { VoiceForm } from '@/components/voice-form';
import { InstructionsForm } from '@/components/instructions-form';
import { BrandForm } from '@/components/brand-form';
import { ScheduleForm } from '@/components/schedule-form';
import { ChannelForm } from '@/components/channel-form';
import { DeleteChannel, FlagSwitch, FormatMode, ReviewerSwitch } from '@/components/client';

export default async function Settings({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [channel, formats, rows, told] = await Promise.all([getChannel(id), getFormats(), getChannelFormats(id), getPromptPreview(id)]);
  if (!channel) return null;
  const family = formatFamilyOf(channel);
  // Solo can only pick this channel's own formats: its non-retired formats of its family (or, before its first
  // run, the built-ins of its family). Never another channel's formats.
  const own = new Set(rows.filter((r) => r.status !== 'retired').map((r) => r.format_id));
  const soloChoices = formats.filter((f) => !(f.tags ?? []).includes('legacy') && inFamily(f, family) && (own.size ? own.has(f.id) : f.family === family && (f.tags ?? []).includes('v1')));
  return (
    <div style={{ maxWidth: 900 }} className="stack">
      <section className="panel" aria-labelledby="ci-h">
        <h2 id="ci-h" style={{ marginBottom: 4 }}>Channel instructions</h2>
        <p className="muted" style={{ marginBottom: 16, fontSize: 14, maxWidth: '75ch' }}>What makes this channel this channel: how much text, mascot or not, tone, what to avoid. Rules here apply to this channel only. Other channels never see them.</p>
        <InstructionsForm channelId={id} value={instructionsOf(channel)} />
      </section>
      <section className="panel" aria-labelledby="told-h">
        <h2 id="told-h" style={{ marginBottom: 4 }}>What the agents are told</h2>
        <p className="muted" style={{ marginBottom: 12, fontSize: 14, maxWidth: '75ch' }}>The rules each agent gets for this channel, in priority order. Each agent also gets its own data (lessons, past videos, numbers). Updated every worker run{told?.at ? `, last ${new Date(told.at).toLocaleString('en-US', { timeZone: channel.timezone })}` : ''}.</p>
        {told ? (
          <div className="stack" style={{ gap: 8 }}>
            {[...AGENT_KEYS.map((k) => [AGENT_LABEL[k], told[k]] as const), ['Formats (plan + by design)', told.formats] as const].filter(([, t]) => t).map(([label, text]) => (
              <details key={label}><summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: 14 }}>{label}</summary><pre className="mono" style={{ whiteSpace: 'pre-wrap', fontSize: 12.5, marginTop: 8, maxHeight: 420, overflow: 'auto' }}>{text}</pre></details>
            ))}
          </div>
        ) : <p className="faint" style={{ fontSize: 13 }}>Shows up after the next worker run.</p>}
      </section>
      {family === 'story' && (
        <section className="panel" aria-labelledby="v-h">
          <h2 id="v-h" style={{ marginBottom: 4 }}>Voices</h2>
          <p className="muted" style={{ marginBottom: 16, fontSize: 14, maxWidth: '75ch' }}>Who narrates this channel’s stories. Play a sample, pick one, save. Videos already made keep their voice.</p>
          <VoiceForm channelId={id} value={storyVoiceOf(channel)} />
        </section>
      )}
      <section className="panel" aria-labelledby="sc-h">
        <h2 id="sc-h" style={{ marginBottom: 12 }}>Posting schedule</h2>
        <ScheduleForm channel={channel} />
      </section>
      <section className="panel" aria-labelledby="b-h">
        <h2 id="b-h" style={{ marginBottom: 4 }}>Dashboard look</h2>
        <p className="muted" style={{ marginBottom: 16, fontSize: 14 }}>This channel’s colours and mascot on the dashboard. The videos don’t use them; what goes on screen is set by Channel instructions.</p>
        <BrandForm channelId={id} brand={brandOf(channel)} />
      </section>
      <section className="panel" aria-labelledby="s-h">
        <h2 id="s-h" style={{ marginBottom: 16 }}>Channel settings</h2>
        <ChannelForm channel={channel} />
      </section>
      <section className="panel" aria-labelledby="fm-h">
        <h2 id="fm-h" style={{ marginBottom: 8 }}>Format mode</h2>
        <p className="muted" style={{ marginBottom: 12, fontSize: 14, maxWidth: '75ch' }}>Mix: several formats, and the Format Lab invents new ones. Solo: every video uses one format. The Format Lab then turns off, and the strategist tests idea themes instead (for example which stories or match-ups do best). You can see them on the Strategy tab. The kind of videos (and so what the Format Lab invents) is picked automatically from the channel's niche and formats.</p>
        <FormatMode channelId={id} value={singleFormatOf(channel)} formats={soloChoices.map((f) => ({ id: f.id, label: f.label }))} />
      </section>
      <section className="panel" aria-labelledby="q-h">
        <h2 id="q-h" style={{ marginBottom: 8 }}>Autopilot</h2>
        <p className="muted" style={{ marginBottom: 12, fontSize: 14 }}>On: the agents make and post videos on the schedule above with no approval step. Off: only videos you ask for get made.</p>
        <FlagSwitch channelId={id} flag="autopilot" value={channel.autopilot} label="Autopilot" />
      </section>
      <section className="panel" aria-labelledby="r-h">
        <h2 id="r-h" style={{ marginBottom: 8 }}>Reviewer</h2>
        <p className="muted" style={{ marginBottom: 12, fontSize: 14, maxWidth: '75ch' }}>On: an AI reviewer watches every video before it’s queued, rejects ones with problems and has them remade (how picky it is: Strategy tab). Off: finished videos go straight to the queue without being checked, and no new lessons are learned.</p>
        <ReviewerSwitch channelId={id} value={reviewerOn(channel)} />
      </section>
      <section className="panel" aria-labelledby="d-h">
        <h2 id="d-h" style={{ marginBottom: 8 }}>Delete channel</h2>
        <p className="muted" style={{ marginBottom: 16, fontSize: 14 }}>Removes it from Feedloop. Videos already posted stay on the platforms.</p>
        <DeleteChannel channelId={id} name={channel.name} />
      </section>
    </div>
  );
}
