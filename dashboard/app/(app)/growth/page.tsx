import { getAllMetrics, listChannels } from '@/lib/data';
import { growthOf } from '@/lib/growth';
import { getTimezone } from '@/lib/settings';
import { brandOf, retiredOf } from '@/lib/types';
import { ChannelAvatar } from '@/components/avatars';
import { GrowthBoard } from '@/components/growth-board';

/** Every channel's growth in one place. A channel's own Growth tab has its platforms and top videos. */
export default async function AllGrowth() {
  const [channels, metrics, tz] = await Promise.all([listChannels(), getAllMetrics(), getTimezone()]);
  const { days, byChannel } = growthOf(metrics, tz);
  return (
    <div className="page stack">
      <h1>Growth</h1>
      <GrowthBoard days={days} channels={channels.filter((c) => !retiredOf(c)).map((c) => {
        const brand = brandOf(c);
        return { id: c.id, name: c.name, primary: brand.primary, face: <ChannelAvatar brand={brand} size={40} />, growth: byChannel[c.id] ?? null };
      })} />
    </div>
  );
}
