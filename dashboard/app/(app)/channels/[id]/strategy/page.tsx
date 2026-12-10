import Link from 'next/link';
import { getChannel, getChannelFormats, getFormats, getLessons, getPosts, getRoster, getSeries, getStoryAssets, getStoryCharacters } from '@/lib/data';
import { SeriesPanel } from '@/components/series-panel';
import { RosterPanel } from '@/components/roster-panel';
import { CharactersPanel } from '@/components/characters-panel';
import { LessonAdd, LessonAllow, LessonRemove, Strictness } from '@/components/client';
import { FormatsPanel } from '@/components/formats-panel';
import { formatLabel } from '@/lib/formats';
import { ThemesPanel } from '@/components/themes-panel';
import { ago, compact } from '@/lib/format';
import { best, reaction, views } from '@/lib/game';
import { formatFamilyOf, ideasOf, singleFormatOf, strategyOf } from '@/lib/types';
import { AgentButton } from '@/components/client';

const FEATURE: Record<string, string> = { format: 'Format', twist: 'Twist', stat: 'Stat', competitors: 'Competitors', length: 'Length', hook_question: 'Hook', hook_number: 'Hook number', melody: 'Song', post_time: 'Posted at', post_hour_utc: 'Posted (UTC)', theme: 'Idea theme' };

