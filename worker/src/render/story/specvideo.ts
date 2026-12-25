// npx tsx src/render/story/specvideo.ts spec.json out.mp4 [fps]: a saved plan as a SILENT video with estimated word timing.
// For judging motion and staging without the voice model (the real render narrates on GitHub Actions).
import { createCanvas } from '@napi-rs/canvas';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { cleanCharacter, type CharDesign } from '../../story/characters.js';
import { sanitizeStory } from '../../story/script.js';
import { setLibrary } from './library.js';
import { StorySim, type Timed } from './engine.js';
import { registerStoryFonts } from './fonts.js';

const [file, out, fps0 = '30'] = process.argv.slice(2), fps = +fps0;
registerStoryFonts();
const spec = JSON.parse(readFileSync(file, 'utf8'));
setLibrary(spec.custom.assets ?? null);
const cast = (spec.custom.cast as unknown[]).map(cleanCharacter).filter((c): c is CharDesign => !!c);
const story = spec.custom.story?.beats?.[0]?.scene && !spec.custom.story.raw ? spec.custom.story : sanitizeStory(spec.custom.story, cast);
let t = 0.3;
const timed: Timed[] = story.beats.map((b: { say: string }) => {
  const start = t, words = b.say.split(/\s+/).map((w) => { const a = t, d = 0.16 + Math.min(9, w.length) * 0.028 + (/[.!?]$/.test(w) ? 0.28 : /,$/.test(w) ? 0.12 : 0); t += d; return [w, a, a + d * 0.85] as [string, number, number]; });
  const dur = t - start; t += 0.2; return { start, dur, words };
});
const sim = new StorySim({ ...spec, durationSec: t }, story, timed, t, new Map(cast.map((c) => [c.key, c])));
const c = createCanvas(1080, 1920), x = c.getContext('2d'), n = Math.round((t + 0.6) * fps);
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '1080x1920', '-r', String(fps), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
for (let i = 0; i < n; i++) { sim.t = i / fps; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 1080, 1920); sim.draw(x); if (!ff.stdin.write(Buffer.from(c.data()))) await once(ff.stdin, 'drain'); }
ff.stdin.end(); await once(ff, 'close');
console.log(out, `${(n / fps).toFixed(1)}s`);
