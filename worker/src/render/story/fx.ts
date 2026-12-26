import { noInk } from './ink.js';
import type { SKRSContext2D } from '@napi-rs/canvas';
import type { Fx } from '../../story/script.js';
import { rgba } from './color.js';
import { glowCircle } from './items.js';
import type { Pal } from './scenes.js';

type Ctx = SKRSContext2D;
const W = 1080, H = 1920, TAU = Math.PI * 2;
const hash = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

/** Screen-space effects over the whole frame; a = fade (0..1). Deterministic in t. */
export function drawFx(ctx: Ctx, fx: Fx, t: number, a: number, pal: Pal, focusX = W / 2) {
  if (a <= 0) return;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  switch (fx) {
    case 'rays': {
      ctx.globalCompositeOperation = 'lighter';
      // broad, soft shafts leaning from the sun side (hard-edged stripes read as curtains)
      ctx.transform(1, 0, -0.34, 1, 330, 0);
      for (let i = 0; i < 6; i++) {
        const x = W * 0.5 + (i - 2.2) * 230 + Math.sin(t * 0.25 + i * 1.7) * 50, w = 70 + hash(i, 1) * 130, k = 0.6 + 0.4 * Math.sin(t * 0.7 + i * 2.1);
        const g = ctx.createLinearGradient(x - w, 0, x + w, 0); g.addColorStop(0, rgba(pal.light, 0)); g.addColorStop(0.5, rgba(pal.light, 0.13 * a * k)); g.addColorStop(1, rgba(pal.light, 0));
        ctx.fillStyle = g; ctx.fillRect(x - w, -100, w * 2, H + 300);
      }
      break;
    }
    case 'dust': case 'sparkles': {
      const n = fx === 'dust' ? 60 : 36;
      for (let i = 0; i < n; i++) {
        const sp = 8 + hash(i, 2) * 20;
        const x = fx === 'sparkles' ? focusX + (hash(i, 3) - 0.5) * 520 + Math.sin(t + i) * 20 : (hash(i, 3) * W + Math.sin(t * 0.3 + i) * 30) % W;
        const y = fx === 'sparkles' ? 500 + hash(i, 4) * 900 - ((t * sp) % 200) : (hash(i, 4) * H - t * sp + H * 4) % H;
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * (1 + hash(i, 5) * 2) + i));
        const r = fx === 'dust' ? 1.5 + hash(i, 6) * 2.5 : 3 + hash(i, 6) * 4;
        if (fx === 'sparkles') { glowCircle(ctx, x, y, r * 5, pal.accent, 0.5 * tw * a); ctx.fillStyle = rgba('#fff8e0', tw * a); ctx.beginPath(); ctx.moveTo(x, y - r * 2); ctx.lineTo(x + r * 0.5, y); ctx.lineTo(x, y + r * 2); ctx.lineTo(x - r * 0.5, y); ctx.closePath(); ctx.fill(); }
        else { ctx.fillStyle = rgba(pal.light, 0.45 * tw * a); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
      }
      break;
    }
    case 'embers': {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 50; i++) {
        const sp = 60 + hash(i, 2) * 120, x = (hash(i, 3) * W + Math.sin(t * 1.3 + i) * 40) % W, y = (H - ((t * sp + hash(i, 4) * H) % H));
        glowCircle(ctx, x, y, 10, '#ff9a3a', 0.8 * a); ctx.fillStyle = rgba('#ffd27a', a); ctx.beginPath(); ctx.arc(x, y, 2.5, 0, TAU); ctx.fill();
      }
      break;
    }
    case 'petals': {
      for (let i = 0; i < 40; i++) {
        const sp = 70 + hash(i, 2) * 90, x = (hash(i, 3) * W + Math.sin(t * 0.9 + i) * 60) % W, y = (t * sp + hash(i, 4) * H) % (H + 100) - 50;
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * (1 + hash(i, 5)) + i);
        ctx.fillStyle = rgba(i % 3 ? '#f2a0b4' : '#f5b042', 0.9 * a); ctx.beginPath(); ctx.ellipse(0, 0, 11, 6, 0, 0, TAU); ctx.fill(); ctx.restore();
      }
      break;
    }
    case 'rain': {
      ctx.strokeStyle = rgba('#c8d8f0', 0.35 * a); ctx.lineWidth = 2;
      for (let i = 0; i < 120; i++) { const x = (hash(i, 3) * W * 1.3 + t * 300) % (W * 1.3) - 100, y = (hash(i, 4) * H + t * 1500) % H; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 14, y + 46); ctx.stroke(); }
      break;
    }
    case 'snow': {
      for (let i = 0; i < 90; i++) { const x = (hash(i, 3) * W + Math.sin(t + i) * 30) % W, y = (hash(i, 4) * H + t * (40 + hash(i, 2) * 50)) % H; ctx.fillStyle = rgba('#ffffff', 0.7 * a); ctx.beginPath(); ctx.arc(x, y, 2 + hash(i, 6) * 3, 0, TAU); ctx.fill(); }
      break;
    }
    case 'fog': case 'smoke': {
      for (let i = 0; i < 7; i++) {
        const x = ((hash(i, 3) * W * 2 + t * (12 + i * 4)) % (W * 2)) - W * 0.5, y = (fx === 'fog' ? 1150 : 500) + hash(i, 4) * 700;
        const g = ctx.createRadialGradient(x, y, 10, x, y, 420); const c = fx === 'fog' ? pal.fog : '#2a2422';
        g.addColorStop(0, rgba(c, (fx === 'fog' ? 0.22 : 0.35) * a)); g.addColorStop(1, rgba(c, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, 520, 220, 0, 0, TAU); ctx.fill();
      }
      break;
    }
    case 'lightning': {
      const period = 3.1, ph = t % period;
      if (ph < 0.35) {
        const k = Math.floor(t / period);
        ctx.fillStyle = rgba('#dfe8ff', (0.35 - ph) * 1.2 * a); ctx.fillRect(0, 0, W, H);
        if (ph < 0.2) bolt(ctx, 200 + hash(k, 1) * 680, 0, 1100, k, a);
      }
      break;
    }
    case 'fire': // flames in front of us, rising from below the picture (never a cut edge)
      fireRow(ctx, t, -60, W + 60, () => H + 60, 300, 15, 0.8 * a, 3);
      break;
    case 'glow': glowCircle(ctx, focusX, H * 0.45, 700, pal.light, 0.3 * a); break;
    case 'shake': break; // camera
  }
  ctx.restore();
}

