import type { SKRSContext2D } from '@napi-rs/canvas';
import { mix, rgba, shade } from './color.js';
import { glowCircle } from './items.js';
import { INK } from './ink.js';
import type { Pal } from './scenes.js';

/**
 * Hand-built creatures and natural things (owner, Dec 24 2026: "the assets are just not rendered properly"). They
 * replace the flat placeholder shapes of the first prop set: inked like the characters, shaded for volume, jointed,
 * and always moving a little. Base at (0, 0), y up is negative, an adult is ~900 tall, animals face +x.
 */
type Ctx = SKRSContext2D;
type P = [number, number];
const TAU = Math.PI * 2;

function curve(ctx: Ctx, p: P[], closed = false) {
  const n = p.length, at = (i: number) => closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))];
  ctx.moveTo(p[0][0], p[0][1]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    ctx.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
  }
  if (closed) ctx.closePath();
}
function solid(ctx: Ctx, p: P[], fill: any, lw = 7) { ctx.beginPath(); curve(ctx, p, true); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }
function vol(ctx: Ctx, y0: number, y1: number, c: string) { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, shade(c, 0.16)); g.addColorStop(0.45, c); g.addColorStop(1, shade(c, -0.32)); return g; }
/** A tapering tube along points: inked edge, dark underside, light back. */
function tube(ctx: Ctx, pts: P[], w0: number, w1: number, c: string, belly?: string) {
  const L: P[] = [], R: P[] = [], n = pts.length;
  const nrm = (i: number): P => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  const w = (i: number) => (w0 + (w1 - w0) * (i / (n - 1))) / 2;
  for (let i = 0; i < n; i++) { const [nx, ny] = nrm(i); L.push([pts[i][0] + nx * w(i), pts[i][1] + ny * w(i)]); R.push([pts[i][0] - nx * w(i), pts[i][1] - ny * w(i)]); }
  const shape = () => { ctx.beginPath(); curve(ctx, [...L, ...R.reverse()], true); R.reverse(); };
  ctx.save();
  shape(); ctx.fillStyle = c; ctx.fill();
  shape(); ctx.clip();
  const band = (o: number, k: number, col: string) => { for (let i = 0; i < n - 1; i++) { const [nx, ny] = nrm(i), [mx, my] = nrm(i + 1); ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineWidth = w(i) * k; ctx.beginPath(); ctx.moveTo(pts[i][0] + nx * w(i) * o, pts[i][1] + ny * w(i) * o); ctx.lineTo(pts[i + 1][0] + mx * w(i + 1) * o, pts[i + 1][1] + my * w(i + 1) * o); ctx.stroke(); } };
  if (belly) { band(0, 0.95, belly); ctx.strokeStyle = rgba(shade(belly, -0.5), 0.55); ctx.lineWidth = 5; for (let i = 1; i < n - 1; i++) { const [nx, ny] = nrm(i), k = w(i) * 0.46; ctx.beginPath(); ctx.moveTo(pts[i][0] + nx * k, pts[i][1] + ny * k); ctx.lineTo(pts[i][0] - nx * k, pts[i][1] - ny * k); ctx.stroke(); } }
  ctx.restore();
  shape(); ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.lineJoin = 'round'; ctx.stroke();
}

