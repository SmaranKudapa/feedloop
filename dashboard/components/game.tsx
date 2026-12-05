import Link from 'next/link';
import { AgentAvatar, Mascot } from '@/components/avatars';
import { PLATFORM_COLOR } from '@/components/bits';
import { AGENTS, agentColor, type Achievement, type Level, type Quest, views, XP_RULES } from '@/lib/game';
import { ago, compact, full, templateName, usd } from '@/lib/format';
import type { AgentEvent, AgentRun, Brand, Platform, PlatformAccount, Post } from '@/lib/types';
import { PLATFORM_LABEL } from '@/lib/types';

export function profileUrl(a: Pick<PlatformAccount, 'platform' | 'handle' | 'external_id'>): string | null {
  const h = a.handle?.trim();
  if (a.platform === 'youtube') return h?.startsWith('@') ? `https://www.youtube.com/${h}` : a.external_id ? `https://www.youtube.com/channel/${a.external_id}` : null;
  if (!h) return null;
  return a.platform === 'tiktok' ? `https://www.tiktok.com/@${h.replace(/^@/, '')}` : `https://www.instagram.com/${h.replace(/^@/, '')}/`;
}

export function XPBar({ lvl, compact: small = false }: { lvl: Level; compact?: boolean }) {
  return (
    <div className={`xp ${small ? 'sm' : ''}`}>
      <div className="xp-top">
        <span className="lvl-badge" aria-label={`Level ${lvl.level}`}><span className="num">{lvl.level}</span></span>
        <span className="lvl-title">{lvl.title}</span>
        <span className="xp-num num" title={XP_RULES}>{full(lvl.xp - lvl.floor)} / {full(lvl.next - lvl.floor)} XP</span>
      </div>
      <div className="xp-track" role="progressbar" aria-label={`XP to level ${lvl.level + 1}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(lvl.pct * 100)}>
        <i style={{ width: `${Math.max(2, lvl.pct * 100)}%` }} />
      </div>
    </div>
  );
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
export function PlayerCard({ name, brand, niche, lvl, streak, accounts, followers, delta, controls }: {
  name: string; brand: Brand; niche: string; lvl: Level; streak: { current: number; best: number; postedToday: boolean };
  accounts: PlatformAccount[]; followers: number; delta: number; controls: React.ReactNode;
}) {
  return (
    <section className="player" aria-label="Channel">
      <div className="player-id">
        <div className="player-avatar"><Mascot color={brand.mascot.color} accent={brand.secondary} size={76} mood={delta > 0 ? 'cheer' : 'idle'} /></div>
        <div style={{ minWidth: 0 }}>
          <div className="row" style={{ gap: 10 }}>
            <h1>{name}</h1>
            <span className="catch">“{brand.catchphrase}”</span>
          </div>
          <p className="muted" style={{ marginTop: 2 }}>{niche} · hosted by {brand.mascot.name}{brand.handle ? ` · ${brand.handle}` : ''}</p>
          <PlatformLinks accounts={accounts} />
        </div>
      </div>
      <div className="player-stats">
        <XPBar lvl={lvl} />
        <div className="row" style={{ gap: 16, marginTop: 10 }}>
          <Streak {...streak} />
          <span className="pstat"><b className="num">{compact(followers)}</b> followers <span className={delta >= 0 ? 'up' : 'down'}>{delta >= 0 ? '+' : ''}{compact(delta)} 7d</span></span>
        </div>
      </div>
      <div className="player-controls">{controls}</div>
    </section>
  );
}

export function QuestBoard({ quests }: { quests: Quest[] }) {
  const done = quests.filter((q) => q.done).length;
  return (
    <section className="panel" aria-labelledby="quests-h">
      <div className="panel-head"><h2 id="quests-h">Today’s quests</h2><span className="muted num" style={{ fontSize: 13 }}>{done}/{quests.length} done · resets at midnight</span></div>
      <ul className="quests">
        {quests.map((q) => (
          <li key={q.id} className={q.done ? 'done' : ''} title={q.hint}>
            <span className="qcheck" aria-hidden="true">{q.done ? '✓' : ''}</span>
            <div className="qbody">
              <div className="qlabel">{q.label}</div>
              <div className="qtrack"><i style={{ width: `${(q.progress / q.goal) * 100}%` }} /></div>
            </div>
            <span className="qxp num">+{q.xp} XP</span>
            <span className="sr-only">{q.done ? 'Complete' : `${q.progress} of ${q.goal}`}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Achievements({ list }: { list: Achievement[] }) {
  const got = list.filter((a) => a.done).length;
  return (
    <section className="panel" aria-labelledby="ach-h">
      <div className="panel-head"><h2 id="ach-h">Achievements</h2><span className="muted num" style={{ fontSize: 13 }}>{got} of {list.length} unlocked</span></div>
      <ul className="badges">
        {[...list].sort((a, b) => Number(b.done) - Number(a.done) || b.progress / b.goal - a.progress / a.goal).map((a) => (
          <li key={a.id} className={`badge ${a.tier} ${a.done ? 'got' : ''}`} title={a.desc}>
            <span className="medal" aria-hidden="true">
              <svg viewBox="0 0 40 40" width="34" height="34"><path d="M20 3 L35 11 V29 L20 37 L5 29 V11 Z" /><path d="M20 12 l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" className="star" /></svg>
            </span>
            <span className="bname">{a.label}</span>
            <span className="bdesc">{a.done ? a.desc : `${compact(a.progress)} / ${compact(a.goal)}`}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function AgentParty({ runs, children }: { runs: AgentRun[]; children?: React.ReactNode }) {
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
export function VideoCard({ p, cost, rank }: { p: Post; cost?: number; rank?: number }) {
  const v = views(p);
  const pubs = [...(p.publications ?? [])].sort((a, b) => ORDER.indexOf(a.platform) - ORDER.indexOf(b.platform));
  const likes = pubs.reduce((s, x) => s + (x.likes ?? 0), 0);
  return (
    <article className="vcard">
      <div className="vthumb">
        {p.thumbnail_url ? <img src={p.thumbnail_url} alt="" loading="lazy" /> : <span>No preview</span>}
        {rank != null && rank < 3 && <span className={`rank r${rank}`} aria-label={`Rank ${rank + 1}`}>#{rank + 1}</span>}
        <span className="vfmt">{templateName(p.spec?.template)}</span>
      </div>
      <div className="vbody">
        <h3 className="vtitle">{p.title ?? 'Untitled'}</h3>
        <div className="vmeta num"><b>{compact(v)}</b> views · {compact(likes)} likes · {ago(p.published_at)} ago</div>
        <div className="vlinks">
          {pubs.map((x) => x.url
            ? <a key={x.id} href={x.url} target="_blank" rel="noreferrer" className="vlink"><i className="pdot" style={{ background: PLATFORM_COLOR[x.platform] }} />{PLATFORM_LABEL[x.platform].split(' ')[0]} <span className="faint num">{compact(x.views)}</span></a>
            : <span key={x.id} className="vlink off" title={x.error ?? 'No public link'}><i className="pdot" style={{ background: PLATFORM_COLOR[x.platform] }} />{PLATFORM_LABEL[x.platform].split(' ')[0]}</span>)}
          {p.video_url && <a href={p.video_url} target="_blank" rel="noreferrer" className="vlink">File</a>}
        </div>
        {cost != null && <div className="vcost num">Cost {usd(cost)}{v ? ` · ${usd((cost / v) * 1000)} per 1K views` : ''}</div>}
      </div>
    </article>
  );
}
