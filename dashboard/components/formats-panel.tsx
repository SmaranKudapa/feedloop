import { ago, compact } from '@/lib/format';
import type { ChannelFormat } from '@/lib/types';
import { AgentButton, FormatButtons } from '@/components/client';

const STATUS: Record<ChannelFormat['status'], { label: string; cls: string }> = {
  active: { label: 'Active', cls: 'live' }, experimental: { label: 'Testing', cls: 'test' }, faded: { label: 'Fading out', cls: 'wait' }, retired: { label: 'Retired', cls: '' },
};
const ORIGIN = { builtin: 'Built in', variant: 'Remix', generated: 'AI-invented' } as const;

/** Every format this channel has tried: what it is, how it's doing, and what the strategist decided. */
export function FormatsPanel({ channelId, rows }: { channelId: string; rows: ChannelFormat[] }) {
  const live = rows.filter((r) => r.status !== 'retired');
  const retired = rows.filter((r) => r.status === 'retired' && (r.posted > 0 || r.format.origin !== 'builtin'));
  const Row = ({ r }: { r: ChannelFormat }) => {
    const s = STATUS[r.status];
    return (
      <li className={`fmt-row ${r.status}`}>
        <div className="fmt-main">
          <div className="row" style={{ gap: 8 }}>
            <b>{r.format.label}</b>
            <span className={`tag ${s.cls}`}>{s.label}</span>
            <span className="faint" style={{ fontSize: 12 }}>{ORIGIN[r.format.origin]}{r.format.origin !== 'builtin' && r.format.created_at ? ` · ${ago(r.format.created_at)} ago` : ''}</span>
            {r.locked && <span className="faint" style={{ fontSize: 12 }}>· your call</span>}
          </div>
          <p className="muted" style={{ fontSize: 13.5, marginTop: 2 }}>{r.format.pitch}</p>
          {r.reason && <p className="fmt-why">{r.reason}</p>}
        </div>
        <div className="fmt-share" title="Share of upcoming videos">
          <span className="kb"><i style={{ width: `${r.weight * 100}%`, background: r.status === 'experimental' ? 'var(--test)' : r.status === 'faded' ? 'var(--hold)' : 'var(--ball)' }} /></span>
          <span className="num">{Math.round(r.weight * 100)}%</span>
        </div>
        <div className="fmt-stats num">
          <span title={r.posted > r.videos ? `${r.videos} of ${r.posted} are a day old and count toward its results; the rest are judged once they’re a day old.` : undefined}><b>{r.posted}</b> posted</span>
          <span>{r.avg_views != null ? <><b>{compact(r.avg_views)}</b> avg</> : '–'}</span>
          <span className={r.lift == null ? 'faint' : r.lift >= 0 ? 'up' : 'down'}>{r.lift == null ? (r.posted ? 'judged after 24h' : 'no verdict yet') : `${r.lift >= 0 ? '+' : ''}${Math.round(r.lift * 100)}% vs avg`}</span>
        </div>
        <div className="fmt-actions">
          {r.format.sample_url && /\.mp4/.test(r.format.sample_url) && <a className="btn ghost sm" href={r.format.sample_url} target="_blank" rel="noreferrer">Test video</a>}
          <FormatButtons channelId={channelId} formatId={r.format_id} status={r.status} locked={r.locked} />
        </div>
      </li>
    );
  };
  return (
    <section className="panel" aria-labelledby="fmts-h">
      <div className="panel-head">
        <h2 id="fmts-h">Formats</h2>
        <AgentButton channelId={channelId} type="invent_format">Invent one now</AgentButton>
      </div>
      <p className="muted" style={{ fontSize: 13.5, marginBottom: 14, maxWidth: '75ch' }}>
        Fully automatic. The Format Lab invents a new format whenever fewer than 4 are in rotation, views slide, or a week passes without an experiment. Each new one is tested in a sandbox, then gets ~12% of videos for 4 videos. If it beats the channel average it becomes active; if not it’s retired. Active formats that fall clearly below average fade out and are retired after a week.
      </p>
      <ul className="fmt-list">{live.map((r) => <Row key={r.format_id} r={r} />)}</ul>
      {retired.length > 0 && (
        <details className="fmt-retired">
          <summary>{retired.length} retired</summary>
          <ul className="fmt-list">{retired.map((r) => <Row key={r.format_id} r={r} />)}</ul>
        </details>
      )}
    </section>
  );
}
