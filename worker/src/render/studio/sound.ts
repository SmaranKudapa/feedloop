/** The sound of a skit: the two voices, a quiet music bed under the whole video (like the owner's shorts), and small
 *  pops when something lands on the board, a whoosh when a code card slides in. Made from scratch, nothing to license. */
import { readFileSync, writeFileSync } from 'node:fs';
import type { Resolved } from './plan.js';

export const SR = 48000;
const TAU = Math.PI * 2;

/** Reads a mono or stereo WAV (16-bit or float) and returns it at 48 kHz mono. */
export function readWav(path: string): Float64Array {
  const b = readFileSync(path); let p = 12, fmt = 1, ch = 1, sr = 24000, bits = 16, data: Buffer | null = null;
  while (p + 8 <= b.length) { const id = b.toString('ascii', p, p + 4), n = b.readUInt32LE(p + 4); if (id === 'fmt ') { fmt = b.readUInt16LE(p + 8); ch = b.readUInt16LE(p + 10); sr = b.readUInt32LE(p + 12); bits = b.readUInt16LE(p + 22); } if (id === 'data') data = b.subarray(p + 8, p + 8 + n); p += 8 + n + (n & 1); }
  if (!data) return new Float64Array(0);
  const step = (bits / 8) * ch, n = Math.floor(data.length / step), x = new Float64Array(n);
  for (let i = 0; i < n; i++) { let v = 0; for (let c = 0; c < ch; c++) { const o = i * step + c * (bits / 8); v += fmt === 3 ? data.readFloatLE(o) : bits === 16 ? data.readInt16LE(o) / 32768 : data.readInt32LE(o) / 2147483648; } x[i] = v / ch; }
  const m = Math.round((n * SR) / sr), y = new Float64Array(m); for (let i = 0; i < m; i++) { const f = (i * sr) / SR, k = Math.floor(f), a = x[k] ?? 0, c = x[k + 1] ?? a; y[i] = a + (c - a) * (f - k); } return y;
}
function writeWav(path: string, x: Float64Array) {
  const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), 44 + i * 2); writeFileSync(path, b);
}
const add = (to: Float64Array, x: Float64Array, at: number, g: number) => { const o = Math.round(at * SR); for (let i = 0; i < x.length && o + i < to.length; i++) if (o + i >= 0) to[o + i] += x[i] * g; };
const tone = (d: number, f: (u: number) => number, e: (u: number) => number, wave = (p: number) => Math.sin(TAU * p)) => { const n = Math.floor(d * SR), x = new Float64Array(n); let ph = 0; for (let i = 0; i < n; i++) { const u = i / SR; ph += f(u) / SR; x[i] = wave(ph) * e(u); } return x; };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pop = () => tone(0.12, (u) => 900 - u * 4000, (u) => Math.exp(-u * 40));
const whoosh = () => { const n = Math.floor(0.3 * SR), x = new Float64Array(n); let lp = 0; for (let i = 0; i < n; i++) { const u = i / n; lp += (rnd() * 2 - 1 - lp) * (0.05 + 0.25 * Math.sin(Math.PI * u)); x[i] = lp * Math.sin(Math.PI * u) * 1.6; } return x; };

/** A soft, bouncy loop (88 bpm): pad chords, a plucked bass and a light beat. Quiet: the voices are the point. */
function bed(d: number): Float64Array {
  const x = new Float64Array(Math.ceil(d * SR)), beat = 60 / 88, bar = beat * 4, prog = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
  for (let b = 0; b * bar < d; b++) {
    const ch = prog[b % 4], t0 = b * bar;
    for (const m of ch) add(x, tone(bar, () => hz(m + 12), (u) => Math.min(1, u / 0.3) * Math.min(1, (bar - u) / 0.4) * 0.05, (p) => 2 * Math.abs(2 * (p % 1) - 1) - 1), t0, 1);
    for (let k = 0; k < 4; k++) {
      add(x, tone(0.4, () => hz(ch[0] - 12), (u) => Math.exp(-u * 6) * 0.22), t0 + k * beat, 1);
      add(x, tone(0.18, (u) => 110 * Math.exp(-u * 30) + 45, (u) => Math.exp(-u * 18) * (k % 2 ? 0.12 : 0.3)), t0 + k * beat, 1);
      const hat = new Float64Array(Math.floor(0.05 * SR)); for (let i = 0; i < hat.length; i++) hat[i] = (rnd() * 2 - 1) * Math.exp(-(i / SR) * 90) * 0.05; add(x, hat, t0 + k * beat + beat / 2, 1);
    }
  }
  return x;
}

/** Mixes everything into one 48 kHz WAV. voice(i) = the file of line i (missing = silent line). */
export function writeMix(r: Resolved, voice: (i: number) => string | null, outPath: string) {
  const x = new Float64Array(Math.ceil((r.duration + 0.3) * SR)), music = bed(r.duration + 0.3);
  // the music ducks while someone talks
  const talking = (u: number) => r.lines.some((l) => u >= l.t0 - 0.1 && u <= l.t1 + 0.1);
  for (let i = 0; i < music.length && i < x.length; i++) { const u = i / SR, fade = Math.min(1, u / 0.6) * Math.min(1, (r.duration - u) / 0.8); x[i] += music[i] * (talking(u) ? 0.55 : 1) * Math.max(0, fade); }
  for (const l of r.lines) { const f = voice(l.i); if (f) add(x, readWav(f), l.t0, 1); }
  // pops on items, whooshes on code cards (times follow the stage: items on their word or spread over the line)
  for (const l of r.lines) {
    (l.add ?? []).forEach((it, k, a) => { const w = l.words.find((q) => q.w.toLowerCase().replace(/[^a-z0-9]/g, '').startsWith(String(it.label ?? it.kind).toLowerCase().split(/\s+/)[0].replace(/[^a-z0-9]/g, '').slice(0, 6))); add(x, pop(), w ? w.s + 0.05 : l.t0 + (l.t1 - l.t0) * ((k + 0.6) / (a.length + 0.4)), 0.35); });
    (l.pop ?? []).forEach((_, k) => add(x, pop(), l.t0 + 0.25 + k * 0.35, 0.3));
    if (l.code) add(x, whoosh(), l.t0 - 0.05, 0.25);
  }
  add(x, pop(), r.endAt, 0.4);
  let m = 1e-9; for (const v of x) m = Math.max(m, Math.abs(v)); if (m > 0.98) for (let i = 0; i < x.length; i++) x[i] *= 0.98 / m;
  writeWav(outPath, x);
}
