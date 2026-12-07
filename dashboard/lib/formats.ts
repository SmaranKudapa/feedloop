import type { FormatInfo } from './types';

/** Mirror of the worker's format registry (worker/src/formats). The worker also upserts this into the
 *  `formats` table on boot, so new formats show up here without a dashboard deploy. */
export const FORMATS: FormatInfo[] = [
  { id: 'stat_arena', family: 'physics-sim', label: 'Data showdown', pitch: 'Real things sized by a real stat fight it out. Viewers pick a side.', tags: ['v1'] },
  { id: 'note_staircase', family: 'physics-sim', label: 'Name that tune', pitch: 'A ball plays a famous melody one note per step. Guess the song.', tags: ['v1'] },
  { id: 'fit_outline', family: 'physics-sim', label: 'Will it fit?', pitch: 'Pieces drop into a country outline. Guess the country.', tags: ['v1'] },
  { id: 'elimination_race', family: 'physics-sim', label: 'Elimination race', pitch: 'Named marbles race; the last one out each round is eliminated.', tags: ['v1'] },
  { id: 'string_battle', family: 'physics-sim', label: 'String battle', pitch: 'Flag balls tied to the arena by strings cut each other loose. Last one holding on wins.', tags: ['v1'] },
  { id: 'battle_royale', family: 'physics-sim', label: 'Battle royale', pitch: 'Balls bump and lose health until one is left.', tags: ['legacy'] },
  { id: 'ring_escape', family: 'physics-sim', label: 'Ring escape', pitch: 'Balls break out of spinning rings.', tags: ['legacy'] },
  { id: 'growth_bounce', family: 'physics-sim', label: 'Growth bounce', pitch: 'A ball grows every bounce until it fills the arena.', tags: ['legacy'] },
  { id: 'territory_war', family: 'physics-sim', label: 'Territory war', pitch: 'Teams paint the map by bouncing.', tags: ['legacy'] },
];
export const DEFAULT_FORMATS = FORMATS.filter((f) => f.tags.includes('v1')).map((f) => f.id);
export const formatLabel = (id?: string, list: FormatInfo[] = FORMATS) => list.find((f) => f.id === id)?.label ?? (id ? id.replace(/_/g, ' ') : 'Video');
