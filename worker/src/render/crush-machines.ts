import type { SKRSContext2D } from '@napi-rs/canvas';
import { CX } from './sims.js';
import { AR, AY, CrushSim, gear, HOUSE, mix, MODE_OF, rod, segDist, steelCap, steelPath, STRAIN, TAU, type Cap, type Contact, type CrushOpts } from './crush-core.js';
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
const TEETH = 64, DEPTH = 18, TR = 7; // ring gear: 64 inner teeth, 18 px deep; tooth capsule radius
const RP = AR - DEPTH / 2; // ring pitch radius
const PITCH_A = TAU / TEETH;
/**
 * A cog rolls around inside a ring gear. Both have real teeth: balls settle into the divots between the ring's
 * teeth, and a ball is crushed when a cog tooth meshes into its divot (or pins it on a ring tooth). Every crush
 * grows the cog by whole teeth (so it always meshes), up to half the ring's size (owner, Dec 7). New balls appear
 * in the middle of the free space and fly off in random directions. It explodes when the ring is packed full.
 */
export class CogCrusher extends CrushSim {
  static NC_MAX = Math.floor(((AR * 0.5 - DEPTH / 2) * TEETH) / RP); // half the ring, at most
  psi = -Math.PI / 2; dpsi = 0; nc = 9; rc = 0; rcShow = 0; theta = 0; omega = 0; phaseRef = 0; growth: number;
  cx = CX; cy = AY; vcx = 0; vcy = 0; fitDone = false;
  constructor(spec: SimSpec, tuned?: Tuned, opts?: Partial<CrushOpts>) {
    super(spec, { gravity: true, mult: 2, speed: 0, counter: 'crushed', burstFill: 0.7, ringStyle: 'none', pressure: false, gravityPx: 700, ...opts }, tuned);
    const target = num(cu(spec).target, 600, 3000, 1500);
    this.growth = (CogCrusher.NC_MAX - 9) / target; // teeth gained per crush (reaches its max size after `target` crushes)
    this.phaseRef = this.gapNear(this.psi);
    this.update(0);
  }
  /** cog size from its tooth count: pitch matches the ring, so the teeth always mesh */
  rcOf(nc: number) { return (RP * nc) / TEETH + DEPTH / 2; }
  gapNear(a: number) { return (Math.round(a / PITCH_A - 0.5) + 0.5) * PITCH_A; }
  freeFraction() { return Math.max(0.05, 1 - (this.rcShow / AR) ** 2); }
  update(_t: number, dt = 0) {
    const want = Math.min(CogCrusher.NC_MAX, 9 + Math.floor(this.growth * this.crushed));
    if (want !== this.nc) { this.nc = want; this.phaseRef = this.gapNear(this.psi); }
    this.rc = this.rcOf(this.nc);
    this.rcShow = this.rcShow ? this.rcShow + (this.rc - this.rcShow) * Math.min(1, 10 * dt) : this.rc;
    const rc = this.rcShow, orbit = Math.max(1, AR - rc), rp = rc - DEPTH / 2;
    const w = Math.min(4.6, (1150 * this.pace) / orbit);
    this.psi += w * dt;
    const nx = CX + Math.cos(this.psi) * orbit, ny = AY + Math.sin(this.psi) * orbit;
    if (dt > 0) { this.vcx = (nx - this.cx) / dt; this.vcy = (ny - this.cy) / dt; }
    this.cx = nx; this.cy = ny;
    // rolling without slipping on the pitch circles; a cog tooth points at every ring gap it passes
    const k = 1 - RP / rp;
    this.theta = this.phaseRef + (this.psi - this.phaseRef) * k;
    this.omega = k * w;
    this.caps = []; // teeth are looked up by angle in collideExtra (far cheaper than 100+ capsules)
  }
  blocked(x: number, y: number) {
    const r = this.r * 0.9, dc = Math.hypot(x - this.cx, y - this.cy);
    if (dc < this.rcShow - DEPTH + r) return true;
    if (dc < this.rcShow + r) { // between the cog's teeth there is room; on a tooth there isn't
      const step = TAU / this.nc, j = Math.round((Math.atan2(y - this.cy, x - this.cx) - this.theta) / step), a = this.theta + j * step;
      if (segDist(x, y, { ax: this.cx + Math.cos(a) * (this.rcShow - DEPTH), ay: this.cy + Math.sin(a) * (this.rcShow - DEPTH), bx: this.cx + Math.cos(a) * (this.rcShow - TR), by: this.cy + Math.sin(a) * (this.rcShow - TR) }) < TR + r) return true;
    }
    const d = Math.hypot(x - CX, y - AY);
    if (d > AR - DEPTH - r) { const a = Math.round(Math.atan2(y - AY, x - CX) / PITCH_A) * PITCH_A; if (segDist(x, y, { ax: CX + Math.cos(a) * (AR - DEPTH + TR), ay: AY + Math.sin(a) * (AR - DEPTH + TR), bx: CX + Math.cos(a) * AR, by: AY + Math.sin(a) * AR }) < TR + r) return true; }
    return false;
  }
  private velAt(x: number, y: number) { return [this.vcx - this.omega * (y - this.cy), this.vcy + this.omega * (x - this.cx)] as const; }
  collideExtra(i: number, contacts: Contact[]) {
    const x = this.X[i], y = this.Y[i], r = this.r;
    // ring teeth (static, part of the ring: body -1 like the wall)
    const d = Math.hypot(x - CX, y - AY);
    if (d > AR - DEPTH - r - 2) {
      const k0 = Math.round(Math.atan2(y - AY, x - CX) / PITCH_A);
      for (let k = k0 - 1; k <= k0 + 1; k++) {
        const a = k * PITCH_A, ca = Math.cos(a), sa = Math.sin(a);
        this.hit(i, { ax: CX + ca * (AR - DEPTH + TR), ay: AY + sa * (AR - DEPTH + TR), bx: CX + ca * (AR + 6), by: AY + sa * (AR + 6), rad: TR, body: -1 }, 0, 0, 0, 0, contacts);
      }
    }
    // the cog: root disc + teeth (body 1)
    const rc = this.rcShow, rr = rc - DEPTH;
    const dx = x - this.cx, dy = y - this.cy, dc = Math.hypot(dx, dy);
    if (dc > rc + r + 1) return;
    const ux = dc > 1e-6 ? dx / dc : 1, uy = dc > 1e-6 ? dy / dc : 0;
    const [pvx, pvy] = this.velAt(this.cx + ux * rr, this.cy + uy * rr);
    this.hit(i, { ax: this.cx, ay: this.cy, bx: this.cx, by: this.cy, rad: rr, body: 1 }, pvx, pvy, pvx, pvy, contacts);
    const step = TAU / this.nc, j0 = Math.round((Math.atan2(dy, dx) - this.theta) / step);
    for (let j = j0 - 1; j <= j0 + 1; j++) {
      const a = this.theta + j * step, ca = Math.cos(a), sa = Math.sin(a);
      const ax = this.cx + ca * (rr - 2), ay = this.cy + sa * (rr - 2), bx = this.cx + ca * (rc - TR), by = this.cy + sa * (rc - TR);
      const [vax, vay] = this.velAt(ax, ay), [vbx, vby] = this.velAt(bx, by);
      this.hit(i, { ax, ay, bx, by, rad: TR, body: 1 }, vax, vay, vbx, vby, contacts);
    }
  }
  /** New balls come out of the middle: each takes the free spot nearest the centre. */
  spawn(_x: number, _y: number, gen: number) {
    for (let k = 0; k < this.mult; k++) {
      // the free spot nearest the centre; once there is none the pile is packed to the top, and new balls
      // squeeze in at the centre until it overflows
      const p = this.roomNearCentre() ?? [CX + this.rng.range(-this.r, this.r), AY + this.rng.range(-this.r, this.r)];
      this.addRandom(p[0], p[1], gen + 1);
    }
  }
  drawMachine(ctx: SKRSContext2D) {
    const strain = this.strainT >= 0 ? Math.min(1, (this.t - this.strainT) / STRAIN) : 0;
    ringGear(ctx, Math.max(strain, this.bulge), this.accent()); // reddens under the pressure
    // cog: root disc, teeth, hub
    const rc = this.rcShow, rr = rc - DEPTH;
    for (let j = 0; j < this.nc; j++) {
      const a = this.theta + (j * TAU) / this.nc, ca = Math.cos(a), sa = Math.sin(a);
      steelCap(ctx, { ax: this.cx + ca * (rr - 2), ay: this.cy + sa * (rr - 2), bx: this.cx + ca * (rc - TR), by: this.cy + sa * (rc - TR), rad: TR, body: 1 });
    }
    ctx.fillStyle = HOUSE.steelDark; ctx.beginPath(); ctx.arc(this.cx, this.cy, rr + 2, 0, TAU); ctx.fill();
    ctx.fillStyle = HOUSE.steel; ctx.beginPath(); ctx.arc(this.cx, this.cy, rr, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.arc(this.cx - rr * 0.15, this.cy - rr * 0.15, rr * 0.8, 0, TAU); ctx.fill();
    // spokes show the spin
    ctx.strokeStyle = HOUSE.steelDark; ctx.lineWidth = Math.max(3, rr * 0.06); ctx.lineCap = 'round';
    for (let k = 0; k < 4; k++) { const a = this.theta + (k * TAU) / 4; ctx.beginPath(); ctx.moveTo(this.cx + Math.cos(a) * rr * 0.25, this.cy + Math.sin(a) * rr * 0.25); ctx.lineTo(this.cx + Math.cos(a) * rr * 0.75, this.cy + Math.sin(a) * rr * 0.75); ctx.stroke(); }
    ctx.fillStyle = HOUSE.steelDark; ctx.beginPath(); ctx.arc(this.cx, this.cy, Math.max(6, rr * 0.18), 0, TAU); ctx.fill();
  }
  drawShards(ctx: SKRSContext2D) {
    ctx.save(); ctx.strokeStyle = HOUSE.steel; ctx.lineWidth = 30; ctx.lineCap = 'butt';
    for (const s of this.shards) {
      const am = (s.a0 + s.a1) / 2;
      ctx.save(); ctx.translate(s.x + Math.cos(am) * AR, s.y + Math.sin(am) * AR); ctx.rotate(s.rot);
      ctx.beginPath(); ctx.arc(-Math.cos(am) * AR, -Math.sin(am) * AR, AR + 16, s.a0 + 0.02, s.a1 - 0.02); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
}

/** The same cog and ring gear with no gravity: balls float and bounce off the teeth instead of piling up. */
export class CogFloat extends CogCrusher {
  constructor(spec: SimSpec, tuned?: Tuned) { super(spec, tuned, { gravity: false, speed: 300, mult: 3 }); }
  /** floating: new balls burst out of the centre and push their way out (the crowd packs itself solid) */
  spawn(_x: number, _y: number, gen: number) {
    for (let k = 0; k < this.mult; k++) { const a = this.rng.range(0, TAU); this.addRandom(CX + Math.cos(a) * this.r, AY + Math.sin(a) * this.r, gen + 1); }
  }
}

/** The ring gear: a steel band with 64 inner teeth, drawn exactly where their colliders are. */
function ringGear(ctx: SKRSContext2D, hot: number, glow: string) {
  ctx.save();
  ctx.shadowColor = hot > 0 ? '#ff3b3b' : glow; ctx.shadowBlur = 24 + 30 * hot;
  ctx.strokeStyle = hot > 0 ? mix(HOUSE.steel, '#ff5a5a', hot) : HOUSE.steel; ctx.lineWidth = 30;
  ctx.beginPath(); ctx.arc(CX, AY, AR + 16, 0, TAU); ctx.stroke();
  ctx.restore();
  for (let k = 0; k < TEETH; k++) {
    const a = k * PITCH_A, ca = Math.cos(a), sa = Math.sin(a);
    steelCap(ctx, { ax: CX + ca * (AR - DEPTH + TR), ay: AY + sa * (AR - DEPTH + TR), bx: CX + ca * (AR + 4), by: AY + sa * (AR + 4), rad: TR, body: -1 }, hot);
  }
}

// ---------------------------------------------------------------- 2. Iris crusher (ref: "6 Gears Crushing 2,150 Balls")
/** Bars on pivots around the ring close like a camera iris; everything inside is crushed; the next generation blooms from the centre. */
export class IrisCrusher extends CrushSim {
  arms: number; rho = 0; rhoOpen: number; rhoClosed: number; period: number; phase = 0; lines: { nx: number; ny: number }[] = [];
  queue: number[] = []; slot = 0; openArea: number;
  constructor(spec: SimSpec, tuned?: Tuned) {
    super(spec, { gravity: false, mult: 3, speed: 280, counter: 'balls', burstFill: 0.6, fullCoverage: 1.02 }, tuned); // fill() here is relative to the open iris
    this.arms = Math.round(num(cu(spec).arms, 4, 8, 6));
    this.rhoOpen = AR * Math.cos(Math.PI / this.arms) - 2;
    this.rhoClosed = this.r * 0.45;
    this.period = 3.3 / this.pace;
    this.openArea = this.arms * this.rhoOpen * this.rhoOpen * Math.tan(Math.PI / this.arms);
    this.update(0);
  }
  get count() { return this.n + this.queue.length; }
  /** Outside the iris there's no room (the bars keep balls in the middle). */
  blocked(x: number, y: number) { return this.lines.some((L) => (x - CX) * L.nx + (y - AY) * L.ny > this.rho - this.r * 0.9) || super.blocked(x, y); }
  private occ = new Map<number, number[]>(); // ball positions by 2r cell, rebuilt each bloom step
  private occKey(x: number, y: number) { const c = this.r * 2; return Math.floor(x / c) * 4096 + Math.floor(y / c); }
  private buildOcc() {
    this.occ.clear();
    for (let i = 0; i < this.n; i++) { const k = this.occKey(this.X[i], this.Y[i]); const a = this.occ.get(k); if (a) a.push(i); else this.occ.set(k, [i]); }
  }
  /** No ball where a new one would go. */
  freeAt(x: number, y: number) {
    const lim = (this.r * 1.9) ** 2, c = this.r * 2, gx = Math.floor(x / c), gy = Math.floor(y / c);
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
      for (const i of this.occ.get((gx + ox) * 4096 + gy + oy) ?? []) { const dx = this.X[i] - x, dy = this.Y[i] - y; if (dx * dx + dy * dy < lim) return false; }
    }
    return true;
  }
  fill() { return (this.n * Math.PI * this.r * this.r) / this.openArea; }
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
    this.lines = lines;
    // bloom: the crushed generation comes out of the centre as the iris opens, into every gap it can find
    if (this.phase === 3 || this.phase === 0) {
      const room = this.rho - this.r * 1.2;
      let made = 0, tries = 0;
      if (this.queue.length) this.buildOcc();
      while (this.queue.length && made < 400 && tries < 1500) {
        tries++;
        let rr = this.r * 1.15 * Math.sqrt(this.slot + 0.5);
        if (rr > room) { if (this.phase !== 0) break; this.slot = 0; rr = this.r * 1.15 * Math.sqrt(0.5); } // fully open: sweep again for gaps
        const a = this.slot * 2.39996323, x = CX + Math.cos(a) * rr, y = AY + Math.sin(a) * rr;
        this.slot++;
        if (!this.freeAt(x, y)) continue;
        const i = this.addRandom(x, y, this.queue.shift()!);
        if (i >= 0) { const k = this.occKey(x, y); const a = this.occ.get(k); if (a) a.push(i); else this.occ.set(k, [i]); }
        made++;
      }
      // fully open, the next generation is still waiting and there isn't a gap left: they squeeze in anyway
      // (overpacking the iris until it bursts)
      if (this.phase === 0 && this.queue.length && made === 0 && tries >= 1500) {
        for (let k = 0; k < 40 && this.queue.length; k++) { const a = this.rng.range(0, TAU), d = Math.sqrt(this.rng.next()) * (this.rho - this.r * 2); this.addRandom(CX + Math.cos(a) * d, AY + Math.sin(a) * d, this.queue.shift()!); }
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
/** Curved scoop arms with spiked tips spin around a centre gear; a ball they catch is flung out along the curve into the spikes or the wedge between the tip and the rim and popped; balls touching the gear are ground up too. */
export class ScoopCrusher extends CrushSim {
  G = 40; arms: number; seg = 12; rot = 0; paths: [number, number][][] = [];
  constructor(spec: SimSpec, tuned?: Tuned) {
    super(spec, { gravity: false, mult: 2, speed: 260, counter: 'balls', burstFill: 0.7, paces: [0.4, 0.5, 0.65, 0.8, 1] }, tuned); // even at 0.4 the arm tips (~400 px/s) outrun the balls (260 px/s)
    this.arms = Math.round(num(cu(spec).arms, 2, 4, 2));
    this.update(0);
  }
  update(t: number) {
    const w = 2.4 * this.pace; // arm tips move faster than the balls (owner, Dec 7)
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
      // spikes along the end of the arm, on its LEADING side (the side that hits the balls): touching one pops the ball
      for (const sIdx of [this.seg, this.seg - 2, this.seg - 4]) {
        const [px, py] = pts[sIdx], [qx, qy] = pts[sIdx - 1];
        const tx = px - qx, ty = py - qy, L = Math.hypot(tx, ty) || 1;
        let nx = -ty / L, ny = tx / L;
        const mx = -(py - AY), my = px - CX; // direction this point moves as the arms turn
        if (nx * mx + ny * my < 0) { nx = -nx; ny = -ny; }
        let len = 30;
        while (len > 8 && Math.hypot(px + nx * len - CX, py + ny * len - AY) > AR - 6) len -= 2;
        caps.push({ ax: px, ay: py, bx: px + nx * len, by: py + ny * len, rad: 4, body: 2 + k, grind: true });
      }
    }
    this.caps = caps;
  }
  drawMachine(ctx: SKRSContext2D) {
    for (const p of this.paths) steelPath(ctx, p, 8);
    for (const c of this.caps) if (c.grind && c.rad < 6) spike(ctx, c);
    gear(ctx, CX, AY, this.G + 8, 12, this.rot * 3);
  }
}

// ---------------------------------------------------------------- 4. Hydraulic press (ref: TikTok part 2)
/** Two plates slide in from opposite sides, then press together; whatever is caught between them is crushed. */
export class PressCrusher extends CrushSim {
  period: number; top = { x: 0, y: 0 }; bot = { x: 0, y: 0 }; pressing = false;
  constructor(spec: SimSpec, tuned?: Tuned) {
    super(spec, { gravity: false, mult: 3, speed: 360, counter: 'balls', burstFill: 0.7 }, tuned);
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
    super(spec, { gravity: false, mult: 2, speed: 300, counter: 'balls', burstFill: 0.7 }, tuned);
    this.k = Math.round(num(cu(spec).blocks, 2, 4, 3));
    const bpm = num(cu(spec).bpm, 90, 150, 120);
    this.beat = 60 / bpm / this.pace; // one slam per beat
    this.rIn = AR * 0.4; this.rOut = this.Rc - this.rad - 1;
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
    super(spec, { gravity: false, mult: 5, speed: 340, counter: 'balls', burstFill: 0.7, paces: [0.6, 0.75, 0.9, 1.05, 1.2] }, tuned);
    this.period = 2.4 / this.pace;
    this.update(0);
  }
  crushOn() { return this.hot > 0.5; }
  update(t: number) {
    const R = 11, P = 150, B1 = 300, B2 = B1 + 4 * R + 6, dFar = AR * 0.62, dMin = R + this.r * 0.3;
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
    super(spec, { gravity: false, mult: 6, speed: 300, counter: 'balls', burstFill: 0.7, paces: [0.6, 0.75, 0.9, 1.05, 1.2] }, tuned);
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

/** A sharp steel spike drawn over a short grinder capsule (scoop arm tips). */
function spike(ctx: SKRSContext2D, c: Cap) {
  const dx = c.bx - c.ax, dy = c.by - c.ay, L = Math.hypot(dx, dy) || 1, ox = (-dy / L) * 10, oy = (dx / L) * 10;
  ctx.fillStyle = HOUSE.steel; ctx.strokeStyle = HOUSE.steelDark; ctx.lineWidth = 3; ctx.lineJoin = 'miter';
  ctx.beginPath(); ctx.moveTo(c.ax + ox, c.ay + oy); ctx.lineTo(c.bx + dx / L * 4, c.by + dy / L * 4); ctx.lineTo(c.ax - ox, c.ay - oy); ctx.closePath(); ctx.fill(); ctx.stroke();
}

export const CRUSH_ENGINES: Record<string, new (spec: SimSpec, tuned?: Tuned) => CrushSim> = {
  cog_crusher: CogCrusher,
  cog_float: CogFloat,
  iris_crusher: IrisCrusher,
  scoop_crusher: ScoopCrusher,
  hydraulic_press: PressCrusher,
  beat_blocks: BlockSmash,
  bracket_pistons: BracketCrusher,
  hook_trap: HookTrap,
};

/** Machines each game mode can run on (iris crushes everyone every close, so it can't host races or survival). */
export const MODE_MACHINES: Record<'teams' | 'survival', string[]> = {
  teams: ['hydraulic_press', 'beat_blocks', 'bracket_pistons', 'hook_trap', 'scoop_crusher', 'cog_crusher', 'cog_float'],
  survival: ['hydraulic_press', 'beat_blocks', 'scoop_crusher'],
};
/** For a game-mode format (team_crush, last_color_standing): the machine it runs on (custom.machine, or one picked by seed). */
export function machineFor(spec: SimSpec) {
  const mode = MODE_OF[spec.template];
  if (!mode) return spec.template;
  const list = MODE_MACHINES[mode], want = String(cu(spec).machine ?? '');
  return list.includes(want) ? want : list[(spec.seed >>> 0) % list.length];
}

/** Builds a crusher for a spec, tuned (seed + pace) so it ends near the planned length. */
export function makeCrush(spec: SimSpec): CrushSim {
  const E = CRUSH_ENGINES[machineFor(spec)];
  if (!E) throw new Error(`Unknown crusher ${spec.template}`);
  CrushSim.tune(spec, (t) => new E(spec, t));
  return new E(spec);
}
