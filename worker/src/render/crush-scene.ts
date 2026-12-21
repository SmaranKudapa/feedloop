import type { SKRSContext2D } from '@napi-rs/canvas';
import { AR, AY, gear, HOUSE, mix, steelCap, TAU, type Cap } from './crush-core.js';
import { CX, H, hexA, Rng, Sim, W } from './sims.js';
import type { SimSpec } from './types.js';

/**
 * Crush Labs concept formats (Dec 2026, Smaran: "allow it to create new formats just like Fun Sims").
 * crush-core.ts is ONE idea with many machines (balls multiply in a ring until it explodes). A CrushScene
 * is any OTHER idea about crushing or smashing: its own world, rules and ending. It shares only the house look:
 * background, glossy balls, steel, font, and the live counter in the same spot under the action. No hook on
 * screen and no end card: the counter grows and glows at the end, and that is the answer.
 *
 * A scene implements physics(dt), drawScene(ctx) and counter(). World coordinates scroll with camY.
 */
export interface SceneBall { x: number; y: number; vx: number; vy: number; r: number; color: string; alive: boolean; hero?: boolean }
/** press: this part can crush right now (it is moving in); a ball is crushed when squeezed between a pressing part and anything else. */
export interface SceneCap extends Cap { press?: boolean }
export interface SceneTuned { seed: number; pace: number }

const TUNED = new Map<string, SceneTuned>();

export abstract class CrushScene extends Sim {
  orbs: SceneBall[] = [];
  caps: SceneCap[] = [];
  private prev: SceneCap[] = [];
  /** World y drawn at the top of the screen. */
  camY = 0;
  /** Balls stay between these x positions (steel walls); widen them for no walls. */
  wallL = 110; wallR = 970;
  pace: number;
  hero = ''; heroColor = '#39ff7a'; tagline = '';
  flashT = -1;
  flashes: { x: number; y: number; r: number; t: number; c: string }[] = [];

