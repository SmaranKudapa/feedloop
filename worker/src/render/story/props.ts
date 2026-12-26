import { drawLibProp } from './library.js';
import type { SKRSContext2D } from '@napi-rs/canvas';
import type { Prop } from '../../story/script.js';
import { mix, rgba, shade } from './color.js';
import { flame, glowCircle, goldFill } from './items.js';
import { throne, PALETTES, type Pal } from './scenes.js';
import { heldDraw } from './rig.js';
import { LIB } from './library.js';
import { drawBoulder, drawCow, drawDeer, drawHorse, drawLotus, drawMountain, drawSerpent, LOTUS_DECK, SERPENT_DECK, SERPENT_TOP } from './creatures.js';
import { inked, ink } from './ink.js';
import { propTree } from './sets.js';

type Ctx = SKRSContext2D;
const TAU = Math.PI * 2;

/**
 * A war chariot (ratha) in side view, facing +x (owner, Dec 14 2026: a chariot must look like a chariot, and someone
 * in it must stand IN it, not on a platform). The car's floor is 300 up; a rider stands on it between the BACK part
 * (flag pole, far wheel, the far wall of the car) and the FRONT part (the near wall, which covers his legs to mid
 * thigh, the near wheel and the yoke pole). Wheels turn only when the chariot moves (spin); the flag always waves (t).
 */
export function drawChariot(ctx: Ctx, pal: Pal, spin: number, part: 'back' | 'front' | 'all', t = 0, long = false) {
  // long: a car for two (the warrior and his charioteer), stretched front to back; wheels stay round
  const K = long ? 1.75 : 1, X = (x: number) => x * K;
  const INK = '#24151c', wood = '#6b3f22', gold = pal.accent;
  const wheel = (cx: number, cy: number, r: number, dark: number) => {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(spin);
    ctx.strokeStyle = INK; ctx.lineWidth = 30; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    ctx.strokeStyle = shade(wood, dark); ctx.lineWidth = 22; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    ctx.strokeStyle = shade(gold, dark - 0.1); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, r - 13, 0, TAU); ctx.stroke();
    ctx.strokeStyle = shade(wood, dark - 0.05); ctx.lineWidth = 11;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 26, Math.sin(a) * 26); ctx.lineTo(Math.cos(a) * (r - 12), Math.sin(a) * (r - 12)); ctx.stroke(); }
    ctx.fillStyle = shade(gold, dark); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, 30, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.restore();
  };
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (part !== 'front') {
    // flag pole and pennant behind the rider
    ctx.strokeStyle = INK; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(X(-205), -300); ctx.lineTo(X(-205), -1330); ctx.stroke();
    ctx.strokeStyle = shade(wood, 0.1); ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(X(-205), -300); ctx.lineTo(X(-205), -1330); ctx.stroke();
    const w = Math.sin(t * 3) * 14;
    ctx.fillStyle = '#c8283c'; ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(X(-205), -1320); ctx.quadraticCurveTo(X(-110), -1300 + w, X(-20), -1265 + w * 1.4); ctx.quadraticCurveTo(X(-110), -1240 + w, X(-205), -1200); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = gold; ctx.beginPath(); ctx.arc(X(-205), -1340, 16, 0, TAU); ctx.fill(); ctx.stroke();
    wheel(X(40), -185, 175, -0.35); // the far wheel
    // the far wall of the car and its floor
    ctx.fillStyle = shade(gold, -0.45); ctx.strokeStyle = INK; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(X(-240), -290); ctx.lineTo(X(-240), -560); ctx.quadraticCurveTo(X(0), -600, X(225), -660); ctx.lineTo(X(225), -290); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = shade(wood, -0.2); ctx.fillRect(X(-245), -312, X(475), 26); ctx.strokeRect(X(-245), -312, X(475), 26);
  }
  if (part !== 'back') {
    // the yoke pole running forward to where the horses would be harnessed
    ctx.strokeStyle = INK; ctx.lineWidth = 20; ctx.beginPath(); ctx.moveTo(X(200), -250); ctx.quadraticCurveTo(X(450), -250, X(640), -350); ctx.stroke();
    ctx.strokeStyle = wood; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(X(200), -250); ctx.quadraticCurveTo(X(450), -250, X(640), -350); ctx.stroke();
    // the near wall: gold, with a carved band, curving up at the front
    ctx.fillStyle = goldFill(ctx, X(-240), -640, X(230), -290, gold); ctx.strokeStyle = INK; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(X(-250), -285); ctx.lineTo(X(-250), -545); ctx.quadraticCurveTo(X(-10), -575, X(235), -665); ctx.quadraticCurveTo(X(250), -470, X(230), -285); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = shade(gold, -0.3); ctx.beginPath(); ctx.moveTo(X(-232), -470); ctx.quadraticCurveTo(X(0), -500, X(228), -560); ctx.lineTo(X(229), -525); ctx.quadraticCurveTo(X(0), -465, X(-232), -440); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c8283c'; for (const x of (long ? [-300, -180, -60, 60, 180, 300] : [-170, -60, 50, 160])) { ctx.beginPath(); ctx.arc(x, -380, 15, 0, TAU); ctx.fill(); ctx.stroke(); }
    wheel(X(-10), -180, 180, 0); // the near wheel
  }
  ctx.restore();
}

