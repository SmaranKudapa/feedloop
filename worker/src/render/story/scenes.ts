import type { SKRSContext2D } from '@napi-rs/canvas';
import { mix, rgba, shade } from './color.js';
import { flame, glowCircle, goldFill } from './items.js';
import { drawLibSet, drawParticles, drawSet, setView } from './sets.js';
import { joinVocabulary, LIB } from './library.js';

/**
 * Guru Tales scenes. Each scene is a few flat layers drawn in world units (ground at y = 0, a regular adult is
 * ~900 tall) with parallax, recoloured by a mood palette, like the reference channels: one colour family per
 * scene (sepia dawn, indigo night, grey-and-gold mystery...).
 */
type Ctx = SKRSContext2D;
const TAU = Math.PI * 2;
export const W = 1080, H = 1920;

export type Scene = 'palace' | 'throne' | 'forest' | 'ashram' | 'lanka' | 'ocean' | 'battlefield' | 'kailash' | 'mountain' | 'temple' | 'river' | 'village' | 'cosmos' | 'heaven' | 'underworld' | 'sky' | 'cave' | 'void' | 'underwater';
export const SCENES: Record<Scene, string> = {
  palace: 'royal court interior: pillars, arches, hanging lamps (Ayodhya, Hastinapur, Lanka court)',
  throne: 'the palace with a golden throne in the middle (coronations, kings giving orders)',
  forest: 'deep forest of tall trees (exile, Panchavati, Dandaka)',
  ashram: 'a sage\'s hermitage: thatched hut, banyan tree, sacred fire',
  lanka: 'the golden city of Lanka across the sea',
  ocean: 'the sea shore and open ocean (Ram Setu, Hanuman\'s leap, the churning)',
  battlefield: 'open battlefield with armies, banners and dust (Kurukshetra, Lanka war)',
  kailash: 'snowy Mount Kailash under the moon (Shiva\'s home)',
  mountain: 'high rocky peaks above the clouds (Dronagiri, Hanuman flying)',
  temple: 'inside a temple: glowing sanctum, bells, rows of diyas',
  river: 'a holy river with ghats and temple spires (Ganga, Yamuna, Sarayu)',
  village: 'a village with huts and trees (Gokul, Vrindavan, Nandigram)',
  cosmos: 'outer space: stars, nebula, a spiral galaxy (creation, Vishwaroop, Vaikunth, avatars)',
  heaven: 'a floor of clouds with a golden palace far away (Indralok, Swarga)',
  underworld: 'a fiery cavern (Yamalok, Patala, hell)',
  sky: 'open sky among clouds (flying, the sun)',
  cave: 'a rocky cave mouth (meditation, hiding, Jambavan\'s cave)',
  underwater: 'under the surface of a river, lake or sea: blue-green light from above, weeds, bubbles (Kaliya\'s lair, Matsya, the sea god\'s home)',
  void: 'a plain glowing backdrop (titles, explanations, rankings, diagrams)',
};

export type Mood = 'dawn' | 'day' | 'dusk' | 'night' | 'divine' | 'mystery' | 'war' | 'cosmic' | 'storm' | 'fire';
export const MOODS: Record<Mood, string> = {
  dawn: 'warm sepia gold (the default storytelling look)', day: 'bright blue sky, calm', dusk: 'orange sunset into purple',
  night: 'deep indigo with moonlight', divine: 'radiant gold, heavenly', mystery: 'grey and black with gold accents (questions, secrets, debates)',
  war: 'red dust and smoke', cosmic: 'deep purple space', storm: 'dark slate with lightning', fire: 'black and burning orange',
};
export interface Pal { skyTop: string; skyBot: string; far: string; mid: string; near: string; ground: string; light: string; accent: string; fog: string; sun: 'sun' | 'moon' | 'none'; sunY: number }
export const PALETTES: Record<Mood, Pal> = {
  dawn: { skyTop: '#5b4a78', skyBot: '#ffb97c', far: '#a8766a', mid: '#7a5444', near: '#5c4030', ground: '#8a6244', light: '#ffe2ac', accent: '#f0be4c', fog: '#ffd2a4', sun: 'sun', sunY: -520 },
  day: { skyTop: '#3a86d4', skyBot: '#d8eef6', far: '#86a9b8', mid: '#5f8f58', near: '#4c7440', ground: '#a48a58', light: '#fff6d6', accent: '#f0be4c', fog: '#e4f0ec', sun: 'sun', sunY: -1100 },
  dusk: { skyTop: '#3c2c72', skyBot: '#ff8e58', far: '#7e4a70', mid: '#573450', near: '#40263e', ground: '#74485a', light: '#ffc07c', accent: '#f8ac4c', fog: '#ffa07a', sun: 'sun', sunY: -300 },
  night: { skyTop: '#0c1440', skyBot: '#3e5a9c', far: '#2e4078', mid: '#22305e', near: '#1a254a', ground: '#34487c', light: '#c4d6ff', accent: '#e8cc7a', fog: '#6880bc', sun: 'moon', sunY: -1150 },
  divine: { skyTop: '#c4702c', skyBot: '#ffe6a4', far: '#d8a45c', mid: '#b07c40', near: '#8a5a2e', ground: '#b88a50', light: '#fff2c4', accent: '#ffdc74', fog: '#ffe8b4', sun: 'sun', sunY: -1000 },
  mystery: { skyTop: '#1c2030', skyBot: '#8f93a4', far: '#5e6274', mid: '#40434f', near: '#2f313c', ground: '#4c4e5c', light: '#f2e8cc', accent: '#e2ba5c', fog: '#b4b8c4', sun: 'none', sunY: -900 },
  war: { skyTop: '#4a1a24', skyBot: '#f0743c', far: '#84402e', mid: '#5e2c22', near: '#44201a', ground: '#7c4430', light: '#ffc08a', accent: '#f8ac54', fog: '#e8946a', sun: 'sun', sunY: -380 },
  cosmic: { skyTop: '#0c0730', skyBot: '#5c2c94', far: '#40246c', mid: '#2c1850', near: '#20103e', ground: '#38246a', light: '#e8d4ff', accent: '#ffd98a', fog: '#8f6cd4', sun: 'none', sunY: -900 },
  storm: { skyTop: '#1a2440', skyBot: '#6c80a0', far: '#465670', mid: '#344258', near: '#283448', ground: '#465670', light: '#d4e2ff', accent: '#e4cc7a', fog: '#8496b0', sun: 'none', sunY: -900 },
  fire: { skyTop: '#2c0c14', skyBot: '#ff7434', far: '#74281a', mid: '#4c1a12', near: '#38120e', ground: '#6c301c', light: '#ffc070', accent: '#ffc850', fog: '#ec6438', sun: 'none', sunY: -900 },
};

