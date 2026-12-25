import type { SKRSContext2D } from '@napi-rs/canvas';
import type { Build, CharDesign, Item } from '../../story/characters.js';
import { mix, rgba, shade } from './color.js';
import { drawItem, glowCircle, goldFill } from './items.js';

/**
 * The Guru Tales puppet: draws any character design (story/characters.ts) in the channel's flat 2D style,
 * front-facing like the reference channels (divine_katha): soft vertical shading, gold jewellery, simple faces.
 * Origin is the point between the feet; y goes up negative. A regular adult is ~900 px tall at scale 1.
 */
type Ctx = SKRSContext2D;
const TAU = Math.PI * 2;
const GOLD = '#e8b84a';

export type Pose = 'stand' | 'hips' | 'namaste' | 'bless' | 'point' | 'raise' | 'fight' | 'bow_draw' | 'cross' | 'meditate' | 'kneel' | 'fly' | 'carry' | 'explain' | 'hold_up' | 'mourn';
export const POSES: Pose[] = ['stand', 'hips', 'namaste', 'bless', 'point', 'raise', 'fight', 'bow_draw', 'cross', 'meditate', 'kneel', 'fly', 'carry', 'explain', 'hold_up', 'mourn'];
export type Expr = 'neutral' | 'calm' | 'smile' | 'angry' | 'fierce' | 'sad' | 'surprised' | 'closed';
export const EXPRS: Expr[] = ['neutral', 'calm', 'smile', 'angry', 'fierce', 'sad', 'surprised', 'closed'];

export interface PuppetState {
  pose: Pose;
  expr: Expr;
  t: number; // seconds (idle motion)
  phase?: number; // per-character offset for idle motion
  talk?: number; // 0..1 mouth open
  blink?: boolean;
  glow?: number; // 0..1 extra divine glow
  hold?: { r?: Item; l?: Item; ur?: Item; ul?: Item }; // overrides the design's items
  shadow?: boolean;
}

export interface G {
  H: number; headY: number; faceW: number; faceH: number; neckW: number; shY: number; shW: number; waistY: number; waistW: number;
  hipY: number; hipW: number; kneeY: number; hemW: number; armU: number; armF: number; armT: number; hand: number; legT: number; female: boolean; child: boolean;
}

export function geom(build: Build): G {
  const base: G = { H: 900, headY: -826, faceW: 60, faceH: 75, neckW: 27, shY: -730, shW: 118, waistY: -515, waistW: 58, hipY: -462, hipW: 76, kneeY: -265, hemW: 96, armU: 170, armF: 152, armT: 34, hand: 25, legT: 30, female: false, child: false };
  switch (build) {
    case 'slim': return { ...base, shW: 106, waistW: 52, hipW: 70, hemW: 88, armT: 29, legT: 26, neckW: 24 };
    case 'broad': return { ...base, shW: 142, waistW: 72, hipW: 88, hemW: 108, armT: 44, hand: 29, neckW: 34, legT: 37, faceW: 63 };
    case 'old': return { ...base, shW: 102, waistW: 62, hipW: 74, hemW: 92, armT: 27, legT: 25, neckW: 24 };
    case 'female': return { ...base, H: 860, headY: -792, faceW: 56, faceH: 71, neckW: 19, shY: -700, shW: 84, waistY: -500, waistW: 46, hipY: -440, hipW: 82, hemW: 100, armU: 158, armF: 142, armT: 21, hand: 19, legT: 20, female: true };
    case 'child': return { ...base, H: 560, headY: -488, faceW: 56, faceH: 64, neckW: 17, shY: -404, shW: 68, waistY: -270, waistW: 42, hipY: -240, hipW: 50, kneeY: -140, hemW: 60, armU: 100, armF: 92, armT: 19, hand: 17, legT: 17, child: true };
    default: return base;
  }
}

// ---------------------------------------------------------------- shape helpers
export function limb(ctx: Ctx, x1: number, y1: number, r1: number, x2: number, y2: number, r2: number) {
  const a = Math.atan2(y2 - y1, x2 - x1), n = a + Math.PI / 2;
  ctx.beginPath();
  ctx.moveTo(x1 + Math.cos(n) * r1, y1 + Math.sin(n) * r1);
  ctx.lineTo(x2 + Math.cos(n) * r2, y2 + Math.sin(n) * r2);
  ctx.arc(x2, y2, r2, n, n - Math.PI, true);
  ctx.lineTo(x1 - Math.cos(n) * r1, y1 - Math.sin(n) * r1);
  ctx.arc(x1, y1, r1, n + Math.PI, n, true);
  ctx.closePath();
  ctx.fill();
}
const vgrad = (ctx: Ctx, x0: number, x1: number, base: string, k = 0.12) => {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, shade(base, k)); g.addColorStop(0.55, base); g.addColorStop(1, shade(base, -k * 1.8));
  return g;
};
function ik(sx: number, sy: number, tx: number, ty: number, l1: number, l2: number, outward: number) {
  let dx = tx - sx, dy = ty - sy;
  const want = Math.hypot(dx, dy) || 1;
  const d = Math.max(Math.abs(l1 - l2) + 2, Math.min(l1 + l2 - 1, want));
  dx = (dx / want) * d; dy = (dy / want) * d;
  const a = Math.atan2(dy, dx);
  const A = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const e1 = { x: sx + Math.cos(a + A) * l1, y: sy + Math.sin(a + A) * l1 };
  const e2 = { x: sx + Math.cos(a - A) * l1, y: sy + Math.sin(a - A) * l1 };
  const elbow = (e1.x - e2.x) * outward > 0 ? e1 : e2;
  return { elbow, wrist: { x: sx + dx, y: sy + dy } };
}

// ---------------------------------------------------------------- poses
export interface PoseDef { L: [number, number]; R: [number, number]; UL?: [number, number]; UR?: [number, number]; seat: 'stand' | 'sit' | 'kneel'; tilt: number; holdL: boolean; holdR: boolean }
/** Hand targets in units of a regular adult (scaled to the build). L = screen left. */
function poseDef(p: Pose, g: G): PoseDef {
  // targets are written for a regular adult (shoulders at ±90, -708; arm reach 318) and re-based on this
  // build's own shoulders and arm length, so a child's or a giant's pose looks the same
  const r = (g.armU + g.armF) / 318;
  const sL = [-(g.shW - 16), g.shY + 22], sR = [g.shW - 16, g.shY + 22], uL = [-(g.shW - 26), g.shY + 34], uR = [g.shW - 26, g.shY + 34];
  const at = (s: number[], bx: number, x: number, y: number): [number, number] => [s[0] + (x - bx) * r, s[1] + (y + 708) * r];
  const P = (x: number, y: number): [number, number] => (x < 0 ? at(sL, -90, x, y) : at(sR, 90, x, y));
  const PL = (x: number, y: number) => at(sL, -90, x, y), PR = (x: number, y: number) => at(sR, 90, x, y);
  const U = (x: number, y: number): [number, number] => (x < 0 ? at(uL, -80, x, y - 12) : at(uR, 80, x, y - 12));
  const up = { UL: U(-262, -870), UR: U(262, -870) };
  switch (p) {
    case 'hips': return { L: PL(-74, -520), R: PR(74, -520), ...up, seat: 'stand', tilt: 0, holdL: false, holdR: false };
    case 'namaste': return { L: PL(-6, -640), R: PR(6, -640), ...up, seat: 'stand', tilt: 0, holdL: false, holdR: false };
    case 'bless': return { L: P(-140, -405), R: P(120, -730), ...up, seat: 'stand', tilt: 0, holdL: true, holdR: false };
    case 'point': return { L: P(-140, -405), R: P(330, -715), ...up, seat: 'stand', tilt: 0, holdL: true, holdR: false };
    case 'raise': return { L: P(-140, -405), R: P(150, -1010), ...up, seat: 'stand', tilt: 0, holdL: true, holdR: true };
    case 'fight': return { L: P(-210, -650), R: P(175, -930), ...up, seat: 'stand', tilt: 0, holdL: true, holdR: true };
    case 'bow_draw': return { L: P(-330, -720), R: P(70, -720), ...up, seat: 'stand', tilt: 0, holdL: true, holdR: false };
    case 'cross': return { L: PL(48, -612), R: PR(-48, -598), ...up, seat: 'stand', tilt: 0, holdL: false, holdR: false };
    case 'meditate': return { L: PL(-12, -150), R: PR(12, -150), UL: U(-200, -560), UR: U(200, -560), seat: 'sit', tilt: 0, holdL: false, holdR: false };
    case 'kneel': return { L: PL(-6, -640), R: PR(6, -640), UL: U(-200, -780), UR: U(200, -780), seat: 'kneel', tilt: 0, holdL: false, holdR: false };
    case 'fly': return { L: P(-100, -520), R: P(160, -1020), ...up, seat: 'stand', tilt: 0.32, holdL: true, holdR: false };
    case 'carry': return { L: PL(-110, -1030), R: PR(110, -1030), UL: U(-260, -820), UR: U(260, -820), seat: 'stand', tilt: 0, holdL: false, holdR: false };
    case 'explain': return { L: P(-140, -405), R: P(210, -610), ...up, seat: 'stand', tilt: 0, holdL: true, holdR: false };
    case 'hold_up': return { L: P(-140, -405), R: P(120, -880), ...up, seat: 'stand', tilt: 0, holdL: true, holdR: true };
    case 'mourn': return { L: PL(-30, -700), R: PR(30, -740), ...up, seat: 'stand', tilt: 0, holdL: false, holdR: false };
    default: return { L: P(-140, -405), R: P(140, -405), ...up, seat: 'stand', tilt: 0, holdL: true, holdR: true };
  }
}

