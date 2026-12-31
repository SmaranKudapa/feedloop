/**
 * Cuts one moment out of a recording, makes it vertical and edits it (family 'clips'). ffmpeg reads, crops and encodes;
 * every frame then gets the edit on top: zoom, flash and freeze on the hits, timed captions, the hit counter, the
 * creator's credit, the label of a paid clip and the closing line a campaign asks for (clips/edit.ts has the timing).
 */
import { createCanvas, ImageData, loadImage, type Canvas, type Image, type SKRSContext2D } from '@napi-rs/canvas';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanEdit, FPS, timeline, type Edit, type Say, type Timeline } from '../clips/edit.js';
import { fetchFootage, fetchLogo, probe, type Pay } from '../clips/footage.js';
import { drawReaction, loadFaces } from '../clips/reactions.js';
import { loadSounds, mix, RATE } from '../clips/sound.js';
import type { RenderResult } from './render.js';
import type { SimSpec } from './types.js';

export type Layout = 'crop' | 'tall' | 'square' | 'wide' | 'stack';
export const LAYOUTS: Layout[] = ['crop', 'tall', 'square', 'wide', 'stack'];
export interface Box { x: number; y: number; w: number; h: number } // fractions of the source frame
export interface ClipPlan {
  footage: string; url: string; start: number; end: number; peak: number;
  layout: Layout; focusX: number; face?: Box;
  game?: string; // so results can be compared by game (agents/strategist.ts)
  edit?: Edit; // captions, hits, sounds and dead time (clips/edit.ts); without it the cut plays plain
  hook?: string; // the first caption; drawn on its own for 3 s when there is no edit
  endLine?: string; // drawn over the last seconds: what the campaign wants viewers told
  credit?: string; // drawn the whole time
  logo?: string; // link to the campaign's logo, drawn the whole time
  caption: string[]; // lines the caption must carry (clips/footage.ts)
  pay?: Pay; // the campaign that pays for this clip: draws the ad label, and clips/payouts.ts keeps track of it
}
export const clipOf = (spec: Pick<SimSpec, 'custom'>) => (spec.custom as { clip?: ClipPlan } | undefined)?.clip;

const W = 1080, H = 1920, HOOK_SEC = 3, TALL_Y = 250;
const even = (n: number) => Math.max(2, Math.floor(n / 2) * 2);
const lim = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

/** Where the crop looks at time t of the cut: one place, or gliding between the edit's focus points. */
function focusExpr(focusX: number, focus: { t: number; x: number }[]): string {
  if (!focus.length) return String(focusX);
  let e = String(focus[focus.length - 1].x);
  for (let i = focus.length - 2; i >= 0; i--) { const p = focus[i], q = focus[i + 1]; e = `if(lt(t,${q.t.toFixed(2)}),${p.x}+(${(q.x - p.x).toFixed(4)})*max(0,(t-${p.t.toFixed(2)})/${Math.max(0.05, q.t - p.t).toFixed(2)}),${e})`; }
  return e;
}
/** Largest crop of the given shape, its middle at the focus (0 left, 1 right). */
function cropTo(sw: number, sh: number, aspect: number, look: string) {
  const w = even(Math.min(sw, sh * aspect)), h = even(Math.min(sh, w / aspect));
  return `crop=${w}:${h}:'max(0,min(${sw - w},(${look})*${sw}-${w / 2}))':${Math.floor((sh - h) / 2)}`;
}

