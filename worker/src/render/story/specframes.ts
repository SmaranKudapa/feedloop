// npx tsx src/render/story/specframes.ts spec.json out.png [frames per beat] [beats, comma separated] [full]
// Contact sheet of a saved video plan (no narration needed): look at what a plan really draws.
import { createCanvas } from '@napi-rs/canvas';
import { readFileSync, writeFileSync } from 'node:fs';
import { cleanCharacter, type CharDesign } from '../../story/characters.js';
import { sanitizeStory } from '../../story/script.js';
import { setLibrary } from './library.js';
import { StorySim, type Timed } from './engine.js';

const [file, out = 'out/spec.png', per0 = '2', beats0 = '', full = ''] = process.argv.slice(2);
const spec = JSON.parse(readFileSync(file, 'utf8'));
setLibrary(spec.custom.assets ?? null);
const cast = (spec.custom.cast as unknown[]).map(cleanCharacter).filter((c): c is CharDesign => !!c);
const story = spec.custom.story?.beats?.[0]?.scene && !spec.custom.story.raw ? spec.custom.story : sanitizeStory(spec.custom.story, cast);
const roster = new Map(cast.map((c) => [c.key, c]));
let t = 0.3;
const timed: Timed[] = story.beats.map((b: { say: string }) => {
  const ws = b.say.split(/\s+/), start = t;
  const words = ws.map((w, i) => [w, start + i * 0.36, start + i * 0.36 + 0.3] as [string, number, number]);
  t += ws.length * 0.36 + 0.35;
  return { start, dur: ws.length * 0.36, words };
});
const sim = new StorySim({ ...spec, durationSec: t }, story, timed, t, roster);
console.log(sim.qaSummary().map((q) => `${q.key}=${q.value.toFixed(2)}`).join(' '), `${t.toFixed(1)}s`);
const only = beats0 ? beats0.split(',').map(Number) : null, per = +per0;
const times: [number, number][] = [];
timed.forEach((tm, i) => { if (!only || only.includes(i)) for (let k = 0; k < per; k++) times.push([i, tm.start + (tm.dur + 0.1) * (k + 0.5) / per]); });
const cw = 270, ch = 480, cols = Math.min(times.length, 8);
const sheet = createCanvas(cw * cols, ch * Math.ceil(times.length / cols)), sc = sheet.getContext('2d');
const big = createCanvas(1080, 1920), c = big.getContext('2d');
const t0 = Date.now();
times.forEach(([i, tt], n) => {
  sim.t = tt; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 1080, 1920); sim.draw(c);
  const x = (n % cols) * cw, y = Math.floor(n / cols) * ch;
  sc.drawImage(big, x, y, cw, ch);
  sc.fillStyle = '#fff'; sc.font = '16px sans-serif'; sc.fillText(`${i}:${story.beats[i].shot} ${tt.toFixed(1)}`, x + 6, y + 18);
  if (full) writeFileSync(out.replace(/\.png$/, `-${i}-${n}.png`), big.toBuffer('image/png'));
});
writeFileSync(out, sheet.toBuffer('image/png'));
console.log('frames', times.length, ((Date.now() - t0) / times.length).toFixed(0), 'ms/frame');
