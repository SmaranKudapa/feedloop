/**
 * Fun Sims "creative" formats (Dec 2026, owner: "the country aspect is getting old, the new formats should be
 * creative"). No countries, no stats: each one is a satisfying sim with a "wait for it" payoff that viewers try to
 * guess or predict in the first second.
 *
 *  - PictureDrop   (picture_drop):    ~1,500 balls pour into a jar; when it is full they form a hidden picture.
 *  - EscapeMultiply(escape_multiply): balls escape spinning rings; every escape breaks the ring and adds balls.
 *  - MelodyWeb     (melody_web):      a ball darts around a ring in the rhythm of a song, weaving string art.
 *  - SyncWave      (sync_wave):       balls orbit at different speeds, make waves, then all line up again.
 *
 * Everything is decided by the setup (seed + knobs); nothing random happens mid-video.
 */
import { createCanvas, type SKRSContext2D } from '@napi-rs/canvas';
import { MELODIES, toMidi } from './melodies.js';
import { CX, CY, H, hexA, Rng, Sim, W } from './sims.js';
import type { SimSpec } from './types.js';

const TAU = Math.PI * 2;
const clamp = (v: unknown, a: number, b: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; };
const wrap = (a: number) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
const PENTA = [0, 2, 4, 7, 9];
const scaleNote = (root: number, step: number) => root + PENTA[((step % 5) + 5) % 5] + 12 * Math.floor(step / 5);

/** Draws `text` centred at (x, y), shrinking it until it fits `maxW`. */
function fitText(ctx: SKRSContext2D, text: string, x: number, y: number, maxW: number, size: number, weight = 900, min = 30) {
  ctx.font = `${weight} ${size}px Inter`;
  while (ctx.measureText(text).width > maxW && size > min) { size -= 4; ctx.font = `${weight} ${size}px Inter`; }
  ctx.fillText(text, x, y);
  return size;
}

/** A small label + big answer drawn where the hook was (the hook fades out at the finish). */
function drawAnswer(ctx: SKRSContext2D, sim: Sim, small: string, big: string, color: string) {
  const k = Math.min(1, (sim.t - sim.finishT) / 0.35);
  if (k <= 0) return;
  ctx.save();
  ctx.globalAlpha = k;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (small) { ctx.fillStyle = hexA(sim.spec.palette.fg, 0.75); ctx.font = '800 44px Inter'; ctx.fillText(small, CX, 230); }
  const s = 0.7 + 0.3 * Math.min(1, k * 1.4) + (k < 1 ? 0.08 * Math.sin(k * Math.PI) : 0);
  ctx.translate(CX, 340); ctx.scale(s, s);
  ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 36;
  fitText(ctx, big, 0, 0, 960, 128);
  ctx.restore();
}

// =====================================================================================================
// 1. Picture drop: guess the hidden picture before the jar fills
// =====================================================================================================

/** Pictures the jar can hide (Noto Color Emoji glyphs, OFL). Key -> [emoji, answer shown at the end]. */
export const PICTURES: Record<string, [string, string]> = {
  pizza: ['🍕', 'PIZZA'], cat: ['🐱', 'CAT'], dog: ['🐶', 'DOG'], t_rex: ['🦖', 'T-REX'], rocket: ['🚀', 'ROCKET'], earth: ['🌍', 'EARTH'],
  watermelon: ['🍉', 'WATERMELON'], banana: ['🍌', 'BANANA'], rainbow: ['🌈', 'RAINBOW'], fire: ['🔥', 'FIRE'], ghost: ['👻', 'GHOST'],
  octopus: ['🐙', 'OCTOPUS'], panda: ['🐼', 'PANDA'], frog: ['🐸', 'FROG'], penguin: ['🐧', 'PENGUIN'], unicorn: ['🦄', 'UNICORN'],
  burger: ['🍔', 'BURGER'], donut: ['🍩', 'DONUT'], ice_cream: ['🍦', 'ICE CREAM'], avocado: ['🥑', 'AVOCADO'], strawberry: ['🍓', 'STRAWBERRY'],
  pineapple: ['🍍', 'PINEAPPLE'], cactus: ['🌵', 'CACTUS'], sunflower: ['🌻', 'SUNFLOWER'], mushroom: ['🍄', 'MUSHROOM'], crab: ['🦀', 'CRAB'],
  shark: ['🦈', 'SHARK'], whale: ['🐳', 'WHALE'], butterfly: ['🦋', 'BUTTERFLY'], owl: ['🦉', 'OWL'], fox: ['🦊', 'FOX'], lion: ['🦁', 'LION'],
  pig: ['🐷', 'PIG'], monkey: ['🐵', 'MONKEY'], robot: ['🤖', 'ROBOT'], alien: ['👽', 'ALIEN'], crown: ['👑', 'CROWN'], diamond: ['💎', 'DIAMOND'],
  guitar: ['🎸', 'GUITAR'], soccer_ball: ['⚽', 'FOOTBALL'], basketball: ['🏀', 'BASKETBALL'], volcano: ['🌋', 'VOLCANO'], snowman: ['⛄', 'SNOWMAN'],
  christmas_tree: ['🎄', 'CHRISTMAS TREE'], gift: ['🎁', 'GIFT'], moon: ['🌙', 'MOON'], brain: ['🧠', 'BRAIN'], rabbit: ['🐰', 'RABBIT'],
  turtle: ['🐢', 'TURTLE'], snake: ['🐍', 'SNAKE'], taco: ['🌮', 'TACO'], sushi: ['🍣', 'SUSHI'], cookie: ['🍪', 'COOKIE'], cherries: ['🍒', 'CHERRIES'],
  pumpkin: ['🎃', 'PUMPKIN'], lightbulb: ['💡', 'LIGHT BULB'], ufo: ['🛸', 'UFO'], cupcake: ['🧁', 'CUPCAKE'], parrot: ['🦜', 'PARROT'],
  flamingo: ['🦩', 'FLAMINGO'], dragon: ['🐉', 'DRAGON'], koala: ['🐨', 'KOALA'], bee: ['🐝', 'BEE'], ladybug: ['🐞', 'LADYBUG'], snail: ['🐌', 'SNAIL'],
  hot_dog: ['🌭', 'HOT DOG'], popcorn: ['🍿', 'POPCORN'], peach: ['🍑', 'PEACH'], lemon: ['🍋', 'LEMON'], grapes: ['🍇', 'GRAPES'],
  rose: ['🌹', 'ROSE'], palm_tree: ['🌴', 'PALM TREE'], tornado: ['🌪️', 'TORNADO'], snowflake: ['❄️', 'SNOWFLAKE'], trophy: ['🏆', 'TROPHY'],
  joystick: ['🕹️', 'JOYSTICK'], headphones: ['🎧', 'HEADPHONES'], rubber_duck: ['🐤', 'CHICK'], santa: ['🎅', 'SANTA'], reindeer: ['🦌', 'DEER'],
};

