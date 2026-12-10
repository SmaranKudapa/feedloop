import { getChannel, getCountryBalls, getRoster, getStoryAssets, getStoryCharacters } from '@/lib/data';
import { formatFamilyOf } from '@/lib/types';
import { CharactersPanel } from '@/components/characters-panel';
import { RosterPanel } from '@/components/roster-panel';
import { CountryPanel } from '@/components/country-panel';

/** The channel's recurring characters: story characters, math balls or country balls (whatever this kind of channel has). */
export default async function Characters({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const channel = await getChannel(id);
  if (!channel) return null;
  const family = formatFamilyOf(channel);
  if (family === 'story') {
    const [rows, assets] = await Promise.all([getStoryCharacters(id), getStoryAssets(id)]);
    return <div className="stack"><CharactersPanel rows={rows} assets={assets} /></div>;
  }
  if (family === 'math-duel') return <div className="stack"><RosterPanel rows={await getRoster(id)} /></div>;
  const balls = await getCountryBalls(id);
  if (family === 'physics-sim' || balls.length) return <div className="stack"><CountryPanel rows={balls} /></div>;
  return (
    <div className="stack">
      <section className="panel" aria-labelledby="none-h">
        <h2 id="none-h" style={{ marginBottom: 6 }}>Characters</h2>
        <p className="muted" style={{ fontSize: 14 }}>This channel has no characters.</p>
      </section>
    </div>
  );
}
