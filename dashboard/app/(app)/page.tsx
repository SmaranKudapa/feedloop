import Link from 'next/link';
import { listChannels } from '@/lib/data';
import { compact } from '@/lib/format';
import { PLATFORM_COLOR } from '@/components/bits';
import { PLATFORM_LABEL } from '@/lib/types';

export default async function Overview() {
  const channels = await listChannels();
  if (!channels.length) {
    return (
      <div className="panel empty">
        <h1>Start your first channel</h1>
        <p>Pick a niche and a twist. The agents scout what’s trending, make simulation videos and post them to every platform you connect.</p>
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
          <h1>Channels</h1>
          <p className="muted" style={{ marginTop: 6 }}>{channels.length} running · {compact(followers)} followers ({followers - before >= 0 ? '+' : ''}{compact(followers - before)} this week) · {compact(views)} views on this week’s posts</p>
        </div>
        <Link href="/channels/new" className="btn primary">New channel</Link>
      </div>
      <div className="chan-list">
        {channels.map((c) => {
          const delta = c.followers - c.followers7dAgo;
          return (
            <Link key={c.id} href={`/channels/${c.id}`} className="chan">
              <div>
                <div className="row" style={{ gap: 10 }}>
                  <h2>{c.name}</h2>
                  {c.status === 'paused' ? <span className="tag wait">Paused</span> : c.autopilot ? <span className="tag live">Autopilot</span> : <span className="tag">Manual</span>}
                </div>
                <p className="muted" style={{ marginTop: 4 }}>{c.niche}</p>
                <div className="row" style={{ marginTop: 8, gap: 12, fontSize: 13 }}>
                  {c.accounts.length ? c.accounts.map((p) => (
                    <span key={p} className="row" style={{ gap: 6 }}><i className="pdot" style={{ background: PLATFORM_COLOR[p] }} />{PLATFORM_LABEL[p]}</span>
                  )) : <span className="faint">No platforms connected</span>}
                </div>
              </div>
              <div className="stat"><div className="v">{compact(c.followers)}</div><div className="l">followers <span className={delta >= 0 ? 'up' : 'down'}>{delta >= 0 ? '+' : ''}{compact(delta)}</span> 7d</div></div>
              <div className="stat"><div className="v">{compact(c.views7d)}</div><div className="l">views, last 7d</div></div>
              <div className="stat"><div className="v">{c.pipeline}</div><div className="l">in the pipeline</div></div>
              <span className="btn sm">Open</span>
            </Link>
          );
        })}
      </div>
    </>
  );
}
