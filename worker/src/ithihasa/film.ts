/**
 * Hands a written film to the `film` job of .github/workflows/worker.yml and takes the result back (scripts/ithihasa-deliver.ts).
 * The film job runs code written by Claude, so it has no database or platform keys, and it takes hours without holding up the other channels.
 * A film in the making is a post with status 'rendering' and locked_by 'film'.
 */
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { db, must, Run, type Channel, type Post } from '../db.js';
import { getFormat } from '../formats/index.js';
import { instructionsFor } from '../instructions.js';
import { lessonsFor } from '../lessons.js';
import type { SimSpec } from '../render/types.js';
import type { ChapterState } from './cut.js';
import { askJSON } from '../llm.js';
import { chapterPlan, chapterRange, episodeText, scriptText, type IthihasaLine } from './plan.js';
import { MOODS } from './voices.js';
import { libraryOf, moduleName, needed } from './library.js';
import { channelFilms, looksFor } from './series.js';
import { report } from '../health.js';
import { episodeOf, planOf, settingsOf } from './store.js';

export const LOCK = 'film', MAX_TRIES = 3, STALE_H = 9;
/** edit: the owner asked for one thing to be changed in a finished film: only that is done, fast (no critic, no new thumbnail). */
export interface FilmBrief { edit?: boolean; post: string; channel: string; title: string; try: number; plan: any; voice: string; speed: number; rules: string; lessons: string[]; resume?: string; problems?: string[];
  /** a chapter of a weekly episode (wide picture); before: the finished chapters' code and pictures, so people, places and props stay the same */
  chapter?: { i: number; n: number; /** seconds it runs */ sec: { min: number; max: number }; title: string; question: string; where: string; change: string; view: string; look: string; motif: string; set_piece: string; joke: string; outline: string; before: { i: number; state: string }[] };
  /** a part of a series: how its people, places and things looked before, and the finished films of earlier parts to copy them from */
  looks?: string; /** what the channel has drawn already, and what of it this film has to use */ library?: { url: string; need: string[]; /** this film's own name in it: made again, it may draw its own things anew */ me: string };
  /** every chapter is finished: only the thumbnail is made, from their code */ cover?: { series: string; part: number; story: string; hook: string; before: { i: number; state: string }[] };
  /** every chapter is finished and only the final cut is missing */ recut?: boolean }
/** One film at a time: the director uses a lot of the owner's Claude plan. */
export async function filmBusy(): Promise<boolean> {
  if (process.env.FILM_BRIEF && existsSync(process.env.FILM_BRIEF)) return true; // already handed one over in this run
  const old = new Date(Date.now() - STALE_H * 3600_000).toISOString();
  await db.from('posts').update({ status: 'queued', locked_by: null }).eq('locked_by', LOCK).eq('status', 'rendering').lt('updated_at', old); // its job died without a word
  const { count } = await db.from('posts').select('id', { count: 'exact', head: true }).eq('locked_by', LOCK).eq('status', 'rendering'); return !!count;
}
export async function handOver(channel: Channel, post: Post, title: string, spec: SimSpec): Promise<boolean> {
  const file = process.env.FILM_BRIEF, out = process.env.GITHUB_OUTPUT; if (!file || !out) throw new Error('Ithihasa films are made in their own GitHub job; this worker is running somewhere else.');
  const e = (spec.custom as any).ithihasa, ep = episodeOf(spec);
  if (ep) return handChapter(channel, post, title, spec);
  const plan = await spokenToo(channel, post, planOf(spec), e.edit), tries = Number(e.tries ?? 0) + 1;
  const brief: FilmBrief = { post: post.id, channel: channel.name, title, try: tries, plan, edit: !!e.edit, voice: e.voice, speed: e.speed, rules: instructionsFor('reviewer', channel, { format: getFormat(spec.template) }), lessons: (await lessonsFor(channel, spec.template)).map((l) => l.rule), resume: e.resume, problems: e.problems, ...(plan ? await earlier(post, scriptText(plan)) : {}) };
  must(await db.from('posts').update({ status: 'rendering', locked_by: LOCK, updated_at: new Date().toISOString(), spec: { ...spec, custom: { ...(spec.custom as object), ithihasa: { ...e, plan, tries, ...(e.edit ? { edit: true } : {}) } } } }).eq('id', post.id));
  mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(brief)); appendFileSync(out, 'film=true\n');
  const run = await Run.start('renderer', channel.id, post.id, `Sending "${title}" to the film studio${tries > 1 ? ` (try ${tries})` : ''}`);
  await run.ok('The narrator, the director and the critic are at work. A film takes a few hours.'); return true;
}

