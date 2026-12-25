/** Every sound of Moo News, made from scratch (no files, nothing to license): effects, music beds, and the final mix. */
import { readFileSync, writeFileSync } from 'node:fs';
import type { Resolved } from './plan.js';

export const SR = 48000;
type Buf = Float64Array;
const TAU = Math.PI * 2, len = (d: number) => Math.max(1, Math.floor(d * SR));
const rng = (seed: number) => { let s = (seed * 16807 + 11) % 2147483647; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const make = (d: number, f: (u: number, i: number) => number): Buf => { const b = new Float64Array(len(d)); for (let i = 0; i < b.length; i++) b[i] = f(i / SR, i); return b; };
const noise = (d: number, seed: number): Buf => { const r = rng(seed); return make(d, () => (r() + r() + r() - 1.5) * 1.2); };
/** RBJ biquad. */
function filt(x: Buf, kind: 'low' | 'high' | 'band', f: number, q = 0.707): Buf {
  const w = (TAU * f) / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q); let b0: number, b1: number, b2: number;
  if (kind === 'low') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; } else if (kind === 'high') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; } else { b0 = al; b1 = 0; b2 = -al; }
  const a0 = 1 + al, a1 = -2 * c, a2 = 1 - al, y = new Float64Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y;
}
const span = (x: Buf, lo: number, hi: number) => filt(filt(x, 'high', lo), 'low', hi);
const env = (x: Buf, f: (u: number, k: number) => number): Buf => x.map((v, i) => v * f(i / SR, i / x.length));
const peak = (x: Buf, to = 1): Buf => { let m = 1e-9; for (const v of x) m = Math.max(m, Math.abs(v)); return x.map((v) => (v / m) * to); };
const mixIn = (...l: [Buf, number][]): Buf => { const o = new Float64Array(Math.max(...l.map(([b]) => b.length))); for (const [b, g] of l) for (let i = 0; i < b.length; i++) o[i] += b[i] * g; return o; };
const sweep = (d: number, f: (u: number) => number, shape: (ph: number) => number = (p) => Math.sin(TAU * p)): Buf => { let ph = 0; return make(d, (u) => { ph += f(u) / SR; return shape(ph); }); };
const steps = (pts: [number, number][]) => (u: number) => { for (let i = 1; i < pts.length; i++) if (u <= pts[i][0]) { const [a, x] = pts[i - 1], [b, y] = pts[i]; return x + ((y - x) * (u - a)) / (b - a); } return pts.at(-1)![1]; };
const saw = (p: number) => 2 * (p % 1) - 1;

