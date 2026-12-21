import type { CountryBallRow } from '@/lib/data';
import { videosText } from '@/components/characters-panel';

/** Fun Sims: every country ball that has competed in a made video, most used first. */
export function CountryPanel({ rows }: { rows: CountryBallRow[] }) {
  return (
    <section className="panel" aria-labelledby="balls-h">
      <div className="panel-head">
        <h2 id="balls-h">Country balls</h2>
        <span className="muted" style={{ fontSize: 13 }}>{rows.length}</span>
      </div>
      {rows.length ? (
        <ul className="cast-grid">
          {rows.map((r) => (
            <li key={r.code}>
              <div className="ball-img" style={{ borderColor: r.color }}>
                <img src={`/flags/${r.code}.svg`} alt={`Flag of ${r.label}`} loading="lazy" />
              </div>
              <b style={{ fontSize: 13.5 }}>{r.label}</b>
              <p className="faint" style={{ fontSize: 12, marginTop: 2 }}>{videosText(r.videos)}</p>
            </li>
          ))}
        </ul>
      ) : <p className="faint" style={{ fontSize: 13 }}>None yet.</p>}
    </section>
  );
}
