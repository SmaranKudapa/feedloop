/**
 * Format registry: every kind of video Feedloop can make is a plug-in here.
 *
 * A format declares how the ideator should use it (guide), what it needs (competitors,
 * countries), and how to turn a spec into an MP4 (render). Today's formats are the
 * "physics-sim" family; a new family (narrated story, ranking slideshow, AI clips,
 * data race charts...) only needs a new entry with its own render function.
 * Which formats a channel uses is decided per channel by results (formats/lifecycle.ts) - nothing assumes sims.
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
  design?: string; // what is intentional in this format, so the reviewer doesn't flag it
  minCompetitors: number;
  maxCompetitors: number;
  countries?: boolean; // competitors must carry ISO codes
  kind?: 'builtin' | 'variant' | 'generated';
  engine?: string; // variants: the built-in engine they remix
  code?: string; // generated: renderer source
  patched?: number; // self-repair patch number in use (formats/engine-repair.ts)
  render: (spec: SimSpec, outDir: string, opts?: RenderOpts) => Promise<RenderResult>;
}

const sim = (d: Omit<FormatDef, 'family' | 'render'>): FormatDef => ({ ...d, kind: 'builtin', family: 'physics-sim', render: (spec, dir, opts) => renderSim(spec, dir, opts) });

/**
 * Crush Labs formats (family 'crush-sim', engines in render/crush-core.ts + crush-machines.ts). A channel
 * only gets the built-ins of its own family (channels.style.format_family, default 'physics-sim').
 */
export const CRUSH_FAMILY = 'crush-sim';
const CRUSH_COMMON = 'No competitors (competitors: []). NOTHING is written above the arena and there is no end card: the hook is used only as the video TITLE idea (write it as a question viewers answer by watching, e.g. "How many balls until it explodes?"). Optional custom knobs: multiply 2-6 (new balls per crushed ball; leave out for the format default), startBalls 1-3, ballSize 6-12 (default 8); HERO mode (zero-gravity crushers only: scoop, press, beat blocks, brackets, hook trap; in the cog and iris everything gets crushed every pass, so no hero there): custom.hero = a relatable name for the first ball (a meme, athlete era, "me on Monday", "my last brain cell") with custom.heroColor (hex) and custom.tagline = one short line shown under the arena, max 40 chars, that names it (e.g. "This green ball is Prime Messi"); the hero glows and starts with two ordinary balls; the crowd multiplies around it while it dodges, until it is crushed or the arena explodes. Use hero mode in about half of the zero-gravity videos and vary the names with trends. Leave custom.pace out (the engine times the run to durationSec). durationSec 25-45 (it explodes at ~86% of it).';
const CRUSH_DESIGN = 'House style shared by every Crush Labs format (owner\'s choice): near-black background, one neon ring, glossy balls whose colour is their generation (every crush makes the next colour), steel machine parts. On purpose there is NO text above the arena and NO end card; the only text is a small live counter under the arena ("N BALLS" or "N CRUSHED") and, in hero videos, one tagline line naming the glowing hero ball. Balls are crushed only when squeezed between two machine parts or a part and the rim (or touching a grinder gear); some escape by chance. Each crushed ball pops into new balls, growth is exponential, and when the arena is full the ring shakes red, cracks and EXPLODES: balls and ring pieces fly off screen and the video ends about 1.8 s later. That explosion is the ending, not a glitch: the abrupt end right after it and the nearly empty last frame (everything flew off screen) are intended.';
const crush = (d: Omit<FormatDef, 'family' | 'render' | 'minCompetitors' | 'maxCompetitors' | 'tags'> & { tags?: string[] }): FormatDef => ({
  ...d, tags: ['v1', 'crush', ...(d.tags ?? [])], kind: 'builtin', family: CRUSH_FAMILY, minCompetitors: 0, maxCompetitors: 0,
  guide: `${d.guide} ${CRUSH_COMMON}`, design: `${d.design ?? ''} ${CRUSH_DESIGN}`.trim(),
  render: (spec, dir, opts) => renderSim(spec, dir, opts),
});

