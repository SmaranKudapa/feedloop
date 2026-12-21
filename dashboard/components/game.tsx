import Link from 'next/link';
import { AgentAvatar, ChannelAvatar } from '@/components/avatars';
import { Icon } from '@/components/icons';
import { HeroShell } from '@/components/nav';
import { Roll } from '@/components/ui';
import { PLATFORM_COLOR } from '@/components/bits';
import { AGENTS, reaction, views } from '@/lib/game';
import { ago, clock, compact, full } from '@/lib/format';
import type { AgentSchedule, NextRun } from '@/lib/agent-schedule';
import type { Change } from '@/lib/changelog';
import type { AgentRun, Brand, Platform, PlatformAccount, Post } from '@/lib/types';
import { PLATFORM_LABEL } from '@/lib/types';

export function profileUrl(a: Pick<PlatformAccount, 'platform' | 'handle' | 'external_id'>): string | null {
  const h = a.handle?.trim();
  if (a.platform === 'youtube') return h?.startsWith('@') ? `https://www.youtube.com/${h}` : a.external_id ? `https://www.youtube.com/channel/${a.external_id}` : null;
  if (!h) return null;
  return a.platform === 'tiktok' ? `https://www.tiktok.com/@${h.replace(/^@/, '')}` : `https://www.instagram.com/${h.replace(/^@/, '')}/`;
}

export function Streak({ current, best, postedToday }: { current: number; best: number; postedToday: boolean }) {
  return (
    <span className={`streak ${current ? 'lit' : ''}`} title={`${current} day streak. Best: ${best} days${postedToday ? '' : '. Post today to keep it going'}`}>
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 5 5.5 5 10.5A5 5 0 0 1 7 12.5C7 10 8.500 8.600 9.400 7.600c.2 2 1.200 3 2.100 3.400C11 8 11 5 12 2z" /></svg>
      <b className="num">{current}</b><span className="sr-only"> day streak</span>
    </span>
  );
}

export function Delta({ n }: { n: number }) {
  return n ? <em className={`delta-n num ${n > 0 ? 'up' : 'down'}`}>{n > 0 ? '+' : '−'}{compact(Math.abs(n))}</em> : null;
}

export function PlatformDots({ platforms }: { platforms: Platform[] }) {
  if (!platforms.length) return <span className="faint">Not connected</span>;
  return <span className="pdots">{platforms.map((p) => <span key={p}><i className="pdot" style={{ background: PLATFORM_COLOR[p] }} />{PLATFORM_LABEL[p].split(' ')[0]}</span>)}</span>;
}

export function PlatformLinks({ accounts, base }: { accounts: PlatformAccount[]; base: string }) {
  if (!accounts.length) return <Link href={`${base}/accounts`} className="plink">Connect a platform</Link>;
  return (
    <>
      {accounts.map((a) => {
        const url = profileUrl(a);
        const label = PLATFORM_LABEL[a.platform].split(' ')[0];
        const body = <><i className="pdot" style={{ background: PLATFORM_COLOR[a.platform] }} />{label}</>;
        return url
          ? <a key={a.id} className="plink" href={url} target="_blank" rel="noreferrer" title={a.handle ?? undefined}>{body}<Icon name="external" size={14} /></a>
          : <span key={a.id} className="plink">{body}</span>;
      })}
    </>
  );
}

/** The channel's block of colour: who this is and how it's doing. Shrinks to the name on every tab but HQ. */
export function ChannelHero({ base, name, brand, streak, accounts, followers, delta, views7d, posted, controls, statsAt, tz, engine }: {
  base: string; name: string; brand: Brand; streak: { current: number; best: number; postedToday: boolean };
  accounts: PlatformAccount[]; followers: number; delta: number; views7d: number; posted: number; controls: React.ReactNode;
  statsAt: string | null; tz: string; engine?: React.ReactNode;
}) {
  return (
    <HeroShell base={base} top={
      <div className="hero-id">
        <span className="hero-face"><ChannelAvatar brand={brand} size={72} mood={delta > 0 ? 'cheer' : 'idle'} /></span>
        <h1>{name}</h1>
        <Streak {...streak} />
      </div>
    }>
      <div className="big3">
        <div><b><Roll value={compact(views7d)} /></b><span>views 7d</span></div>
        <div><b><Roll value={compact(followers)} /></b><span>followers <Delta n={delta} /></span></div>
        <div><b><Roll value={compact(posted)} /></b><span>videos</span></div>
      </div>
      <div className="hero-ctl">{controls}</div>
      <div className="hero-foot"><PlatformLinks accounts={accounts} base={base} /><span className="fresh"><StatsUpdated at={statsAt} tz={tz} />{engine}</span></div>
    </HeroShell>
  );
}

function nextText(n: NextRun, tz: string) {
  if (n.now) return 'In this run';
  if (!n.at) return n.note;
  const sameDay = new Date(n.at).toLocaleDateString('en-US', { timeZone: tz }) === new Date().toLocaleDateString('en-US', { timeZone: tz });
  return `${clock(n.at, tz, !sameDay)} (${ago(n.at)})`;
}

