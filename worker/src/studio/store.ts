/**
 * Plans a One Million Studios skit (family 'studio') the way the first two were made with the owner: a topic, the machine that shows it, a script, the
 * owner's cloned voices, then the animation written beat by beat on their exact timing and LOOKED at, then the whole watched as a stranger.
 * Then it waits to be recorded in Roblox Studio on the PC (studio/record.ts), and comes back here with the recording.
 * Every finished step is saved (worker_state "studio:post:<id>"), so a run that runs out of time goes on in the next one.
 */
import { rmSync } from 'node:fs';
import type { Idea } from '../agents/ideator.js';
import { config } from '../config.js';
import { type Channel, type Post, type Run } from '../db.js';
import { STUDIO_FAMILY, type FormatDef } from '../formats/index.js';
import { instructionsFor } from '../instructions.js';
import { FilmPause } from '../katha/store.js';
import { lessonsFor, lessonsText } from '../lessons.js';
import { askJSON } from '../llm.js';
import type { StudioPlan } from '../render/studio/render.js';
import { checkProgram, look, SECONDS, TONES, TUNES, type Beat, type Film, type ProgramFile, type SkitLine } from '../render/studio/skit.js';
import type { SimSpec } from '../render/types.js';
import { KINDS, type Kind } from './kinds.js';
import { COMEDY, DIRECTING, reference, TEACHING, tools, VOICES } from './craft.js';
import { askForRecording, makeVoices, readKey, recordingOf, scratch, writeKey } from './record.js';
import { history, nextTopic, type Topic } from './topics.js';

const SLICE_MIN = 30, BATCH = 3, TRIES = 3;
interface Machine { idea: string; object: string; same_as_real: string; wrong: string; punchline: string; first_second: string; why: string }
interface BeatPlan { id: string; line_ids: string[]; after?: number; see: string }
interface Script { title: string; tune: string; lines: SkitLine[]; beats: BeatPlan[]; tail: number; program: ProgramFile[]; cards: { code: string; script: string; when: string }[]; video_title: string; caption: string; hashtags: string[]; concept: string; why_viral: string; predicted_score: number }
interface State { kind?: Kind; format?: string; topic?: Topic; machine?: Machine; script?: Script; punched?: boolean; match?: StudioPlan['match']; film?: Film; seen?: string[]; watched?: boolean; asked?: boolean; redos?: number; at?: string }