import { DIST, type Cam } from './stage.js';
export type { Cam } from './stage.js';
export { WIDE } from './stage.js';
/** Rendering into a smaller canvas (the blurred background pass) scales everything by BASE. */
export const view = { base: 1 };
/**
 * A backdrop layer with parallax p (1 = the front of the stage, 0.1 = far away). The layer stands on the ground at
 * depth DIST*(1/p - 1), so its base sits where the ground at that depth is; it scales with the zoom (a lens zoom
 * enlarges everything alike) and slides less than the stage when the camera pans.
 */
export function layer(ctx: Ctx, cam: Cam, p: number) {
  const z = DIST * (1 / Math.max(0.02, p) - 1), cz = cam.z ?? 0, sz = cam.F / Math.max(1, z - cz + DIST), zoom = cam.F / DIST * (z + DIST) / Math.max(1, z - cz + DIST), b = view.base;
  ctx.setTransform(zoom * b, 0, 0, zoom * b, (W / 2 - cam.x * sz) * b, (cam.horizon + cam.hc * sz) * b);
}
export function worldToScreen(cam: Cam, x: number, y: number) { const s = cam.F / DIST; return { x: W / 2 + (x - cam.x) * s, y: cam.horizon + (cam.hc + y) * s }; }
const screen = (ctx: Ctx) => ctx.setTransform(view.base, 0, 0, view.base, 0, 0);

class R { constructor(private s: number) {} n() { this.s = (this.s * 1664525 + 1013904223) >>> 0; return this.s / 4294967296; } r(a: number, b: number) { return a + (b - a) * this.n(); } }