/**
 * Props someone can stand (or sit) on: how high their feet are. The rider stands ON the thing (Krishna on Kaliya's hoods,
 * Lakshmi on her lotus); what must cover their feet is drawn after them (part 'front').
 */
export const DECKS: Partial<Record<Prop, number>> = { serpent: SERPENT_DECK, lotus: LOTUS_DECK, boulder: 325, mountain: 742 };
/** Draws a prop with its base at (0,0) in world units (the caller translates/scales). gait: 0 standing, 1 walking, 2 running (animals). */
export function drawProp(ctx0: Ctx, p: Prop, pal: Pal, t: number, o: { gait?: number; ridden?: boolean; part?: 'all' | 'back' | 'front' } = {}) {
  if (drawLibProp(ctx0, p, pal, t)) return; // an object from the story library
  // the smaller things get the same ink outline as the characters
  const INKED = ['shivling', 'yagna', 'sandals', 'kalash', 'throne', 'bridge', 'diyas'];
  const ctx = INKED.includes(p) ? inked(ctx0) : ctx0;
  const w0 = ink.width; ink.width = 5;
  try { propBody(ctx, p, pal, t, o); } finally { ink.width = w0; }
}
function propBody(ctx: Ctx, p: Prop, pal: Pal, t: number, o: { gait?: number; ridden?: boolean; part?: 'all' | 'back' | 'front' }) {
  ctx.save();
  switch (p) {
    case 'mountain': drawMountain(ctx, pal, t); break;
    case 'tree': propTree(ctx, pal, t); break;
    case 'deer': drawDeer(ctx, t, o.gait ?? 0); break;
    case 'cow': drawCow(ctx, t, o.gait ?? 0, pal.accent); break;
    case 'horse': drawHorse(ctx, t, o.gait ?? 0, pal.accent); break;
    case 'serpent': drawSerpent(ctx, t, o.ridden); break;
    case 'boulder': drawBoulder(ctx, pal); break;
    case 'lotus': drawLotus(ctx, t, o.part ?? 'all'); break;
    case 'shivling': {
      ctx.fillStyle = goldFill(ctx, -200, -40, 200, 40, '#6a6a72');
      ctx.beginPath(); ctx.ellipse(0, -40, 200, 46, 0, 0, TAU); ctx.fill(); ctx.fillRect(-200, -40, 200 * 2, 40);
      ctx.beginPath(); ctx.moveTo(200, -40); ctx.lineTo(300, -30); ctx.lineTo(290, -10); ctx.lineTo(200, -10); ctx.fill();
      const g = ctx.createLinearGradient(-80, 0, 80, 0); g.addColorStop(0, '#5a5a62'); g.addColorStop(0.4, '#8a8a94'); g.addColorStop(1, '#3a3a42');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-80, -60); ctx.lineTo(-80, -230); ctx.quadraticCurveTo(0, -330, 80, -230); ctx.lineTo(80, -60); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(246,239,224,0.9)'; ctx.lineWidth = 6; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-60, -210 + i * 22); ctx.lineTo(60, -210 + i * 22); ctx.stroke(); }
      ctx.fillStyle = '#d42a2a'; ctx.beginPath(); ctx.arc(0, -232, 9, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e8b84a'; for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.arc(i * 40, -46, 9, 0, TAU); ctx.fill(); }
      break;
    }
    case 'chariot': drawChariot(ctx, pal, 0, 'all', t); break;
    case 'yagna': {
      ctx.fillStyle = mix(pal.mid, '#b5623c', 0.75);
      ctx.beginPath(); ctx.moveTo(-180, 0); ctx.lineTo(-140, -110); ctx.lineTo(140, -110); ctx.lineTo(180, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(40,16,10,0.45)'; ctx.lineWidth = 4; for (const y of [-28, -56, -84]) { ctx.beginPath(); ctx.moveTo(-180 - y * 0.36, y); ctx.lineTo(180 + y * 0.36, y); ctx.stroke(); }
      ctx.fillStyle = mix(pal.mid, '#dc9a62', 0.8); ctx.fillRect(-150, -130, 300, 24);
      for (const [x, s] of [[-60, 1.6], [10, 2.2], [70, 1.5]]) flame(ctx, x, -130, s, t + x);
      break;
    }
    case 'diyas': {
      for (let i = -4; i <= 4; i++) { ctx.fillStyle = '#9a4a22'; ctx.beginPath(); ctx.ellipse(i * 90, 0, 30, 12, 0, 0, Math.PI); ctx.fill(); flame(ctx, i * 90, -4, 0.6, t + i); }
      break;
    }
    case 'sun': {
      glowCircle(ctx, 0, -300, 700, '#ffcf6a', 0.55);
      ctx.save(); ctx.translate(0, -300); ctx.rotate(t * 0.1);
      ctx.fillStyle = 'rgba(255,214,120,0.6)'; for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; ctx.beginPath(); ctx.moveTo(Math.cos(a - 0.05) * 270, Math.sin(a - 0.05) * 270); ctx.lineTo(Math.cos(a) * 380, Math.sin(a) * 380); ctx.lineTo(Math.cos(a + 0.05) * 270, Math.sin(a + 0.05) * 270); ctx.fill(); }
      ctx.restore();
      const g = ctx.createRadialGradient(-60, -360, 30, 0, -300, 270); g.addColorStop(0, '#fff6d0'); g.addColorStop(0.6, '#ffc24a'); g.addColorStop(1, '#f07a2a');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -300, 260, 0, TAU); ctx.fill();
      break;
    }
    case 'moon': {
      glowCircle(ctx, 0, -300, 450, '#dfe6ff', 0.35);
      ctx.fillStyle = '#f2efe2'; ctx.beginPath(); ctx.arc(0, -300, 200, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(170,165,150,0.35)'; for (const [x, y, r] of [[-60, -340, 40], [50, -260, 30], [70, -370, 22], [-30, -220, 18]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
      break;
    }
    case 'planets': {
      const cols = ['#ffb43a', '#e8e6f0', '#d9572f', '#6ab86a', '#f2d36a', '#f0e6d0', '#3a4a8a', '#7a6a8a', '#8a5a4a'];
      cols.forEach((c, i) => { const a = (i / 9) * TAU + t * 0.25, x = Math.cos(a) * 320, y = -420 + Math.sin(a) * 200; glowCircle(ctx, x, y, 80, c, 0.5); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, 34, 0, TAU); ctx.fill(); });
      break;
    }
    case 'kundli': {
      ctx.translate(0, -420); const s = 300;
      ctx.fillStyle = 'rgba(10,8,12,0.55)'; ctx.fillRect(-s, -s, s * 2, s * 2);
      ctx.strokeStyle = pal.accent; ctx.lineWidth = 6; ctx.strokeRect(-s, -s, s * 2, s * 2);
      ctx.beginPath(); ctx.moveTo(-s, -s); ctx.lineTo(s, s); ctx.moveTo(s, -s); ctx.lineTo(-s, s); ctx.moveTo(0, -s); ctx.lineTo(s, 0); ctx.lineTo(0, s); ctx.lineTo(-s, 0); ctx.closePath(); ctx.stroke();
      ctx.fillStyle = rgba(pal.accent, 0.8); ctx.font = '600 34px Cinzel'; ctx.textAlign = 'center';
      const nums: [number, number, number][] = [[0, -150, 1], [-150, -250, 2], [-250, -150, 3], [-150, 0, 4], [-250, 150, 5], [-150, 250, 6], [0, 150, 7], [150, 250, 8], [250, 150, 9], [150, 0, 10], [250, -150, 11], [150, -250, 12]];
      for (const [x, y, n] of nums) ctx.fillText(String(n), x, y + 12);
      break;
    }
    case 'bridge': {
      for (let i = -8; i <= 8; i++) { const bob = Math.sin(t * 1.5 + i) * 6; ctx.fillStyle = shade('#8a7a6a', (i % 3) * 0.05); ctx.beginPath(); ctx.ellipse(i * 130, 40 + bob, 80, 34, 0, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(240,230,210,0.7)'; ctx.font = '600 26px NotoDeva'; ctx.textAlign = 'center'; ctx.fillText('राम', i * 130, 50 + bob); }
      break;
    }
    case 'ring': {
      ctx.translate(0, -380); glowCircle(ctx, 0, 0, 180, '#ffe08a', 0.6);
      ctx.strokeStyle = goldFill(ctx, -60, -60, 60, 60, '#e8b84a') as any; ctx.lineWidth = 22; ctx.beginPath(); ctx.ellipse(0, 0, 70, 56, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#5a7ac9'; ctx.beginPath(); ctx.arc(0, -64, 24, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = '600 22px NotoDeva'; ctx.textAlign = 'center'; ctx.fillText('राम', 0, 8);
      break;
    }
    case 'sandals': {
      for (const x of [-60, 60]) { ctx.fillStyle = goldFill(ctx, x - 40, -20, x + 40, 20, '#c99a4a'); ctx.beginPath(); ctx.ellipse(x, -14, 40, 110, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#e8b84a'; ctx.beginPath(); ctx.arc(x, -90, 14, 0, TAU); ctx.fill(); }
      glowCircle(ctx, 0, -40, 220, '#ffe08a', 0.35);
      break;
    }
    case 'big_bow': {
      ctx.lineWidth = 40; ctx.strokeStyle = goldFill(ctx, -600, 0, 600, 0, '#c99a4a') as any;
      ctx.beginPath(); ctx.moveTo(-620, -60); ctx.quadraticCurveTo(0, -360, 620, -60); ctx.stroke();
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(245,235,215,0.8)'; ctx.beginPath(); ctx.moveTo(-620, -60); ctx.lineTo(620, -60); ctx.stroke();
      ctx.fillStyle = '#6b3f22'; ctx.fillRect(-660, -40, 1320, 40);
      break;
    }
    case 'kalash': {
      ctx.translate(0, -60); glowCircle(ctx, 0, -90, 220, '#ffe08a', 0.45);
      ctx.fillStyle = goldFill(ctx, -100, -200, 100, 0, '#e8b84a');
      ctx.beginPath(); ctx.moveTo(-50, -200); ctx.quadraticCurveTo(-130, -120, -80, 0); ctx.lineTo(80, 0); ctx.quadraticCurveTo(130, -120, 50, -200); ctx.closePath(); ctx.fill();
      ctx.fillRect(-60, -230, 120, 30);
      ctx.fillStyle = '#3f7a3f'; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.ellipse(i * 24, -250, 14, 40, i * 0.4, 0, TAU); ctx.fill(); }
      break;
    }
    case 'book': {
      ctx.translate(0, -300); glowCircle(ctx, 0, 0, 300, '#ffe08a', 0.4);
      ctx.fillStyle = '#f2e6c8'; ctx.beginPath(); ctx.moveTo(0, -120); ctx.quadraticCurveTo(-120, -150, -240, -110); ctx.lineTo(-240, 110); ctx.quadraticCurveTo(-120, 70, 0, 100); ctx.quadraticCurveTo(120, 70, 240, 110); ctx.lineTo(240, -110); ctx.quadraticCurveTo(120, -150, 0, -120); ctx.fill();
      ctx.strokeStyle = 'rgba(120,80,40,0.45)'; ctx.lineWidth = 3; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(-210, -70 + i * 26); ctx.lineTo(-30, -70 + i * 26); ctx.moveTo(30, -70 + i * 26); ctx.lineTo(210, -70 + i * 26); ctx.stroke(); }
      break;
    }
    case 'throne': throne(ctx, 0, 0, 1, pal.accent); break;
  }
  ctx.restore();
}

/** Roughly how tall each built-in prop stands (to hold it by its middle). */
const PROP_H: Record<string, number> = { mountain: 780, shivling: 260, chariot: 700, tree: 1500, yagna: 200, diyas: 60, sun: 600, moon: 600, planets: 600, kundli: 200, bridge: 100, deer: 760, ring: 40, sandals: 30, big_bow: 520, lotus: 330, cow: 610, horse: 780, serpent: 1080, kalash: 230, boulder: 340, book: 80, throne: 900 };
export function propHeight(key: string) {
  const lp = LIB.props.get(key);
  if (lp) { let lo = 0; for (const sh of lp.shapes) { const ys = sh.pts ? sh.pts.map((q) => q[1]) : [sh.y ?? 0, (sh.y ?? 0) - (sh.ry ?? sh.r ?? 0)]; lo = Math.min(lo, ...ys); } return -lo; }
  return PROP_H[key] ?? 300;
}
// props held in a hand (or in both hands) are drawn centred on the grip
heldDraw.prop = (ctx, key, size, t) => {
  ctx.save(); ctx.scale(size, size); ctx.translate(0, propHeight(key) / 2);
  drawProp(ctx, key as Prop, PALETTES.day, t);
  ctx.restore();
  return true;
};

void SERPENT_TOP;
