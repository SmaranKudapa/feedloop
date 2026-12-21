import type { SKRSContext2D } from '@napi-rs/canvas';
import type { SimSpec } from './types.js';

/**
 * How a Crush Labs video looks (Smaran, Dec 21 2026: "make sure videos don't look too similar to each other, make some
 * different about each one"; this replaced the Dec 7 rule that every video has the same background and colours).
 * Four independent choices per video: colour theme, backdrop, ball finish and ring / wall style. agents/variety.ts gives
 * each new video the choices used longest ago and saves them in spec.custom.look; without one, the seed picks.
 * What stays the same is the layout, the font, the counter and how things move and end.
 */
export interface Look { theme: string; backdrop: string; balls: string; ring: string }
interface Theme { bg: string; bg2: string; ring: string; steel: string; steelDark: string; text: string; glow?: string; gens: string[] }

const LAB = ['#ff3b5c', '#3d8bff', '#ffb627', '#a35cff', '#2fdc85', '#ff4fb8', '#3fe0ff', '#fff04d', '#ff7a2f', '#8cff3f'];
export const THEMES: Record<string, Theme> = {
  lab: { bg: '#07080d', bg2: '#10131f', ring: '#e9eefc', steel: '#c9cfdc', steelDark: '#6d7488', text: '#f4f6ff', gens: LAB },
  ocean: { bg: '#03263f', bg2: '#0a5578', ring: '#a8f0ff', steel: '#d8eef5', steelDark: '#4f8599', text: '#f0fbff', glow: '#29d3ff', gens: ['#ffd166', '#ff6b6b', '#7dffcf', '#ffffff', '#ff9f43', '#5ce1ff', '#ff8fd0', '#c6ff5e'] },
  lava: { bg: '#2a0505', bg2: '#74160b', ring: '#ffc46b', steel: '#e8cdbb', steelDark: '#8a5545', text: '#fff3e6', glow: '#ff6a1f', gens: ['#ffd23f', '#ffffff', '#ff8c2e', '#6fe7ff', '#ffef9e', '#ff5fa0', '#9dff6b', '#ffb199'] },
  forest: { bg: '#062417', bg2: '#13573a', ring: '#d5ffb0', steel: '#dde6cf', steelDark: '#6a8062', text: '#f4ffee', glow: '#7dff8a', gens: ['#ffe14d', '#ff7b54', '#ffffff', '#ff9ecf', '#8be9ff', '#c4ff57', '#ffb03b', '#d6a8ff'] },
  grape: { bg: '#200a3d', bg2: '#4f1f8c', ring: '#ffb3f5', steel: '#e0d4f2', steelDark: '#7c66a3', text: '#fbf3ff', glow: '#e05cff', gens: ['#ffe45c', '#4dffd2', '#ff7ab8', '#ffffff', '#ff9a3d', '#79b8ff', '#b6ff5c', '#ff5c7a'] },
  candy: { bg: '#5c0f43', bg2: '#b02a78', ring: '#ffe3f4', steel: '#ffe9f3', steelDark: '#a86a8c', text: '#fff6fb', glow: '#ff8fd0', gens: ['#ffffff', '#ffe066', '#6df0ff', '#a6ff8f', '#ffb27a', '#c9b6ff', '#ff5470', '#4de3b0'] },
  gold: { bg: '#171006', bg2: '#4a3510', ring: '#ffd873', steel: '#f0d590', steelDark: '#8f7233', text: '#fff8e3', glow: '#ffb81f', gens: ['#ffffff', '#ffcf33', '#ff7043', '#8fd3ff', '#fff2a8', '#e06bff', '#5fe3a1', '#ff9f1a'] },
  mono: { bg: '#1c1e22', bg2: '#4a4e57', ring: '#ffffff', steel: '#f2f2f2', steelDark: '#8b8e96', text: '#ffffff', glow: '#ffffff', gens: ['#ffffff', '#ff3040', '#b9bdc7', '#ff7a85', '#e5e7ec', '#d61f30', '#8f95a3', '#ffb8be'] },
  toxic: { bg: '#101a02', bg2: '#33500a', ring: '#c8ff2e', steel: '#cfd8bf', steelDark: '#687552', text: '#f8ffe6', glow: '#b4ff1f', gens: ['#c8ff2e', '#ff3df2', '#ffffff', '#ffd000', '#35f0d0', '#ff6a3d', '#a98bff', '#f2ff9c'] },
  ice: { bg: '#123a63', bg2: '#4d93c9', ring: '#ffffff', steel: '#f3fbff', steelDark: '#6f9cbd', text: '#ffffff', glow: '#cdf1ff', gens: ['#ffffff', '#ff5d73', '#ffe066', '#10204a', '#9dfff0', '#ff9d5c', '#e3c4ff', '#b8ff7a'] },
  sunset: { bg: '#3a0f4a', bg2: '#d3563f', ring: '#ffe0a3', steel: '#ffe3cf', steelDark: '#a06a75', text: '#fff7ec', glow: '#ffb05c', gens: ['#ffe45c', '#ffffff', '#5ff2ff', '#2a1050', '#ff9ec4', '#a4ff9b', '#ff4f6d', '#c9a6ff'] },
  paper: { bg: '#efe6d3', bg2: '#fffaf0', ring: '#22242b', steel: '#4a4f5c', steelDark: '#22242b', text: '#1b1d24', glow: '#ff8a5c', gens: ['#e63946', '#1d6fd1', '#f28c00', '#7a3ff2', '#0f9d63', '#d62f8f', '#0a93a8', '#22242b'] },
};
export const BACKDROPS = ['glow', 'grid', 'dots', 'rays', 'stars', 'rings', 'stripes'];
export const BALLS = ['glossy', 'bubble', 'outlined', 'core', 'split'];
export const RINGS = ['neon', 'double', 'dashed', 'thick', 'studs'];
export const AXES = { theme: Object.keys(THEMES), backdrop: BACKDROPS, balls: BALLS, ring: RINGS } as const;

