import { createCanvas } from '@napi-rs/canvas';
import { actorRig, type ActorPlan } from './acting.js';
import { drawRig, rigHeight } from './rig.js';
import { registerStoryFonts } from './fonts.js';
import type { CharDesign } from '../../story/characters.js';

/**
 * Character portraits for the dashboard (channel → Characters): each saved design drawn standing, turned
 * three-quarters, on a transparent background. Kept in the "videos" bucket under
 * characters/ (never cleaned up) and redrawn whenever the design changes (the URL carries a hash of the design).
 */
export const PORTRAIT = { w: 360, h: 480 };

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
