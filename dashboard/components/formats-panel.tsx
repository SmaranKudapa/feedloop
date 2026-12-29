import { ago, compact } from '@/lib/format';
import { GONE, type ChannelFormat, type IdeaDim, type Theme } from '@/lib/types';
import { AgentButton, FormatButtons } from '@/components/client';
import { Icon } from '@/components/icons';
import { Empty, Info } from '@/components/ui';

const STATUS: Record<ChannelFormat['status'], { label: string; cls: string; bar: string }> = {
  active: { label: 'Active', cls: 'live', bar: 'var(--ball)' }, experimental: { label: 'Testing', cls: 'test', bar: 'var(--test)' }, faded: { label: 'Fading out', cls: 'wait', bar: 'var(--hold)' }, retired: { label: 'Retired', cls: '', bar: 'var(--faint)' },
};
const ORIGIN = { builtin: 'Built in', variant: 'Remix', generated: 'AI-invented' } as const;

interface Entry { id: string; label: string; pitch: string; reason: string | null; status: ChannelFormat['status']; weight: number; videos: number; avg: number | null; lift: number | null; locked?: boolean; gone?: boolean; note?: string; actions?: React.ReactNode }

/** One format or theme: its share of upcoming videos and how it does against the channel. Opens for the why. */
function Row({ e }: { e: Entry }) {
  const s = STATUS[e.status];
  return (
    <li className={`fmt ${e.status}`}>
      <details>
        <summary>
          <span className="fmt-share num" title="Share of upcoming videos">{Math.round(e.weight * 100)}%</span>
          <span className="fmt-name"><b>{e.label}</b>{e.status !== 'active' && <span className={`tag ${s.cls}`}>{e.gone ? 'Retired for good' : s.label}</span>}{e.locked && <Icon name="lock" size={15} />}</span>
          <span className={`fmt-lift num ${e.lift == null ? 'faint' : e.lift >= 0 ? 'up' : 'down'}`} title="Viewer reaction against this channel’s average">{e.lift == null ? (e.videos ? 'No verdict' : 'New') : `${e.lift >= 0 ? '+' : ''}${Math.round(e.lift * 100)}%`}</span>
          <span className="chev"><Icon name="chevron" size={18} /></span>
          <span className="kb"><i style={{ width: `${e.weight * 100}%`, background: s.bar }} /></span>
        </summary>
        <div className="fmt-more">
          <p className="num"><b>{e.videos}</b> video{e.videos === 1 ? '' : 's'}{e.avg != null && e.videos > 0 && <>, <b>{compact(e.avg)}</b> average views</>}{e.note && <span className="faint">, {e.note}</span>}</p>
          <p>{e.pitch}</p>
          {e.reason && <p className="muted">{e.reason}</p>}
          {e.actions && <div className="row">{e.actions}</div>}
        </div>
      </details>
    </li>
  );
}

function Panel({ channelId, title, button, about, live, retired }: { channelId: string; title: string; button: string; about: string; live: Entry[]; retired: Entry[] }) {
  return (
    <section className="panel" aria-labelledby="fmts-h">
      <div className="panel-head">
        <h2 id="fmts-h">{title}</h2><Info id="i-fmts" title={title}>{about}</Info>
        <AgentButton channelId={channelId} type="invent_format">{button}</AgentButton>
      </div>
      {live.length ? <ul className="fmts">{live.map((e) => <Row key={e.id} e={e} />)}</ul> : <Empty icon="shuffle">None yet.</Empty>}
      {retired.length > 0 && <details className="morerows"><summary>{retired.length} retired</summary><ul className="fmts">{retired.map((e) => <Row key={e.id} e={e} />)}</ul></details>}
    </section>
  );
}

/** Every format this channel has tried: what it is, how it's doing, and what the strategist decided. */
export function FormatsPanel({ channelId, rows }: { channelId: string; rows: ChannelFormat[] }) {
  const entry = (r: ChannelFormat): Entry => ({
    id: r.format_id, label: r.format.label, pitch: r.format.pitch, reason: r.reason, status: r.status, weight: r.weight, videos: r.videos, avg: r.avg_views, lift: r.lift, locked: r.locked && r.status !== 'retired', gone: r.reason === GONE,
    note: r.format.origin === 'builtin' ? undefined : `${ORIGIN[r.format.origin]}${r.format.created_at ? ` ${ago(r.format.created_at)} ago` : ''}`,
    actions: <>
      {r.format.sample_url && /\.mp4/.test(r.format.sample_url) && <a className="btn sm" href={r.format.sample_url} target="_blank" rel="noreferrer"><Icon name="play" size={15} fill />Test video</a>}
      {r.reason !== GONE && <FormatButtons channelId={channelId} formatId={r.format_id} status={r.status} locked={r.locked} label={r.format.label} />}
    </>,
  });
  return <Panel channelId={channelId} title="Formats" button="Invent one" about="The % is each format’s share of upcoming videos. New formats get a 4-video trial, winners stay, and weak ones fade out. Lock one in to keep it whatever its results."
    live={rows.filter((r) => r.status !== 'retired').map(entry)} retired={rows.filter((r) => r.status === 'retired' && (r.videos > 0 || r.format.origin !== 'builtin')).map(entry)} />;
}

/** One-format channels: the idea themes being tested in place of formats (worker/src/agents/themes.ts). */
export function ThemesPanel({ channelId, formatLabel, themes, dims }: { channelId: string; formatLabel: string; themes: Theme[]; dims: IdeaDim[] }) {
  const entry = (t: Theme): Entry => ({ id: t.id, label: t.label, pitch: t.brief, reason: t.reason ?? null, status: t.status, weight: t.weight, videos: t.videos, avg: t.avg_views ?? null, lift: t.lift ?? null });
  return <Panel channelId={channelId} title="Idea themes" button="Suggest one"
    about={`Every video here is a ${formatLabel}, so kinds of ideas are tested instead of formats. New themes get a 4-video trial, winners stay, and weak ones fade out.${dims.length ? ` Ideas are also tagged by ${dims.map((d) => d.label.toLowerCase()).join(', ')}.` : ''}`}
    live={themes.filter((t) => t.status !== 'retired').map(entry)} retired={themes.filter((t) => t.status === 'retired').map(entry)} />;
}
