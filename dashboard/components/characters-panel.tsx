import type { StoryAssetRow, StoryCharacterRow } from '@/lib/data';
import SEED from '@/lib/seed-characters.json';
import { CastImage } from '@/components/cast-image';

export const videosText = (n: number) => `${n} video${n === 1 ? '' : 's'}`;

const KIND_LABEL: Record<string, string> = { items: 'Objects and weapons', props: 'Props, animals and vehicles', scenes: 'Places', moods: 'Colour moods', poses: 'Poses', acts: 'Animations', crowds: 'Crowds' };

/**
 * Guru Tales: every saved character design, drawn the way the videos draw it, and the story library.
 * Characters the ideator designs are added here; the starting cast shows from the code until the first story is planned.
 */
export function CharactersPanel({ rows, assets }: { rows: StoryCharacterRow[]; assets: StoryAssetRow[] }) {
  const saved = rows.length > 0;
  const list = saved
    ? rows.map((r) => ({ key: r.key, name: r.character?.name ?? r.key, from: r.character?.from, about: r.character?.about, img: r.portrait_url ?? (SEED.some((s) => s.key === r.key) ? `/characters/${r.key}.png` : null), isNew: r.created_by !== 'seed', uses: r.uses }))
    : SEED.map((s) => ({ key: s.key, name: s.name, from: s.from, about: s.about, img: `/characters/${s.key}.png`, isNew: false, uses: 0 }));
  list.sort((a, b) => b.uses - a.uses); // most videos first (ties keep the cast order)
  const invented = list.filter((c) => c.isNew).length;
  const byKind = Object.entries(KIND_LABEL).map(([k, label]) => [label, assets.filter((a) => a.kind === k)] as const).filter(([, a]) => a.length);
  return (
    <section className="panel" aria-labelledby="chars-h">
      <div className="panel-head">
        <h2 id="chars-h">Characters</h2>
        <span className="muted" style={{ fontSize: 13 }}>{list.length}{invented ? `, ${invented} by the agents` : ''}</span>
      </div>
      <ul className="cast-grid">
        {list.map((c) => (
          <li key={c.key} title={c.about}>
            {c.img ? <CastImage src={c.img} alt={`${c.name}, as drawn in the videos`} /> : <div className="cast-img"><span aria-hidden="true">{c.name.slice(0, 1)}</span></div>}
            <div className="row" style={{ gap: 6, justifyContent: 'center' }}><b style={{ fontSize: 13.5 }}>{c.name}</b>{c.isNew && <span className="tag test">New</span>}</div>
            <p className="faint" style={{ fontSize: 12, marginTop: 2 }}>{videosText(c.uses)}</p>
          </li>
        ))}
      </ul>
      <h3 style={{ fontSize: 15, marginTop: 20, marginBottom: 6 }}>Story library</h3>
      {byKind.length ? (
        <div className="told">
          {byKind.map(([label, items]) => (
            <details key={label}><summary>{label} <span className="faint num">{items.length}</span></summary>
              <p className="chips">{items.map((a) => <span key={a.key} className="tag">{a.asset?.name ?? a.key.replace(/_/g, ' ')}</span>)}</p>
            </details>
          ))}
        </div>
      ) : <p className="faint">Empty so far.</p>}
    </section>
  );
}