const boom = (d = 1.6, f = 42) => sweep(d, (u) => f + 60 * Math.exp(-u * 18), (p) => Math.tanh(2 * Math.sin(TAU * p))).map((v, i) => v * Math.exp((-i / SR) * 3.4));
function fart(d: number, f0: number, wob: number, seed: number, rough: number): Buf {
  const r = rng(seed), k = Array.from({ length: 14 }, () => (r() + r() - 1) * 2), kn = (u: number) => { const p = (u / d) * 13, i = Math.min(12, Math.floor(p)); return k[i] + (k[i + 1] - k[i]) * (p - i); };
  let x = sweep(d, (u) => f0 * (1 + wob * kn(u) * 0.5) * (1 - (0.25 * u) / d), (p) => Math.exp(-(p % 1) * 7) * 2 - 0.6); x = x.map((v) => v * (1 + rough * (r() + r() - 1) * 0.6)); x = filt(x, 'high', 70);
  const y = mixIn([x, 0.4], [span(x, 180, 520), 1.4], [span(x, 700, 1500), 0.8]); return peak(env(y, (u) => Math.min(1, u / 0.02) * Math.min(1, (d - u) / (0.18 * d + 0.02)) * (0.8 + 0.2 * Math.sin(TAU * (5 + 2 * kn(u)) * u))).map((v) => Math.tanh(v * 1.6)));
}
const bell = (f: number, d = 1.4) => make(d, (u) => Math.sin(TAU * f * u) * Math.exp(-u * 3) + 0.4 * Math.sin(TAU * f * 2.76 * u) * Math.exp(-u * 5) + 0.2 * Math.sin(TAU * f * 5.4 * u) * Math.exp(-u * 9));
const pop = (f: number) => make(0.12, (u) => Math.sin(TAU * (f * u + 1800 * u * u)) * Math.exp(-u * 32));
const whoosh = (d = 0.3, seed = 5) => env(span(noise(d, seed), 500, 3500), (_u, k) => Math.sin(Math.PI * k) ** 2);
const throat = (d: number, pitch: (u: number) => number, f1: number, f2: number, seed: number) => { const n = noise(d, seed), x = sweep(d, pitch, saw).map((v, i) => v + 0.15 * n[i]); return peak(env(mixIn([filt(x, 'band', f1, 3), 1.6], [filt(x, 'band', f2, 4), 1]), (_u, k) => Math.sin(Math.PI * Math.min(1, k)) ** 0.6)); };
function screech(seed: number): Buf { const r = rng(seed + 3), off = r() * 100 - 50, n = noise(0.3, seed + 9); const x = sweep(0.3, (u) => 330 + 90 * Math.sin(u * 20 + seed) + off, (p) => Math.sign(Math.sin(TAU * p))).map((v, i) => v * (0.6 + 0.4 * Math.sin((TAU * 46 * i) / SR))); return env(mixIn([span(x, 500, 2600), 1], [span(n, 300, 1500), 0.5]), (_u, k) => Math.sqrt(Math.max(0, Math.sin(Math.PI * k)))); }
/** [sound, how loud it sits in the mix] */
const LIB: Record<string, (n: number) => [Buf, number]> = {
  whoosh: (n) => [whoosh(0.3, n + 5), 1], pop: (n) => [pop(420 + (n % 4) * 70), 0.45], boom: () => [boom(), 0.95], thud: () => [boom(0.35, 62), 0.7], bell: () => [bell(660, 1.2), 0.5], ding: () => [bell(1320, 0.5), 0.3],
  moo: () => [throat(1.05, steps([[0, 118], [0.15, 150], [0.7, 138], [1.05, 98]]), 270, 740, 21), 1], meow: () => [throat(0.75, steps([[0, 420], [0.18, 760], [0.45, 690], [0.75, 380]]), 950, 2100, 22), 0.95], oink: (n) => [mixIn([throat(0.2, steps([[0, 190], [0.2, 130]]), 480, 1300, 23 + n), 1], [env(span(noise(0.2, 24 + n), 300, 1800), (_u, k) => Math.sin(Math.PI * k)), 0.5]), 0.9], bark: () => [throat(0.17, steps([[0, 420], [0.17, 180]]), 600, 1500, 25), 1],
  screech: (n) => [screech(n), 0.75], gurgle: (n) => { const r = rng(n + 3), p = Array.from({ length: 9 }, (_, i) => [(i / 8) * 1, 60 + r() * 130] as [number, number]); return [sweep(1, steps(p)).map((v, i) => v * (0.4 + 0.6 * Math.abs(Math.sin((TAU * 7 * i) / SR))) * Math.sin((Math.PI * i) / SR)), 0.6]; },
  fart: () => [fart(1.75, 72, 0.55, 2, 0.9), 1.7], toot: (n) => [fart(0.3, 190, 0.5, 5 + n, 0.3), 0.6], snip: () => { const c = env(filt(noise(0.06, 31), 'high', 2800), (u) => Math.exp(-u * 90)); const o = new Float64Array(len(0.13)); c.forEach((v, i) => { o[i] += v * 0.7; o[i + len(0.055)] += v; }); return [o, 1.1]; },
  crickets: () => [make(3, (u) => Math.sin(TAU * 4300 * u) * (Math.sin(TAU * 24 * u) > 0.2 ? 1 : 0) * (u % 1.1 < 0.28 ? 1 : 0)), 0.3], wind: () => [env(filt(filt(noise(3.5, 33), 'low', 500), 'high', 120), (u, k) => (1 + 0.4 * Math.sin(u * 1.7)) * Math.min(1, k * 6, (1 - k) * 6)), 0.6],
  siren: () => [env(filt(sweep(2.2, (u) => 620 + 260 * Math.sin(u * 5), (p) => Math.tanh(3 * Math.sin(TAU * p))), 'low', 1800), (_u, k) => Math.min(1, k * 8, (1 - k) * 5)), 0.28], click: () => [env(filt(noise(0.03, 34), 'high', 1500), (u) => Math.exp(-u * 160)), 0.9],
  scratch: () => [env(span(sweep(0.42, steps([[0, 300], [0.12, 1500], [0.2, 400], [0.42, 90]]), saw).map((v, i, a) => v * 0.6 + a[Math.max(0, i - 7)] * 0.4), 200, 4000), (_u, k) => Math.min(1, k * 20, (1 - k) * 6)), 0.7], steps: () => { const s = boom(0.14, 90), o = new Float64Array(len(1)); for (let k = 0; k < 4; k++) s.forEach((v, i) => { if (i + len(k * 0.24) < o.length) o[i + len(k * 0.24)] += v; }); return [o, 0.4]; },
  riser: () => [sweep(1.4, (u) => 180 + 420 * u * u).map((v, i, a) => v * (i / a.length) ** 2), 0.2], buzzer: () => [env(filt(sweep(0.55, () => 150, (p) => Math.sign(Math.sin(TAU * p))), 'low', 1400), (_u, k) => Math.min(1, k * 30, (1 - k) * 12)), 0.4], drip: () => [make(0.16, (u) => Math.sin(TAU * (900 * u + 2600 * u * u)) * Math.exp(-u * 26)), 0.4], alarm: () => [make(1.4, (u) => Math.sin(TAU * (u % 0.35 < 0.17 ? 880 : 660) * u) * 0.7), 0.25],
  cheer: () => { const n = span(noise(1.8, 36), 500, 2600), h = [0, 1, 2, 3, 4].map((k) => throat(1.2, (u) => 230 + k * 47 + 60 * Math.sin(u * 5 + k), 700, 1400, 40 + k)); return [env(mixIn([n, 0.5], ...h.map((b) => [b, 0.2] as [Buf, number])), (_u, k) => Math.min(1, k * 8, (1 - k) * 2)), 0.7]; }, whistle_down: () => [env(sweep(0.75, (u) => 1750 * Math.exp(-u * 2.1) + 18 * Math.sin(TAU * 7 * u)), (_u, k) => Math.min(1, k * 12, (1 - k) * 5)), 0.34], whistle_up: () => [env(sweep(0.5, (u) => 420 * Math.exp(u * 2.7)), (_u, k) => Math.min(1, k * 12, (1 - k) * 6)), 0.3],
  boing: () => [make(0.9, () => 0).map((_v, i) => { const u = i / SR, ph = 150 * u + (70 / (TAU * 11)) * Math.sin(TAU * 11 * u) * 6 * Math.exp(-u * 2.2) + 40 * u * u; return (Math.sin(TAU * ph) + 0.5 * Math.sin(2 * TAU * ph) + 0.25 * Math.sin(3 * TAU * ph)) * Math.exp(-u * 4); }), 0.55], twang: () => [make(0.7, (u) => { const ph = 230 * u + 1.6 * Math.sin(TAU * 26 * u) * Math.exp(-u * 5); return (2 * (((ph % 1) + 1) % 1) - 1) * 0.6 * Math.exp(-u * 5.5); }), 0.5],
  zip: () => [mixIn([env(sweep(0.45, (u) => 160 + 1500 * u * u * 5, saw), (_u, k) => k * k * Math.min(1, (1 - k) * 9)), 0.3], [env(span(noise(0.45, 61), 900, 5200), (_u, k) => k * k * Math.min(1, (1 - k) * 7)), 1]), 0.75], splat: () => [mixIn([env(filt(noise(0.28, 62), 'low', 1300), (u) => Math.exp(-u * 17)), 1.6], [boom(0.25, 70), 0.8], [make(0.16, (u) => Math.sin(TAU * (520 * u - 1300 * u * u)) * Math.exp(-u * 20)), 0.5]), 0.9],
  bonk: () => [make(0.28, (u) => (Math.sin(TAU * (410 * u - 260 * u * u)) + 0.4 * Math.sin(TAU * 980 * u) * Math.exp(-u * 30)) * Math.exp(-u * 17)), 0.75], clang: () => [make(1.3, (u) => [523, 1187, 1741, 2609, 3391].reduce((m, f, i) => m + Math.sin(TAU * f * u) * Math.exp(-u * (3 + i * 2)) / (i + 1.3), 0)), 0.55], tiptoe: () => { const o = new Float64Array(len(1.5)), p = make(0.16, (u) => Math.sin(TAU * 620 * u) * Math.exp(-u * 26)), q = make(0.16, (u) => Math.sin(TAU * 740 * u) * Math.exp(-u * 26)); for (let k = 0; k < 6; k++) (k % 2 ? q : p).forEach((v, i) => { if (i + len(k * 0.24) < o.length) o[i + len(k * 0.24)] += v; }); return [o, 0.4]; },
  kettle: () => [mixIn([sweep(1.5, (u) => 900 + 1500 * Math.min(1, u * 1.4) + 25 * Math.sin(TAU * 9 * u)).map((v, i, a) => v * Math.min(1, (i / a.length) * 2.2, (1 - i / a.length) * 9)), 0.5], [env(span(noise(1.5, 63), 2500, 8000), (_u, k) => Math.min(1, k * 2, (1 - k) * 9)), 0.5]), 0.3], heartbeat: () => { const b = boom(0.2, 52), o = new Float64Array(len(1.6)); for (const at of [0, 0.22, 0.85, 1.07]) b.forEach((v, i) => { if (i + len(at) < o.length) o[i + len(at)] += v; }); return [o, 0.8]; },
};

