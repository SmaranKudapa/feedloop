import type { SKRSContext2D } from '@napi-rs/canvas';
import { dataEndCard, flagBall, leaderboardOutro, leaderboardTicks } from './formats.js';
import { CX, hexA, Rng, Sim } from './sims.js';
import type { Competitor, SimSpec } from './types.js';

/**
 * String battle (Dec 2026, from Smaran's reference "1 South American Country vs 5 Western Giants"):
 * every country is a flag ball tied to the round arena by a fan of strings. Each bounce off the ring
 * ties more strings where it hit; a ball touching a rival's string cuts it (its own pass through);
 * a ball whose last string is cut is out. Last country holding a string wins.
 *
 * Everything the viewer sees has a visible cause: strings appear only on a bounce they just watched and
 * disappear only when a ball sweeps them. The balls speed up steadily (part of the format, not a twist),
 * and after ~60% of the length bounces stop tying new strings, so every battle resolves in time.
 */
const TAU = Math.PI * 2;
const ARENA_Y = 1000;
const ARENA_R = 450;
const CHIP_Y = 1530;
const CUT_GAP = 0.06;

interface Str { a: number; ax: number; ay: number; born: number } // anchor angle + point on the ring
interface Snap { ax: number; ay: number; bx: number; by: number; t: number; color: string }
interface Fighter {
  c: Competitor; idx: number; x: number; y: number; vx: number; vy: number; r: number;
  strings: Str[]; out: number; place: number; peak: number; flash: number; cutFlash: number; lastBounce: number; lastCut: number;
}

/** One way to play a battle; the constructor tries several and keeps the one that fits the length best. */
interface Cfg { start: number; perBounce: number; speed: number; seed: number }

const segDist2 = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  const qx = ax + dx * t - px, qy = ay + dy * t - py;
  return qx * qx + qy * qy;
};

export class StringBattle extends Sim {
  fighters: Fighter[] = [];
  snaps: Snap[] = [];
  placeCounter: number;
  startStrings: number;
  perBounce: number;
  maxStrings: number;
  drySec: number; // from here on, bounces stop tying new strings
  speed0: number;
  overtime = false;
  cutStep = 0;
  lastCutSound = -1;
  ranks: Competitor[] = [];

  cfg: Cfg;

  constructor(spec: SimSpec, cfg?: Cfg) {
    super(spec);
    const n = this.comps.length;
    this.cfg = cfg ?? StringBattle.balance(spec);
    this.rng = new Rng(this.cfg.seed);
    this.startStrings = this.cfg.start;
    this.perBounce = this.cfg.perBounce;
    this.maxStrings = 160;
    this.drySec = spec.durationSec * 0.65;
    this.speed0 = this.cfg.speed;
    this.placeCounter = n;
    const r = n <= 2 ? 62 : n <= 3 ? 56 : n <= 5 ? 48 : n <= 8 ? 40 : 32;
    const off = this.rng.range(0, TAU);
    this.comps.forEach((c, idx) => {
      // each country starts in its own slice of the arena, tied to that slice of the ring by a fan
      const mid = off + (idx / n) * TAU, half = Math.min(0.9, (TAU / n) * 0.32);
      const d = ARENA_R * (n <= 3 ? 0.42 : 0.55);
      const a = this.rng.range(0, TAU);
      const f: Fighter = {
        c, idx, x: CX + Math.cos(mid) * d, y: ARENA_Y + Math.sin(mid) * d, vx: Math.cos(a) * this.speed0, vy: Math.sin(a) * this.speed0, r,
        strings: [], out: -1, place: 0, peak: 0, flash: 0, cutFlash: 0, lastBounce: -9, lastCut: -9,
      };
      for (let k = 0; k < this.startStrings; k++) {
        const t = this.startStrings === 1 ? 0.5 : k / (this.startStrings - 1);
        this.tie(f, mid - half + 2 * half * t, 0);
      }
      this.fighters.push(f);
    });
  }

