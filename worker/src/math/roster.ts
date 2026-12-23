import { oneMove } from './moves2.js';

/**
 * Math War roster (owner, Dec 7 2026): every math ball is saved and reused. Balls can be invented while
 * planning a video; once invented they are saved here (table math_balls) for later videos. Anything in math
 * is fair game as long as people recognise it as a thing in math (+ yes, ~ no).
 *
 * A ball = symbol + name + colour + stats + 1-2 abilities (+ optional passive). Abilities are built from a
 * fixed set of math-flavoured pieces (ABILITY_TYPES), so a newly invented ball needs no new code: the engine
 * (render/math-duel.ts) plays any combination.
 *
 * Symbol markup (drawn in a math font): plain text, x^{2}, F_{n}, sqrt{2}, frac{d}{dx}. Greek and math
 * characters as Unicode (π, φ, ∞, ∫, Σ, ∇, ∂, ≤, ∈, …).
 */
export type AbilityType = 'shot' | 'curve' | 'zone' | 'dash' | 'summon' | 'grow' | 'shrink' | 'heal' | 'shield' | 'teleport' | 'orbit' | 'beam' | 'gravity' | 'multiply' | 'invert' | 'drain' | 'wall' | 'rotate';
export type CurveFn = 'line' | 'parabola' | 'cubic' | 'exp' | 'log' | 'sin' | 'cos' | 'tan' | 'abs' | 'recip' | 'sqrt' | 'step' | 'gauss' | 'spiral' | 'cosh' | 'gamma' | 'decay' | 'waves' | 'area';

export interface Ability {
  type: AbilityType;
  name: string; // short label shown under the HP bar while it fires (max 16 chars), e.g. "ε-δ lock"
  cd: number; // cooldown seconds (1-8)
  dmg?: number; // base damage (per hit, or per second for lasting effects)
  // shot
  count?: number; pattern?: 'aimed' | 'spread' | 'ring' | 'spiral' | 'wave' | 'both' | 'grid'; speed?: number; size?: number; glyph?: string; seq?: number[]; homing?: number; bounce?: boolean;
  // curve
  fn?: CurveFn;
  // zone / orbit / gravity / beam / summon / wall / shield / shrink / invert / drain
  on?: 'self' | 'enemy' | 'center'; r?: number; shrink?: boolean; dur?: number; width?: number; sweep?: number; strength?: number;
  hp?: number; mode?: 'chase' | 'orbit' | 'rotate90' | 'mirror' | 'behind' | 'center' | 'through'; growth?: number; reflect?: boolean;
  factor?: number; max?: number; hits?: number; len?: number; amount?: number; mult?: number;
  // ---- after the restart (one move per ball, math/moves2.ts)
  what?: string; // plain-English explanation above the HP bar (max 42 chars)
  hold?: boolean; doubling?: boolean; cut?: number; swell?: boolean; wrap?: boolean; split?: number; dice?: boolean; // shot
  pull?: number; erase?: boolean; sides?: number; expand?: boolean; ring?: boolean; // zone
  aim?: 'tangent' | 'perp' | 'vertical' | 'axis' | 'legs'; wedge?: boolean; align?: boolean; // beam
  path?: 'eight'; chars?: string; // orbit
  deg?: number; // rotate
}
export interface Passive { type: 'regen' | 'armor' | 'thorns' | 'haste' | 'growth'; value: number; name: string }
export interface MathBall {
  key: string; // slug, unique per channel: 'e_x', 'pi', 'derivative'
  symbol: string; // markup, e.g. 'e^{x}'
  name: string; // what it is, e.g. 'Exponential function'
  say?: string; // how titles and captions name it, in plain English: 'the derivative'
  field: string; // algebra, calculus, geometry, numbers, constants, trigonometry, statistics, logic, sets, linear algebra, sequences, operators
  color: string; // hex
  concept: string; // one line: what it is in math and how that shows in its abilities
  stats: { hp: number; speed: number; size: number }; // hp is always 100
  abilities: Ability[];
  passive?: Passive | null;
}

export const ABILITY_TYPES: Record<AbilityType, string> = {
  shot: 'projectiles: count 1-12, pattern aimed|spread|ring|spiral|wave, speed 300-1100, size 6-20, glyph (≤3 chars drawn on each), optional seq (damage per shot in order, e.g. Fibonacci [1,1,2,3,5,8]), homing 0-1, bounce (off walls)',
  curve: 'draws a function graph across the arena from the caster toward the enemy that hurts while touching it: fn line|parabola|cubic|exp|log|sin|cos|tan|abs|recip|sqrt|step|gauss|spiral, dur 1-4 s, width 8-30, dmg per second',
  zone: 'a circle on self|enemy|center: r 60-260, shrink (closes in: hurts most at the end, like an ε-ball), dur 1-4, dmg per second inside',
  dash: 'burst toward the enemy: mult 2-4 (speed ×), dur 0.3-1.2, dmg on contact',
  summon: 'minions that chase (mode chase) or circle the caster (mode orbit): count 1-6, hp 5-30, glyph, growth (+count each cast, e.g. Fibonacci), dmg on contact',
  grow: 'grows: factor 1.05-1.4 (size and damage ×) each cast, max 1.5-3',
  shrink: 'shrinks the enemy: factor 0.4-0.9 (size and damage ×) for dur 2-5 s',
  heal: 'heals amount 5-40 (can go above the starting 100 HP, up to 150)',
  shield: 'invulnerable for dur 0.5-2.5 s; reflect: true also sends projectiles back',
  teleport: 'jumps: mode rotate90 (rotates its position 90° around the origin, like multiplying by i)|mirror (x → −x)|behind (behind the enemy)|center',
  orbit: 'satellites circling the caster: count 1-8, r 50-160, dur 2-6, glyph, dmg on contact',
  beam: 'a straight laser from the caster toward the enemy (a tangent line): dur 0.5-2.5, width 8-40, sweep 0-120 degrees, dmg per second',
  gravity: 'pulls (strength > 0) or pushes (< 0) the enemy toward on self|center: strength -1500..1500, dur 1-3',
  multiply: 'next hits deal factor 1.5-4 × damage: factor, hits 1-6',
  invert: 'reverses the enemy (velocity flipped, its damage negated to half) for dur 1-4',
  drain: 'a tether that steals life: dmg per second taken from the enemy and healed to the caster, dur 1-4',
  wall: 'places count 1-4 barriers len 80-300 for dur 2-6 that block balls and projectiles (axes, matrix lines)',
  rotate: 'spins the enemy around the origin of the graph and hurts it where it lands: deg 90|180, dmg',
};
/** The extra knobs single-move balls may use (the planner is told about them after the restart). */
export const EXTRA_KNOBS = `- shot also: hold (one shot per cast, each worth the next number of seq, staying on the last), doubling (1, 2, 4, 8 shots), cut 0.05-0.5 (takes that share of the enemy's remaining HP), swell (grows as it flies), wrap (leaves one side, enters the other), split 1-2 (breaks into smaller copies), dice (random 1-6), pattern both (from both sides at once) | grid (3 by 3 block)
- curve also: fn cosh|gamma|decay (a wave that dies out)|waves (3 sine waves)|area (fills the area under a curve)
- zone also: pull 300-1500 (drags the enemy in), erase (wipes out enemy shots inside), sides 3-6 (a polygon instead of a circle), expand (grows), ring (a loop the enemy can't leave)
- beam also: aim tangent (along the enemy's path)|perp (right angle)|vertical|axis (one axis at a time)|legs (a right triangle's long side), wedge (sweeps open an angle), align (hurts more when both move the same way)
- orbit also: path eight (a figure eight), chars (one character per satellite)`;

