import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCanvas } from '@napi-rs/canvas';
import { actorRig, type ActorPlan } from './acting.js';
import { drawRig, rigHeight } from './rig.js';
import { registerStoryFonts } from './fonts.js';
import type { CharDesign } from '../../story/characters.js';

/**
 * Character portraits for the dashboard (channel → Characters): each saved design drawn standing, turned
 * three-quarters, on a transparent background, plus a short looping animation that plays when you hover the
 * card (a few seconds of the character doing something that suits them). Kept in the "videos" bucket under
 * characters/ (never cleaned up) and redrawn whenever the design changes (the URL carries a hash of the design).
 */
export const PORTRAIT = { w: 360, h: 480 };
const ANIM = { w: 210, h: 280, fps: 12, secs: 3.2 }; // every act below is over by ~2.9 s, so the loop starts and ends at rest
const BLADES = ['gada', 'sword', 'axe', 'spear', 'trishul', 'vajra', 'goad', 'chakra'];

/** What the character does on hover: archers draw and loose an arrow, warriors swing, gods bless, and so on. */
export function hoverActs(d: CharDesign): { act: string; at: number }[] {
  const items = [d.hold?.r, d.hold?.l].filter(Boolean) as string[];
  if ((d.extras?.heads ?? 1) > 1) return [{ act: 'laugh', at: 0.5 }, { act: 'strike', at: 1.9 }];
  if (items.includes('bow')) return [{ act: 'shoot', at: 1.0 }];
  if (d.head === 'vanara' || d.head === 'bear') return [{ act: 'roar', at: 0.6 }, { act: 'strike', at: 1.9 }];
  if (items.some((i) => BLADES.includes(i))) return [{ act: 'raise_weapon', at: 0.6 }, { act: 'strike', at: 1.5 }];
  if (d.from === 'Deity' || d.extras?.halo || d.extras?.arms === 4) return [{ act: 'bless', at: 0.6 }];
  if (d.face?.beard === 'long') return [{ act: 'bless', at: 0.6 }, { act: 'nod', at: 1.5 }];
  if (d.build === 'female') return [{ act: 'namaste', at: 0.6 }];
  return [{ act: 'wave', at: 0.6 }];
}

const fitScale = (d: CharDesign, h: number, extra = 0) => {
  // the whole figure (crown, halo, raised arms, extra heads) with room for an arm raised overhead (+ a jump's height)
  const tall = rigHeight(d) * ((d.extras?.heads ?? 1) > 1 || d.crown?.type === 'tall' ? 1.4 : 1.3) + (d.extras?.arms === 4 ? 160 : 0) + extra;
  return (h - 20) / tall;
};

type Overlay = (x: CanvasRenderingContext2D, w: number, h: number, t: number) => void;

function frame(d: CharDesign, w: number, h: number, t: number, acts: { act: string; at: number }[], headroom = 0, behind?: Overlay, front?: Overlay) {
  const c = createCanvas(w, h), x = c.getContext('2d');
  const plan: ActorPlan = { stance: 'stand', expr: 'calm', acts: acts as ActorPlan['acts'], fly: false, glow: 0, faceX: 1000, look: null, speaking: false, phase: 0.2 };
  const { rig } = actorRig(d, plan, t, 0, () => 0);
  const k = fitScale(d, h, headroom);
  behind?.(x as never, w, h, t);
  x.save(); x.translate(w / 2, h - h * 0.03); x.scale(k, k);
  drawRig(x as never, d, rig);
  x.restore();
  front?.(x as never, w, h, t);
  return c;
}

/** What the character does when clicked: a happy jump, a laugh and a clap, under a shower of marigold petals. */
export const CLICK_ACTS = [{ act: 'jump', at: 0.4 }, { act: 'laugh', at: 1.05 }, { act: 'clap', at: 1.35 }];
const CLICK = { w: 210, h: 280, fps: 15, secs: 2.8 };