// ---------------------------------------------------------------- the character
export function drawCharacter(ctx: Ctx, d: CharDesign, st: PuppetState) {
  const g = geom(d.build ?? 'regular');
  const pd = poseDef(st.pose, g);
  const t = st.t + (st.phase ?? 0);
  const gold = d.jewelry?.gold ?? GOLD;
  const skin = d.skin;
  const hold = { ...(d.hold ?? {}), ...(st.hold ?? {}) };
  const breathe = 1 + Math.sin(t * 1.9) * 0.006;
  const four = d.extras?.arms === 4;

  ctx.save();
  ctx.scale(d.height ?? 1, d.height ?? 1);
  // ground shadow
  if (st.shadow !== false && pd.seat !== 'sit') {
    const sg = ctx.createRadialGradient(0, 0, 10, 0, 0, g.hemW * 1.8);
    sg.addColorStop(0, 'rgba(0,0,0,0.32)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg; ctx.save(); ctx.scale(1, 0.18); ctx.beginPath(); ctx.arc(0, 0, g.hemW * 1.8, 0, TAU); ctx.fill(); ctx.restore();
  }
  if (pd.tilt) { ctx.translate(0, -g.H * 0.5); ctx.rotate(pd.tilt); ctx.translate(0, g.H * 0.5); }
  // seated poses lower the upper body
  const drop = pd.seat === 'sit' ? -g.waistY - 150 * (g.H / 900) : pd.seat === 'kneel' ? 150 * (g.H / 900) : 0;
  ctx.scale(1, breathe);

  // aura + halo behind everything
  const auraC = d.extras?.aura ?? d.extras?.halo;
  if (auraC && (st.glow ?? 0) > 0) glowCircle(ctx, 0, g.headY * 0.55 + drop, g.H * 0.75, auraC, 0.35 * (st.glow ?? 0));
  if (d.extras?.halo) halo(ctx, 0, g.headY + drop - 10, g.faceW * (d.head === 'elephant' || d.head === 'lion' ? 3.4 : 2.7), d.extras.halo, t, st.glow ?? 0);
  if (d.extras?.wings) wings(ctx, g, drop, d.extras.wings, t);

  ctx.save(); ctx.translate(0, drop);
  if (d.extras?.tail) tail(ctx, g, d.fur ?? skin, t);
  if (d.head === 'human' || !d.head) backHair(ctx, g, d, t);
  if (d.extras?.quiver) quiver(ctx, g);
  // extra heads behind
  const heads = d.extras?.heads ?? 1;
  if (heads > 1) extraHeads(ctx, g, d, st, heads, t);
  // sash ends hang behind the arms
  const sash = d.outfit.sash === undefined ? '' : d.outfit.sash;
  if (sash) sashBack(ctx, g, sash, t);
  // 4-armed: the upper pair is behind the body
  if (four) {
    arm(ctx, g, -1, pd.UL!, skin, gold, d, hold.ul, true, t, st);
    arm(ctx, g, 1, pd.UR!, skin, gold, d, hold.ur, true, t, st);
  }
  ctx.restore();

  lower(ctx, g, d, pd.seat, gold, drop);

  ctx.save(); ctx.translate(0, drop);
  torso(ctx, g, d, gold, t);
  if (sash) sashFront(ctx, g, sash);
  necklace(ctx, g, d, gold);
  if (d.extras?.snake) snake(ctx, g, t);
  // front arms
  const L = pd.L, R = pd.R;
  arm(ctx, g, -1, L, skin, gold, d, pd.holdL ? hold.l : undefined, false, t, st);
  arm(ctx, g, 1, R, skin, gold, d, pd.holdR ? hold.r : undefined, false, t, st);
  // neck + head
  ctx.fillStyle = shade(skin, -0.18);
  if (d.head !== 'elephant' && d.head !== 'lion') ctx.fillRect(-g.neckW, g.headY + g.faceH * 0.6, g.neckW * 2, g.shY - g.headY - g.faceH * 0.6 + 14);
  head(ctx, g, d, st, t, 1);
  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------- body parts
export function halo(ctx: Ctx, x: number, y: number, r: number, c: string, t: number, glow: number) {
  const p = 1 + Math.sin(t * 1.3) * 0.03;
  glowCircle(ctx, x, y, r * 1.5 * p, c, 0.28 + 0.25 * glow);
  ctx.save();
  ctx.strokeStyle = rgba(c, 0.55 + 0.3 * glow); ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(x, y, r * p, 0, TAU); ctx.stroke();
  ctx.strokeStyle = rgba(c, 0.25); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r * 0.86 * p, 0, TAU); ctx.stroke();
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * TAU + t * 0.05;
    ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9); ctx.lineTo(x + Math.cos(a) * r * (i % 2 ? 1.04 : 1.12), y + Math.sin(a) * r * (i % 2 ? 1.04 : 1.12)); ctx.stroke();
  }
  ctx.restore();
}

export function wings(ctx: Ctx, g: G, drop: number, c: string, t: number) {
  const flap = Math.sin(t * 2.2) * 0.06;
  for (const s of [-1, 1]) {
    ctx.save(); ctx.translate(s * g.shW * 0.5, g.shY + 40 + drop); ctx.scale(s, 1); ctx.rotate(-flap);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = shade(c, -0.25 + i * 0.07);
      const len = 380 - i * 42, a = -0.95 + i * 0.32;
      ctx.save(); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -40, len, 0); ctx.quadraticCurveTo(len * 0.5, 50, 0, 30); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
}

export function tail(ctx: Ctx, g: G, fur: string, t: number) {
  const sw = Math.sin(t * 1.4) * 14;
  const k = g.H / 900;
  ctx.save();
  ctx.strokeStyle = shade(fur, -0.08); ctx.lineCap = 'round';
  const pts: [number, number][] = [];
  for (let i = 0; i <= 30; i++) {
    const u = i / 30;
    // cubic from lower back, out to the right, rising above the shoulder, ending in a curl
    const x0 = 30, y0 = g.hipY, x1 = 300, y1 = g.hipY + 40, x2 = 330 + sw, y2 = g.shY - 180 * k, x3 = 210 + sw, y3 = g.shY - 270 * k;
    const x = (1 - u) ** 3 * x0 + 3 * (1 - u) ** 2 * u * x1 + 3 * (1 - u) * u * u * x2 + u ** 3 * x3;
    const y = (1 - u) ** 3 * y0 + 3 * (1 - u) ** 2 * u * y1 + 3 * (1 - u) * u * u * y2 + u ** 3 * y3;
    pts.push([x * (g.shW / 106), y]);
  }
  for (let i = 1; i < pts.length; i++) {
    ctx.lineWidth = 24 - (i / pts.length) * 10;
    ctx.beginPath(); ctx.moveTo(pts[i - 1][0], pts[i - 1][1]); ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke();
  }
  const [ex, ey] = pts[pts.length - 1];
  ctx.lineWidth = 13; ctx.beginPath(); ctx.arc(ex - 26, ey + 4, 26, 0, Math.PI * 1.5, true); ctx.stroke();
  ctx.restore();
}

export function backHair(ctx: Ctx, g: G, d: CharDesign, t: number, trail = 0) {
  const st = d.hair?.style ?? 'long', c = d.hair?.color ?? '#17120e';
  if (st === 'bald' || st === 'tuft' || st === 'short') return;
  ctx.fillStyle = c;
  const w = g.faceW, y = g.headY, sw = Math.sin(t * 1.3) * 7 + trail * 62; // long hair swings behind the body
  if (st === 'long' || st === 'braid' || st === 'jata' || st === 'wild') {
    const end = st === 'long' && g.female ? g.waistY + 20 : st === 'braid' ? g.shY + 60 : g.shY + 110;
    const wide = st === 'wild' ? 1.5 : 1.12;
    ctx.beginPath();
    ctx.moveTo(-w * wide, y - 20);
    ctx.bezierCurveTo(-w * 1.6 * wide, y + 60, -w * 1.7 + sw, end - 60, -w * 1.25 + sw, end);
    ctx.quadraticCurveTo(0, end + 30, w * 1.25 + sw, end);
    ctx.bezierCurveTo(w * 1.7 + sw, end - 60, w * 1.6 * wide, y + 60, w * wide, y - 20);
    ctx.arc(0, y - 20, w * wide, 0, Math.PI, true);
    ctx.fill();
    if (st === 'wild') {
      for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI; ctx.beginPath(); ctx.moveTo(Math.cos(a) * w * 1.2, y - 20 + Math.sin(a) * w * 1.2); ctx.lineTo(Math.cos(a) * w * 2, y - 20 + Math.sin(a) * w * 2.0); ctx.lineTo(Math.cos(a + 0.25) * w * 1.2, y - 20 + Math.sin(a + 0.25) * w * 1.2); ctx.fill(); }
    }
  } else if (st === 'bun') {
    ctx.beginPath(); ctx.arc(0, y - 10, w * 1.1, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(w * 0.2, y - g.faceH * 0.95, w * 0.55, 0, TAU); ctx.fill();
  }
}

export function quiver(ctx: Ctx, g: G) {
  ctx.save(); ctx.translate(g.shW * 0.55, g.shY + 80); ctx.rotate(0.38);
  ctx.fillStyle = '#6b3f22'; ctx.fillRect(-24, -40, 48, 300);
  ctx.fillStyle = GOLD; ctx.fillRect(-26, -40, 52, 14); ctx.fillRect(-26, 90, 52, 10);
  for (let i = 0; i < 5; i++) {
    const x = -16 + i * 8;
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, -40); ctx.lineTo(x, -110); ctx.stroke();
    ctx.fillStyle = i % 2 ? '#e8e0d0' : '#c8283c';
    ctx.beginPath(); ctx.moveTo(x, -150); ctx.lineTo(x + 7, -110); ctx.lineTo(x - 7, -110); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

export function sashBack(ctx: Ctx, g: G, c: string, t: number) {
  ctx.fillStyle = shade(c, -0.2);
  for (const s of [-1, 1]) {
    const sw = Math.sin(t * 1.6 + s) * 10;
    ctx.beginPath();
    ctx.moveTo(s * (g.shW - 14), g.shY + 6);
    ctx.bezierCurveTo(s * (g.shW + 40), g.shY + 140, s * (g.shW + 50) + sw, g.waistY + 60, s * (g.shW + 30) + sw, g.hipY + 140);
    ctx.lineTo(s * (g.shW + 4) + sw, g.hipY + 150);
    ctx.bezierCurveTo(s * (g.shW + 20), g.waistY + 60, s * (g.shW + 12), g.shY + 140, s * (g.shW - 30), g.shY + 26);
    ctx.closePath(); ctx.fill();
  }
}
function sashFront(ctx: Ctx, g: G, c: string) {
  ctx.save();
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.moveTo(-g.shW + 12, g.shY + 4); ctx.lineTo(-g.shW + 46, g.shY - 2);
  ctx.quadraticCurveTo(0, g.shY + 150, g.waistW + 8, g.waistY - 6);
  ctx.lineTo(g.waistW + 4, g.waistY + 26);
  ctx.quadraticCurveTo(-20, g.shY + 190, -g.shW + 12, g.shY + 4);
  ctx.fill();
  ctx.strokeStyle = rgba(GOLD, 0.8); ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-g.shW + 46, g.shY - 2); ctx.quadraticCurveTo(0, g.shY + 150, g.waistW + 8, g.waistY - 6); ctx.stroke();
  ctx.restore();
}