const clamp = (v: unknown, lo: number, hi: number, d: number) => { const x = Number(v); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };
const str = (v: unknown, n: number, d = '') => (typeof v === 'string' ? v.trim().slice(0, n) : d);
const hex = (c: unknown, d: string) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : d);
export const slugKey = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 32) || 'ball';

const FNS: CurveFn[] = ['line', 'parabola', 'cubic', 'exp', 'log', 'sin', 'cos', 'tan', 'abs', 'recip', 'sqrt', 'step', 'gauss', 'spiral', 'cosh', 'gamma', 'decay', 'waves', 'area'];
export function cleanAbility(a: any): Ability | null {
  if (!a || !(a.type in ABILITY_TYPES)) return null;
  const out: Ability = { type: a.type, name: str(a.name, 16, a.type), cd: clamp(a.cd, 1, 8, 3), dmg: clamp(a.dmg, 0, 40, 6) };
  const pick = <T extends string>(v: unknown, allowed: readonly T[], d: T) => (allowed.includes(v as T) ? (v as T) : d);
  switch (a.type as AbilityType) {
    case 'shot': Object.assign(out, { count: Math.round(clamp(a.count, 1, 12, 1)), pattern: pick(a.pattern, ['aimed', 'spread', 'ring', 'spiral', 'wave', 'both', 'grid'] as const, 'aimed'), speed: clamp(a.speed, 300, 1100, 650), size: clamp(a.size, 6, 20, 10), glyph: str(a.glyph, 3), homing: clamp(a.homing, 0, 1, 0), bounce: !!a.bounce, seq: Array.isArray(a.seq) ? a.seq.slice(0, 12).map((x: unknown) => clamp(x, 0, 40, 1)) : undefined }); break;
    case 'curve': Object.assign(out, { fn: pick(a.fn, FNS, 'parabola'), dur: clamp(a.dur, 1, 4, 2), width: clamp(a.width, 8, 30, 14) }); break;
    case 'zone': Object.assign(out, { on: pick(a.on, ['self', 'enemy', 'center'] as const, 'enemy'), r: clamp(a.r, 60, 260, 130), shrink: !!a.shrink, dur: clamp(a.dur, 1, 4, 2) }); break;
    case 'dash': Object.assign(out, { mult: clamp(a.mult, 2, 4, 3), dur: clamp(a.dur, 0.3, 1.2, 0.6) }); break;
    case 'summon': Object.assign(out, { count: Math.round(clamp(a.count, 1, 6, 2)), hp: clamp(a.hp, 5, 30, 10), glyph: str(a.glyph, 3), mode: pick(a.mode, ['chase', 'orbit'] as const, 'chase'), growth: Math.round(clamp(a.growth, 0, 3, 0)) }); break;
    case 'grow': Object.assign(out, { factor: clamp(a.factor, 1.05, 1.4, 1.15), max: clamp(a.max, 1.5, 3, 2) }); break;
    case 'shrink': Object.assign(out, { factor: clamp(a.factor, 0.4, 0.9, 0.6), dur: clamp(a.dur, 2, 5, 3) }); break;
    case 'heal': Object.assign(out, { amount: clamp(a.amount, 5, 40, 12) }); break;
    case 'shield': Object.assign(out, { dur: clamp(a.dur, 0.5, 2.5, 1.2), reflect: !!a.reflect }); break;
    case 'teleport': Object.assign(out, { mode: pick(a.mode, ['rotate90', 'mirror', 'behind', 'center', 'through'] as const, 'behind') }); break;
    case 'orbit': Object.assign(out, { count: Math.round(clamp(a.count, 1, 8, 3)), r: clamp(a.r, 50, 160, 90), dur: clamp(a.dur, 2, 6, 3), glyph: str(a.glyph, 3) }); break;
    case 'beam': Object.assign(out, { dur: clamp(a.dur, 0.5, 2.5, 1.2), width: clamp(a.width, 8, 40, 16), sweep: clamp(a.sweep, 0, 120, 30) }); break;
    case 'gravity': Object.assign(out, { strength: clamp(a.strength, -1500, 1500, 700), dur: clamp(a.dur, 1, 3, 1.5), on: pick(a.on, ['self', 'enemy', 'center'] as const, 'self') }); break;
    case 'multiply': Object.assign(out, { factor: clamp(a.factor, 1.5, 4, 2), hits: Math.round(clamp(a.hits, 1, 6, 2)) }); break;
    case 'invert': Object.assign(out, { dur: clamp(a.dur, 1, 4, 2) }); break;
    case 'drain': Object.assign(out, { dur: clamp(a.dur, 1, 4, 2) }); break;
    case 'wall': Object.assign(out, { count: Math.round(clamp(a.count, 1, 4, 2)), len: clamp(a.len, 80, 300, 180), dur: clamp(a.dur, 2, 6, 3) }); break;
    case 'rotate': out.deg = Number(a.deg) === 180 ? 180 : 90; break;
  }
  const what = str(a.what, 42); if (what) out.what = what;
  for (const k of ['hold', 'doubling', 'swell', 'wrap', 'dice', 'erase', 'expand', 'ring', 'wedge', 'align'] as const) if (a[k] === true) out[k] = true;
  if (a.cut != null) out.cut = clamp(a.cut, 0.05, 0.5, 0.1);
  if (a.split != null) out.split = Math.round(clamp(a.split, 1, 2, 1));
  if (a.pull != null) out.pull = clamp(a.pull, 300, 1500, 900);
  if (a.sides != null) out.sides = Math.round(clamp(a.sides, 3, 6, 4));
  if (['tangent', 'perp', 'vertical', 'axis', 'legs'].includes(a.aim)) { out.aim = a.aim; const g = str(a.glyph, 2); if (g) out.glyph = g; }
  if (a.path === 'eight') out.path = 'eight';
  const chars = str(a.chars, 8); if (chars) out.chars = chars;
  return out;
}

