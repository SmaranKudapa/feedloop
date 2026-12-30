import { getChannel, getChannelFormats, getFormats, getPromptPreview } from '@/lib/data';
import { AGENT_KEYS, AGENT_LABEL, brandOf, formatFamilyOf, inFamily, instructionsOf, singleFormatOf, storyVoiceOf, retiredOf, reviewerOn } from '@/lib/types';
import { VoiceForm } from '@/components/voice-form';
import { InstructionsForm } from '@/components/instructions-form';
import { BrandForm } from '@/components/brand-form';
import { ScheduleForm } from '@/components/schedule-form';
import { ChannelForm } from '@/components/channel-form';
import { DeleteChannel, FlagSwitch, FormatMode, RetireButton, ReviewerSwitch } from '@/components/client';
import { Fold, Info } from '@/components/ui';

export default async function Settings({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [channel, formats, rows, told] = await Promise.all([getChannel(id), getFormats(), getChannelFormats(id), getPromptPreview(id)]);
  if (!channel) return null;
  const family = formatFamilyOf(channel);
  // Solo can only pick this channel's own formats: its non-retired formats of its family (or, before its first
  // run, the built-ins of its family). Never another channel's formats.
  const own = new Set(rows.filter((r) => r.status !== 'retired').map((r) => r.format_id));
  const soloChoices = formats.filter((f) => !(f.tags ?? []).includes('legacy') && inFamily(f, family) && (own.size ? own.has(f.id) : f.family === family && (f.tags ?? []).includes('v1')));
  const instructions = instructionsOf(channel);
  return (
    <div className="stack narrow">
      <section className="panel switches" aria-label="On and off">
        <div><FlagSwitch channelId={id} flag="autopilot" value={channel.autopilot} label="Autopilot" /><Info id="i-auto" title="Autopilot">On: videos are made and posted on schedule by themselves. Off: only videos you ask for get made.</Info></div>
        {formatFamilyOf(channel) === 'ithihasa' ? <div><span>Script reviewer</span><Info id="i-rev" title="Script reviewer">Every script is checked before it is filmed: true to the texts, no continuity errors, nothing missing, easy to follow. Finished films are never turned down.</Info></div> : <div><ReviewerSwitch channelId={id} value={reviewerOn(channel)} /><Info id="i-rev" title="Reviewer">On: an AI checks every video and has bad ones remade. Off: finished videos go straight to the queue, unchecked.</Info></div>}
        <div><FormatMode channelId={id} value={singleFormatOf(channel)} formats={soloChoices.map((f) => ({ id: f.id, label: f.label }))} /><Info id="i-mode" title="Format mode">Mix: several formats, and the Format Lab invents new ones. Solo: every video uses one format, and idea themes are tested instead.</Info></div>
      </section>
      <Fold title="Instructions" icon="rules" meta={instructions.house.length ? `${instructions.house.length} rules` : undefined}><InstructionsForm channelId={id} value={instructions} /></Fold>
      <Fold title="Schedule" icon="clock" meta={`${channel.posts_per_day} a day`}><ScheduleForm channel={channel} /></Fold>
      {family === 'story' && <Fold title="Voices" icon="voice"><VoiceForm channelId={id} value={storyVoiceOf(channel)} /></Fold>}
      <Fold title="Name and niche" icon="hq"><ChannelForm channel={channel} /></Fold>
      <Fold title="Dashboard look" icon="palette"><BrandForm channelId={id} brand={brandOf(channel)} /></Fold>
      {told && <Fold title="What the agents are told" icon="eye">
        <div className="told">
          {[...AGENT_KEYS.map((k) => [AGENT_LABEL[k], told[k]] as const), ['Formats', told.formats] as const].filter(([, t]) => t).map(([label, text]) => (
            <details key={label}><summary>{label}</summary><pre className="dpre">{text}</pre></details>
          ))}
        </div>
      </Fold>}
      <section className="panel switches" aria-label="Retire"><div><RetireButton channelId={id} retired={retiredOf(channel)} /><Info id="i-ret" title="Retire">Puts the channel away on Home. Nothing is made or posted, and its videos, stats and settings stay. You can bring it back any time.</Info></div></section>
      <Fold title="Delete channel" icon="trash"><DeleteChannel channelId={id} name={channel.name} /></Fold>
    </div>
  );
}
