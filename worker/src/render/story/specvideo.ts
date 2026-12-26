// npx tsx src/render/story/specvideo.ts spec.json out.mp4 [fps]: a saved plan as a SILENT video with estimated word timing.
// For judging motion and staging without the voice model (the real render narrates on GitHub Actions).
import { createCanvas } from '@napi-rs/canvas';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanCharacter, type CharDesign } from '../../story/characters.js';
import { sanitizeStory } from '../../story/script.js';
import { setLibrary } from './library.js';
import { StorySim, type Timed } from './engine.js';
import { registerStoryFonts } from './fonts.js';

/** Draws a saved story plan without sound (no voice model, no network). Returns the length in seconds. */
export async function silentStory(spec: any, out: string, fps = 30, onProgress?: (pct: number) => void): Promise<number> {
  registerStoryFonts();
  setLibrary(spec.custom.assets ?? null);
  const cast = ((spec.custom.cast ?? []) as unknown[]).map(cleanCharacter).filter((c): c is CharDesign => !!c);
  const story = spec.custom.story?.beats?.[0]?.scene && !spec.custom.story.raw ? spec.custom.story : sanitizeStory(spec.custom.story, cast);
  if (!story.beats.length) throw new Error('The story has no beats to draw');
  let t = 0.3;
  const timed: Timed[] = story.beats.map((b: { say: string }) => {
    const start = t, words = b.say.split(/\s+/).map((w) => { const a = t, d = 0.16 + Math.min(9, w.length) * 0.028 + (/[.!?]$/.test(w) ? 0.28 : /,$/.test(w) ? 0.12 : 0); t += d; return [w, a, a + d * 0.85] as [string, number, number]; });
    const dur = t - start; t += 0.2; return { start, dur, words };
  });
  const sim = new StorySim({ ...spec, durationSec: t }, story, timed, t, new Map(cast.map((c) => [c.key, c])));
  const c = createCanvas(1080, 1920), x = c.getContext('2d'), n = Math.round((t + 0.6) * fps);
  mkdirSync(dirname(resolve(out)), { recursive: true });
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '1080x1920', '-r', String(fps), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const closed = new Promise<void>((res, rej) => { ff.on('error', rej); ff.on('close', (code) => (code === 0 ? res() : rej(new Error(`ffmpeg exited ${code}`)))); });
  const draw = async () => {
    for (let i = 0; i < n; i++) {
      sim.t = i / fps; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 1080, 1920); sim.draw(x);
      if (!ff.stdin.write(Buffer.from(c.data()))) await once(ff.stdin, 'drain');
      if (i % 60 === 0) onProgress?.(Math.round((i / n) * 100));
      if (i % 8 === 7) await new Promise<void>((r) => setImmediate(r)); // lets the canvas free old frames (see render.ts)
    }
    ff.stdin.end();
  };
  await Promise.all([draw(), closed]);
  return n / fps;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [file, out, fps = '30'] = process.argv.slice(2);
  console.log(out, `${(await silentStory(JSON.parse(readFileSync(file, 'utf8')), out, +fps)).toFixed(1)}s`);
}
