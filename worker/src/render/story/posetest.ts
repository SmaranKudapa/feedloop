// Dev check: every stance (and a few acts) for a few characters, with the ground line. npx tsx src/render/story/posetest.ts
import { createCanvas } from '@napi-rs/canvas';
import { writeFileSync } from 'node:fs';
import { SEED_CHARACTERS } from '../../story/characters.js';
import { actorRig, STANCES, type ActorPlan, type Stance } from './acting.js';
import { drawRig } from './rig.js';
import { registerStoryFonts } from './fonts.js';
registerStoryFonts();
const keys = (process.argv[2] ?? 'rama,hanuman,sita').split(',');
const stances = (process.argv[3] ? process.argv[3].split(',') : STANCES) as Stance[];
const yaws = [1, -1];
const cw = 300, ch = 420;
const c = createCanvas(cw * stances.length, ch * keys.length * yaws.length), x = c.getContext('2d');
x.fillStyle = '#d9cbb0'; x.fillRect(0, 0, c.width, c.height);
keys.forEach((k, ki) => yaws.forEach((yw, yi) => stances.forEach((s, si) => {
  const d = SEED_CHARACTERS.find((q) => q.key === k)!;
  const plan: ActorPlan = { stance: s, expr: 'calm', acts: [], fly: s === 'fly', glow: 0, faceX: yw * 1000, look: null, speaking: false, phase: 0.2 };
  const { rig } = actorRig(d, plan, 1.0, 0, () => 0);
  const ox = si * cw + cw / 2, oy = (ki * 2 + yi) * ch + ch - 40;
  x.strokeStyle = '#7a5a3a'; x.lineWidth = 2; x.beginPath(); x.moveTo(si * cw + 10, oy); x.lineTo(si * cw + cw - 10, oy); x.stroke();
  const Z = +(process.env.ZOOM ?? 0.33); x.save(); x.translate(ox, oy + (Z > 0.5 ? (Z - 0.33) * 2400 : 0)); x.scale(Z, Z);
  drawRig(x, d, rig); x.restore();
  x.fillStyle = '#000'; x.font = '18px sans-serif'; x.fillText(`${k} ${s} ${yw > 0 ? '→' : '←'}`, si * cw + 8, (ki * 2 + yi) * ch + 22);
})));
writeFileSync('out/poses.png', c.toBuffer('image/png'));
