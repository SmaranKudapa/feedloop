import type { SKRSContext2D } from '@napi-rs/canvas';
import { CX, H, hexA, Rng, Sim, W } from './sims.js';
import type { SimSpec } from './types.js';

/**
 * Crush Labs engine core (Dec 2026, from Smaran's crusher references: cog in a ring gear, 6-arm iris,
 * scoop gear, hydraulic press, beat-synced blocks, L-hook box, bracket pistons).
 *
 * One idea, many machines: balls live inside a round arena; a machine moves on a fixed rhythm; any ball
 * squeezed between two surfaces that face each other (or touching a grinder) is crushed and pops into
 * `mult` new balls of the next generation (new colour). Growth is exponential, so the arena fills up and,
 * once it can't hold more, it strains and EXPLODES. That ending is the payoff of every Crush Labs video.
 *
 * The crushing rule is physical, not scripted: a ball is crushed when, in the same physics step, it is
 * pressed by two different bodies whose push directions oppose (n1·n2 < -0.35), i.e. it has nowhere to
 * go. Balls can and do slip away; chance decides who gets caught.
 *
 * HOUSE STYLE (owner, Dec 7: every Crush Labs format must look like the same channel): this file owns the
 * whole look. Background, arena ring, ball style, generation colours, fonts (Inter 900 only), the hook,
 * the tagline, the counter and the explosion are identical in every format. A machine only draws its own
 * parts, using the shared steel style (steel / steelEdge helpers below).
 *
 * A machine (crush-machines.ts) implements: update(t) -> sets this.caps (kinematic capsules, stable order),
 * and optionally drawMachine(ctx) for extra decoration. Capsules cover everything: plates, bars, blocks,
 * brackets, arms (an arc is a chain of short capsules) and gears (zero-length capsules).
 */
export const TAU = Math.PI * 2;
export const AY = 880; // arena centre y (no text above it: owner wants the arena alone, Dec 7)
export const AR = 440; // arena radius (inner edge of the ring)
const MAXB = 3600;
const PHYS_HZ = 120;

// ------------------------------------------------------------------ house style
export const HOUSE = {
  bg: '#07080d',
  bg2: '#10131f',
  ring: '#e9eefc',
  steel: '#c9cfdc',
  steelDark: '#6d7488',
  text: '#f4f6ff',
  dim: 'rgba(244,246,255,0.55)',
  // generation colours: every crush makes the next colour (same order in every video, so the channel
  // has one recognisable look); the start index varies per video so feeds don't look identical
  gens: ['#ff3b5c', '#3d8bff', '#ffb627', '#a35cff', '#2fdc85', '#ff4fb8', '#3fe0ff', '#fff04d', '#ff7a2f', '#8cff3f'],
};

export interface Cap {
  ax: number; ay: number; bx: number; by: number; rad: number;
  body: number; // capsules of one rigid part share a body id (they never "squeeze" a ball against each other)
  grind?: boolean; // touching it crushes (gear teeth)
  solid?: boolean; // default true; false = drawn but balls pass through (handles, rods)
  nx?: number; ny?: number; // one-sided wall: balls always end up on this side (no tunnelling when packed)
}
interface Contact { nx: number; ny: number; body: number; grind: boolean }

export interface CrushOpts {
  gravity: boolean; // balls fall (pile up) or float (zero-g billiards)
  mult: number; // new balls per crushed ball
  speed: number; // zero-g cruising speed px/s
  counter: 'balls' | 'crushed';
  burstFill: number; // fraction of the arena area the balls may fill before it bursts
  arenaR?: number; // radius balls are kept inside (cog ring uses its tooth tips)
  ringStyle?: 'neon' | 'none'; // 'none' = the machine draws its own ring (ring gear)
  paces?: number[]; // machine speeds tune() may try (some traps catch less when they move faster)
  machineBounce?: number; // zero-g restitution off machine parts (default 0.35: balls get pushed along and trapped)
}

const clamp = (v: unknown, lo: number, hi: number, d: number) => { const x = Number(v); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };

/** Tuned configurations, so simulate() and frameStream() (two separate sims) agree without re-tuning. */
const TUNED = new Map<string, { seed: number; pace: number }>();

