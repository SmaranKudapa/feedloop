import { getCosts, getPlanCalibration, getPosts } from '@/lib/data';
import { capacityOf, pctOf, videoWeights } from '@/lib/plan';
import { best, views } from '@/lib/game';
import { VideoCard } from '@/components/game';

export default async function Videos({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sort?: string }> }) {
  const { id } = await params;
  const { sort } = await searchParams;
  const [posts, costs, cal] = await Promise.all([getPosts(id, 300), getCosts(id, 3650), getPlanCalibration()]);
  const cap = capacityOf(cal);
  const { byVideo, tokens } = videoWeights(costs);
  const published = posts.filter((p) => p.status === 'published');
  const byBest = [...published].sort((a, b) => best(b) - best(a));
  const rankOf = new Map(byBest.map((p, i) => [p.id, i]));
  const list = sort === 'best' ? byBest : sort === 'top' ? [...published].sort((a, b) => views(b) - views(a))
    : sort === 'potential' ? published.filter((p) => p.perf?.potential).sort((a, b) => (b.perf!.quality - a.perf!.quality))
    : [...published].sort((a, b) => +new Date(b.published_at!) - +new Date(a.published_at!));
  const gems = published.filter((p) => p.perf?.potential).length;
  return (
    <section aria-labelledby="v-h">
      <div className="panel-head">
        <h2 id="v-h">{published.length} video{published.length === 1 ? '' : 's'} posted</h2>
        <nav className="seg" aria-label="Sort videos">
          {([[undefined, 'Newest'], ['best', 'Best'], ['top', 'Most viewed'], ...(gems ? [['potential', `High potential (${gems})`]] : [])] as [string | undefined, string][]).map(([k, label]) => (
            <a key={label} href={k ? `?sort=${k}` : '?'} className={sort === k ? 'on' : ''} aria-current={sort === k ? 'true' : undefined} title={k === 'best' ? 'Views plus how viewers reacted (watch %, shares, subs, likes per view)' : undefined}>{label}</a>
          ))}
        </nav>
      </div>
      {list.length ? (
        <div className="vgrid">{list.map((p) => <VideoCard key={p.id} p={p} plan={byVideo.has(p.id) ? pctOf(byVideo.get(p.id)!, cap) : null} tokens={tokens.get(p.id)} rank={rankOf.get(p.id)} />)}</div>
      ) : <div className="panel empty"><h2>No videos yet</h2><p>Once the first video posts, it shows up here with links to every platform it went to.</p></div>}
    </section>
  );
}
