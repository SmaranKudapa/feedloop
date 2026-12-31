/** The plan of one Ithihasa film: what is said, what is seen, where it comes from. Written by store.ts, staged by scripts/ithihasa-film.ts. */
import { NARRATOR, person, voiceOf, CAST, MOODS, type Speaker } from './voices.js';
/** who: 'narrator' or somebody in the story. mood: which recording of their voice it is spoken like. how: the acting, for the voice. */
export interface IthihasaLine { text: string; who?: string; mood?: string; how?: string }
export interface IthihasaShot { name: string; see: string; camera: string; sound: string; line: number | null; job: 'hook' | 'story' | 'comedy' | 'spectacle' | 'climax' | 'lesson' | 'ending' }
export interface IthihasaSource { claim: string; where: string; url: string; status: 'original' | 'later telling' | 'our staging' }
/** What people type into YouTube: goes into the description and the tags of every video (Smaran, Dec 30 2026). */
export interface Search { people: string[]; events: string[] }
export interface IthihasaPlan {
  story: string; epic: string; title_card: string[]; hero: string; wants: string; stakes: string; lesson: string; comedy: string; spectacle: string[];
  search?: Search; lines: IthihasaLine[]; speakers?: Speaker[]; shots: IthihasaShot[]; sources: IthihasaSource[]; sounds?: { word: string; hindi: string }[]; ends_on: string;
  series?: { title: string; part: number; /** how the part is called when it is not an episode: "Verse 5" */ label?: string } | null;
}
export const FORMAT_SHORT = 'ithihasa_short';
/** Spoken words and shots of a Short. The gentle narrator speaks about 2.6 words a second at speed .75. */
export const SHORT = { words: [90, 150] as const, lines: [8, 15] as const, shots: [11, 17] as const };

const str = (description: string) => ({ type: 'string', description });
/** One spoken line, by anybody. */
const lineSchema = { type: 'object', required: ['text', 'who', 'mood', 'how'], properties: { text: str('one or two short spoken sentences; a character says I and you, never about themselves from outside. Put *stars* round the one or two words that carry the weight in each sentence, the ones an actor would lean on: "It was *not* Bhima. It *was* Bhima."'), who: str("who says it: 'narrator', or one person's name in lowercase, always written the same way (bhim, ganga, old_ferryman)"), mood: { type: 'string', enum: MOODS, description: 'the feeling the voice has underneath; use the whole range, a scene moves from one to another. The narrator is always calm' }, how: str('how this one line is acted, 2 to 8 plain words a voice can do (quiet, frightened; laughing, out of breath; cold and slow), always with a full natural voice, never whispering; for the narrator ""') } };
const searchSchema = { type: 'object', required: ['people', 'events'], description: 'what people search for on YouTube; it goes into the description', properties: {
  people: { type: 'array', items: { type: 'string' }, description: 'everybody in this video whom people know by name, the most famous first, each with the other common spelling in brackets when there is one: "Karna (Karn)", "Bhima (Bheem)", "Garuda"; 2 to 12' },
  events: { type: 'array', items: { type: 'string' }, description: 'the famous events, places and things of this story by the names people search for: "Draupadi Swayamvara", "Kurukshetra War", "Samudra Manthan (churning of the ocean)", "Janamejaya\'s snake sacrifice (Sarpa Satra)"; only what is really in the video or what it directly leads to; 1 to 8' } } };
