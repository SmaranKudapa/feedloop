/** Diggy the mole's reaction faces (the mascot of Diggy Clips, see dashboard/public/avatars/diggy-clips.png), drawn and animated here. */
import type { SKRSContext2D } from '@napi-rs/canvas';

export const DIGGY = {
  'diggy-shock': 'jaw drops, eyes pop, helmet jumps: something huge just happened',
  'diggy-stare': 'blank stare with one slow blink: awkward silence, "really?"',
  'diggy-sus': 'narrow side-eye that slides over: something is off',
  'diggy-laugh': 'laughing until he cries: a fail',
  'diggy-cry': 'streams of tears: so close, or unfair',
  'diggy-scared': 'shaking and sweating, paws at his mouth: something is coming',
  'diggy-dead': 'crossed-out eyes, tongue out: it is over',
  'diggy-cool': 'sunglasses drop onto his face: that was clean',
} as const;
export type DiggyFace = keyof typeof DIGGY;

const INK = '#2b1633';
/** Drawn in a 512 x 512 box, its corner at the origin. age = seconds since he appeared. */
export function drawDiggy(ctx: SKRSContext2D, face: DiggyFace, age: number) {
  const mood = face.slice(6), ease = (a: number, d: number) => { const k = Math.min(1, Math.max(0, (age - a) / d)); return 1 - (1 - k) ** 3; };
  const shape = (fill: string, w = 12) => { ctx.fillStyle = fill; ctx.fill(); if (w) { ctx.lineWidth = w; ctx.strokeStyle = INK; ctx.lineJoin = ctx.lineCap = 'round'; ctx.stroke(); } };
  const oval = (x: number, y: number, rx: number, ry: number) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); };
  const line = (w: number, ...p: number[]) => { ctx.beginPath(); ctx.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); ctx.lineWidth = w; ctx.strokeStyle = INK; ctx.lineCap = ctx.lineJoin = 'round'; ctx.stroke(); };
  ctx.save();
  if (mood === 'laugh') { ctx.translate(256, 480); ctx.rotate(Math.sin(age * 9) * 0.06); ctx.translate(-256, -480 + Math.abs(Math.sin(age * 18)) * -16); }
  if (mood === 'scared') ctx.translate(Math.sin(age * 75) * 6, Math.cos(age * 63) * 3);
  if (mood === 'dead') { const k = ease(0.1, 0.35); ctx.translate(256, 470); ctx.rotate(k * 0.22); ctx.translate(-256, -470); }

  // body and muzzle
  ctx.beginPath(); ctx.moveTo(106, 500); ctx.lineTo(106, 270); ctx.bezierCurveTo(106, 90, 406, 90, 406, 270); ctx.lineTo(406, 500); ctx.closePath();
  shape(mood === 'dead' ? '#7d7286' : '#6b4a7d');
  oval(256, 385, 104, 88); shape(mood === 'dead' ? '#ded3c6' : '#f0d3b0', 0);

  // mouth
  const teeth = (y: number, h = 30) => { for (const x of [224, 258]) { ctx.beginPath(); ctx.roundRect(x, y, 30, h, 4); shape('#fff', 7); } };
  if (mood === 'shock') { const h = 24 + 62 * ease(0, 0.14); oval(256, 368 + h * 0.75, 54, h); shape('#6e1f3a'); ctx.save(); ctx.clip(); teeth(350, 34); ctx.restore(); }
  else if (mood === 'laugh') { ctx.beginPath(); ctx.moveTo(174, 352); ctx.quadraticCurveTo(256, 368, 338, 352); ctx.quadraticCurveTo(330, 456, 256, 456); ctx.quadraticCurveTo(182, 456, 174, 352); ctx.closePath(); shape('#6e1f3a'); ctx.save(); ctx.clip(); oval(256, 452, 50, 26); shape('#ff7f95', 0); ctx.restore(); teeth(360); }
  else if (mood === 'cry') { ctx.beginPath(); ctx.moveTo(196, 428 + Math.sin(age * 22) * 4); ctx.quadraticCurveTo(256, 348, 316, 428 + Math.sin(age * 22 + 2) * 4); ctx.closePath(); shape('#6e1f3a'); }
  else if (mood === 'scared') { const w = Math.sin(age * 30) * 4; line(12, 200, 396 + w, 222, 384 - w, 244, 398 + w, 268, 384 - w, 290, 398 + w, 312, 386 - w); }
  else if (mood === 'dead') { line(12, 206, 392, 306, 392); ctx.beginPath(); ctx.roundRect(266, 392, 36, 56, [0, 0, 18, 18]); shape('#ff7f95', 10); }
  else if (mood === 'cool') { ctx.beginPath(); ctx.moveTo(204, 386); ctx.quadraticCurveTo(276, 424, 322, 372); ctx.lineWidth = 12; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.stroke(); }
  else if (mood === 'sus') line(12, 218, 402, 304, 392);
  else line(12, 212, 394, 300, 394); // stare

  // eyes
  const blink = mood === 'stare' && age > 0.55 && age < 0.72, side = mood === 'sus' ? 20 * ease(0.15, 0.25) : 0;
  [196, 316].forEach((x, i) => {
    const y = 266;
    if (mood === 'laugh') { ctx.beginPath(); ctx.arc(x, y + 18, 32, Math.PI * 1.1, Math.PI * 1.9); ctx.lineWidth = 14; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.stroke(); return; }
    if (mood === 'dead') { line(14, x - 24, y - 24, x + 24, y + 24); line(14, x + 24, y - 24, x - 24, y + 24); return; }
    if (blink) { line(12, x - 34, y, x + 34, y); return; }
    const r = mood === 'shock' ? 40 + 20 * ease(0, 0.12) : 44, pr = mood === 'shock' ? 9 : mood === 'scared' ? 10 : 20;
    oval(x, y, r, r); shape('#fff');
    oval(x + side, y + (mood === 'cry' ? 6 : 0), pr, pr); shape(INK, 0);
    if (pr > 15) { oval(x + side + 7, y - 7, 6, 6); shape('#fff', 0); }
    if (mood === 'sus' || mood === 'stare') { // heavy lids
      ctx.save(); oval(x, y, r, r); ctx.clip(); ctx.beginPath(); ctx.rect(x - 60, y - 70, 120, mood === 'sus' ? 62 : 50); ctx.fillStyle = '#6b4a7d'; ctx.fill(); ctx.restore();
      line(12, x - r, y + (mood === 'sus' ? -8 : -20), x + r, y + (mood === 'sus' ? -8 : -20)); oval(x, y, r, r); ctx.lineWidth = 12; ctx.stroke();
    }
    if (mood === 'cry' || mood === 'scared') line(12, x - 34, y - (i ? 62 : 46), x + 34, y - (i ? 46 : 62));
    if (mood === 'cry') { ctx.save(); ctx.beginPath(); ctx.roundRect(x - 17, y + 34, 34, 200, 14); ctx.fillStyle = '#6fd0ff'; ctx.fill(); ctx.clip(); ctx.fillStyle = '#c8eeff'; for (let k = -1; k < 5; k++) { oval(x + (k % 2 ? 6 : -6), y + 40 + ((k * 52 + age * 260) % 260), 6, 18); ctx.fill(); } ctx.restore(); }
  });
  if (mood === 'laugh') for (const s of [-1, 1]) { const k = (age * 2.2 + (s > 0 ? 0.5 : 0)) % 1; oval(256 + s * (112 + 60 * k), 280 + 90 * k * k, 13, 18); shape('#6fd0ff', 6); }
  if (mood === 'scared') for (const d of [0, 0.5]) { const k = (age * 1.4 + d) % 1; oval(d ? 392 : 120, 210 + 150 * k, 11, 18); shape('#6fd0ff', 6); }

  // nose, helmet, paws
  oval(256, 324, 52, 31); shape('#ff7f95'); oval(238, 313, 13, 7); shape('#ffc3cd', 0);
  ctx.save();
  if (mood === 'shock') { const up = 74 * ease(0, 0.16) - 26 * ease(0.25, 0.3); ctx.translate(256, 200 - up); ctx.rotate(-0.12 * ease(0, 0.16)); ctx.translate(-256, -200); }
  if (mood === 'cry' || mood === 'scared') ctx.translate(0, -14);
  ctx.beginPath(); ctx.moveTo(120, 200); ctx.bezierCurveTo(120, 14, 392, 14, 392, 200); ctx.closePath(); shape('#ffc928');
  ctx.beginPath(); ctx.arc(256, 146, 48, 0, Math.PI * 2); shape('#fff'); ctx.beginPath(); ctx.moveTo(241, 121); ctx.lineTo(281, 146); ctx.lineTo(241, 171); ctx.closePath(); shape('#ff3b4e', 0);
  ctx.beginPath(); ctx.roundRect(84, 196, 344, 30, 15); shape('#ffc928'); ctx.restore();
  if (mood === 'cool') { const y = 228 - 280 * (1 - ease(0.12, 0.4)); ctx.fillStyle = '#111'; for (const x of [146, 270]) { ctx.beginPath(); ctx.roundRect(x, y + 28, 98, 56, [6, 6, 26, 26]); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(x + 14, y + 38, 26, 9); ctx.fillStyle = '#111'; } ctx.fillRect(120, y + 24, 272, 16); }
  const paw = (x: number, y: number) => { ctx.beginPath(); ctx.moveTo(x - 46, y + 40); ctx.bezierCurveTo(x - 56, y - 20, x - 40, y - 52, x - 24, y - 24); ctx.bezierCurveTo(x - 16, y - 64, x + 16, y - 64, x + 24, y - 24); ctx.bezierCurveTo(x + 40, y - 52, x + 56, y - 20, x + 46, y + 40); ctx.closePath(); shape('#ff9fb0'); };
  if (mood === 'scared') { paw(206, 440); paw(306, 440); } else if (mood !== 'cool') { paw(134, 462); paw(378, 462); } else paw(134, 462);
  ctx.restore();
}