/** Jar interior (the picture is mapped onto the filled part of it). */
const JX0 = 160, JX1 = 920, JY1 = 1320, JY0 = 560, SPOUT_Y = 455;
const PH = 1 / 240; // physics step (one per render substep)

interface DropWorld {
  n: number; r: number; k: number; spawned: number; rng: Rng; t0: number; spawnDur: number; settleK: number;
  x: Float64Array; y: Float64Array; px: Float64Array; py: Float64Array; land: Uint8Array;
  head: Int32Array; next: Int32Array; cols: number; rows: number; cs: number; gy0: number;
}

function dropWorld(spec: SimSpec): DropWorld {
  const c = spec.custom ?? {};
  const r = clamp(c.ballSize, 7, 12, 9);
  const area = (JX1 - JX0) * (JY1 - JY0);
  const n = Math.round(clamp(c.fill, 0.6, 1, 0.95) * area * 0.8 / (Math.PI * r * r));
  // (measured: these balls settle at ~0.85 of the area, so the default fills the jar to about 90%)
  const spawnDur = clamp(spec.durationSec - 6, 12, 30, 20);
  const t0 = 0.5;
  const cs = 2 * r, gy0 = SPOUT_Y - 80;
  const cols = Math.ceil((JX1 - JX0) / cs) + 1, rows = Math.ceil((JY1 - gy0) / cs) + 1;
  return {
    n, r, k: 0, spawned: 0, rng: new Rng((spec.seed ^ 0x5eed) >>> 0), t0, spawnDur, settleK: Math.round((t0 + spawnDur + 2.2) / PH),
    x: new Float64Array(n), y: new Float64Array(n), px: new Float64Array(n), py: new Float64Array(n), land: new Uint8Array(n),
    head: new Int32Array(cols * rows), next: new Int32Array(n), cols, rows, cs, gy0,
  };
}

/** Where the spout is at time t: it sweeps the jar's width back and forth so the jar fills in level layers. */
function spoutX(w: DropWorld, t: number) {
  const span = JX1 - JX0 - 4 * w.r, period = 1.7;
  const u = ((t / period) % 1 + 1) % 1, tri = u < 0.5 ? u * 2 : 2 - u * 2;
  return JX0 + 2 * w.r + span * (0.5 - 0.5 * Math.cos(tri * Math.PI));
}