/** Formats whose video ends on a full leaderboard (every competitor's place + its fact value). */
export const LEADERBOARD_FORMATS = ['stat_arena', 'elimination_race', 'string_battle'];
export const hasLeaderboard = (id: string) => LEADERBOARD_FORMATS.includes(id);
/** Saved on each spec; bump it when that ending changes and videos already in the queue get re-rendered with it (agents/refresh.ts). */
export const ENDING_VERSION = 'leaderboard-3'; // -2: shorter winner card + board hold; -3: board holds 1.5 s
/**
 * Per-format render version (starts with ENDING_VERSION). Bump a format's entry when its look changes and
 * its queued videos should be re-rendered from their saved spec; other formats are left alone.
 * Bumping it also brings the format back if the Reviewer paused it for renderer problems (engine-recover.ts).
 * stat_arena cues-1 (Dec 2026): power rings, aim/launch arrows, motion trails, hit flashes.
 * stat_arena cam-2 (Dec 2026): camera fits big fighters on the rim, so they stay in frame.
 */
const RENDER_VERSIONS: Record<string, string> = { stat_arena: `${ENDING_VERSION}+cues-1+cam-2` };
/** The version of a format's engine as written in code (without any self-repair patch). */
export const codeVersion = (template: string) => RENDER_VERSIONS[template] ?? ENDING_VERSION;
/** codeVersion plus "+fix-N" while a self-repair patch is in use, so queued videos re-render with it. */
export const renderVersion = (template: string) => { const p = activePatch(template); return p ? `${codeVersion(template)}+fix-${p.n}` : codeVersion(template); };

// ---------------------------------------------------------------- self-repair patches
// When the Reviewer pauses a format for renderer problems, engine-repair.ts has Claude write a patch:
// a sandboxed module that subclasses the built-in engine (or replaces an invented one). Patches live in
// worker_state 'engine_repair', never in the repo, and run only in the sandbox. A patch is dropped by
// itself when the engine's own code changes (a human fix in RENDER_VERSIONS, or new Format Lab code).
export interface EnginePatch { code: string; base: string; codeHash?: string; n: number; at: string; summary: string }
export interface RepairAttempt { at: string; ok: boolean; summary: string }
export interface RepairState { patches: Record<string, EnginePatch>; attempts: Record<string, RepairAttempt[]> }
export const REPAIR_KEY = 'engine_repair';
let patches: Record<string, EnginePatch> = {};
const rawCode = new Map<string, string>(); // invented engines' own code, before any patch

