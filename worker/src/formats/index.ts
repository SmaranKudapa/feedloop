/**
 * Format registry: every kind of video Feedloop can make is a plug-in here.
 *
 * A format declares how the ideator should use it (guide), what it needs (competitors,
 * countries), and how to turn a spec into an MP4 (render). Today's formats are the
 * "physics-sim" family; a new family (narrated story, ranking slideshow, AI clips,
 * data race charts...) only needs a new entry with its own render function.
 * Which formats a channel uses is decided per channel by results (formats/lifecycle.ts) - nothing assumes sims.
 */
import { TEAM_WIN } from '../math/texts.js';
import { MELODIES } from '../render/melodies.js';
import { renderSim, type RenderResult } from '../render/render.js';
import type { SimSpec } from '../render/types.js';
import { STATS } from '../data/countries.js';
import { renderStory } from '../render/story/render.js';
import { renderClip } from '../render/clip.js';
import { PICTURES } from '../render/creative.js';
import { NEWS_VERSION, renderNews } from '../render/news/render.js';
import { KATHA_VERSION, renderKatha } from '../render/katha/render.js';
import { renderToon, TOON_VERSION } from '../render/toon/render.js';
import { renderStudio, STUDIO_VERSION } from '../render/studio/render.js';

export interface RenderOpts { voicePath?: string; onProgress?: (pct: number) => void }

