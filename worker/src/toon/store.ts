/**
 * Plans an episode of comic TV (family 'toon'): write many bits, let a comedian who is hard to please keep the three that are really funny, write the script,
 * then stage the shots a few at a time and LOOK at every one, and at last watch the whole as a stranger would.
 *
 * Every finished step is saved (worker_state "toon:post:<id>"), so a run that runs out of time goes on in the next one.
 */
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { Idea } from '../agents/ideator.js';
import { config } from '../config.js';
import { db, type Channel, type Post, type Run } from '../db.js';
import { getFormat, TOON_FAMILY } from '../formats/index.js';
import { instructionsFor } from '../instructions.js';
import { FilmPause } from '../katha/store.js';
import { lessonsFor, lessonsText } from '../lessons.js';
import { askJSON } from '../llm.js';
import { look } from '../render/toon/engine.js';
import { LOOKS, problems, seconds, SKIES, tidy, TOON, type Episode, type ToonShot } from '../render/toon/film.js';
import type { SimSpec } from '../render/types.js';
import { COMEDY, DIRECTING, reference, tools } from './craft.js';

/** A channel number is used once, ever (owner, Dec 29 2026). The numbers each episode took are kept for good, also when its video is thrown away. */
async function freshNumbers(channelId: string, postId: string, s: Script): Promise<void> {
  const k = `toon:numbers:${channelId}`, taken = (await read<Record<string, string>>(k)) ?? {}, mine = new Set<number>(), swap = new Map<number, number>();
  for (const c of s.channels) {
    const was = Math.round(Number(c.no)), free = (n: number) => Number.isFinite(n) && n >= 1 && n <= 9999 && !mine.has(n) && (!taken[n] || taken[n] === postId); let no = was;
    if (!free(no)) { const max = Object.keys(taken).length > 600 ? 9999 : 999; do no = 1 + Math.floor(Math.random() * max); while (!free(no) || s.channels.some((x) => Number(x.no) === no)); }
    mine.add(no); if (no !== was) { if (!swap.has(was)) swap.set(was, no); } c.no = no;
  }
  for (const x of s.shots) x.ch = swap.get(Number(x.ch)) ?? x.ch;
  const spoken = (t: string) => t.replace(/\b(channel\s+)(\d+)\b/gi, (m, a, n) => (swap.has(Number(n)) ? `${a}${swap.get(Number(n))}` : m)); for (const l of s.lines) { l.text = spoken(l.text); if (l.say) l.say = spoken(l.say); }
  for (const n of mine) taken[n] = postId; await write(k, taken);
}
const FORMAT = 'toon_tv', SLICE_MIN = 35, BATCH = 4;
interface Bit { sort?: string; truth: string; show: string; channel_name: string; look: string; beats: string[]; topper: string; first_second: string; why: string }
interface Pick3 { bits: Bit[]; callback: string; last_laugh: string; order_reason: string; title: string }
type Script = Omit<Episode, 'shots'> & { shots: Omit<ToonShot, 'code'>[]; video_title: string; caption: string; hashtags: string[]; concept: string; why_viral: string; predicted_score: number };
interface State { bits?: Bit[]; pick?: Pick3; script?: Script; punched?: boolean; code?: Record<string, string>; helpers?: string; seen?: string[]; watched?: number; at?: string }

