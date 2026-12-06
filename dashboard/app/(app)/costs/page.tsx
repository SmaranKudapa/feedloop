import { allPosts, getCosts, getPlanUsage, listChannels } from '@/lib/data';
import { CostsView } from '@/components/costs-view';

export default async function AllCosts() {
  const [costs, posts, channels, usage] = await Promise.all([getCosts(null, 30), allPosts(), listChannels(), getPlanUsage()]);
  return (
    <>
      <div className="chead"><div><h1>Usage</h1><p className="muted" style={{ marginTop: 6 }}>How much of your Claude plan and free tiers Feedloop is using, across every channel.</p></div></div>
      <CostsView costs={costs} posts={posts} tz={channels[0]?.timezone ?? 'America/Los_Angeles'} channels={channels} usage={usage} />
    </>
  );
}
