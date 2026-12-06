import Link from 'next/link';
import { ago } from '@/lib/format';
import type { SystemCheck } from '@/lib/types';
import { AlertsForm } from './alerts-form';

const ICON = { ok: '✓', warn: '!', error: '✕' } as const;

/** Anything broken outside the code (expired logins, keys, quota, worker not running), worst first. */
export function HealthPanel({ checks, failed24h, channels, alerts }: { alerts?: { ntfy_topic: string | null; email: string | null; telegram: { bot: string | null; connected: boolean } }; checks: SystemCheck[]; failed24h: { agent: string; summary: string | null; started_at: string; channel_id: string | null }[]; channels: { id: string; name: string }[] }) {
  const problems = checks.filter((c) => c.status !== 'ok');
  const fine = checks.filter((c) => c.status === 'ok');
  const worst = problems.some((c) => c.status === 'error') ? 'error' : problems.length ? 'warn' : 'ok';
  const name = (id: string | null) => channels.find((c) => c.id === id)?.name;
  return (
    <section id="health" className={`panel health ${worst}`} aria-labelledby="health-h">
      <div className="panel-head">
        <h2 id="health-h">System health</h2>
        <span className={`tag ${worst === 'ok' ? 'live' : worst === 'warn' ? 'wait' : 'bad'}`}>
          {worst === 'ok' ? 'All systems working' : `${problems.length} issue${problems.length > 1 ? 's' : ''} need${problems.length > 1 ? '' : 's'} attention`}
        </span>
      </div>
      {problems.length > 0 && (
        <ul className="checks">
          {problems.map((c) => (
            <li key={c.key} className={c.status}>
              <span className="ci" aria-hidden="true">{ICON[c.status]}</span>
              <div>
                <div className="row" style={{ gap: 8 }}><b>{c.area}</b>{c.channel_id && name(c.channel_id) && <span className="faint" style={{ fontSize: 12 }}>{name(c.channel_id)}</span>}<span className="faint" style={{ fontSize: 12 }}>· {ago(c.updated_at)} ago</span></div>
                <p>{c.message}</p>
                {c.fix && <p className="fix"><b>Fix:</b> {c.fix}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {failed24h.length > 0 && (
        <details className="failed">
          <summary>{failed24h.length} agent step{failed24h.length > 1 ? 's' : ''} failed in the last 24 hours</summary>
          <ul>{failed24h.map((f, i) => (
            <li key={i}><span className="mono faint">{ago(f.started_at)}</span> <b style={{ textTransform: 'capitalize' }}>{f.agent}</b>{f.channel_id && name(f.channel_id) ? ` · ${name(f.channel_id)}` : ''}: {f.summary}{f.channel_id && <> · <Link href={`/channels/${f.channel_id}/activity?failed=1`}>details</Link></>}</li>
          ))}</ul>
        </details>
      )}
      <details className="okchecks" open={problems.length === 0}>
        <summary>{fine.length} working</summary>
        <ul className="checks compact">{fine.map((c) => (
          <li key={c.key} className="ok"><span className="ci" aria-hidden="true">✓</span><div><b>{c.area}</b> <span className="muted">{c.message}</span></div></li>
        ))}</ul>
      </details>
      {alerts && <AlertsForm topic={alerts.ntfy_topic} email={alerts.email} telegram={alerts.telegram} />}
    </section>
  );
}
