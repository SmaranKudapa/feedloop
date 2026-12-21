import type { SKRSContext2D } from '@napi-rs/canvas';
import { Box, Circle, Edge, Vec2, World, type Body } from 'planck';
import { countryOutline, flagImage, pointInRing, outlineArea } from './assets.js';
import { MELODIES, toMidi } from './melodies.js';
import { CX, H, hexA, Rng, Sim, W } from './sims.js';
import type { Competitor, SimSpec } from './types.js';

const TAU = Math.PI * 2;
const S = 40; // px per physics metre
const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const easeBack = (t: number) => { const c = 1.6; t = Math.min(1, Math.max(0, t)) - 1; return 1 + (c + 1) * t * t * t + c * t * t; };

// ---------------------------------------------------------------- shared drawing
export function flagBall(ctx: SKRSContext2D, x: number, y: number, r: number, c: Competitor, alpha = 1, label = true) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = r * 0.5; ctx.shadowOffsetY = r * 0.15;
  ctx.fillStyle = c.color;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.shadowColor = 'transparent';
  const img = flagImage(c.code);
  if (img) {
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
    ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.05, x, y, r * 1.05);
  g.addColorStop(0, 'rgba(255,255,255,0.45)'); g.addColorStop(0.45, 'rgba(255,255,255,0.05)'); g.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.lineWidth = Math.max(2, r * 0.07); ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
  if (label && r >= 15) {
    const size = Math.max(15, Math.min(30, r * 0.5));
    ctx.font = `800 ${size}px Inter`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.fillStyle = '#fff';
    ctx.strokeText(c.label, x, y + r + 4); ctx.fillText(c.label, x, y + r + 4);
  }
  ctx.restore();
}

export function textFit(ctx: SKRSContext2D, text: string, weight: number, size: number, maxW: number) {
  ctx.font = `${weight} ${size}px Inter`;
  while (ctx.measureText(text).width > maxW && size > 14) { size -= 2; ctx.font = `${weight} ${size}px Inter`; }
  return size;
}

// ---------------------------------------------------------------- data-format ending: winner, then the full leaderboard
// Owner's choice (Dec 2026): fact videos end with every country's final place and its real value,
// shown briefly (1.5 s once complete), instead of only the winner.
const WINNER_HOLD = 1.2; // winner card alone before the leaderboard slides in
const ROW_STAGGER = 0.08; // rows appear one after another, last place first
// full board on screen after its last row appears: a quick final look (owner, Dec 2026: 1.5 s, the longer holds dragged)
const boardHold = (_n: number) => 1.5;
const boardStart = (delay: number) => delay + WINNER_HOLD;
/** Seconds after the result that a data format keeps running: winner card, row reveal, then the hold. */
export const leaderboardOutro = (n: number, delay = 0) => boardStart(delay) + 0.35 + n * ROW_STAGGER + boardHold(n);

/** Soft tick for each leaderboard row as it appears (call every step once finished). */
export function leaderboardTicks(sim: Sim, n: number, delay = 0) {
  if (!sim.finished) return;
  const s = sim as Sim & { lbTicks?: number };
  const due = Math.floor((sim.t - sim.finishT - boardStart(delay) - 0.35) / ROW_STAGGER) + 1;
  const next = Math.min(n, due);
  while ((s.lbTicks ?? 0) < next) { s.lbTicks = (s.lbTicks ?? 0) + 1; sim.emit('thunk', 0.22); }
}

const compactNum = (n: number) => {
  const a = Math.abs(n);
  const short = (v: number, suf: string) => `${Number(v.toPrecision(3))}${suf}`;
  if (a >= 1e12) return short(n / 1e12, 'T');
  if (a >= 1e9) return short(n / 1e9, 'B');
  if (a >= 1e6) return short(n / 1e6, 'M');
  if (a >= 1e4) return short(n / 1e3, 'K');
  return Number.isInteger(n) ? n.toLocaleString('en-US') : String(Number(n.toPrecision(2)));
};
/**
 * The value shown on a leaderboard row. Word units are dropped ("3 languages" -> "3") because the
 * header already names the stat; in the two-column layout big numbers are shortened ("9.98M km²").
 */
function boardValue(c: Competitor, unit: string | undefined, compact: boolean) {
  if (!c.statText) return '';
  const wordUnit = !!unit && /^[a-z]+$/i.test(unit);
  if (compact && typeof c.stat === 'number') {
    if (unit === 'USD') return `$${compactNum(c.stat)}`;
    return wordUnit || !unit ? compactNum(c.stat) : `${compactNum(c.stat)} ${unit}`;
  }
  return wordUnit ? c.statText.replace(new RegExp(`\\s*${unit}$`, 'i'), '') : c.statText;
}

/** End card for data formats: the winner for a beat, then every competitor's final place and real value. */
export function dataEndCard(sim: Sim, ctx: SKRSContext2D, winner: Competitor | null, ranking: Competitor[], delay = 0) {
  const since = sim.t - sim.finishT - delay;
  const k = Math.min(1, since / 0.4);
  if (k <= 0) return;
  ctx.fillStyle = hexA(sim.spec.palette.bg, k); ctx.fillRect(0, 0, W, H);
  if (!winner) return;
  const b = Math.min(1, Math.max(0, (since - WINNER_HOLD) / 0.35)); // 0 = winner card, 1 = leaderboard
  ctx.save();
  if (b < 1) {
    ctx.globalAlpha = k * (1 - b);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const r = 120 * easeBack(k);
    flagBall(ctx, CX, 820 - 120 * b, Math.max(1, r), winner, 1, false);
    textFit(ctx, winner.label.toUpperCase(), 900, 96, 960); ctx.fillStyle = '#fff'; ctx.fillText(winner.label.toUpperCase(), CX, 1010 - 120 * b);
    if (sim.spec.stat && winner.statText) {
      ctx.font = '700 40px Inter'; ctx.fillStyle = sim.spec.palette.accent;
      ctx.fillText(winner.statText, CX, 1090 - 120 * b);
    }
  }
  if (b > 0) { ctx.globalAlpha = b; drawLeaderboard(sim, ctx, ranking, since - WINNER_HOLD - 0.35); }
  ctx.restore();
}

function drawLeaderboard(sim: Sim, ctx: SKRSContext2D, ranking: Competitor[], tr: number) {
  const { accent, fg } = sim.spec.palette;
  const st = sim.spec.stat;
  const n = ranking.length;
  if (!n) return;
  // layout: header, then rows; kept clear of the hook band, the mascot (bottom-left) and the
  // platform buttons on the right edge of Shorts/TikTok/Reels
  const top = 300, bottom = 1330;
  const cols = n > 15 ? 2 : 1, rows = Math.ceil(n / cols);
  const rowH = Math.min(92, (bottom - top) / rows);
  const y0 = top + ((bottom - top) - rowH * rows) / 2;
  const colW = cols === 1 ? 860 : 470, gap = 20;
  const x0 = (W - (colW * cols + gap * (cols - 1))) / 2;
  const header = (st?.label || 'Final standings').toUpperCase();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = accent; textFit(ctx, header, 900, 64, 900);
  ctx.fillText(header, CX, y0 - 70);
  const medal = ['#ffd166', '#d9dde3', '#e0a96d'];
  const fs = Math.min(42, rowH * 0.44);
  // one name size and one value size for the whole board (uneven rows look messy): the widest decides
  const rankW = fs * 1.5, fr = Math.min(30, rowH * 0.34);
  const nameOff = 14 + rankW + 18 + fr * 2 + 16, inner = colW - 18 - nameOff;
  const vals = ranking.map((c) => (st ? boardValue(c, st.unit, cols > 1) : ''));
  let valFs = fs; for (const v of vals) if (v) valFs = Math.min(valFs, textFit(ctx, v, 800, fs, inner * 0.55));
  ctx.font = `800 ${valFs}px Inter`;
  const vws = vals.map((v) => (v ? ctx.measureText(v).width : 0));
  const valW = Math.max(0, ...vws);
  let nameFs = fs; for (const c of ranking) nameFs = Math.min(nameFs, textFit(ctx, c.label, 800, fs, inner - (valW ? valW + 20 : 0)));
  ranking.forEach((c, i) => {
    const place = i + 1;
    const appear = (n - place) * ROW_STAGGER; // last place first, the winner lands last
    const a = Math.min(1, Math.max(0, (tr - appear) / 0.25));
    if (a <= 0) return;
    const col = Math.floor(i / rows), row = i % rows;
    const x = x0 + col * (colW + gap) + (1 - ease(a)) * 120, y = y0 + row * rowH + rowH / 2;
    ctx.save(); ctx.globalAlpha *= a;
    ctx.fillStyle = place === 1 ? hexA(medal[0], 0.22) : hexA(fg, row % 2 ? 0.04 : 0.08);
    ctx.beginPath(); ctx.roundRect(x, y - rowH / 2 + 3, colW, rowH - 6, Math.min(18, rowH / 3)); ctx.fill();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right'; ctx.font = `900 ${fs}px Inter`; ctx.fillStyle = medal[i] ?? hexA(fg, 0.75);
    ctx.fillText(`${place}`, x + 14 + rankW, y);
    flagBall(ctx, x + 14 + rankW + 18 + fr, y, fr, c, 1, false);
    if (vals[i]) { ctx.font = `800 ${valFs}px Inter`; ctx.fillStyle = place === 1 ? medal[0] : accent; ctx.fillText(vals[i], x + colW - 18, y); }
    ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = `800 ${nameFs}px Inter`;
    ctx.fillText(c.label, x + nameOff, y);
    ctx.restore();
  });
}