/** The ffmpeg picture chain from [0:v] to [pic], 1080x1920. Focus times are seconds from the start of the cut. */
export function pictureChain(c: Pick<ClipPlan, 'layout' | 'focusX' | 'face'>, sw: number, sh: number, focus: { t: number; x: number }[] = []): string {
  const look = focusExpr(c.focusX, focus);
  const fill = (w: number, h: number) => `scale=${w}:${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${w}:${h},setsar=1`;
  if (c.layout === 'stack' && c.face) {
    const f = c.face, w = even(f.w * sw), h = even(f.h * sh);
    return `[0:v]fps=${FPS},split=2[a][b];[a]crop=${w}:${h}:${Math.floor(f.x * sw)}:${Math.floor(f.y * sh)},${fill(W, 720)}[top];[b]${cropTo(sw, sh, W / 1200, look)},${fill(W, 1200)}[low];[top][low]vstack=inputs=2[pic]`;
  }
  if (c.layout === 'tall' || c.layout === 'square' || c.layout === 'wide') {
    const front = c.layout === 'wide' ? `scale=${W}:-2:flags=lanczos` : `${cropTo(sw, sh, c.layout === 'tall' ? 3 / 4 : 1, look)},scale=${W}:-2:flags=lanczos`;
    return `[0:v]fps=${FPS},split=2[a][b];[a]scale=270:480:force_original_aspect_ratio=increase,crop=270:480,boxblur=10:2,eq=brightness=-0.18,scale=${W}:${H},setsar=1[back];[b]${front},setsar=1[front];[back][front]overlay=0:${c.layout === 'tall' ? TALL_Y : '(H-h)/2'}[pic]`;
  }
  return `[0:v]fps=${FPS},${cropTo(sw, sh, 9 / 16, look)},${fill(W, H)}[pic]`;
}

function wrap(ctx: SKRSContext2D, text: string, max: number) {
  const lines: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const last = lines.at(-1);
    if (last && ctx.measureText(`${last} ${word}`).width <= max) lines[lines.length - 1] = `${last} ${word}`; else lines.push(word);
  }
  return lines;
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
/** The campaign's logo, where one is required: on a dark plate right above the "Paid ad" label, so the game stays visible. */
function drawLogo(ctx: SKRSContext2D, logo: Image) {
  const k = Math.min(230 / logo.width, 84 / logo.height), w = logo.width * k, h = logo.height * k;
  ctx.fillStyle = 'rgba(0,0,0,0.62)'; ctx.beginPath(); ctx.roundRect(44, 1442 - h - 24, w + 32, h + 24, 14); ctx.fill();
  ctx.drawImage(logo, 60, 1442 - h - 12, w, h);
}
const YELLOW = '#ffe14d', RED = '#ff3b4e';
/** Big outlined words. *stars* mark the words in colour. How they arrive is the caption's `say`; late = seconds since the punchline landed. */
function drawCaption(ctx: SKRSContext2D, text: string, age: number, y: number, max = 96, say: Say = 'pop', late = age) {
  if (say === 'flat') max = 62;
  const words = text.split(/\s+/).filter(Boolean);
  let on = false;
  const parts = words.map((w) => { if (w.startsWith('*')) on = true; const r = { w: w.replace(/\*/g, ''), hot: on }; if (/\*\W*$/.test(w)) on = false; return r; }).filter((p) => p.w);
  const plain = parts.map((p) => p.w).join(' ');
  let size = max + 6, lines: string[] = [];
  do { size -= 6; ctx.font = `900 ${size}px ${FONT}`; lines = wrap(ctx, plain, 900); } while (size > 48 && (lines.length > 2 || lines.some((l) => ctx.measureText(l).width > 930)));
  const bounce = (a: number) => (a < 0.1 ? 0.55 + 6 * a : 1.15 - 0.15 * Math.min(1, (a - 0.1) / 0.1));
  const pop = say === 'pop' || say === 'wait' ? bounce(age) : 1, shake = say === 'wait' && late >= 0 ? 15 * Math.exp(-late * 8) : 0;
  ctx.save();
  ctx.translate(W / 2 + Math.sin(late * 95) * shake, y + Math.cos(late * 80) * shake); ctx.scale(pop, pop);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.24; ctx.strokeStyle = '#000';
  const space = ctx.measureText(' ').width;
  for (const pass of ['stroke', 'fill']) {
    let i = 0;
    lines.forEach((l, k) => {
      let x = -ctx.measureText(l).width / 2;
      const ly = (k - (lines.length - 1) / 2) * size * 1.14;
      for (const w of l.split(' ')) {
        const n = i, p = parts[i++], wide = ctx.measureText(w).width, since = say === 'build' ? age - n * 0.17 : say === 'wait' && p?.hot ? late : 9;
        if (since >= 0) { // a word that hasn't come yet leaves its place empty, so nothing jumps around
          const k = since < 0.2 ? bounce(since) : 1;
          ctx.save(); ctx.translate(x + wide / 2, ly); ctx.scale(k, k);
          if (pass === 'stroke') ctx.strokeText(w, -wide / 2, 0); else { ctx.fillStyle = p?.hot ? YELLOW : '#fff'; ctx.fillText(w, -wide / 2, 0); }
          ctx.restore();
        }
        x += wide + space;
      }
    });
  }
  ctx.restore();
}
/** One slot per hit; they fill as the hits land, so viewers see that more is coming. */
function drawCounter(ctx: SKRSContext2D, hits: number[], t: number) {
  const gap = 92, x0 = W / 2 - ((hits.length - 1) * gap) / 2, y = 170;
  hits.forEach((h, i) => {
    const age = t - h, done = age >= 0, k = done ? 1 + 0.7 * Math.exp(-age * 9) : 1;
    ctx.save(); ctx.translate(x0 + i * gap, y); ctx.scale(k, k);
    ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fillStyle = done ? RED : 'rgba(0,0,0,0.55)'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; ctx.stroke();
    if (done) { ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-13, -13); ctx.lineTo(13, 13); ctx.moveTo(13, -13); ctx.lineTo(-13, 13); ctx.stroke(); }
    ctx.restore();
  });
}

