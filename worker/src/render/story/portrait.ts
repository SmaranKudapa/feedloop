import { createCanvas } from '@napi-rs/canvas';
import { actorRig, type ActorPlan } from './acting.js';
import { drawRig, rigHeight } from './rig.js';
import { registerStoryFonts } from './fonts.js';
import type { CharDesign } from '../../story/characters.js';

/**
 * Character portraits for the dashboard (channel → Strategy → Characters): each saved design drawn standing,
 * turned three-quarters, on a transparent background. Kept in the "videos" bucket under characters/ (never
 * cleaned up) and redrawn whenever the design changes (the URL carries a hash of the design).
 */
export const PORTRAIT = { w: 360, h: 480 };

export function renderPortrait(d: CharDesign): Buffer {
  registerStoryFonts();
  const c = createCanvas(PORTRAIT.w, PORTRAIT.h), x = c.getContext('2d');
  const plan: ActorPlan = { stance: 'stand', expr: 'calm', acts: [], fly: false, glow: 0, faceX: 1000, look: null, speaking: false, phase: 0.2 };
  const { rig } = actorRig(d, plan, 1.0, 0, () => 0);
  // fit the whole figure (crown, halo, raised arms and extra heads included) with a little room
  const tall = rigHeight(d) * ((d.extras?.heads ?? 1) > 1 || d.crown?.type === 'tall' ? 1.32 : 1.2) + (d.extras?.arms === 4 ? 160 : 0);
  const k = (PORTRAIT.h - 24) / tall;
  x.save(); x.translate(PORTRAIT.w / 2, PORTRAIT.h - 14); x.scale(k, k);
  drawRig(x as never, d, rig);
  x.restore();
  return c.toBuffer('image/png');
}