/** One physics step (position-based: integrate, then push overlapping balls apart and keep them in the jar). */
function dropStep(w: DropWorld, onLand?: (i: number) => void) {
  w.k++;
  const t = w.k * PH, r = w.r, d2 = 2 * r;
  const target = Math.min(w.n, Math.max(0, Math.floor(((t - w.t0) / w.spawnDur) * w.n)));
  while (w.spawned < target) {
    const i = w.spawned++;
    const sx = spoutX(w, t) + w.rng.range(-r * 0.6, r * 0.6), vx = w.rng.range(-60, 60), vy = 520 + w.rng.range(0, 80);
    w.x[i] = sx; w.y[i] = SPOUT_Y; w.px[i] = sx - vx * PH; w.py[i] = SPOUT_Y - vy * PH;
  }
  const m = w.spawned, g = 2600 * PH * PH;
  const { x, y, px, py } = w;
  for (let i = 0; i < m; i++) {
    let vx = (x[i] - px[i]) * 0.998, vy = (y[i] - py[i]) * 0.998 + g;
    const sp = Math.hypot(vx, vy), cap = 1800 * PH;
    if (sp > cap) { vx *= cap / sp; vy *= cap / sp; }
    if (vy < -420 * PH) vy = -420 * PH; // crowding pushes can't fling a ball up out of the jar
    px[i] = x[i]; py[i] = y[i]; x[i] += vx; y[i] += vy;
  }
  for (let it = 0; it < 2; it++) {
    w.head.fill(-1);
    for (let i = 0; i < m; i++) {
      const cx = Math.min(w.cols - 1, Math.max(0, Math.floor((x[i] - JX0) / w.cs))), cy = Math.min(w.rows - 1, Math.max(0, Math.floor((y[i] - w.gy0) / w.cs)));
      const c = cy * w.cols + cx; w.next[i] = w.head[c]; w.head[c] = i;
    }
    for (let cy = 0; cy < w.rows; cy++) for (let cx = 0; cx < w.cols; cx++) {
      for (let i = w.head[cy * w.cols + cx]; i >= 0; i = w.next[i]) {
        for (let oy = 0; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          if (oy === 0 && ox < 0) continue;
          const nx = cx + ox, ny = cy + oy;
          if (nx < 0 || nx >= w.cols || ny >= w.rows) continue;
          for (let j = oy === 0 && ox === 0 ? w.next[i] : w.head[ny * w.cols + nx]; j >= 0; j = w.next[j]) {
            const dx = x[j] - x[i], dy = y[j] - y[i], dd = dx * dx + dy * dy;
            if (dd >= d2 * d2 || dd === 0) continue;
            const d = Math.sqrt(dd), push = (d2 - d) * 0.5 / d;
            x[i] -= dx * push; y[i] -= dy * push; x[j] += dx * push; y[j] += dy * push;
            if (!w.land[i] || !w.land[j]) { if (!w.land[i]) { w.land[i] = 1; onLand?.(i); } if (!w.land[j]) { w.land[j] = 1; onLand?.(j); } }
          }
        }
      }
    }
    for (let i = 0; i < m; i++) {
      if (x[i] < JX0 + r) x[i] = JX0 + r; else if (x[i] > JX1 - r) x[i] = JX1 - r;
      if (y[i] > JY1 - r) { y[i] = JY1 - r; if (!w.land[i]) { w.land[i] = 1; onLand?.(i); } }
      else if (y[i] < SPOUT_Y - 20) y[i] = SPOUT_Y - 20; // an invisible lid just above the spout
    }
  }
}

interface DropPlan { colors: string[]; fillTop: number; fill: number; pictureOk: boolean }
const dropPlans = new Map<string, DropPlan>();

/** Runs the whole fill once (no drawing) to learn where every ball ends up, then colours each ball by the pixel
 *  of the picture at its final spot. The render runs the same deterministic physics, so the picture forms. */
function planDrop(spec: SimSpec, emoji: string): DropPlan {
  const key = JSON.stringify([spec.seed, spec.durationSec, spec.custom ?? {}]);
  const hit = dropPlans.get(key);
  if (hit) return hit;
  const w = dropWorld(spec);
  while (w.k < w.settleK) dropStep(w);
  let top = JY1;
  for (let i = 0; i < w.n; i++) top = Math.min(top, w.y[i] - w.r);
  const fillTop = Math.max(JY0 - 40, top);
  const fill = (JY1 - fillTop) / (JY1 - JY0);
  // the picture, fitted into the filled part of the jar
  const pw = JX1 - JX0, ph = Math.max(40, Math.round(JY1 - fillTop));
  const cv = createCanvas(pw, ph), cx = cv.getContext('2d');
  let size = Math.min(pw, ph) * 0.8;
  cx.font = `${size}px "Noto Color Emoji"`;
  const m = cx.measureText(emoji);
  const gw = (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) || size, gh = (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) || size;
  size *= Math.min((pw * 0.86) / gw, (ph * 0.86) / gh);
  cx.font = `${size}px "Noto Color Emoji"`;
  const m2 = cx.measureText(emoji);
  cx.textBaseline = 'alphabetic'; cx.textAlign = 'left';
  const bx = (pw - (m2.actualBoundingBoxRight - m2.actualBoundingBoxLeft)) / 2 + m2.actualBoundingBoxLeft;
  const by = (ph - (m2.actualBoundingBoxAscent + m2.actualBoundingBoxDescent)) / 2 + m2.actualBoundingBoxAscent;
  cx.fillText(emoji, bx, by);
  const img = cx.getImageData(0, 0, pw, ph).data;
  // backdrop: light behind a dark picture, dark behind a bright one, so the shape always reads
  let lum = 0, opaque = 0;
  const hues = new Set<number>();
  for (let p = 0; p < img.length; p += 16) if (img[p + 3] > 128) { opaque++; lum += (0.3 * img[p] + 0.59 * img[p + 1] + 0.11 * img[p + 2]) / 255; hues.add(((img[p] >> 5) << 6) | ((img[p + 1] >> 5) << 3) | (img[p + 2] >> 5)); }
  const share = opaque / (img.length / 16);
  const bright = opaque ? lum / opaque > 0.72 : false;
  const back = bright ? [30, 36, 52] : [238, 233, 224];
  const pictureOk = share > 0.08 && hues.size > 3; // a missing emoji font draws an empty box: never post that
  const colors: string[] = new Array(w.n);
  const rs = Math.max(1, Math.round(w.r * 0.5));
  for (let i = 0; i < w.n; i++) {
    const ix = Math.round(w.x[i] - JX0), iy = Math.round(w.y[i] - fillTop);
    let R = 0, G = 0, B = 0, cnt = 0;
    for (const [ox, oy] of [[0, 0], [rs, 0], [-rs, 0], [0, rs], [0, -rs]]) {
      const qx = Math.min(pw - 1, Math.max(0, ix + ox)), qy = Math.min(ph - 1, Math.max(0, iy + oy));
      const o = (qy * pw + qx) * 4, a = img[o + 3] / 255;
      R += img[o] * a + back[0] * (1 - a); G += img[o + 1] * a + back[1] * (1 - a); B += img[o + 2] * a + back[2] * (1 - a); cnt++;
    }
    colors[i] = `rgb(${Math.round(R / cnt)},${Math.round(G / cnt)},${Math.round(B / cnt)})`;
  }
  const plan = { colors, fillTop, fill, pictureOk };
  dropPlans.set(key, plan);
  return plan;
}

