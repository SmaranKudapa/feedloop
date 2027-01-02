import { createCanvas, type Canvas, type SKRSContext2D } from '@napi-rs/canvas';
import { H, hexA, Rng, Sim, W } from './sims.js';
import type { Competitor, SimSpec } from './types.js';
import { drawMath, plainMath } from './math-glyph.js';
import type { Ability, CurveFn, MathBall } from '../math/roster.js';

/**
 * Math War engine (owner, Dec 7 2026; reference channel @mathvsmath4 studied frame by frame, but the look
 * and every ability here are our own). Math balls fight on a coordinate plane until one is left.
 *
 * The arena IS a coordinate plane: dark graph paper with x/y axes (1 unit = 96 px). Graph attacks are
 * real graphs drawn on those axes (y = eˣ, y = 1/x with its asymptotes...), shifted to pass through the
 * enemy when cast. Balls glide like billiard balls and bounce; each casts its abilities on
 * cooldown (1-2 before the restart, exactly one after it: custom.season 2, math/moves2.ts).
 *
 * Every ability comes from a fixed set of pieces (math/roster.ts ABILITY_TYPES), so a ball invented by the
 * ideator plays without new code. Fights are tuned per video (seed + damage scale) so they end close, at
 * about 80% of durationSec, with the winner low on HP.
 *
 * Modes: duel (1v1), boss (first ball vs the rest, boss is bigger with more HP), ffa (everyone alone).
 * Tournament videos are duels with a stage label and a bracket shown at the end (custom.bracket).
 *
 * Layout (1080x1920): header with the fighters + VS (y 90-400), arena square (60..1020 x 440..1400),
 * HP panel (y 1440+), winner overlay over the arena at the end.
 */
const TAU = Math.PI * 2;
export const ARX = 60, ARY = 440, ARS = 960; // arena square
const ACX = ARX + ARS / 2, ACY = ARY + ARS / 2;
const U = 96; // px per unit on the axes
const PHYS = 1 / 120;
const BG = '#090c13';
const INK = '#eef2ff';
const DIM = 'rgba(238,242,255,0.55)';

/** After the restart (season 2) the graph paper is a dark green chalkboard with chalk-white lines, and balls get a thin
 *  inner ring: a quiet sign of the new start, with no text about it (owner, Dec 23 2026). */
const LOOKS = {
  1: { bg: BG, mid: '#111827', paper: '#0c111c', grid: '120,150,210', ink: '238,242,255', ring: false },
  2: { bg: '#07100d', mid: '#12241d', paper: '#0c1a15', grid: '140,205,170', ink: '244,240,226', ring: true },
};

export type MathMode = 'duel' | 'boss' | 'ffa';
export interface Bracket {
  slots: { s: string; c: string }[]; // 8 symbols in seeding order (match i = slots 2i vs 2i+1)
  results: { qf: (0 | 1 | null)[]; sf: (0 | 1 | null)[]; f: 0 | 1 | null }; // which side won each match so far
  match: { round: 'qf' | 'sf' | 'f'; index: number }; // the match this video plays
}

interface Ent {
  id: number; team: number; ball: MathBall | null; sym: string; color: string; name: string;
  x: number; y: number; vx: number; vy: number; baseR: number; r: number; speed: number;
  hp: number; maxHp: number; shownHp: number; chipHp: number; alive: boolean; boss: boolean;
  scale: number; shrinkF: number; shrinkT: number; shieldT: number; reflect: boolean; invertT: number;
  multF: number; multHits: number; dashT: number; dashMult: number; flash: number;
  cds: number[]; casts: number[]; label: string; labelT: number; deadT: number;
  owner: Ent | null; life: number; contact: number; // minions
  comp: Competitor | null;
}
interface Proj { x: number; y: number; vx: number; vy: number; r: number; owner: Ent; dmg: number; glyph: string; homing: number; bounces: number; life: number; wave: number; t0: number; px: number; py: number; target: Ent | null; alive: boolean; cut?: number; swell?: number; r0?: number; d0?: number; wraps?: number; split?: number }
type Seg = { ax: number; ay: number; bx: number; by: number };
interface Fx {
  uid: number; kind: 'curve' | 'spin' | 'line' | 'zone' | 'orbit' | 'beam' | 'gravity' | 'drain' | 'wall' | 'tp' | 'mult';
  owner: Ent; t0: number; dur: number; dmg: number; target: Ent | null; a: Ability;
  pts?: Float32Array[]; asym?: Seg[]; fromLeft?: boolean; // curve
  x?: number; y?: number; r?: number; follow?: Ent | null; // zone / gravity anchor
  ang?: number; // beam start angle / orbit phase
  segs?: Seg[]; // walls
  fx?: number; fy?: number; // teleport from
  tx?: number; ty?: number; // jump: where it lands
  line?: Seg; axis?: number; done?: boolean; // aimed lines, one-time hits
  area?: { u0: number; u1: number; f: (u: number) => number }; // integral
}
interface Pop { x: number; y: number; t0: number; text: string; color: string; size: number }

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const toU = (px: number) => (px - ACX) / U;
const toV = (py: number) => (ACY - py) / U;
const fromU = (u: number) => ACX + u * U;
const fromV = (v: number) => ACY - v * U;

function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay;
  const L = dx * dx + dy * dy;
  const t = L > 0 ? clamp(((px - ax) * dx + (py - ay) * dy) / L, 0, 1) : 0;
  const qx = ax + dx * t, qy = ay + dy * t;
  return { d: Math.hypot(px - qx, py - qy), qx, qy };
}


/** The gamma function (Lanczos), x > 0. */
function gammaFn(x: number): number {
  if (x <= 0.02) return NaN;
  if (x < 0.5) return Math.PI / (Math.sin(Math.PI * x) * gammaFn(1 - x));
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  const z = x - 1, t = z + 7.5;
  let s = c[0];
  for (let i = 1; i < 9; i++) s += c[i] / (z + i);
  return Math.sqrt(TAU) * Math.pow(t, z + 0.5) * Math.exp(-t) * s;
}
/** Inside a regular polygon with one corner up (r = distance to a corner), grown by pad. */
function inPoly(dx: number, dy: number, r: number, n: number, pad: number) {
  const ap = r * Math.cos(Math.PI / n) + pad;
  for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + ((i + 0.5) / n) * TAU; if (dx * Math.cos(a) + dy * Math.sin(a) > ap) return false; }
  return true;
}
const polyPath = (ctx: SKRSContext2D, x: number, y: number, r: number, n: number) => {
  ctx.beginPath();
  for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i / n) * TAU; if (i) ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  ctx.closePath();
};
/** A zone's size right now: closing in, growing, or steady. */
const zoneR = (f: Fx, k: number) => (f.a.shrink ? f.r! * (1 - (f.a.sides ? 0.55 : 0.72) * k) : f.a.expand ? f.r! * (0.4 + 0.6 * k) : f.r!);

/** Tuned (seed, damage scale) per spec, so simulate() and frameStream() build the same fight. */
/** A few words on what a move does, shown above the HP bar (owner, Dec 8). */
export function explain(a: Ability): string {
  if (a.what) return a.what;
  const n = a.count ?? 1;
  switch (a.type) {
    case 'shot': return a.seq?.length ? `shots worth ${a.seq.slice(0, 5).join(', ')}${a.seq.length > 5 ? '…' : ''}` : n === 1 ? 'fires a shot' : a.pattern === 'ring' ? `${n} shots all around` : a.pattern === 'spread' ? `${n} shots in a fan` : a.pattern === 'spiral' ? `${n}-shot spiral` : a.pattern === 'wave' ? `${n} wavy shots` : `${n} shots`;
    case 'curve': return 'attacks with its graph';
    case 'zone': return a.shrink ? 'a shrinking trap' : a.on === 'self' ? 'damage aura' : 'damage zone';
    case 'dash': return 'charges in';
    case 'summon': return a.growth ? 'summons more each time' : `summons ${n} minion${n > 1 ? 's' : ''}`;
    case 'grow': return 'grows bigger & stronger';
    case 'shrink': return 'shrinks the enemy';
    case 'heal': return 'heals';
    case 'shield': return a.reflect ? 'blocks & reflects' : 'blocks all damage';
    case 'teleport': return a.mode === 'rotate90' ? 'rotates 90° (× i)' : a.mode === 'mirror' ? 'flips sides' : a.mode === 'center' ? 'jumps to the origin' : 'jumps behind the enemy';
    case 'orbit': return `${n} orbiting satellite${n > 1 ? 's' : ''}`;
    case 'beam': return 'laser line';
    case 'gravity': return (a.strength ?? 1) > 0 ? 'pulls the enemy in' : 'pushes the enemy away';
    case 'multiply': return `next hit${(a.hits ?? 1) > 1 ? 's' : ''} ×${a.factor ?? 2}`;
    case 'invert': return 'reverses the enemy';
    case 'drain': return 'steals HP';
    case 'wall': return `builds ${n > 1 ? `${n} walls` : 'a wall'}`;
    case 'rotate': return `spins the enemy ${a.deg ?? 90}°`;
  }
}
const PASSIVE_WHAT: Record<string, string> = { regen: 'slowly heals', armor: 'takes less damage', thorns: 'hurts attackers', haste: 'extra fast', growth: 'slowly grows' };

/** A fight is calm until at least CALM_HP of damage has landed since the last time it counted: a 2 HP bump doesn't end a dry
 *  spell. Fighters close in on each other when it gets calm, and the tuner avoids fights calm for over CALM_OK s. */
const CALM_HP = 4, CALM_OK = 3.5;
/** An aura around the caster waits this long (s) for an enemy to come close before it goes off anyway. */
const AURA_WAIT = 1.6;

/** Heal and drain can lift HP above the starting 100, up to this multiple. */
const OVERHEAL = 1.5;
export const MODE_OF_TEMPLATE: Record<string, MathMode> = { math_duel: 'duel', math_tournament: 'duel', math_boss: 'boss', math_ffa: 'ffa' };

const TUNED = new Map<string, { seed: number; scale: number; bal: number[] }>();

export class MathDuel extends Sim {
  ents: Ent[] = [];
  proj: Proj[] = [];
  fx: Fx[] = [];
  pops: Pop[] = [];
  hitAt = new Map<string, number>();
  mode: MathMode;
  dmgScale: number;
  uid = 1;
  acc = 0;
  shake = 0;
  bg: Canvas | null = null;
  leader = -1; leadChanges = 0;
  calmFrom = 0; calmDmg = 0; longestCalm = 0; // see CALM_HP
  winnerEnt: Ent | null = null;
  bracket: Bracket | null;
  stage: string;
  headless = false;
  look: (typeof LOOKS)[1];

  bal: number[];
  records: Record<string, { w: number; l: number }> = {};
  constructor(spec: SimSpec, opts: { scale?: number; headless?: boolean; bal?: number[] } = {}) {
    super(spec);
    this.headless = !!opts.headless;
    this.bal = opts.bal ?? [];
    this.dmgScale = opts.scale ?? 1;
    const c = spec.custom ?? {};
    this.look = LOOKS[Number(c.season) >= 2 ? 2 : 1];
    const balls = (Array.isArray(c.balls) ? c.balls : []) as MathBall[];
    if (balls.length < 2) throw new Error('Math duel needs at least 2 balls in custom.balls');
    this.mode = (MODE_OF_TEMPLATE[spec.template] ?? (['duel', 'boss', 'ffa'].includes(String(c.mode)) ? c.mode : balls.length === 2 ? 'duel' : 'ffa')) as MathMode;
    this.records = (c.records && typeof c.records === 'object' ? c.records : {}) as Record<string, { w: number; l: number }>;
    if (this.mode === 'duel' && balls.length > 2) balls.length = 2;
    this.bracket = (c.bracket as Bracket) ?? null;
    this.stage = typeof c.stage === 'string' ? c.stage.slice(0, 32) : '';
    const n = balls.length;
    balls.forEach((b, i) => {
      const boss = this.mode === 'boss' && i === 0;
      // start spots: duel left/right, otherwise around a circle
      let x: number, y: number;
      if (n === 2) { x = ACX + (i === 0 ? -1 : 1) * 260; y = ACY + this.rng.range(-120, 120); }
      else if (boss) { x = ACX; y = ACY; }
      else { const a = (this.mode === 'boss' ? (i - 1) / (n - 1) : i / n) * TAU + this.rng.range(-0.3, 0.3); x = ACX + Math.cos(a) * 320; y = ACY + Math.sin(a) * 320; }
      const hpMul = boss ? 1 + 0.75 * (n - 1) : 1;
      const r = b.stats.size * 1.15 * (boss ? 1.4 : 1);
      // every ball starts at 100 HP (owner, Dec 7); only the boss gets more, to take on several at once
      const e = this.ent(this.mode === 'boss' ? (boss ? 0 : 1) : i, b, x, y, r, 100 * hpMul, b.stats.speed * (boss ? 0.85 : 1) * (b.passive?.type === 'haste' ? 1 + b.passive.value * 0.5 : 1));
      e.boss = boss;
      e.comp = spec.competitors[i] ?? { label: plainMath(b.symbol).slice(0, 14), color: b.color };
      e.cds = b.abilities.map((a, k) => 0.9 + this.rng.range(0.1, 0.9) * a.cd * (k === 0 ? 0.5 : 1));
      e.casts = b.abilities.map(() => 0);
    });
  }

