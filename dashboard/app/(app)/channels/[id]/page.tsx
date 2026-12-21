import Link from 'next/link';
import { getChannel, getLastRuns, getPosts, getRuns } from '@/lib/data';
import { getAgentSchedule } from '@/lib/agent-schedule';
import { RunLog } from '@/components/run-log';
import { Crew } from '@/components/game';
import { Icon, type IconName } from '@/components/icons';
import { ScheduleForm } from '@/components/schedule-form';
import { ago, templateName, when } from '@/lib/format';
import type { AgentName, Post, PostStatus } from '@/lib/types';
import { singleFormatOf } from '@/lib/types';
import { AgentButton, ComposeNext, RunNowButton } from '@/components/client';

const STATIONS: { name: string; icon: IconName; agentKey: AgentName | null; statuses: PostStatus[] }[] = [
  { name: 'Queue', icon: 'queue', agentKey: 'planner', statuses: ['queued'] },
  { name: 'Idea', icon: 'idea', agentKey: 'ideator', statuses: ['ideating'] },
  { name: 'Render', icon: 'render', agentKey: 'renderer', statuses: ['rendering'] },
  { name: 'Ready', icon: 'clock', agentKey: null, statuses: ['awaiting_approval', 'scheduled'] },
  { name: 'Post', icon: 'send', agentKey: 'publisher', statuses: ['publishing'] },
];
const titleOf = (p: Post) => p.title ?? (p.origin === 'user' ? p.prompt ?? 'Your brief' : 'Idea pending');

/** The production line: every video being made is a marble on the track, parked at the step it has reached. */
function Track({ posts, running, base }: { posts: Post[]; running: Set<AgentName>; base: string }) {
  const stops = STATIONS.map((s) => {
    const here = posts.filter((p) => s.statuses.includes(p.status));
    return { ...s, here, busy: (s.agentKey != null && running.has(s.agentKey)) || (here.length > 0 && ['ideating', 'rendering', 'publishing'].includes(s.statuses[0])) };
  });
  return (
    <section className="line" aria-labelledby="pipe-h">
      <h2 id="pipe-h" className="sr-only">Pipeline</h2>
      <div className={`rail ${stops.some((s) => s.busy) ? 'moving' : ''}`} aria-hidden="true"><i /></div>
      <ol>
        {stops.map((s) => (
          <li key={s.name} className={`${s.busy ? 'busy' : ''} ${s.here.length ? 'has' : ''}`}>
            <span className="stop"><Icon name={s.icon} size={22} /></span>
            <b>{s.name}</b>
            <span className="marbles">
              {s.here.slice(0, 3).map((p, i) => (
                <Link key={p.id} href={`${base}/queue#${p.id}`} className="marble" title={titleOf(p)} aria-label={`${s.name}: ${titleOf(p)}`} style={{ '--i': i } as React.CSSProperties}>
                  {p.thumbnail_url ? <img src={p.thumbnail_url} alt="" /> : <Icon name={p.origin === 'user' ? 'star' : 'idea'} size={14} />}
                </Link>
              ))}
              {s.here.length > 3 && <Link href={`${base}/queue`} className="marble more num" aria-label={`${s.here.length - 3} more`} style={{ '--i': 3 } as React.CSSProperties}>+{s.here.length - 3}</Link>}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default async function Live({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [channel, posts, runs, detailed, next] = await Promise.all([getChannel(id), getPosts(id), getLastRuns(id), getRuns(id, { limit: 8 }), getChannel(id).then((c) => c ? getAgentSchedule(c) : undefined)]);
  if (!channel) return null;
  const base = `/channels/${id}`;
  const running = new Set(runs.filter((r) => r.status === 'running').map((r) => r.agent));
  const upNext = posts.filter((p) => p.status === 'scheduled').sort((a, b) => +new Date(a.scheduled_for ?? 8e15) - +new Date(b.scheduled_for ?? 8e15));
  const send = (type: 'scout_now' | 'strategize_now' | 'invent_format' | 'analyze_now', label: string) => <AgentButton channelId={id} type={type}>{label}</AgentButton>;

  return (
    <div className="stack">
      <Track posts={posts} running={running} base={base} />

      {upNext.length > 0 && (
        <section aria-labelledby="next-h">
          <div className="panel-head"><h2 id="next-h">Up next</h2><Link href={`${base}/queue`} className="btn ghost sm">Queue</Link></div>
          <ul className="posters">
            {upNext.map((p, i) => (
              <li key={p.id} style={{ '--i': i } as React.CSSProperties}>
                <Link href={`${base}/queue#${p.id}`} className={i === 0 ? 'poster first' : 'poster'}>
                  <span className="poster-pic">{p.thumbnail_url ? <img src={p.thumbnail_url} alt="" loading="lazy" /> : <Icon name="videos" size={30} />}<span className="poster-when num">{i === 0 && p.scheduled_for ? ago(p.scheduled_for) : when(p.scheduled_for, channel.timezone)}</span></span>
                  <span className="poster-t">{p.title ?? templateName(p.spec?.template)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="cols">
        <div className="stack">
          <section className="panel" aria-label="Make a video"><ComposeNext channelId={id} /></section>
          <section className="panel" aria-labelledby="sched-h">
            <div className="panel-head"><h2 id="sched-h">Schedule</h2></div>
            <ScheduleForm channel={channel} />
          </section>
        </div>
        <Crew runs={runs} next={next} tz={channel.timezone} actions={{
          scout: send('scout_now', 'Scout now'), strategist: send('strategize_now', 'Run now'), analyst: send('analyze_now', 'Pull stats now'),
          inventor: send('invent_format', singleFormatOf(channel) ? 'Suggest a theme' : 'Invent a format'),
        }}><RunNowButton /></Crew>
      </div>

      <section className="panel" aria-labelledby="log-h">
        <div className="panel-head"><h2 id="log-h">Latest</h2><Link href={`${base}/activity`} className="btn ghost sm">All activity</Link></div>
        <RunLog runs={detailed} tz={channel.timezone} />
      </section>
    </div>
  );
}
