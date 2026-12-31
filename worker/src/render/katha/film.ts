/**
 * A film (family 'katha'): what it is made of, how it is read from a file, and what must be true of every one.
 * The drawing is engine/stage.cjs (the engine that drew Hanuman's Leap); the planning is worker/src/katha/.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export type Swell = { at: number; kind: 'grow' | 'rise' | 'fall' | 'tension'; beats: number; from: number; to: number; gain: number };
export interface Score { groove: string; raga: string; levels: [number, number][]; swells: Swell[]; silences?: [number, number][]; hits?: number[]; bells?: number[]; conches?: number[] }
export interface FilmShot { id: string; at: number; code: string; cam?: string; shake?: [number, number]; flash?: number; bend?: number; soft?: number; raw?: number; impactY?: number; grade?: (number | string)[]; bloom?: number[]; start?: Record<string, object>; acts?: Record<string, unknown[]>; sway?: Record<string, unknown[]>; flying?: Record<string, unknown[]>; see?: string }
export interface Film { /** The film's own finished soundtrack (a file next to the film file), instead of the composer's. */ track?: string; title: string; subtitle?: string; beats: number; beatFrames: number; pulseFrom?: number; impacts: number[]; names?: string[]; cast?: Record<string, Record<string, unknown>>; helpers?: string; score: Score; shots: FilmShot[]; /** Beat of the picture for the grid. */ thumb?: number; /** What was designed for it, in words, for the channel's library (katha/store.ts). */ designs?: { name: string; about: string; how: string }[]; people?: Record<string, string>; story?: { tale: string; source: string; url?: string } }

const HERE = dirname(fileURLToPath(import.meta.url));
export const REFERENCE = join(HERE, 'films/hanumans-leap.js');
export const GROOVES = ['urumi', 'kuthu'], RAGAS = ['mayamalavagowla', 'kalyani', 'kharaharapriya', 'shubhapantuvarali', 'mohanam', 'hamsadhwani', 'chakravakam'];
export const SECONDS = { min: 45, max: 60 };
export const secondsOf = (f: Pick<Film, 'beats' | 'beatFrames'>) => (f.beats * f.beatFrames) / 30;

/** Reads a film file: "//# film {json}", "//# helpers", then "//# shot {json}" and that shot's drawing code. */
export function readFilm(path: string): Film {
  const film = { shots: [], helpers: '' } as unknown as Film; let add: ((l: string) => void) | null = null;
  for (const l of readFileSync(path, 'utf8').split('\n')) {
    const m = /^\/\/# (film|helpers|shot) ?(.*)$/.exec(l);
    if (!m) { add?.(l); continue; }
    if (m[1] === 'film') Object.assign(film, JSON.parse(m[2]));
    else if (m[1] === 'helpers') add = (x) => { film.helpers += `${x}\n`; };
    else { const s = { ...JSON.parse(m[2]), code: '' } as FilmShot; film.shots.push(s); add = (x) => { s.code += `${x}\n`; }; }
  }
  return film;
}

