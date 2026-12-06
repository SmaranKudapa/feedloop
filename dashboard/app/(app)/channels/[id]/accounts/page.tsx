import { getAccounts } from '@/lib/data';
import { configured } from '@/lib/oauth';
import { PLATFORM_LABEL, PLATFORMS, type Platform } from '@/lib/types';
import { AccountControls } from '@/components/client';

const NOTES: Record<Platform, string> = {
  youtube: 'Until Google audits your API project, uploads land as private. Apply for the audit once things work.',
  tiktok: 'Until TikTok audits your app, posts are private (only you can see them). You can flip each video to public in the TikTok app.',
  instagram: 'Needs an Instagram Business or Creator account. Reels are pulled from the video’s public link.',
};
const SHORT: Record<Platform, string> = { youtube: 'YT', tiktok: 'TT', instagram: 'IG' };

export default async function Accounts({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params;
  const sp = await searchParams;
  const accounts = await getAccounts(id);
  return (
    <div style={{ maxWidth: 860 }}>
      {sp.new && <div className="banner good" role="status">Channel created. Connect at least one platform so the agents have somewhere to post. Videos render either way.</div>}
      {sp.connected && <div className="banner good" role="status">{PLATFORM_LABEL[sp.connected as Platform] ?? sp.connected} connected. The next video will post there too.</div>}
      {sp.error && <div className="banner err" role="alert">{sp.error}</div>}
      <section className="panel" aria-labelledby="acc-h">
        <div className="panel-head"><h2 id="acc-h">Where this channel posts</h2><span className="muted" style={{ fontSize: 13 }}>Each video goes to every enabled platform</span></div>
        <ul className="list">
          {PLATFORMS.map((p) => {
            const a = accounts.find((x) => x.platform === p);
            return (
              <li key={p} className="platform-card">
                <span className="plogo" style={{ background: `var(--${p})` }} aria-hidden="true">{SHORT[p]}</span>
                <div style={{ minWidth: 0 }}>
                  <h3>{PLATFORM_LABEL[p]}</h3>
                  <p className="muted" style={{ fontSize: 13.5, marginTop: 2 }}>
                    {a ? <>Connected as <strong style={{ color: 'var(--chalk)' }}>@{(a.handle ?? 'account').replace(/^@+/, '')}</strong>{a.enabled ? '' : ' · posting stopped'}</> : NOTES[p]}
                  </p>
                  {a && <p className="faint" style={{ fontSize: 12.5, marginTop: 2 }}>{NOTES[p]}</p>}
                </div>
                {a ? <AccountControls accountId={a.id} enabled={a.enabled} platform={p} privacy={a.privacy} />
                  : <a className="btn primary sm" href={`/api/oauth/${p}/start?channel=${id}`}>{configured(p) ? `Connect ${PLATFORM_LABEL[p].split(' ')[0]}` : 'Set up keys first'}</a>}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