export class PictureDrop extends Sim {
  w: DropWorld;
  plan: DropPlan;
  emoji: string;
  answer: string;
  lastNote = -1;
  constructor(spec: SimSpec) {
    super(spec);
    const c = spec.custom ?? {};
    const pick = PICTURES[String(c.picture ?? '')] ?? PICTURES.pizza;
    this.emoji = pick[0];
    this.answer = String(c.answer ?? pick[1]).toUpperCase().slice(0, 16);
    this.w = dropWorld(spec);
    this.plan = planDrop(spec, this.emoji);
  }

  physics(_dt: number) {
    dropStep(this.w);
    const w = this.w, t = this.t;
    // a soft rising arpeggio while it pours: pitch follows how full the jar is
    if (w.spawned > 0 && w.spawned < w.n && t - this.lastNote >= 0.12) {
      this.lastNote = t;
      const step = Math.floor((w.spawned / w.n) * 14);
      this.events.push({ t, kind: 'note', strength: 0.35, midi: scaleNote(this.spec.sound.root, step + (Math.floor(t / 0.12) % 3)), dur: 0.14 });
    }
    if (w.k >= w.settleK) {
      this.finish(null, 'IT WAS', this.answer);
      this.events.push({ t, kind: 'shimmer', strength: 1 });
    }
  }

  outroSec() { return 2.8; }
  timeUp() { /* the pour decides the length */ }
  scoreboard() { return []; }
  focus() { return this.w.spawned < this.w.n ? { x: spoutX(this.w, this.t), y: SPOUT_Y } : { x: CX, y: 940 }; }
  qaSummary() {
    return [
      { key: 'picture_ok', label: 'Hidden picture drew correctly', value: this.plan.pictureOk ? 1 : 0, min: 1 },
      { key: 'jar_fill', label: 'Jar filled', value: Math.min(1, this.plan.fill), min: 0.8 },
    ];
  }