  private ent(team: number, ball: MathBall | null, x: number, y: number, r: number, hp: number, speed: number, owner: Ent | null = null): Ent {
    const a = this.rng.range(0, TAU);
    const e: Ent = {
      id: this.uid++, team, ball, sym: ball?.symbol ?? '', color: ball?.color ?? '#ffffff', name: ball?.name ?? '',
      x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, baseR: r, r, speed, hp, maxHp: hp, shownHp: hp, chipHp: hp, alive: true, boss: false,
      scale: 1, shrinkF: 1, shrinkT: 0, shieldT: 0, reflect: false, invertT: 0, multF: 1, multHits: 0, dashT: 0, dashMult: 1, flash: 0,
      cds: [], casts: [], label: '', labelT: -9, deadT: -1, owner, life: Infinity, contact: 0, comp: null,
    };
    this.ents.push(e);
    return e;
  }

  get mains() { return this.ents.filter((e) => !e.owner); }

  // ------------------------------------------------------------------ simulation
  physics(dt: number) {
    this.acc += dt;
    while (this.acc >= PHYS - 1e-9) { this.acc -= PHYS; this.tick(PHYS); }
  }

  private target(e: Ent): Ent | null {
    let best: Ent | null = null, bd = Infinity;
    for (const o of this.ents) {
      if (!o.alive || o.team === e.team || o.owner) continue;
      const d = Math.hypot(o.x - e.x, o.y - e.y) - (o.hp / o.maxHp) * 120; // prefer weak, near
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }

  private tick(dt: number) {
    const t = this.t;
    // nobody has been hurt for a while: the fighters turn toward each other harder, so close-range attacks get to land
    const closeIn = 3.2 * clamp((t - this.calmFrom - 1.2) / 1.3, 0, 1);
    // ---- movement
    for (const e of this.ents) {
      if (!e.alive) continue;
      e.shrinkT = Math.max(0, e.shrinkT - dt); if (e.shrinkT === 0) e.shrinkF = 1;
      e.shieldT = Math.max(0, e.shieldT - dt); e.invertT = Math.max(0, e.invertT - dt); e.flash = Math.max(0, e.flash - dt * 4);
      e.dashT = Math.max(0, e.dashT - dt);
      if (e.ball?.passive?.type === 'growth') e.scale = Math.min(1.8, e.scale + e.ball.passive.value * 0.02 * dt);
      if (e.ball?.passive?.type === 'regen') e.hp = Math.min(e.maxHp, e.hp + e.ball.passive.value * 1.2 * dt);
      e.r = e.baseR * e.scale * e.shrinkF;
      if (e.owner) { e.life -= dt; if (e.life <= 0 || !e.owner.alive) { this.kill(e, null); continue; } }
      const tg = this.target(e);
      // steer gently toward the target so fights keep meeting (minions chase hard)
      const want = e.speed * (e.dashT > 0 ? e.dashMult : 1);
      if (tg) {
        const dx = tg.x - e.x, dy = tg.y - e.y, d = Math.hypot(dx, dy) || 1;
        const k = e.owner ? 5 : e.dashT > 0 ? 8 : 0.35 + closeIn;
        e.vx += (dx / d) * want * k * dt; e.vy += (dy / d) * want * k * dt;
      }
      const sp = Math.hypot(e.vx, e.vy) || 1;
      const ns = sp + (want - sp) * Math.min(1, dt * 3);
      e.vx = (e.vx / sp) * ns; e.vy = (e.vy / sp) * ns;
      e.x += e.vx * dt; e.y += e.vy * dt;
      // arena walls
      if (e.x < ARX + e.r) { e.x = ARX + e.r; e.vx = Math.abs(e.vx); this.wallHit(e); }
      if (e.x > ARX + ARS - e.r) { e.x = ARX + ARS - e.r; e.vx = -Math.abs(e.vx); this.wallHit(e); }
      if (e.y < ARY + e.r) { e.y = ARY + e.r; e.vy = Math.abs(e.vy); this.wallHit(e); }
      if (e.y > ARY + ARS - e.r) { e.y = ARY + ARS - e.r; e.vy = -Math.abs(e.vy); this.wallHit(e); }
      // ability walls (block enemies)
      for (const f of this.fx) if (f.kind === 'wall' && f.owner.team !== e.team) for (const s of f.segs!) {
        const q = segDist(e.x, e.y, s.ax, s.ay, s.bx, s.by);
        if (q.d < e.r + 7) {
          const nx = (e.x - q.qx) / (q.d || 1), ny = (e.y - q.qy) / (q.d || 1);
          e.x = q.qx + nx * (e.r + 7); e.y = q.qy + ny * (e.r + 7);
          const vn = e.vx * nx + e.vy * ny; if (vn < 0) { e.vx -= 2 * vn * nx; e.vy -= 2 * vn * ny; this.emit('thunk', 0.4); }
        }
      }
    }
    // ---- ball vs ball
    for (let i = 0; i < this.ents.length; i++) {
      const a = this.ents[i]; if (!a.alive) continue;
      for (let j = i + 1; j < this.ents.length; j++) {
        const b = this.ents[j]; if (!b.alive) continue;
        if (a.team === b.team && (a.owner || b.owner)) continue; // own minions pass through
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = a.r + b.r;
        if (d >= m || d === 0) continue;
        const nx = dx / d, ny = dy / d, ov = m - d;
        const wa = b.r * b.r / (a.r * a.r + b.r * b.r);
        a.x -= nx * ov * wa; a.y -= ny * ov * wa; b.x += nx * ov * (1 - wa); b.y += ny * ov * (1 - wa);
        const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rv < 0) { a.vx += rv * nx; a.vy += rv * ny; b.vx -= rv * nx; b.vy -= rv * ny; }
        if (a.team !== b.team) {
          const cx = a.x + nx * a.r, cy = a.y + ny * a.r;
          this.contact(a, b, cx, cy); this.contact(b, a, cx, cy);
        }
      }
    }
    // ---- abilities
    if (t > 0.8 && !this.finished) for (const e of this.mains) {
      if (!e.alive || !e.ball) continue;
      e.ball.abilities.forEach((a, k) => {
        e.cds[k] -= dt;
        if (e.cds[k] > 0) return;
        const tg = this.target(e);
        if (!tg) return;
        if (a.type === 'zone' && a.on === 'self' && e.cds[k] > -AURA_WAIT && Math.hypot(tg.x - e.x, tg.y - e.y) > (a.r ?? 130) + tg.r + 40) return; // hold the aura until someone is near
        if (a.type === 'heal' && e.hp > e.maxHp * 0.75) { e.cds[k] = 0.5; return; }
        this.cast(e, a, k, tg);
        e.cds[k] = a.cd * this.rng.range(0.9, 1.15);
      });
    }
    // ---- projectiles
    const born: Proj[] = [];
    for (const p of this.proj) {
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) { p.alive = false; continue; }
      if (p.swell) { const g = Math.min(3, 1 + (this.t - p.t0) * p.swell); p.r = p.r0! * g; p.dmg = p.d0! * g; }
      if (p.split && this.t - p.t0 > 0.42) { // breaks into three smaller copies of itself
        const a0 = Math.atan2(p.vy, p.vx), sp = Math.hypot(p.vx, p.vy) * 1.05;
        for (const d of [-0.42, 0, 0.42]) born.push({ ...p, px: p.x, py: p.y, vx: Math.cos(a0 + d) * sp, vy: Math.sin(a0 + d) * sp, r: p.r * 0.68, dmg: p.dmg * 0.6, t0: this.t, split: p.split - 1 });
        p.alive = false; continue;
      }
      if (p.homing > 0 && p.target?.alive) {
        const a = Math.atan2(p.vy, p.vx), want = Math.atan2(p.target.y - p.y, p.target.x - p.x);
        let da = want - a; da = Math.atan2(Math.sin(da), Math.cos(da));
        const na = a + clamp(da, -p.homing * 4 * dt, p.homing * 4 * dt), s = Math.hypot(p.vx, p.vy);
        p.vx = Math.cos(na) * s; p.vy = Math.sin(na) * s;
      }
      p.px += p.vx * dt; p.py += p.vy * dt;
      // wave shots wiggle sideways around their straight path
      if (p.wave) { const s = Math.hypot(p.vx, p.vy) || 1, off = Math.sin((this.t - p.t0) * 12 + p.wave) * 34; p.x = p.px + (-p.vy / s) * off; p.y = p.py + (p.vx / s) * off; }
      else { p.x = p.px; p.y = p.py; }
      if (p.x < ARX || p.x > ARX + ARS || p.y < ARY || p.y > ARY + ARS) {
        if (p.wraps) { // modulo: out on one side, in on the other
          p.wraps--;
          if (p.x < ARX) p.px += ARS; else if (p.x > ARX + ARS) p.px -= ARS;
          if (p.y < ARY) p.py += ARS; else if (p.y > ARY + ARS) p.py -= ARS;
          p.x = p.px; p.y = p.py;
        } else if (p.bounces > 0) {
          p.bounces--;
          if (p.x < ARX || p.x > ARX + ARS) p.vx = -p.vx; else p.vy = -p.vy;
          p.px = clamp(p.px, ARX + 1, ARX + ARS - 1); p.py = clamp(p.py, ARY + 1, ARY + ARS - 1);
        } else { p.alive = false; continue; }
      }
      for (const f of this.fx) if (f.kind === 'wall' && f.owner.team !== p.owner.team) for (const s of f.segs!) if (segDist(p.x, p.y, s.ax, s.ay, s.bx, s.by).d < p.r + 6) { p.alive = false; this.burst(p.x, p.y, f.owner.color, 5, 200); }
      if (!p.alive) continue;
      for (const e of this.ents) {
        if (!e.alive || e.team === p.owner.team) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) > e.r + p.r) continue;
        if (e.shieldT > 0 && e.reflect) { // sent back
          p.owner = e; p.vx = -p.vx; p.vy = -p.vy; p.target = this.target(e); this.emit('flip', 0.5); break;
        }
        this.hurt(e, p.dmg, p.owner, p.x, p.y, p.cut);
        p.alive = false; break;
      }
    }
    this.proj = this.proj.filter((p) => p.alive);
    if (born.length) this.proj.push(...born);
    // ---- lasting effects
    for (const f of this.fx) this.runFx(f, dt);
    this.fx = this.fx.filter((f) => this.t - f.t0 < f.dur && f.owner.alive);
    // ---- lead tracking (for tuning: close fights with lead changes are better)
    const mains = this.mains.filter((e) => e.alive);
    if (mains.length >= 2) {
      const lead = mains.reduce((a, b) => (b.hp / b.maxHp > a.hp / a.maxHp ? b : a));
      if (lead.team !== this.leader && Math.abs(lead.hp / lead.maxHp - mains.filter((m) => m !== lead).reduce((m, x) => Math.max(m, x.hp / x.maxHp), 0)) > 0.08) {
        if (this.leader >= 0) this.leadChanges++;
        this.leader = lead.team;
      }
    }
    // ---- shown HP eases toward the real value; the white "chip" follows later
    this.easeBars(dt);
    this.shake = Math.max(0, this.shake - dt);
    for (const e of this.mains) this.measure('math_contained', 'balls stay inside the arena', e.x >= ARX - 2 && e.x <= ARX + ARS + 2 && e.y >= ARY - 2 && e.y <= ARY + ARS + 2);
    this.checkWin();
  }

  /** HP bars ease toward the real HP; the white "chip" follows. Runs after the knockout too, so the
   *  loser's bar always ends empty and the winner's shows its real HP. */
  private easeBars(dt: number) {
    for (const e of this.ents) {
      if (e.hp <= 0 && this.finished) { e.shownHp = Math.max(0, e.shownHp - Math.max(60, e.shownHp * 8) * dt); e.chipHp = Math.max(e.shownHp, e.chipHp - Math.max(60, e.chipHp * 6) * dt); continue; }
      e.shownHp += (e.hp - e.shownHp) * Math.min(1, dt * 14);
      if (e.chipHp > e.shownHp) e.chipHp -= Math.max(4, (e.chipHp - e.shownHp) * 2) * dt; else e.chipHp = e.shownHp;
    }
  }

  private wallHit(e: Ent) { if (!e.owner) this.emit('bounce', 0.35); }

  private contact(a: Ent, b: Ent, x: number, y: number) {
    // a hits b by touching
    let dmg = 0;
    if (a.owner) dmg = a.contact;
    else if (a.dashT > 0) dmg = a.contact || 6;
    else dmg = 1.5;
    if (b.ball?.passive?.type === 'thorns' && !a.owner) dmg += 0; // thorns handled in hurt
    if (this.canHit(`c${a.id}`, b, a.owner ? 0.6 : 0.5)) this.hurt(b, dmg, a, x, y);
  }

  private canHit(key: string, e: Ent, every: number) {
    const k = `${key}:${e.id}`, last = this.hitAt.get(k) ?? -9;
    if (this.t - last < every) return false;
    this.hitAt.set(k, this.t);
    return true;
  }

  private hurt(e: Ent, raw: number, src: Ent | null, x: number, y: number, cut = 0) {
    if (!e.alive || this.finished) return;
    if (e.shieldT > 0) { this.pop(x, y, '0', src?.color ?? INK, 30); this.emit('flip', 0.3); return; }
    const att = src?.owner ?? src;
    let amt = raw * this.dmgScale;
    if (att) {
      amt *= att.scale * att.shrinkF * (att.invertT > 0 ? 0.5 : 1) * (this.bal[att.team] ?? 1);
      if (att.multHits > 0 && src === att) { amt *= att.multF; att.multHits--; }
    }
    if (cut) amt = Math.max(e.hp * cut, 2.5 * this.dmgScale); // a real share of what is left (half is half), never tuned
    if (e.ball?.passive?.type === 'armor') amt *= 1 - e.ball.passive.value * 0.5;
    if (e.boss) amt *= 1;
    if (amt <= 0) return;
    e.hp -= amt; e.flash = 1;
    if (!e.owner && (this.calmDmg += amt) >= CALM_HP) this.endCalm();
    if (e.ball?.passive?.type === 'thorns' && att && att.alive && att !== e) { att.hp -= amt * e.ball.passive.value * 0.5; if (att.hp <= 0) this.kill(att, e); }
    const shown = Math.max(1, Math.round(amt));
    this.pop(x + this.rng.range(-14, 14), y - 10, `${shown}`, att?.color ?? INK, 30 + Math.min(34, shown * 1.6));
    this.emit(amt >= 12 ? 'break' : 'hit', clamp(0.35 + amt / 30, 0, 1)); // every hit is heard
    if (amt >= 12 && !e.owner) this.shake = Math.max(this.shake, 0.18);
    if (e.hp <= 0) this.kill(e, att);
  }

  private endCalm() { this.longestCalm = Math.max(this.longestCalm, this.t - this.calmFrom); this.calmFrom = this.t; this.calmDmg = 0; }

  private kill(e: Ent, by: Ent | null) {
    if (!e.alive) return;
    e.alive = false; e.hp = 0; e.deadT = this.t;
    if (!e.owner) {
      this.burst(e.x, e.y, e.color, 70, 800);
      this.burst(e.x, e.y, '#ffffff', 25, 500);
      this.emit('death', 1); this.shake = 0.35;
      for (const m of this.ents) if (m.owner === e && m.alive) this.kill(m, null);
    } else this.burst(e.x, e.y, e.color, 10, 300);
    void by;
  }

  private checkWin() {
    if (this.finished) return;
    const teams = new Set(this.mains.filter((e) => e.alive).map((e) => e.team));
    if (teams.size <= 1) {
      const w = this.mains.find((e) => e.alive) ?? null;
      this.winnerEnt = w;
      this.endCalm();
      this.measure('math_finished', 'fight ends with a knockout before time runs out', true);
      this.finish(w?.comp ?? null, w ? `${plainMath(w.sym)} wins (${Math.max(1, Math.ceil(w.hp))} HP left)` : 'Nobody survived');
    }
  }

  timeUp() {
    if (this.finished) return;
    this.measure('math_finished', 'fight ends with a knockout before time runs out', false);
    const w = this.mains.filter((e) => e.alive).sort((a, b) => b.hp / b.maxHp - a.hp / a.maxHp)[0] ?? null;
    this.winnerEnt = w;
    this.finish(w?.comp ?? null, w ? `${plainMath(w.sym)} wins on HP` : 'Draw');
  }

  scoreboard() { return []; }
  outroSec() { return this.bracket ? 4.6 : 2.8; }

  private pop(x: number, y: number, text: string, color: string, size: number) {
    if (this.headless) return;
    x = clamp(x, ARX + 40, ARX + ARS - 40); y = clamp(y, ARY + 110, ARY + ARS - 30); // it rises 70 px: stay inside the arena
    // stack numbers that land on top of each other (and keep them clear of the move chips above balls)
    for (let k = 0; k < 6 && this.pops.some((p) => this.t - p.t0 < 0.5 && Math.abs(p.x - x) < 48 && Math.abs(p.y - y) < 36); k++) y -= 38;
    this.pops.push({ x, y, t0: this.t, text, color, size });
    if (this.pops.length > 60) this.pops.shift();
  }

  private say(e: Ent, label: string) { e.label = label; e.labelT = this.t; }

  // ------------------------------------------------------------------ abilities
  private cast(e: Ent, a: Ability, k: number, tg: Ent) {
    const n = e.casts[k]++;
    this.say(e, a.name);
    const dmg = a.dmg ?? 0;
    const base: Omit<Fx, 'kind' | 'dur'> = { uid: this.uid++, owner: e, t0: this.t, dmg, target: tg, a };
    const ang = Math.atan2(tg.y - e.y, tg.x - e.x);
    switch (a.type) {
      case 'shot': {
        const count = a.doubling ? Math.min(8, 2 ** n) : a.count ?? 1, speed = a.speed ?? 650, pat = a.pattern ?? 'aimed';
        for (let i = 0; i < count; i++) {
          const seqV = a.seq?.length ? a.seq[a.hold ? Math.min(n, a.seq.length - 1) : (count === 1 ? n : i) % a.seq.length] : a.dice ? 1 + Math.floor(this.rng.next() * 6) : 1;
          const glyph = a.glyph || (a.seq?.length || a.dice ? String(seqV) : '');
          let dir = ang, delay = 0;
          if (pat === 'spread') dir = ang + (count > 1 ? (i / (count - 1) - 0.5) * 0.75 : 0);
          else if (pat === 'ring') dir = ang + (i / count) * TAU;
          else if (pat === 'spiral') { dir = ang + i * 0.55; delay = i * 0.07; }
          else if (pat === 'both') dir = i % 2 ? Math.PI : 0;
          else if (pat === 'grid') dir = ang;
          else { dir = ang + this.rng.range(-0.05, 0.05); delay = i * 0.13; }
          this.later(delay, () => {
            if (!e.alive || this.finished) return;
            const d = pat === 'aimed' || pat === 'wave' ? Math.atan2(tg.y - e.y, tg.x - e.x) + this.rng.range(-0.06, 0.06) : dir;
            const r = (a.size ?? 10) * (glyph ? (this.look.ring && !a.size ? 2 : this.look.ring ? Math.max(1.5, 20 / (a.size ?? 10)) : 1.5) : 1); // bigger numbers after the restart: they are read on a phone
            let sx = e.x, sy = e.y;
            if (pat === 'both') { sx = clamp(tg.x + (i % 2 ? 1 : -1) * (tg.r + 230), ARX + 4, ARX + ARS - 4); sy = tg.y; }
            if (pat === 'grid') { const u = (Math.floor(i / 3) - 1) * 46, v = ((i % 3) - 1) * 46; sx += Math.cos(ang) * u - Math.sin(ang) * v; sy += Math.sin(ang) * u + Math.cos(ang) * v; }
            this.proj.push({ x: sx, y: sy, px: sx, py: sy, vx: Math.cos(d) * speed, vy: Math.sin(d) * speed, r, owner: e, dmg: dmg * seqV, glyph, homing: a.homing ?? 0, bounces: a.bounce ? 2 : 0, life: 3, wave: pat === 'wave' ? i * 1.3 + 0.01 : 0, t0: this.t, target: tg, alive: true,
              ...(a.cut ? { cut: a.cut } : {}), ...(a.swell ? { swell: 1.5, r0: r, d0: dmg * seqV } : {}), ...(a.wrap ? { wraps: 2 } : {}), ...(a.split ? { split: a.split } : {}) });
            this.emit('cast', 0.25);
          });
        }
        break;
      }
      case 'curve': this.fx.push({ ...base, kind: 'curve', dur: (a.dur ?? 2) + 0.4, ...this.makeCurve(a.fn ?? 'parabola', e, tg) }); this.emit('twist', 0.5); break;
      case 'zone': {
        const at = a.on === 'self' ? e : a.on === 'center' ? null : tg;
        this.fx.push({ ...base, kind: 'zone', dur: a.dur ?? 2, x: at ? at.x : ACX, y: at ? at.y : ACY, r: a.r ?? 130, follow: a.on === 'self' ? e : null });
        this.emit('cast', 0.5); break;
      }
      case 'dash': e.dashT = a.dur ?? 0.6; e.dashMult = a.mult ?? 3; e.contact = dmg; e.vx = Math.cos(ang) * e.speed; e.vy = Math.sin(ang) * e.speed; this.emit('flip', 0.6); break;
      case 'summon': {
        const own = this.ents.filter((m) => m.owner === e && m.alive).length;
        const count = Math.min(8 - own, (a.count ?? 1) + (a.growth ?? 0) * n);
        for (let i = 0; i < count; i++) {
          const aa = this.rng.range(0, TAU);
          const m = this.ent(e.team, null, e.x + Math.cos(aa) * (e.r + 20), e.y + Math.sin(aa) * (e.r + 20), 17, a.hp ?? 10, e.speed * 1.15, e);
          m.color = e.color; m.sym = a.glyph || String(i + 1); m.life = 7; m.contact = dmg;
          if (a.mode === 'orbit') m.speed = e.speed;
        }
        this.emit('cast', 0.5); break;
      }
      case 'grow': e.scale = Math.min(a.max ?? 2, e.scale * (a.factor ?? 1.15)); this.pop(e.x, e.y + e.r + 34, `×${(a.factor ?? 1.15).toFixed(2).replace(/0$/, '')}`, e.color, 34); this.emit('cast', 0.6); break;
      case 'shrink': tg.shrinkF = a.factor ?? 0.6; tg.shrinkT = a.dur ?? 3; this.pop(tg.x, tg.y + tg.r + 34, `×${a.factor ?? 0.6}`, e.color, 34); this.emit('flip', 0.5); break;
      case 'heal': { const h = Math.max(0, Math.min(e.maxHp * OVERHEAL - e.hp, (a.amount ?? 12) * Math.sqrt(this.dmgScale))); e.hp += h; this.pop(e.x, e.y + e.r + 34, `+${Math.round(h)}`, '#2fdc85', 38); this.emit('cast', 0.7); break; }
      case 'shield': e.shieldT = a.dur ?? 1.2; e.reflect = !!a.reflect; this.emit('thunk', 0.5); break;
      case 'teleport': {
        const fx0 = e.x, fy0 = e.y;
        let nx = e.x, ny = e.y;
        if (a.mode === 'rotate90') { const u = toU(e.x), v = toV(e.y); nx = fromU(-v); ny = fromV(u); }
        else if (a.mode === 'mirror') nx = ACX - (e.x - ACX);
        else if (a.mode === 'center') { nx = ACX; ny = ACY; }
        else if (a.mode === 'through') { nx = tg.x + Math.cos(ang) * (tg.r + e.r + 90); ny = tg.y + Math.sin(ang) * (tg.r + e.r + 90); }
        else { const d = Math.atan2(tg.vy, tg.vx) + Math.PI; nx = tg.x + Math.cos(d) * (tg.r + e.r + 40); ny = tg.y + Math.sin(d) * (tg.r + e.r + 40); }
        e.x = clamp(nx, ARX + e.r, ARX + ARS - e.r); e.y = clamp(ny, ARY + e.r, ARY + ARS - e.r);
        if (a.mode === 'rotate90') { const vx = e.vx; e.vx = e.vy; e.vy = -vx; }
        this.fx.push({ ...base, kind: 'tp', dur: 0.6, fx: fx0, fy: fy0, ...(a.mode === 'through' ? { tx: e.x, ty: e.y } : {}) });
        this.burst(fx0, fy0, e.color, 12, 260); this.emit('flip', 0.7);
        if (a.mode === 'through') for (const o of this.ents) if (o.alive && o.team !== e.team && (o === tg || segDist(o.x, o.y, fx0, fy0, e.x, e.y).d < o.r + e.r * 0.6)) this.hurt(o, dmg, e, o.x, o.y);
        break;
      }
      case 'orbit': this.fx.push({ ...base, kind: 'orbit', dur: a.dur ?? 3, r: a.r ?? 90, ang: this.rng.range(0, TAU) }); this.emit('cast', 0.5); break;
      case 'rotate': // like multiplying by i: the enemy's point turns around the origin
        this.fx.push({ ...base, kind: 'spin', dur: 0.75, fx: tg.x, fy: tg.y }); this.emit('flip', 0.7); break;
      case 'beam':
        if (a.aim) { this.fx.push({ ...base, kind: 'line', dur: a.dur ?? 1.2, ang, axis: n % 2, x: tg.x, y: tg.y }); this.emit('twist', 0.6); break; }
        this.fx.push({ ...base, kind: 'beam', dur: a.dur ?? 1.2, ang: ang - ((a.sweep ?? 0) * Math.PI / 180) / 2 * (this.rng.next() < 0.5 ? 1 : -1) }); this.emit('twist', 0.6); break;
      case 'gravity': {
        const at = a.on === 'center' ? null : a.on === 'enemy' ? tg : e;
        this.fx.push({ ...base, kind: 'gravity', dur: a.dur ?? 1.5, x: at ? at.x : ACX, y: at ? at.y : ACY, follow: a.on === 'self' ? e : null });
        this.emit('thunk', 0.6); break;
      }
      case 'multiply': e.multF = a.factor ?? 2; e.multHits = a.hits ?? 2; this.fx.push({ ...base, kind: 'mult', dur: 2.5 }); this.emit('cast', 0.7); break;
      case 'invert': tg.invertT = a.dur ?? 2; tg.vx = -tg.vx; tg.vy = -tg.vy; this.pop(tg.x, tg.y + tg.r + 34, '−1', e.color, 36); this.emit('flip', 0.6); break;
      case 'drain': this.fx.push({ ...base, kind: 'drain', dur: a.dur ?? 2 }); this.emit('cast', 0.5); break;
      case 'wall': {
        const segs: Seg[] = [], cnt = a.count ?? 2, len = a.len ?? 180;
        const mx = e.x + (tg.x - e.x) * 0.45, my = e.y + (tg.y - e.y) * 0.45;
        const px = -Math.sin(ang), py = Math.cos(ang);
        for (let i = 0; i < cnt; i++) {
          const off = (i - (cnt - 1) / 2) * 70;
          const cx = mx + Math.cos(ang) * off, cy = my + Math.sin(ang) * off;
          segs.push({ ax: clamp(cx - px * len / 2, ARX, ARX + ARS), ay: clamp(cy - py * len / 2, ARY, ARY + ARS), bx: clamp(cx + px * len / 2, ARX, ARX + ARS), by: clamp(cy + py * len / 2, ARY, ARY + ARS) });
        }
        this.fx.push({ ...base, kind: 'wall', dur: a.dur ?? 3, segs }); this.emit('thunk', 0.7); break;
      }
    }
  }

  private queue: { t: number; f: () => void }[] = [];
  private later(delay: number, f: () => void) { if (delay <= 0) f(); else this.queue.push({ t: this.t + delay, f }); }

  step(dt: number) {
    if (this.queue.length) { const due = this.queue.filter((q) => q.t <= this.t); this.queue = this.queue.filter((q) => q.t > this.t); for (const q of due) q.f(); }
    super.step(dt);
    if (this.finished) this.easeBars(dt); // physics stops at the knockout; the bars still settle
    for (const p of this.particles) p.vy -= 600 * dt * 0.85; // lighter debris than the base sim
  }

  /** A real graph on the arena's axes, shifted so it passes through the target where it stands now. */
  private makeCurve(fn: CurveFn, e: Ent, tg: Ent, freq = 1): Partial<Fx> {
    const r = this.rng;
    if (fn === 'waves') return { pts: [1, 2, 3].flatMap((k) => this.makeCurve('sin', e, tg, k).pts!), asym: [], fromLeft: e.x < tg.x };
    if (fn === 'area') { // the enemy stands between the curve and the x axis
      const u = toU(tg.x), v = toV(tg.y), s = v < 0 ? -1 : 1, A = clamp(Math.abs(v) + 1.1, 1.7, 4.7), ph = r.range(0, 6);
      const g = (x: number) => s * A * (0.86 + 0.14 * Math.sin((x - u) * 1.7 + ph)), u0 = Math.max(-4.95, u - 2), u1 = Math.min(4.95, u + 2), p: number[] = [];
      for (let x = u0; x <= u1 + 1e-6; x += 0.04) p.push(fromU(x), fromV(g(x)));
      return { pts: [Float32Array.from(p)], asym: [], fromLeft: e.x < tg.x, area: { u0, u1, f: g } };
    }
    const eu = toU(tg.x), ev = toV(tg.y);
    const pick = (lo: number, hi: number) => r.range(lo, hi);
    const sgn = () => (r.next() < 0.5 ? -1 : 1);
    let f: (x: number) => number, x0: number, a = 1, sx = 1;
    const asym: { kind: 'h' | 'v'; at: number }[] = [];
    switch (fn) {
      case 'line': f = (x) => x; a = [1, -1, 2, -0.5][Math.floor(r.next() * 4)]; x0 = 0; break;
      case 'parabola': f = (x) => x * x; a = 0.5 * sgn(); x0 = pick(-1.4, 1.4); break;
      case 'cubic': f = (x) => x * x * x; a = 0.2 * sgn(); x0 = pick(-1.4, 1.4); break;
      case 'exp': f = Math.exp; a = 0.5 * sgn(); sx = sgn(); x0 = pick(-0.5, 1.3); asym.push({ kind: 'h', at: 0 }); break;
      case 'log': f = Math.log; a = 1.2 * sgn(); sx = sgn(); x0 = pick(0.4, 2.2); asym.push({ kind: 'v', at: 0 }); break;
      case 'sin': f = freq === 1 ? Math.sin : (x) => Math.sin(freq * x); a = 1.5 / Math.sqrt(freq); x0 = pick(-3, 3); break;
      case 'cos': f = Math.cos; a = 1.5; x0 = pick(-3, 3); break;
      case 'tan': f = Math.tan; a = 1; x0 = pick(-1, 1); break;
      case 'abs': f = Math.abs; a = sgn(); x0 = pick(-1.2, 1.2); break;
      case 'recip': f = (x) => 1 / x; a = 1.5 * sgn(); x0 = pick(0.45, 1.6) * sgn(); asym.push({ kind: 'v', at: 0 }, { kind: 'h', at: 0 }); break;
      case 'sqrt': f = Math.sqrt; a = 1.5 * sgn(); sx = sgn(); x0 = pick(0.3, 2.2); break;
      case 'step': f = Math.floor; a = 1; x0 = pick(-2, 2) + 0.5; break;
      case 'gauss': f = (x) => 3 * Math.exp(-x * x); a = sgn(); x0 = pick(-1.1, 1.1); break;
      case 'cosh': f = Math.cosh; a = 0.6 * sgn(); x0 = pick(-1.4, 1.4); break;
      case 'gamma': f = gammaFn; a = 0.6 * sgn(); sx = sgn(); x0 = pick(0.5, 3.4); asym.push({ kind: 'v', at: 0 }); break;
      case 'decay': f = (x) => (x < 0 ? NaN : Math.exp(-0.32 * x) * Math.cos(2.4 * x)); a = 2.4; sx = e.x < tg.x ? 1 : -1; x0 = pick(0.3, 3.2); break;
      case 'spiral': default: {
        // golden spiral around the caster through the target: r = r0 · φ^(θ / (π/2))
        const phi = 1.618034, d = Math.hypot(tg.x - e.x, tg.y - e.y), r0 = 14;
        const te = Math.log(Math.max(d, r0 * 1.2) / r0) / Math.log(phi) * (Math.PI / 2);
        const rot = Math.atan2(tg.y - e.y, tg.x - e.x) - te;
        const pts: number[] = [];
        for (let th = 0; th <= te + Math.PI * 1.2; th += 0.04) { const rr = r0 * Math.pow(phi, th / (Math.PI / 2)); pts.push(e.x + Math.cos(th + rot) * rr, e.y + Math.sin(th + rot) * rr); }
        return { pts: [Float32Array.from(pts)], asym: [], fromLeft: true };
      }
    }
    // y = a·f(sx·(x − h)) + k through (eu, ev) at local point x0
    const r1 = (v: number) => Math.round(v * 10) / 10;
    const h = r1(eu - sx * x0), k = r1(ev - a * f(x0));
    const segs: Float32Array[] = [];
    let cur: number[] = [];
    let prevY = NaN, prevFl = NaN;
    for (let u = -5.3; u <= 5.3; u += 0.02) {
      const lx = sx * (u - h);
      const y = a * f(lx) + k;
      const fl = fn === 'step' ? Math.floor(lx) : 0;
      const jump = (fn === 'tan' && Number.isFinite(prevY) && Math.abs(y - prevY) > 4) || (fn === 'recip' && Number.isFinite(prevY) && Math.sign(lx) !== Math.sign(sx * (u - 0.02 - h))) || (fn === 'step' && fl !== prevFl);
      if (!Number.isFinite(y) || Math.abs(y) > 6 || jump) { if (cur.length >= 4) segs.push(Float32Array.from(cur)); cur = []; }
      if (Number.isFinite(y) && Math.abs(y) <= 6) cur.push(fromU(u), fromV(y));
      prevY = y; prevFl = fl;
    }
    if (cur.length >= 4) segs.push(Float32Array.from(cur));
    const lines: Seg[] = [];
    for (const s of asym) {
      if (s.kind === 'h') { const y = fromV(k); if (y > ARY && y < ARY + ARS) lines.push({ ax: ARX, ay: y, bx: ARX + ARS, by: y }); }
      else { const x = fromU(h); if (x > ARX && x < ARX + ARS) lines.push({ ax: x, ay: ARY, bx: x, by: ARY + ARS }); }
    }
    if (fn === 'tan') for (let m = -6; m <= 6; m++) { const x = fromU(h + (Math.PI / 2 + m * Math.PI) * sx); if (x > ARX && x < ARX + ARS) lines.push({ ax: x, ay: ARY, bx: x, by: ARY + ARS }); }
    return { pts: segs, asym: lines, fromLeft: e.x < tg.x };
  }

  private curveReveal(f: Fx) { return clamp((this.t - f.t0) / 0.4, 0, 1); }

  private runFx(f: Fx, dt: number) {
    const e = f.owner, age = this.t - f.t0, a = f.a;
    const enemies = this.ents.filter((o) => o.alive && o.team !== e.team);
    switch (f.kind) {
      case 'curve': {
        const rev = this.curveReveal(f);
        const w = (a.width ?? 14) / 2;
        if (age > f.dur - 0.25) break; // fading out
        for (const o of enemies) {
          if (!this.canPeek(`f${f.uid}`, o, 0.5)) continue;
          let hit = false, hx = 0, hy = 0;
          if (f.area) {
            const u = toU(o.x), v = toV(o.y), y = f.area.f(u);
            if (rev > 0.6 && u > f.area.u0 - 0.2 && u < f.area.u1 + 0.2 && v * Math.sign(y) > -0.3 && Math.abs(v) < Math.abs(y) + 0.3) { hit = true; hx = o.x; hy = o.y - o.r; }
          }
          if (!hit) for (const s of f.pts!) {
            const n = s.length / 2;
            const [i0, i1] = f.fromLeft ? [0, Math.floor(n * rev)] : [Math.floor(n * (1 - rev)), n];
            for (let i = Math.max(1, i0 + 1); i < i1; i++) {
              const q = segDist(o.x, o.y, s[i * 2 - 2], s[i * 2 - 1], s[i * 2], s[i * 2 + 1]);
              if (q.d < o.r + w) { hit = true; hx = q.qx; hy = q.qy; break; }
            }
            if (hit) break;
          }
          if (hit && this.canHit(`f${f.uid}`, o, 0.5)) this.hurt(o, f.dmg, e, hx, hy);
        }
        break;
      }
      case 'zone': {
        if (f.follow) { f.x = f.follow.x; f.y = f.follow.y; }
        const k = clamp(age / f.dur, 0, 1), r = zoneR(f, k);
        if (a.erase) for (const p of this.proj) if (p.alive && p.owner.team !== e.team && Math.hypot(p.x - f.x!, p.y - f.y!) < r) { p.alive = false; this.burst(p.x, p.y, e.color, 4, 160); }
        if (a.pull) for (const o of enemies) { const dx = f.x! - o.x, dy = f.y! - o.y, d = Math.hypot(dx, dy) || 1; o.vx += (dx / d) * a.pull * dt; o.vy += (dy / d) * a.pull * dt; }
        if (a.ring) { // a loop the enemy can't leave: it bounces off the inside and gets hurt
          const o = f.target;
          if (!o?.alive) { f.dur = 0; break; }
          const dx = o.x - f.x!, dy = o.y - f.y!, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d, lim = r - o.r * 0.6;
          if (d > lim) {
            o.x = f.x! + nx * lim; o.y = f.y! + ny * lim;
            const vn = o.vx * nx + o.vy * ny; if (vn > 0) { o.vx -= 2 * vn * nx; o.vy -= 2 * vn * ny; }
            if (this.canHit(`f${f.uid}`, o, 0.4)) this.hurt(o, f.dmg, e, o.x + nx * o.r, o.y + ny * o.r);
          }
          break;
        }
        for (const o of enemies) if ((a.sides ? inPoly(o.x - f.x!, o.y - f.y!, r, a.sides, o.r * 0.5) : Math.hypot(o.x - f.x!, o.y - f.y!) < r + o.r * 0.5) && this.canHit(`f${f.uid}`, o, 0.5)) this.hurt(o, f.dmg * (a.shrink ? 0.6 + k : 1), e, o.x, o.y - o.r);
        // a closing ε-ball also pulls its target in so it is hard to slip out of
        if (a.shrink && f.target?.alive) { const o = f.target, dx = f.x! - o.x, dy = f.y! - o.y, d = Math.hypot(dx, dy); if (d > r * 0.6) { o.vx += (dx / d) * 900 * dt; o.vy += (dy / d) * 900 * dt; } }
        break;
      }
      case 'orbit': {
        f.ang! += dt * 3.2;
        const cnt = a.count ?? 3;
        for (let i = 0; i < cnt; i++) {
          const [sx, sy] = this.sat(f, i, cnt);
          for (const o of enemies) if (Math.hypot(o.x - sx, o.y - sy) < o.r + 13 && this.canHit(`f${f.uid}`, o, 0.45)) {
            // the number pops on the far side of the ball that was hit, clear of the satellites (they can carry digits)
            const d = Math.hypot(o.x - e.x, o.y - e.y) || 1;
            this.hurt(o, f.dmg, e, o.x + ((o.x - e.x) / d) * (o.r + 26), o.y + ((o.y - e.y) / d) * (o.r + 26));
          }
          for (const p of this.proj) if (p.owner.team !== e.team && Math.hypot(p.x - sx, p.y - sy) < p.r + 13) p.alive = false;
        }
        break;
      }
      case 'beam': {
        const sw = ((a.sweep ?? 0) * Math.PI) / 180, k = clamp(age / f.dur, 0, 1);
        const dirSign = Math.sign(Math.atan2(Math.sin((f.target?.alive ? Math.atan2(f.target.y - e.y, f.target.x - e.x) : f.ang!) - f.ang!), 1)) || 1;
        const an = f.ang! + dirSign * sw * k;
        const bx = e.x + Math.cos(an) * 1500, by = e.y + Math.sin(an) * 1500;
        (f as any).cur = an;
        if (age < 0.15) break; // charge-up
        for (const o of enemies) { const q = segDist(o.x, o.y, e.x, e.y, bx, by); if (q.d < o.r + (a.width ?? 16) / 2 && this.canHit(`f${f.uid}`, o, 0.35)) {
          // dot product: how much both move the same way
          const al = a.align ? 0.5 + 1.5 * Math.max(0, (e.vx * o.vx + e.vy * o.vy) / ((Math.hypot(e.vx, e.vy) * Math.hypot(o.vx, o.vy)) || 1)) : 1;
          this.hurt(o, f.dmg * al, e, q.qx, q.qy);
        } }
        break;
      }
      case 'line': {
        const o0 = f.target?.alive ? f.target : null;
        if (!o0 && (a.aim === 'tangent' || a.aim === 'legs')) { f.dur = 0; break; }
        if (a.aim === 'legs') f.line = { ax: e.x, ay: e.y, bx: o0!.x, by: o0!.y };
        else {
          const an = a.aim === 'tangent' ? Math.atan2(o0!.vy, o0!.vx) : a.aim === 'perp' ? f.ang! + Math.PI / 2 : a.aim === 'vertical' || f.axis ? Math.PI / 2 : 0;
          const x = a.aim === 'tangent' ? o0!.x : f.x!, y = a.aim === 'tangent' ? o0!.y : f.y!;
          f.line = { ax: x - Math.cos(an) * 1500, ay: y - Math.sin(an) * 1500, bx: x + Math.cos(an) * 1500, by: y + Math.sin(an) * 1500 };
        }
        if (age < 0.18) break; // charge-up
        for (const o of enemies) { const q = segDist(o.x, o.y, f.line.ax, f.line.ay, f.line.bx, f.line.by); if (q.d < o.r + (a.width ?? 14) / 2 && this.canHit(`f${f.uid}`, o, 0.35)) this.hurt(o, f.dmg, e, q.qx, q.qy); }
        break;
      }
      case 'spin': {
        const o = f.target;
        if (!o?.alive || f.done) break;
        const th = ((a.deg ?? 90) * Math.PI) / 180, k = clamp(age / 0.4, 0, 1), r0 = Math.hypot(f.fx! - ACX, f.fy! - ACY), an = Math.atan2(f.fy! - ACY, f.fx! - ACX) - th * k;
        o.x = clamp(ACX + Math.cos(an) * r0, ARX + o.r, ARX + ARS - o.r); o.y = clamp(ACY + Math.sin(an) * r0, ARY + o.r, ARY + ARS - o.r);
        if (k >= 1) {
          f.done = true;
          const vx = o.vx, vy = o.vy; o.vx = vx * Math.cos(th) + vy * Math.sin(th); o.vy = -vx * Math.sin(th) + vy * Math.cos(th);
          this.burst(o.x, o.y, e.color, 14, 320); this.hurt(o, f.dmg, e, o.x, o.y - o.r);
        }
        break;
      }
      case 'gravity': {
        if (f.follow) { f.x = f.follow.x; f.y = f.follow.y; }
        const s = a.strength ?? 700;
        for (const o of enemies) { const dx = f.x! - o.x, dy = f.y! - o.y, d = Math.hypot(dx, dy) || 1; o.vx += (dx / d) * s * dt; o.vy += (dy / d) * s * dt; }
        break;
      }
      case 'drain': {
        const o = f.target;
        if (!o?.alive) { f.dur = 0; break; }
        if (this.canHit(`f${f.uid}`, o, 0.25)) {
          const before = o.hp;
          this.hurt(o, f.dmg / 4, e, o.x, o.y - o.r);
          e.hp = Math.min(e.maxHp * OVERHEAL, e.hp + Math.max(0, before - o.hp));
        }
        break;
      }
      default: break;
    }
  }

  /** Where satellite i of an orbit is: on a circle, or on a figure eight (∞). */
  private sat(f: Fx, i: number, cnt: number, at = f.ang!): [number, number] {
    const e = f.owner, an = at + (i / cnt) * TAU, R = f.r! + e.r * 0.5;
    if (f.a.path !== 'eight') return [e.x + Math.cos(an) * R, e.y + Math.sin(an) * R];
    const d = 1 + Math.sin(an) ** 2;
    return [e.x + (R * 1.25 * Math.cos(an)) / d, e.y + (R * 1.6 * Math.sin(an) * Math.cos(an)) / d];
  }

  /** canHit without recording (cheap pre-check before the polyline scan). */
  private canPeek(key: string, e: Ent, every: number) { return this.t - (this.hitAt.get(`${key}:${e.id}`) ?? -9) >= every; }

  // ------------------------------------------------------------------ drawing
  private background() {
    if (this.bg) return this.bg;
    const c = createCanvas(W, H), g = c.getContext('2d');
    const L = this.look; g.fillStyle = L.bg; g.fillRect(0, 0, W, H);
    const rg = g.createRadialGradient(ACX, ACY, 100, ACX, ACY, 1100);
    rg.addColorStop(0, L.mid); rg.addColorStop(1, L.bg);
    g.fillStyle = rg; g.fillRect(0, 0, W, H);
    // graph paper: minor every 24 px, major every unit
    g.fillStyle = L.paper; g.fillRect(ARX, ARY, ARS, ARS);
    for (let i = 0; i <= ARS; i += 24) {
      const major = i % U === 0 || Math.abs(i - ARS / 2) % U === 0;
      g.strokeStyle = major ? `rgba(${L.grid},0.20)` : `rgba(${L.grid},0.08)`; g.lineWidth = major ? 2 : 1;
      g.beginPath(); g.moveTo(ARX + i, ARY); g.lineTo(ARX + i, ARY + ARS); g.stroke();
      g.beginPath(); g.moveTo(ARX, ARY + i); g.lineTo(ARX + ARS, ARY + i); g.stroke();
    }
    // axes with arrowheads, ticks and numbers
    g.strokeStyle = `rgba(${L.ink},0.55)`; g.fillStyle = `rgba(${L.ink},0.55)`; g.lineWidth = 3;
    g.beginPath(); g.moveTo(ARX + 8, ACY); g.lineTo(ARX + ARS - 8, ACY); g.moveTo(ACX, ARY + ARS - 8); g.lineTo(ACX, ARY + 8); g.stroke();
    const arrow = (x: number, y: number, a: number) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x - Math.cos(a - 0.4) * 18, y - Math.sin(a - 0.4) * 18); g.lineTo(x - Math.cos(a + 0.4) * 18, y - Math.sin(a + 0.4) * 18); g.closePath(); g.fill(); };
    arrow(ARX + ARS - 6, ACY, 0); arrow(ACX, ARY + 6, -Math.PI / 2);
    g.font = '600 20px "DejaVu Serif"'; g.textAlign = 'center'; g.textBaseline = 'top';
    for (let m = -4; m <= 4; m++) {
      if (!m) continue;
      g.fillRect(ACX + m * U - 1.5, ACY - 8, 3, 16); g.fillRect(ACX - 8, ACY - m * U - 1.5, 16, 3);
      g.fillStyle = `rgba(${L.ink},0.35)`;
      g.fillText(String(m), ACX + m * U, ACY + 12);
      g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(String(m), ACX - 14, ACY - m * U); g.textAlign = 'center'; g.textBaseline = 'top';
      g.fillStyle = `rgba(${L.ink},0.55)`;
    }
    g.font = 'italic bold 30px "DejaVu Serif"'; g.fillStyle = `rgba(${L.ink},0.7)`;
    g.textAlign = 'right'; g.textBaseline = 'bottom'; g.fillText('x', ARX + ARS - 14, ACY - 14);
    g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('y', ACX + 16, ARY + 12);
    // frame
    g.strokeStyle = `rgba(${L.ink},0.85)`; g.lineWidth = 4; g.strokeRect(ARX, ARY, ARS, ARS);
    this.bg = c;
    return c;
  }

  drawWorld() {}

  draw(ctx: SKRSContext2D) {
    ctx.drawImage(this.background(), 0, 0);
    const sh = this.shake > 0 ? this.shake * 30 : 0;
    const sx = sh ? Math.sin(this.t * 97) * sh : 0, sy = sh ? Math.cos(this.t * 83) * sh : 0;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.beginPath(); ctx.rect(ARX + 2, ARY + 2, ARS - 4, ARS - 4); ctx.clip();
    for (const f of this.fx) this.drawFx(ctx, f, 'under');
    for (const p of this.proj) this.drawProj(ctx, p);
    for (const e of this.ents) if (e.alive && e.owner) this.drawEnt(ctx, e);
    for (const e of this.ents) if (e.alive && !e.owner && !(this.finished && e === this.winnerEnt && this.t - this.finishT > 0.15)) this.drawEnt(ctx, e);
    for (const f of this.fx) this.drawFx(ctx, f, 'over');
    for (const p of this.particles) { ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size / 2, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
    this.drawPops(ctx);
    ctx.restore();
    this.drawHeader(ctx);
    this.drawPanel(ctx);
    if (this.t < 0.9) this.drawFight(ctx);
    if (this.finished) this.drawEnd(ctx);
  }

  private glow(ctx: SKRSContext2D, color: string, blur: number) { ctx.shadowColor = color; ctx.shadowBlur = blur; }

  private drawFx(ctx: SKRSContext2D, f: Fx, layer: 'under' | 'over') {
    const e = f.owner, age = this.t - f.t0, a = f.a;
    const fade = clamp((f.dur - age) / 0.3, 0, 1);
    ctx.save();
    if (layer === 'under') switch (f.kind) {
      case 'curve': {
        const rev = this.curveReveal(f);
        ctx.globalAlpha = fade;
        ctx.setLineDash([14, 12]); ctx.lineWidth = 3; ctx.strokeStyle = hexA(e.color, 0.6);
        for (const s of f.asym!) { ctx.beginPath(); ctx.moveTo(s.ax, s.ay); ctx.lineTo(s.bx, s.by); ctx.stroke(); }
        ctx.setLineDash([]);
        if (f.area) { // Riemann bars fill the area between the curve and the x axis
          const { u0, u1, f: g } = f.area, n = 16, du = (u1 - u0) / n;
          for (let i = 0; i < n; i++) {
            if ((f.fromLeft ? i : n - 1 - i) / n > rev) continue;
            const u = u0 + i * du, y = g(u + du / 2);
            ctx.fillStyle = hexA(e.color, i % 2 ? 0.34 : 0.24); ctx.fillRect(fromU(u), Math.min(fromV(0), fromV(y)), du * U + 0.5, Math.abs(y) * U);
          }
        }
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        const w = a.width ?? 14;
        for (const pass of [0, 1]) {
          ctx.lineWidth = pass ? w * 0.38 : w; ctx.strokeStyle = pass ? '#ffffff' : e.color;
          if (!pass) this.glow(ctx, e.color, 28); else ctx.shadowBlur = 0;
          for (const s of f.pts!) {
            const n = s.length / 2;
            const [i0, i1] = f.fromLeft ? [0, Math.floor(n * rev)] : [Math.floor(n * (1 - rev)), n];
            if (i1 - i0 < 2) continue;
            ctx.beginPath(); ctx.moveTo(s[i0 * 2], s[i0 * 2 + 1]);
            for (let i = i0 + 1; i < i1; i++) ctx.lineTo(s[i * 2], s[i * 2 + 1]);
            ctx.stroke();
          }
        }
        ctx.shadowBlur = 0;
        break;
      }
      case 'zone': {
        const k = clamp(age / f.dur, 0, 1), r = zoneR(f, k);
        const shape = () => { if (a.sides) polyPath(ctx, f.x!, f.y!, r, a.sides); else { ctx.beginPath(); ctx.arc(f.x!, f.y!, r, 0, TAU); } };
        ctx.globalAlpha = fade;
        ctx.fillStyle = hexA(e.color, 0.10 + 0.12 * k); shape(); ctx.fill();
        ctx.setLineDash(a.ring || a.sides ? [] : [16, 10]); ctx.lineDashOffset = -this.t * 60; ctx.lineWidth = 5; ctx.strokeStyle = e.color; this.glow(ctx, e.color, 18);
        shape(); ctx.stroke(); ctx.setLineDash([]); ctx.shadowBlur = 0;
        if (a.pull) { ctx.lineWidth = 3; for (let i = 0; i < 3; i++) { const ph = (this.t * 1.5 + i / 3) % 1; ctx.globalAlpha = ph * 0.7 * fade; ctx.beginPath(); ctx.arc(f.x!, f.y!, r * (1 - ph * 0.85), 0, TAU); ctx.stroke(); } ctx.globalAlpha = fade; }
        if (a.ring) { const q = this.t * 5; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(f.x! + Math.cos(q) * r, f.y! + Math.sin(q) * r, 10, 0, TAU); ctx.fill(); }
        if (a.shrink && !a.what) { // radius label: ε = 1 → ε = 1/4
          const eps = (1 - 0.72 * k).toFixed(2).replace(/^0/, '');
          ctx.font = 'italic bold 30px "DejaVu Serif"'; ctx.fillStyle = e.color; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
          ctx.fillText(`ε = ${eps}`, f.x!, f.y! - r - 8);
          ctx.beginPath(); ctx.moveTo(f.x!, f.y!); ctx.lineTo(f.x! + r, f.y!); ctx.lineWidth = 2; ctx.stroke();
        }
        break;
      }
      case 'gravity': {
        const s = Math.sign(a.strength ?? 1);
        ctx.strokeStyle = hexA(e.color, 0.5 * fade); ctx.lineWidth = 3;
        for (let i = 0; i < 4; i++) {
          const ph = ((this.t * 1.6 + i / 4) % 1), rr = 40 + (s > 0 ? 1 - ph : ph) * 300;
          ctx.globalAlpha = (s > 0 ? ph : 1 - ph) * fade;
          ctx.beginPath(); ctx.arc(f.x!, f.y!, rr, 0, TAU); ctx.stroke();
        }
        break;
      }
      case 'spin': {
        const r0 = Math.hypot(f.fx! - ACX, f.fy! - ACY), a0 = Math.atan2(f.fy! - ACY, f.fx! - ACX), a1 = a0 - (((a.deg ?? 90) * Math.PI) / 180) * clamp(age / 0.4, 0, 1);
        ctx.globalAlpha = fade * 0.25; ctx.fillStyle = e.color; ctx.beginPath(); ctx.moveTo(ACX, ACY); ctx.arc(ACX, ACY, r0, a0, a1, true); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = fade; this.glow(ctx, e.color, 18); ctx.strokeStyle = e.color; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(ACX, ACY, r0, a0, a1, true); ctx.stroke();
        ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.moveTo(f.fx!, f.fy!); ctx.lineTo(ACX, ACY); ctx.lineTo(ACX + Math.cos(a1) * r0, ACY + Math.sin(a1) * r0); ctx.stroke(); ctx.setLineDash([]);
        break;
      }
      case 'line': {
        const L = f.line;
        if (!L) break;
        const w = (a.width ?? 14) * (age < 0.18 ? 0.25 : 1);
        ctx.globalAlpha = fade;
        if (a.aim === 'legs') { // the two short sides and the square corner of the right triangle
          const qx = Math.sign(L.ax - L.bx) * 24, qy = Math.sign(L.by - L.ay) * 24;
          ctx.strokeStyle = hexA(e.color, 0.8); ctx.lineWidth = 5; ctx.setLineDash([14, 10]); ctx.beginPath(); ctx.moveTo(L.ax, L.ay); ctx.lineTo(L.bx, L.ay); ctx.lineTo(L.bx, L.by); ctx.stroke(); ctx.setLineDash([]);
          ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(L.bx + qx, L.ay); ctx.lineTo(L.bx + qx, L.ay + qy); ctx.lineTo(L.bx, L.ay + qy); ctx.stroke();
        }
        if (a.aim === 'perp') { // from the caster to the enemy, then the strike at a right angle to that
          const c = Math.cos(f.ang!) * 26, q = Math.sin(f.ang!) * 26;
          ctx.strokeStyle = hexA(e.color, 0.8); ctx.lineWidth = 4; ctx.setLineDash([14, 10]); ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(f.x!, f.y!); ctx.stroke(); ctx.setLineDash([]);
          ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(f.x! - c, f.y! - q); ctx.lineTo(f.x! - c - q, f.y! - q + c); ctx.lineTo(f.x! - q, f.y! + c); ctx.stroke();
        }
        this.glow(ctx, e.color, 28); ctx.strokeStyle = e.color; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(L.ax, L.ay); ctx.lineTo(L.bx, L.by); ctx.stroke();
        ctx.shadowBlur = 0; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = w * 0.35; ctx.stroke();
        if (a.glyph) for (let y = ARY + 60; y < ARY + ARS; y += 120) { ctx.fillStyle = this.look.bg; ctx.strokeStyle = e.color; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(f.x!, y, 24, 0, TAU); ctx.fill(); ctx.stroke(); drawMath(ctx, a.glyph, f.x!, y, 28, e.color, 34); }
        break;
      }
      case 'beam': {
        const an = (f as any).cur ?? f.ang!;
        if (a.wedge) { // the angle opens up
          const lo = Math.min(an, f.ang!), hi = Math.max(an, f.ang!);
          ctx.globalAlpha = 0.28 * fade; ctx.fillStyle = e.color; ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.arc(e.x, e.y, 1500, lo, hi); ctx.closePath(); ctx.fill();
          ctx.globalAlpha = fade; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 50, lo, hi); ctx.stroke();
        }
        const charge = age < 0.15;
        const w = (a.width ?? 16) * (charge ? 0.25 : 1);
        ctx.globalAlpha = fade;
        ctx.lineCap = 'butt';
        this.glow(ctx, e.color, 30); ctx.strokeStyle = e.color; ctx.lineWidth = w;
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + Math.cos(an) * 1500, e.y + Math.sin(an) * 1500); ctx.stroke();
        ctx.shadowBlur = 0; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = w * 0.35; ctx.stroke();
        // tick marks along a tangent line
        ctx.strokeStyle = hexA('#ffffff', 0.7); ctx.lineWidth = 3;
        const px = -Math.sin(an), py = Math.cos(an);
        for (let d = 80; d < 1400; d += 80) { const x = e.x + Math.cos(an) * d, y = e.y + Math.sin(an) * d; ctx.beginPath(); ctx.moveTo(x - px * 12, y - py * 12); ctx.lineTo(x + px * 12, y + py * 12); ctx.stroke(); }
        break;
      }
      case 'drain': {
        const o = f.target; if (!o?.alive) break;
        const d = Math.hypot(o.x - e.x, o.y - e.y), n = Math.max(8, Math.floor(d / 14));
        // shaded "area under" between the tether and the straight line
        ctx.globalAlpha = 0.85 * fade;
        ctx.beginPath(); ctx.moveTo(e.x, e.y);
        for (let i = 1; i <= n; i++) { const k = i / n, x = e.x + (o.x - e.x) * k, y = e.y + (o.y - e.y) * k, w = Math.sin(k * Math.PI) * 50 * Math.sin(this.t * 6); ctx.lineTo(x + (-(o.y - e.y) / d) * w, y + ((o.x - e.x) / d) * w); }
        ctx.lineTo(e.x, e.y); ctx.closePath();
        ctx.fillStyle = hexA(e.color, 0.22); ctx.fill();
        ctx.strokeStyle = e.color; ctx.lineWidth = 5; this.glow(ctx, e.color, 16); ctx.stroke();
        break;
      }
      case 'wall': {
        ctx.globalAlpha = fade;
        for (const s of f.segs!) {
          this.glow(ctx, e.color, 20); ctx.strokeStyle = e.color; ctx.lineWidth = 10; ctx.lineCap = 'butt';
          ctx.beginPath(); ctx.moveTo(s.ax, s.ay); ctx.lineTo(s.bx, s.by); ctx.stroke(); ctx.shadowBlur = 0;
          // bracket ends like a matrix [ ]
          const dx = s.bx - s.ax, dy = s.by - s.ay, L = Math.hypot(dx, dy) || 1, nx = -dy / L * 16, ny = dx / L * 16;
          ctx.lineWidth = 6;
          ctx.beginPath(); ctx.moveTo(s.ax + nx, s.ay + ny); ctx.lineTo(s.ax - nx, s.ay - ny); ctx.moveTo(s.bx + nx, s.by + ny); ctx.lineTo(s.bx - nx, s.by - ny); ctx.stroke();
        }
        break;
      }
      case 'tp': {
        const k = clamp(age / f.dur, 0, 1);
        ctx.globalAlpha = 1 - k; ctx.strokeStyle = e.color; ctx.lineWidth = 5; ctx.setLineDash([10, 10]);
        if (a.mode === 'rotate90') {
          const r0 = Math.hypot(f.fx! - ACX, f.fy! - ACY), a0 = Math.atan2(f.fy! - ACY, f.fx! - ACX);
          ctx.beginPath(); ctx.arc(ACX, ACY, r0, a0, a0 - Math.PI / 2, true); ctx.stroke();
          ctx.setLineDash([]); ctx.font = 'italic bold 40px "DejaVu Serif"'; ctx.fillStyle = e.color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('× i', ACX + Math.cos(a0 - Math.PI / 4) * (r0 + 40), ACY + Math.sin(a0 - Math.PI / 4) * (r0 + 40));
        } else { if (a.mode === 'through') { ctx.setLineDash([]); ctx.lineWidth = 14; } ctx.beginPath(); ctx.moveTo(f.fx!, f.fy!); ctx.lineTo(f.tx ?? e.x, f.ty ?? e.y); ctx.stroke(); }
        ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(f.fx!, f.fy!, e.r * (1 + k), 0, TAU); ctx.stroke();
        break;
      }
    }
    else switch (f.kind) {
      case 'orbit': {
        const cnt = a.count ?? 3;
        for (let i = 0; i < cnt; i++) {
          const [x, y] = this.sat(f, i, cnt);
          ctx.globalAlpha = fade; this.glow(ctx, e.color, 16); ctx.fillStyle = e.color;
          ctx.beginPath(); ctx.arc(x, y, 13, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
          if (a.chars) { ctx.beginPath(); ctx.arc(x, y, 21, 0, TAU); ctx.fill(); drawMath(ctx, a.chars[i % a.chars.length], x, y, 28, BG, 34); }
          else if (a.glyph && a.glyph !== '•') drawMath(ctx, a.glyph, x, y, 18, BG, 22);
        }
        ctx.globalAlpha = 0.25 * fade; ctx.strokeStyle = e.color; ctx.lineWidth = 2; ctx.beginPath();
        if (a.path === 'eight') { ctx.globalAlpha = 0.5 * fade; ctx.lineWidth = 4; for (let i = 0; i <= 60; i++) { const [x, y] = this.sat(f, 0, 1, (i / 60) * TAU); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } }
        else ctx.arc(e.x, e.y, f.r! + e.r * 0.5, 0, TAU);
        ctx.stroke();
        break;
      }
      case 'mult': {
        if (e.multHits <= 0) break;
        ctx.globalAlpha = 0.9; ctx.font = '900 30px Inter'; ctx.fillStyle = e.color; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        this.glow(ctx, e.color, 12);
        ctx.textBaseline = 'top'; ctx.fillText(`×${e.multF}`, e.x, e.y + e.r + 10); // below the ball: the move chip sits above it
        break;
      }
      default: break;
    }
    ctx.restore();
  }

  private drawProj(ctx: SKRSContext2D, p: Proj) {
    ctx.save();
    const c = p.owner.color, s = Math.hypot(p.vx, p.vy) || 1;
    ctx.strokeStyle = hexA(c, 0.35); ctx.lineWidth = p.r * 1.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.x - (p.vx / s) * p.r * 3, p.y - (p.vy / s) * p.r * 3); ctx.lineTo(p.x, p.y); ctx.stroke();
    this.glow(ctx, c, 14); ctx.fillStyle = p.glyph ? BG : c;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
    if (p.glyph) { ctx.lineWidth = 3; ctx.strokeStyle = c; ctx.stroke(); ctx.shadowBlur = 0; drawMath(ctx, p.glyph, p.x, p.y, p.r * 1.2, c, p.r * 1.7); }
    ctx.restore();
  }

  /** A ball: dark disc, neon rim in its colour, its symbol in the middle. */
  drawToken(ctx: SKRSContext2D, sym: string, color: string, x: number, y: number, r: number, opts: { flash?: number; inverted?: boolean; dim?: boolean } = {}) {
    ctx.save();
    const inv = !!opts.inverted;
    this.glow(ctx, color, r * 0.6);
    ctx.fillStyle = inv ? color : '#0d1220';
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, hexA(inv ? '#ffffff' : color, 0.28)); g.addColorStop(1, hexA(inv ? '#ffffff' : color, 0.04));
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = Math.max(3, r * 0.12); ctx.strokeStyle = color; ctx.stroke();
    if (this.look.ring) { ctx.lineWidth = Math.max(1.5, r * 0.035); ctx.strokeStyle = hexA(color, 0.6); ctx.beginPath(); ctx.arc(x, y, r * 0.84, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }
    if (opts.flash) { ctx.fillStyle = `rgba(255,255,255,${0.55 * opts.flash})`; ctx.fill(); }
    if (sym) drawMath(ctx, sym, x, y + r * 0.02, r * 0.95, inv ? '#0d1220' : color === '#e9eefc' || color === '#c9cfdc' ? '#ffffff' : color, r * 1.5);
    if (opts.dim) { ctx.fillStyle = 'rgba(9,12,19,0.6)'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
    ctx.restore();
  }

  private drawEnt(ctx: SKRSContext2D, e: Ent) {
    if (e.dashT > 0) for (let i = 1; i <= 3; i++) { ctx.globalAlpha = 0.18 * (4 - i) / 3; ctx.fillStyle = e.color; ctx.beginPath(); ctx.arc(e.x - e.vx * 0.02 * i, e.y - e.vy * 0.02 * i, e.r, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = e.owner ? clamp(e.life / 0.5, 0, 1) : 1;
    this.drawToken(ctx, e.sym, e.color, e.x, e.y, e.r, { flash: e.flash, inverted: e.invertT > 0 });
    ctx.globalAlpha = 1;
    if (e.shieldT > 0) {
      ctx.save(); ctx.strokeStyle = e.reflect ? '#ffffff' : hexA(e.color, 0.9); ctx.lineWidth = 5; this.glow(ctx, e.color, 20);
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) { const an = (i / 6) * TAU + this.t; const x = e.x + Math.cos(an) * (e.r + 16), y = e.y + Math.sin(an) * (e.r + 16); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.stroke(); ctx.restore();
    }
    if (!e.owner && this.t - e.labelT < 1.1 && !this.finished) {
      const k = clamp((this.t - e.labelT) / 0.15, 0, 1), fade = clamp((1.1 - (this.t - e.labelT)) / 0.25, 0, 1);
      ctx.save(); ctx.globalAlpha = fade; ctx.font = '800 26px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      const tw = ctx.measureText(e.label).width + 26, up = e.y - e.r - 14 - 10 * k;
      // always whole inside the arena: slides along the side walls, goes under the ball at the top wall
      const x = clamp(e.x, ARX + tw / 2 + 10, ARX + ARS - tw / 2 - 10), y = up - 36 < ARY + 10 ? e.y + e.r + 50 + 10 * k : up;
      ctx.fillStyle = 'rgba(9,12,19,0.82)'; ctx.beginPath(); ctx.roundRect(x - tw / 2, y - 36, tw, 38, 10); ctx.fill();
      ctx.strokeStyle = e.color; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = e.color; ctx.fillText(e.label, x, y - 5);
      ctx.restore();
    }
  }

  private drawPops(ctx: SKRSContext2D) {
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const p of this.pops) {
      const k = (this.t - p.t0) / 0.9; if (k > 1 || k < 0) continue;
      ctx.globalAlpha = 1 - k * k;
      ctx.font = `900 ${Math.round(p.size * (k < 0.15 ? 0.6 + k * 2.7 : 1))}px Inter`;
      ctx.lineWidth = 7; ctx.strokeStyle = BG; ctx.strokeText(p.text, p.x, p.y - k * 70);
      ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y - k * 70);
    }
    ctx.restore();
  }

  private drawHeader(ctx: SKRSContext2D) {
    const ms = this.mains;
    ctx.save();
    if (this.stage) {
      ctx.font = '900 30px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const tw = ctx.measureText(this.stage).width + 44;
      ctx.fillStyle = 'rgba(238,242,255,0.08)'; ctx.beginPath(); ctx.roundRect(540 - tw / 2, 78, tw, 50, 25); ctx.fill();
      ctx.fillStyle = INK; ctx.fillText(this.stage, 540, 104);
    }
    const y = this.stage ? 262 : 240;
    const vs = (x: number, size = 76) => { ctx.font = `900 ${size}px Inter`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = INK; ctx.fillText('VS', x, y); };
    const icon = (e: Ent, x: number, r: number) => {
      this.drawToken(ctx, e.sym, e.color, x, y, r, { dim: !e.alive });
      ctx.font = '800 26px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillStyle = e.alive ? DIM : 'rgba(238,242,255,0.25)';
      ctx.fillText(e.name.length > 22 ? e.name.slice(0, 21) + '…' : e.name, x, y + r + 14);
    };
    if (ms.length === 2) { icon(ms[0], 250, 84); icon(ms[1], 830, 84); vs(540); }
    else if (this.mode === 'boss') {
      icon(ms[0], 210, 96); vs(420, 60);
      const rest = ms.slice(1), sp = 560 / rest.length;
      rest.forEach((e, i) => icon(e, 540 + sp * (i + 0.5), Math.min(64, sp * 0.4)));
    } else {
      const sp = 1000 / ms.length;
      ms.forEach((e, i) => icon(e, 40 + sp * (i + 0.5), Math.min(70, sp * 0.33)));
    }
    ctx.restore();
  }

  private drawPanel(ctx: SKRSContext2D) {
    const ms = this.mains, n = ms.length;
    const rowH = n <= 2 ? 124 : 94, top = 1436;
    ctx.save();
    ms.forEach((e, i) => {
      const y = top + i * rowH, big = n <= 2;
      const bx = 160, bw = 720, bh = big ? 34 : 26, by = y + (big ? 40 : 34), iconR = big ? 34 : 27;
      // what each move does, in a few words, above the bar (owner, Dec 8); the move that is firing lights up
      ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
      const fs = (big ? 22 : 18) + (this.look.ring ? (big ? 6 : 4) : 0); // one move per ball leaves room for bigger words
      const parts = (e.ball?.abilities ?? []).map((a) => ({ name: a.name, what: explain(a), lit: this.t - e.labelT < 1.1 && e.label === a.name && e.alive }));
      if (e.ball?.passive) parts.push({ name: e.ball.passive.name, what: PASSIVE_WHAT[e.ball.passive.type], lit: false });
      let size = fs, total = 0;
      const width = (sz: number) => parts.reduce((m, p) => { ctx.font = `800 ${sz}px Inter`; const w1 = ctx.measureText(p.name + ': ').width; ctx.font = `600 ${sz}px Inter`; return m + w1 + ctx.measureText(p.what).width + sz * 1.4; }, 0);
      while ((total = width(size)) > bw + 140 && size > 13) size--;
      let x = bx;
      parts.forEach((p) => {
        ctx.font = `800 ${size}px Inter`; ctx.fillStyle = !e.alive ? 'rgba(238,242,255,0.3)' : p.lit ? e.color : INK;
        ctx.fillText(p.name + ': ', x, by - 6); x += ctx.measureText(p.name + ': ').width;
        ctx.font = `600 ${size}px Inter`; ctx.fillStyle = !e.alive ? 'rgba(238,242,255,0.25)' : p.lit ? e.color : 'rgba(238,242,255,0.6)';
        ctx.fillText(p.what, x, by - 6); x += ctx.measureText(p.what).width + size * 1.4;
      });
      void total;
      this.drawToken(ctx, e.sym, e.color, 100, by + bh / 2, iconR, { dim: !e.alive });
      ctx.fillStyle = 'rgba(238,242,255,0.08)'; ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, bh / 2); ctx.fill();
      const fr = clamp(e.shownHp / e.maxHp, 0, 1), cr = clamp(e.chipHp / e.maxHp, 0, 1);
      if (cr > 0) { ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.roundRect(bx, by, Math.max(bh, bw * cr), bh, bh / 2); ctx.fill(); }
      if (fr > 0) { ctx.fillStyle = fr < 0.25 ? '#ff3b5c' : e.color; ctx.beginPath(); ctx.roundRect(bx, by, Math.max(bh, bw * fr), bh, bh / 2); ctx.fill(); }
      if (e.shownHp > e.maxHp + 0.5) { ctx.strokeStyle = '#ffe66d'; ctx.lineWidth = 4; ctx.beginPath(); ctx.roundRect(bx - 2, by - 2, bw + 4, bh + 4, bh / 2 + 2); ctx.stroke(); } // healed above max
      ctx.font = `900 ${big ? 32 : 25}px Inter`; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillStyle = e.alive ? INK : 'rgba(238,242,255,0.3)';
      ctx.fillText(`${Math.max(0, Math.ceil(e.hp))}/${Math.round(e.maxHp)}`, 1020, by + bh / 2);
    });
    ctx.restore();
  }

  private drawFight(ctx: SKRSContext2D) {
    const k = this.t / 0.9;
    ctx.save(); ctx.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    ctx.font = `900 ${Math.round(150 * (0.8 + 0.2 * Math.min(1, k * 4)))}px Inter`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 14; ctx.strokeStyle = BG; ctx.strokeText('FIGHT!', ACX, ACY);
    ctx.fillStyle = INK; ctx.fillText('FIGHT!', ACX, ACY);
    ctx.restore();
  }

  private drawEnd(ctx: SKRSContext2D) {
    const k = clamp((this.t - this.finishT) / 0.5, 0, 1);
    const w = this.winnerEnt;
    ctx.save();
    // several balls and records stand here after a team win: what is left in the arena must not show through them
    const team = this.mode === 'boss' && !!w && !w.boss;
    ctx.fillStyle = `rgba(9,12,19,${(team ? 0.96 : 0.72) * k})`; ctx.fillRect(ARX + 2, ARY + 2, ARS - 4, ARS - 4);
    const bracketK = this.bracket ? clamp((this.t - this.finishT - 1.6) / 0.4, 0, 1) : 0;
    if (team) this.drawTeamWin(ctx, k);
    else if (w && bracketK < 1) {
      ctx.globalAlpha = k * (1 - bracketK);
      const bounce = 1 + Math.sin(Math.min(1, (this.t - this.finishT) / 0.6) * Math.PI) * 0.15;
      this.drawToken(ctx, w.sym, w.color, ACX, ACY - 110, 130 * bounce);
      ctx.font = '900 96px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = w.color; this.glow(ctx, w.color, 30); ctx.fillText('WINS', ACX, ACY + 110); ctx.shadowBlur = 0;
      // the winner's record (owner, Dec 7: show the win-loss record boldly, not the HP left)
      const rec = w.ball ? this.records[w.ball.key] : undefined;
      const wl = `${(rec?.w ?? 0) + 1}–${rec?.l ?? 0}`;
      ctx.font = '800 30px Inter'; ctx.fillStyle = DIM; ctx.fillText('RECORD', ACX, ACY + 188);
      ctx.font = '900 92px Inter'; ctx.fillStyle = INK; ctx.lineWidth = 10; ctx.strokeStyle = BG;
      ctx.strokeText(wl, ACX, ACY + 262); ctx.fillText(wl, ACX, ACY + 262);
    }
    if (this.bracket && bracketK > 0) { ctx.globalAlpha = bracketK; ctx.fillStyle = this.look.paper; ctx.fillRect(ARX + 2, ARY + 2, ARS - 4, ARS - 4); this.drawBracket(ctx, clamp((this.t - this.finishT - 2.1) / 0.8, 0, 1)); }
    ctx.restore();
  }

  /** The challengers beat the boss: they share the win, so all of them are on the winner screen, each with its own record. */
  private drawTeamWin(ctx: SKRSContext2D, k: number) {
    const team = this.mains.filter((e) => !e.boss), gap = Math.min(300, (ARS - 60) / team.length);
    const bounce = 1 + Math.sin(Math.min(1, (this.t - this.finishT) / 0.6) * Math.PI) * 0.15;
    ctx.save(); ctx.globalAlpha = k; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    team.forEach((e, i) => {
      const x = ACX + (i - (team.length - 1) / 2) * gap;
      this.drawToken(ctx, e.sym, e.color, x, ACY - 130, Math.min(112, gap * 0.4) * bounce);
      const rec = e.ball ? this.records[e.ball.key] : undefined, wl = `${(rec?.w ?? 0) + 1}–${rec?.l ?? 0}`;
      ctx.font = '800 26px Inter'; ctx.fillStyle = DIM; ctx.fillText('RECORD', x, ACY + 174);
      ctx.font = '900 72px Inter'; ctx.fillStyle = e.color; ctx.lineWidth = 10; ctx.strokeStyle = BG;
      ctx.strokeText(wl, x, ACY + 236); ctx.fillText(wl, x, ACY + 236);
    });
    ctx.font = '900 96px Inter'; ctx.fillStyle = INK; this.glow(ctx, INK, 24); ctx.fillText('TEAM WINS', ACX, ACY + 80); ctx.shadowBlur = 0;
    ctx.restore();
  }

  /** Tournament bracket over the arena: QF (8) -> SF (4) -> Final (2) -> champion; this match's winner slides forward. */
  private drawBracket(ctx: SKRSContext2D, adv: number) {
    const b = this.bracket!;
    const won = this.winnerEnt ? this.mains.indexOf(this.winnerEnt) : -1; // 0 = top side of this match
    const res = { qf: [...b.results.qf], sf: [...b.results.sf], f: b.results.f };
    const { round, index } = b.match;
    ctx.save();
    ctx.font = '900 34px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = INK;
    ctx.fillText('BRACKET', ACX, ARY + 44);
    const colX = [ARX + 110, ARX + 360, ARX + 610, ARX + 850];
    const slotY = (n: number, i: number) => ARY + 110 + ((ARS - 150) / n) * (i + 0.5);
    const who = (r: 'qf' | 'sf' | 'f', i: number): { s: string; c: string } | null => {
      if (r === 'qf') return b.slots[i] ?? null;
      const prev = r === 'sf' ? 'qf' : 'sf', pr = (prev === 'qf' ? res.qf : res.sf)[i];
      if (pr == null) return null;
      return who(prev, i * 2 + pr);
    };
    const rounds: ['qf' | 'sf' | 'f' | 'champ', number][] = [['qf', 8], ['sf', 4], ['f', 2], ['champ', 1]];
    rounds.forEach(([r, n], ci) => {
      for (let i = 0; i < n; i++) {
        const x = colX[ci], y = slotY(n, i);
        let s: { s: string; c: string } | null;
        if (r === 'qf') s = b.slots[i];
        else if (r === 'champ') s = res.f == null ? null : who('f', res.f);
        else { const prevRes = r === 'sf' ? res.qf : res.sf; const pr = prevRes[i]; s = pr == null ? null : who(r === 'sf' ? 'qf' : 'sf', i * 2 + pr); }
        // the slot this match feeds: fill it with the winner as the animation plays
        const nextOf = round === 'qf' ? ['sf', index] : round === 'sf' ? ['f', index] : ['champ', 0];
        const isNew = r === nextOf[0] && i === nextOf[1] && won >= 0;
        if (isNew) s = this.winnerEnt ? { s: this.winnerEnt.sym, c: this.winnerEnt.color } : null;
        // lines to the next round
        if (ci < 3) {
          const ny = slotY(n / 2, Math.floor(i / 2)), nx = colX[ci + 1];
          ctx.strokeStyle = 'rgba(238,242,255,0.22)'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(x + 44, y); ctx.lineTo((x + nx) / 2, y); ctx.lineTo((x + nx) / 2, ny); ctx.lineTo(nx - 44, ny); ctx.stroke();
        }
        const rr = r === 'champ' ? 60 : 40;
        if (s && (!isNew || adv > 0)) {
          ctx.globalAlpha = isNew ? adv : 1;
          this.drawToken(ctx, s.s, s.c, x, y, rr * (isNew ? 0.6 + 0.4 * adv : 1));
          ctx.globalAlpha = 1;
        } else { ctx.strokeStyle = 'rgba(238,242,255,0.3)'; ctx.setLineDash([8, 8]); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.font = '900 30px Inter'; ctx.fillStyle = 'rgba(238,242,255,0.3)'; ctx.fillText('?', x, y); }
      }
    });
    ctx.font = '800 24px Inter'; ctx.fillStyle = DIM;
    ['QF', 'SEMI', 'FINAL', 'CHAMP'].forEach((t, i) => ctx.fillText(t, colX[i], ARY + ARS - 26));
    ctx.restore();
  }
}