const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
/** Music beds. beat: a dry low-key groove; tense: a low pulse; eerie: a hum in space; soft: warm chords. */
function bed(kind: string, t0: number, t1: number, add: (at: number, b: Buf, g: number) => void) {
  const d = t1 - t0; if (d < 0.2) return;
  const keys = (n: number, l: number) => make(l, (u) => (Math.sin(TAU * hz(n) * u + 1.1 * Math.sin(TAU * hz(n) * u) * Math.exp(-u * 5)) + 0.25 * Math.sin(2 * TAU * hz(n) * u) * Math.exp(-u * 9)) * Math.exp(-u * 2.2) * Math.min(1, u / 0.005));
  if (kind === 'eerie') { const fs = [[110, 0.5], [164.8, 0.4], [277.2, 0.25], [415.3, 0.18]]; add(t0, make(d, (u) => fs.reduce((m, [f, a], k) => m + a * Math.sin(TAU * f * u + 0.8 * Math.sin(u * (1 + k * 0.4))), 0) * Math.min(1, u / 0.4) * Math.min(1, Math.max(0, (d - u) / 0.08))), 0.3); return; }
  if (kind === 'tense') { const q = 60 / 104; for (let i = 0; i * q < d; i++) { add(t0 + i * q, boom(0.3, 50), 0.35); if (i % 4 === 0) add(t0 + i * q, keys(38, 1.8), 0.22); if (i % 4 === 2) add(t0 + i * q, keys(39, 1.2), 0.16); } return; }
  const q = 60 / (kind === 'soft' ? 74 : 92), ch: [number, number[]][] = [[45, [60, 64, 67, 71]], [41, [60, 64, 69, 72]], [38, [60, 65, 69, 72]], [40, [59, 62, 68, 71]]];
  const bass = (n: number) => make(0.5, (u) => Math.tanh(1.6 * Math.sin(TAU * hz(n) * u)) * Math.exp(-u * 3) * Math.min(1, u / 0.006)), kick = make(0.22, (u) => Math.sin(TAU * (48 * u + (7 * (1 - Math.exp(-u * 32))) / 1.6)) * Math.exp(-u * 16));
  const sn = mixIn([env(span(noise(0.18, 51), 900, 6000), (u) => Math.exp(-u * 26)), 1], [make(0.18, (u) => Math.sin(TAU * 190 * u) * Math.exp(-u * 30)), 0.4]), hat = env(filt(noise(0.05, 52), 'high', 7000), (u) => Math.exp(-u * 75));
  for (let i = 0; (i * q) / 2 < d - 0.03; i++) { const at = t0 + (i * q) / 2, s = i % 8, [b, ns] = ch[Math.floor(i / 8) % 4]; if (s === 0) for (const n of ns) add(at, keys(n, 1.6), 0.13); if (s === 5) for (const n of ns.slice(1)) add(at, keys(n, 0.5), 0.08); if (kind === 'soft') continue; if ([0, 3, 6].includes(s)) add(at, bass(b + (s === 6 ? 7 : 0)), 0.42); if (s === 0 || s === 5) add(at, kick, 0.6); if (s === 2 || s === 6) add(at, sn, 0.26); add(at + (i % 2 ? 0.03 : 0), hat, i % 2 ? 0.13 : 0.08); }
}