  drawWorld(ctx: SKRSContext2D) {
    const w = this.w, r = w.r, { fg, accent } = this.spec.palette;
    // jar back
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    ctx.beginPath(); ctx.roundRect(JX0 - 6, JY0 - 30, JX1 - JX0 + 12, JY1 - JY0 + 36, [8, 8, 46, 46]); ctx.fill();
    // balls (flat discs, slightly overlapping so the picture reads as a mosaic)
    const { x, y } = w, cols = this.plan.colors;
    for (let i = 0; i < w.spawned; i++) {
      ctx.fillStyle = cols[i];
      ctx.beginPath(); ctx.arc(x[i], y[i], r + 0.7, 0, TAU); ctx.fill();
    }
    // glass: outline + shine
    ctx.strokeStyle = hexA(fg, 0.55); ctx.lineWidth = 8; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(JX0 - 6, JY0 - 60); ctx.lineTo(JX0 - 6, JY1 - 40); ctx.arcTo(JX0 - 6, JY1 + 6, JX0 + 40, JY1 + 6, 46);
    ctx.lineTo(JX1 - 40, JY1 + 6); ctx.arcTo(JX1 + 6, JY1 + 6, JX1 + 6, JY1 - 40, 46); ctx.lineTo(JX1 + 6, JY0 - 60);
    ctx.stroke();
    const sh = ctx.createLinearGradient(JX0, 0, JX0 + 120, 0);
    sh.addColorStop(0, 'rgba(255,255,255,0.16)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sh; ctx.fillRect(JX0 + 14, JY0, 70, JY1 - JY0 - 60);
    // spout (sweeps while pouring, parks in the middle after)
    const pouring = w.spawned < w.n;
    const sx = pouring ? spoutX(w, this.t) : CX;
    const a = pouring ? 1 : Math.max(0, 1 - (this.t - (w.t0 + w.spawnDur)) / 0.6);
    if (a > 0) {
      ctx.globalAlpha = a;
      ctx.fillStyle = hexA(fg, 0.9);
      ctx.beginPath(); ctx.moveTo(sx - 46, SPOUT_Y - 70); ctx.lineTo(sx + 46, SPOUT_Y - 70); ctx.lineTo(sx + 16, SPOUT_Y - 18); ctx.lineTo(sx - 16, SPOUT_Y - 18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = accent; ctx.fillRect(sx - 16, SPOUT_Y - 22, 32, 8);
      ctx.globalAlpha = 1;
    }
    // reveal: a shine sweeps across the finished picture
    if (this.finished) {
      const k = (this.t - this.finishT) / 0.9;
      if (k > 0 && k < 1) {
        const xx = JX0 - 200 + (JX1 - JX0 + 400) * k;
        const g = ctx.createLinearGradient(xx - 120, 0, xx + 120, 0);
        g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.fillRect(JX0, this.plan.fillTop, JX1 - JX0, JY1 - this.plan.fillTop);
      }
    }
  }

  drawEndCard(ctx: SKRSContext2D) {
    drawAnswer(ctx, this, 'IT WAS', this.answer, this.spec.palette.accent);
  }
}

// =====================================================================================================
// 2. Escape & multiply: every ball that escapes breaks the ring and adds more balls
// =====================================================================================================

const escapeGaps = new Map<string, number>();
/** How fast gaps shrink outward (measured Dec 2026: 0.5 keeps the breaks evenly paced instead of stalling on the last ring). */
const GAP_POW = 0.5;
interface ERing { r: number; angle: number; spin: number; gapHalf: number; broken: boolean; hue: number; brokeT: number }
interface EBall { x: number; y: number; vx: number; vy: number; r: number; hue: number; born: number; flash: number }

export class EscapeMultiply extends Sim {
  rings: ERing[] = [];
  eb: EBall[] = [];
  per: number;
  speed: number;
  notes: number[] = [];
  noteI = 0;
  lastBounce = -1;
  escapes = 0;
  ballR: number;
  /** Gap length that makes this seed's run end closest to ~durationSec - 3 (the engine times the run; cached). */
  static timedGap(spec: SimSpec): number {
    const key = JSON.stringify([spec.seed, spec.durationSec, spec.custom ?? {}, spec.melody ?? '']);
    const hit = escapeGaps.get(key);
    if (hit !== undefined) return hit;
    const target = Math.max(14, spec.durationSec - 3);
    let best = 100, bestErr = Infinity;
    for (let gap = 40; gap <= 160; gap += 5) {
      const s = new EscapeMultiply({ ...spec, durationSec: 999, custom: { ...(spec.custom ?? {}), gap } }, true);
      while (!s.finished && s.t < spec.durationSec - 0.8) s.step(1 / 240); // same step as the render, so the run matches exactly
      const err = s.finished ? Math.abs(s.t - target) : 99 - gap * 0.01; // finishing late (cut off by time) is the worst
      if (err < bestErr) { bestErr = err; best = gap; }
    }
    escapeGaps.set(key, best);
    return best;
  }

  constructor(spec: SimSpec, probe = false) {
    super(spec);
    const c = { ...(spec.custom ?? {}) };
    if (!probe && c.gap === undefined) c.gap = EscapeMultiply.timedGap(spec);
    const n = Math.round(clamp(c.rings, 8, 32, 24));
    // outer rings get smaller gaps, so the race doesn't run away as balls multiply
    const gap = clamp(c.gap, 40, 160, 70), spin = clamp(c.spin, 0.4, 2.2, 1.0);
    this.per = Math.round(clamp(c.perEscape, 1, 3, 2));
    this.ballR = clamp(c.ballSize, 9, 18, 13);
    this.speed = clamp(c.speed, 400, 1100, 640);
    for (let k = 0; k < n; k++) {
      const u = n > 1 ? k / (n - 1) : 0;
      this.rings.push({ r: 90 + 360 * u, angle: this.rng.range(0, TAU), spin: spin * (k % 2 ? -1 : 1) * (1 + 0.04 * k), gapHalf: Math.min(1.2, (gap / 90) * Math.pow(90 / (90 + 360 * u), GAP_POW)) / 2, broken: false, hue: (u * 300 + 200) % 360, brokeT: -1 });
    }
    const mel = MELODIES[String(spec.melody ?? c.melody ?? '')];
    if (mel) this.notes = mel.notes.map(([p]) => toMidi(p)).filter((m): m is number => m != null);
    this.spawn(1);
  }

  spawn(k: number) {
    for (let i = 0; i < k; i++) {
      const a = this.rng.range(0, TAU), hue = (this.eb.length * 47) % 360;
      this.eb.push({ x: CX + Math.cos(a) * 6, y: CY + Math.sin(a) * 6, vx: Math.cos(a) * this.speed, vy: Math.sin(a) * this.speed, r: this.ballR, hue, born: this.t, flash: 1 });
    }
  }

  bounceSound(strength: number) {
    if (this.t - this.lastBounce < 0.085) return;
    this.lastBounce = this.t;
    if (this.notes.length) { this.events.push({ t: this.t, kind: 'note', strength, midi: this.notes[this.noteI % this.notes.length], dur: 0.22 }); this.noteI++; }
    else this.emit('bounce', strength);
  }

  physics(dt: number) {
    for (const r of this.rings) r.angle += r.spin * dt;
    const k = this.rings.findIndex((r) => !r.broken);
    for (const b of this.eb) { b.x += b.vx * dt; b.y += b.vy * dt; b.flash = Math.max(0, b.flash - dt * 3); }
    if (k >= 0) {
      const ring = this.rings[k];
      for (const b of this.eb) {
        const dx = b.x - CX, dy = b.y - CY, d = Math.hypot(dx, dy) || 1;
        if (d + b.r < ring.r) continue;
        const rel = wrap(Math.atan2(dy, dx) - ring.angle);
        const fits = Math.abs(rel) < ring.gapHalf - Math.asin(Math.min(1, b.r / ring.r));
        if (fits) {
          if (d - b.r > ring.r) { this.breakRing(k); break; }
          continue;
        }
        const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
        if (vn > 0) { b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny; b.flash = 1; this.bounceSound(0.5); }
        b.x = CX + nx * (ring.r - b.r); b.y = CY + ny * (ring.r - b.r);
      }
    }
    // balls bounce off each other, then keep a constant speed so the arena stays lively
    const bs = this.eb;
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
      const a = bs[i], b = bs[j], dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r, dd = dx * dx + dy * dy;
      if (dd >= min * min || dd === 0) continue;
      const d = Math.sqrt(dd), nx = dx / d, ny = dy / d, o = (min - d) / 2;
      a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel > 0) { a.vx -= rel * nx; a.vy -= rel * ny; b.vx += rel * nx; b.vy += rel * ny; }
    }
    for (const b of bs) { const s = Math.hypot(b.vx, b.vy) || 1; b.vx *= this.speed / s; b.vy *= this.speed / s; }
  }

