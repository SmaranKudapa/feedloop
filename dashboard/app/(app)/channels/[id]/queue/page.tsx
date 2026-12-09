import { getChannel, getCosts, getPlanCalibration, getPosts } from '@/lib/data';
import { capacityOf, pctOf, usageLabel, videoWeights } from '@/lib/plan';
import { compact, templateName, when } from '@/lib/format';
import { PLATFORM_LABEL, type Post } from '@/lib/types';
import { PLATFORM_COLOR, StatusTag } from '@/components/bits';
import { PostButtons, UseIteration } from '@/components/client';

function PostRow({ p, tz, plan, tokens }: { p: Post; tz: string; plan?: number | null; tokens?: number }) {
  const views = (p.publications ?? []).reduce((s, x) => s + (x.views ?? 0), 0);
  return (
    <li id={p.id} className="post">
      {p.thumbnail_url
        ? <a href={p.video_url ?? p.thumbnail_url} target="_blank" rel="noreferrer" aria-label={`Watch ${p.title ?? 'video'}`}><img className="thumb" src={p.thumbnail_url} alt="" /></a>
        : <div className="thumb" aria-hidden="true">{p.status === 'rendering' ? 'Rendering' : 'No video yet'}</div>}
      <div style={{ minWidth: 0 }}>
        <div className="row" style={{ gap: 8 }}>
          <StatusTag status={p.status} />
          {p.origin === 'user' && <span className="tag you">Your brief</span>}
          {p.series && <span className="tag test" title="Part of a series: episodes post in order">{p.series.title} · part {p.episode ?? '?'}{p.series.total_episodes ? ` of ${p.series.total_episodes}` : ''}</span>}
          {p.spec?.template && <span className="muted" style={{ fontSize: 13 }}>{templateName(p.spec.template)}</span>}
          {p.predicted_score != null && <span className="muted num" style={{ fontSize: 13 }}>· predicted {Math.round(p.predicted_score)}/100</span>}
          {tokens != null && <span className="muted num" style={{ fontSize: 13 }} title="Claude used to make this video, revisions included (plan % is an estimate)">· {usageLabel(plan ?? null, tokens)}</span>}
        </div>
        <h3 style={{ marginTop: 6 }}>{p.title ?? (p.origin === 'user' ? 'Waiting for the ideator' : 'Agent pick, idea pending')}</h3>
        {p.origin === 'user' && p.prompt && <p className="why">Brief: “{p.prompt}”</p>}
        {p.idea?.why_viral && <p className="why">Why: {p.idea.why_viral}</p>}
        {p.error && <p className="why" style={{ color: 'var(--spark)' }}>{p.error}</p>}
        {p.review && <p className="why"><span className="tag live" style={{ marginRight: 6 }}>Reviewed {Math.round(p.review.score)}/10</span>{p.review.summary}</p>}
        <div className="pubs">
          {p.status === 'scheduled' && <span>Posts {when(p.scheduled_for, tz)}</span>}
          {p.status === 'published' && <span className="num">{compact(views)} views total</span>}
          {(p.publications ?? []).map((x) => (
            <span key={x.id} className="row" style={{ gap: 6 }}>
              <i className="pdot" style={{ background: PLATFORM_COLOR[x.platform] }} />
              {x.url ? <a href={x.url} target="_blank" rel="noreferrer">{PLATFORM_LABEL[x.platform]}</a> : PLATFORM_LABEL[x.platform]}
              {x.status === 'failed' ? <span style={{ color: 'var(--spark)' }}>failed</span> : <span className="muted num">{compact(x.views)}</span>}
            </span>
          ))}
        </div>
      </div>
      <PostButtons postId={p.id} status={p.status} hasVideo={!!p.video_url} />
      {(p.iterations?.length ?? 0) > 0 && (
        <details className="iters">
          <summary>{p.iterations!.length} rejected iteration{p.iterations!.length > 1 ? 's' : ''}{p.status === 'failed' ? '' : ' before this one'}</summary>
          <ul>
            {[...p.iterations!].sort((a, b) => a.attempt - b.attempt).map((it) => (
              <li key={it.id}>
                {it.thumbnail_url
                  ? <a href={it.video_url ?? it.thumbnail_url} target="_blank" rel="noreferrer" aria-label={`Watch iteration ${it.attempt}`}><img src={it.thumbnail_url} alt="" /></a>
                  : <div className="ithumb" />}
                <div>
                  <div className="row" style={{ gap: 8 }}><b>Iteration {it.attempt}</b>{it.score != null && <span className="tag bad">{Math.round(it.score)}/10</span>}{it.video_url && <a href={it.video_url} target="_blank" rel="noreferrer" style={{ fontSize: 12.5 }}>Watch</a>}{it.video_url && p.status !== 'published' && p.status !== 'publishing' && <UseIteration postId={p.id} iterationId={it.id} />}</div>
                  <ul className="iproblems">{it.issues.map((x, i) => <li key={i} className={x.severity}>{x.problem}</li>)}</ul>
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

export default async function Queue({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [channel, posts, costs, cal] = await Promise.all([getChannel(id), getPosts(id, 100), getCosts(id, 60), getPlanCalibration()]);
  if (!channel) return null;
  const cap = capacityOf(cal);
  const { byVideo, tokens } = videoWeights(costs);
  const planOf = (p: Post) => (byVideo.has(p.id) ? pctOf(byVideo.get(p.id)!, cap) : null);
  const order = ['awaiting_approval', 'failed', 'rendering', 'ideating', 'queued', 'scheduled', 'publishing'];
  const upcoming = posts.filter((p) => order.includes(p.status)).sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
  const done = posts.filter((p) => p.status === 'published' || p.status === 'rejected');
  return (
    <div className="stack">
      <section className="panel" aria-labelledby="up-h">
        <div className="panel-head">
          <h2 id="up-h">Up next</h2>
          <span className="muted" style={{ fontSize: 13 }}>Videos post automatically at their slot</span>
        </div>
        {upcoming.length ? <ul className="list">{upcoming.map((p) => <PostRow key={p.id} p={p} tz={channel.timezone} plan={planOf(p)} tokens={tokens.get(p.id)} />)}</ul>
          : <p className="muted">Nothing in the pipeline. Turn on Autopilot or write a brief on the Live tab.</p>}
      </section>
      <section className="panel" aria-labelledby="done-h">
        <div className="panel-head"><h2 id="done-h">Posted</h2></div>
        {done.length ? <ul className="list">{done.map((p) => <PostRow key={p.id} p={p} tz={channel.timezone} plan={planOf(p)} tokens={tokens.get(p.id)} />)}</ul>
          : <p className="muted">Your published videos and their numbers will show here.</p>}
      </section>
    </div>
  );
}
