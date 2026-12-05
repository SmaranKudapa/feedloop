import Link from 'next/link';
import { getChannel, getFormats, getPosts } from '@/lib/data';
import { DEFAULT_FORMATS, formatLabel } from '@/lib/formats';
import { ago, compact } from '@/lib/format';
import { views } from '@/lib/game';
import { formatsOf, strategyOf } from '@/lib/types';
import { AgentButton } from '@/components/client';

const FEATURE: Record<string, string> = { format: 'Format', twist: 'Twist', stat: 'Stat', competitors: 'Competitors', length: 'Length', hook_question: 'Hook', hook_number: 'Hook number', melody: 'Song', post_hour_utc: 'Posted (UTC)' };

export default async function Strategy({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [channel, posts, formats] = await Promise.all([getChannel(id), getPosts(id, 300), getFormats()]);
  if (!channel) return null;
  const s = strategyOf(channel);
  const enabled = formatsOf(channel) ?? DEFAULT_FORMATS;
  const published = posts.filter((p) => p.status === 'published');
  const top = [...published].sort((a, b) => views(b) - views(a)).slice(0, 5);
  const weights = s ? Object.entries(s.weights).sort((a, b) => b[1] - a[1]) : enabled.map((f) => [f, 1 / enabled.length] as [string, number]);
  const maxLift = s ? Math.max(0.01, ...s.lifts.map((l) => Math.abs(l.lift))) : 1;

  return (
    <div className="stack">
      <section className="panel strat-hero">
        <div>
          <h2>What the strategist learned</h2>
          <p className="muted" style={{ marginTop: 6, maxWidth: '62ch' }}>
            {s ? <>Based on {s.sample} published videos · {s.confidence} confidence · updated {ago(s.updated_at)} ago. Every new idea is written with this playbook, and the format mix below decides what gets made next.</>
              : <>Once 3 videos are published, the strategist scores each one (views adjusted for age, plus likes, comments and shares), works out what the winners have in common, and steers the next videos toward them. It runs daily.</>}
          </p>
        </div>
        <AgentButton channelId={id} type="strategize_now">Run strategist now</AgentButton>
      </section>

      <div className="grid-2">
        <section className="panel" aria-labelledby="mix-h">
          <div className="panel-head"><h2 id="mix-h">Format mix for the next videos</h2></div>
          <ul className="kindbars">
            {weights.map(([f, w]) => (
              <li key={f}><span>{formatLabel(f, formats)}</span><span className="kb"><i style={{ width: `${w * 100}%`, background: 'var(--ball)' }} /></span><span className="num r">{Math.round(w * 100)}%</span></li>
            ))}
          </ul>
          <p className="hint" style={{ marginTop: 12 }}>{s ? 'Leans on what works; at least 10% always goes to something else so it keeps learning.' : 'Even split until there’s data.'} Change which formats are allowed in <Link href={`/channels/${id}/settings`}>Settings</Link>.</p>
        </section>

        <section className="panel" aria-labelledby="top-h">
          <div className="panel-head"><h2 id="top-h">Best videos so far</h2></div>
          {top.length ? <ol className="toplist">{top.map((p, i) => (
            <li key={p.id}><span className={`rank r${i}`}>#{i + 1}</span>{p.thumbnail_url && <img src={p.thumbnail_url} alt="" />}<div style={{ minWidth: 0 }}><div className="ttl">{p.title}</div><div className="faint num" style={{ fontSize: 13 }}>{compact(views(p))} views · {formatLabel(p.spec?.template, formats)}</div></div></li>
          ))}</ol> : <p className="muted">No published videos yet.</p>}
        </section>
      </div>

      {s && <>
        <section className="panel" aria-labelledby="why-h">
          <div className="panel-head"><h2 id="why-h">Why the winners won</h2></div>
          <ul className="insights">{s.playbook.insights.map((x) => <li key={x}>{x}</li>)}</ul>
        </section>
        <div className="grid-2">
          <section className="panel" aria-labelledby="do-h"><div className="panel-head"><h2 id="do-h">Do more of</h2></div><ul className="dolist do">{s.playbook.do.map((x) => <li key={x}>{x}</li>)}</ul></section>
          <section className="panel" aria-labelledby="dont-h"><div className="panel-head"><h2 id="dont-h">Stop doing</h2></div><ul className="dolist dont">{s.playbook.dont.map((x) => <li key={x}>{x}</li>)}</ul></section>
        </div>
        <section className="panel" aria-labelledby="lift-h">
          <div className="panel-head"><h2 id="lift-h">What moves the numbers</h2><span className="muted" style={{ fontSize: 13 }}>Score vs your channel average, adjusted for small samples</span></div>
          <div className="table-scroll"><table>
            <thead><tr><th>Feature</th><th>Value</th><th style={{ width: '38%' }}>Effect</th><th className="r">Videos</th><th className="r">Avg views</th></tr></thead>
            <tbody>{s.lifts.map((l) => (
              <tr key={l.feature + l.value}>
                <td className="muted">{FEATURE[l.feature] ?? l.feature}</td><td>{l.feature === 'format' ? formatLabel(l.value, formats) : l.value}</td>
                <td><span className="lift"><span className="neg">{l.lift < 0 && <i style={{ width: `${(-l.lift / maxLift) * 100}%` }} />}</span><span className="pos">{l.lift > 0 && <i style={{ width: `${(l.lift / maxLift) * 100}%` }} />}</span></span><span className="sr-only">{l.lift > 0 ? 'better' : 'worse'} than average</span></td>
                <td className="r">{l.n}</td><td className="r">{compact(l.avgViews)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        </section>
        <section className="panel" aria-labelledby="next-h">
          <div className="panel-head"><h2 id="next-h">Ideas it wants to try next</h2></div>
          <ul className="insights">{s.playbook.next_ideas.map((x) => <li key={x}>{x}</li>)}</ul>
          <p className="hint" style={{ marginTop: 10 }}>The full report is also saved in your Obsidian vault under Niches/{channel.niche}/Strategy.</p>
        </section>
      </>}
    </div>
  );
}
