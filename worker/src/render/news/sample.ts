/** npm run news:sample -- plan.json [out dir] [--sheet]   renders a plan (or only its preview sheet) without the database. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { check } from './plan.js';
import { preview, renderNews } from './render.js';

const [file, out = '/tmp/news-sample'] = process.argv.slice(2).filter((a) => !a.startsWith('--')), raw = JSON.parse(readFileSync(file, 'utf8')), { plan, problems } = check(raw), t0 = Date.now();
if (problems.length) console.log('PROBLEMS:\n- ' + problems.join('\n- '));
if (process.argv.includes('--sheet')) { const p = await preview(plan, out); console.log(`~${p.duration.toFixed(1)}s`, p.notes); p.sheets.forEach((s, i) => writeFileSync(join(out, `sheet${i}.png`), Buffer.from(s.split(',')[1], 'base64'))); } else { const r = await renderNews({ custom: { news: raw } } as any, out); console.log(`${r.videoPath} ${r.durationSec.toFixed(1)}s in ${((Date.now() - t0) / 1000).toFixed(0)}s`, JSON.stringify(r.qa)); }