  constructor(spec: SimSpec, tuned?: SceneTuned) {
    super(spec);
    const t = tuned ?? TUNED.get(CrushScene.key(spec)) ?? { seed: spec.seed, pace: 1 };
    this.rng = new Rng(t.seed);
    this.pace = t.pace;
    this.gy = 1500;
    const cu = (spec.custom ?? {}) as Record<string, unknown>;
    if (typeof cu.hero === 'string' && cu.hero.trim()) {
      this.hero = cu.hero.trim().slice(0, 20);
      if (typeof cu.heroColor === 'string' && /^#[0-9a-f]{6}$/i.test(cu.heroColor)) this.heroColor = cu.heroColor;
      this.tagline = (typeof cu.tagline === 'string' && cu.tagline.trim() ? cu.tagline.trim() : `This ball is ${this.hero}`).slice(0, 48);
    }
  }

  static key(spec: SimSpec) { return JSON.stringify([spec.template, spec.seed, spec.durationSec, spec.custom ?? null]); }

  /** Paces tune() may try (a scene that can run faster or slower scales itself by this.pace). */
  paces(): number[] { return [1]; }
  /** Extra penalty for a dull finished run (0 = great). E.g. nobody survived, or everybody did. */
  dullness(): number { return 0; }

  /** Picks the seed and pace whose run ends nearest ~88% of the planned length and isn't dull. Deterministic, cached. */
  static tune(spec: SimSpec, make: (t: SceneTuned) => CrushScene) {
    const key = CrushScene.key(spec);
    if (TUNED.has(key)) return;
    const paces = make({ seed: spec.seed, pace: 1 }).paces(), target = spec.durationSec * 0.88;
    let best: SceneTuned = { seed: spec.seed, pace: paces[0] }, bestScore = Infinity;
    const tries = Math.max(1, Math.floor(16 / paces.length));
    search: for (let k = 0; k < tries; k++) for (const pace of paces) {
      const cand = { seed: ((spec.seed >>> 0) + k * 7919) >>> 0, pace };
      const sim = make(cand);
      while (!sim.finished && sim.t < spec.durationSec) sim.step(1 / 240);
      const score = Math.abs(sim.t - target) + (sim.t >= spec.durationSec ? 15 : 0) + sim.dullness();
      if (score < bestScore) { bestScore = score; best = cand; }
      if (bestScore < 1) break search;
    }
    TUNED.set(key, best);
  }

  // ------------------------------------------------------------------ for scenes to implement
  /** Draw the world (world coordinates; the camera is already applied). Call this.drawOrbs(ctx) in it. */
  abstract drawScene(ctx: SKRSContext2D): void;
  /** The one live number under the action, e.g. { value: 42, label: 'LEFT' }. */
  abstract counter(): { value: number; label: string };
  /** A ball was squeezed. Default: it pops and is gone. */
  onCrush(b: SceneBall) { this.pop(b); }

  // ------------------------------------------------------------------ helpers
  houseColor(i: number) { return HOUSE.gens[((i % HOUSE.gens.length) + HOUSE.gens.length) % HOUSE.gens.length]; }
  addOrb(x: number, y: number, r: number, color: string, vx = 0, vy = 0): SceneBall {
    const b: SceneBall = { x, y, vx, vy, r, color, alive: true };
    this.orbs.push(b);
    return b;
  }
  /** Pop effect (and the ball is gone). */
  pop(b: SceneBall) {
    if (!b.alive) return;
    b.alive = false;
    this.flashes.push({ x: b.x, y: b.y, r: b.r, t: this.t, c: b.color });
    if (this.flashes.length > 160) this.flashes.shift();
    if (this.particles.length < 500) this.burst(b.x, b.y, b.color, 7, 420);
    this.emit('pop', 0.6);
  }
  alive() { let n = 0; for (const b of this.orbs) if (b.alive) n++; return n; }
  /** End of the video: the counter grows and glows. flash = a white flash on the decisive hit. */
  end(flash = false) {
    if (this.finished) return;
    if (flash) this.flashT = this.t;
    this.finish(null, '', String(this.counter().value));
  }

  /** Gravity, ball-ball, walls and this.caps (set them for time t first). Squeezed balls go to onCrush(). */
  moveOrbs(dt: number, bounce = 0.3) {
    const os = this.orbs.filter((b) => b.alive);
    for (const b of os) { b.vy += this.gy * dt; b.x += b.vx * dt; b.y += b.vy * dt; }
    // ball-ball: sweep along y, so a few hundred balls stay cheap
    os.sort((a, b) => a.y - b.y);
    let rm = 0; for (const b of os) if (b.r > rm) rm = b.r;
    for (let i = 0; i < os.length; i++) {
      const a = os[i];
      for (let j = i + 1; j < os.length && os[j].y - a.y < a.r + rm; j++) {
        const b = os[j], dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r, d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, ov = (min - d) / 2;
        a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
        const rv = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rv > 0) { const imp = rv * (1 + bounce) * 0.5; a.vx -= imp * nx; a.vy -= imp * ny; b.vx += imp * nx; b.vy += imp * ny; }
      }
    }
    const same = this.prev.length === this.caps.length;
    const hits: { nx: number; ny: number; body: number; press: boolean }[] = [];
    for (const b of os) {
      hits.length = 0;
      let ground = false;
      for (let k = 0; k < this.caps.length; k++) {
        const c = this.caps[k];
        if (c.solid === false) continue;
        const min = b.r + c.rad;
        if (b.y + min < Math.min(c.ay, c.by) || b.y - min > Math.max(c.ay, c.by)) continue;
        const abx = c.bx - c.ax, aby = c.by - c.ay, L2 = abx * abx + aby * aby;
        let u = L2 > 0 ? ((b.x - c.ax) * abx + (b.y - c.ay) * aby) / L2 : 0;
        u = u < 0 ? 0 : u > 1 ? 1 : u;
        let nx = b.x - (c.ax + abx * u), ny = b.y - (c.ay + aby * u);
        const d = Math.hypot(nx, ny);
        if (d >= min) continue;
        if (d < 1e-6) { nx = 0; ny = -1; } else { nx /= d; ny /= d; }
        const p = same ? this.prev[k] : c;
        const svx = ((c.ax - p.ax) * (1 - u) + (c.bx - p.bx) * u) / dt, svy = ((c.ay - p.ay) * (1 - u) + (c.by - p.by) * u) / dt;
        b.x += nx * (min - d); b.y += ny * (min - d);
        const vn = (b.vx - svx) * nx + (b.vy - svy) * ny;
        if (vn < 0) { b.vx -= (1 + bounce) * vn * nx; b.vy -= (1 + bounce) * vn * ny; }
        if (c.grind) ground = true;
        hits.push({ nx, ny, body: c.body, press: !!c.press });
      }
      if (b.x < this.wallL + b.r) { b.x = this.wallL + b.r; if (b.vx < 0) b.vx *= -bounce; hits.push({ nx: 1, ny: 0, body: -1, press: false }); }
      if (b.x > this.wallR - b.r) { b.x = this.wallR - b.r; if (b.vx > 0) b.vx *= -bounce; hits.push({ nx: -1, ny: 0, body: -2, press: false }); }
      let squeezed = ground;
      for (let i = 0; i < hits.length && !squeezed; i++) for (let j = i + 1; j < hits.length; j++) {
        const p = hits[i], q = hits[j];
        if (p.body !== q.body && (p.press || q.press) && p.nx * q.nx + p.ny * q.ny < -0.35) { squeezed = true; break; }
      }
      if (squeezed) this.onCrush(b);
    }
    this.prev = this.caps.map((c) => ({ ...c }));
  }

