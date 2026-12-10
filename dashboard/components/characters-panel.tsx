import type { StoryAssetRow, StoryCharacterRow } from '@/lib/data';
import SEED from '@/lib/seed-characters.json';
import { CastImage } from '@/components/cast-image';

export const videosText = (n: number) => `In ${n} video${n === 1 ? '' : 's'}`;

const KIND_LABEL: Record<string, string> = { items: 'Objects and weapons', props: 'Props, animals and vehicles', scenes: 'Places', moods: 'Colour moods', poses: 'Poses', acts: 'Animations', crowds: 'Crowds' };

/**
 * Guru Tales: every saved character design, drawn the way the videos draw it, and the story library.
 * Characters the ideator designs are added here; the starting cast shows from the code until the first story is planned.
 */
export function CharactersPanel({ rows, assets }: { rows: StoryCharacterRow[]; assets: StoryAssetRow[] }) {
  const saved = rows.length > 0;
  const list = saved
    ? rows.map((r) => ({ key: r.key, name: r.character?.name ?? r.key, from: r.character?.from, about: r.character?.about, img: r.portrait_url ?? (SEED.some((s) => s.key === r.key) ? `/characters/${r.key}.png` : null), anim: r.portrait_url ? r.portrait_url.replace(/\.png(\?|$)/, '.webp$1') : null, tap: r.portrait_url ? r.portrait_url.replace(/\.png(\?|$)/, '-tap.webp$1') : null, isNew: r.created_by !== 'seed', uses: r.uses }))
    : SEED.map((s) => ({ key: s.key, name: s.name, from: s.from, about: s.about, img: `/characters/${s.key}.png`, anim: null as string | null, tap: null as string | null, isNew: false, uses: 0 }));
  const invented = list.filter((c) => c.isNew).length;
  const byKind = Object.entries(KIND_LABEL).map(([k, label]) => [label, assets.filter((a) => a.kind === k)] as const).filter(([, a]) => a.length);
  return (
    <section className="panel" aria-labelledby="chars-h">
      <div className="panel-head">
        <h2 id="chars-h">Characters</h2>
        <span className="muted" style={{ fontSize: 13 }}>{list.length} characters{invented ? ` · ${invented} designed by the agents` : ''}</span>
      </div>
      <p className="muted" style={{ fontSize: 13.5, marginBottom: 14, maxWidth: '75ch' }}>
        Every character is a saved design, drawn the same way in every video. Hover over one to see it move, or click it. When a story needs someone who isn&apos;t here, the ideator designs them and they&apos;re added to this list for later stories.{saved ? '' : ' This is the starting cast; the animations appear once the worker has saved and drawn it (within the hour).'}
      </p>
      <ul className="cast-grid">
        {list.map((c) => (
          <li key={c.key} title={c.about}>
            {c.img ? <CastImage src={c.img} anim={c.anim} tap={c.tap} alt={`${c.name}, as drawn in the videos`} /> : <div className="cast-img"><span aria-hidden="true">{c.name.slice(0, 1)}</span></div>}
            <div className="row" style={{ gap: 6, justifyContent: 'center' }}><b style={{ fontSize: 13.5 }}>{c.name}</b>{c.isNew && <span className="tag test">New</span>}</div>
            <p className="faint" style={{ fontSize: 12, marginTop: 2 }}>{videosText(c.uses)}</p>
          </li>
        ))}
      </ul>
      <h3 style={{ fontSize: 15, marginTop: 20, marginBottom: 6 }}>Story library</h3>
      <p className="muted" style={{ fontSize: 13.5, marginBottom: 10, maxWidth: '75ch' }}>Anything a story needed that the engine didn&apos;t have (an animal, a weapon, a place, an animation) is designed once and saved here for later stories.</p>
      {byKind.length ? (
        <div className="stack" style={{ gap: 8 }}>
          {byKind.map(([label, items]) => (
            <div key={label}><b style={{ fontSize: 13.5 }}>{label}</b> <span className="faint" style={{ fontSize: 13 }}>({items.length})</span>
              <p className="muted" style={{ fontSize: 13, marginTop: 2 }}>{items.map((a) => a.asset?.name ?? a.key.replace(/_/g, ' ')).join(' · ')}</p>
            </div>
          ))}
        </div>
      ) : <p className="faint" style={{ fontSize: 13 }}>Empty so far. It fills up as stories need new things.</p>}
    </section>
  );
}