// ---------------------------------------------------------------- shared pieces
function sky(ctx: Ctx, p: Pal, cam: Cam, floor: string | null) {
  screen(ctx);
  const hz = Math.max(200, Math.min(H * 1.6, cam.horizon));
  const g = ctx.createLinearGradient(0, Math.min(0, hz - 1400), 0, hz + 40);
  g.addColorStop(0, p.skyTop); g.addColorStop(1, p.skyBot);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (!floor || cam.horizon > H) return;
  // the ground plane from the horizon down: hazy near the horizon (aerial perspective), darker close to us
  const gg = ctx.createLinearGradient(0, cam.horizon, 0, H);
  gg.addColorStop(0, mix(floor, p.skyBot, 0.45)); gg.addColorStop(0.35, floor); gg.addColorStop(1, shade(floor, -0.3));
  ctx.fillStyle = gg; ctx.fillRect(0, Math.max(0, cam.horizon), W, H);
}
function celestial(ctx: Ctx, p: Pal, cam: Cam, t: number, x = 260) {
  if (p.sun === 'none') return;
  layer(ctx, cam, 0.1);
  if (p.sun === 'sun') {
    glowCircle(ctx, x, p.sunY, 520, p.light, 0.5);
    ctx.fillStyle = mix(p.light, '#ffffff', 0.4); ctx.beginPath(); ctx.arc(x, p.sunY, 90, 0, TAU); ctx.fill();
  } else {
    glowCircle(ctx, x, p.sunY, 300, p.light, 0.3);
    ctx.fillStyle = '#f2efe2'; ctx.beginPath(); ctx.arc(x, p.sunY, 62, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(180,175,160,0.35)'; for (const [dx, dy, r] of [[-18, -12, 12], [14, 10, 9], [20, -22, 6]]) { ctx.beginPath(); ctx.arc(x + dx, p.sunY + dy, r, 0, TAU); ctx.fill(); }
  }
}
function stars(ctx: Ctx, cam: Cam, t: number, n = 140, seed = 7) {
  screen(ctx);
  const r = new R(seed);
  for (let i = 0; i < n; i++) {
    const x = r.r(0, W), y = r.r(0, H * 0.62) + (cam.horizon - 760) * 0.05, s = r.r(0.8, 2.6), tw = 0.5 + 0.5 * Math.sin(t * r.r(1, 3) + i);
    ctx.fillStyle = `rgba(255,248,230,${0.25 + 0.6 * tw})`; ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill();
  }
}
function clouds(ctx: Ctx, cam: Cam, p: Pal, t: number, y: number, a: number, seed: number, par = 0.2, n = 6) {
  layer(ctx, cam, par);
  const r = new R(seed);
  for (let i = 0; i < n; i++) {
    const x = r.r(-1300, 1300) + ((t * r.r(6, 16)) % 400), yy = y + r.r(-120, 120), s = r.r(0.7, 1.5);
    ctx.fillStyle = rgba(mix(p.light, p.skyBot, 0.4), a);
    for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.ellipse(x + (k - 2) * 70 * s, yy - Math.sin((k / 4) * Math.PI) * 40 * s, 90 * s, 50 * s, 0, 0, TAU); ctx.fill(); }
    ctx.fillStyle = rgba(shade(p.skyBot, -0.2), a * 0.6); ctx.beginPath(); ctx.ellipse(x, yy + 20 * s, 220 * s, 24 * s, 0, 0, TAU); ctx.fill();
  }
}
function ground(ctx: Ctx, cam: Cam, p: Pal, color = p.ground, top = 0) {
  if (top <= 0) return; // the ground plane itself is drawn with the sky; this is only a near strip (a beach...)
  layer(ctx, cam, 1);
  const g = ctx.createLinearGradient(0, top, 0, top + 700);
  g.addColorStop(0, shade(color, 0.08)); g.addColorStop(1, shade(color, -0.4));
  ctx.fillStyle = g; ctx.fillRect(-3000, top, 6000, 3000);
  ctx.fillStyle = rgba(p.light, 0.06); ctx.fillRect(-3000, top, 6000, 6);
}
function hills(ctx: Ctx, cam: Cam, color: string, base: number, amp: number, seed: number, par: number, step = 260) {
  layer(ctx, cam, par);
  const r = new R(seed);
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(-3200, base + 400);
  for (let x = -3200; x <= 3200; x += step) ctx.quadraticCurveTo(x + step / 2, base - r.r(0.3, 1) * amp, x + step, base - r.r(0, 0.5) * amp);
  ctx.lineTo(3200, base + 400); ctx.closePath(); ctx.fill();
}
function tree(ctx: Ctx, x: number, y: number, s: number, c: string, kind: number) {
  ctx.fillStyle = shade(c, -0.15);
  ctx.fillRect(x - 14 * s, y - 320 * s, 28 * s, 320 * s);
  ctx.fillStyle = c;
  if (kind % 3 === 0) { for (const [dx, dy, r] of [[0, -420, 150], [-110, -350, 110], [110, -350, 110], [-60, -500, 100], [70, -490, 100]]) { ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r * s, 0, TAU); ctx.fill(); } }
  else if (kind % 3 === 1) { ctx.beginPath(); ctx.moveTo(x, y - 760 * s); ctx.lineTo(x + 150 * s, y - 280 * s); ctx.lineTo(x - 150 * s, y - 280 * s); ctx.closePath(); ctx.fill(); }
  else { // palm
    ctx.strokeStyle = shade(c, -0.15); ctx.lineWidth = 22 * s; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 40 * s, y - 300 * s, x + 20 * s, y - 560 * s); ctx.stroke();
    for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.45; ctx.beginPath(); ctx.ellipse(x + 20 * s + Math.cos(a) * 110 * s, y - 560 * s + Math.sin(a) * 60 * s + 30 * s, 130 * s, 26 * s, a, 0, TAU); ctx.fill(); }
  }
}
function pillar(ctx: Ctx, x: number, top: number, w: number, c: string, gold: string) {
  ctx.fillStyle = goldFill(ctx, x - w / 2, 0, x + w / 2, 0, c);
  ctx.fillRect(x - w / 2, top, w, -top);
  ctx.fillStyle = gold;
  ctx.fillRect(x - w * 0.7, top, w * 1.4, 34); ctx.fillRect(x - w * 0.62, top + 34, w * 1.24, 14);
  ctx.fillRect(x - w * 0.7, -46, w * 1.4, 46);
  ctx.fillStyle = rgba(shade(c, -0.5), 0.35);
  for (let k = -1; k <= 1; k++) ctx.fillRect(x + k * w * 0.25 - 3, top + 60, 6, -top - 120);
}
function lamp(ctx: Ctx, x: number, y: number, t: number, s = 1) {
  ctx.strokeStyle = 'rgba(200,170,110,0.7)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y - 400); ctx.lineTo(x, y - 40 * s); ctx.stroke();
  ctx.fillStyle = '#c99a4a'; ctx.beginPath(); ctx.moveTo(x - 36 * s, y - 40 * s); ctx.lineTo(x + 36 * s, y - 40 * s); ctx.lineTo(x + 20 * s, y); ctx.lineTo(x - 20 * s, y); ctx.closePath(); ctx.fill();
  flame(ctx, x, y - 42 * s, 0.8 * s, t + x);
}
function arches(ctx: Ctx, cam: Cam, p: Pal, par: number) {
  layer(ctx, cam, par);
  ctx.fillStyle = shade(p.mid, 0.05); ctx.fillRect(-3000, -1600, 6000, 1600);
  for (let i = -6; i <= 6; i++) {
    const x = i * 360;
    const g = ctx.createLinearGradient(0, -900, 0, 0); g.addColorStop(0, shade(p.skyBot, -0.1)); g.addColorStop(1, shade(p.skyBot, 0.2));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x - 120, 0); ctx.lineTo(x - 120, -620); ctx.quadraticCurveTo(x - 120, -820, x, -880); ctx.quadraticCurveTo(x + 120, -820, x + 120, -620); ctx.lineTo(x + 120, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(p.accent, 0.35); ctx.lineWidth = 8; ctx.stroke();
  }
}
function curtains(ctx: Ctx, p: Pal, t: number) {
  screen(ctx);
  const c = '#7a1f22';
  for (let i = 0; i < 6; i++) {
    const x = i * 216 - 20, sw = Math.sin(t * 0.8 + i) * 4;
    ctx.fillStyle = shade(c, i % 2 ? -0.1 : 0.05);
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 236, 0); ctx.quadraticCurveTo(x + 118 + sw, 150, x, 70); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = goldFill(ctx, 0, 0, 0, 30, p.accent); ctx.fillRect(0, 0, W, 26);
  for (let i = 0; i < 20; i++) { ctx.fillStyle = p.accent; ctx.beginPath(); ctx.arc(i * 56 + 20, 34, 7, 0, TAU); ctx.fill(); }
}
/** A tiled floor in true perspective: rows get closer toward the horizon, columns meet at the vanishing point. */
function floorTiles(ctx: Ctx, cam: Cam, p: Pal, c: string, zBack = 2600) {
  screen(ctx);
  const at = (x: number, z: number) => { const s = cam.F / (z - (cam.z ?? 0) + DIST); return [W / 2 + (x - cam.x) * s, cam.horizon + cam.hc * s] as const; };
  const [, yb] = at(0, zBack);
  ctx.fillStyle = shade(c, 0.04); ctx.fillRect(0, Math.max(0, yb), W, H);
  ctx.strokeStyle = rgba(p.accent, 0.16); ctx.lineWidth = 2;
  for (let z = -1200; z <= zBack; z += 260) { const [, y] = at(0, z); if (y < H + 50 && y > -50) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); } }
  for (let x = -3900; x <= 3900; x += 300) { const [x1, y1] = at(x, zBack), [x2, y2] = at(x, -1700); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  for (let z = -1100; z <= zBack; z += 520) for (let x = -3600; x <= 3600; x += 600) { const [mx, my] = at(x + 150 * ((z / 520) % 2 ? 1 : 0), z + 130), s = cam.F / (z + 130 - (cam.z ?? 0) + DIST); if (my > yb && my < H) { ctx.strokeStyle = rgba(p.accent, 0.14); ctx.beginPath(); ctx.ellipse(mx, my, 70 * s, 18 * s, 0, 0, TAU); ctx.stroke(); } }
  const g = ctx.createLinearGradient(0, yb, 0, H); g.addColorStop(0, rgba(p.skyBot, 0.25)); g.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = g; ctx.fillRect(0, Math.max(0, yb), W, H);
}