/** What the director gets from every earlier film of the channel: how people looked, in words, and the library with the drawings themselves. */
async function earlier(post: Post, script: string, chapter?: number): Promise<Pick<FilmBrief, 'looks' | 'library'>> {
  const looks = looksFor(script, await channelFilms((post as any).channel_id, post.id)), lib = await libraryOf((post as any).channel_id); return { ...(looks ? { looks } : {}), ...(lib ? { library: { url: lib.url, me: moduleName(post.id, chapter), need: needed(lib, script).filter((k) => lib.items[k].module !== moduleName(post.id, chapter)) } } : {}) };
}
/** The next unfinished chapter of a weekly episode. The studio makes one at a time; deliver puts the episode back in line for the next. */
async function handChapter(channel: Channel, post: Post, title: string, spec: SimSpec): Promise<boolean> {
  const e = (spec.custom as any).ithihasa, ep = episodeOf(spec)!, st = (e.chapters ?? ep.chapters.map(() => ({}))) as ChapterState[], i = st.findIndex((c) => !c.done);
  if (i < 0 && !e.cover) return give(post, spec, { post: post.id, channel: channel.name, title, try: 1, plan: null, voice: e.voice, speed: e.speed, rules: instructionsFor('reviewer', channel, { format: getFormat(spec.template) }), lessons: [], cover: { series: ep.series?.title ?? '', part: ep.series?.part ?? 1, hook: spec.hook, story: `${ep.story}\nHero: ${ep.hero}\nThe grand scene: ${ep.set_piece}\nThe object that returns: ${ep.motif}\n\n${episodeText(ep)}`, before: st.flatMap((x, k) => (x.done && x.resume ? [{ i: k, state: x.resume }] : [])) } });
  if (i < 0) { const n = Number(e.recuts ?? 0) + 1; if (n > 3) throw new Error('Cutting the finished chapters together failed three times. The chapters are kept.'); return give(post, { ...spec, custom: { ...(spec.custom as object), ithihasa: { ...e, recuts: n } } } as SimSpec, { post: post.id, channel: channel.name, title, try: n, plan: null, voice: e.voice, speed: e.speed, rules: '', lessons: [], recut: true }); }
  const c = await spokenToo(channel, post, ep.chapters[i], st[i].edit), tries = Number(st[i].tries ?? 0) + 1; ep.chapters[i] = c; if (typeof st[i].edit === 'string') st[i].edit = true;
  const brief: FilmBrief = {
    post: post.id, channel: channel.name, title, try: tries, edit: !!st[i].edit, plan: chapterPlan(ep, i), voice: e.voice, speed: e.speed, rules: instructionsFor('reviewer', channel, { format: getFormat(spec.template) }), lessons: (await lessonsFor(channel, spec.template)).map((l) => l.rule), resume: st[i].resume, problems: st[i].problems,
    ...(await earlier(post, `${episodeText({ ...ep, chapters: [c] })}`, i)),
    chapter: { i, n: ep.chapters.length, sec: chapterRange(ep.minutes ?? ep.chapters.length, ep.chapters.length), title: c.title, question: c.question, where: c.where, change: c.change, view: c.view, look: ep.look, motif: ep.motif, set_piece: ep.set_piece, joke: ep.comedy, outline: ep.chapters.map((x, k) => `${k + 1}. ${x.title}: ${x.purpose} (${x.where}; its own view: ${x.view}) Ends on: ${x.ends_on}`).join('\n'), before: st.flatMap((x, k) => (x.done && x.resume && k !== i ? [{ i: k, state: x.resume }] : [])) },
  };
  st[i] = { ...st[i], tries }; await give(post, { ...spec, custom: { ...(spec.custom as object), ithihasa: { ...e, plan: ep, chapters: st } } } as SimSpec, brief);
  const run = await Run.start('renderer', channel.id, post.id, `Sending chapter ${i + 1} of ${ep.chapters.length} of "${title}" to the film studio${tries > 1 ? ` (try ${tries})` : ''}`); await run.ok(`"${c.title}": the narrator, the director and the critic are at work.`); return true;
}
/** The owner's note may be about what is said or how: then those lines change in the script, and only they are spoken again (ithihasa/voice.ts). */
async function spokenToo<P extends { lines: IthihasaLine[] } | null>(channel: Channel, post: Post, plan: P, note: unknown): Promise<P> {
  if (!plan || typeof note !== 'string') return plan;
  const r = await askJSON<{ lines: { line: number; text: string; mood: string; how: string }[] }>(`The owner watched a finished film and wants this changed: "${note}"\n\nITS SPOKEN LINES:\n${plan.lines.map((l, i) => `${i}. ${l.who ?? 'narrator'}${l.mood ? `, ${l.mood}` : ''}${l.how ? ` (${l.how})` : ''}: "${l.text}"`).join('\n')}\n\nWhich lines have to be spoken differently for this: other words, another feeling or another way of saying it? Mostly none, because the note is about the picture; then answer with an empty list. Change as little as possible, stay true to the story, never use a whisper.`,
    { type: 'object', required: ['lines'], properties: { lines: { type: 'array', items: { type: 'object', required: ['line', 'text', 'mood', 'how'], properties: { line: { type: 'number' }, text: { type: 'string' }, mood: { type: 'string', enum: MOODS }, how: { type: 'string' } } } } } }, `You keep the scripts of "${channel.name}".`, 2000, { channelId: channel.id, postId: post.id, agent: 'ideator' });
  return { ...plan, lines: plan.lines.map((l, i) => { const n = r.lines.find((x) => x.line === i && x.text.trim()); return n ? { ...l, text: n.text.trim(), mood: n.mood, how: n.how } : l; }) };
}
async function give(post: Post, spec: SimSpec, brief: FilmBrief): Promise<boolean> {
  must(await db.from('posts').update({ status: 'rendering', locked_by: LOCK, updated_at: new Date().toISOString(), spec }).eq('id', post.id));
  const file = process.env.FILM_BRIEF!; mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(brief)); appendFileSync(process.env.GITHUB_OUTPUT!, 'film=true\n'); return true;
}

