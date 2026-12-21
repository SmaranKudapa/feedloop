import Link from 'next/link';
import { allPosts, getCosts, getHealth, listChannels } from '@/lib/data';
import { HealthPanel } from '@/components/health-panel';
import { getChanges } from '@/lib/changelog';
import { ago, compact } from '@/lib/format';
import { streaks } from '@/lib/game';
import { brandOf } from '@/lib/types';
import { ChannelAvatar } from '@/components/avatars';
import { PLATFORM_COLOR } from '@/components/bits';
import { Streak } from '@/components/game';
import { PLATFORM_LABEL } from '@/lib/types';
import { TimezoneForm } from '@/components/timezone-form';
import { EngineUpdated, ModeFace, StatsUpdated } from '@/components/game';
import { getAlerts, getTimezone, ZONES } from '@/lib/settings';

export default async function Overview() {
  const [channels, posts, costs, health, tz, alerts, changes] = await Promise.all([listChannels(), allPosts(), getCosts(null, 30), getHealth(), getTimezone(), getAlerts(), getChanges()]);
  if (!channels.length) {
    return (
      <div className="panel empty">
        <h1>Start your first channel</h1>
        <p>Pick a niche and a twist. The agents scout what’s trending, make videos and post them to every platform you connect.</p>
        <Link href="/channels/new" className="btn primary">Create a channel</Link>
      </div>
    );
  }
  const followers = channels.reduce((s, c) => s + c.followers, 0);
  const before = channels.reduce((s, c) => s + c.followers7dAgo, 0);
  const views = channels.reduce((s, c) => s + c.views7d, 0);
  return (
    <>
      <div className="chead">
        <div>
          <h1>Your channels</h1>
          <p className="muted" style={{ marginTop: 6 }}>{channels.length} running · {compact(followers)} followers ({followers - before >= 0 ? '+' : ''}{compact(followers - before)} this week) · {compact(views)} views on this week’s posts · <Link href="/costs">plan usage</Link></p>
        </div>
        <Link href="/channels/new" className="btn primary">New channel</Link>
      </div>
      <TimezoneForm current={tz} zones={ZONES} />
      <HealthPanel checks={health.checks} failed24h={health.failed24h} channels={channels.map((c) => ({ id: c.id, name: c.name }))} alerts={alerts} />
      <div className="roster">
        {channels.map((c) => {
          const mine = posts.filter((p) => p.channel_id === c.id);
          const brand = brandOf(c);
          const delta = c.followers - c.followers7dAgo;
          return (
            <Link key={c.id} href={`/channels/${c.id}`} className="pcard" style={{ '--ball': brand.primary, '--ball-dim': `${brand.primary}26` } as React.CSSProperties}>
              <div className="row" style={{ gap: 14, flexWrap: 'nowrap' }}>
                <ModeFace paused={c.status === 'paused'} autopilot={c.autopilot}><ChannelAvatar brand={brand} size={58} mood={delta > 0 ? 'cheer' : 'idle'} /></ModeFace>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <h2>{c.name}</h2>
                  <p className="muted pc-niche" style={{ fontSize: 13.5 }} title={c.niche}>{c.niche}</p>
                </div>
              </div>
              <div className="pc-stats">
                <div><b className="num">{compact(c.followers)}</b><span>followers <em className={delta >= 0 ? 'up' : 'down'}>{delta >= 0 ? '+' : ''}{compact(delta)}</em></span></div>
                <div><b className="num">{compact(c.views7d)}</b><span>views 7d</span></div>
                <div><b className="num">{compact(c.published)}</b><span>videos posted</span></div>
              </div>
              <div className="pc-fresh">
                <StatsUpdated at={c.statsAt} tz={tz} />
                <EngineUpdated channelId={c.id} last={changes.of(c.id)[0] ?? null} tz={tz} link={false} />
              </div>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <Streak {...streaks(mine, c.timezone)} />
                <span className="row" style={{ gap: 10, fontSize: 12.5 }}>
                  {c.accounts.length ? c.accounts.map((p) => <span key={p} className="row" style={{ gap: 5 }}><i className="pdot" style={{ background: PLATFORM_COLOR[p] }} />{PLATFORM_LABEL[p].split(' ')[0]}</span>) : <span className="faint">No platforms yet</span>}
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </>
  );
}