// ---------------------------------------------------------------- props that belong to a scene
export function throne(ctx: Ctx, x: number, y: number, s: number, gold: string) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = goldFill(ctx, -260, -700, 260, 0, gold);
  ctx.beginPath(); ctx.moveTo(-200, 0); ctx.lineTo(-200, -520); ctx.quadraticCurveTo(-200, -760, 0, -800); ctx.quadraticCurveTo(200, -760, 200, -520); ctx.lineTo(200, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a1f2a'; ctx.beginPath(); ctx.moveTo(-150, -260); ctx.lineTo(-150, -520); ctx.quadraticCurveTo(-150, -700, 0, -730); ctx.quadraticCurveTo(150, -700, 150, -520); ctx.lineTo(150, -260); ctx.closePath(); ctx.fill();
  ctx.fillStyle = goldFill(ctx, -280, -320, 280, -200, gold); ctx.fillRect(-270, -300, 540, 80);
  for (const sx of [-1, 1]) { ctx.fillRect(sx * 250 - 30, -300, 60, 300); ctx.beginPath(); ctx.arc(sx * 250, -330, 40, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#c8283c'; ctx.beginPath(); ctx.arc(0, -640, 22, 0, TAU); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- scenes
// library scenes and moods join the vocabularies (and the palette table) while their library is active
joinVocabulary('scenes', (k, d) => { (SCENES as Record<string, string>)[k] = d.about || k; }, (k) => { delete (SCENES as Record<string, string>)[k]; });
joinVocabulary('moods', (k, d) => { (MOODS as Record<string, string>)[k] = d.about || k; (PALETTES as Record<string, Pal>)[k] = { ...d, sunY: d.sun === 'moon' ? -900 : -600 }; }, (k) => { delete (MOODS as Record<string, string>)[k]; delete (PALETTES as Record<string, Pal>)[k]; });
const FLOOR: Partial<Record<Scene, (p: Pal) => string>> = {
  palace: (p) => p.ground, throne: (p) => p.ground, temple: (p) => p.ground, forest: (p) => mix(p.ground, '#3a4a2a', 0.25), ashram: (p) => mix(p.ground, '#3a4a2a', 0.2),
  lanka: (p) => mix(p.ground, '#c9a46a', 0.15), ocean: (p) => mix(p.ground, '#1f4a6a', 0.3), battlefield: (p) => mix(p.ground, '#7a5a3a', 0.3), kailash: (p) => mix(p.ground, '#dfe6f0', 0.45),
  mountain: (p) => shade(p.near, -0.1), river: (p) => mix(p.ground, '#b89a6a', 0.2), village: (p) => mix(p.ground, '#5a5a2a', 0.3), heaven: (p) => mix(p.light, '#ffffff', 0.5),
  underworld: () => '#2a0c06', underwater: (p) => mix(p.ground, '#2f6a68', 0.7), cave: (p) => mix(shade(p.ground, -0.05), '#4a3a30', 0.3), void: (p) => shade(p.ground, 0.05),
};
/** Everything behind the characters. */
export function drawBack(ctx: Ctx, scene: Scene, mood: Mood, cam: Cam, t: number) {
  const p = PALETTES[mood] ?? PALETTES.dawn;
  const libScene = LIB.scenes.get(scene);
  sky(ctx, p, cam, libScene ? (libScene.kind === 'sky' ? null : mix(libScene.ground, p.ground, 0.25)) : FLOOR[scene]?.(p) ?? null);
  const night = mood === 'night' || mood === 'cosmic';
  if (night || scene === 'cosmos') stars(ctx, cam, t, scene === 'cosmos' ? 260 : 140);
  setView.base = view.base;
  if (libScene) { // a place designed for an earlier story (story library)
    if (libScene.kind !== 'interior' && libScene.kind !== 'cave') celestial(ctx, p, cam, t, 260);
    if (libScene.backdrop === 'hills') hills(ctx, cam, p.far, -40, 240, scene.length, 0.12, 320);
    if (libScene.kind === 'cave') { screen(ctx); ctx.fillStyle = '#140e0c'; ctx.fillRect(0, 0, W, Math.max(0, cam.horizon)); }
    if (libScene.floor === 'tiles') floorTiles(ctx, cam, p, libScene.ground, 3000);
    drawLibSet(ctx, libScene, p, cam, t);
    return;
  }
  switch (scene) {
    case 'palace': case 'throne': case 'temple':
      floorTiles(ctx, cam, p, p.ground, 3000);
      drawSet(ctx, scene, p, cam, t, mood);
      break;
    case 'forest': case 'ashram': case 'battlefield': case 'village': case 'river':
      celestial(ctx, p, cam, t, scene === 'battlefield' ? 300 : 320);
      if (scene !== 'river') hills(ctx, cam, p.far, -40, 240, scene.length, 0.12, 320);
      drawSet(ctx, scene, p, cam, t, mood);
      break;
    case 'underwater': {
      screen(ctx);
      const top = mix('#4fb8b4', p.skyBot, 0.18), deep = mix('#0d3f55', p.skyTop, 0.2), hz = Math.max(0, cam.horizon);
      const g = ctx.createLinearGradient(0, 0, 0, hz + 60); g.addColorStop(0, top); g.addColorStop(1, deep); ctx.fillStyle = g; ctx.fillRect(0, 0, W, hz + 4);
      const fl = ctx.createLinearGradient(0, hz, 0, H); fl.addColorStop(0, deep); fl.addColorStop(1, rgba(deep, 0)); ctx.fillStyle = fl; ctx.fillRect(0, hz, W, H - hz);
      // the bright skin of the surface, seen from below, and the light that falls through it
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 4; k++) { ctx.strokeStyle = `rgba(220,255,245,${0.26 - k * 0.05})`; ctx.lineWidth = 10 - k * 2; ctx.beginPath(); for (let x = -20; x <= W + 20; x += 30) { const y = 34 + k * 34 + Math.sin(x * 0.013 + t * 1.3 + k * 2) * 13 + Math.sin(x * 0.031 - t * 0.9) * 6; if (x < 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke(); }
      for (let i = 0; i < 6; i++) { const x = 90 + i * 190 + Math.sin(t * 0.4 + i * 1.9) * 60, w = 60 + (i % 3) * 34; const r = ctx.createLinearGradient(0, 0, 0, H * 0.8); r.addColorStop(0, `rgba(190,255,235,${0.17 + 0.06 * Math.sin(t * 0.8 + i)})`); r.addColorStop(1, 'rgba(190,255,235,0)'); ctx.fillStyle = r; ctx.beginPath(); ctx.moveTo(x - w * 0.5, 0); ctx.lineTo(x + w * 0.5, 0); ctx.lineTo(x + w * 1.5 - 160, H * 0.8); ctx.lineTo(x - w * 1.2 - 160, H * 0.8); ctx.closePath(); ctx.fill(); }
      ctx.restore();
      // river weed, swaying, and stones on the bed
      layer(ctx, cam, 0.62); ctx.lineCap = 'round';
      for (let i = 0; i < 34; i++) { const x = (i - 17) * 150 + (i * 53) % 70, h = 260 + (i * 97) % 420; ctx.strokeStyle = shade(mix('#1f6a4c', deep, 0.35), ((i % 4) - 1.5) * 0.08); ctx.lineWidth = 24; ctx.beginPath(); ctx.moveTo(x, 40); ctx.bezierCurveTo(x + Math.sin(t * 0.9 + i) * 40, -h * 0.35, x - Math.sin(t * 0.9 + i + 0.8) * 70, -h * 0.7, x + Math.sin(t * 0.9 + i + 1.6) * 90, -h); ctx.stroke(); }
      layer(ctx, cam, 1);
      for (let i = 0; i < 26; i++) { const x = (i - 13) * 170 + (i * 71) % 90, y = 30 + (i * 137) % 330; ctx.fillStyle = shade(mix(p.ground, '#3f7a74', 0.6), ((i % 3) - 1) * 0.1); ctx.beginPath(); ctx.ellipse(x, y, 46 + (i % 4) * 16, 16 + (i % 3) * 5, 0, 0, TAU); ctx.fill(); }
      break;
    }
    case 'lanka': case 'ocean': case 'sky':
      celestial(ctx, p, cam, t, scene === 'lanka' ? -300 : 220);
      if (scene !== 'sky') clouds(ctx, cam, p, t, -900, 0.3, 5, 0.12, 5);
      drawSet(ctx, scene, p, cam, t, mood);
      break;
    case 'kailash': case 'mountain':
      celestial(ctx, scene === 'kailash' && p.sun === 'sun' ? { ...p, sun: 'moon' } : p, cam, t, 280);
      drawSet(ctx, scene, p, cam, t, mood);
      break;
    case 'heaven':
      screen(ctx); glowCircle(ctx, W / 2, H * 0.3, 900, p.light, 0.25);
      drawSet(ctx, scene, p, cam, t, mood);
      break;
    case 'cave': case 'underworld': {
      screen(ctx);
      const g = ctx.createLinearGradient(0, 0, 0, Math.max(10, cam.horizon)); g.addColorStop(0, scene === 'cave' ? '#140e0c' : '#1a0604'); g.addColorStop(1, scene === 'cave' ? shade(p.near, -0.4) : '#3a0c06');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, Math.max(0, cam.horizon));
      drawSet(ctx, scene, p, cam, t, mood);
      break;
    }
    case 'cosmos': {
      screen(ctx);
      galaxy(ctx, W * 0.5, H * 0.32, t, p);
      for (const [x, y, r, c] of [[160, 300, 260, '#7a3ab8'], [900, 700, 340, '#3a5ab8'], [300, 1200, 300, '#b83a8a']] as const) glowCircle(ctx, x, y, r, c, 0.22);
      break;
    }
    case 'heaven': {
      glowCircle(ctx, W / 2, H * 0.3, 900, p.light, 0.25);
      layer(ctx, cam, 0.15); city(ctx, -80, { ...p, near: mix(p.accent, '#ffffff', 0.2) }, false, 0.7);
      clouds(ctx, cam, { ...p, light: '#ffffff' }, t, -60, 0.9, 17, 0.35, 10);
      ground(ctx, cam, p, mix(p.light, '#ffffff', 0.5));
      clouds(ctx, cam, { ...p, light: '#ffffff' }, t, 60, 0.95, 19, 1, 8);
      break;
    }
    case 'underworld': {
      layer(ctx, cam, 0.3);
      ctx.fillStyle = '#1a0806'; ctx.fillRect(-3000, -2400, 6000, 2400);
      glowCircle(ctx, 0, -100, 1100, '#ff5a1a', 0.35);
      peaks(ctx, cam, { ...p, far: '#2a0c08', mid: '#1a0705' }, -20, 0.9, 0.4, 21, false, true);
      ground(ctx, cam, p, '#200a06');
      layer(ctx, cam, 1);
      ctx.fillStyle = 'rgba(255,110,40,0.35)'; for (let i = -6; i <= 6; i++) { ctx.beginPath(); ctx.ellipse(i * 330, 140 + (i % 2) * 40, 120, 14, 0, 0, TAU); ctx.fill(); }
      break;
    }
    case 'sky': {
      celestial(ctx, p, cam, t, 240);
      clouds(ctx, cam, p, t, -700, 0.45, 41, 0.15, 7);
      clouds(ctx, cam, p, t, 0, 0.55, 43, 0.35, 9);
      clouds(ctx, cam, p, t, 500, 0.7, 47, 0.6, 9);
      break;
    }
    case 'cave': {
      celestial(ctx, p, cam, t, 0);
      hills(ctx, cam, p.far, -20, 200, 12, 0.2);
      ground(ctx, cam, p, shade(p.ground, -0.1));
      layer(ctx, cam, 0.9);
      ctx.fillStyle = shade(p.near, -0.3);
      ctx.beginPath(); ctx.moveTo(-2200, 400); ctx.lineTo(-2200, -2600); ctx.lineTo(2200, -2600); ctx.lineTo(2200, 400); ctx.lineTo(820, 400);
      ctx.bezierCurveTo(820, -500, 600, -1250, 0, -1300); ctx.bezierCurveTo(-600, -1250, -820, -500, -820, 400); ctx.closePath(); ctx.fill();
      break;
    }
    default: { // void
      screen(ctx);
      glowCircle(ctx, W / 2, H * 0.45, 900, p.light, 0.22);
      layer(ctx, cam, 1);
      const g = ctx.createLinearGradient(0, -200, 0, 500); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, rgba(shade(p.ground, -0.3), 0.85));
      ctx.fillStyle = g; ctx.fillRect(-3000, -200, 6000, 3000);
      ctx.fillStyle = rgba(p.light, 0.08); ctx.beginPath(); ctx.ellipse(0, 0, 900, 70, 0, 0, TAU); ctx.fill();
    }
  }
}

/** Things in front of the characters (fog, vignette). */
export function drawFront(ctx: Ctx, scene: Scene, mood: Mood, cam: Cam, t: number) {
  const p = PALETTES[mood] ?? PALETTES.dawn;
  setView.base = view.base;
  if (scene !== 'underwater') drawParticles(ctx, scene, mood, cam, t, p);
  screen(ctx);
  if (scene === 'underwater') { // everything is seen through water: a blue-green veil, and bubbles rising in front
    ctx.fillStyle = 'rgba(30,120,130,0.2)'; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 34; i++) { const sp = 90 + (i * 37) % 130, y = H - ((t * sp + i * 211) % (H + 120)), x = (i * 173) % W + Math.sin(t * 1.6 + i) * 18, r = 4 + (i * 7) % 13; ctx.strokeStyle = 'rgba(225,255,250,0.6)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.22, 0, TAU); ctx.fill(); }
  }
  // low fog band and a soft vignette: the reference channels' "paper theatre" depth
  const g = ctx.createLinearGradient(0, H * 0.55, 0, H);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.55, rgba(shade(p.ground, -0.5), 0.35)); g.addColorStop(1, rgba(shade(p.ground, -0.6), 0.72));
  ctx.fillStyle = g; ctx.fillRect(0, H * 0.55, W, H * 0.45);
  const v = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.3, W / 2, H * 0.45, H * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.4)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}