/** Where a spot of the recording (0-1) sits on the finished picture. */
function spot(c: ClipPlan, sw: number, sh: number, t: number, x: number, y: number): { x: number; y: number } {
  if (c.layout === 'wide') { const h = (W * sh) / sw; return { x: x * W, y: (H - h) / 2 + y * h }; }
  const f = c.edit?.focus ?? [], n = f.findIndex((p) => p.t > t);
  const look = !f.length ? c.focusX : n === 0 ? f[0].x : n < 0 ? f[f.length - 1].x : f[n - 1].x + ((f[n].x - f[n - 1].x) * (t - f[n - 1].t)) / Math.max(0.05, f[n].t - f[n - 1].t);
  const [top, high, aspect] = c.layout === 'tall' ? [TALL_Y, 1440, 3 / 4] : c.layout === 'square' ? [(H - W) / 2, W, 1] : c.layout === 'stack' && c.face ? [720, 1200, W / 1200] : [0, H, 9 / 16];
  const cw = Math.min(1, (sh * aspect) / sw), left = lim(look - cw / 2, 0, 1 - cw);
  return { x: lim((x - left) / cw, 0, 1) * W, y: top + y * high };
}

/** Everything the edit puts over the picture at time t. */
function drawFrame(ctx: SKRSContext2D, pic: Canvas, tl: Timeline, c: ClipPlan, t: number, size: { width: number; height: number }, logo?: Image) {
  const last = [...tl.hits].reverse().find((h) => t >= h - 1e-6), age = last == null ? 9 : t - last, final = last != null && last === tl.hits.at(-1);
  const zoom = 1 + (final ? 0.24 : 0.13) * Math.exp(-age * (final ? 2.6 : 5)), shake = 16 * Math.exp(-age * 9);
  ctx.save();
  ctx.translate(W / 2 + Math.sin(t * 91) * shake, H * 0.46 + Math.cos(t * 77) * shake); ctx.scale(zoom, zoom); ctx.translate(-W / 2, -H * 0.46);
  ctx.drawImage(pic, 0, 0); ctx.restore();
  const punch = tl.punches.find((p) => t >= p.from - 1e-6 && t < p.to - 1e-6);
  if (punch) { // the frozen picture snaps in on the spot and keeps creeping closer
    const a = t - punch.from, z = 1 + (punch.zoom - 1) * Math.min(1, a / 0.07) * (1 + 0.1 * (a / punch.hold)), s = 22 * Math.exp(-a * 9), p = spot(c, size.width, size.height, punch.t, punch.x, punch.y);
    ctx.save(); ctx.translate(lim(W / 2 - p.x * z, W - W * z, 0) + Math.sin(t * 91) * s, lim(H * 0.5 - p.y * z, H - H * z, 0) + Math.cos(t * 77) * s); ctx.scale(z, z); ctx.drawImage(pic, 0, 0); ctx.restore();
    if (punch.gray) { ctx.save(); ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'color-dodge'; ctx.fillStyle = '#585858'; ctx.fillRect(0, 0, W, H); ctx.restore(); } // grey, and lighter so dark games stay readable
  }
  const again = tl.replay && t >= tl.replay.from - 1e-6 && t < tl.replay.to - 1e-6 ? tl.replay : undefined;
  if (again) { // the replay leans in on the spot, slowly
    const z = 1.12 + 0.2 * ((t - again.from) / (again.to - again.from)), p = spot(c, size.width, size.height, c.edit?.replay?.from ?? c.start, again.x, again.y);
    ctx.save(); ctx.translate(lim(W / 2 - p.x * z, W - W * z, 0), lim(H * 0.5 - p.y * z, H - H * z, 0)); ctx.scale(z, z); ctx.drawImage(pic, 0, 0); ctx.restore();
  }
  // a short flash marks the jump from a teaser to the start, and from the end to a replay
  for (const j of [tl.teaser?.to, tl.replay?.from]) if (j != null && t >= j - 1e-6 && t < j + 0.14) { ctx.fillStyle = `rgba(255,255,255,${(0.7 * (1 - (t - j) / 0.14)).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
  if (age < 0.14) { ctx.fillStyle = `rgba(255,255,255,${(0.5 * (1 - age / 0.14)).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
  const closing = tl.end && t >= tl.end.from - 1e-6;
  if (closing) { ctx.fillStyle = `rgba(0,0,0,${(0.45 * Math.min(1, (t - tl.end!.from) / 0.2)).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
  if (c.edit?.counter) drawCounter(ctx, tl.hits, t);
  for (const r of tl.reactions) if (t >= r.from - 1e-6 && t < r.to - 1e-6 && !closing) drawReaction(ctx, r.face, r.at, r.move, t - r.from, r.to - r.from);
  const cap = tl.captions.find((x) => t >= x.from - 1e-6 && t < x.to - 1e-6);
  if (closing) drawCaption(ctx, tl.end!.text, t - tl.end!.from, 820, 112);
  else if (cap) drawCaption(ctx, cap.text, t - cap.from, 580, 96, cap.say, t - cap.reveal);
  ctx.textAlign = 'left';
  if (logo) drawLogo(ctx, logo);
  if (c.credit) drawCredit(ctx, c.credit);
  if (c.pay) drawAd(ctx);
}

export async function renderClip(spec: SimSpec, outDir: string, opts: { onProgress?: (pct: number) => void } = {}): Promise<RenderResult> {
  const c = clipOf(spec);
  if (!c) throw new Error('This plan has no clip in it');
  mkdirSync(outDir, { recursive: true });
  const src = await fetchFootage(c.url), p = probe(src), len = c.end - c.start;
  if (c.end > p.duration + 0.2 || len < 3) throw new Error('The planned moment is outside the footage');
  const edit = cleanEdit(c.edit, c.start, c.end, c.edit?.hardEnd ? 4 : undefined);
  const tl = timeline(c.start, c.end, edit, c.endLine);
  if (!edit.captions.length && c.hook) tl.captions = [{ from: 0, to: Math.min(HOOK_SEC, tl.end?.from ?? tl.duration), text: c.hook, say: 'pop', reveal: 0 }];
  const logo = c.logo ? await loadImage(await fetchLogo(c.logo)) : undefined; // a clip without the logo it must show is never made
  await loadFaces(tl.reactions.map((r) => r.face));
  const videoPath = join(outDir, 'video.mp4'), thumbPath = join(outDir, 'thumb.png'), wav = join(outDir, 'mix.f32');

  const cut = ['-ss', c.start.toFixed(2), '-t', len.toFixed(2), '-i', src];
  const a = spawnSync('ffmpeg', ['-loglevel', 'error', '-nostdin', ...cut, '-vn', '-af', `loudnorm=I=-18:TP=-2:LRA=11,aresample=${RATE}`, '-ac', '2', '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  if (a.status !== 0) throw new Error(`ffmpeg could not read the clip's sound: ${String(a.stderr).slice(-800)}`);
  const game = new Float32Array(a.stdout.buffer.slice(a.stdout.byteOffset, a.stdout.byteOffset + (a.stdout.length & ~3)));
  await loadSounds(tl.cues);
  const sound = mix(game, c.start, tl);
  writeFileSync(wav, Buffer.from(sound.buffer));

  const enc = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-', '-f', 'f32le', '-ar', String(RATE), '-ac', '2', '-i', wav,
    '-af', `loudnorm=I=-14:TP=-1.5:LRA=11,aresample=${RATE},alimiter=limit=0.8:level=false,${edit.hardEnd ? 'anull' : `afade=t=out:st=${Math.max(0, tl.duration - 0.15).toFixed(2)}:d=0.15`}`, '-t', tl.duration.toFixed(3),
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-maxrate', '10M', '-bufsize', '20M', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', videoPath], { stdio: ['pipe', 'ignore', 'pipe'] });
  let err = '';
  const keep = (d: Buffer) => { err = (err + d).slice(-3000); };
  enc.stderr!.on('data', keep);
  let fail: (e: Error) => void = () => {};
  const done = new Promise<number | null>((res, rej) => { fail = rej; enc.on('close', res); enc.on('error', rej); });
  let broken = false;
  enc.stdin.on('error', () => { broken = true; });

  // the decoder hands out one picture per 1/30 s of the recording; skipped ones are dropped, frozen ones shown again.
  // It only reads forward, so every jump back in time (after a teaser, into a replay) starts it again.
  const size = W * H * 4, pic = createCanvas(W, H), pctx = pic.getContext('2d'), canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
  const runs: { at: number; n: number }[] = [];
  tl.frames.forEach((t, k) => { if (!k || t < tl.frames[k - 1] - 1e-6) runs.push({ at: k, n: 0 }); runs[runs.length - 1].n++; });
  let i = 0;
  for (const run of runs) {
    const stop = run.at + run.n, from = tl.frames[run.at], long = tl.frames[stop - 1] - from + 2 / FPS;
    const dec = spawn('ffmpeg', ['-loglevel', 'error', '-nostdin', '-ss', from.toFixed(3), '-t', long.toFixed(3), '-i', src, '-an', '-filter_complex', pictureChain(c, p.width, p.height, edit.focus.map((f) => ({ t: f.t - from, x: f.x }))), '-map', '[pic]', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { stdio: ['ignore', 'pipe', 'pipe'] });
    dec.stderr!.on('data', keep); dec.on('error', fail);
    let held: Buffer[] = [], have = 0, index = -1;
    const step = async () => { // draws every output frame that shows the picture just read
      while (i < stop && Math.round((tl.frames[i] - from) * FPS) <= index && !broken) {
        drawFrame(ctx, pic, tl, { ...c, edit }, i / FPS, p, logo);
        if (!enc.stdin.write(canvas.data())) await Promise.race([once(enc.stdin, 'drain'), done]);
        if (++i % 30 === 0) opts.onProgress?.(Math.min(99, Math.round((i / tl.frames.length) * 100)));
      }
    };
    for await (const chunk of dec.stdout) {
      held.push(chunk as Buffer); have += (chunk as Buffer).length;
      while (have >= size) {
        const all = held.length === 1 ? held[0] : Buffer.concat(held);
        const f = new Uint8ClampedArray(all.buffer.slice(all.byteOffset, all.byteOffset + size));
        held = [all.subarray(size)]; have -= size; index++;
        if (i < stop && Math.round((tl.frames[i] - from) * FPS) <= index) { pctx.putImageData(new ImageData(f, W, H), 0, 0); await step(); }
      }
      if (broken) break;
    }
    if (index < 0) throw new Error(`ffmpeg could not read the clip: ${err}`);
    index = Infinity; await step(); // a recording a frame shorter than it says: the last picture stays
    if (broken) break;
  }
  enc.stdin.end();
  const code = await done;
  if (code !== 0) throw new Error(`ffmpeg exited ${code}: ${err}`);
  rmSync(wav, { force: true });
  const made = probe(videoPath);
  if (Math.abs(made.duration - tl.duration) > 1) throw new Error(`The clip came out ${made.duration.toFixed(1)}s long instead of ${tl.duration.toFixed(1)}s`);
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', lim((tl.captions[0]?.from ?? 0) + 0.5, 0, tl.duration - 0.5).toFixed(2), '-i', videoPath, '-frames:v', '1', thumbPath]);
  return { videoPath, thumbPath, durationSec: made.duration, winner: null, qa: [] };
}