export default async function Strategy({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [channel, posts, formats, cfs, lessons] = await Promise.all([getChannel(id), getPosts(id, 300), getFormats(), getChannelFormats(id), getLessons(id)]);
  const rules = lessons.filter((l) => (l.kind ?? 'rule') === 'rule');
  const engine = lessons.filter((l) => l.kind === 'engine');
  const allows = lessons.filter((l) => l.kind === 'allow');
  const strict = ((channel?.style as any)?.reviewer?.strictness ?? 'normal') as 'relaxed' | 'normal' | 'strict';
  if (!channel) return null;
  const s = strategyOf(channel);
  const single = singleFormatOf(channel);
  const ideas = ideasOf(channel);
  const roster = formatFamilyOf(channel) === 'math-duel' ? await getRoster(id) : null;
  const story = formatFamilyOf(channel) === 'story' ? await Promise.all([getStoryCharacters(id), getStoryAssets(id)]) : null;
  const series = await getSeries(id);
  const featureName = (k: string) => FEATURE[k] ?? (k.startsWith('tag:') ? ideas.dims.find((d) => `tag:${d.key}` === k)?.label ?? k.slice(4) : k);
  const featureValue = (k: string, v: string) => k === 'format' ? formatLabel(v, formats) : k === 'theme' ? ideas.themes.find((t) => t.id === v)?.label ?? v : v;
  const published = posts.filter((p) => p.status === 'published');
  const top = [...published].sort((a, b) => best(b) - best(a)).slice(0, 5);
  const gems = published.filter((p) => p.perf?.potential).sort((a, b) => b.perf!.quality - a.perf!.quality).slice(0, 5);
  const maxLift = s ? Math.max(0.01, ...(s.lifts ?? []).map((l) => Math.abs(l.lift))) : 1;

  return (
    <div className="stack">
      <section className="panel strat-hero">
        <div>
          <h2>What the strategist learned</h2>
          <p className="muted" style={{ marginTop: 6, maxWidth: '62ch' }}>
            {s?.playbook ? <>Based on {s.sample} published videos · {s.confidence} confidence · updated {ago(s.updated_at)} ago. Every new idea is written with this playbook, and the {single ? 'idea themes' : 'format list'} below decide{single ? '' : 's'} what gets made next.</>
              : <>Once 3 videos are published, the strategist scores each one on views (adjusted for age) and on how viewers reacted: watch %, shares, subs gained and likes per view, compared with the channel's typical video. Then it works out what the winners have in common and steers the next videos toward them. It runs daily, and adjusts the format list from day one.</>}
          </p>
        </div>
        <AgentButton channelId={id} type="strategize_now">Run strategist now</AgentButton>
      </section>

      {single ? <ThemesPanel channelId={id} formatLabel={formatLabel(single, formats)} themes={ideas.themes} dims={ideas.dims} /> : <FormatsPanel channelId={id} rows={cfs} />}

      {(series.length > 0 || roster || story) && <SeriesPanel rows={series} tz={channel.timezone} />}

      {roster && <RosterPanel rows={roster} />}

      {story && <CharactersPanel rows={story[0]} assets={story[1]} />}

      <section className="panel" aria-labelledby="les-h">
        <div className="panel-head"><h2 id="les-h">Lessons learned</h2><span className="muted" style={{ fontSize: 13 }}>Every idea and every review must follow these · also saved in your vault</span></div>
        <p className="muted" style={{ fontSize: 13.5, marginBottom: 12, maxWidth: '75ch' }}>The Reviewer watches each video before it’s queued. When it rejects one, it writes the problem down as a rule here. The ideator, the strategist and the Format Lab all follow these rules, so the same mistake isn’t made again. Your own rules go in Channel instructions (Settings) and always win; adding one below puts it there.</p>
        <div className="row" style={{ gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13.5, fontWeight: 600 }}>Reviewer strictness</span>
          <Strictness channelId={id} value={strict} />
          <span className="faint" style={{ fontSize: 12.5 }}>{strict === 'relaxed' ? 'Passes any clear video; only real confusion is rejected.' : strict === 'strict' ? 'High bar: anything unpolished is rejected.' : 'Rejects what would make viewers scroll away.'}</span>
        </div>
        {rules.length ? (
          <ul className="lessons">
            {rules.map((l) => (
              <li key={l.id}>
                <div>
                  <p>{l.rule}</p>
                  <p className="faint" style={{ fontSize: 12.5, marginTop: 2 }}>
                    {l.source === 'owner' ? 'Your rule' : 'Learned by the reviewer'} · {l.format_id ? formatLabel(l.format_id, formats) : 'all formats'} · caught {l.hits}×{l.example ? ` · e.g. ${l.example}` : ''}
                  </p>
                </div>
                <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                  {l.source === 'reviewer' && <LessonAllow channelId={id} lessonId={l.id} />}
                  <LessonRemove channelId={id} lessonId={l.id} />
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="muted">No lessons yet.</p>}
        <LessonAdd channelId={id} />
        {allows.length > 0 && (
          <div style={{ marginTop: 20 }}>
            <h3 style={{ fontSize: 15, marginBottom: 4 }}>Fine by you</h3>
            <p className="muted" style={{ fontSize: 13, marginBottom: 10, maxWidth: '75ch' }}>Things you said aren’t a problem. The reviewer won’t reject a video for these.</p>
            <ul className="lessons">
              {allows.map((l) => (
                <li key={l.id}>
                  <div><p>{l.rule.replace(/^Fine by the owner:\s*/i, '')}</p><p className="faint" style={{ fontSize: 12.5, marginTop: 2 }}>{l.format_id ? formatLabel(l.format_id, formats) : 'all formats'}</p></div>
                  <LessonRemove channelId={id} lessonId={l.id} />
                </li>
              ))}
            </ul>
          </div>
        )}
        {engine.length > 0 && (
          <div style={{ marginTop: 20 }}>
            <h3 style={{ fontSize: 15, marginBottom: 4 }}>Renderer problems</h3>
            <p className="muted" style={{ fontSize: 13, marginBottom: 10, maxWidth: '75ch' }}>Problems in how a format is drawn. A better plan can’t fix these, so they need a code change. A format that keeps hitting them is paused automatically.</p>
            <ul className="lessons">
              {engine.map((l) => (
                <li key={l.id}>
                  <div>
                    <p>{l.rule}</p>
                    <p className="faint" style={{ fontSize: 12.5, marginTop: 2 }}>{l.format_id ? formatLabel(l.format_id, formats) : 'all formats'} · seen {l.hits}×</p>
                  </div>
                  <LessonRemove channelId={id} lessonId={l.id} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <div>
        <section className="panel" aria-labelledby="top-h">
          <div className="panel-head"><h2 id="top-h">Best videos so far</h2></div>
          {top.length ? <ol className="toplist">{top.map((p, i) => (
            <li key={p.id}><span className={`rank r${i}`}>#{i + 1}</span>{p.thumbnail_url && <img src={p.thumbnail_url} alt="" />}<div style={{ minWidth: 0 }}><div className="ttl">{p.title}</div><div className="faint num" style={{ fontSize: 13 }}>{compact(views(p))} views{reaction(p) ? ` · ${reaction(p)!.text}` : ''} · {formatLabel(p.spec?.template, formats)}</div></div></li>
          ))}</ol> : <p className="muted">No published videos yet.</p>}
          <p className="faint" style={{ fontSize: 13, marginTop: 8 }}>Ranked on views and viewer reaction together, so a video people loved can beat a bigger one.</p>
        </section>
        {gems.length > 0 && <section className="panel" aria-labelledby="gem-h" style={{ marginTop: 16 }}>
          <div className="panel-head"><h2 id="gem-h">High potential</h2></div>
          <p className="muted" style={{ fontSize: 13.5 }}>Fewer views than usual, but viewers reacted much better than typical. The strategist treats these ideas as worth another shot.</p>
          <ol className="toplist">{gems.map((p) => (
            <li key={p.id}>{p.thumbnail_url && <img src={p.thumbnail_url} alt="" />}<div style={{ minWidth: 0 }}><div className="ttl">{p.title}</div><div className="faint num" style={{ fontSize: 13 }} title={reaction(p)?.title}>{compact(views(p))} views · <span className="up">{(2 ** p.perf!.quality).toFixed(1)}x typical reaction</span>{reaction(p) ? ` · ${reaction(p)!.text}` : ''}</div></div></li>
          ))}</ol>
        </section>}
      </div>

      {s?.playbook && <>
        <section className="panel" aria-labelledby="why-h">
          <div className="panel-head"><h2 id="why-h">Why the winners won</h2></div>
          <ul className="insights">{(s.playbook.insights ?? []).map((x) => <li key={x}>{x}</li>)}</ul>
        </section>
        <div className="grid-2">
          <section className="panel" aria-labelledby="do-h"><div className="panel-head"><h2 id="do-h">Do more of</h2></div><ul className="dolist do">{(s.playbook.do ?? []).map((x) => <li key={x}>{x}</li>)}</ul></section>
          <section className="panel" aria-labelledby="dont-h"><div className="panel-head"><h2 id="dont-h">Stop doing</h2></div><ul className="dolist dont">{(s.playbook.dont ?? []).map((x) => <li key={x}>{x}</li>)}</ul></section>
        </div>
        <section className="panel" aria-labelledby="lift-h">
          <div className="panel-head"><h2 id="lift-h">What moves the numbers</h2><span className="muted" style={{ fontSize: 13 }}>Score vs your channel average, adjusted for small samples</span></div>
          <div className="table-scroll"><table>
            <thead><tr><th>Feature</th><th>Value</th><th style={{ width: '38%' }}>Effect</th><th className="r">Videos</th><th className="r">Avg views</th></tr></thead>
            <tbody>{(s.lifts ?? []).map((l) => (
              <tr key={l.feature + l.value}>
                <td className="muted">{featureName(l.feature)}</td><td>{featureValue(l.feature, l.value)}</td>
                <td><span className="lift"><span className="neg">{l.lift < 0 && <i style={{ width: `${(-l.lift / maxLift) * 100}%` }} />}</span><span className="pos">{l.lift > 0 && <i style={{ width: `${(l.lift / maxLift) * 100}%` }} />}</span></span><span className="sr-only">{l.lift > 0 ? 'better' : 'worse'} than average</span></td>
                <td className="r">{l.n}</td><td className="r">{compact(l.avgViews)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        </section>
        <section className="panel" aria-labelledby="next-h">
          <div className="panel-head"><h2 id="next-h">Ideas it wants to try next</h2></div>
          <ul className="insights">{(s.playbook.next_ideas ?? []).map((x) => <li key={x}>{x}</li>)}</ul>
          <p className="hint" style={{ marginTop: 10 }}>The full report is also saved in your Obsidian vault under Channels/{String((channel.style as any)?.vault_folder || channel.name)}/Strategy.</p>
        </section>
      </>}
    </div>
  );
}
