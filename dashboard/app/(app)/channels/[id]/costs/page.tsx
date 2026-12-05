import { getChannel, getCosts, getPosts } from '@/lib/data';
import { CostsView } from '@/components/costs-view';

export default async function ChannelCosts({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [channel, costs, posts] = await Promise.all([getChannel(id), getCosts(id, 30), getPosts(id, 300)]);
  if (!channel) return null;
  return <CostsView costs={costs} posts={posts} tz={channel.timezone} />;
}