// petals: seeded so every character gets the same shower; they burst up at the jump and drift down out of frame
const PETALS = Array.from({ length: 34 }, (_, i) => {
  const r = (n: number) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
  return { a: -Math.PI / 2 + (r(1) - 0.5) * 2.4, v: 0.55 + r(2) * 0.6, spin: (r(3) - 0.5) * 14, size: 4 + r(4) * 4, sway: r(5) * 6, col: ['#ff9f1c', '#ffbf3c', '#ff6b35', '#ffd166'][i % 4], delay: r(6) * 0.15 };
});
const petals: Overlay = (x, w, h, t) => {
  const t0 = 0.42; // the jump's take-off
  if (t < t0) return;
  for (const p of PETALS) {
    const u = t - t0 - p.delay;
    if (u <= 0) continue;
    const px = w / 2 + Math.cos(p.a) * p.v * w * 0.9 * Math.min(u, 0.6) / 0.6 + Math.sin(u * 3 + p.sway) * 8;
    const py = h * 0.42 + Math.sin(p.a) * p.v * h * 0.55 * Math.min(u, 0.5) / 0.5 + Math.max(0, u - 0.5) ** 1.3 * h * 0.55;
    if (py > h + 10) continue;
    x.save(); x.translate(px, py); x.rotate(u * p.spin); x.scale(1, 0.55 + 0.45 * Math.abs(Math.cos(u * 6 + p.sway)));
    x.globalAlpha = Math.min(1, u * 6) * (u > 2 ? Math.max(0, 1 - (u - 2) * 3) : 1);
    x.fillStyle = p.col; x.beginPath(); x.ellipse(0, 0, p.size, p.size * 0.6, 0, 0, Math.PI * 2); x.fill();
    x.restore();
  }
};
// a soft golden ring that spreads out from the feet when they land
const ring: Overlay = (x, w, h, t) => {
  const u = t - 1.02;
  if (u < 0 || u > 0.6) return;
  x.save(); x.globalAlpha = 0.55 * (1 - u / 0.6); x.strokeStyle = '#ffd166'; x.lineWidth = 3;
  x.beginPath(); x.ellipse(w / 2, h * 0.965, 20 + u * 160, 5 + u * 26, 0, 0, Math.PI * 2); x.stroke(); x.restore();
};

export function renderPortrait(d: CharDesign): Buffer {
  registerStoryFonts();
  return frame(d, PORTRAIT.w, PORTRAIT.h, 1.0, []).toBuffer('image/png');
}

function webp(frames: (i: number) => Buffer, n: number, fps: number, loop: number): Buffer {
  const dir = mkdtempSync(join(tmpdir(), 'anim-'));
  try {
    for (let i = 0; i < n; i++) writeFileSync(join(dir, `f${String(i).padStart(3, '0')}.png`), frames(i));
    const out = join(dir, 'anim.webp');
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', String(fps), '-i', join(dir, 'f%03d.png'), '-c:v', 'libwebp_anim', '-lossless', '0', '-q:v', '50', '-loop', String(loop), '-pix_fmt', 'yuva420p', out]);
    return readFileSync(out);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/** The hover animation as a looping animated WebP with transparency (needs ffmpeg with libwebp). */
export function renderHoverAnim(d: CharDesign): Buffer {
  registerStoryFonts();
  const acts = hoverActs(d);
  return webp((i) => frame(d, ANIM.w, ANIM.h, i / ANIM.fps, acts).toBuffer('image/png'), Math.round(ANIM.fps * ANIM.secs), ANIM.fps, 0);
}

/** The click animation: plays once (jump, laugh, clap, petals) and ends at rest, the same size as the hover one. */
export function renderClickAnim(d: CharDesign): Buffer {
  registerStoryFonts();
  // the framing pulls back smoothly for the jump and settles again, so the first and last frames match the portrait
  const ease = (a: number, b: number, t: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
  const room = (t: number) => 190 * (ease(0.1, 0.4, t) - ease(1.1, 1.6, t));
  return webp((i) => frame(d, CLICK.w, CLICK.h, i / CLICK.fps, CLICK_ACTS, room(i / CLICK.fps), ring, petals).toBuffer('image/png'), Math.round(CLICK.fps * CLICK.secs), CLICK.fps, 1);
}
