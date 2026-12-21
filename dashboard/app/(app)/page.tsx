import Link from 'next/link';
import { logout } from '@/app/actions';
import { authMode } from '@/lib/auth';
import { allPosts, getHealth, getRunPlan, listChannels } from '@/lib/data';
import { HealthPanel } from '@/components/health-panel';
import { getChanges } from '@/lib/changelog';
import { clock, compact } from '@/lib/format';
import { streaks } from '@/lib/game';
import { themeOf } from '@/lib/theme';
import { brandOf } from '@/lib/types';
import { AlertsForm } from '@/components/alerts-form';
import { ChannelAvatar, Mascot } from '@/components/avatars';
import { Icon } from '@/components/icons';
import { TimezoneForm } from '@/components/timezone-form';
import { Delta, EngineUpdated, ModeFace, PlatformDots, StatsUpdated, Streak } from '@/components/game';
import { Fold, Roll } from '@/components/ui';
import { getAlerts, getTimezone, ZONES } from '@/lib/settings';

export default async function Overview() {
  const [channels, posts, health, tz, alerts, changes, plan] = await Promise.all([listChannels(), allPosts(), getHealth(), getTimezone(), getAlerts(), getChanges(), getRunPlan()]);
  if (!channels.length) {
    return (
      <div className="panel empty">
        <Mascot size={96} />
        <h1>Start your first channel</h1>
        <Link href="/channels/new" className="btn primary">Create a channel</Link>
      </div>
    );
  }
  const followers = channels.reduce((s, c) => s + c.followers, 0);
  const before = channels.reduce((s, c) => s + c.followers7dAgo, 0);
  const views = channels.reduce((s, c) => s + c.views7d, 0);
  return (
    <div className="page stack">
      <h1 className="sr-only">Your channels</h1>
      <div className="total">
        <p><b><Roll value={compact(views)} /></b><span>views this week</span></p>
        <p><b><Roll value={compact(followers)} /></b><span>followers <Delta n={followers - before} /></span></p>
      </div>
      <HealthPanel checks={health.checks} failed24h={health.failed24h} channels={channels.map((c) => ({ id: c.id, name: c.name }))} next={plan.running ? 'Working now' : plan.next ? `Next run ${clock(plan.next, tz)}` : null} />
      <div className="roster-cards">
        {channels.map((c) => {
          const brand = brandOf(c);
          const delta = c.followers - c.followers7dAgo;
          return (
            <Link key={c.id} href={`/channels/${c.id}`} className={`pcard ${c.status === 'paused' ? 'off' : ''}`} style={themeOf(brand)}>
              <div className="pcard-id">
                <ModeFace paused={c.status === 'paused'} autopilot={c.autopilot}><ChannelAvatar brand={brand} size={56} mood={delta > 0 ? 'cheer' : 'idle'} /></ModeFace>
                <h2>{c.name}</h2>
                <Streak {...streaks(posts.filter((p) => p.channel_id === c.id), c.timezone)} />
              </div>
              <div className="big3">
                <div><b><Roll value={compact(c.views7d)} /></b><span>views 7d</span></div>
                <div><b><Roll value={compact(c.followers)} /></b><span>followers <Delta n={delta} /></span></div>
                <div><b><Roll value={compact(c.published)} /></b><span>videos</span></div>
              </div>
              <div className="pcard-foot">
                <PlatformDots platforms={c.accounts} />
                <span className="fresh"><StatsUpdated at={c.statsAt} tz={tz} /><EngineUpdated channelId={c.id} last={changes.of(c.id)[0] ?? null} tz={tz} link={false} /></span>
              </div>
            </Link>
          );
        })}
        <Link href="/channels/new" className="pcard new"><Icon name="plus" size={30} /><span>New channel</span></Link>
      </div>
      <Fold title="Dashboard settings" icon="settings">
        <TimezoneForm current={tz} zones={ZONES} />
        <AlertsForm telegram={alerts.telegram} />
        {authMode() === 'password' && <form action={logout}><button className="btn"><Icon name="logout" size={17} />Sign out</button></form>}
      </Fold>
    </div>
  );
}
