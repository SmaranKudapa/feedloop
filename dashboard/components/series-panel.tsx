import type { SeriesRow } from '@/lib/data';

const STATUS: Record<string, string> = { queued: 'Queued', ideating: 'Planning', rendering: 'Making', awaiting_approval: 'Waiting', scheduled: 'Scheduled', publishing: 'Posting', published: 'Posted' };

/** Series on this channel: each one's episodes in order, what's posted, and what comes next. */
export function SeriesPanel({ rows, tz }: { rows: SeriesRow[]; tz: string }) {
  const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-US', { timeZone: tz, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
  return (
    <section className="panel" aria-labelledby="series-h">
      <div className="panel-head">
        <h2 id="series-h">Series</h2>
        <span className="muted" style={{ fontSize: 13 }}>{rows.filter((r) => r.status === 'active').length} running</span>
      </div>
      <p className="muted" style={{ fontSize: 13.5, marginBottom: 14, maxWidth: '75ch' }}>
        A series is a run of videos that belong together, like a tournament. Its episodes post in order, one at a time, mixed in with normal videos (never two in a row).
      </p>
      {rows.length === 0 && <p className="faint" style={{ fontSize: 13.5 }}>No series yet.</p>}
      <div className="stack" style={{ gap: 12 }}>
        {rows.map((s) => {
          const posted = s.episodes.filter((e) => e.status === 'published').length;
          const waiting = s.episodes.find((e) => e.status !== 'published');
          return (
            <div key={s.id} className="series-card">
              <div className="row" style={{ gap: 8, justifyContent: 'space-between' }}>
                <b>{s.title}</b>
                <span className={`tag ${s.status === 'active' ? 'live' : 'test'}`}>{s.status === 'active' ? 'Running' : s.status === 'done' ? 'Finished' : 'Stopped'}</span>
              </div>
              <p className="faint" style={{ fontSize: 12.5, margin: '4px 0 8px' }}>
                {posted}{s.total_episodes ? ` of ${s.total_episodes}` : ''} posted
                {s.status === 'active' && (waiting ? ` · next up: part ${waiting.episode ?? '?'} (${(STATUS[waiting.status] ?? waiting.status).toLowerCase()})` : ' · the next part is made after another video')}
                {s.data?.champion ? ` · champion: ${s.data.champion}` : ''}
              </p>
              {s.episodes.length > 0 && (
                <ol className="series-eps">
                  {s.episodes.map((e) => (
                    <li key={e.id}>
                      <span className="num faint">{e.episode ?? '?'}.</span> {e.title ?? 'Planning…'}
                      <span className="faint" style={{ marginLeft: 6, fontSize: 12 }}>{STATUS[e.status] ?? e.status}{e.status === 'published' ? ` ${when(e.published_at)}` : e.status === 'scheduled' ? ` for ${when(e.scheduled_for)}` : ''}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
