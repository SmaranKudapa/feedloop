// npm run render:spec <spec.json> [outDir]  -> renders a stored post spec (same seed = the same video)
import { readFileSync } from 'node:fs';
import { renderSim } from './render.js';
import type { SimSpec } from './types.js';

const [file, out = 'out/spec'] = process.argv.slice(2);
if (!file) { console.error('usage: npm run render:spec <spec.json> [outDir]'); process.exit(1); }
const spec = JSON.parse(readFileSync(file, 'utf8')) as SimSpec;
const t0 = Date.now();
renderSim(spec, out, { onProgress: (p) => process.stdout.write(`\r${spec.template}: ${p}%  `) })
  .then((r) => console.log(`\n${r.videoPath}  ${r.durationSec.toFixed(1)}s  winner=${r.winner}  (${((Date.now() - t0) / 1000).toFixed(0)}s to render)`))
  .catch((e) => { console.error(e); process.exit(1); });