const rgb = (h: string) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
/** Rough visible distance between two hex colours (0-765). */
export const colorDist = (a: string, b: string) => { const A = rgb(a), B = rgb(b); return Math.abs(A[0] - B[0]) + Math.abs(A[1] - B[1]) + Math.abs(A[2] - B[2]); };
const isHex = (c: unknown): c is string => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);

/** Hero and team colours are the video's own: its theme must leave them easy to see. */
export const ownColors = (spec: Pick<SimSpec, 'custom' | 'competitors'>): string[] =>
  [(spec.custom as any)?.hero ? (spec.custom as any)?.heroColor ?? '#39ff7a' : null, ...(spec.competitors ?? []).map((c) => c.color)].filter(isHex);
export const themeFits = (id: string, colors: string[]) => colors.every((c) => colorDist(c, THEMES[id].bg) > 150 && colorDist(c, THEMES[id].bg2) > 130);

/** The look saved on the spec; anything missing (older videos, Format Lab tests) is picked by the seed. */
export function lookOf(spec: SimSpec): Look {
  const saved = ((spec.custom as any)?.look ?? {}) as Partial<Look>, own = ownColors(spec);
  const fits = AXES.theme.filter((id) => themeFits(id, own));
  const themes = fits.length ? fits : AXES.theme;
  const pick = (list: readonly string[], v: unknown, k: number) => (typeof v === 'string' && list.includes(v) ? v : list[Math.floor(spec.seed / k) % list.length]);
  return { theme: pick(themes, saved.theme, 1), backdrop: pick(AXES.backdrop, saved.backdrop, 13), balls: pick(AXES.balls, saved.balls, 101), ring: pick(AXES.ring, saved.ring, 577) };
}