  // ------------------------------------------------------------------ house look
  outroSec() { return 1.8; }
  scoreboard() { return []; }
  timeUp() { this.end(); }
  focus() { return { x: CX, y: AY }; }
  drawWorld(ctx: SKRSContext2D) { this.drawScene(ctx); }
  drawHook(_ctx: SKRSContext2D) {} // the hook is the title only (channel rule)
  drawEndCard(_ctx: SKRSContext2D) {}

  /** Steel side walls at wallL / wallR for the visible part of the world. */
  drawWalls(ctx: SKRSContext2D) {
    ctx.save(); ctx.shadowColor = this.accent(); ctx.shadowBlur = 22;
    ctx.strokeStyle = HOUSE.ring; ctx.lineWidth = 6;
    for (const x of [this.wallL - 3, this.wallR + 3]) { ctx.beginPath(); ctx.moveTo(x, this.camY - 20); ctx.lineTo(x, this.camY + H + 20); ctx.stroke(); }
    ctx.restore();
  }
  drawCaps(ctx: SKRSContext2D) { for (const c of this.caps) if (c.ay > this.camY - 400 && c.ay < this.camY + H + 400) steelCap(ctx, c, c.press ? 0.4 : 0); }
  accent() { return this.spec.brand?.secondary ?? this.spec.palette.accent ?? '#6bceff'; }

