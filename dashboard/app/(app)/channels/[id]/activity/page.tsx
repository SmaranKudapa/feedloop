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
    <section aria-label="Activity">
      <nav className="filters" aria-label="Filter activity">
        <Link href={href(undefined, failed === '1')} scroll={false} className={!agent ? 'on' : ''}>All</Link>
        <Link href={href(agent, failed !== '1')} scroll={false} className={failed === '1' ? 'on bad' : ''}>Failed</Link>
        {AGENTS.map((a) => <Link key={a.key} href={href(a.key, failed === '1')} scroll={false} className={agent === a.key ? 'on' : ''}><i className="pdot" style={{ background: a.color }} />{a.name}</Link>)}
      </nav>
      <RunLog runs={runs} tz={tz} />
    </section>
  );
}