export function lower(ctx: Ctx, g: G, d: CharDesign, seat: PoseDef['seat'], gold: string, drop: number) {
  const len = d.outfit.length ?? (g.female ? 'saree' : 'ankle');
  const c = d.outfit.lower, skin = d.skin, k = g.H / 900;
  ctx.save();
  if (seat === 'sit') {
    // cross-legged: a wide rounded lap, soles showing
    const y = -95 * k, w = g.hipW * 2.1;
    ctx.fillStyle = vgrad(ctx, -w, w, c);
    ctx.beginPath(); ctx.ellipse(0, y, w, 92 * k, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = shade(c, -0.2); ctx.beginPath(); ctx.ellipse(0, y - 20 * k, w * 0.55, 40 * k, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = shade(skin, 0.05);
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * w * 0.42, y - 30 * k, 30 * k, 16 * k, s * 0.3, 0, TAU); ctx.fill(); }
    if (d.outfit.border || g.female) { ctx.strokeStyle = d.outfit.border ?? gold; ctx.lineWidth = 8; ctx.beginPath(); ctx.ellipse(0, y, w - 4, 88 * k, 0, 0.1, Math.PI - 0.1); ctx.stroke(); }
    ctx.restore();
    // short torso link (waist band area)
    ctx.save(); ctx.translate(0, drop);
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-g.waistW - 6, g.waistY); ctx.lineTo(g.waistW + 6, g.waistY); ctx.lineTo(g.hipW * 1.3, g.waistY + 70 * k); ctx.lineTo(-g.hipW * 1.3, g.waistY + 70 * k); ctx.fill();
    belt(ctx, g, d, gold);
    ctx.restore();
    return;
  }
  const wy = g.waistY + (seat === 'kneel' ? drop : 0);
  const hy = g.hipY + (seat === 'kneel' ? drop : 0);
  const hemY = len === 'knee' ? g.kneeY + 30 * k : len === 'saree' || len === 'robe' ? -26 * k : -46 * k;
  // legs (visible below a knee-length dhoti)
  if (len === 'knee' || seat === 'kneel') {
    ctx.fillStyle = vgrad(ctx, -60, 60, skin, 0.08);
    for (const s of [-1, 1]) limb(ctx, s * 40 * (g.hipW / 76), hemY - 20, g.legT, s * 38 * (g.hipW / 76), -26 * k, g.legT * 0.62);
  }
  // feet
  ctx.fillStyle = shade(skin, -0.05);
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(s * 42 * (g.hipW / 76), -10 * k, 30 * k, 15 * k, s * 0.25, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = gold;
  for (const s of [-1, 1]) ctx.fillRect(s * 42 * (g.hipW / 76) - 15 * k, -36 * k, 30 * k, 7 * k);
  // the garment
  const hw = len === 'saree' || len === 'robe' ? g.hemW * 1.08 : len === 'knee' ? g.hipW * 1.08 : g.hemW;
  ctx.fillStyle = vgrad(ctx, -hw, hw, c);
  ctx.beginPath();
  ctx.moveTo(-g.waistW - 5, wy);
  ctx.bezierCurveTo(-g.hipW - 8, hy - 10, -g.hipW - 6, hy + 30, -hw, hemY);
  if (len === 'ankle' || len === 'knee') {
    ctx.quadraticCurveTo(-hw * 0.55, hemY + 14, -12, hemY + 4);
    ctx.lineTo(0, hemY - (len === 'knee' ? 50 : 110) * k);
    ctx.lineTo(12, hemY + 4);
    ctx.quadraticCurveTo(hw * 0.55, hemY + 14, hw, hemY);
  } else {
    ctx.quadraticCurveTo(0, hemY + 22, hw, hemY);
  }
  ctx.bezierCurveTo(g.hipW + 6, hy + 30, g.hipW + 8, hy - 10, g.waistW + 5, wy);
  ctx.closePath(); ctx.fill();
  // folds / pleats
  ctx.strokeStyle = rgba(shade(c, -0.45), 0.45); ctx.lineWidth = 3;
  if (len === 'saree') {
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 6, hy + 10); ctx.quadraticCurveTo(i * 12, (hy + hemY) / 2, i * 22, hemY + 12); ctx.stroke(); }
  } else {
    ctx.beginPath(); ctx.moveTo(-g.hipW * 0.5, hy + 20); ctx.quadraticCurveTo(-8, (hy + hemY) / 2, -6, hemY - 80 * k); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(g.hipW * 0.5, hy + 20); ctx.quadraticCurveTo(8, (hy + hemY) / 2, 6, hemY - 80 * k); ctx.stroke();
    // the front pleat (kachha)
    ctx.fillStyle = shade(c, -0.12);
    ctx.beginPath(); ctx.moveTo(-14, wy + 10); ctx.lineTo(14, wy + 10); ctx.lineTo(20, wy + 210 * k); ctx.quadraticCurveTo(0, wy + 226 * k, -20, wy + 210 * k); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(gold, 0.85); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-20, wy + 210 * k); ctx.quadraticCurveTo(0, wy + 226 * k, 20, wy + 210 * k); ctx.stroke();
  }
  if (d.outfit.pattern === 'tiger') {
    ctx.strokeStyle = 'rgba(30,20,15,0.75)'; ctx.lineWidth = 7;
    for (let i = 0; i < 9; i++) { const x = -hw * 0.8 + (i * hw * 1.6) / 8, y = hy + 40 + (i % 3) * 70 * k; ctx.beginPath(); ctx.moveTo(x - 16, y); ctx.quadraticCurveTo(x, y + 18, x + 16, y + 4); ctx.stroke(); }
  }
  if (d.outfit.border || len === 'saree') {
    ctx.strokeStyle = d.outfit.border ?? gold; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(-hw + 4, hemY - 6);
    if (len === 'saree' || len === 'robe') ctx.quadraticCurveTo(0, hemY + 16, hw - 4, hemY - 6); else { ctx.quadraticCurveTo(-hw * 0.55, hemY + 8, -14, hemY - 2); ctx.moveTo(14, hemY - 2); ctx.quadraticCurveTo(hw * 0.55, hemY + 8, hw - 4, hemY - 6); }
    ctx.stroke();
  }
  ctx.restore();
  ctx.save(); if (seat === 'kneel') ctx.translate(0, drop);
  belt(ctx, g, d, gold);
  ctx.restore();
}

