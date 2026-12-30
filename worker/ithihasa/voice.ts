/** Speaks a scene's lines: npx tsx ithihasa/voice.ts lines.json outdir  ->  narration.wav + say.json (where each line sits in it, who says it). */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { narrate } from '../src/story/voice.js';
import { NARRATOR, moodNote, person, recording, voiceOf } from '../src/ithihasa/voices.js';
const [, , file, out] = process.argv; const j = JSON.parse(readFileSync(file, 'utf8')) as { voice: string; speed: number; sounds: Record<string, string>; speakers?: { who: string; voice: string }[]; lines: { text: string; who?: string; mood?: string; how?: string }[] }; mkdirSync(out, { recursive: true });
const beats = j.lines.map((l, i) => {
  const who = person(l.who), voice = voiceOf(who, j.speakers) ?? 'steady', next = j.lines[i + 1], answers = next && person(next.who) !== NARRATOR && who !== NARRATOR;
  if (who === NARRATOR) return { text: l.text, pause: 0.6 };
  const ref = recording(voice, l.mood); if (!existsSync(ref)) throw new Error(`The recording of the voice "${voice}" (${who}) is missing.`);
  return { text: l.text, pause: answers ? 0.25 : 0.6, ref, how: l.how?.replace(/[()]/g, '').slice(0, 90) || moodNote(l.mood) };
});
// no effect on anybody's voice, ever (Smaran, Dec 30 2026): what the voice model says is what is heard; only its loudness is set, in sound.py
const n = await narrate(beats, out, { voice: j.voice, speed: j.speed, sounds: j.sounds, listen: true });
writeFileSync(join(out, 'say.json'), JSON.stringify({ pure: true, wav: n.wav.split('/').pop(), lines: n.beats.map((b, i) => ({ ...j.lines[i], who: person(j.lines[i].who), start: b.start, dur: b.dur, words: b.words })) }));
console.log(n.beats.map((b) => b.dur.toFixed(2)).join(' ')); process.exit(0);
