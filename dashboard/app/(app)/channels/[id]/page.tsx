import Link from 'next/link';
import { getActivity, getChannel, getPosts } from '@/lib/data';
import { ago, templateName, when } from '@/lib/format';
import type { AgentName, Post, PostStatus } from '@/lib/types';
import { AgentButton, ComposeNext } from '@/components/client';

const STATIONS: { name: string; agent: string; agentKey: AgentName | null; statuses: PostStatus[] }[] = [
  { name: 'Queued', agent: 'Planner', agentKey: 'planner', statuses: ['queued'] },
  { name: 'Ideating', agent: 'Ideator', agentKey: 'ideator', statuses: ['ideating'] },
  { name: 'Rendering', agent: 'Renderer', agentKey: 'renderer', statuses: ['rendering'] },
  { name: 'Your OK', agent: 'You', agentKey: null, statuses: ['awaiting_approval'] },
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
  const [channel, posts, { runs, events }] = await Promise.all([getChannel(id), getPosts(id), getActivity(id)]);
  if (!channel) return null;
  const base = `/channels/${id}`;
  const running = new Set(runs.filter((r) => r.status === 'running').map((r) => r.agent));
  const lastScout = runs.find((r) => r.agent === 'scout');

  return (
    <div className="grid-live">
      <div className="stack">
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

      <aside className="panel" aria-labelledby="feed-h">
        <div className="panel-head">
          <h2 id="feed-h">Agent activity</h2>
          <div className="row">
            <AgentButton channelId={id} type="scout_now">Scout now</AgentButton>
            <AgentButton channelId={id} type="analyze_now">Pull stats</AgentButton>
          </div>
        </div>
        <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>Last trend scan: {lastScout ? `${ago(lastScout.started_at)} ago` : 'not yet'}</p>
        {events.length ? (
          <ol className="feed">
            {events.map((e) => (
              <li key={e.id}>
                <time className="mono" dateTime={e.created_at}>{ago(e.created_at)}</time>
                <span className={e.level === 'error' ? 'err' : e.level === 'warn' ? 'warn' : ''}>
                  <span className="who">{e.agent}</span>{e.message}
                </span>
              </li>
            ))}
          </ol>
        ) : <p className="muted">Nothing yet. Once the worker is running, every step the agents take shows up here.</p>}
      </aside>
    </div>
  );
}