export function belt(ctx: Ctx, g: G, d: CharDesign, gold: string) {
  const b = d.outfit.belt ?? gold;
  ctx.fillStyle = goldFill(ctx, -g.waistW, g.waistY - 8, g.waistW, g.waistY + 18, b);
  ctx.beginPath(); ctx.moveTo(-g.waistW - 8, g.waistY - 6); ctx.quadraticCurveTo(0, g.waistY + 8, g.waistW + 8, g.waistY - 6); ctx.lineTo(g.waistW + 8, g.waistY + 12); ctx.quadraticCurveTo(0, g.waistY + 28, -g.waistW - 8, g.waistY + 12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c8283c'; ctx.beginPath(); ctx.arc(0, g.waistY + 12, 7, 0, TAU); ctx.fill();
  ctx.fillStyle = b; ctx.beginPath(); ctx.moveTo(-10, g.waistY + 18); ctx.lineTo(10, g.waistY + 18); ctx.lineTo(0, g.waistY + 46); ctx.closePath(); ctx.fill();
}

export function torso(ctx: Ctx, g: G, d: CharDesign, gold: string, t: number) {
  const skin = d.skin, top = d.outfit.top ?? 'bare';
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(-g.neckW - 4, g.shY - 16);
    ctx.quadraticCurveTo(-g.shW + 30, g.shY - 12, -g.shW + 6, g.shY + 10);
    ctx.quadraticCurveTo(-g.shW - 6, g.shY + 36, -g.shW + 10, g.shY + 76);
    ctx.bezierCurveTo(-g.shW + 18, g.shY + 140, -g.waistW - 8, g.waistY - 70, -g.waistW - 4, g.waistY + 6);
    ctx.lineTo(g.waistW + 4, g.waistY + 6);
    ctx.bezierCurveTo(g.waistW + 8, g.waistY - 70, g.shW - 18, g.shY + 140, g.shW - 10, g.shY + 76);
    ctx.quadraticCurveTo(g.shW + 6, g.shY + 36, g.shW - 6, g.shY + 10);
    ctx.quadraticCurveTo(g.shW - 30, g.shY - 12, g.neckW + 4, g.shY - 16);
    ctx.closePath();
  };
  ctx.save();
  ctx.fillStyle = vgrad(ctx, -g.shW, g.shW, skin, 0.1);
  path(); ctx.fill();
  path(); ctx.clip();
  if (top === 'bare') {
    ctx.strokeStyle = rgba(shade(skin, -0.5), 0.28); ctx.lineWidth = 3;
    if (!g.female && !g.child) {
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 8, g.shY + 96); ctx.quadraticCurveTo(s * g.shW * 0.5, g.shY + 120, s * (g.shW - 26), g.shY + 70); ctx.stroke(); }
      if ((d.build ?? 'regular') === 'broad') for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.moveTo(-20, g.shY + 170 + i * 50); ctx.quadraticCurveTo(0, g.shY + 178 + i * 50, 20, g.shY + 170 + i * 50); ctx.stroke(); }
    }
    ctx.fillStyle = rgba(shade(skin, -0.5), 0.35); ctx.beginPath(); ctx.ellipse(0, g.waistY - 34, 4, 6, 0, 0, TAU); ctx.fill();
  } else if (top === 'blouse') {
    const c = d.outfit.topColor ?? shade(d.outfit.lower, -0.1);
    ctx.fillStyle = vgrad(ctx, -g.shW, g.shW, c);
    ctx.fillRect(-g.shW - 10, g.shY - 30, g.shW * 2 + 20, 170 * (g.H / 860));
    // the saree's pallu across the chest
    ctx.fillStyle = vgrad(ctx, -g.shW, g.shW, d.outfit.lower);
    ctx.beginPath(); ctx.moveTo(-g.shW - 10, g.shY - 30); ctx.lineTo(-g.shW + 60, g.shY - 30); ctx.quadraticCurveTo(10, g.shY + 160, g.waistW + 20, g.waistY + 10); ctx.lineTo(g.waistW - 40, g.waistY + 10); ctx.quadraticCurveTo(-40, g.shY + 160, -g.shW - 10, g.shY + 40); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = d.outfit.border ?? gold; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(-g.shW + 60, g.shY - 30); ctx.quadraticCurveTo(10, g.shY + 160, g.waistW + 20, g.waistY + 10); ctx.stroke();
  } else if (top === 'robe') {
    const c = d.outfit.topColor ?? d.outfit.lower;
    ctx.fillStyle = vgrad(ctx, -g.shW, g.shW, c);
    ctx.beginPath(); ctx.moveTo(-g.shW - 10, g.shY - 30); ctx.lineTo(g.shW * 0.2, g.shY - 30); ctx.lineTo(g.shW + 10, g.shY + 120); ctx.lineTo(g.shW + 10, g.waistY + 20); ctx.lineTo(-g.shW - 10, g.waistY + 20); ctx.closePath(); ctx.fill();
  } else if (top === 'armor') {
    const c = d.outfit.armor ?? gold;
    ctx.fillStyle = goldFill(ctx, -g.shW, g.shY, g.shW, g.waistY, c);
    ctx.fillRect(-g.shW - 10, g.shY - 30, g.shW * 2 + 20, g.waistY - g.shY + 50);
    ctx.strokeStyle = rgba(shade(c, -0.5), 0.5); ctx.lineWidth = 2.5;
    for (let row = 0; row < 9; row++) for (let col = -5; col <= 5; col++) {
      const x = col * 24 + (row % 2) * 12, y = g.shY + 40 + row * 24;
      ctx.beginPath(); ctx.arc(x, y, 12, 0.15, Math.PI - 0.15); ctx.stroke();
    }
    ctx.fillStyle = shade(c, 0.4); ctx.beginPath(); ctx.arc(0, g.shY + 110, 22, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c8283c'; ctx.beginPath(); ctx.arc(0, g.shY + 110, 10, 0, TAU); ctx.fill();
  }
  ctx.restore();
  // warrior plates: gold shoulder plates and a chest guard
  if (d.outfit.armor && top !== 'armor') {
    const c = d.outfit.armor;
    for (const s of [-1, 1]) {
      ctx.fillStyle = goldFill(ctx, s * g.shW - 40, g.shY - 10, s * g.shW + 40, g.shY + 60, c);
      ctx.beginPath(); ctx.ellipse(s * (g.shW - 6), g.shY + 26, 48, 38, s * 0.35, 0, TAU); ctx.fill();
      ctx.strokeStyle = shade(c, -0.4); ctx.lineWidth = 3;
      for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.ellipse(s * (g.shW - 6), g.shY + 40 + i * 14, 44, 24, s * 0.35, 0.2, Math.PI - 0.2); ctx.stroke(); }
    }
    ctx.fillStyle = goldFill(ctx, -60, g.shY + 40, 60, g.shY + 200, c);
    ctx.beginPath(); ctx.moveTo(-g.shW * 0.62, g.shY + 30); ctx.quadraticCurveTo(0, g.shY + 70, g.shW * 0.62, g.shY + 30); ctx.lineTo(g.shW * 0.5, g.shY + 120); ctx.quadraticCurveTo(0, g.shY + 175, -g.shW * 0.5, g.shY + 120); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = shade(c, -0.45); ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#c8283c'; ctx.beginPath(); ctx.arc(0, g.shY + 112, 9, 0, TAU); ctx.fill();
  }
  if (d.jewelry?.janeu) {
    ctx.strokeStyle = '#f4ead2'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-g.shW + 30, g.shY - 2); ctx.quadraticCurveTo(-10, g.shY + 170, g.waistW - 4, g.waistY - 2); ctx.stroke();
  }
}

export function necklace(ctx: Ctx, g: G, d: CharDesign, gold: string) {
  const n = d.jewelry?.necklace ?? 'collar';
  const y = g.shY - 8;
  if (n === 'collar' || n === 'garland') {
    ctx.fillStyle = goldFill(ctx, -60, y, 60, y + 40, gold);
    ctx.beginPath(); ctx.moveTo(-g.neckW - 24, y - 6); ctx.quadraticCurveTo(0, y + 30, g.neckW + 24, y - 6); ctx.lineTo(g.neckW + 34, y + 2); ctx.quadraticCurveTo(0, y + 56, -g.neckW - 34, y + 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c8283c';
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(i * 13, y + 22 + (2 - Math.abs(i)) * 4, 4.5, 0, TAU); ctx.fill(); }
    ctx.fillStyle = gold; ctx.beginPath(); ctx.moveTo(-9, y + 38); ctx.lineTo(9, y + 38); ctx.lineTo(0, y + 60); ctx.closePath(); ctx.fill();
  }
  if (n === 'garland') {
    const cols = ['#f5c842', '#e8472f', '#fff3d6', '#f08a2e'];
    const bottom = g.waistY + 30;
    for (let i = 0; i <= 26; i++) {
      const u = i / 26, a = u * Math.PI;
      const x = -Math.cos(a) * (g.shW - 30), yy = y + 10 + Math.sin(a) * (bottom - y - 10);
      ctx.fillStyle = cols[i % 4]; ctx.beginPath(); ctx.arc(x, yy, 9, 0, TAU); ctx.fill();
    }
  }
  if (n === 'mala' || n === 'rudraksha') {
    const r = n === 'rudraksha' ? 7 : 5, bottom = n === 'rudraksha' ? g.waistY - 20 : g.shY + 150;
    ctx.fillStyle = n === 'rudraksha' ? '#6b3a1e' : '#f4ead2';
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI;
      ctx.beginPath(); ctx.arc(-Math.cos(a) * (g.neckW + 30 + (n === 'rudraksha' ? 20 : 0)), y + 4 + Math.sin(a) * (bottom - y), r, 0, TAU); ctx.fill();
    }
  }
}

export function snake(ctx: Ctx, g: G, t: number) {
  const c = '#4f8a7a';
  ctx.save();
  ctx.strokeStyle = c; ctx.lineWidth = 16; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-g.neckW - 34, g.shY - 2); ctx.quadraticCurveTo(0, g.shY + 50, g.neckW + 34, g.shY - 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(g.neckW + 34, g.shY - 2); ctx.quadraticCurveTo(g.shW * 0.7, g.shY - 30, g.shW * 0.62, g.shY - 90 + Math.sin(t * 1.5) * 4); ctx.stroke();
  const hx = g.shW * 0.62, hy = g.shY - 104 + Math.sin(t * 1.5) * 4;
  ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(hx, hy, 26, 20, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e8d690'; ctx.beginPath(); ctx.ellipse(hx, hy + 4, 12, 10, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#111'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(hx + s * 9, hy - 6, 2.5, 0, TAU); ctx.fill(); }
  ctx.restore();
}