function shadePal(p: Pal, k: number): Pal { return { ...p, far: shade(p.far, k), mid: shade(p.mid, k), near: shade(p.near, k) }; }
function grass(ctx: Ctx, cam: Cam, p: Pal, t: number) {
  layer(ctx, cam, 1);
  const r = new R(5);
  ctx.strokeStyle = rgba(shade(p.near, 0.1), 0.8); ctx.lineWidth = 4;
  for (let i = 0; i < 70; i++) { const x = r.r(-1800, 1800), y = r.r(20, 260), h = r.r(20, 46), sw = Math.sin(t * 1.5 + x) * 5; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + sw, y - h * 0.6, x + sw * 2, y - h); ctx.moveTo(x + 8, y); ctx.quadraticCurveTo(x + 10 + sw, y - h * 0.5, x + 16 + sw * 2, y - h * 0.8); ctx.stroke(); }
}
function hut(ctx: Ctx, x: number, y: number, s: number, p: Pal) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = shade(p.mid, 0.1); ctx.fillRect(-220, -300, 440, 300);
  ctx.fillStyle = shade(p.near, -0.2); ctx.fillRect(-60, -200, 120, 200);
  ctx.fillStyle = mix(p.mid, '#c9a46a', 0.35);
  ctx.beginPath(); ctx.moveTo(-290, -280); ctx.quadraticCurveTo(0, -620, 290, -280); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rgba(shade(p.near, -0.3), 0.4); ctx.lineWidth = 4; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(-250 + i * 18, -300 - i * 40); ctx.lineTo(250 - i * 18, -300 - i * 40); ctx.stroke(); }
  ctx.restore();
}
function sea(ctx: Ctx, cam: Cam, p: Pal, t: number, top: number, par: number, river = false) {
  layer(ctx, cam, par);
  const c = river ? mix(p.skyBot, '#3a6a8a', 0.35) : mix(p.skyBot, '#1f4a6a', 0.45);
  const g = ctx.createLinearGradient(0, top, 0, top + 400); g.addColorStop(0, shade(c, 0.15)); g.addColorStop(1, shade(c, -0.35));
  ctx.fillStyle = g; ctx.fillRect(-3200, top, 6400, 1600);
  ctx.strokeStyle = rgba(p.light, 0.25); ctx.lineWidth = 3;
  for (let i = 0; i < 14; i++) { const y = top + 14 + i * i * 2.4; for (let x = -3000 + ((t * 30 + i * 70) % 300); x < 3000; x += 300) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 60 + i * 6, y); ctx.stroke(); } }
  if (p.sun !== 'none') { ctx.fillStyle = rgba(p.light, 0.18); ctx.beginPath(); ctx.ellipse(220, top + 60, 220, 40, 0, 0, TAU); ctx.fill(); }
}
function city(ctx: Ctx, base: number, p: Pal, golden: boolean, s = 1) {
  const r = new R(77);
  const c = golden ? mix(p.far, '#e8b84a', 0.45) : p.near;
  for (let i = 0; i < 26; i++) {
    const x = -2400 + i * 190 + r.r(-40, 40), w = r.r(80, 170) * s, h = r.r(250, 720) * s;
    ctx.fillStyle = shade(c, r.r(-0.15, 0.1));
    ctx.fillRect(x - w / 2, base - h, w, h);
    ctx.beginPath(); ctx.moveTo(x - w * 0.62, base - h); ctx.quadraticCurveTo(x - w * 0.5, base - h - w * 0.9, x, base - h - w * 1.3); ctx.quadraticCurveTo(x + w * 0.5, base - h - w * 0.9, x + w * 0.62, base - h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba(p.light, golden ? 0.5 : 0.25); for (let k = 0; k < 4; k++) ctx.fillRect(x - w * 0.2, base - h + 40 + k * 60, w * 0.12, 26);
  }
}
function spires(ctx: Ctx, base: number, p: Pal) {
  const r = new R(91);
  for (let i = 0; i < 12; i++) {
    const x = -1900 + i * 340 + r.r(-60, 60), h = r.r(260, 560), w = h * 0.36;
    ctx.fillStyle = shade(p.far, r.r(-0.1, 0.08));
    ctx.beginPath(); ctx.moveTo(x - w, base); ctx.quadraticCurveTo(x - w * 0.9, base - h * 0.7, x, base - h); ctx.quadraticCurveTo(x + w * 0.9, base - h * 0.7, x + w, base); ctx.closePath(); ctx.fill();
    ctx.fillStyle = p.accent; ctx.beginPath(); ctx.moveTo(x, base - h - 50); ctx.lineTo(x + 26, base - h - 36); ctx.lineTo(x, base - h - 24); ctx.closePath(); ctx.fill();
  }
}
function ghats(ctx: Ctx, base: number, p: Pal) {
  for (let i = 0; i < 6; i++) { ctx.fillStyle = shade(p.mid, 0.08 - i * 0.03); ctx.fillRect(-3000, base - 120 + i * 20, 6000, 20); }
}
function army(ctx: Ctx, base: number, p: Pal, t: number) {
  const r = new R(57);
  for (let row = 0; row < 3; row++) {
    const y = base + row * 20, c = shade(p.far, -0.15 - row * 0.1), s = 0.5 + row * 0.18;
    for (let i = 0; i < 46; i++) {
      const x = -2300 + i * 100 + r.r(-30, 30) + row * 40;
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y - 150 * s, 22 * s, 0, TAU); ctx.fill(); ctx.fillRect(x - 24 * s, y - 130 * s, 48 * s, 130 * s);
      ctx.strokeStyle = c; ctx.lineWidth = 5 * s; ctx.beginPath(); ctx.moveTo(x + 30 * s, y); ctx.lineTo(x + 30 * s, y - 320 * s); ctx.stroke();
      if (i % 6 === 0) { ctx.fillStyle = rgba(p.accent, 0.6); ctx.beginPath(); ctx.moveTo(x + 30 * s, y - 320 * s); ctx.lineTo(x + 110 * s + Math.sin(t * 2 + i) * 6, y - 290 * s); ctx.lineTo(x + 30 * s, y - 260 * s); ctx.closePath(); ctx.fill(); }
    }
  }
}
function banner(ctx: Ctx, x: number, y: number, p: Pal, t: number) {
  ctx.strokeStyle = shade(p.near, -0.2); ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 1300); ctx.stroke();
  ctx.fillStyle = mix('#c8283c', p.mid, 0.3);
  ctx.beginPath(); ctx.moveTo(x, y - 1290);
  for (let i = 0; i <= 10; i++) ctx.lineTo(x + i * 32, y - 1290 + Math.sin(t * 3 + i * 0.6) * 14 + i * 4);
  for (let i = 10; i >= 0; i--) ctx.lineTo(x + i * 32, y - 1050 + Math.sin(t * 3 + i * 0.6) * 14 + i * 2);
  ctx.closePath(); ctx.fill();
}
function peaks(ctx: Ctx, cam: Cam, p: Pal, base: number, s: number, par: number, seed: number, snow: boolean, jag = false) {
  layer(ctx, cam, par);
  const r = new R(seed);
  for (let i = 0; i < 9; i++) {
    const x = -2400 + i * 600 + r.r(-120, 120), h = r.r(700, 1300) * s, w = r.r(500, 760) * s;
    ctx.fillStyle = shade(par > 0.2 ? p.mid : p.far, r.r(-0.08, 0.06));
    ctx.beginPath(); ctx.moveTo(x - w, base);
    if (jag) { for (let k = 0; k < 5; k++) ctx.lineTo(x - w + (k + 0.5) * w * 0.4, base - h * (0.5 + 0.5 * r.n())); }
    ctx.lineTo(x, base - h); ctx.lineTo(x + w, base); ctx.closePath(); ctx.fill();
    if (snow) {
      ctx.fillStyle = 'rgba(240,244,250,0.92)';
      ctx.beginPath(); ctx.moveTo(x, base - h); ctx.lineTo(x + w * 0.3, base - h * 0.7); ctx.lineTo(x + w * 0.14, base - h * 0.74); ctx.lineTo(x, base - h * 0.66); ctx.lineTo(x - w * 0.16, base - h * 0.75); ctx.lineTo(x - w * 0.3, base - h * 0.7); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = rgba(p.light, 0.12); ctx.beginPath(); ctx.moveTo(x, base - h); ctx.lineTo(x - w, base); ctx.lineTo(x - w * 0.6, base); ctx.closePath(); ctx.fill();
    }
  }
}
function galaxy(ctx: Ctx, x: number, y: number, t: number, p: Pal) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(t * 0.03);
  for (let arm = 0; arm < 3; arm++) {
    for (let i = 0; i < 70; i++) {
      const a = arm * (TAU / 3) + i * 0.09, r = i * 7;
      glowCircle(ctx, Math.cos(a) * r, Math.sin(a) * r * 0.55, 40 - i * 0.3, i % 3 ? '#b88aff' : '#ffd9a0', 0.08);
    }
  }
  glowCircle(ctx, 0, 0, 200, '#fff0d0', 0.5);
  ctx.restore();
}
function bell(ctx: Ctx, x: number, y: number, t: number) {
  const a = Math.sin(t * 1.4 + x) * 0.06;
  ctx.save(); ctx.translate(x, y - 300); ctx.rotate(a);
  ctx.strokeStyle = 'rgba(200,170,110,0.8)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, -500); ctx.lineTo(0, 300); ctx.stroke();
  ctx.fillStyle = goldFill(ctx, -50, 300, 50, 400, '#d9a43a');
  ctx.beginPath(); ctx.moveTo(-26, 300); ctx.quadraticCurveTo(-34, 380, -60, 400); ctx.lineTo(60, 400); ctx.quadraticCurveTo(34, 380, 26, 300); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function diya(ctx: Ctx, x: number, y: number, t: number) {
  ctx.fillStyle = '#9a4a22'; ctx.beginPath(); ctx.ellipse(x, y, 30, 12, 0, 0, Math.PI); ctx.fill();
  flame(ctx, x, y - 4, 0.6, t);
}