/**
 * One tongue of fire: a round foot, a belly and a tip that whips about, in three nested colours. It fades out toward the tip and
 * has no flat bottom, so a row of them never ends in a straight line (owner, Dec 25 2026: the fire looked like a strip of
 * triangles).
 */
export function flameTongue(ctx: Ctx, x: number, y: number, w: number, h: number, t: number, seed: number, a: number) {
  if (h < 4 || a <= 0) return;
  const sway = (Math.sin(t * 5.1 + seed * 2.3) * 0.5 + Math.sin(t * 8.7 + seed * 5.1) * 0.3) * w, lick = 1 + 0.16 * Math.sin(t * 9.3 + seed * 3.7) + 0.1 * Math.sin(t * 14.9 + seed);
  for (const [k, kh, col, al] of [[1, 1, '#f0541e', 0.62], [0.68, 0.74, '#ff9a2e', 0.8], [0.38, 0.46, '#ffe9a0', 0.9]] as const) {
    const ww = w * k, hh = h * kh * lick, g = ctx.createLinearGradient(0, y + ww * 0.3, 0, y - hh);
    g.addColorStop(0, rgba(col, al * a * 0.75)); g.addColorStop(0.35, rgba(col, al * a)); g.addColorStop(0.8, rgba(col, al * a * 0.55)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x + sway * kh, y - hh);
    ctx.bezierCurveTo(x + sway * 0.4 * kh + ww * 0.12, y - hh * 0.68, x + ww * 0.62, y - hh * 0.4, x + ww * 0.5, y - hh * 0.1);
    ctx.bezierCurveTo(x + ww * 0.42, y + ww * 0.24, x - ww * 0.42, y + ww * 0.24, x - ww * 0.5, y - hh * 0.1);
    ctx.bezierCurveTo(x - ww * 0.62, y - hh * 0.4, x + sway * 0.2 * kh - ww * 0.34, y - hh * 0.6, x + sway * kh, y - hh);
    ctx.closePath(); ctx.fill();
  }
}
/** A row of flames between x0 and x1: uneven heights, widths and feet, the tall ones behind. Screen units. */
export function fireRow(ctx: Ctx, t: number, x0: number, x1: number, yAt: (x: number) => number, h: number, n: number, a: number, seed: number) {
  noInk(() => {
    const step = (x1 - x0) / n;
    for (const row of [1, 0]) for (let i = 0; i < n; i++) {
      const r = hash(i + row * 50, seed), r2 = hash(i + row * 50, seed + 9), x = x0 + (i + 0.5 + (r - 0.5) * 0.9 + row * 0.4) * step;
      flameTongue(ctx, x, yAt(x) + (r2 - 0.5) * h * 0.1 - row * h * 0.04, step * (1.15 + r * 0.7), h * (row ? 0.75 + 0.45 * r2 : 0.4 + 0.4 * r2), t * (0.85 + r * 0.3), i * 1.7 + seed + row * 31, a * (row ? 0.75 : 1));
    }
  });
}

