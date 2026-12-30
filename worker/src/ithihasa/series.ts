/**
 * What keeps a long Ithihasa series one story (owner, Dec 30 2026):
 * 1. The STORY MAP: vault/Channels/<channel>/Story maps/<series>.md, every part from the first to the last with what it must show, what it opens and what it pays off. The owner edits it.
 * 2. The MEMORY: after a part is written, a record of it is kept with its post (spec.custom.ithihasa.record): who, where, how they look, what is still open, which jokes and views were used.
 *    The memory of a series is all its records in order, so a part that is thrown away or written again never leaves a trace.
 * 3. The CHECK: somebody else compares every new script with both.
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { person, voiceOf } from './voices.js';
import { db, type Channel } from '../db.js';
import { askJSON } from '../llm.js';
import { channelDir } from '../vault.js';

export interface MapPart { n: number; key: string; season: string; title: string; text: string; /** how long the episode is, in minutes */ length: number; /** the first picture, in the middle of the action */ starts: string; tells: string; must: string[]; opens: string; closes: string; /** how it lets go of the viewer: a cliffhanger, a hook, or a rest */ ends: string }
export interface StoryMap { title: string; note: string; parts: MapPart[] }
/** Minutes of an episode (owner, Dec 30 2026: most at least 8, some 5 to 6, never more than 10). */
export const LENGTH = { min: 5, usual: 8, max: 10 };
export const keyOfTitle = (t: string) => t.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export function parseMap(title: string, md: string): StoryMap {
  const parts: MapPart[] = []; let season = '', p: MapPart | null = null, note = '';
  for (const raw of md.split(/\r?\n/)) {
    const l = raw.trim(), h = l.match(/^###\s+(?:\d+\s*[.):]\s*)?(.+)$/), f = l.match(/^[-*]\s*(length|text|starts|tells|must|opens|closes|ends)\s*:\s*(.*)$/i);
    if (h) { p = { n: parts.length + 1, key: keyOfTitle(h[1]), season, title: h[1].trim(), text: '', length: LENGTH.usual, starts: '', tells: '', must: [], opens: '', closes: '', ends: '' }; parts.push(p); }
    else if (/^##\s+/.test(l)) { season = l.replace(/^##\s+/, ''); p = null; }
    else if (f && p) { const k = f[1].toLowerCase(), v = f[2].trim(); if (k === 'length') p.length = Math.min(LENGTH.max, Math.max(LENGTH.min, Number.parseFloat(v) || LENGTH.usual)); else if (k === 'must') p.must = v.split(';').map((x) => x.trim()).filter(Boolean); else (p as any)[k] = v; }
    else if (/^(Note|Source):/i.test(l) && !p) note += `${note ? '\n' : ''}${l.replace(/^(Note|Source):\s*/i, '')}`;
  }
  const seen = new Set<string>(); for (const q of parts) { if (seen.has(q.key)) q.key = `${q.key}-${q.n}`; seen.add(q.key); if (!q.text || !q.tells) throw new Error(`The story map of "${title}" is unfinished at part ${q.n}, "${q.title}": it needs a "text:" and a "tells:" line.`); }
  return { title, note, parts };
}
/** The map of a series, or null when it has none (then the next stretch is chosen freely, as before). */
export function loadMap(channel: Pick<Channel, 'name' | 'style'>, series: string): StoryMap | null {
  for (const root of ['../vault', 'vault']) { const f = resolve(root, channelDir(channel), 'Story maps', `${series}.md`); if (existsSync(f)) { const m = parseMap(series, readFileSync(f, 'utf8')); if (!m.parts.length) throw new Error(`The story map of "${series}" has no parts.`); return m; } }
  return null;
}

// ------------------------------------------------------------------ the memory
export interface PartRecord { part: number; key: string; title: string; ended: string; happened: string[]; people: { name: string; who: string; look: string; now: string }[]; seen: { name: string; look: string }[]; opened: string[]; closed: string[]; laughs: string[]; views: string[]; words: string[]; /** who spoke with which voice */ voices?: { who: string; voice: string }[] }
const str = (description: string) => ({ type: 'string', description }), list = (items: object, description: string) => ({ type: 'array', items, description });
const recordSchema = { type: 'object', required: ['ended', 'happened', 'people', 'seen', 'opened', 'closed', 'laughs', 'views', 'words'], properties: {
  ended: str('where and how it stops, in one sentence: who is where'), happened: list({ type: 'string' }, 'the 4 to 10 facts later parts must agree with, one plain sentence each'),
  people: list({ type: 'object', required: ['name', 'who', 'look', 'now'], properties: { name: str('the name exactly as the film writes it'), who: str('who they are to the others'), look: str('age, build, colours, clothes, jewels, the thing they always carry; only what the plan says'), now: str('alive or dead, where, what they know, want, promised or lost, at the end of this part') } }, 'everybody who matters in it'),
  seen: list({ type: 'object', required: ['name', 'look'], properties: { name: str('a place, animal or object'), look: str('what it looks like, only what the plan says') } }, 'places and objects that can come back'),
  opened: list({ type: 'string' }, 'questions, promises, curses, weapons and secrets the viewer now waits for'), closed: list({ type: 'string' }, 'ids (like 3b) of the open threads this part pays off'),
  laughs: list({ type: 'string' }, 'the jokes, a few words each'), views: list({ type: 'string' }, 'its special ways of looking, a few words each'), words: list({ type: 'string' }, 'how it translated a Sanskrit word or a title for the viewer ("holy man", "the gods\' drink")'),
} };
export type Past = { id: string; status: string; record: PartRecord; kept?: string };
/** The finished records of a series, oldest first. */
export async function recordsOf(seriesId: string | undefined, except?: string): Promise<Past[]> {
  if (!seriesId) return [];
  const { data, error } = await db.from('posts').select('id,status,episode,record:spec->custom->ithihasa->record,kept:spec->custom->ithihasa->kept').eq('series_id', seriesId).not('status', 'in', '(failed,rejected)').order('episode', { ascending: true });
  if (error) throw new Error(`Could not read the memory of the series: ${error.message}`);
  return ((data ?? []) as any[]).filter((r) => r.id !== except && r.record).map((r) => ({ id: r.id, status: r.status, record: { ...r.record, part: r.episode ?? r.record.part }, kept: typeof r.kept === 'string' ? r.kept : undefined }));
}
/** Every film of the CHANNEL that left a record (Shorts and episodes of all series), oldest first: who looks and sounds how is one memory for the whole channel (owner, Dec 30 2026). */
export async function channelFilms(channelId: string, except?: string): Promise<Past[]> {
  const { data, error } = await db.from('posts').select('id,status,record:spec->custom->ithihasa->record,kept:spec->custom->ithihasa->kept').eq('channel_id', channelId).not('spec->custom->ithihasa->record', 'is', null).not('status', 'in', '(failed,rejected)').order('created_at', { ascending: true }).limit(400);
  if (error) throw new Error(`Could not read the channel's characters: ${error.message}`);
  return ((data ?? []) as any[]).filter((r) => r.id !== except && r.record).map((r) => ({ id: r.id, status: r.status, record: r.record, kept: typeof r.kept === 'string' ? r.kept : undefined }));
}
export interface Known { name: string; who: string; look: string; voice?: string }
/** One entry per person: how the channel draws them and which voice they have. Two spellings of a name are one person; "young ..." is somebody of their own. */
export function cast(films: Past[]): Known[] {
  const all = new Map<string, Known>();
  for (const { record: r } of films) {
    for (const p of r.people ?? []) { const k = person(p.name), had = all.get(k); all.set(k, { name: had?.name ?? p.name, who: p.who || had?.who || '', look: p.look || had?.look || '', voice: had?.voice }); }
    for (const v of r.voices ?? []) { const k = person(v.who), had = all.get(k); all.set(k, { name: had?.name ?? v.who, who: had?.who ?? '', look: had?.look ?? '', voice: had?.voice ?? v.voice }); }
  }
  for (const [k, x] of all) x.voice = voiceOf(k, [], x.voice ? [{ who: k, voice: x.voice }] : []) ?? undefined; return [...all.values()];
}
export const castText = (films: Past[]) => { const c = cast(films).slice(-120); return c.length ? `THE CHANNEL'S CHARACTERS (viewers know them from any of our videos, Shorts and episodes alike: same look, same clothes and jewels, same thing they carry, same voice, same name; older or younger only when the story says so, and then under a name that says it, like "young Bhim"):\n${c.map((x) => `- ${x.name}${x.who ? `, ${x.who}` : ''}${x.look ? `. Looks: ${x.look}` : ''}${x.voice ? `. Voice: ${x.voice}` : ''}`).join('\n')}` : ''; };
/** Threads that are still open: every one has an id made of its part and a letter. */
export function openThreads(past: Past[]): { id: string; what: string }[] {
  const all = past.flatMap((p) => p.record.opened.map((what, i) => ({ id: `${p.record.part}${String.fromCharCode(97 + i)}`, what }))), closed = new Set(past.flatMap((p) => p.record.closed.map((x) => x.trim().toLowerCase())));
  return all.filter((t) => !closed.has(t.id));
}
/** The memory as the writer and the checker read it. The last parts in full, older ones as facts; everybody with their latest state. */
export function memoryText(past: Past[]): string {
  if (!past.length) return 'WHAT THE SERIES HAS TOLD SO FAR: nothing, this is the first part.';
  const people = new Map<string, PartRecord['people'][number] & { part: number }>(), seen = new Map<string, { look: string; part: number }>();
  for (const { record: r } of past) { for (const p of r.people) { const had = people.get(p.name.toLowerCase()); people.set(p.name.toLowerCase(), { ...p, look: p.look || had?.look || '', part: r.part }); } for (const s of r.seen) seen.set(s.name.toLowerCase(), { look: s.look, part: r.part }); }
  const L = past.map((p) => p.record), last = L[L.length - 1], n = 12, folk = [...people.values()].sort((a, b) => b.part - a.part).slice(0, 60);
  return `WHAT THE SERIES HAS TOLD SO FAR (viewers saw this: nothing may contradict it, repeat it, or forget it)
${L.map((r) => `Part ${r.part}, "${r.title}": ${(L.length - L.indexOf(r) <= n ? r.happened : r.happened.slice(0, 3)).join(' ')}`).join('\n')}
The last part ended here: ${last.ended}
EVERYBODY SO FAR (state after the last part they were in):
${folk.map((p) => `- ${p.name} (part ${p.part}): ${p.who}. Now: ${p.now}. Looks: ${p.look}`).join('\n')}
PLACES AND THINGS: ${[...seen].slice(-40).map(([k, v]) => `${k} (${v.look})`).join(' | ') || '-'}
STILL OPEN, the viewer is waiting for these: ${openThreads(past).map((t) => `[${t.id}] ${t.what}`).join(' | ') || '-'}
JOKES ALREADY USED: ${L.slice(-15).flatMap((r) => r.laughs).join(' | ') || '-'}
SPECIAL VIEWS OF THE LAST PARTS (do something else): ${L.slice(-5).flatMap((r) => r.views).join(' | ') || '-'}
WORDS WE USE FOR THINGS: ${[...new Set(L.flatMap((r) => r.words))].slice(-30).join(' | ') || '-'}`;
}
type Meta = { channelId: string; postId: string; agent: 'ideator' };
/** Writes the record of a finished script. */
export async function writeRecord(o: { series: string; part: number; key: string; title: string; script: string; past: Past[]; meta: Meta; model?: string }): Promise<PartRecord> {
  const open = openThreads(o.past);
  const r = await askJSON<Omit<PartRecord, 'part' | 'key' | 'title'>>(`This is the finished script of ${o.series ? `part ${o.part} of the series "${o.series}"` : 'a film of its own on this channel'}: "${o.title}".\n\n${o.script}\n\nThreads that were open before it: ${open.map((t) => `[${t.id}] ${t.what}`).join(' | ') || '(none)'}\n\nWrite the record that the writers and artists of all later films of the channel will rely on, whichever series they belong to. Only what this script really says or shows, nothing from your own knowledge of the epic. "closed": the ids of open threads it pays off.`,
    recordSchema, 'You keep the memory of a long animated series. Exact, short, complete.', 5000, o.meta, o.model ? { model: o.model } : undefined);
  const ids = new Set(open.map((t) => t.id)); return { part: o.part, key: o.key, title: o.title, ...r, closed: r.closed.map((x) => x.replace(/[[\]\s]/g, '').toLowerCase()).filter((x) => ids.has(x)) };
}

// ------------------------------------------------------------------ the map
/** The next part: the one after the last part made. Looks at names, not numbers, so the owner can add or move parts that are not made yet. */
export function nextPart(map: StoryMap, past: Past[], made = past.length): MapPart | null {
  const done = new Set(past.map((p) => p.record.key)), last = past.at(-1)?.record.key, at = last ? map.parts.findIndex((p) => p.key === last) : -1;
  return map.parts.slice(at >= 0 ? at + 1 : made).find((p) => !done.has(p.key)) ?? null; // the last part got another name: then its number counts
}
export function mapText(map: StoryMap, part: MapPart): string {
  const at = map.parts.indexOf(part), line = (p: MapPart) => `${p.n}. "${p.title}" [${p.text}]: ${p.tells}`;
  return `THE STORY MAP, set by the owner: this part is number ${part.n} of ${map.parts.length} (${part.season}).
THIS PART: ${line(part)}${part.starts ? `
It starts in the middle of this: ${part.starts}` : ''}
It must show: ${part.must.join('; ') || '-'}${part.opens ? `\nIt opens: ${part.opens}` : ''}${part.closes ? `\nIt pays off (in brackets: the part that opened it): ${part.closes}` : ''}${part.ends ? `\nIt ends like this (${part.ends.split(':')[0]}): ${part.ends.split(':').slice(1).join(':').trim() || part.ends}` : ''}
BEFORE IT: ${map.parts.slice(Math.max(0, at - 2), at).map(line).join(' | ') || '(nothing: this is the beginning)'}
AFTER IT, not to be told yet (a hint is fine): ${map.parts.slice(at + 1, at + 4).map(line).join(' | ') || '(nothing: this is the last part, let the whole series come to rest)'}
About the source: ${map.note}`;
}
/** Titles that are coming up in the weekly series, so a Short of its own does not tell them first. */
export async function comingUp(channel: Channel, series: { title: string; id?: string }[], n = 4): Promise<string[]> {
  const out: string[] = [];
  for (const s of series) { const m = loadMap(channel, s.title); if (!m) continue; const past = await recordsOf(s.id), next = nextPart(m, past); if (next) out.push(...m.parts.slice(m.parts.indexOf(next), m.parts.indexOf(next) + n).map((p) => `${s.title}: "${p.title}" (${p.tells})`)); }
  return out;
}

// ------------------------------------------------------------------ the check
export interface Continuity { missing: string[]; breaks: { what: string; fix: string; serious: boolean }[] }
/** Compares a script with the map and the memory. Somebody who did not write it. */
export async function continuity(o: { series: string; script: string; map: StoryMap | null; part: MapPart | null; past: Past[]; /** all films of the channel */ films?: Past[]; meta: Meta; model?: string }): Promise<Continuity> {
  return askJSON<Continuity>(`You check ${o.series ? `the next part of the long series "${o.series}"` : 'a film of its own (no series: leave "missing" empty and look only at the characters)'} before it is filmed.\n\n${o.map && o.part ? `${mapText(o.map, o.part)}\n\n` : ''}${o.series ? `${memoryText(o.past)}\n\n` : ''}${castText(o.films ?? [])}\n\nTHE NEW SCRIPT\n${o.script}\n\n1. missing: everything from "It must show" and from "It pays off" that a viewer would not really see or hear in this script. A payoff counts only when the viewer notices it: the moment is given room, and one picture, object, gesture or short line brings back where it began (word for word from the list; empty if all of it is there; something the map marks as a later telling or as not in the text may be left out).
2. breaks: every place where the story does not hold together:
- somebody of THE CHANNEL'S CHARACTERS looks, dresses, is called or sounds different than in any earlier video, Short or episode;
- it contradicts what was told, or how somebody or something looks; somebody dead is alive, somebody knows what they cannot know, a thing is in the wrong hands;
- after its opening moment the story does not pick up where the last part left it, and nothing explains the jump; or the answer to the last part's cliffhanger is missing or comes after the first third;
- it skips something the viewer needs, or tells what belongs to a later part;
- it tells an earlier part again (one short look back is good, a retelling is not);
- somebody important comes back and a viewer who saw them months ago, or never, is not reminded in a few words or one picture who they are;
- it does not start in the middle of what the map gives as its start, or does not end the way the map says (another picture with the same effect is fine);
- an open thread this part should pay off is forgotten, or paid off without the viewer noticing;
- a joke or a special view is used again;
- the same person or thing gets another name than before.
serious = a faithful viewer would write a comment about it, or somebody new would be lost. The script's own gags, light and camera are not your business. Say nothing about taste.`,
    { type: 'object', required: ['missing', 'breaks'], properties: { missing: { type: 'array', items: { type: 'string' } }, breaks: { type: 'array', items: { type: 'object', required: ['what', 'fix', 'serious'], properties: { what: { type: 'string' }, fix: str('the smallest change that mends it'), serious: { type: 'boolean' } } } } } },
    'You are the continuity supervisor of a long animated series. You remember everything and you do not guess: every point names the part or the line it comes from.', 4000, o.meta, o.model ? { model: o.model } : undefined);
}
export const continuityNotes = (c: Continuity) => ({ serious: [...c.missing.map((x) => `the story map wants this in this part, and it is missing: ${x}`), ...c.breaks.filter((b) => b.serious).map((b) => `story break: ${b.what} Mend it like this: ${b.fix}`)], minor: c.breaks.filter((b) => !b.serious).map((b) => `continuity: ${b.what} (${b.fix})`) });

/** For the director: how the people, places and things of this script looked in any earlier film of the channel, and the finished films to copy them from (newest and most shared first, three at most). */
export function looksFor(script: string, films: Past[]): { looks: string; from: { part: number; title: string; url: string }[] } {
  const t = ` ${script.toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `, plain = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), has = (n: string) => plain(n).length > 2 && (t.includes(` ${plain(n)} `) || t.includes(` ${person(n).replace(/_/g, ' ')} `)), latest = new Map<string, string>(), count = new Map<number, number>();
  films.forEach(({ record: r }, i) => { for (const x of [...(r.people ?? []), ...(r.seen ?? [])]) if (has(x.name) && x.look) { latest.set(person(x.name), `${x.name}: ${x.look} (from "${r.title}")`); count.set(i, (count.get(i) ?? 0) + 1); } });
  const from = films.map((p, i) => ({ p, i })).filter(({ p, i }) => p.kept && count.has(i)).sort((a, b) => (count.get(b.i)! - count.get(a.i)!) || b.i - a.i).slice(0, 3).map(({ p, i }) => ({ part: i + 1, title: p.record.title, url: p.kept! }));
  return { looks: [...latest.values()].join('\n'), from };
}
