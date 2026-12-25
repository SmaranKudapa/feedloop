/**
 * Plans Moo News episodes: finds a true, harmless story that sounds impossible (any year) on the web, writes it as a skit (render/news/plan.ts),
 * then looks at a picture of every shot and fixes what is wrong before anything is rendered.
 * The facts come from the article; the jokes are ours. A story is never used twice.
 */
import { readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Idea } from '../agents/ideator.js';
import { config } from '../config.js';
import { db, type Channel, type Post, type Run } from '../db.js';
import { getFormat, NEWS_FAMILY } from '../formats/index.js';
import { instructionsFor } from '../instructions.js';
import { lessonsFor, lessonsText } from '../lessons.js';
import { isPlanLimit } from '../limits.js';
import { askJSON } from '../llm.js';
import { check, GAGS, MAX_TOON_SHOTS, NEEDS_THING, spoken, VOCAB, type NewsPlan } from '../render/news/plan.js';
import { preview } from '../render/news/render.js';
import type { SimSpec } from '../render/types.js';

export interface Story { title: string; url: string; source: string; date: string; facts: string[]; twist: string; why_funny: string; happened?: string; premise?: string; wow?: number; topic?: string; found?: string }
/** A story older than this is told with its year instead of the article's date. */
export const FRESH_DAYS = 45;
/** Below this (0-10: how hard it is to believe and how much you want to know what happened next) a story isn't kept. */
export const MIN_WOW = 8;
const FORMAT = 'moo_news';
const newsOf = (spec: any): NewsPlan | null => spec?.custom?.news ?? null;
const bare = (u: string) => String(u ?? '').toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/[?#].*$/, '').replace(/\/$/, '');
const days = (d: string) => (Date.now() - Date.parse(d)) / 86400_000;

/** Every story this channel already told or tried, and the jokes of its latest videos (newest first). */
async function history(channel: Channel, postId: string) {
  const { data } = await db.from('posts').select('title,spec,status,publications(views)').eq('channel_id', channel.id).neq('id', postId).not('spec->custom->news', 'is', null).order('created_at', { ascending: false }).limit(300);
  const rows = (data ?? []) as any[], plans = rows.map((r) => newsOf(r.spec)).filter((p): p is NewsPlan => !!p);
  plans.push(JSON.parse(readFileSync(EXAMPLE, 'utf8'))); // the example episode's story counts as told
  return {
    urls: new Set(plans.map((p) => bare(p.url ?? '')).filter(Boolean)), headlines: [...plans.slice(0, 250), plans.at(-1)!].map((p) => p.headline),
    recent: rows.slice(0, 8).map((r) => { const p = newsOf(r.spec)!, v = (r.publications ?? []).reduce((m: number, x: any) => m + (x.views ?? 0), 0); return `- "${r.title}" (${[...new Set(p.shots.map((s) => s.gag).filter(Boolean))].join(', ')})${r.status === 'published' ? ` ${v.toLocaleString()} views` : ''}; ending: ${p.shots.filter((s) => s.part === 'ending').map((s) => spoken(s.say)).filter(Boolean).join(' ')}`; }),
    lastGags: rows.slice(0, 2).flatMap((r) => newsOf(r.spec)!.shots.map((s) => s.gag)).filter((g): g is string => !!g),
  };
}

const storySchema = { type: 'object', required: ['stories'], properties: { stories: { type: 'array', items: { type: 'object', required: ['title', 'url', 'source', 'date', 'happened', 'premise', 'wow', 'topic', 'facts', 'twist', 'why_funny'], properties: {
  premise: { type: 'string', description: 'the story in one plain sentence, max 14 words, the way you would tell a friend' }, happened: { type: 'string', description: 'when it happened: year or month and year, "1964", "July 1518", or "this week"; no day' }, wow: { type: 'number', description: '0-10, be strict: 10 = nobody believes it without proof and everybody asks what happened next; 5 = a cute local story' }, topic: { type: 'string', description: 'crime gone wrong, sport, invention, money, food, town, animal, job, travel, record, mix-up...' },
  title: { type: 'string' }, url: { type: 'string', description: 'the article you opened and read' }, source: { type: 'string', description: 'the outlet, short: "UPI", "AP", "BBC"' }, date: { type: 'string', description: 'when the article came out, YYYY-MM-DD' },
  facts: { type: 'array', items: { type: 'string' }, description: '5-9 facts, each one stated in the article' }, twist: { type: 'string', description: 'the fact nobody would believe' }, why_funny: { type: 'string' },
} } } } };

/** Fresh stories for the channel, best first. Found ones are kept, so one web search feeds several videos. */
async function stories(channel: Channel, used: Awaited<ReturnType<typeof history>>, post: Post, run: Run): Promise<Story[]> {
  const key = `news:${channel.id}`, free = (l: Story[]) => l.filter((s) => s?.url && !used.urls.has(bare(s.url)) && Number(s.wow) >= MIN_WOW);
  const { data } = await db.from('worker_state').select('value').eq('key', key).maybeSingle(); const kept = free(((data as any)?.value?.stories ?? []) as Story[]);
  if (kept.length >= 3) return kept;
  if (config.llmProvider !== 'claude-code') throw new Error(`${channel.name} needs web search to find and check true stories, which only works through Claude Code (CLAUDE_CODE_OAUTH_TOKEN).`);
  const today = new Date().toISOString().slice(0, 10); await run.log('Looking for true stories that sound impossible');
  const out = await askJSON<{ stories: Story[] }>(
    `${instructionsFor('scout', channel)}\n\nToday is ${today}. Find 8 TRUE stories that sound impossible, for a comedy channel that tells them as skits and then reveals they are true. They can be from ANY time: this week, ten years ago, or centuries ago. Recent is not a plus. Interesting is.\n\nWHAT WE WANT: somebody did something absurd and it really happened, or something that can't be true is. A clear premise in one sentence that makes people say "no way", a chain of events that keeps getting worse or stranger, and an outcome nobody expects. The size we mean (any of these is fine too if it is unused and you can source it): a man mailed himself to Australia in a wooden box; the winner of an Olympic marathon rode part of it in a car; a bank robber thought lemon juice made his face invisible to cameras; a town elected a dog as mayor.\nTOO SMALL: an animal got stuck and was rescued, a big vegetable, a cute decoration, a mild record, a funny sign. Nice local news is not enough.\n\nHOW TO LOOK: think of candidates first, across very different topics (crime gone wrong, sport, inventions, money, food, jobs, travel, towns and their rules, animals: at most 2 of the 8 about animals), and search odd-news sections and history sites for more. Then OPEN a reliable page about each with WebFetch (a news outlet, a museum or archive, Britannica, Guinness World Records, Smithsonian; Wikipedia only together with one of its sources) and take the facts only from what you read. Old stories get exaggerated: use only what is documented, and leave out a story historians doubt or that turns out to be a legend.\n\nIt has to be SHOWABLE with a few blocky characters, animals and objects.\nNEVER: death, injury, illness, abuse, violent or sexual crime, missing people, disasters with victims, war, politics, elections with real politicians, religion, anything whose joke is on a victim, a child, or a private person's looks, health or money. No story that only works with a real person's name.\n\nALREADY USED (never again, also not from another outlet):\n${used.headlines.map((h) => `- ${h}`).join('\n') || '(none)'}\n${kept.map((s) => `- ${s.title}`).join('\n')}\n\nRank them by wow, honestly scored.`,
    storySchema, `You are the story desk of "${channel.name}". You have very high standards for what is worth telling. You never invent a story, a fact, a date or a link.`, 4000, { channelId: channel.id, postId: post.id, agent: 'ideator' }, { web: true });
  // many outlets put the date in the link: that one can't be wrong
  const dated = (s: Story) => { const m = /\/(20\d\d)\/(\d\d)\/(\d\d)\//.exec(s.url ?? ''); return m ? `${m[1]}-${m[2]}-${m[3]}` : s.date; };
  const fresh = free((out.stories ?? []).map((s) => ({ ...s, date: dated(s), found: today })).filter((s) => /^https?:\/\//.test(s.url ?? '') && (s.facts ?? []).length >= 3)), all = [...fresh, ...kept];
  await db.from('worker_state').upsert({ key, value: { stories: all }, updated_at: new Date().toISOString() });
  await run.log(`Found ${fresh.length} stories: ${fresh.map((s) => `"${s.title}" (${s.happened}, wow ${s.wow})`).join('; ')}`, 'info', { stories: fresh });
  return all;
}

const obj = { type: 'object' }, list = { type: 'array', items: obj };
const planSchema = (o: { fix?: boolean } = {}) => ({ type: 'object', required: [...(o.fix ? ['good'] : []), 'title', 'caption', 'hashtags', 'concept', 'why_viral', 'predicted_score', 'headline', 'fact', 'facts', 'cast', 'props', 'shots'], properties: {
  ...(o.fix ? { good: { type: 'string', description: 'what you changed after looking at the pictures, or "nothing"' } } : {}),
  title: { type: 'string', description: 'max 70 characters; the strange situation, never that it is true news' }, caption: { type: 'string', description: '1-2 lines, no hashtags' }, hashtags: { type: 'array', items: { type: 'string' } }, concept: { type: 'string' }, why_viral: { type: 'string' }, predicted_score: { type: 'number', description: '0-100, be calibrated' },
  headline: { type: 'string', description: 'on the newspaper, max 8 words, exactly true' }, fact: { type: 'string', description: 'on the newspaper, max 9 words, the most unbelievable true fact' },
  facts: { type: 'array', items: { type: 'string' }, description: '3-5 true, interesting things from the article that the narrator says out loud in this episode, each with the shot it is said in' },
  say_as: { type: 'array', items: { type: 'object', required: ['word', 'like'], properties: { word: { type: 'string' }, like: { type: 'string' } } }, description: 'only for words the voice could say wrong: names, places, or a spelling with two sounds. {word: "lead", like: "led"}; the screen keeps the real word' },
  cast: list, props: list, shots: { type: 'array', minItems: 7, maxItems: 18, items: { type: 'object', required: ['part'], properties: { part: { type: 'string', enum: ['story', 'reveal', 'explain', 'ending'] }, gag: { type: 'string', enum: GAGS }, say: { type: 'string' }, cut: { type: 'boolean' }, set: { type: 'string', enum: VOCAB.sets }, mood: { type: 'string', enum: VOCAB.moods }, shows: { type: 'array', items: { type: 'object', required: ['word', 'id'], properties: { word: { type: 'string' }, id: { type: 'string' } } } }, links: list, music: { type: 'string', enum: VOCAB.music }, wait: { type: 'number' }, hold: { type: 'number' }, dur: { type: 'number' }, card: { type: 'string' }, cam: obj, cast: list, props: list, acts: list, fx: list, sounds: list, witness: obj } } },
} });
type Draft = Record<string, any> & { title: string; caption: string; hashtags: string[]; concept: string; why_viral: string; predicted_score: number };

const EXAMPLE = join(dirname(fileURLToPath(import.meta.url)), 'samples/episode-calf-cave.json');
export const vocabulary = () => `HOW A PLAN IS WRITTEN
cast: [{id, kind (${VOCAB.kinds.join(', ')}), and for a person: shirt, pants, skin, hair (#rrggbb), style (${VOCAB.hair.join(', ')}), hat (${VOCAB.hats.join(', ')}), wear (${VOCAB.wear.join(', ')}), hold (${VOCAB.items.join(', ')}), glasses, beard, text (a word on the chest); for an animal: color, color2, hat}]. The channel's cow is always there as "moo": never describe it in this list, just use the id in a shot's cast.
props: [{id, kind, text?, color?}]. Kinds: ${VOCAB.props.join(', ')}. "text" is written on sign, arrow_sign, lights_text, screen, timer and box. Anything else: leave kind out and build it from simple shapes: parts [{shape: box|cyl|ball|cone|text, size [width, height, depth], at [x, y, z] of its centre (it stands on y = 0), rot [degrees x, y, z], color, text?, glow?}]. A person is 3.3 tall and 2 wide.
shots: one after the other. Each has:
- part: story, then exactly one reveal, then one explain (two at most; how it really went, shown as a scene), then ending. gag: the middle joke this shot belongs to.
- shows: [{word, id}] for every shot with a line except the reveal: each person, animal, thing, place or event the line names, and the id in this shot that shows it. [{word: "hole", id: "hole2"}, {word: "rescuer", id: "f1"}]. It is checked against the picture on that word.
- say: what the narrator says. *Star* the 1-2 words that matter. cut: true chops the end off the last word and jumps to the next shot; the whole word stays on screen with a dash for a second, so end the line on a short, clear word (safe, good, fine).
- set: ${VOCAB.sets.join(', ')}. mood: ${VOCAB.moods.join(', ')}. music: ${VOCAB.music.join(', ')}. All three carry over from the shot before. Music plays through the whole video by itself; "none" keeps it under the line and stops it dead when the line ends, so use it only on the shots whose pause or cut is the joke.
- cast / props: who and what is in this shot: {id, at [x, z], turn (degrees; 0 faces the viewer, 90 faces right, -90 left), face (${VOCAB.faces.join(', ')}), pose (${VOCAB.poses.join(', ')}), scale, puff (1 to 2: blown up like a balloon), y (height), roll, look (head turn in degrees), hidden, on (the id this pose works on)}. x runs from -7 (left) to 7 (right), z from -5 (far) to 3 (near); the action is around [0, 0]. Leave both out to keep everybody where the last shot left them. Keep people at least 2.2 apart; animals smaller than a cow 1.6.
- cam: {size: ${VOCAB.sizes.join(' | ')}, on: [ids it must show], from: ${VOCAB.from.join(' | ')}, move: ${VOCAB.moves.join(' | ')}, follow: true to go with someone who moves}. The picture is tall and narrow: at most 3 people side by side, within x -3 to 3.
- acts: [{who, do, at, dur?, to?}]. "at" is a word of this shot's line ("rope"), a word plus seconds ("rope+0.4"), "end", or seconds from the shot's start. do: go [x, z] (walks; style: ${VOCAB.gaits.join(', ')}; "end" is the way they face when they arrive), slide [x, z], fly [x, y, z], turn degrees, look degrees, face name, pose name, puff 1-2.4, grow factor, jump height, bounce height, spin degrees, tip degrees, shake, fall, launch (gone into the sky), drop (lands from above), sink depth, show, hide, nod, no (shakes the head), emote (a comic mark above the head, at most 4 in an episode, to: ${VOCAB.marks.join(' ')}), grab {on: prop id} (picks it up and carries it along), toss {on: prop id, to: [x, z]} (throws it).
  WORKING ON SOMETHING: the poses and gestures ${NEEDS_THING.join(', ')} always take on: the id of the thing, which stands within 2 of them (pull: up to 6 away; the engine draws the rope from their hands to it, also down into a hole). They turn to it by themselves. links: [{from: id, to: id}] on a shot ties a rope between any two things.
  Someone partly down a hole: put them at the hole with y -1 to -2. A room under a hole: set cave with the prop ceiling_hole; someone looking in from above has roll 180 and y about 7.
  Gestures (with their own length, blended with whatever the body is doing): ${VOCAB.gestures.join(', ')}. Animals do them with head and body.
  CARTOON PHYSICS (at most ${MAX_TOON_SHOTS} shots in an episode, each with why: the event on screen that causes it; brings its own sound): coyote (the ground is gone: they run on air, look down, look at the viewer, then drop, body first, head and hat after; to: depth, dur 1.6), zip [x, z] (legs spin on the spot, then gone in a blink), flatten (pancake, then springs back at the end of dur), boing (wobbles like a spring; on props it is free: to 0.3 for a small wobble), wild_take (jumps, eyes out on stalks, jaw to the chest, hat off), steam (out of the ears), stars (circling a dizzy head), soot (black from a bang, only the eyes left). Cartoon props: anvil, bomb, dynamite, trampoline.
  Anything else, invent it: {who, do: "move", keys: [{t: seconds, armL, armR: [forward, out, elbow bend, inward twist], legL, legR: [forward, out, knee bend], waist: [lean forward, twist, tilt], head: [down, turn, tilt], lift: height, body: [side, forward, pitch, spin, roll], face}, ...], to: times to repeat, stay: true to keep the last frame}. Angles are in degrees, all 0 is standing straight; a joint you leave out keeps doing what it was doing. Example, sawing: keys [{t:0, armR:[60,0,80,20], waist:[15,-15,0]}, {t:0.25, armR:[85,0,15,20], waist:[15,15,0]}, {t:0.5, armR:[60,0,80,20], waist:[15,-15,0]}], to: 4.
- Faces change the body too (scared hunches, angry leans in, sad slumps). A sound ends with its shot, so put a sound that matters on a word early enough to be heard.
- fx: [{kind: ${VOCAB.fx.join(', ')}, at, on: id or pos: [x, y, z], size}]. sounds: [{s, at, v}]: ${VOCAB.sounds.join(', ')}.
- wait: silence before the line. hold: silence after it (0.22 normally; 0.5 to 0.9 for a joke, at most twice in an episode; up to 1.3 on the last line). dur: length of a shot with no line (it counts as one of the two pauses; at most 2.8). card: big words on black ("four hours later").
- witness: the cow stands in the background of every shot by itself; {leaves: at} makes it walk off, {show: false} hides it.`;

const toIdea = (d: Draft, plan: NewsPlan): { idea: Idea; spec: SimSpec } => {
  const title = String(d.title || plan.headline).slice(0, 90), n = Number(d.predicted_score), spec: SimSpec = {
    template: FORMAT, seed: 1, durationSec: 40, hook: spoken(plan.shots[0]?.say).slice(0, 70) || title, competitors: [], custom: { news: plan }, palette: { bg: '#000000', fg: '#ffffff', accent: '#ffe14a' }, twist: { kind: 'none', atSec: 10, banner: '' }, params: {}, endCard: '', sound: { scale: 'pentatonic', root: 62 } };
  return { idea: { title, concept: String(d.concept ?? ''), why_viral: String(d.why_viral ?? ''), predicted_score: Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 50, caption: `${String(d.caption ?? '').trim()}\nSource: ${plan.source}`, hashtags: Array.isArray(d.hashtags) ? d.hashtags.slice(0, 6).map(String) : [], spec }, spec };
};

/** The next episode. `redo` = the reviewer turned the last try down: same story, the plan fixed. */
export async function planNews(channel: Channel, post: Post, run: Run, redo?: { idea: Idea; spec: SimSpec; problems: string }): Promise<{ idea: Idea; spec: SimSpec }> {
  const used = await history(channel, post.id), before = redo && newsOf(redo.spec), lessons = await lessonsFor(channel, FORMAT);
  const brief = post.origin === 'user' ? post.prompt : null;
  const pool = before ? [] : brief ? [] : await stories(channel, used, post, run);
  if (!before && !brief && !pool.length) throw new Error('No fresh harmless news story was found today; trying again on the next run.');
  const rules = `${instructionsFor('ideator', channel, { format: getFormat(FORMAT), family: NEWS_FAMILY })}\n\nLEARNED - LESSONS FROM REVIEWING PAST VIDEOS:\n${lessonsText(lessons)}\n\n${vocabulary()}\n\nAN EPISODE THE OWNER LIKES (copy its craft, never its jokes, characters or story):\n${JSON.stringify(JSON.parse(readFileSync(EXAMPLE, 'utf8')))}`;
  // what the channel learned from its results, and what the owner pinned (the scout's paid trend search is not used here)
  const play = (channel.style as any)?.strategy?.playbook, { data: pins } = await db.from('refs').select('title,url,notes').eq('channel_id', channel.id).eq('active', true).or('source.eq.user,pinned.eq.true').limit(10);
  const learned = `${play ? `LEARNED - STRATEGIST PLAYBOOK (from this channel's own results; follow it unless the rules above say otherwise):\n- Do: ${(play.do ?? []).join(' | ')}\n- Avoid: ${(play.dont ?? []).join(' | ')}\n- Why winners won: ${(play.insights ?? []).join(' | ')}\n\n` : ''}${pins?.length ? `REFERENCES THE OWNER ADDED (learn from these):\n${pins.map((r: any) => `- ${r.title ?? r.url}${r.notes ? ` | owner's note: ${r.notes}` : ''}`).join('\n')}\n\n` : ''}`;
  const past = `${learned}OUR LATEST EPISODES (use other jokes and another kind of ending${used.lastGags.length ? `; the last two used ${[...new Set(used.lastGags)].join(', ')}, so pick different middle jokes unless one is perfect here` : ''}):\n${used.recent.join('\n') || '(none yet)'}`;
  const system = `You are the head writer and director of "${channel.name}" (niche: ${channel.niche}). You write tight, deadpan, visual comedy that anyone follows on the first listen.`, meta = { channelId: channel.id, postId: post.id, agent: 'ideator' as const };
  let source: Pick<Story, 'url' | 'source' | 'date' | 'happened'> | null = null, d: Draft;
  if (before) {
    const { cast, ...rest } = before; d = await askJSON<Draft>(`${rules}\n\nTHIS EPISODE WAS RENDERED AND TURNED DOWN.\nTITLE: ${redo!.idea.title}\nCAPTION: ${redo!.idea.caption.replace(/\nSource:.*$/s, '')}\nPLAN:\n${JSON.stringify({ ...rest, cast: cast.filter((c) => c.id !== 'moo') })}\n\nPROBLEMS: ${redo!.problems}\n\nReturn the whole plan with every problem fixed. Keep the story, its true facts and the jokes that work.`, planSchema(), system, 14000, meta, { model: config.storyModel });
  } else if (brief) {
    // the owner's own idea: it still has to be real, so the facts are looked up first
    const f = await askJSON<{ stories: Story[] }>(`The owner of a comedy channel that tells true stories wants this episode: """${brief}"""\nFind a reliable report of it, from any year (open the page with WebFetch) and return it as the only story. If no real report exists, return none.`, storySchema, 'You check facts. You never invent a story, a date or a link.', 3000, meta, { web: true });
    if (!f.stories?.length) throw new Error('No reliable report was found for that idea, and every episode has to be true.'); pool.push(f.stories[0]);
    source = pool[0]; d = await askJSON<Draft>(`${rules}\n\n${past}\n\nTHE OWNER'S BRIEF (follow it faithfully): """${brief}"""\n\nTHE REAL STORY:\n${JSON.stringify(pool[0], null, 1)}\n\nWrite the episode.`, planSchema(), system, 14000, meta, { model: config.storyModel });
  } else {
    const s = planSchema() as any; s.required = ['story', ...s.required]; s.properties = { story: { type: 'number', description: 'number of the story you picked' }, ...s.properties };
    d = await askJSON<Draft>(`${rules}\n\n${past}\n\nSTORIES (true, checked):\n${pool.slice(0, 8).map((x, i) => `${i + 1}. ${x.premise ?? x.title} (happened: ${x.happened ?? x.date}; ${x.topic ?? ''}; source ${x.source})\n   Facts: ${x.facts.join(' | ')}\n   Hard to believe: ${x.twist}`).join('\n')}\n\nPick the one people would retell to a friend tonight, that is as different as possible from our latest episodes, and write the episode. The story part may exaggerate with obvious nonsense; the newspaper, the reveal line and the explain shot say only what the facts say. After watching, a viewer must be able to retell what really happened, where, and why it is remarkable.`, s, system, 14000, meta, { model: config.storyModel });
    source = pool[Math.min(pool.length, Math.max(1, Math.round(Number(d.story) || 1))) - 1]; await run.log(`Story: "${(source as Story).title}" (${source.source})`, 'info', { story: source });
  }
  const old = !!source && (!(days(source.date) <= FRESH_DAYS) || /\b1\d{3}\b|\b20[01]\d\b/.test(source.happened ?? '')), when = source ? new Date(`${source.date}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).replace(',', '') : '';
  const sign = <X extends object>(x: X) => ({ ...x, source: source ? (old ? source.source : `${source.source}, ${when}`) : before!.source, when: source ? (old ? (/\d/.test(source.happened ?? '') ? source.happened : String(source.date ?? '').slice(0, 4)) : undefined) : before!.when, url: source ? source.url : before!.url });
  let { plan, problems } = check(sign(d));
  // look at it before rendering: one picture per shot, what the stage measured, and one chance to fix it
  const dir = join(config.workDir, `news-${post.id}`);
  try { for (let round = 0; round < 2; round++) {
    const p = await preview(plan, join(dir, String(round))), all = [...problems, ...p.notes, ...(p.duration > 42 ? [`it runs about ${Math.round(p.duration)} seconds; aim for 28 to 38`] : [])];
    if (round && !all.length) break; // the second look is only for what the first one didn't solve
    const better = await askJSON<Draft>(`${rules}\n\nYOUR PLAN, DRAWN: the images show its shots in order, left to right, top to bottom (two pictures for a shot where several things happen).\nTITLE: ${d.title}\nCAPTION: ${d.caption}\nPLAN:\n${JSON.stringify({ ...plan, cast: plan.cast.filter((c) => c.id !== 'moo') })}\n\n${all.length ? `MEASURED PROBLEMS (fix all of them):\n- ${all.join('\n- ')}\n\n` : ''}Look at every picture as a viewer with the sound on. Read each line and point at what it names: if it isn't there, or isn't doing what the line says, fix that first. Then fix: a shot whose joke or event can't be seen or understood; someone pulling, holding or working on nothing; a cartoon move that nothing caused; a silence that isn't one of the two best jokes; people or things inside each other, floating, cut off or hidden; an empty or confusing picture; someone standing stiff with the same face through a shot where something happens to them; a joke that doesn't follow from what just happened; a line that needs a second listen; a joke that has nothing to do with this story (cut it); a true, interesting fact that a viewer would want and nobody says. Leave alone what works. Return the whole plan.`, planSchema({ fix: true }), system, 14000, meta, { images: p.sheets, model: config.storyModel });
    const next = check(sign(better)); if (next.plan.shots.length >= 6 && next.problems.length <= problems.length) { plan = next.plan; problems = next.problems; d = better; await run.log(`After looking at the drawn plan${round ? ' again' : ''}: ${String((better as any).good ?? 'done').slice(0, 300)}`); }
  } } catch (e) { if (isPlanLimit(e)) throw e; await run.log(`Couldn't check the drawn plan: ${e instanceof Error ? e.message : e}`, 'warn'); } finally { rmSync(dir, { recursive: true, force: true }); }
  const fatal = problems.filter((x) => /no reveal|nothing happens after|says nothing after/.test(x)); if (fatal.length) throw new Error(`The episode plan is unfinished: ${fatal.join('; ')}`);
  if (problems.length) await run.log(`Still open: ${problems.join('; ')}`, 'warn');
  return toIdea(d, plan);
}