const DAMAGING: AbilityType[] = ['shot', 'curve', 'zone', 'dash', 'summon', 'orbit', 'beam', 'drain', 'rotate'];
export const deals = (a: Ability) => (DAMAGING.includes(a.type) || (a.type === 'teleport' && a.mode === 'through')) && (a.dmg ?? 0) > 0;

export function cleanBall(b: any): MathBall | null {
  if (!b || typeof b !== 'object') return null;
  const symbol = str(b.symbol, 24);
  const name = str(b.name, 40);
  if (!symbol || !name) return null;
  const abilities = (Array.isArray(b.abilities) ? b.abilities : []).map(cleanAbility).filter(Boolean).slice(0, 2) as Ability[];
  if (!abilities.length) return null;
  // every ball must be able to hurt: a fight between two balls that can't deal damage never ends
  if (!abilities.some(deals)) {
    const hit: Ability = { type: 'shot', name: 'Strike', cd: 2.2, dmg: 5, count: 2, pattern: 'spread', speed: 700, size: 10, glyph: '', homing: 0, bounce: false };
    if (abilities.length < 2) abilities.push(hit); else abilities[1] = hit;
  }
  const pt = ['regen', 'armor', 'thorns', 'haste', 'growth'];
  const passive = b.passive && pt.includes(b.passive.type) ? { type: b.passive.type, value: clamp(b.passive.value, 0, 1, 0.2), name: str(b.passive.name, 16, b.passive.type) } as Passive : null;
  return {
    key: slugKey(str(b.key, 32) || name), symbol, name, ...(str(b.say, 40) ? { say: str(b.say, 40) } : {}), field: str(b.field, 24, 'numbers').toLowerCase(), color: hex(b.color, '#7aa2ff'),
    concept: str(b.concept, 240), stats: { hp: 100, // every ball starts at 100 HP (owner, Dec 7)
       speed: clamp(b.stats?.speed, 180, 420, 280), size: clamp(b.stats?.size, 34, 60, 44) },
    abilities, passive,
  };
}

/** The same ball with its one move of the restart (season 2). */
export const seasonBall = (b: MathBall, season: number): MathBall => (season >= 2 ? oneMove(b, deals, cleanAbility) : b);

/** A one-line summary for prompts and the dashboard. */
export function abilityLine(b: MathBall) {
  return [...b.abilities.map((a) => `${a.name} (${a.what ? `${a.what}; ` : ''}${a.type}${a.fn ? ` ${a.fn}` : ''}${a.pattern ? ` ${a.pattern}` : ''}${a.mode ? ` ${a.mode}` : ''})`), b.passive ? `passive ${b.passive.name}` : ''].filter(Boolean).join(', ');
}

