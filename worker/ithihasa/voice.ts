/** Speaks a scene's lines: npx tsx ithihasa/voice.ts lines.json outdir  ->  narration.wav + say.json (where each line sits in it). */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { narrate, polishNarration } from '../src/story/voice.js';
const [, , file, out] = process.argv; const j = JSON.parse(readFileSync(file, 'utf8')); mkdirSync(out, { recursive: true });
const n = await polishNarration(await narrate(j.lines.map((l: { text: string }) => ({ text: l.text, pause: 0.6 })), out, { voice: j.voice, speed: j.speed, sounds: j.sounds }));
writeFileSync(join(out, 'say.json'), JSON.stringify({ wav: n.wav.split('/').pop(), lines: n.beats.map((b, i) => ({ ...j.lines[i], start: b.start, dur: b.dur, words: b.words })) }));
console.log(n.beats.map((b) => b.dur.toFixed(2)).join(' ')); process.exit(0);