/** A blessing: one soft, unbroken ribbon of light from a to b, brighter toward its middle, with light running along it. front = how much of the way it has come (0..1). Screen units. */
export function lightStream(ctx: Ctx, a: { x: number; y: number }, b: { x: number; y: number }, s: number, t: number, on: number, front: number, color: string) {
  if (on <= 0 || front <= 0.01) return;
  const N = 40, D = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / D, ny = (b.x - a.x) / D, k = Math.max(0.35, s);
  const pt = (q: number) => { const w = Math.sin(q * 7 - t * 2.4) * 16 * k * Math.sin(q * Math.PI); return [a.x + (b.x - a.x) * q + nx * w, a.y + (b.y - a.y) * q + ny * w - Math.sin(q * Math.PI) * 110 * k] as const; };
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [w, al, c] of [[150, 0.06, color], [116, 0.07, color], [86, 0.09, color], [60, 0.11, color], [40, 0.14, '#ffe9b0'], [24, 0.2, '#ffe9b0'], [11, 0.4, '#fff8e2']] as const) {
    const g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, rgba(c, al * on * (0.78 + 0.22 * Math.sin((i / 12) * TAU * 1.5 - t * 4))));
    ctx.strokeStyle = g; ctx.lineWidth = w * k; ctx.beginPath();
    for (let i = 0; i <= N; i++) { const [x, y] = pt((i / N) * Math.min(1, front)); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
    ctx.stroke();
  }
  ctx.restore();
}

export function bolt(ctx: Ctx, x: number, y0: number, y1: number, seed: number, a: number) {
  ctx.save();
  ctx.strokeStyle = rgba('#eef4ff', a); ctx.lineWidth = 6; ctx.shadowColor = 'rgba(160,190,255,0.9)'; ctx.shadowBlur = 30;
  ctx.beginPath(); ctx.moveTo(x, y0);
  let cx = x;
  for (let i = 1; i <= 12; i++) { cx += (hash(seed, i) - 0.5) * 120; ctx.lineTo(cx, y0 + ((y1 - y0) * i) / 12); }
  ctx.stroke();
  ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}
