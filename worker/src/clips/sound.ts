/**
 * The sound of an edited clip: the game's own sound following the cut (skips, freezes) with effects on top. Every effect
 * is made here from scratch, except the vine boom: the owner wants the real one (Dec 24 2026), so it is fetched from
 * Remotion's public sound library when a clip needs it. It has no clear licence, so it is not kept in this repo.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Cue, Timeline } from './edit.js';
import { FPS } from './edit.js';

export const RATE = 48000;
const TAU = Math.PI * 2;

const VINE_URL = 'https://remotion.media/vine-boom.wav';
let vine: Float32Array | null = null;
/** Gets the real vine boom ready. Without it (site down) the clip still gets a home-made boom. */
export async function loadSounds(cues: Cue[]) {
  if (vine || !cues.some((c) => c.kind === 'vine')) return;
  try {
    const dir = join(process.env.WORK_DIR || '/tmp/feedloop', 'sounds'), file = join(dir, 'vine-boom.wav');
    if (!existsSync(file)) {
      const res = await fetch(VINE_URL, { signal: AbortSignal.timeout(20_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      mkdirSync(dir, { recursive: true }); writeFileSync(`${file}.part`, Buffer.from(await res.arrayBuffer())); renameSync(`${file}.part`, file);
    }
    const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 64 * 1024 * 1024 });
    const all = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length - (raw.length % 4)));
    const first = all.findIndex((v) => Math.abs(v) > 0.02); // the file starts with a little silence; the hit has to land on its frame
    if (first < 0) throw new Error('the file is silent');
    vine = all.slice(first);
  } catch (e) { console.warn(`Vine boom not available, using the home-made one: ${(e as Error).message}`); }
}

function effect(kind: Cue['kind'], step: number): Float32Array {
  if (kind === 'vine' && vine) return vine;
  let seed = 7;
  const noise = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed / 0x7fffffff) * 2 - 1; };
  const make = (sec: number, f: (x: number, i: number) => number) => Float32Array.from({ length: Math.round(sec * RATE) }, (_, i) => f(i / RATE, i));
  if (kind === 'bell') { // a counter bell: bright strike, long clean ring, a tone higher each time
    const f0 = 1568 * 2 ** ((Math.min(step, 7) * 2) / 12);
    const parts = [[1, 1, 1.1], [2.005, 0.45, 0.7], [2.76, 0.4, 0.5], [4.07, 0.2, 0.28], [5.4, 0.16, 0.16]];
    return make(1.5, (x) => Math.min(1, x * 2500) * (parts.reduce((s, [r, a, d]) => s + a * Math.exp(-x / (d * 0.42)) * Math.sin(TAU * f0 * r * x), 0) * 0.36 + (x < 0.006 ? noise() * 0.35 : 0)));
  }
  if (kind === 'boom') { let lp = 0; return make(1.1, (x) => { lp += (noise() - lp) * 0.06; return Math.min(1, x * 400) * (Math.sin(TAU * (46 * x + 5.5 * (1 - Math.exp(-x * 16)))) * Math.exp(-x * 4.2) * 0.95 + lp * Math.exp(-x * 11) * 0.9); }); }
  if (kind === 'vine') { // the meme boom: a falling thud pushed into distortion, then a long dark echo
    const n = Math.round(2 * RATE), dry = new Float32Array(n), out = new Float32Array(n); let lp = 0, ph = 0;
    for (let i = 0; i < n; i++) { const x = i / RATE; ph += (TAU * (44 + 95 * Math.exp(-x * 26))) / RATE; lp += (noise() - lp) * 0.09; dry[i] = Math.tanh((Math.sin(ph) * Math.exp(-x * 5) * 2.6 + Math.sin(ph * 2.02) * Math.exp(-x * 9) * 0.9 + lp * Math.exp(-x * 26) * 3) * Math.min(1, x * 700)); }
    for (const [d, g] of [[0.043, 0.5], [0.071, 0.44], [0.103, 0.36], [0.149, 0.28]]) { const k = Math.round(d * RATE), c = new Float32Array(n); for (let i = 0; i < n; i++) { c[i] = (i >= k ? dry[i - k] + c[i - k] * 0.62 : 0); out[i] += c[i] * g * 0.5; } }
    for (let i = 0; i < n; i++) out[i] = (dry[i] + out[i]) * Math.min(1, (n - i) / (0.4 * RATE)) * 0.95;
    return out;
  }
  if (kind === 'scratch') { let a = 0, b = 0; return make(0.45, (x) => { const k = x / 0.45, sp = Math.abs(Math.sin(Math.PI * (k < 0.4 ? k / 0.4 : (k - 0.4) / 0.6))), n = noise(); a += (n - a) * (0.08 + 0.5 * sp); b += (a - b) * 0.05; return ((a - b) * 1.1 + Math.sin(TAU * (300 * x + 260 * Math.sin(k * 9))) * 0.35) * sp * (1 - k * 0.4); }); }
  if (kind === 'crickets') return make(1.7, (x) => { const c = x % 0.85, chirp = c < 0.36 ? Math.max(0, Math.sin(TAU * 22 * c)) ** 2 : 0; return Math.sin(TAU * 4300 * x) * chirp * 0.24 * Math.min(1, (1.7 - x) * 8); });
  if (kind === 'airhorn') { const saw = (f: number, x: number) => 2 * ((f * x) % 1) - 1; return make(1.05, (x) => { const on = x < 0.11 || (x > 0.16 && x < 0.27) || x > 0.32, w = x > 0.9 ? 1 - (x - 0.9) * 40 : 1; return on ? Math.tanh((saw(466 * (1 - 0.02 * x), x) + saw(471, x) + saw(587, x) + saw(233, x)) * 0.8) * 0.4 * Math.max(0, w) : 0; }); }
  if (kind === 'trombone') { let lp = 0, ph = 0; return make(2.1, (x) => { const i = Math.min(3, Math.floor(x / 0.36)), y = x - i * 0.36, f = [311, 294, 277, 262][i] * (i === 3 ? 1 + 0.02 * Math.sin(TAU * 6 * y) - 0.05 * y : 1); ph += f / RATE; const s = 2 * (ph % 1) - 1, env = Math.min(1, y * 40) * (i < 3 ? Math.max(0, 1 - Math.max(0, y - 0.28) * 14) : Math.max(0, 1 - Math.max(0, y - 0.6) * 2.6)); lp += (s - lp) * (0.05 + 0.09 * env); return lp * env * 0.85; }); }
  if (kind === 'whoosh') { let a = 0, b = 0; return make(0.38, (x) => { const k = x / 0.38, n = noise(); a += (n - a) * (0.05 + 0.4 * k); b += (a - b) * 0.03; return (a - b) * Math.sin(Math.PI * k) ** 2 * 0.75; }); }
  if (kind === 'riser') { let a = 0; return make(1.1, (x) => { const k = x / 1.1; a += (noise() - a) * (0.03 + 0.3 * k * k); return (a * 0.5 + Math.sin(TAU * (240 * x + 330 * x * x)) * 0.16) * k * k * Math.min(1, (1.1 - x) * 60); }); }
  return make(0.12, (x) => Math.sin(TAU * (520 * x + 1900 * x * x)) * Math.exp(-x * 34) * Math.min(1, x * 900) * 0.7); // pop
}

