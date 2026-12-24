/**
 * Cuts one moment out of a recording and makes it vertical (family 'clips'). ffmpeg does the video work; the only
 * drawing is the creator's credit, the label of a paid clip and, when the plan has them, a hook line over the first seconds and an end line over the last.
 */
import { createCanvas, type SKRSContext2D } from '@napi-rs/canvas';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fetchFootage, probe, type Pay } from '../clips/footage.js';
import type { RenderResult } from './render.js';
import type { SimSpec } from './types.js';

export type Layout = 'crop' | 'square' | 'wide' | 'stack';
export const LAYOUTS: Layout[] = ['crop', 'square', 'wide', 'stack'];
export interface Box { x: number; y: number; w: number; h: number } // fractions of the source frame
export interface ClipPlan {
  footage: string; url: string; start: number; end: number; peak: number;
  layout: Layout; focusX: number; face?: Box;
  hook?: string; // drawn for the first 3 s; empty = no text
  endLine?: string; // drawn for the last 3 s: what the campaign wants viewers told
  credit?: string; // drawn the whole time
  caption: string[]; // lines the caption must carry (clips/footage.ts)
  pay?: Pay; // the campaign that pays for this clip: draws the ad label, and clips/payouts.ts keeps track of it
}
export const clipOf = (spec: Pick<SimSpec, 'custom'>) => (spec.custom as { clip?: ClipPlan } | undefined)?.clip;

const W = 1080, H = 1920, HOOK_SEC = 3, END_SEC = 3;
const even = (n: number) => Math.max(2, Math.floor(n / 2) * 2);
const lim = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

/** Largest crop of the given shape, its middle at focusX (0 left, 1 right). */
function cropTo(sw: number, sh: number, aspect: number, focusX: number) {
  const w = even(Math.min(sw, sh * aspect)), h = even(Math.min(sh, w / aspect));
  return `crop=${w}:${h}:${Math.floor(lim(focusX * sw - w / 2, 0, sw - w))}:${Math.floor((sh - h) / 2)}`;
}

/** The ffmpeg picture chain from [0:v] to [pic], 1080x1920. */
export function pictureChain(c: Pick<ClipPlan, 'layout' | 'focusX' | 'face'>, sw: number, sh: number): string {
  const fill = (w: number, h: number) => `scale=${w}:${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${w}:${h},setsar=1`;
  if (c.layout === 'stack' && c.face) {
    const f = c.face, w = even(f.w * sw), h = even(f.h * sh);
    return `[0:v]fps=30,split=2[a][b];[a]crop=${w}:${h}:${Math.floor(f.x * sw)}:${Math.floor(f.y * sh)},${fill(W, 720)}[top];[b]${cropTo(sw, sh, W / 1200, c.focusX)},${fill(W, 1200)}[low];[top][low]vstack=inputs=2[pic]`;
  }
  if (c.layout === 'square' || c.layout === 'wide') {
    const front = c.layout === 'square' ? `${cropTo(sw, sh, 1, c.focusX)},scale=${W}:-2:flags=lanczos` : `scale=${W}:-2:flags=lanczos`;
    return `[0:v]fps=30,split=2[a][b];[a]scale=270:480:force_original_aspect_ratio=increase,crop=270:480,boxblur=10:2,eq=brightness=-0.18,scale=${W}:${H},setsar=1[back];[b]${front},setsar=1[front];[back][front]overlay=0:(H-h)/2[pic]`;
  }
  return `[0:v]fps=30,${cropTo(sw, sh, 9 / 16, c.focusX)},${fill(W, H)}[pic]`;
}

