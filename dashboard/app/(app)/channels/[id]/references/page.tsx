import { getChannel, getFootage, getPayouts, getRefs } from '@/lib/data';
import { compact } from '@/lib/format';
import { formatFamilyOf, type Ref } from '@/lib/types';
import { FootagePanel } from '@/components/footage-panel';
import { PayoutPanel } from '@/components/payout-panel';
import { AddRef, AgentButton, RefButtons } from '@/components/client';
import { PLATFORM_COLOR } from '@/components/bits';
import { Icon } from '@/components/icons';
import { Empty, Fold, Info } from '@/components/ui';

const title = (r: Ref) => (r.url?.startsWith('note:') ? r.notes ?? 'Note' : r.title ?? r.url ?? 'Reference');

function Row({ r, actions }: { r: Ref; actions?: boolean }) {
  const note = r.url?.startsWith('note:');
  const href = r.url && !note ? (r.source === 'vault' ? r.url.split('#')[0] : r.url) : null;
  return (
    <li className="ref">
      {r.score != null && r.source === 'agent' ? <span className="refscore num" style={{ '--p': `${r.score}%` } as React.CSSProperties} title="Viral potential">{r.score}</span>
        : <span className="refic">{r.platform && r.platform in PLATFORM_COLOR ? <i className="pdot" style={{ background: PLATFORM_COLOR[r.platform as keyof typeof PLATFORM_COLOR] }} /> : <Icon name={note ? 'rules' : 'references'} size={18} />}</span>}
      <div>
        <h3>{href ? <a href={href} target="_blank" rel="noreferrer">{title(r)}</a> : title(r)}</h3>
        {r.notes && !note && <p className="muted">{r.notes}</p>}
        {(r.views || r.velocity) ? <p className="faint num">{r.views ? `${compact(r.views)} views` : ''}{r.velocity && r.source === 'agent' ? `, ${compact(r.velocity)}/hr` : ''}</p> : null}
      </div>
      {actions && <RefButtons refId={r.id} pinned={r.pinned} />}
    </li>
  );
}

export default async function References({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [refs, channel] = await Promise.all([getRefs(id), getChannel(id)]);
  const [footage, payouts] = channel && formatFamilyOf(channel) === 'clips' ? await Promise.all([getFootage(id), getPayouts(id)]) : [null, null];
  const pinned = refs.filter((r) => r.source === 'user' || (r.pinned && r.source !== 'vault'));
  const vault = refs.filter((r) => r.source === 'vault').sort((a, b) => (b.views ?? 0) - (a.views ?? 0));
  const trending = refs.filter((r) => r.source === 'agent' && !r.pinned);
  return (
    <div className="stack">
      {payouts && (payouts.rows.length > 0 || payouts.waiting.length > 0) && <PayoutPanel {...payouts} tz={channel!.timezone} />}
      {footage && <FootagePanel channelId={id} rows={footage} />}
      <Fold title="Add a reference" icon="plus" open={!pinned.length && !footage}><AddRef channelId={id} /></Fold>
      {pinned.length > 0 && <section className="panel" aria-labelledby="pin-h">
        <div className="panel-head"><h2 id="pin-h">Pinned</h2></div>
        <ul className="refs">{pinned.map((r) => <Row key={r.id} r={r} actions />)}</ul>
      </section>}
      <section className="panel" aria-labelledby="tr-h">
        <div className="panel-head"><h2 id="tr-h">Trending</h2><Info id="i-trend" title="Viral potential">Views per hour (60%), engagement (25%) and how new it is (15%). Pin one to keep it in front of the ideator.</Info></div>
        {trending.length ? <ul className="refs">{trending.map((r) => <Row key={r.id} r={r} actions />)}</ul> : <Empty icon="references">No scan yet. The scout runs every 6 hours.</Empty>}
      </section>
      <Fold title="From your vault" icon="rules" meta={vault.length}>
        <AgentButton channelId={id} type="vault_sync">Sync vault</AgentButton>
        {vault.length > 0 && <ul className="refs">{vault.map((r) => <Row key={r.id} r={r} />)}</ul>}
      </Fold>
    </div>
  );
}