// ------------------------------------------------------------------ tuning
function tuneKey(spec: SimSpec) {
  const c = spec.custom ?? {};
  return JSON.stringify([spec.seed, spec.durationSec, c.mode, (c.balls as MathBall[] | undefined)?.map((b) => [b.key, b.stats, b.abilities, b.passive]), spec.template]);
}

/** Runs a fight headless and reports how it went. */
export function runHeadless(spec: SimSpec, seed: number, scale: number, bal: number[] = []) {
  const sim = new MathDuel({ ...spec, seed }, { scale, headless: true, bal });
  const dt = 1 / 240, cap = spec.durationSec + 0.5;
  while (sim.t < cap && !sim.finished) sim.step(dt);
  const w = sim.winnerEnt;
  return { finished: sim.finished && sim.qa.math_finished?.hit === 1, endT: sim.finished ? sim.finishT : Infinity, hpFrac: w ? w.hp / w.maxHp : 0, lead: sim.leadChanges, calm: sim.longestCalm, winner: w ? sim.mains.indexOf(w) : -1 };
}

/**
 * Picks the seed and damage scale that make the best fight: ends at ~80% of durationSec by knockout, the
 * winner is low on HP, the lead changes hands, and HP never stands still for long. Cached per spec.
 */
export function tuneMath(spec: SimSpec) {
  const key = tuneKey(spec);
  const hit = TUNED.get(key);
  if (hit) return hit;
  const D = spec.durationSec, goal = 0.8 * D;
  const score = (r: ReturnType<typeof runHeadless>) => {
    if (!r.finished) return -10;
    let s = -Math.abs(r.endT - goal) / D * 4;
    if (r.hpFrac > 0.3) s -= (r.hpFrac - 0.3) * 6;
    if (r.hpFrac < 0.03) s -= 0.4;
    s += Math.min(3, r.lead) * 0.25;
    if (r.calm > CALM_OK) s -= (r.calm - CALM_OK) * 0.8; // HP has to keep moving
    return s;
  };
  // damage scale: find the scale that lands the typical fight near the goal, then pick the best seed
  let best = { seed: spec.seed, scale: 1, bal: [] as number[], s: -Infinity };
  let lo = 0.15, hi = 6;
  for (let it = 0; it < 7; it++) {
    const mid = Math.sqrt(lo * hi);
    const runs = [0, 1, 2].map((k) => runHeadless(spec, spec.seed + k * 7919, mid));
    const avg = runs.reduce((m, r) => m + (r.finished ? r.endT : D * 1.4), 0) / runs.length;
    if (avg > goal) lo = mid; else hi = mid;
  }
  const base = Math.sqrt(lo * hi);
  // a quiet handicap (up to +60% damage for the weaker side) keeps lopsided matchups close; the stronger ball still
  // wins most seeds, it just doesn't steamroll
  const n = ((spec.custom?.balls as unknown[]) ?? []).length;
  const bals: number[][] = n === 2 ? [[1, 1], [1.25, 1], [1, 1.25], [1.6, 1], [1, 1.6]] : (spec.custom as any)?.mode === 'boss' ? [[1], [0.85], [1.15]] : [[]];
  for (const bal of bals) for (const sc of [base * 0.9, base * 1.1]) for (let k = 0; k < 6; k++) {
    const seed = (spec.seed + k * 104729) >>> 0;
    const r = runHeadless(spec, seed, sc, bal);
    const s = score(r) - bal.reduce((m, x) => m + Math.abs(x - 1) * 0.3, 0);
    if (s > best.s) best = { seed, scale: sc, bal, s };
  }
  const out = { seed: best.seed, scale: best.scale, bal: best.bal };
  TUNED.set(key, out);
  return out;
}

export function makeMath(spec: SimSpec): MathDuel {
  const t = tuneMath(spec);
  return new MathDuel({ ...spec, seed: t.seed }, { scale: t.scale, bal: t.bal });
}

/** Random-but-sane fake rng helper for callers that need one. */
export const mathRng = (seed: number) => new Rng(seed);
