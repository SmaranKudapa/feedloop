import { config } from '../config.js';
import type { Channel } from '../db.js';
import { askJSON } from '../llm.js';
import { STORY_CRAFT } from '../families.js';
import { instructionsFor } from '../instructions.js';
import type { CharDesign } from './characters.js';
import { POS_X, sanitizeStory, storySchema, storyVocabulary, type Beat, type Story } from './script.js';

/**
 * The script editor (owner, Dec 24 2026: "even the stories and script arent written properly"). A plan used to go from
 * the ideator straight to the renderer: nobody checked that it was a story, or that the picture showed what the words
 * said. Now storyProblems() finds in code what a plan says but does not show, and a second reader rewrites the script
 * and its staging before it is rendered. Any failure keeps the ideator's plan: the editor can only improve a video.
 */

/** Words that name something visible happening, and what in the plan shows it. */
const SHOWS: { says: RegExp; what: string; ok: (b: Beat) => boolean }[] = [
  { says: /\bdanc(e|ed|es|ing)\b/i, what: 'dancing', ok: (b) => b.cast.some((c) => c.pose === 'dance') },
  { says: /\b(leapt|leaped|leaps?|jump(s|ed)?|sprang)\b/i, what: 'a leap', ok: (b) => b.cast.some((c) => c.path || /fly|rise/.test(c.move ?? '') || c.act?.some((a) => ['leap', 'jump', 'dive'].includes(a.do))) || b.props.some((p) => p.riders?.length) },
  { says: /\b(fell|falls|collapsed|collapses|dropped)\b/i, what: 'a fall', ok: (b) => b.cast.some((c) => c.path || c.pose === 'lie' || c.act?.some((a) => ['fall', 'drop', 'kneel_down', 'bow', 'recoil'].includes(a.do))) || b.props.some((p) => p.path) || !!b.event },
  { says: /\b(grew|grows|grow)\b/i, what: 'someone growing', ok: (b) => b.cast.some((c) => c.move === 'grow' || c.path?.some((q) => q.size) || c.act?.some((a) => a.do === 'regrow') || (c.size ?? 1) > 1.4) },
  { says: /\b(lifted|lifts|raised|picked up|tore)\b/i, what: 'the lifting', ok: (b) => b.cast.some((c) => c.pose === 'carry' || c.pose === 'hold_up' || c.pose === 'raise' || c.act?.some((a) => ['lift', 'grab', 'raise_weapon'].includes(a.do))) || b.props.some((p) => p.on) },
  { says: /\b(threw|hurled|throws|hurls)\b/i, what: 'the throw', ok: (b) => b.cast.some((c) => c.act?.some((a) => a.do === 'throw')) || !!b.event },
  { says: /\b(struck|strikes|smashed|hit)\b/i, what: 'the blow', ok: (b) => b.cast.some((c) => c.act?.some((a) => ['strike', 'recoil', 'fall'].includes(a.do))) || !!b.event },
  { says: /\b(flew|flies|soared|soars)\b/i, what: 'the flight', ok: (b) => b.cast.some((c) => c.pose === 'fly' || c.path || /fly/.test(c.move ?? '')) || b.props.some((p) => p.path || p.move) || !!b.event },
  { says: /\b(ran(?! dry| out)|runs(?! dry| out)|chased|walked|walks|marched|crossed)\b/i, what: 'the walk or run', ok: (b) => b.cast.some((c) => c.move || c.path || c.act?.some((a) => ['run', 'step'].includes(a.do))) || b.props.some((p) => p.move || p.path) || !!b.crowd?.march },
  { says: /\b(wrapped|coiled|wound)\b/i, what: 'the coils around them', ok: (b) => b.props.some((p) => p.wraps) || b.cast.some((c) => c.holds?.length) },
  { says: /\b(knelt|bowed|bows)\b/i, what: 'the bow or kneeling', ok: (b) => b.cast.some((c) => c.pose === 'kneel' || c.act?.some((a) => ['bow', 'kneel_down', 'namaste'].includes(a.do))) },
];
const moves = (b: Beat) => !!b.event || !!b.crowd?.march || b.props.some((p) => p.move || p.path || p.riders?.length || p.wraps || p.on) || b.cast.some((c) => c.act?.length || c.move || c.path || c.pose === 'dance');

