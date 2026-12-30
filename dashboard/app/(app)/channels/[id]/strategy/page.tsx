import { getChannel, getChannelFormats, getFormats, getLessons, getPosts, getSeries } from '@/lib/data';
import { SeriesPanel } from '@/components/series-panel';
import { LessonAdd, LessonAllow, LessonRemove, Strictness } from '@/components/client';
import { FormatsPanel, ThemesPanel } from '@/components/formats-panel';
import { formatLabel } from '@/lib/formats';
import { Icon } from '@/components/icons';
import { Empty, Fold, Info } from '@/components/ui';
import { ago, compact } from '@/lib/format';
import { best, reaction, views } from '@/lib/game';
import { type Post, formatFamilyOf, ideasOf, reviewerOn, singleFormatOf, strategyOf } from '@/lib/types';
import { AgentButton } from '@/components/client';

const KIND: Record<string, string> = { simple: 'Simple', advanced: 'Advanced', cartoon: 'No scripting' };
const FEATURE: Record<string, string> = { format: 'Format', twist: 'Twist', stat: 'Stat', competitors: 'Competitors', length: 'Length', hook_question: 'Hook', hook_number: 'Hook number', melody: 'Song', post_time: 'Posted at', post_hour_utc: 'Posted (UTC)', theme: 'Idea theme' };

