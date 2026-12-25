// npx tsx src/render/story/motiontest.ts [out.png] [character]: film strips of a walk, a stop, a turn, a strike and a dance
import { createCanvas } from '@napi-rs/canvas';
import { writeFileSync } from 'node:fs';
import { SEED_CHARACTERS } from '../../story/characters.js';
import { actorRig, type ActorPlan } from './acting.js';
import { drawRig } from './rig.js';
import { registerStoryFonts } from './fonts.js';
import './props.js';
registerStoryFonts();
const [out = 'out/motion.png', who = 'rama'] = process.argv.slice(2);
const d = SEED_CHARACTERS.find((c) => c.key === who)!;
const base: ActorPlan = { stance: 'stand', expr: 'neutral', acts: [], glow: 0, faceX: 1e5, look: null, speaking: false, phase: 0.3 };
const rows: [string, ActorPlan, number, number][] = [
  ['walk and stop', { ...base, walk: { from: -700, to: 0, t0: 0, t1: 1.3 } }, 0.3, 0.1],
  ['run', { ...base, walk: { from: -1400, to: 0, t0: 0, t1: 1.2, run: true } }, 0.2, 0.07],
  ['turn away', { ...base, acts: [{ act: 'turn_away', at: 1 }] }, 0.6, 0.06],
  ['strike', { ...base, acts: [{ act: 'strike', at: 1 }] }, 0.5, 0.075],
  ['kneel', { ...base, acts: [{ act: 'kneel_down', at: 1 }] }, 0.5, 0.075],
  ['dance', { ...base, stance: 'dance' }, 1, 0.11],
];
const n = 14, cw = 170, ch = 330, c = createCanvas(cw * n, ch * rows.length), x = c.getContext('2d');
x.fillStyle = '#c9b698'; x.fillRect(0, 0, c.width, c.height);
rows.forEach(([label, p, t0, dt], r) => {
  for (let i = 0; i < n; i++) {
    const { rig } = actorRig(d, p, t0 + i * dt, 0, () => 0);
    x.save(); x.translate(i * cw + cw / 2, r * ch + ch - 14); x.scale(0.28, 0.28); drawRig(x, d, rig); x.restore();
  }
  x.fillStyle = '#201510'; x.font = '15px sans-serif'; x.fillText(label, 6, r * ch + 16);
});
writeFileSync(out, c.toBuffer('image/png'));