const key = (post: string) => `studio:post:${post}`, str = { type: 'string' }, strs = { type: 'array', items: str }, num = { type: 'number' }, obj = (required: string[], properties: Record<string, unknown>) => ({ type: 'object', required, properties });
const machineSchema = obj(['ideas', 'pick'], { ideas: { type: 'array', items: obj(['idea', 'object', 'same_as_real', 'wrong', 'punchline', 'first_second', 'why'], { idea: { ...str, description: 'the skit in two sentences' }, object: { ...str, description: 'the physical thing that IS the idea, and how it works' }, same_as_real: { ...str, description: 'how each part matches the real thing in Roblox; empty for a skit without a lesson' }, wrong: { ...str, description: 'what Nooby does wrong, and the big physical thing that happens because of it' }, punchline: { ...str, description: 'the last thing we see, which was set up before' }, first_second: { ...str, description: 'what already moves in the first second' }, why: { ...str, description: 'honestly: why somebody laughs, and gets it' } }) }, pick: { ...num, description: 'the index of the best one, 0 first' } });
const lineSchema = obj(['id', 'who', 'text', 'tone', 'gap'], { id: { ...str, description: 'r1, r2, ...' }, who: { type: 'string', enum: ['n', 'd'] }, text: str, tone: { type: 'string', enum: [...new Set([...TONES.d, ...TONES.n, ...TONES.real])] }, gap: { ...num, description: 'silence before it, seconds' }, off: { type: 'boolean', description: 'true when we hear them but look at something else on purpose' } });
const scriptSchema = obj(['title', 'tune', 'lines', 'beats', 'tail', 'program', 'cards', 'video_title', 'caption', 'hashtags', 'concept', 'why_viral', 'predicted_score'], {
  title: { ...str, description: 'the words above the picture, one or two lines (\\n), like "RemoteEvents\\nEXPLAINED!"' }, tune: { type: 'string', enum: TUNES }, lines: { type: 'array', items: lineSchema },
  beats: { type: 'array', items: obj(['id', 'line_ids', 'see'], { id: { ...str, description: 'one word' }, line_ids: { ...strs, description: 'the lines said in it, in order. Every line is in exactly one beat; a beat starts when its first line does, minus "after"' }, after: { ...num, description: 'how many seconds before its first line the beat begins (part of that line\'s gap); for a beat without lines: how long it is' }, see: { ...str, description: 'exactly what happens, in order: who does what, with which prop, what the camera does, what it sounds like, how it goes on into the next beat' } }) },
  tail: { ...num, description: 'seconds after the last line, for the punchline (1.5 to 3.5)' }, program: { type: 'array', description: 'the COMPLETE working scripts the cards come from; empty for a skit without a lesson', items: obj(['name', 'kind', 'parent', 'code'], { name: str, kind: { type: 'string', enum: ['Script', 'LocalScript', 'ModuleScript'] }, parent: { ...str, description: 'where it lives, like ServerScriptService' }, code: { ...str, description: 'modern Luau that runs today: GetService, WaitForChild with a type cast (:: RemoteEvent), task.wait, typed parameters' } }) },
  cards: { type: 'array', items: obj(['code', 'script', 'when'], { code: { ...str, description: 'one line, max 46 characters, from the program' }, script: { type: 'string', enum: ['LocalScript', 'Script', 'ModuleScript'] }, when: { ...str, description: 'what is happening while it is up' } }) },
  video_title: { ...str, description: 'max 70 characters: what they will understand or be able to make, or what goes wrong' }, caption: { ...str, description: '1 or 2 lines, no hashtags' }, hashtags: strs, concept: { ...str, description: 'the object that shows the idea, one line' }, why_viral: str, predicted_score: { ...num, description: '0 to 100, calibrated' } });
const beatCode = { type: 'array', items: obj(['id', 'code'], { id: str, code: { ...str, description: 'the body of function(t, n, d), Luau' } }) };
const codeSchema = (first = false) => obj(first ? ['setup', 'always', 'beats'] : ['saw', 'beats'], { ...(first ? {} : { saw: { ...str, description: 'what was wrong in the pictures and what you changed, short' } }), setup: { ...str, description: first ? 'the whole SETUP' : 'the whole SETUP, only when it changes' }, always: { ...str, description: first ? 'the whole ALWAYS' : 'the whole ALWAYS, only when it changes' }, beats: beatCode });

const EYES = `Look at every picture the way the owner does (they are previews: same parts, camera and timing as the real recording, plainer light):
- Is the thing this moment is about the first thing the eye finds, big and near the middle? Would you get it on a phone with the sound off?
- Is somebody cut off, hidden behind a sign or prop, inside another thing, floating, or facing away while talking?
- Does a hand hold what it is supposed to hold? Do arms come out of their shoulders? Does a hit land?
- From picture to picture: does the camera travel (never jump)? Does everything keep moving, wind up, overshoot, settle? Does a beat start where the last one ended?
- Is it as rich as the reference skit: props with detail, squash and stretch, reactions, puffs?
- Are signs readable, and is the code card up while its thing happens?`;
const clean = (c: unknown) => String(c ?? '').replace(/^```\w*\n?|```\s*$/g, '').replace(/\s+$/, '');
const count = (s: string) => s.split(/\s+/).filter(Boolean).length;

