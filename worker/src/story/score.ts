import { writeFileSync } from 'node:fs';

const SR = 48000, SA = 130.81; // Sa = C3

/**
 * The quiet score under Guru Tales narration (owner, Dec 24 2026: "the music is good and keep it at that volume"): slow
 * tanpura-style plucks over a soft pad that moves every ten seconds. Made here from sine waves, so there is nothing to license.
 */
export function writeScore(path: string, seconds: number) {
  const n = Math.ceil(seconds * SR), L = new Float32Array(n), R = new Float32Array(n);
  let seed = 3; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * Math.PI * 2;
  const pluckLen = 5 * SR, plucks = new Map<number, Float32Array>();
  const pluck = (f: number) => {
    if (plucks.has(f)) return plucks.get(f)!;
    const a = new Float32Array(pluckLen);
    for (let h = 1; h < 16; h++) { const ph = rnd(), g = 1 / Math.pow(h, 0.75), w = 2 * Math.PI * f * h; for (let i = 0; i < pluckLen; i++) { const x = i / SR; a[i] += Math.sin(w * x * (1 + 2e-5 * h * h) + ph) * Math.exp(-x * (0.5 + 0.16 * h)) * g * (1 - Math.exp((-x * 12) / h)); } }
    const fade = SR / 5; for (let i = 0; i < fade; i++) a[pluckLen - 1 - i] *= i / fade;
    plucks.set(f, a); return a;
  };
  for (let at = 0; at < seconds;) for (const [f, pan] of [[SA * 0.75, 0.35], [SA, 0.6], [SA, 0.45], [SA / 2, 0.5]] as const) {
    const a = pluck(f), s = Math.floor(at * SR);
    for (let i = 0; i < a.length && s + i < n; i++) { L[s + i] += a[i] * 0.5 * (1 - pan); R[s + i] += a[i] * 0.5 * pan; }
    at += 0.95;
  }
  const chords = [[1, 1.5, 2], [1, 1.333, 2], [1, 1.5, 2.25]], ramp = (x: number) => Math.min(1, Math.max(0, x));
  for (let k = 0, a = 0; a < seconds; k++, a += 10) for (const c of chords[k % 3]) for (const det of [0.998, 1.002]) {
    const ph = rnd(), w = 2 * Math.PI * SA * c * det, l = det < 1 ? 1 : 0.6, r = det < 1 ? 0.6 : 1;
    for (let i = Math.floor(a * SR); i < Math.min(n, (a + 13) * SR); i++) { const t = i / SR, v = Math.sin(w * t + ph) * 0.5 * ramp((t - a) / 3) * ramp((a + 13 - t) / 3); L[i] += v * l; R[i] += v * r; }
  }
  let peak = 1e-6; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  const g = 1 / (peak * 1.2), out = Buffer.alloc(44 + n * 4);
  out.write('RIFF', 0); out.writeUInt32LE(36 + n * 4, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22); out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) { out.writeInt16LE(Math.round(L[i] * g * 32767), 44 + i * 4); out.writeInt16LE(Math.round(R[i] * g * 32767), 46 + i * 4); }
  writeFileSync(path, out);
}
