import Link from 'next/link';
import { ago } from '@/lib/format';
import type { SystemCheck } from '@/lib/types';
import { Icon } from './icons';

/** Anything broken outside the code (expired logins, keys, quota, worker not running), worst first. One line when all is well. */
export function HealthPanel({ checks, failed24h, channels, next }: { next: string | null; checks: SystemCheck[]; failed24h: { agent: string; summary: string | null; started_at: string; channel_id: string | null }[]; channels: { id: string; name: string }[] }) {
  const problems = checks.filter((c) => c.status !== 'ok').sort((a, b) => Number(b.status === 'error') - Number(a.status === 'error'));
  const fine = checks.filter((c) => c.status === 'ok');
  const worst = problems.some((c) => c.status === 'error') ? 'error' : problems.length ? 'warn' : 'ok';
  const name = (id: string | null) => channels.find((c) => c.id === id)?.name;
  return (
    <section id="health" className="health" aria-label="System health">
      {problems.map((c) => (
        <details key={c.key} className={`alarm ${c.status}`}>
          <summary><span className="alarm-ic"><Icon name="alert" size={18} /></span><span className="alarm-t"><b>{c.area}</b> <span className="faint">{ago(c.updated_at)} ago</span><span className="clamp">{c.message}</span></span><span className="chev"><Icon name="chevron" size={18} /></span></summary>
          {c.fix && <p className="fix"><b>Fix:</b> {c.fix}</p>}
        </details>
      ))}
      <details className="allgood">
        <summary>
          <span className={`okdot ${worst}`}><Icon name="check" size={14} /></span>
          {worst === 'ok' ? 'Everything is working' : `${fine.length} working`}
          {failed24h.length > 0 && <span className="faint">{failed24h.length} failed step{failed24h.length > 1 ? 's' : ''} today</span>}
          {next && <span className="faint num" style={{ marginLeft: 'auto', fontWeight: 500 }}>{next}</span>}
          <span className="chev" style={next ? { marginLeft: 0 } : undefined}><Icon name="chevron" size={18} /></span>
        </summary>
        {failed24h.length > 0 && <ul className="checks">{failed24h.map((f, i) => (
          <li key={i}><Icon name="close" size={15} /><div><b style={{ textTransform: 'capitalize' }}>{f.agent}</b>{name(f.channel_id) ? ` · ${name(f.channel_id)}` : ''} <span className="faint">{ago(f.started_at)}</span><p className="muted">{f.summary} {f.channel_id && <Link href={`/channels/${f.channel_id}/activity?failed=1`}>See it</Link>}</p></div></li>
        ))}</ul>}
        <ul className="checks ok">{fine.map((c) => <li key={c.key}><Icon name="check" size={15} /><div><b>{c.area}</b><p className="muted">{c.message}</p></div></li>)}</ul>
      </details>
    </section>
  );
}
