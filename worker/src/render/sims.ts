import type { SKRSContext2D } from '@napi-rs/canvas';
import type { Competitor, SimSpec, SoundEvent } from './types.js';

export const W = 1080;
export const H = 1920;
export const CX = 540;
export const CY = 1020;
export const R = 430;

// ---------- small utilities ----------
export class Rng {
  private s: number;
  constructor(seed: number) {
    this.s = (seed >>> 0) || 1;
  }
  next() {
    // mulberry32
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number) {
    return a + (b - a) * this.next();
  }
}

const TAU = Math.PI * 2;
const wrapAngle = (a: number) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;

export function hexA(hex: string, a: number) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

interface Ball {
  x: number; y: number; vx: number; vy: number; r: number;
  team: number; alive: boolean; hp: number; score: number;
  trail: [number, number][];
  hitFlash: number;
}

interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number }

// ---------- base ----------
export abstract class Sim {
  t = 0;
  events: SoundEvent[] = [];
  particles: Particle[] = [];
  balls: Ball[] = [];
  finished = false;
  finishT = Infinity;
  winner: Competitor | null = null;
  winnerLine = '';
  bigText = '';
  twistApplied = false;
  twistT = -1;
  gx = 0;
  gy: number;
  baseSpeed: number;
  protected rng: Rng;
  protected lastSound = -1;

  constructor(public spec: SimSpec) {
    this.rng = new Rng(spec.seed);
    this.gy = spec.params.gravity ?? 0;
    this.baseSpeed = spec.params.speed ?? 600;
    if (spec.brand?.intro) this.events.push({ t: 0.05, kind: 'jingle', strength: 1 });
  }

  get comps() {
    return this.spec.competitors;
  }

  makeBall(team: number, x: number, y: number, r: number, speed = this.baseSpeed): Ball {
    const a = this.rng.range(0, TAU);
    return { x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r, team, alive: true, hp: this.spec.params.hp ?? 200, score: 0, trail: [], hitFlash: 0 };
  }

  emit(kind: SoundEvent['kind'], strength = 0.6) {
    // throttle bounces so dense sims stay musical
    if ((kind === 'bounce' || kind === 'flip') && this.t - this.lastSound < 0.045) return;
    if (kind === 'bounce' || kind === 'flip') this.lastSound = this.t;
    this.events.push({ t: this.t, kind, strength: Math.max(0, Math.min(1, strength)) });
  }