/** What can be said about a script before anything is made. */
function problems(s: Script, lesson: boolean): string[] {
  const out: string[] = [], ids = s.lines.map((l) => l.id), used = s.beats.flatMap((b) => b.line_ids ?? []), words = s.lines.reduce((n, l) => n + count(l.text), 0), prog = s.program.map((p) => p.code).join('\n').replace(/\s+/g, '');
  const est = s.lines.reduce((t, l) => t + (l.gap ?? .2) + Math.max(.6, count(l.text) / 3.3), 0) + (s.tail ?? 2) + s.beats.filter((b) => !b.line_ids?.length).reduce((t, b) => t + (b.after ?? 1), 0);
  if (new Set(ids).size !== ids.length) out.push('two lines have the same id'); if (ids.join() !== used.join()) out.push('the beats must contain every line exactly once, in the order of "lines"');
  if (words > 95) out.push(`${words} words are too many (45 to 85)`); if (est > SECONDS.max) out.push(`it would run about ${Math.round(est)} seconds (max ${SECONDS.max})`); if (est < SECONDS.min) out.push(`it would only run about ${Math.round(est)} seconds (at least ${SECONDS.min})`); if (s.beats.length < 6 || s.beats.length > 14) out.push(`${s.beats.length} beats (8 to 12)`);
  for (const l of s.lines) { const real = l.tone.startsWith('real:'); if (count(l.text) > 14) out.push(`line ${l.id} is too long (max 14 words)`); if (!real && count(l.text) < 3) out.push(`line ${l.id} "${l.text}" is too short for the cloned voice: at least 3 words, or one of the real recordings`); if (real && l.who !== 'n') out.push(`line ${l.id}: the real recordings are Nooby's`); if (!real && !(TONES[l.who] ?? []).includes(l.tone)) out.push(`line ${l.id}: ${l.who === 'd' ? 'Diggy' : 'Nooby'} has no tone "${l.tone}"`); }
  if (lesson && (s.cards.length < 2 || s.cards.length > 5)) out.push(`${s.cards.length} code cards (2 to 5)`); if (lesson && !s.program.length) out.push('the complete scripts are missing');
  for (const c of s.cards) { if (c.code.length > 46) out.push(`the card "${c.code}" is ${c.code.length} characters long (max 46)`); if (lesson && !prog.includes(c.code.replace(/\s+/g, ''))) out.push(`the card "${c.code}" is not word for word in the program`); }
  return out;
}

/** The timetable: every line on the exact length of its voice, every beat around its lines. */
function timetable(s: Script, info: Record<string, { dur: number; words: number[] }>, was?: Film): Film {
  let t = 0; const lines: SkitLine[] = [], beats: Beat[] = [], r2 = (x: number) => Math.round(x * 100) / 100;
  for (const b of s.beats) {
    const ls = (b.line_ids ?? []).map((id) => s.lines.find((l) => l.id === id)!).filter(Boolean); let from = t;
    if (!ls.length) t += b.after ?? 1; else for (const [i, l] of ls.entries()) { t += Math.max(0, l.gap ?? .2); if (i === 0) from = Math.max(beats.at(-1)?.from ?? 0, t - Math.min(b.after ?? .15, Math.max(0, l.gap ?? .2))); const v = info[l.id]; lines.push({ ...l, from: r2(t), to: r2(t + v.dur), words: (v.words ?? []).map((w) => r2(t + w)).map((w) => w) }); t += v.dur; }
    beats.push({ id: b.id, from: r2(from), to: 0, see: b.see, code: was?.beats.find((x) => x.id === b.id)?.code ?? '' });
  }
  const dur = r2(t + Math.min(4, Math.max(1, s.tail ?? 2))); beats[0].from = 0; beats.forEach((b, i) => { b.to = beats[i + 1]?.from ?? dur + 1; });
  // words are kept relative to the line for the captions, absolute times go into the kit
  return { title: s.title, topic: '', dur, tune: s.tune, lines: lines.map((l) => ({ ...l, words: l.words?.map((w) => r2(w - l.from)) })), setup: was?.setup ?? '', always: was?.always ?? '', beats };
}
const table = (f: Film) => `THE TIMETABLE (seconds since the start; the skit is ${f.dur} seconds long)\n${f.beats.map((b) => `BEAT ${b.id} ${b.from} to ${Math.min(b.to, f.dur)}: ${b.see}\n${f.lines.filter((l) => l.from >= b.from - .01 && l.from < b.to - .01).map((l) => `   ${l.id} ${l.who === 'n' ? 'Nooby' : 'Diggy'} ${l.from} to ${l.to}${l.off ? ' (not in the picture, on purpose)' : ''}: "${l.text}"${l.words?.length ? ` | words start at ${l.words.map((w) => (l.from + w).toFixed(2)).join(' ')}` : ''}`).join('\n')}`).join('\n')}`;
const source = (f: Film, ids?: string[]) => `---- SETUP\n${f.setup}\n---- ALWAYS\n${f.always}\n${f.beats.filter((b) => !ids || ids.includes(b.id)).map((b) => `---- BEAT ${b.id} (${b.from} to ${Math.min(b.to, f.dur)})\n${b.code}`).join('\n')}`;