function arm(ctx: Ctx, g: G, side: -1 | 1, target: [number, number], skin: string, gold: string, d: CharDesign, item: Item | undefined, upper: boolean, t: number, st: PuppetState) {
  const sx = side * (g.shW - (upper ? 26 : 16)), sy = g.shY + (upper ? 34 : 22);
  const sway = Math.sin(t * 1.3 + side) * 3;
  const { elbow, wrist } = ik(sx, sy, target[0] + sway, target[1], g.armU, g.armF, side);
  const T = g.armT * (upper ? 0.88 : 1);
  ctx.fillStyle = upper ? shade(skin, -0.14) : vgrad(ctx, sx - 30, sx + 30, skin, 0.08);
  limb(ctx, sx, sy, T, elbow.x, elbow.y, T * 0.82);
  limb(ctx, elbow.x, elbow.y, T * 0.8, wrist.x, wrist.y, T * 0.62);
  if (d.jewelry?.armbands !== false) {
    const u = 0.32, bx = sx + (elbow.x - sx) * u, by = sy + (elbow.y - sy) * u;
    const a = Math.atan2(elbow.y - sy, elbow.x - sx);
    ctx.save(); ctx.translate(bx, by); ctx.rotate(a);
    ctx.fillStyle = goldFill(ctx, 0, -T, 0, T, gold); ctx.fillRect(-7, -T - 2, 14, (T + 2) * 2);
    ctx.fillStyle = '#c8283c'; ctx.beginPath(); ctx.arc(0, side * -T * 0.2, 4, 0, TAU); ctx.fill();
    ctx.restore();
  }
  const fa = Math.atan2(wrist.y - elbow.y, wrist.x - elbow.x);
  // bracelet
  ctx.save(); ctx.translate(wrist.x - Math.cos(fa) * 10, wrist.y - Math.sin(fa) * 10); ctx.rotate(fa);
  ctx.fillStyle = goldFill(ctx, 0, -T, 0, T, gold); ctx.fillRect(-5, -T * 0.7, 10, T * 1.4);
  ctx.restore();
  // item in hand (drawn before the hand so the fingers wrap it)
  const hx = wrist.x + Math.cos(fa) * g.hand * 0.7, hy = wrist.y + Math.sin(fa) * g.hand * 0.7;
  if (item && item !== 'none') {
    ctx.save(); ctx.translate(hx, hy);
    const scale = g.H / 900;
    const lean = item === 'gada' ? side * 0.28 : item === 'axe' ? side * 0.18 : item === 'flute' || item === 'veena' ? 0 : item === 'bow' ? (st.pose === 'bow_draw' ? 0 : side * 0.06) : 0;
    ctx.rotate(lean);
    if (side < 0 && (item === 'bow' || item === 'flute')) ctx.scale(-1, 1);
    drawItem(ctx, item, scale, t, gold);
    ctx.restore();
  }
  // hand
  ctx.fillStyle = shade(skin, upper ? -0.1 : 0.02);
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(fa);
  ctx.beginPath(); ctx.ellipse(0, 0, g.hand * 1.12, g.hand * 0.86, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-g.hand * 0.2, side * g.hand * 0.7, g.hand * 0.42, g.hand * 0.28, 0.6, 0, TAU); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- heads
function extraHeads(ctx: Ctx, g: G, d: CharDesign, st: PuppetState, heads: number, t: number) {
  const order: { x: number; y: number; s: number }[] = [];
  for (let i = 1; i < heads; i++) {
    const side = i % 2 ? 1 : -1, rank = Math.ceil(i / 2);
    order.push({ x: side * g.faceW * 1.28 * rank * (1 - rank * 0.03), y: rank * 6 + rank * rank * 2, s: 1 - rank * 0.06 });
  }
  order.sort((a, b) => Math.abs(b.x) - Math.abs(a.x));
  for (const o of order) {
    ctx.save();
    ctx.translate(o.x, g.headY + o.y); ctx.scale(o.s, o.s); ctx.translate(0, -g.headY);
    head(ctx, g, d, { ...st, talk: 0 }, t + o.x * 0.01, 0.82);
    ctx.restore();
  }
}

function head(ctx: Ctx, g: G, d: CharDesign, st: PuppetState, t: number, light: number) {
  const kind = d.head ?? 'human';
  const skinBase = d.skin;
  const skin = light < 1 ? shade(skinBase, -0.18) : skinBase;
  const y = g.headY, w = g.faceW, h = g.faceH;
  const blink = st.blink || st.expr === 'closed';
  const expr = st.expr;

  if (kind === 'elephant') return elephantHead(ctx, g, d, skin, st, t, blink, light);
  if (kind === 'lion') return lionHead(ctx, g, d, skin, st, t, blink, light);
  if (kind === 'bird') return birdHead(ctx, g, d, skin, st, t, blink, light);

  const bear = kind === 'bear';
  const vanara = kind === 'vanara' || bear;
  const fur = light < 1 ? shade(d.fur ?? skinBase, -0.18) : d.fur ?? skinBase;
  // ears
  if (vanara) {
    for (const s of [-1, 1]) {
      if (bear) { ctx.fillStyle = fur; ctx.beginPath(); ctx.arc(s * w * 0.82, y - h * 0.86, 26, 0, TAU); ctx.fill(); ctx.fillStyle = shade(d.muzzle ?? '#c9b49a', -0.2); ctx.beginPath(); ctx.arc(s * w * 0.82, y - h * 0.86, 13, 0, TAU); ctx.fill(); continue; }
      ctx.fillStyle = fur; ctx.beginPath(); ctx.arc(s * w * 1.18, y - 4, 24, 0, TAU); ctx.fill();
      ctx.fillStyle = shade(d.muzzle ?? '#f2dab4', -0.1); ctx.beginPath(); ctx.arc(s * w * 1.2, y - 4, 13, 0, TAU); ctx.fill();
    }
  } else {
    ctx.fillStyle = shade(skin, -0.12);
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * (w + 3), y + 6, 10, 18, s * 0.15, 0, TAU); ctx.fill(); }
  }
  // face
  if (vanara) {
    ctx.fillStyle = vgrad(ctx, -w * 1.2, w * 1.2, fur, 0.1);
    ctx.beginPath(); ctx.ellipse(0, y, w * 1.12, h * 1.02, 0, 0, TAU); ctx.fill();
    const mz = light < 1 ? shade(d.muzzle ?? '#f2dab4', -0.15) : d.muzzle ?? '#f2dab4';
    ctx.fillStyle = mz;
    if (bear) { ctx.beginPath(); ctx.ellipse(0, y + h * 0.45, w * 0.55, h * 0.42, 0, 0, TAU); ctx.fill(); }
    else {
    // eye mask (heart shape) + muzzle
    ctx.beginPath();
    ctx.moveTo(0, y - h * 0.42);
    ctx.bezierCurveTo(w * 0.35, y - h * 0.62, w * 0.98, y - h * 0.45, w * 0.86, y + h * 0.05);
    ctx.bezierCurveTo(w * 0.95, y + h * 0.55, w * 0.5, y + h * 0.96, 0, y + h * 0.96);
    ctx.bezierCurveTo(-w * 0.5, y + h * 0.96, -w * 0.95, y + h * 0.55, -w * 0.86, y + h * 0.05);
    ctx.bezierCurveTo(-w * 0.98, y - h * 0.45, -w * 0.35, y - h * 0.62, 0, y - h * 0.42);
    ctx.fill();
    ctx.fillStyle = shade(mz, -0.06); ctx.beginPath(); ctx.ellipse(0, y + h * 0.5, w * 0.62, h * 0.42, 0, 0, TAU); ctx.fill();
    }
    // brow ridge
    ctx.strokeStyle = shade(fur, -0.25); ctx.lineWidth = 6;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * w * 0.38, y - h * 0.04, w * 0.34, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
  } else {
    ctx.fillStyle = (() => { const gg = ctx.createRadialGradient(-w * 0.3, y - h * 0.3, 4, 0, y, h * 1.2); gg.addColorStop(0, shade(skin, 0.1)); gg.addColorStop(0.7, skin); gg.addColorStop(1, shade(skin, -0.15)); return gg; })();
    ctx.beginPath();
    ctx.moveTo(0, y - h);
    ctx.bezierCurveTo(w * 0.8, y - h, w * 1.02, y - h * 0.55, w, y - h * 0.05);
    ctx.bezierCurveTo(w * 0.98, y + h * 0.45, w * 0.62, y + h * 0.86, 0, y + h);
    ctx.bezierCurveTo(-w * 0.62, y + h * 0.86, -w * 0.98, y + h * 0.45, -w, y - h * 0.05);
    ctx.bezierCurveTo(-w * 1.02, y - h * 0.55, -w * 0.8, y - h, 0, y - h);
    ctx.fill();
  }
  const f = d.face ?? {};
  // beard (under the mouth)
  if (f.beard && f.beard !== 'none') {
    ctx.fillStyle = f.beardColor ?? d.hair?.color ?? '#1a1410';
    ctx.beginPath();
    const len = f.beard === 'long' ? h * 2.3 : f.beard === 'pointed' ? h * 1.5 : h * 1.15;
    ctx.moveTo(-w * 0.96, y + h * 0.05);
    ctx.bezierCurveTo(-w * 0.95, y + h * 0.7, -w * (f.beard === 'pointed' ? 0.3 : 0.7), y + len * 0.85, 0, y + len);
    ctx.bezierCurveTo(w * (f.beard === 'pointed' ? 0.3 : 0.7), y + len * 0.85, w * 0.95, y + h * 0.7, w * 0.96, y + h * 0.05);
    ctx.bezierCurveTo(w * 0.6, y + h * 0.5, w * 0.4, y + h * 0.4, 0, y + h * 0.42);
    ctx.bezierCurveTo(-w * 0.4, y + h * 0.4, -w * 0.6, y + h * 0.5, -w * 0.96, y + h * 0.05);
    ctx.fill();
  }
  // hair cap (hairline), when the crown doesn't cover it
  const crown = d.crown?.type ?? 'none';
  if (!vanara) hairCap(ctx, g, d, crown);
  // eyes
  const eyeY = y - h * 0.02, ex = w * 0.38;
  const eyes = f.eyes ?? 'almond';
  const fierce = expr === 'angry' || expr === 'fierce' || eyes === 'fierce';
  for (const s of [-1, 1]) eye(ctx, s * ex, eyeY, s as -1 | 1, vanara ? 'round' : eyes, blink, fierce, expr, light);
  // brows
  const browC = vanara ? shade(fur, -0.45) : f.beardColor && (d.build === 'old') ? f.beardColor : shade(d.hair?.color ?? '#17120e', 0.05);
  ctx.strokeStyle = browC; ctx.lineCap = 'round';
  ctx.lineWidth = f.brows === 'bold' || fierce ? 6 : 4;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    const by = eyeY - h * 0.25;
    if (fierce) { ctx.moveTo(s * ex * 0.3, by + 6); ctx.quadraticCurveTo(s * ex, by - 4, s * ex * 1.7, by - 8); }
    else if (expr === 'sad') { ctx.moveTo(s * ex * 0.3, by - 6); ctx.quadraticCurveTo(s * ex, by - 4, s * ex * 1.6, by + 4); }
    else if (expr === 'surprised') { ctx.moveTo(s * ex * 0.35, by - 4); ctx.quadraticCurveTo(s * ex, by - 16, s * ex * 1.6, by - 6); }
    else { ctx.moveTo(s * ex * 0.35, by); ctx.quadraticCurveTo(s * ex, by - 9, s * ex * 1.6, by - 2); }
    ctx.stroke();
  }
  // nose
  ctx.strokeStyle = rgba(shade(vanara ? d.muzzle ?? '#f2dab4' : skin, -0.45), 0.6); ctx.lineWidth = 3;
  if (vanara) {
    ctx.fillStyle = shade(fur, -0.55); ctx.beginPath(); ctx.ellipse(0, y + h * 0.3, w * 0.2, h * 0.1, 0, 0, TAU); ctx.fill();
  } else {
    ctx.beginPath(); ctx.moveTo(-2, eyeY + 4); ctx.quadraticCurveTo(-6, y + h * 0.3, -8, y + h * 0.34); ctx.quadraticCurveTo(0, y + h * 0.4, 8, y + h * 0.34); ctx.stroke();
  }
  // mustache
  if (f.mustache && f.mustache !== 'none') {
    ctx.fillStyle = f.beardColor ?? d.hair?.color ?? '#1a1410';
    const my = y + h * 0.47, mw = f.mustache === 'thin' ? w * 0.42 : w * 0.56;
    ctx.beginPath();
    ctx.moveTo(0, my - 6);
    ctx.quadraticCurveTo(mw * 0.6, my - 10, mw, my + (f.mustache === 'curled' ? -2 : 6));
    if (f.mustache === 'curled') ctx.quadraticCurveTo(mw * 1.35, my - 18, mw * 1.15, my - 26);
    ctx.quadraticCurveTo(mw * 0.6, my + (f.mustache === 'thin' ? 0 : 6), 0, my + 2);
    ctx.quadraticCurveTo(-mw * 0.6, my + (f.mustache === 'thin' ? 0 : 6), -mw, my + (f.mustache === 'curled' ? -2 : 6));
    if (f.mustache === 'curled') { ctx.lineTo(-mw * 1.15, my - 26); ctx.quadraticCurveTo(-mw * 1.35, my - 18, -mw, my - 2); }
    ctx.quadraticCurveTo(-mw * 0.6, my - 10, 0, my - 6);
    ctx.fill();
  }
  // mouth
  mouth(ctx, 0, y + h * (vanara ? 0.62 : 0.6), w, expr, st.talk ?? 0, !!f.fangs || expr === 'fierce' && (d.face?.fangs ?? false), vanara);
  // tilak + third eye
  const ty = y - h * 0.56;
  if (f.tilak === 'vaishnava') {
    ctx.strokeStyle = '#f6efe0'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-9, ty - 26); ctx.quadraticCurveTo(-7, ty + 16, 0, ty + 22); ctx.quadraticCurveTo(7, ty + 16, 9, ty - 26); ctx.stroke();
    ctx.strokeStyle = '#d42a2a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, ty - 22); ctx.lineTo(0, ty + 14); ctx.stroke();
  } else if (f.tilak === 'shaiva') {
    ctx.strokeStyle = 'rgba(246,239,224,0.9)'; ctx.lineWidth = 3.5;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-w * 0.5, ty - 14 + i * 9); ctx.quadraticCurveTo(0, ty - 18 + i * 9, w * 0.5, ty - 14 + i * 9); ctx.stroke(); }
    if (!f.thirdEye) { ctx.fillStyle = '#d42a2a'; ctx.beginPath(); ctx.arc(0, ty - 5, 5, 0, TAU); ctx.fill(); }
  } else if (f.tilak === 'dot' || f.tilak === 'bindi') {
    ctx.fillStyle = '#d42a2a'; ctx.beginPath(); ctx.arc(0, f.tilak === 'bindi' ? eyeY - h * 0.3 : ty + 6, f.tilak === 'bindi' ? 5 : 6, 0, TAU); ctx.fill();
  }
  if (f.thirdEye) {
    ctx.fillStyle = '#f6efe0'; ctx.beginPath(); ctx.ellipse(0, ty + 4, 5, 11, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c8283c'; ctx.beginPath(); ctx.ellipse(0, ty + 4, 2.5, 6, 0, 0, TAU); ctx.fill();
  }
  // earrings
  if (d.jewelry?.earrings !== false && !vanara) {
    for (const s of [-1, 1]) {
      ctx.fillStyle = goldFill(ctx, s * w - 10, y + 20, s * w + 10, y + 50, d.jewelry?.gold ?? GOLD);
      ctx.beginPath(); ctx.arc(s * (w + 4), y + 34, 9, 0, TAU); ctx.fill();
      ctx.fillStyle = '#c8283c'; ctx.beginPath(); ctx.arc(s * (w + 4), y + 34, 3.5, 0, TAU); ctx.fill();
    }
  }
  crownOf(ctx, g, d, crown, t, light, vanara);
}