const sentences = (say: string) => say.split(/(?<=[.!?])["'”’]?\s+/).map((s) => s.trim()).filter(Boolean);

/** What is wrong with a plan, in words the editor can act on. Exact, no AI. */
export function storyProblems(story: Story): string[] {
  const out: string[] = [], bs = story.beats, words = bs.filter((b) => b.lang !== 'hi').reduce((n, b) => n + b.say.split(/\s+/).length, 0);
  if (words > 145) out.push(`The narration is ${words} words. Cut it to 100-140: lose side facts, never the context (where, who, what is wrong, why).`);
  if (words < 70) out.push(`The narration is only ${words} words: there is no room for a story in it.`);
  // one listen: sentences short enough to follow by ear, and nobody called "he" before we know who he is
  const lines = bs.map((b, i) => ({ b, i })).filter(({ b }) => b.lang !== 'hi' && !b.speaker);
  for (const { b, i } of lines) for (const s of sentences(b.say)) if (s.split(/\s+/).length > 14) out.push(`Beat ${i + 1}: "${s.slice(0, 60)}..." is ${s.split(/\s+/).length} words in one sentence. Nobody can follow that by ear: split it (14 at most).`);
  const all = lines.flatMap(({ b }) => sentences(b.say)), avg = all.reduce((n, s) => n + s.split(/\s+/).length, 0) / Math.max(1, all.length);
  if (avg > 10.5) out.push(`Sentences average ${avg.toFixed(0)} words. Bring that down to 6-9.`);
  if (bs[1] && bs[1].lang !== 'hi' && !bs[1].speaker && /^(he|she|they|it|his|her|their)\b/i.test(bs[1].say)) out.push(`Beat 2 starts with "${bs[1].say.split(' ')[0]}" before anyone has been introduced: say who it is.`);
  if (bs[0] && !moves(bs[0])) out.push('Beat 1 is a still picture: nothing moves in it. Open on the title\'s image while it is happening.');
  if (bs.length > 5 && new Set(bs.map((b) => b.mood)).size < 2) out.push('Every beat has the same mood: turn the light at the worst moment and at the climax.');
  bs.forEach((b, i) => {
    for (const r of SHOWS) if (r.says.test(b.say) && !r.ok(b)) out.push(`Beat ${i + 1} says "${b.say.match(r.says)![0]}" but the picture doesn't show ${r.what}.`);
    // into the water: the engine must do it, or they land on the bank or on somebody
    if (/\b(jump|leap|leapt|dive|dived|dove|plunge|fell|sank)\w*\b[^.]*\b(in|into)\b/i.test(b.say) && ['river', 'ocean'].includes(b.scene) && /\b(water|river|sea|ocean|in)\b[.,!]?/i.test(b.say) && !b.props.some((p) => p.riders?.length) && ![...b.cast, ...b.props].some((c) => c.path?.some((q) => q.into)) && !b.cast.some((c) => c.act?.some((a) => a.do === 'dive'))) out.push(`Beat ${i + 1} says someone goes into the water: give them a path stop with into: "water".`);
    // a path that ends on top of somebody else
    const at = (c: { at?: unknown }) => (typeof c.at === 'number' ? c.at : (POS_X[c.at as keyof typeof POS_X] ?? 0)) / 500;
    for (const c of b.cast) { const end = [...(c.path ?? [])].reverse().find((q) => q.x !== undefined); const hit = end && b.cast.find((o) => o !== c && !o.path && Math.abs(at(o) - end.x!) < 0.3 && !c.act?.some((a) => a.to === o.c)); if (hit) out.push(`Beat ${i + 1}: ${c.c}'s path ends where ${hit.c} stands. It looks like they jump into them: end it somewhere else.`); }
    if (b.say.split(/\s+/).length > 26) out.push(`Beat ${i + 1} is ${b.say.split(/\s+/).length} words long: one picture is held too long. Split it.`);
    if (i > 1 && [b, bs[i - 1], bs[i - 2]].every((x) => !moves(x))) out.push(`Beats ${i - 1}-${i + 1} are three pictures in a row where nobody does anything.`);
  });
  // the thing the title promises (danced, lifted...) has to happen on screen somewhere
  for (const r of SHOWS) if (r.says.test(story.title) && !bs.some(r.ok)) out.push(`The title promises ${r.what} and no beat shows it.`);
  return out;
}

/** The five things a first-time viewer must be able to answer, each with the exact words of the narration that say it. */
const COLD = { where: 'where this happens', who: 'who the hero is', wrong: 'what is wrong, and for whom', why: 'why the hero does the big thing they do', end: 'how it ends' } as const;
const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
/** Which of the five the narration never says (an answer that isn't really quoted from it doesn't count). Exact, no AI. */
export function coldGaps(story: Story, read: Record<string, string> | undefined): string[] {
  const all = plain(story.beats.map((b) => `${b.say} ${b.text && 'text' in b.text ? b.text.text : ''}`).join(' '));
  return (Object.keys(COLD) as (keyof typeof COLD)[]).filter((k) => { const q = plain(String(read?.[k] ?? '')); return q.split(' ').length < 2 || !all.includes(q); }).map((k) => `A first-time viewer can't tell ${COLD[k]}: the narration never says it.`);
}

/**
 * The stranger: a separate reader who gets ONLY the spoken words, once, in order, and says where they got lost. The editor
 * can't do this itself: it knows the story. (Owner, Dec 24 2026: "anyone can understand without having to pause and rewatch".)
 */
export async function strangerRead(channel: Channel, story: Story, title: string, postId: string | null): Promise<string[]> {
  const spoken = story.beats.map((b, i) => `${i + 1}. ${b.lang === 'hi' ? '(a Sanskrit or Hindi verse is recited)' : `${b.speaker ? '(a character speaks) ' : ''}${b.say}`}`).join('\n');
  const out = await askJSON<{ retell: string; lost: { line: number; words: string; why: string }[] }>(
    `A short video is playing. Its title is "${title}". You hear these lines once, at speaking speed. You can't pause, go back or look anything up.\n\n${spoken}\n\nFirst retell the story in two or three plain sentences, using only what the lines told you. Then list every line where you got lost: a person, place or word you were never told about, a "he", "she" or "it" that could be two people, something that happens for no reason you were given, a jump in time or place nobody mentioned, or a sentence you would have to hear twice. Quote the words and say what is missing. If you happen to know the original story, that doesn't count: go only by the lines. Don't list matters of taste, things a listener would simply accept in a myth, or details the story doesn't need. If you followed everything, return an empty list.`,
    { type: 'object', required: ['retell', 'lost'], properties: { retell: { type: 'string' }, lost: { type: 'array', maxItems: 6, items: { type: 'object', required: ['line', 'words', 'why'], properties: { line: { type: 'integer' }, words: { type: 'string' }, why: { type: 'string' } } } } } },
    'You are a twelve-year-old who has never heard of Hinduism or any of its stories. You are honest about what you did not understand.', 3000,
    { channelId: channel.id, postId, agent: 'ideator' }, { model: config.storyModel });
  return (Array.isArray(out?.lost) ? out.lost : []).filter((l) => l?.why).slice(0, 6).map((l) => `A first-time listener got lost at beat ${l.line} ("${String(l.words).slice(0, 80)}"): ${String(l.why).slice(0, 220)}`);
}

/** Rewrites the plan's story, at most three times, until a stranger follows it. Returns the story to use (the original when the edit isn't clearly usable). */
export async function editStory(channel: Channel, raw: any, title: string, roster: CharDesign[], format: any, postId: string | null, log: (m: string) => unknown = () => {}): Promise<any> {
  const before = sanitizeStory(raw, roster);
  const verses = (s: Story) => s.beats.filter((b) => b.lang === 'hi').map((b) => b.say).join('|');
  const start = storyProblems(before);
  let plan = raw, found = start, best: { story: any; left: string[]; exact: number } | null = null;
  try {
    for (let round = 0; round < 3; round++) {
      const out = await askJSON<{ story: any; cold_read: Record<string, string>; changes: string }>(
        `${instructionsFor('ideator', channel, { format, family: 'story' })}\n\n${storyVocabulary()}\n\nCHARACTER KEYS you may use: ${roster.map((c) => c.key).join(', ')}\n\nVIDEO TITLE: ${title}\nTHE PLAN:\n${JSON.stringify(plan)}\n\nPROBLEMS FOUND BY THE CHECKER:\n${found.map((f) => `- ${f}`).join('\n') || '- none'}\n\nYou are the script editor and the animation director. Read the narration aloud as someone who has never heard this story and knows nothing about Hinduism. Then return the whole story again, rewritten so that this person follows every step, it obeys HOW A STORY IS TOLD, every problem above is gone, and every beat's picture shows exactly what its words say, in the place where it happens. ${STORY_CRAFT}\nKeep the events, the source, the characters and the title's promise. Keep any beat with lang "hi" word for word. Act words ("on") must appear in the beat's own "say". "cold_read" is a test of your own script: for each question copy the exact words of your narration that answer it (2 to 15 words, word for word). If you can't find them, the script isn't finished. In "changes" say in one sentence what you changed.`,
        { type: 'object', required: ['story', 'cold_read', 'changes'], properties: { story: storySchema(), cold_read: { type: 'object', required: Object.keys(COLD), properties: Object.fromEntries(Object.entries(COLD).map(([k, d]) => [k, { type: 'string', description: d }])) }, changes: { type: 'string' } } },
        'You edit scripts for one-minute animated stories. You make a stranger understand, you make cause lead to effect, and you never leave words without a picture.', 16000,
        { channelId: channel.id, postId, agent: 'ideator' }, { model: config.storyModel });
      const after = sanitizeStory(out?.story, roster);
      if (after.beats.length < 5 || verses(after) !== verses(before)) { log('Script editor: an edit lost part of the story, ignored'); continue; }
      const exact = [...storyProblems(after), ...coldGaps(after, out.cold_read)];
      const lost = await strangerRead(channel, after, title, postId).catch((e) => { log(`First-time listener unavailable (${e instanceof Error ? e.message : e})`); return [] as string[]; });
      const left = [...exact, ...lost];
      if (!best || left.length < best.left.length) best = { story: out.story, left, exact: exact.length };
      log(`Script editor: ${String(out.changes ?? '').slice(0, 300)}${left.length ? ` Still open: ${left.join(' ')}` : ''}`);
      if (!left.length) break;
      plan = out.story; found = left;
    }
  } catch (e) { log(`Script editor unavailable (${e instanceof Error ? e.message : e})`); }
  // the original was never read by a stranger: an edit wins unless it clearly has more wrong with it
  // (only what the code can count is compared: nobody listened to the original)
  if (best?.left.length) log(`Script editor: used the clearest version; still open after 3 rounds: ${best.left.join(' ')}`);
  return best && best.exact <= Math.max(2, start.length) ? best.story : raw;
}