function wrap(ctx: SKRSContext2D, text: string, max: number) {
  const lines: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const last = lines.at(-1);
    if (last && ctx.measureText(`${last} ${word}`).width <= max) lines[lines.length - 1] = `${last} ${word}`; else lines.push(word);
  }
  return lines;
}
function textLayer(file: string, draw: (ctx: SKRSContext2D) => void) {
  const c = createCanvas(W, H);
  draw(c.getContext('2d'));
  writeFileSync(file, c.toBuffer('image/png'));
}
const FONT = 'Inter, "DejaVu Sans", sans-serif';
function drawCredit(ctx: SKRSContext2D, credit: string) {
  let size = 34;
  const text = `Clip: ${credit}`;
  do ctx.font = `600 ${size}px ${FONT}`; while (ctx.measureText(text).width > 760 && --size > 18);
  const w = ctx.measureText(text).width, x = 44, y = 1530; // above the apps' own title and buttons
  ctx.fillStyle = 'rgba(0,0,0,0.62)';
  ctx.beginPath(); ctx.roundRect(x, y, w + 40, size + 26, 14); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x + 20, y + (size + 26) / 2 + 1);
}
/** Paid clips say so from the first frame: low on the left, right above the credit (Smaran, Dec 23 2026) and clear of the apps' own title and buttons. */
function drawAd(ctx: SKRSContext2D) {
  ctx.font = `700 34px ${FONT}`;
  const w = ctx.measureText('Paid ad').width;
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(44, 1458, w + 40, 60, 14); ctx.fill();
  ctx.fillStyle = '#000'; ctx.textBaseline = 'middle'; ctx.fillText('Paid ad', 64, 1489);
}
function drawHook(ctx: SKRSContext2D, hook: string) {
  let size = 84, lines: string[] = [];
  do { ctx.font = `800 ${size}px ${FONT}`; lines = wrap(ctx, hook, 900); } while ((lines.length > 3 || lines.some((l) => ctx.measureText(l).width > 940)) && (size -= 4) > 40);
  ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.2; ctx.strokeStyle = '#000'; ctx.fillStyle = '#fff';
  lines.forEach((l, i) => { const y = 230 + i * size * 1.16; ctx.strokeText(l, W / 2, y); ctx.fillText(l, W / 2, y); });
}

export async function renderClip(spec: SimSpec, outDir: string, opts: { onProgress?: (pct: number) => void } = {}): Promise<RenderResult> {
  const c = clipOf(spec);
  if (!c) throw new Error('This plan has no clip in it');
  mkdirSync(outDir, { recursive: true });
  const src = await fetchFootage(c.url), p = probe(src), len = c.end - c.start;
  if (c.end > p.duration + 0.2 || len < 3) throw new Error('The planned moment is outside the footage');
  const videoPath = join(outDir, 'video.mp4'), thumbPath = join(outDir, 'thumb.png');
  const args = ['-y', '-nostdin', '-ss', c.start.toFixed(2), '-t', len.toFixed(2), '-i', src];
  let chain = pictureChain(c, p.width, p.height), last = 'pic', n = 1;
  const layer = (name: string, draw: (ctx: SKRSContext2D) => void, when = '') => {
    const f = join(outDir, `${name}.png`);
    textLayer(f, draw); args.push('-i', f);
    chain += `;[${last}][${n}:v]overlay=0:0${when}[${name}]`; last = name; n++;
  };
  if (c.credit) layer('credit', (ctx) => drawCredit(ctx, c.credit!));
  if (c.pay) layer('ad', drawAd);
  if (c.hook) layer('hook', (ctx) => drawHook(ctx, c.hook!), `:enable='lt(t,${HOOK_SEC})'`);
  if (c.endLine) layer('end', (ctx) => drawHook(ctx, c.endLine!), `:enable='gte(t,${(len - END_SEC).toFixed(2)})'`);
  const sound = `[0:a]loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,afade=t=in:d=0.04,afade=t=out:st=${Math.max(0, len - 0.15).toFixed(2)}:d=0.15[snd]`;
  args.push('-filter_complex', `${chain};${sound}`, '-map', `[${last}]`, '-map', '[snd]', '-t', len.toFixed(2),
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-maxrate', '8M', '-bufsize', '16M', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-progress', 'pipe:1', videoPath);
  await new Promise<void>((res, rej) => {
    const ff = spawn('ffmpeg', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let err = '';
    ff.stdout.on('data', (d) => { const m = String(d).match(/out_time_us=(\d+)/); if (m) opts.onProgress?.(Math.min(99, Math.round(+m[1] / 1e4 / len))); });
    ff.stderr.on('data', (d) => { err = (err + d).slice(-3000); });
    ff.on('error', rej);
    ff.on('close', (code) => (code === 0 ? res() : rej(new Error(`ffmpeg exited ${code}: ${err}`))));
  });
  const made = probe(videoPath);
  if (Math.abs(made.duration - len) > 1) throw new Error(`The clip came out ${made.duration.toFixed(1)}s long instead of ${len.toFixed(1)}s`);
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', lim(c.peak - c.start, 0, len - 0.5).toFixed(2), '-i', videoPath, '-frames:v', '1', thumbPath]);
  return { videoPath, thumbPath, durationSec: made.duration, winner: null, qa: [] };
}