// ---------------------------------------------------------------- the great serpent
/** Height of the hoods a rider stands on, and of the tallest hood. */
export const SERPENT_DECK = 560, SERPENT_TOP = 1080;
function hood(ctx: Ctx, x: number, y: number, s: number, rot: number, c: string, t: number, id: number, angry: boolean) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  const flare = 1 + Math.sin(t * 2.1 + id) * 0.05;
  const g = ctx.createRadialGradient(-20, -40, 10, 0, 0, 190); g.addColorStop(0, shade(c, 0.18)); g.addColorStop(0.6, c); g.addColorStop(1, shade(c, -0.4));
  solid(ctx, [[0, 210], [-58, 150], [-118 * flare, 40], [-128 * flare, -50], [-78, -140], [0, -168], [78, -140], [128 * flare, -50], [118 * flare, 40], [58, 150]], g, 8);
  // the ribbed throat
  ctx.save(); ctx.beginPath(); curve(ctx, [[0, 200], [-34, 130], [-56, 20], [-44, -60], [0, -80], [44, -60], [56, 20], [34, 130]], true); ctx.fillStyle = '#d9c486'; ctx.fill(); ctx.clip();
  ctx.strokeStyle = 'rgba(96,70,30,0.6)'; ctx.lineWidth = 5; for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.moveTo(-70, -44 + i * 32); ctx.quadraticCurveTo(0, -26 + i * 32, 70, -44 + i * 32); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = rgba('#e8b84a', 0.9); ctx.lineWidth = 7; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(sd * 86 * flare, -28, 19, 0, TAU); ctx.stroke(); }
  // the head, looking out from the top of the hood
  const h = ctx.createLinearGradient(0, -190, 0, -70); h.addColorStop(0, shade(c, 0.28)); h.addColorStop(1, shade(c, -0.12));
  solid(ctx, [[0, -206], [-44, -190], [-60, -150], [-48, -104], [-22, -70], [0, -62], [22, -70], [48, -104], [60, -150], [44, -190]], h, 7);
  for (const sd of [-1, 1]) {
    ctx.fillStyle = angry ? '#ffd23a' : '#ffe9a8'; ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(sd * 30, -140, 15, 11, sd * 0.4, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1a0c08'; ctx.beginPath(); ctx.ellipse(sd * 28, -139, 4, 10, 0, 0, TAU); ctx.fill();
    ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(sd * 10, -148); ctx.lineTo(sd * 48, -166); ctx.stroke();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(sd * 9, -92, 3.5, 0, TAU); ctx.fill();
  }
  ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-26, -82); ctx.quadraticCurveTo(0, -66, 26, -82); ctx.stroke();
  if ((t * 0.9 + id * 0.37) % 1 < 0.3) { ctx.strokeStyle = '#c8283c'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, -70); ctx.lineTo(0, -36); ctx.lineTo(-10, -18); ctx.moveTo(0, -36); ctx.lineTo(10, -18); ctx.stroke(); }
  ctx.fillStyle = '#c8283c'; ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, -200); ctx.lineTo(-11, -184); ctx.lineTo(0, -168); ctx.lineTo(11, -184); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}
/**
 * The many-hooded serpent (Kaliya, Sheshnag). ridden: someone stands on it, so the middle hoods bow into a broad
 * platform (SERPENT_DECK up) under their feet while the outer ones fan out behind; they dip on the dancer's stamps.
 */