/** The starting roster (Dec 7 2026). Abilities are our own; each one follows from what the thing does in math. */
export const SEED_BALLS: MathBall[] = ([
  { key: 'plus', symbol: '+', name: 'Addition', field: 'operators', color: '#2fdc85', concept: 'Adds: every hit stacks one more.', stats: { hp: 100, speed: 300, size: 44 }, abilities: [{ type: 'shot', name: 'Add one', cd: 1.6, dmg: 3, count: 1, pattern: 'aimed', speed: 700, glyph: '', seq: [1, 2, 3, 4, 5, 6, 7, 8] }, { type: 'summon', name: 'Carry the 1', cd: 5, dmg: 4, count: 1, hp: 10, glyph: '1', mode: 'chase', growth: 1 }] },
  { key: 'minus', symbol: '−', name: 'Subtraction', field: 'operators', color: '#ff5470', concept: 'Takes away: steals and negates.', stats: { hp: 100, speed: 300, size: 44 }, abilities: [{ type: 'drain', name: 'Take away', cd: 4, dmg: 7, dur: 2 }, { type: 'invert', name: 'Negate', cd: 6, dur: 2 }] },
  { key: 'times', symbol: '×', name: 'Multiplication', field: 'operators', color: '#ffb627', concept: 'Multiplies: the next hits count double, triple.', stats: { hp: 95, speed: 290, size: 44 }, abilities: [{ type: 'multiply', name: 'Times 3', cd: 5, factor: 3, hits: 2 }, { type: 'shot', name: 'Product', cd: 1.8, dmg: 4, count: 2, pattern: 'spread', speed: 650, glyph: '×' }] },
  { key: 'divide', symbol: '÷', name: 'Division', field: 'operators', color: '#3fe0ff', concept: 'Divides: cuts the enemy into smaller parts.', stats: { hp: 100, speed: 280, size: 44 }, abilities: [{ type: 'shrink', name: 'Halve', cd: 6, factor: 0.5, dur: 3 }, { type: 'shot', name: 'Remainder', cd: 2, dmg: 4, count: 3, pattern: 'spread', speed: 600, glyph: 'r' }] },
  { key: 'equals', symbol: '=', name: 'Equals', field: 'operators', color: '#e9eefc', concept: 'Balances both sides: walls of equal length.', stats: { hp: 110, speed: 250, size: 44 }, abilities: [{ type: 'wall', name: 'Balance', cd: 5, count: 2, len: 220, dur: 3 }, { type: 'beam', name: 'Both sides', cd: 3, dmg: 14, dur: 1, width: 14, sweep: 0 }] },
  { key: 'sqrt', symbol: 'sqrt{x}', name: 'Square root', field: 'algebra', color: '#5ad1c4', concept: 'Square root: cuts things down, and grows slower than anything.', stats: { hp: 105, speed: 280, size: 46 }, abilities: [{ type: 'curve', name: 'Root curve', cd: 3, dmg: 14, fn: 'sqrt', dur: 2, width: 16 }, { type: 'shrink', name: 'Root it', cd: 7, factor: 0.7, dur: 3 }] },
  { key: 'sqrt2', symbol: 'sqrt{2}', name: 'Root two', field: 'numbers', color: '#3fe0ff', concept: 'The first irrational number: never repeats, never settles.', stats: { hp: 90, speed: 360, size: 42 }, abilities: [{ type: 'dash', name: 'Irrational dash', cd: 2.2, dmg: 9, mult: 3, dur: 0.5 }, { type: 'shot', name: '1.41421…', cd: 2.5, dmg: 2, count: 6, pattern: 'wave', speed: 650, glyph: '·', seq: [1, 4, 1, 4, 2, 1] }] },
  { key: 'pi', symbol: 'π', name: 'Pi', field: 'constants', color: '#4d8bff', concept: 'The circle constant: everything goes round.', stats: { hp: 100, speed: 290, size: 46 }, abilities: [{ type: 'orbit', name: '3.14 orbit', cd: 5, dmg: 6, count: 3, r: 110, dur: 4, glyph: '•' }, { type: 'zone', name: 'Full circle', cd: 4, dmg: 10, on: 'enemy', r: 140, shrink: true, dur: 2 }] },
  { key: 'e', symbol: 'e', name: "Euler's number", field: 'constants', color: '#ff7a2f', concept: '2.718…: the number of natural growth.', stats: { hp: 100, speed: 290, size: 44 }, abilities: [{ type: 'grow', name: 'Compound', cd: 4, factor: 1.12, max: 2 }, { type: 'shot', name: '2.718', cd: 1.8, dmg: 4, count: 2, pattern: 'aimed', speed: 700, glyph: 'e' }] },
  { key: 'i', symbol: 'i', name: 'Imaginary unit', field: 'numbers', color: '#ff4fb8', concept: 'i rotates by 90° on the complex plane (i² = −1).', stats: { hp: 95, speed: 320, size: 42 }, abilities: [{ type: 'teleport', name: 'Rotate 90°', cd: 2.5, mode: 'rotate90' }, { type: 'shot', name: 'i² = −1', cd: 2, dmg: 5, count: 4, pattern: 'ring', speed: 550, glyph: 'i' }] },
  { key: 'phi', symbol: 'φ', name: 'Golden ratio', field: 'constants', color: '#ffd23f', concept: '1.618…: the golden spiral.', stats: { hp: 100, speed: 290, size: 44 }, abilities: [{ type: 'curve', name: 'Golden spiral', cd: 3.5, dmg: 12, fn: 'spiral', dur: 2.5, width: 14 }, { type: 'heal', name: 'Perfect ratio', cd: 7, amount: 12 }] },
  { key: 'infinity', symbol: '∞', name: 'Infinity', field: 'numbers', color: '#a35cff', concept: 'Never ends: endless loops, very hard to finish off.', stats: { hp: 120, speed: 250, size: 48 }, abilities: [{ type: 'orbit', name: 'Endless loop', cd: 5, dmg: 5, count: 2, r: 130, dur: 5, glyph: '∞' }, { type: 'shield', name: 'Unbounded', cd: 7, dur: 1.5 }], passive: { type: 'regen', value: 0.6, name: 'Never ends' } },
  { key: 'zero', symbol: '0', name: 'Zero', field: 'numbers', color: '#c9cfdc', concept: 'Anything times zero is zero: wipes out the next hits.', stats: { hp: 100, speed: 280, size: 44 }, abilities: [{ type: 'shield', name: 'Times zero', cd: 4, dur: 1.4 }, { type: 'zone', name: 'Null point', cd: 3.5, dmg: 11, on: 'self', r: 150, dur: 2 }] },
  { key: 'factorial', symbol: 'n!', name: 'Factorial', field: 'numbers', color: '#ff3b5c', concept: 'n! explodes: 1, 2, 6, 24, 120…', stats: { hp: 95, speed: 270, size: 44 }, abilities: [{ type: 'shot', name: 'n! barrage', cd: 3, dmg: 1, count: 5, pattern: 'spread', speed: 650, glyph: '!', seq: [1, 2, 6, 24, 1] }, { type: 'grow', name: 'Next n', cd: 5, factor: 1.2, max: 2.4 }] },
  { key: 'fibonacci', symbol: 'F_{n}', name: 'Fibonacci', field: 'sequences', color: '#ffb627', concept: 'Each term is the sum of the two before: 1, 1, 2, 3, 5, 8…', stats: { hp: 100, speed: 290, size: 44 }, abilities: [{ type: 'summon', name: '1, 1, 2, 3, 5', cd: 4.5, dmg: 4, count: 1, hp: 8, glyph: 'F', mode: 'chase', growth: 1 }, { type: 'shot', name: 'Sequence', cd: 2.4, dmg: 1, count: 6, pattern: 'aimed', speed: 700, glyph: '', seq: [1, 1, 2, 3, 5, 8] }] },
  { key: 'x_squared', symbol: 'x^{2}', name: 'Square', field: 'algebra', color: '#2fdc85', concept: 'The parabola: symmetric, and it climbs fast.', stats: { hp: 100, speed: 280, size: 44 }, abilities: [{ type: 'curve', name: 'Parabola', cd: 3, dmg: 14, fn: 'parabola', dur: 2, width: 16 }, { type: 'multiply', name: 'Squared', cd: 6, factor: 2, hits: 2 }] },
  { key: 'x_cubed', symbol: 'x^{3}', name: 'Cube', field: 'algebra', color: '#3d8bff', concept: 'The cubic: an S-curve that flips sign.', stats: { hp: 100, speed: 280, size: 44 }, abilities: [{ type: 'curve', name: 'Cubic S', cd: 3, dmg: 13, fn: 'cubic', dur: 2.2, width: 16 }, { type: 'invert', name: 'Odd function', cd: 6, dur: 2 }] },
  { key: 'e_x', symbol: 'e^{x}', name: 'Exponential', field: 'calculus', color: '#ff7a2f', concept: 'e^x grows faster and faster, and is its own derivative.', stats: { hp: 95, speed: 280, size: 44 }, abilities: [{ type: 'curve', name: 'Exponential', cd: 3, dmg: 16, fn: 'exp', dur: 2, width: 16 }, { type: 'grow', name: 'Growth', cd: 4.5, factor: 1.15, max: 2.2 }] },
  { key: 'ln', symbol: 'ln x', name: 'Natural log', field: 'calculus', color: '#5ad1c4', concept: 'The inverse of e^x: undoes growth, flattens everything.', stats: { hp: 105, speed: 270, size: 46 }, abilities: [{ type: 'curve', name: 'Log curve', cd: 3, dmg: 12, fn: 'log', dur: 2.2, width: 16 }, { type: 'shrink', name: 'Undo growth', cd: 6, factor: 0.6, dur: 3 }] },
  { key: 'sin', symbol: 'sin x', name: 'Sine', field: 'trigonometry', color: '#ff4fb8', concept: 'The wave: up, down, forever periodic.', stats: { hp: 100, speed: 300, size: 46 }, abilities: [{ type: 'curve', name: 'Sine wave', cd: 2.8, dmg: 13, fn: 'sin', dur: 2.4, width: 16 }, { type: 'shot', name: 'Period 2π', cd: 2.4, dmg: 4, count: 3, pattern: 'wave', speed: 600, glyph: '~' }] },
  { key: 'cos', symbol: 'cos x', name: 'Cosine', field: 'trigonometry', color: '#a35cff', concept: 'Sine shifted by 90°: always one step ahead.', stats: { hp: 100, speed: 300, size: 46 }, abilities: [{ type: 'curve', name: 'Cosine wave', cd: 2.8, dmg: 13, fn: 'cos', dur: 2.4, width: 16 }, { type: 'teleport', name: 'Phase shift', cd: 4, mode: 'behind' }] },
  { key: 'tan', symbol: 'tan x', name: 'Tangent', field: 'trigonometry', color: '#ff3b5c', concept: 'Shoots off to infinity at every asymptote.', stats: { hp: 90, speed: 310, size: 44 }, abilities: [{ type: 'curve', name: 'Asymptote', cd: 3.2, dmg: 18, fn: 'tan', dur: 1.6, width: 14 }, { type: 'dash', name: 'To infinity', cd: 3, dmg: 8, mult: 3.5, dur: 0.5 }] },
  { key: 'abs', symbol: '|x|', name: 'Absolute value', field: 'algebra', color: '#e9eefc', concept: 'Distance from zero: nothing negative survives it.', stats: { hp: 110, speed: 270, size: 44 }, abilities: [{ type: 'curve', name: 'V graph', cd: 3, dmg: 14, fn: 'abs', dur: 2, width: 18 }, { type: 'shield', name: 'No negatives', cd: 6, dur: 1.2, reflect: true }] },
  { key: 'reciprocal', symbol: 'frac{1}{x}', name: 'Reciprocal', field: 'algebra', color: '#ffd23f', concept: 'The hyperbola: huge near zero, tiny far away.', stats: { hp: 100, speed: 290, size: 46 }, abilities: [{ type: 'curve', name: 'Hyperbola', cd: 3, dmg: 14, fn: 'recip', dur: 2, width: 16 }, { type: 'invert', name: 'Flip it', cd: 5.5, dur: 2 }] },
  { key: 'derivative', symbol: 'frac{d}{dx}', name: 'Derivative', field: 'calculus', color: '#3fe0ff', concept: 'The slope at a point: the tangent line.', stats: { hp: 100, speed: 300, size: 48 }, abilities: [{ type: 'beam', name: 'Tangent line', cd: 3, dmg: 18, dur: 1.2, width: 14, sweep: 25 }, { type: 'shrink', name: 'Lower power', cd: 6, factor: 0.7, dur: 3 }] },
  { key: 'integral', symbol: '∫', name: 'Integral', field: 'calculus', color: '#2fdc85', concept: 'Area under the curve: it adds up over time.', stats: { hp: 105, speed: 270, size: 46 }, abilities: [{ type: 'drain', name: 'Area under', cd: 4, dmg: 8, dur: 2.5 }, { type: 'zone', name: '+ C', cd: 5, dmg: 7, on: 'self', r: 160, dur: 2.5 }] },
  { key: 'sigma', symbol: 'Σ', name: 'Summation', field: 'sequences', color: '#ffb627', concept: 'Adds a whole series up at once.', stats: { hp: 100, speed: 280, size: 46 }, abilities: [{ type: 'shot', name: 'Series', cd: 3, dmg: 1, count: 8, pattern: 'spiral', speed: 600, glyph: 'Σ', seq: [1, 2, 3, 4, 5, 6, 7, 8] }, { type: 'multiply', name: 'Sum it up', cd: 6, factor: 2.5, hits: 1 }] },
  { key: 'limit', symbol: 'lim', name: 'Limit', field: 'calculus', color: '#a35cff', concept: 'Gets closer and closer: within any ε.', stats: { hp: 100, speed: 290, size: 46 }, abilities: [{ type: 'zone', name: 'ε closes in', cd: 3.5, dmg: 14, on: 'enemy', r: 170, shrink: true, dur: 2.2 }, { type: 'gravity', name: 'Approach', cd: 4.5, strength: 800, dur: 1.5, on: 'self' }] },
  { key: 'partial', symbol: '∂', name: 'Partial derivative', field: 'calculus', color: '#5ad1c4', concept: 'Slope in one direction while the rest holds still.', stats: { hp: 100, speed: 300, size: 46 }, abilities: [{ type: 'beam', name: 'One axis', cd: 2.6, dmg: 14, dur: 0.9, width: 12, sweep: 0 }, { type: 'wall', name: 'Hold constant', cd: 5, count: 1, len: 260, dur: 3 }] },
  { key: 'nabla', symbol: '∇', name: 'Gradient', field: 'calculus', color: '#ff7a2f', concept: 'Points the steepest way uphill.', stats: { hp: 100, speed: 300, size: 46 }, abilities: [{ type: 'gravity', name: 'Steepest path', cd: 3.5, strength: -1100, dur: 1.4, on: 'self' }, { type: 'shot', name: 'Gradient', cd: 2, dmg: 5, count: 3, pattern: 'aimed', speed: 800, glyph: '▼', homing: 0.4 }] },
  { key: 'matrix', symbol: '[ ]', name: 'Matrix', field: 'linear algebra', color: '#3d8bff', concept: 'Rows and columns: transforms whole space.', stats: { hp: 115, speed: 250, size: 48 }, abilities: [{ type: 'wall', name: 'Rows × cols', cd: 4.5, count: 3, len: 200, dur: 3.5 }, { type: 'shot', name: 'Grid fire', cd: 2.2, dmg: 4, count: 4, pattern: 'ring', speed: 650, glyph: '' , seq: [1, 0, 0, 1] }] },
  { key: 'vector', symbol: '→', name: 'Vector', field: 'linear algebra', color: '#ff4fb8', concept: 'Magnitude and direction.', stats: { hp: 95, speed: 340, size: 42 }, abilities: [{ type: 'dash', name: 'Direction', cd: 2, dmg: 9, mult: 3, dur: 0.5 }, { type: 'shot', name: 'Arrows', cd: 2, dmg: 5, count: 2, pattern: 'aimed', speed: 900, glyph: '→' }] },
  { key: 'prime', symbol: 'p', name: 'Prime number', field: 'numbers', color: '#ffd23f', concept: 'Only divisible by 1 and itself: hits come in primes.', stats: { hp: 100, speed: 290, size: 44 }, abilities: [{ type: 'shot', name: '2, 3, 5, 7', cd: 2.6, dmg: 1, count: 5, pattern: 'spread', speed: 650, glyph: '', seq: [2, 3, 5, 7, 11] }, { type: 'shield', name: 'Indivisible', cd: 6, dur: 1.4 }] },
  { key: 'percent', symbol: '%', name: 'Percent', field: 'numbers', color: '#2fdc85', concept: 'Out of a hundred: takes a cut of whatever is left.', stats: { hp: 100, speed: 290, size: 44 }, abilities: [{ type: 'drain', name: '20% off', cd: 4, dmg: 7, dur: 2 }, { type: 'shot', name: 'Discount', cd: 2.4, dmg: 5, count: 2, pattern: 'spread', speed: 650, glyph: '%' }] },
  { key: 'log', symbol: 'log', name: 'Logarithm', field: 'algebra', color: '#c9cfdc', concept: 'Counts the zeros: turns huge into small.', stats: { hp: 105, speed: 270, size: 46 }, abilities: [{ type: 'shrink', name: 'log scale', cd: 5.5, factor: 0.55, dur: 3 }, { type: 'curve', name: 'Log curve', cd: 3.2, dmg: 12, fn: 'log', dur: 2, width: 16 }] },
  { key: 'mod', symbol: 'mod', name: 'Modulo', field: 'numbers', color: '#3fe0ff', concept: 'Wraps around like a clock.', stats: { hp: 100, speed: 300, size: 46 }, abilities: [{ type: 'teleport', name: 'Wrap around', cd: 3, mode: 'mirror' }, { type: 'orbit', name: 'Clock', cd: 5, dmg: 5, count: 4, r: 100, dur: 3.5, glyph: '' }] },
  { key: 'gaussian', symbol: 'N(μ,σ)', name: 'Normal distribution', field: 'statistics', color: '#ff4fb8', concept: 'The bell curve: most things land near the middle.', stats: { hp: 100, speed: 280, size: 50 }, abilities: [{ type: 'curve', name: 'Bell curve', cd: 3, dmg: 14, fn: 'gauss', dur: 2.2, width: 18 }, { type: 'gravity', name: 'Mean pull', cd: 5, strength: 700, dur: 1.6, on: 'center' }] },
  { key: 'step', symbol: '⌊x⌋', name: 'Floor function', field: 'algebra', color: '#ff7a2f', concept: 'Rounds down in steps.', stats: { hp: 105, speed: 280, size: 44 }, abilities: [{ type: 'curve', name: 'Staircase', cd: 3, dmg: 13, fn: 'step', dur: 2.2, width: 16 }, { type: 'shield', name: 'Round down', cd: 6, dur: 1.2 }] },
  { key: 'triangle', symbol: '△', name: 'Triangle', field: 'geometry', color: '#2fdc85', concept: 'Three sides, angles add to 180°.', stats: { hp: 110, speed: 270, size: 46 }, abilities: [{ type: 'shot', name: '180°', cd: 2.2, dmg: 5, count: 3, pattern: 'ring', speed: 650, glyph: '▲' }, { type: 'wall', name: 'Three sides', cd: 5, count: 3, len: 160, dur: 3 }] },
  { key: 'pythagoras', symbol: 'a^{2}+b^{2}', name: 'Pythagorean theorem', field: 'geometry', color: '#ffd23f', concept: 'a² + b² = c²: always the hypotenuse.', stats: { hp: 100, speed: 290, size: 56 }, abilities: [{ type: 'beam', name: 'Hypotenuse', cd: 3, dmg: 16, dur: 1, width: 18, sweep: 40 }, { type: 'multiply', name: 'Squared sum', cd: 6, factor: 2, hits: 2 }] },
  { key: 'set', symbol: '∅', name: 'Empty set', field: 'sets', color: '#c9cfdc', concept: 'Contains nothing: attacks go into the void.', stats: { hp: 95, speed: 300, size: 44 }, abilities: [{ type: 'shield', name: 'Nothing inside', cd: 4.5, dur: 1.6, reflect: true }, { type: 'zone', name: 'The void', cd: 4, dmg: 9, on: 'self', r: 150, dur: 2 }] },
  { key: 'mean', symbol: 'x̄', name: 'Mean', field: 'statistics', color: '#3fe0ff', concept: 'The average: pulls everything to the middle.', stats: { hp: 105, speed: 280, size: 44 }, abilities: [{ type: 'gravity', name: 'Regress to mean', cd: 4, strength: 900, dur: 1.6, on: 'center' }, { type: 'zone', name: 'The middle', cd: 3.5, dmg: 11, on: 'center', r: 200, dur: 2.2 }] },
  { key: 'std_dev', symbol: 'σ', name: 'Standard deviation', field: 'statistics', color: '#ff7a2f', concept: 'How spread out things are: scatters shots wide.', stats: { hp: 100, speed: 300, size: 44 }, abilities: [{ type: 'shot', name: '±1σ spread', cd: 2.4, dmg: 4, count: 5, pattern: 'spread', speed: 650, glyph: 'σ' }, { type: 'teleport', name: 'Outlier', cd: 4, mode: 'behind' }] },
  { key: 'choose', symbol: 'nCr', name: 'Combinations', field: 'combinatorics', color: '#ffd23f', concept: 'n choose r: picks a few out of many.', stats: { hp: 100, speed: 290, size: 46 }, abilities: [{ type: 'shot', name: 'Pick r of n', cd: 3, dmg: 1, count: 6, pattern: 'ring', speed: 600, glyph: '', seq: [1, 5, 10, 10, 5, 1] }, { type: 'summon', name: 'Subsets', cd: 6, dmg: 4, count: 2, hp: 8, glyph: 'C', mode: 'chase' }] },
  { key: 'gamma', symbol: 'Γ', name: 'Gamma function', field: 'calculus', color: '#a35cff', concept: 'Factorial for every number, not just whole ones: smooth, huge growth.', stats: { hp: 100, speed: 280, size: 46 }, abilities: [{ type: 'grow', name: 'Γ(n+1) = n!', cd: 4, factor: 1.15, max: 2.4 }, { type: 'curve', name: 'Smooth factorial', cd: 3.4, dmg: 14, fn: 'exp', dur: 2, width: 16 }] },
  { key: 'zeta', symbol: 'ζ', name: 'Riemann zeta', field: 'numbers', color: '#ff4fb8', concept: 'The famous unsolved one: its zeros line up on one line.', stats: { hp: 105, speed: 280, size: 44 }, abilities: [{ type: 'wall', name: 'Critical line', cd: 5, count: 1, len: 300, dur: 3.5 }, { type: 'shot', name: 'Zeros', cd: 2.4, dmg: 4, count: 4, pattern: 'aimed', speed: 750, glyph: '0' }] },
  { key: 'mandelbrot', symbol: 'z^{2}+c', name: 'Mandelbrot set', field: 'fractals', color: '#2fdc85', concept: 'z → z² + c over and over: a fractal that never ends.', stats: { hp: 100, speed: 280, size: 52 }, abilities: [{ type: 'summon', name: 'Self-similar', cd: 5, dmg: 4, count: 2, hp: 8, glyph: 'z', mode: 'chase', growth: 1 }, { type: 'shot', name: 'Iterate', cd: 2.6, dmg: 3, count: 6, pattern: 'spiral', speed: 600, glyph: '' }] },
  { key: 'cosh', symbol: 'cosh x', name: 'Hyperbolic cosine', field: 'trigonometry', color: '#5ad1c4', concept: 'The catenary: the curve a hanging chain makes.', stats: { hp: 105, speed: 280, size: 48 }, abilities: [{ type: 'curve', name: 'Catenary', cd: 3, dmg: 14, fn: 'parabola', dur: 2.2, width: 18 }, { type: 'gravity', name: 'Hanging chain', cd: 5, strength: 800, dur: 1.4, on: 'self' }] },
  { key: 'determinant', symbol: 'det', name: 'Determinant', field: 'linear algebra', color: '#ffb627', concept: 'How much a matrix stretches area; zero means it collapses.', stats: { hp: 105, speed: 280, size: 46 }, abilities: [{ type: 'shrink', name: 'det = 0', cd: 6, factor: 0.5, dur: 2.5 }, { type: 'zone', name: 'Scale area', cd: 3.5, dmg: 12, on: 'enemy', r: 170, dur: 1.8 }] },
  { key: 'dot', symbol: 'a·b', name: 'Dot product', field: 'linear algebra', color: '#3d8bff', concept: 'How much two vectors point the same way.', stats: { hp: 100, speed: 300, size: 46 }, abilities: [{ type: 'beam', name: 'Projection', cd: 3, dmg: 15, dur: 1, width: 14, sweep: 20 }, { type: 'drain', name: 'Same direction', cd: 5, dmg: 7, dur: 2 }] },
  { key: 'cross', symbol: 'a×b', name: 'Cross product', field: 'linear algebra', color: '#ff3b5c', concept: 'Makes a vector at right angles to both.', stats: { hp: 100, speed: 300, size: 46 }, abilities: [{ type: 'teleport', name: 'Right angle', cd: 3, mode: 'rotate90' }, { type: 'dash', name: 'Normal vector', cd: 3, dmg: 9, mult: 3, dur: 0.5 }] },
  { key: 'euler_identity', symbol: 'e^{iπ}', name: "Euler's identity", field: 'constants', color: '#ffd23f', concept: 'e^{iπ} + 1 = 0: e, i and π in one line, a half turn on the circle.', stats: { hp: 100, speed: 290, size: 46 }, abilities: [{ type: 'teleport', name: 'Half turn', cd: 3.5, mode: 'mirror' }, { type: 'zone', name: '+1 = 0', cd: 4, dmg: 12, on: 'enemy', r: 150, shrink: true, dur: 2 }] },
  { key: 'fourier', symbol: 'ℱ', name: 'Fourier transform', field: 'calculus', color: '#ff4fb8', concept: 'Breaks anything into sine waves.', stats: { hp: 100, speed: 290, size: 46 }, abilities: [{ type: 'curve', name: 'Frequencies', cd: 2.8, dmg: 12, fn: 'sin', dur: 2.4, width: 14 }, { type: 'shot', name: 'Harmonics', cd: 2.6, dmg: 3, count: 4, pattern: 'wave', speed: 650, glyph: '~' }] },
  { key: 'laplace', symbol: 'ℒ', name: 'Laplace transform', field: 'calculus', color: '#a35cff', concept: 'Turns hard calculus into easy algebra.', stats: { hp: 105, speed: 280, size: 46 }, abilities: [{ type: 'invert', name: 'To s-domain', cd: 5, dur: 2.5 }, { type: 'curve', name: 'Decay', cd: 3.2, dmg: 13, fn: 'exp', dur: 2, width: 16 }] },
  { key: 'gcd', symbol: 'gcd', name: 'Greatest common divisor', field: 'numbers', color: '#2fdc85', concept: 'The biggest number that divides both: cuts down to the core.', stats: { hp: 105, speed: 280, size: 46 }, abilities: [{ type: 'shrink', name: 'Divide out', cd: 5.5, factor: 0.6, dur: 3 }, { type: 'shot', name: 'Euclid steps', cd: 2.4, dmg: 1, count: 4, pattern: 'aimed', speed: 750, glyph: '', seq: [8, 5, 3, 2] }] },
  { key: 'delta', symbol: 'Δ', name: 'Change (delta)', field: 'calculus', color: '#ff7a2f', concept: 'The change between two points.', stats: { hp: 100, speed: 320, size: 44 }, abilities: [{ type: 'dash', name: 'Δx', cd: 2.4, dmg: 9, mult: 3, dur: 0.5 }, { type: 'teleport', name: 'Jump Δ', cd: 4, mode: 'behind' }] },
  { key: 'theta', symbol: 'θ', name: 'Angle', field: 'geometry', color: '#3fe0ff', concept: 'An angle: sweeps around a point.', stats: { hp: 100, speed: 300, size: 44 }, abilities: [{ type: 'beam', name: 'Sweep θ', cd: 3.2, dmg: 13, dur: 1.6, width: 14, sweep: 110 }, { type: 'orbit', name: 'Radians', cd: 5, dmg: 5, count: 2, r: 100, dur: 3, glyph: '' }] },
  { key: 'probability', symbol: 'P(A)', name: 'Probability', field: 'statistics', color: '#c9cfdc', concept: 'Chance: some hits land, some don\'t.', stats: { hp: 100, speed: 300, size: 48 }, abilities: [{ type: 'shot', name: 'Roll the dice', cd: 2, dmg: 1, count: 3, pattern: 'spread', speed: 700, glyph: '', seq: [1, 6, 2, 5, 3, 4] }, { type: 'shield', name: 'P = 0', cd: 5.5, dur: 1.3 }] },
  { key: 'contour', symbol: '∮', name: 'Contour integral', field: 'calculus', color: '#5ad1c4', concept: 'An integral all the way around a closed loop.', stats: { hp: 105, speed: 280, size: 46 }, abilities: [{ type: 'zone', name: 'Closed loop', cd: 4, dmg: 11, on: 'enemy', r: 160, shrink: true, dur: 2.2 }, { type: 'drain', name: 'Around it', cd: 5, dmg: 7, dur: 2 }] },
  { key: 'product', symbol: '∏', name: 'Product', field: 'sequences', color: '#ff3b5c', concept: 'Multiplies a whole sequence together.', stats: { hp: 100, speed: 280, size: 46 }, abilities: [{ type: 'multiply', name: 'Multiply all', cd: 5, factor: 3, hits: 2 }, { type: 'shot', name: '1·2·3·4', cd: 2.6, dmg: 1, count: 4, pattern: 'aimed', speed: 700, glyph: '', seq: [1, 2, 3, 4] }] },
  { key: 'aleph', symbol: 'ℵ_{0}', name: 'Aleph-null', field: 'sets', color: '#a35cff', concept: 'The smallest infinity: the size of the counting numbers.', stats: { hp: 115, speed: 260, size: 46 }, abilities: [{ type: 'summon', name: 'Countable', cd: 5, dmg: 3, count: 3, hp: 6, glyph: 'ℕ', mode: 'chase', growth: 1 }, { type: 'shield', name: 'Infinite set', cd: 7, dur: 1.4 }], passive: { type: 'regen', value: 0.4, name: 'Countless' } },
  { key: 'div_zero', symbol: 'frac{1}{0}', name: 'Division by zero', field: 'numbers', color: '#ff3b5c', concept: 'Undefined: breaks the rules, chaos.', stats: { hp: 90, speed: 340, size: 46 }, abilities: [{ type: 'invert', name: 'Undefined', cd: 4.5, dur: 2 }, { type: 'shot', name: 'NaN', cd: 2.2, dmg: 5, count: 3, pattern: 'spread', speed: 700, glyph: '?', bounce: true }], passive: { type: 'thorns', value: 0.4, name: 'Breaks things' } },
] as MathBall[]).map((b) => cleanBall(b)!).filter(Boolean);
