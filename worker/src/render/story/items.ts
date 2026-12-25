import { drawLibItem } from './library.js';
import type { SKRSContext2D } from '@napi-rs/canvas';
import type { Item } from '../../story/characters.js';
import { rgba, shade } from './color.js';
import { noInk } from './ink.js';

type Ctx = SKRSContext2D;
const GOLD = '#e8b84a';
const TAU = Math.PI * 2;

export function goldFill(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, base = GOLD) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, shade(base, 0.45));
  g.addColorStop(0.45, base);
  g.addColorStop(1, shade(base, -0.35));
  return g;
}

/**
 * Draws a held item with its grip at (0,0), pointing "up" along -y (the caller rotates the context).
 * s = character scale (1 = a 900 px tall regular adult).
 */
/** Drawing switches set by the rig (a bow whose string is pulled back draws its string separately). */
export const itemFlags = { noString: false };
export function drawItem(ctx: Ctx, item: Item, s: number, t: number, gold = GOLD) {
  if (item === 'none') return;
  if (!BUILTIN_ITEMS.has(item) && drawLibItem(ctx, item, s, t, gold)) return; // a weapon or object from the story library
  ctx.save();
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  switch (item) {
    case 'bow': {
      // a tall recurve bow, gripped in the middle; string on the body side
      ctx.lineWidth = 14;
      ctx.strokeStyle = '#6b3f22';
      ctx.beginPath();
      ctx.moveTo(18, -300); ctx.bezierCurveTo(-70, -200, -70, 200, 18, 300);
      ctx.stroke();
      ctx.lineWidth = 6; ctx.strokeStyle = shade(gold, -0.1);
      ctx.beginPath(); ctx.moveTo(18, -300); ctx.bezierCurveTo(-70, -200, -70, 200, 18, 300); ctx.stroke();
      ctx.fillStyle = gold;
      for (const y of [-300, 300]) { ctx.beginPath(); ctx.arc(18, y, 9, 0, TAU); ctx.fill(); }
      if (!itemFlags.noString) { ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(245,235,215,0.85)'; ctx.beginPath(); ctx.moveTo(18, -300); ctx.lineTo(18, 300); ctx.stroke(); }
      ctx.fillStyle = '#8a2a1e'; ctx.fillRect(-58, -26, 22, 52);
      break;
    }
    case 'arrow': {
      ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(0, 120); ctx.lineTo(0, -200); ctx.stroke();
      ctx.fillStyle = '#c9ccd6';
      ctx.beginPath(); ctx.moveTo(0, -236); ctx.lineTo(12, -196); ctx.lineTo(-12, -196); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8e0d0';
      ctx.beginPath(); ctx.moveTo(0, 90); ctx.lineTo(14, 130); ctx.lineTo(0, 118); ctx.lineTo(-14, 130); ctx.closePath(); ctx.fill();
      break;
    }
    case 'gada': {
      // mace: gold handle, big ribbed head on top
      ctx.fillStyle = goldFill(ctx, -12, 0, 12, 0, shade(gold, -0.1));
      ctx.fillRect(-11, -230, 22, 300);
      ctx.fillStyle = shade(gold, -0.3);
      for (const y of [-40, 0, 40]) ctx.fillRect(-14, y - 4, 28, 8);
      ctx.beginPath(); ctx.arc(0, 78, 14, 0, TAU); ctx.fill();
      const hy = -300;
      const g = ctx.createRadialGradient(-26, hy - 26, 8, 0, hy, 82);
      g.addColorStop(0, shade(gold, 0.55)); g.addColorStop(0.5, gold); g.addColorStop(1, shade(gold, -0.45));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(0, hy, 72, 84, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = shade(gold, -0.4); ctx.lineWidth = 4;
      for (const k of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.ellipse(0, hy, 72 * Math.abs(Math.cos(k * 2.4)) + 4, 84, 0, -Math.PI / 2, Math.PI / 2); ctx.stroke(); }
      ctx.beginPath(); ctx.ellipse(0, hy, 72, 18, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = gold; ctx.beginPath(); ctx.moveTo(0, hy - 84 - 34); ctx.lineTo(12, hy - 80); ctx.lineTo(-12, hy - 80); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c8283c'; ctx.beginPath(); ctx.arc(0, hy, 10, 0, TAU); ctx.fill();
      break;
    }
    case 'trishul': {
      ctx.fillStyle = goldFill(ctx, -8, 0, 8, 0, '#cfc6b0');
      ctx.fillRect(-7, -360, 14, 560);
      ctx.strokeStyle = '#d8dbe4'; ctx.fillStyle = '#d8dbe4'; ctx.lineWidth = 12;
      ctx.beginPath(); ctx.moveTo(-70, -470); ctx.quadraticCurveTo(-74, -380, 0, -360); ctx.quadraticCurveTo(74, -380, 70, -470); ctx.stroke();
      for (const x of [-70, 70]) { ctx.beginPath(); ctx.moveTo(x - 10, -460); ctx.lineTo(x, -500); ctx.lineTo(x + 10, -460); ctx.closePath(); ctx.fill(); }
      ctx.beginPath(); ctx.moveTo(-10, -360); ctx.lineTo(0, -540); ctx.lineTo(10, -360); ctx.closePath(); ctx.fill();
      // damaru-less ribbon
      ctx.fillStyle = '#c8283c'; ctx.beginPath(); ctx.moveTo(-6, -350); ctx.quadraticCurveTo(-40 + Math.sin(t * 2) * 6, -300, -26, -250); ctx.lineTo(-6, -320); ctx.fill();
      break;
    }
    case 'chakra': {
      // Sudarshan chakra spinning above the finger
      ctx.translate(0, -70);
      ctx.rotate(t * 5);
      const glow = ctx.createRadialGradient(0, 0, 10, 0, 0, 110);
      glow.addColorStop(0, 'rgba(255,240,180,0.7)'); glow.addColorStop(1, 'rgba(255,200,80,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 110, 0, TAU); ctx.fill();
      ctx.fillStyle = gold;
      ctx.beginPath();
      for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; const r = i % 2 ? 50 : 64; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = shade(gold, -0.3); ctx.beginPath(); ctx.arc(0, 0, 40, 0, TAU); ctx.fill();
      ctx.strokeStyle = shade(gold, 0.5); ctx.lineWidth = 4;
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 38, Math.sin(a) * 38); ctx.stroke(); }
      ctx.fillStyle = shade(gold, 0.5); ctx.beginPath(); ctx.arc(0, 0, 10, 0, TAU); ctx.fill();
      break;
    }
    case 'conch': {
      ctx.translate(0, -36);
      const g = ctx.createLinearGradient(-30, -40, 30, 40);
      g.addColorStop(0, '#fffaf0'); g.addColorStop(1, '#d8cbb4');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(0, -62); ctx.bezierCurveTo(44, -40, 46, 30, 8, 52); ctx.bezierCurveTo(-30, 40, -40, -20, 0, -62); ctx.fill();
      ctx.strokeStyle = '#bfae92'; ctx.lineWidth = 3;
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(4, -10 + k * 18, 22 - k * 4, 0.2, 2.6); ctx.stroke(); }
      ctx.fillStyle = gold; ctx.fillRect(-4, 44, 16, 10);
      break;
    }
    case 'lotus': {
      ctx.strokeStyle = '#3f7a3f'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, 40); ctx.lineTo(0, -50); ctx.stroke();
      ctx.translate(0, -70);
      for (const [a, c] of [[-0.9, '#f2a6b8'], [0.9, '#f2a6b8'], [-0.45, '#f7bfcc'], [0.45, '#f7bfcc'], [0, '#fcd6df']] as [number, string][]) {
        ctx.save(); ctx.rotate(a); ctx.fillStyle = c;
        ctx.beginPath(); ctx.moveTo(0, 10); ctx.bezierCurveTo(-20, -10, -14, -46, 0, -58); ctx.bezierCurveTo(14, -46, 20, -10, 0, 10); ctx.fill();
        ctx.strokeStyle = 'rgba(200,80,110,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, -44); ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#f5c842'; ctx.beginPath(); ctx.arc(0, -6, 8, 0, TAU); ctx.fill();
      break;
    }
    case 'flute': {
      ctx.rotate(1.1);
      ctx.fillStyle = '#c8924a'; ctx.fillRect(-150, -8, 300, 16);
      ctx.fillStyle = '#5a3a1e'; for (let i = 0; i < 6; i++) ctx.fillRect(-80 + i * 26, -3, 8, 6);
      ctx.fillStyle = gold; ctx.fillRect(-152, -10, 12, 20); ctx.fillRect(140, -10, 12, 20);
      ctx.fillStyle = '#c8283c'; ctx.beginPath(); ctx.moveTo(146, 8); ctx.quadraticCurveTo(160, 40, 140, 70); ctx.lineTo(136, 10); ctx.fill();
      break;
    }
    case 'axe': {
      ctx.fillStyle = '#7a5230'; ctx.fillRect(-8, -330, 16, 470);
      ctx.fillStyle = goldFill(ctx, 0, -380, 120, -260, '#d8dbe4');
      ctx.beginPath(); ctx.moveTo(6, -350); ctx.quadraticCurveTo(110, -420, 130, -300); ctx.quadraticCurveTo(70, -300, 6, -270); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(26, -372); ctx.quadraticCurveTo(108, -400, 126, -306); ctx.stroke();
      ctx.fillStyle = gold; ctx.fillRect(-11, -360, 22, 24); ctx.fillRect(-11, -280, 22, 18);
      break;
    }
    case 'sword': {
      ctx.fillStyle = goldFill(ctx, -10, 0, 10, 0, '#dfe2ea');
      ctx.beginPath(); ctx.moveTo(-11, -30); ctx.lineTo(-11, -300); ctx.lineTo(0, -340); ctx.lineTo(11, -300); ctx.lineTo(11, -30); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(120,128,150,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -36); ctx.lineTo(0, -320); ctx.stroke();
      ctx.fillStyle = gold; ctx.fillRect(-40, -34, 80, 14); ctx.fillRect(-7, -22, 14, 50); ctx.beginPath(); ctx.arc(0, 34, 10, 0, TAU); ctx.fill();
      break;
    }
    case 'spear': {
      ctx.fillStyle = '#7a5230'; ctx.fillRect(-7, -420, 14, 640);
      ctx.fillStyle = goldFill(ctx, -20, -500, 20, -420, '#d8dbe4');
      ctx.beginPath(); ctx.moveTo(0, -540); ctx.quadraticCurveTo(26, -470, 0, -420); ctx.quadraticCurveTo(-26, -470, 0, -540); ctx.fill();
      ctx.fillStyle = gold; ctx.fillRect(-10, -426, 20, 18);
      ctx.fillStyle = '#c8283c'; ctx.beginPath(); ctx.moveTo(-8, -404); ctx.quadraticCurveTo(-34 + Math.sin(t * 2.2) * 6, -370, -22, -330); ctx.lineTo(-6, -386); ctx.fill();
      break;
    }
    case 'vajra': {
      ctx.fillStyle = goldFill(ctx, -30, 0, 30, 0);
      ctx.fillRect(-9, -50, 18, 100);
      for (const d of [-1, 1]) {
        ctx.beginPath(); ctx.ellipse(0, d * 40, 22, 14, 0, 0, TAU); ctx.fill();
        for (const x of [-22, 0, 22]) { ctx.beginPath(); ctx.moveTo(x * 0.6, d * 46); ctx.quadraticCurveTo(x * 1.6, d * 80, 0, d * 118); ctx.lineTo(x * 0.3, d * 50); ctx.fill(); }
      }
      ctx.strokeStyle = 'rgba(190,220,255,0.7)'; ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) { const a = t * 3 + i * 1.6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 80, Math.sin(a) * 80); ctx.stroke(); }
      break;
    }
    case 'damaru': {
      ctx.translate(0, -30);
      ctx.fillStyle = '#c99a5a';
      ctx.beginPath(); ctx.moveTo(-30, -40); ctx.lineTo(30, -40); ctx.lineTo(4, 0); ctx.lineTo(30, 40); ctx.lineTo(-30, 40); ctx.lineTo(-4, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8d8b8'; ctx.beginPath(); ctx.ellipse(0, -40, 30, 8, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(0, 40, 30, 8, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#c8283c'; ctx.fillRect(-6, -6, 12, 12);
      const sw = Math.sin(t * 9) * 26;
      ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sw, 30); ctx.stroke();
      ctx.fillStyle = '#3a2a1a'; ctx.beginPath(); ctx.arc(sw, 30, 5, 0, TAU); ctx.fill();
      break;
    }
    case 'kamandalu': {
      ctx.translate(0, 50);
      ctx.fillStyle = '#9a6a3a';
      ctx.beginPath(); ctx.ellipse(0, 20, 40, 34, 0, 0, TAU); ctx.fill();
      ctx.fillRect(-12, -20, 24, 16);
      ctx.strokeStyle = '#9a6a3a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, -10, 28, Math.PI, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(30, 14); ctx.quadraticCurveTo(58, 0, 62, -16); ctx.stroke();
      ctx.fillStyle = 'rgba(255,240,210,0.25)'; ctx.beginPath(); ctx.ellipse(-12, 10, 10, 14, -0.4, 0, TAU); ctx.fill();
      break;
    }
    case 'book': {
      // a bundle of palm-leaf pages
      ctx.translate(0, -10);
      ctx.fillStyle = '#d9b46a'; ctx.fillRect(-70, -20, 140, 40);
      ctx.fillStyle = '#b88a3a'; for (let i = 0; i < 5; i++) ctx.fillRect(-70, -20 + i * 8, 140, 2);
      ctx.fillStyle = '#7a3a1e'; ctx.fillRect(-78, -26, 12, 52); ctx.fillRect(66, -26, 12, 52);
      ctx.fillStyle = '#c8283c'; ctx.fillRect(-4, -24, 8, 48);
      break;
    }
    case 'mala': {
      ctx.fillStyle = '#7a3e22';
      for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; ctx.beginPath(); ctx.arc(Math.cos(a) * 34, 46 + Math.sin(a) * 46, 6, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#c8283c'; ctx.beginPath(); ctx.arc(0, 98, 8, 0, TAU); ctx.fill();
      break;
    }
    case 'diya': {
      ctx.translate(0, -22);
      ctx.fillStyle = '#b8642e';
      ctx.beginPath(); ctx.moveTo(-40, -6); ctx.quadraticCurveTo(0, 36, 40, -6); ctx.quadraticCurveTo(50, -10, 46, -14); ctx.lineTo(-40, -10); ctx.closePath(); ctx.fill();
      flame(ctx, 30, -14, 1, t);
      break;
    }
    case 'noose': {
      ctx.strokeStyle = '#c9a46a'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(20, 60, 60, 60, 60, 110); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(54, 150, 34, 42, 0.2, 0, TAU); ctx.stroke();
      break;
    }
    case 'goad': {
      ctx.fillStyle = gold; ctx.fillRect(-6, -160, 12, 220);
      ctx.strokeStyle = '#d8dbe4'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(0, -160); ctx.lineTo(0, -220); ctx.moveTo(0, -180); ctx.quadraticCurveTo(-50, -190, -36, -140); ctx.stroke();
      break;
    }
    case 'veena': {
      ctx.rotate(-0.9);
      ctx.fillStyle = '#8a4a22'; ctx.fillRect(-250, -10, 500, 20);
      ctx.fillStyle = '#c8823a';
      ctx.beginPath(); ctx.arc(-230, 26, 58, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(220, 22, 42, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(250,240,220,0.8)'; ctx.lineWidth = 1.5;
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-250, i * 5); ctx.lineTo(250, i * 5); ctx.stroke(); }
      ctx.fillStyle = gold; for (let i = 0; i < 9; i++) ctx.fillRect(-160 + i * 36, -12, 6, 24);
      break;
    }
    case 'shield': {
      ctx.translate(0, -10);
      const g = ctx.createRadialGradient(-20, -20, 10, 0, 0, 90);
      g.addColorStop(0, shade(gold, 0.3)); g.addColorStop(1, '#7a5a2a');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 86, 0, TAU); ctx.fill();
      ctx.strokeStyle = gold; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(0, 0, 80, 0, TAU); ctx.stroke();
      ctx.fillStyle = gold; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78; ctx.beginPath(); ctx.arc(Math.cos(a) * 44, Math.sin(a) * 44, 9, 0, TAU); ctx.fill(); }
      ctx.beginPath(); ctx.arc(0, 0, 16, 0, TAU); ctx.fill();
      break;
    }
  }
  ctx.restore();
}