/** Films use a lot of the owner's Claude plan, so a week has a limit (settings week_budget). True = no new film now; the posts keep their place in line. */
export async function overBudget(channel: Channel): Promise<boolean> {
  const max = settingsOf(channel).week_budget; if (!max) return false;
  let sum = 0; for (let from = 0; ; from += 1000) { const { data } = await db.from('costs').select('meta').eq('channel_id', channel.id).gte('created_at', new Date(Date.now() - 7 * 86400_000).toISOString()).range(from, from + 999); for (const r of (data ?? []) as any[]) sum += Number(r.meta?.equiv ?? 0); if (!data || data.length < 1000) break; }
  const over = sum >= max; void report(`film-budget:${channel.id}`, 'Claude plan', over ? 'warn' : 'ok', over ? `${channel.name} reached its weekly limit on your Claude plan (${Math.round(sum)} of ${max}), so its next film waits.` : `${channel.name} used ${Math.round(sum)} of ${max} of its weekly limit on your Claude plan.`, over ? 'It goes on by itself as older films drop out of the 7 days. To make more, raise the limit.' : undefined, channel.id); return over;
}

/** The chapters an owner's note is about: "at 2:14" or "2:14-2:20" by the clock of the finished episode, or "chapter 3". */
export function chaptersMeant(note: string, starts: number[]): { chapter: number; at?: number }[] {
  const out = new Map<number, number | undefined>();
  for (const m of note.matchAll(/\bchapter\s+(\d+)/gi)) { const k = Number(m[1]) - 1; if (k >= 0 && k < starts.length) out.set(k, undefined); }
  for (const m of note.matchAll(/\b(\d{1,2}):([0-5]\d)\b/g)) { const t = Number(m[1]) * 60 + Number(m[2]); let k = 0; while (k + 1 < starts.length && starts[k + 1] <= t) k++; if (out.get(k) === undefined) out.set(k, Math.round(t - starts[k])); }
  return [...out].map(([chapter, at]) => ({ chapter, at }));
}
/**
 * The owner saw something wrong in a finished film that is not out yet. It goes back to the studio with its code, its voices and his words; the director changes only that.
 * Of an episode only the chapters he means are made again, then it is cut together anew. Returns what to tell him when it can't be done.
 */
export async function sendBack(postId: string, note: string): Promise<string | null> {
  const { data } = await db.from('posts').select('id,status,spec,publications(id)').eq('id', postId).single(), p = data as any, e = p?.spec?.custom?.ithihasa; if (!e?.plan) return 'This is not a finished film.';
  if (!['scheduled', 'awaiting_approval', 'failed'].includes(p.status) || (p.publications ?? []).length) return 'It is already on its way out or being made, so it can\'t be changed any more.';
  const say = (at?: number) => `THE OWNER WATCHED THE FINISHED FILM AND SAYS: "${note.trim()}"${at != null ? ` (that is about ${at} s into this chapter)` : ''} Find it with see, fix its cause, and look for the same mistake in every other shot. Everything he does not mention stays exactly as it is.`;
  const ep = episodeOf(p.spec); let more: object;
  if (ep) {
    const st = [...((e.chapters ?? []) as ChapterState[])], want = chaptersMeant(note, e.starts ?? ep.chapters.map((_, i) => i * 70)); if (!want.length) return 'Say when it happens (like 2:14) or in which chapter.';
    if (st.some((c, i) => !c.film && !want.some((w) => w.chapter === i))) return 'The single chapters of this episode are not kept any more.';
    for (const w of want) st[w.chapter] = { ...st[w.chapter], done: false, tries: 0, edit: note.trim(), problems: [say(w.at)] }; more = { chapters: st, recuts: 0 };
  } else { if (!e.resume) return 'The saved work of this film is gone.'; more = { tries: 0, edit: note.trim(), problems: [say()] }; }
  must(await db.from('posts').update({ status: 'queued', priority: 5, scheduled_for: null, error: null, locked_by: null, spec: { ...p.spec, custom: { ...p.spec.custom, ithihasa: { ...e, ...more } } } }).eq('id', postId)); return null;
}
