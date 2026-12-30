/** Speaks a scene's lines: npx tsx ithihasa/voice.ts lines.json outdir [old outdir]  ->  narration.wav + say.json (where each line sits in it, who says it).
 *  With an old outdir only the lines that changed are spoken; the others keep their recording. */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { narrate } from '../src/story/voice.js';
import { NARRATOR, moodNote, person, recording, voiceOf } from '../src/ithihasa/voices.js';
const [, , file, out, before] = process.argv; const j = JSON.parse(readFileSync(file, 'utf8')) as { voice: string; speed: number; sounds: Record<string, string>; speakers?: { who: string; voice: string }[]; lines: { text: string; who?: string; mood?: string; how?: string }[] }; mkdirSync(out, { recursive: true });
type Said = { raw?: string; text: string; how?: string; mood?: string; start: number; dur: number; words: [string, number, number][] };
const old = before ? JSON.parse(readFileSync(join(before, 'say.json'), 'utf8')) as { wav: string; lines: Said[] } : null, had = (i: number) => { const l = j.lines[i], o = old?.lines.find((x) => (x.raw ?? x.text) === l.text && (x.how ?? '') === (l.how ?? '') && (x.mood ?? 'calm') === (l.mood ?? 'calm') && person((x as any).who) === person(l.who)); return o ?? null; };
/** "It *was* Bhima.": the starred words carry the weight (scripts/stress.py). The stars are never spoken or shown. */
const clean = (t: string) => t.replace(/\*/g, ''), stressed = (t: string) => t.split(/\s+/).flatMap((w, i) => (/\*[^*]+\*/.test(w) ? [i] : []));
const beat = (l: (typeof j.lines)[number], i: number) => {
  const who = person(l.who), voice = voiceOf(who, j.speakers) ?? 'steady', next = j.lines[i + 1], answers = next && person(next.who) !== NARRATOR && who !== NARRATOR;
  const said = { text: clean(l.text), stress: stressed(l.text) }; if (who === NARRATOR) return { ...said, pause: 0.6 };
  const ref = recording(voice, l.mood); if (!existsSync(ref)) throw new Error(`The recording of the voice "${voice}" (${who}) is missing.`);
  return { ...said, pause: answers ? 0.25 : 0.6, ref, how: l.how?.replace(/[()]/g, '').slice(0, 90) || moodNote(l.mood) };
}, now = j.lines.map((_, i) => i).filter((i) => !had(i));
// no effect on anybody's voice, ever (Smaran, Dec 30 2026): what the voice model says is what is heard; only its loudness is set, in sound.py
const n = now.length ? await narrate(now.map((i) => beat(j.lines[i], i)), out, { voice: j.voice, speed: j.speed, sounds: j.sounds, listen: true }) : null;
// kept and new recordings go into one file, one after the other: where a line sits in it does not matter, sound.py places every line by itself
let wav = n?.wav ?? '', shift = 0;
if (old) { const a = join(before, old.wav), len = (f: string) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' })); shift = len(a); wav = join(out, 'lines.wav'); execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', a, ...(n ? ['-i', n.wav] : []), '-filter_complex', n ? '[0]aresample=48000,aformat=channel_layouts=mono[a];[1]aresample=48000,aformat=channel_layouts=mono[b];[a][b]concat=n=2:v=0:a=1' : '[0]aresample=48000', '-c:a', 'pcm_s16le', wav]); }
const lines = j.lines.map((q, i) => { const l = { ...q, raw: q.text, text: clean(q.text) }, o = had(i); if (o) return { ...l, who: person(l.who), start: o.start, dur: o.dur, words: o.words }; const b = n!.beats[now.indexOf(i)]; return { ...l, who: person(l.who), start: b.start + shift, dur: b.dur, words: b.words.map(([w, x, y]) => [w, x + shift, y + shift]) }; });
writeFileSync(join(out, 'say.json'), JSON.stringify({ pure: true, wav: wav.split('/').pop(), lines }));
console.log(lines.map((l) => l.dur.toFixed(2)).join(' ')); process.exit(0);
