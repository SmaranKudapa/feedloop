/** Who speaks with which voice in an Ithihasa film. The cast is ithihasa/voices.json; a person keeps one voice for the whole series. */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
export interface Speaker { who: string; voice: string }
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const J = JSON.parse(readFileSync(join(ROOT, 'ithihasa/voices.json'), 'utf8')) as { voices: Record<string, { sex: string; like: string }>; people: Record<string, string>; moods: Record<string, string> };
export const CAST = J.voices;
export const MOODS = Object.keys(J.moods);
/** What the acting note says when the script gives none. */
export const moodNote = (m?: string) => J.moods[m ?? ''] || undefined;
export const NARRATOR = 'narrator';
/** One spelling per person: "Bhima " and "bhim" are the same. */
const SAME: Record<string, string> = { bhima: 'bhim', ram: 'rama', lakshman: 'lakshmana', bharat: 'bharata', arjun: 'arjuna', yudhishthir: 'yudhishthira', ravan: 'ravana', sugriv: 'sugriva', vibhishan: 'vibhishana', angad: 'angada', dronacharya: 'drona', duryodhan: 'duryodhana', dushasana: 'dushasan', vidur: 'vidura', parashurama: 'parshuram', shantanu: 'shantanu', hidimba: 'hidimbi' };
export const person = (who?: string) => { const k = String(who ?? '').trim().toLowerCase().replace(/^(shri|mata|king|queen|prince|maharishi|bhagwan) /, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''); return !k || k === 'the_narrator' ? NARRATOR : SAME[k] ?? k; };
/** The voice of somebody: the fixed cast first, then what an earlier part gave them, then what this script chose. */
export function voiceOf(who: string, chosen: Speaker[] = [], before: Speaker[] = []): string | null {
  const p = person(who); if (p === NARRATOR) return NARRATOR; const f = (l: Speaker[]) => l.find((x) => person(x.who) === p && CAST[x.voice])?.voice;
  return J.people[p] ?? f(before) ?? f(chosen) ?? null;
}
/** The recording a line is spoken like. A mood that was never recorded is acted from the calm one: a recording is never changed to make it. */
export const recording = (voice: string, mood = 'calm') => { const f = (m: string) => join(ROOT, 'assets/voices/cast', voice, `${m}.wav`); return MOODS.includes(mood) && existsSync(f(mood)) ? f(mood) : f('calm'); };
/** For the writer: the voices there are and who has one already. */
export const voicesText = (before: Speaker[] = []) => `THE VOICES (every character keeps one voice in every video of the channel):\n${Object.entries(CAST).map(([k, v]) => `- ${k}: ${v.sex}, ${v.like}. ${Object.entries(J.people).filter(([, x]) => x === k).map(([p]) => p).join(', ')}`).join('\n')}${before.length ? `\nGiven in earlier videos: ${before.map((x) => `${x.who} = ${x.voice}`).join(', ')}` : ''}\nAnybody else who speaks gets the voice that fits them best, in "speakers"; two people who talk with each other never share one.`;
