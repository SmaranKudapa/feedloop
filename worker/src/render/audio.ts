import { writeFileSync } from 'node:fs';
import type { SimSpec, SoundEvent } from './types.js';

const RATE = 44100;
const SCALES: Record<SimSpec['sound']['scale'], number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  pentatonic: [0, 2, 4, 7, 9],
  blues: [0, 3, 5, 6, 7, 10],
};
const freq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

/**
 * Turns sim events into a satisfying soundtrack: every bounce plays the next
 * note of a climbing scale (the "melody bounce" sound viral sims use),
 * breaks/deaths get a noisy crunch, the twist gets a riser hit.
 */
export function synthesize(events: SoundEvent[], durationSec: number, spec: SimSpec, outPath: string) {
  const n = Math.ceil(durationSec * RATE);
  const buf = new Float32Array(n);
  const scale = SCALES[spec.sound.scale] ?? SCALES.pentatonic;
  let step = 0;
  let noiseSeed = spec.seed || 1;
  const noise = () => { noiseSeed = (noiseSeed * 1103515245 + 12345) & 0x7fffffff; return (noiseSeed / 0x7fffffff) * 2 - 1; };

  const tone = (t: number, f: number, len: number, amp: number, harm = 0.3) => {
    const s0 = Math.floor(t * RATE), len_s = Math.floor(len * RATE);
    for (let i = 0; i < len_s && s0 + i < n; i++) {
      const x = i / RATE;
      const env = Math.min(1, i / 120) * Math.exp(-x * (6 / len));
      buf[s0 + i] += amp * env * (Math.sin(2 * Math.PI * f * x) + harm * Math.sin(4 * Math.PI * f * x) + 0.1 * Math.sin(6 * Math.PI * f * x));
    }
  };
  const crunch = (t: number, len: number, amp: number) => {
    const s0 = Math.floor(t * RATE), len_s = Math.floor(len * RATE);
    let lp = 0;
    for (let i = 0; i < len_s && s0 + i < n; i++) {
      lp += (noise() - lp) * 0.25;
      buf[s0 + i] += amp * lp * Math.exp(-(i / RATE) * (5 / len));
    }
  };

  for (const e of events) {
    if (e.kind === 'bounce' || e.kind === 'flip') {
      const deg = step % (scale.length * 2);
      const midi = spec.sound.root + scale[deg % scale.length] + 12 * Math.floor(deg / scale.length);
      step++;
      tone(e.t, freq(midi), e.kind === 'flip' ? 0.18 : 0.32, 0.16 + 0.14 * e.strength);
    } else if (e.kind === 'break') {
      crunch(e.t, 0.35, 0.5);
      tone(e.t, freq(spec.sound.root + 24), 0.5, 0.25, 0.5);
    } else if (e.kind === 'death') {
      crunch(e.t, 0.5, 0.7);
      tone(e.t, freq(spec.sound.root - 12), 0.6, 0.3, 0.2);
    } else if (e.kind === 'twist') {
      crunch(e.t, 0.6, 0.4);
      for (let k = 0; k < 3; k++) tone(e.t + k * 0.06, freq(spec.sound.root + 12 + k * 7), 0.7, 0.18);
    } else if (e.kind === 'note' && e.midi != null) {
      // piano-ish: a few decaying partials, length follows the note
      const len = Math.min(1.6, Math.max(0.25, (e.dur ?? 0.4) * 1.4));
      tone(e.t, freq(e.midi), len, 0.26, 0.45);
      tone(e.t, freq(e.midi + 12), len * 0.5, 0.05, 0);
    } else if (e.kind === 'pop' && e.midi != null) {
      // crusher pop: a short bright blip plus a tiny crunch (Crush Labs)
      tone(e.t, freq(e.midi), 0.09, 0.1 + 0.08 * e.strength, 0.2);
      crunch(e.t, 0.05, 0.12 + 0.1 * e.strength);
    } else if (e.kind === 'hit') {
      // damage hit (Math War): a punchy thump + crack, bigger hits are lower and louder
      tone(e.t, freq(spec.sound.root - 12 + Math.round((1 - e.strength) * 12)), 0.16, 0.3 + 0.25 * e.strength, 0.3);
      crunch(e.t, 0.08 + 0.1 * e.strength, 0.3 + 0.35 * e.strength);
    } else if (e.kind === 'cast') {
      // a move being cast (Math War): a short rising two-note whoosh
      tone(e.t, freq(spec.sound.root + 12), 0.12, 0.12 + 0.08 * e.strength, 0.3);
      tone(e.t + 0.05, freq(spec.sound.root + 19), 0.16, 0.1 + 0.08 * e.strength, 0.3);
      crunch(e.t, 0.06, 0.06);
    } else if (e.kind === 'thunk') {
      tone(e.t, freq(spec.sound.root - 24 + Math.round(e.strength * 7)), 0.25, 0.4, 0.1);
      crunch(e.t, 0.12, 0.35);
    } else if (e.kind === 'jingle') {
      // channel signature: a quick rising sparkle that resolves on the octave
      [0, 7, 12, 16, 19, 24].forEach((iv, k) => tone(e.t + k * 0.065, freq(spec.sound.root + 12 + iv), 0.45, 0.16, 0.35));
      crunch(e.t + 0.39, 0.15, 0.15);
    } else if (e.kind === 'drone' && e.dur) {
      // Guru Tales: a soft tanpura-style drone (Pa Sa Sa Sa' plucks with buzzy overtones) under the narration
      const root = (e.midi ?? spec.sound.root) - 12;
      const pattern = [7, 12, 12, 0];
      for (let t = e.t, k = 0; t < e.t + e.dur; t += 0.62, k++) {
        const m = root + pattern[k % 4];
        const s0 = Math.floor(t * RATE), len = Math.floor(2.4 * RATE), f = freq(m);
        for (let i = 0; i < len && s0 + i < n; i++) {
          const x = i / RATE, env = Math.min(1, i / 400) * Math.exp(-x * 1.4);
          let v = 0;
          for (let h = 1; h <= 7; h++) v += Math.sin(2 * Math.PI * f * h * x * (1 + 0.0007 * h)) / (h * 1.15);
          buf[s0 + i] += 0.02 * e.strength * env * v;
        }
      }
    } else if (e.kind === 'bell') {
      // temple bell: inharmonic partials, long ring
      const f0 = freq(spec.sound.root + 12);
      for (const [r, a, d] of [[1, 1, 3.2], [2.76, 0.5, 2.2], [5.4, 0.25, 1.4], [8.9, 0.12, 0.8]] as const) {
        const s0 = Math.floor(e.t * RATE), len = Math.floor(d * RATE);
        for (let i = 0; i < len && s0 + i < n; i++) { const x = i / RATE; buf[s0 + i] += 0.1 * e.strength * a * Math.exp(-x * (3 / d)) * Math.sin(2 * Math.PI * f0 * r * x); }
      }
    } else if (e.kind === 'whoosh') {
      const s0 = Math.floor(e.t * RATE), len = Math.floor(0.7 * RATE);
      let lp = 0;
      for (let i = 0; i < len && s0 + i < n; i++) { const x = i / len; lp += (noise() - lp) * (0.04 + 0.2 * x); buf[s0 + i] += 0.35 * e.strength * lp * Math.sin(Math.PI * x); }
    } else if (e.kind === 'boom') {
      crunch(e.t, 0.5, 0.45 * e.strength);
      const s0 = Math.floor(e.t * RATE), len = Math.floor(1.2 * RATE);
      for (let i = 0; i < len && s0 + i < n; i++) { const x = i / RATE; buf[s0 + i] += 0.5 * e.strength * Math.exp(-x * 4) * Math.sin(2 * Math.PI * (55 - 25 * x) * x); }
    } else if (e.kind === 'shimmer') {
      [0, 4, 7, 11, 14, 19].forEach((iv, k) => tone(e.t + k * 0.07, freq(spec.sound.root + 24 + iv), 1.4, 0.05 * e.strength, 0.1));
    } else if (e.kind === 'win') {
      [0, 4, 7, 12].forEach((iv, k) => tone(e.t + k * 0.11, freq(spec.sound.root + 12 + iv), 1.2, 0.2));
    }
  }

  // soft limiter
  for (let i = 0; i < n; i++) buf[i] = Math.tanh(buf[i] * 1.2) * 0.85;

  const data = Buffer.alloc(44 + n * 2);
  data.write('RIFF', 0); data.writeUInt32LE(36 + n * 2, 4); data.write('WAVE', 8);
  data.write('fmt ', 12); data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22);
  data.writeUInt32LE(RATE, 24); data.writeUInt32LE(RATE * 2, 28); data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34);
  data.write('data', 36); data.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, buf[i])) * 32767), 44 + i * 2);
  writeFileSync(outPath, data);
}