const key = (post: Post) => `toon:post:${post.id}`;
/** A finished plan is kept until its video passed or was dropped, so an episode is never written twice because its drawing took several runs. */
const readyKey = (postId: string) => `toon:ready:${postId}`;
export const keepPlan = (postId: string, idea: Omit<Idea, 'spec'>, ep: Episode, edited = false) => write(readyKey(postId), { idea: { ...idea, spec: undefined }, ep, ...(edited ? { edited } : {}) });
export const dropPlan = async (postId: string) => { await db.from('worker_state').delete().eq('key', readyKey(postId)); };
const editKey = (postId: string) => `toon:edit:${postId}`;
/** The video as it was stays one tap away ("Use this one" in the queue). */
async function keepVersion(post: Post) {
  const { count } = await db.from('post_iterations').select('id', { count: 'exact', head: true }).eq('post_id', post.id);
  await db.from('post_iterations').insert({ post_id: post.id, attempt: (count ?? 0) + 1, video_url: post.video_url, thumbnail_url: (post as any).thumbnail_url, spec: post.spec, score: (post as any).review?.score ?? null, issues: [] });
}
const read = async <T,>(k: string): Promise<T | null> => ((await db.from('worker_state').select('value').eq('key', k).maybeSingle()).data as any)?.value ?? null;
const write = async (k: string, value: unknown) => { const { error } = await db.from('worker_state').upsert({ key: k, value, updated_at: new Date().toISOString() }); if (error) throw new Error(`Couldn't save the episode's progress: ${error.message}`); };

const str = { type: 'string' }, strs = { type: 'array', items: str }, num = { type: 'number' };
const bit = { type: 'object', required: ['sort', 'truth', 'show', 'channel_name', 'look', 'beats', 'topper', 'first_second', 'why'], properties: { sort: { type: 'string', enum: ['pure absurdity', 'irony'], description: 'pure absurdity: a thing or a body does what it never could, no message; irony: a true thing about life today lies under it. Be honest' }, truth: { ...str, description: 'the wrong rule of this world in one plain sentence; then, for irony, the true thing about life today under it' }, show: { ...str, description: 'the kind of television it is told as' }, channel_name: { ...str, description: 'the kind of show in plain words, max 22 letters (Wildlife Documentary, Breaking News, Game Show, Cooking Show); not a funny title' }, look: { type: 'string', enum: LOOKS }, beats: { ...strs, description: '3 to 5 beats, with the exact lines and what we see' }, topper: { ...str, description: 'the last, biggest laugh, best without words' }, first_second: { ...str, description: 'the picture it opens on, 1.5 seconds long: who is there, where, and what is about to happen; then the first big act' }, why: { ...str, description: 'why somebody laughs out loud, honestly' } } };
const bitsSchema = { type: 'object', required: ['bits'], properties: { bits: { type: 'array', items: bit } } };
const pickSchema = { type: 'object', required: ['bits', 'callback', 'last_laugh', 'order_reason', 'title'], properties: { bits: { type: 'array', items: bit, description: 'the three, sharpened, in order' }, callback: { ...str, description: 'how the channels are one universe (only when it is a real joke, about one episode in three), a small thing that comes back, or "none"' }, last_laugh: { ...str, description: 'the very last thing we see before the television comes back: the biggest laugh' }, order_reason: str, title: str } };
const shotPlan = { type: 'object', required: ['id', 'ch', 'say', 'pre', 'gap', 'post', 'min', 'see'], properties: { id: { ...str, description: 'one word' }, ch: { ...num, description: 'channel number' }, say: { ...strs, description: 'ids of the lines said in it, in order; empty for none' }, pre: num, gap: num, post: num, min: num, whip: { type: 'array', items: num }, sky: { type: 'string', enum: SKIES }, air: { type: 'string', enum: ['day', 'dusk', 'night'] }, see: { ...str, description: 'what happens, who does what, how big it is in the picture, what the camera does, drawn words and sounds and when' } } };
const scriptSchema = { type: 'object', required: ['title', 'channels', 'cast', 'lines', 'shots', 'video_title', 'caption', 'hashtags', 'concept', 'why_viral', 'predicted_score'], properties: {
  title: str, channels: { type: 'array', items: { type: 'object', required: ['no', 'name', 'look', 'sky'], properties: { no: num, name: { ...str, description: 'the kind of show in plain words, max 22 letters' }, look: { type: 'string', enum: LOOKS }, sky: { type: 'string', enum: SKIES } } } }, cast: { type: 'object', description: 'key: description of the voice', additionalProperties: str },
  lines: { type: 'array', items: { type: 'object', required: ['id', 'who', 'text', 'tone'], properties: { id: str, who: str, text: str, tone: str, say: str, speed: num } } }, shots: { type: 'array', items: shotPlan },
  video_title: { ...str, description: 'max 60 characters, exactly as the channel\'s instructions say. When they say nothing: a funny summary of the most absurd channel in it, told as a plain fact; it never gives the last laugh away' }, caption: { ...str, description: 'one or two short sentences, no hashtags, exactly as the channel\'s instructions say. When they say nothing: the same absurd channel summed up in a funny way, not the title again' }, hashtags: strs, concept: str, why_viral: str, predicted_score: { ...num, description: '0 to 100, calibrated' } } };
