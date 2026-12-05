import { getMetrics, getPosts } from '@/lib/data';
import { compact, full, templateName } from '@/lib/format';
import { PLATFORM_LABEL, PLATFORMS, type Metric, type Platform } from '@/lib/types';
import { PLATFORM_COLOR } from '@/components/bits';
import { GrowthChart } from '@/components/growth-chart';

function latest(ms: Metric[], p: Platform, before = Infinity) {
  return ms.filter((m) => m.platform === p && new Date(m.captured_at).getTime() <= before).at(-1)?.followers ?? null;
}

export default async function Growth({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [metrics, posts] = await Promise.all([getMetrics(id), getPosts(id, 100)]);
  const sorted = [...metrics].sort((a, b) => +new Date(a.captured_at) - +new Date(b.captured_at));
  const weekAgo = Date.now() - 7 * 86400_000;
  const plats = PLATFORMS.filter((p) => sorted.some((m) => m.platform === p));
  const published = posts.filter((p) => p.status === 'published');
  const ranked = published.map((p) => {
    const pubs = p.publications ?? [];
    const views = pubs.reduce((s, x) => s + (x.views ?? 0), 0);
    const eng = pubs.reduce((s, x) => s + x.likes + x.comments + x.shares, 0);
    return { p, views, rate: views ? eng / views : 0 };
  }).sort((a, b) => b.views - a.views);
  const total = ranked.reduce((s, r) => s + r.views, 0);

  return (
    <div className="stack">
      <div className="kpis">
        {plats.map((p) => {
          const now = latest(sorted, p) ?? 0;
          const then = latest(sorted, p, weekAgo) ?? 0;
          const d = now - then;
          return (
            <div className="kpi" key={p}>
              <div className="label"><i className="pdot" style={{ background: PLATFORM_COLOR[p] }} />{PLATFORM_LABEL[p]} followers</div>
              <div className="value">{full(now)}</div>
              <div className="delta"><span className={d >= 0 ? 'up' : 'down'}>{d >= 0 ? '+' : ''}{full(d)}</span> vs 7 days ago</div>
            </div>
          );
        })}
        <div className="kpi">
          <div className="label">Views across all posts</div>
          <div className="value">{compact(total)}</div>
          <div className="delta">{published.length} videos · avg {compact(published.length ? total / published.length : 0)} each</div>
        </div>
      </div>

      <section className="panel" aria-labelledby="g-h">
        <div className="panel-head"><h2 id="g-h">Followers over time</h2></div>
        <GrowthChart metrics={sorted} />
      </section>

      <section className="panel" aria-labelledby="top-h">
        <div className="panel-head"><h2 id="top-h">What’s working</h2><span className="muted" style={{ fontSize: 13 }}>The ideator reads this list and doubles down on the winners</span></div>
        {ranked.length ? (
          <div className="table-scroll">
            <table>
              <thead><tr><th>Video</th><th>Template</th><th className="r">Predicted</th><th className="r">Views</th><th className="r">Engagement</th></tr></thead>
              <tbody>
                {ranked.map(({ p, views, rate }) => (
                  <tr key={p.id}>
                    <td style={{ minWidth: 220 }}>{p.title}</td>
                    <td className="muted">{templateName(p.spec?.template)}</td>
                    <td className="r">{p.predicted_score != null ? Math.round(p.predicted_score) : '-'}</td>
                    <td className="r">{full(views)}</td>
                    <td className="r">{(rate * 100).toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="muted">No published videos yet.</p>}
      </section>
    </div>
  );
}