export abstract class CrushSim extends Sim {
  // balls (struct of arrays)
  n = 0;
  X = new Float64Array(MAXB); Y = new Float64Array(MAXB); VX = new Float64Array(MAXB); VY = new Float64Array(MAXB);
  GEN = new Int16Array(MAXB); BORN = new Float32Array(MAXB); HERO = new Uint8Array(MAXB);
  r: number;
  mult: number;
  o: CrushOpts;
  Rc: number;
  pace: number; // machine speed factor chosen by tune()
  crushed = 0;
  maxGen = 0;
  colors: string[];
  hero: { label: string; color: string; alive: boolean; crushT: number } | null = null;
  tagline: string;
  caps: Cap[] = [];
  private prevCaps: Cap[] = [];
  private capV: { vax: number; vay: number; vbx: number; vby: number }[] = [];
  private acc = 0;
  flashes: { x: number; y: number; t: number; c: string }[] = [];
  lastPop = -1;
  // ending
  strainT = -1; // arena can't hold more: shaking
  boomT = -1; // the ring shatters
  shards: { a0: number; a1: number; x: number; y: number; vx: number; vy: number; rot: number; vr: number }[] = [];
  countAtEnd = 0;
  // grid
  private gw: number; private gx0: number; private gy0: number; private cell: number;
  private head: Int32Array; private next = new Int32Array(MAXB);
  ticks = 0;

  constructor(spec: SimSpec, o: CrushOpts, tuned?: { seed: number; pace: number }) {
    super(spec);
    const cu = (spec.custom ?? {}) as Record<string, unknown>;
    this.o = o;
    this.r = clamp(cu.ballSize, 6, 12, 8);
    this.mult = Math.round(clamp(cu.multiply, 2, 4, o.mult));
    this.Rc = o.arenaR ?? AR;
    const t = tuned ?? TUNED.get(CrushSim.key(spec)) ?? { seed: spec.seed, pace: clamp(cu.pace, 0.5, 2.2, 1) };
    this.rng = new Rng(t.seed);
    this.pace = t.pace;
    this.gy = o.gravity ? 1500 : 0;
    const start = Math.floor(this.rng.next() * HOUSE.gens.length);
    this.colors = HOUSE.gens.map((_, i) => HOUSE.gens[(start + i) % HOUSE.gens.length]);
    this.tagline = typeof cu.tagline === 'string' ? cu.tagline.trim().slice(0, 48) : '';
    if (typeof cu.hero === 'string' && cu.hero.trim()) {
      const hc = typeof cu.heroColor === 'string' && /^#[0-9a-f]{6}$/i.test(cu.heroColor) ? cu.heroColor : '#39ff7a';
      this.hero = { label: cu.hero.trim().slice(0, 20), color: hc, alive: true, crushT: -1 };
      if (!this.tagline) this.tagline = `This ball is ${this.hero.label}`;
    }
    this.cell = this.r * 2;
    this.gx0 = CX - this.Rc - 4; this.gy0 = AY - this.Rc - 4;
    this.gw = Math.ceil((this.Rc * 2 + 8) / this.cell) + 1;
    this.head = new Int32Array(this.gw * this.gw);
    // hero mode: the hero starts with two ordinary balls, so the crowd multiplies around it while it dodges
    const startBalls = Math.round(clamp(cu.startBalls, 1, 3, this.hero ? 3 : 1));
    for (let i = 0; i < startBalls; i++) {
      // away from the middle, where most machines close (the hero must get a fair start)
      const a = this.rng.range(0, TAU), d = this.Rc * this.rng.range(0.5, 0.7);
      const sa = this.rng.range(0, TAU), sp = o.gravity ? 0 : o.speed;
      this.add(CX + Math.cos(a) * d, AY + Math.sin(a) * d, Math.cos(sa) * sp, Math.sin(sa) * sp, 0, -9);
      if (i === 0 && this.hero) this.HERO[0] = 1;
    }
  }

  static key(spec: SimSpec) { return JSON.stringify([spec.template, spec.seed, spec.durationSec, spec.custom ?? null]); }

