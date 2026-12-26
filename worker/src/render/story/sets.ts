import type { SKRSContext2D } from '@napi-rs/canvas';
import { mix, rgba, shade } from './color.js';
import { flame, glowCircle, goldFill } from './items.js';
import type { Pal, Scene } from './scenes.js';
import { DIST, H, W, type Cam } from './stage.js';
import { drawLibProp, LIB, type SceneDef, type SceneObj } from './library.js';
import { FONT, hasDeva } from './textfont.js';

/**
 * Detailed sets for Guru Tales (owner, Dec 9: "make the backgrounds a lot more detailed and representative of the
 * scene"). Every set is built from real objects placed on the ground in perspective (pillar rows that recede,
 * bands of trees, huts, chariots, waves), tinted by distance into the air colour, and most of them move: lamps
 * swing, flags wave, smoke rises, fire flickers, water rolls, leaves and petals fall.
 * World units: a regular adult is ~900 tall, ground y = 0, z = depth from the front of the stage.
 */
type Ctx = SKRSContext2D;
const TAU = Math.PI * 2;
const INK = '#24151c';
export const setView = { base: 1 };
/** Shore geography for this frame: which side the water is on (-1 left, 1 right, 0 behind/none). Set by the engine. */
export const setOpts = { waterSide: 0, inWater: false };

const rnd = (i: number, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7 + 0.5) * 43758.5453; return x - Math.floor(x); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Stand an object on the ground at (x, z): returns its scale, or 0 if it is behind the camera / off screen. */
function put(ctx: Ctx, cam: Cam, x: number, z: number, halfW = 1500, y = 0) {
  if (z - (cam.z ?? 0) + DIST < 700) return 0;
  const s = cam.F / (z - (cam.z ?? 0) + DIST), b = setView.base;
  const sx = W / 2 + (x - cam.x) * s, sy = cam.horizon + (cam.hc + y) * s;
  if (sx + halfW * s < -50 || sx - halfW * s > W + 50) return 0;
  ctx.setTransform(s * b, 0, 0, s * b, sx * b, sy * b);
  return s;
}
const screenT = (ctx: Ctx) => ctx.setTransform(setView.base, 0, 0, setView.base, 0, 0);
const groundY = (cam: Cam, z: number) => cam.horizon + cam.hc * cam.F / (z - (cam.z ?? 0) + DIST);
/** Colour faded into the air with distance (aerial perspective). */
const air = (p: Pal, c: string, z: number) => mix(c, mix(p.fog, p.skyBot, 0.5), Math.max(0, Math.min(0.6, (z - 300) / 6500)));
const inkW = (z: number) => Math.max(2.5, 5 + z / 600);

