import { getRefs } from '@/lib/data';
import { ago, compact } from '@/lib/format';
import type { Ref } from '@/lib/types';
import { AddRef, AgentButton, RefButtons } from '@/components/client';

function title(r: Ref) {
  if (r.url?.startsWith('note:')) return r.notes ?? 'Note';
  return r.title ?? r.url ?? 'Reference';
}

export default async function References({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const refs = await getRefs(id);
  const pinned = refs.filter((r) => r.source === 'user' || (r.pinned && r.source !== 'vault'));
  const vault = refs.filter((r) => r.source === 'vault').sort((a, b) => (b.views ?? 0) - (a.views ?? 0));
  const trending = refs.filter((r) => r.source === 'agent' && !r.pinned);
  return (
    <div className="grid-live">
      <div className="stack">
        <section className="panel" aria-labelledby="pin-h">
          <div className="panel-head"><h2 id="pin-h">Your references</h2><span className="muted" style={{ fontSize: 13 }}>Always shown to the ideator first</span></div>
          {pinned.length ? (
            <ul className="list">
              {pinned.map((r) => (
                <li key={r.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: 12 }}>
                  <div style={{ minWidth: 0 }}>
                    <h3 style={{ overflowWrap: 'anywhere' }}>{r.url && !r.url.startsWith('note:') ? <a href={r.url} target="_blank" rel="noreferrer">{title(r)}</a> : title(r)}</h3>
                    {r.notes && !r.url?.startsWith('note:') && <p className="muted" style={{ marginTop: 4 }}>{r.notes}</p>}
                    <p className="faint" style={{ fontSize: 12.5, marginTop: 4 }}>{r.source === 'user' ? 'Added by you' : 'Pinned from trends'} · {ago(r.created_at)} ago{r.views ? ` · ${compact(r.views)} views` : ''}</p>
                  </div>
                  <RefButtons refId={r.id} pinned={r.pinned} />
                </li>
              ))}
            </ul>
          ) : <p className="muted">Add a video you want the channel to learn from, or a plain note like “more country battles”.</p>}
        </section>

        <section className="panel" aria-labelledby="v-h">
          <div className="panel-head"><h2 id="v-h">From your Obsidian vault</h2><AgentButton channelId={id} type="vault_sync">Sync vault</AgentButton></div>
          {vault.length ? (
            <div className="table-scroll" style={{ maxHeight: 420 }}>
              <table>
                <thead><tr><th>Reference</th><th className="r">Views</th><th>What to take from it</th></tr></thead>
                <tbody>{vault.map((r) => (
                  <tr key={r.id}>
                    <td style={{ minWidth: 200 }}>{r.url ? <a href={r.url.split('#')[0]} target="_blank" rel="noreferrer">{title(r)}</a> : title(r)}{r.pinned && <span className="tag live" style={{ marginLeft: 6 }}>pinned</span>}</td>
                    <td className="r">{compact(r.views)}</td>
                    <td className="muted" style={{ minWidth: 260, fontSize: 13 }}>{r.notes}</td>
                  </tr>))}</tbody>
              </table>
            </div>
          ) : <p className="muted">Vault notes appear here after the first sync. Edit them in Obsidian; the ideator reads the vault directly before every video.</p>}
        </section>

        <section className="panel" aria-labelledby="tr-h">
          <div className="panel-head"><h2 id="tr-h">Trending now</h2><span className="muted" style={{ fontSize: 13 }}>Found by the scout, ranked by viral potential</span></div>
          {trending.length ? (
            <div className="table-scroll">
              <table>
                <thead><tr><th>Video</th><th className="r">Views</th><th className="r">Views/hr</th><th>Potential</th><th><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>
                  {trending.map((r) => (
                    <tr key={r.id}>
                      <td style={{ minWidth: 220 }}>{r.url ? <a href={r.url} target="_blank" rel="noreferrer">{title(r)}</a> : title(r)}<div className="faint" style={{ fontSize: 12 }}>{r.platform}</div></td>
                      <td className="r">{compact(r.views)}</td>
                      <td className="r">{compact(r.velocity)}</td>
                      <td><span className="score"><span className="bar"><i style={{ width: `${r.score ?? 0}%` }} /></span>{r.score ?? '-'}</span></td>
                      <td><RefButtons refId={r.id} pinned={r.pinned} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="muted">No scan yet. The scout runs every 6 hours once YOUTUBE_API_KEY is set, or hit “Scout now” on the Live tab.</p>}
          <p className="hint" style={{ marginTop: 12 }}>Potential = momentum (views per hour) 60% + engagement 25% + freshness 15%. Pin one to keep it in front of the ideator.</p>
        </section>
      </div>
      <aside className="panel" aria-labelledby="add-h">
        <h2 id="add-h" style={{ marginBottom: 16 }}>Add a reference</h2>
        <AddRef channelId={id} />
      </aside>
    </div>
  );
}