const codeSchema = (fix = false) => ({ type: 'object', required: ['shots', ...(fix ? ['saw'] : [])], properties: { ...(fix ? { saw: { ...str, description: 'what was wrong in the pictures and what you changed, short' } } : {}), shots: { type: 'array', items: { type: 'object', required: ['id', 'code'], properties: { id: str, code: { ...str, description: 'the body of shot(s), Python, 4 spaces, not indented at the top' }, ...(fix ? { pre: { ...num, description: 'only to change it: seconds before the first line' }, post: { ...num, description: 'only to change it: seconds after the last line' } } : {}) } } }, helpers: { ...str, description: 'only when new or changed: ALL shared Python (costumes as dicts, sets, props as functions) used by several shots, whole' } } });

/** The owner wants a completely absurd channel in every episode (Dec 30 2026). */
const hasAbsurd = (p: Pick3) => p.bits.some((b) => b.sort === 'pure absurdity');
const EYES = `Look at every strip the way the owner does (each is one shot from start to end):
- Is the funny thing the first thing the eye finds, big and in the middle? Would you get it on a phone with the sound off?
- Faces: can you read the feeling? Is somebody cut off by the edge, hidden behind letters, furniture or another person?
- Is somebody inside a couch, a wall or the floor, floating above a seat, holding something that isn't in the hand, bending an arm the wrong way?
- White on white, dark on dark, an empty corner, a set that ends in the picture (a wall that stops, nothing behind a door).
- Does each strip change from left to right? Is the camera going somewhere?
- Is it as rich as the reference episode?`;
const clean = (c: unknown) => String(c ?? '').replace(/^```\w*\n?|```\s*$/g, '').replace(/\t/g, '    ').replace(/\s+$/, '');

function assemble(st: State): Episode {
  const s = st.script!; return tidy({ title: s.title, channels: s.channels, cast: s.cast, lines: s.lines, helpers: st.helpers ?? '', shots: s.shots.map((x) => ({ ...x, code: st.code?.[x.id] ?? "floor('dark')\nlights('show')" })) });
}
async function see(ep: Episode, dir: string, ids: string[], per?: number) {
  try { return await look(ep, dir, { shots: ids, per }); } catch (e) { return { sheets: [], shots: [], notes: [`nothing could be drawn: ${e instanceof Error ? e.message : e}`] }; } finally { rmSync(dir, { recursive: true, force: true }); }
}
const broken = (n: string) => /does not run|nothing could|was not written/.test(n);