export interface FormatDef {
  id: string;
  /** Videos of this format may form a series (a run of parts that post in order; worker/src/series.ts). */
  series?: boolean;
  /** Locked in from the start (channel_formats.locked): results can't fade or retire it (e.g. Guru Tales sagas). */
  locked?: boolean;
  family: string; // e.g. 'physics-sim'
  label: string; // shown on the dashboard
  pitch: string; // one line for humans
  tags: string[]; // 'v1' = in the default strategy, 'countries', 'music', 'data', 'legacy'...
  guide: string; // instructions for the ideator
  design?: string; // what is intentional in this format, so the reviewer doesn't flag it
  minCompetitors: number;
  maxCompetitors: number;
  countries?: boolean; // competitors must carry ISO codes
  stat?: string; // generated: the one real stat this engine compares (data/countries.ts), whatever the plan says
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
/** Looks differ per video (render/crush-look.ts, agents/variety.ts; Smaran, Dec 21 2026). */
const CRUSH_LOOK_GUIDE = ' The engine gives every video its own look (colours, backdrop, ball finish, ring style; leave custom.look out), so never name background or ball colours in the title or caption, except a hero\'s or a team\'s own colour.';
const CRUSH_LOOK_DESIGN = 'Colours, backdrop, ball finish and ring or wall style differ from video to video on purpose.';
const CRUSH_COMMON = 'No competitors (competitors: []). NOTHING is written above the arena and there is no end card: the hook is used only as the video TITLE idea (write it as a question viewers answer by watching, e.g. "How many balls until it explodes?"). Optional custom knobs: multiply 2-6 (new balls per crushed ball; leave out for the format default), startBalls 1-3, ballSize 6-12 (default 8); HERO mode (zero-gravity crushers only, e.g. scoop, press, beat blocks, brackets, hook trap, floating cog; in the cog crusher and the iris everything gets crushed every pass, so no hero there): custom.hero = a relatable name for the first ball (a meme, athlete era, "me on Monday", "my last brain cell") with custom.heroColor (hex) and custom.tagline = one short line shown under the arena, max 40 chars, that names it (e.g. "This green ball is Prime Messi"); the hero glows and starts with two ordinary balls; the crowd multiplies around it while it dodges, until it is crushed or the arena explodes. Leave custom.pace out (the engine times the run to durationSec). durationSec 25-45 (it explodes at ~86% of it).' + CRUSH_LOOK_GUIDE;
const CRUSH_TEAM_COMMON = 'NOTHING is written above the arena and there is no end card: the hook is used only as the video TITLE idea (a pick-a-side question). The team names ARE the tagline: make them things people have feelings about and argue over in the comments, and keep them short. Leave custom.pace out (the engine times the run to durationSec). durationSec 25-45.' + CRUSH_LOOK_GUIDE;
const CRUSH_STYLE = 'Crush Labs ring crusher (owner\'s choices, Dec 2026): one round arena, balls whose colour is their generation (or their team in team modes), metal machine parts that move on a steady rhythm. ' + CRUSH_LOOK_DESIGN + ' On purpose there is NO text above the arena and NO end card. Balls are crushed only when squeezed between two machine parts or a part and the rim, pressed by a moving part into a packed crowd, or touching a grinder/spike; some escape by chance.';
const CRUSH_DESIGN = `${CRUSH_STYLE} The only text is one live counter under the arena ("N BALLS", or "N CRUSHED" for the two cog formats) and, in hero videos, one tagline line naming the glowing hero ball (the hero starts with two plain balls and dodges until it is crushed or the arena explodes). Each crushed ball pops into new balls in the next colour that fly off in random directions, so growth is exponential. Only when the balls are overstuffed to ~125% of the room (squeezing into each other, the ring bulging and reddening under the pressure) does the ring EXPLODE, instantly: balls and ring pieces fly off screen and the video ends about 1.8 s later. That explosion is the ending, not a glitch: the abrupt end right after it and the nearly empty last frame (everything flew off screen) are intended.`;
const CRUSH_MODE_DESIGN = `${CRUSH_STYLE} Under the arena there is one live count per colour (number, colour dot, name); that is the only text.`;
const crush = (d: Omit<FormatDef, 'family' | 'render' | 'minCompetitors' | 'maxCompetitors' | 'tags'> & { tags?: string[]; minCompetitors?: number; maxCompetitors?: number }): FormatDef => ({
  minCompetitors: 0, maxCompetitors: 0,
  ...d, tags: ['v1', 'crush', ...(d.tags ?? [])], kind: 'builtin', family: CRUSH_FAMILY,
  guide: `${d.guide} ${d.maxCompetitors ? CRUSH_TEAM_COMMON : CRUSH_COMMON}`, design: `${d.design ?? ''} ${d.maxCompetitors ? CRUSH_MODE_DESIGN : CRUSH_DESIGN}`.trim(),
  render: (spec, dir, opts) => renderSim(spec, dir, opts),
});

/**
 * Crush Labs concepts (render/crush-scene.ts; Smaran, Dec 21 2026: new kinds of videos, like Fun Sims' creative formats,
 * not only new machines in the same ring). Same family and house look, but each has its own world, rule and ending.
 * Tag 'concept' marks them (Format Lab concepts carry it too): lifecycle.ts keeps a few in rotation.
 */
export const CONCEPT_TAG = 'concept';
export const SCENE_STYLE = 'A Crush Labs concept: balls, metal parts and one font like the crushers, but NOT the ring-that-explodes idea, so no arena ring, no multiplying and no explosion are missing: its own rule and ending below are intended. On purpose there is NO text above the action and NO end card. The only text is one live counter under the action (plus a tagline line in hero videos); at the end that counter grows and glows for about 1.8 s, and that is the answer. ' + CRUSH_LOOK_DESIGN;
const SCENE_COMMON = 'No competitors (competitors: []). NOTHING is written above the action and there is no end card: the hook is only the TITLE idea, a question viewers guess at and answer by watching. durationSec 26-36.' + CRUSH_LOOK_GUIDE;
const scene = (d: Omit<FormatDef, 'family' | 'render' | 'minCompetitors' | 'maxCompetitors' | 'tags'>): FormatDef => ({
  minCompetitors: 0, maxCompetitors: 0,
  ...d, tags: ['v1', 'crush', CONCEPT_TAG], kind: 'builtin', family: CRUSH_FAMILY,
  guide: `${d.guide} ${SCENE_COMMON}`, design: `${d.design ?? ''} ${SCENE_STYLE}`.trim(),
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
 * bracket_pistons bubble-2 (Dec 21 2026): hollow balls easier to see; bumped only here because the one queued video with them is this format.
 */
/** Guru Tales engine version (all story formats, Format Lab variants included). story-13 (Dec 14 2026): one clean row
 *  of characters, clean shots only, warriors stand in their chariots, held things kept off faces, no filler acting. */
export const STORY_VERSION = 'story-22'; // story-22 (Dec 26 2026): weapons only in beats that arm them, strikes that land, planned shots and sides kept, arrows that leave the picture or stay lodged, one stream of blessing light; story-21 (Dec 25 2026): fire behind people or in its altar, everyone whole in the frame, nobody inside somebody else, real babies; story-20 (Dec 25 2026): no sound on scene changes; story-19 (Dec 24 2026): finished narration, quiet score under it, names in Hindi sounds; // story-18 (Dec 24 2026): sprung motion, planted walks, trailing cloth, free paths, riding and coils, redrawn creatures, lit characters, cuts inside long beats, new colours; // story-17 (Dec 22 2026): videos kept under 60 s, title only for the first ~2.5 s, the opening shot moves at once, smaller files
/** Every built-in Crush Labs format and variant (invented engines, family 'generated', keep ENDING_VERSION: changing it would drop their live self-repair patches). look-1 (Dec 21 2026): each video has its own colours, backdrop, ball finish and ring. */
export const CRUSH_VERSION = `${ENDING_VERSION}+look-1`;
const RENDER_VERSIONS: Record<string, string> = { moo_news: NEWS_VERSION, katha_film: KATHA_VERSION, toon_tv: TOON_VERSION, studio_explained: STUDIO_VERSION, studio_bug: STUDIO_VERSION, studio_versus: STUDIO_VERSION, studio_make: STUDIO_VERSION, studio_story: STUDIO_VERSION, story_tale: STORY_VERSION, story_why: STORY_VERSION, story_ranking: STORY_VERSION, story_myth: STORY_VERSION, chalisa_verse: STORY_VERSION, gita_verse: STORY_VERSION, story_festival: STORY_VERSION, story_origin: STORY_VERSION, ramayana_saga: STORY_VERSION, mahabharata_saga: STORY_VERSION, stat_arena: `${ENDING_VERSION}+cues-1+cam-2`, math_duel: `${ENDING_VERSION}+math-6`, math_boss: `${ENDING_VERSION}+math-8`, math_ffa: `${ENDING_VERSION}+math-6`, math_tournament: `${ENDING_VERSION}+math-6`, bracket_pistons: `${ENDING_VERSION}+look-1+bubble-2`, fit_outline: `${ENDING_VERSION}+shape-2` };
/** The version of a format's engine as written in code (without any self-repair patch). */
export const codeVersion = (template: string) => RENDER_VERSIONS[template] ?? ({ [STORY_FAMILY]: STORY_VERSION, [CRUSH_FAMILY]: CRUSH_VERSION }[getFormat(template)?.family ?? ''] ?? ENDING_VERSION);
/** Queued videos of these formats are re-rendered from their saved spec when their render version changes (agents/refresh.ts). */
export const refreshable = (template: string) => hasLeaderboard(template) || [STORY_FAMILY, CRUSH_FAMILY].includes(getFormat(template)?.family ?? '') || inventedCrusher(template);
/** Invented Crush Labs engines are saved with family 'generated', so tell them by the base class they extend. Their version stays
 *  ENDING_VERSION on purpose: changing it would drop their saved self-repair patches (activePatch). */
const inventedCrusher = (template: string) => /\bapi\.Crush(Sim|Scene)\b/.test(getFormat(template)?.code ?? '');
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

/**
 * Math War (family 'math-duel', engine render/math-duel.ts, roster math/roster.ts + math/store.ts): math balls
 * fight on a coordinate plane with abilities that follow from what each concept does. A Solo channel: one format.
 */
export const MATH_FAMILY = 'math-duel';
const MATH_COMMON = 'Math balls fight on a dark coordinate plane until one is left; every ball starts at 100 HP. Fighters come from the MATH BALL ROSTER by key in custom.fighters. No competitors needed (they come from the fighters). Never repeat a matchup. The hook is the TITLE idea only (nothing but the header, HP bars with short move explanations, attack-name chips and the result is on screen). The title and caption may only name the fighters in the video, and only mention a boss, a group or a bracket stage when this format shows it. durationSec 25-40 (the fight is tuned to end by knockout at ~80% of it, close).';
/** The house style up to the winner screen; what comes after it differs (a tournament match goes on to the bracket). */
const MATH_HOUSE = [
  'Math War house style (owner\'s choices, Dec 2026). Near-black screen; the arena is dark graph paper with x/y axes and tick numbers (-4..4).',
  'Balls are dark discs with a neon rim and their math symbol in a math font. They glide and bounce like billiard balls, and turn toward each other when nobody has been hurt for a moment (on purpose: HP keeps moving); every ball starts at 100 HP (only a Boss fight boss has more).',
  'Header at the top: the fighters\' icons with their names and VS. Under the arena: one row per fighter with its icon, an HP bar and "hp/max"; above each bar its moves are explained in a few words (e.g. "Exponential: attacks with its graph   Growth: grows bigger & stronger"), and the move that is firing lights up in the ball\'s colour; a gold outline on a bar means a heal lifted it above its starting HP. Every hit has a hit sound.',
  'When a ball casts a move, a small chip with the move name (e.g. "Hyperbola", "Growth", "ε closes in") pops above it (under it at the top wall) for about a second. A ×N multiplier and grow/shrink/heal numbers appear under the ball. Damage numbers pop in the attacker\'s colour and stack instead of overlapping.',
  'GRAPH MOVES: the ball\'s OWN function drawn as a real graph on the axes, which may be negated, flipped across an axis, stretched or shifted so it passes through the enemy (owner, Dec 8: otherwise graphs could barely attack). So y = −eˣ falling to the right, a downward parabola or a shifted hyperbola is CORRECT. Graphs carry NO equation label on purpose (owner, Dec 8: the screen was too busy); the attack name shows in the chip above the caster. Dashed asymptote lines move with the graph.',
  'Other moves are the ball\'s abilities, not random events: projectiles (some carry numbers or symbols, e.g. Fibonacci 1, 1, 2, 3, 5), shrinking dashed ε-zones (labelled "ε = …"), dashes with after-images, minion balls, orbiting satellites, a hexagon shield, teleports (i rotates 90° around the origin with a dashed arc and "× i"), a straight laser beam with tick marks (tangent line), pull/push rings, growing or shrinking balls, inverted colours (negated), a shaded tether that drains HP, and walls with bracket ends.',
  '"FIGHT!" flashes over the first second while the balls already move. A knocked-out ball bursts into particles, its icons dim and its HP bar drains to 0. The end: the arena darkens, the winning ball, "WINS" and its win-loss RECORD in big numbers (wins–losses including this fight; by the owner\'s choice instead of HP left)',
].join(' ');
const MATH_DESIGN = MATH_HOUSE + ', and the video ends ~2.8 s after the knockout.';
const math = (d: Omit<FormatDef, 'family' | 'render' | 'kind'>): FormatDef => ({ ...d, kind: 'builtin', family: MATH_FAMILY, render: (spec, dir, opts) => renderSim(spec, dir, opts) });

/**
 * Guru Tales (family 'story', engine render/story/*): narrated 2D puppet-theatre stories from Hinduism with saved
 * character designs (story/characters.ts, table story_characters). Free narration on the worker (Kokoro TTS).
 * Four open formats the Format Lab can remix, and three LOCKED sagas that run as series in a fixed order.
 */
export const STORY_FAMILY = 'story';
const story = (d: Omit<FormatDef, 'family' | 'render' | 'kind' | 'minCompetitors' | 'maxCompetitors' | 'tags'> & { tags?: string[] }): FormatDef => ({
  minCompetitors: 0, maxCompetitors: 0, ...d, tags: ['v1', 'story', ...(d.tags ?? [])], kind: 'builtin', family: STORY_FAMILY,
  render: (spec, dir, opts) => renderStory(spec, dir, opts),
});
const SAGA_DESIGN = 'A part of a series told strictly in order: it opens by saying "Day N of <series>" (e.g. "Day 3 of Explaining the story of the Ramayana") and the same words are the small label at the top and the title.';
/** Said in both the guide and the design of formats whose beat 1 asks or states something, so the planner and the reviewer agree on
 *  what comes first. Conditional: only a channel whose rules set opening words has them (style.story.opening; Guru Tales). */
const OPENING_WORDS = 'When the channel rules set opening words for stand-alone videos (such as "This is the tale of ..."), those are the narration\'s very first words, and the question or puzzle follows right after them, in the same beat.';

/**
 * Gameplay clips (family 'clips', engine render/clip.ts, planning clips/store.ts): moments cut from recordings we may use.
 * A format is a KIND of moment, so results show which kinds this channel's viewers want.
 */
export const CLIP_FAMILY = 'clips';
const clip = (d: Pick<FormatDef, 'id' | 'label' | 'pitch' | 'guide' | 'design'>): FormatDef => ({
  minCompetitors: 0, maxCompetitors: 0, ...d, tags: ['v1', 'clips'], kind: 'builtin', family: CLIP_FAMILY, render: (spec, dir, opts) => renderClip(spec, dir, opts),
});

/**
 * Moo News (family 'news', engine render/news/, planning news/store.ts): true stories that sound impossible told as a 3D skit in a blocky
 * town, revealed as true at the end. One format; what varies is the story and which middle jokes it uses.
 */
export const NEWS_FAMILY = 'news';
/** Ithihasa (family 'ithihasa'): films from the epics. Written by ithihasa/store.ts, staged and drawn by Claude with the kit in worker/ithihasa/ in the
 *  workflow's own film job (scripts/ithihasa-film.ts), so nothing here renders them. */
export const ITHIHASA_FAMILY = 'ithihasa';

/**
 * Katha films (family 'katha', engine render/katha/, planning katha/store.ts): old Indian tales as one-minute films without narration, in the style of
 * Hanuman's Leap, the film made with the owner on Dec 28 and 29 2026. One format; what varies is the tale and everything drawn for it.
 */
export const KATHA_FAMILY = 'katha';

/**
 * Comic TV (family 'toon', engine render/toon/ + scripts/toon, planning toon/store.ts): somebody flips through TV channels from other dimensions,
 * and every channel is a world with one rule that is completely wrong, played dead straight. The style was made with the owner on Dec 29 2026 (reference: scripts/toon/films/ep3.py).
 */
export const TOON_FAMILY = 'toon';

/**
 * One Million Studios (family 'studio', engine render/studio/ + scripts/roblox, planning studio/store.ts): Roblox scripting explained as cartoon skits that are
 * animated in code and recorded inside Roblox Studio on the owner's PC (studio/record.ts). The style was made with him on Dec 29 and 30 2026
 * (reference: scripts/roblox/films/remote_events.json). The formats are shapes of skit on the same engine; tag 'story' = without a lesson.
 */
export const STUDIO_FAMILY = 'studio';
const STUDIO_DESIGN = 'A cartoon recorded inside Roblox Studio, so it looks like real Roblox on purpose: matte plastic blocks, a studded blue stage, a yellow fence, blocky houses and trees. Two blocky characters without elbows or knees: Diggy (black suit, metal bucket with blue horns and ^ ^ eyes over his face) and Nooby (yellow, green shirt, blue legs, red and brown cap). The picture sits in the middle of a black upright frame: the title, or one white card with one line of code and the name of its script, above it; captions with the spoken words below it, yellow for Nooby and blue for Diggy. When nobody speaks there is no caption, and when no code is meant there is nothing above: empty black there is intended. Cartoon physics on purpose: bodies stretch and squash, eyes pop out as white balls, necks and arms grow long (an arm may reach across the whole stage), people hang in the air before they fall, fly off and become a star. White balls that spread and vanish are puffs. The camera whips from one place to another in under half a second, or rides along with something: blur-free fast pans are the style, not a glitch. It ends on its punchline, without an end card.';
const studio = (d: Omit<FormatDef, 'family' | 'render' | 'minCompetitors' | 'maxCompetitors' | 'tags' | 'kind' | 'design'> & { tags?: string[]; design: string }): FormatDef => ({ minCompetitors: 0, maxCompetitors: 0, ...d, tags: ['v1', 'studio', ...(d.tags ?? [])], kind: 'builtin', family: STUDIO_FAMILY, design: `${d.design} ${STUDIO_DESIGN}`, render: (spec, dir, opts) => renderStudio(spec, dir, opts) });
export const STUDIO_FORMATS: FormatDef[] = [
  studio({ id: 'studio_explained', label: 'Explained', pitch: 'One scripting idea as a physical thing on a stage that works exactly like it.',
    guide: 'ONE idea (RemoteEvents, debounce, leaderstats, ModuleScripts, raycasting, TweenService...). Nooby wants something or shows off something that is wrong. Diggy brings in the object that IS the idea. Nooby uses it right once, and we see the whole way it goes, with the code on the card. Then he gets greedy, and the misuse comes back at him. The title is "<The idea>\nEXPLAINED!". 28 to 45 seconds.', design: 'It explains one idea: right use first, then a wrong use with a big consequence.' }),
  studio({ id: 'studio_bug', label: 'What went wrong?', pitch: 'Nooby\'s game breaks in a spectacular way, and one line of code is why.',
    guide: 'Open in the middle of the disaster that ONE classic beginner bug makes (no debounce: a door opens 400 times; no task.wait in a loop: time stops for everybody; a LocalScript that changes coins). Diggy asks what he did; Nooby is proud of it. The object shows why it happens. The fixed line goes up on the card and the same scene runs right, until the last second. Show the fixed code, and the broken line only if it is really in "program" as a part that runs. 28 to 45 seconds.', design: 'It opens in the middle of a disaster on purpose, shows its cause, then the same scene fixed.' }),
  studio({ id: 'studio_versus', label: 'This or that', pitch: 'Two things beginners mix up, as two rival machines side by side.',
    guide: 'TWO things beginners mix up (FindFirstChild or WaitForChild, wait or task.wait, Touched or ProximityPrompt, Script or LocalScript), as two machines or two ways across the stage. The same job goes through both, one works. One line of code for each. End on when to use which, in one short line, and a punchline that proves it. 28 to 45 seconds.', design: 'It compares two things on two sides of the stage.' }),
  studio({ id: 'studio_make', label: 'How to make it', pitch: 'One mechanic people want, built in three cartoon steps with the code that does it.',
    guide: 'ONE mechanic people want for their game (a kill brick, a jump pad, a coin that gives cash, a door with a key, something from a game that is trending). Three steps, each one thing Diggy adds and one line of code, and after each step Nooby tries it: it does a little more, and goes a little wrong. The third time it works perfectly, too perfectly. 32 to 48 seconds.', design: 'It builds one mechanic in three steps, and Nooby tests it after each.' }),
  studio({ id: 'studio_story', label: 'Roblox life', pitch: 'A cartoon without a lesson and without scripting: something every Roblox player knows, or a funny story in that world, taken much too far.', tags: ['story'], locked: true, // its share is the share of the kind "no scripting" (studio/kinds.ts)
    guide: 'No lesson, no code cards, nothing about scripting or Studio. A funny situation every Roblox player knows (the admin who joins the server, being the only player left, trading with a stranger, an obby with one impossible jump), told mostly without words: few lines, three steps, each bigger than the last, and an ending nobody saw coming that was set up in the first ten seconds. 24 to 40 seconds.', design: 'A cartoon without a lesson, so no code and nothing explained is missing.' }),
];

export const FORMATS: FormatDef[] = [
  ...STUDIO_FORMATS,
  {
    id: 'toon_tv', label: 'Comic TV episode', pitch: 'Flipping through TV channels from other dimensions: three absurd worlds where the impossible is completely normal, each a different kind of show.', kind: 'builtin', family: TOON_FAMILY, tags: ['v1', 'toon'], locked: true, minCompetitors: 0, maxCompetitors: 0,
    guide: 'Three TV channels (2 to 4 when the idea needs it), each a different kind of show with its own look and voices, and each a world with ONE rule that is completely wrong or the opposite of ours, either pure absurdity (something impossible happens to an ordinary thing and TV finds it normal; no message; at least two of three) or, as a rare extra, irony about life today. Channel numbers are never used twice. Now and then the channels turn out to be one universe. A teenager gets it at once. 45 to 60 seconds, 12 to 16 shots. At least one of them is completely absurd in every episode. It opens on a real-looking television with the channel\'s name on it and we are inside it within a second; the first 1.5 seconds of every channel only set the scene, then the first big thing happens. Between channels we zoom out and a remote types the number and OK. Every channel shows "Channel", its number and the kind of show the whole time.',
    design: 'A comic-book 3D look on purpose: thick ink outlines, printed dots, flat strong colours, drawn sound words (THWAP!, BLAH), yellow caption boxes with the spoken words, people with odd skin colours and sometimes one or three eyes. The video starts on a realistic old television in a dark living room, with the name of our channel in big letters on a plate above its screen, which is NOT a comic on purpose, and zooms into its screen in the first second. When the channel changes we zoom out to that television again, a green hand with a black remote comes up, types the channel number (green digits on the screen) and presses the red OK button, there is grey static, and we zoom into the next channel: all intended, about two seconds each time. The first 1.5 seconds of a channel are calm on purpose: the scene is set up before the first big thing happens. A card (Channel, number, kind of show) in that channel\'s own lettering is large at the top for about three seconds and then stays small in the top left corner. White corners with REC and a time are the viewfinder of a camera in the story; a strip with a red tab is the headline of a news show. Blurs over a cut are whip pans. A single frame in black and white or one flat colour on a hit is an impact frame. Fast cuts between unrelated shows are the format. The video ends on the television, with the remote typing the first channel again and static, so that it loops: that is the ending, not a cut-off. Everybody is dead serious; nobody explains the joke.',
    render: (spec, dir, opts) => renderToon(spec, dir, opts),
  },
  {
    id: 'katha_film', label: 'Katha film', pitch: 'One old tale as a wordless one-minute film: grand poses, a moving camera, drawn sounds, impact frames and South Indian drums.', kind: 'builtin', family: KATHA_FAMILY, tags: ['v1', 'katha'], locked: true, minCompetitors: 0, maxCompetitors: 0,
    guide: 'One tale from the epics or the Puranas, told only in pictures: one hero who wants one thing, the wrong seen in the first seconds, one or two very different obstacles, one moment so big people talk about it, and a warm end with everybody in it. At most 60 seconds, with 14 to 20 shots on the beat that each stay long enough to be understood. At least as good as Hanuman\'s Leap.',
    design: 'A film without narration or captions, on purpose: the pictures tell the story, and the only words are the title over the first shot, characters\' names as part of the picture, and big drawn sounds (DHOOOM!!). Cuts are on the beat, and a hit may be very short. On the film\'s real hits there are a few frames in pure black, white and red: those are impact frames, never a glitch. A shot can lose nearly all its colour, or keep only its reds, because the story is dark there, and a black flash under half a second before the biggest hit is a held breath. Figures grow to the size of mountains, fly and jump across oceans when the tale says so. Characters keep a light rim around their outline.',
    render: (spec, dir, opts) => renderKatha(spec, dir, opts),
  },
  clip({
    id: 'clip_clutch', label: 'Clutch clip', pitch: 'A win, escape or save that almost didn\'t happen.',
    guide: 'Someone nearly loses and makes it. Start where the trouble is clear and end just after the win. The title says what is at stake, not that it works out.',
    design: 'Real gameplay of a close call, edited with captions and sounds, ending right after it is won.',
  }),
  clip({
    id: 'clip_fail', label: 'Fail clip', pitch: 'It was going well, until it wasn\'t.',
    guide: 'A fall, a loss or a plan that goes wrong. Start while it still goes well and end on the fail or the first reaction to it. The title never says that it fails.',
    design: 'Real gameplay, edited with captions and sounds, that ends on the fail or the reaction to it; an abrupt end there is intended.',
  }),
  clip({
    id: 'clip_wild', label: 'Wild moment', pitch: 'Something nobody expected: chaos, a glitch, a big reaction.',
    guide: 'A surprise, chaos, a glitch or a strong reaction. Start just early enough to understand it. The title makes people curious about what happens without saying it.',
    design: 'Real gameplay of something unexpected, edited with captions and sounds, ending just after it.',
  }),
  clip({
    id: 'clip_teaser', label: 'Cold open', pitch: 'One second of the worst moment first, then how it came to that.',
    guide: 'A way to tell any strong moment: the video starts with a flash of about a second from just before the payoff, then jumps back and shows how it got there. Needs a payoff that looks alarming or absurd in a single second, large in the picture, and a short way there (the whole cut about 8 to 15 seconds). The title asks for the story behind it and never says how it ends.',
    design: 'Real gameplay that starts with about a second taken from near its end, then a white flash and a whoosh, then the clip from its start up to and past that same instant. Seeing that instant twice is the format, not a repeat by mistake.',
  }),
  clip({
    id: 'clip_replay', label: 'Instant replay', pitch: 'It happens. Then once more, slowly.',
    guide: 'A way to tell a moment that is over too fast: a crash, a hit, a near miss, a scare. It plays at full speed, and right after it the best second comes again at half speed, closer. Needs a payoff that can be seen clearly in the picture and gets better the second time.',
    design: 'Real gameplay at full speed, then a white flash and the payoff again at half speed, closer and without the game\'s sound, as the ending. The repeat and the slow, slightly stepped motion are the format.',
  }),
  clip({
    id: 'clip_cut', label: 'Perfectly cut', pitch: 'It cuts off in the middle of the scream.',
    guide: 'A scare, a scream or a surprise that the video stops dead on. Start in the calm before it and end the instant it hits (your end is the scare itself, not after it). Works best with a jump scare, a monster around the corner or a sudden death. The title is calm and gives nothing away.',
    design: 'Real gameplay with a quiet build-up that stops dead on the scare or scream. The abrupt end in the middle of it is the joke and is intended; there is nothing after it.',
  }),
  {
    id: 'ithihasa_short', label: 'Ithihasa Short', pitch: 'One moment from the Ramayana, the Mahabharata or the Hanuman Chalisa, staged like a big animated film.', kind: 'builtin', family: ITHIHASA_FAMILY, tags: ['v1', 'ithihasa'], locked: true, series: true, minCompetitors: 0, maxCompetitors: 0,
    guide: 'One complete moment, 55 to 80 seconds: 8 to 15 spoken lines (90 to 150 words) over 11 to 17 shots. The first second shows the most amazing picture of the story while the narrator says what it is about ("This is the tale of a boy who was poisoned, tied up, and thrown in a river."). Then the narrator takes us by the hand ("Let\'s start from the beginning.", in new words every time) and tells it straight, in the order it happened, every sentence joined to the last one with a small word (so, but, then, because, after that, meanwhile): who he is and why it happens, trouble that grows, a funny beat, a turn nobody expects, a climax larger and longer than anything around it, the lesson said once in plain words over a flat, graphic picture (a black figure in front of a huge sun, a reflection, a paper cut, a scroll; another idea every time), and a last small picture that makes people smile. The narrator leads, and the people in the story say 2 to 5 short, natural lines of their own, each in their own voice. What a moment hangs on in the text (the order somebody was given, the question, the condition, the reason) is said or shown before it. Lines tell what a picture can not; the pictures do the rest, and some shots have no words at all.',
    design: 'A narrated film, in which the characters also speak with their own voices and moving mouths, in 11 to 17 shots with real cuts and a camera that moves in space. Everything (people, places, trees, animals, what they hold) is a real three-dimensional shape coloured flat with a thin dark edge, so it looks like a drawing, with shadows on the ground. People have real proportions and oval faces; gods may be blue, nagas are jewel coloured, demons violet or grey. The sky is flat, bold and bright, with rings of colour around the sun. Dramatic scale, see-through visions, going inside a body or a memory, a flat, graphic 2D picture while the lesson is told, speed lines, flashes, shaking on a blow and slow moments are intended. On screen: the title in the first shot, a name card at the top the first time somebody matters ("Arjuna", written like a name), places and times at the top in capitals ("KURUKSHETRA", "MANY YEARS EARLIER"), the spoken words a few at a time.',
    render: async () => { throw new Error('Ithihasa films are drawn in the film job (ithihasa/film.ts)'); },
  },
  {
    id: 'ithihasa_episode', label: 'Ithihasa episode', pitch: 'The weekly part of the Ramayana or the Mahabharata: 8 to 10 minutes (some 5 to 6) in wide picture, told grandly, truly and with humour.', kind: 'builtin', family: ITHIHASA_FAMILY, tags: ['v1', 'ithihasa', 'wide'], locked: true, series: true, minCompetitors: 0, maxCompetitors: 0,
    guide: 'One stretch of the story. Most episodes run 8 to 10 minutes, light ones 5 to 6, never more than 10; the story map gives the length, and the task says how many chapters of about 70 seconds that makes, 12 to 22 shots each. It is acted, not told: the characters, men and women, talk to each other in their own voices, lively, natural lines that want something from the other person (they blurt, stop, interrupt, tease), never stiff; the narrator comes in when he adds something, and says the lesson once near the end; and for about two fifths of the time nobody speaks and the pictures tell it with only sounds and music. The three take turns. Where the lesson is told, the picture turns flat and graphic, like the last shot of the archery sample: a black figure in front of a huge sun and its reflection, a paper cut, a painted scroll, one bold shape in two or three colours. Another idea every time. It opens in the middle of the action, without a word: 4 to 5 seconds in which the most gripping moment of the episode is already going on, with the place and the characters who matter in it, the music and the title card: the series and the episode number ("MAHABHARATA · EPISODE 1") with the title in big letters under it (shown only there). The next shots push that moment to its worst point; within 20 seconds a stranger knows who is in trouble. When that moment comes from later in the story, it then goes back to how it came to this, reaches the moment again in the second half and goes past it; when it is where the story begins, it simply goes on. The narrator leads into the story after the opening and over every jump in time or place, in plain sentences, with a joining word only where it is needed; nothing is rushed and the order of events is always clear, so a newcomer never asks how we got here. It is the full, detailed telling: before every famous moment comes what it hangs on in the text, the exact order, question, promise, condition or warning, in the characters\' own mouths where the text has them say it. Who wants what and why it matters; trouble that grows and turns at least twice; a quiet breath; one grand scene longer and larger than everything before it; an end that answers the episode\'s own question and pays off the running joke, the returning object and the lesson; many episodes then open a new danger in the last seconds and cut at the highest point (a cliffhanger), as the story map says. Something changes at least every 20 seconds. Every chapter has its own place, light and bold way of looking, and ends on a question. The picture is wide: big landscapes, two events at once, several pictures side by side, journeys across the frame. It tells exactly its part of the series\' story map, picks up the story where the last part left it (after the opening moment; the answer to a cliffhanger comes in the first third), and still works for somebody who saw no other part. Its caption is 2 or 3 sentences.',
    design: 'An acted film in wide picture (1920x1080), several minutes long, made of chapters that follow each other without a pause. Characters speak with their own voices (the same person always the same voice) and their mouths move with the words; a calm narrator speaks in between. Long stretches have music and sounds but no words, on purpose. While the lesson is told the picture turns into flat, graphic 2D (silhouettes, a big sun, a reflection, a scroll), on purpose. The same look as in the Shorts: everything is a real three-dimensional shape coloured flat with a thin dark edge, like a drawing, with shadows on the ground; people with real proportions and oval faces, blue gods, jewel-coloured nagas. Special ways of looking are intended: slanted split pictures, framed pictures inside the picture, looking through somebody\'s eyes or a hole, reflections in water, black silhouettes against the sky, a painted scroll with everything in warm tones, a world that loses its colour or its parts, blur in front or behind, black bars for a face-off, whip pans, a sweep of paint between two shots, tilted pictures, riding along with an arrow. The film starts in the middle of a scene and then jumps back in time (a caption at the top in capitals says so); a chapter or the whole episode may stop at its most exciting moment, with the picture cut off on purpose. On screen: the title card during the opening shot (the series, the episode number and the title in big letters; 4 to 5 seconds in the middle of the action, music, no spoken words), a name card at the top when somebody important first appears ("Arjuna", written like a name), places, times and other captions at the top in capitals ("KURUKSHETRA", "THE SEVENTEENTH DAY"), the spoken words a few at a time near the bottom.',
    render: async () => { throw new Error('Ithihasa episodes are drawn in the film job (ithihasa/film.ts)'); },
  },
  {
    id: 'moo_news', label: 'Moo News episode', pitch: 'A true story that sounds impossible, from the news or from history, told as a skit, then revealed as true.', kind: 'builtin', family: NEWS_FAMILY, tags: ['v1', 'news'], locked: true, minCompetitors: 0, maxCompetitors: 0,
    guide: 'One simple, absurd, true thing that happened, this week or in any year: the whole of it fits in the first line, a picture that sounds made up and needs no explaining, and that strange thing is big in the frame from the very first moment. That true thing is funny or weird by itself, and it stays the subject to the end: everything that happens is caused by it, or is it turned up louder. One main character (real, or invented to live through it) with a silly pride, a bad plan or something to hide; the viewer knows early what is really going on and watches them act as if it will be fine, until the payoff. Never a news summary with a punchline. Nothing that would work just as well with another animal, person or place. If a viewer would ask why, say why early. Then what happened, step by step, each line following from the one before so a first-time listener never gets lost, everything it names shown on screen, on one thread from start to end. The strangest true details come before the newspaper. The lines are plain: one comic idea, its big moment with a real setup and turn, and no comparisons or comments. About 8 to 12 shots (13 at most), the camera on the one or two people the line is about. Then the reveal: the newspaper, and "This is a true story." with where and when. Then one short shot with how it really went, exactly true. Then one short joke that calls back to something we saw, with the cow in it. 30 to 42 seconds, 80 to 115 spoken words, hardly any silence. The narrator is an actor: every line has a tone that makes it clearer and funnier, most serious where it is silliest, and the tone turns where the joke turns.',
    design: 'A skit about a true story, recent or old. Most lines are plain on purpose: that is the style, not a lack of jokes. The part before the newspaper exaggerates the true thing on purpose (somebody who holds it in blows up like a balloon and is launched into the sky), sometimes with an invented person who lives through it: never call that false. A scene that has nothing to do with the true thing is a mistake. Everything on the newspaper, in the reveal line and in the shot explaining it is true. The narrator being cut off in the middle of a word (the word stays on screen with a dash for a second), one or two short silences or stares, a hard jump to chaos and back, one fast zoom onto the funny thing in a shot, and black cards with a few words are the jokes. The people fill most of the picture down to the caption, which shows the line two or three words at a time with the coming words faint. Faces and gestures are big on purpose, and one or two moments use the physics of an old chase cartoon (hanging in the air, a flattened body, eyes on stalks) because of something that just happened. It always ends within about 15 seconds of the reveal, on a joke with the cow in the picture, without an end card.',
    render: (spec, dir, opts) => renderNews(spec, dir, opts),
  },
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
    design: 'Pieces fly in one by one from the edges into a country-shaped hole on a wood background; the hole has a pale rim and stepped (pixel-like) edges, and stays empty until the first pieces land. The view zooms in slightly on the last piece and back out. Dots at the bottom count the pieces. The end card names the country with its flag above the finished shape.',
    guide: 'Wooden pieces slide into a hole shaped like a country; last piece decides it; end card reveals the country + flag. outline.country = ISO alpha-2 of a recognisable shape (e.g. jp, us, br, in, au, gb, fr, es, mx, ca, ar, gr, eg, za, kr, ph, nz, it, tr, ie...); never a long, thin country (Chile, Cuba, Norway, Vietnam: too small on a phone); never a country our recent posts already used. competitors = [{label, code, color}]. pieces 8-14, params.grid 22-30. The hook asks which country it is; never name it before the end. ~18-24s.',
  }),
  sim({
    id: 'string_battle', label: 'String battle', tags: ['v1', 'countries'], minCompetitors: 2, maxCompetitors: 12, countries: true,
    pitch: 'Flag balls tied to the arena by strings cut each other loose; last one holding on wins.',
    design: 'Every country is a flag ball inside a round neon arena, tied to the ring by a fan of thin strings in its own colour (the coloured ring around each ball matches its strings). Each bounce off the ring ties a couple of new strings where it hit (the small knot pops in); a ball touching a rival\'s string cuts it: the string vanishes at once with a small white spark, and its own strings pass through it. A ball whose last string is cut shatters and is out. The balls speed up steadily over the whole video and, after about 60% of it, bounces stop adding strings so the battle resolves: that ramp IS the format, not a random speed-up. A ball on its last 3 strings pulses red. Under the arena, one chip per country shows its flag, name and how many strings it still holds (crossed out when out): that live count is the score, not extra text. The ending is the winner for a moment, then the final standings (elimination order) held for a quick 1.5 s (owner\'s choice; short on purpose).',
    guide: '2-12 countries (3-6 reads best; e.g. one against five, neighbours, rivals, a region) as flag balls tied to a round arena by strings. Bounces tie new strings, touching a rival\'s string cuts it, no strings left = out, last one holding a string wins; ends on the final standings. Competitors need "code" (ISO 3166 alpha-2) and a distinct bright color (it is the colour of its strings). No stat. Optional custom: {startStrings 6-20 (default by count), perBounce 1-3 (default 2)}. ~25-40s. Hooks that pick a side work and name the countries ("Brazil vs 5 neighbours. Who survives?"); never call anyone giant, tiny or an underdog.',
  }),
  // Fun Sims creative formats (owner, Dec 11 2026: "the country aspect is getting old; new formats should be creative").
  // No competitors, no countries, no stats: each is a satisfying sim with a payoff viewers guess or wait for.
  sim({
    id: 'picture_drop', label: 'Hidden picture', tags: ['v1', 'creative', 'puzzle'], minCompetitors: 0, maxCompetitors: 0,
    pitch: 'Balls pour into a jar and, as it fills, form a hidden picture. Guess it before it is full.',
    design: 'A glass jar on a dark screen; a small spout sweeps back and forth above it and pours ~1,500 small balls. Every ball already has its final colour while it falls (on purpose: that is how the hidden picture forms), so falling balls look like random coloured specks and the picture appears gradually from the bottom up as the jar fills. The picture is a mosaic of round balls on a plain light (or, behind a bright picture, dark) backdrop colour: soft, pixelated edges and a few odd-coloured balls at the edges are intended. The jar is filled to roughly 90-100%. There is no counter. When the jar is full a light shine sweeps across it and the hook is replaced by "IT WAS" and the answer in big letters; the video ends ~2.8 s later.',
    guide: `No competitors (competitors: []). ~1,500 balls pour from a sweeping spout into a glass jar; each ball is already the colour of the spot it will land in, so a hidden picture builds up from the bottom and is complete when the jar is full; the end names it. Set custom.picture to one of: ${Object.keys(PICTURES).join(', ')} (pick ones with a distinctive shape and colours; never one our recent posts used). Optional custom.answer (max 16 characters) only to rename the end word. durationSec 20-34 (the pour lasts durationSec - 6 s). The hook asks viewers to guess the picture before the jar fills; the hook, title and caption must NEVER name or hint at the picture (no emoji of it either).`,
  }),
  sim({
    id: 'escape_multiply', label: 'Escape & multiply', tags: ['v1', 'creative'], minCompetitors: 0, maxCompetitors: 0,
    pitch: 'Balls slip out through spinning rings; every escape breaks the ring and adds more balls.',
    design: 'Concentric neon rings in a rainbow, each with one gap, spinning in alternating directions; only the innermost unbroken ring is bright and glowing, the outer rings are dimmer. Balls bounce at a constant speed (no gravity) off that ring and off each other. When a ball goes out through its gap, the ring shatters into particles and new balls pop in at the centre: that multiplying IS the format (not a random event, split or twist). Outer rings have smaller gaps on purpose so the breaks stay evenly paced, and the last rings can take a few seconds. Under the rings: one big live count of balls. At the end the last ring breaks, the balls fly off screen, the screen dims and the hook is replaced by "ESCAPED WITH" and "N BALLS".',
    guide: `No competitors (competitors: []). One ball starts in the middle of spinning neon rings (custom.rings 12-30, default 24), each with a gap; when a ball slips out through the innermost ring's gap, that ring shatters and custom.perEscape new balls (1-3, default 2) appear in the middle. A big live counter under the rings shows the ball count. It ends when the last ring breaks: the end shows "ESCAPED WITH N BALLS" (N = 1 + perEscape x (rings - 1)). Every bounce off a ring plays the next note of melody if you set one (${Object.keys(MELODIES).join(', ')}), otherwise a climbing scale. The engine times the run to end about 3 s before durationSec. durationSec 25-45. Hooks: the rule plus a question ("Every escape = 2 more balls. How many at the end?").`,
  }),
  sim({
    id: 'melody_web', label: 'Song string art', tags: ['v1', 'creative', 'music'], minCompetitors: 0, maxCompetitors: 0,
    pitch: 'A ball darts around a ring in the rhythm of a famous song, weaving string art. Name the song.',
    design: 'One white glowing ball travels in straight lines between points on a thin ring and lands on a new point on each note of the melody, in the song\'s real rhythm (fast dashes on short notes, slow glides on long ones: intended, it is not bouncing physics). Each touched point lights up and every path stays drawn as a coloured string (colour = pitch), so a string-art pattern builds up; overlapping, glowing lines are intended. No counters, no progress bar. At the end the art pulses and the hook is replaced by "THE SONG WAS" and the song title; the video ends ~2.8 s later.',
    guide: `No competitors (competitors: []). A ball darts around a ring in the real rhythm of a famous public-domain melody; each note is a touch on the ring that leaves a coloured string, so the song weaves string art; the end names the song. Set melody to one of: ${Object.keys(MELODIES).map((k) => `${k} (${MELODIES[k].title}${MELODIES[k].season ? ', ' + MELODIES[k].season : ''})`).join('; ')}. Optional custom.turn 0.25-0.48 (share of a lap per note, default 0.382; changes the pattern). The title, caption and hook must NOT reveal the song. Length = the song.`,
  }),
  sim({
    id: 'sync_wave', label: 'Line them up', tags: ['v1', 'creative', 'music'], minCompetitors: 0, maxCompetitors: 0,
    pitch: 'Balls orbit at different speeds, make waves and spirals, then all line up at the same moment.',
    design: 'Concentric thin rings with one coloured ball on each; a faint vertical line from the centre to the top is the trigger: a ball flashes its ring and plays its own note each time it passes it. A thin line threads every ball from the centre outward so waves, spirals and lines show. Inner balls are faster on purpose. Moments in the middle where the balls form lines or a half alignment are the maths of the cycle, not events. Under the rings: one big live "N% IN SYNC" counter. At the very end every ball reaches the top line at the same moment: a white flash, and the hook is replaced by "100%" and "IN SYNC"; the video ends ~2.4 s later.',
    guide: 'No competitors (competitors: []). custom.balls (8-32, default 20) balls each orbit their own ring, inner rings faster: in one cycle ring i runs minLaps + (balls - 1 - i) laps (custom.minLaps 4-30, default 12). Every time a ball crosses the line at the top it plays its own note, so the music shifts as waves, spirals and lines form; a big live "N% IN SYNC" counter shows how lined up they are; at the end of the cycle (durationSec - 2.4 s) they all line up at the top at once: flash, "100% IN SYNC". durationSec 20-50 (longer = more patterns). Hooks about waiting for the moment they line up ("Wait for 100%", "They all line up at the end").',
  }),
  scene({
    id: 'crusher_gauntlet', label: 'Crusher gauntlet',
    pitch: '100 balls drop through a shaft of crushers, one gate at a time. How many make it to the bottom?',
    design: 'A tall steel shaft; the camera drops one stage at a time. Each stage is a gate (two doors that slide open), a machine and the next gate: slamming press plates, two gears that chew whatever falls between them, a spinning bar that crushes balls against the walls, or stamps slamming onto three anvils. The machines repeat in the same order. Balls are crushed only when squeezed by a moving machine; crushed balls pop and are gone, the rest land on the next gate and wait for it to open. A few late balls above the camera are intended. The counter shows "N LEFT" and ends as "N SURVIVED" when the last balls rest at the bottom.',
    guide: '100 balls fall through a shaft of 5-9 crushers (press plates, gears, a spinning bar, stamps), gate by gate; crushed balls are gone; the counter shows how many are left. Optional custom: {stages 5-9 (default by length), balls 40-140 (default 100)}; HERO mode: custom.hero (max 20 characters), custom.heroColor, custom.tagline (max 48) make one glowing ball the hero ("This ball is ...") that may or may not make it. Hooks: "100 balls vs 8 crushers. How many survive?", "Does one single ball make it to the bottom?".',
  }),
  scene({
    id: 'smash_through', label: 'Smash through',
    pitch: 'One steel ball smashes down through rows of blocks; gold blocks add a ball. How many hits to break out?',
    design: 'A steel ball bounces its way down a shaft filled with coloured blocks; the camera follows the deepest ball. Every bounce damages the block it hits (cracks spread, then it breaks); blocks get tougher further down (a new colour every four rows). A gold block with a white ball in it releases one more ball when it breaks: that is the format\'s fixed rule, not a random event. Blocks left standing at the sides are intended. At the bottom a thick steel plate cracks and reddens until it breaks: a white flash, the balls fall out of the screen and the video ends, so a nearly empty shaft at the end is intended. Counter = "N HITS".',
    guide: 'One steel ball smashes down through rows of blocks that get tougher; each gold block releases another ball; at the bottom a thick steel plate has to be broken. The counter counts every hit. Optional custom.rows 14-40 (default 26); HERO mode: custom.hero (max 20 characters), custom.heroColor, custom.tagline (max 48) name the first ball. Hooks: "How many hits until it breaks out?", "Can one ball smash through 26 floors?" (say the real number of rows).',
  }),
  crush({
    id: 'cog_crusher', label: 'Cog crusher',
    pitch: 'A cog rolls inside a ring gear crushing balls; every crush makes the cog bigger (up to half the ring) until the packed ring explodes.',
    design: 'Gravity on: balls settle into the divots between the ring gear\'s teeth. The cog (real teeth, meshing with the ring) rolls around inside; a ball is crushed when a cog tooth meshes into its divot. New balls come out of the middle of the ring and fly off in random directions. Every crush grows the cog by whole teeth, up to half the ring (that growth IS the format), so it starts slow and ends in a rush. The counter counts balls crushed. When the ring is packed full it explodes.',
    guide: 'A small cog rolls around inside a toothed ring (gravity on); balls in the divots between the teeth are crushed into 2 new balls when a cog tooth meshes in; new balls come out of the middle; each crush grows the cog, up to half the ring; when the ring is packed full it explodes. Counter = balls crushed. Hooks: "How many balls until it explodes?". Optional custom.target 600-3000 (crushes until the cog is at full size, default 1500).',
  }),
  crush({
    id: 'cog_float', label: 'Floating cog',
    pitch: 'The cog and ring gear with no gravity: balls float and bounce off the teeth until a tooth catches them.',
    design: 'No gravity: balls float and bounce off the teeth. A toothed cog (meshing with the toothed ring) rolls around the inside of the ring gear; a ball is crushed when a cog tooth meshes into the divot it is in. New balls come out of the middle of the ring and fly off in random directions. Every crush grows the cog by whole teeth, up to half the ring. Counter = balls crushed. When the ring is packed full it explodes.',
    guide: 'A toothed cog rolls inside a toothed ring with NO gravity; floating balls caught in the teeth are crushed into 3 new balls (they come out of the middle); the cog grows up to half the ring; the ring explodes when packed full. Counter = balls crushed. Hooks: "Can any ball dodge the teeth?". Optional custom.target 600-3000 (crushes until the cog is at full size, default 1500).',
  }),
  crush({
    id: 'iris_crusher', label: 'Iris crusher',
    pitch: 'Steel bars on pivots close like a camera iris, crush everything inside, and the next generation blooms out.',
    design: 'No gravity: balls float. Bars hinged on pivots around the ring swing shut like a camera iris on a steady rhythm (pivots and bars glow red while closing); everything inside is crushed at the centre (glow), then the new generation blooms out of the centre in the next colour as it opens. Each cycle multiplies the count, so it grows in clear steps. When the next generation fills the open iris solid, the ring explodes.',
    guide: 'Bars on pivots close like a camera iris every ~3 s (no gravity); every ball inside is crushed and comes back as 3 new balls (next colour) blooming from the centre; when a generation can\'t fit, the ring explodes. Optional custom.arms 4-8 (default 6). The counter shows BALLS, not closes. Hooks: "How many balls until it explodes?", "Can any ball slip out of the iris?".',
  }),
  crush({
    id: 'scoop_crusher', label: 'Scoop crusher',
    pitch: 'Curved scoop arms spin around a gear and fling balls into the rim, where they get crushed.',
    design: 'No gravity: balls drift and bounce. Curved steel arms with sharp spikes on their tips spin around a centre gear; a ball an arm catches is flung out along the curve into the spikes or the wedge between the tip and the rim and popped (balls touching the gear are ground up too).',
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
  crush({
    id: 'team_crush', label: 'Team crush', minCompetitors: 2, maxCompetitors: 4,
    pitch: 'Red vs blue (or up to 4 colours): each team starts with one ball and multiplies in its own colour; whoever has more when it explodes wins.',
    design: 'A race on any crusher machine: each colour starts with one ball, crushed balls pop into more balls OF THE SAME COLOUR, so the colours race to take over the arena. Under the arena: one live count per team (colour dot, team name, number). When the balls are overstuffed to ~125% of the room (the ring bulging and reddening) the ring explodes instantly and everything flies off screen; the team with the most balls then grows and glows in the counter row, and the video ends ~1.8 s later (that is the result: no end card, and the nearly empty last frame is intended). Lead changes along the way are the point.',
    guide: 'Teams race to fill the arena: competitors = the 2-4 teams (label max 10 chars + a clearly different colour each), e.g. Lakers vs Celtics, Cats vs Dogs, iPhone vs Android, Goku vs Vegeta, two countries, two trending names. Each starts with one ball and multiplies in its own colour; most balls when it explodes wins. custom.machine picks the crusher: hydraulic_press, beat_blocks, bracket_pistons, hook_trap, scoop_crusher, cog_crusher or cog_float (vary it). Hooks: "Red or Blue: who takes over?". Hero mode does not apply.',
  }),
  crush({
    id: 'last_color_standing', label: 'Last color standing', minCompetitors: 3, maxCompetitors: 6,
    pitch: 'The arena starts packed with 3-6 colours; nothing multiplies; the machine crushes them down until one colour is left.',
    design: 'Survival on any crusher machine: the arena starts packed with balls in 3-6 colours (each colour starts as a slice of the pie and they mix). Crushed balls just vanish (no multiplying). Under the arena: live counts per colour; a wiped-out colour greys out. When only one colour is left it wins: its count grows and glows. No explosion in this mode, and no end card.',
    guide: 'Survival: competitors = 3-6 colours/teams (label max 10 chars, clearly different colours), e.g. 5 countries, 4 anime characters, 6 fast-food chains, the trending names of the week. The arena starts packed, nothing multiplies, the machine crushes balls until one colour is left. custom.machine: hydraulic_press, beat_blocks or scoop_crusher (vary it); optional custom.startFill 0.35-0.7 (how packed it starts, default 0.55). Hooks: "Pick a colour: who survives?". Hero mode does not apply.',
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
  math({
    id: 'math_duel', label: 'Math duel', tags: ['v1', 'math'], minCompetitors: 0, maxCompetitors: 0,
    pitch: '1v1: two math balls fight with abilities based on what they do in math.',
    guide: `${MATH_COMMON} custom.fighters = 2 keys. The core of the channel and the ONLY format where a ball debuts (its first published video must be a Math duel, not a tournament match): when the idea needs a ball that isn't in the roster, invent it in custom.newBalls (max 2) and it is saved for future videos. Pick matchups with a math story people get instantly: rivals (sin vs cos, eˣ vs ln x, d/dx vs ∫), a famous clash (π vs e, 0 vs ∞), opposites, an underdog with the right counter (d/dx shrinks powers, |x| reflects negatives), a debut ("a new challenger"). Title e.g. "Can the Derivative beat eˣ?".`,
    design: 'Two balls, 1v1. ' + MATH_DESIGN,
  }),
  math({
    id: 'math_boss', label: 'Boss fight', tags: ['v1', 'math'], minCompetitors: 0, maxCompetitors: 0,
    pitch: 'One big boss ball takes on 2-3 challengers at once.',
    guide: `${MATH_COMMON} custom.fighters = 3-4 keys: fighters[0] is the BOSS (bigger, more HP than the 100 the challengers start with), the rest team up against it. Only balls that already debuted can appear (a debut = a PUBLISHED Math duel; balls marked NEW in the roster are not allowed here). Pick a boss people see as overpowered (eˣ, n!, ∞, ∫) and challengers with a reason to team up (its inverse, its derivative, things that tame it). Title e.g. "n! vs the 3 things that can stop it".`,
    design: 'Boss fight: the first fighter is the boss, drawn bigger with much more HP than the 100 the 2-3 challengers start with (the owner\'s exception); the challengers team up on it and share the win. Its header icon is biggest. ' + MATH_DESIGN + TEAM_WIN,
  }),
  math({
    id: 'math_ffa', label: 'Free-for-all', tags: ['v1', 'math'], minCompetitors: 0, maxCompetitors: 0,
    pitch: '3-4 math balls, everyone for themselves, last one standing wins.',
    guide: `${MATH_COMMON} custom.fighters = 3-4 keys, everyone for themselves. Only balls that already debuted can appear (a debut = a PUBLISHED Math duel; balls marked NEW in the roster are not allowed here). Pick a group with a theme viewers argue about: a family (the trig functions, the constants π e φ i, the operators + − × ÷), or a "which is the strongest" question. Title e.g. "Which constant is the strongest?".`,
    design: 'Free-for-all: 3-4 balls, each for itself; balls also hit each other, the last one standing wins. ' + MATH_DESIGN,
  }),
  math({
    id: 'math_tournament', label: 'Tournament', tags: ['v1', 'math'], minCompetitors: 0, maxCompetitors: 0,
    pitch: 'An 8-ball bracket played one 1v1 match per video, ending on the bracket.',
    guide: `${MATH_COMMON} One match of an 8-ball bracket per video (quarterfinals, semifinals, final), shown with a stage label and the bracket at the end. A tournament is a SERIES: its matches post in order, one at a time, mixed with other videos (never two matches in a row, at most one match per day), so this format is only offered when the next match can be made. See the TOURNAMENT note under the roster: the match is picked automatically; to start a new tournament give custom.fighters 8 keys of balls that already debuted in a published Math duel in seeding order. Write the title about the exact match and stage, e.g. "Quarterfinal 3: π vs i".`,
    design: 'Tournament: a 1v1 match from an 8-ball bracket, with a stage chip above the header (e.g. "QUARTERFINAL · MATCH 3", "SEMIFINAL · MATCH 1", "FINAL"). After the winner screen the bracket replaces the arena: QF → SEMI → FINAL → CHAMP columns, earlier winners filled in, this match\'s winner fading into its next slot, empty slots shown as dashed circles with "?". The video ends on the bracket (~4.6 s after the knockout). ' + MATH_HOUSE + ', then the bracket as described above.',
  }),
  story({
    id: 'story_tale', label: 'Tale', series: true,
    pitch: 'A complete story from the epics or the Puranas in under a minute (or a 2-8 part series).',
    guide: 'One story, told tightly: a famous episode or a lesser-known one (the Puranas are full of them: Markandeya, Prahlad, Dhruva, Nachiketa, Savitri, Ganga\'s descent, the churning of the ocean, Shiva\'s blue throat, Ganesh\'s head, Shani\'s limp...). Beat 1 names what the story is about in one gripping idea (the limp Shani Dev has walked with ever since, the river that fell from heaven) and drops the viewer into the moment. Use 2-5 characters and at least 3 scenes. If a story is too big for one video, make it a series (2-8 parts) and end each part on a cliffhanger line ("What Ravan did next was worse. Part 2 is coming.").',
    design: 'One story told in beats.',
  }),
  story({
    id: 'story_why', label: 'Why?',
    pitch: 'A famous "why" question from the epics, answered from the texts (the reference channel\'s best performer).',
    guide: `The title is a "why" question people actually argue about ("Why didn't Parshuram kill Ravan?", "Why did Krishna lift a weapon after promising not to?", "Why did Bhishma tell the Pandavas how to defeat him?"). Beat 1 states the puzzle sharply. ${OPENING_WORDS} Then what the texts actually say (cite card), the common explanations, and a clear answer, or, if the texts don't settle it, the best-supported view honestly labelled as one view. Use mood "mystery" for the puzzle beats and a story mood for the answer. End on what the answer means (the channel rules decide how a story closes).`,
    design: `A question explained: beat 1 states the puzzle; the puzzle beats are often grey-and-gold (mood "mystery"), the answer in story colours. ${OPENING_WORDS}`,
  }),
  story({
    id: 'story_ranking', label: 'Countdown',
    pitch: 'Rank 3-5 characters, weapons or feats from the epics, counting down to number one.',
    guide: `A ranking people will argue about: strongest warriors of the Ramayana, deadliest astras of the Mahabharata, Vishnu's avatars by..., the most loyal characters... Beat 1 opens on action already in motion: one or more of the contenders in the middle of a feat from the texts (an arrow already flying, a mace mid-swing, a mountain being lifted), never everyone standing in a lineup, and it asks the title question without hinting who is number one. ${OPENING_WORDS} Then one entry per 1-2 beats, from the lowest rank to number 1: a rank card {kind:"rank", n, label} on the entry's first beat and ONE concrete feat from the texts as the reason (a cite card when it helps). The last beat shows everyone in a lineup (wide shot, 3-5 cast) and says in one line why number one stands above the rest or what the list teaches (the channel rules decide how a story closes). Justify the order with the texts, not opinion.`,
    design: `A countdown: it opens on one or more contenders in action, mid-feat, with the title question (a still lineup is not the intended opening), then one rank medallion per entry counting down to 1, and a closing lineup (the only lineup). ${OPENING_WORDS}`,
  }),
  story({
    id: 'story_myth', label: 'Myth vs scripture',
    pitch: 'Something everyone believes about the epics, checked against what the texts actually say.',
    guide: 'Start from a popular belief (from TV serials, films or retellings) and show what the original text says: "Everyone thinks Lakshman drew a line around Sita\'s hut. Valmiki never mentions it." Beat 1 opens with the belief as a yes/no question, and the title is that same question: "Did Lakshman really draw a line around Sita\'s hut?" (the narration says it first, word for word); then the belief; beat 2 "But in the [text]..."; then the actual story with a cite card; then where the popular version came from (a later retelling) and why it matters. Be fair: later versions are part of the tradition too, never mock them. Only claims you are sure of; when unsure, pick another topic.',
    design: 'A belief checked against the texts: it opens on a "Did ... really ...?" question, states the belief, then what the source says (with a source line).',
  }),
  story({
    id: 'story_origin', label: 'Origin',
    pitch: 'How a god or hero got their power, form, weapon or name, in under a minute.',
    guide: `The title is the "how did..." question people have seen but never had explained: "How did Ganesha get an elephant head?", "Why is Shiva's throat blue?", "How did Hanuman get his name?", "Where did Vishnu's Sudarshan Chakra come from?", "Why does Kartikeya have six faces?". Beat 1 shows the thing (the elephant head, the blue throat, the chakra) and asks the question. ${OPENING_WORDS} Then the story that explains it, told from the texts (cite card), building to the moment the power, form or name appears, shown big (reveal, glow, light_column or burst). If tellings differ, use the best-known one and say so in a line. The last beat ties the origin to what the deity stands for.`,
    design: `An origin: the opening shows the power, form or object in question and asks how it came to be, and the story builds to the moment it appears. ${OPENING_WORDS}`,
  }),
  story({
    id: 'story_festival', label: 'Festival story',
    pitch: 'The story behind the next big Hindu festival, posted in the days before it.',
    guide: `Pick the next major Hindu festival that falls 3-21 days from today (Makar Sankranti, Maha Shivratri, Holi, Ram Navami, Hanuman Jayanti, Raksha Bandhan, Janmashtami, Ganesh Chaturthi, Navratri, Dussehra, Diwali, Kartik Purnima...) and tell the story behind it: why Holi has a bonfire (Prahlad and Holika), why Diwali has lamps (Ram coming home to Ayodhya), why Dussehra burns Ravan, why Navratri has nine nights (Durga and Mahishasura). Only use a date you are sure of for this year (Hindu festivals move with the lunar calendar); if unsure, say "this week" or leave the date out. Beat 1 names the festival and the question ("Why do we light lamps on Diwali?"). ${OPENING_WORDS} Then the story with its grand moment shown big; the last beat connects the story to what people do on the festival today. If no major festival is 3-21 days away, pick another format.`,
    design: `The story behind a festival: beat 1 names the festival and asks its question, and the video ends on what people do to celebrate it today. ${OPENING_WORDS}`,
  }),
  story({
    id: 'chalisa_verse', label: 'Hanuman Chalisa', locked: true, tags: ['saga'],
    pitch: 'The Hanuman Chalisa explained verse by verse: a 43-part series in order.',
    guide: 'One part of the 43-part Hanuman Chalisa series (2 opening dohas, 40 chaupais, the closing doha), strictly in order; the SAGA note says which part this is and gives the verse. Structure: beat 1 = the verse itself, recited in Hindi (say = the Devanagari verse exactly, lang "hi", text = a verse card with the transliteration; Hanuman ji on screen in a calm, divine or dawn mood, but already moving: wind, light, a slow camera, never a still lineup); beat 2 = what the words mean in simple English (a define card for the key word); then the Ramayana story that shows the verse (3-8 beats); last beat = the lesson in one line, ending on the verse\'s key phrase ("Sumati ke sangi."). Devotional and warm, never preachy. Health or wealth promises in a verse are faith, never advice.',
    design: `${SAGA_DESIGN} It opens on the verse: Devanagari text with its transliteration while the verse is recited in Hindi (no karaoke caption during the recitation).`,
  }),
  story({
    id: 'gita_verse', label: 'Bhagavad Gita', locked: true, tags: ['saga'],
    pitch: 'The Bhagavad Gita explained chapter by chapter, one key verse each: an 18-part series in order.',
    guide: 'One part of the 18-part Bhagavad Gita series, one per chapter, strictly in order; the SAGA note says which part this is and gives the verse. Structure: beat 1 = the verse itself, recited (say = the Devanagari verse exactly, lang "hi", text = a verse card with the transliteration; Krishna on screen on the chariot at Kurukshetra in a calm, divine or dawn mood, but already moving: banners, wind, a slow camera, never a still lineup); beat 2 = what it means in simple English (a define card for the key word); then show it: Krishna and Arjuna on the chariot between the armies for the teaching, and a story from the epics or Puranas that makes the verse concrete (3-8 beats); last beat = the lesson in one line for everyday life. Calm and clear, never preachy; explain the idea, don\'t argue for one school of interpretation.',
    design: `${SAGA_DESIGN} It opens on the verse: Devanagari text with its transliteration while the verse is recited (no karaoke caption during the recitation). Krishna and Arjuna on the chariot at Kurukshetra recur through the series.`,
  }),
  story({
    id: 'ramayana_saga', label: 'Ramayana series', locked: true, tags: ['saga'],
    pitch: 'The Ramayana told in order, part by part (30 parts), as a series.',
    guide: 'One part of the Ramayana series, told in order from Valmiki\'s Ramayana; the SAGA note gives the part and its brief. Tell just that episode: open with a one-line bridge from the previous part ("Ram had broken Shiva\'s bow. But someone heard it crack...") and end on a line that makes people want the next part. Stay with Valmiki; when you add a well-known detail from later tellings (Tulsidas, folk), say so.',
    design: SAGA_DESIGN,
  }),
  story({
    id: 'mahabharata_saga', label: 'Mahabharata series', locked: true, tags: ['saga'],
    pitch: 'The Mahabharata told in order, part by part (32 parts), as a series.',
    guide: 'One part of the Mahabharata series, told in order from Vyasa\'s Mahabharata; the SAGA note gives the part and its brief. Tell just that episode: open with a one-line bridge from the previous part and end on a line that makes people want the next part. Stay with the Mahabharata; when you add a well-known detail from later tellings or folk tradition, say so.',
    design: SAGA_DESIGN,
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
  base: string | null; recipe: { fixed?: Partial<SimSpec>; design?: string } | null; code: string | null; guide: string | null;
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
      // its own idea plus its base's design (what the reviewer treats as intended)
      guide: r.guide ?? base.guide, design: [r.pitch, r.recipe?.design, base.design].filter(Boolean).join(' '), series: base.family === STORY_FAMILY ? true : undefined,
      minCompetitors: r.min_competitors ?? base.minCompetitors, maxCompetitors: r.max_competitors ?? base.maxCompetitors, countries: r.countries || base.countries,
      render: (spec, outDir, opts) => base.render(applyRecipe({ ...spec, template: base.id }, r.recipe?.fixed), outDir, opts),
    };
  }
  if (r.origin === 'generated' && r.code) {
    const code = r.code;
    // engines built on the Crush Labs base classes get what those always draw, like the built-in ones
    const crush = /api\.CrushScene\b/.test(code) ? { plan: SCENE_COMMON, look: SCENE_STYLE } : /api\.CrushSim\b/.test(code) ? { plan: CRUSH_COMMON, look: CRUSH_DESIGN } : null;
    const own = r.recipe?.design ?? r.pitch;
    return {
      id: r.id, family: r.family || 'generated', label: r.label, pitch: r.pitch, tags: r.tags ?? [], kind: 'generated', code, stat: r.recipe?.fixed?.stat?.key,
      guide: [r.guide ?? r.pitch, crush?.plan].filter(Boolean).join(' '), design: [own, crush && !own.includes(crush.look) && crush.look].filter(Boolean).join(' '),
      minCompetitors: crush ? 0 : r.min_competitors ?? 0, maxCompetitors: crush ? 0 : r.max_competitors ?? 16, countries: r.countries,
      render: async (spec, outDir, opts) => (await import('./generated.js')).renderGenerated(code, spec, outDir, opts),
    };
  }
  return null;
}

/** Fixed fields from a variant's recipe win over whatever the ideator chose (except a twist: plans never carry one). */
export function applyRecipe(spec: SimSpec, fixed?: Partial<SimSpec>): SimSpec {
  if (!fixed) return spec;
  return { ...spec, ...fixed, params: { ...spec.params, ...(fixed.params ?? {}) }, twist: spec.twist, custom: { ...(spec.custom ?? {}), ...(fixed.custom ?? {}) }, template: spec.template };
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
/** Invented two-sided formats whose engine only fits so many competitors per side (pour_the_pile: 5 flags above a tube).
 *  The first custom.sideA competitors (default 1) are one side, the rest the other. */
const SIDE_LIMITS: Record<string, number> = { pour_the_pile: 5 };
/** Why a raw plan has too many competitors for its format, or null. Check it BEFORE sanitize(), which cuts the list to the
 *  format's maximum: dropping a country would make the title, hook and totals wrong, so the plan has to be made again. */
export function sidesProblem(spec: any, fallbackFormat?: string): string | null {
  const def = getFormat(spec?.template) ?? getFormat(fallbackFormat ?? '');
  const max = def && SIDE_LIMITS[def.id];
  if (!def || !max) return null;
  const n = Array.isArray(spec?.competitors) ? spec.competitors.length : 0;
  const asked = Math.round(Number(spec?.custom?.sideA ?? 1));
  const a = Math.min(n, asked >= 1 ? asked : 1), b = n - a;
  if (a > max || b > max) return `${a} vs ${b} competitors, but ${def.label} fits at most ${max} per side`;
  return n > def.maxCompetitors ? `${n} competitors, but ${def.label} fits at most ${def.maxCompetitors} in total` : null;
}
/** Myth vs scripture (or a Format Lab variant of it): the video opens on its question, "Did ... really ...?" (owner, Dec 14 2026). */
export const isMythFormat = (id: string) => id === 'story_myth' || (getFormat(id) as { engine?: string } | undefined)?.engine === 'story_myth';
export const recipeOf = (id: string) => recipes.get(id);
/** The engine that actually draws a format (variants reuse a built-in one). */
export const engineOf = (id: string) => getFormat(id)?.engine ?? id;

export function catalog(formats: FormatDef[]) {
  return formats.map((f) => `${f.id.padEnd(17)}- ${f.label.toUpperCase()}. ${f.guide}`).join('\n');
}
