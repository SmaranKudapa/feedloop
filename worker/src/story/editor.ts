import { config } from '../config.js';
import type { Channel } from '../db.js';
import { askJSON } from '../llm.js';
import { STORY_CRAFT } from '../families.js';
import { instructionsFor } from '../instructions.js';
import type { CharDesign } from './characters.js';
import { sanitizeStory, storySchema, storyVocabulary, type Beat, type Story } from './script.js';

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

/** What is wrong with a plan, in words the editor can act on. Exact, no AI. */
export function storyProblems(story: Story): string[] {
  const out: string[] = [], bs = story.beats, words = bs.filter((b) => b.lang !== 'hi').reduce((n, b) => n + b.say.split(/\s+/).length, 0);
  if (words > 135) out.push(`The narration is ${words} words. Cut it to 95-125: lose side facts, not the story.`);
  if (words < 70) out.push(`The narration is only ${words} words: there is no room for a story in it.`);
  if (bs[0] && !moves(bs[0])) out.push('Beat 1 is a still picture: nothing moves in it. Open on the title\'s image while it is happening.');
  if (bs.length > 5 && new Set(bs.map((b) => b.mood)).size < 2) out.push('Every beat has the same mood: turn the light at the worst moment and at the climax.');
  bs.forEach((b, i) => {
    for (const r of SHOWS) if (r.says.test(b.say) && !r.ok(b)) out.push(`Beat ${i + 1} says "${b.say.match(r.says)![0]}" but the picture doesn't show ${r.what}.`);
    if (b.say.split(/\s+/).length > 26) out.push(`Beat ${i + 1} is ${b.say.split(/\s+/).length} words long: one picture is held too long. Split it.`);
    if (i > 1 && [b, bs[i - 1], bs[i - 2]].every((x) => !moves(x))) out.push(`Beats ${i - 1}-${i + 1} are three pictures in a row where nobody does anything.`);
  });
  // the thing the title promises (danced, lifted...) has to happen on screen somewhere
  for (const r of SHOWS) if (r.says.test(story.title) && !bs.some(r.ok)) out.push(`The title promises ${r.what} and no beat shows it.`);
  return out;
}

/** Rewrites the plan's story once. Returns the story to use (the original when the edit isn't clearly usable). */
export async function editStory(channel: Channel, raw: any, title: string, roster: CharDesign[], format: any, postId: string | null, log: (m: string) => unknown = () => {}): Promise<any> {
  const before = sanitizeStory(raw, roster), found = storyProblems(before);
  try {
    const out = await askJSON<{ story: any; changes: string }>(
      `${instructionsFor('ideator', channel, { format, family: 'story' })}\n\n${storyVocabulary()}\n\nCHARACTER KEYS you may use: ${roster.map((c) => c.key).join(', ')}\n\nVIDEO TITLE: ${title}\nTHE PLAN:\n${JSON.stringify(raw)}\n\nPROBLEMS FOUND BY THE CHECKER:\n${found.map((f) => `- ${f}`).join('\n') || '- none'}\n\nYou are the script editor and the animation director. Read the narration aloud as someone who has never heard this story. Then return the whole story again, rewritten so that it follows HOW A STORY IS TOLD, every problem above is gone, and every beat's picture shows exactly what its words say. ${STORY_CRAFT}\nKeep the events, the source, the characters and the title's promise. Keep any beat with lang "hi" word for word. Act words ("on") must appear in the beat's own "say". In "changes" say in one sentence what you changed.`,
      { type: 'object', required: ['story', 'changes'], properties: { story: storySchema(), changes: { type: 'string' } } },
      'You edit scripts for one-minute animated stories. You cut what does not matter, make cause lead to effect, and never leave words without a picture.', 16000,
      { channelId: channel.id, postId, agent: 'ideator' }, { model: config.storyModel });
    const after = sanitizeStory(out?.story, roster), left = storyProblems(after);
    const verses = (s: Story) => s.beats.filter((b) => b.lang === 'hi').map((b) => b.say).join('|');
    if (after.beats.length < 5 || verses(after) !== verses(before) || left.length > found.length) { log('Script editor: kept the original script (the edit was not better)'); return raw; }
    log(`Script editor: ${String(out.changes ?? '').slice(0, 300)}${left.length ? ` Still open: ${left.join(' ')}` : ''}`);
    return out.story;
  } catch (e) { log(`Script editor unavailable, using the original script (${e instanceof Error ? e.message : e})`); return raw; }
}