export function eye(ctx: Ctx, x: number, y: number, s: -1 | 1, kind: string, closed: boolean, fierce: boolean, expr: Expr, light: number) {
  const ew = kind === 'round' ? 15 : kind === 'wise' ? 15 : 18, eh = kind === 'round' ? 13 : fierce ? 7 : kind === 'calm' ? 8 : 9;
  ctx.save(); ctx.translate(x, y);
  if (fierce) ctx.rotate(s * -0.12);
  if (closed) {
    ctx.strokeStyle = '#2a1a14'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(-ew, 0); ctx.quadraticCurveTo(0, 7, ew, 0); ctx.stroke();
    ctx.restore(); return;
  }
  const open = expr === 'surprised' ? 1.35 : 1;
  ctx.fillStyle = light < 1 ? '#d8cfc2' : '#fbf5ea';
  ctx.beginPath();
  if (kind === 'round') ctx.ellipse(0, 0, ew, eh * open, 0, 0, TAU);
  else { ctx.moveTo(-ew, 2); ctx.quadraticCurveTo(0, -eh * 1.6 * open, ew, 0); ctx.quadraticCurveTo(0, eh * 1.15 * open, -ew, 2); }
  ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = '#3a2214'; ctx.beginPath(); ctx.arc(s * 1, 0, eh * (kind === 'round' ? 0.75 : 1.0), 0, TAU); ctx.fill();
  ctx.fillStyle = '#0d0806'; ctx.beginPath(); ctx.arc(s * 1, 0, eh * 0.45, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(s * 1 - 3, -3, 2.4, 0, TAU); ctx.fill();
  if (kind === 'calm') { ctx.fillStyle = 'rgba(60,35,25,0.55)'; ctx.fillRect(-ew, -eh * 2, ew * 2, eh * 1.5); }
  ctx.restore();
  ctx.strokeStyle = '#1e120c'; ctx.lineWidth = 3.2;
  ctx.beginPath();
  if (kind === 'round') ctx.arc(0, 0, ew, Math.PI * 1.1, Math.PI * 1.9);
  else { ctx.moveTo(-ew - 1, 2); ctx.quadraticCurveTo(0, -eh * 1.6 * open, ew + 3, -1); ctx.lineTo(ew + 7, -4); }
  ctx.stroke();
  if (kind === 'wise') { ctx.strokeStyle = 'rgba(60,35,25,0.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-ew, 8); ctx.quadraticCurveTo(0, 14, ew, 8); ctx.stroke(); }
  ctx.restore();
}

function mouth(ctx: Ctx, x: number, y: number, w: number, expr: Expr, talk: number, fangs: boolean, wide: boolean) {
  const mw = wide ? w * 0.42 : w * 0.3;
  ctx.save(); ctx.translate(x, y);
  ctx.strokeStyle = '#5a2a22'; ctx.fillStyle = '#5a1f1c'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  const open = Math.max(talk, expr === 'surprised' ? 0.8 : expr === 'fierce' ? 0.55 : 0);
  if (open > 0.05) {
    ctx.beginPath(); ctx.ellipse(0, 2, mw * (expr === 'surprised' ? 0.5 : 0.85), 3 + open * 9, 0, 0, TAU); ctx.fill();
    if (expr === 'fierce') { ctx.fillStyle = '#f6efe0'; ctx.fillRect(-mw * 0.7, -2, mw * 1.4, 4); }
  } else if (expr === 'smile' || expr === 'calm') {
    ctx.beginPath(); ctx.moveTo(-mw, -2); ctx.quadraticCurveTo(0, expr === 'smile' ? 10 : 6, mw, -2); ctx.stroke();
  } else if (expr === 'angry' || expr === 'sad') {
    ctx.beginPath(); ctx.moveTo(-mw, 4); ctx.quadraticCurveTo(0, -4, mw, 4); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(-mw, 0); ctx.quadraticCurveTo(0, 4, mw, 0); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(190,80,80,0.35)'; ctx.beginPath(); ctx.ellipse(0, 7, mw * 0.55, 3.5, 0, 0, TAU); ctx.fill();
  if (fangs) {
    ctx.fillStyle = '#f8f2e4';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * mw * 0.55, 0); ctx.lineTo(s * mw * 0.85, 0); ctx.lineTo(s * mw * 0.7, 13); ctx.closePath(); ctx.fill(); }
  }
  ctx.restore();
}

export function hairCap(ctx: Ctx, g: G, d: CharDesign, crown: string) {
  const st = d.hair?.style ?? 'long', c = d.hair?.color ?? '#17120e';
  const y = g.headY, w = g.faceW, h = g.faceH;
  if (st === 'bald') return;
  if (st === 'tuft') {
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, y - h + 2); ctx.quadraticCurveTo(-14, y - h - 34, 10, y - h - 48); ctx.quadraticCurveTo(2, y - h - 20, 8, y - h + 2); ctx.fill();
    return;
  }
  if (crown === 'turban' || crown === 'helmet') return;
  // the cap covers the WHOLE skull (its top reaches past the head outline at y - h, and its sides past the back of the
  // head in a three-quarter turn), so no bald strip shows between the hairline and a bun, braid or crown (owner, Dec 10)
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.moveTo(-w * 1.1, y - h * 0.02);
  ctx.bezierCurveTo(-w * 1.16, y - h * 1.42, w * 1.16, y - h * 1.42, w * 1.1, y - h * 0.02);
  ctx.bezierCurveTo(w * 0.96, y - h * 0.5, w * 0.5, y - h * 0.62, 0, y - h * 0.66);
  ctx.bezierCurveTo(-w * 0.5, y - h * 0.62, -w * 0.96, y - h * 0.5, -w * 1.1, y - h * 0.02);
  ctx.fill();
  if (st === 'braid') {
    ctx.fillStyle = c;
    for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.ellipse(w * 0.95 + i * 2, y + h * 0.6 + i * 34, 14, 20, 0.2, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#f2f0e6'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(w * 1.2, y - h * 0.4 + i * 10, 5, 0, TAU); ctx.fill(); }
  }
  if (st === 'jata' && crown !== 'jata_moon') {
    // piled matted locks on top
    ctx.beginPath(); ctx.ellipse(0, y - h * 1.1, w * 0.7, h * 0.55, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = shade(c, 0.2); ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(0, y - h * 1.1, w * (0.25 + i * 0.12), Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
  }
}

export function crownOf(ctx: Ctx, g: G, d: CharDesign, type: string, t: number, light: number, vanara: boolean) {
  if (type === 'none') return;
  const y0 = g.headY - g.faceH * (vanara ? 0.86 : 0.7), w = g.faceW * (vanara ? 1.08 : 1.02);
  const c = light < 1 ? shade(d.crown?.color ?? GOLD, -0.15) : d.crown?.color ?? GOLD;
  const gem = d.crown?.gem ?? '#c8283c';
  ctx.save();
  const band = (bw: number, bh: number) => {
    ctx.fillStyle = goldFill(ctx, -bw, y0 - bh, bw, y0 + bh, c);
    ctx.beginPath(); ctx.moveTo(-bw, y0 + 4); ctx.quadraticCurveTo(0, y0 - 10, bw, y0 + 4); ctx.lineTo(bw, y0 - bh); ctx.quadraticCurveTo(0, y0 - bh - 14, -bw, y0 - bh); ctx.closePath(); ctx.fill();
    ctx.fillStyle = gem; ctx.beginPath(); ctx.arc(0, y0 - bh / 2 - 4, 6, 0, TAU); ctx.fill();
    ctx.fillStyle = shade(c, -0.35); for (let i = -3; i <= 3; i++) if (i) { ctx.beginPath(); ctx.arc(i * bw * 0.27, y0 - bh / 2 - 3 + Math.abs(i) * 1.5, 3, 0, TAU); ctx.fill(); }
  };
  if (type === 'tall' || type === 'mukut' || type === 'peacock') {
    const H = type === 'tall' ? 168 : type === 'mukut' ? 104 : 74;
    band(w * 1.06, 18);
    // side flares
    for (const s of [-1, 1]) {
      ctx.fillStyle = goldFill(ctx, s * w, y0 - 40, s * w * 1.6, y0, c);
      ctx.beginPath(); ctx.moveTo(s * w * 1.02, y0 - 2); ctx.quadraticCurveTo(s * w * 1.55, y0 - 4, s * w * 1.5, y0 - 46); ctx.quadraticCurveTo(s * w * 1.3, y0 - 22, s * w * 0.9, y0 - 18); ctx.closePath(); ctx.fill();
    }
    // tiers
    const tiers = type === 'tall' ? 4 : type === 'mukut' ? 3 : 2;
    let bw = w * 0.92, y = y0 - 18;
    for (let i = 0; i < tiers; i++) {
      const th = (H - 40) / tiers, nw = bw * (type === 'tall' ? 0.8 : 0.74);
      ctx.fillStyle = goldFill(ctx, -bw, y - th, bw, y, shade(c, -0.03 * i));
      ctx.beginPath(); ctx.moveTo(-bw, y); ctx.lineTo(-nw, y - th); ctx.lineTo(nw, y - th); ctx.lineTo(bw, y); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = shade(c, -0.4); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-bw, y); ctx.lineTo(bw, y); ctx.stroke();
      // petals on each tier
      ctx.fillStyle = shade(c, 0.35);
      for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(k * nw * 0.38, y - th + 2); ctx.lineTo(k * nw * 0.38 - 6, y - 6); ctx.lineTo(k * nw * 0.38 + 6, y - 6); ctx.closePath(); ctx.fill(); }
      if (i === 0) { ctx.fillStyle = gem; ctx.beginPath(); ctx.ellipse(0, y - th / 2, 8, 11, 0, 0, TAU); ctx.fill(); }
      bw = nw; y -= th;
    }
    // finial
    ctx.fillStyle = goldFill(ctx, -bw, y - 40, bw, y, c);
    ctx.beginPath(); ctx.moveTo(-bw, y); ctx.quadraticCurveTo(-bw * 0.4, y - 16, 0, y - 44); ctx.quadraticCurveTo(bw * 0.4, y - 16, bw, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade(c, 0.5); ctx.beginPath(); ctx.arc(0, y - 46, 6, 0, TAU); ctx.fill();
    if (type === 'peacock') {
      ctx.save(); ctx.translate(w * 0.5, y0 - 50); ctx.rotate(0.25 + Math.sin(t * 1.2) * 0.04);
      ctx.strokeStyle = '#2f7a5a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 30); ctx.lineTo(0, -120); ctx.stroke();
      ctx.fillStyle = '#2f8a6a'; ctx.beginPath(); ctx.ellipse(0, -110, 30, 54, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e8b84a'; ctx.beginPath(); ctx.ellipse(0, -112, 20, 32, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#2a5ab8'; ctx.beginPath(); ctx.ellipse(0, -114, 13, 20, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#10204a'; ctx.beginPath(); ctx.ellipse(0, -116, 6, 9, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
  } else if (type === 'wide') {
    // a sunburst of points (Lanka royals)
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + ((i - (n - 1) / 2) / (n - 1)) * 2.0;
      const r1 = w * 0.85, r2 = w * (i % 2 ? 1.6 : 1.95);
      const cx = Math.cos(a), cy = Math.sin(a);
      ctx.fillStyle = goldFill(ctx, cx * r1, y0 + cy * r1, cx * r2, y0 + cy * r2, i % 2 ? shade(c, -0.1) : c);
      ctx.beginPath(); ctx.moveTo(Math.cos(a - 0.14) * r1, y0 + 6 + Math.sin(a - 0.14) * r1); ctx.lineTo(cx * r2, y0 + 6 + cy * r2); ctx.lineTo(Math.cos(a + 0.14) * r1, y0 + 6 + Math.sin(a + 0.14) * r1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = gem; ctx.beginPath(); ctx.arc(cx * r1 * 1.1, y0 + 6 + cy * r1 * 1.1, 4, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = goldFill(ctx, -w, y0 - 60, w, y0, c);
    ctx.beginPath(); ctx.ellipse(0, y0 - 18, w * 0.9, 42, 0, Math.PI, 0); ctx.fill();
    band(w * 1.05, 22);
  } else if (type === 'spiky') {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(-w * 1.15, y0 + 10);
    for (let i = 0; i <= 12; i++) {
      const u = i / 12, x = -w * 1.15 + u * w * 2.3;
      const peak = (i % 2 ? 1 : 0.55) * (70 + Math.sin(u * Math.PI) * 50);
      ctx.lineTo(x + (i % 2 ? 0 : 6), y0 - 10 - peak * (i % 2 ? 1 : 0.5));
    }
    ctx.lineTo(w * 1.15, y0 + 10); ctx.closePath(); ctx.fill();
    band(w * 1.04, 14);
  } else if (type === 'tiara') {
    ctx.fillStyle = goldFill(ctx, -w, y0 - 30, w, y0, c);
    ctx.beginPath(); ctx.moveTo(-w * 0.95, y0 + 8); ctx.quadraticCurveTo(0, y0 - 8, w * 0.95, y0 + 8); ctx.lineTo(w * 0.8, y0 - 6); ctx.lineTo(w * 0.3, y0 - 20); ctx.lineTo(0, y0 - 46); ctx.lineTo(-w * 0.3, y0 - 20); ctx.lineTo(-w * 0.8, y0 - 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = gem; ctx.beginPath(); ctx.arc(0, y0 - 22, 6, 0, TAU); ctx.fill();
    // maang tikka
    ctx.strokeStyle = c; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, y0 - 6); ctx.lineTo(0, y0 + 26); ctx.stroke();
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, y0 + 30, 7, 0, TAU); ctx.fill(); ctx.fillStyle = gem; ctx.beginPath(); ctx.arc(0, y0 + 30, 3, 0, TAU); ctx.fill();
  } else if (type === 'band') {
    band(w * 1.05, 14);
  } else if (type === 'helmet') {
    ctx.fillStyle = goldFill(ctx, -w, y0 - 90, w, y0, c);
    ctx.beginPath(); ctx.moveTo(-w * 1.12, y0 + 14); ctx.bezierCurveTo(-w * 1.2, y0 - 110, w * 1.2, y0 - 110, w * 1.12, y0 + 14); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = shade(c, -0.4); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, y0 + 10); ctx.lineTo(0, y0 - 80); ctx.stroke();
    ctx.fillStyle = '#c8283c'; ctx.beginPath(); ctx.moveTo(0, y0 - 80); ctx.quadraticCurveTo(-40, y0 - 140 + Math.sin(t * 2) * 4, -70, y0 - 110); ctx.quadraticCurveTo(-30, y0 - 100, 0, y0 - 70); ctx.fill();
    band(w * 1.1, 12);
  } else if (type === 'turban') {
    ctx.fillStyle = vgrad(ctx, -w, w, c, 0.12);
    ctx.beginPath(); ctx.moveTo(-w * 1.12, y0 + 12); ctx.bezierCurveTo(-w * 1.3, y0 - 96, w * 1.3, y0 - 96, w * 1.12, y0 + 12); ctx.quadraticCurveTo(0, y0 - 6, -w * 1.12, y0 + 12); ctx.fill();
    ctx.strokeStyle = rgba(shade(c, -0.4), 0.6); ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-w * 1.05, y0 - 6 - i * 18); ctx.quadraticCurveTo(0, y0 - 40 - i * 14, w * 1.05, y0 - 10 - i * 20); ctx.stroke(); }
    ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(0, y0 - 30, 9, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f2efe6'; ctx.beginPath(); ctx.moveTo(4, y0 - 36); ctx.quadraticCurveTo(30, y0 - 90, 14, y0 - 120); ctx.quadraticCurveTo(10, y0 - 80, -2, y0 - 38); ctx.fill();
  } else if (type === 'jata_moon') {
    const hc = d.hair?.color ?? '#1d1a24';
    ctx.fillStyle = hc;
    ctx.beginPath(); ctx.moveTo(-w * 0.9, y0 + 14); ctx.bezierCurveTo(-w * 1.1, y0 - 60, -w * 0.7, y0 - 150, 0, y0 - 160); ctx.bezierCurveTo(w * 0.7, y0 - 150, w * 1.1, y0 - 60, w * 0.9, y0 + 14); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = shade(hc, 0.25); ctx.lineWidth = 3.5;
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-w * 0.8 + i * 4, y0 - 10 - i * 26); ctx.quadraticCurveTo(0, y0 - 30 - i * 26, w * 0.8 - i * 4, y0 - 10 - i * 26); ctx.stroke(); }
    ctx.fillStyle = '#7a3e22'; for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.arc(i * w * 0.26, y0 - 4 + Math.abs(i) * 2, 6, 0, TAU); ctx.fill(); }
    // crescent moon
    ctx.save(); ctx.translate(-w * 0.55, y0 - 96);
    ctx.fillStyle = '#f6f2e2'; ctx.beginPath(); ctx.arc(0, 0, 26, 0, TAU); ctx.fill();
    ctx.fillStyle = hc; ctx.beginPath(); ctx.arc(10, -8, 23, 0, TAU); ctx.fill();
    ctx.restore();
    // Ganga's spring
    ctx.strokeStyle = 'rgba(190,225,255,0.75)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(w * 0.1, y0 - 158); ctx.quadraticCurveTo(w * 0.3, y0 - 210 + Math.sin(t * 3) * 4, w * 0.55, y0 - 176); ctx.stroke();
  }
  ctx.restore();
}

export function elephantHead(ctx: Ctx, g: G, d: CharDesign, skin: string, st: PuppetState, t: number, blink: boolean, light: number) {
  const y = g.headY - 14, w = g.faceW * 1.38;
  const flap = Math.sin(t * 1.6) * 0.06;
  for (const s of [-1, 1]) {
    ctx.save(); ctx.translate(s * w * 0.8, y - 6); ctx.rotate(s * flap); ctx.scale(s, 1);
    ctx.fillStyle = shade(skin, -0.08);
    ctx.beginPath(); ctx.moveTo(0, -60); ctx.bezierCurveTo(130, -110, 170, 40, 60, 110); ctx.bezierCurveTo(30, 90, 10, 40, 0, 40); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(230,140,140,0.45)'; ctx.beginPath(); ctx.moveTo(10, -36); ctx.bezierCurveTo(110, -80, 140, 30, 60, 84); ctx.bezierCurveTo(36, 70, 18, 30, 10, 26); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = (() => { const gg = ctx.createRadialGradient(-w * 0.3, y - w * 0.4, 6, 0, y, w * 1.3); gg.addColorStop(0, shade(skin, 0.12)); gg.addColorStop(1, shade(skin, -0.12)); return gg; })();
  ctx.beginPath(); ctx.ellipse(0, y - 6, w * 0.95, w * 1.0, 0, 0, TAU); ctx.fill();
  // trunk
  const sw = Math.sin(t * 1.2) * 6;
  ctx.fillStyle = shade(skin, 0.06); ctx.strokeStyle = shade(skin, -0.35); ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-26, y + 20); ctx.bezierCurveTo(-30, y + 110, 10 + sw, y + 150, 46 + sw, y + 176);
  ctx.quadraticCurveTo(66 + sw, y + 186, 66 + sw, y + 166); ctx.quadraticCurveTo(50 + sw, y + 150, 30 + sw, y + 124);
  ctx.bezierCurveTo(14, y + 90, 26, y + 60, 26, y + 20); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = rgba(shade(skin, -0.5), 0.35); ctx.lineWidth = 2.5;
  for (let i = 0; i < 6; i++) { const yy = y + 50 + i * 16; ctx.beginPath(); ctx.moveTo(-22 + i * 2, yy); ctx.quadraticCurveTo(0 + i * 3, yy + 5, 22 + i * 3, yy); ctx.stroke(); }
  // tusks: left whole, right broken (he broke it to write the Mahabharata)
  ctx.fillStyle = '#f6efe0';
  ctx.beginPath(); ctx.moveTo(-30, y + 40); ctx.quadraticCurveTo(-56, y + 80, -40, y + 100); ctx.quadraticCurveTo(-36, y + 70, -18, y + 48); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(30, y + 40); ctx.lineTo(42, y + 60); ctx.lineTo(24, y + 54); ctx.closePath(); ctx.fill();
  for (const s of [-1, 1]) eye(ctx, s * w * 0.38, y - 2, s as -1 | 1, 'almond', blink, false, st.expr, light);
  ctx.fillStyle = '#d42a2a'; ctx.strokeStyle = 'rgba(246,239,224,0.9)'; ctx.lineWidth = 3.5;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-w * 0.45, y - w * 0.52 + i * 9); ctx.quadraticCurveTo(0, y - w * 0.56 + i * 9, w * 0.45, y - w * 0.52 + i * 9); ctx.stroke(); }
  ctx.beginPath(); ctx.arc(0, y - w * 0.43, 5, 0, TAU); ctx.fill();
  crownOf(ctx, { ...g, headY: y - w * 0.2, faceW: w * 0.85 }, d, d.crown?.type ?? 'none', t, light, false);
}

