import Link from 'next/link';
import { getActivity, getChannel, getPosts, getRuns } from '@/lib/data';
import { getAgentSchedule } from '@/lib/agent-schedule';
import { RunLog } from '@/components/run-log';
import { AgentParty } from '@/components/game';
import { ScheduleForm } from '@/components/schedule-form';
import { ago, templateName, when } from '@/lib/format';
import type { AgentName, Post, PostStatus } from '@/lib/types';
import { singleFormatOf } from '@/lib/types';
import { AgentButton, ComposeNext, RunNowButton } from '@/components/client';

const STATIONS: { name: string; agent: string; agentKey: AgentName | null; statuses: PostStatus[] }[] = [
  { name: 'Queued', agent: 'Planner', agentKey: 'planner', statuses: ['queued'] },
  { name: 'Ideating', agent: 'Ideator', agentKey: 'ideator', statuses: ['ideating'] },
  { name: 'Rendering', agent: 'Renderer', agentKey: 'renderer', statuses: ['rendering'] },
  { name: 'Scheduled', agent: 'Scheduler', agentKey: null, statuses: ['scheduled'] },
  { name: 'Posting', agent: 'Publisher', agentKey: 'publisher', statuses: ['publishing'] },
];

function Chip({ p, tz, base }: { p: Post; tz: string; base: string }) {
  const title = p.title ?? (p.origin === 'user' ? `“${p.prompt}”` : 'Agent pick, idea pending');
  const meta = p.status === 'scheduled' ? when(p.scheduled_for, tz) : p.spec?.template ? templateName(p.spec.template) : p.origin === 'user' ? 'Your brief' : `added ${ago(p.created_at)} ago`;
  return (
    <Link href={`${base}/queue#${p.id}`} className={`chip ${p.origin === 'user' ? 'mine' : ''}`}>
      <span className="ttl">{title}</span>
      <span className="meta">{meta}</span>
    </Link>
  );
}

export default async function Live({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [channel, posts, { runs }, detailed] = await Promise.all([getChannel(id), getPosts(id, 300), getActivity(id), getRuns(id, { limit: 25 })]);
  if (!channel) return null;
  const next = await getAgentSchedule(channel);
  const base = `/channels/${id}`;
  const running = new Set(runs.filter((r) => r.status === 'running').map((r) => r.agent));

  return (
    <div className="grid-live">
      <div className="stack">
        <section className="panel" aria-labelledby="sched-h">
          <div className="panel-head"><h2 id="sched-h">Posting schedule</h2><span className="muted" style={{ fontSize: 13 }}>Applies to the next videos</span></div>
          <ScheduleForm channel={channel} />
        </section>
        <section className="panel" aria-labelledby="compose-h">
          <h2 id="compose-h" className="sr-only">Direct the next video</h2>
          <ComposeNext channelId={id} />
        </section>

        <section className="panel" aria-labelledby="pipe-h">
          <div className="panel-head">
            <h2 id="pipe-h">Pipeline</h2>
            <span className="muted" style={{ fontSize: 13 }}>
              {channel.status === 'paused' ? 'Agents paused' : channel.autopilot ? `Autopilot keeps ${channel.posts_per_day} a day coming` : 'Manual: only your briefs get made'}
            </span>
          </div>
          <div className="stations">
            {STATIONS.map((s) => {
              const here = posts.filter((p) => s.statuses.includes(p.status));
              const busy = (s.agentKey && running.has(s.agentKey)) || (here.length > 0 && ['ideating', 'rendering', 'publishing'].includes(s.statuses[0]));
              return (
                <div key={s.name} className={`station ${busy ? 'busy' : ''} ${s.statuses[0] === 'awaiting_approval' && here.length ? 'hold' : ''}`}>
                  <div className="node" aria-hidden="true">{here.length ? <span className="num" style={{ fontSize: 12, fontWeight: 700 }}>{here.length}</span> : null}</div>
                  <div className="name">{s.name}</div>
                  <div className="agent">{busy ? `${s.agent} working…` : s.agent}</div>
                  {here.length ? (
                    <div className="balls">{here.slice(0, 3).map((p) => <Chip key={p.id} p={p} tz={channel.timezone} base={base} />)}
                      {here.length > 3 && <Link href={`${base}/queue`} className="meta muted" style={{ fontSize: 12 }}>+{here.length - 3} more</Link>}
                    </div>
                  ) : <div className="none">Empty</div>}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <div className="stack">
        <AgentParty runs={runs} next={next} tz={channel.timezone}>
          <div className="row">
            <RunNowButton />
            <AgentButton channelId={id} type="scout_now">Scout now</AgentButton>
            <AgentButton channelId={id} type="strategize_now">Run strategist</AgentButton>
            <AgentButton channelId={id} type="invent_format">{singleFormatOf(channel) ? 'Suggest an idea theme' : 'Invent a format'}</AgentButton>
            <AgentButton channelId={id} type="analyze_now">Pull stats</AgentButton>
          </div>
        </AgentParty>
        <section className="panel" aria-labelledby="log-h">
          <div className="panel-head"><h2 id="log-h">Activity log</h2><span className="muted" style={{ fontSize: 13 }}>Open a row for every step</span></div>
          <RunLog runs={detailed} compact channelId={id} tz={channel.timezone} />
        </section>
      </div>
    </div>
  );
}
