import type { SKRSContext2D } from '@napi-rs/canvas';
import { CX } from './sims.js';
import { AR, AY, CrushSim, gear, HOUSE, mix, rod, steelCap, steelPath, TAU, type Cap } from './crush-core.js';
import type { SimSpec } from './types.js';

/**
 * Crush Labs machines. Each one is only kinematics (where its steel parts are at time t) plus a little
 * decoration; the crushing, multiplying, counting, look and explosion all come from crush-core.ts.
 * To add a crusher: subclass CrushSim, set this.caps in update(), register it in CRUSH_ENGINES and add a
 * FormatDef in formats/index.ts (family 'crush-sim').
 */
const ease = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const easeIn = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k);
const num = (v: unknown, lo: number, hi: number, d: number) => { const x = Number(v); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };
const cu = (spec: SimSpec) => (spec.custom ?? {}) as Record<string, unknown>;
type Tuned = { seed: number; pace: number };

// ---------------------------------------------------------------- 1. Cog crusher (ref: "Every Crushed Ball Makes the Cog Bigger")
/** A cog rolls around inside a ring gear; balls wedged between cog and ring are crushed; every crush grows the cog until it fills the ring. */
export class CogCrusher extends CrushSim {
  static RIM = 18; // ring-gear tooth depth: balls live inside the tooth tips
  psi = -Math.PI / 2; rc: number; rc0: number; growth: number; spin = 0; fitDone = false;
  constructor(spec: SimSpec, tuned?: Tuned) {
    super(spec, { gravity: true, mult: 2, speed: 0, counter: 'crushed', burstFill: 0.86, arenaR: AR - CogCrusher.RIM, ringStyle: 'none' }, tuned);
    this.rc0 = 58; this.rc = this.rc0;
    const target = num(cu(spec).target, 600, 3000, 1500);
    this.growth = (this.Rc - 6 - this.rc0) / target;
    this.update(0);
  }
  extraFill() { return (this.rc * this.rc) / (this.Rc * this.Rc); }
  update(_t: number, dt = 0) {
    const want = Math.min(this.Rc - 4, this.rc0 + this.growth * this.crushed);
    this.rc += (want - this.rc) * Math.min(1, 8 * dt);
    const orbit = Math.max(1, this.Rc - this.rc);
    const w = Math.min(3.4, (820 * this.pace) / orbit);
    this.psi += w * dt;
    this.spin = -this.psi * (orbit / this.rc);
    const x = CX + Math.cos(this.psi) * orbit, y = AY + Math.sin(this.psi) * orbit;
    this.caps = [{ ax: x, ay: y, bx: x, by: y, rad: this.rc - 6, body: 1 }];
    if (!this.fitDone && this.rc >= this.Rc - 8 && this.strainT < 0) {
      // perfect fit: whatever is left has nowhere to go
      this.fitDone = true;
      for (let i = this.n - 1; i >= 0; i--) { this.flashes.push({ x: this.X[i], y: this.Y[i], t: this.t, c: this.colors[this.GEN[i] % this.colors.length] }); this.remove(i); this.crushed++; }
      this.flashes.splice(0, Math.max(0, this.flashes.length - 160));
      this.startStrain();
    }
  }
  drawMachine(ctx: SKRSContext2D) {
    const strain = this.strainT >= 0 ? Math.min(1, (this.t - this.strainT) / 0.6) : 0;
    if (this.boomT < 0) ringGear(ctx, CX, AY, AR, CogCrusher.RIM, 64, strain, this.accent());
    const c = this.caps[0];
    gear(ctx, c.ax, c.ay, this.rc, Math.max(8, Math.round(this.rc / 11)), this.spin, 0);
  }
  drawShards(ctx: SKRSContext2D) {
    ctx.save(); ctx.strokeStyle = HOUSE.steel; ctx.lineWidth = 30; ctx.lineCap = 'butt';
    for (const s of this.shards) {
      const am = (s.a0 + s.a1) / 2;
      ctx.save(); ctx.translate(s.x + Math.cos(am) * AR, s.y + Math.sin(am) * AR); ctx.rotate(s.rot);
      ctx.beginPath(); ctx.arc(-Math.cos(am) * AR, -Math.sin(am) * AR, AR + 12, s.a0 + 0.02, s.a1 - 0.02); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
}

function ringGear(ctx: SKRSContext2D, x: number, y: number, R: number, depth: number, teeth: number, hot: number, glow: string) {
  ctx.save();
  ctx.shadowColor = hot > 0 ? '#ff3b3b' : glow; ctx.shadowBlur = 24 + 30 * hot;
  ctx.fillStyle = hot > 0 ? mix(HOUSE.steel, '#ff5a5a', hot) : HOUSE.steel;
  ctx.beginPath();
  ctx.arc(x, y, R + 30, 0, TAU, false);
  // inner toothed edge, wound the other way (hole)
  for (let i = teeth * 2; i >= 0; i--) {
    const a = (i / (teeth * 2)) * TAU, rr = i % 2 ? R - depth : R;
    if (i === teeth * 2) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fill('evenodd');
  ctx.restore();
  ctx.strokeStyle = HOUSE.steelDark; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, R + 30, 0, TAU); ctx.stroke();
}

// ---------------------------------------------------------------- 2. Iris crusher (ref: "6 Gears Crushing 2,150 Balls")
/** Bars on pivots around the ring close like a camera iris; everything inside is crushed; the next generation blooms from the centre. */
export class IrisCrusher extends CrushSim {
  arms: number; rho = 0; rhoOpen: number; rhoClosed: number; period: number; phase = 0;
  queue: number[] = []; slot = 0; openArea: number;
  constructor(spec: SimSpec, tuned?: Tuned) {
    super(spec, { gravity: true, mult: 3, speed: 0, counter: 'balls', burstFill: 0.6 }, tuned);
    this.arms = Math.round(num(cu(spec).arms, 4, 8, 6));
    this.rhoOpen = AR * Math.cos(Math.PI / this.arms) - 2;
    this.rhoClosed = this.r * 0.45;
    this.period = 3.3 / this.pace;
    this.openArea = this.arms * this.rhoOpen * this.rhoOpen * Math.tan(Math.PI / this.arms);
    // start inside the iris
    for (let i = 0; i < this.n; i++) { this.X[i] = CX + (i - (this.n - 1) / 2) * 30; this.Y[i] = AY - 120; }
    this.update(0);
  }
  get count() { return this.n + this.queue.length; }
  fill() { return ((this.n + this.queue.length) * Math.PI * this.r * this.r) / this.openArea; }
  /** 0 = open hold, 1 = closing, 2 = closed, 3 = opening */
  rhoAt(t: number) {
    const lead = 0.8;
    if (t < lead) { this.phase = 0; return this.rhoOpen; }
    const P = this.period, k = ((t - lead) % P) / P;
    const hold = 0.28, close = 0.62, shut = 0.7;
    if (k < hold) { this.phase = 0; return this.rhoOpen; }
    if (k < close) { this.phase = 1; return this.rhoOpen + (this.rhoClosed - this.rhoOpen) * easeIn((k - hold) / (close - hold)); }
    if (k < shut) { this.phase = 2; return this.rhoClosed; }
    this.phase = 3; return this.rhoClosed + (this.rhoOpen - this.rhoClosed) * ease((k - shut) / (1 - shut));
  }
  crushOn() { return this.phase === 1 || this.phase === 2; }
  spawn(_x: number, _y: number, gen: number) { for (let k = 0; k < this.mult; k++) this.queue.push(gen + 1); }
  update(t: number) {
    const prev = this.phase;
    this.rho = this.rhoAt(t);
    if (prev === 2 && this.phase === 3) { this.slot = 0; this.emit('thunk', 0.9); }
    const n = this.arms, caps: Cap[] = [];
    const lines: { nx: number; ny: number; px: number; py: number }[] = [];
    for (let k = 0; k < n; k++) {
      const a = -Math.PI / 2 + (k / n) * TAU;
      const px = CX + Math.cos(a) * AR, py = AY + Math.sin(a) * AR;
      const b = a - Math.acos(Math.min(1, this.rho / AR));
      lines.push({ nx: Math.cos(b), ny: Math.sin(b), px, py });
    }
    for (let k = 0; k < n; k++) {
      const L = lines[k];
      const tx = CX + L.nx * this.rho - L.px, ty = AY + L.ny * this.rho - L.py, tl = Math.hypot(tx, ty) || 1;
      const dx = tx / tl, dy = ty / tl;
      // reach past the farther corner of the polygon on this line
      let reach = tl;
      for (const j of [(k + 1) % n, (k + n - 1) % n]) {
        const M = lines[j];
        const den = dx * M.nx + dy * M.ny;
        if (Math.abs(den) < 1e-6) continue;
        const s = (this.rho - ((L.px - CX) * M.nx + (L.py - AY) * M.ny)) / den;
        if (s > reach) reach = s;
      }
      caps.push({ ax: L.px, ay: L.py, bx: L.px + dx * (reach + 26), by: L.py + dy * (reach + 26), rad: 9, body: k + 1, nx: -L.nx, ny: -L.ny });
    }
    this.caps = caps;
    // bloom: the crushed generation comes out of the centre as the iris opens
    if (this.phase === 3 || this.phase === 0) {
      const room = this.rho - this.r * 1.6;
      let made = 0;
      while (this.queue.length && made < 400) {
        const rr = this.r * 2.1 * Math.sqrt(this.slot + 0.5);
        if (rr > room) break;
        const a = this.slot * 2.39996323;
        const g = this.queue.shift()!;
        this.add(CX + Math.cos(a) * rr, AY + Math.sin(a) * rr, Math.cos(a) * 80, Math.sin(a) * 80, g);
        this.slot++; made++;
      }
      // the bloom sparkles: rising pops while the new generation pours out
      if (made && this.t - this.lastPop > 0.045) { this.lastPop = this.t; this.events.push({ t: this.t, kind: 'pop', midi: this.spec.sound.root + 12 + [0, 2, 4, 7, 9, 12, 14][Math.min(6, Math.floor(this.slot / 40))], strength: 0.4 }); }
    }
  }
  boom() {
    // the generation that didn't fit sprays out too
    for (const g of this.queue.splice(0, 1200)) { const a = this.rng.range(0, TAU), d = this.rng.range(0, 60); this.add(CX + Math.cos(a) * d, AY + Math.sin(a) * d, 0, 0, g); }
    super.boom();
  }
  drawMachine(ctx: SKRSContext2D) {
    const hot = this.phase === 1 || this.phase === 2 ? 1 : 0;
    if (this.queue.length && this.boomT < 0) {
      const k = Math.min(1, this.queue.length / 300);
      const c = this.colors[this.queue[0] % this.colors.length];
      const g = ctx.createRadialGradient(CX, AY, 4, CX, AY, 60 + 90 * k);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, c); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(CX, AY, 60 + 90 * k, 0, TAU); ctx.fill();
    }
    if (this.boomT >= 0) return;
    for (const c of this.caps) steelCap(ctx, c, hot * 0.5);
    for (const c of this.caps) gear(ctx, c.ax, c.ay, 17, 8, this.rho / 40, hot);
  }
}

// ---------------------------------------------------------------- 3. Scoop crusher (ref: TikTok "The Scoop Ball Crusher")
/** Curved scoop arms spin around a centre gear; a ball they catch is flung out along the curve into the wedge between the arm tip and the rim and crushed there; balls touching the gear are ground up. */
export class ScoopCrusher extends CrushSim {
  G = 40; arms: number; seg = 12; rot = 0; paths: [number, number][][] = [];
  constructor(spec: SimSpec, tuned?: Tuned) {
    super(spec, { gravity: false, mult: 4, speed: 300, counter: 'balls', burstFill: 0.55, paces: [0.35, 0.5, 0.7, 0.9, 1.2] }, tuned);
    this.arms = Math.round(num(cu(spec).arms, 2, 4, 2));
    for (let i = 0; i < this.n; i++) { this.X[i] = CX + (i - (this.n - 1) / 2) * 40 - 200; this.Y[i] = AY - 200; }
    this.update(0);
  }
  update(t: number) {
    const w = 1.5 * this.pace;
    this.rot = w * t;
    const caps: Cap[] = [{ ax: CX, ay: AY, bx: CX, by: AY, rad: this.G, body: 1, grind: true }];
    this.paths = [];
    const r0 = this.G + 12, len = AR - 20 - r0, bend = -1.1;
    for (let k = 0; k < this.arms; k++) {
      const phi = this.rot + (k / this.arms) * TAU;
      const pts: [number, number][] = [];
      for (let s = 0; s <= this.seg; s++) {
        const f = s / this.seg, rr = r0 + len * f, a = phi + bend * f * f; // tip trails: a ball on the face is flung out into the tip-rim wedge
        pts.push([CX + Math.cos(a) * rr, AY + Math.sin(a) * rr]);
        if (s > 0) caps.push({ ax: pts[s - 1][0], ay: pts[s - 1][1], bx: pts[s][0], by: pts[s][1], rad: 8, body: 2 + k });
      }
      this.paths.push(pts);
    }
    this.caps = caps;
  }
  spawn(x: number, y: number, gen: number) {
    const a0 = Math.atan2(y - AY, x - CX);
    for (let k = 0; k < this.mult; k++) {
      const a = a0 + (k - (this.mult - 1) / 2) * 0.5, d = this.G + this.r + 6;
      this.add(CX + Math.cos(a) * d, AY + Math.sin(a) * d, Math.cos(a) * this.o.speed, Math.sin(a) * this.o.speed, gen + 1);
    }
  }
  drawMachine(ctx: SKRSContext2D) {
    for (const p of this.paths) steelPath(ctx, p, 8);
    gear(ctx, CX, AY, this.G + 8, 12, this.rot * 3);
  }
}

// ---------------------------------------------------------------- 4. Hydraulic press (ref: TikTok part 2)
/** Two plates slide in from opposite sides, then press together; whatever is caught between them is crushed. */
export class PressCrusher extends CrushSim {
  period: number; top = { x: 0, y: 0 }; bot = { x: 0, y: 0 }; pressing = false;
  constructor(spec: SimSpec, tuned?: Tuned) {
    super(spec, { gravity: false, mult: 3, speed: 360, counter: 'balls', burstFill: 0.6 }, tuned);
    this.period = 2.3 / this.pace;
    this.update(0);
  }
  crushOn() { return this.pressing; }
  update(t: number) {
    const R = 17, gapOpen = 400, gapShut = this.r * 0.5, inner = 310;
    const k = ((t + this.period * 0.15) % this.period) / this.period;
    let slide: number, gap: number;
    if (k < 0.22) { slide = ease(k / 0.22); gap = gapOpen; }
    else if (k < 0.42) { slide = 1; gap = gapOpen + (gapShut - gapOpen) * easeIn((k - 0.22) / 0.2); }
    else if (k < 0.48) { slide = 1; gap = gapShut; }
    else if (k < 0.62) { slide = 1; gap = gapShut + (gapOpen - gapShut) * ease((k - 0.48) / 0.14); }
    else if (k < 0.82) { slide = 1 - ease((k - 0.62) / 0.2); gap = gapOpen; }
    else { slide = 0; gap = gapOpen; }
    const wasPressing = this.pressing;
    this.pressing = k >= 0.22 && k < 0.5;
    if (wasPressing && k >= 0.42 && !(this as any)._hit) { (this as any)._hit = true; this.emit('thunk', 1); }
    if (k < 0.2) (this as any)._hit = false;
    const out = AR + 60;
    const tipTop = CX + out - (out + inner) * slide; // top plate comes from the right
    const tipBot = CX - out + (out + inner) * slide; // bottom plate from the left
    const yT = AY - gap / 2 - R, yB = AY + gap / 2 + R;
    this.top = { x: tipTop, y: yT }; this.bot = { x: tipBot, y: yB };
    this.caps = [
      { ax: tipTop, ay: yT, bx: tipTop + 620, by: yT, rad: R, body: 1 },
      { ax: tipBot - 620, ay: yB, bx: tipBot, by: yB, rad: R, body: 2 },
    ];
  }
  drawMachine(ctx: SKRSContext2D) {
    rod(ctx, this.top.x + 620, this.top.y, 1080, this.top.y);
    rod(ctx, 0, this.bot.y, this.bot.x - 620, this.bot.y);
    for (const c of this.caps) steelCap(ctx, c, this.pressing ? 0.35 : 0);
  }
}

// ---------------------------------------------------------------- 5. Beat blocks (ref: "One ball. Turn the sound on.")
/** Heavy blocks on thin spokes drift around the ring; on every beat two neighbours slam shut. The slams are the beat. */
export class BlockSmash extends CrushSim {
  k: number; beat: number; base = 0; rIn: number; rOut: number; rad = 50; slamA: number[] = [];
  constructor(spec: SimSpec, tuned?: Tuned) {
    super(spec, { gravity: false, mult: 2, speed: 300, counter: 'balls', burstFill: 0.62 }, tuned);
    this.k = Math.round(num(cu(spec).blocks, 2, 4, 3));
    const bpm = num(cu(spec).bpm, 90, 150, 120);
    this.beat = 60 / bpm / this.pace; // one slam per beat
    this.rIn = AR * 0.4; this.rOut = this.Rc - this.rad - 1;
    for (let i = 0; i < this.n; i++) { this.X[i] = CX + 120; this.Y[i] = AY - 60; }
    this.update(0);
  }
  update(t: number) {
    const n = this.k, rm = (this.rIn + this.rOut) / 2;
    const half = this.rad / rm, gap = TAU / n - 2 * half;
    const dmax = gap / 2 - (this.r * 0.25) / rm;
    this.base = 0.35 * t * this.pace;
    const b = Math.floor(t / this.beat), f = (t % this.beat) / this.beat;
    const pair = b % n;
    let d = 0;
    if (t > 0.6) { if (f < 0.3) d = easeIn(f / 0.3); else if (f < 0.4) d = 1; else if (f < 0.85) d = 1 - ease((f - 0.4) / 0.45); }
    if (t > 0.6 && f >= 0.3 && (this as any)._b !== b) { (this as any)._b = b; this.emit('thunk', 1); }
    const caps: Cap[] = [];
    for (let i = 0; i < n; i++) {
      let a = this.base + (i / n) * TAU - Math.PI / 2;
      if (i === pair) a += dmax * d;
      if (i === (pair + 1) % n) a -= dmax * d;
      caps.push({ ax: CX + Math.cos(a) * this.rIn, ay: AY + Math.sin(a) * this.rIn, bx: CX + Math.cos(a) * this.rOut, by: AY + Math.sin(a) * this.rOut, rad: this.rad, body: i + 1 });
    }
    this.slamA = [d];
    this.caps = caps;
  }
  crushOn() { return (this.slamA[0] ?? 0) > 0.6; }
  drawMachine(ctx: SKRSContext2D) {
    for (const c of this.caps) rod(ctx, CX, AY, c.ax, c.ay);
    ctx.fillStyle = HOUSE.steel; ctx.beginPath(); ctx.arc(CX, AY, 13, 0, TAU); ctx.fill();
    ctx.fillStyle = HOUSE.bg; ctx.beginPath(); ctx.arc(CX, AY, 6, 0, TAU); ctx.fill();
    for (const c of this.caps) steelCap(ctx, c);
  }
}

// ---------------------------------------------------------------- 6. Bracket pistons (ref: satisfyinglaboratory "Satisfying ball crusher")
/** Two bracket-shaped pistons ride around the ring facing each other and slam into a closed box in the middle. */
export class BracketCrusher extends CrushSim {
  period: number; ang = 0; d = 0; hot = 0;
  constructor(spec: SimSpec, tuned?: Tuned) {
    super(spec, { gravity: false, mult: 5, speed: 340, counter: 'balls', burstFill: 0.55, paces: [0.6, 0.75, 0.9, 1.05, 1.2] }, tuned);
    this.period = 2.4 / this.pace;
    this.update(0);
  }
  crushOn() { return this.hot > 0.5; }
  update(t: number) {
    const R = 11, P = 200, B1 = 300, B2 = B1 + 4 * R + 6, dFar = AR * 0.62, dMin = R + this.r * 0.3;
    this.ang = 0.55 * this.pace * t;
    const k = (t % this.period) / this.period;
    let d = dFar; this.hot = 0;
    if (k > 0.35 && k < 0.6) { d = dFar + (dMin - dFar) * easeIn((k - 0.35) / 0.25); this.hot = d < P + 20 ? 1 : 0; }
    else if (k >= 0.6 && k < 0.66) { d = dMin; this.hot = 1; }
    else if (k >= 0.66 && k < 0.9) d = dMin + (dFar - dMin) * ease((k - 0.66) / 0.24);
    if (k >= 0.6 && (this as any)._s !== Math.floor(t / this.period)) { (this as any)._s = Math.floor(t / this.period); this.emit('thunk', 1); }
    this.d = d;
    const ux = Math.cos(this.ang), uy = Math.sin(this.ang), vx = -uy, vy = ux;
    const bracket = (sign: 1 | -1, Bw: number, body: number): Cap[] => {
      const bx = CX + ux * d * sign, by = AY + uy * d * sign; // back centre
      const h = Bw / 2, tipx = -ux * sign * P, tipy = -uy * sign * P;
      const e1x = bx + vx * h, e1y = by + vy * h, e2x = bx - vx * h, e2y = by - vy * h;
      return [
        { ax: e1x, ay: e1y, bx: e2x, by: e2y, rad: R, body },
        { ax: e1x, ay: e1y, bx: e1x + tipx, by: e1y + tipy, rad: R, body },
        { ax: e2x, ay: e2y, bx: e2x + tipx, by: e2y + tipy, rad: R, body },
      ];
    };
    this.caps = [...bracket(1, B1, 1), ...bracket(-1, B2, 2)];
  }
  drawMachine(ctx: SKRSContext2D) {
    const ux = Math.cos(this.ang), uy = Math.sin(this.ang);
    for (const s of [1, -1]) {
      const bx = CX + ux * this.d * s, by = AY + uy * this.d * s, ex = CX + ux * (AR + 26) * s, ey = AY + uy * (AR + 26) * s;
      rod(ctx, bx, by, ex, ey);
      ctx.fillStyle = HOUSE.steel; ctx.beginPath(); ctx.arc(ex, ey, 10, 0, TAU); ctx.fill();
    }
    for (const c of this.caps) steelCap(ctx, c, this.hot * 0.4);
  }
}

// ---------------------------------------------------------------- 7. Hook trap (ref: "This green ball is Messi Prime")
/** Two L-shaped bars slowly turn; every few seconds they slide together into a closed box, then the box squeezes shut. */
export class HookTrap extends CrushSim {
  period: number; ang = 0; hot = 0;
  constructor(spec: SimSpec, tuned?: Tuned) {
    super(spec, { gravity: false, mult: 6, speed: 300, counter: 'balls', burstFill: 0.55, paces: [0.6, 0.75, 0.9, 1.05, 1.2] }, tuned);
    this.period = 3.0 / this.pace;
    this.update(0);
  }
  crushOn() { return this.hot > 0.5; }
  update(t: number) {
    const R = 9, Lb = 380, dFar = 250, dBox = 125, w0 = 300, wMin = 2 * R + this.r * 0.5;
    this.ang = 0.4 * this.pace * t + 0.3;
    const k = (t % this.period) / this.period;
    let d = dFar, w = w0; this.hot = 0;
    if (k < 0.28) d = dFar + (dBox - dFar) * ease(k / 0.28);
    else if (k < 0.52) { d = dBox; w = w0 + (wMin - w0) * easeIn((k - 0.28) / 0.24); this.hot = 1; }
    else if (k < 0.58) { d = dBox; w = wMin; this.hot = 1; }
    else if (k < 0.72) { d = dBox; w = wMin + (w0 - wMin) * ease((k - 0.58) / 0.14); }
    else if (k < 0.92) d = dBox + (dFar - dBox) * ease((k - 0.72) / 0.2);
    const cyc = Math.floor(t / this.period);
    if (k >= 0.52 && (this as any)._s !== cyc) { (this as any)._s = cyc; this.emit('thunk', 1); }
    const ux = Math.cos(this.ang), uy = Math.sin(this.ang), vx = -uy, vy = ux;
    const hk = 2 * dBox - 2 * R - 2; // a hook just reaches the other bar when the box is closed
    const P = (u: number, v: number) => [CX + ux * u + vx * v, AY + uy * u + vy * v] as const;
    // bar A on +v, hook at its left end pointing to -v; bar B on -v, hook at its right end pointing to +v
    const [a1x, a1y] = P(-w / 2, d), [a2x, a2y] = P(-w / 2 + Lb, d), [ahx, ahy] = P(-w / 2, d - hk);
    const [b1x, b1y] = P(w / 2, -d), [b2x, b2y] = P(w / 2 - Lb, -d), [bhx, bhy] = P(w / 2, -d + hk);
    this.caps = [
      { ax: a1x, ay: a1y, bx: a2x, by: a2y, rad: R, body: 1 }, { ax: a1x, ay: a1y, bx: ahx, by: ahy, rad: R, body: 1 },
      { ax: b1x, ay: b1y, bx: b2x, by: b2y, rad: R, body: 2 }, { ax: b1x, ay: b1y, bx: bhx, by: bhy, rad: R, body: 2 },
    ];
  }
  drawMachine(ctx: SKRSContext2D) {
    for (const c of this.caps) steelCap(ctx, c, this.hot * 0.4);
  }
}

export const CRUSH_ENGINES: Record<string, new (spec: SimSpec, tuned?: Tuned) => CrushSim> = {
  cog_crusher: CogCrusher,
  iris_crusher: IrisCrusher,
  scoop_crusher: ScoopCrusher,
  hydraulic_press: PressCrusher,
  beat_blocks: BlockSmash,
  bracket_pistons: BracketCrusher,
  hook_trap: HookTrap,
};

/** Builds a crusher for a spec, tuned (seed + pace) so it overflows near the planned length. */
export function makeCrush(spec: SimSpec): CrushSim {
  const E = CRUSH_ENGINES[spec.template];
  if (!E) throw new Error(`Unknown crusher ${spec.template}`);
  CrushSim.tune(spec, (t) => new E(spec, t));
  return new E(spec);
}