// ------------------------------------------------------------------ nature
function tree(ctx: Ctx, p: Pal, z: number, kind: number, h: number, t: number, seed: number, leaf: string) {
  const trunk = air(p, shade(mix(p.near, '#5a3a22', 0.5), -0.1), z), c0 = air(p, leaf, z), cHi = air(p, shade(leaf, 0.18), z), cLo = air(p, shade(leaf, -0.22), z);
  const sway = Math.sin(t * 0.9 + seed) * 0.012;
  ctx.save(); ctx.rotate(sway);
  ctx.lineJoin = 'round'; ctx.strokeStyle = air(p, INK, z); ctx.lineWidth = inkW(z);
  const k = kind % 4;
  // trunk with a taper and roots
  ctx.fillStyle = trunk;
  const tw = h * (k === 3 ? 0.035 : 0.05);
  ctx.beginPath(); ctx.moveTo(-tw * 1.8, 0); ctx.quadraticCurveTo(-tw, -h * 0.2, -tw * 0.8, -h * 0.62); ctx.lineTo(tw * 0.8, -h * 0.62); ctx.quadraticCurveTo(tw, -h * 0.2, tw * 1.8, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (z < 2500) { ctx.strokeStyle = air(p, shade(trunk, -0.35), z); ctx.lineWidth = 3; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-tw * 0.4 + i * tw * 0.25, -h * 0.05); ctx.quadraticCurveTo(-tw * 0.6 + i * tw * 0.3, -h * 0.3, -tw * 0.3 + i * tw * 0.2, -h * 0.55); ctx.stroke(); } ctx.strokeStyle = air(p, INK, z); ctx.lineWidth = inkW(z); }
  if (k === 0 || k === 1) { // broad canopy (banyan / mango): lobes in three tones
    const R = h * (k === 0 ? 0.36 : 0.28), cy = -h * 0.72;
    const lobes = 9;
    const pts: [number, number, number][] = [];
    for (let i = 0; i < lobes; i++) { const a = Math.PI + (i / (lobes - 1)) * Math.PI; pts.push([Math.cos(a) * R * (0.9 + rnd(seed, i) * 0.3), cy + Math.sin(a) * R * 0.7 * (0.85 + rnd(seed, i + 9) * 0.3), R * (0.42 + rnd(seed, i + 3) * 0.18)]); }
    pts.push([0, cy + R * 0.15, R * 0.6], [-R * 0.5, cy + R * 0.2, R * 0.45], [R * 0.5, cy + R * 0.2, R * 0.45]);
    ctx.fillStyle = cLo; for (const [x, y, r] of pts) { ctx.beginPath(); ctx.arc(x, y + r * 0.15, r, 0, TAU); ctx.fill(); }
    ctx.save(); for (const [x, y, r] of pts) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); } ctx.restore();
    ctx.fillStyle = c0; for (const [x, y, r] of pts) { ctx.beginPath(); ctx.arc(x, y, r * 0.96, 0, TAU); ctx.fill(); }
    ctx.fillStyle = cHi; for (const [x, y, r] of pts.slice(0, lobes)) { ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.3, r * 0.5, 0, TAU); ctx.fill(); }
    if (k === 0 && z < 3000) { ctx.strokeStyle = air(p, shade(trunk, 0.05), z); ctx.lineWidth = 6; for (let i = 0; i < 6; i++) { const x = (rnd(seed, i + 20) - 0.5) * R * 1.6; ctx.beginPath(); ctx.moveTo(x, cy + R * 0.3); ctx.quadraticCurveTo(x + Math.sin(t + i) * 6, -h * 0.25, x, 0); ctx.stroke(); } }
  } else if (k === 2) { // tall sal / pine: stacked tiers
    for (let i = 0; i < 4; i++) {
      const y = -h * (0.42 + i * 0.16), w = h * (0.26 - i * 0.05);
      ctx.fillStyle = i % 2 ? c0 : cLo;
      ctx.beginPath(); ctx.moveTo(-w, y); ctx.quadraticCurveTo(0, y + h * 0.04, w, y); ctx.lineTo(0, y - h * 0.24); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = cHi; ctx.beginPath(); ctx.moveTo(-w * 0.5, y - h * 0.02); ctx.lineTo(0, y - h * 0.2); ctx.lineTo(-w * 0.1, y - h * 0.02); ctx.closePath(); ctx.fill();
    }
  } else { // palm
    ctx.restore(); ctx.save(); ctx.rotate(sway * 2);
    ctx.strokeStyle = trunk; ctx.lineWidth = h * 0.05; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(h * 0.1, -h * 0.5, h * 0.05, -h * 0.95); ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + (i - 3.5) * 0.42 + Math.sin(t * 1.4 + i + seed) * 0.05;
      ctx.fillStyle = i % 2 ? c0 : cLo; ctx.strokeStyle = air(p, INK, z); ctx.lineWidth = inkW(z) * 0.7;
      ctx.beginPath(); ctx.moveTo(h * 0.05, -h * 0.95); ctx.quadraticCurveTo(h * 0.05 + Math.cos(a) * h * 0.25, -h * 0.95 + Math.sin(a) * h * 0.12 - h * 0.08, h * 0.05 + Math.cos(a) * h * 0.42, -h * 0.95 + Math.sin(a) * h * 0.1 + h * 0.12);
      ctx.quadraticCurveTo(h * 0.05 + Math.cos(a) * h * 0.22, -h * 0.95 + Math.sin(a) * h * 0.06, h * 0.05, -h * 0.95); ctx.fill(); ctx.stroke();
    }
  }
  ctx.restore();
}
/** The tree prop: the same inked, shaded tree the forests are made of. */
export const propTree = (ctx: Ctx, p: Pal, t: number) => tree(ctx, p, 300, 0, 1500, t, 5, mix(p.near, '#5a8a38', 0.65));
function bush(ctx: Ctx, p: Pal, z: number, w: number, leaf: string, seed: number, flowers?: string) {
  ctx.strokeStyle = air(p, INK, z); ctx.lineWidth = inkW(z) * 0.8;
  const c = air(p, leaf, z);
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * w * 0.3, r = w * (0.22 + rnd(seed, i) * 0.12), y = -r * 0.8 - (i % 2) * r * 0.4;
    ctx.fillStyle = i % 2 ? c : air(p, shade(leaf, -0.15), z);
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); if (pass) ctx.fill(); else ctx.stroke();
  }
  if (flowers) { ctx.fillStyle = air(p, flowers, z); for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.arc((rnd(seed, i + 5) - 0.5) * w * 1.4, -rnd(seed, i + 7) * w * 0.5 - 10, 12, 0, TAU); ctx.fill(); } }
}
function rock(ctx: Ctx, p: Pal, z: number, w: number, seed: number, c = p.mid) {
  const col = air(p, shade(mix(c, '#6a6058', 0.4), 0.05), z);
  ctx.fillStyle = col; ctx.strokeStyle = air(p, INK, z); ctx.lineWidth = inkW(z);
  ctx.beginPath(); ctx.moveTo(-w, 0);
  for (let i = 0; i <= 6; i++) { const a = Math.PI - (i / 6) * Math.PI; ctx.lineTo(Math.cos(a) * w * (0.8 + rnd(seed, i) * 0.3), -Math.sin(a) * w * (0.45 + rnd(seed, i + 3) * 0.3)); }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = air(p, shade(col, 0.15), z); ctx.beginPath(); ctx.moveTo(-w * 0.5, -w * 0.3); ctx.lineTo(-w * 0.1, -w * 0.55); ctx.lineTo(w * 0.1, -w * 0.3); ctx.closePath(); ctx.fill();
}
function tufts(ctx: Ctx, cam: Cam, p: Pal, t: number, color: string, n = 90, seed = 3, zMax = 3000) {
  for (let i = 0; i < n; i++) {
    const z = -900 + rnd(i, seed) ** 1.6 * zMax, x = (rnd(i, seed + 1) - 0.5) * (3000 + z * 1.6);
    const s = put(ctx, cam, x, z, 100); if (!s) continue;
    const c = air(p, shade(color, (rnd(i, 4) - 0.5) * 0.3), z), sw = Math.sin(t * 1.6 + i) * 8;
    ctx.strokeStyle = c; ctx.lineWidth = 7; ctx.lineCap = 'round';
    for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(k * 10, 0); ctx.quadraticCurveTo(k * 14 + sw * 0.5, -30, k * 20 + sw, -60 - Math.abs(k) * -8); ctx.stroke(); }
  }
}
function stones(ctx: Ctx, cam: Cam, p: Pal, color: string, n = 40, seed = 9) {
  for (let i = 0; i < n; i++) {
    const z = -800 + rnd(i, seed) ** 1.5 * 3200, x = (rnd(i, seed + 2) - 0.5) * (3200 + z * 1.6);
    const s = put(ctx, cam, x, z, 80); if (!s) continue;
    ctx.fillStyle = air(p, shade(color, (rnd(i, 5) - 0.6) * 0.3), z);
    ctx.beginPath(); ctx.ellipse(0, -6, 26 + rnd(i, 6) * 30, 10 + rnd(i, 7) * 8, 0, 0, TAU); ctx.fill();
  }
}
/** A path or carpet running straight back from the camera to the horizon. */
function runner(ctx: Ctx, cam: Cam, color: string, border: string | null, half: number, z0 = -1600, z1 = 6000) {
  screenT(ctx);
  const at = (x: number, z: number) => { const s = cam.F / (z - (cam.z ?? 0) + DIST); return [W / 2 + (x - cam.x) * s, cam.horizon + cam.hc * s] as const; };
  const [a1, ay1] = at(-half, z1), [b1] = at(half, z1), [a0, ay0] = at(-half, z0), [b0] = at(half, z0);
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(a1, ay1); ctx.lineTo(b1, ay1); ctx.lineTo(b0, ay0); ctx.lineTo(a0, ay0); ctx.closePath(); ctx.fill();
  if (border) { ctx.strokeStyle = border; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(a1, ay1); ctx.lineTo(a0, ay0); ctx.moveTo(b1, ay1); ctx.lineTo(b0, ay0); ctx.stroke(); }
}
function sunShafts(ctx: Ctx, p: Pal, t: number, x: number, a: number) {
  screenT(ctx); ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    const x0 = x + (i - 2.5) * 120 + Math.sin(t * 0.3 + i) * 20, w = 50 + rnd(i, 1) * 70;
    const g = ctx.createLinearGradient(x0, 0, x0 - 500, H); g.addColorStop(0, rgba(p.light, 0.22 * a)); g.addColorStop(1, rgba(p.light, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0, -50); ctx.lineTo(x0 + w, -50); ctx.lineTo(x0 + w - 700, H); ctx.lineTo(x0 - 700, H); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
function birds(ctx: Ctx, cam: Cam, p: Pal, t: number, n = 7) {
  screenT(ctx);
  ctx.strokeStyle = rgba(shade(p.far, -0.4), 0.8); ctx.lineWidth = 3;
  for (let i = 0; i < n; i++) {
    const x = ((t * (40 + i * 6) + i * 140) % (W + 300)) - 150 - (cam.x * 0.05), y = 260 + i * 34 + Math.sin(t * 1.5 + i) * 18 + (cam.horizon - 900) * 0.15;
    const f = Math.sin(t * 9 + i * 2) * 8;
    ctx.beginPath(); ctx.moveTo(x - 16, y - f); ctx.quadraticCurveTo(x - 6, y - 6, x, y); ctx.quadraticCurveTo(x + 6, y - 6, x + 16, y - f); ctx.stroke();
  }
}
function smoke(ctx: Ctx, p: Pal, z: number, t: number, seed: number, dark = false, h = 2400) {
  for (let i = 0; i < 9; i++) {
    const u = ((t * 0.12 + i / 9 + rnd(seed, i) * 0.1) % 1);
    const x = Math.sin(u * 5 + seed) * 120 * u + u * 260, y = -u * h, r = 90 + u * 380;
    ctx.fillStyle = rgba(air(p, dark ? '#2a2420' : mix(p.fog, '#ffffff', 0.3), z), (1 - u) * (dark ? 0.35 : 0.22));
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
}
function fire(ctx: Ctx, t: number, w: number, seed: number) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  glowCircle(ctx, 0, -w * 0.6, w * 2.4, '#ff7a2a', 0.45);
  for (let i = 0; i < 7; i++) { ctx.save(); ctx.translate((i - 3) * w * 0.22, 0); flame(ctx, 0, 0, (0.9 + 0.6 * Math.abs(Math.sin(t * 5 + i + seed))) * w / 60, t * 1.3 + i); ctx.restore(); }
  ctx.restore();
}
function flag(ctx: Ctx, p: Pal, z: number, h: number, c: string, t: number, seed: number, emblem?: string) {
  ctx.strokeStyle = air(p, '#5a3a20', z); ctx.lineWidth = 12; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -h); ctx.stroke();
  const col = air(p, c, z);
  ctx.fillStyle = col; ctx.strokeStyle = air(p, INK, z); ctx.lineWidth = inkW(z) * 0.7;
  ctx.beginPath(); ctx.moveTo(0, -h);
  for (let i = 1; i <= 8; i++) ctx.lineTo(i * 38, -h + Math.sin(t * 4 - i * 0.6 + seed) * (6 + i * 2.5) + i * 4);
  for (let i = 8; i >= 0; i--) ctx.lineTo(i * 38, -h + 150 + Math.sin(t * 4 - i * 0.6 + seed) * (6 + i * 2.5) - i * 2);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  if (emblem) { ctx.fillStyle = air(p, emblem, z); ctx.beginPath(); ctx.arc(150, -h + 80 + Math.sin(t * 4 - 2.4 + seed) * 12, 30, 0, TAU); ctx.fill(); }
}

// ------------------------------------------------------------------ architecture
function pillar(ctx: Ctx, p: Pal, z: number, h: number, w: number, stone: string, gold: string) {
  const c = air(p, stone, z), gd = air(p, gold, z);
  ctx.strokeStyle = air(p, INK, z); ctx.lineWidth = inkW(z);
  ctx.fillStyle = (() => { const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0); g.addColorStop(0, shade(c, -0.25)); g.addColorStop(0.35, shade(c, 0.12)); g.addColorStop(1, shade(c, -0.35)); return g; })();
  ctx.fillRect(-w / 2, -h, w, h); ctx.strokeRect(-w / 2, -h, w, h);
  // base and capital
  ctx.fillStyle = gd;
  for (const [y, hh, ww] of [[-90, 90, 1.5], [-130, 40, 1.3], [-h, 70, 1.6], [-h + 70, 34, 1.3]] as const) { ctx.fillRect(-w * ww / 2, y, w * ww, hh); ctx.strokeRect(-w * ww / 2, y, w * ww, hh); }
  // carved bands and fluting
  if (z < 3500) {
    ctx.strokeStyle = air(p, shade(stone, -0.4), z); ctx.lineWidth = 3;
    for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(k * w * 0.25, -150); ctx.lineTo(k * w * 0.25, -h + 120); ctx.stroke(); }
    ctx.fillStyle = gd; for (const f of [0.35, 0.62]) { ctx.fillRect(-w * 0.55, -h * f - 18, w * 1.1, 36); }
  }
}
function hangingLamp(ctx: Ctx, p: Pal, z: number, top: number, len: number, t: number, seed: number) {
  const a = Math.sin(t * 1.2 + seed) * 0.08;
  ctx.save(); ctx.translate(0, top); ctx.rotate(a);
  ctx.strokeStyle = air(p, '#8a6a3a', z); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, len); ctx.stroke();
  ctx.translate(0, len);
  ctx.fillStyle = goldFill(ctx, -50, 0, 50, 0, air(p, p.accent, z)); ctx.strokeStyle = air(p, INK, z); ctx.lineWidth = inkW(z) * 0.7;
  ctx.beginPath(); ctx.moveTo(-60, 0); ctx.quadraticCurveTo(0, 60, 60, 0); ctx.lineTo(40, -14); ctx.lineTo(-40, -14); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; glowCircle(ctx, 0, -30, 260, p.light, 0.35); ctx.restore();
  flame(ctx, 0, -14, 1.1, t * 1.2 + seed);
  ctx.restore();
}
function garland(ctx: Ctx, p: Pal, z: number, w: number, t: number, seed: number) {
  const sag = 120 + Math.sin(t * 1.1 + seed) * 10;
  for (let i = 0; i <= 14; i++) {
    const u = i / 14, x = (u - 0.5) * w, y = 4 * sag * u * (1 - u);
    ctx.fillStyle = air(p, i % 3 ? '#f08a1a' : '#f6d23a', z); ctx.beginPath(); ctx.arc(x, y, 18, 0, TAU); ctx.fill();
  }
}
function archWall(ctx: Ctx, cam: Cam, p: Pal, z: number, t: number, windows: boolean) {
  const s = put(ctx, cam, 0, z, 5000); if (!s) return;
  const wall = air(p, mix(p.mid, p.accent, 0.12), z);
  ctx.fillStyle = wall; ctx.fillRect(-5200, -3400, 10400, 3400);
  ctx.strokeStyle = air(p, INK, z); ctx.lineWidth = inkW(z);
  for (let i = -6; i <= 6; i++) {
    const x = i * 760;
    if (windows) {
      const g = ctx.createLinearGradient(0, -1900, 0, -300); g.addColorStop(0, p.skyTop); g.addColorStop(1, mix(p.skyBot, p.light, 0.3));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x - 210, -300); ctx.lineTo(x - 210, -1400); ctx.quadraticCurveTo(x - 210, -1750, x, -1850); ctx.quadraticCurveTo(x + 210, -1750, x + 210, -1400); ctx.lineTo(x + 210, -300); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = air(p, p.accent, z); ctx.lineWidth = 16; ctx.stroke(); ctx.strokeStyle = air(p, INK, z); ctx.lineWidth = inkW(z);
      // lattice (jali)
      ctx.strokeStyle = rgba(air(p, shade(p.mid, -0.3), z), 0.6); ctx.lineWidth = 4;
      for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(x + k * 70, -300); ctx.lineTo(x + k * 70, -1500); ctx.stroke(); }
      for (let k = 0; k < 8; k++) { ctx.beginPath(); ctx.moveTo(x - 210, -420 - k * 140); ctx.lineTo(x + 210, -420 - k * 140); ctx.stroke(); }
      ctx.strokeStyle = air(p, INK, z); ctx.lineWidth = inkW(z);
    }
    garland(ctx, p, z, 540, t, i);
  }
  // frieze bands
  ctx.fillStyle = goldFill(ctx, 0, -2200, 0, -2080, air(p, p.accent, z)); ctx.fillRect(-5200, -2200, 10400, 110);
  ctx.fillStyle = air(p, shade(p.mid, -0.25), z); for (let i = -40; i <= 40; i++) { ctx.beginPath(); ctx.arc(i * 130, -2145, 26, 0, TAU); ctx.fill(); }
  ctx.fillStyle = air(p, shade(wall, -0.2), z); ctx.fillRect(-5200, -260, 10400, 260);
}
function hut(ctx: Ctx, p: Pal, z: number, t: number, seed: number) {
  const mud = air(p, mix('#b08a5a', p.mid, 0.35), z), thatch = air(p, mix('#c9a45a', p.mid, 0.25), z);
  ctx.strokeStyle = air(p, INK, z); ctx.lineWidth = inkW(z);
  ctx.fillStyle = mud; ctx.fillRect(-300, -360, 600, 360); ctx.strokeRect(-300, -360, 600, 360);
  ctx.fillStyle = air(p, shade(p.near, -0.3), z); ctx.beginPath(); ctx.moveTo(-80, 0); ctx.lineTo(-80, -220); ctx.quadraticCurveTo(0, -280, 80, -220); ctx.lineTo(80, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = thatch; ctx.beginPath(); ctx.moveTo(-400, -330); ctx.quadraticCurveTo(-200, -560, 0, -760); ctx.quadraticCurveTo(200, -560, 400, -330); ctx.quadraticCurveTo(0, -300, -400, -330); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (z < 4000) { ctx.strokeStyle = air(p, shade(thatch, -0.3), z); ctx.lineWidth = 3; for (let i = 0; i < 16; i++) { const x = -360 + i * 48; ctx.beginPath(); ctx.moveTo(x, -335); ctx.lineTo(x * 0.25, -700); ctx.stroke(); } }
  // white rangoli dots at the door
  if (z < 2500) { ctx.fillStyle = air(p, '#efe6d0', z); for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(-110 + i * 27, 20, 7, 0, TAU); ctx.fill(); } }
  ctx.save(); ctx.translate(180, -680); smoke(ctx, p, z, t, seed, false, 1200); ctx.restore();
}
function shikhara(ctx: Ctx, p: Pal, z: number, s: number, t: number) {
  const c = air(p, mix('#c98a5a', p.mid, 0.3), z), gd = air(p, p.accent, z);
  ctx.save(); ctx.scale(s, s);
  ctx.strokeStyle = air(p, INK, z); ctx.lineWidth = inkW(z) / s;
  ctx.fillStyle = c; ctx.fillRect(-520, -700, 1040, 700); ctx.strokeRect(-520, -700, 1040, 700);
  ctx.fillStyle = air(p, shade(p.near, -0.35), z); ctx.beginPath(); ctx.moveTo(-160, 0); ctx.lineTo(-160, -420); ctx.quadraticCurveTo(0, -560, 160, -420); ctx.lineTo(160, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; glowCircle(ctx, 0, -200, 300, p.light, 0.4); ctx.restore();
  // the curved tower in tiers
  for (let i = 0; i < 7; i++) {
    const y = -700 - i * 230, w = 470 - i * 58;
    ctx.fillStyle = i % 2 ? c : shade(c, -0.08);
    ctx.beginPath(); ctx.moveTo(-w, y); ctx.quadraticCurveTo(-w * 0.98, y - 140, -w * 0.88, y - 230); ctx.lineTo(w * 0.88, y - 230); ctx.quadraticCurveTo(w * 0.98, y - 140, w, y); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = gd; ctx.fillRect(-w, y - 20, w * 2, 20);
  }
  ctx.fillStyle = gd; ctx.beginPath(); ctx.ellipse(0, -2380, 150, 70, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-50, -2440); ctx.quadraticCurveTo(0, -2620, 50, -2440); ctx.fill(); ctx.stroke();
  ctx.translate(0, -2600); flag(ctx, p, z, 380, '#e8781e', t, 3);
  ctx.restore();
}
function goldTower(ctx: Ctx, p: Pal, z: number, h: number, w: number, t: number, lit: boolean) {
  const c = air(p, mix(p.accent, '#d89a2a', 0.4), z);
  ctx.strokeStyle = air(p, shade(c, -0.5), z); ctx.lineWidth = inkW(z) * 0.6;
  const tiers = 6;
  for (let i = 0; i < tiers; i++) {
    const y = -i * h / tiers, ww = w * (1 - i * 0.12);
    ctx.fillStyle = goldFill(ctx, -ww, 0, ww, 0, i % 2 ? c : shade(c, -0.1));
    ctx.fillRect(-ww, y - h / tiers, ww * 2, h / tiers); ctx.strokeRect(-ww, y - h / tiers, ww * 2, h / tiers);
    if (lit) { ctx.fillStyle = air(p, '#ffd070', z); for (let k = -2; k <= 2; k++) if (rnd(i * 5 + k, 2) > 0.3) ctx.fillRect(k * ww * 0.35 - 12, y - h / tiers * 0.7, 24, h / tiers * 0.4); }
  }
  ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-w * 0.3, -h); ctx.quadraticCurveTo(0, -h - w * 0.9, w * 0.3, -h); ctx.closePath(); ctx.fill(); ctx.stroke();
  void t;
}
function chariot(ctx: Ctx, p: Pal, z: number, t: number, seed: number, bannerC: string) {
  const wood = air(p, '#6a4424', z), gd = air(p, p.accent, z);
  ctx.strokeStyle = air(p, INK, z); ctx.lineWidth = inkW(z);
  ctx.fillStyle = wood; ctx.fillRect(-260, -420, 520, 200); ctx.strokeRect(-260, -420, 520, 200);
  ctx.fillStyle = gd; ctx.fillRect(-270, -440, 540, 30);
  for (const x of [-160, 160]) {
    ctx.save(); ctx.translate(x, -170); ctx.rotate(t * 0.0 + seed);
    ctx.fillStyle = air(p, shade(wood, -0.2), z); ctx.beginPath(); ctx.arc(0, 0, 170, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = air(p, shade(wood, 0.25), z); ctx.lineWidth = 10; for (let k = 0; k < 8; k++) { const a = k * TAU / 8; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 150, Math.sin(a) * 150); ctx.stroke(); }
    ctx.restore(); ctx.strokeStyle = air(p, INK, z); ctx.lineWidth = inkW(z);
  }
  ctx.fillStyle = air(p, mix(bannerC, '#ffffff', 0.15), z);
  ctx.beginPath(); ctx.moveTo(-220, -440); ctx.lineTo(-180, -760); ctx.quadraticCurveTo(0, -880, 180, -760); ctx.lineTo(220, -440); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.save(); ctx.translate(0, -860); flag(ctx, p, z, 420, bannerC, t, seed); ctx.restore();
}
function arrowsInGround(ctx: Ctx, cam: Cam, p: Pal, n: number, seed: number) {
  for (let i = 0; i < n; i++) {
    const z = 100 + rnd(i, seed) * 2600, x = (rnd(i, seed + 1) - 0.5) * (3600 + z);
    if (Math.abs(x) < 350 && z < 1600) continue;
    if (!put(ctx, cam, x, z, 120)) continue;
    const a = (rnd(i, seed + 2) - 0.5) * 0.9;
    ctx.save(); ctx.rotate(a);
    ctx.strokeStyle = air(p, '#5a3a20', z); ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -170); ctx.stroke();
    ctx.fillStyle = air(p, '#e8e0d0', z); ctx.beginPath(); ctx.moveTo(0, -150); ctx.lineTo(-16, -200); ctx.lineTo(0, -185); ctx.lineTo(16, -200); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

// ------------------------------------------------------------------ water, mountains, clouds
/** An orange or red sky mixed into the water turns it the colour of mud: there the water keeps its own blue. */
const redSky = (p: Pal) => { const n = parseInt(p.skyBot.slice(1), 16); return (n >> 16) > 1.6 * ((n >> 8) & 255); };
function sea(ctx: Ctx, cam: Cam, p: Pal, t: number, zNear: number, river = false) {
  screenT(ctx);
  zNear = Math.max(zNear, (cam.z ?? 0) - DIST + 200);
  const yh = cam.horizon, yn = Math.min(H + 10, groundY(cam, zNear));
  if (yn <= yh) return;
  const deep = mix(river ? '#2a6a7a' : '#1f4a7a', p.skyBot, setOpts.inWater ? 0.16 : redSky(p) ? 0.08 : 0.28), shallow = mix(deep, p.light, 0.25);
  const g = ctx.createLinearGradient(0, yh, 0, yn); g.addColorStop(0, mix(p.skyBot, deep, 0.4)); g.addColorStop(1, shade(deep, -0.15));
  ctx.fillStyle = g; ctx.fillRect(0, yh, W, yn - yh);
  // wave lines in perspective, rolling toward us
  ctx.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    const zz = zNear + ((rnd(i, 1) * 9000 - t * 220 * (river ? 0.4 : 1)) % 9000 + 9000) % 9000;
    const s = cam.F / (zz - (cam.z ?? 0) + DIST), y = yh + cam.hc * s; if (y < yh || y > yn) continue;
    const x = W / 2 + ((rnd(i, 2) - 0.5) * 9000 + (river ? t * 300 : 0) % 1200 - cam.x) * s;
    ctx.strokeStyle = rgba(shallow, 0.5); ctx.lineWidth = Math.max(1.5, 7 * s);
    ctx.beginPath(); ctx.moveTo(x - 260 * s, y); ctx.quadraticCurveTo(x, y - 18 * s, x + 260 * s, y); ctx.stroke();
  }
  // light path on the water from the sun / moon
  if (p.sun !== 'none') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 26; i++) { const y = yh + (yn - yh) * (i / 26) ** 1.6, w = 30 + i * 9; ctx.fillStyle = rgba(p.light, 0.16 * (1 - i / 30)); ctx.fillRect(W * 0.5 - cam.x * 0.02 + Math.sin(t * 2 + i) * 18 - w / 2, y, w, 4 + i * 0.5); } ctx.restore(); }
}
/** The sea on one SIDE of the screen: a shoreline runs from the camera to the horizon, water beyond it, land on the other side. */
function seaSide(ctx: Ctx, cam: Cam, p: Pal, t: number, side: number, river = false) {
  screenT(ctx);
  const edge = side * 650, pts: [number, number][] = [];
  const cz = cam.z ?? 0;
  for (let z = Math.max(-1500, cz - DIST + 200); z <= 16000 + cz; z += z - cz < 2000 ? 250 : 1000) {
    const sc = cam.F / (z - cz + DIST), wob = Math.sin(z * 0.002 + t * 0.6) * 60;
    pts.push([W / 2 + (edge + wob * side - cam.x) * sc, cam.horizon + cam.hc * sc]);
  }
  pts.push([pts[pts.length - 1][0], cam.horizon]);
  const far = pts[pts.length - 1];
  ctx.save();
  ctx.beginPath(); ctx.moveTo(pts[0][0], Math.max(H + 10, pts[0][1]));
  for (const [x, y] of pts) ctx.lineTo(x, y);
  ctx.lineTo(side > 0 ? W + 10 : -10, far[1]); ctx.lineTo(side > 0 ? W + 10 : -10, H + 10); ctx.closePath();
  ctx.clip();
  sea(ctx, cam, p, t, -1500, river);
  ctx.restore();
  // foam along the shoreline, rolling in and out
  ctx.save(); screenT(ctx);
  for (let k = 0; k < 2; k++) {
    ctx.strokeStyle = rgba('#f6f2e8', (river ? 0.36 : 0.7) - k * (river ? 0.16 : 0.3)); ctx.lineWidth = 8 - k * 3;
    ctx.beginPath(); pts.forEach(([x, y], i) => { const sc = Math.max(0.05, (y - cam.horizon) / Math.max(1, cam.hc)); const dx = side * (18 + k * 26 + Math.sin(t * 1.4 + i * 0.7) * 14) * sc; if (i) ctx.lineTo(x + dx, y); else ctx.moveTo(x + dx, y); }); ctx.stroke();
  }
  ctx.restore();
}
function shore(ctx: Ctx, cam: Cam, p: Pal, t: number, z: number) {
  screenT(ctx);
  const surge = Math.sin(t * 0.9) * 60;
  const y = groundY(cam, z + surge);
  if (y > H || y < 0) return;
  ctx.fillStyle = rgba('#f4f0e6', 0.75); ctx.beginPath(); ctx.moveTo(0, y);
  for (let x = 0; x <= W; x += 40) ctx.lineTo(x, y + Math.sin(x * 0.02 + t * 2) * 6);
  for (let x = W; x >= 0; x -= 40) ctx.lineTo(x, y + 14 + Math.sin(x * 0.03 + t * 2.4) * 8);
  ctx.closePath(); ctx.fill();
}
function peak(ctx: Ctx, p: Pal, z: number, w: number, h: number, snow: boolean, seed: number) {
  const c = air(p, mix(p.far, '#5a5a6a', 0.3), z);
  ctx.fillStyle = c; ctx.strokeStyle = air(p, INK, z); ctx.lineWidth = inkW(z);
  ctx.beginPath(); ctx.moveTo(-w, 0);
  const pts: [number, number][] = [[-w * 0.6, -h * 0.45], [-w * 0.25, -h * 0.8], [0, -h], [w * 0.2, -h * 0.82], [w * 0.55, -h * 0.5], [w, 0]];
  for (const [x, y] of pts) ctx.lineTo(x + (rnd(seed, x) - 0.5) * w * 0.08, y);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = air(p, shade(c, -0.18), z); ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(w * 0.2, -h * 0.82); ctx.lineTo(w * 0.55, -h * 0.5); ctx.lineTo(w, 0); ctx.lineTo(w * 0.1, 0); ctx.closePath(); ctx.fill();
  if (snow) { ctx.fillStyle = air(p, '#f2f4fa', z); ctx.beginPath(); ctx.moveTo(-w * 0.25, -h * 0.8); ctx.lineTo(0, -h); ctx.lineTo(w * 0.2, -h * 0.82); ctx.lineTo(w * 0.32, -h * 0.66); ctx.lineTo(w * 0.12, -h * 0.72); ctx.lineTo(-w * 0.04, -h * 0.62); ctx.lineTo(-w * 0.15, -h * 0.7); ctx.closePath(); ctx.fill(); }
}
function cloudBank(ctx: Ctx, p: Pal, z: number, w: number, t: number, seed: number, bright = false) {
  const c = air(p, bright ? '#ffffff' : mix(p.light, p.skyBot, 0.35), z), lo = air(p, bright ? mix('#ffffff', p.accent, 0.25) : shade(p.skyBot, -0.15), z);
  const dx = Math.sin(t * 0.15 + seed) * 40;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 9; i++) {
    const x = (i - 4) * w * 0.13 + dx, r = w * (0.08 + rnd(seed, i) * 0.07), y = -r * 0.7 - Math.sin((i / 8) * Math.PI) * w * 0.06;
    ctx.fillStyle = pass ? c : lo; ctx.beginPath(); ctx.arc(x, y + (pass ? 0 : r * 0.25), r, 0, TAU); ctx.fill();
  }
}

