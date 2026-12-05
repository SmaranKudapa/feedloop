import { allPosts, getCosts, listChannels } from '@/lib/data';
import { CostsView } from '@/components/costs-view';

export default async function AllCosts() {
  const [costs, posts, channels] = await Promise.all([getCosts(null, 30), allPosts(), listChannels()]);
  return (
    <>
      <div className="chead"><div><h1>Costs</h1><p className="muted" style={{ marginTop: 6 }}>Every channel, last 30 days. Open a channel’s Costs tab for per-video detail.</p></div></div>
      <CostsView costs={costs} posts={posts} tz={channels[0]?.timezone ?? 'America/Los_Angeles'} channels={channels} />
    </>
  );
}