  drawOrbs(ctx: SKRSContext2D) {
    const seen = this.orbs.filter((b) => b.alive && b.y > this.camY - 80 && b.y < this.camY + H + 80);
    for (const b of seen) {
      if (b.hero) { ctx.save(); ctx.shadowColor = b.color; ctx.shadowBlur = 34; }
      ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill();
      if (b.hero) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke(); ctx.restore(); }
    }
    ctx.fillStyle = 'rgba(255,255,255,0.42)'; ctx.beginPath();
    for (const b of seen) { const x = b.x - b.r * 0.33, y = b.y - b.r * 0.33; ctx.moveTo(x + b.r * 0.32, y); ctx.arc(x, y, b.r * 0.32, 0, TAU); }
    ctx.fill();
    ctx.lineWidth = 4;
    for (const f of this.flashes) {
      const k = (this.t - f.t) / 0.3; if (k < 0 || k > 1) continue;
      ctx.strokeStyle = hexA(f.c, 0.95 * (1 - k)); ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (1.1 + 1.6 * k), 0, TAU); ctx.stroke();
    }
  }

  draw(ctx: SKRSContext2D) {
    ctx.fillStyle = HOUSE.bg; ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(CX, AY, 60, CX, AY, 900);
    g.addColorStop(0, HOUSE.bg2); g.addColorStop(1, HOUSE.bg);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(0, -this.camY);
    this.drawScene(ctx);
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size / 2, 0, TAU); ctx.fill();
    }
    ctx.restore(); ctx.globalAlpha = 1;
    // the world fades out behind the counter, which sits where every Crush Labs video has it
    const f = ctx.createLinearGradient(0, 1290, 0, 1370);
    f.addColorStop(0, hexA(HOUSE.bg, 0)); f.addColorStop(1, HOUSE.bg);
    ctx.fillStyle = f; ctx.fillRect(0, 1290, W, H - 1290);
    if (this.flashT >= 0) { const k = (this.t - this.flashT) / 0.3; if (k < 1) { ctx.fillStyle = `rgba(255,255,255,${0.5 * (1 - k)})`; ctx.fillRect(0, 0, W, H); } }
    this.drawHud(ctx);
    this.drawBrand(ctx);
  }

  drawHud(ctx: SKRSContext2D) {
    const c = this.counter(), base = AY + AR + 130;
    const k = this.finished ? Math.min(1, (this.t - this.finishT) / 0.4) : 0;
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.save(); ctx.translate(CX, base); ctx.scale(1 + 0.45 * k, 1 + 0.45 * k);
    if (k > 0) { ctx.shadowColor = this.accent(); ctx.shadowBlur = 34 * k; }
    ctx.fillStyle = HOUSE.text; ctx.font = '900 84px Inter'; ctx.fillText(c.value.toLocaleString('en-US'), 0, 0);
    ctx.shadowBlur = 0; ctx.fillStyle = HOUSE.dim; ctx.font = '900 28px Inter'; ctx.fillText(c.label.toUpperCase(), 0, 42);
    ctx.restore();
    if (this.tagline) {
      let s = 44; ctx.font = `900 ${s}px Inter`;
      const txt = this.tagline.toUpperCase();
      while (ctx.measureText(txt).width > 940 && s > 26) { s -= 2; ctx.font = `900 ${s}px Inter`; }
      ctx.fillStyle = this.heroColor; ctx.fillText(txt, CX, base + 150);
    }
    ctx.restore();
  }
}

const num = (v: unknown, lo: number, hi: number, d: number) => { const x = Number(v); return v !== undefined && v !== null && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };
const ease = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

