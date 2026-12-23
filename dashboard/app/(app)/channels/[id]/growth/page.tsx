import { getChannel, getMetrics, getPosts, getRestart } from '@/lib/data';
import { compact, full } from '@/lib/format';
import { views } from '@/lib/game';
import { PLATFORM_LABEL, PLATFORMS, type Metric, type Platform, type Post } from '@/lib/types';
import { PLATFORM_COLOR } from '@/components/bits';
import { Delta } from '@/components/game';
import { GrowthChart } from '@/components/growth-chart';
import { RestartPanel } from '@/components/restart-panel';
import { Empty, Roll } from '@/components/ui';

function latest(ms: Metric[], p: Platform, before = Infinity) {
  return ms.filter((m) => m.platform === p && new Date(m.captured_at).getTime() <= before).at(-1)?.followers ?? null;
}

function Bars({ rows, max }: { rows: { p: Post; v: number }[]; max: number }) {
  return (
    <ol className="vbars">
      {rows.map(({ p, v }) => {
        const url = p.publications?.find((x) => x.url)?.url;
        return (
          <li key={p.id}>
            <span className="vb-t">{url ? <a href={url} target="_blank" rel="noreferrer">{p.title}</a> : p.title}</span>
            <b className="num">{compact(v)}</b>
            <span className="kb"><i style={{ width: `${(v / max) * 100}%` }} /></span>
          </li>
        );
      })}
    </ol>
  );
}

export default async function Growth({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [metrics, all, restart] = await Promise.all([getMetrics(id), getPosts(id), getChannel(id).then((c) => c && getRestart(c))]);
  const posts = all.slice(0, 100);
  const sorted = [...metrics].sort((a, b) => +new Date(a.captured_at) - +new Date(b.captured_at));
  const weekAgo = Date.now() - 7 * 86400_000;
  const plats = PLATFORMS.filter((p) => sorted.some((m) => m.platform === p));
  const ranked = posts.filter((p) => p.status === 'published').map((p) => {
    const v = views(p);
    return { p, v };
  }).sort((a, b) => b.v - a.v);
  const total = ranked.reduce((s, r) => s + r.v, 0);
  const max = Math.max(1, ranked[0]?.v ?? 1);

  return (
    <div className="stack">
      <div className="facts">
        {plats.map((p) => {
          const now = latest(sorted, p) ?? 0;
          return <div key={p}><span><i className="pdot" style={{ background: PLATFORM_COLOR[p] }} />{PLATFORM_LABEL[p].split(' ')[0]}</span><b><Roll value={full(now)} /></b><span>followers <Delta n={now - (latest(sorted, p, weekAgo) ?? 0)} /></span></div>;
        })}
        <div><span>All videos</span><b><Roll value={compact(total)} /></b><span>views, {compact(ranked.length ? total / ranked.length : 0)} avg</span></div>
      </div>
      <section className="panel" aria-labelledby="g-h">
        <div className="panel-head"><h2 id="g-h">Followers</h2></div>
        <GrowthChart metrics={sorted} />
      </section>
      {restart && <RestartPanel r={restart} />}
      <section className="panel" aria-labelledby="top-h">
        <div className="panel-head"><h2 id="top-h">Top videos</h2></div>
        {ranked.length ? <Bars rows={ranked.slice(0, 8)} max={max} /> : <Empty icon="videos">No videos posted yet.</Empty>}
        {ranked.length > 8 && <details className="morerows"><summary>{ranked.length - 8} more</summary><Bars rows={ranked.slice(8)} max={max} /></details>}
      </section>
    </div>
  );
}