/** Map a stat to radii (area-proportional) inside [rmin, rmax]. */
export function statRadii(comps: Competitor[], rmin: number, rmax: number) {
  const v = comps.map((c) => (c.stat && c.stat > 0 ? Math.sqrt(c.stat) : NaN));
  const ok = v.filter((x) => !Number.isNaN(x));
  if (!ok.length) return comps.map(() => (rmin + rmax) / 2);
  const lo = Math.min(...ok), hi = Math.max(...ok);
  return v.map((x) => (Number.isNaN(x) ? (rmin + rmax) / 2 : hi === lo ? (rmin + rmax) / 2 : rmin + ((x - lo) / (hi - lo)) * (rmax - rmin)));
}

// ================================================================ 1. Stat arena (sumo)
interface Fighter {
  c: Competitor; idx: number; body: Body | null; r: number; out: number; nextDash: number; place: number;
  // viewer cues only (never feed back into the physics, so a spec renders the same fight as before)
  power: number; // 0..1 from the stat: bigger stat = heavier = harder to push
  lastDash: number; dashT: number; dashDir: [number, number]; dashLen: number; // dashLen: gap to the target's edge
  trail: [number, number][]; trailT: number;
}

// ---- Data showdown viewer cues (owner, Dec 2026: "arrows and indications for where the balls are going and how much power they have")
const AIM_SEC = 0.4; // aim arrow shows this long before a dash
const LAUNCH_SEC = 0.55; // solid arrow fades out over this after a dash
const TRAIL_PTS = 14, TRAIL_DT = 1 / 30;
/** Power colour: cool blue (weak) -> yellow -> hot red (strong). */
function powerColor(p: number) {
  const stops: [number, number, number][] = [[76, 201, 240], [255, 209, 102], [255, 77, 77]];
  const x = Math.min(1, Math.max(0, p)) * 2, i = Math.min(1, Math.floor(x)), k = x - i;
  const [a, b] = [stops[i], stops[i + 1]];
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * k)},${Math.round(a[1] + (b[1] - a[1]) * k)},${Math.round(a[2] + (b[2] - a[2]) * k)})`;
}
function arrow(ctx: SKRSContext2D, x: number, y: number, dx: number, dy: number, len: number, w: number, color: string, alpha: number, solid: boolean) {
  if (len < w * 2 || alpha <= 0.01) return;
  const head = Math.min(len * 0.5, w * 2.4 + 8), ex = x + dx * len, ey = y + dy * len, bx = ex - dx * head, by = ey - dy * head;
  const nx = -dy, ny = dx;
  ctx.save(); ctx.globalAlpha = alpha; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const shape = () => {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(bx, by); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(bx + nx * head * 0.75, by + ny * head * 0.75); ctx.lineTo(bx - nx * head * 0.75, by - ny * head * 0.75); ctx.closePath();
  };
  if (!solid) ctx.setLineDash([w * 1.4, w * 1.1]);
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = w + 5; shape(); ctx.stroke(); ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = w; shape(); ctx.setLineDash([]); ctx.fillStyle = color; ctx.fill();
  ctx.restore();
}

export class StatArena extends Sim {
  world = new World({ gravity: new Vec2(0, 0) });
  fighters: Fighter[] = [];
  platform = 520;
  overtime = false;
  shrinkRate: number;
  dashPower = 1;
  placeCounter: number;
  podium: Competitor[] = [];
  cy = 980;
  impacts: { x: number; y: number; t: number; k: number }[] = [];

  constructor(spec: SimSpec) {
    super(spec);
    const n = this.comps.length;
    const [rmin, rmax] = n <= 6 ? [42, 98] : n <= 12 ? [30, 76] : n <= 24 ? [20, 52] : [13, 36];
    const radii = statRadii(this.comps, rmin, rmax);
    this.placeCounter = n;
    this.shrinkRate = (520 * 0.55) / Math.max(10, spec.durationSec * 0.8);
    // spiral layout so big and small are mixed
    const order = [...this.comps.keys()].sort(() => this.rng.next() - 0.5);
    order.forEach((idx, k) => {
      const a = k * 2.399963 + 0.3, d = 60 + 360 * Math.sqrt((k + 0.5) / n);
      const r = radii[idx];
      const body = this.world.createBody({ type: 'dynamic', position: new Vec2((CX + Math.cos(a) * d) / S, (this.cy + Math.sin(a) * d) / S), linearDamping: 1.4, bullet: true });
      body.createFixture({ shape: new Circle(r / S), density: 1, restitution: 0.75, friction: 0 });
      const power = rmax > rmin ? (r - rmin) / (rmax - rmin) : 0.5;
      this.fighters.push({ c: this.comps[idx], idx, body, r, out: -1, nextDash: 0.8 + this.rng.range(0, 0.8), place: 0, power, lastDash: 0, dashT: -9, dashDir: [0, 0], dashLen: 0, trail: [], trailT: 0 });
    });
    this.world.on('begin-contact', (ct) => {
      const fa = ct.getFixtureA(), fb = ct.getFixtureB();
      const a = fa.getBody(), b = fb.getBody();
      const rel = Vec2.sub(a.getLinearVelocity(), b.getLinearVelocity()).length() * S;
      if (rel > 80) this.emit('bounce', Math.min(1, rel / 900));
      if (rel > 220) {
        // hit flash where the two touch, bigger for harder hits
        const pa = a.getPosition(), pb = b.getPosition(), ra = fa.getShape().getRadius(), rb = fb.getShape().getRadius();
        const k = ra / Math.max(1e-6, ra + rb);
        this.impacts.push({ x: (pa.x + (pb.x - pa.x) * k) * S, y: (pa.y + (pb.y - pa.y) * k) * S, t: this.t, k: Math.min(1, rel / 900) });
      }
    });
  }

  applyTwist() {
    const k = this.spec.twist.kind;
    if (k === 'shrink_arena') this.shrinkRate *= 2.2;
    else if (k === 'chaos' || k === 'gravity_flip') {
      for (const f of this.fighters) if (f.body) f.body.applyLinearImpulse(new Vec2(this.rng.range(-1, 1) * f.body.getMass() * 9, this.rng.range(-1, 1) * f.body.getMass() * 9), f.body.getWorldCenter(), true);
    } else this.dashPower = 1.7;
  }

  physics(dt: number) {
    // overtime (time's up with 2+ left): the platform keeps closing until only one is standing
    if (this.t > 3) this.platform = Math.max(this.overtime ? 0 : 230, this.platform - this.shrinkRate * (this.overtime ? 3 : 1) * dt);
    const alive = this.fighters.filter((f) => f.body);
    this.updateCam(dt);
    if (this.t > 1 && alive.length) {
      const z = this.zoom();
      for (const f of alive) {
        const p = f.body!.getPosition();
        const onPlat = Math.hypot(p.x * S - CX, p.y * S - this.cy) <= this.platform;
        if (!onPlat) continue;
        const sx = CX + (p.x * S - CX) * z, sy = this.cy + (p.y * S - this.cy) * z;
        this.measure('fighters_in_frame', 'share of moments where every fighter still on the platform is fully inside the frame', sx - f.r * z >= 0 && sx + f.r * z <= W && sy - f.r * z >= 300 && sy + f.r * z <= H - 200);
      }
    }
    const avgMass = alive.reduce((m, f) => m + f.body!.getMass(), 0) / Math.max(1, alive.length);
    for (const f of alive) {
      if (!f.body) continue; // fell off earlier in this same step
      const p = f.body.getPosition();
      const x = p.x * S, y = p.y * S;
      if (this.t >= f.nextDash && this.t > 1) {
        // dash at the nearest rival: same push for everyone, so light fighters are quick and heavy ones hit hard
        let best: Fighter | null = null, bd = Infinity;
        for (const o of alive) if (o !== f && o.body) { const q = o.body.getPosition(); const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2; if (d < bd) { bd = d; best = o; } }
        let dx = CX / S - p.x, dy = this.cy / S - p.y;
        if (best) { const q = best.body!.getPosition(); dx = q.x - p.x; dy = q.y - p.y; }
        const gap = Math.hypot(dx, dy) * S - f.r - (best?.r ?? 0);
        const len = Math.hypot(dx, dy) || 1;
        const J = avgMass * 5.2 * this.dashPower;
        f.body!.applyLinearImpulse(new Vec2((dx / len) * J, (dy / len) * J), f.body!.getWorldCenter(), true);
        f.dashT = f.lastDash = this.t; f.dashDir = [dx / len, dy / len]; f.dashLen = gap;
        f.nextDash = this.t + this.rng.range(0.8, 1.6);
      }
      if (this.t - f.trailT >= TRAIL_DT) { f.trailT = this.t; f.trail.push([x, y]); if (f.trail.length > TRAIL_PTS) f.trail.shift(); }
      if (Math.hypot(x - CX, y - this.cy) > this.platform + f.r * 0.15) {
        f.out = this.t; f.place = this.placeCounter--;
        this.world.destroyBody(f.body!); f.body = null;
        this.burst(x, y, f.c.color, 30, 420);
        this.emit('death', 0.9);
        (f as any).ox = x; (f as any).oy = y;
      }
    }
    this.world.step(dt, 6, 2);
    const left = this.fighters.filter((f) => f.body);
    if (left.length <= 1) {
      const w = left[0] ?? [...this.fighters].sort((a, b) => b.out - a.out)[0];
      w.place = 1;
      this.podium = [w, ...this.fighters.filter((f) => f !== w).sort((a, b) => a.place - b.place)].map((f) => f.c);
      this.finish(w.c, 'LAST ONE ON THE PLATFORM');
    }
  }

  timeUp() {
    // never pick a winner by distance: keep going until the platform decides (up to 15 s extra)
    if (this.fighters.filter((f) => f.body).length > 1 && this.t < this.spec.durationSec + 15) { this.overtime = true; return; }
    const left = this.fighters.filter((f) => f.body).sort((a, b) => {
      const pa = a.body!.getPosition(), pb = b.body!.getPosition();
      return Math.hypot(pa.x * S - CX, pa.y * S - this.cy) - Math.hypot(pb.x * S - CX, pb.y * S - this.cy);
    });
    this.podium = left.map((f) => f.c);
    this.finish(left[0]?.c ?? null, 'CLOSEST TO THE CENTRE');
  }

  /**
   * Camera zoom. Aims to keep the shrinking platform filling the width, but never so close that a fighter
   * standing on the rim (a big one overhangs it by up to its radius) leaves the frame: it fits the fighters'
   * real extent too. Zooms out at once when someone reaches the edge, and back in gently.
   */
  cam = 0;
  zoom() { return this.cam || this.camTarget(); }
  camTarget() {
    let extent = 0;
    for (const f of this.fighters) {
      if (!f.body) continue;
      const p = f.body.getPosition();
      extent = Math.max(extent, Math.hypot(p.x * S - CX, p.y * S - this.cy) + f.r);
    }
    const fitW = (W / 2 - 14) / Math.max(1, extent); // 14 px side margin
    return Math.min(2.1, Math.max(1, 520 / Math.max(1, this.platform)), fitW);
  }
  updateCam(dt: number) {
    const target = this.camTarget();
    if (!this.cam) this.cam = target;
    else this.cam = target < this.cam ? target : this.cam + (target - this.cam) * Math.min(1, 1.6 * dt);
  }

  drawWorld(ctx: SKRSContext2D) {
    const z = this.zoom();
    ctx.save(); ctx.translate(CX, this.cy); ctx.scale(z, z); ctx.translate(-CX, -this.cy);
    this.drawArena(ctx);
    ctx.restore();
  }

  drawArena(ctx: SKRSContext2D) {
    const { accent, fg } = this.spec.palette;
    const R = this.platform;
    const g = ctx.createRadialGradient(CX, this.cy, R * 0.2, CX, this.cy, R);
    g.addColorStop(0, hexA(fg, 0.10)); g.addColorStop(1, hexA(fg, 0.03));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(CX, this.cy, R, 0, TAU); ctx.fill();
    ctx.lineWidth = 14; ctx.strokeStyle = hexA('#ff4d4d', 0.55);
    ctx.beginPath(); ctx.arc(CX, this.cy, R - 7, 0, TAU); ctx.stroke();
    ctx.lineWidth = 4; ctx.strokeStyle = accent;
    ctx.beginPath(); ctx.arc(CX, this.cy, R, 0, TAU); ctx.stroke();
    // falling fighters shrink away
    for (const f of this.fighters) {
      if (f.body || f.out < 0) continue;
      const k = (this.t - f.out) / 0.7;
      if (k < 1) flagBall(ctx, (f as any).ox, (f as any).oy, f.r * (1 - k), f.c, 1 - k, false);
    }
    const alive = this.fighters.filter((f) => f.body).sort((a, b) => a.r - b.r);
    this.drawCues(ctx, alive, 'under');
    for (const f of alive) { const p = f.body!.getPosition(); flagBall(ctx, p.x * S, p.y * S, f.r, f.c); }
    this.drawCues(ctx, alive, 'over');
  }

  /**
   * What the fight is doing, without text: a motion trail (where it came from), a power ring (colour and
   * thickness = its stat; the arc fills up until its next dash), an aim arrow just before it dashes and a
   * solid arrow as it launches at the rival it picked, and a flash where two fighters hit.
   */
  drawCues(ctx: SKRSContext2D, alive: Fighter[], layer: 'under' | 'over') {
    if (this.finished && this.t - this.finishT > 1.0) return;
    const pos = (f: Fighter) => { const p = f.body!.getPosition(); return [p.x * S, p.y * S] as const; };
    if (layer === 'under') {
      for (const f of alive) {
        const [x, y] = pos(f);
        const pts = [...f.trail, [x, y] as [number, number]];
        for (let i = 1; i < pts.length; i++) {
          const k = i / (pts.length - 1);
          const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
          if (Math.hypot(bx - ax, by - ay) < 1.5) continue;
          ctx.strokeStyle = hexA('#ffffff', 0.22 * k);
          ctx.lineWidth = f.r * 1.7 * k; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
        }
      }
      // power ring: faint full track, bright arc = charge until the next dash, white flash on launch
      for (const f of alive) {
        const [x, y] = pos(f);
        const thick = Math.max(4.5, f.r * 0.13) * (0.7 + 0.9 * f.power), rr = f.r + 2 + thick / 2;
        const col = powerColor(f.power);
        const charge = Math.min(1, Math.max(0, (this.t - f.lastDash) / Math.max(0.05, f.nextDash - f.lastDash)));
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = thick + 3;
        ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.stroke();
        ctx.strokeStyle = hexA('#ffffff', 0.18); ctx.lineWidth = thick;
        ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.stroke();
        ctx.strokeStyle = col; ctx.lineWidth = thick;
        ctx.beginPath(); ctx.arc(x, y, rr, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.02, charge)); ctx.stroke();
        const fl = 1 - (this.t - f.dashT) / 0.25;
        if (fl > 0) { ctx.strokeStyle = hexA('#ffffff', fl); ctx.lineWidth = thick + 2; ctx.beginPath(); ctx.arc(x, y, rr + (1 - fl) * f.r * 0.35, 0, TAU); ctx.stroke(); }
      }
      return;
    }
    // arrows over the balls: aim (dashed) while winding up, then a solid launch arrow
    for (const f of alive) {
      const [x, y] = pos(f);
      const w = Math.max(8, f.r * 0.2) * (0.75 + 0.75 * f.power), col = powerColor(f.power);
      const since = this.t - f.dashT;
      if (since < LAUNCH_SEC) {
        const grow = ease(since / 0.12), a = 1 - Math.max(0, (since - 0.15) / (LAUNCH_SEC - 0.15));
        const len = Math.min(260, Math.max(45, f.dashLen - 8)) * grow;
        arrow(ctx, x + f.dashDir[0] * (f.r + 4), y + f.dashDir[1] * (f.r + 4), f.dashDir[0], f.dashDir[1], len, w, col, a, true);
        continue;
      }
      const toGo = f.nextDash - this.t;
      if (toGo > AIM_SEC || this.t < 1 - AIM_SEC) continue;
      // the same choice the dash makes: the nearest rival
      let tx = CX, ty = this.cy, bd = Infinity, tr = 0;
      for (const o of alive) if (o !== f) { const [ox, oy] = pos(o); const d = (ox - x) ** 2 + (oy - y) ** 2; if (d < bd) { bd = d; tx = ox; ty = oy; tr = o.r; } }
      const dx = tx - x, dy = ty - y, d = Math.hypot(dx, dy) || 1;
      const k = 1 - toGo / AIM_SEC;
      const len = Math.min(260, Math.max(45, d - f.r - tr - 8)) * ease(k * 1.4);
      arrow(ctx, x + (dx / d) * (f.r + 4), y + (dy / d) * (f.r + 4), dx / d, dy / d, len, w * 0.8, col, 0.35 + 0.5 * k, false);
    }
    // hit flashes
    this.impacts = this.impacts.filter((m) => this.t - m.t < 0.35);
    for (const m of this.impacts) {
      const k = (this.t - m.t) / 0.35, R0 = 14 + 46 * m.k;
      ctx.save(); ctx.globalAlpha = (1 - k) * (0.5 + 0.5 * m.k); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3 + 5 * m.k * (1 - k);
      ctx.beginPath(); ctx.arc(m.x, m.y, R0 * (0.4 + k), 0, TAU); ctx.stroke();
      for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.3; const r1 = R0 * (0.5 + k * 0.9), r2 = r1 + R0 * 0.45; ctx.beginPath(); ctx.moveTo(m.x + Math.cos(a) * r1, m.y + Math.sin(a) * r1); ctx.lineTo(m.x + Math.cos(a) * r2, m.y + Math.sin(a) * r2); ctx.stroke(); }
      ctx.restore();
    }
  }

  scoreboard() { return this.comps.map(() => ({ value: '', rank: 0 })); }

  drawScoreboard(ctx: SKRSContext2D) {
    const left = this.fighters.filter((f) => f.body).length;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '900 64px Inter'; ctx.fillStyle = this.spec.palette.fg;
    ctx.fillText(`${left} LEFT`, CX, 1530);
  }

  /** Final placement of everyone: winner, anyone still standing (by distance from centre), then the fallen, last out first. */
  ranking(): Competitor[] {
    const w = this.fighters.find((f) => f.c === this.winner);
    const dist = (f: Fighter) => { const p = f.body!.getPosition(); return Math.hypot(p.x * S - CX, p.y * S - this.cy); };
    const standing = this.fighters.filter((f) => f !== w && f.body).sort((a, b) => dist(a) - dist(b));
    const fallen = this.fighters.filter((f) => f !== w && !f.body).sort((a, b) => b.out - a.out);
    return [...(w ? [w] : []), ...standing, ...fallen].map((f) => f.c);
  }

  outroSec() { return leaderboardOutro(this.comps.length, 1.0); }
  step(dt: number) { super.step(dt); leaderboardTicks(this, this.comps.length, 1.0); }
  drawEndCard(ctx: SKRSContext2D) { dataEndCard(this, ctx, this.winner, this.ranking(), 1.0); } // let the last fall play out
}

// ================================================================ 2. Elimination race (obstacle track)
interface Racer { c: Competitor; body: Body; r: number; finished: number; still: number }

export class EliminationRace extends Sim {
  world = new World({ gravity: new Vec2(0, 34) });
  racers: Racer[] = [];
  statics: { kind: 'peg' | 'bumper'; x: number; y: number; r: number }[] = [];
  segments: [number, number, number, number][] = [];
  spinners: { body: Body; len: number }[] = [];
  gate: Body | null;
  L: number;
  cam = 0;
  order: Racer[] = [];
  x0 = 100; x1 = 980;

  constructor(spec: SimSpec) {
    super(spec);
    const n = this.comps.length;
    this.L = 7600 + Math.min(8, n) * 120;
    // big enough that flags and names read on a phone (reviewer: ~4% of the width was unreadable)
    const radii = this.spec.stat ? statRadii(this.comps, n <= 6 ? 30 : n <= 10 ? 26 : 22, n <= 6 ? 66 : n <= 10 ? 56 : 44) : this.comps.map(() => (n > 16 ? 28 : n > 10 ? 34 : 46));
    const maxR = Math.max(...radii);
    const ground = this.world.createBody();
    const seg = (x1: number, y1: number, x2: number, y2: number) => { ground.createFixture({ shape: new Edge(new Vec2(x1 / S, y1 / S), new Vec2(x2 / S, y2 / S)), friction: 0.05, restitution: 0.4 }); this.segments.push([x1, y1, x2, y2]); };
    seg(this.x0, -400, this.x0, this.L + 400); seg(this.x1, -400, this.x1, this.L + 400);
    const peg = (x: number, y: number, r: number, kind: 'peg' | 'bumper' = 'peg') => {
      ground.createFixture({ shape: new Circle(new Vec2(x / S, y / S), r / S), restitution: kind === 'bumper' ? 1.15 : 0.5, friction: 0.05 });
      this.statics.push({ kind, x, y, r });
    };
    // start gate
    this.gate = this.world.createBody({ position: new Vec2(CX / S, 420 / S) });
    this.gate.createFixture({ shape: new Box((this.x1 - this.x0) / 2 / S, 6 / S) });
    // build the course from seeded sections
    let y = 600;
    const kinds = ['pegs', 'funnel', 'spinners', 'zigzag', 'bumpers', 'pegs', 'funnel', 'spinners', 'zigzag', 'pegs'];
    const rng = new Rng(spec.seed + 7);
    for (let s = 0; y < this.L - 1700; s++) {
      const kind = kinds[(s + Math.floor(rng.range(0, 3))) % kinds.length];
      const h = 700 + rng.range(0, 300);
      if (kind === 'pegs') {
        const gap = 2 * maxR + 46 + rng.range(0, 20); // always wide enough for the biggest marble
        // keep a full marble's width between the walls and the outer pegs, or big marbles wedge there
        const inset = 2 * maxR + 28;
        for (let row = 0; row * gap < h - 80; row++) for (let x = this.x0 + inset + (row % 2) * gap / 2; x <= this.x1 - inset; x += gap) peg(x + rng.range(-6, 6), y + 40 + row * gap, 8);
      } else if (kind === 'funnel') {
        const open = Math.max(140, 4 * maxR + 20), mid = CX + rng.range(-150, 150); // wider than two marbles: no jams
        seg(this.x0, y + 20, mid - open / 2, y + h - 140); seg(this.x1, y + 20, mid + open / 2, y + h - 140);
      } else if (kind === 'spinners') {
        for (let row = 0; row < 2; row++) for (let k = 0; k < 3; k++) {
          const sx = this.x0 + (this.x1 - this.x0) * (k + 0.5) / 3, sy = y + 180 + row * 330, len = 120;
          const b = this.world.createBody({ type: 'kinematic', position: new Vec2(sx / S, sy / S) });
          b.createFixture({ shape: new Box(len / S, 7 / S), restitution: 0.6 });
          b.setAngularVelocity((k + row) % 2 ? 2.4 : -2.4);
          this.spinners.push({ body: b, len });
        }
      } else if (kind === 'zigzag') {
        // each ramp drops 230 px; the next one must start low enough that the biggest marble fits under
        const stepZ = Math.max(h / 3, 230 + 2 * maxR + 70), zigs = Math.max(1, Math.min(3, Math.floor((h - 80) / stepZ)));
        for (let k = 0; k < zigs; k++) {
          const yy = y + 80 + k * stepZ, fromLeft = k % 2 === 0;
          const gapZ = Math.max(130, 2 * maxR + 60);
          if (fromLeft) seg(this.x0, yy, this.x1 - gapZ, yy + 230); else seg(this.x1, yy, this.x0 + gapZ, yy + 230);
        }
      } else if (kind === 'bumpers') {
        for (let k = 0; k < 6; k++) peg(this.x0 + 2 * maxR + 60 + rng.range(0, this.x1 - this.x0 - 4 * maxR - 120), y + 80 + rng.range(0, h - 160), 30 + rng.range(0, 14), 'bumper');
      }
      y += h;
    }
    // final funnel into the finish line
    const fin = Math.max(70, 2 * maxR + 10);
    seg(this.x0, this.L - 700, CX - fin, this.L - 120); seg(this.x1, this.L - 700, CX + fin, this.L - 120);
    // racers in a grid at the top, shuffled
    const order = [...this.comps.keys()].sort(() => this.rng.next() - 0.5);
    const cols = Math.max(1, Math.min(n, Math.floor((this.x1 - this.x0 - 140) / (2 * maxR + 12))));
    order.forEach((idx, k) => {
      const col = k % cols, row = Math.floor(k / cols);
      const x = this.x0 + 70 + (col + 0.5) * ((this.x1 - this.x0 - 140) / cols) + this.rng.range(-4, 4);
      const body = this.world.createBody({ type: 'dynamic', position: new Vec2(x / S, (380 - maxR - row * (2 * maxR + 8)) / S), bullet: true });
      body.createFixture({ shape: new Circle(radii[idx] / S), density: 1, restitution: 0.45, friction: 0.05 });
      this.racers.push({ c: this.comps[idx], body, r: radii[idx], finished: -1, still: 0 });
    });
    this.world.on('begin-contact', (ct) => {
      const a = ct.getFixtureA().getBody(), b = ct.getFixtureB().getBody();
      const rel = Vec2.sub(a.getLinearVelocity(), b.getLinearVelocity()).length() * S;
      if (rel > 260) this.emit('bounce', Math.min(1, rel / 1400));
    });
  }

  applyTwist() {
    for (const s of this.spinners) s.body.setAngularVelocity(s.body.getAngularVelocity() * 1.9);
    if (this.spec.twist.kind === 'chaos') for (const r of this.racers) if (r.finished < 0) r.body.applyLinearImpulse(new Vec2(this.rng.range(-1, 1) * r.body.getMass() * 8, -r.body.getMass() * 4), r.body.getWorldCenter(), true);
  }

  physics(dt: number) {
    if (this.gate && this.t > 1.2) { this.world.destroyBody(this.gate); this.gate = null; this.emit('twist', 0.6); }
    this.world.step(dt, 6, 2);
    for (const r of this.racers) {
      if (r.finished >= 0) continue;
      const p = r.body.getPosition(), v = r.body.getLinearVelocity();
      if (p.y * S > this.L) {
        r.finished = this.t; this.order.push(r);
        r.body.setType('static'); r.body.setPosition(new Vec2(-50, -50));
        this.emit('thunk', this.order.length === 1 ? 1 : 0.4);
        if (this.order.length === 1) this.burst(CX, H - 300, r.c.color, 50, 600);
      }
      // nudge marbles that get wedged
      r.still = v.length() * S < 25 ? r.still + dt : 0;
      if (r.still > 1.2) {
        // unstick: push away from whichever wall is closer (wedges happen against walls), and a bit up
        const px = r.body.getPosition().x * S, away = px < CX ? 1 : -1;
        r.body.applyLinearImpulse(new Vec2(away * r.body.getMass() * (3 + this.rng.range(0, 3)), -r.body.getMass() * 4), r.body.getWorldCenter(), true); r.still = 0;
      }
    }
    const pending = this.racers.filter((r) => r.finished < 0);
    const top = pending.length ? Math.max(...pending.map((r) => r.body.getPosition().y * S)) : this.L;
    // the leader is always on screen: smooth follow, but hard-clamped so it stays between
    // the hook band (top) and the leaderboard (bottom) even when it drops fast
    // let the camera go past the track ends so the leader is never under the hook (start) or behind
    // the leaderboard (finish): the finish line can scroll up to y=1380
    const maxCam = this.L + 540 - H, minCam = -420;
    const target = Math.min(maxCam, Math.max(minCam, top - 1000));
    let cam = this.cam + (target - this.cam) * Math.min(1, dt * 6);
    cam = Math.max(cam, top - 1320); // leader no lower than y=1320 on screen
    cam = Math.min(cam, top - 640); // ...and no higher than y=640
    this.cam = Math.min(maxCam, Math.max(minCam, cam));
    const lead = this.leader();
    if (lead && this.t > 0.5) {
      const sx = lead.body.getPosition().x * S, sy = lead.body.getPosition().y * S - this.cam;
      this.measure('leader_on_screen', 'share of the race where the leading marble is fully on screen (between the hook and the leaderboard)', sy >= 560 - lead.r && sy <= 1420 + lead.r && sx >= lead.r * 0.5 && sx <= W - lead.r * 0.5);
    }
    if (this.order.length >= Math.min(3, this.racers.length) && (pending.length === 0 || this.t - this.order[0].finished > 4)) {
      this.finish(this.order[0].c, 'FIRST TO THE FINISH');
    }
  }

  timeUp() { this.finish(this.order[0]?.c ?? this.leader()?.c ?? null, 'FIRST TO THE FINISH'); }
  leader() { return [...this.racers].filter((r) => r.finished < 0).sort((a, b) => b.body.getPosition().y - a.body.getPosition().y)[0]; }

  draw(ctx: SKRSContext2D) {
    // the race scrolls, so the base layout is drawn by hand: world first, then overlays
    const { bg, fg, accent } = this.spec.palette;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(0, -this.cam);
    ctx.fillStyle = hexA(fg, 0.04); ctx.fillRect(this.x0, this.cam - 10, this.x1 - this.x0, H + 20);
    ctx.lineCap = 'round';
    ctx.strokeStyle = hexA(fg, 0.85); ctx.lineWidth = 8;
    for (const [x1, y1, x2, y2] of this.segments) { if (Math.max(y1, y2) < this.cam - 50 || Math.min(y1, y2) > this.cam + H + 50) continue; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
    for (const s of this.statics) {
      if (s.y < this.cam - 60 || s.y > this.cam + H + 60) continue;
      ctx.fillStyle = s.kind === 'bumper' ? accent : hexA(fg, 0.8);
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = accent;
    for (const sp of this.spinners) {
      const p = sp.body.getPosition(), a = sp.body.getAngle();
      ctx.save(); ctx.translate(p.x * S, p.y * S); ctx.rotate(a); ctx.fillRect(-sp.len, -7, sp.len * 2, 14); ctx.restore();
    }
    // finish line
    for (let x = this.x0; x < this.x1; x += 40) for (let k = 0; k < 2; k++) { ctx.fillStyle = (x / 40 + k) % 2 ? '#fff' : '#111'; ctx.fillRect(x, this.L + k * 20, 40, 20); }
    for (const r of this.racers) { if (r.finished >= 0) continue; const p = r.body.getPosition(); flagBall(ctx, p.x * S, p.y * S, r.r, r.c, 1, this.racers.length <= 16); }
    for (const p of this.particles) { ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.color; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2 + this.cam, p.size, p.size); }
    ctx.globalAlpha = 1;
    ctx.restore();
    // top band behind the hook
    const g = ctx.createLinearGradient(0, 0, 0, 560);
    g.addColorStop(0, hexA(bg, 0.96)); g.addColorStop(0.75, hexA(bg, 0.85)); g.addColorStop(1, hexA(bg, 0));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 560);
    this.drawHook(ctx);
    this.drawScoreboard(ctx);
    this.drawTwistBanner(ctx);
    if (this.finished) this.drawEndCard(ctx);
    this.drawBrand(ctx);
  }

  focus() { const l = this.leader(); return l ? { x: l.body.getPosition().x * S, y: l.body.getPosition().y * S - this.cam } : { x: CX, y: 1200 }; }
  drawWorld() {}
  scoreboard() { return this.comps.map(() => ({ value: '', rank: 0 })); }

  drawScoreboard(ctx: SKRSContext2D) {
    // live top 3 (finishers first, then by depth) + progress rail
    const live = [...this.order, ...[...this.racers].filter((r) => r.finished < 0).sort((a, b) => b.body.getPosition().y - a.body.getPosition().y)].slice(0, 3);
    const y0 = 1500;
    ctx.fillStyle = hexA(this.spec.palette.bg, 0.8);
    ctx.beginPath(); ctx.roundRect(150, y0 - 20, 780, 210, 26); ctx.fill();
    live.forEach((r, i) => {
      const y = y0 + 30 + i * 62;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.font = '900 36px Inter'; ctx.fillStyle = i === 0 ? '#ffd166' : '#fff'; ctx.fillText(`${i + 1}`, 185, y);
      flagBall(ctx, 260, y, 22, r.c, 1, false);
      ctx.font = '700 34px Inter'; ctx.fillStyle = '#fff'; ctx.fillText(r.c.label, 300, y);
    });
    const lead = this.leader();
    const prog = this.order.length ? 1 : lead ? Math.min(1, lead.body.getPosition().y * S / this.L) : 0;
    ctx.fillStyle = hexA(this.spec.palette.fg, 0.15); ctx.fillRect(40, 600, 10, 800);
    ctx.fillStyle = this.spec.palette.accent; ctx.fillRect(40, 600, 10, 800 * prog);
  }

  /** Final placement of everyone: finishers in order, then the rest by how far down the track they got. */
  ranking(): Competitor[] {
    const rest = this.racers.filter((r) => r.finished < 0).sort((a, b) => b.body.getPosition().y - a.body.getPosition().y);
    return [...this.order, ...rest].map((r) => r.c);
  }

  outroSec() { return leaderboardOutro(this.comps.length); }
  step(dt: number) { super.step(dt); leaderboardTicks(this, this.comps.length); }
  drawEndCard(ctx: SKRSContext2D) { dataEndCard(this, ctx, this.winner, this.ranking()); }
}

// ================================================================ 3. Note staircase ("which song is this?")
interface Step { x: number; y: number; t: number; midi: number | null; name: string; dur: number }

export class NoteStaircase extends Sim {
  steps: Step[] = [];
  g = 2600;
  cam = 0;
  title: string;
  credit: string;
  end: number;

  constructor(spec: SimSpec) {
    super(spec);
    const mel = MELODIES[spec.melody ?? 'ode_to_joy'] ?? MELODIES.ode_to_joy;
    this.title = mel.title; this.credit = mel.credit;
    const spb = 60 / mel.bpm;
    let t = 1.2, x = 200, y = 900, dir = 1, col = 0;
    const cols = 6, dx = 136;
    const notes = mel.notes;
    for (let i = 0; i < notes.length; i++) {
      const [name, beats] = notes[i];
      const midi = toMidi(name);
      if (midi != null) this.steps.push({ x, y, t, midi, name: name.replace(/\d/, ''), dur: beats * spb });
      t += beats * spb;
      if (midi != null && i < notes.length - 1) {
        // next step position: drop scales with the wait, so long notes get big arcs
        let nextBeats = beats, j = i + 1;
        while (j < notes.length && toMidi(notes[j][0]) == null) { nextBeats += notes[j][1]; j++; }
        const d = nextBeats * spb;
        col++;
        if (col >= cols) { col = 0; dir = -dir; } else x += dir * dx;
        y += 50 + 150 * d;
      }
    }
    this.end = t + 0.3;
    spec.durationSec = Math.max(spec.durationSec, this.end + 1); // the song decides the length
  }

  marble(t: number) {
    const s = this.steps;
    if (t <= s[0].t) { const k = (t - (s[0].t - 0.6)) / 0.6; return { x: s[0].x, y: s[0].y - 46 - (1 - Math.max(0, k)) ** 2 * 600 }; }
    for (let i = 0; i < s.length - 1; i++) {
      if (t >= s[i].t && t < s[i + 1].t) {
        const d = s[i + 1].t - s[i].t, u = (0.5 * this.g * d * d - (s[i + 1].y - s[i].y)) / d, tt = t - s[i].t;
        return { x: s[i].x + (s[i + 1].x - s[i].x) * (tt / d), y: s[i].y - 46 - u * tt + 0.5 * this.g * tt * tt };
      }
    }
    const last = s[s.length - 1], tt = t - last.t;
    return { x: last.x, y: last.y - 46 - 500 * tt + 0.5 * this.g * tt * tt };
  }

  physics(dt: number) {
    for (const s of this.steps) if (this.t < s.t && this.t + dt >= s.t) {
      this.events.push({ t: s.t, kind: 'note', strength: 0.8, midi: s.midi!, dur: s.dur });
      this.burst(s.x, s.y - 10, `hsl(${((s.midi! % 12) / 12) * 360},85%,62%)`, 10, 260);
    }
    const m = this.marble(this.t + dt);
    this.cam += (m.y - 980 - this.cam) * Math.min(1, dt * 6);
    if (this.t >= this.end) this.finish(null, 'THE SONG WAS', this.title.toUpperCase());
  }

  applyTwist() {}
  timeUp() { this.finish(null, 'THE SONG WAS', this.title.toUpperCase()); }
  scoreboard() { return []; }

  draw(ctx: SKRSContext2D) {
    const { bg, fg } = this.spec.palette;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // zoomed in around the marble so it and the steps read on a phone (reviewer: tiny marble, empty space)
    const Z = NoteStaircase.Z, fy = this.cam + 980;
    ctx.save(); ctx.translate(0, -this.cam); ctx.translate(CX, fy); ctx.scale(Z, Z); ctx.translate(-CX, -fy);
    for (const s of this.steps) {
      if (s.y < fy - 1100 / Z || s.y > fy + 1100 / Z) continue;
      const hit = this.t >= s.t, age = this.t - s.t;
      const hue = ((s.midi! % 12) / 12) * 360;
      const pop = hit && age < 0.25 ? 1 + 0.25 * (1 - age / 0.25) : 1;
      const w = 124 * pop, hgt = 32 * pop;
      ctx.shadowColor = `hsl(${hue},90%,60%)`; ctx.shadowBlur = hit && age < 0.6 ? 40 * (1 - age / 0.6) : 0;
      ctx.fillStyle = hit ? `hsl(${hue},90%,64%)` : `hsla(${hue},75%,60%,0.8)`;
      ctx.beginPath(); ctx.roundRect(s.x - w / 2, s.y - hgt / 2, w, hgt, 10); ctx.fill();
      ctx.shadowBlur = 0;
    }
    for (const p of this.particles) { ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.color; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
    ctx.globalAlpha = 1;
    // marble with a short trail
    for (let k = 6; k >= 0; k--) {
      const m = this.marble(this.t - k * 0.025);
      ctx.globalAlpha = k === 0 ? 1 : 0.12 * (6 - k) / 6;
      const g = ctx.createRadialGradient(m.x - 10, m.y - 11, 2, m.x, m.y, 32);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#dfe7ff'); g.addColorStop(1, '#7f8fb8');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(m.x, m.y, 30, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    const gr = ctx.createLinearGradient(0, 0, 0, 540);
    gr.addColorStop(0, hexA(bg, 0.97)); gr.addColorStop(0.8, hexA(bg, 0.8)); gr.addColorStop(1, hexA(bg, 0));
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, 540);
    this.drawHook(ctx);
    // progress: notes played
    const played = this.steps.filter((s) => this.t >= s.t).length;
    ctx.fillStyle = hexA(fg, 0.15); ctx.fillRect(140, 1560, 800, 12);
    ctx.fillStyle = this.spec.palette.accent; ctx.fillRect(140, 1560, 800 * played / this.steps.length, 12);
    this.drawTwistBanner(ctx);
    if (this.finished) this.drawEndCard(ctx);
    this.drawBrand(ctx);
  }

  static Z = 1.3;
  focus() { const m = this.marble(this.t); return { x: CX + (m.x - CX) * NoteStaircase.Z, y: 980 + (m.y - this.cam - 980) * NoteStaircase.Z }; }
  drawWorld() {}

  drawEndCard(ctx: SKRSContext2D) {
    const k = Math.min(1, (this.t - this.finishT) / 0.4);
    ctx.fillStyle = `rgba(0,0,0,${0.7 * k})`; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = k; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const size = textFit(ctx, this.title.toUpperCase(), 900, 110, 960);
    ctx.fillStyle = this.spec.palette.accent; ctx.font = `900 ${size}px Inter`; ctx.fillText(this.title.toUpperCase(), CX, 960);
    ctx.globalAlpha = 1;
  }
}

// ================================================================ 4. Fit the outline ("will it fit?")
interface Piece { cells: [number, number][]; color: string; from: [number, number]; t0: number; t1: number; landed: boolean }

export class FitOutline extends Sim {
  cells: boolean[][] = [];
  owner: number[][] = [];
  pieces: Piece[] = [];
  cols: number; rows: number;
  cell: number;
  ox: number; oy: number;
  name: string;
  grain: { x: number; y: number; w: number; a: number }[] = [];

  constructor(spec: SimSpec) {
    super(spec);
    const code = spec.outline?.country ?? 'it';
    this.name = spec.competitors[0]?.label ?? code.toUpperCase();
    const ring = countryOutline(code);
    const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]);
    const wN = Math.max(...xs), hN = Math.max(...ys);
    // fill the play area (960 wide, ~880 tall between the hook and the piece counter)
    const box = Math.min(1100, 960 / Math.max(0.05, wN), 880 / Math.max(0.05, hN));
    // the squares are sized by the country's own area, not by its longest side: a long, narrow country gets as many
    // (smaller) squares as a round one, so every coastline stays recognisable
    const grid = Math.min(34, Math.max(14, spec.params.grid ?? 24));
    this.cell = Math.min(34, Math.max(9, Math.sqrt((outlineArea(ring) * box * box) / (1.1 * grid * grid))));
    this.cols = Math.ceil((wN * box) / this.cell); this.rows = Math.ceil((hN * box) / this.cell);
    this.ox = CX - (this.cols * this.cell) / 2; this.oy = 1010 - (this.rows * this.cell) / 2;
    // a square counts when enough of it is land; if that cuts the country in two at a narrow strip (Thailand, Chile),
    // less land is enough, so no part of the shape goes missing
    for (const need of [4, 3, 2, 1]) {
      this.cells = Array.from({ length: this.rows }, (_, gy) => Array.from({ length: this.cols }, (_, gx) => {
        let land = 0;
        for (const dx of [0.17, 0.5, 0.83]) for (const dy of [0.17, 0.5, 0.83]) if (pointInRing(((gx + dx) * this.cell) / box, ((gy + dy) * this.cell) / box, ring)) land++;
        return land >= need;
      }));
      const count = () => this.cells.reduce((m, row) => m + row.filter(Boolean).length, 0), all = count();
      this.keepLargestComponent();
      if (count() >= all * 0.98) break;
    }
    this.owner = this.cells.map((row) => row.map(() => -1));
    this.cutPieces(Math.max(5, Math.min(16, spec.pieces ?? 10)));
    // light and dark stains, coloured so neighbouring pieces never match (clear placements)
    const tones = ['#ffd9a0', '#c4733a', '#f3b46b', '#8e4f24', '#ffe9c4', '#dd9450'];
    const sides: [number, number][] = [[0, -1400], [-1200, 0], [1200, 0], [0, 1400]];
    let t = 1.2;
    const per = Math.max(0.55, (spec.durationSec - 5) / (this.pieces.length + 1.5));
    this.pieces.forEach((p, i) => {
      const last = i === this.pieces.length - 1;
      const near = new Set<string>();
      for (const [x, y] of p.cells) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const o = this.owner[y + dy]?.[x + dx]; if (o != null && o >= 0 && o < i && o !== i) near.add(this.pieces[o].color); }
      p.color = tones.find((t, j) => !near.has(t) && j >= 0 && (i % 2 === 0 ? j % 2 === 0 : j % 2 === 1)) ?? tones.find((t) => !near.has(t)) ?? tones[i % tones.length];
      p.from = sides[i % 4];
      p.t0 = t; p.t1 = t + (last ? per * 2.2 : per * 0.85);
      t = p.t1 + (last ? 0 : per * 0.15);
    });
    const r = new Rng(spec.seed + 3);
    for (let k = 0; k < 190; k++) this.grain.push({ x: r.range(0, W), y: r.range(0, H), w: r.range(80, 400), a: r.range(0.03, 0.09) });
  }

  keepLargestComponent() {
    const seen = this.cells.map((row) => row.map(() => false));
    let best: [number, number][] = [];
    for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) {
      if (!this.cells[y][x] || seen[y][x]) continue;
      const comp: [number, number][] = [], stack: [number, number][] = [[x, y]]; seen[y][x] = true;
      while (stack.length) { const [cx, cy] = stack.pop()!; comp.push([cx, cy]); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy; if (nx >= 0 && ny >= 0 && nx < this.cols && ny < this.rows && this.cells[ny][nx] && !seen[ny][nx]) { seen[ny][nx] = true; stack.push([nx, ny]); } } }
      if (comp.length > best.length) best = comp;
    }
    const keep = new Set(best.map(([x, y]) => `${x},${y}`));
    for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) this.cells[y][x] = keep.has(`${x},${y}`);
  }

  /** Grow N compact regions from spread-out seeds: these are the puzzle pieces. */
  cutPieces(n: number) {
    const all: [number, number][] = [];
    for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) if (this.cells[y][x]) all.push([x, y]);
    const seeds: [number, number][] = [all[Math.floor(this.rng.next() * all.length)]];
    while (seeds.length < Math.min(n, all.length)) {
      let bp = all[0], bd = -1;
      for (const p of all) { const d = Math.min(...seeds.map((s) => (s[0] - p[0]) ** 2 + (s[1] - p[1]) ** 2)); if (d > bd) { bd = d; bp = p; } }
      seeds.push(bp);
    }
    const fronts = seeds.map((s, i) => { this.owner[s[1]][s[0]] = i; return [s]; });
    let grew = true;
    while (grew) {
      grew = false;
      fronts.forEach((front, i) => {
        const next: [number, number][] = [];
        for (const [x, y] of front) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]].sort(() => this.rng.next() - 0.5)) {
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < this.cols && ny < this.rows && this.cells[ny][nx] && this.owner[ny][nx] < 0) { this.owner[ny][nx] = i; next.push([nx, ny]); grew = true; }
        }
        fronts[i] = next;
      });
    }
    const groups: [number, number][][] = seeds.map(() => []);
    for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) if (this.owner[y][x] >= 0) groups[this.owner[y][x]].push([x, y]);
    // place big pieces first and save a mid-sized one for the dramatic last slot
    const sorted = groups.map((cells, i) => ({ cells, i })).filter((g) => g.cells.length).sort((a, b) => b.cells.length - a.cells.length);
    const lastIdx = Math.floor(sorted.length / 2);
    const lastPiece = sorted.splice(lastIdx, 1)[0];
    sorted.push(lastPiece);
    this.pieces = sorted.map((g) => ({ cells: g.cells, color: '', from: [0, 0], t0: 0, t1: 0, landed: false }));
    // re-index owner by placement order
    this.pieces.forEach((p, k) => { for (const [x, y] of p.cells) this.owner[y][x] = k; });
  }

  physics(dt: number) {
    for (const p of this.pieces) {
      if (!p.landed && this.t + dt >= p.t1) {
        p.landed = true;
        const last = p === this.pieces[this.pieces.length - 1];
        this.emit('thunk', last ? 1 : 0.5);
        for (const [x, y] of p.cells.filter((_, i) => i % 3 === 0)) this.burst(this.ox + (x + 0.5) * this.cell, this.oy + (y + 0.5) * this.cell, '#e8d2b0', 2, 160);
        if (last) this.finish(this.comps[0] ?? null, 'IT FITS PERFECTLY', this.name.toUpperCase());
      }
    }
  }

  applyTwist() {
    const now = this.t;
    for (const p of this.pieces) if (p.t0 > now) { p.t0 = now + (p.t0 - now) * 0.6; p.t1 = now + (p.t1 - now) * 0.6; }
  }

  scoreboard() { return []; }

  drawWorld(ctx: SKRSContext2D) {
    // wood floor
    ctx.fillStyle = '#5e3f26'; ctx.fillRect(0, 0, W, H);
    for (const g of this.grain) { ctx.fillStyle = `rgba(30,15,5,${g.a})`; ctx.fillRect(g.x, g.y, g.w, 3); }
    const c = this.cell, zoom = this.zoom();
    ctx.save(); ctx.translate(CX, 1010); ctx.scale(zoom, zoom); ctx.translate(-CX, -1010);
    // a pale rim routed into the wood, so the silhouette reads at a glance, empty or full
    ctx.fillStyle = '#f0d3a2';
    for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) if (this.cells[y][x]) ctx.fillRect(this.ox + x * c - 7, this.oy + y * c - 7, c + 14, c + 14);
    // the hole
    for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) if (this.cells[y][x]) { ctx.fillStyle = '#1b120b'; ctx.fillRect(this.ox + x * c, this.oy + y * c, c + 0.6, c + 0.6); }
    ctx.lineWidth = 3;
    for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) {
      if (!this.cells[y][x]) continue;
      const px = this.ox + x * c, py = this.oy + y * c;
      if (y === 0 || !this.cells[y - 1][x]) { ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.beginPath(); ctx.moveTo(px, py + 1); ctx.lineTo(px + c, py + 1); ctx.stroke(); }
      if (y === this.rows - 1 || !this.cells[y + 1][x]) { ctx.strokeStyle = 'rgba(255,220,170,0.25)'; ctx.beginPath(); ctx.moveTo(px, py + c); ctx.lineTo(px + c, py + c); ctx.stroke(); }
    }
    // pieces
    this.pieces.forEach((p, k) => {
      if (this.t < p.t0) return;
      const last = k === this.pieces.length - 1;
      const u = (this.t - p.t0) / (p.t1 - p.t0);
      const e = last ? ease(u) : easeBack(u);
      const offX = p.from[0] * (1 - e), offY = p.from[1] * (1 - e);
      const lift = p.landed ? 0 : (1 - e) * 0.18;
      ctx.save();
      const cxp = this.ox + p.cells.reduce((m, q) => m + q[0] + 0.5, 0) / p.cells.length * c, cyp = this.oy + p.cells.reduce((m, q) => m + q[1] + 0.5, 0) / p.cells.length * c;
      ctx.translate(cxp + offX, cyp + offY); ctx.scale(1 + lift, 1 + lift); ctx.translate(-cxp, -cyp);
      if (!p.landed) { ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 18 * (1 - e) + 4; }
      ctx.fillStyle = p.color;
      for (const [x, y] of p.cells) ctx.fillRect(this.ox + x * c - 0.3, this.oy + y * c - 0.3, c + 0.6, c + 0.6);
      ctx.shadowColor = 'transparent';
      // bevel along the piece outline + subtle grain
      for (const [x, y] of p.cells) {
        const px = this.ox + x * c, py = this.oy + y * c;
        const same = (dx: number, dy: number) => this.owner[y + dy]?.[x + dx] === k;
        ctx.lineWidth = 3;
        if (!same(0, -1)) { ctx.strokeStyle = 'rgba(255,240,210,0.55)'; ctx.beginPath(); ctx.moveTo(px, py + 1.5); ctx.lineTo(px + c, py + 1.5); ctx.stroke(); }
        if (!same(-1, 0)) { ctx.strokeStyle = 'rgba(255,240,210,0.4)'; ctx.beginPath(); ctx.moveTo(px + 1.5, py); ctx.lineTo(px + 1.5, py + c); ctx.stroke(); }
        if (!same(0, 1)) { ctx.strokeStyle = 'rgba(40,20,5,0.6)'; ctx.beginPath(); ctx.moveTo(px, py + c - 1.5); ctx.lineTo(px + c, py + c - 1.5); ctx.stroke(); }
        if (!same(1, 0)) { ctx.strokeStyle = 'rgba(40,20,5,0.5)'; ctx.beginPath(); ctx.moveTo(px + c - 1.5, py); ctx.lineTo(px + c - 1.5, py + c); ctx.stroke(); }
        if ((x * 7 + y * 3) % 4 === 0) { ctx.fillStyle = 'rgba(60,30,10,0.12)'; ctx.fillRect(px + 2, py + c * 0.45, c - 4, 2); }
      }
      ctx.restore();
    });
    if (this.finished) {
      const k = Math.min(1, (this.t - this.finishT) / 0.5);
      ctx.globalAlpha = 0.5 * (1 - k);
      ctx.fillStyle = '#fff2c8';
      for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) if (this.cells[y][x]) ctx.fillRect(this.ox + x * c, this.oy + y * c, c, c);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  /** Eases in on the shape while the last piece slides home, and back out for the answer. */
  zoom() {
    const p = this.pieces[this.pieces.length - 1], s = (v: number) => { const k = Math.max(0, Math.min(1, v)); return k * k * (3 - 2 * k); };
    return 1 + 0.1 * s((this.t - p.t0) / (p.t1 - p.t0)) * (this.finished ? 1 - s((this.t - this.finishT - 0.3) / 0.6) : 1);
  }

  drawScoreboard(ctx: SKRSContext2D) {
    const placed = this.pieces.filter((p) => p.landed).length;
    const lastFlying = this.t >= this.pieces[this.pieces.length - 1].t0 && !this.finished;
    // one dot per piece; the last one pulses while it flies in
    const n = this.pieces.length, gap = Math.min(54, 800 / n);
    for (let i = 0; i < n; i++) {
      const x = CX - ((n - 1) * gap) / 2 + i * gap, filled = i < placed;
      const pulse = lastFlying && i === n - 1 ? 1 + 0.35 * Math.abs(Math.sin(this.t * 8)) : 1;
      ctx.fillStyle = filled ? '#ffd166' : 'rgba(255,255,255,0.22)';
      ctx.beginPath(); ctx.arc(x, 1550, 11 * pulse, 0, TAU); ctx.fill();
    }
  }

  drawEndCard(ctx: SKRSContext2D) {
    // hold on the finished shape first, then reveal the answer ABOVE it so the shape stays visible
    const k = Math.min(1, (this.t - this.finishT - 0.9) / 0.4);
    if (k <= 0) return;
    const g = ctx.createLinearGradient(0, 0, 0, 550);
    g.addColorStop(0, `rgba(0,0,0,${0.92 * k})`); g.addColorStop(0.8, `rgba(0,0,0,${0.85 * k})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 550);
    ctx.globalAlpha = k; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (this.comps[0]) flagBall(ctx, CX, 250, 90 * easeBack(k), this.comps[0], 1, false);
    const size = textFit(ctx, this.name.toUpperCase(), 900, 100, 960);
    ctx.font = `900 ${size}px Inter`; ctx.fillStyle = this.spec.palette.accent; ctx.fillText(this.name.toUpperCase(), CX, 420);
    ctx.globalAlpha = 1;
  }
}
