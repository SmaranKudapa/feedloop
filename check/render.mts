import { readFileSync } from 'node:fs';
import { renderStory } from '../src/render/story/render.js';
const s = JSON.parse(readFileSync('scripts/_spec.json', 'utf8'));
s.brand = { ...s.brand, music: true }; s.custom.voice = { ...s.custom.voice, voice: 'gentle' };
const r = await renderStory(s, 'out-check'); console.log(JSON.stringify(r)); process.exit(0);