// ------------------------------------------------------------------ the sets
export function drawSet(ctx: Ctx, scene: Scene, p: Pal, cam: Cam, t: number, mood: string) {
  ctx.save();
  const night = mood === 'night';
  switch (scene) {
    case 'palace': case 'throne': {
      archWall(ctx, cam, p, 3000, t, true);
      if (put(ctx, cam, 0, 3000, 5000)) { ctx.globalCompositeOperation = 'lighter'; for (let i = -3; i <= 3; i++) { const g = ctx.createLinearGradient(i * 760, -1600, i * 760 - 300, 0); g.addColorStop(0, rgba(p.light, 0.18)); g.addColorStop(1, rgba(p.light, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(i * 760 - 200, -1500); ctx.lineTo(i * 760 + 200, -1500); ctx.lineTo(i * 760 - 100, 0); ctx.lineTo(i * 760 - 900, 0); ctx.closePath(); ctx.fill(); } ctx.globalCompositeOperation = 'source-over'; }
      runner(ctx, cam, mix('#8a1f2a', p.ground, 0.25), p.accent, 360, -1800, 3000);
      if (scene === 'throne' && put(ctx, cam, 0, 2600, 900)) {
        ctx.strokeStyle = INK; ctx.lineWidth = 6;
        for (let k = 0; k < 3; k++) { ctx.fillStyle = air(p, shade(mix(p.mid, p.accent, 0.3), -k * 0.08), 2600); ctx.fillRect(-700 + k * 80, -k * 70 - 70, 1400 - k * 160, 70); ctx.strokeRect(-700 + k * 80, -k * 70 - 70, 1400 - k * 160, 70); }
        ctx.translate(0, -210);
        ctx.fillStyle = goldFill(ctx, -300, -900, 300, 0, p.accent);
        ctx.beginPath(); ctx.moveTo(-240, 0); ctx.lineTo(-240, -600); ctx.quadraticCurveTo(-240, -880, 0, -930); ctx.quadraticCurveTo(240, -880, 240, -600); ctx.lineTo(240, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#8a1f2a'; ctx.beginPath(); ctx.moveTo(-170, -280); ctx.lineTo(-170, -600); ctx.quadraticCurveTo(-170, -800, 0, -840); ctx.quadraticCurveTo(170, -800, 170, -600); ctx.lineTo(170, -280); ctx.closePath(); ctx.fill();
        ctx.fillStyle = goldFill(ctx, -320, -360, 320, -250, p.accent); ctx.fillRect(-320, -340, 640, 90); ctx.strokeRect(-320, -340, 640, 90);
        // royal umbrella (chhatra)
        ctx.fillStyle = air(p, '#f2e6c8', 2600); ctx.beginPath(); ctx.moveTo(-330, -1080); ctx.quadraticCurveTo(0, -1320, 330, -1080); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = p.accent; for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.arc(-310 + i * 56, -1072 + Math.sin(t * 2 + i) * 3, 9, 0, TAU); ctx.fill(); }
      }
      for (const z of [2500, 1900, 1300, 700, 100, -500]) for (const sd of [-1, 1]) {
        if (put(ctx, cam, sd * 1150, z, 300)) pillar(ctx, p, z, 2500, 170, mix(p.near, '#c8a070', 0.35), p.accent);
      }
      for (const z of [2200, 1000]) for (const sd of [-1, 1]) if (put(ctx, cam, sd * 650, z, 300)) hangingLamp(ctx, p, z, -2500, 900 + (z % 300), t, z + sd);
      break;
    }
    case 'forest': case 'ashram': {
      const leaf = mix(p.near, mood === 'day' || mood === 'dawn' ? '#4f7a32' : '#2f4a2a', 0.55);
      for (let i = 0; i < 26; i++) { const z = 4200, x = (i - 13) * 380 + rnd(i, 7) * 120; if (put(ctx, cam, x, z, 600)) tree(ctx, p, z, (i * 7) % 3, 1500 + rnd(i, 1) * 500, t, i, leaf); }
      for (let i = 0; i < 16; i++) { const z = 2800, x = (i - 8) * 560 + rnd(i, 3) * 160; if (scene === 'ashram' && Math.abs(x) < 900) continue; if (put(ctx, cam, x, z, 700)) tree(ctx, p, z, (i * 5 + 1) % 3, 1800 + rnd(i, 2) * 500, t, i + 40, leaf); }
      if (scene === 'ashram') {
        if (put(ctx, cam, 1500, 2400, 1200)) tree(ctx, p, 2400, 0, 2600, t, 77, leaf);
        if (put(ctx, cam, -700, 1900, 600)) hut(ctx, p, 1900, t, 1);
        if (put(ctx, cam, 700, 2600, 600)) hut(ctx, p, 2600, t, 2);
        if (put(ctx, cam, 900, 1100, 300)) { ctx.fillStyle = air(p, '#c8b49a', 1100); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.fillRect(-110, -220, 220, 220); ctx.strokeRect(-110, -220, 220, 220); ctx.translate(0, -220); bush(ctx, p, 1100, 160, '#3f7a2a', 5); }
        if (put(ctx, cam, -800, 700, 300)) { ctx.fillStyle = air(p, '#9a5a3a', 700); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-170, 0); ctx.lineTo(-130, -110); ctx.lineTo(130, -110); ctx.lineTo(170, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.translate(0, -110); fire(ctx, t, 70, 3); smoke(ctx, p, 700, t, 9, false, 1600); }
      }
      runner(ctx, cam, rgba(mix(p.ground, '#c8a878', 0.35), 0.55), null, 260, -1600, 4000);
      for (let i = 0; i < 10; i++) { const z = 1800 - i * 260, sd = i % 2 ? 1 : -1, x = sd * (1100 + rnd(i, 9) * 900); if (put(ctx, cam, x, z, 900)) tree(ctx, p, z, (i * 3) % 3, 2400 + rnd(i, 4) * 600, t, i + 90, leaf); }
      for (let i = 0; i < 14; i++) { const z = 2000 - i * 180, sd = i % 2 ? -1 : 1, x = sd * (600 + rnd(i, 5) * 1200); if (put(ctx, cam, x, z, 300)) bush(ctx, p, z, 220 + rnd(i, 6) * 140, leaf, i, i % 3 === 0 ? '#e85a7a' : undefined); }
      tufts(ctx, cam, p, t, mix(leaf, '#7a9a3a', 0.3), 110, 3, 3200);
      if (p.sun === 'sun') sunShafts(ctx, p, t, W * 0.7 - cam.x * 0.05, scene === 'forest' ? 1 : 0.6);
      if (!night) birds(ctx, cam, p, t, 5);
      break;
    }
    case 'battlefield': {
      for (let i = 0; i < 5; i++) { const z = 5200, x = (i - 2) * 1700; if (put(ctx, cam, x, z, 1500)) smoke(ctx, p, z, t, i, true, 4200); }
      for (let i = 0; i < 9; i++) { const z = 3300 + (i % 3) * 300, x = (i - 4) * 900 + rnd(i, 3) * 200; if (put(ctx, cam, x, z, 600)) chariot(ctx, p, z, t, i, i % 2 ? '#c8781e' : '#a82020'); }
      for (let i = 0; i < 4; i++) { const z = 2600, x = (i - 1.5) * 1500; if (put(ctx, cam, x, z, 400)) { fire(ctx, t, 90, i); smoke(ctx, p, z, t, i + 20, true, 2400); } }
      for (let i = 0; i < 6; i++) { const z = 1500 + (i % 2) * 400, x = (i % 2 ? 1 : -1) * (1300 + i * 260); if (put(ctx, cam, x, z, 400)) flag(ctx, p, z, 1300, i % 2 ? '#a82020' : '#d8881e', t, i, '#f6e6b0'); }
      arrowsInGround(ctx, cam, p, 60, 4);
      stones(ctx, cam, p, mix(p.ground, '#7a5a3a', 0.4), 50);
      for (let i = 0; i < 4; i++) { const z = 400 + i * 500, x = (i % 2 ? 1 : -1) * (1000 + i * 200); if (put(ctx, cam, x, z, 300)) { ctx.rotate(0.3); ctx.fillStyle = air(p, '#5a3a20', z); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, -80, 110, 0, TAU); ctx.fill(); ctx.stroke(); } }
      break;
    }
    case 'lanka': {
      sea(ctx, cam, p, t, 3400);
      if (put(ctx, cam, 0, 7000, 4000)) {
        ctx.fillStyle = air(p, mix(p.far, '#4a5a3a', 0.4), 7000); ctx.beginPath(); ctx.moveTo(-3600, 0); ctx.quadraticCurveTo(-1800, -900, 0, -1100); ctx.quadraticCurveTo(1800, -900, 3600, 0); ctx.closePath(); ctx.fill();
        for (let i = 0; i < 13; i++) { ctx.save(); ctx.translate((i - 6) * 360, -800 + Math.abs(i - 6) * 120); goldTower(ctx, p, 7000, 900 + (6 - Math.abs(i - 6)) * 160, 120, t, night); ctx.restore(); }
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; glowCircle(ctx, 0, -1500, 1800, p.accent, 0.25); ctx.restore();
      }
      if (put(ctx, cam, 0, 3400, 6000)) {
        const c = air(p, mix('#b8945a', p.mid, 0.3), 3400); ctx.fillStyle = c; ctx.strokeStyle = INK; ctx.lineWidth = 8;
        ctx.fillRect(-6000, -700, 12000, 700); ctx.strokeRect(-6000, -700, 12000, 700);
        for (let i = -40; i <= 40; i++) { ctx.fillRect(i * 150 - 50, -800, 100, 100); }
        ctx.fillStyle = goldFill(ctx, -300, -1100, 300, 0, p.accent); ctx.beginPath(); ctx.moveTo(-300, 0); ctx.lineTo(-300, -900); ctx.quadraticCurveTo(0, -1200, 300, -900); ctx.lineTo(300, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = air(p, '#2a1810', 3400); ctx.beginPath(); ctx.moveTo(-170, 0); ctx.lineTo(-170, -600); ctx.quadraticCurveTo(0, -780, 170, -600); ctx.lineTo(170, 0); ctx.closePath(); ctx.fill();
        for (let i = -6; i <= 6; i++) { ctx.save(); ctx.translate(i * 900, -800); flame(ctx, 0, 0, 1.6, t + i); ctx.restore(); }
      }
      for (let i = 0; i < 8; i++) { const z = 2000 - i * 300, sd = i % 2 ? 1 : -1; if (put(ctx, cam, sd * (1000 + i * 150), z, 800)) tree(ctx, p, z, 3, 2000 + rnd(i, 2) * 400, t, i, mix(p.near, '#3f6a2a', 0.5)); }
      stones(ctx, cam, p, mix(p.ground, '#c9a46a', 0.4), 30);
      break;
    }
    case 'ocean': {
      const ws = setOpts.waterSide;
      if (ws) seaSide(ctx, cam, p, t, ws); else sea(ctx, cam, p, t, setOpts.inWater ? -1500 : 1300);
      if (setOpts.inWater) break;
      for (let i = 0; i < 3; i++) if (put(ctx, cam, (i - 1) * 4000 + 1200, 9000, 2500)) { ctx.fillStyle = air(p, p.far, 9000); ctx.beginPath(); ctx.moveTo(-1500, 0); ctx.quadraticCurveTo(0, -500 - i * 100, 1500, 0); ctx.closePath(); ctx.fill(); }
      if (!ws) shore(ctx, cam, p, t, 1300);
      const land = (x: number) => !ws || Math.sign(x) !== ws;
      for (const [x, z, w] of [[-1400, 900, 360], [1500, 500, 420], [-1900, 200, 520], [2100, 1100, 300], [-2600, 2600, 400], [2700, 2400, 380]] as const) if (land(x) && put(ctx, cam, x, z, 600)) rock(ctx, p, z, w, x);
      for (const [x, z] of [[-2100, 1500], [2300, 800], [-2900, 3200], [3000, 3600]] as const) if (land(x) && put(ctx, cam, x, z, 900)) tree(ctx, p, z, 3, 2200, t, x, mix(p.near, '#3f6a2a', 0.5));
      if (ws) for (const [x, z] of [[ws * 1500, 3000], [ws * 2600, 1800]] as const) if (put(ctx, cam, x, z, 600)) rock(ctx, p, z, 260, x);
      stones(ctx, cam, p, mix(p.ground, '#e0c48a', 0.4), 40);
      birds(ctx, cam, p, t, 6);
      break;
    }
    case 'kailash': case 'mountain': {
      const snow = scene === 'kailash';
      if (put(ctx, cam, 0, 12000, 5000)) peak(ctx, p, 12000, 3400, snow ? 5200 : 4000, true, 1);
      for (let i = 0; i < 6; i++) if (put(ctx, cam, (i - 2.5) * 3000, 9000, 3000)) peak(ctx, p, 9000, 1800 + rnd(i, 1) * 800, 2200 + rnd(i, 2) * 1400, snow || i % 2 === 0, i + 3);
      for (let i = 0; i < 5; i++) if (put(ctx, cam, (i - 2) * 2200 + 600, 6000, 3000)) cloudBank(ctx, p, 6000, 3000, t, i, snow);
      for (let i = 0; i < 6; i++) if (put(ctx, cam, (i - 2.5) * 1700, 4200, 1500)) peak(ctx, p, 4200, 900 + rnd(i, 4) * 400, 1100 + rnd(i, 5) * 700, snow, i + 11);
      for (let i = 0; i < 8; i++) { const z = 2200 - i * 260, sd = i % 2 ? 1 : -1; if (put(ctx, cam, sd * (1100 + rnd(i, 6) * 900), z, 700)) tree(ctx, p, z, 2, 1700 + rnd(i, 7) * 500, t, i, snow ? mix('#2f5a4a', '#e8eef8', 0.25) : '#3f5a32'); }
      if (snow && put(ctx, cam, 0, 2400, 600)) rock(ctx, p, 2400, 420, 5, '#8a8a98');
      for (const [x, z, w] of [[-1300, 600, 300], [1400, 900, 260]] as const) if (put(ctx, cam, x, z, 500)) rock(ctx, p, z, w, x);
      stones(ctx, cam, p, snow ? '#c8d0dc' : mix(p.ground, '#6a6058', 0.4), 40);
      break;
    }
    case 'temple': {
      archWall(ctx, cam, p, 3000, t, false);
      if (put(ctx, cam, 0, 3000, 1200)) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; glowCircle(ctx, 0, -800, 1600, p.light, 0.45); ctx.restore();
        ctx.fillStyle = air(p, shade(p.near, -0.25), 3000); ctx.strokeStyle = INK; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.moveTo(-560, 0); ctx.lineTo(-560, -1200); ctx.quadraticCurveTo(0, -1800, 560, -1200); ctx.lineTo(560, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = mix(p.light, p.accent, 0.35); ctx.beginPath(); ctx.moveTo(-430, 0); ctx.lineTo(-430, -1130); ctx.quadraticCurveTo(0, -1640, 430, -1130); ctx.lineTo(430, 0); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = p.accent; ctx.lineWidth = 24; ctx.stroke();
        for (let i = 0; i < 14; i++) { ctx.save(); ctx.translate(-390 + i * 60, -60); flame(ctx, 0, 0, 0.9, t + i); ctx.restore(); }
      }
      runner(ctx, cam, mix(p.ground, '#6a2a1a', 0.3), p.accent, 300, -1800, 3000);
      for (const z of [2300, 1600, 900, 200, -500]) for (const sd of [-1, 1]) if (put(ctx, cam, sd * 1000, z, 300)) pillar(ctx, p, z, 2300, 160, mix(p.near, '#a87a50', 0.4), p.accent);
      for (const z of [2000, 1200, 400]) for (const sd of [-1, 1]) if (put(ctx, cam, sd * 620, z, 200)) { const a = Math.sin(t * 1.5 + z) * 0.12; ctx.translate(0, -2300); ctx.rotate(a); ctx.strokeStyle = air(p, '#8a6a3a', z); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 700); ctx.stroke(); ctx.fillStyle = goldFill(ctx, -60, 700, 60, 820, air(p, p.accent, z)); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-70, 840); ctx.quadraticCurveTo(-60, 700, 0, 690); ctx.quadraticCurveTo(60, 700, 70, 840); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      for (let z = 2600; z > -600; z -= 220) for (const sd of [-1, 1]) if (put(ctx, cam, sd * 420, z, 60)) { ctx.fillStyle = '#b8642a'; ctx.beginPath(); ctx.ellipse(0, -10, 34, 14, 0, 0, TAU); ctx.fill(); flame(ctx, 0, -18, 0.7, t + z); }
      if (put(ctx, cam, 650, 1400, 300)) smoke(ctx, p, 1400, t, 4, false, 1600);
      break;
    }
    case 'river': {
      for (let i = 0; i < 5; i++) if (put(ctx, cam, (i - 2) * 1500, 6500, 900)) shikhara(ctx, p, 6500, 0.55 + rnd(i, 1) * 0.3, t);
      for (let i = 0; i < 14; i++) if (put(ctx, cam, (i - 7) * 700, 6000, 700)) tree(ctx, p, 6000, (i * 3) % 3, 1500, t, i, '#3f6a32');
      if (setOpts.waterSide) seaSide(ctx, cam, p, t, setOpts.waterSide, true); else if (setOpts.inWater) { sea(ctx, cam, p, t, -1500, true); break; } else { sea(ctx, cam, p, t, 1800, true); shore(ctx, cam, p, t * 0.4, 1800); }
      if (put(ctx, cam, 1200, 3600, 700)) { ctx.fillStyle = air(p, '#6a4424', 3600); ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.translate(0, Math.sin(t * 1.2) * 12); ctx.beginPath(); ctx.moveTo(-420, -40); ctx.quadraticCurveTo(0, 60, 420, -40); ctx.lineTo(360, -110); ctx.lineTo(-360, -110); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = air(p, '#e8dcc0', 3600); ctx.beginPath(); ctx.moveTo(0, -110); ctx.lineTo(0, -520); ctx.lineTo(260, -160); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      for (let k = 0; k < 7; k++) { const z = 1700 - k * 260; if (put(ctx, cam, -1500 - k * 40, z, 900)) { ctx.fillStyle = air(p, shade('#c8a87a', -k * 0.04), z); ctx.strokeStyle = air(p, INK, z); ctx.lineWidth = inkW(z) * 0.6; ctx.fillRect(-900, -k * 0 - 90, 1200, 90); ctx.strokeRect(-900, -90, 1200, 90); } }
      if (night) for (let i = 0; i < 18; i++) { const z = 2200 + (i * 400 + t * 120) % 4000; if (put(ctx, cam, (rnd(i, 2) - 0.5) * 3000 + t * 30 % 400, z, 60)) { ctx.fillStyle = '#b8642a'; ctx.beginPath(); ctx.ellipse(0, -6, 40, 14, 0, 0, TAU); ctx.fill(); flame(ctx, 0, -14, 0.8, t + i); } }
      stones(ctx, cam, p, mix(p.ground, '#b89a6a', 0.4), 30);
      break;
    }
    case 'village': {
      for (let i = 0; i < 12; i++) if (put(ctx, cam, (i - 6) * 900, 5500, 700)) tree(ctx, p, 5500, (i * 2) % 3, 1500, t, i, '#4f6a2a');
      for (let i = 0; i < 7; i++) { const z = 2400 + (i % 3) * 600, x = (i - 3) * 1100 + rnd(i, 1) * 200; if (Math.abs(x) < 500 && z < 2600) continue; if (put(ctx, cam, x, z, 600)) hut(ctx, p, z, t, i); }
      for (let i = 0; i < 6; i++) { const z = 1700 - i * 300, sd = i % 2 ? 1 : -1; if (put(ctx, cam, sd * (1300 + rnd(i, 3) * 700), z, 900)) tree(ctx, p, z, i % 2, 2200, t, i + 30, '#4f7a2a'); }
      if (put(ctx, cam, -1000, 1300, 300)) { ctx.fillStyle = air(p, '#9a8a7a', 1300); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.fillRect(-170, -200, 340, 200); ctx.strokeRect(-170, -200, 340, 200); ctx.strokeStyle = air(p, '#6a4424', 1300); ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(-150, -200); ctx.lineTo(-150, -520); ctx.lineTo(150, -520); ctx.lineTo(150, -200); ctx.stroke(); }
      if (put(ctx, cam, 900, 1900, 400)) { const c = air(p, '#f0ece0', 1900); ctx.fillStyle = c; ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(0, -260, 240, 110, 0, 0, TAU); ctx.fill(); ctx.stroke(); for (const lx of [-160, -90, 90, 160]) { ctx.fillRect(lx - 14, -200, 28, 200); } ctx.beginPath(); ctx.ellipse(260, -330 + Math.sin(t * 1.2) * 8, 80, 60, 0.3, 0, TAU); ctx.fill(); ctx.stroke(); }
      runner(ctx, cam, rgba(mix(p.ground, '#c8a878', 0.4), 0.6), null, 300, -1600, 5000);
      tufts(ctx, cam, p, t, '#6a8a3a', 90, 6, 3200);
      if (!night) birds(ctx, cam, p, t, 6);
      break;
    }
    case 'heaven': {
      if (put(ctx, cam, 0, 9000, 6000)) {
        for (let i = 0; i < 5; i++) { ctx.save(); ctx.translate((i - 2) * 1500, -900 - Math.abs(i - 2) * -150); goldTower(ctx, p, 9000, 1500 - Math.abs(i - 2) * 300, 200, t, false); ctx.restore(); }
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; glowCircle(ctx, 0, -1800, 3000, p.light, 0.35); ctx.restore();
      }
      for (let z = 8000; z >= -600; z -= 900) for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 2000 + (z % 1800); if (put(ctx, cam, x, z, 1600)) cloudBank(ctx, p, z, 2200, t, i + z, true); }
      break;
    }
    case 'cave': {
      if (put(ctx, cam, 0, 5000, 2000)) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glowCircle(ctx, 0, -700, 1600, p.light, 0.5); ctx.restore(); }
      for (let z = 4400; z >= -600; z -= 500) for (const sd of [-1, 1]) if (put(ctx, cam, sd * (1500 + rnd(z, sd) * 300), z, 1500)) {
        const c = air(p, shade(mix(p.near, '#4a3a30', 0.5), -0.1 - (4400 - z) / 20000), z * 0.6);
        ctx.fillStyle = c; ctx.strokeStyle = INK; ctx.lineWidth = inkW(z);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-sd * 300, -900); ctx.lineTo(-sd * 150, -1900); ctx.lineTo(-sd * 600, -3000); ctx.lineTo(sd * 1600, -3200); ctx.lineTo(sd * 1600, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        for (let k = 0; k < 3; k++) { ctx.fillStyle = shade(c, 0.1); ctx.beginPath(); ctx.moveTo(-sd * (200 - k * 300), -3000); ctx.lineTo(-sd * (150 - k * 300), -2500 + rnd(z, k) * 300); ctx.lineTo(-sd * (100 - k * 300), -3000); ctx.closePath(); ctx.fill(); }
        if (z === 1400) { ctx.save(); ctx.translate(-sd * 220, -1400); flame(ctx, 0, 0, 2, t + sd); ctx.globalCompositeOperation = 'lighter'; glowCircle(ctx, 0, 0, 700, '#ff9a4a', 0.4); ctx.restore(); }
        if (z === 2400) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let k = 0; k < 4; k++) { ctx.fillStyle = rgba('#7ad8ff', 0.5 + 0.3 * Math.sin(t * 2 + k)); ctx.beginPath(); ctx.moveTo(-sd * 260 + k * 40, -120); ctx.lineTo(-sd * 230 + k * 40, -330); ctx.lineTo(-sd * 200 + k * 40, -120); ctx.closePath(); ctx.fill(); } ctx.restore(); }
      }
      stones(ctx, cam, p, mix(p.ground, '#5a4a40', 0.4), 40);
      break;
    }
    case 'underworld': {
      for (let i = 0; i < 7; i++) if (put(ctx, cam, (i - 3) * 1900, 6000, 1600)) peak(ctx, { ...p, far: '#3a1008' }, 6000, 1400, 2000 + rnd(i, 1) * 1400, false, i);
      screenT(ctx);
      for (let i = 0; i < 6; i++) { const zz = 600 + i * 700; const y = groundY(cam, zz); if (y > H || y < 0) continue; const s = cam.F / (zz - (cam.z ?? 0) + DIST); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba('#ff5a1a', 0.35); ctx.beginPath(); ctx.ellipse(W / 2 + Math.sin(i * 2.1) * 900 * s - cam.x * s, y, 900 * s, 60 * s, 0, 0, TAU); ctx.fill(); ctx.restore(); }
      for (let i = 0; i < 5; i++) { const z = 1800 + i * 500, x = (i - 2) * 1300; if (put(ctx, cam, x, z, 400)) { fire(ctx, t, 120, i); smoke(ctx, p, z, t, i, true, 2600); } }
      for (const [x, z, w] of [[-1400, 700, 420], [1300, 1100, 380]] as const) if (put(ctx, cam, x, z, 600)) rock(ctx, p, z, w, x, '#3a1a14');
      break;
    }
    case 'sky': {
      for (let z = 9000; z >= 200; z -= 700) for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 2600 + rnd(z, i) * 1400; if (put(ctx, cam, x, z, 1800, (rnd(z, i + 9) - 0.6) * 1800)) cloudBank(ctx, p, z, 2600, t, z + i, mood === 'divine' || mood === 'day'); }
      birds(ctx, cam, p, t, 5);
      break;
    }
    default: break;
  }
  ctx.restore();
}

