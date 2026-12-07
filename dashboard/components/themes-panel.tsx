import { compact } from '@/lib/format';
import type { IdeaDim, Theme } from '@/lib/types';
import { AgentButton } from '@/components/client';

const STATUS: Record<Theme['status'], { label: string; cls: string }> = {
  active: { label: 'Active', cls: 'live' }, experimental: { label: 'Testing', cls: 'test' }, faded: { label: 'Fading out', cls: 'wait' }, retired: { label: 'Retired', cls: '' },
};

/** One-format channels: the idea themes being tested in place of formats (worker/src/agents/themes.ts). */
export function ThemesPanel({ channelId, formatLabel, themes, dims }: { channelId: string; formatLabel: string; themes: Theme[]; dims: IdeaDim[] }) {
  const live = themes.filter((t) => t.status !== 'retired');
  const retired = themes.filter((t) => t.status === 'retired');
  const Row = ({ t }: { t: Theme }) => {
    const s = STATUS[t.status];
    return (
      <li className={`fmt-row ${t.status}`}>
        <div className="fmt-main">
          <div className="row" style={{ gap: 8 }}><b>{t.label}</b><span className={`tag ${s.cls}`}>{s.label}</span></div>
          <p className="muted" style={{ fontSize: 13.5, marginTop: 2 }}>{t.brief}</p>
          {t.reason && <p className="fmt-why">{t.reason}</p>}
        </div>
        <div className="fmt-share" title="Share of upcoming videos">
          <span className="kb"><i style={{ width: `${t.weight * 100}%`, background: t.status === 'experimental' ? 'var(--test)' : t.status === 'faded' ? 'var(--hold)' : 'var(--ball)' }} /></span>
          <span className="num">{Math.round(t.weight * 100)}%</span>
        </div>
        <div className="fmt-stats num">
          <span><b>{t.videos}</b> videos</span>
          <span>{t.avg_views != null && t.videos ? <><b>{compact(t.avg_views)}</b> avg</> : '–'}</span>
          <span className={t.lift == null ? 'faint' : t.lift >= 0 ? 'up' : 'down'}>{t.lift == null ? 'no verdict yet' : `${t.lift >= 0 ? '+' : ''}${Math.round(t.lift * 100)}% vs avg`}</span>
        </div>
      </li>
    );
  };
  return (
    <section className="panel" aria-labelledby="themes-h">
      <div className="panel-head">
        <h2 id="themes-h">Idea themes</h2>
        <AgentButton channelId={channelId} type="invent_format">Suggest a theme now</AgentButton>
      </div>
      <p className="muted" style={{ fontSize: 13.5, marginBottom: 14, maxWidth: '75ch' }}>
        Every video on this channel is a {formatLabel}, so the strategist tests kinds of ideas instead of formats. The Idea Lab adds a new theme whenever fewer than 4 are in rotation, views slide, or a week passes without one on trial. A new theme gets ~12% of videos for 4 videos: if it beats the channel average it becomes active, if not it’s retired. Active themes that fall clearly below average fade out.
      </p>
      {live.length ? <ul className="fmt-list">{live.map((t) => <Row key={t.id} t={t} />)}</ul>
        : <p className="muted">No themes yet. The Idea Lab picks the first ones before the next video is made.</p>}
      {dims.length > 0 && <p className="hint" style={{ marginTop: 12 }}>Each idea is also tagged by {dims.map((d) => d.label.toLowerCase()).join(', ')}. The “What moves the numbers” table shows which tags beat the average.</p>}
      {retired.length > 0 && (
        <details className="fmt-retired">
          <summary>{retired.length} retired</summary>
          <ul className="fmt-list">{retired.map((t) => <Row key={t.id} t={t} />)}</ul>
        </details>
      )}
    </section>
  );
}
