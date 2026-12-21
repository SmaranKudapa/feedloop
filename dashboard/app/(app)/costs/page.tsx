import { allPosts, getCosts, getPlanCalibration, getPlanUsage, listChannels } from '@/lib/data';
import { getTimezone } from '@/lib/settings';
import { CostsView } from '@/components/costs-view';

export default async function AllCosts() {
  const [costs, posts, channels, usage, tz, cal] = await Promise.all([getCosts(null, 30), allPosts(), listChannels(), getPlanUsage(), getTimezone(), getPlanCalibration()]);
  return (
    <div className="page stack">
      <h1>Usage</h1>
      <CostsView costs={costs} posts={posts} tz={tz} channels={channels} usage={usage} cal={cal} />
    </div>
  );
}
