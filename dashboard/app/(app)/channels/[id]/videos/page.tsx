import { getCosts, getPlanCalibration, getPosts } from '@/lib/data';
import { capacityOf, pctOf, videoWeights } from '@/lib/plan';
import { views } from '@/lib/game';
import { VideoCard } from '@/components/game';

export default async function Videos({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sort?: string }> }) {
  const { id } = await params;
  const { sort } = await searchParams;
  const [posts, costs, cal] = await Promise.all([getPosts(id, 300), getCosts(id, 3650), getPlanCalibration()]);
  const cap = capacityOf(cal);
  const { byVideo, tokens } = videoWeights(costs);
  const published = posts.filter((p) => p.status === 'published');
  const rankOf = new Map([...published].sort((a, b) => views(b) - views(a)).map((p, i) => [p.id, i]));
  const list = sort === 'top' ? [...published].sort((a, b) => views(b) - views(a)) : [...published].sort((a, b) => +new Date(b.published_at!) - +new Date(a.published_at!));
  return (
    <section aria-labelledby="v-h">
      <div className="panel-head">
        <h2 id="v-h">{published.length} video{published.length === 1 ? '' : 's'} posted</h2>
        <nav className="seg" aria-label="Sort videos">
          <a href="?" className={sort !== 'top' ? 'on' : ''} aria-current={sort !== 'top' ? 'true' : undefined}>Newest</a>
          <a href="?sort=top" className={sort === 'top' ? 'on' : ''} aria-current={sort === 'top' ? 'true' : undefined}>Most viewed</a>
        </nav>
      </div>
      {list.length ? (
        <div className="vgrid">{list.map((p) => <VideoCard key={p.id} p={p} plan={byVideo.has(p.id) ? pctOf(byVideo.get(p.id)!, cap) : null} tokens={tokens.get(p.id)} rank={rankOf.get(p.id)} />)}</div>
      ) : <div className="panel empty"><h2>No videos yet</h2><p>Once the first video posts, it shows up here with links to every platform it went to.</p></div>}
    </section>
  );
}
