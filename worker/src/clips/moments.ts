/**
 * Finds the moments worth clipping in a long recording, with no AI: where the sound jumps above what is normal for
 * that part of the video (shouts, hits, explosions), checked against how much the picture moves. Claude then looks at
 * the best ones and chooses (clips/store.ts). The idea of cutting on sound comes from Clipify (MIT); this is our own code.
 */
import { spawn } from 'node:child_process';
import { probe, type Moment } from './footage.js';

export const HOP = 0.1; // seconds per loudness reading
const RATE = 8000;
export const SHORT = 30; // a file this short was already cut by its owner: it is one moment, used as it is
const LOOK = 30; // how many sound peaks get their picture checked
export const MAX_MOMENTS = 24;

/** Runs ffmpeg and hands over its raw output as it comes, so an hours-long recording never sits in memory. */
function pipe(args: string[], onData: (b: Buffer) => void): Promise<void> {
  return new Promise((res, rej) => {
    const ff = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-nostdin', ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    let err = '';
    ff.stdout.on('data', onData);
    ff.stderr.on('data', (d) => { err = (err + d).slice(-1500); });
    ff.on('error', rej);
    ff.on('close', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg could not read the footage: ${err.trim()}`))));
  });
}

/** Loudness in dB for every 0.1 s. */
export async function loudness(file: string): Promise<Float32Array> {
  const per = Math.round(RATE * HOP), out: number[] = [];
  let sum = 0, n = 0, odd: number | null = null;
  const push = (v: number) => { sum += v * v; if (++n === per) { out.push(10 * Math.log10(sum / per + 1e-9)); sum = 0; n = 0; } };
  await pipe(['-i', file, '-vn', '-ac', '1', '-ar', String(RATE), '-f', 's16le', '-'], (b) => {
    let i = 0;
    if (odd !== null) { push(((b[0] << 24 >> 16) | odd) / 32768); odd = null; i = 1; }
    for (; i + 1 < b.length; i += 2) push(b.readInt16LE(i) / 32768);
    if (i < b.length) odd = b[i];
  });
  return Float32Array.from(out);
}

const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1] ?? 0; };
function smooth(v: Float32Array, half: number) {
  const sum = new Float64Array(v.length + 1), out = new Float32Array(v.length);
  for (let i = 0; i < v.length; i++) sum[i + 1] = sum[i] + v[i];
  for (let i = 0; i < v.length; i++) { const a = Math.max(0, i - half), b = Math.min(v.length, i + half + 1); out[i] = (sum[b] - sum[a]) / (b - a); }
  return out;
}

/** How far each 0.1 s stands out: loudness above the usual of the two minutes around it, plus how many sudden hits are near. */
export function excitement(db: Float32Array): Float32Array {
  const soft = smooth(db, 5), sec = Math.round(1 / HOP);
  const secs = Array.from({ length: Math.ceil(db.length / sec) }, (_, i) => soft[Math.min(soft.length - 1, i * sec)]);
  const usual = secs.map((_, i) => median(secs.slice(Math.max(0, i - 60), i + 61)));
  const hits = new Float32Array(db.length);
  for (let i = 3; i < db.length; i++) if (db[i] > -45 && db[i] - Math.min(db[i - 1], db[i - 2], db[i - 3]) > 9) hits[i] = 1;
  const near = smooth(hits, 2 * sec);
  const e = new Float32Array(db.length);
  for (let i = 0; i < db.length; i++) e[i] = Math.max(0, soft[i] - usual[Math.floor(i / sec)]) / 8 + Math.min(1, near[i] * 8) * 0.8;
  return smooth(e, 7);
}

/** The quietest spot between two times, so a cut never lands in the middle of a word or a hit. */
function quiet(db: Float32Array, from: number, to: number, fallback: number) {
  let best = fallback, low = Infinity;
  const s = smooth(db.slice(Math.max(0, Math.floor(from / HOP)), Math.max(0, Math.ceil(to / HOP))), 1);
  for (let i = 0; i < s.length; i++) if (s[i] < low) { low = s[i]; best = Math.max(0, Math.floor(from / HOP)) * HOP + i * HOP; }
  return best;
}

/** What the picture does in a window: movement, brightness, and how many hard cuts it has. */
async function picture(file: string, start: number, len: number) {
  const W = 64, H = 36, size = W * H, frames: Buffer[] = [];
  let hold = Buffer.alloc(0);
  await pipe(['-ss', start.toFixed(2), '-t', len.toFixed(2), '-i', file, '-an', '-vf', `fps=4,scale=${W}:${H},format=gray`, '-f', 'rawvideo', '-'], (b) => {
    hold = Buffer.concat([hold, b]);
    while (hold.length >= size) { frames.push(Buffer.from(hold.subarray(0, size))); hold = hold.subarray(size); }
  });
  let move = 0, cuts = 0, light = 0;
  frames.forEach((f, k) => {
    let d = 0, l = 0;
    for (let i = 0; i < size; i++) { l += f[i]; if (k) d += Math.abs(f[i] - frames[k - 1][i]); }
    light += l / size; d /= size;
    if (d > 45) cuts++; else move += d;
  });
  const n = Math.max(1, frames.length);
  return { move: move / n, light: light / n, cuts, frames: frames.length };
}

export async function findMoments(file: string): Promise<{ duration: number; moments: Moment[] }> {
  const p = probe(file);
  if (!p.audio) throw new Error('The footage has no sound, and moments are found by their sound');
  if (p.duration < 8) throw new Error('The footage is shorter than 8 seconds');
  const db = await loudness(file), e = excitement(db);
  if (p.duration <= SHORT) {
    const v = await picture(file, 0, p.duration);
    if (v.frames < 8 || v.light < 14 || v.move < 0.35) return { duration: p.duration, moments: [] };
    let at = 0; // its loudest instant, away from the very start and end
    const a = Math.ceil(2 / HOP), b = Math.min(e.length, Math.floor((p.duration - 1.5) / HOP));
    for (let i = a; i < b; i++) if (!at || e[i] > e[at]) at = i;
    const end = Math.floor(p.duration * 100) / 100;
    return { duration: p.duration, moments: [{ start: 0, end, peak: Math.round((at ? at * HOP : p.duration / 2) * 100) / 100, score: 100, why: 'a clip its owner already cut' }] };
  }
  const order = [...e.keys()].filter((i) => e[i] > 0.35 && e[i] >= (e[i - 1] ?? 0) && e[i] >= (e[i + 1] ?? 0)).sort((a, b) => e[b] - e[a]);
  const peaks: number[] = [];
  for (const i of order) {
    const t = i * HOP;
    if (t < 3 || t > p.duration - 2) continue;
    if (peaks.every((q) => Math.abs(q - t) > 18)) peaks.push(t);
    if (peaks.length >= LOOK) break;
  }
  const top = e[Math.round((peaks[0] ?? 0) / HOP)] || 1;
  const found: Moment[] = [];
  for (const peak of peaks) {
    // the build-up matters as much as the payoff: most of the clip is before the peak
    const start = quiet(db, Math.max(0, peak - 16), Math.max(0.5, peak - 9), Math.max(0, peak - 12));
    const end = Math.min(p.duration, quiet(db, peak + 3, Math.min(p.duration, peak + 7), peak + 5));
    const v = await picture(file, start, end - start);
    if (v.frames < 8 || v.light < 14 || v.move < 0.35) continue; // black, frozen or missing picture
    const loud = e[Math.round(peak / HOP)] / top, lively = Math.min(1, v.move / 10);
    const why = [loud > 0.75 ? 'one of the loudest reactions' : 'sudden loud moment', lively > 0.6 ? 'fast picture' : lively < 0.2 ? 'calm picture' : '', v.cuts ? `${v.cuts} cut${v.cuts > 1 ? 's' : ''} inside` : ''].filter(Boolean).join(', ');
    const r = (x: number) => Math.round(x * 100) / 100;
    found.push({ start: r(start), end: r(end), peak: r(peak), score: Math.round((0.7 * loud + 0.3 * lively) * 100), why });
  }
  return { duration: p.duration, moments: found.sort((a, b) => b.score - a.score).slice(0, MAX_MOMENTS) };
}
