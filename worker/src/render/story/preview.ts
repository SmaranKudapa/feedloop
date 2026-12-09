// Fast look at a sample story without narration: npm run story:preview -- tale 3 [beats] [full]. Writes out/frames-<name>.png.
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { writeFileSync } from 'node:fs';
import { SEED_CHARACTERS } from '../../story/characters.js';
import { sanitizeStory, storyKeys } from '../../story/script.js';
import { SAMPLE_STORIES, sampleSetup } from './sample.js';
import { StorySim, type Timed } from './engine.js';

// Fast preview: fake narration timings (0.36 s a word), render chosen frames into a contact sheet.
const which = process.argv[2] || 'tale';
const per = +(process.argv[3] || 3); // frames per beat
const only = process.argv[4] ? process.argv[4].split(',').map(Number) : null;
const { roster: all } = sampleSetup(SAMPLE_STORIES[which]);
const story = sanitizeStory(SAMPLE_STORIES[which], all);
const roster = new Map(all.filter((c) => storyKeys(story).includes(c.key)).map((c) => [c.key, c]));
let t = 0.3;
const timed: Timed[] = story.beats.map((b) => { const ws = b.say.split(/\s+/); const start = t; const words = ws.map((w, i) => [w, start + i * 0.36, start + i * 0.36 + 0.3] as [string, number, number]); t += ws.length * 0.36 + 0.35; return { start, dur: ws.length * 0.36, words }; });
const spec: any = { template: 'story_tale', seed: 1, durationSec: t, hook: '', competitors: [], custom: {}, palette: {}, twist: { kind: 'none', atSec: 0, banner: '' }, params: {}, endCard: '', sound: { scale: 'major', root: 50 } };
const sim = new StorySim(spec, story, timed, t, roster);
console.log('qa', sim.qaSummary().map((q) => `${q.key}=${q.value.toFixed(2)}`).join(' '));
const times: [number, number][] = [];
timed.forEach((tm, i) => { if (only && !only.includes(i)) return; for (let k = 0; k < per; k++) times.push([i, tm.start + 0.05 + (tm.dur + 0.1) * (k + 0.5) / per]); });
const cw = 270, ch = 480, cols = Math.min(times.length, per * (only ? 2 : 3));
const sheet = createCanvas(cw * cols, ch * Math.ceil(times.length / cols)); const sc = sheet.getContext('2d');
const big = createCanvas(1080, 1920);
const t0 = Date.now();
times.forEach(([i, tt], n) => {
  sim.t = tt; const c = big.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 1080, 1920); sim.draw(c);
  sc.drawImage(big, (n % cols) * cw, Math.floor(n / cols) * ch, cw, ch);
  sc.fillStyle = '#fff'; sc.font = '16px sans-serif'; sc.fillText(`${i}:${story.beats[i].shot} ${tt.toFixed(1)}`, (n % cols) * cw + 6, Math.floor(n / cols) * ch + 18);
  if (process.argv[5] === 'full') writeFileSync(`out/f-${i}-${n}.png`, big.toBuffer('image/png'));
});
writeFileSync(`out/frames-${which}.png`, sheet.toBuffer('image/png'));
console.log('frames', times.length, ((Date.now() - t0) / times.length).toFixed(0), 'ms/frame');
