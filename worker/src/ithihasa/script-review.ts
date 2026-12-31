/**
 * The only reviewer of an Ithihasa film (Smaran, Dec 30 2026): it reads the SCRIPT, before anything is drawn. Nobody turns a finished film down.
 * Four readers who did not write it, at the same time: a scholar (is it true to the texts), the keeper of the series (does it continue what was told, with the
 * same people), an editor with a checklist (is everything in it), and somebody who never heard the story (do they follow, laugh, stay).
 * After two full readings only the points that are still open are looked at again (mended): fresh eyes find something new in any script, forever.
 */
import { config } from '../config.js';
import { askJSON } from '../llm.js';
import { continuity, continuityNotes, type MapPart, type Past, type StoryMap } from './series.js';
import type { IthihasaSource } from './plan.js';
export interface ScriptToRead {
  title: string; episode: boolean; script: string; lesson: string; comedy: string; spectacle: string[]; ends_on: string; hero: string; wants: string; stakes: string; sources: IthihasaSource[];
  /** the research it was written from: facts, details */ story?: string; series: string; map: StoryMap | null; part: MapPart | null; past: Past[]; films: Past[]; meta: { channelId: string; postId: string; agent: 'ideator' };
}
/** must: it is not filmed before these are mended. could: worth mending while there is time. */
export interface ScriptReview { must: string[]; could: string[]; summary: string; detail: object }
const obj = (properties: Record<string, any>) => ({ type: 'object', required: Object.keys(properties), properties }), list = (items: object, description = '') => ({ type: 'array', items, description }), s = { type: 'string' }, b = { type: 'boolean' };

