/** npm run katha:sample [film.js | plan.json] [outDir] [look]: draws a film file, or the plan of a post. "look" only makes contact sheets and the report. Without a file it renders Hanuman's Leap. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { readFilm, REFERENCE, tidy, wholeFilm } from './film.js';
import { renderKatha } from './render.js';
import { look } from './sandbox.js';

const args = process.argv.slice(2), only = args.includes('look'), files = args.filter((x) => x !== 'look'), file = files.find((x) => /\.js(on)?$/.test(x)) ?? REFERENCE, out = files.find((x) => !/\.js(on)?$/.test(x)) ?? '/tmp/katha', dir = resolve(out); mkdirSync(dir, { recursive: true });
const { film, problems } = tidy(file.endsWith('.json') ? ((j) => j.custom?.katha ?? j)(JSON.parse(readFileSync(file, 'utf8'))) : readFilm(file)); if (problems.length) console.log(problems.join('\n'));
if (only) { const r = await look(film, join(dir, 'job')); r.sheets.forEach((s, i) => writeFileSync(join(dir, `sheet-${i}.png`), Buffer.from(s.split(',')[1], 'base64'))); for (const s of r.shots) console.log(s.id.padEnd(12), s.error ? `ERROR ${s.error}` : `size ${s.size} alive ${s.alive} clear ${s.clear?.toFixed(2)} sat ${s.sat} ${s.ms} ms ${s.text?.join(' ')} ${s.notes.join(' | ')}`); console.log(wholeFilm(film, r.shots).join('\n') || 'nothing wrong with the whole'); }
else { const r = await renderKatha({ template: 'katha_film', custom: { katha: film } } as any, dir, { onProgress: (p) => process.stdout.write(`\r${p}%`) }); console.log('\n', r); }