export function hashCode(code: string) {
  let h = 2166136261;
  for (let i = 0; i < code.length; i++) h = Math.imul(h ^ code.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}
/** The patch in use for a format, if it still matches the engine it was written for. */
export function activePatch(id: string): EnginePatch | undefined {
  const p = patches[id];
  if (!p || p.base !== codeVersion(id)) return undefined;
  const raw = rawCode.get(id);
  if (raw !== undefined && p.codeHash !== hashCode(raw)) return undefined;
  return p;
}
/** The engine source a new patch starts from: the patch in use, else the invented format's own code. */
export const currentEngineCode = (id: string) => activePatch(id)?.code ?? rawCode.get(id);
export const ownCodeHash = (id: string) => { const raw = rawCode.get(id); return raw === undefined ? undefined : hashCode(raw); };

/** Render function for a format running a patch module in the sandbox (used by the registry and by repair tests). */
export function patchedRender(def: FormatDef, code: string, recipe?: Partial<SimSpec>): FormatDef['render'] {
  return async (spec, outDir, opts) => {
    const { renderGenerated } = await import('./generated.js');
    const s = def.kind === 'variant' ? applyRecipe({ ...spec, template: def.engine! }, recipe) : spec;
    return renderGenerated(code, s, outDir, opts);
  };
}

export const FORMATS: FormatDef[] = [
  sim({
    id: 'stat_arena', label: 'Data showdown', tags: ['v1', 'countries', 'data'], minCompetitors: 3, maxCompetitors: 30, countries: true,
    pitch: 'Countries sized by a real stat fight to stay on a shrinking platform.',
    design: 'The round platform shrinks steadily from the start: that IS the core mechanic (not a random event). Countries dash at each other and fall off the edge; the camera zooms in as the platform shrinks. Text-free cues explain the fight and are part of the design (never clutter or extra text): a ring around each fighter whose colour and thickness show its power (its stat; blue = weak, red = strong) and whose bright arc fills up until its next dash; a dashed aim arrow just before a dash and a solid arrow as it launches at the nearest rival; faint motion trails; and a white flash where two fighters hit. A round platform spans the full width, which is as tall as a circle can be in a 9:16 frame; the hook sits above and the "N LEFT" counter below. Sizes are area-proportional to the stat; the values are deliberately not printed on each fighter (owner wants minimal text). The ending is the winner for a moment, then a full leaderboard of every country\'s final place and real value, held for a quick 1.5 s (owner\'s choice: it is the answer, not extra text; short on purpose).',
    guide: `4-30 countries as flag balls on a shrinking platform; each one's SIZE (and mass) is a real stat; everyone dashes at rivals (small = quick, big = heavy); fall off = out; last one on wins; the end shows a full leaderboard of every country\'s place and stat value. Competitors need "code" (ISO 3166 alpha-2) and stat.key in: ${Object.keys(STATS).join(', ')} (values are fetched for you - never invent numbers). ~20-35s. Upsets happen; lean into that in the hook.`,
  }),
  sim({
    id: 'elimination_race', label: 'Elimination race', tags: ['v1', 'countries'], minCompetitors: 3, maxCompetitors: 16, countries: true,
    pitch: 'Flag marbles race down an obstacle track; podium at the end.',
    design: 'The track scrolls; the camera follows the leading marble. A small top-3 leaderboard sits at the bottom and a progress rail on the left. Obstacles (pegs, spinners, funnels) are part of the fixed track, not events. The ending is the winner for a moment, then a full leaderboard of every marble\'s final place (and its real value when a stat is used), held for a quick 1.5 s (owner\'s choice: it is the answer, not extra text; short on purpose).',
    guide: '6-16 flag marbles race down a long obstacle track (pegs, spinners, funnels, bumpers); first to the bottom wins; the end shows a full leaderboard of every country\'s place (and stat value, if used). Optional stat makes marble size real. ~20-30s.',
  }),
  sim({
    id: 'note_staircase', label: 'Name that tune', tags: ['v1', 'music'], minCompetitors: 0, maxCompetitors: 0,
    pitch: 'A marble plays a famous public-domain melody, note by note, in rhythm.',
    design: 'One white marble bounces down coloured steps; each step is one note. There are no competitors and no winner; the end card shows the song title. A thin progress bar at the bottom.',
    guide: `A marble bounces down glowing steps; each step is the next note, in the song's real rhythm. Set melody to one of: ${Object.keys(MELODIES).map((k) => `${k} (${MELODIES[k].title}${MELODIES[k].season ? ', ' + MELODIES[k].season : ''})`).join('; ')}. Title/caption/hook must NOT reveal the song. competitors: []. Length = the song.`,
  }),
  sim({
    id: 'fit_outline', label: 'Will it fit?', tags: ['v1', 'countries', 'puzzle'], minCompetitors: 1, maxCompetitors: 1, countries: true,
    pitch: 'Wooden pieces fill a country-shaped hole; the last piece decides it.',
    design: 'Pieces fly in one by one from the edges into a country-shaped hole on a wood background; dots at the bottom count the pieces. The end card names the country with its flag above the finished shape.',
    guide: 'Wooden pieces slide into a hole shaped like a country; last piece decides it; end card reveals the country + flag. outline.country = ISO alpha-2 of a recognisable shape (it, jp, us, br, in, au, gb, fr, es, mx, ca, cl, ar, gr, eg, za, kr, ph, nz, no...). competitors = [{label, code, color}]. pieces 8-14, params.grid 22-30. The hook asks which country it is; never name it before the end. ~18-24s.',
  }),
  sim({
    id: 'string_battle', label: 'String battle', tags: ['v1', 'countries'], minCompetitors: 2, maxCompetitors: 12, countries: true,
    pitch: 'Flag balls tied to the arena by strings cut each other loose; last one holding on wins.',
    design: 'Every country is a flag ball inside a round neon arena, tied to the ring by a fan of thin strings in its own colour (the coloured ring around each ball matches its strings). Each bounce off the ring ties a couple of new strings where it hit (the small knot pops in); a ball touching a rival\'s string cuts it: the string vanishes at once with a small white spark, and its own strings pass through it. A ball whose last string is cut shatters and is out. The balls speed up steadily over the whole video and, after about 60% of it, bounces stop adding strings so the battle resolves: that ramp IS the format, not a random speed-up. A ball on its last 3 strings pulses red. Under the arena, one chip per country shows its flag, name and how many strings it still holds (crossed out when out): that live count is the score, not extra text. The ending is the winner for a moment, then the final standings (elimination order) held for a quick 1.5 s (owner\'s choice; short on purpose).',
    guide: '2-12 countries (3-6 reads best; e.g. "1 vs 5 giants", neighbours, rivals, a region) as flag balls tied to a round arena by strings. Bounces tie new strings, touching a rival\'s string cuts it, no strings left = out, last one holding a string wins; ends on the final standings. Competitors need "code" (ISO 3166 alpha-2) and a distinct bright color (it is the colour of its strings). No stat. Optional custom: {startStrings 6-20 (default by count), perBounce 1-3 (default 2)}. ~25-40s. Hooks that pick a side or an underdog work ("1 South American country vs 5 giants. Who survives?").',
  }),
  crush({
    id: 'cog_crusher', label: 'Cog crusher',
    pitch: 'A cog rolls inside a ring gear crushing balls; every crush makes the cog bigger until it fills the ring.',
    design: 'Gravity on: balls pile at the bottom. The cog rolls around the inside of the toothed ring; balls wedged between the cog and the ring are crushed. Every crush grows the cog (that growth IS the format), so it starts slow and ends in a rush. The counter counts balls crushed. When the cog fills the ring (or the ring is packed) the ring explodes.',
    guide: 'A small cog rolls around inside a toothed ring; balls wedged between cog and ring are crushed into 2 new balls; each crush makes the cog bigger until it fills the ring and the ring explodes. Counter = balls crushed. Hooks: "How many balls until the cog fits?". Optional custom.target 600-3000 (crushes needed to fill the ring, default 1500).',
  }),
  crush({
    id: 'iris_crusher', label: 'Iris crusher',
    pitch: 'Steel bars on pivots close like a camera iris, crush everything inside, and the next generation blooms out.',
    design: 'Gravity on. Bars hinged on pivots around the ring swing shut like a camera iris on a steady rhythm (pivots and bars glow red while closing); everything inside is crushed at the centre (glow), then the new generation blooms out of the centre in the next colour as it opens. Each cycle multiplies the count, so it grows in clear steps. When the next generation cannot fit, the ring explodes.',
    guide: 'Bars on pivots close like a camera iris every ~3 s; every ball inside is crushed and comes back as 3 new balls (next colour) blooming from the centre; when a generation can\'t fit, the ring explodes. Optional custom.arms 4-8 (default 6). Hooks: "How many closes until it explodes?".',
  }),
  crush({
    id: 'scoop_crusher', label: 'Scoop crusher',
    pitch: 'Curved scoop arms spin around a gear and fling balls into the rim, where they get crushed.',
    design: 'No gravity: balls drift and bounce. Curved steel arms spin around a centre gear; a ball an arm catches is flung out along the curve into the wedge between the arm tip and the rim and crushed there (balls touching the gear are ground up too).',
    guide: 'Curved arms spin around a centre gear; balls they catch are flung into the rim and crushed into 4 new balls; the arena fills and explodes. Optional custom.arms 2-4 (default 2). Hooks: "Can any ball dodge the scoops?".',
  }),
  crush({
    id: 'hydraulic_press', label: 'Hydraulic press',
    pitch: 'Two press plates slide in from opposite sides and slam together; whatever is caught between them is crushed.',
    design: 'No gravity. Two steel plates on piston rods slide in from the left and right, then press together (they glow while pressing); balls caught between them are crushed, balls near the open sides often escape.',
    guide: 'Two hydraulic plates slide in from opposite sides and press together on a rhythm; balls caught between them are crushed into 3 new balls; the rest dodge by luck until the arena fills and explodes. Hooks: "Will one ball survive the press?".',
  }),
  crush({
    id: 'beat_blocks', label: 'Beat blocks',
    pitch: 'Heavy blocks on spokes drift around the ring and slam shut on every beat; the slams are the beat.',
    design: 'No gravity. Heavy steel blocks on thin spokes (balls pass through the spokes, not the blocks) drift around the ring; on every beat two neighbouring blocks slam together and anything between them is crushed. Each slam is a kick drum in the audio.',
    guide: 'Blocks on spokes slam together on every beat (the slams ARE the beat); balls caught between two blocks are crushed into 2 new balls; it fills and explodes. Optional custom.blocks 2-4 (default 3), custom.bpm 90-150 (default 120). Hooks: "One ball. Turn the sound on."',
  }),
  crush({
    id: 'bracket_pistons', label: 'Bracket pistons',
    pitch: 'Two bracket-shaped pistons ride around the ring and slam into a closed box in the middle.',
    design: 'No gravity. Two bracket-shaped steel pistons ([ and ]) on rods face each other and turn slowly around the ring; on a rhythm they slam together into a closed box in the middle, crushing whatever got trapped inside.',
    guide: 'Two bracket pistons turn around the ring and slam into a box in the middle; balls trapped in the box are crushed into 5 new balls; it fills and explodes. Hooks: "Trapped in the box = crushed".',
  }),
  crush({
    id: 'hook_trap', label: 'Hook trap',
    pitch: 'Two L-shaped bars slide together into a closed box and squeeze it shut; the hero ball tries to dodge.',
    design: 'No gravity. Two long L-shaped steel bars turn slowly; every few seconds they slide together so their hooks form a closed box, then the box squeezes flat. Balls caught in the box are crushed, the rest dodge. Best with a hero ball (tagline under the arena).',
    guide: 'Two L-shaped bars slide together into a box and squeeze it shut every ~3 s; balls caught inside are crushed into 6 new balls; it fills and explodes. Made for HERO mode (the reference: "This green ball is Prime Messi" dodging the trap). Hooks: "How long can Prime Messi dodge?".',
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

// ---------------------------------------------------------------- dynamic registry
// Built-in formats above, plus formats the Format Lab invented (stored in the `formats` table):
//   variant   = an existing engine with new fixed rules (params/twist/stat) and its own guide
//   generated = an AI-written engine, rendered in the sandbox (formats/generated.ts)
let registry: FormatDef[] = [...FORMATS];
let loadedAt = 0;

export interface FormatRow {
  id: string; family: string; label: string; pitch: string; tags: string[]; origin: 'builtin' | 'variant' | 'generated';
  base: string | null; recipe: { fixed?: Partial<SimSpec> } | null; code: string | null; guide: string | null;
  min_competitors: number | null; max_competitors: number | null; countries: boolean; broken: boolean;
}
const recipes = new Map<string, Partial<SimSpec> | undefined>();

export function fromRow(r: FormatRow): FormatDef | null {
  if (r.broken) return null;
  if (r.origin === 'variant') {
    const base = FORMATS.find((f) => f.id === r.base);
    if (!base) return null;
    return {
      id: r.id, family: base.family, label: r.label, pitch: r.pitch, tags: r.tags ?? [], kind: 'variant', engine: base.id,
      guide: r.guide ?? base.guide, minCompetitors: r.min_competitors ?? base.minCompetitors, maxCompetitors: r.max_competitors ?? base.maxCompetitors, countries: r.countries || base.countries,
      render: (spec, outDir, opts) => base.render(applyRecipe({ ...spec, template: base.id }, r.recipe?.fixed), outDir, opts),
    };
  }
  if (r.origin === 'generated' && r.code) {
    const code = r.code;
    return {
      id: r.id, family: r.family || 'generated', label: r.label, pitch: r.pitch, tags: r.tags ?? [], kind: 'generated', code,
      guide: r.guide ?? r.pitch, minCompetitors: r.min_competitors ?? 0, maxCompetitors: r.max_competitors ?? 16, countries: r.countries,
      render: async (spec, outDir, opts) => (await import('./generated.js')).renderGenerated(code, spec, outDir, opts),
    };
  }
  return null;
}

/** Fixed fields from a variant's recipe win over whatever the ideator chose. */
export function applyRecipe(spec: SimSpec, fixed?: Partial<SimSpec>): SimSpec {
  if (!fixed) return spec;
  return { ...spec, ...fixed, params: { ...spec.params, ...(fixed.params ?? {}) }, twist: fixed.twist ? { ...spec.twist, ...fixed.twist } : spec.twist, custom: { ...(spec.custom ?? {}), ...(fixed.custom ?? {}) }, template: spec.template };
}

/** Refresh invented formats from the database (cheap; call at the start of each tick). */
export async function loadRegistry(force = false) {
  if (!force && Date.now() - loadedAt < 60_000) return registry;
  const { db } = await import('../db.js');
  const [{ data, error }, { data: st }] = await Promise.all([
    db.from('formats').select('id,family,label,pitch,tags,origin,base,recipe,code,guide,min_competitors,max_competitors,countries,broken').neq('origin', 'builtin'),
    db.from('worker_state').select('value').eq('key', REPAIR_KEY).maybeSingle(),
  ]);
  if (!error) {
    const rows = (data ?? []) as FormatRow[];
    rawCode.clear(); recipes.clear();
    for (const r of rows) { if (r.origin === 'generated' && r.code) rawCode.set(r.id, r.code); if (r.origin === 'variant') recipes.set(r.id, r.recipe?.fixed); }
    patches = ((st as any)?.value as RepairState | undefined)?.patches ?? {};
    // formats with a working self-repair patch render through it (in the sandbox)
    registry = [...FORMATS, ...rows.map(fromRow).filter((f): f is FormatDef => !!f)].map((f) => {
      const p = activePatch(f.id);
      return p ? { ...f, patched: p.n, render: patchedRender(f, p.code, recipes.get(f.id)) } : f;
    });
    loadedAt = Date.now();
  }
  return registry;
}

export const allFormats = () => registry;
export const getFormat = (id: string) => registry.find((f) => f.id === id);
export const recipeOf = (id: string) => recipes.get(id);
/** The engine that actually draws a format (variants reuse a built-in one). */
export const engineOf = (id: string) => getFormat(id)?.engine ?? id;

export function catalog(formats: FormatDef[]) {
  return formats.map((f) => `${f.id.padEnd(17)}- ${f.label.toUpperCase()}. ${f.guide}`).join('\n');
}
