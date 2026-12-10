// Dev tool: draws the seed cast's portraits into the dashboard (dashboard/public/characters/<key>.png + dashboard/lib/seed-characters.json),
// so the Characters panel shows them before the worker has saved and drawn anything.
//   npx tsx src/render/story/portraits-export.ts
import { mkdirSync, writeFileSync } from 'node:fs';
import { SEED_CHARACTERS } from '../../story/characters.js';
import { renderPortrait } from './portrait.js';
const dir = '../dashboard/public/characters';
mkdirSync(dir, { recursive: true });
for (const d of SEED_CHARACTERS) writeFileSync(`${dir}/${d.key}.png`, renderPortrait(d));
writeFileSync('../dashboard/lib/seed-characters.json', JSON.stringify(SEED_CHARACTERS.map((d) => ({ key: d.key, name: d.name, from: d.from, about: d.about }))));
console.log(`${SEED_CHARACTERS.length} portraits`);