export default async function Strategy({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [channel, posts, formats, cfs, lessons] = await Promise.all([getChannel(id), getPosts(id), getFormats(), getChannelFormats(id), getLessons(id)]);
  const rules = lessons.filter((l) => (l.kind ?? 'rule') === 'rule');
  const engine = lessons.filter((l) => l.kind === 'engine');
  const allows = lessons.filter((l) => l.kind === 'allow');
  const strict = ((channel?.style as any)?.reviewer?.strictness ?? 'normal') as 'relaxed' | 'normal' | 'strict';
  if (!channel) return null;
  const s = strategyOf(channel);
  const single = singleFormatOf(channel);
  const ideas = ideasOf(channel);
  const sagas = ['math-duel', 'story'].includes(formatFamilyOf(channel)); // channels whose videos come in series
  const series = await getSeries(id);
  const featureName = (k: string) => FEATURE[k] ?? (k.startsWith('tag:') ? ideas.dims.find((d) => `tag:${d.key}` === k)?.label ?? k.slice(4) : k);
  const featureValue = (k: string, v: string) => k === 'format' ? formatLabel(v, formats) : k === 'theme' ? ideas.themes.find((t) => t.id === v)?.label ?? v : k === 'kind' ? KIND[v] ?? v : v;
  const published = posts.filter((p) => p.status === 'published');
  const top = [...published].sort((a, b) => best(b) - best(a)).slice(0, 8);
  const gems = published.filter((p) => p.perf?.potential).sort((a, b) => b.perf!.quality - a.perf!.quality).slice(0, 5);
  const maxLift = s ? Math.max(0.01, ...(s.lifts ?? []).map((l) => Math.abs(l.lift))) : 1;

  const ruleRow = (l: (typeof lessons)[number], text: string, extra?: React.ReactNode) => (
    <li key={l.id}>
      <div><p>{text}</p><p className="faint">{l.format_id ? formatLabel(l.format_id, formats) : 'All formats'}{l.hits > 1 ? `, caught ${l.hits}×` : ''}</p></div>
      <div className="row tight">{extra}<LessonRemove channelId={id} lessonId={l.id} /></div>
    </li>
  );

  return (
    <div className="stack">
      {single ? <ThemesPanel channelId={id} formatLabel={formatLabel(single, formats)} themes={ideas.themes} dims={ideas.dims} /> : <FormatsPanel channelId={id} rows={cfs} />}

      {!!s?.kinds?.length && <section className="panel" aria-labelledby="kind-h">
        <div className="panel-head">
          <h2 id="kind-h">Kinds</h2><Info id="i-kind" title="Kinds">Each kind gets the same number of videos until 4 of each were judged. Then the better ones get more.</Info>
          {s.kinds[0].trial && <span className="faint">Testing</span>}
        </div>
        <ul className="lifts">{s.kinds.map((k) => (
          <li key={k.kind} title={`${k.posted} videos, ${compact(k.avg_views)} average views`}>
            <span className="lift-n"><b>{KIND[k.kind] ?? k.kind}</b> <span className="faint">{k.lift == null ? `${k.judged}/4` : `${k.lift >= 0 ? '+' : '−'}${Math.round(Math.abs(k.lift) * 100)}%`}</span></span>
            <span className="lift" aria-hidden="true"><i className="pos" style={{ width: `${k.share * 50}%` }} /></span>
            <span className="num">{Math.round(k.share * 100)}%</span>
          </li>
        ))}</ul>
      </section>}

      {(series.length > 0 || sagas) && <SeriesPanel rows={series} tz={channel.timezone} />}

      {top.length > 0 && <section aria-labelledby="top-h">
        <div className="panel-head"><h2 id="top-h">Best videos</h2></div>
        <ul className="posters big">{top.map((p, i) => <Poster key={p.id} p={p} i={i} />)}</ul>
      </section>}
      {gems.length > 0 && <section aria-labelledby="gem-h">
        <div className="panel-head"><h2 id="gem-h">High potential</h2><Info id="i-gem" title="High potential">Fewer views than usual, but viewers reacted much better than typical. These ideas get another shot.</Info></div>
        <ul className="posters big">{gems.map((p, i) => <Poster key={p.id} p={p} i={i} gem />)}</ul>
      </section>}

      <section className="panel" aria-labelledby="lift-h">
        <div className="panel-head">
          <h2 id="lift-h">What works</h2><Info id="i-lift" title="What works">Judged by how many viewers didn’t swipe away and how much they watched. Videos YouTube barely showed don’t count.</Info>
          {s?.playbook && <span className="faint num" title={`${s.confidence} confidence, updated ${ago(s.updated_at)} ago`}>{s.sample} videos</span>}
          <AgentButton channelId={id} type="strategize_now">Refresh</AgentButton>
        </div>
        {s?.playbook ? <ul className="lifts">
          {[...(s.lifts ?? [])].sort((a, b) => b.lift - a.lift).map((l) => (
            <li key={l.feature + l.value} title={`Viewer reaction against this channel’s average. ${l.n} videos, ${compact(l.avgViews)} average views`}>
              <span className="lift-n"><b>{featureValue(l.feature, l.value)}</b> <span className="faint">{featureName(l.feature)}</span></span>
              <span className="lift" aria-hidden="true"><i className={l.lift >= 0 ? 'pos' : 'neg'} style={{ width: `${(Math.abs(l.lift) / maxLift) * 50}%` }} /></span>
              <span className={`num ${l.lift >= 0 ? 'up' : 'down'}`}>{l.lift >= 0 ? '+' : '−'}{Math.round(Math.abs(l.lift) * 100)}%</span>
            </li>
          ))}
        </ul> : <Empty icon="strategy">Starts once 3 videos have been shown to viewers.</Empty>}
      </section>

      {s?.playbook && <>
        <Fold title="Do more, do less" icon="strategy">
          <ul className="dolist do">{(s.playbook.do ?? []).map((x) => <li key={x}>{x}</li>)}</ul>
          <ul className="dolist dont">{(s.playbook.dont ?? []).map((x) => <li key={x}>{x}</li>)}</ul>
        </Fold>
        <Fold title="Why the winners won" icon="star"><ul className="insights">{(s.playbook.insights ?? []).map((x) => <li key={x}>{x}</li>)}</ul></Fold>
        <Fold title="Ideas to try next" icon="idea"><ul className="insights">{(s.playbook.next_ideas ?? []).map((x) => <li key={x}>{x}</li>)}</ul></Fold>
      </>}

      <Fold title="Reviewer rules" icon="eye" meta={rules.length || undefined}>
        <div className="row"><Strictness channelId={id} value={strict} />{!reviewerOn(channel) && <span className="tag test">Reviewer is off</span>}</div>
        <LessonAdd channelId={id} />
        {rules.length > 0 && <ul className="lessons">{rules.map((l) => ruleRow(l, l.rule, l.source === 'reviewer' && <LessonAllow channelId={id} lessonId={l.id} />))}</ul>}
        {allows.length > 0 && <><h3>Fine by you</h3><ul className="lessons">{allows.map((l) => ruleRow(l, l.rule.replace(/^Fine by the owner:\s*/i, '')))}</ul></>}
        {engine.length > 0 && <><h3>Drawing problems (need a code fix)</h3><ul className="lessons">{engine.map((l) => ruleRow(l, l.rule))}</ul></>}
      </Fold>
    </div>
  );
}

function Poster({ p, i, gem }: { p: Post; i: number; gem?: boolean }) {
  const url = p.publications?.find((x) => x.url)?.url ?? p.video_url;
  const body = <>
    <span className="poster-pic">{p.thumbnail_url ? <img src={p.thumbnail_url} alt="" loading="lazy" /> : <Icon name="videos" size={30} />}
      {!gem && <span className={`rank r${i}`}>{i + 1}</span>}
      <span className="poster-when num" title={reaction(p)?.title}>{gem && p.perf!.beats != null ? `Beats ${p.perf!.beats}%` : compact(views(p))}</span></span>
    <span className="poster-t">{p.title}</span>
  </>;
  return <li style={{ '--i': i } as React.CSSProperties}>{url ? <a href={url} target="_blank" rel="noreferrer" className="poster">{body}</a> : <span className="poster">{body}</span>}</li>;
}