  breakRing(k: number) {
    const ring = this.rings[k];
    ring.broken = true; ring.brokeT = this.t; this.escapes++;
    this.emit('break', 0.9);
    const col = `hsl(${ring.hue},90%,62%)`;
    for (let i = 0; i < 36; i++) { const a = (i / 36) * TAU; this.burst(CX + Math.cos(a) * ring.r, CY + Math.sin(a) * ring.r, col, 1, 380); }
    if (this.rings.every((r) => r.broken)) { this.finish(null, 'ESCAPED WITH', `${this.eb.length} BALLS`); return; }
    this.spawn(this.per);
  }

  step(dt: number) {
    super.step(dt);
    if (this.finished) for (const b of this.eb) { b.x += b.vx * dt * 1.4; b.y += b.vy * dt * 1.4; }
  }

  timeUp() { this.finish(null, 'TIME!', `${this.eb.length} BALLS`); }
  scoreboard() { return []; }
  outroSec() { return 2.4; }

  drawWorld(ctx: SKRSContext2D) {
    const { fg } = this.spec.palette;
    const k = this.rings.findIndex((r) => !r.broken);
    this.rings.forEach((ring, i) => {
      if (ring.broken) return;
      ctx.strokeStyle = `hsl(${ring.hue},90%,62%)`;
      ctx.globalAlpha = i === k ? 1 : 0.45;
      ctx.lineWidth = i === k ? 9 : 6; ctx.lineCap = 'round';
      if (i === k) { ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 22; }
      ctx.beginPath(); ctx.arc(CX, CY, ring.r, ring.angle + ring.gapHalf, ring.angle - ring.gapHalf + TAU); ctx.stroke();
      ctx.shadowBlur = 0;
    });
    ctx.globalAlpha = 1;
    for (const b of this.eb) {
      const col = `hsl(${b.hue},95%,62%)`;
      ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 18;
      const pop = Math.min(1, (this.t - b.born) / 0.25);
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r * (0.4 + 0.6 * pop), 0, TAU); ctx.fill();
      ctx.shadowBlur = 0;
      if (b.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${0.6 * b.flash})`; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill(); }
    }
    // the one counter: how many balls there are now
    if (!this.finished) {
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = fg; ctx.font = '900 84px Inter';
      ctx.fillText(`${this.eb.length}`, CX, 1580);
      ctx.fillStyle = hexA(fg, 0.6); ctx.font = '800 34px Inter';
      ctx.fillText(this.eb.length === 1 ? 'BALL' : 'BALLS', CX, 1645);
    }
  }

  drawEndCard(ctx: SKRSContext2D) {
    const k = Math.min(1, (this.t - this.finishT) / 0.4);
    ctx.fillStyle = `rgba(0,0,0,${0.45 * k})`; ctx.fillRect(0, 0, W, H);
    drawAnswer(ctx, this, this.winnerLine, this.bigText, this.spec.palette.accent);
  }
}

// =====================================================================================================
// 3. Melody web: a ball darts around a ring in the song's rhythm, weaving string art
// =====================================================================================================

interface WebNote { t: number; midi: number; dur: number; a: number; x: number; y: number; hue: number }

export class MelodyWeb extends Sim {
  notes: WebNote[] = [];
  title: string;
  end: number;
  RR = 420;
  constructor(spec: SimSpec) {
    super(spec);
    const c = spec.custom ?? {};
    const mel = MELODIES[String(spec.melody ?? c.melody ?? '')] ?? MELODIES.ode_to_joy;
    this.title = mel.title.toUpperCase();
    const spb = 60 / mel.bpm;
    // the step around the ring: a fixed turn plus a little per pitch, so every song weaves its own pattern
    const turn = clamp(c.turn, 0.25, 0.48, 0.382) * TAU, bend = clamp(c.bend, 0, 0.08, 0.035) * TAU;
    const midis = mel.notes.map(([p]) => toMidi(p)).filter((m): m is number => m != null);
    const mean = midis.reduce((a, b) => a + b, 0) / Math.max(1, midis.length);
    let t = 1.3, a = Math.PI / 2;
    for (let i = 0; i < mel.notes.length; i++) {
      const [p, beats] = mel.notes[i];
      const midi = toMidi(p);
      if (midi != null) {
        if (this.notes.length) a += turn + bend * (midi - mean) / 6;
        this.notes.push({ t, midi, dur: beats * spb, a, x: CX + Math.cos(a) * this.RR, y: CY + Math.sin(a) * this.RR, hue: ((midi % 12) / 12) * 360 });
      }
      t += beats * spb;
    }
    this.end = this.notes[this.notes.length - 1].t + 0.6;
    spec.durationSec = Math.max(spec.durationSec, this.end + 1); // the song decides the length
  }

  ball(t: number) {
    const n = this.notes;
    if (t <= n[0].t) { const k = Math.max(0, (t - (n[0].t - 0.7)) / 0.7); return { x: CX + (n[0].x - CX) * k * k, y: CY + (n[0].y - CY) * k * k, i: -1 }; }
    for (let i = 0; i < n.length - 1; i++) if (t < n[i + 1].t) {
      const k = (t - n[i].t) / (n[i + 1].t - n[i].t);
      return { x: n[i].x + (n[i + 1].x - n[i].x) * k, y: n[i].y + (n[i + 1].y - n[i].y) * k, i };
    }
    const l = n[n.length - 1];
    return { x: l.x, y: l.y, i: n.length - 1 };
  }

  physics(dt: number) {
    for (const n of this.notes) if (this.t < n.t && this.t + dt >= n.t) {
      this.events.push({ t: n.t, kind: 'note', strength: 0.8, midi: n.midi, dur: n.dur });
      this.burst(n.x, n.y, `hsl(${n.hue},90%,65%)`, 8, 240);
    }
    if (this.t >= this.end) this.finish(null, 'THE SONG WAS', this.title);
  }

  timeUp() { this.finish(null, 'THE SONG WAS', this.title); }
  scoreboard() { return []; }
  outroSec() { return 2.8; }
  focus() { const b = this.ball(this.t); return { x: b.x, y: b.y }; }

  drawWorld(ctx: SKRSContext2D) {
    const { fg } = this.spec.palette;
    ctx.strokeStyle = hexA(fg, 0.35); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(CX, CY, this.RR + 6, 0, TAU); ctx.stroke();
    const b = this.ball(this.t), n = this.notes;
    const glow = this.finished ? 0.25 + 0.2 * Math.sin((this.t - this.finishT) * 6) : 0;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < n.length - 1 && i < b.i; i++) {
      ctx.strokeStyle = `hsla(${n[i + 1].hue},90%,60%,${0.55 + glow})`;
      ctx.beginPath(); ctx.moveTo(n[i].x, n[i].y); ctx.lineTo(n[i + 1].x, n[i + 1].y); ctx.stroke();
    }
    if (b.i >= 0 && b.i < n.length - 1) {
      ctx.strokeStyle = `hsla(${n[b.i + 1].hue},95%,70%,0.95)`; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(n[b.i].x, n[b.i].y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.restore();
    // pegs where the ball touched the ring, lit up as they are hit
    for (const p of n) {
      if (this.t < p.t) continue;
      const age = this.t - p.t;
      ctx.fillStyle = `hsl(${p.hue},90%,${age < 0.3 ? 85 : 62}%)`;
      ctx.beginPath(); ctx.arc(p.x, p.y, age < 0.3 ? 12 - 18 * age : 6, 0, TAU); ctx.fill();
    }
    // the ball, with a short comet trail
    for (let k = 7; k >= 0; k--) {
      const q = this.ball(this.t - k * 0.018);
      ctx.globalAlpha = k === 0 ? 1 : 0.1 * (7 - k) / 7;
      ctx.fillStyle = '#ffffff'; ctx.shadowColor = '#ffffff'; ctx.shadowBlur = k === 0 ? 30 : 0;
      ctx.beginPath(); ctx.arc(q.x, q.y, 18, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  }

  drawEndCard(ctx: SKRSContext2D) {
    drawAnswer(ctx, this, 'THE SONG WAS', this.title, this.spec.palette.accent);
  }
}

// =====================================================================================================
// 4. Sync wave: balls orbit at different speeds, make waves, then all line up again
// =====================================================================================================

export class SyncWave extends Sim {
  n: number;
  laps: number[] = [];
  radii: number[] = [];
  midis: number[] = [];
  T: number;
  t0 = 0.8;
  lastLap: number[] = [];
  flash: number[] = [];
  constructor(spec: SimSpec) {
    super(spec);
    const c = spec.custom ?? {};
    this.n = Math.round(clamp(c.balls, 8, 32, 20));
    const minLaps = Math.round(clamp(c.minLaps, 4, 30, 12));
    this.T = clamp(spec.durationSec - 2.4, 15, 55, 30);
    for (let i = 0; i < this.n; i++) {
      this.radii.push(70 + (370 * i) / (this.n - 1));
      this.laps.push(minLaps + (this.n - 1 - i)); // inner rings run the most laps
      this.midis.push(scaleNote(spec.sound.root - 5, this.n - 1 - i));
      this.lastLap.push(0); this.flash.push(0);
    }
  }

  angle(i: number, t: number) {
    const u = Math.max(0, Math.min(this.T, t - this.t0));
    return -Math.PI / 2 + TAU * this.laps[i] * (u / this.T);
  }
  sync(t: number) {
    let sx = 0, sy = 0;
    for (let i = 0; i < this.n; i++) { const a = this.angle(i, t); sx += Math.cos(a); sy += Math.sin(a); }
    return Math.hypot(sx, sy) / this.n;
  }

  physics(dt: number) {
    const u = this.t - this.t0;
    for (let i = 0; i < this.n; i++) {
      this.flash[i] = Math.max(0, this.flash[i] - dt * 3);
      if (u <= 0) continue;
      const lap = Math.floor(this.laps[i] * Math.min(this.T, u) / this.T + 1e-9);
      if (lap > this.lastLap[i]) {
        this.lastLap[i] = lap; this.flash[i] = 1;
        this.events.push({ t: this.t, kind: 'note', strength: 0.55, midi: this.midis[i], dur: 0.3 });
      }
    }
    if (u >= this.T) this.finish(null, 'ALL', 'IN SYNC');
  }

  timeUp() { /* the cycle decides the length */ }
  scoreboard() { return []; }
  outroSec() { return 2.4; }
  focus() { const a = this.angle(this.n - 1, this.t); return { x: CX + Math.cos(a) * this.radii[this.n - 1], y: CY + Math.sin(a) * this.radii[this.n - 1] }; }

  drawWorld(ctx: SKRSContext2D) {
    const { fg } = this.spec.palette;
    const hue = (i: number) => (200 + (i / this.n) * 300) % 360;
    // the trigger line: a ball plays its note every time it crosses it
    ctx.strokeStyle = hexA(fg, 0.25); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(CX, CY); ctx.lineTo(CX, CY - this.radii[this.n - 1] - 30); ctx.stroke();
    for (let i = 0; i < this.n; i++) {
      ctx.strokeStyle = `hsla(${hue(i)},80%,60%,${0.16 + 0.5 * this.flash[i]})`;
      ctx.lineWidth = 2 + 4 * this.flash[i];
      ctx.beginPath(); ctx.arc(CX, CY, this.radii[i], 0, TAU); ctx.stroke();
    }
    const pts = this.radii.map((r, i) => { const a = this.angle(i, this.t); return [CX + Math.cos(a) * r, CY + Math.sin(a) * r]; });
    // a line threads the balls from the middle out, so the waves and spirals show
    ctx.strokeStyle = hexA(fg, 0.45); ctx.lineWidth = 3; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(CX, CY); for (const [x, y] of pts) ctx.lineTo(x, y); ctx.stroke();
    pts.forEach(([x, y], i) => {
      const col = `hsl(${hue(i)},95%,${62 + 20 * this.flash[i]}%)`;
      ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 16 + 20 * this.flash[i];
      ctx.beginPath(); ctx.arc(x, y, 15 + 6 * this.flash[i], 0, TAU); ctx.fill();
    });
    ctx.shadowBlur = 0;
    // the one counter: how lined up they are right now
    if (!this.finished) {
      const s = Math.round(this.sync(this.t) * 100);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = fg; ctx.font = '900 84px Inter';
      ctx.fillText(`${s}%`, CX, 1580);
      ctx.fillStyle = hexA(fg, 0.6); ctx.font = '800 34px Inter';
      ctx.fillText('IN SYNC', CX, 1645);
    }
  }

  drawEndCard(ctx: SKRSContext2D) {
    const k = (this.t - this.finishT);
    if (k < 0.35) { ctx.fillStyle = `rgba(255,255,255,${0.4 * (1 - k / 0.35)})`; ctx.fillRect(0, 0, W, H); }
    drawAnswer(ctx, this, '100%', 'IN SYNC', this.spec.palette.accent);
  }
}