/** Reads a mono 16-bit or float WAV and resamples it to 48 kHz. */
export function readWav(path: string): Buf {
  const b = readFileSync(path); let p = 12, fmt = 1, sr = 24000, bits = 16, data: Buffer | null = null;
  while (p + 8 <= b.length) { const id = b.toString('ascii', p, p + 4), n = b.readUInt32LE(p + 4); if (id === 'fmt ') { fmt = b.readUInt16LE(p + 8); sr = b.readUInt32LE(p + 12); bits = b.readUInt16LE(p + 22); } if (id === 'data') data = b.subarray(p + 8, p + 8 + n); p += 8 + n + (n % 2); }
  if (!data) throw new Error(`no audio in ${path}`); const n = data.length / (bits / 8), x = new Float64Array(n); for (let i = 0; i < n; i++) x[i] = fmt === 3 ? data.readFloatLE(i * 4) : data.readInt16LE(i * 2) / 32768;
  if (sr === SR) return x; const k = sr / SR, y = new Float64Array(Math.floor(n / k)); for (let i = 0; i < y.length; i++) { const f = i * k, j = Math.floor(f), a = f - j, at = (q: number) => x[Math.min(n - 1, Math.max(0, q))], m0 = (at(j + 1) - at(j - 1)) / 2, m1 = (at(j + 2) - at(j)) / 2; y[i] = (2 * a ** 3 - 3 * a * a + 1) * at(j) + (a ** 3 - 2 * a * a + a) * m0 + (3 * a * a - 2 * a ** 3) * at(j + 1) + (a ** 3 - a * a) * m1; } return y;
}
/** Voice, effects and music in one track. The voice sits on top; the music dips under it and stops dead at every cut-off. */
export function writeMix(r: Resolved, lineWav: (line: number) => string, out: string) {
  const N = len(r.duration), vo = new Float64Array(N), fx = new Float64Array(N), mu = new Float64Array(N);
  const into = (b: Buf) => (at: number, x: Buf, g: number, stop = N) => { const i0 = Math.round(at * SR); for (let i = Math.max(0, -i0); i < x.length && i0 + i < stop; i++) b[i0 + i] += x[i] * g; };
  for (const v of r.voice) { let x = readWav(lineWav(v.line)); if (v.until !== undefined) { x = x.slice(0, len(v.until)); for (let i = 1; i <= 240 && i <= x.length; i++) x[x.length - i] *= (i - 1) / 240; } into(vo)(v.t, x, 1); }
  let m = 1e-9; for (const v of vo) m = Math.max(m, Math.abs(v)); for (let i = 0; i < N; i++) vo[i] /= m;
  r.sounds.forEach((s, n) => { const f = LIB[s.s]; if (!f) return; let [b, g] = f(n); // a sound belongs to its scene: it fades out just before the next one starts
    const room = Math.floor((s.until - s.t) * SR), fade = Math.min(len(0.07), Math.max(1, room)); if (room <= 0) return; if (b.length > room) { b = b.slice(0, room); for (let i = 1; i <= fade; i++) b[room - i] *= (i - 1) / fade; } into(fx)(s.t, b, g * s.v); });
  for (const b of r.music) { if (b.kind === 'none') continue; const stop = Math.round(b.t1 * SR); bed(b.kind, b.t0, b.t1, (at, x, g) => into(mu)(at, x, g * (b.kind === 'soft' ? 2.1 : 1), stop)); for (let i = 1; i <= 400; i++) if (stop - i >= 0 && stop - i < N) mu[stop - i] *= (i - 1) / 400; }
  const mix = new Float64Array(N), win = 6000; let hot = 0; for (let i = 0; i < N; i++) { if (i + win / 2 < N && Math.abs(vo[i + win / 2]) > 0.03) hot++; if (i - win / 2 >= 0 && Math.abs(vo[i - win / 2]) > 0.03) hot--; const e = Math.max(0, hot) / win; mix[i] = Math.tanh((vo[i] * 0.9 + fx[i] * 0.34 + mu[i] * (0.42 - 0.12 * e)) * 0.9); }
  for (let i = 1; i <= 1500 && i <= N; i++) mix[N - i] *= (i - 1) / 1500;
  const b = Buffer.alloc(44 + N * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + N * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(N * 2, 40); for (let i = 0; i < N; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, mix[i])) * 32767), 44 + i * 2); writeFileSync(out, b);
}