/** The line under every description: who is in it and which famous events. */
export const searchText = (s?: Search) => (s ? [s.people.length ? `Characters: ${s.people.slice(0, 12).join(', ')}` : '', s.events.length ? `Events: ${s.events.slice(0, 8).join(', ')}` : ''].filter(Boolean).join('\n') : '');
/** The same names as tags, plain, each spelling on its own. */
export const searchTags = (s?: Search) => [...new Set((s ? [...s.people, ...s.events] : []).flatMap((x) => x.split(/[()]/)).map((x) => x.trim()).filter((x) => x.length > 2 && x.length <= 30))];
const unsearchable = (s?: Search) => (!s || s.people.length < 2 || !s.events.length ? ['"search" needs at least two characters and one famous event by the names people search for'] : []);
export const planSchema = {
  type: 'object', required: ['title', 'hook', 'caption', 'hashtags', 'why_viral', 'predicted_score', 'plan'],
  properties: {
    title: str('YouTube title, under 60 characters, makes people need to know; never tells the ending'), hook: str('the promise of the first second, max 9 words'), caption: str('1-2 lines, no hashtags, names the source text (e.g. "From the Mahabharata, Vana Parva")'), hashtags: { type: 'array', items: { type: 'string' } }, why_viral: str('one sentence'), predicted_score: { type: 'number' },
    plan: { type: 'object', required: ['story', 'epic', 'title_card', 'hero', 'wants', 'stakes', 'lesson', 'comedy', 'spectacle', 'lines', 'speakers', 'shots', 'sources', 'sounds', 'ends_on', 'search'], properties: {
      search: searchSchema, story: str('the story in one plain sentence'), epic: str('the text it comes from: Ramayana, Mahabharata, Hanuman Chalisa'), title_card: { type: 'array', items: { type: 'string' }, description: 'the title on screen, one or two short lines, max 18 letters each' },
      hero: str('who, and one human thing about them'), wants: str('what they want, concretely'), stakes: str('what is lost if they fail'), lesson: str('what it teaches, in under 12 plain words, growing out of what happens'), comedy: str('the funny moment: who, the setup, the turn, whose face we cut to. Never at the expense of a god or saint'), spectacle: { type: 'array', items: { type: 'string' }, description: 'at least three moments people will rewatch, each a picture nobody has seen before' },
      lines: { type: 'array', items: lineSchema, description: 'the narrator tells it, and in the moments that matter the people in it speak for themselves' }, speakers: { type: 'array', items: { type: 'object', required: ['who', 'voice'], properties: { who: str('the name as in the lines'), voice: { type: 'string', enum: Object.keys(CAST), description: 'which of THE VOICES' } } }, description: 'everybody who speaks, without the narrator; empty when nobody does' },
      shots: { type: 'array', items: { type: 'object', required: ['name', 'see', 'camera', 'sound', 'line', 'job'], properties: { name: str('one lowercase word, unique: used as a function name'), see: str('exactly what happens on screen, second by second: who, where, what they do with their body and face, light and colour'), camera: str('size, angle and move, different from the shot before'), sound: str('music mood and the noises we hear'), line: { type: ['integer', 'null'], description: 'number of the spoken line (0 = first) that starts in this shot, or null' }, job: { type: 'string', enum: ['hook', 'story', 'comedy', 'spectacle', 'climax', 'lesson', 'ending'] } } } },
      sources: { type: 'array', items: { type: 'object', required: ['claim', 'where', 'url', 'status'], properties: { claim: str('one thing the film says or shows'), where: str('book and chapter, or verse'), url: str('a page you opened that has it'), status: { type: 'string', enum: ['original', 'later telling', 'our staging'] } } } },
      sounds: { type: 'array', items: { type: 'object', required: ['word', 'hindi'], properties: { word: str('a name or Sanskrit word as written in the lines, lowercase'), hindi: str('the same in Devanagari') } }, description: 'every name in the lines' }, ends_on: str('the last picture and the feeling it leaves'),
    } },
  },
};
/** Easy to follow (Smaran, Dec 30 2026: he could not follow the Garuda Short, a row of clipped sentences that jumped back in time without saying so). What the code can see of it; the rest is CLEAR in store.ts and the first-time viewer in script-review.ts. */
const WAY_IN = /\b(beginning|start(s|ed)? (from|with|at|when|long)|go(es)? back|how did|how (it|this|all this) (all )?(began|started|happened|came)|it (all )?(began|started)|earlier|before (this|that|all)|(years?|days?|nights?) (ago|before)|long ago|let's)\b/i;
const JOIN = /\b(so|but|then|because|after|before|meanwhile|now|later|when|while|until|once|first|next|finally|at last|instead|still|since|that's (why|how|when)|which is why|even though|and)\b/i;
/** spoken: the lines in order, hook = how many of them belong to the opening. */
export function unclear(spoken: IthihasaLine[], hook: number, episode = false): string[] {
  const plain = (l: IthihasaLine) => l.text.replace(/\*/g, ''), told = spoken.map((l, i) => ({ l, i })).filter((x) => person(x.l.who) === NARRATOR), rest = told.filter((x) => x.i >= hook), out: string[] = [];
  if (!rest.slice(0, 2).some((x) => WAY_IN.test(plain(x.l)))) out.push('after the opening nothing leads into the story: the narrator\'s next line takes the viewer by the hand ("Let\'s start from the beginning.", "But how did it come to this?", "It all began when..."), in new words every time');
  if (episode) return out; // an episode takes its time: small joining words only where they are needed (Smaran, Dec 30 2026)
  const loose = rest.filter((x) => !JOIN.test(plain(x.l)) && !WAY_IN.test(plain(x.l))); if (rest.length > 2 && loose.length > rest.length * 0.35) out.push(`these lines of the narrator stand alone; join each to what came before with a small word (so, but, then, because, after that, meanwhile, that's why): ${loose.map((x) => `"${plain(x.l)}"`).join(' ')}`);
  return out;
}
export const words = (p: IthihasaPlan) => p.lines.map((l) => l.text).join(' ').split(/\s+/).filter(Boolean).length;
/** What is wrong with a plan before anyone reads it. slack: how far past the word limits is still fine (0.1 = 10%), for a script that is good otherwise. */
export function problems(p: IthihasaPlan, slack = 0): string[] {
  const out: string[] = [], n = words(p), L = p.lines.length, S = p.shots.length;
  if (n < SHORT.words[0] * (1 - slack) || n > SHORT.words[1] * (1 + slack)) out.push(`${n} spoken words; a Short needs ${SHORT.words[0]}-${SHORT.words[1]}`);
  if (L < SHORT.lines[0] || L > SHORT.lines[1]) out.push(`${L} lines; needs ${SHORT.lines[0]}-${SHORT.lines[1]}`);
  if (S < SHORT.shots[0] || S > SHORT.shots[1]) out.push(`${S} shots; needs ${SHORT.shots[0]}-${SHORT.shots[1]}`);
  if (p.speakers) { // scripts written since the characters have voices
    const said = p.lines.filter((l) => person(l.who) !== NARRATOR), who = [...new Set(said.map((l) => person(l.who)))], by = new Map<string, string>(); if (said.length < 2) out.push('nobody in the story speaks: give the people in it at least two short lines of their own, where hearing them is stronger than being told');
    for (const x of who) { const v = voiceOf(x, p.speakers); if (!v) out.push(`no voice in "speakers" for ${x}`); else if (by.has(v)) out.push(`${x} and ${by.get(v)} have the same voice (${v}); give one of them another of THE VOICES`); else by.set(v, x); }
  }
  if (p.speakers) out.push(...unclear(p.lines, Math.max(1, p.shots.filter((s) => s.job === 'hook' && s.line != null).length)));
  const placed = p.shots.map((s) => s.line).filter((x): x is number => x != null);
  for (let i = 0; i < L; i++) if (placed.filter((x) => x === i).length !== 1) out.push(`line ${i} must start in exactly one shot`);
  if (placed.some((x, i) => i && x <= placed[i - 1])) out.push('the lines must be spoken in order');
  const names = p.shots.map((s) => s.name); if (new Set(names).size !== S || names.some((x) => !/^[a-z][a-z0-9_]*$/.test(x))) out.push('every shot needs its own one-word lowercase name');
  for (const j of ['hook', 'comedy', 'climax', 'lesson'] as const) if (!p.shots.some((s) => s.job === j)) out.push(`no shot does the job "${j}"`);
  if (p.search) out.push(...unsearchable(p.search));
  if (p.spectacle.length < 3) out.push('needs three moments of spectacle');
  if (!p.sources.length || p.sources.some((s) => s.status !== 'our staging' && !/^https?:\/\//.test(s.url))) out.push('every claim from a text needs the page it was checked on');
  if (p.lines.some((l) => l.text.split(/(?<=[.!?])\s+/).some((x) => x.split(/\s+/).length > 22))) out.push('a spoken sentence is longer than 22 words');
  if (!p.title_card.length || p.title_card.length > 2 || p.title_card.some((x) => x.length > 20)) out.push('title_card: one or two lines of max 20 letters');
  return out;
}
const spokenBy = (l?: IthihasaLine) => (l && person(l.who) !== NARRATOR ? `${l.who!.toUpperCase()}${l.how ? ` (${l.how})` : ''}: ` : '');
export const scriptText = (p: IthihasaPlan) => p.shots.map((s, i) => `${i + 1}. [${s.name}, ${s.job}] ${s.line != null ? `${spokenBy(p.lines[s.line])}"${p.lines[s.line]?.text ?? ''}" ` : ''}${s.see}`).join('\n');

// ------------------------------------------------------------------ weekly episodes
/**
 * A weekly episode (format ithihasa_episode): 8 to 10 minutes, some 5 to 6 (the story map says), wide picture, chapters of 60 to 75 seconds. Each chapter is made like a Short of its own
 * (own film job, director and critic), then cut.ts joins them. A chapter's plan has the same shape as a Short's, so both use the same studio.
 */
export const FORMAT_EPISODE = 'ithihasa_episode';
export interface IthihasaChapter { title: string; purpose: string; question: string; where: string; change: string; lines: IthihasaLine[]; shots: IthihasaShot[]; spectacle: string[]; comedy: string; view: string; ends_on: string }
export interface IthihasaEpisode {
  kind: 'episode'; search?: Search; speakers?: Speaker[]; story: string; epic: string; title_card: string[]; hero: string; wants: string; stakes: string; lesson: string; comedy: string; set_piece: string; look: string; motif: string; ends_on: string;
  chapters: IthihasaChapter[]; sources: IthihasaSource[]; sounds?: { word: string; hindi: string }[]; next: string; /** planned length */ minutes?: number; series?: { title: string; part: number; /** how the part is called when it is not an episode: "Verse 5" */ label?: string } | null;
}
/** Per chapter. An episode is a balance of three things (Smaran, Dec 30 2026): what the characters say, what the narrator tells, and what is only shown, with nothing but sounds and music. talk: the share of the time with any speech in it, from .. to; told: the narrator's share, from .. to; the rest has no words. quiet: a chapter has at least one stretch of so many shots in a row without a word. */
export const CHAPTER = { words: [20, 150] as const, lines: [3, 16] as const, shots: [12, 22] as const, talk: [0.45, 0.62], told: [0.1, 0.25], quiet: 2 } as const;
/** How many chapters an episode of so many minutes has. Few long chapters: every chapter is a film job of its own. */
export const chaptersFor = (minutes: number) => Math.min(8, Math.max(5, Math.round((minutes * 60) / 72)));
/** Seconds one chapter runs: together never shorter than planned, never longer than 10 minutes. */
export const chapterRange = (minutes: number, n: number) => { const s = (minutes * 60) / n, max = Math.floor(Math.min(s + 10, 600 / n - 0.5)); return { min: Math.min(Math.ceil(s), max - 4), max }; };
const minutesOf = (e: Pick<IthihasaEpisode, 'minutes' | 'chapters'>) => e.minutes ?? e.chapters.length;
export const isEpisode = (p: any): p is IthihasaEpisode => p?.kind === 'episode' && Array.isArray(p.chapters);
const list = (items: object, description = '') => ({ type: 'array', items, description });
const shotSchema = (planSchema.properties as any).plan.properties.shots.items, sourceSchema = (planSchema.properties as any).plan.properties.sources, soundSchema = (planSchema.properties as any).plan.properties.sounds;
export const chapterSchema = { type: 'object', required: ['title', 'purpose', 'question', 'where', 'change', 'lines', 'shots', 'spectacle', 'comedy', 'view', 'ends_on'], properties: {
  title: str('chapter name for the YouTube chapter list, 2-5 words, no spoiler'), purpose: str('what this chapter does for the whole story'), question: str('the question that keeps people watching past its end'), where: str('place, time of day, light: different from the chapter before'), change: str('what is different for the hero at its end'),
  lines: list(lineSchema, 'mostly what the characters say to each other, sometimes the narrator'), shots: list({ ...shotSchema, properties: { ...shotSchema.properties, camera: str('how we look at it: size, angle, move, and any special view (split picture, through eyes, reflection, silhouette, from above, from the ground, riding along, inside something, on a painted scroll); never the same kind twice in a row') } }),
  spectacle: list({ type: 'string' }, 'one or two pictures nobody has seen before'), comedy: str('the laugh in this chapter, or "" if it would hurt the moment'), view: str('the one bold way of looking that belongs to this chapter alone'), ends_on: str('its last picture; what of it the next chapter picks up'),
} };
export const episodeSchema = {
  type: 'object', required: ['title', 'hook', 'caption', 'hashtags', 'why_viral', 'predicted_score', 'plan'],
  properties: { ...planSchema.properties, title: str('YouTube title, under 70 characters, makes people need to know; never tells the ending'), caption: str('2-3 sentences for the description, no hashtags, names the source text and the parvas or kandas'),
    plan: { type: 'object', required: ['story', 'epic', 'title_card', 'hero', 'wants', 'stakes', 'lesson', 'comedy', 'set_piece', 'look', 'motif', 'ends_on', 'chapters', 'sources', 'sounds', 'next', 'speakers', 'search'], properties: {
      search: searchSchema, story: str('the episode in one plain sentence'), epic: str('Ramayana or Mahabharata'), title_card: (planSchema.properties as any).plan.properties.title_card, hero: str('who, and one human thing about them'), wants: str('what they want, concretely'), stakes: str('what is lost if they fail; it grows from chapter to chapter'), lesson: str('what it teaches, in under 14 plain words, earned by what happens'), comedy: str('the running joke or comic figure: who, how it comes back, how it pays off. Never at the expense of a god or saint'),
      set_piece: str('the one grand scene people will talk about: which chapter, what happens, why it is huge'), look: str('colours and light of the episode and how they change with the story'), motif: str('one object or picture that returns in every chapter and means something else at the end'), ends_on: str('the last picture of the episode and what it does to the viewer: a cliffhanger, a hook, or a rest'),
      chapters: list(chapterSchema), sources: sourceSchema, sounds: soundSchema, next: str('the question the next episode of the series will answer'),
      speakers: list({ type: 'object', required: ['who', 'voice'], properties: { who: str('the name as in the lines'), voice: { type: 'string', enum: Object.keys(CAST), description: 'which of THE VOICES' } } }, 'everybody who speaks, without the narrator'),
    } } },
};
const wordsOf = (lines: { text: string }[]) => lines.map((l) => l.text).join(' ').split(/\s+/).filter(Boolean).length;
export const episodeSeconds = (e: IthihasaEpisode) => e.chapters.reduce((m, c) => m + Math.max((minutesOf(e) * 60) / e.chapters.length, wordsOf(c.lines) / 2.6 + 20), 0);
/** What is wrong with an episode's plan before anyone reads it. */
export function episodeProblems(e: IthihasaEpisode, slack = 0): string[] {
  const out: string[] = [], n = e.chapters.length, all = e.chapters.reduce((m, c) => m + wordsOf(c.lines), 0);
  const want = chaptersFor(minutesOf(e)), most = (k: number) => Math.round(minutesOf(e) * 60 * k * 2.6); if (n !== want && !(e.minutes == null && n === 6)) out.push(`${n} chapters; an episode of ${minutesOf(e)} minutes has ${want}`);
  const L_ = e.chapters.flatMap((c) => c.lines), told = wordsOf(L_.filter((l) => person(l.who) === NARRATOR)), who = [...new Set(L_.map((l) => person(l.who)).filter((x) => x !== NARRATOR))];
  if (all > most(CHAPTER.talk[1]) * (1 + slack)) out.push(`too much talk: ${all} words in all, at most ${most(CHAPTER.talk[1])} (more action, fewer words)`);
  if (e.speakers && all < most(CHAPTER.talk[0]) * (1 - slack)) out.push(`too few words: ${all} in all, at least ${most(CHAPTER.talk[0])}; let the people talk more`);
  if (e.speakers && told < most(CHAPTER.told[0]) * (1 - slack)) out.push(`the narrator is hardly there: ${told} words, at least ${most(CHAPTER.told[0])}; he opens a door now and then, says what no picture can, and tells the lesson`);
  if (e.speakers) e.chapters.forEach((c, i) => { let run = 0, best = 0; for (const s of c.shots) { run = s.line == null ? run + 1 : 0; best = Math.max(best, run); } if (best < CHAPTER.quiet) out.push(`chapter ${i + 1}: nowhere ${CHAPTER.quiet} shots in a row without a word; show something with only sounds and music`); });
  if (told > most(CHAPTER.told[1]) * (1 + slack)) out.push(`the narrator talks too much: ${told} words, at most ${most(CHAPTER.told[1])}; let the characters say it or show it`);
  if (e.search) out.push(...unsearchable(e.search));
  // an episode written before the characters had voices (no speakers) stays as it is
  if (e.speakers) {
    if (all - told < all * 0.5 * (1 - slack)) out.push(`the characters speak only ${all - told} of ${all} words; at least half belongs to them`);
    if (who.length < 3) out.push(`only ${who.length} characters speak; at least three do`);
    const mute = who.filter((x) => !voiceOf(x, e.speakers)); if (mute.length) out.push(`no voice in "speakers" for: ${mute.join(', ')}`);
    const by = new Map<string, string[]>(); for (const x of who) { const v = voiceOf(x, e.speakers); if (v) by.set(v, [...(by.get(v) ?? []), x]); } for (const [v, l] of by) if (l.length > 1) out.push(`${l.join(' and ')} have the same voice (${v}); in one episode everybody sounds different: give all but one another of THE VOICES`);
    const sexes = new Set(who.map((x) => CAST[voiceOf(x, e.speakers) ?? '']?.sex)); if (!sexes.has('female')) out.push('no woman speaks: give a woman of this story her own lines (a queen, a mother, a goddess, a maid who saw it)');
    if (e.chapters.filter((c) => c.lines.some((l) => person(l.who) !== NARRATOR)).length < n - 1) out.push('in all chapters but one, somebody in the story speaks');
  }
  if (e.speakers) out.push(...unclear(e.chapters.flatMap((c) => c.lines), Math.max(1, (e.chapters[0]?.shots ?? []).filter((s) => s.job === 'hook' && s.line != null).length), true));
  e.chapters.forEach((c, i) => {
    const at = `chapter ${i + 1}: `, w = wordsOf(c.lines), L = c.lines.length, S = c.shots.length;
    if (w < CHAPTER.words[0] * (1 - slack) || w > CHAPTER.words[1] * (1 + slack)) out.push(`${at}${w} spoken words; needs ${CHAPTER.words[0]}-${CHAPTER.words[1]}`);
    if (L < CHAPTER.lines[0] || L > CHAPTER.lines[1]) out.push(`${at}${L} lines; needs ${CHAPTER.lines[0]}-${CHAPTER.lines[1]}`);
    if (S < CHAPTER.shots[0] || S > CHAPTER.shots[1]) out.push(`${at}${S} shots; needs ${CHAPTER.shots[0]}-${CHAPTER.shots[1]}`);
    const placed = c.shots.map((s) => s.line).filter((x): x is number => x != null); for (let k = 0; k < L; k++) if (placed.filter((x) => x === k).length !== 1) out.push(`${at}line ${k} must start in exactly one shot (lines are numbered from 0 in every chapter)`);
    if (placed.some((x, k) => k && x <= placed[k - 1])) out.push(`${at}the lines must be spoken in order`);
    const names = c.shots.map((s) => s.name); if (new Set(names).size !== S || names.some((x) => !/^[a-z][a-z0-9_]*$/.test(x))) out.push(`${at}every shot needs its own one-word lowercase name`);
    if (c.lines.some((l) => l.text.split(/(?<=[.!?])\s+/).some((x) => x.split(/\s+/).length > 22))) out.push(`${at}a spoken sentence is longer than 22 words`);
    if (!c.spectacle.length) out.push(`${at}has no picture people will remember`);
  });
  const jobs = e.chapters.flatMap((c) => c.shots.map((s) => s.job)); for (const j of ['hook', 'comedy', 'climax', 'lesson'] as const) if (!jobs.includes(j)) out.push(`no shot does the job "${j}"`);
  if (e.chapters.filter((c) => c.comedy.trim()).length < 2) out.push('the comedy comes back in at least two chapters');
  if (!e.sources.length || e.sources.some((s) => s.status !== 'our staging' && !/^https?:\/\//.test(s.url))) out.push('every claim from a text needs the page it was checked on');
  if (!e.title_card.length || e.title_card.length > 2 || e.title_card.some((x) => x.length > 20)) out.push('title_card: one or two lines of max 20 letters');
  const o = e.chapters[0]?.shots?.[0]; if (o && o.line != null) out.push('chapter 1, shot 1: the episode opens without a word (it drops us into the middle of the action: the place and the people who matter in it at a moment that cannot be left, with the music and the title card (series, episode number, title), 4 to 5 seconds); the first spoken line belongs to a later shot');
  return out;
}
/** One chapter as a film of its own, for the studio and the reviewer. */
export function chapterPlan(e: IthihasaEpisode, i: number): IthihasaPlan {
  const c = e.chapters[i]; return { story: `${c.title}: ${c.purpose}`, epic: e.epic, title_card: i ? [] : e.title_card, hero: e.hero, wants: e.wants, stakes: e.stakes, lesson: e.lesson, comedy: c.comedy || '(none in this chapter: the moment is serious)', spectacle: c.spectacle, lines: c.lines, speakers: e.speakers, shots: c.shots, sources: e.sources, sounds: e.sounds, ends_on: c.ends_on, series: e.series };
}
/** The whole episode for somebody who reads it. */
export const episodeText = (e: IthihasaEpisode) => e.chapters.map((c, i) => `CHAPTER ${i + 1}: ${c.title} (${c.where})\n${scriptText(chapterPlan(e, i))}\nEnds on: ${c.ends_on}`).join('\n\n');
