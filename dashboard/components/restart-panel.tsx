import type { Restart, RestartRow } from '@/lib/restart';

const show = (v: number | null, r: RestartRow) => (v == null ? '–' : `${v.toLocaleString('en-US', { maximumFractionDigits: r.digits })}${r.unit}`);
const TAG = { waiting: ['wait', 'Not started'], early: ['test', 'Too early'], better: ['live', 'Better'], worse: ['bad', 'Worse'], same: ['', 'About the same'] } as const;

/** Math War: did starting over (one attack per ball, plain-English titles, new look) help? */
export function RestartPanel({ r }: { r: Restart }) {
  const [tone, word] = r.started && !r.on ? (['', 'Switched back'] as const) : TAG[r.verdict];
  return (
    <section className="panel" aria-labelledby="restart-h">
      <div className="panel-head"><h2 id="restart-h">Before and after the restart</h2><span className={`tag ${tone}`}>{word}</span></div>
      <p className="muted" style={{ marginBottom: 12 }}>{r.note}</p>
      <table>
        <thead><tr><th scope="col">At 7 days old</th><th scope="col">Before</th><th scope="col">After</th></tr></thead>
        <tbody>
          {r.rows.map((x) => {
            const d = x.before && x.after != null ? Math.round((x.after / x.before - 1) * 100) : null;
            return <tr key={x.label}><td>{x.label}</td><td className="num">{show(x.before, x)}</td><td className="num"><b>{show(x.after, x)}</b>{d != null && <span className="faint"> {d > 0 ? '+' : ''}{d}%</span>}</td></tr>;
          })}
          <tr><td>Videos counted</td><td className="num">{r.n[0]}</td><td className="num">{r.n[1]}</td></tr>
        </tbody>
      </table>
    </section>
  );
}
