import { createCanvas } from '@napi-rs/canvas';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { preloadAssets } from './assets.js';
import { synthesize } from './audio.js';
import { createSim } from '../formats/sim-registry.js';
import { H, W } from './sims.js';
import type { SimSpec } from './types.js';

const FPS = 30;
const SUB = 8; // physics substeps per frame
const OUTRO = 2.8; // seconds of end card after the sim resolves

export interface RenderResult {
  videoPath: string;
  thumbPath: string;
  durationSec: number;
  winner: string | null;
}

/** Headless pass: run the sim to learn its length and collect sound events. */
function simulate(spec: SimSpec) {
  const sim = createSim(spec);
  const dt = 1 / (FPS * SUB);
  const cap = spec.durationSec + OUTRO + 1;
  while (sim.t < cap && !(sim.finished && sim.t >= sim.finishT + OUTRO)) sim.step(dt);
  return { duration: sim.t, events: sim.events, finishT: sim.finishT, winner: sim.winner?.label ?? null };
}

export async function renderSim(spec: SimSpec, outDir: string, opts: { voicePath?: string; onProgress?: (pct: number) => void } = {}): Promise<RenderResult> {
  mkdirSync(outDir, { recursive: true });
  await preloadAssets(spec);
  const pre = simulate(spec);
  const wav = join(outDir, 'audio.wav');
  synthesize(pre.events, pre.duration + 0.5, spec, wav);

  const videoPath = join(outDir, 'video.mp4');
  const thumbPath = join(outDir, 'thumb.png');
  const args = ['-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-', '-i', wav];
  if (opts.voicePath) {
    args.push('-i', opts.voicePath, '-filter_complex', '[2:a]adelay=250|250,volume=1.6[v];[1:a][v]amix=inputs=2:duration=first:normalize=0[a]', '-map', '0:v', '-map', '[a]');
  }
  args.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', videoPath);
  const ff = spawn('ffmpeg', args, { stdio: ['pipe', 'ignore', 'pipe'] });
  let ffErr = '';
  ff.stderr.on('data', (d) => { ffErr = (ffErr + d).slice(-4000); });
  const done = new Promise<void>((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg exited ${c}: ${ffErr}`)))));

  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const sim = createSim(spec);
  const dt = 1 / (FPS * SUB);
  const frames = Math.ceil(pre.duration * FPS);
  // thumbnail: the most dramatic moment, just before the result
  const thumbFrame = Number.isFinite(pre.finishT) ? Math.max(0, Math.floor((pre.finishT - 0.4) * FPS)) : Math.floor(frames * 0.6);

  for (let f = 0; f < frames; f++) {
    for (let s = 0; s < SUB; s++) sim.step(dt);
    sim.draw(ctx);
    if (f === thumbFrame) writeFileSync(thumbPath, await canvas.encode('png'));
    const ok = ff.stdin.write(canvas.data());
    if (!ok) await new Promise((r) => ff.stdin.once('drain', r));
    if (f % 60 === 0) opts.onProgress?.(Math.round((f / frames) * 100));
  }
  ff.stdin.end();
  await done;
  return { videoPath, thumbPath, durationSec: pre.duration, winner: pre.winner };
}