/** The colours engines draw with. Set for the video being drawn (useLook), so read it while drawing and never copy it. */
export const HOUSE = { ...THEMES.lab, dim: '', glow: '', backdrop: 'glow', balls: 'glossy', ringStyle: 'neon' };

/** Point HOUSE at this video's look. Engines call it when they are built and at the start of every frame. */
export function useLook(spec: SimSpec, look: Look) {
  const t = THEMES[look.theme], [r, g, b] = rgb(t.text), own = ownColors(spec);
  // a hero must be the only ball in its colour, and no ball may sink into the background
  const gens = t.gens.filter((c) => own.every((o) => colorDist(o, c) > 90) && colorDist(c, t.bg2) > 140);
  Object.assign(HOUSE, t, { gens: gens.length >= 4 ? gens : t.gens, dim: `rgba(${r},${g},${b},0.6)`, glow: t.glow ?? spec.brand?.secondary ?? spec.palette?.accent ?? '#6bceff', backdrop: look.backdrop, balls: look.balls, ringStyle: look.ring });
}

const TAU = Math.PI * 2;
/** Background of the whole frame. The pattern is faint and still, so it never competes with the balls. */
export function drawBackdrop(ctx: SKRSContext2D, W: number, H: number, cx: number, cy: number) {
  ctx.fillStyle = HOUSE.bg; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(cx, cy, 60, cx, cy, 900);
  g.addColorStop(0, HOUSE.bg2); g.addColorStop(1, HOUSE.bg);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (HOUSE.backdrop === 'glow') return;
  ctx.save(); ctx.globalAlpha = 0.11; ctx.strokeStyle = HOUSE.text; ctx.fillStyle = HOUSE.text; ctx.lineWidth = 2; ctx.beginPath();
  switch (HOUSE.backdrop) {
    case 'grid':
      for (let x = 0; x <= W; x += 90) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
      for (let y = 30; y <= H; y += 90) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
      ctx.stroke(); break;
    case 'dots':
      ctx.globalAlpha = 0.16;
      for (let y = 30, k = 0; y < H; y += 60, k++) for (let x = k % 2 ? 60 : 30; x < W; x += 60) { ctx.moveTo(x + 5, y); ctx.arc(x, y, 5, 0, TAU); }
      ctx.fill(); break;
    case 'rays':
      ctx.globalAlpha = 0.07;
      for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU, b = a + TAU / 28; ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * 1600, cy + Math.sin(a) * 1600); ctx.lineTo(cx + Math.cos(b) * 1600, cy + Math.sin(b) * 1600); ctx.closePath(); }
      ctx.fill(); break;
    case 'stars':
      ctx.globalAlpha = 0.45;
      for (let k = 1; k < 150; k++) { const x = (k * 0.618034 % 1) * W, y = (k * 0.754878 % 1) * H, r = 1.5 + (k % 5) * 0.7; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); }
      ctx.fill(); break;
    case 'rings':
      ctx.lineWidth = 4;
      for (let r = 520; r < 1300; r += 95) { ctx.moveTo(cx + r, cy); ctx.arc(cx, cy, r, 0, TAU); }
      ctx.stroke(); break;
    case 'stripes':
      ctx.globalAlpha = 0.06; ctx.lineWidth = 60;
      for (let x = -H; x < W + 200; x += 170) { ctx.moveTo(x, H + 60); ctx.lineTo(x + H + 60, -60); }
      ctx.stroke(); break;
  }
  ctx.restore();
}