  /**
   * Balance the battle to the planned length, like the format's channels do: try a set of string counts,
   * speeds and seeds headlessly (a battle is cheap to simulate), and keep the one that ends closest to
   * ~90% of durationSec with the outs spread through it. Deterministic, so every render of a spec matches.
   */
  static balance(spec: SimSpec): Cfg {
    const n = spec.competitors.length, dur = spec.durationSec;
    const cu = (spec.custom ?? {}) as Record<string, unknown>;
    const num = (v: unknown, lo: number, hi: number) => { const x = Number(v); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, Math.round(x))) : undefined; };
    const base = num(cu.startStrings, 6, 120) ?? (n <= 2 ? 40 : n <= 4 ? 30 : n <= 8 ? 22 : 16);
    const per = num(cu.perBounce, 1, 10);
    const speed = Math.min(900, Math.max(380, spec.params.speed ?? 520));
    const target = dur * 0.9;
    let best: Cfg | null = null, bestScore = Infinity;
    const starts = [1, 1.6, 2.4, 3.5].map((k) => Math.min(120, Math.round(base * k)));
    const pers = per ? [per] : [2, 4, 7];
    for (let k = 0; k < 6; k++) for (const start of starts) for (const perBounce of pers) {
      const cfg: Cfg = { start, perBounce, speed, seed: ((spec.seed >>> 0) + k * 7919) >>> 0 };
      const sim = new StringBattle(spec, cfg);
      const dt = 1 / 120;
      while (!sim.finished && sim.t < dur + 15) sim.step(dt);
      const outs = sim.fighters.filter((f) => f.out >= 0).map((f) => f.out).sort((a, b) => a - b);
      const end = sim.finished && sim.winnerLine !== 'MOST STRINGS LEFT' ? sim.finishT : dur + 30;
      // even spacing of the outs is ideal: first out after ~1/n of the battle, the last at the end
      let spread = 0;
      outs.forEach((t, i) => { spread += Math.abs(t - (target * (i + 1)) / Math.max(1, n - 1)); });
      const score = Math.abs(end - target) * 2 + spread / Math.max(1, outs.length) + (end > dur ? 20 : 0);
      if (score < bestScore) { bestScore = score; best = cfg; }
      if (bestScore < dur * 0.06) return best!;
    }
    return best!;
  }

  tie(f: Fighter, a: number, born = this.t) {
    if (f.strings.length >= this.maxStrings) return;
    f.strings.push({ a, ax: CX + Math.cos(a) * ARENA_R, ay: ARENA_Y + Math.sin(a) * ARENA_R, born });
    f.peak = Math.max(f.peak, f.strings.length);
  }

  /** Speed ramps up steadily over the battle (and harder in overtime) so it never drags. */
  speedNow() {
    const k = Math.min(1.6, this.t / Math.max(8, this.spec.durationSec));
    return this.speed0 * (1 + 1.1 * k) * (this.overtime ? 1.25 : 1);
  }

  get alive() { return this.fighters.filter((f) => f.out < 0); }

  physics(dt: number) {
    const live = this.alive;
    const sp = this.speedNow();
    for (const f of live) {
      const v = Math.hypot(f.vx, f.vy) || 1;
      f.vx = (f.vx / v) * sp; f.vy = (f.vy / v) * sp;
      f.x += f.vx * dt; f.y += f.vy * dt;
      const dx = f.x - CX, dy = f.y - ARENA_Y, d = Math.hypot(dx, dy);
      if (d + f.r > ARENA_R) {
        const nx = dx / d, ny = dy / d;
        f.x = CX + nx * (ARENA_R - f.r); f.y = ARENA_Y + ny * (ARENA_R - f.r);
        const dot = f.vx * nx + f.vy * ny;
        if (dot > 0) {
          f.vx -= 2 * dot * nx; f.vy -= 2 * dot * ny;
          // a tiny deterministic nudge so balls never settle into a repeating loop
          const rot = this.rng.range(-0.12, 0.12), c = Math.cos(rot), s = Math.sin(rot);
          [f.vx, f.vy] = [f.vx * c - f.vy * s, f.vx * s + f.vy * c];
          if (this.t > 0.3 && this.t - f.lastBounce > 0.08) {
            f.lastBounce = this.t; f.flash = 1;
            this.emit('bounce', 0.5);
            if (this.t < this.drySec && !this.overtime) {
              const a = Math.atan2(ny, nx);
              for (let k = 0; k < this.perBounce; k++) this.tie(f, a + (k - (this.perBounce - 1) / 2) * 0.05);
            }
          }
        }
      }
      this.measure('balls_in_arena', 'share of moments where every ball is inside the arena', d <= ARENA_R + 2);
    }
    // balls bump each other (equal mass), speeds are renormalised next step
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = a.r + b.r;
      if (d >= min || d === 0) continue;
      const nx = dx / d, ny = dy / d, ov = (min - d) / 2;
      a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      a.vx -= rel * nx; a.vy -= rel * ny; b.vx += rel * nx; b.vy += rel * ny;
      this.emit('bounce', 0.7);
    }
    // cuts: a ball touching a rival's string cuts it. A fan is lost by being swept through, one string at a
    // time (a quick run of plucks), not all at once: each ball cuts at most one string every CUT_GAP seconds.
    if (this.t > 0.5) for (const f of live) {
      if (this.t - f.lastCut < CUT_GAP) continue;
      let hit: { o: Fighter; i: number; d: number } | null = null;
      for (const o of live) {
        if (o === f) continue;
        for (let i = 0; i < o.strings.length; i++) {
          const s = o.strings[i];
          const d = segDist2(f.x, f.y, s.ax, s.ay, o.x, o.y);
          if (d <= f.r * f.r && (!hit || d < hit.d)) hit = { o, i, d };
        }
      }
      if (!hit) continue;
      const s = hit.o.strings[hit.i];
      hit.o.strings.splice(hit.i, 1); hit.o.cutFlash = 1; f.lastCut = this.t;
      this.snaps.push({ ax: s.ax, ay: s.ay, bx: hit.o.x, by: hit.o.y, t: this.t, color: hit.o.c.color });
      if (this.snaps.length > 400) this.snaps.shift();
      this.cutSound();
    }
    for (const f of live) {
      if (f.strings.length || f.out >= 0) continue;
      f.out = this.t; f.place = this.placeCounter--;
      this.burst(f.x, f.y, f.c.color, 40, 520);
      this.burst(f.x, f.y, '#ffffff', 14, 380);
      this.emit('death', 0.9);
    }
    for (const f of this.fighters) { f.flash = Math.max(0, f.flash - dt * 5); f.cutFlash = Math.max(0, f.cutFlash - dt * 4); }
    const left = this.alive;
    if (left.length <= 1) {
      const w = left[0] ?? [...this.fighters].sort((a, b) => b.out - a.out)[0];
      w.place = 1;
      this.ranks = this.rankNow(w);
      this.finish(w.c, 'LAST ONE HOLDING ON');
    }
  }

  cutSound() {
    if (this.t - this.lastCutSound < 0.035) return;
    this.lastCutSound = this.t;
    // a pluck climbing up the scale: a sweep through a fan plays a quick run
    const scale = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], pentatonic: [0, 2, 4, 7, 9], blues: [0, 3, 5, 6, 7, 10] }[this.spec.sound.scale] ?? [0, 2, 4, 7, 9];
    const deg = this.cutStep++ % (scale.length * 2);
    this.events.push({ t: this.t, kind: 'note', strength: 0.5, midi: this.spec.sound.root + 12 + scale[deg % scale.length] + 12 * Math.floor(deg / scale.length), dur: 0.18 });
  }

  rankNow(w?: Fighter) {
    const standing = this.fighters.filter((f) => f !== w && f.out < 0).sort((a, b) => b.strings.length - a.strings.length);
    const fallen = this.fighters.filter((f) => f !== w && f.out >= 0).sort((a, b) => b.out - a.out);
    return [...(w ? [w] : []), ...standing, ...fallen].map((f) => f.c);
  }

  timeUp() {
    // keep going (no new strings, faster) until the cuts decide it, up to 15 s extra
    if (this.alive.length > 1 && this.t < this.spec.durationSec + 15) { this.overtime = true; return; }
    const left = this.alive.sort((a, b) => b.strings.length - a.strings.length);
    this.ranks = this.rankNow(left[0]);
    this.finish(left[0]?.c ?? null, 'MOST STRINGS LEFT');
  }

  scoreboard() { return this.comps.map(() => ({ value: '', rank: 0 })); }

  drawWorld(ctx: SKRSContext2D) {
    const { accent, fg } = this.spec.palette;
    // arena: soft floor, glowing neon ring
    const g = ctx.createRadialGradient(CX, ARENA_Y, ARENA_R * 0.1, CX, ARENA_Y, ARENA_R);
    g.addColorStop(0, hexA(fg, 0.07)); g.addColorStop(1, hexA(fg, 0.02));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(CX, ARENA_Y, ARENA_R, 0, TAU); ctx.fill();
    ctx.save();
    ctx.shadowColor = accent; ctx.shadowBlur = 28; ctx.lineWidth = 8; ctx.strokeStyle = accent;
    ctx.beginPath(); ctx.arc(CX, ARENA_Y, ARENA_R + 4, 0, TAU); ctx.stroke();
    ctx.restore();

    const live = this.alive;
    // strings, in each country's colour
    ctx.lineCap = 'round';
    for (const f of live) {
      const low = f.strings.length <= 3;
      ctx.strokeStyle = low ? hexA('#ff4d4d', 0.6 + 0.4 * Math.abs(Math.sin(this.t * 10))) : hexA(f.c.color, 0.78);
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (const s of f.strings) { ctx.moveTo(s.ax, s.ay); ctx.lineTo(f.x, f.y); }
      ctx.stroke();
      // knots on the ring; new ones pop in
      for (const s of f.strings) {
        const k = Math.min(1, (this.t - s.born) / 0.25);
        ctx.fillStyle = f.c.color;
        ctx.beginPath(); ctx.arc(s.ax, s.ay, 4 + 5 * (1 - k), 0, TAU); ctx.fill();
      }
    }
    // cut strings snap: both halves whip back and fade
    this.snaps = this.snaps.filter((s) => this.t - s.t < 0.35);
    for (const s of this.snaps) {
      const k = (this.t - s.t) / 0.35;
      const mx = s.ax + (s.bx - s.ax) * 0.5, my = s.ay + (s.by - s.ay) * 0.5;
      ctx.strokeStyle = hexA(s.color, 0.8 * (1 - k)); ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(s.ax, s.ay); ctx.lineTo(s.ax + (mx - s.ax) * (1 - k), s.ay + (my - s.ay) * (1 - k));
      ctx.moveTo(s.bx, s.by); ctx.lineTo(s.bx + (mx - s.bx) * (1 - k), s.by + (my - s.by) * (1 - k));
      ctx.stroke();
      ctx.fillStyle = hexA('#ffffff', 0.9 * (1 - k));
      ctx.beginPath(); ctx.arc(mx, my, 6 * (1 - k) + 2, 0, TAU); ctx.fill();
    }
    // the fallen shrink away
    for (const f of this.fighters) {
      if (f.out < 0) continue;
      const k = (this.t - f.out) / 0.6;
      if (k < 1) flagBall(ctx, f.x, f.y, f.r * (1 + 0.4 * k), f.c, 1 - k, false);
    }
    for (const f of live) {
      // colour ring links the ball to its strings; it pulses red on the last few strings
      const low = f.strings.length <= 3;
      const beat = low ? 0.5 + 0.5 * Math.abs(Math.sin(this.t * 10)) : 0;
      ctx.save();
      ctx.shadowColor = low ? '#ff4d4d' : f.c.color; ctx.shadowBlur = 18 + 20 * (f.flash + beat);
      ctx.strokeStyle = low ? '#ff4d4d' : f.c.color; ctx.lineWidth = 7 + 3 * beat;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r + 5, 0, TAU); ctx.stroke();
      ctx.restore();
      flagBall(ctx, f.x, f.y, f.r, f.c, 1, false);
      if (f.cutFlash > 0) { ctx.fillStyle = `rgba(255,255,255,${0.45 * f.cutFlash})`; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, TAU); ctx.fill(); }
    }
  }

  /** One chip per country under the arena: flag, name and how many strings it still holds; crossed out when it's out. */
  drawScoreboard(ctx: SKRSContext2D) {
    if (this.finished && this.t - this.finishT > 0.8) return;
    const n = this.fighters.length;
    const perRow = n <= 4 ? n : Math.ceil(n / 2);
    const gap = 12, chipW = Math.min(250, (960 - gap * (perRow - 1)) / perRow), chipH = 78;
    this.fighters.forEach((f, i) => {
      const row = Math.floor(i / perRow), col = i % perRow;
      const inRow = Math.min(perRow, n - row * perRow);
      const x0 = CX - (inRow * (chipW + gap) - gap) / 2 + col * (chipW + gap), y0 = CHIP_Y + row * (chipH + 12);
      const out = f.out >= 0, low = !out && f.strings.length <= 3;
      ctx.save();
      ctx.globalAlpha = out ? 0.4 : 1;
      ctx.fillStyle = low ? hexA('#ff4d4d', 0.22) : 'rgba(255,255,255,0.08)';
      ctx.beginPath(); ctx.roundRect(x0, y0, chipW, chipH, 20); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = out ? 'rgba(255,255,255,0.2)' : f.c.color;
      ctx.beginPath(); ctx.roundRect(x0, y0, chipW, chipH, 20); ctx.stroke();
      const fr = 22;
      flagBall(ctx, x0 + 14 + fr, y0 + chipH / 2, fr, f.c, 1, false);
      ctx.textBaseline = 'middle';
      const count = String(f.strings.length);
      ctx.font = '900 34px Inter'; ctx.textAlign = 'right';
      const cw = ctx.measureText(count).width;
      ctx.fillStyle = low ? '#ff6b6b' : this.spec.palette.fg;
      if (!out) ctx.fillText(count, x0 + chipW - 16, y0 + chipH / 2 + 1);
      let size = 28; ctx.font = `800 ${size}px Inter`; ctx.textAlign = 'left';
      const room = chipW - (14 + fr * 2 + 12) - (out ? 16 : cw + 26);
      while (ctx.measureText(f.c.label).width > room && size > 14) { size -= 2; ctx.font = `800 ${size}px Inter`; }
      ctx.fillStyle = '#fff';
      const lx = x0 + 14 + fr * 2 + 12;
      ctx.fillText(f.c.label, lx, y0 + chipH / 2 + 1);
      if (out) {
        ctx.globalAlpha = 0.9; ctx.strokeStyle = '#ff4d4d'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(x0 + 10, y0 + chipH / 2); ctx.lineTo(x0 + chipW - 10, y0 + chipH / 2); ctx.stroke();
      }
      ctx.restore();
    });
  }

  focus() {
    const f = this.alive.sort((a, b) => a.strings.length - b.strings.length)[0];
    return f ? { x: f.x, y: f.y } : { x: CX, y: ARENA_Y };
  }

  ranking() { return this.ranks.length ? this.ranks : this.rankNow(this.fighters.find((f) => f.c === this.winner)); }
  outroSec() { return leaderboardOutro(this.comps.length, 0.8); }
  step(dt: number) { super.step(dt); leaderboardTicks(this, this.comps.length, 0.8); }
  drawEndCard(ctx: SKRSContext2D) { dataEndCard(this, ctx, this.winner, this.ranking(), 0.8); }
}