/** game = the recording's sound from the start of the cut, interleaved stereo. Returns the finished mix. */
export function mix(game: Float32Array, start: number, tl: Timeline): Float32Array {
  const total = Math.round(tl.duration * RATE), out = new Float32Array(total * 2), per = RATE / FPS, fade = 200;
  // one run per stretch that plays straight through; a freeze is silent under its effect
  for (let i = 0; i < tl.frames.length;) {
    let j = i + 1;
    while (j < tl.frames.length && Math.abs(tl.frames[j] - tl.frames[j - 1] - 1 / FPS) < 1e-3) j++;
    const still = j === i + 1 && (tl.frames[i + 1] === tl.frames[i] || tl.frames[i - 1] === tl.frames[i]);
    if (!still || j - i > 1) {
      const from = Math.round((tl.frames[i] - start) * RATE), at = Math.round(i * per), n = Math.round((j - i) * per);
      for (let k = 0; k < n; k++) {
        const g = Math.min(1, k / fade, (n - k) / fade);
        for (const ch of [0, 1]) { const o = (at + k) * 2 + ch; if (o < out.length) out[o] = (game[(from + k) * 2 + ch] ?? 0) * g * 0.7; }
      }
    }
    i = j;
  }
  for (const c of tl.cues) {
    const fx = effect(c.kind, c.step), at = Math.round(c.t * RATE);
    for (let k = 0; k < fx.length && at + k < total; k++) {
      const duck = c.kind === 'vine' ? 1 - 0.75 * Math.exp(-k / (RATE * 0.45)) : c.kind === 'bell' || c.kind === 'boom' ? 1 - 0.45 * Math.exp(-k / (RATE * 0.25)) : 1; // the hit is heard over the game
      for (const ch of [0, 1]) { const o = (at + k) * 2 + ch; out[o] = out[o] * duck + fx[k] * c.level * 0.8; }
    }
  }
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i]);
  return out;
}
