import Link from 'next/link';
import { CostChart } from '@/components/cost-chart';
import { KIND_COLOR, KIND_LABEL } from '@/lib/cost-kinds';
import { byDay, KINDS, perPost, summary } from '@/lib/costs';
import { compact, templateName, usd } from '@/lib/format';
import type { Channel, Cost, Post } from '@/lib/types';

/** Spend for one channel (posts given) or for all channels (channels given). */
export function CostsView({ costs, posts, tz, channels }: { costs: Cost[]; posts: Post[]; tz: string; channels?: Channel[] }) {
  const s = summary(costs, posts, tz);
  const days = byDay(costs, tz, 30);
  const kinds = KINDS.filter((k) => s.byKind[k] > 0);
  const pp = perPost(costs);
  const videos = posts.filter((p) => pp.has(p.id)).sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at)).slice(0, 40);
  const hostingNote = s.hosting
    ? `Includes ${usd(s.hosting, 2)}/month fixed hosting (HOSTING_USD_PER_MONTH).`
    : 'Hosting is $0 on the free setup (GitHub Actions + Vercel Hobby + Supabase Free). On Railway, add $5/month: set HOSTING_USD_PER_MONTH=5 on the dashboard.';

  return (
    <div className="stack">
      <div className="kpis">
        <div className="kpi"><div className="label">Spent, last 30 days</div><div className="value">{usd(s.total, 2)}</div><div className="delta">{usd(s.spentToday, 2)} today</div></div>
        <div className="kpi"><div className="label">Per video</div><div className="value">{usd(s.perVideo)}</div><div className="delta">{usd(s.perVideoDirect)} to make it + share of scouting</div></div>
        <div className="kpi"><div className="label">Per 1,000 views</div><div className="value">{s.views ? usd(s.per1k) : '-'}</div><div className="delta">{compact(s.views)} views on {s.made} videos</div></div>
        <div className="kpi"><div className="label">Projected this month</div><div className="value">{usd(s.monthly, 2)}</div><div className="delta">At the last 30 days’ pace</div></div>
      </div>

      <section className="panel" aria-labelledby="cd-h">
        <div className="panel-head"><h2 id="cd-h">Spend per day</h2><span className="muted" style={{ fontSize: 13 }}>Hover a day for the breakdown</span></div>
        {costs.length ? <CostChart days={days} kinds={kinds.length ? kinds : ['llm']} /> : <p className="muted">No spend recorded yet. Every Claude call, render and upload gets logged here once the worker runs.</p>}
        <p className="hint" style={{ marginTop: 12 }}>{hostingNote}</p>
      </section>

      <div className="grid-2">
        <section className="panel" aria-labelledby="ck-h">
          <div className="panel-head"><h2 id="ck-h">Where it goes</h2></div>
          <ul className="kindbars">
            {KINDS.map((k) => (
              <li key={k}>
                <span className="row" style={{ gap: 8 }}><i className="pdot" style={{ background: KIND_COLOR[k] }} />{KIND_LABEL[k]}</span>
                <span className="kb"><i style={{ width: `${s.total ? (s.byKind[k] / s.total) * 100 : 0}%`, background: KIND_COLOR[k] }} /></span>
                <span className="num r">{usd(s.byKind[k], 2)}</span>
              </li>
            ))}
            <li className="faint" style={{ fontSize: 13 }}><span>Not tied to one video (scout, strategist, analyst)</span><span /><span className="num r">{usd(s.overhead, 2)}</span></li>
          </ul>
        </section>

        {channels ? (
          <section className="panel" aria-labelledby="cc-h">
            <div className="panel-head"><h2 id="cc-h">By channel</h2></div>
            <div className="table-scroll"><table>
              <thead><tr><th>Channel</th><th className="r">Videos</th><th className="r">30 days</th><th className="r">Per video</th><th className="r">Per 1K views</th></tr></thead>
              <tbody>{channels.map((c) => {
                const cs = summary(costs.filter((x) => x.channel_id === c.id), posts.filter((p) => p.channel_id === c.id), tz);
                return <tr key={c.id}><td><Link href={`/channels/${c.id}/costs`}>{c.name}</Link></td><td className="r">{cs.made}</td><td className="r">{usd(cs.total, 2)}</td><td className="r">{usd(cs.perVideo)}</td><td className="r">{cs.views ? usd(cs.per1k) : '-'}</td></tr>;
              })}</tbody>
            </table></div>
          </section>
        ) : (
          <section className="panel" aria-labelledby="cr-h">
            <div className="panel-head"><h2 id="cr-h">Prices used</h2></div>
            <ul className="plain">
              <li>Claude Sonnet 5.5: $2 in / $10 out per million tokens</li>
              <li>Rendering: $0.041 per hour of worker time (Railway-equivalent compute)</li>
              <li>Storage: $0.021 per GB-month</li>
              <li>Voice: off by default ($0)</li>
            </ul>
            <p className="hint">Worker logs real token counts and render seconds; prices live in worker/src/costs.ts.</p>
          </section>
        )}
      </div>

      {!channels && (
        <section className="panel" aria-labelledby="cv-h">
          <div className="panel-head"><h2 id="cv-h">Cost per video</h2></div>
          {videos.length ? <div className="table-scroll"><table>
            <thead><tr><th>Video</th><th>Format</th><th className="r">AI</th><th className="r">Render</th><th className="r">Storage</th><th className="r">Total</th><th className="r">Views</th><th className="r">Per 1K views</th></tr></thead>
            <tbody>{videos.map((p) => {
              const r = pp.get(p.id)!; const v = (p.publications ?? []).reduce((a, x) => a + (x.views ?? 0), 0);
              return <tr key={p.id}><td style={{ minWidth: 220 }}>{p.title ?? p.prompt ?? 'Untitled'}</td><td className="muted">{templateName(p.spec?.template)}</td>
                <td className="r">{usd(r.llm ?? 0)}</td><td className="r">{usd(r.render ?? 0)}</td><td className="r">{usd(r.storage ?? 0)}</td><td className="r"><b>{usd(r.total)}</b></td>
                <td className="r">{v ? compact(v) : '-'}</td><td className="r">{v ? usd((r.total / v) * 1000) : '-'}</td></tr>;
            })}</tbody>
          </table></div> : <p className="muted">No videos made yet.</p>}
        </section>
      )}
    </div>
  );
}
