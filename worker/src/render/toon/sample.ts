/** npm run toon:sample [film.py | plan.json] [outDir] [look]: renders an episode the way the producer does; "look" only draws the strips. Without a file: the reference episode. */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { look, toonPython } from './engine.js';
import { problems, REFERENCE, seconds, tidy, TOON } from './film.js';
import { renderToon } from './render.js';

const args = process.argv.slice(2), only = args.includes('look'), rest = args.filter((x) => x !== 'look'), file = rest.find((x) => /\.(py|json)$/.test(x)) ?? REFERENCE, dir = resolve(rest.find((x) => !/\.(py|json)$/.test(x)) ?? '/tmp/toon'); mkdirSync(dir, { recursive: true });
const raw = file.endsWith('.json') ? JSON.parse(readFileSync(file, 'utf8')) : JSON.parse(execFileSync(await toonPython(), ['-c', 'import sys,json;sys.path.insert(0,sys.argv[1]);import toon;print(json.dumps(toon.load(sys.argv[2])))', TOON, resolve(file)], { encoding: 'utf8', maxBuffer: 1 << 25 }));
const ep = tidy(raw.custom?.toon ?? raw); console.log(problems(ep).join('\n') || 'plan is fine', `about ${seconds(ep).toFixed(1)} s`);
if (only) { const r = await look(ep, join(dir, 'look')); r.sheets.forEach((s, i) => writeFileSync(join(dir, `look-${i}.png`), Buffer.from(s.split(',')[1], 'base64'))); console.log(r.notes.join('\n') || 'nothing wrong'); }
else console.log(await renderToon({ template: 'toon_tv', custom: { toon: ep } } as any, dir, { onProgress: (p) => console.log(`${p}%`) }));