export function drawSerpent(ctx: Ctx, t: number, ridden = false, c = '#2f7a6c') {
  const sway = Math.sin(t * 1.2) * 16, stamp = ridden ? Math.abs(Math.cos(t * 1.55 * Math.PI)) ** 6 * 16 : 0;
  ctx.save(); ctx.lineCap = 'round';
  // the tail, curling up at the side
  const tw = Math.sin(t * 1.7) * 30;
  tube(ctx, [[250, -40], [420, -46], [540, -90], [590 + tw * 0.4, -190], [560 + tw, -290], [490 + tw * 1.4, -330]], 84, 10, shade(c, -0.12));
  // outer hoods: the back row, darker, then the front fan
  const base: P = [0, -300];
  const heads: { x: number; y: number; s: number; r: number; k: number }[] = [];
  for (const [i, a] of [-1.02, -0.62, -0.2, 0.2, 0.62, 1.02].entries()) heads.push({ x: Math.sin(a) * 430, y: -640 - Math.cos(a) * 250, s: 0.66, r: a * 0.5, k: -0.32 - (i % 2) * 0.04 });
  if (ridden) for (const a of [-1.3, -0.88, 0.88, 1.3]) heads.push({ x: Math.sin(a) * 440, y: -470 - Math.cos(a) * 330, s: 0.86, r: a * 0.45, k: 0 });
  else for (const a of [-1.15, -0.76, -0.38, 0, 0.38, 0.76, 1.15].sort((p, q) => Math.abs(q) - Math.abs(p))) heads.push({ x: Math.sin(a) * 400, y: -470 - Math.cos(a) * 330, s: 0.94 - Math.abs(a) * 0.12, r: a * 0.45, k: 0 });
  heads.forEach((h, i) => {
    const hx = h.x + sway * (0.6 + i * 0.08) + Math.sin(t * 1.6 + i * 1.9) * 9, hy = h.y + Math.sin(t * 1.9 + i * 2.3) * 10, col = shade(c, h.k), rr = h.r + Math.sin(t * 1.3 + i) * 0.05;
    const nx = hx - Math.sin(rr) * 150 * h.s, ny = hy + Math.cos(rr) * 150 * h.s;
    tube(ctx, [[base[0] + h.x * 0.12, base[1] + 40], [h.x * 0.32, -400], [(nx + h.x * 0.5) / 2, (ny - 400) / 2], [nx, ny]], 116, 84 * h.s, shade(col, -0.1), h.k === 0 ? '#c9b478' : undefined);
    hood(ctx, hx, hy, h.s, rr, col, t, i, true);
  });
  // the coils it rises from, biggest at the bottom
  for (const [y, rx, th, k] of [[-268, 170, 118, 0.02], [-180, 262, 138, -0.04], [-78, 352, 156, -0.1]] as const) {
    const col = shade(c, k), br = 1 + Math.sin(t * 1.4 + y) * 0.012;
    ctx.beginPath(); ctx.ellipse(0, y, rx * br, th / 2 + 8, 0, 0, TAU); ctx.fillStyle = vol(ctx, y - th / 2, y + th / 2, col); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.stroke();
    ctx.save(); ctx.clip();
    ctx.strokeStyle = rgba(shade(col, -0.45), 0.55); ctx.lineWidth = 5;
    for (let i = -8; i <= 8; i++) { const u = i / 8, x = Math.sin(u * 1.45) * rx; ctx.beginPath(); ctx.moveTo(x, y + 6); ctx.quadraticCurveTo(x + 16, y + th * 0.3, x + 2, y + th * 0.6); ctx.stroke(); }
    ctx.fillStyle = rgba('#e8b84a', 0.55); for (let i = -4; i <= 4; i++) { const x = Math.sin((i / 4) * 1.35) * rx; ctx.beginPath(); ctx.moveTo(x, y - th * 0.36); ctx.lineTo(x + 20, y - th * 0.16); ctx.lineTo(x, y + th * 0.04); ctx.lineTo(x - 20, y - th * 0.16); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  if (ridden) { // the bowed heads the dancer stands on
    for (const [x, s, r] of [[-120, 0.8, -0.2], [120, 0.8, 0.2], [0, 0.95, 0]] as const) {
      const y = -SERPENT_DECK + 190 * s + stamp + Math.abs(x) * 0.08;
      tube(ctx, [[x * 0.4, -230], [x * 0.7, -300], [x, y + 150 * s]], 122, 84 * s, shade(c, -0.1), '#c9b478');
      hood(ctx, x, y, s, r, shade(c, x ? -0.05 : 0.05), t, x + 5, false);
    }
  }
  ctx.restore();
}
/** Coils of a serpent wound round a person of height h (their feet at the origin): the half behind them, or the half in front. */
export function drawCoils(ctx: Ctx, t: number, h: number, part: 'back' | 'front', c = '#2f7a6c') {
  const k = h / 900, squeeze = 1 - Math.max(0, Math.sin(t * 1.8)) * 0.05;
  ctx.save();
  const rings = [[-80, 215, 112], [-190, 190, 104], [-300, 178, 98], [-405, 172, 90]] as const;
  if (part === 'back') tube(ctx, [[150 * k, -420 * k], [250 * k, -520 * k], [300 * k, -680 * k], [250 * k + Math.sin(t * 1.4) * 14, -820 * k]], 96 * k, 72 * k, shade(c, -0.12), '#c9b478');
  for (const [y, rx, th] of rings) {
    ctx.save(); ctx.translate(0, y * k); ctx.rotate(part === 'front' ? 0.09 : -0.09);
    const pts: P[] = []; for (let i = 0; i <= 12; i++) { const a = part === 'front' ? (i / 12) * Math.PI : Math.PI + (i / 12) * Math.PI; pts.push([Math.cos(a) * rx * k * squeeze, Math.sin(a) * 40 * k]); }
    tube(ctx, pts, th * k, th * k, shade(c, part === 'front' ? 0.02 : -0.3));
    if (part === 'front') { ctx.fillStyle = rgba('#e8b84a', 0.55); for (let i = -3; i <= 3; i++) { const x = Math.sin((i / 3) * 1.2) * rx * k, yy = Math.sqrt(1 - (x / (rx * k)) ** 2) * 40 * k; ctx.beginPath(); ctx.moveTo(x, yy - 26 * k); ctx.lineTo(x + 15 * k, yy - 6 * k); ctx.lineTo(x, yy + 14 * k); ctx.lineTo(x - 15 * k, yy - 6 * k); ctx.closePath(); ctx.fill(); } }
    ctx.restore();
  }
  if (part === 'front') hood(ctx, 250 * k + Math.sin(t * 1.4) * 14, -920 * k, 0.82 * k, -0.22 + Math.sin(t * 1.1) * 0.06, c, t, 2, true);
  ctx.restore();
}

// ---------------------------------------------------------------- animals
interface Beast { body: string; leg: string; hoof: string; top: P[]; neck: P[]; head: P[]; legs: { x: number; y: number }[]; legW: number; eye: P; ear: P; nose: P; tail: P }
/** One leg with a knee or hock, planted while standing, walking or galloping when it moves. */
function beastLeg(ctx: Ctx, x: number, y: number, w: number, ph: number, gait: number, c: string, hoof: string, hind: boolean) {
  const stride = gait === 2 ? 150 : 62, u = ((ph % 1) + 1) % 1;
  const fx = gait ? (u < 0.5 ? stride * (1 - 4 * u) : -stride + 2 * stride * ((u - 0.5) * 2)) : 0, lift = gait && u >= 0.5 ? Math.sin((u - 0.5) * 2 * Math.PI) * (gait === 2 ? 110 : 45) : 0;
  const foot: P = [x + fx, -lift], L = -y / 2 + 8, dx = foot[0] - x, dy = foot[1] - y, D = Math.min(2 * L - 1, Math.hypot(dx, dy)), a = Math.atan2(dy, dx), b = Math.acos(Math.min(1, D / (2 * L)));
  const s = hind ? 1 : -1, kn: P = [x + Math.cos(a + s * b) * L, y + Math.sin(a + s * b) * L];
  tube(ctx, [[x, y - 40], [(x + kn[0]) / 2, (y + kn[1]) / 2], kn], w * 1.9, w, c);
  tube(ctx, [[kn[0], kn[1] - 8], [(kn[0] + foot[0]) / 2, (kn[1] + foot[1]) / 2], [foot[0], foot[1] - 18]], w, w * 0.72, c);
  ctx.fillStyle = hoof; ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(foot[0] - w * 0.42, foot[1] - 28); ctx.lineTo(foot[0] + w * 0.42, foot[1] - 28); ctx.lineTo(foot[0] + w * 0.66, foot[1]); ctx.lineTo(foot[0] - w * 0.5, foot[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
}
function beast(ctx: Ctx, b: Beast, t: number, gait: number, dress: (when: 'behind' | 'body' | 'head') => void) {
  const f = gait === 2 ? 2.4 : 1.15, ph = t * f, bob = gait === 2 ? Math.sin(ph * TAU) * 16 : gait ? Math.sin(ph * TAU * 2) * 5 : Math.sin(t * 1.8) * 3, nod = gait ? Math.sin(ph * TAU) * 0.05 : Math.sin(t * 0.9) * 0.045;
  const off = gait === 2 ? [0.55, 0.05, 0.65, 0.12] : [0.25, 0, 0.75, 0.5];
  ctx.save(); ctx.lineCap = 'round';
  const sw = Math.sin(t * 2.2) * 26;
  tube(ctx, [b.tail, [b.tail[0] - 46, b.tail[1] + 40], [b.tail[0] - 62 + sw * 0.5, b.tail[1] + 130], [b.tail[0] - 50 + sw, b.tail[1] + 210]], 20, 9, b.leg);
  dress('behind');
  beastLeg(ctx, b.legs[1].x, b.legs[1].y, b.legW, ph + off[1], gait, shade(b.leg, -0.25), b.hoof, false);
  beastLeg(ctx, b.legs[3].x, b.legs[3].y, b.legW, ph + off[3], gait, shade(b.leg, -0.25), b.hoof, true);
  ctx.translate(0, -bob);
  const ys = b.top.map((p) => p[1]);
  solid(ctx, b.top, vol(ctx, Math.min(...ys), Math.max(...ys), b.body));
  ctx.translate(0, bob);
  beastLeg(ctx, b.legs[0].x, b.legs[0].y, b.legW, ph + off[0], gait, b.leg, b.hoof, false);
  beastLeg(ctx, b.legs[2].x, b.legs[2].y, b.legW, ph + off[2], gait, b.leg, b.hoof, true);
  ctx.translate(0, -bob);
  dress('body');
  ctx.save(); ctx.translate(b.neck[0][0], b.neck[0][1]); ctx.rotate(nod); ctx.translate(-b.neck[0][0], -b.neck[0][1]);
  const ny = b.neck.map((p) => p[1]);
  ctx.beginPath(); curve(ctx, b.neck); ctx.fillStyle = vol(ctx, Math.min(...ny), Math.max(...ny), b.body); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.stroke();
  solid(ctx, b.head, shade(b.body, 0.06));
  const fl = Math.sin(t * 3.1) > 0.93 ? 0.3 : 0;
  ctx.save(); ctx.translate(b.ear[0], b.ear[1]); ctx.rotate(-0.35 - fl); solid(ctx, [[0, 6], [-15, -26], [-5, -62], [12, -28]], shade(b.body, -0.08), 6); ctx.restore();
  const blink = (t * 0.31) % 1 > 0.965; ctx.fillStyle = '#1c0f0a'; ctx.beginPath(); ctx.ellipse(b.eye[0], b.eye[1], 9, blink ? 2 : 11, 0, 0, TAU); ctx.fill(); if (!blink) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.eye[0] + 3, b.eye[1] - 4, 3, 0, TAU); ctx.fill(); }
  ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(b.nose[0], b.nose[1], 5, 7, 0.4, 0, TAU); ctx.fill();
  dress('head');
  ctx.restore(); ctx.restore();
}
const garland = (ctx: Ctx, p: P[], cols: string[], r: number) => { p.forEach(([x, y], i) => { ctx.fillStyle = cols[i % cols.length]; ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke(); }); };

export function drawHorse(ctx: Ctx, t: number, gait: number, gold: string) {
  const mane = '#d9cdbb';
  beast(ctx, {
    body: '#f4efe6', leg: '#e9e1d4', hoof: '#5a4636', legW: 38,
    top: [[-245, -470], [-150, -520], [-20, -492], [110, -512], [205, -490], [245, -400], [190, -300], [60, -268], [-90, -285], [-200, -300], [-268, -380]],
    neck: [[90, -500], [165, -590], [230, -700], [290, -742], [345, -690], [318, -610], [280, -510], [250, -400]],
    head: [[262, -738], [320, -772], [372, -742], [440, -660], [470, -606], [448, -576], [400, -590], [340, -640], [282, -670]],
    legs: [{ x: 175, y: -330 }, { x: 125, y: -330 }, { x: -165, y: -345 }, { x: -215, y: -345 }], eye: [345, -712], ear: [288, -752], nose: [446, -604], tail: [-258, -440],
  }, t, gait, (w) => {
    if (w === 'behind') { const s = Math.sin(t * 2.3) * 24 - gait * 40; solid(ctx, [[-240, -470], [-300, -450], [-345 + s, -330], [-330 + s, -200], [-300 + s, -150], [-285 + s * 0.5, -270], [-250, -390]], mane, 6); }
    if (w === 'body') { solid(ctx, [[-95, -522], [40, -508], [58, -400], [-20, -352], [-110, -400]], '#b3262e', 6); ctx.strokeStyle = gold; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(-104, -404); ctx.quadraticCurveTo(-20, -342, 52, -404); ctx.stroke(); solid(ctx, [[-70, -540], [20, -528], [30, -500], [-80, -508]], gold, 6); }
    if (w === 'head') { const s = Math.sin(t * 2.6) * 12 - gait * 14; solid(ctx, [[300, -770], [262, -745], [205, -680], [150, -600], [92, -512], [110 + s, -478], [150 + s, -545], [205 + s, -615], [250 + s * 0.5, -680], [296, -728]], mane, 6); ctx.strokeStyle = '#b3262e'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(300, -758); ctx.lineTo(352, -650); ctx.moveTo(418, -684); ctx.lineTo(384, -604); ctx.stroke(); }
  });
}
export function drawCow(ctx: Ctx, t: number, gait: number, gold: string) {
  beast(ctx, {
    body: '#f3eadb', leg: '#eadfcd', hoof: '#4e3a2c', legW: 36,
    top: [[-230, -400], [-140, -432], [0, -418], [85, -470], [150, -478], [205, -420], [226, -330], [180, -238], [60, -196], [-90, -204], [-200, -236], [-250, -320]],
    neck: [[120, -450], [190, -470], [250, -480], [292, -440], [286, -360], [262, -290], [232, -240], [205, -262]],
    head: [[238, -478], [292, -498], [336, -470], [368, -402], [392, -352], [372, -318], [326, -324], [284, -364], [246, -420]],
    legs: [{ x: 160, y: -260 }, { x: 112, y: -260 }, { x: -160, y: -270 }, { x: -205, y: -270 }], eye: [310, -436], ear: [252, -462], nose: [376, -346], tail: [-242, -372],
  }, t, gait, (w) => {
    if (w === 'body') {
      ctx.fillStyle = rgba('#b98a5c', 0.55); for (const [x, y, rx, ry] of [[-120, -350, 70, 44], [30, -300, 46, 30], [-30, -400, 40, 16]]) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0.2, 0, TAU); ctx.fill(); }
      solid(ctx, [[-120, -196], [-60, -194], [-66, -150], [-112, -150]], '#e6b3a0', 5);
    }
    if (w === 'head') {
      ctx.strokeStyle = INK; ctx.lineWidth = 27; ctx.beginPath(); ctx.moveTo(290, -494); ctx.quadraticCurveTo(262, -560, 312, -604); ctx.stroke(); ctx.strokeStyle = gold; ctx.lineWidth = 16; ctx.stroke();
      garland(ctx, Array.from({ length: 9 }, (_, i): P => [178 + i * 11, -456 + Math.sin((i / 8) * Math.PI * 0.62) * 230]), ['#f0901e', '#f6c23a', '#d8402a'], 15);
      ctx.fillStyle = gold; ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(270, -216, 20, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#c8283c'; ctx.beginPath(); ctx.arc(322, -472, 9, 0, TAU); ctx.fill();
    }
  });
}
export function drawDeer(ctx: Ctx, t: number, gait: number) {
  const g = '#e9b23c';
  glowCircle(ctx, 0, -330, 420, '#ffe08a', 0.26 + 0.08 * Math.sin(t * 3));
  beast(ctx, {
    body: g, leg: '#d99c2c', hoof: '#6a4416', legW: 24,
    top: [[-172, -350], [-90, -384], [10, -366], [90, -384], [150, -362], [172, -300], [130, -240], [30, -222], [-80, -232], [-158, -258], [-186, -310]],
    neck: [[72, -376], [130, -440], [170, -530], [210, -556], [244, -520], [226, -450], [196, -370], [168, -300]],
    head: [[186, -552], [226, -578], [264, -556], [312, -508], [326, -484], [308, -468], [262, -484], [210, -510]],
    legs: [{ x: 124, y: -262 }, { x: 90, y: -262 }, { x: -116, y: -272 }, { x: -150, y: -272 }], eye: [246, -534], ear: [200, -558], nose: [312, -484], tail: [-180, -330],
  }, t, gait, (w) => {
    if (w === 'body') { ctx.fillStyle = '#fff6d8'; for (const [x, y] of [[-120, -330], [-70, -350], [-20, -336], [40, -350], [-94, -296], [-36, -294], [22, -304], [80, -330], [76, -290]]) { ctx.beginPath(); ctx.arc(x, y, 9, 0, TAU); ctx.fill(); } }
    if (w === 'head') for (const [o, c] of [[-16, shade(g, -0.35)], [0, '#c98a24']] as const) for (const pass of [0, 1]) { ctx.strokeStyle = pass ? c : INK; ctx.lineWidth = pass ? 10 : 20; ctx.beginPath(); ctx.moveTo(216 + o, -572); ctx.quadraticCurveTo(170 + o, -650, 210 + o, -740); ctx.moveTo(186 + o, -640); ctx.quadraticCurveTo(230 + o, -670, 256 + o, -720); ctx.moveTo(188 + o, -690); ctx.quadraticCurveTo(160 + o, -720, 156 + o, -760); ctx.stroke(); }
  });
}

// ---------------------------------------------------------------- stone and leaf
/** A faceted rock w wide: a lit top, a dark side, cracks, moss. */
export function drawBoulder(ctx: Ctx, pal: Pal, w = 280, h = 340) {
  const c = mix('#8d8176', pal.mid, 0.25), P0: P[] = [[-w, 0], [-w * 0.96, -h * 0.5], [-w * 0.55, -h * 0.9], [0, -h], [w * 0.52, -h * 0.86], [w * 0.95, -h * 0.42], [w, 0]];
  const path = () => { ctx.beginPath(); ctx.moveTo(...P0[0]); for (const q of P0.slice(1)) ctx.lineTo(...q); ctx.closePath(); };
  ctx.lineJoin = 'round'; path(); ctx.fillStyle = vol(ctx, -h, 0, c); ctx.fill();
  ctx.save(); path(); ctx.clip();
  const facet = (q: P[], k: number) => { ctx.fillStyle = shade(c, k); ctx.beginPath(); ctx.moveTo(...q[0]); for (const z of q.slice(1)) ctx.lineTo(...z); ctx.closePath(); ctx.fill(); };
  facet([[-w * 0.55, -h * 0.9], [0, -h], [w * 0.52, -h * 0.86], [w * 0.2, -h * 0.64], [-w * 0.35, -h * 0.6]], 0.24);
  facet([[w * 0.2, -h * 0.64], [w * 0.52, -h * 0.86], [w, -h * 0.4], [w, 0], [w * 0.42, 0]], -0.26); facet([[-w, 0], [-w * 0.96, -h * 0.5], [-w * 0.35, -h * 0.6], [-w * 0.5, 0]], -0.08);
  ctx.strokeStyle = rgba(INK, 0.45); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-w * 0.1, -h * 0.6); ctx.lineTo(0, -h * 0.4); ctx.lineTo(-w * 0.08, -h * 0.22); ctx.moveTo(0, -h * 0.4); ctx.lineTo(w * 0.14, -h * 0.3); ctx.stroke();
  ctx.fillStyle = rgba('#6f8f3e', 0.55); for (const [x, y, r] of [[-w * 0.7, -h * 0.62, 34], [-w * 0.5, -h * 0.84, 26], [w * 0.7, -h * 0.6, 28]]) { ctx.beginPath(); ctx.ellipse(x, y, r * 1.6, r * 0.7, -0.3, 0, TAU); ctx.fill(); }
  ctx.restore(); path(); ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.stroke();
}
/** A mountain peak torn out of the earth: cliffs, forest, glowing herbs, a waterfall, roots of rock underneath. */
export function drawMountain(ctx: Ctx, pal: Pal, t: number) {
  const c = mix('#8a7460', pal.mid, 0.25);
  const out: P[] = [[-400, -30], [-352, -190], [-270, -250], [-215, -400], [-130, -470], [-70, -620], [10, -760], [90, -610], [150, -520], [222, -440], [262, -300], [350, -210], [404, -30], [300, 34], [210, 20], [110, 84], [0, 46], [-110, 92], [-220, 24], [-310, 40]];
  const path = () => { ctx.beginPath(); ctx.moveTo(...out[0]); for (const q of out.slice(1)) ctx.lineTo(...q); ctx.closePath(); };
  ctx.save(); ctx.lineJoin = 'round'; path(); ctx.fillStyle = vol(ctx, -760, 90, c); ctx.fill();
  ctx.save(); path(); ctx.clip();
  const tri = (q: P[], f: string) => { ctx.fillStyle = f; ctx.beginPath(); ctx.moveTo(...q[0]); for (const z of q.slice(1)) ctx.lineTo(...z); ctx.closePath(); ctx.fill(); };
  tri([[10, -760], [90, -610], [150, -520], [222, -440], [262, -300], [350, -210], [404, -30], [404, 90], [130, 90], [60, -200], [90, -400]], rgba(shade(c, -0.45), 0.6));
  tri([[10, -760], [-70, -620], [-40, -560], [-10, -600], [20, -540], [50, -600], [70, -650]], '#f4f1ea');
  ctx.strokeStyle = rgba(INK, 0.3); ctx.lineWidth = 6; for (const q of [[[-70, -600], [-120, -380], [-90, -180]], [[60, -520], [40, -320], [110, -140]], [[200, -400], [190, -220]]] as P[][]) { ctx.beginPath(); curve(ctx, q); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(214,240,255,0.9)'; ctx.lineWidth = 24; ctx.beginPath(); ctx.moveTo(-150, -400); ctx.quadraticCurveTo(-180, -260, -168, -60); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 5; for (let i = 0; i < 4; i++) { const y = -390 + ((t * 260 + i * 80) % 320); ctx.beginPath(); ctx.moveTo(-160 - (y + 390) * 0.05, y); ctx.lineTo(-163 - (y + 390) * 0.05, y + 34); ctx.stroke(); }
  ctx.restore(); path(); ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.stroke();
  for (const [x, y, s] of [[-320, -170, 1], [-258, -230, 0.9], [-60, -330, 0.8], [30, -260, 1], [130, -300, 0.9], [230, -230, 1], [310, -140, 1.05], [-230, -70, 1.1], [70, -80, 1.1], [190, -60, 1]]) for (const pass of [0, 1]) for (const [dx, dy, r] of [[-24, 0, 28], [24, 0, 28], [0, -26, 32]]) { ctx.fillStyle = pass ? shade('#4c8a3c', dy < 0 ? 0.12 : -0.05) : INK; ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, (r + (pass ? 0 : 6)) * s, 0, TAU); ctx.fill(); }
  for (const [i, [x, y]] of [[-120, -260], [0, -400], [100, -190], [-40, -140], [260, -330], [-280, -110]].entries()) { const a = 0.6 + 0.4 * Math.sin(t * 3 + i * 2); glowCircle(ctx, x, y, 66, '#c8ff8a', 0.8 * a); ctx.fillStyle = '#f4ffd8'; ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); ctx.fill(); }
  ctx.restore();
}
/** A lotus big enough to stand on: rows of petals with veins, a golden heart, floating leaves. */
export const LOTUS_DECK = 118;
export function drawLotus(ctx: Ctx, t: number, part: 'all' | 'back' | 'front' = 'all') {
  const petal = (a: number, len: number, w: number, c: string) => {
    ctx.save(); ctx.translate(0, -26); ctx.rotate(a + Math.sin(t * 1.1 + a * 3) * 0.012);
    const g = ctx.createLinearGradient(0, 0, 0, -len); g.addColorStop(0, shade(c, 0.45)); g.addColorStop(0.5, c); g.addColorStop(1, shade(c, -0.22));
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-w, -len * 0.25, -w * 0.8, -len * 0.75, 0, -len); ctx.bezierCurveTo(w * 0.8, -len * 0.75, w, -len * 0.25, 0, 0); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke();
    ctx.strokeStyle = rgba(shade(c, -0.5), 0.3); ctx.lineWidth = 3; for (const o of [-0.35, 0, 0.35]) { ctx.beginPath(); ctx.moveTo(o * w * 0.4, -len * 0.12); ctx.quadraticCurveTo(o * w, -len * 0.5, o * w * 0.3, -len * 0.86); ctx.stroke(); }
    ctx.restore();
  };
  if (part !== 'front') {
    for (const [x, s] of [[-250, 1], [240, 0.9]]) { ctx.fillStyle = '#4c8a4c'; ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(x, 4, 190 * s, 34 * s, 0, 0.25, TAU - 0.05); ctx.lineTo(x, 4); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    for (const a of [-1.3, 1.3, -0.95, 0.95, -0.55, 0.55, -0.18, 0.18]) petal(a, 300, 84, '#e67a9c');
    ctx.fillStyle = '#f2c23a'; ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(0, -LOTUS_DECK, 130, 30, 0, 0, TAU); ctx.fill(); ctx.stroke();
  }
  if (part !== 'back') for (const a of [-1.42, 1.42, -1.1, 1.1, -0.72, 0.72, -0.34, 0.34, 0]) petal(a, 176 + Math.abs(a) * 80, 80, '#f39ab4');
}