export async function planStudio(channel: Channel, post: Post, run: Run, def: FormatDef, formats: FormatDef[], kind: Kind, redo?: { idea: Idea; spec: SimSpec; problems: string }): Promise<{ idea: Idea; spec: SimSpec }> {
  const meta = { channelId: channel.id, postId: post.id, agent: 'ideator' as const }, t0 = Date.now(), o = { model: config.storyModel }, lesson = !def.tags.includes('story');
  const st: State = (await readKey<State>(key(post.id))) ?? {}, save = async (what: string) => { st.at = new Date().toISOString(); await writeKey(key(post.id), st); if (Date.now() - t0 > SLICE_MIN * 60_000) throw new FilmPause(what); };
  st.format ??= def.id; st.kind ??= kind; const rules = `${instructionsFor('ideator', channel, { format: def, family: STUDIO_FAMILY })}\n\nLEARNED - LESSONS FROM REVIEWING PAST VIDEOS:\n${lessonsText(await lessonsFor(channel, def.id))}`;
  const writer = `You are the head writer of "${channel.name}": a senior Roblox engineer who explains things so a beginner gets them on the first watch, and a cartoonist who thinks in pictures and timing.`, animator = `You are the animator of "${channel.name}". You know the twelve principles of animation by heart and write clean, careful Luau.`;
  const pack = (take: string): { idea: Idea; spec: SimSpec } => { const s = st.script!, n = Number(s.predicted_score), spec = { template: def.id, seed: 1, durationSec: Math.round(st.film!.dur), hook: s.title.replace(/\n/g, ' '), competitors: [], custom: { title: String(s.video_title).slice(0, 90), studio: { kind: st.kind, film: st.film!, take, voices: post.id, match: st.match } satisfies StudioPlan }, palette: { bg: '#000000', fg: '#ffffff', accent: '#ffe246' }, twist: { kind: 'none', atSec: 10, banner: '' }, params: {}, endCard: '', sound: { scale: 'major', root: 65 } } as unknown as SimSpec;
    return { idea: { title: String(s.video_title).slice(0, 90), concept: s.concept ?? '', why_viral: s.why_viral ?? '', predicted_score: Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 50, caption: s.caption ?? '', hashtags: (s.hashtags ?? []).slice(0, 6).map(String), spec } as Idea, spec }; };
  const record = async (note?: string): Promise<never> => { st.asked = true; await writeKey(key(post.id), st); return askForRecording(channel, post, st.film!, st.script!.video_title, note); };

  if (redo) return repair(redo.problems);
  if (st.asked && st.film) { const r = await recordingOf(post.id, st.film); if (r) return pack(`${r.branch}@${r.take!.sha}`); return record(); }

  // ---- 1. a topic, and the machine that shows it
  const used = await history(channel, post.id), play = (channel.style as any)?.strategy?.playbook, past = `${play ? `LEARNED - STRATEGIST PLAYBOOK:\n- Do: ${(play.do ?? []).join(' | ')}\n- Avoid: ${(play.dont ?? []).join(' | ')}\n\n` : ''}OUR LATEST VIDEOS (never the same object or joke again):\n${used.recent.join('\n') || '(none yet)'}\nMade before: RemoteEvents (a pipe with a boxing glove), Anchored (a block that hangs in the air until Diggy unticks a box).`;
  if (!st.topic) { st.topic = post.origin === 'user' && post.prompt ? { topic: post.prompt, format: def.id, hook: '', why: 'the owner asked for it' } : await nextTopic(channel, st.kind, def, formats, used, post.id, run); await run.log(`Topic: ${st.topic.topic} (${KINDS[st.kind].label}, ${def.label})`, 'info', { topic: st.topic }); await save('the topic'); }
  const level = KINDS[st.kind], about = `${level.write}\n\n${post.origin === 'user' && post.prompt ? `THE OWNER WANTS THIS VIDEO (follow it faithfully): """${post.prompt}"""` : `THE TOPIC: ${st.topic.topic}\nNooby: ${st.topic.hook}\nWhy now: ${st.topic.why}${st.topic.source ? `\nSource: ${st.topic.source}` : ''}`}`;
  if (!st.machine) {
    const out = await askJSON<{ ideas: Machine[]; pick: number }>(`${rules}\n\n${lesson ? TEACHING : ''}\n\n${COMEDY}\n\n${past}\n\n${about}\n\nCome up with 6 very different skits for this, each around another object. Then read them as a stranger on a phone and as a Roblox engineer, and pick the one where the object works exactly like the real thing, the wrong use has the biggest physical consequence, and the last second is the funniest. Make that one better before you return it.${lesson ? ' Check on the Creator Hub how it really behaves today if there is any doubt.' : ''}`, machineSchema, writer, 6000, meta, { ...o, web: lesson });
    st.machine = out.ideas[Math.min(Math.max(0, Math.round(Number(out.pick) || 0)), out.ideas.length - 1)]; await run.log(`The idea: ${st.machine.idea}`, 'info', { machine: st.machine }); await save('the idea');
  }

  // ---- 2. the script, checked, then punched up
  const brief = `${about}\n\nTHE SKIT:\n${JSON.stringify(st.machine)}`, write = (extra: string) => askJSON<Script>(`${rules}\n\n${lesson ? TEACHING : ''}\n\n${COMEDY}\n\n${DIRECTING}\n\n${VOICES}\n\n${tools()}\n\nTHE REFERENCE SKIT, WHOLE (approved by the owner; this is the standard for story, timing and care, never copy its props or jokes)\n${reference()}\n\n${past}\n\n${brief}\n\n${extra}`, scriptSchema, writer, 9000, meta, o);
  const wrongWith = async (s: Script) => [...problems(s, lesson), ...(await checkProgram(s.program)).map((e) => `the scripts don't pass Luau's checker (strict, Roblox types): ${e}`)];
  if (!st.script) { st.script = await write('Write the script (no animation code yet; "see" has to be exact enough to animate). Only plan what the kit can show.'); await save('the script'); }
  if (!st.punched) {
    for (let round = 0; round < 3; round++) {
      const wrong = await wrongWith(st.script); if (round && !wrong.length) break; if (round) await run.log(`Fixing the script: ${wrong.slice(0, 5).join('; ')}`, 'warn');
      const next = await write(`THE SCRIPT SO FAR:\n${JSON.stringify(st.script)}\n\n${wrong.length ? `PROBLEMS (fix every one):\n- ${wrong.join('\n- ')}\n\n` : ''}Now be the hardest editor you know. Read it aloud. Which word can go? Does somebody only describe what we already see? Is the thing the idea depends on seen before it is used? Is there air before the punchline? Is every claim about Roblox true? Return the whole script.`); if (next.lines?.length && next.beats?.length) st.script = next;
    }
    const left = await wrongWith(st.script), fatal = left.filter((x) => /checker|word for word|exactly once|same id|too short for|no tone|scripts are missing/.test(x)); if (fatal.length) { st.script = undefined; await writeKey(key(post.id), st); throw new Error(`The script didn't pass its checks, so nothing was made: ${fatal.slice(0, 3).join('; ')}`); }
    st.punched = true; await run.log(`Script: ${st.script.lines.map((l) => `${l.who === 'n' ? 'Nooby' : 'Diggy'}: ${l.text}`).join(' / ')}`); await save('the script');
  }

  // ---- 3. the voices, then everything is timed to them
  if (!st.film) { const info = await makeVoices(post.id, st.script.lines, scratch('voice')); st.match = Object.fromEntries(Object.entries(info).map(([id, v]) => [id, { match: v.match, heard: v.heard }])); st.film = { ...timetable(st.script, info), topic: st.topic.topic }; await run.log(`Voices recorded: ${st.film.dur} seconds`); await save('the voices'); }
  const film = st.film, all = film.beats.map((b) => b.id);
  const base = () => `${rules}\n\n${COMEDY}\n\n${DIRECTING}\n\n${tools()}\n\nTHE REFERENCE SKIT, WHOLE (approved by the owner: the standard for craft and richness; learn how it is built, never copy its props or jokes)\n${reference()}\n\nTHIS SKIT: ${st.machine!.idea}\nThe object: ${st.machine!.object}\nCODE CARDS: ${JSON.stringify(st.script!.cards)}\n\n${table(film)}`;
  const take = (out: any, ids: string[]) => { if (clean(out.setup)) film.setup = clean(out.setup); if (clean(out.always)) film.always = clean(out.always); for (const b of out.beats ?? []) { const x = film.beats.find((q) => q.id === b.id); if (x && ids.includes(x.id) && clean(b.code)) x.code = clean(b.code); } };
  const see = async (ids: string[], per: number) => { const dir = scratch('look'); try { const r = await look(film, dir, { beats: ids, per }); if (r.data) film.data = r.data; const beatOf = (x: string) => x.match(/\(beat (\w+)\)/)?.[1] ?? st.script!.beats.find((b) => b.line_ids?.includes(x.match(/^line (\w+) /)?.[1] ?? ''))?.id, mine = r.notes.filter((x) => { const b = beatOf(x); return !b || ids.includes(b); }); /* beats that aren't written yet have no problems */ return { sheets: r.sheets, notes: [...(r.error ? [`it does not run: ${r.error}`] : []), ...mine], error: r.error }; } catch (e) { return { sheets: [], notes: [`nothing could be drawn: ${e instanceof Error ? e.message : e}`], error: 'nothing could be drawn' }; } finally { rmSync(dir, { recursive: true, force: true }); } };

  // ---- 4. the animation, a few beats at a time, each one looked at
  st.seen ??= [];
  for (let i = 0; i < all.length; i += BATCH) {
    const ids = all.slice(i, i + BATCH); if (ids.every((id) => st.seen!.includes(id))) continue; const first = i === 0 && !film.setup;
    take(await askJSON<any>(`${base()}\n\n${first ? `Write the whole SETUP (every prop of the skit with care, the whole camera, all sounds, hits, puffs and cards), the whole ALWAYS, and the beats ${ids.join(', ')}.` : `THE SKIT SO FAR:\n${source(film, film.beats.filter((b) => b.code).map((b) => b.id))}\n\nWrite the beats ${ids.join(', ')}, complete. Change SETUP or ALWAYS only if they need something new (then return them whole).`}`, first ? codeSchema(true) : { ...codeSchema(true), required: ['beats'] }, animator, 16000, meta, o), ids);
    for (let round = 0; round < 3; round++) {
      const p = await see(ids, 6); if (round && !p.notes.length) break; if (round === 2) { if (p.notes.length) await run.log(`Left for the last look: ${p.notes.join('; ').slice(0, 500)}`, p.error ? 'warn' : 'info'); break; }
      const fix = await askJSON<any>(`${base()}\n\nTHE SKIT SO FAR:\n${source(film, film.beats.filter((b) => b.code).map((b) => b.id))}\n\nThe pictures show the beats ${ids.join(', ')}, six moments each, in order.\n${p.notes.length ? `PROBLEMS (fix all of them):\n- ${p.notes.join('\n- ')}\n` : ''}\n${EYES}\nReturn only the beats you improve, whole (and SETUP or ALWAYS whole if they change).`, codeSchema(), animator, 16000, meta, { ...o, images: p.sheets }); take(fix, ids); await run.log(`Beats ${ids.join(', ')}: ${String(fix.saw ?? '').slice(0, 300)}`);
    }
    st.seen.push(...ids); await save(`${st.seen.length} of ${all.length} beats`);
  }

  // ---- 5. the whole, first as a stranger, then as the animator
  if (!st.watched) {
    const p = await see(all, 4), said = film.lines.map((l) => `${l.from.toFixed(1)} s ${l.who === 'n' ? 'Nooby' : 'Diggy'}: "${l.text}"`).join('\n');
    const cold = p.sheets.length ? await askJSON<{ understood: string; laughed: string[]; lost: string[]; dull: string[] }>(`These are pictures from a short Roblox animation, in order, and what is said in it:\n${said}\n\n${level.viewer} What did you understand, in one sentence? Where did you laugh? What did you not get? Where would you have scrolled on?`, obj(['understood', 'laughed', 'lost', 'dull'], { understood: str, laughed: strs, lost: strs, dull: strs }), 'You are an ordinary viewer on your phone, about 14, honest and a little bored.', 1500, meta, { ...o, images: p.sheets }) : null;
    const keep = JSON.stringify([film.setup, film.always, film.beats]), fix = await askJSON<any>(`${base()}\n\nTHE WHOLE SKIT:\n${source(film)}\n\n${cold ? `A STRANGER WATCHED IT.\nUnderstood: ${cold.understood}\nLaughed: ${cold.laughed.join(' | ') || 'nowhere'}\nDidn't get: ${cold.lost.join(' | ') || '-'}\nWould scroll on: ${cold.dull.join(' | ') || '-'}\n` : ''}${p.notes.length ? `PROBLEMS (fix all):\n- ${p.notes.join('\n- ')}\n` : ''}\n${EYES}\nRebuild the weakest beats, at most 4, so they are clearer, bigger and better timed. Return only those, whole.`, codeSchema(), animator, 16000, meta, { ...o, images: p.sheets }); take(fix, all);
    const q = await see(all, 2); if (q.error && !p.error) { [film.setup, film.always, film.beats] = JSON.parse(keep); await run.log(`Kept the earlier version: ${q.error.slice(0, 300)}`, 'warn'); } else await run.log(`Watched the whole: ${String(fix.saw ?? '').slice(0, 400)}`); st.watched = true; await save('the whole skit');
  }
  await finalCheck(); return record();

  /** It has to run from start to end before anybody records it. Two chances to repair what is broken. */
  async function finalCheck() {
    for (let round = 0; ; round++) {
      const p = await see(all, 2), bad = p.notes.filter((x) => /does not run|could be drawn|jumps|there is no sound/.test(x)); if (!bad.length) { if (p.notes.length) await run.log(`Still open: ${p.notes.join('; ').slice(0, 500)}`, 'info'); return; }
      if (round === 2) { if (!p.error) return; st.seen = []; st.watched = false; await writeKey(key(post.id), st); throw new Error(`The skit isn't finished: ${bad.join('; ').slice(0, 400)}`); }
      take(await askJSON<any>(`${base()}\n\nTHE WHOLE SKIT:\n${source(film)}\n\nPROBLEMS (fix all, change nothing else):\n- ${bad.join('\n- ')}`, codeSchema(), animator, 16000, meta, { ...o, images: p.sheets }), all);
    }
  }
  /** The reviewer turned the finished video down: only what it is about changes, then it is recorded again. */
  async function repair(what: string): Promise<{ idea: Idea; spec: SimSpec }> {
    st.redos = (st.redos ?? 0) + 1; if (!st.film || !st.script || st.redos >= TRIES) throw new Error(`Turned down ${st.redos} times: ${what.slice(0, 300)}`);
    const film = st.film, ids = film.beats.map((b) => b.id), p0 = await look2(film);
    const out = await askJSON<any>(`${rules}\n\n${COMEDY}\n\n${DIRECTING}\n\n${VOICES}\n\n${tools()}\n\nTHE REFERENCE SKIT, WHOLE\n${reference()}\n\n${KINDS[st.kind!].write}\nTHIS SKIT: ${JSON.stringify(st.machine)}\n${table(film)}\n\nTHE WHOLE SKIT:\n${source(film)}\n\nIT WAS RECORDED IN STUDIO, FINISHED AND TURNED DOWN: ${what}\n${p0.notes.length ? `MEASURED:\n- ${p0.notes.join('\n- ')}\n` : ''}\nFix every problem at its root and change nothing else. A line whose words change is recorded again and everything after it moves, so change words only when the words are the problem ("lines": only those, with id, text, tone).`,
      { ...codeSchema(), properties: { ...codeSchema().properties, lines: { type: 'array', items: obj(['id', 'text', 'tone'], { id: str, text: str, tone: str }) }, title: { ...str, description: 'only when the video\'s title was a problem' }, caption: str } }, animator, 16000, meta, { ...o, images: p0.sheets });
    if (clean(out.setup)) film.setup = clean(out.setup); if (clean(out.always)) film.always = clean(out.always); for (const b of out.beats ?? []) { const x = film.beats.find((q) => q.id === b.id); if (x && clean(b.code)) x.code = clean(b.code); } if (out.title) st.script.video_title = out.title; if (out.caption) st.script.caption = out.caption;
    const words = (out.lines ?? []).filter((l: any) => st.script!.lines.some((x) => x.id === l.id && x.text !== l.text));
    if (words.length) { for (const l of words) Object.assign(st.script.lines.find((x) => x.id === l.id)!, { text: l.text, tone: l.tone }); const info = await makeVoices(post.id, st.script.lines, scratch('voice'), words.map((l: any) => l.id)); st.match = Object.fromEntries(Object.entries(info).map(([id, v]) => [id, { match: v.match, heard: v.heard }])); const next = { ...timetable(st.script, info, film), topic: film.topic };
      if (Math.abs(next.dur - film.dur) > .05) { const re = await askJSON<any>(`${rules}\n\n${tools()}\n\nThe words of a skit changed, so its timetable moved. OLD\n${table(film)}\n\nNEW\n${table(next)}\n\nTHE WHOLE SKIT, on the old times:\n${source(film)}\n\nMove every second in SETUP, ALWAYS and the beats to the new timetable. Change nothing else. Return all of it.`, codeSchema(true), animator, 16000, meta, o); next.setup = clean(re.setup) || next.setup; next.always = clean(re.always); for (const b of re.beats ?? []) { const x = next.beats.find((q) => q.id === b.id); if (x && clean(b.code)) x.code = clean(b.code); } } st.film = next; }
    const p = await look2(st.film); if (p.error) { const fix = await askJSON<any>(`${rules}\n\n${tools()}\n\n${table(st.film)}\n\nTHE WHOLE SKIT:\n${source(st.film)}\n\nPROBLEMS (fix all, change nothing else):\n- ${p.notes.join('\n- ')}`, codeSchema(), animator, 16000, meta, o); if (clean(fix.setup)) st.film.setup = clean(fix.setup); if (clean(fix.always)) st.film.always = clean(fix.always); for (const b of fix.beats ?? []) { const x = st.film.beats.find((q) => q.id === b.id); if (x && clean(b.code)) x.code = clean(b.code); } const again = await look2(st.film); if (again.error) throw new Error(`The repaired skit doesn't run: ${again.error.slice(0, 300)}`); }
    await run.log(`Fixed ${(out.beats ?? []).map((b: any) => b.id).join(', ') || 'the words'} of ${ids.length} beats: ${String(out.saw ?? '').slice(0, 300)}`); return record(`Fixed after a review: ${String(out.saw ?? '').slice(0, 200)}`);
  }
  async function look2(film: Film) { const dir = scratch('look'); try { const r = await look(film, dir, { per: 3 }); if (r.data) film.data = r.data; return { sheets: r.sheets, notes: [...(r.error ? [`it does not run: ${r.error}`] : []), ...r.notes], error: r.error }; } finally { rmSync(dir, { recursive: true, force: true }); } }
}
/** Formats this channel may still use, for the planner's topics. */
export const isSkit = (d: FormatDef) => d.family === STUDIO_FAMILY;
