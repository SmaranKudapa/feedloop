/**
 * Runs an AI-written format in isolation. Started by generated.ts with no secrets in its
 * environment and Node's permission model limiting file access to the job folder.
 *   simulate <job> : writes pre.json (length, sound events, winner)
 *   frames   <job> : streams raw RGBA frames to stdout
 *   samples  <job> : writes a few PNG frames + timing for the QA check
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { api } from './api.js';
import { CrushSim } from '../render/crush-core.js';
import { CrushScene } from '../render/crush-scene.js';
import { preloadAssets } from '../render/assets.js';
import { frameStream, simulate, toPng, type SimFactory } from '../render/render.js';

const [mode, job] = process.argv.slice(2);
const spec = JSON.parse(readFileSync(join(job, 'spec.json'), 'utf8'));
const mod = await import(pathToFileURL(join(job, 'format.mjs')).href);
const make = mod.default ?? mod.create;
if (typeof make !== 'function') throw new Error('format module must `export default function (api) { return class extends api.Sim {...} }`');
const Cls = make(api);
// crushers are tuned (seed + machine pace) so they overflow near the planned length, like the built-ins
const factory: SimFactory = Cls.prototype instanceof CrushSim
  ? (s) => { CrushSim.tune(s, (t) => new Cls(s, t)); return new Cls(s); }
  : Cls.prototype instanceof CrushScene
    ? (s) => { CrushScene.tune(s, (t) => new Cls(s, t)); return new Cls(s); }
    : (s) => new Cls(s);
await preloadAssets(spec);

if (mode === 'simulate') {
  const t0 = Date.now();
  const pre = simulate(spec, factory);
  writeFileSync(join(job, 'pre.json'), JSON.stringify({ ...pre, simMs: Date.now() - t0 }));
} else if (mode === 'frames') {
  const pre = JSON.parse(readFileSync(join(job, 'pre.json'), 'utf8'));
  for await (const f of frameStream(spec, pre.duration, factory)) {
    if (!process.stdout.write(f)) await new Promise((r) => process.stdout.once('drain', r));
  }
} else if (mode === 'samples') {
  const pre = JSON.parse(readFileSync(join(job, 'pre.json'), 'utf8'));
  const total = Math.ceil(pre.duration * 30);
  const want = [0.04, 0.25, 0.5, 0.75, Number.isFinite(pre.finishT) ? Math.min(0.99, (pre.finishT + 1) / pre.duration) : 0.97].map((k) => Math.floor(k * total));
  const stats: { frame: number; mean: number; std: number; small: number[] }[] = [];
  let i = 0, slow = 0;
  const t0 = Date.now();
  for await (const f of frameStream(spec, pre.duration, factory)) {
    if (want.includes(i)) {
      writeFileSync(join(job, `sample-${want.indexOf(i)}.png`), await toPng(f, 0.4));
      let sum = 0, sq = 0;
      for (let p = 0; p < f.length; p += 4 * 97) { const v = (f[p] + f[p + 1] + f[p + 2]) / 3; sum += v; sq += v * v; }
      const n = f.length / (4 * 97);
      // coarse 54x96 luminance grid so the parent can tell whether anything moves between samples
      const small: number[] = [];
      for (let y = 10; y < 1920; y += 20) for (let x = 10; x < 1080; x += 20) { const q = (y * 1080 + x) * 4; small.push(Math.round((f[q] + f[q + 1] + f[q + 2]) / 3)); }
      stats.push({ frame: i, mean: sum / n, std: Math.sqrt(Math.max(0, sq / n - (sum / n) ** 2)), small });
    }
    i++;
    if (i > Math.max(...want)) break;
  }
  slow = (Date.now() - t0) / Math.max(1, i);
  writeFileSync(join(job, 'samples.json'), JSON.stringify({ stats, msPerFrame: slow }));
}
