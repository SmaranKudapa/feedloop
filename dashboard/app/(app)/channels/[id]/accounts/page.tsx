import { getAccounts } from '@/lib/data';
import { configured } from '@/lib/oauth';
import { PLATFORM_LABEL, PLATFORMS, type Platform } from '@/lib/types';
import { AccountControls } from '@/components/client';

const SHORT: Record<Platform, string> = { youtube: 'YT', tiktok: 'TT', instagram: 'IG' };

export default async function Accounts({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params;
  const sp = await searchParams;
  const accounts = await getAccounts(id);
  return (
    <div className="stack narrow">
      {sp.new && <div className="banner good" role="status">Channel created. Connect a platform to start posting.</div>}
      {sp.connected && <div className="banner good" role="status">{PLATFORM_LABEL[sp.connected as Platform] ?? sp.connected} connected.</div>}
      {sp.error && <div className="banner err" role="alert">{sp.error}</div>}
      {PLATFORMS.map((p) => {
        const a = accounts.find((x) => x.platform === p);
        return (
          <section key={p} className={`panel account ${a && !a.enabled ? 'off' : ''}`} aria-label={PLATFORM_LABEL[p]}>
            <span className="plogo" style={{ background: `var(--${p})` }} aria-hidden="true">{SHORT[p]}</span>
            <div className="account-t">
              <h2>{PLATFORM_LABEL[p]}</h2>
              <p className="muted">{a ? `@${(a.handle ?? 'account').replace(/^@+/, '')}${a.enabled ? '' : ', posting off'}` : p === 'instagram' ? 'Needs a Business or Creator account' : 'Not connected'}</p>
            </div>
            {a ? <AccountControls accountId={a.id} enabled={a.enabled} platform={p} privacy={a.privacy} />
              : <a className="btn primary" href={`/api/oauth/${p}/start?channel=${id}`}>{configured(p) ? 'Connect' : 'Set up keys first'}</a>}
          </section>
        );
      })}
    </div>
  );
}