  burst(x: number, y: number, color: string, n: number, speed = 500) {
    for (let i = 0; i < n; i++) {
      const a = this.rng.range(0, TAU);
      const s = this.rng.range(speed * 0.2, speed);
      const max = this.rng.range(0.5, 1.2);
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: max, max, color, size: this.rng.range(4, 10) });
    }
  }

  finish(winner: Competitor | null, line: string, bigText = '') {
    if (this.finished) return;
    this.bigText = bigText || winner?.label || '';
    this.finished = true;
    this.finishT = this.t;
    this.winner = winner;
    this.winnerLine = line;
    this.emit('win', 1);
  }

  step(dt: number) {
    const tw = this.spec.twist;
    if (!this.twistApplied && tw.kind !== 'none' && this.t >= tw.atSec && !this.finished) {
      this.twistApplied = true;
      this.twistT = this.t;
      this.applyTwist();
      this.emit('twist', 1);
    }
    if (!this.finished) this.physics(dt);
    for (const p of this.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 600 * dt; p.vx *= 0.995; p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const b of this.balls) b.hitFlash = Math.max(0, b.hitFlash - dt * 4);
    this.t += dt;
    if (!this.finished && this.t >= this.spec.durationSec) this.timeUp();
  }

  /** Called when durationSec is hit before the sim resolves itself. */
  timeUp() {
    const board = this.scoreboard();
    let best = 0;
    board.forEach((b, i) => { if (b.rank > board[best].rank) best = i; });
    this.finish(this.comps[best] ?? null, 'TIME!');
  }

  recordTrails() {
    for (const b of this.balls) {
      if (!b.alive) continue;
      b.trail.push([b.x, b.y]);
      if (b.trail.length > 12) b.trail.shift();
    }
  }

  applyTwist() {
    const k = this.spec.twist.kind;
    if (k === 'gravity_flip') {
      this.gy = this.gy === 0 ? -900 : -this.gy;
    } else if (k === 'speed_up') {
      this.baseSpeed *= 1.5;
      for (const b of this.balls) { b.vx *= 1.5; b.vy *= 1.5; }
    } else if (k === 'chaos') {
      this.gx = this.rng.range(-700, 700);
      for (const b of this.balls) { b.vx += this.rng.range(-600, 600); b.vy += this.rng.range(-600, 600); }
    } else if (k === 'split') {
      const clones: Ball[] = [];
      for (const b of this.balls) if (b.alive) {
        const c = this.makeBall(b.team, b.x, b.y, b.r, Math.hypot(b.vx, b.vy));
        c.hp = b.hp; c.score = 0; clones.push(c);
      }
      this.balls.push(...clones);
    }
    // shrink_arena is handled by each template via arenaScale()
  }

  arenaScale() {
    if (this.spec.twist.kind !== 'shrink_arena' || !this.twistApplied) return 1;
    const k = Math.min(1, (this.t - this.twistT) / 2);
    return 1 - 0.3 * (k * k * (3 - 2 * k));
  }

  collideBalls(onHit?: (a: Ball, b: Ball, rel: number) => void) {
    const bs = this.balls;
    for (let i = 0; i < bs.length; i++) {
      const a = bs[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < bs.length; j++) {
        const b = bs[j];
        if (!b.alive) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy), min = a.r + b.r;
        if (d >= min || d === 0) continue;
        const nx = dx / d, ny = dy / d;
        const overlap = (min - d) / 2;
        a.x -= nx * overlap; a.y -= ny * overlap; b.x += nx * overlap; b.y += ny * overlap;
        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rel <= 0) continue;
        a.vx -= rel * nx; a.vy -= rel * ny; b.vx += rel * nx; b.vy += rel * ny;
        onHit?.(a, b, rel);
      }
    }
  }

  abstract physics(dt: number): void;
  abstract drawWorld(ctx: SKRSContext2D): void;
  /** value shown under each competitor; rank decides time-up winner */
  abstract scoreboard(): { value: string; rank: number }[];

  // ---------- drawing ----------
  draw(ctx: SKRSContext2D) {
    const { bg, fg, accent } = this.spec.palette;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(CX, CY, 50, CX, CY, 1100);
    g.addColorStop(0, hexA(accent, 0.10));
    g.addColorStop(1, hexA(bg, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = hexA(fg, 0.05);
    for (let y = 40; y < H; y += 60) for (let x = 30; x < W; x += 60) ctx.fillRect(x, y, 3, 3);

    this.drawWorld(ctx);

    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    this.drawHook(ctx);
    this.drawScoreboard(ctx);
    this.drawTwistBanner(ctx);
    if (this.finished) this.drawEndCard(ctx);
    this.drawBrand(ctx);
  }

  /** Where the mascot looks (screen coords). Formats with a camera override this. */
  focus(): { x: number; y: number } { return { x: CX, y: CY }; }

  /** Channel identity: intro sting, mascot host that reacts, catchphrase on the end card. */
  drawBrand(ctx: SKRSContext2D) {
    const b = this.spec.brand;
    if (!b) return;
    const t = this.t;
    // ---- intro sting: badge pops in the middle, then flies into the mascot's name tag
    if (b.intro && t < 0.9) {
      const k = Math.min(1, t / 0.3), out = Math.max(0, (t - 0.55) / 0.35);
      const pop = k < 1 ? 1 - Math.pow(1 - k, 3) * Math.cos(k * 6) : 1;
      const x = CX + (110 - CX) * out * out, y = 1000 + (1468 - 1000) * out * out, sc = (0.4 + 0.6 * pop) * (1 - 0.7 * out);
      ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.rotate(-0.05 * (1 - out));
      ctx.font = '900 84px Inter';
      const w = ctx.measureText(b.name.toUpperCase()).width + 90;
      ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 30;
      ctx.fillStyle = b.primary; ctx.beginPath(); ctx.roundRect(-w / 2, -66, w, 132, 38); ctx.fill();
      ctx.shadowBlur = 0; ctx.lineWidth = 8; ctx.strokeStyle = b.secondary; ctx.stroke();
      ctx.fillStyle = '#1a1206'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(b.name.toUpperCase(), 0, 4);
      ctx.restore();
    }
    // ---- mascot host
    if (b.mascot.enabled && t > 0.55) this.drawMascot(ctx, b);
    // ---- catchphrase under the end card
    if (this.finished && t > this.finishT + 0.6) {
      const k = Math.min(1, (t - this.finishT - 0.6) / 0.4);
      ctx.globalAlpha = k; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 36px Inter';
      const line = `${b.name.toUpperCase()}  ·  ${b.catchphrase}`;
      const lw = ctx.measureText(line).width + 56, lh = b.handle ? 112 : 70;
      ctx.fillStyle = 'rgba(10,10,10,0.82)'; ctx.beginPath(); ctx.roundRect(CX - lw / 2, 1540, lw, lh, 35); ctx.fill();
      ctx.fillStyle = b.primary; ctx.fillText(line, CX, 1575);
      if (b.handle) { ctx.font = '700 28px Inter'; ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillText(b.handle, CX, 1618); }
      ctx.globalAlpha = 1;
    }
  }

  drawMascot(ctx: SKRSContext2D, b: NonNullable<SimSpec['brand']>) {
    const t = this.t;
    const recent = (kinds: string[], win: number) => this.events.some((e) => kinds.includes(e.kind) && t - e.t >= 0 && t - e.t < win);
    const mood: 'idle' | 'gasp' | 'cheer' = this.finished ? 'cheer' : recent(['death', 'break', 'twist'], 0.9) ? 'gasp' : 'idle';
    const enter = Math.min(1, (t - 0.55) / 0.35);
    const r = 46;
    const bob = mood === 'cheer' ? -Math.abs(Math.sin(t * 9)) * 18 : mood === 'gasp' ? -6 : Math.sin(t * 3) * 4;
    const mx = 108, my = 1402 + bob + (1 - enter) * 160;
    const f = this.focus();
    const dx = f.x - mx, dy = f.y - my, dl = Math.hypot(dx, dy) || 1;
    ctx.save();
    // antenna
    ctx.strokeStyle = b.mascot.color; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(mx + 6, my - r + 4); ctx.quadraticCurveTo(mx + 14, my - r - 22, mx + 22, my - r - 26); ctx.stroke();
    ctx.shadowColor = b.secondary; ctx.shadowBlur = 18 + 10 * Math.sin(t * 6);
    ctx.fillStyle = b.secondary; ctx.beginPath(); ctx.arc(mx + 22, my - r - 28, 9, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    // body
    const sq = mood === 'cheer' ? 1 + 0.06 * Math.sin(t * 18) : 1;
    ctx.translate(mx, my); ctx.scale(1 / sq, sq); ctx.translate(-mx, -my);
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 8;
    ctx.fillStyle = b.mascot.color; ctx.beginPath(); ctx.arc(mx, my, r, 0, TAU); ctx.fill();
    ctx.shadowColor = 'transparent';
    const sh = ctx.createRadialGradient(mx - 16, my - 18, 4, mx, my, r);
    sh.addColorStop(0, 'rgba(255,255,255,0.45)'); sh.addColorStop(0.5, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(mx, my, r, 0, TAU); ctx.fill();
    // cheeks
    ctx.fillStyle = hexA(b.secondary, 0.45);
    ctx.beginPath(); ctx.ellipse(mx - 27, my + 12, 8, 5, 0, 0, TAU); ctx.ellipse(mx + 27, my + 12, 8, 5, 0, 0, TAU); ctx.fill();
    // eyes
    const blink = (t % 3.3) < 0.12 && mood === 'idle';
    for (const sx of [-15, 15]) {
      const ex = mx + sx, ey = my - 8;
      if (mood === 'cheer') {
        ctx.strokeStyle = '#1a1206'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(ex, ey + 4, 8, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
        continue;
      }
      const eh = blink ? 2 : mood === 'gasp' ? 17 : 14;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(ex, ey, 12, eh, 0, 0, TAU); ctx.fill();
      if (!blink) {
        ctx.fillStyle = '#1a1206';
        ctx.beginPath(); ctx.arc(ex + (dx / dl) * 4.5, ey + (dy / dl) * 5.5, mood === 'gasp' ? 4.5 : 6, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + (dx / dl) * 4.5 - 2, ey + (dy / dl) * 5.5 - 2.5, 1.8, 0, TAU); ctx.fill();
      }
      if (mood === 'gasp') { ctx.strokeStyle = '#1a1206'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(ex - 9, ey - 25 + (sx < 0 ? 2 : -2)); ctx.lineTo(ex + 9, ey - 25 + (sx < 0 ? -2 : 2)); ctx.stroke(); }
    }
    // mouth
    ctx.fillStyle = '#1a1206'; ctx.strokeStyle = '#1a1206'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    if (mood === 'gasp') { ctx.beginPath(); ctx.ellipse(mx, my + 18, 7, 9, 0, 0, TAU); ctx.fill(); }
    else if (mood === 'cheer') { ctx.beginPath(); ctx.moveTo(mx - 14, my + 10); ctx.quadraticCurveTo(mx, my + 34, mx + 14, my + 10); ctx.closePath(); ctx.fill(); }
    else { ctx.beginPath(); ctx.arc(mx, my + 8, 11, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke(); }
    ctx.restore();
    // name tag
    ctx.font = '900 22px Inter';
    const label = b.name.toUpperCase();
    const tw = ctx.measureText(label).width + 26;
    ctx.fillStyle = b.primary; ctx.beginPath(); ctx.roundRect(108 - tw / 2, 1458 + (1 - enter) * 160, tw, 34, 17); ctx.fill();
    ctx.fillStyle = '#1a1206'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, 108, 1476 + (1 - enter) * 160);
    // speech bubble at key moments
    const lines = this.spec.mascotLines ?? {};
    let say = '';
    if (t > 0.9 && t < 2.9) say = lines.start || 'Pick one!';
    if (this.twistApplied && t - this.twistT < 1.7 && !this.finished) say = lines.twist || 'Whoa!';
    if (this.finished && t > this.finishT + 0.2) say = lines.end || 'Called it?';
    if (say) {
      ctx.font = '800 30px Inter';
      const w = ctx.measureText(say).width + 40;
      const bx = 168, by = 1330 + bob * 0.5;
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.roundRect(bx, by, w, 58, 22); ctx.fill();
      ctx.beginPath(); ctx.moveTo(bx + 10, by + 40); ctx.lineTo(bx - 14, by + 66); ctx.lineTo(bx + 30, by + 52); ctx.fill();
      ctx.fillStyle = '#1a1206'; ctx.textAlign = 'left'; ctx.fillText(say, bx + 20, by + 30);
    }
  }

  drawBall(ctx: SKRSContext2D, b: Ball, label?: string, sub?: string) {
    const c = this.comps[b.team]?.color ?? '#fff';
    b.trail.forEach(([x, y], i) => {
      ctx.globalAlpha = (i / b.trail.length) * 0.35;
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(x, y, b.r * (0.4 + 0.6 * i / b.trail.length), 0, TAU); ctx.fill();
    });
    ctx.globalAlpha = 1;
    ctx.shadowColor = c; ctx.shadowBlur = 30;
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    if (b.hitFlash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${b.hitFlash * 0.7})`;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill();
    }
    ctx.lineWidth = Math.max(2, b.r * 0.08);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.stroke();
    if (label && b.r >= 26) {
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      let size = Math.min(b.r * 0.62, 44);
      ctx.font = `800 ${size}px Inter`;
      while (ctx.measureText(label).width > b.r * 1.7 && size > 12) { size -= 2; ctx.font = `800 ${size}px Inter`; }
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      const ly = sub ? b.y - size * 0.35 : b.y;
      ctx.strokeText(label, b.x, ly); ctx.fillText(label, b.x, ly);
      if (sub) {
        ctx.font = `700 ${Math.max(12, size * 0.75)}px Inter`;
        ctx.strokeText(sub, b.x, b.y + size * 0.6); ctx.fillText(sub, b.x, b.y + size * 0.6);
      }
    }
  }

  drawHook(ctx: SKRSContext2D) {
    const { fg, accent } = this.spec.palette;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    const size = 74;
    ctx.font = `900 ${size}px Inter`;
    // *word* -> accent colored
    let on = false;
    const words = this.spec.hook.split(/\s+/).map((w) => {
      if (w.startsWith('*')) on = true;
      const hi = on;
      if (/\*[!?.,:;]*$/.test(w)) on = false;
      return { text: w.replace(/\*/g, ''), hi };
    });
    const lines: (typeof words)[] = [[]];
    const maxW = 940;
    for (const w of words) {
      const cur = lines[lines.length - 1];
      const test = [...cur, w].map((x) => x.text).join(' ');
      if (ctx.measureText(test).width > maxW && cur.length) lines.push([w]); else cur.push(w);
    }
    const shown = lines.slice(0, 3);
    let y = 250;
    for (const line of shown) {
      const total = ctx.measureText(line.map((x) => x.text).join(' ')).width;
      let x = CX - total / 2;
      for (const w of line) {
        ctx.fillStyle = w.hi ? accent : fg;
        ctx.fillText(w.text, x, y);
        x += ctx.measureText(w.text + ' ').width;
      }
      y += size * 1.08;
    }
    if (this.spec.subtext) {
      ctx.textAlign = 'center';
      ctx.font = `600 38px Inter`;
      ctx.fillStyle = hexA(fg, 0.65);
      ctx.fillText(this.spec.subtext, CX, y + 4);
    }
  }

  drawScoreboard(ctx: SKRSContext2D) {
    const board = this.scoreboard();
    const n = this.comps.length;
    const perRow = n <= 4 ? n : Math.ceil(n / 2);
    const chipW = Math.min(240, 960 / perRow - 12);
    ctx.textBaseline = 'middle';
    this.comps.forEach((c, i) => {
      const row = Math.floor(i / perRow), col = i % perRow;
      const inRow = Math.min(perRow, n - row * perRow);
      const x0 = CX - (inRow * (chipW + 12) - 12) / 2 + col * (chipW + 12);
      const y0 = 1520 + row * 92;
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.beginPath(); ctx.roundRect(x0, y0, chipW, 78, 20); ctx.fill();
      ctx.fillStyle = c.color;
      ctx.beginPath(); ctx.arc(x0 + 30, y0 + 39, 14, 0, TAU); ctx.fill();
      ctx.font = `900 32px Inter`;
      const valueW = ctx.measureText(board[i]?.value ?? '').width;
      ctx.textAlign = 'left';
      ctx.fillStyle = this.spec.palette.fg;
      let size = 30;
      ctx.font = `700 ${size}px Inter`;
      const label = c.label;
      while (ctx.measureText(label).width > chipW - 54 - valueW - 30 && size > 14) { size -= 2; ctx.font = `700 ${size}px Inter`; }
      ctx.fillText(label, x0 + 54, y0 + 40);
      ctx.textAlign = 'right';
      ctx.font = `900 32px Inter`;
      ctx.fillText(board[i]?.value ?? '', x0 + chipW - 18, y0 + 40);
    });
  }

  drawTwistBanner(ctx: SKRSContext2D) {
    if (!this.twistApplied) return;
    const dt = this.t - this.twistT;
    if (dt > 0 && dt < 0.4) {
      ctx.fillStyle = `rgba(255,255,255,${0.35 * (1 - dt / 0.4)})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (dt > 2.2) return;
    const s = dt < 0.25 ? 0.6 + 1.6 * dt : dt > 1.9 ? Math.max(0, 1 - (dt - 1.9) / 0.3) : 1;
    ctx.save();
    ctx.translate(CX, 560); ctx.scale(s, s); ctx.rotate(-0.04);
    ctx.font = `900 64px Inter`;
    const text = this.spec.twist.banner.toUpperCase();
    const w = ctx.measureText(text).width + 70;
    ctx.fillStyle = this.spec.palette.accent;
    ctx.beginPath(); ctx.roundRect(-w / 2, -56, w, 112, 30); ctx.fill();
    ctx.fillStyle = this.spec.palette.bg;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 0, 4);
    ctx.restore();
  }

  drawEndCard(ctx: SKRSContext2D) {
    const k = Math.min(1, (this.t - this.finishT) / 0.4);
    ctx.fillStyle = `rgba(0,0,0,${0.6 * k})`;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = k;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.font = `800 46px Inter`;
    ctx.fillText(this.winnerLine, CX, 840);
    if (this.bigText) {
      const color = this.winner?.color ?? this.spec.palette.accent;
      let size = 130;
      ctx.font = `900 ${size}px Inter`;
      while (ctx.measureText(this.bigText).width > 960 && size > 50) { size -= 6; ctx.font = `900 ${size}px Inter`; }
      ctx.fillStyle = color;
      ctx.shadowColor = color; ctx.shadowBlur = 40;
      ctx.fillText(this.bigText, CX, 970);
      ctx.shadowBlur = 0;
    }
    ctx.fillStyle = '#fff';
    ctx.font = `700 44px Inter`;
    ctx.fillText(this.spec.endCard, CX, 1110);
    ctx.globalAlpha = 1;
  }
}

// ---------- 1. Ring escape ----------
interface Ring { r: number; angle: number; spin: number; broken: boolean; color: string }

export class RingEscape extends Sim {
  rings: Ring[] = [];
  gapHalf: number;
  constructor(spec: SimSpec) {
    super(spec);
    if (spec.params.gravity === undefined) this.gy = 900;
    const n = spec.params.rings ?? 10;
    this.gapHalf = ((spec.params.gapDeg ?? 40) * Math.PI) / 360;
    const spin = spec.params.spin ?? 1.1;
    for (let i = 0; i < n; i++) {
      const r = 110 + ((R - 110) * i) / Math.max(1, n - 1);
      this.rings.push({ r, angle: this.rng.range(0, TAU), spin: spin * (i % 2 ? -1 : 1) * (1 + i * 0.04), broken: false, color: i % 2 ? spec.palette.accent : spec.palette.fg });
    }
    this.comps.forEach((_, i) => this.balls.push(this.makeBall(i, CX + this.rng.range(-20, 20), CY + this.rng.range(-20, 20), 20)));
  }

  applyTwist() {
    if (this.spec.twist.kind === 'shrink_arena') { for (const r of this.rings) r.spin *= -2; return; }
    super.applyTwist();
  }

  physics(dt: number) {
    for (const ring of this.rings) ring.angle += ring.spin * dt;
    const k = this.rings.findIndex((r) => !r.broken);
    if (k < 0) return;
    const ring = this.rings[k];
    for (const b of this.balls) {
      b.vx += this.gx * dt; b.vy += this.gy * dt;
      b.x += b.vx * dt; b.y += b.vy * dt;
      const dx = b.x - CX, dy = b.y - CY, d = Math.hypot(dx, dy);
      if (d + b.r < ring.r) continue;
      const rel = wrapAngle(Math.atan2(dy, dx) - ring.angle);
      const fits = Math.abs(rel) < this.gapHalf - Math.asin(Math.min(1, b.r / ring.r));
      if (fits) {
        if (d - b.r > ring.r) {
          ring.broken = true;
          b.score++;
          this.emit('break', 0.9);
          for (let i = 0; i < 40; i++) {
            const a = this.rng.range(0, TAU);
            this.burst(CX + Math.cos(a) * ring.r, CY + Math.sin(a) * ring.r, ring.color, 1, 350);
          }
          if (this.rings.every((r) => r.broken)) {
            const best = this.balls.reduce((m, x) => (x.score > m.score ? x : m), this.balls[0]);
            if (this.comps.length > 1) this.finish(this.comps[best.team], 'MOST RINGS BROKEN');
            else this.finish(this.comps[0], `ALL ${this.rings.length} RINGS IN ${this.t.toFixed(1)}s`, 'ESCAPED!');
          }
          return;
        }
        continue;
      }
      const nx = dx / d, ny = dy / d;
      const vn = b.vx * nx + b.vy * ny;
      if (vn > 0) {
        b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny;
        // keep it lively: never slower than base speed after a bounce
        const sp = Math.hypot(b.vx, b.vy);
        if (sp < this.baseSpeed) { b.vx *= this.baseSpeed / sp; b.vy *= this.baseSpeed / sp; }
        b.r = Math.min(60, b.r + (this.spec.params.growth ?? 0));
        b.hitFlash = 1;
        this.emit('bounce', Math.min(1, vn / 1200));
      }
      b.x = CX + nx * (ring.r - b.r); b.y = CY + ny * (ring.r - b.r);
    }
    this.collideBalls((a, b, rel) => { this.emit('bounce', rel / 1500); a.hitFlash = b.hitFlash = 1; });
  }

  drawWorld(ctx: SKRSContext2D) {
    const kActive = this.rings.findIndex((r) => !r.broken);
    this.rings.forEach((ring, i) => {
      if (ring.broken) return;
      ctx.strokeStyle = ring.color;
      ctx.globalAlpha = i === kActive ? 1 : 0.55;
      ctx.lineWidth = i === kActive ? 9 : 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(CX, CY, ring.r, ring.angle + this.gapHalf, ring.angle - this.gapHalf + TAU);
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
    this.recordTrails();
    for (const b of this.balls) this.drawBall(ctx, b);
  }

  scoreboard() {
    const total = this.rings.length;
    const broken = this.rings.filter((r) => r.broken).length;
    if (this.comps.length === 1) return [{ value: `${broken}/${total}`, rank: broken }];
    return this.comps.map((_, i) => {
      const s = this.balls.filter((b) => b.team === i).reduce((m, b) => m + b.score, 0);
      return { value: String(s), rank: s };
    });
  }
}

// ---------- 2. Battle royale ----------
export class BattleRoyale extends Sim {
  lastHit = new Map<string, number>();
  constructor(spec: SimSpec) {
    super(spec);
    const n = this.comps.length;
    const r = n <= 4 ? 58 : n <= 6 ? 50 : 42;
    this.comps.forEach((_, i) => {
      const a = (i / n) * TAU - Math.PI / 2;
      this.balls.push(this.makeBall(i, CX + Math.cos(a) * 240, CY + Math.sin(a) * 240, r));
    });
  }

  physics(dt: number) {
    const ar = R * this.arenaScale();
    for (const b of this.balls) {
      if (!b.alive) continue;
      b.vx += this.gx * dt; b.vy += this.gy * dt;
      b.x += b.vx * dt; b.y += b.vy * dt;
      const dx = b.x - CX, dy = b.y - CY, d = Math.hypot(dx, dy);
      if (d + b.r > ar) {
        const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
        if (vn > 0) { b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny; this.emit('bounce', 0.35); }
        b.x = CX + nx * (ar - b.r); b.y = CY + ny * (ar - b.r);
      }
      const sp = Math.hypot(b.vx, b.vy);
      if (sp < this.baseSpeed * 0.8) { b.vx *= (this.baseSpeed * 0.8) / sp; b.vy *= (this.baseSpeed * 0.8) / sp; }
    }
    this.collideBalls((a, b, rel) => {
      if (a.team === b.team || rel < 150) return;
      // pair cooldown: resting contacts must not drain HP every substep
      const key = `${this.balls.indexOf(a)}:${this.balls.indexOf(b)}`;
      if (this.t - (this.lastHit.get(key) ?? -1) < 0.25) return;
      this.lastHit.set(key, this.t);
      const dmgA = Math.max(1, Math.round((1 + rel / 420) * this.rng.range(0.6, 1.5)));
      const dmgB = Math.max(1, Math.round((1 + rel / 420) * this.rng.range(0.6, 1.5)));
      a.hp -= dmgB; b.hp -= dmgA; a.hitFlash = b.hitFlash = 1;
      // never a double knockout: if this hit would end everyone, the tougher one survives on 1 HP
      const others = this.balls.some((x) => x.alive && x !== a && x !== b);
      if (!others && a.hp <= 0 && b.hp <= 0) { const keep = a.hp >= b.hp ? a : b; keep.hp = 1; }
      this.emit('bounce', Math.min(1, rel / 1200));
      for (const x of [a, b]) if (x.hp <= 0 && x.alive) {
        x.alive = false; x.hp = 0;
        this.burst(x.x, x.y, this.comps[x.team].color, 60, 700);
        this.emit('death', 1);
      }
      const teams = new Set(this.balls.filter((x) => x.alive).map((x) => x.team));
      if (teams.size <= 1) {
        const t = [...teams][0];
        this.finish(t === undefined ? null : this.comps[t], 'LAST ONE STANDING');
      }
    });
  }

  drawWorld(ctx: SKRSContext2D) {
    const ar = R * this.arenaScale();
    ctx.strokeStyle = this.spec.palette.fg; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(CX, CY, ar + 4, 0, TAU); ctx.stroke();
    this.recordTrails();
    for (const b of this.balls) if (b.alive) this.drawBall(ctx, b, this.comps[b.team].label, String(Math.max(0, b.hp)));
  }

  scoreboard() {
    return this.comps.map((_, i) => {
      const hp = this.balls.filter((b) => b.team === i && b.alive).reduce((m, b) => m + b.hp, 0);
      return { value: hp > 0 ? String(hp) : 'OUT', rank: hp };
    });
  }
}

// ---------- 3. Growth bounce ----------
export class GrowthBounce extends Sim {
  bounces = 0;
  constructor(spec: SimSpec) {
    super(spec);
    if (spec.params.gravity === undefined) this.gy = 1400;
    this.comps.forEach((_, i) => this.balls.push(this.makeBall(i, CX + this.rng.range(-120, 120), CY - 150 + this.rng.range(-60, 60), 20)));
  }

  physics(dt: number) {
    const ar = R * this.arenaScale();
    const growth = this.spec.params.growth ?? 6;
    for (const b of this.balls) {
      b.vx += this.gx * dt; b.vy += this.gy * dt;
      b.x += b.vx * dt; b.y += b.vy * dt;
      const dx = b.x - CX, dy = b.y - CY, d = Math.hypot(dx, dy) || 1;
      if (d + b.r > ar) {
        const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
        if (vn > 0) {
          b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny;
          const sp = Math.hypot(b.vx, b.vy);
          if (sp < this.baseSpeed) { b.vx *= this.baseSpeed / sp; b.vy *= this.baseSpeed / sp; }
          b.r += growth; b.score++; this.bounces++; b.hitFlash = 1;
          this.emit('bounce', 0.4 + Math.min(0.6, b.r / ar));
        }
        b.x = CX + nx * (ar - b.r); b.y = CY + ny * (ar - b.r);
      }
    }
    this.collideBalls((a, b) => { a.hitFlash = b.hitFlash = 1; this.emit('bounce', 0.5); });
    const area = this.balls.reduce((m, b) => m + b.r * b.r, 0) / (ar * ar);
    const biggest = this.balls.reduce((m, b) => (b.r > m.r ? b : m), this.balls[0]);
    if (biggest.r >= ar * 0.92 || area > 0.75) {
      if (this.comps.length > 1) this.finish(this.comps[biggest.team], 'BIGGEST BALL');
      else this.finish(this.comps[0], 'IT FILLED THE CIRCLE IN', `${this.bounces} BOUNCES`);
    }
  }

  drawWorld(ctx: SKRSContext2D) {
    const ar = R * this.arenaScale();
    ctx.strokeStyle = this.spec.palette.fg; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(CX, CY, ar + 4, 0, TAU); ctx.stroke();
    this.recordTrails();
    for (const b of this.balls) this.drawBall(ctx, b, this.comps.length > 1 ? this.comps[b.team].label : String(b.score));
  }

  scoreboard() {
    return this.comps.map((_, i) => {
      const b = this.balls.find((x) => x.team === i)!;
      return { value: `${b.score}`, rank: b.r };
    });
  }
}

// ---------- 4. Territory war ----------
export class TerritoryWar extends Sim {
  g: number;
  cell: number;
  grid: Int8Array;
  x0 = CX - R; y0 = CY - R; side = R * 2;
  flips: number[] = [];
  constructor(spec: SimSpec) {
    super(spec);
    this.gy = 0;
    this.g = spec.params.grid ?? 26;
    this.cell = this.side / this.g;
    this.grid = new Int8Array(this.g * this.g);
    const n = this.comps.length;
    const seeds = this.comps.map((_, i) => {
      const a = (i / n) * TAU + 0.3;
      return [CX + Math.cos(a) * R * 0.55, CY + Math.sin(a) * R * 0.55];
    });
    for (let gy = 0; gy < this.g; gy++) for (let gx = 0; gx < this.g; gx++) {
      const cx = this.x0 + (gx + 0.5) * this.cell, cy = this.y0 + (gy + 0.5) * this.cell;
      let best = 0, bd = Infinity;
      seeds.forEach(([sx, sy], i) => { const d = (sx - cx) ** 2 + (sy - cy) ** 2; if (d < bd) { bd = d; best = i; } });
      this.grid[gy * this.g + gx] = best;
    }
    // each team's ball starts inside ITS OWN territory and eats outward
    const per = spec.params.ballsPerTeam ?? 2;
    seeds.forEach(([sx, sy], i) => { for (let k = 0; k < per; k++) this.balls.push(this.makeBall(i, sx, sy, 17, spec.params.speed ?? 950)); });
    this.flips = new Array(this.balls.length).fill(0);
  }

  owner(px: number, py: number) {
    const gx = Math.floor((px - this.x0) / this.cell), gy = Math.floor((py - this.y0) / this.cell);
    if (gx < 0 || gy < 0 || gx >= this.g || gy >= this.g) return { idx: -1, team: -1 };
    const idx = gy * this.g + gx;
    return { idx, team: this.grid[idx] };
  }

  applyTwist() {
    if (this.spec.twist.kind === 'gravity_flip' || this.spec.twist.kind === 'shrink_arena') {
      this.baseSpeed *= 1.5; for (const b of this.balls) { b.vx *= 1.5; b.vy *= 1.5; } return;
    }
    super.applyTwist();
    if (this.spec.twist.kind === 'chaos') this.gx = 0;
  }

  physics(dt: number) {
    const power = this.spec.params.power ?? 3;
    this.balls.forEach((b, bi) => {
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x - b.r < this.x0) { b.x = this.x0 + b.r; b.vx = Math.abs(b.vx); }
      if (b.x + b.r > this.x0 + this.side) { b.x = this.x0 + this.side - b.r; b.vx = -Math.abs(b.vx); }
      if (b.y - b.r < this.y0) { b.y = this.y0 + b.r; b.vy = Math.abs(b.vy); }
      if (b.y + b.r > this.y0 + this.side) { b.y = this.y0 + this.side - b.r; b.vy = -Math.abs(b.vy); }
      // probe the four edges of the ball
      const probes: [number, number, 'x' | 'y'][] = [[b.r, 0, 'x'], [-b.r, 0, 'x'], [0, b.r, 'y'], [0, -b.r, 'y']];
      for (const [ox, oy, axis] of probes) {
        const o = this.owner(b.x + ox, b.y + oy);
        if (o.idx < 0 || o.team === b.team) continue;
        this.grid[o.idx] = b.team;
        this.emit('flip', 0.45);
        // bulldoze: only bounce back every `power` captures -> bigger territory swings
        this.flips[bi] = (this.flips[bi] ?? 0) + 1;
        if (this.flips[bi] % power !== 0) continue;
        if (axis === 'x') b.vx = ox > 0 ? -Math.abs(b.vx) : Math.abs(b.vx);
        else b.vy = oy > 0 ? -Math.abs(b.vy) : Math.abs(b.vy);
        // tiny angle jitter avoids endless loops
        const a = Math.atan2(b.vy, b.vx) + this.rng.range(-0.05, 0.05), sp = Math.hypot(b.vx, b.vy);
        b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp;
      }
    });
    while (this.flips.length < this.balls.length) this.flips.push(0);
    const counts = this.counts();
    const alive = counts.filter((c) => c > 0).length;
    if (alive <= 1) {
      const t = counts.findIndex((c) => c > 0);
      this.finish(this.comps[t], 'TOTAL TAKEOVER');
    }
  }

  counts() {
    const c = new Array(this.comps.length).fill(0);
    for (const v of this.grid) c[v]++;
    return c;
  }

  drawWorld(ctx: SKRSContext2D) {
    for (let gy = 0; gy < this.g; gy++) for (let gx = 0; gx < this.g; gx++) {
      ctx.fillStyle = this.comps[this.grid[gy * this.g + gx]].color;
      ctx.fillRect(this.x0 + gx * this.cell, this.y0 + gy * this.cell, this.cell + 0.5, this.cell + 0.5);
    }
    ctx.strokeStyle = this.spec.palette.fg; ctx.lineWidth = 8;
    ctx.strokeRect(this.x0 - 4, this.y0 - 4, this.side + 8, this.side + 8);
    this.recordTrails();
    for (const b of this.balls) {
      // a team's ball is drawn dark-ringed so it shows on its own color
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill();
      ctx.lineWidth = 5; ctx.strokeStyle = this.spec.palette.bg;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.stroke();
      ctx.fillStyle = this.comps[b.team].color;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.5, 0, TAU); ctx.fill();
    }
  }

  scoreboard() {
    const c = this.counts(), total = this.g * this.g;
    return c.map((v) => ({ value: `${Math.round((v / total) * 100)}%`, rank: v }));
  }
}