export function lionHead(ctx: Ctx, g: G, d: CharDesign, skin: string, st: PuppetState, t: number, blink: boolean, light: number) {
  const y = g.headY, w = g.faceW * 1.1;
  const mane = d.fur ?? shade(skin, -0.25);
  ctx.fillStyle = mane;
  ctx.beginPath();
  for (let i = 0; i <= 28; i++) { const a = (i / 28) * TAU; const r = w * (i % 2 ? 1.55 : 1.9) * (1 + Math.sin(t * 2 + i) * 0.015); ctx.lineTo(Math.cos(a) * r, y + 10 + Math.sin(a) * r * 1.05); }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(mane, 0.15); ctx.beginPath(); ctx.arc(0, y + 10, w * 1.35, 0, TAU); ctx.fill();
  ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(0, y + 6, w * 1.0, w * 1.1, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = shade(skin, 0.3); ctx.beginPath(); ctx.ellipse(0, y + w * 0.62, w * 0.6, w * 0.45, 0, 0, TAU); ctx.fill();
  for (const s of [-1, 1]) eye(ctx, s * w * 0.4, y - 4, s as -1 | 1, 'almond', blink, true, 'fierce', light);
  ctx.strokeStyle = shade(mane, -0.4); ctx.lineWidth = 6;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * w * 0.12, y - w * 0.28); ctx.lineTo(s * w * 0.65, y - w * 0.4); ctx.stroke(); }
  ctx.fillStyle = '#3a2214'; ctx.beginPath(); ctx.moveTo(-w * 0.2, y + w * 0.28); ctx.lineTo(w * 0.2, y + w * 0.28); ctx.lineTo(0, y + w * 0.46); ctx.closePath(); ctx.fill();
  mouth(ctx, 0, y + w * 0.74, w, 'fierce', Math.max(0.6, st.talk ?? 0), true, true);
  if (d.face?.tilak === 'vaishnava') { ctx.strokeStyle = '#f6efe0'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-9, y - w * 0.95); ctx.quadraticCurveTo(-7, y - w * 0.55, 0, y - w * 0.5); ctx.quadraticCurveTo(7, y - w * 0.55, 9, y - w * 0.95); ctx.stroke(); ctx.strokeStyle = '#d42a2a'; ctx.beginPath(); ctx.moveTo(0, y - w * 0.92); ctx.lineTo(0, y - w * 0.58); ctx.stroke(); }
  crownOf(ctx, { ...g, headY: y - w * 0.3, faceW: w * 0.9 }, d, d.crown?.type ?? 'none', t, light, false);
}