export async function reviewScript(o: ScriptToRead): Promise<ScriptReview> {
  const opus = { model: config.storyModel }, what = o.episode ? 'episode' : 'Short';
  const [truth, holds, whole, viewer] = await Promise.all([
    askJSON<{ wrong: { what: string; truth: string; url: string; serious: boolean }[] }>(`Check this script against the source texts. Open the pages (the ones listed and others) with WebFetch and read the passages.\n\nSCRIPT:\n${o.script}\nLESSON: ${o.lesson}\nSOURCES GIVEN:\n${o.sources.map((x) => `- ${x.claim} [${x.where}; ${x.status}; ${x.url}]`).join('\n')}\n\nList everything that contradicts the text, is invented but told as fact, puts words in the text's mouth (characters speak here: a short line that says what the text has them say or clearly mean is fine; an invented oath, teaching, curse, insult or feeling is not), happens in the wrong order, or is a later telling without saying so. Pictures may dramatise (light, scale, camera, a small gag by an onlooker): that is staging, not an error. serious = it changes what happens in the text, who does it, or what it means, and a devotee or a scholar would be right to complain. How somebody acts it (a look, a gesture, lips, a pause, where they stand), light, weather and what is left out for length are never serious.`,
      obj({ wrong: list(obj({ what: s, truth: s, url: s, serious: b })) }), 'You are a scholar of the epics. You check, you never guess, and you say when a text is silent.', 5000, o.meta, { ...opus, web: true }),
    o.series || o.films.length ? continuity({ series: o.series, script: o.script, map: o.map, part: o.part, past: o.past, films: o.films, meta: o.meta, model: config.storyModel }) : Promise.resolve({ missing: [], breaks: [] }),
    askJSON<{ missing: { what: string; add: string; needed: boolean }[] }>(`This script of a ${what} is about to be filmed. Filming takes hours and is done once, so whatever is not in the script will be missing for good. Go through it with this list:
- who the hero is, what they want ("${o.wants}") and what is lost if they fail ("${o.stakes}"), clear early and shown, not only planned;
- the way in: right after the opening the narrator leads into the story ("Let's start from the beginning", in words of its own), every jump in time or place is said out loud, and the sentences are joined (so, but, then, because, meanwhile);\n- how the trouble starts, how it turns, how it ends: no step a viewer needs is skipped, every cause is seen before its effect;
- the funny moment ("${o.comedy}"): its setup and its turn are both in the shots;
- the moments of spectacle (${o.spectacle.map((x) => `"${x}"`).join(', ')}): each has a shot with room;
- the lesson ("${o.lesson}"): it grows out of what happens and is really said or seen, once;
- the ending ("${o.ends_on}") is the last shot;
- everything promised in the title or the first shot is kept;
- whoever speaks or is spoken to is in the picture at that moment or was shown just before; whoever leaves or arrives is seen doing it;
- every thing somebody uses is there before they use it, and is in one place at a time: in whose hand, on which side, whole or broken, from shot to shot;
- one new person at a time: a name card only for somebody the words name or whose part is plain from the picture, and a vision or memory shows only the people the words speak of;
- what falls, flies or runs across a cut goes on from where it was, over the same ground and under the same sky;
- the place, the time of day, the clothes and who stands where follow from one shot to the next, unless the script says it changes;
- everything a character says sounds like a living person who says it for the first time, in that second, to that listener: no stiff full sentences, no explaining of what both know, no two people who talk alike, no row of lines of the same length. A stiff line is needed = true: give the line as this person would really say it;
- what is said and what is shown at the same moment agree, with the same numbers and names.

THE ${what.toUpperCase()}: "${o.title}"\nHero: ${o.hero}\n${o.script}${o.story ? `\n\nWHAT IT WAS WRITTEN FROM (only to see whether something essential was left out; not everything has to be in it):\n${o.story.slice(0, 24000)}` : ''}\n\nmissing: what is not there or does not fit together, and exactly what to add or change, where (shot name). needed = without it the film would be confusing, untrue to its own title, or visibly wrong. Say nothing about taste.`,
      obj({ missing: list(obj({ what: s, add: s, needed: b })) }), 'You are the script editor of an animation studio. You catch in the script what others only notice in the finished film.', 5000, o.meta, opus),
    askJSON<{ retell: string; lost: string[]; laughed: boolean; bored: string[]; same: string[]; stay: boolean; stay_why: string; next: boolean }>(`You know nothing about Hinduism and met this ${what} by accident. You watch it once; the pictures are described with the spoken words, and a name in capitals says who speaks (otherwise it is the narrator).\n\n${o.script}\n\nRetell it in ${o.episode ? 'four' : 'two'} plain sentences. lost: every place where you did not know at once where or when we are, who somebody is, why they do this now, or how we got here from the sentence before (a jump back in time nobody announced, a name from nowhere, two short sentences with nothing between them); say which line, and what one small addition would have carried you over. Empty if you followed every step. Did you laugh? Where did you want to leave (empty if nowhere)? Which two moments felt like the same thing twice? stay: after the first ${o.episode ? '20' : '3'} seconds, with your thumb on the next video, do you honestly keep watching (stay_why: what holds you, or what is missing)? next: at the end, do you want the next one?`,
      obj({ retell: s, lost: list(s), laughed: b, bored: list(s), same: list(s), stay: b, stay_why: s, next: b }), 'You are an honest, easily bored viewer.', 2500, o.meta),
  ]);
  const k = continuityNotes(holds), wrong = truth.wrong.filter((x) => x.serious), gaps = whole.missing.filter((x) => x.needed), say = (x: (typeof truth.wrong)[number]) => `${x.what}. The text: ${x.truth} (${x.url})`;
  const must = [...wrong.map((x) => `WRONG: ${say(x)}`), ...k.serious, ...gaps.map((x) => `missing: ${x.what} Do this: ${x.add}`), ...viewer.lost.map((x) => `a first-time viewer got lost here: ${x}`), ...(viewer.stay ? [] : [`they would leave in the first seconds: ${viewer.stay_why}. The opening needs a stronger moment, already going on`])];
  const could = [...truth.wrong.filter((x) => !x.serious).map((x) => `loose: ${say(x)}`), ...k.minor, ...whole.missing.filter((x) => !x.needed).map((x) => `${x.what} (${x.add})`), ...(viewer.laughed ? [] : ['a first-time viewer did not laugh: the funny moment needs a clearer setup and a stronger turn']), ...viewer.bored.map((x) => `they wanted to leave here: ${x}`), ...viewer.same.map((x) => `felt the same twice: ${x}`), ...(o.episode && !viewer.next && /^(cliffhanger|hook)/i.test(o.part?.ends || 'hook') ? ['at the end they do not want the next episode: the last picture must open something they need to know'] : [])];
  const n = (x: unknown[], t: string, fine: string) => (x.length ? `${x.length} ${t}` : fine);
  return { must, could, summary: `Accuracy: ${n(wrong, 'wrong', 'true to the texts')}. Continuity: ${n(k.serious, 'to mend', 'holds')}. Complete: ${n(gaps, 'missing', 'everything is in it')}. A first-time viewer: ${viewer.retell}`.slice(0, 600), detail: { truth: truth.wrong, continuity: holds, missing: whole.missing, viewer } };
}

/** Later rounds: were the points mended, and did mending them break something? No new hunt. */
export async function mended(o: ScriptToRead, points: string[]): Promise<ScriptReview> {
  const r = await askJSON<{ open: { point: string; why: string }[]; broken: string[] }>(`You read this script before and asked for the changes below. Here is the new version.\n\n${o.script}\n\nSOURCES: ${o.sources.map((x) => `${x.claim} [${x.where}; ${x.status}; ${x.url}]`).join(' | ')}\n\nWHAT YOU ASKED FOR:\n${points.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\nopen: only points from this list that are clearly not mended (say what is still wrong, exactly). A point mended in another way than you proposed is mended; so is one where the claim is simply gone. broken: only something the changes themselves broke (a line that now makes no sense, a thing that is suddenly somewhere else, a new claim that is false). You may not raise anything else, however tempting: it had its time.`,
    obj({ open: list(obj({ point: s, why: s })), broken: list(s) }), 'You are a fair script editor who wants this film to be made.', 2500, o.meta, { model: config.storyModel, web: true });
  const must = [...r.open.map((x) => `still open: ${x.point} (${x.why})`), ...r.broken.map((x) => `broken by the last change: ${x}`)];
  return { must, could: [], summary: must.length ? `${must.length} of the reviewer's points are still open.` : 'Every point the reviewer raised is mended.', detail: r };
}