/** A flickering flame (diyas, sacred fire, torches). */
export function flame(ctx: Ctx, x: number, y: number, s: number, t: number) { noInk(() => flameBody(ctx, x, y, s, t)); } // fire is never outlined
function flameBody(ctx: Ctx, x: number, y: number, s: number, t: number) {
  const f = 1 + Math.sin(t * 13) * 0.08 + Math.sin(t * 7.3) * 0.06;
  ctx.save();
  ctx.translate(x, y); ctx.scale(s, s * f);
  const glow = ctx.createRadialGradient(0, -10, 2, 0, -10, 60);
  glow.addColorStop(0, 'rgba(255,200,100,0.55)'); glow.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -10, 60, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ff9a2e'; ctx.beginPath(); ctx.moveTo(0, -46); ctx.bezierCurveTo(16, -24, 14, 2, 0, 4); ctx.bezierCurveTo(-14, 2, -16, -24, 0, -46); ctx.fill();
  ctx.fillStyle = '#ffe28a'; ctx.beginPath(); ctx.moveTo(0, -30); ctx.bezierCurveTo(8, -16, 7, 0, 0, 2); ctx.bezierCurveTo(-7, 0, -8, -16, 0, -30); ctx.fill();
  ctx.restore();
}

export const glowCircle = (ctx: Ctx, x: number, y: number, r: number, color: string, a = 0.5) => noInk(() => {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, a)); g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
});

const BUILTIN_ITEMS = new Set<string>(['bow', 'arrow', 'gada', 'trishul', 'chakra', 'conch', 'lotus', 'flute', 'axe', 'sword', 'spear', 'vajra', 'damaru', 'kamandalu', 'book', 'mala', 'diya', 'noose', 'goad', 'veena', 'shield']);
