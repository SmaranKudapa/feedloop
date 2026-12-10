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

const fitScale = (d: CharDesign, h: number) => {
  // the whole figure (crown, halo, raised arms, extra heads) with room for an arm raised overhead
  const tall = rigHeight(d) * ((d.extras?.heads ?? 1) > 1 || d.crown?.type === 'tall' ? 1.4 : 1.3) + (d.extras?.arms === 4 ? 160 : 0);
  return (h - 20) / tall;
};

function frame(d: CharDesign, w: number, h: number, t: number, acts: { act: string; at: number }[]) {
  const c = createCanvas(w, h), x = c.getContext('2d');
  const plan: ActorPlan = { stance: 'stand', expr: 'calm', acts: acts as ActorPlan['acts'], fly: false, glow: 0, faceX: 1000, look: null, speaking: false, phase: 0.2 };
  const { rig } = actorRig(d, plan, t, 0, () => 0);
  const k = fitScale(d, h);
  x.save(); x.translate(w / 2, h - h * 0.03); x.scale(k, k);
  drawRig(x as never, d, rig);
  x.restore();
  return c;
}

export function renderPortrait(d: CharDesign): Buffer {
  registerStoryFonts();
  return frame(d, PORTRAIT.w, PORTRAIT.h, 1.0, []).toBuffer('image/png');
}

/** The hover animation as a looping animated WebP with transparency (needs ffmpeg with libwebp). */
export function renderHoverAnim(d: CharDesign): Buffer {
  registerStoryFonts();
  const acts = hoverActs(d), dir = mkdtempSync(join(tmpdir(), 'anim-')), n = Math.round(ANIM.fps * ANIM.secs);
  try {
    for (let i = 0; i < n; i++) writeFileSync(join(dir, `f${String(i).padStart(3, '0')}.png`), frame(d, ANIM.w, ANIM.h, i / ANIM.fps, acts).toBuffer('image/png'));
    const out = join(dir, 'anim.webp');
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', String(ANIM.fps), '-i', join(dir, 'f%03d.png'), '-c:v', 'libwebp_anim', '-lossless', '0', '-q:v', '50', '-loop', '0', '-pix_fmt', 'yuva420p', out]);
    return readFileSync(out);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