/** The nine agents as a crew. Tap one for what it just did, when it's up next, and to send it off now. */
export function Crew({ runs, next, tz, actions, children }: { runs: AgentRun[]; next?: AgentSchedule; tz: string; actions: Partial<Record<AgentRun['agent'], React.ReactNode>>; children?: React.ReactNode }) {
  return (
    <section className="panel" aria-labelledby="party-h">
      <div className="panel-head"><h2 id="party-h">Agents</h2>{children}</div>
      <ul className="crew">
        {AGENTS.map((a, i) => {
          const last = runs.find((r) => r.agent === a.key);
          const working = last?.status === 'running';
          const failed = last?.status === 'failed';
          const sched = next?.[a.key as keyof AgentSchedule];
          const pop = `crew-${a.key}`;
          return (
            <li key={a.key} style={{ '--agent': a.color, '--i': i } as React.CSSProperties}>
              <button type="button" className={`mate ${working ? 'working' : ''} ${failed ? 'failed' : ''}`} popoverTarget={pop}>
                <AgentAvatar agent={a.key} color={a.color} size={52} working={working} />
                <b>{a.name}</b>
                <span>{working ? 'Working' : failed ? 'Failed' : sched?.at ? ago(sched.at) : last ? `${ago(last.started_at)} ago` : 'New'}</span>
              </button>
              <div id={pop} popover="auto" className="sheet">
                <div className="sheet-id"><AgentAvatar agent={a.key} color={a.color} size={64} working={working} /><div><h3>{a.name}</h3><p className="muted">{a.role}</p></div></div>
                {last && <p>{last.summary ?? 'Working…'} <span className="faint">{ago(last.started_at)} ago</span></p>}
                {sched && !working && <p className="muted">Next: {nextText(sched, tz)}</p>}
                {a.key === 'publisher' && next?.cleanup && <p className="muted">Storage cleanup: {nextText(next.cleanup, tz)}</p>}
                {actions[a.key]}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const ORDER: Platform[] = ['youtube', 'tiktok', 'instagram'];
export function VideoCard({ p, rank }: { p: Post; rank?: number }) {
  const r = reaction(p);
  const pubs = [...(p.publications ?? [])].sort((a, b) => ORDER.indexOf(a.platform) - ORDER.indexOf(b.platform));
  const x = p.perf ? 2 ** p.perf.quality : null;
  const href = pubs.find((u) => u.url)?.url ?? p.video_url;
  const poster = <>
    {p.thumbnail_url ? <img src={p.thumbnail_url} alt="" loading="lazy" /> : <Icon name="videos" size={34} />}
    {rank != null && rank < 3 && <span className={`rank r${rank}`} aria-label={`Rank ${rank + 1}`}>{rank + 1}</span>}
    {p.perf?.potential && <span className="vgem" title="Fewer views than usual, but viewers reacted much better than typical"><Icon name="star" size={13} fill />Potential</span>}
    <span className="vviews"><b className="num">{compact(views(p))}</b><span>{ago(p.published_at)}</span></span>
  </>;
  return (
    <article className="vcard">
      {href ? <a className="vthumb" href={href} target="_blank" rel="noreferrer" aria-label={`Watch ${p.title ?? 'video'}`}>{poster}</a> : <div className="vthumb">{poster}</div>}
      <h3>{p.title ?? 'Untitled'}</h3>
      <div className="vmeta">
        {pubs.map((u) => u.url
          ? <a key={u.id} href={u.url} target="_blank" rel="noreferrer" title={`${PLATFORM_LABEL[u.platform]}: ${full(u.views)} views`}><i className="pdot" style={{ background: PLATFORM_COLOR[u.platform] }} />{compact(u.views)}</a>
          : <span key={u.id} title={u.error ?? `${PLATFORM_LABEL[u.platform]}: no public link`} className="faint"><i className="pdot" style={{ background: PLATFORM_COLOR[u.platform] }} />–</span>)}
        {x != null && <span className={`num ${x >= 1.19 ? 'up' : x <= 0.84 ? 'down' : ''}`} title={`Viewer reaction vs this channel’s typical video${r ? `. ${r.title}` : ''}`}>{x.toFixed(1)}×</span>}
      </div>
    </article>
  );
}

/** "Stats updated 12m ago": when followers or any video's views were last fetched from the platforms. */
export function StatsUpdated({ at, tz }: { at: string | null; tz?: string }) {
  const stale = !at || Date.now() - new Date(at).getTime() > 3 * 3600_000; // fetched hourly: 3 h means it has stopped
  return (
    <span className={`stats-updated${stale ? ' stale' : ''}`} title={at ? `Stats last fetched ${clock(at, tz ?? 'America/Los_Angeles', true)}` : undefined}>
      {at ? <>Stats {ago(at)} ago</> : 'No stats yet'}
    </span>
  );
}

/** "Engine updated 2h ago": the last change behind the channel (code, self-repair, new format, rules). Opens the Updates tab. */
export function EngineUpdated({ channelId, last, tz, link = true }: { channelId: string; last: Change | null; tz: string; link?: boolean }) {
  if (!last) return null;
  const text = `Engine ${ago(last.at)} ago`;
  const title = `Engine updated ${clock(last.at, tz, true)}: ${last.title}`;
  return link
    ? <Link className="stats-updated engine" href={`/channels/${channelId}/updates`} title={title}>{text}</Link>
    : <span className="stats-updated" title={title}>{text}</span>;
}

/** Autopilot at a glance: the channel's picture gets a ring and a label under it. Green and lit = Autopilot (posts by
 *  itself), grey = Manual, amber = Paused. */
export function ModeFace({ paused, autopilot, children }: { paused: boolean; autopilot: boolean; children: React.ReactNode }) {
  const [cls, label, why] = paused ? ['paused', 'Paused', 'Agents are paused: nothing is made or posted.']
    : autopilot ? ['auto', 'Autopilot', 'Makes and posts videos by itself.']
    : ['manual', 'Manual', 'Autopilot is off: videos wait for you.'];
  return (
    <span className={`mode-face ${cls}`} title={why}>
      <span className="mode-ring">{children}</span>
      <span className="mode-label">{label}</span>
    </span>
  );
}