  /**
   * Pick the seed and machine pace whose run bursts closest to ~88% of the planned length (and, with a hero
   * ball, keeps the hero alive for the first quarter or more). Deterministic, cached per spec.
   */
  static tune(spec: SimSpec, make: (t: { seed: number; pace: number }) => CrushSim) {
    const key = CrushSim.key(spec);
    if (TUNED.has(key)) return;
    const dur = spec.durationSec, target = dur * 0.86;
    const cu = (spec.custom ?? {}) as Record<string, unknown>;
    const paces = cu.pace !== undefined ? [clamp(cu.pace, 0.5, 2.2, 1)] : (make({ seed: spec.seed, pace: 1 }).o.paces ?? [1, 1.3, 0.8, 1.7, 0.6, 2.2]);
    const dt = 1 / 240;
    // phase 1 (cheap: one lone ball): when does the first crush happen? A good video has its first crush
    // early enough to hook (8-25% in) but not instantly, so viewers see the ball dodge for a moment.
    const early: { cand: { seed: number; pace: number }; first: number }[] = [];
    for (const pace of paces) for (let k = 0; k < 10; k++) {
      const cand = { seed: ((spec.seed >>> 0) + k * 7919) >>> 0, pace };
      const sim = make(cand);
      while (sim.crushed === 0 && sim.t < dur * 0.5) sim.step(dt);
      const first = sim.crushed > 0 ? sim.t : Infinity;
      const ideal = dur * 0.12;
      early.push({ cand, first: first === Infinity ? 1e9 : Math.abs(first - ideal) + (first < dur * 0.04 ? 5 : 0) });
    }
    early.sort((a, b) => a.first - b.first);
    // phase 2: full runs of the three best openings at each pace (pace mostly sets how fast it overflows);
    // keep the one that overflows closest to ~86% of the length
    const picks = paces.flatMap((p) => early.filter((e) => e.cand.pace === p).slice(0, 3)).sort((a, b) => a.first - b.first);
    let best = early[0]?.cand ?? { seed: spec.seed, pace: 1 }, bestScore = Infinity;
    for (const { cand } of picks) {
      const sim = make(cand);
      while (sim.strainT < 0 && sim.t < dur) sim.step(dt);
      // a run that never overflows scores by how far it got
      const end = sim.strainT >= 0 ? sim.strainT : dur + 12 * (1 - Math.min(1, sim.fill() / sim.o.burstFill));
      let score = Math.abs(end - target);
      if (sim.hero) { const h = sim.hero.crushT < 0 ? end : sim.hero.crushT; if (h < dur * 0.25) score += (dur * 0.25 - h) * 8; } // the hero must survive the first quarter
      if (score < bestScore) { bestScore = score; best = cand; }
      if (bestScore < dur * 0.05) break;
    }
    TUNED.set(key, best);
  }

  // ------------------------------------------------------------------ balls
  add(x: number, y: number, vx: number, vy: number, gen: number, born = this.t) {
    if (this.n >= MAXB) return -1;
    const i = this.n++;
    this.X[i] = x; this.Y[i] = y; this.VX[i] = vx; this.VY[i] = vy; this.GEN[i] = gen; this.BORN[i] = born; this.HERO[i] = 0;
    if (gen > this.maxGen) this.maxGen = gen;
    return i;
  }
  remove(i: number) {
    const j = --this.n;
    if (i !== j) { this.X[i] = this.X[j]; this.Y[i] = this.Y[j]; this.VX[i] = this.VX[j]; this.VY[i] = this.VY[j]; this.GEN[i] = this.GEN[j]; this.BORN[i] = this.BORN[j]; this.HERO[i] = this.HERO[j]; }
  }
  get count() { return this.o.counter === 'crushed' ? this.crushed : this.n; }
  fill() { return (this.n * this.r * this.r) / ((this.Rc - this.r) ** 2) + this.extraFill(); }
  /** Area the machine itself takes up, as a fraction of the arena (the cog grows). */
  extraFill() { return 0; }

  /** Machines set this.caps for time t. Called every physics step before the balls move. */
  abstract update(t: number, dt?: number): void;
  drawMachine(_ctx: SKRSContext2D) {}
  drawWorld(_ctx: SKRSContext2D) {} // unused: draw() is overridden with the house layout
  /** Machines may veto crushes (e.g. only while closing). */
  crushOn() { return true; }

  /** Where a crushed ball's children appear (default: right where it was crushed, fanned out toward the
   * free side (nx, ny) = the direction the squeezing bodies pushed it). */
  spawn(x: number, y: number, gen: number, nx: number, ny: number) {
    const m = this.mult, a0 = Math.atan2(ny, nx) - Math.PI / 2;
    for (let k = 0; k < m; k++) {
      const a = a0 + (Math.PI * (k + 0.5)) / m; // fan out on the free side
      const ox = Math.cos(a), oy = Math.sin(a);
      const sp = this.o.gravity ? 160 : this.o.speed;
      this.add(x + ox * this.r * 0.9, y + oy * this.r * 0.9, ox * sp, oy * sp - (this.o.gravity ? 120 : 0), gen + 1);
    }
  }

  // ------------------------------------------------------------------ physics
  physics(dt: number) {
    this.acc += dt;
    if (this.acc < 1 / PHYS_HZ - 1e-9) return;
    const h = this.acc; this.acc = 0;
    this.tick(h);
  }

