// Dev check: every scene (one mood each) with Hanuman standing in it. npx tsx src/render/story/scenetest.ts [scenes] [mood]
import { createCanvas } from '@napi-rs/canvas';
import { writeFileSync } from 'node:fs';
import { SEED_CHARACTERS } from '../../story/characters.js';
import { drawBack, drawFront, SCENES, type Mood, type Scene } from './scenes.js';
import { drawRig, restRig } from './rig.js';
import { drawCrowd } from './crowd.js';
import { PALETTES } from './scenes.js';
const scenes = (process.argv[2] ? process.argv[2].split(',') : Object.keys(SCENES)) as Scene[];
const MOOD: Record<string, Mood> = { palace: 'dawn', throne: 'divine', forest: 'day', ashram: 'dawn', lanka: 'dusk', ocean: 'dusk', battlefield: 'war', kailash: 'night', mountain: 'day', temple: 'divine', river: 'dawn', village: 'day', cosmos: 'cosmic', heaven: 'divine', underworld: 'fire', sky: 'day', cave: 'mystery', void: 'mystery' };
const cw = 360, ch = 640, cols = Math.min(6, scenes.length);
const sheet = createCanvas(cw * cols, ch * Math.ceil(scenes.length / cols)), sc = sheet.getContext('2d');
const big = createCanvas(1080, 1920), c = big.getContext('2d');
const d = SEED_CHARACTERS.find((q) => q.key === 'hanuman')!;
const t0 = Date.now();
scenes.forEach((s, i) => {
  const mood = (process.argv[3] as Mood) || MOOD[s];
  const cam = { x: 0, F: 1800 * 0.85, horizon: 1000, hc: 560, roll: 0 };
  c.setTransform(1, 0, 0, 1, 0, 0);
  drawBack(c, s, mood, cam, 2.3);
  if (s === 'battlefield') { c.setTransform(1, 0, 0, 1, 0, 0); drawCrowd(c, { left: 'vanaras', right: 'rakshasas' }, cam, 2.3, PALETTES[mood]); }
  const sc0 = cam.F / 1800;
  c.setTransform(sc0, 0, 0, sc0, 540, cam.horizon + cam.hc * sc0);
  drawRig(c, d, restRig(2.3));
  drawFront(c, s, mood, cam, 2.3);
  sc.drawImage(big, (i % cols) * cw, Math.floor(i / cols) * ch, cw, ch);
  sc.fillStyle = '#fff'; sc.font = '20px sans-serif'; sc.fillText(`${s} / ${mood}`, (i % cols) * cw + 8, Math.floor(i / cols) * ch + 24);
});
console.log(((Date.now() - t0) / scenes.length).toFixed(0), 'ms/scene');
writeFileSync('out/scenes.png', sheet.toBuffer('image/png'));