export async function planToon(channel: Channel, post: Post, run: Run, redo?: { idea: Idea; spec: SimSpec; problems: string; owner?: boolean }): Promise<{ idea: Idea; spec: SimSpec }> {
  const meta = { channelId: channel.id, postId: post.id, agent: 'ideator' as const }, t0 = Date.now(), dir = join(config.workDir, `toon-${post.id}`), o = { model: config.storyModel };
  const rules = `${instructionsFor('ideator', channel, { format: getFormat(FORMAT), family: TOON_FAMILY })}\n\nLEARNED - LESSONS FROM REVIEWING PAST VIDEOS:\n${lessonsText(await lessonsFor(channel, FORMAT))}`;
  const writer = `You write for "${channel.name}", a comedy channel. You are a professional comedy writer: observant, exact, economical, and embarrassed by a weak joke.`;
  const director = `You are the director and animator of "${channel.name}". You think in timing, faces and silhouettes, and you write clean, careful staging code.`;
  const example = `THE REFERENCE EPISODE, WHOLE (the standard for staging, timing and care. Its three jokes are the irony kind: most of yours are pure absurdity. It is also older than the rule about the first 1.5 seconds of a channel: yours are quiet there. Learn from it, never reuse its jokes or its props' code by heart)\n${reference()}`;
  const st: State = redo ? {} : (await read<State>(key(post))) ?? {}, save = async (what: string) => { st.at = new Date().toISOString(); await write(key(post), st); if (Date.now() - t0 > SLICE_MIN * 60_000) throw new FilmPause(what); };
  const eng = () => `${tools()}\n\n${example}`;

  if (redo) return repair(redo);
  const ready = await read<{ idea: Omit<Idea, 'spec'>; ep: Episode; film?: string; edited?: boolean }>(readyKey(post.id));
  if (ready?.film && !ready.ep) ready.ep = JSON.parse(readFileSync(join(TOON, 'films', `${ready.film.replace(/\W/g, '')}.json`), 'utf8')) as Episode;      // an episode made with the owner, kept in the repo
  // ---- the owner watched it and wants something changed (dashboard, Queue > Edit): only that changes
  const edit = await read<{ notes: string }>(editKey(post.id)), made = ready?.ep ?? ((post.spec as any)?.custom?.toon as Episode | undefined);
  if (edit?.notes && made?.shots?.length) {
    const idea = ready?.idea ?? { ...(post.idea as any), title: post.title ?? made.title, caption: (post.caption ?? '').replace(/\n?Voices are AI generated\.\s*$/, ''), hashtags: post.hashtags ?? [], predicted_score: Number(post.predicted_score ?? 50) };
    const r = await repair({ idea: idea as Idea, spec: { custom: { toon: made } } as any, problems: edit.notes, owner: true }), ep = (r.spec.custom as any).toon as Episode;
    if (post.video_url) await keepVersion(post);
    await keepPlan(post.id, r.idea, ep, true); await db.from('worker_state').delete().eq('key', editKey(post.id)); return pack(r.idea, ep, true);
  }
  if (ready?.ep?.shots?.length) return pack(ready.idea, { ...tidy(ready.ep), set: channel.name }, ready.edited);

  // ---- 1. many bits, then a comedian who is hard to please
  if (!st.bits) {
    const { data } = await db.from('posts').select('title,spec,status,publications(views)').eq('channel_id', channel.id).neq('id', post.id).not('spec->custom->toon', 'is', null).order('created_at', { ascending: false }).limit(120);
    const past = ((data ?? []) as any[]).map((r) => `${r.title}: ${(r.spec?.custom?.toon?.channels ?? []).map((c: any) => `${c.name}${c.premise ? ` (${c.premise})` : ''}`).join(', ')}${r.status === 'published' ? ` [${(r.publications ?? []).reduce((m: number, p: any) => m + (p.views ?? 0), 0)} views]` : ''}`), play = (channel.style as any)?.strategy?.playbook;
    const { data: pins } = await db.from('refs').select('title,url,notes').eq('channel_id', channel.id).eq('active', true).or('source.eq.user,pinned.eq.true').limit(10);
    const out = await askJSON<{ bits: Bit[] }>(`${rules}\n\n${COMEDY}\n\n${play ? `LEARNED - STRATEGIST PLAYBOOK:\n- Do: ${(play.do ?? []).join(' | ')}\n- Avoid: ${(play.dont ?? []).join(' | ')}\n\n` : ''}${(pins ?? []).length ? `WHAT THE OWNER PINNED:\n${(pins ?? []).map((r: any) => `- ${r.title ?? r.url}${r.notes ? `: ${r.notes}` : ''}`).join('\n')}\n\n` : ''}ALREADY DONE (never the same joke again): leaving a party; the printer; "on my way"; fourteen knees; a sofa that sits on people; the floor quits; aliens film people with phones; the terms and conditions and the toaster; alone with your thoughts; ${past.join('; ') || 'nothing else'}\n\n${post.origin === 'user' && post.prompt ? `THE OWNER WANTS THIS VIDEO (follow it faithfully; build the bits around it): """${post.prompt}"""\n` : ''}Write 14 bits. First list for yourself fifty true things about how people live now (attention, phones, buying, agreeing, being watched, being liked, school, work, sleep, food, pets, the weather, being alone, waiting, promises), then for each the world that is completely wrong in exactly that place or the exact opposite of ours, and as many impossible things that could happen to an ordinary object or body, with their own logic and no message at all, and take the 14 that are funniest to look at: at least 10 of them pure absurdity without any message. Each as a different show.`, bitsSchema, writer, 9000, meta, o);
    st.bits = out.bits; await run.log(`Wrote ${st.bits.length} bits: ${st.bits.map((b) => b.channel_name).join(', ')}`); await save('the first jokes');
  }
  if (!st.pick) {
    const choose = (more = '') => askJSON<Pick3>(`${rules}\n\n${COMEDY}\n\n14 BITS BY A COLLEAGUE:\n${JSON.stringify(st.bits)}\n\nYou are the head writer and have to put your name on this. Read each as a stranger on a phone. Give every one an honest mark out of 10 in your head: would I really laugh, or only nod? Is it understood by nearly everybody, in any country? Have I seen it before? Take the best three, at least two of them pure absurdity (different subject, different show, different look, different sort of laugh), then make each one better: an opening picture that makes you curious, a more exact word, fewer words, a topper that goes one step further. Order them: strongest opening first, biggest laugh last. Then decide whether these three are one universe (only when it is a real joke), and what the last laugh is.${more}`, pickSchema, writer, 5000, meta, o);
    st.pick = await choose();
    if (!hasAbsurd(st.pick)) st.pick = await choose('\n\nYou just picked three without a single bit of pure absurdity. That is not allowed: at least one has to be THE ABSURD ONE.');
    if (!hasAbsurd(st.pick)) { const got = st.pick; st.pick = undefined; throw new Error(`No completely absurd channel among the three: ${got.bits.map((b) => b.channel_name).join(', ')}`); }
    await run.log(`Picked: ${st.pick.bits.map((b) => `${b.channel_name} (${b.sort}: ${b.truth})`).join(' | ')}`, 'info', { pick: st.pick }); await save('the three jokes');
  }
  const idea3 = `THE THREE BITS:\n${JSON.stringify(st.pick)}`;

  // ---- 2. the script, and a second pass that makes it funnier
  if (!st.script) {
    st.script = await askJSON<Script>(`${rules}\n\n${COMEDY}\n\n${DIRECTING}\n\n${eng()}\n\n${idea3}\n\nWrite the script of the episode: channels, voices, lines and every shot (no code yet; "see" has to be exact enough to build). Only plan what the tools can stage. Channel numbers (1 to 999) that were used before and can never come back: ${Object.keys((await read<Record<string, string>>(`toon:numbers:${channel.id}`)) ?? {}).join(', ') || 'none'}.`, scriptSchema, writer, 9000, meta, o); await save('the script');
  }
  await freshNumbers(channel.id, post.id, st.script);
  if (!st.punched) {
    const wrong = problems(assemble(st)), out = await askJSON<Script & { changed: string }>(`${rules}\n\n${COMEDY}\n\n${DIRECTING}\n\n${idea3}\n\nTHE SCRIPT:\n${JSON.stringify(st.script)}\nAbout ${Math.round(seconds(assemble(st)))} seconds.\n${wrong.length ? `MEASURED PROBLEMS (fix all):\n- ${wrong.join('\n- ')}\n` : ''}\nYou are the punch-up writer. Read it aloud. Cut every word that isn't needed. Is the funny word last? Is there air before and after it? Where does a real person start to scroll? Does somebody only describe what we already see? Is the last thing we see the biggest laugh? Do the voices sound like different people, each one a type we know? Return the whole script.`, { ...scriptSchema, required: ['changed', ...scriptSchema.required], properties: { changed: str, ...scriptSchema.properties } }, writer, 9000, meta, o);
    if (out.shots?.length >= 7) { const { changed, ...rest } = out; st.script = rest; await run.log(`Punched up: ${changed.slice(0, 400)}`); } st.punched = true; await freshNumbers(channel.id, post.id, st.script); await save('the script');
  }

  // ---- 3. the shots, a few at a time, each one looked at
  st.code ??= {}; st.seen ??= []; const all = st.script.shots, plan = () => { const { shots, ...x } = st.script!; return `THE SCRIPT\n${JSON.stringify(x)}\nSHOTS\n${shots.map((s) => JSON.stringify(s)).join('\n')}`; };
  const base = () => `${rules}\n\n${DIRECTING}\n\n${eng()}\n\n${plan()}`, helpers = () => `HELPERS (in scope in every shot):\n${st.helpers || '- none yet'}`;
  const take = (out: { shots?: { id: string; code: string }[]; helpers?: string }, ids: string[]) => { for (const s of out.shots ?? []) if (ids.includes(s.id) && clean(s.code)) st.code![s.id] = clean(s.code); const h = clean(out.helpers); if (h && (h.match(/^def \w+|^\w+ = /gm)?.length ?? 0) >= ((st.helpers ?? '').match(/^def \w+|^\w+ = /gm)?.length ?? 0)) st.helpers = h; else if (h) st.helpers = `${st.helpers}\n${h}`; };
  for (let i = 0; i < all.length; i += BATCH) {
    const ids = all.slice(i, i + BATCH).map((s) => s.id); if (ids.every((id) => st.seen!.includes(id))) continue;
    take(await askJSON<any>(`${base()}\n\n${helpers()}\n\n${i ? `THE SHOT BEFORE:\n${st.code[all[i - 1].id] ?? ''}\n\n` : ''}Write these shots, complete: ${ids.join(', ')}. People, sets and props that come back belong in helpers, so they look the same every time.`, codeSchema(), director, 14000, meta, o), ids);
    for (let round = 0; round < 3; round++) {
      const missing = ids.filter((id) => !st.code![id]).map((id) => `shot "${id}" was not written`), p = await see(assemble(st), join(dir, `s${i}-${round}`), ids), notes = [...missing, ...p.notes]; if (round && !notes.length) break;
      if (round === 2) { if (notes.some(broken)) await run.log(`Still broken: ${notes.join('; ').slice(0, 500)}`, 'warn'); break; }
      const fix = await askJSON<any>(`${base()}\n\n${helpers()}\n\nTHE SHOTS AS YOU WROTE THEM:\n${ids.map((id) => `# ---- ${id}\n${st.code![id] ?? ''}`).join('\n')}\n\n${notes.length ? `PROBLEMS (fix all of them):\n- ${notes.join('\n- ')}\n\n` : ''}${EYES}\nReturn the shots you improve, whole (leave out the ones that are right).`, codeSchema(true), director, 14000, meta, { ...o, images: p.sheets }); take(fix, ids); await run.log(`Shots ${ids.join(', ')}: ${String(fix.saw ?? '').slice(0, 300)}`);
    }
    st.seen.push(...ids); await save(`${st.seen.length} of ${all.length} shots`);
  }

  // ---- 4. the whole, first as a stranger, then as the director
  if (!st.watched) {
    const ids = all.map((s) => s.id), p = await see(assemble(st), join(dir, 'w'), ids, 3), said = all.map((s) => `${s.id}: ${(s.say ?? []).map((l) => st.script!.lines.find((x) => x.id === l)).map((l) => `${l?.who}: "${l?.text}"`).join(' ') || '(no words)'}`).join('\n');
    const cold = p.sheets.length ? await askJSON<{ laughed: string[]; lost: string[]; dull: string[] }>(`These are the shots of a short comedy video in order (three moments each) and what is said in them:\n${said}\n\nYou scroll past hundreds of these a day. Where did you really laugh? Where did you not get it? Where would you have scrolled on?`, { type: 'object', required: ['laughed', 'lost', 'dull'], properties: { laughed: strs, lost: strs, dull: strs } }, 'You are an ordinary viewer on your phone, honest and a little bored.', 1500, meta, { ...o, images: p.sheets }) : null;
    const keep = JSON.stringify([st.code, st.helpers]), fix = await askJSON<any>(`${base()}\n\n${helpers()}\n\nTHE SHOTS:\n${ids.map((id) => `# ---- ${id}\n${st.code![id] ?? ''}`).join('\n')}\n\n${cold ? `A STRANGER WATCHED IT.\nLaughed: ${cold.laughed.join(' | ') || 'nowhere'}\nDidn't get: ${cold.lost.join(' | ') || '-'}\nWould scroll on: ${cold.dull.join(' | ') || '-'}\n` : ''}${p.notes.length ? `PROBLEMS (fix all):\n- ${p.notes.join('\n- ')}\n` : ''}\n${EYES}\nRebuild the weakest shots, at most 5: clearer, bigger, better timed. Return only those, whole.`, codeSchema(true), director, 14000, meta, { ...o, images: p.sheets }); take(fix, ids);
    const q = await see(assemble(st), join(dir, 'v'), ids, 2); if (q.notes.some(broken) && !p.notes.some(broken)) { [st.code, st.helpers] = JSON.parse(keep); await run.log(`Kept the earlier version: ${q.notes.filter(broken).join('; ').slice(0, 300)}`, 'warn'); } else await run.log(`Watched the whole: ${String(fix.saw ?? '').slice(0, 400)}`); st.watched = 1; await save('the whole episode');
  }
  const ep = assemble(st), last = await see(ep, join(dir, 'end'), all.map((s) => s.id), 2), dead = last.notes.filter(broken); rmSync(dir, { recursive: true, force: true });
  if (dead.length) { st.watched = 0; st.seen = st.seen.filter((id) => !dead.some((d) => d.includes(`"${id}"`))); await write(key(post), st); throw new Error(`The episode isn't finished: ${dead.join('; ').slice(0, 400)}`); }
  ep.channels.forEach((c, i) => { const b = st.pick!.bits[i]; c.premise = b ? `${b.sort ? `${b.sort}: ` : ''}${b.truth}` : undefined; }); const wrong = problems(ep); if (wrong.length) await run.log(`Still open: ${wrong.join('; ')}`, 'warn');
  await db.from('worker_state').delete().eq('key', key(post)); const s = st.script, n = Number(s.predicted_score);
  return pack({ title: String(s.video_title || s.title).slice(0, 90), concept: s.concept ?? '', why_viral: s.why_viral ?? '', predicted_score: Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 50, caption: s.caption ?? '', hashtags: (s.hashtags ?? []).slice(0, 6).map(String) }, { ...ep, set: channel.name });

  /** The reviewer turned it down: only what it is about changes. */
  async function repair(r: NonNullable<typeof redo>): Promise<{ idea: Idea; spec: SimSpec }> {
    const ep = tidy(structuredClone((r.spec.custom as any).toon)); let notes: string[] = [], images: string[] = [], changed: string[] = [];
    for (let round = 0; round < 2; round++) {
      const out = await askJSON<any>(`${rules}\n\n${COMEDY}\n\n${DIRECTING}\n\n${eng()}\n\nTHE EPISODE\n${JSON.stringify({ ...ep, helpers: undefined, shots: ep.shots.map(({ code, ...x }) => x) })}\nHELPERS\n${ep.helpers}\n${ep.shots.map((s) => `# ---- ${s.id}\n${s.code}`).join('\n')}\n\n${r.owner ? `IT IS FINISHED. THE OWNER WATCHED IT AND WANTS EXACTLY THIS CHANGED:\n"""${r.problems}"""` : `IT WAS RENDERED AND TURNED DOWN: ${r.problems}`}\n${notes.length ? `AFTER YOUR LAST CHANGE:\n- ${notes.join('\n- ')}\n` : ''}\n${EYES}\nFix every problem at its root and change nothing else: every shot you touch is drawn again, the others stay exactly as they are. So change a shared helper only when the thing itself is wrong everywhere; for one shot, fix it in that shot. A new line or voice is recorded again with all other lines of that character. Return only the shots, lines or voices you changed, whole.${r.owner ? ' Shots that should go entirely: "drop".' : ''}`, { ...codeSchema(true), properties: { ...codeSchema(true).properties, drop: { ...strs, description: 'ids of shots to cut out, only when the owner asks for that; usually empty' }, lines: scriptSchema.properties.lines, cast: scriptSchema.properties.cast } }, director, 14000, meta, { ...o, images }), was = structuredClone(ep);
      for (const s of out.shots ?? []) { const x = ep.shots.find((q) => q.id === s.id); if (x && clean(s.code)) { x.code = clean(s.code); changed.push(x.id); if (Number.isFinite(s.pre)) x.pre = s.pre; if (Number.isFinite(s.post)) x.post = s.post; } } if (r.owner && out.drop?.length) { const rest = ep.shots.filter((q) => !out.drop.includes(q.id)); if (rest.length >= 3) { ep.shots = rest; const said = new Set(rest.flatMap((q) => q.say ?? [])); ep.lines = ep.lines.filter((l) => said.has(l.id)); ep.channels = ep.channels.filter((c) => rest.some((q) => q.ch === c.no)); } } if (clean(out.helpers)) ep.helpers = clean(out.helpers); for (const l of out.lines ?? []) { const x = ep.lines.find((q) => q.id === l.id); if (x) Object.assign(x, l); } Object.assign(ep.cast, out.cast ?? {});
      const there = ep.shots.map((q) => q.id); changed = [...new Set(changed)].filter((id) => there.includes(id)); const p = await see(ep, join(dir, `r${round}`), out.helpers ? there : changed.length ? changed : there.slice(0, 1)); if (round && p.notes.some(broken)) Object.assign(ep, was); notes = p.notes; images = p.sheets; await run.log(`Fixed ${changed.join(', ') || 'the words'}: ${String(out.saw ?? '').slice(0, 300)}`); if (!notes.length) break;
    }
    rmSync(dir, { recursive: true, force: true }); return pack(r.idea, { ...ep, set: channel.name }, r.owner);
  }
}
const pack = (idea: Omit<Idea, 'spec'>, ep: Episode, edited = false): { idea: Idea; spec: SimSpec } => { const spec: SimSpec = { template: FORMAT, seed: 1, durationSec: Math.round(seconds(ep)), hook: ep.title, competitors: [], custom: { toon: ep, ...(edited ? { edited } : {}) }, palette: { bg: '#10131f', fg: '#ffffff', accent: '#ffe23c' }, twist: { kind: 'none', atSec: 10, banner: '' }, params: {}, endCard: '', sound: { scale: 'pentatonic', root: 62 } }; return { idea: { ...idea, spec } as Idea, spec }; };
