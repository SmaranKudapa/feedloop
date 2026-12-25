import { createCanvas, ImageData } from '@napi-rs/canvas';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { preloadAssets } from './assets.js';
import { synthesize } from './audio.js';
import { createSim } from '../formats/sim-registry.js';
import { H, W, type Sim } from './sims.js';
import type { SimSpec, SoundEvent } from './types.js';

export const FPS = 30;
const SUB = 8; // physics substeps per frame

export type SimFactory = (spec: SimSpec) => Sim;
/** A measured fact about a render (share of frames that are right, 0-1). `min`: a hard floor, checked in code whether
 * the reviewer is on or off; a render below it is never queued (producer.ts). */
export interface QaFact { key: string; label: string; value: number; min?: number; note?: string }
export interface RenderResult { videoPath: string; thumbPath: string; durationSec: number; winner: string | null; qa: QaFact[] }
export interface Pre { duration: number; events: SoundEvent[]; finishT: number; winner: string | null; finished: boolean; qa: QaFact[]; thumbT?: number }

/** Headless pass: run the sim to learn its length and collect sound events. */
export function simulate(spec: SimSpec, factory: SimFactory = createSim): Pre {
  const sim = factory(spec);
  const dt = 1 / (FPS * SUB);
  // the end card length is up to the sim (data formats hold a full leaderboard), so the cap allows for it
  const outro = typeof sim.outroSec === 'function' ? sim.outroSec() : 2.2; // invented formats may not have it
  const cap = spec.durationSec + 15 + outro + 1;
  while (sim.t < cap && !(sim.finished && sim.t >= sim.finishT + outro)) sim.step(dt);
  return { duration: sim.t, events: sim.events, finishT: sim.finishT, winner: sim.winner?.label ?? null, finished: sim.finished, qa: (sim as any).qaSummary?.() ?? [], thumbT: (sim as any).thumbT };
}

/** Draws every frame of the video as raw RGBA. */
export async function* frameStream(spec: SimSpec, duration: number, factory: SimFactory = createSim): AsyncGenerator<Buffer> {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const sim = factory(spec);
  const dt = 1 / (FPS * SUB);
  const frames = Math.ceil(duration * FPS);
  for (let f = 0; f < frames; f++) {
    for (let s = 0; s < SUB; s++) sim.step(dt);
    sim.draw(ctx);
    yield canvas.data(); // already a fresh copy of the pixels
    // @napi-rs/canvas frees each frame's pixel buffer in a finalizer that only runs when the event loop
    // turns; without this a long render keeps every frame (~8 MB each) and can run out of memory
    if (f % 8 === 7) await new Promise<void>((r) => setImmediate(r));
  }
}

/** Encodes frames + synthesized audio into an MP4, saving the most dramatic frame as the thumbnail. */
export async function encode(spec: SimSpec, pre: Pre, frames: AsyncIterable<Buffer>, outDir: string, opts: { voicePath?: string; voiceDelayMs?: number; voiceVolume?: number; quality?: 'high'; onProgress?: (pct: number) => void } = {}): Promise<RenderResult> {
  mkdirSync(outDir, { recursive: true });
  const wav = join(outDir, 'audio.wav');
  synthesize(pre.events, pre.duration + 0.5, spec, wav);
  const videoPath = join(outDir, 'video.mp4');
  const thumbPath = join(outDir, 'thumb.png');
  const args = ['-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-', '-i', wav];
  if (opts.voicePath) {
    // the limiter keeps a sound effect that lands on a word from crackling
    const delay = opts.voiceDelayMs ?? 250, vol = opts.voiceVolume ?? 1.6;
    args.push('-i', opts.voicePath, '-filter_complex', `[2:a]adelay=${delay}|${delay},volume=${vol}[v];[1:a][v]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.84:level=false:attack=3:release=80[a]`, '-map', '0:v', '-map', '[a]');
  }
  // the animated stories ask for the best encode (slower preset, lower CRF, tuned for flat-colour animation)
  args.push('-c:v', 'libx264', ...(opts.quality === 'high' ? ['-preset', 'slow', '-crf', '17', '-tune', 'animation', '-maxrate', '5M', '-bufsize', '10M'] : ['-preset', 'veryfast', '-crf', '20']), '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', videoPath);
  const ff = spawn('ffmpeg', args, { stdio: ['pipe', 'ignore', 'pipe'] });
  let ffErr = '';
  ff.stderr.on('data', (d) => { ffErr = (ffErr + d).slice(-4000); });
  const done = new Promise<void>((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg exited ${c}: ${ffErr}`)))));

  const total = Math.ceil(pre.duration * FPS);
  const thumbFrame = pre.thumbT !== undefined ? Math.floor(pre.thumbT * FPS) : Number.isFinite(pre.finishT) ? Math.max(0, Math.floor((pre.finishT - 0.4) * FPS)) : Math.floor(total * 0.6);
  let f = 0;
  for await (const frame of frames) {
    if (f === thumbFrame) writeFileSync(thumbPath, await toPng(frame));
    if (!ff.stdin.write(frame)) await new Promise((r) => ff.stdin.once('drain', r));
    if (f % 60 === 0) opts.onProgress?.(Math.round((f / total) * 100));
    f++;
  }
  ff.stdin.end();
  await done;
  return { videoPath, thumbPath, durationSec: pre.duration, winner: pre.winner, qa: pre.qa ?? [] };
}

export async function toPng(rgba: Buffer, scale = 1) {
  const c = createCanvas(W, H);
  c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, rgba.byteLength), W, H), 0, 0);
  if (scale === 1) return c.encode('png');
  const s = createCanvas(Math.round(W * scale), Math.round(H * scale));
  s.getContext('2d').drawImage(c, 0, 0, s.width, s.height);
  return s.encode('png');
}

export async function renderSim(spec: SimSpec, outDir: string, opts: { voicePath?: string; onProgress?: (pct: number) => void } = {}, factory: SimFactory = createSim): Promise<RenderResult> {
  await preloadAssets(spec);
  const pre = simulate(spec, factory);
  return encode(spec, pre, frameStream(spec, pre.duration, factory), outDir, opts);
}
