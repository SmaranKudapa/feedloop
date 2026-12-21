import Link from 'next/link';
import { AgentAvatar, ChannelAvatar } from '@/components/avatars';
import { PLATFORM_COLOR } from '@/components/bits';
import { AGENTS, agentColor, reaction, views } from '@/lib/game';
import { ago, clock, compact, full, templateName } from '@/lib/format';
import type { AgentSchedule, NextRun } from '@/lib/agent-schedule';
import type { Change } from '@/lib/changelog';
import { usageLabel } from '@/lib/plan';
import type { AgentEvent, AgentRun, Brand, Platform, PlatformAccount, Post } from '@/lib/types';
import { PLATFORM_LABEL } from '@/lib/types';

export function profileUrl(a: Pick<PlatformAccount, 'platform' | 'handle' | 'external_id'>): string | null {
  const h = a.handle?.trim();
  if (a.platform === 'youtube') return h?.startsWith('@') ? `https://www.youtube.com/${h}` : a.external_id ? `https://www.youtube.com/channel/${a.external_id}` : null;
  if (!h) return null;
  return a.platform === 'tiktok' ? `https://www.tiktok.com/@${h.replace(/^@/, '')}` : `https://www.instagram.com/${h.replace(/^@/, '')}/`;
}

export function Streak({ current, best, postedToday }: { current: number; best: number; postedToday: boolean }) {
  return (
    <div className={`streak ${current ? 'lit' : ''}`} title={`Best streak: ${best} days${postedToday ? '' : ' · post today to keep it going'}`}>
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 5 5.5 5 10.5A5 5 0 0 1 7 12.5C7 10 8.5 8.6 9.4 7.6c.2 2 1.2 3 2.1 3.4C11 8 11 5 12 2z" /></svg>
      <span><b className="num">{current}</b> day streak</span>
    </div>
  );
}

export function PlatformLinks({ accounts }: { accounts: PlatformAccount[] }) {
  if (!accounts.length) return <Link href="accounts" className="plink muted">Connect a platform</Link>;
  return (
    <div className="plinks">
      {accounts.map((a) => {
        const url = profileUrl(a);
        const body = <><i className="pdot" style={{ background: PLATFORM_COLOR[a.platform] }} />{PLATFORM_LABEL[a.platform].split(' ')[0]}{a.handle && <span className="faint">{a.handle.startsWith('@') ? a.handle : `@${a.handle}`}</span>}</>;
        return url
          ? <a key={a.id} className="plink" href={url} target="_blank" rel="noreferrer">{body}<span aria-hidden="true">↗</span></a>
          : <span key={a.id} className="plink">{body}</span>;
      })}
    </div>
  );
}

/** The channel header: who this is, where it lives, and how far it has come. */
export function PlayerCard({ name, brand, niche, streak, accounts, followers, delta, views7d, posted, controls, statsAt, tz, engine }: {
  name: string; brand: Brand; niche: string; streak: { current: number; best: number; postedToday: boolean };
  accounts: PlatformAccount[]; followers: number; delta: number; views7d: number; posted: number; controls: React.ReactNode;
  statsAt?: string | null; tz?: string; engine?: React.ReactNode;
}) {
  return (
    <section className="player" aria-label="Channel">
      <div className="player-id">
        <div className="player-avatar"><ChannelAvatar brand={brand} size={76} mood={delta > 0 ? 'cheer' : 'idle'} /></div>
        <div style={{ minWidth: 0 }}>
          <div className="row" style={{ gap: 10 }}>
            <h1>{name}</h1>
          </div>
          <p className="muted" style={{ marginTop: 2 }}>{niche}{brand.mascot.name ? ` · ${brand.mascot.name}` : ''}</p>
          <PlatformLinks accounts={accounts} />
        </div>
      </div>
      <div className="player-stats">
        <div className="hud">
          <div><b className="num">{compact(followers)}</b><span>followers <em className={delta >= 0 ? 'up' : 'down'}>{delta >= 0 ? '+' : ''}{compact(delta)}</em></span></div>
          <div><b className="num">{compact(views7d)}</b><span>views, 7 days</span></div>
          <div><b className="num">{posted}</b><span>videos posted</span></div>
        </div>
        <StatsUpdated at={statsAt ?? null} tz={tz} />
        {engine}
        <div style={{ marginTop: 10 }}><Streak {...streak} /></div>
      </div>
      <div className="player-controls">{controls}</div>
    </section>
  );
}