// ---------------------------------------------------------------- 1. Crusher gauntlet
type Stage = 'press' | 'gears' | 'spinner' | 'stamps';
const STAGE_H = 860, GATE_SCREEN_Y = 330, TOOL = 400;
/** 100 balls drop through a shaft of crushers, one gate at a time. How many reach the bottom? */
export class CrusherGauntlet extends CrushScene {
  stages: Stage[]; T: number; stage = -1; total: number; lost: number[] = []; private slam = '';
  constructor(spec: SimSpec, tuned?: SceneTuned) {
    super(spec, tuned);
    const cu = (spec.custom ?? {}) as Record<string, unknown>;
    this.total = Math.round(num(cu.balls, 40, 140, 100));
    const n = Math.round(num(cu.stages, 5, 9, Math.min(9, Math.max(5, Math.round((spec.durationSec - 4) / 3.4)))));
    this.T = Math.min(4.2, Math.max(2.7, (spec.durationSec * 0.9 - 4) / n));
    const kinds: Stage[] = ['press', 'gears', 'spinner', 'stamps'];
    for (let i = 3; i > 0; i--) { const j = Math.floor(this.rng.next() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
    this.stages = Array.from({ length: n }, (_, i) => kinds[i % 4]);
    this.camY = -GATE_SCREEN_Y;
    const r = 19, per = 20, c0 = Math.floor(this.rng.next() * 10);
    for (let i = 0; i < this.total; i++) {
      const row = Math.floor(i / per), x = this.wallL + 26 + (i % per) * 42 + (row % 2 ? 12 : 0) + this.rng.range(-2, 2);
      this.addOrb(x, -40 - row * 40, r, this.houseColor(c0 + Math.floor(this.rng.next() * 10)), this.rng.range(-60, 60));
    }
    if (this.hero) { const h = this.orbs[Math.floor(this.rng.next() * per)]; h.hero = true; h.color = this.heroColor; h.r = 24; }
    this.build(0);
  }
  /** Gate i opens at this time (gate 0 a moment in, so viewers see the crowd first). */
  private opens(i: number) { return 1 + i * this.T; }
  dullness() { const a = this.alive(); return (a < 2 ? 8 : a > this.total * 0.2 ? 5 : 0) + this.lost.filter((x) => x === 0).length * 2; }
  counter() { return { value: this.alive(), label: this.finished ? 'survived' : 'left' }; }

  private build(t: number) {
    const L = this.wallL, Rr = this.wallR, caps: SceneCap[] = [];
    for (let i = 0; i <= this.stages.length; i++) {
      const y = i * STAGE_H, last = i === this.stages.length;
      const k = last ? 0 : ease((t - this.opens(i)) / 0.28), half = (Rr - L) / 2; // two doors slide into the walls
      caps.push({ ax: L - half - 12 + half * (1 - k), ay: y + 10, bx: L - 12 + half * (1 - k), by: y + 10, rad: 10, body: 10 },
        { ax: Rr + 12 - half * (1 - k), ay: y + 10, bx: Rr + half + 12 - half * (1 - k), by: y + 10, rad: 10, body: 11 });
      if (last) break;
      const c = y + TOOL, local = t - this.opens(i), body = 100 + i * 10;
      const on = local > -0.1 && local < this.T * 2;
      if (this.stages[i] === 'press') {
        // two plates slam together in the middle of the shaft on a steady beat
        const P = 0.92, p = (((local + 0.35) % P) + P) % P / P;
        const shut = p < 0.45 ? 0 : p < 0.62 ? ((p - 0.45) / 0.17) ** 2 : p < 0.72 ? 1 : 1 - ease((p - 0.72) / 0.28);
        const reach = 100 + shut * 322, press = on && p >= 0.45 && p < 0.72;
        for (const dy of [-62, 0, 62]) caps.push({ ax: L - 60, ay: c + dy, bx: L + reach - 24, by: c + dy, rad: 32, body, press }, { ax: Rr - reach + 24, ay: c + dy, bx: Rr + 60, by: c + dy, rad: 32, body: body + 1, press });
        if (on && p >= 0.62 && p < 0.7) this.thunk(`${i}:${Math.floor((local + 0.35) / P)}`);
      } else if (this.stages[i] === 'gears') {
        // two gears turning into each other: whatever falls in the nip is chewed up
        for (const s of [-1, 1]) caps.push({ ax: CX + s * 172, ay: c, bx: CX + s * 172, by: c, rad: 160, body: body + (s > 0 ? 1 : 0), press: true });
      } else if (this.stages[i] === 'spinner') {
        // a long bar spins; balls it sweeps into the wall are crushed against it
        const a = 0.6 + local * 5.4, dx = Math.cos(a) * 398, dy = Math.sin(a) * 398 * 0.62; // flattened swing, so it stays clear of the gates
        caps.push({ ax: CX - dx, ay: c - dy, bx: CX + dx, by: c + dy, rad: 20, body, press: true });
      } else {
        // three anvils with gaps between them; stamps slam down on whatever is still on top
        const P = 0.86, p = (((local + 0.2) % P) + P) % P / P;
        const down = p < 0.5 ? 0 : p < 0.64 ? ((p - 0.5) / 0.14) ** 2 : p < 0.74 ? 1 : 1 - ease((p - 0.74) / 0.26);
        for (let k = 0; k < 3; k++) {
          const x = L + 143 + k * 287;
          caps.push({ ax: x - 74, ay: c + 90, bx: x + 74, by: c + 90, rad: 20, body: body + 5 });
          const yy = c - 150 + down * 184;
          caps.push({ ax: x - 66, ay: yy, bx: x + 66, by: yy, rad: 26, body: body + k, press: on && p >= 0.5 && p < 0.74 });
        }
        if (on && p >= 0.64 && p < 0.72) this.thunk(`${i}:${Math.floor((local + 0.2) / P)}`);
      }
    }
    this.caps = caps;
  }
  private thunk(key: string) { if (this.slam !== key) { this.slam = key; this.emit('thunk', 0.9); } }

  physics(dt: number) {
    this.build(this.t);
    while (this.stage + 1 < this.stages.length && this.t >= this.opens(this.stage + 1)) { this.stage++; this.lost[this.stage] = 0; }
    this.moveOrbs(dt, 0.35);
    for (const b of this.orbs) if (b.alive) {
      // resting balls keep jiggling a little, so nothing balances on a machine forever
      if (Math.abs(b.vx) < 25 && Math.abs(b.vy) < 60) b.vx += this.rng.range(-14, 14);
    }
    const aim = Math.max(0, this.stage) * STAGE_H - GATE_SCREEN_Y + (this.stage === this.stages.length - 1 ? 40 : 0);
    this.camY += (aim - this.camY) * Math.min(1, dt * 5.5);
    const end = this.opens(this.stages.length - 1) + this.T + 0.4, left = this.alive();
    if (left === 0 || this.t >= end) {
      // a straggler still on a machine counts only if it can fall: give it a moment, then call it
      const floor = this.stages.length * STAGE_H;
      if (left === 0 || this.t >= end + 1.5 || this.orbs.every((b) => !b.alive || b.y > floor - STAGE_H * 0.42)) {
        for (const b of this.orbs) if (b.alive && b.y < floor - STAGE_H * 0.42) this.pop(b); // never made it down
        this.end();
      }
    }
  }
  onCrush(b: SceneBall) { this.lost[Math.max(0, this.stage)] = (this.lost[Math.max(0, this.stage)] ?? 0) + 1; this.pop(b); }

  drawScene(ctx: SKRSContext2D) {
    ctx.save(); ctx.beginPath(); ctx.rect(this.wallL, this.camY, this.wallR - this.wallL, H); ctx.clip();
    for (const c of this.caps) {
      if (c.ay < this.camY - 200 || c.ay > this.camY + H) continue;
      if (c.ax === c.bx && c.ay === c.by) { // gear
        const s = c.ax < CX ? 1 : -1;
        gear(ctx, c.ax, c.ay, c.rad + 6, 22, s * this.t * 3 + (s > 0 ? 0 : Math.PI / 22));
      } else steelCap(ctx, c, c.press && this.stages[Math.floor(c.ay / STAGE_H)] !== 'spinner' ? 0.4 : 0); // presses glow while they slam
    }
    // hubs and piston rods
    this.stages.forEach((st, i) => {
      const c = i * STAGE_H + TOOL; if (c < this.camY - 300 || c > this.camY + H) return;
      if (st === 'spinner') { ctx.fillStyle = HOUSE.steelDark; ctx.beginPath(); ctx.arc(CX, c, 34, 0, TAU); ctx.fill(); ctx.fillStyle = HOUSE.steel; ctx.beginPath(); ctx.arc(CX, c, 18, 0, TAU); ctx.fill(); }
    });
    this.drawOrbs(ctx);
    ctx.restore();
    this.drawWalls(ctx);
  }
}

// ---------------------------------------------------------------- 2. Smash through
interface Block { hp: number; max: number; gold: boolean; hitT: number }
const COLS = 7, BH = 96;
/** One steel ball smashes down through rows of blocks; gold blocks add a ball. How many hits to break out? */
export class SmashThrough extends CrushScene {
  rows: Block[][] = []; hits = 0; vaultHp: number; vaultMax: number; vaultT = -9; broke = false; bw: number; c0: number;
  constructor(spec: SimSpec, tuned?: SceneTuned) {
    super(spec, tuned);
    const cu = (spec.custom ?? {}) as Record<string, unknown>, n = Math.round(num(cu.rows, 14, 40, 26));
    this.bw = (this.wallR - this.wallL) / COLS;
    this.c0 = Math.floor(this.rng.next() * 10);
    for (let i = 0; i < n; i++) {
      const hp = Math.max(1, Math.round((1 + i * 0.16) * this.pace));
      const g = i >= 1 ? Math.floor(this.rng.next() * COLS) : -1;
      this.rows.push(Array.from({ length: COLS }, (_, k) => ({ hp, max: hp, gold: k === g, hitT: -9 })));
    }
    this.vaultHp = this.vaultMax = Math.round(90 * Math.max(0.6, this.pace));
    const b = this.addOrb(CX + this.rng.range(-200, 200), -420, 30, this.hero ? this.heroColor : HOUSE.steel, this.rng.range(-260, 260), 0);
    b.hero = true;
    this.camY = -620;
  }
  paces() { return [1, 1.4, 0.7, 2, 0.45, 2.8]; }
  counter() { return { value: this.hits, label: 'hits' }; }
  private top(i: number) { return i * BH; }
  private hit(b: Block, x: number, y: number) {
    b.hp--; b.hitT = this.t; this.hits++;
    if (b.hp > 0) { this.emit('hit', 0.35); return; }
    this.emit(b.gold ? 'break' : 'pop', 0.6);
    if (this.particles.length < 500) this.burst(x, y, b.gold ? '#ffd54a' : '#c9cfdc', b.gold ? 18 : 7, 480);
    if (b.gold && this.alive() < 26) { this.addOrb(x, y, 24, this.houseColor(this.c0 + this.orbs.length), this.rng.range(-350, 350), -350); }
  }
  physics(dt: number) {
    const vaultY = this.top(this.rows.length) + 60;
    let deep = -Infinity;
    for (const b of this.orbs) {
      b.vy = Math.min(1700, b.vy + 2600 * dt); b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < this.wallL + b.r) { b.x = this.wallL + b.r; b.vx = Math.abs(b.vx); }
      if (b.x > this.wallR - b.r) { b.x = this.wallR - b.r; b.vx = -Math.abs(b.vx); }
      const i0 = Math.max(0, Math.floor((b.y - b.r) / BH)), i1 = Math.min(this.rows.length - 1, Math.floor((b.y + b.r) / BH));
      const c0 = Math.max(0, Math.floor((b.x - b.r - this.wallL) / this.bw)), c1 = Math.min(COLS - 1, Math.floor((b.x + b.r - this.wallL) / this.bw));
      let best: { d: number; nx: number; ny: number; bl: Block; cx: number; cy: number } | null = null;
      for (let i = i0; i <= i1; i++) for (let k = c0; k <= c1; k++) {
        const bl = this.rows[i][k]; if (bl.hp <= 0) continue;
        const x0 = this.wallL + k * this.bw, y0 = this.top(i);
        const qx = Math.max(x0, Math.min(b.x, x0 + this.bw)), qy = Math.max(y0, Math.min(b.y, y0 + BH));
        const dx = b.x - qx, dy = b.y - qy, d = Math.hypot(dx, dy);
        if (d < b.r && (!best || d < best.d)) best = { d, nx: d > 1e-6 ? dx / d : 0, ny: d > 1e-6 ? dy / d : -1, bl, cx: x0 + this.bw / 2, cy: y0 + BH / 2 };
      }
      if (best) {
        b.x += best.nx * (b.r - best.d); b.y += best.ny * (b.r - best.d);
        const vn = b.vx * best.nx + b.vy * best.ny;
        if (vn < -40) {
          b.vx -= 1.9 * vn * best.nx; b.vy -= 1.9 * vn * best.ny;
          // a lively bounce with a little scatter, so a ball never hammers one column forever
          if (best.ny < -0.5) { b.vy = -this.rng.range(400, 640); b.vx = Math.max(-420, Math.min(420, b.vx + this.rng.range(-190, 190))); }
          this.hit(best.bl, best.cx, best.cy);
        } else if (vn < 0) { b.vx -= vn * best.nx; b.vy -= vn * best.ny; }
      }
      if (!this.broke && b.y + b.r > vaultY) {
        b.y = vaultY - b.r; b.vy = -this.rng.range(520, 720); b.vx = Math.max(-420, Math.min(420, b.vx + this.rng.range(-190, 190)));
        this.hits++; this.vaultHp--; this.vaultT = this.t; this.emit('thunk', 0.6);
        if (this.vaultHp <= 0) {
          this.broke = true;
          for (let k = 0; k < 9; k++) this.burst(this.wallL + 48 + k * 96, vaultY + 40, k % 2 ? HOUSE.steel : '#ff5a5a', 22, 1100);
          for (const o of this.orbs) o.vy = 900;
          this.emit('death', 1); this.end(true);
        }
      }
      if (b.y > deep) deep = b.y;
    }
    const aim = Math.min(vaultY - 1010, deep - 640);
    if (aim > this.camY) this.camY += (aim - this.camY) * Math.min(1, dt * 4.5);
  }
  /** After the vault breaks the balls keep falling out of the bottom. */
  step(dt: number) { super.step(dt); if (this.broke) for (const b of this.orbs) { b.vy += 1700 * dt; b.y += b.vy * dt; b.x += b.vx * dt; } }

  drawScene(ctx: SKRSContext2D) {
    const a = Math.max(0, Math.floor(this.camY / BH) - 1), z = Math.min(this.rows.length - 1, Math.floor((this.camY + 1400) / BH) + 1);
    for (let i = a; i <= z; i++) for (let k = 0; k < COLS; k++) {
      const b = this.rows[i][k]; if (b.hp <= 0) continue;
      const x = this.wallL + k * this.bw + 4, y = this.top(i) + 4, w = this.bw - 8, h = BH - 8, dmg = 1 - b.hp / b.max;
      const lit = Math.max(0, 1 - (this.t - b.hitT) / 0.12);
      const base = b.gold ? '#ffc42e' : this.houseColor(this.c0 + Math.floor(i / 4));
      ctx.fillStyle = lit > 0.4 ? mix(base, '#ffffff', 0.55 * lit) : mix(base, HOUSE.bg, b.gold ? 0 : 0.25 + 0.3 * dmg);
      ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.roundRect(x + 6, y + 6, w - 12, 12, 6); ctx.fill();
      if (dmg > 0) this.cracks(ctx, x + w / 2, y + h / 2, w / 2, h / 2, dmg, i * 13 + k * 7);
      if (b.gold) { ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 17, 0, TAU); ctx.fill(); }
    }
    const vy = this.top(this.rows.length) + 60;
    if (!this.broke && vy < this.camY + H) {
      const d = 1 - this.vaultHp / this.vaultMax;
      steelCap(ctx, { ax: this.wallL + 34, ay: vy + 38, bx: this.wallR - 34, by: vy + 38, rad: 38, body: 1 }, Math.min(1, d * 0.8 + 0.2 * Math.max(0, 1 - (this.t - this.vaultT) / 0.1)));
      for (let k = 0; k < 5; k++) this.cracks(ctx, this.wallL + 110 + k * 160, vy + 38, 80, 32, d, k * 31);
    }
    this.drawOrbs(ctx);
    this.drawWalls(ctx);
  }
  private cracks(ctx: SKRSContext2D, x: number, y: number, hw: number, hh: number, dmg: number, s: number) {
    const n = Math.ceil(dmg * 6); if (n <= 0) return;
    ctx.strokeStyle = 'rgba(7,8,13,0.75)'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath();
    for (let k = 0; k < n; k++) {
      const a = s * 1.7 + k * 2.4, c = Math.cos(a), q = Math.sin(a);
      ctx.moveTo(x, y); ctx.lineTo(x + c * hw * 0.45 + q * 9, y + q * hh * 0.5 - c * 9); ctx.lineTo(x + c * hw * 0.88, y + q * hh * 0.88);
    }
    ctx.stroke();
  }
}

export const SCENE_ENGINES: Record<string, new (spec: SimSpec, tuned?: SceneTuned) => CrushScene> = { crusher_gauntlet: CrusherGauntlet, smash_through: SmashThrough };
export const makeScene = (spec: SimSpec, E = SCENE_ENGINES[spec.template]): CrushScene => { CrushScene.tune(spec, (t) => new E(spec, t)); return new E(spec); };