  private tick(dt: number) {
    this.ticks++;
    this.prevCaps = this.caps;
    this.update(this.t, dt);
    // capsule velocities from motion since the last step (kinematic bodies)
    this.capV = this.caps.map((c, i) => {
      const p = this.prevCaps[i];
      return p ? { vax: (c.ax - p.ax) / dt, vay: (c.ay - p.ay) / dt, vbx: (c.bx - p.bx) / dt, vby: (c.by - p.by) / dt } : { vax: 0, vay: 0, vbx: 0, vby: 0 };
    });
    const { X, Y, VX, VY } = this;
    const strain = this.strainT >= 0;
    const zeroG = !this.o.gravity;
    // integrate
    for (let i = 0; i < this.n; i++) {
      VY[i] += this.gy * dt;
      if (zeroG) {
        const s = Math.hypot(VX[i], VY[i]) || 1, k = 1 + (this.o.speed / s - 1) * Math.min(1, 1.2 * dt);
        VX[i] *= k; VY[i] *= k;
      } else { VX[i] *= 1 - 0.25 * dt; VY[i] *= 1 - 0.25 * dt; }
      if (strain) { VX[i] += this.rng.range(-60, 60); VY[i] += this.rng.range(-60, 60); }
      X[i] += VX[i] * dt; Y[i] += VY[i] * dt;
    }
    // ball-ball
    const iters = this.o.gravity ? 2 : 1;
    for (let it = 0; it < iters; it++) this.collidePairs();
    // machine + wall, crush test
    const r = this.r, Rw = this.Rc - r;
    const crushOk = !strain && this.crushOn();
    const dead: number[] = [];
    const normals: [number, number][] = [];
    const contacts: Contact[] = [];
    let allIn = true;
    for (let i = 0; i < this.n; i++) {
      contacts.length = 0;
      for (let c = 0; c < this.caps.length; c++) {
        const cp = this.caps[c];
        if (cp.solid === false) continue;
        const abx = cp.bx - cp.ax, aby = cp.by - cp.ay, L2 = abx * abx + aby * aby;
        let u = L2 > 0 ? ((X[i] - cp.ax) * abx + (Y[i] - cp.ay) * aby) / L2 : 0;
        const min = r + cp.rad;
        let dx: number, dy: number, pen: number;
        if (cp.nx !== undefined && cp.ny !== undefined && u >= 0 && u <= 1) {
          // one-sided wall
          const sd = (X[i] - cp.ax) * cp.nx + (Y[i] - cp.ay) * cp.ny;
          if (sd >= min || sd < -min - 60) continue;
          dx = cp.nx; dy = cp.ny; pen = min - sd;
        } else {
          u = u < 0 ? 0 : u > 1 ? 1 : u;
          const qx = cp.ax + abx * u, qy = cp.ay + aby * u;
          dx = X[i] - qx; dy = Y[i] - qy;
          const d2 = dx * dx + dy * dy;
          if (d2 >= min * min) continue;
          const d = Math.sqrt(d2);
          if (d < 1e-6) { const v0 = this.capV[c], s = Math.hypot(v0.vax, v0.vay) || 1; dx = v0.vax / s || 1; dy = v0.vay / s; }
          else { dx /= d; dy /= d; }
          pen = min - Math.max(d, 1e-6);
        }
        const v = this.capV[c];
        const uu = u < 0 ? 0 : u > 1 ? 1 : u;
        const svx = v.vax + (v.vbx - v.vax) * uu, svy = v.vay + (v.vby - v.vay) * uu;
        X[i] += dx * pen; Y[i] += dy * pen;
        const rvx = VX[i] - svx, rvy = VY[i] - svy, vn = rvx * dx + rvy * dy;
        if (vn < 0) { const e = zeroG ? (this.o.machineBounce ?? 0.35) : 0.2; VX[i] -= (1 + e) * vn * dx; VY[i] -= (1 + e) * vn * dy; } // soft machine contacts: balls get pushed along and trapped instead of bouncing clear
        contacts.push({ nx: dx, ny: dy, body: cp.body, grind: !!cp.grind });
      }
      // arena wall
      const ex = X[i] - CX, ey = Y[i] - AY, ed = Math.hypot(ex, ey);
      if (ed > Rw) {
        const nx = -ex / ed, ny = -ey / ed;
        X[i] = CX - nx * Rw; Y[i] = AY - ny * Rw;
        const vn = VX[i] * nx + VY[i] * ny;
        if (vn < 0) {
          const e = zeroG ? 1 : 0.25;
          VX[i] -= (1 + e) * vn * nx; VY[i] -= (1 + e) * vn * ny;
          if (this.n <= 12 && -vn > 140) this.emit('bounce', Math.min(1, -vn / 900));
        }
        contacts.push({ nx, ny, body: -1, grind: false });
      }
      if (Math.hypot(X[i] - CX, Y[i] - AY) > this.Rc + 2) allIn = false;
      if (!crushOk || contacts.length === 0 || this.t - this.BORN[i] < 0.3) continue;
      let crush = false, cx = 0, cy = 0;
      for (let a = 0; a < contacts.length && !crush; a++) {
        if (contacts[a].grind) { crush = true; cx = contacts[a].nx; cy = contacts[a].ny; break; }
        for (let b = a + 1; b < contacts.length; b++) {
          if (contacts[a].body === contacts[b].body) continue;
          if (contacts[a].nx * contacts[b].nx + contacts[a].ny * contacts[b].ny < -0.35) { crush = true; cx = contacts[a].nx + contacts[b].nx; cy = contacts[a].ny + contacts[b].ny; break; }
        }
      }
      if (crush) { dead.push(i); normals.push([cx, cy]); }
    }
    if (this.ticks % 4 === 0 && this.strainT < 0) this.measure('crush_contained', 'Balls kept inside the arena until it bursts', allIn);
    // crush (highest index first so swap-removal keeps indices valid)
    for (let k = dead.length - 1; k >= 0; k--) {
      const i = dead[k], x = X[i], y = Y[i], g = this.GEN[i], wasHero = this.HERO[i] === 1;
      const [nx, ny] = normals[k] ?? [0, -1];
      const nl = Math.hypot(nx, ny);
      this.remove(i);
      this.crushed++;
      this.flashes.push({ x, y, t: this.t, c: wasHero && this.hero ? this.hero.color : this.colors[g % this.colors.length] });
      if (this.flashes.length > 160) this.flashes.shift();
      if (wasHero && this.hero) { this.hero.alive = false; this.hero.crushT = this.t; this.emit('death', 1); this.burst(x, y, this.hero.color, 26, 520); }
      else if (this.n < 300) this.burst(x, y, this.colors[g % this.colors.length], 3, 260);
      this.spawn(x, y, g, nl > 0.01 ? nx / nl : 0, nl > 0.01 ? ny / nl : -1);
      if (this.t - this.lastPop > 0.028) { this.lastPop = this.t; this.events.push({ t: this.t, kind: 'pop', midi: this.spec.sound.root + 12 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][Math.min(9, g)], strength: Math.min(1, 0.4 + dead.length * 0.1) }); }
    }
    if (this.strainT < 0 && this.fill() >= this.o.burstFill) this.startStrain();
    if (this.strainT >= 0 && this.boomT < 0 && this.t - this.strainT >= 0.6) this.boom();
  }

  private collidePairs() {
    const { X, Y, VX, VY, head, next, gw, cell, gx0, gy0 } = this;
    head.fill(-1);
    for (let i = 0; i < this.n; i++) {
      let gx = Math.floor((X[i] - gx0) / cell), gy = Math.floor((Y[i] - gy0) / cell);
      gx = gx < 0 ? 0 : gx >= gw ? gw - 1 : gx; gy = gy < 0 ? 0 : gy >= gw ? gw - 1 : gy;
      const c = gy * gw + gx; next[i] = head[c]; head[c] = i;
    }
    const d0 = this.r * 2, d02 = d0 * d0, e = this.o.gravity ? 0.15 : 0.95;
    for (let gy = 0; gy < gw; gy++) for (let gx = 0; gx < gw; gx++) {
      for (let i = head[gy * gw + gx]; i !== -1; i = next[i]) {
        for (let oy = 0; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          if (oy === 0 && ox < 0) continue;
          const nx = gx + ox, ny = gy + oy;
          if (nx < 0 || nx >= gw || ny >= gw) continue;
          for (let j = oy === 0 && ox === 0 ? next[i] : head[ny * gw + nx]; j !== -1; j = next[j]) {
            const dx = X[j] - X[i], dy = Y[j] - Y[i], dd = dx * dx + dy * dy;
            if (dd >= d02 || dd === 0) continue;
            const d = Math.sqrt(dd), ux = dx / d, uy = dy / d, ov = (d0 - d) * 0.5;
            X[i] -= ux * ov; Y[i] -= uy * ov; X[j] += ux * ov; Y[j] += uy * ov;
            const rv = (VX[i] - VX[j]) * ux + (VY[i] - VY[j]) * uy;
            if (rv > 0) { const imp = rv * (1 + e) * 0.5; VX[i] -= imp * ux; VY[i] -= imp * uy; VX[j] += imp * ux; VY[j] += imp * uy; }
          }
        }
      }
    }
  }

  startStrain() {
    if (this.strainT >= 0) return;
    this.strainT = this.t;
    this.emit('twist', 0.8);
  }

  boom() {
    this.boomT = this.t;
    this.countAtEnd = this.count;
    for (let i = 0; i < this.n; i++) {
      const dx = this.X[i] - CX, dy = this.Y[i] - AY, d = Math.hypot(dx, dy) || 1;
      const s = 500 + 1300 * (d / this.Rc) + this.rng.range(0, 500);
      this.VX[i] = (dx / d) * s + this.rng.range(-150, 150); this.VY[i] = (dy / d) * s + this.rng.range(-250, 100);
    }
    const k = 26;
    for (let i = 0; i < k; i++) {
      const a0 = (i / k) * TAU, a1 = ((i + 1) / k) * TAU, am = (a0 + a1) / 2;
      const s = this.rng.range(500, 1100);
      this.shards.push({ a0, a1, x: CX, y: AY, vx: Math.cos(am) * s, vy: Math.sin(am) * s - 200, rot: 0, vr: this.rng.range(-6, 6) });
    }
    this.emit('death', 1);
    this.emit('break', 1);
    this.finish(null, '', this.countAtEnd.toLocaleString('en-US'));
  }

  /** After the boom the sim is "finished" (base skips physics), so the debris flies here. */
  step(dt: number) {
    super.step(dt);
    if (this.boomT >= 0) {
      for (let i = 0; i < this.n; i++) { this.VY[i] += 900 * dt; this.X[i] += this.VX[i] * dt; this.Y[i] += this.VY[i] * dt; }
      for (const s of this.shards) { s.vy += 900 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.rot += s.vr * dt; }
    }
  }

  timeUp() {
    // nearly full at the planned length: it bursts now (base calls this every step until finished)
    if (this.strainT >= 0 || this.fill() >= this.o.burstFill * 0.5) { this.startStrain(); return; }
    // ran out of time well before overflowing: end on the count (no explosion; tune() makes this rare)
    this.countAtEnd = this.count;
    this.finish(null, 'TIME', this.countAtEnd.toLocaleString('en-US'));
  }

  outroSec() { return 1.8; } // after the explosion the balls fly off screen, then it ends (read once, before the run)
  scoreboard() { return []; }
  focus() { return { x: CX, y: AY }; }

  // ------------------------------------------------------------------ drawing (house style)
  draw(ctx: SKRSContext2D) {
    // background: same in every Crush Labs video
    ctx.fillStyle = HOUSE.bg; ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(CX, AY, 60, CX, AY, 900);
    g.addColorStop(0, HOUSE.bg2); g.addColorStop(1, HOUSE.bg);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    let sx = 0, sy = 0;
    if (this.strainT >= 0 && this.boomT < 0) { const k = (this.t - this.strainT) / 0.6; sx = Math.sin(this.t * 90) * 7 * k; sy = Math.cos(this.t * 77) * 7 * k; }
    ctx.save(); ctx.translate(sx, sy);
    if (this.boomT < 0) this.drawRing(ctx);
    // the machine goes with the ring: after the explosion only flying balls and ring pieces are left
    if (this.boomT < 0) this.drawMachine(ctx);
    this.drawBalls(ctx);
    this.drawFlashes(ctx);
    ctx.restore();
    if (this.boomT >= 0) this.drawShards(ctx);
    // particles (base burst())
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size / 2, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (this.boomT >= 0) { const k = (this.t - this.boomT) / 0.35; if (k < 1) { ctx.fillStyle = `rgba(255,255,255,${0.6 * (1 - k)})`; ctx.fillRect(0, 0, W, H); } }
    this.drawHook(ctx);
    this.drawHud(ctx);
    if (this.finished) this.drawEndCard(ctx);
    this.drawBrand(ctx);
  }

  accent() { return this.spec.brand?.secondary ?? this.spec.palette.accent ?? '#6bceff'; }

  drawRing(ctx: SKRSContext2D) {
    if (this.o.ringStyle === 'none') return;
    const strain = this.strainT >= 0 ? Math.min(1, (this.t - this.strainT) / 0.6) : 0;
    const col = strain > 0 ? mix(HOUSE.ring, '#ff3b3b', strain) : HOUSE.ring;
    ctx.save();
    ctx.shadowColor = strain > 0 ? '#ff3b3b' : this.accent(); ctx.shadowBlur = 26 + 30 * strain;
    ctx.strokeStyle = col; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(CX, AY, AR + 3, 0, TAU); ctx.stroke();
    ctx.restore();
    if (strain > 0.3) { // cracks
      ctx.strokeStyle = `rgba(255,255,255,${strain})`; ctx.lineWidth = 3;
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * TAU + 0.4;
        ctx.beginPath(); ctx.moveTo(CX + Math.cos(a) * (AR - 6), AY + Math.sin(a) * (AR - 6));
        ctx.lineTo(CX + Math.cos(a + 0.03) * (AR + 14), AY + Math.sin(a + 0.03) * (AR + 14)); ctx.stroke();
      }
    }
  }

  drawShards(ctx: SKRSContext2D) {
    if (this.o.ringStyle === 'none') return; // machine draws its own broken ring
    ctx.save(); ctx.strokeStyle = HOUSE.ring; ctx.lineWidth = 6; ctx.shadowColor = '#ff3b3b'; ctx.shadowBlur = 20;
    for (const s of this.shards) {
      const am = (s.a0 + s.a1) / 2;
      ctx.save(); ctx.translate(s.x + Math.cos(am) * AR, s.y + Math.sin(am) * AR); ctx.rotate(s.rot);
      ctx.beginPath(); ctx.arc(-Math.cos(am) * AR, -Math.sin(am) * AR, AR + 3, s.a0 + 0.02, s.a1 - 0.02); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  drawBalls(ctx: SKRSContext2D) {
    const r = this.r, n = this.n;
    // one path per colour (fast with thousands of balls)
    const gens = Math.min(this.colors.length, this.maxGen + 1);
    for (let g = 0; g < Math.max(gens, this.colors.length); g++) {
      let any = false;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        if (this.HERO[i] || this.GEN[i] % this.colors.length !== g) continue;
        ctx.moveTo(this.X[i] + r, this.Y[i]); ctx.arc(this.X[i], this.Y[i], r, 0, TAU); any = true;
      }
      if (any) { ctx.fillStyle = this.colors[g]; ctx.fill(); }
    }
    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.beginPath();
    for (let i = 0; i < n; i++) { const hx = this.X[i] - r * 0.33, hy = this.Y[i] - r * 0.33; ctx.moveTo(hx + r * 0.32, hy); ctx.arc(hx, hy, r * 0.32, 0, TAU); }
    ctx.fill();
    // hero ball: same ball, own colour, soft glow so it can be followed
    if (this.hero?.alive) for (let i = 0; i < n; i++) if (this.HERO[i]) {
      ctx.save(); ctx.shadowColor = this.hero.color; ctx.shadowBlur = 26;
      ctx.fillStyle = this.hero.color; ctx.beginPath(); ctx.arc(this.X[i], this.Y[i], r * 1.45, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(this.X[i] - r * 0.45, this.Y[i] - r * 0.45, r * 0.45, 0, TAU); ctx.fill();
    }
  }

  drawFlashes(ctx: SKRSContext2D) {
    ctx.lineWidth = 3;
    for (const f of this.flashes) {
      const k = (this.t - f.t) / 0.25;
      if (k < 0 || k > 1) continue;
      ctx.strokeStyle = hexA(f.c, 0.9 * (1 - k));
      ctx.beginPath(); ctx.arc(f.x, f.y, this.r * (1 + 2.2 * k), 0, TAU); ctx.stroke();
    }
  }

  /** No text above the arena (owner, Dec 7: keep it minimal). The hook is used for the title only. */
  drawHook(_ctx: SKRSContext2D) {}

  /** Under the arena: optional tagline, then the live counter. Same place and font in every format. */
  drawHud(ctx: SKRSContext2D) {
    ctx.save();
    let y = AY + AR + 110;
    if (this.tagline) {
      const words = this.hero ? this.tagline.replace(new RegExp(`(${escapeRe(this.hero.label)})`, 'i'), '*$1*') : this.tagline;
      drawWords(ctx, words.toUpperCase(), CX, y, 50, 940, this.hero?.color ?? this.accent(), 2);
      y += 120;
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = HOUSE.text; ctx.font = `900 ${this.tagline ? 64 : 84}px Inter`;
    ctx.fillText(this.count.toLocaleString('en-US'), CX, y + (this.tagline ? 0 : 10));
    ctx.fillStyle = HOUSE.dim; ctx.font = '900 26px Inter';
    ctx.fillText(this.o.counter === 'crushed' ? 'CRUSHED' : 'BALLS', CX, y + (this.tagline ? 38 : 50));
    ctx.restore();
  }

  /** No end card (owner, Dec 7): the explosion is the ending; the counter under the arena keeps the final count. */
  drawEndCard(_ctx: SKRSContext2D) {}
}

// ------------------------------------------------------------------ shared drawing helpers
/** Steel parts: every machine uses this one material, so all formats match. */
export function steelCap(ctx: SKRSContext2D, c: Cap, hot = 0) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = HOUSE.steelDark; ctx.lineWidth = c.rad * 2 + 4;
  ctx.beginPath(); ctx.moveTo(c.ax, c.ay); ctx.lineTo(c.bx, c.by); ctx.stroke();
  ctx.strokeStyle = hot > 0 ? mix(HOUSE.steel, '#ff5a5a', hot) : HOUSE.steel; ctx.lineWidth = c.rad * 2;
  ctx.beginPath(); ctx.moveTo(c.ax, c.ay); ctx.lineTo(c.bx, c.by); ctx.stroke();
  if (c.rad >= 7) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = Math.max(2, c.rad * 0.35);
    const dx = c.bx - c.ax, dy = c.by - c.ay, L = Math.hypot(dx, dy) || 1, ox = (-dy / L) * c.rad * 0.4, oy = (dx / L) * c.rad * 0.4;
    ctx.beginPath(); ctx.moveTo(c.ax + ox, c.ay + oy); ctx.lineTo(c.bx + ox, c.by + oy); ctx.stroke();
  }
}
/** A curved steel arm through points (same material as steelCap, drawn as one smooth stroke). */
export function steelPath(ctx: SKRSContext2D, pts: [number, number][], rad: number) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const path = () => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); };
  ctx.strokeStyle = HOUSE.steelDark; ctx.lineWidth = rad * 2 + 4; path(); ctx.stroke();
  ctx.strokeStyle = HOUSE.steel; ctx.lineWidth = rad * 2; path(); ctx.stroke();
}
export function rod(ctx: SKRSContext2D, ax: number, ay: number, bx: number, by: number) {
  ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(201,207,220,0.55)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
}
export function gear(ctx: SKRSContext2D, x: number, y: number, r: number, teeth: number, rot: number, hot = 0, fill = HOUSE.steel) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.fillStyle = hot > 0 ? mix(fill, '#ff5a5a', hot) : fill;
  ctx.beginPath();
  const tooth = Math.min(14, Math.max(5, r * 0.16));
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = (i / (teeth * 2)) * TAU, a1 = ((i + 1) / (teeth * 2)) * TAU, rr = i % 2 ? r - tooth : r;
    ctx.arc(0, 0, rr, a0, a1);
  }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = HOUSE.steelDark; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = HOUSE.steelDark; ctx.beginPath(); ctx.arc(0, 0, Math.max(4, r * 0.28), 0, TAU); ctx.fill();
  ctx.fillStyle = HOUSE.bg; ctx.beginPath(); ctx.arc(0, 0, Math.max(2, r * 0.12), 0, TAU); ctx.fill();
  ctx.restore();
}
export function mix(a: string, b: string, k: number) {
  const p = (h: string) => { const n = parseInt(h.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const A = p(a), B = p(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`;
}
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Centered words in the house font; *marked* words use the highlight colour. */
export function drawWords(ctx: SKRSContext2D, text: string, cx: number, y: number, size: number, maxW: number, hi: string, maxLines: number) {
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  let on = false;
  const words = text.split(/\s+/).filter(Boolean).map((w) => {
    if (w.startsWith('*')) on = true;
    const h = on;
    if (/\*[!?.,:;]*$/.test(w)) on = false;
    return { text: w.replace(/\*/g, ''), hi: h };
  });
  let s = size, lines: (typeof words)[] = [];
  for (; s >= size * 0.6; s -= 4) {
    ctx.font = `900 ${s}px Inter`;
    lines = [[]];
    for (const w of words) {
      const cur = lines[lines.length - 1];
      if (ctx.measureText([...cur, w].map((x) => x.text).join(' ')).width > maxW && cur.length) lines.push([w]); else cur.push(w);
    }
    if (lines.length <= maxLines) break;
  }
  lines = lines.slice(0, maxLines);
  let yy = y - ((lines.length - 1) * s * 1.1) / 2;
  for (const line of lines) {
    const total = ctx.measureText(line.map((x) => x.text).join(' ')).width;
    let x = cx - total / 2;
    for (const w of line) {
      ctx.fillStyle = w.hi ? hi : HOUSE.text;
      ctx.fillText(w.text, x, yy);
      x += ctx.measureText(w.text + ' ').width;
    }
    yy += s * 1.1;
  }
}
