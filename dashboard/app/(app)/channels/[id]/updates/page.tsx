import Link from 'next/link';
import { getChanges, type Change, type ChangeKind } from '@/lib/changelog';
import { ago, clock } from '@/lib/format';
import { getTimezone } from '@/lib/settings';

const KINDS: { key: ChangeKind; label: string; tag: string; color: string }[] = [
  { key: 'code', label: 'Code', tag: 'Code', color: '#5aa0e6' },
  { key: 'agents', label: 'Made by the agents', tag: 'Agents', color: '#e86fb0' },
  { key: 'rules', label: 'Instructions', tag: 'Instructions', color: '#e8b04b' },
];

function Lines({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return <div><h4>{title}</h4><ul>{items.map((t, i) => <li key={i}>{t}</li>)}</ul></div>;
}

function Row({ c, tz }: { c: Change; tz: string }) {
  const kind = KINDS.find((k) => k.key === c.kind)!;
  return (
    <li className="run">
      <details>
        <summary>
          <span className="rdot" style={{ background: kind.color }} aria-hidden="true" />
          <span className="rbody">
            <span className="rsum">{c.title}</span>
            <span className="rhead">
              <span className="tag">{kind.tag}</span>
              {c.shared && <span className="tag you" title="A change to the code every channel runs on">All channels</span>}
              <span className="faint mono">{clock(c.at, tz)}</span>
            </span>
          </span>
          <span className="rmore">details</span>
        </summary>
        <div className="upd-more">
          {c.body && <p>{c.body}</p>}
          <Lines title={c.removed.length ? 'New' : 'Added'} items={c.added} />
          <Lines title={c.added.length ? 'Before' : 'Removed'} items={c.removed} />
          {c.kind === 'code' && <div><h4>Parts changed</h4>{c.parts.join(', ')}</div>}
          {c.url && <a href={c.url} target="_blank" rel="noreferrer" className="dlink">See the code on GitHub ↗</a>}
        </div>
      </details>
    </li>
  );
}

export default async function Updates({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ kind?: string }> }) {
  const { id } = await params;
  const { kind } = await searchParams;
  const [changes, tz] = await Promise.all([getChanges(), getTimezone()]);
  const all = changes.of(id);
  const shown = kind === 'own' ? all.filter((c) => !c.shared) : kind ? all.filter((c) => c.kind === kind) : all;
  const day = (iso: string) => new Date(iso).toLocaleDateString('en-US', { timeZone: tz, weekday: 'long', month: 'short', day: 'numeric' });
  const days = new Map<string, Change[]>();
  for (const c of shown) days.set(day(c.at), [...(days.get(day(c.at)) ?? []), c]);
  return (
    <section className="panel" aria-labelledby="upd-h">
      <div className="panel-head">
        <h2 id="upd-h">{all.length ? `Engine updated ${ago(all[0].at)} ago` : 'Engine updates'}</h2>
        <span className="muted" style={{ fontSize: 13 }}>{changes.syncedAt ? `Checked for new code ${ago(changes.syncedAt)} ago, at the last agent run` : 'Code changes show up after the next agent run'}</span>
      </div>
      <nav className="filters" aria-label="Filter updates">
        <Link href="?" className={!kind ? 'on' : ''}>All</Link>
        <Link href="?kind=own" className={kind === 'own' ? 'on' : ''}>Only this channel</Link>
        {KINDS.map((k) => <Link key={k.key} href={`?kind=${k.key}`} className={kind === k.key ? 'on' : ''}>{k.label}</Link>)}
      </nav>
      {!shown.length && <p className="muted">{kind ? 'No updates of this kind yet.' : 'No updates yet.'}</p>}
      {[...days].map(([d, list]) => (
        <div key={d}>
          <h3 className="upd-day">{d}</h3>
          <ol className="runs">{list.map((c) => <Row key={c.id} c={c} tz={tz} />)}</ol>
        </div>
      ))}
    </section>
  );
}