/** "Next run 3:00 PM · in 2h": for agents that work on their own clock rather than per video. */
function NextRunLine({ n, tz, label = 'Next run' }: { n: NextRun; tz: string; label?: string }) {
  const sameDay = n.at && new Date(n.at).toLocaleDateString('en-US', { timeZone: tz }) === new Date().toLocaleDateString('en-US', { timeZone: tz });
  return (
    <div className="mnext" title={n.at && !n.now ? `${n.note}. Starts with the hourly run at this time.` : n.note}>
      {n.now ? `${label}: in this run` : n.at ? <>{label} {clock(n.at, tz, !sameDay)} <span className="faint">· {ago(n.at)}</span></> : <>{label}: <span className="faint">{n.note}</span></>}
    </div>
  );
}

export function AgentParty({ runs, children, next, tz }: { runs: AgentRun[]; children?: React.ReactNode; next?: AgentSchedule; tz?: string }) {
  const today = Date.now() - 86400_000;
  return (
    <section className="panel" aria-labelledby="party-h">
      <div className="panel-head"><h2 id="party-h">Your agents</h2>{children}</div>
      <ul className="party">
        {AGENTS.map((a) => {
          const mine = runs.filter((r) => r.agent === a.key);
          const last = mine[0];
          const working = last?.status === 'running';
          const failed = last?.status === 'failed';
          const n = mine.filter((r) => new Date(r.started_at).getTime() > today).length;
          const sched = next?.[a.key as keyof AgentSchedule];
          return (
            <li key={a.key} className={`member ${working ? 'working' : ''} ${failed ? 'failed' : ''}`} style={{ '--agent': a.color } as React.CSSProperties}>
              <AgentAvatar agent={a.key} color={a.color} working={working} />
              <div style={{ minWidth: 0 }}>
                <div className="row" style={{ gap: 8 }}>
                  <span className="mname">{a.name}</span>
                  <span className={`tag ${working ? 'live' : failed ? 'bad' : ''}`}>{working ? 'Working' : failed ? 'Hit a snag' : last ? 'Idle' : 'Not run yet'}</span>
                </div>
                <div className="mrole">{a.role}{n ? ` · ${n} run${n > 1 ? 's' : ''} today` : ''}</div>
                {last && <div className="mlast" title={last.summary ?? ''}>{last.summary ?? '…'} <span className="faint">· {ago(last.started_at)}</span></div>}
                {sched && tz && !working && <NextRunLine n={sched} tz={tz} />}
                {a.key === 'publisher' && next?.cleanup && tz && <NextRunLine n={next.cleanup} tz={tz} label="Storage cleanup" />}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function BattleLog({ events, children }: { events: AgentEvent[]; children?: React.ReactNode }) {
  return (
    <section className="panel" aria-labelledby="log-h">
      <div className="panel-head"><h2 id="log-h">Activity log</h2>{children}</div>
      {events.length ? (
        <ol className="feed">
          {events.map((e) => (
            <li key={e.id}>
              <time className="mono" dateTime={e.created_at}>{ago(e.created_at)}</time>
              <span className={e.level === 'error' ? 'err' : e.level === 'warn' ? 'warn' : ''}>
                <span className="who" style={{ color: agentColor(e.agent) }}>{e.agent ?? 'system'}</span>{e.message}
              </span>
            </li>
          ))}
        </ol>
      ) : <p className="muted">Nothing yet. Once the worker is running, every step the agents take shows up here.</p>}
    </section>
  );
}

const ORDER: Platform[] = ['youtube', 'tiktok', 'instagram'];
/** `plan` is this video's estimated share of the weekly Claude limit (null before calibration); `tokens` its Claude tokens. */
export function VideoCard({ p, plan, tokens, rank }: { p: Post; plan?: number | null; tokens?: number; rank?: number }) {
  const v = views(p);
  const r = reaction(p);
  const pubs = [...(p.publications ?? [])].sort((a, b) => ORDER.indexOf(a.platform) - ORDER.indexOf(b.platform));
  const likes = pubs.reduce((s, x) => s + (x.likes ?? 0), 0);
  return (
    <article className="vcard">
      <div className="vthumb">
        {p.thumbnail_url ? <img src={p.thumbnail_url} alt="" loading="lazy" /> : <span>No preview</span>}
        {rank != null && rank < 3 && <span className={`rank r${rank}`} aria-label={`Rank ${rank + 1}`}>#{rank + 1}</span>}
        <span className="vfmt">{templateName(p.spec?.template)}</span>
        {p.perf?.potential && <span className="vgem" title="Fewer views than usual, but viewers reacted much better than typical. The idea works; it needs another shot.">High potential</span>}
      </div>
      <div className="vbody">
        <h3 className="vtitle">{p.title ?? 'Untitled'}</h3>
        <div className="vmeta num"><b>{compact(v)}</b> views · {compact(likes)} likes · {ago(p.published_at)} ago</div>
        {r && <div className="vmeta num" title={r.title}>{r.text}{p.perf && <> · <span className={p.perf.quality >= 0.25 ? 'up' : p.perf.quality <= -0.25 ? 'down' : ''}>{(2 ** p.perf.quality).toFixed(1)}x typical</span></>}</div>}
        <div className="vlinks">
          {pubs.map((x) => x.url
            ? <a key={x.id} href={x.url} target="_blank" rel="noreferrer" className="vlink"><i className="pdot" style={{ background: PLATFORM_COLOR[x.platform] }} />{PLATFORM_LABEL[x.platform].split(' ')[0]} <span className="faint num">{compact(x.views)}</span></a>
            : <span key={x.id} className="vlink off" title={x.error ?? 'No public link'}><i className="pdot" style={{ background: PLATFORM_COLOR[x.platform] }} />{PLATFORM_LABEL[x.platform].split(' ')[0]}</span>)}
          {p.video_url && <a href={p.video_url} target="_blank" rel="noreferrer" className="vlink">File</a>}
        </div>
        {tokens != null && <div className="vcost num" title="Claude used to make this video (plan % is an estimate)">{usageLabel(plan ?? null, tokens, 'weekly Claude plan')}</div>}
      </div>
    </article>
  );
}

/** "Stats updated 12m ago": when followers or any video's views were last fetched from the platforms. */
export function StatsUpdated({ at, tz }: { at: string | null; tz?: string }) {
  const stale = !at || Date.now() - new Date(at).getTime() > 3 * 3600_000; // fetched hourly: 3 h means it has stopped
  return (
    <p className={`stats-updated${stale ? ' stale' : ''}`} title={at ? `Last fetched ${clock(at, tz ?? 'America/Los_Angeles', true)}` : undefined}>
      {at ? `Stats updated ${ago(at)} ago` : 'Stats not fetched yet'}
    </p>
  );
}

/** "Engine updated 2h ago": the last change behind the channel (code, self-repair, new format, rules). Opens the Updates tab. */
export function EngineUpdated({ channelId, last, tz, link = true }: { channelId: string; last: Change | null; tz: string; link?: boolean }) {
  if (!last) return null;
  const text = `Engine updated ${ago(last.at)} ago`;
  const title = `${clock(last.at, tz, true)}: ${last.title}`;
  return link
    ? <Link className="stats-updated engine" href={`/channels/${channelId}/updates`} title={title}>{text} <span aria-hidden="true">→</span></Link>
    : <p className="stats-updated" title={title}>{text}</p>;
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
