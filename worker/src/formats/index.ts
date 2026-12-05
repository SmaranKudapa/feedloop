/**
 * Format registry: every kind of video Feedloop can make is a plug-in here.
 *
 * A format declares how the ideator should use it (guide), what it needs (competitors,
 * countries), and how to turn a spec into an MP4 (render). Today's formats are the
 * "physics-sim" family; a new family (narrated story, ranking slideshow, AI clips,
 * data race charts...) only needs a new entry with its own render function.
 * Channels choose which formats they use (channels.style.formats) - nothing assumes sims.
 */
import { MELODIES } from '../render/melodies.js';
import { renderSim, type RenderResult } from '../render/render.js';
import type { SimSpec } from '../render/types.js';
import { STATS } from '../data/countries.js';

export interface RenderOpts { voicePath?: string; onProgress?: (pct: number) => void }

export interface FormatDef {
  id: string;
  family: string; // e.g. 'physics-sim'
  label: string; // shown on the dashboard
  pitch: string; // one line for humans
  tags: string[]; // 'v1' = in the default strategy, 'countries', 'music', 'data', 'legacy'...
  guide: string; // instructions for the ideator
  minCompetitors: number;
  maxCompetitors: number;
  countries?: boolean; // competitors must carry ISO codes
  render: (spec: SimSpec, outDir: string, opts?: RenderOpts) => Promise<RenderResult>;
}

const sim = (d: Omit<FormatDef, 'family' | 'render'>): FormatDef => ({ ...d, family: 'physics-sim', render: renderSim });

export const FORMATS: FormatDef[] = [
  sim({
    id: 'stat_arena', label: 'Data showdown', tags: ['v1', 'countries', 'data'], minCompetitors: 3, maxCompetitors: 30, countries: true,
    pitch: 'Countries sized by a real stat fight to stay on a shrinking platform.',
    guide: `4-30 countries as flag balls on a shrinking platform; each one's SIZE (and mass) is a real stat; everyone dashes at rivals (small = quick, big = heavy); fall off = out; last one on wins. Competitors need "code" (ISO 3166 alpha-2) and stat.key in: ${Object.keys(STATS).join(', ')} (values are fetched for you - never invent numbers). ~20-35s. Upsets happen; lean into that in the hook.`,
  }),
  sim({
    id: 'elimination_race', label: 'Elimination race', tags: ['v1', 'countries'], minCompetitors: 3, maxCompetitors: 16, countries: true,
    pitch: 'Flag marbles race down an obstacle track; podium at the end.',
    guide: '6-16 flag marbles race down a long obstacle track (pegs, spinners, funnels, bumpers); first to the bottom wins, podium on the end card. Optional stat makes marble size real. ~20-30s.',
  }),
  sim({
    id: 'note_staircase', label: 'Name that tune', tags: ['v1', 'music'], minCompetitors: 0, maxCompetitors: 0,
    pitch: 'A marble plays a famous public-domain melody, note by note, in rhythm.',
    guide: `A marble bounces down glowing steps; each step is the next note, in the song's real rhythm. Set melody to one of: ${Object.keys(MELODIES).map((k) => `${k} (${MELODIES[k].title}${MELODIES[k].season ? ', ' + MELODIES[k].season : ''})`).join('; ')}. Title/caption/hook must NOT reveal the song. competitors: []. Length = the song.`,
  }),
  sim({
    id: 'fit_outline', label: 'Will it fit?', tags: ['v1', 'countries', 'puzzle'], minCompetitors: 1, maxCompetitors: 1, countries: true,
    pitch: 'Wooden pieces fill a country-shaped hole; the last piece decides it.',
    guide: 'Wooden pieces slide into a hole shaped like a country; last piece decides it; end card reveals the country + flag. outline.country = ISO alpha-2 of a recognisable shape (it, jp, us, br, in, au, gb, fr, es, mx, ca, cl, ar, gr, eg, za, kr, ph, nz, no...). competitors = [{label, code, color}]. pieces 8-14, params.grid 22-30. The hook asks which country it is; never name it before the end. ~18-24s.',
  }),
  sim({
    id: 'ring_escape', label: 'Ring escape', tags: ['legacy'], minCompetitors: 1, maxCompetitors: 4,
    pitch: 'Balls try to slip through gaps in spinning rings.',
    guide: '1 competitor = "can it escape?"; 2-4 = "which breaks the most rings?". params: rings 6-14, gapDeg 30-60, spin 0.6-2.0, speed 500-800, growth 0-0.6. ~20-40s.',
  }),
  sim({
    id: 'battle_royale', label: 'Battle royale', tags: ['legacy'], minCompetitors: 2, maxCompetitors: 8,
    pitch: 'Labelled balls lose HP on every hit; last one standing wins.',
    guide: '3-8 labelled balls bump each other; every hit removes HP; last one standing wins. params: hp 120-260 (200 is ~25s with 6 balls), speed 500-750, gravity 0-600.',
  }),
  sim({
    id: 'growth_bounce', label: 'Growth bounce', tags: ['legacy'], minCompetitors: 1, maxCompetitors: 3,
    pitch: 'A ball grows every bounce until it fills the circle.',
    guide: '1-3 balls grow on every wall bounce until the circle is full. params: growth 4-10, speed 700-1000, gravity 900-1600. ~15-30s.',
  }),
  sim({
    id: 'territory_war', label: 'Territory war', tags: ['legacy'], minCompetitors: 2, maxCompetitors: 4,
    pitch: 'Teams capture grid cells until one owns the map.',
    guide: '2-4 teams capture enemy cells. params: grid 18-32, speed 800-1100, power 2-5, ballsPerTeam 1-3. durationSec 25-35.',
  }),
];

export const getFormat = (id: string) => FORMATS.find((f) => f.id === id);

/** The formats a channel may use: its explicit list, else everything tagged v1. */
export function formatsFor(style: Record<string, any> | null | undefined): FormatDef[] {
  const wanted: string[] | undefined = Array.isArray(style?.formats) && style!.formats.length ? style!.formats : undefined;
  const list = wanted ? FORMATS.filter((f) => wanted.includes(f.id)) : FORMATS.filter((f) => f.tags.includes('v1'));
  return list.length ? list : FORMATS.filter((f) => f.tags.includes('v1'));
}

export function catalog(formats: FormatDef[]) {
  return formats.map((f) => `${f.id.padEnd(17)}- ${f.label.toUpperCase()}. ${f.guide}`).join('\n');
}
