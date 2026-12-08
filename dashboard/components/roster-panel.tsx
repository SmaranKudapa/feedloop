import type { MathBallRow } from '@/lib/data';

/** Plain text for a ball symbol: e^{x} -> eˣ, sqrt{2} -> √2, frac{d}{dx} -> d/dx (same rules as the worker). */
const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', n: 'ⁿ', x: 'ˣ', i: 'ⁱ', '+': '⁺', '-': '⁻' };
const SUB: Record<string, string> = { '0': '₀', '1': '₁', '2': '₂', n: 'ₙ', x: 'ₓ', i: 'ᵢ' };
export function plainSymbol(s: string) {
  return s
    .replace(/frac\{([^}]*)\}\{([^}]*)\}/g, '$1/$2')
    .replace(/sqrt\{([^}]*)\}/g, (_, a: string) => `√${a.length > 1 ? `(${a})` : a}`)
    .replace(/\^\{([^}]*)\}/g, (_, a: string) => ([...a].every((c) => SUP[c]) ? [...a].map((c) => SUP[c]).join('') : `^(${a})`))
    .replace(/_\{([^}]*)\}/g, (_, a: string) => ([...a].every((c) => SUB[c]) ? [...a].map((c) => SUB[c]).join('') : `_(${a})`));
}

/** Math War: every saved math ball, its moves and its record. New balls the ideator invents show up here. */
export function RosterPanel({ rows }: { rows: MathBallRow[] }) {
  const invented = rows.filter((r) => r.created_by !== 'seed').length;
  return (
    <section className="panel" aria-labelledby="roster-h">
      <div className="panel-head">
        <h2 id="roster-h">Math ball roster</h2>
        <span className="muted" style={{ fontSize: 13 }}>{rows.length} balls{invented ? ` · ${invented} invented by the agents` : ''}</span>
      </div>
      <p className="muted" style={{ fontSize: 13.5, marginBottom: 14, maxWidth: '75ch' }}>
        Every ball is saved and reused. When an idea needs a ball that isn&apos;t here, the ideator invents it and it&apos;s added to this list for later videos. A matchup never repeats. {rows.length ? '' : 'The starting balls are added the first time a video is planned.'}
      </p>
      {rows.length > 0 && (
        <ul className="roster">
          {rows.map((r) => (
            <li key={r.key} title={r.ball.concept}>
              <span className="roster-sym" style={{ color: r.ball.color, borderColor: r.ball.color }}>{plainSymbol(r.ball.symbol)}</span>
              <div style={{ minWidth: 0 }}>
                <div className="row" style={{ gap: 6 }}>
                  <b style={{ fontSize: 14 }}>{r.ball.name}</b>
                  {r.created_by !== 'seed' && <span className="tag test">New</span>}
                </div>
                <p className="faint" style={{ fontSize: 12.5, marginTop: 2 }}>{r.ball.abilities.map((a) => a.name).join(' · ')}{r.ball.passive ? ` · ${r.ball.passive.name}` : ''}</p>
              </div>
              <span className="num faint" style={{ fontSize: 12.5, whiteSpace: 'nowrap' }}>{r.uses ? `${r.wins}W ${r.losses}L` : 'unused'}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