export function birdHead(ctx: Ctx, g: G, d: CharDesign, skin: string, st: PuppetState, t: number, blink: boolean, light: number) {
  const y = g.headY, w = g.faceW;
  const feather = d.fur ?? shade(skin, -0.2);
  ctx.fillStyle = feather; ctx.beginPath(); ctx.ellipse(0, y, w * 1.05, w * 1.15, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = shade(feather, 0.25); ctx.beginPath(); ctx.ellipse(0, y + w * 0.35, w * 0.7, w * 0.6, 0, 0, TAU); ctx.fill();
  for (const s of [-1, 1]) eye(ctx, s * w * 0.42, y - w * 0.15, s as -1 | 1, 'round', blink, st.expr === 'fierce' || st.expr === 'angry', st.expr, light);
  ctx.fillStyle = '#f0b43a';
  ctx.beginPath(); ctx.moveTo(-w * 0.28, y + w * 0.05); ctx.quadraticCurveTo(0, y - w * 0.12, w * 0.28, y + w * 0.05); ctx.quadraticCurveTo(w * 0.22, y + w * 0.6, 0, y + w * 0.82); ctx.quadraticCurveTo(-w * 0.04, y + w * 0.6, -w * 0.28, y + w * 0.05); ctx.fill();
  ctx.strokeStyle = shade('#f0b43a', -0.4); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, y + w * 0.1); ctx.lineTo(0, y + w * 0.78); ctx.stroke();
  crownOf(ctx, g, d, d.crown?.type ?? 'none', t, light, false);
}

/** Head-and-shoulders anchor (for close-ups): world offset of the face centre at scale 1. */
export function faceAnchor(d: CharDesign) {
  const g = geom(d.build ?? 'regular');
  return { y: g.headY * (d.height ?? 1), height: g.H * (d.height ?? 1), width: g.shW * 2.4 * (d.height ?? 1) };
}
export const bodyHeight = (d: CharDesign) => geom(d.build ?? 'regular').H * (d.height ?? 1);
export const mix_ = mix; // re-export for scene code