// ------------------------------------------------------------------ library scenes (designed by the planner, saved for reuse)
const tonesOf = (p: Pal) => ({ accent: p.accent, light: p.light, near: p.near, mid: p.mid, far: p.far, ground: p.ground, fog: p.fog });
/** One object of a library scene standing in perspective: a built-in set piece or a library prop. */
function sceneObject(ctx: Ctx, cam: Cam, p: Pal, o: SceneObj, t: number, seed: number) {
  const k = o.s ?? 1;
  if (!put(ctx, cam, o.x, o.z, 2600 * k, o.o === 'cloud' ? -1400 : 0)) return;
  ctx.scale(k * (o.flip ? -1 : 1), k);
  const z = o.z, leaf = mix(p.near, '#4f7a32', 0.5);
  switch (o.o) {
    case 'tree_banyan': tree(ctx, p, z, 0, 2400, t, seed, leaf); break;
    case 'tree_mango': tree(ctx, p, z, 1, 2000, t, seed, leaf); break;
    case 'tree_pine': tree(ctx, p, z, 2, 2200, t, seed, mix(leaf, '#2f5a3a', 0.4)); break;
    case 'tree_palm': tree(ctx, p, z, 3, 2200, t, seed, leaf); break;
    case 'bush': bush(ctx, p, z, 300, leaf, seed); break;
    case 'bush_flowers': bush(ctx, p, z, 300, leaf, seed, '#e85a7a'); break;
    case 'rock': rock(ctx, p, z, 360, seed); break;
    case 'hut': hut(ctx, p, z, t, seed); break;
    case 'pillar': pillar(ctx, p, z, 2400, 170, mix(p.near, '#c8a070', 0.35), p.accent); break;
    case 'lamp': hangingLamp(ctx, p, z, -2400, 900, t, seed); break;
    case 'chariot': chariot(ctx, p, z, t, seed, '#c8781e'); break;
    case 'flag': flag(ctx, p, z, 1300, p.accent, t, seed); break;
    case 'shikhara': shikhara(ctx, p, z, 1, t); break;
    case 'gold_tower': goldTower(ctx, p, z, 1600, 220, t, false); break;
    case 'peak': peak(ctx, p, z, 1800, 2600, false, seed); break;
    case 'snow_peak': peak(ctx, p, z, 1800, 2600, true, seed); break;
    case 'cloud': cloudBank(ctx, p, z, 2600, t, seed, true); break;
    case 'fire': fire(ctx, t, 90, seed); break;
    case 'smoke': smoke(ctx, p, z, t, seed, true, 2400); break;
    case 'boat': { ctx.fillStyle = air(p, '#6a4424', z); ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.translate(0, Math.sin(t * 1.2 + seed) * 10); ctx.beginPath(); ctx.moveTo(-420, -40); ctx.quadraticCurveTo(0, 60, 420, -40); ctx.lineTo(360, -110); ctx.lineTo(-360, -110); ctx.closePath(); ctx.fill(); ctx.stroke(); break; }
    case 'well': { ctx.fillStyle = air(p, '#9a8a7a', z); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.fillRect(-170, -200, 340, 200); ctx.strokeRect(-170, -200, 340, 200); break; }
    case 'statue': { ctx.fillStyle = goldFill(ctx, -200, -1200, 200, 0, air(p, p.accent, z)); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.fillRect(-260, -260, 520, 260); ctx.strokeRect(-260, -260, 520, 260); ctx.beginPath(); ctx.ellipse(0, -700, 180, 440, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(0, -1220, 120, 0, TAU); ctx.fill(); ctx.stroke(); break; }
    default: drawLibProp(ctx, o.o, tonesOf(p), t, (c) => air(p, c, z));
  }
}
/** Backdrop, floor, wall and objects of a library scene (the sky and the ground plane are drawn by scenes.ts first). */
export function drawLibSet(ctx: Ctx, def: SceneDef, p: Pal, cam: Cam, t: number) {
  ctx.save();
  switch (def.backdrop) {
    case 'peaks': for (let i = 0; i < 6; i++) if (put(ctx, cam, (i - 2.5) * 3000, 9000, 3000)) peak(ctx, p, 9000, 1800 + rnd(i, 1) * 800, 2200 + rnd(i, 2) * 1400, i % 2 === 0, i + 3); break;
    case 'sea': if (setOpts.waterSide) seaSide(ctx, cam, p, t, setOpts.waterSide); else sea(ctx, cam, p, t, def.floor === 'water' ? 600 : 3200); break;
    case 'forest': for (let i = 0; i < 26; i++) { const x = (i - 13) * 380; if (put(ctx, cam, x, 4200, 600)) tree(ctx, p, 4200, (i * 7) % 3, 1700 + rnd(i, 1) * 500, t, i, mix(p.near, '#4f7a32', 0.5)); } break;
    case 'clouds': for (let i = 0; i < 6; i++) if (put(ctx, cam, (i - 2.5) * 2400, 7000, 2000)) cloudBank(ctx, p, 7000, 3000, t, i, true); break;
    case 'city': for (let i = 0; i < 11; i++) if (put(ctx, cam, (i - 5) * 700, 7500, 600)) goldTower(ctx, p, 7500, 1000 + (5 - Math.abs(i - 5)) * 200, 160, t, false); break;
    default: break;
  }
  if (def.kind === 'interior' || def.wall) archWall(ctx, cam, { ...p, mid: def.wall?.color ?? p.mid }, 3000, t, def.wall?.windows !== false);
  if (def.floor === 'path') runner(ctx, cam, rgba(mix(def.ground, '#c8a878', 0.4), 0.6), null, 300, -1600, 5000);
  if (def.floor === 'water' && def.backdrop !== 'sea') sea(ctx, cam, p, t, 600);
  if (def.floor === 'grass') tufts(ctx, cam, p, t, mix(p.near, '#6a8a3a', 0.5), 100, 3, 3200);
  if (def.floor === 'sand' || def.floor === 'snow' || def.floor === 'plain') stones(ctx, cam, p, def.floor === 'snow' ? '#d8dee8' : mix(def.ground, '#8a7a6a', 0.3), 36);
  if (def.bridge) { if (setOpts.waterSide) causewaySide(ctx, cam, p, def.bridge, setOpts.waterSide, t); else causeway(ctx, cam, p, def.bridge, t); }
  // land objects stay on the land side when the water is on one side (things on the water, like stones, may be anywhere)
  [...def.objects].sort((a, b) => b.z - a.z).forEach((o, i) => { const onWater = LIB.props.has(o.o) || o.o === 'boat'; const x = setOpts.waterSide && !onWater && Math.sign(o.x) === setOpts.waterSide ? -o.x : o.x; sceneObject(ctx, cam, p, { ...o, x }, t, i + 1); });
  ctx.restore();
}

/** A causeway from the near ground to the horizon: rows of stone blocks in perspective (the bridge to Lanka, a royal road). */
function causeway(ctx: Ctx, cam: Cam, p: Pal, b: { x: number; w: number; color: string; mark?: string }, t: number) {
  screenT(ctx);
  const cz = cam.z ?? 0, z0 = Math.max(-1500, cz - DIST + 220), step = 260;
  const P = (x: number, z: number) => { const s = cam.F / (z - cz + DIST); return [W / 2 + (x - cam.x) * s, cam.horizon + cam.hc * s, s] as const; };
  const x = setOpts.waterSide && Math.sign(b.x) !== setOpts.waterSide ? -b.x : b.x;
  // the deck, side faces in the water, then the block joints, far to near
  const zs: number[] = []; for (let z = Math.ceil(z0 / step) * step; z < 30000 + cz; z += z - cz < 4000 ? step : step * 3) zs.push(z);
  for (let i = zs.length - 2; i >= 0; i--) {
    const za = zs[i], zb = zs[i + 1];
    const [lxa, ya, sa] = P(x - b.w / 2, za), [rxa] = P(x + b.w / 2, za), [lxb, yb, sb] = P(x - b.w / 2, zb), [rxb] = P(x + b.w / 2, zb);
    if (ya < cam.horizon - 1 || yb > H + 400) continue;
    const k = rnd(i + Math.floor(za / step), 7), fade = Math.max(0, Math.min(0.55, (za - cz) / 24000));
    const top = mix(mix(b.color, i % 2 ? '#b8ab9a' : b.color, 0.25 + k * 0.2), mix(p.fog, p.skyBot, 0.5), fade);
    const sideH = 60;
    ctx.fillStyle = mix(shade(b.color, -0.35), p.fog, fade);
    ctx.beginPath(); ctx.moveTo(lxa, ya); ctx.lineTo(lxb, yb); ctx.lineTo(lxb, yb + sideH * sb); ctx.lineTo(lxa, ya + sideH * sa); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(rxa, ya); ctx.lineTo(rxb, yb); ctx.lineTo(rxb, yb + sideH * sb); ctx.lineTo(rxa, ya + sideH * sa); ctx.closePath(); ctx.fill();
    ctx.fillStyle = top; ctx.beginPath(); ctx.moveTo(lxa, ya); ctx.lineTo(rxa, ya); ctx.lineTo(rxb, yb); ctx.lineTo(lxb, yb); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(INK, 0.55 * (1 - fade)); ctx.lineWidth = Math.max(1, 5 * sa);
    ctx.beginPath(); ctx.moveTo(lxa, ya); ctx.lineTo(rxa, ya); ctx.stroke();
    // a seam down the middle on alternate rows (staggered blocks), and the carved name on some
    const mx = (lxa + rxa) / 2 + (i % 2 ? -1 : 1) * (rxa - lxa) * 0.18, mxb = (lxb + rxb) / 2 + (i % 2 ? -1 : 1) * (rxb - lxb) * 0.18;
    ctx.beginPath(); ctx.moveTo(mx, ya); ctx.lineTo(mxb, yb); ctx.stroke();
    if (b.mark && sa > 0.25 && k > 0.45) { ctx.fillStyle = rgba('#b8322a', 0.8 * (1 - fade)); ctx.font = `bold ${Math.round(80 * sa)}px ${hasDeva(b.mark) ? FONT.deva : 'serif'}`; ctx.textAlign = 'center'; ctx.save(); ctx.translate((lxa + rxa) / 2 - (mx - (lxa + rxa) / 2), (ya + yb) / 2 + 20 * sa); ctx.scale(1, Math.max(0.25, (ya - yb) / Math.max(1, 90 * sa))); ctx.fillText(b.mark, 0, 0); ctx.restore(); }
  }
  // foam where the deck meets the water
  ctx.strokeStyle = rgba('#f6f2e8', 0.55); ctx.lineWidth = 4;
  for (const sx of [-1, 1]) { ctx.beginPath(); zs.forEach((z, i) => { if (z - cz > 9000) return; const [px, py, s] = P(x + sx * (b.w / 2 + 30), z); const yy = py + (60 + Math.sin(t * 2 + i) * 10) * s; if (i) ctx.lineTo(px, yy); else ctx.moveTo(px, yy); }); ctx.stroke(); }
}

/** The same causeway seen from the beach with the sea on one SIDE: it leaves the shore and runs out across the water toward
 *  that side (a bridge always goes from the land INTO the sea, never along the shore). */
function causewaySide(ctx: Ctx, cam: Cam, p: Pal, b: { x: number; w: number; color: string; mark?: string }, side: number, t: number) {
  screenT(ctx);
  const cz = cam.z ?? 0, zb = 2300 + Math.abs(b.x) * 0.4, z0 = zb - b.w / 2, z1 = zb + b.w / 2, sideH = 70;
  if (z0 - cz + DIST < 300) return;
  const P = (x: number, z: number) => { const s = cam.F / (z - cz + DIST); return [W / 2 + (x - cam.x) * s, cam.horizon + cam.hc * s, s] as const; };
  const start = side * 520, step = 320;
  for (let i = 60; i >= 0; i--) {
    const xa = start + side * i * step, xb = xa + side * step;
    const [ax0, ay0, s0] = P(xa, z0), [bx0, by0] = P(xb, z0), [ax1, ay1] = P(xa, z1), [bx1, by1] = P(xb, z1);
    if (Math.min(ax0, bx0) > W + 200 || Math.max(ax0, bx0) < -200) continue;
    const k = rnd(i, 9), fade = Math.max(0, Math.min(0.5, Math.abs(xa - cam.x) / 30000));
    ctx.fillStyle = mix(shade(b.color, -0.35), p.fog, fade);
    ctx.beginPath(); ctx.moveTo(ax0, ay0); ctx.lineTo(bx0, by0); ctx.lineTo(bx0, by0 + sideH * s0); ctx.lineTo(ax0, ay0 + sideH * s0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = mix(mix(b.color, i % 2 ? '#b8ab9a' : b.color, 0.25 + k * 0.2), p.fog, fade);
    ctx.beginPath(); ctx.moveTo(ax0, ay0); ctx.lineTo(bx0, by0); ctx.lineTo(bx1, by1); ctx.lineTo(ax1, ay1); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(INK, 0.5); ctx.lineWidth = Math.max(1, 4 * s0);
    ctx.beginPath(); ctx.moveTo(ax0, ay0); ctx.lineTo(ax1, ay1); ctx.stroke();
    if (b.mark && k > 0.5) { ctx.fillStyle = rgba('#b8322a', 0.75); ctx.font = `bold ${Math.round(60 * s0)}px ${hasDeva(b.mark) ? FONT.deva : 'serif'}`; ctx.textAlign = 'center'; ctx.save(); ctx.translate((ax0 + bx1) / 2, (ay0 + by1) / 2 + 8 * s0); ctx.scale(1, 0.4); ctx.fillText(b.mark, 0, 0); ctx.restore(); }
  }
  // foam along the near side
  ctx.strokeStyle = rgba('#f6f2e8', 0.6); ctx.lineWidth = 4; ctx.beginPath();
  for (let i = 0; i <= 40; i++) { const [px, py, s0] = P(start + side * i * step, z0 - 20); const yy = py + (sideH + Math.sin(t * 2 + i) * 8) * s0; if (i) ctx.lineTo(px, yy); else ctx.moveTo(px, yy); }
  ctx.stroke();
}

/** Things drifting in front of everything: leaves, petals, snow, embers, dust in the light, fireflies, spray. */
export function drawParticles(ctx: Ctx, scene: Scene, mood: string, cam: Cam, t: number, p: Pal) {
  const lib = LIB.scenes.get(scene);
  const kind = lib ? (lib.particles && lib.particles !== 'none' ? lib.particles : null) : scene === 'heaven' ? 'petal' : scene === 'kailash' ? 'snow' : scene === 'battlefield' || scene === 'underworld' || mood === 'fire' || mood === 'war' ? 'ember'
    : (scene === 'forest' || scene === 'ashram') && mood === 'night' ? 'firefly' : scene === 'forest' || scene === 'ashram' || scene === 'village' ? 'leaf'
    : scene === 'temple' || scene === 'palace' || scene === 'throne' ? 'dust' : scene === 'ocean' ? 'spray' : null;
  if (!kind) return;
  screenT(ctx); ctx.save();
  const n = kind === 'snow' ? 70 : kind === 'dust' ? 50 : 34;
  for (let i = 0; i < n; i++) {
    const sp = 0.4 + rnd(i, 1), par = 0.5 + rnd(i, 2) * 1.2;
    let x = (rnd(i, 3) * (W + 200) - cam.x * 0.06 * par + Math.sin(t * 0.8 + i) * 40) % (W + 200); if (x < 0) x += W + 200; x -= 100;
    let y: number;
    if (kind === 'ember') y = H - ((t * 90 * sp + rnd(i, 4) * H) % (H + 100));
    else if (kind === 'dust' || kind === 'firefly') y = (rnd(i, 4) * H + Math.sin(t * 0.5 + i) * 60);
    else y = (t * (kind === 'snow' ? 70 : 110) * sp + rnd(i, 4) * H) % (H + 100) - 50;
    const s = 0.6 + par * 0.6;
    if (kind === 'leaf' || kind === 'petal') {
      ctx.save(); ctx.translate(x + Math.sin(t * 2 + i) * 30, y); ctx.rotate(t * 2 * sp + i);
      ctx.fillStyle = kind === 'petal' ? (i % 3 ? '#f6a0b8' : '#f8d050') : rgba(i % 2 ? '#c8781e' : '#8aa03a', 0.85);
      ctx.beginPath(); ctx.ellipse(0, 0, 14 * s, 6 * s, 0, 0, TAU); ctx.fill(); ctx.restore();
    } else if (kind === 'snow') { ctx.fillStyle = rgba('#ffffff', 0.75); ctx.beginPath(); ctx.arc(x, y, 3 * s, 0, TAU); ctx.fill(); }
    else if (kind === 'ember') { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(i % 2 ? '#ffb040' : '#ff6a20', 0.7); ctx.beginPath(); ctx.arc(x, y, 3.5 * s, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
    else if (kind === 'dust') { ctx.fillStyle = rgba(p.light, 0.25 + 0.2 * Math.sin(t * 2 + i)); ctx.beginPath(); ctx.arc(x, y, 2.5 * s, 0, TAU); ctx.fill(); }
    else if (kind === 'firefly') { ctx.globalCompositeOperation = 'lighter'; glowCircle(ctx, x, y, 18 * s, '#d8ff7a', 0.5 + 0.5 * Math.sin(t * 3 + i)); ctx.globalCompositeOperation = 'source-over'; }
    else if (kind === 'spray') { ctx.fillStyle = rgba('#ffffff', 0.3); ctx.beginPath(); ctx.arc(x, H - ((t * 40 * sp + rnd(i, 5) * 600) % 600), 3 * s, 0, TAU); ctx.fill(); }
  }
  ctx.restore();
  void lerp;
}
