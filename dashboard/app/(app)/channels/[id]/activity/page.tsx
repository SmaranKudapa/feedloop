import Link from 'next/link';
import { getRuns } from '@/lib/data';
import { getTimezone } from '@/lib/settings';
import { AGENTS } from '@/lib/game';
import { RunLog } from '@/components/run-log';

export default async function Activity({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ agent?: string; failed?: string }> }) {
  const { id } = await params;
  const { agent, failed } = await searchParams;
  const [runs, tz] = await Promise.all([getRuns(id, { limit: 150, agent, failed: failed === '1' }), getTimezone()]);
  const href = (a?: string, f?: boolean) => `?${new URLSearchParams({ ...(a ? { agent: a } : {}), ...(f ? { failed: '1' } : {}) })}`;
  return (
    <section className="panel" aria-labelledby="act-h">
      <div className="panel-head">
        <h2 id="act-h">Everything the agents did</h2>
        <span className="muted" style={{ fontSize: 13 }}>Open any row to see each step, what it read and what it produced</span>
      </div>
      <nav className="filters" aria-label="Filter activity">
        <Link href={href(undefined, failed === '1')} className={!agent ? 'on' : ''}>All agents</Link>
        {AGENTS.map((a) => <Link key={a.key} href={href(a.key, failed === '1')} className={agent === a.key ? 'on' : ''}>{a.name}</Link>)}
        <span className="sep" />
        <Link href={href(agent, failed !== '1')} className={failed === '1' ? 'on bad' : ''}>Failures only</Link>
      </nav>
      <RunLog runs={runs} tz={tz} />
    </section>
  );
}
