import Link from 'next/link';
import { getPosts } from '@/lib/data';
import { best, views } from '@/lib/game';
import { VideoCard } from '@/components/game';
import { Empty } from '@/components/ui';

export default async function Videos({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sort?: string }> }) {
  const { id } = await params;
  const { sort } = await searchParams;
  const posts = await getPosts(id);
  const published = posts.filter((p) => p.status === 'published');
  const byBest = [...published].sort((a, b) => best(b) - best(a));
  const rankOf = new Map(byBest.map((p, i) => [p.id, i]));
  const list = sort === 'best' ? byBest : sort === 'top' ? [...published].sort((a, b) => views(b) - views(a))
    : sort === 'potential' ? published.filter((p) => p.perf?.potential).sort((a, b) => (b.perf!.quality - a.perf!.quality))
    : [...published].sort((a, b) => +new Date(b.published_at!) - +new Date(a.published_at!));
  const gems = published.filter((p) => p.perf?.potential).length;
  if (!published.length) return <Empty icon="videos">No videos posted yet.</Empty>;
  return (
    <section aria-label={`${published.length} videos posted`}>
      <nav className="filters" aria-label="Sort videos">
        {([[undefined, 'Newest'], ['best', 'Best'], ['top', 'Most viewed'], ...(gems ? [['potential', `Potential ${gems}`]] : [])] as [string | undefined, string][]).map(([k, label]) => (
          <Link key={label} href={k ? `?sort=${k}` : '?'} scroll={false} className={sort === k ? 'on' : ''} aria-current={sort === k ? 'true' : undefined} title={k === 'best' ? 'How viewers reacted, not how many there were' : undefined}>{label}</Link>
        ))}
      </nav>
      <div className="vgrid">{list.map((p) => <VideoCard key={p.id} p={p} rank={rankOf.get(p.id)} />)}</div>
    </section>
  );
}