const third = (b: number) => Math.round(b * 3) / 3, num = (v: unknown, d: number, a = -Infinity, z = Infinity) => { const n = Number(v); return Number.isFinite(n) ? Math.min(z, Math.max(a, n)) : d; };
/** Puts everything on the beat, fills in what is missing and says what is wrong with the whole. Never throws. */
export function tidy(raw: any): { film: Film; problems: string[] } {
  const problems: string[] = [], f = { ...raw } as Film; f.beatFrames = Math.round(num(f.beatFrames, 12, 11, 13)); f.beats = Math.round(num(f.beats, 140));
  const seen = new Set<string>(); f.shots = (Array.isArray(raw?.shots) ? raw.shots : []).filter((s: any) => s && s.id).map((s: any) => { let id = String(s.id).replace(/\W/g, '_').slice(0, 24); while (seen.has(id)) id += '_'; seen.add(id); return { ...s, id, at: raw.track ? num(s.at, 0, 0) : third(num(s.at, 0, 0)), /* a film with its own soundtrack keeps its exact cuts */ code: String(s.code ?? '') }; }).sort((a: FilmShot, b: FilmShot) => a.at - b.at);
  if (f.shots[0]) f.shots[0].at = 0;
  const end = (i: number) => f.shots[i + 1]?.at ?? f.beats;
  f.shots.forEach((s, i) => { const n = end(i) - s.at; if (n < 1 && !s.raw) problems.push(`shot "${s.id}" lasts ${n.toFixed(1)} beats; nobody can read it. At least 1.5`); if (n > 16) problems.push(`shot "${s.id}" lasts ${n.toFixed(0)} beats; cut it in two or shorten it (at most 16)`); });
  f.impacts = [...new Set((raw?.impacts ?? []).map((b: unknown) => Math.round(num(b, -1))))].filter((b): b is number => (b as number) > 1 && (b as number) < f.beats - 3).sort((a, b) => a - b);
  const sc = { ...(raw?.score ?? {}) } as Score; sc.groove = GROOVES.includes(sc.groove) ? sc.groove : 'urumi'; sc.raga = RAGAS.includes(sc.raga) ? sc.raga : 'mayamalavagowla';
  sc.levels = (sc.levels ?? []).filter((l) => Array.isArray(l)).map(([a, l]) => [Math.max(1, Math.round(num(a, 1))), Math.round(num(l, 2, 1, 4))] as [number, number]).sort((a, b) => a[0] - b[0]); if (!sc.levels.length) sc.levels = [[1, 2]];
  sc.swells = (sc.swells ?? []).filter((s) => s && ['grow', 'rise', 'fall', 'tension'].includes(s.kind)).map((s) => ({ kind: s.kind, at: third(num(s.at, 1, 1, f.beats - 4)), beats: num(s.beats, 2, 1, 5), from: num(s.from, s.kind === 'fall' ? 110 : 64, 45, 260), to: num(s.to, s.kind === 'fall' ? 56 : 180, 45, 260), gain: num(s.gain, 0.65, 0.3, 0.95) })).sort((a, b) => a.at - b.at);
  sc.silences = (sc.silences ?? []).filter((s) => Array.isArray(s) && s[1] > s[0] && s[1] - s[0] <= 1.01); if (sc.silences.length > 1) { problems.push('the music may stop only once in a film, for under a beat; the beat never breaks'); sc.silences = sc.silences.slice(0, 1); }
  for (const k of ['bells', 'conches'] as const) sc[k] = (sc[k] ?? []).map((b) => third(num(b, 1, 1, f.beats - 3))).slice(0, 6); f.score = sc;
  const secs = secondsOf(f); if (secs < SECONDS.min || secs > SECONDS.max + 0.5) problems.push(`the film runs ${secs.toFixed(0)} seconds; it has to be ${SECONDS.min} to ${SECONDS.max}`);
  if (f.shots.length < 12) problems.push(`only ${f.shots.length} shots; a film has 14 to 20`);
  const quick = f.shots.filter((s, i) => !s.raw && end(i) - s.at < 5);
  if (f.shots.length > 21) problems.push(`${f.shots.length} shots is too fast to follow for somebody who doesn't know the tale; 14 to 20. Leave events out and give the rest 7 to 12 beats each`);
  if (quick.length > 4) problems.push(`${quick.length} shots last under 2 seconds (${quick.map((s) => s.id).join(', ')}); at most 4, and only hits and leaps. Hold the others 7 to 12 beats`);
  if (f.impacts.length < 3) problems.push('fewer than 3 impact frames; put one on each of the film\'s real hits (4 to 8)'); if (f.impacts.length > 9) problems.push('more than 9 impact frames; they only work when they are rare');
  if (/[^\x20-\x7e’]/.test(`${f.title}${f.subtitle ?? ''}`)) problems.push('the title uses letters the lettering doesn\'t have: English letters only'); f.title = String(f.title ?? '').toUpperCase().slice(0, 26); f.subtitle = f.subtitle ? String(f.subtitle).toUpperCase().slice(0, 34) : undefined; f.names = (f.names ?? []).map((n) => String(n).toUpperCase());
  return { film: f, problems };
}

/** The music for a film: levels, hits and swells, for scripts/katha_score.py. */
export const scorePlan = (f: Film) => ({ beatFrames: f.beatFrames, beats: f.beats, seed: 3, hits: [...new Set([...f.impacts, ...(f.score.hits ?? [])])].sort((a, b) => a - b), ...f.score });

export interface ShotReport { id: string; notes: string[]; error?: string; beats?: number; ms?: number; text?: string[]; size?: number; alive?: number | null; clear?: number; framed?: number; drawn?: number; sat?: number }
/** What only shows when the shots are seen together: words, framing, colour. */
export function wholeFilm(f: Film, shots: ShotReport[]): string[] {
  const out: string[] = [], names = new Set((f.names ?? []).map((n) => n.replace(/\W/g, ''))), said = new Map<string, string[]>();
  for (const s of shots) for (const t of s.text ?? []) { const [k, ...w] = t.split(':'), word = w.join(':').toUpperCase(); if (k === 'name' && !names.has(word.replace(/\W/g, ''))) out.push(`shot "${s.id}" writes "${word}", which is not a character's name; the only words in a film are the title, names and sounds`); if (k === 'sound' && word.length > 14) out.push(`shot "${s.id}": "${word}" is too long for a sound`); if (k === 'name') said.set(word, [...(said.get(word) ?? []), s.id]); }
  for (const [w, ids] of said) if (new Set(ids).size > 2) out.push(`the name ${w} is written in ${ids.length} shots; once, where they first matter, is enough`);
  const people = shots.filter((s) => (s.size ?? 0) > 0), close = people.filter((s) => s.size! > 1250).length, far = shots.filter((s) => !s.size || s.size < 560).length;
  if (shots.length > 12) { if (close / shots.length > 0.5) out.push(`${close} of ${shots.length} shots are close up; it feels packed. Open at least a third of them up: small figures in a big place`); if (far / shots.length < 0.22) out.push(`only ${far} of ${shots.length} shots show the world with small figures in it; vary the framing far more`);
    const dull = shots.filter((s) => (s.sat ?? 1) < 0.3).length, vivid = shots.filter((s) => (s.sat ?? 0) > 0.5).length; if (dull < 3) out.push('the colour never drops; let the dark or sad parts lose their colour (grade), so the bright ones hit'); if (vivid < 4) out.push('hardly any shot is really colourful; the big moments should burst with colour'); }
  return out;
}