const SMALL = 16;
/** The finish on top of flat coloured balls: one path for all of them, so thousands stay cheap. */
export function ballFinish(ctx: SKRSContext2D, balls: Iterable<{ x: number; y: number; r: number }>) {
  const kind = HOUSE.balls;
  ctx.beginPath();
  let r0 = 0;
  for (const { x, y, r } of balls) {
    r0 ||= r;
    // small balls stay mostly solid, or a hollow ball is only a hairline on a phone
    if (kind === 'bubble') { const h = r * (r < SMALL ? 0.45 : 0.62); ctx.moveTo(x + h, y); ctx.arc(x, y, h, 0, TAU); }
    else if (kind === 'outlined') { ctx.moveTo(x + r * 0.86, y); ctx.arc(x, y, r * 0.86, 0, TAU); }
    else if (kind === 'core') { ctx.moveTo(x + r * 0.42, y); ctx.arc(x, y, r * 0.42, 0, TAU); }
    else if (kind === 'split') { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI); ctx.closePath(); }
    else { const hx = x - r * 0.33, hy = y - r * 0.33; ctx.moveTo(hx + r * 0.32, hy); ctx.arc(hx, hy, r * 0.32, 0, TAU); }
  }
  if (!r0) return;
  if (kind === 'bubble') { ctx.fillStyle = HOUSE.bg; ctx.globalAlpha = r0 < SMALL ? 0.4 : 0.72; ctx.fill(); ctx.globalAlpha = 1; }
  else if (kind === 'outlined') { ctx.strokeStyle = 'rgba(10,10,20,0.75)'; ctx.lineWidth = Math.max(2, r0 * 0.26); ctx.stroke(); }
  else if (kind === 'split') { ctx.fillStyle = 'rgba(10,10,20,0.38)'; ctx.fill(); }
  else { ctx.fillStyle = kind === 'core' ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.42)'; ctx.fill(); }
}

/** Arena ring at radius r (the caller sets colour, width and glow). */
export function ringPath(ctx: SKRSContext2D, cx: number, cy: number, r: number) {
  const w = ctx.lineWidth, circle = (rad: number) => { ctx.beginPath(); ctx.arc(cx, cy, rad, 0, TAU); ctx.stroke(); };
  switch (HOUSE.ringStyle) {
    case 'thick': ctx.lineWidth = w * 3; circle(r + w); break;
    case 'double': circle(r); ctx.lineWidth = w * 0.6; circle(r + 20); break;
    case 'dashed': circle(r); ctx.lineWidth = w * 1.6; ctx.setLineDash([44, 26]); circle(r + 20); ctx.setLineDash([]); break;
    case 'studs': circle(r); ctx.fillStyle = ctx.strokeStyle; ctx.beginPath(); for (let k = 0; k < 40; k++) { const a = (k / 40) * TAU, x = cx + Math.cos(a) * (r + 22), y = cy + Math.sin(a) * (r + 22); ctx.moveTo(x + 7, y); ctx.arc(x, y, 7, 0, TAU); } ctx.fill(); break;
    default: circle(r);
  }
}
/** Straight side wall at x, drawn outward (side -1 = left, 1 = right), in the same styles. */
export function wallPath(ctx: SKRSContext2D, x: number, side: -1 | 1, y0: number, y1: number) {
  const w = ctx.lineWidth, line = (at: number) => { ctx.beginPath(); ctx.moveTo(at, y0); ctx.lineTo(at, y1); ctx.stroke(); };
  switch (HOUSE.ringStyle) {
    case 'thick': ctx.lineWidth = w * 3; line(x + side * w); break;
    case 'double': line(x); ctx.lineWidth = w * 0.6; line(x + side * 20); break;
    case 'dashed': line(x); ctx.lineWidth = w * 1.6; ctx.setLineDash([44, 26]); ctx.lineDashOffset = y0; line(x + side * 20); ctx.setLineDash([]); break;
    case 'studs': line(x); ctx.fillStyle = ctx.strokeStyle; ctx.beginPath(); for (let y = Math.ceil(y0 / 70) * 70; y < y1; y += 70) { ctx.moveTo(x + side * 22 + 7, y); ctx.arc(x + side * 22, y, 7, 0, TAU); } ctx.fill(); break;
    default: line(x);
  }
  ctx.lineWidth = w;
}
