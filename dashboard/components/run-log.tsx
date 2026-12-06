import Link from 'next/link';
import { agentColor, AGENTS } from '@/lib/game';
import { ago, DISPLAY_TZ } from '@/lib/format';
import type { RunWithEvents } from '@/lib/types';

const isPlain = (v: unknown) => v == null || ['string', 'number', 'boolean'].includes(typeof v);

/** Renders whatever an agent attached to a step: lists, records, code, URLs. */
export function Detail({ value, depth = 0 }: { value: unknown; depth?: number }) {
  if (value == null) return null;
  if (typeof value === 'string') {
    if (/^https?:\/\//.test(value)) return <a href={value} target="_blank" rel="noreferrer" className="dlink">{value}</a>;
    if (value.length > 160 || value.includes('\n')) return <pre className="dpre">{value}</pre>;
    return <span>{value}</span>;
  }
  if (typeof value !== 'object') return <span className="num">{String(value)}</span>;
  if (Array.isArray(value)) {
    if (value.every(isPlain)) return <span>{value.map(String).join(', ')}</span>;
    return <ol className="dlist">{value.map((v, i) => <li key={i}><Detail value={v} depth={depth + 1} /></li>)}</ol>;
  }
  if (depth > 3) return <pre className="dpre">{JSON.stringify(value, null, 2)}</pre>;
  return (
    <dl className="dkv">
      {Object.entries(value as Record<string, unknown>).filter(([, v]) => v != null && v !== '').map(([k, v]) => (
        <div key={k} className={isPlain(v) && String(v).length < 120 ? 'inline' : ''}>
          <dt>{k.replace(/_/g, ' ')}</dt>
          <dd>{k === 'code' && typeof v === 'string' ? <details><summary>Show code ({v.split('\n').length} lines)</summary><pre className="dpre">{v}</pre></details> : <Detail value={v} depth={depth + 1} />}</dd>
        </div>
      ))}
    </dl>
  );
}

/** One row per agent run; open it to see every step it took and what it produced. */
export function RunLog({ runs, compact = false, channelId }: { runs: RunWithEvents[]; compact?: boolean; channelId?: string }) {
  if (!runs.length) return <p className="muted">Nothing yet. Once the worker runs, every step the agents take shows up here.</p>;
  return (
    <ol className="runs">
      {runs.map((r) => {
        const secs = r.finished_at ? Math.round((+new Date(r.finished_at) - +new Date(r.started_at)) / 1000) : null;
        const steps = r.events.filter((e) => e.message !== r.summary || e.detail != null);
        const name = AGENTS.find((a) => a.key === r.agent)?.name ?? r.agent;
        return (
          <li key={r.id} className={`run ${r.status}`}>
            <details>
              <summary>
                <span className="rdot" style={{ background: agentColor(r.agent) }} aria-hidden="true" />
                <span className="rbody">
                  <span className="rhead"><b style={{ color: agentColor(r.agent) }}>{name}</b>
                    <span className={`tag ${r.status === 'running' ? 'live' : r.status === 'failed' ? 'bad' : ''}`}>{r.status === 'running' ? 'Working' : r.status === 'failed' ? 'Failed' : 'Done'}</span>
                    <span className="faint mono">{ago(r.started_at)} ago{secs != null ? ` · ${secs < 90 ? `${secs}s` : `${Math.round(secs / 60)}m`}` : ''}</span>
                  </span>
                  <span className={`rsum ${compact ? 'clamp' : ''}`}>{r.summary || r.events.at(-1)?.message || '…'}</span>
                </span>
                <span className="rmore" aria-hidden="true">{steps.length ? `${steps.length} step${steps.length > 1 ? 's' : ''}` : 'details'}</span>
              </summary>
              <ol className="steps">
                {r.events.map((e) => (
                  <li key={e.id} className={e.level}>
                    <time className="mono faint">{new Date(e.created_at).toLocaleTimeString('en-US', { timeZone: DISPLAY_TZ, hour: 'numeric', minute: '2-digit', second: '2-digit' })}</time>
                    <div>
                      <p className="smsg">{e.message}</p>
                      {e.detail != null && <div className="sdetail"><Detail value={e.detail} /></div>}
                    </div>
                  </li>
                ))}
              </ol>
            </details>
          </li>
        );
      })}
      {compact && channelId && <li className="runs-more"><Link href={`/channels/${channelId}/activity`}>See full activity history →</Link></li>}
    </ol>
  );
}
