import { getChannel, getPosts } from '@/lib/data';
import { compact, templateName, when } from '@/lib/format';
import { formatFamilyOf, PLATFORM_LABEL, type Post } from '@/lib/types';
import { PLATFORM_COLOR, StatusTag } from '@/components/bits';
import { EditComic, PostButtons, UseIteration } from '@/components/client';
import { Icon } from '@/components/icons';
import { Empty, Fold } from '@/components/ui';

/** Videos that can be changed shot by shot after they are made (worker/src/toon, worker/src/news/edits.ts), and what the panel says for them. */
const EDITABLE: Record<string, { example?: string; promise?: string }> = { toon: {}, news: { example: 'Make him angrier at the desk', promise: 'Everything you didn’t mention stays the same.' } };

function PostRow({ p, tz, words }: { p: Post; tz: string; words?: { example?: string; promise?: string } }) {
  const editable = !!words, changing = editable && !!p.video_url && ['queued', 'ideating', 'rendering'].includes(p.status);
  const tries = [...(p.iterations ?? [])].sort((a, b) => a.attempt - b.attempt);
  const pubs = p.publications ?? [];
  const more = p.idea?.why_viral || p.review || tries.length > 0 || (p.title && p.prompt);
  return (
    <li id={p.id} className={`qrow ${p.status}`}>
      {p.thumbnail_url
        ? <a className="qpic" href={p.video_url ?? p.thumbnail_url} target="_blank" rel="noreferrer" aria-label={`Watch ${p.title ?? 'video'}`}><img src={p.thumbnail_url} alt="" loading="lazy" />{p.video_url && <Icon name="play" size={22} fill />}</a>
        : <div className="qpic" aria-hidden="true"><Icon name={p.status === 'rendering' ? 'render' : 'idea'} size={24} /></div>}
      <div className="qmain">
        <div className="qtags">
          {p.status === 'scheduled' ? <span className="tag live"><Icon name="clock" size={13} />{when(p.scheduled_for, tz)}</span> : changing ? <span className="tag test">Changing</span> : <StatusTag status={p.status} />}
          {p.origin === 'user' && <span className="tag you">Yours</span>}
          {p.series && <span className="tag test">{p.series.title} {p.episode ?? '?'}{p.series.total_episodes ? `/${p.series.total_episodes}` : ''}</span>}
        </div>
        <h3>{p.title ?? p.prompt ?? 'Idea pending'}</h3>
        <p className="qsub">{p.spec?.template && <span>{templateName(p.spec.template)}</span>}
          {pubs.map((x) => (
            <span key={x.id}><i className="pdot" style={{ background: PLATFORM_COLOR[x.platform] }} />
              {x.status === 'failed' ? <span className="down">{PLATFORM_LABEL[x.platform]} failed</span> : x.url ? <a href={x.url} target="_blank" rel="noreferrer" aria-label={`${compact(x.views)} views on ${PLATFORM_LABEL[x.platform]}`}>{compact(x.views)}</a> : compact(x.views)}
            </span>
          ))}
        </p>
        {p.error && <p className="qerr">{p.error}</p>}
      </div>
      <PostButtons postId={p.id} status={p.status} hasVideo={!!p.video_url} editable={['katha_film', 'ithihasa_short', 'ithihasa_episode'].includes(p.spec?.template ?? '')} />
      {editable && !!p.title && !!p.video_url && !['published', 'publishing', 'ideating'].includes(p.status) && <EditComic postId={p.id} title={p.title} caption={(p.caption ?? '').replace(/\n?Voices are AI generated\.\s*$/, '')} noticed={changing ? [] : p.review?.minor ?? []} {...words} />}
      {more && (
        <details className="iters">
          <summary>{p.review && <span className="tag live">{Math.round(p.review.score)}/10</span>}{tries.length ? `${tries.length} ${tries.some((t) => t.issues.length) ? 'rejected' : 'earlier'} version${tries.length > 1 ? 's' : ''}` : 'Details'}<Icon name="chevron" size={16} /></summary>
          <div className="iters-body">
            {p.title && p.prompt && <p><b>Brief</b> {p.prompt}</p>}
            {p.idea?.why_viral && <p><b>Why</b> {p.idea.why_viral}</p>}
            {p.review && <p><b>Review</b> {p.review.summary}</p>}
            {tries.length > 0 && <ul>
              {tries.map((it) => (
                <li key={it.id}>
                  {it.thumbnail_url
                    ? <a href={it.video_url ?? it.thumbnail_url} target="_blank" rel="noreferrer" aria-label={`Watch version ${it.attempt}`}><img src={it.thumbnail_url} alt="" loading="lazy" /></a>
                    : <div className="ithumb" />}
                  <div>
                    <div className="row"><b>Version {it.attempt}</b>{it.score != null && <span className="tag bad">{Math.round(it.score)}/10</span>}{it.video_url && p.status !== 'published' && p.status !== 'publishing' && <UseIteration postId={p.id} iterationId={it.id} />}</div>
                    <ul className="iproblems">{it.issues.map((x, i) => <li key={i} className={x.severity}>{x.problem}</li>)}</ul>
                  </div>
                </li>
              ))}
            </ul>}
          </div>
        </details>
      )}
    </li>
  );
}

export default async function Queue({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [channel, all] = await Promise.all([getChannel(id), getPosts(id)]);
  if (!channel) return null;
  const posts = all.slice(0, 100), words = EDITABLE[formatFamilyOf(channel)];
  const order = ['awaiting_approval', 'failed', 'publishing', 'rendering', 'ideating', 'scheduled', 'queued'];
  const upcoming = posts.filter((p) => order.includes(p.status)).sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || +new Date(a.scheduled_for ?? 0) - +new Date(b.scheduled_for ?? 0));
  const done = posts.filter((p) => p.status === 'published' || p.status === 'rejected');
  return (
    <div className="stack">
      <h2 className="sr-only">Up next</h2>
      {upcoming.length ? <ul className="qlist">{upcoming.map((p) => <PostRow key={p.id} p={p} tz={channel.timezone} words={words} />)}</ul>
        : <Empty icon="queue">Nothing queued. Turn on Autopilot or make a video on HQ.</Empty>}
      {done.length > 0 && <Fold title="Posted" icon="check" meta={done.length}><ul className="qlist">{done.map((p) => <PostRow key={p.id} p={p} tz={channel.timezone} words={words} />)}</ul></Fold>}
    </div>
  );
}
