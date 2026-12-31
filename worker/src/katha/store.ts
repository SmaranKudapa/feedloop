/**
 * Plans a film (family 'katha') the way Hanuman's Leap was made with the owner: pick a tale, draw up the shots on the beat grid, have a second
 * director tear that apart, design who and what is new, write the shots a few at a time and LOOK at every one, fix what is wrong, then
 * watch the whole as a stranger would. What can be measured is measured (render/katha/child.cjs); the rest is judged from the pictures.
 *
 * It takes longer than one worker run should be busy with one video, so every finished step is saved (worker_state "katha:post:<id>") and a
 * film goes on in the next run where it stopped. Drawings of approved films are kept for the channel (worker_state "katha:lib:<channel>").
 */
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { Idea } from '../agents/ideator.js';
import { config } from '../config.js';
import { db, type Channel, type Post, type Run } from '../db.js';
import { KATHA_FAMILY, getFormat } from '../formats/index.js';
import { instructionsFor } from '../instructions.js';
import { lessonsFor, lessonsText } from '../lessons.js';
import { isPlanLimit } from '../limits.js';
import { askJSON } from '../llm.js';
import { GROOVES, RAGAS, REFERENCE, SECONDS, tidy, wholeFilm, type Film, type FilmShot, type ShotReport } from '../render/katha/film.js';
import { look } from '../render/katha/sandbox.js';
import type { SimSpec } from '../render/types.js';
import { CRAFT, tools } from './craft.js';
import { asOwner, openEdit, openOwners, type EditState } from './edits.js';

const FORMAT = 'katha_film';
/** Minutes one run spends on planning a film before it makes room for the other channels. */
export const SLICE_MIN = 35;
/** Shots written and looked at together: few enough that each one gets real attention. */
const BATCH = 5;
/** Thrown when a film is not finished in this run; the post goes back in the queue and goes on from the saved step. */
export class FilmPause extends Error { constructor(what: string) { super(`Saved the film so far (${what}); it goes on in the next run.`); this.name = 'FilmPause'; } }
export const isFilmPause = (e: unknown) => (e as any)?.name === 'FilmPause';

interface Tale { tale: string; hero: string; wants: string; line: string; happens: string[]; source: string; url?: string; careful?: string[] }
interface BoardShot { id: string; at: number; music: number; see: string; feel: string; frame: string; camera: string; colour: string; at_cut: string; words?: string; sound?: string; swells?: { beat: number; kind: string; beats?: number; from?: number; to?: number; gain?: number }[] }
interface Board { title: string; beats: number; beatFrames?: number; raga: string; groove: string; names: string[]; uses?: string[]; needs?: { name: string; what: string }[]; people?: { key: string; what: string }[]; impacts: number[]; silence?: number[]; bells?: number[]; conches?: number[]; thumb?: number; shots: BoardShot[]; video_title: string; caption: string; hashtags: string[]; concept: string; why_viral: string; predicted_score: number }
interface Drawing { name: string; about: string; how: string; code: string; test?: string }
interface Library { drawings: Drawing[]; people: Record<string, { about: string; look: Record<string, unknown> }> }
interface State extends EditState { tale?: Tale; board?: Board; directed?: boolean; drawings?: Drawing[]; people?: Library['people']; shots?: Record<string, Partial<FilmShot>>; seen?: string[]; watched?: number; at?: string }

const key = (post: Post) => `katha:post:${post.id}`, libKey = (ch: Channel) => `katha:lib:${ch.id}`;
const read = async <T,>(k: string): Promise<T | null> => ((await db.from('worker_state').select('value').eq('key', k).maybeSingle()).data as any)?.value ?? null;
const write = async (k: string, value: unknown) => { const { error } = await db.from('worker_state').upsert({ key: k, value, updated_at: new Date().toISOString() }); if (error) throw new Error(`Couldn't save the film's progress: ${error.message}`); };
const library = async (ch: Channel): Promise<Library> => { const l = await read<Library>(libKey(ch)); return { drawings: l?.drawings ?? [], people: l?.people ?? {} }; };

const str = { type: 'string' }, strs = { type: 'array', items: str }, nums = { type: 'array', items: { type: 'number' } }, obj = { type: 'object' };
const taleSchema = { type: 'object', required: ['tale', 'hero', 'wants', 'line', 'happens', 'source', 'careful'], properties: { tale: { ...str, description: 'its name, short: "Garuda steals the nectar"' }, hero: str, wants: { ...str, description: 'what the hero wants, in one plain sentence' }, line: { ...str, description: 'why anybody would stop scrolling for this, max 14 words' }, happens: { ...strs, description: '10 to 18 things that happen, in order, each one something you can SEE. As the source tells it' }, source: { ...str, description: 'the text it comes from: "Mahabharata, Adi Parva, chapters 28 to 34"' }, url: str, careful: { ...strs, description: 'what people usually get wrong about it, and what we must not show' } } };
const boardSchema = { type: 'object', required: ['title', 'beats', 'raga', 'groove', 'names', 'impacts', 'shots', 'video_title', 'caption', 'hashtags', 'concept', 'why_viral', 'predicted_score', 'needs', 'people'], properties: {
  title: { ...str, description: 'drawn over the first shot, max 24 letters' }, beats: { type: 'number', description: '0.4 s each: 125 to 150 (50 to 60 seconds), aim for 150 (60 seconds, the longest a film may be)' }, raga: { type: 'string', enum: RAGAS }, groove: { type: 'string', enum: GROOVES }, names: { ...strs, description: 'every name that is written in the picture, in English letters' },
  uses: { ...strs, description: 'drawings from THE CHANNEL\'S OWN DRAWINGS this film uses, by name' }, needs: { type: 'array', items: { type: 'object', required: ['name', 'what'], properties: { name: { ...str, description: 'a function name: garuda, amritaPot' }, what: { ...str, description: 'what it is, how it looks, how it moves, in which shots' } } }, description: 'animals, creatures, chariots, weapons, places the engine does not have. At most 7, the few the film is about' }, people: { type: 'array', items: { type: 'object', required: ['key', 'what'], properties: { key: str, what: { ...str, description: 'build, skin, clothes, crown, what makes them recognisable from far away' } } }, description: 'people who are not in the cast yet' },
  impacts: { ...nums, description: 'beats of the real hits: a cut, or the exact beat inside a shot when the blow lands' }, silence: { ...nums, description: '[from, to] in beats, under one beat, just before the biggest hit; or empty' }, bells: nums, conches: nums, thumb: { type: 'number', description: 'the beat with the best single picture' },
  shots: { type: 'array', items: { type: 'object', required: ['id', 'at', 'music', 'see', 'feel', 'frame', 'camera', 'colour', 'at_cut'], properties: { id: { ...str, description: 'one word' }, at: { type: 'number', description: 'the beat it starts on' }, music: { type: 'number', description: '1 to 4' }, see: { ...str, description: 'what happens, who does what to whom, where; concrete enough to draw' }, feel: str, frame: { type: 'string', enum: ['tiny figures in a huge place', 'wide', 'full body', 'waist up', 'close'] }, camera: { ...str, description: 'where it is and where it goes' }, colour: str, at_cut: { ...str, description: 'what is still moving when the shot ends' }, words: { ...str, description: 'a name and how it lives in the picture' }, sound: { ...str, description: 'a drawn sound and the beat it lands on' }, swells: { type: 'array', items: { type: 'object', required: ['beat', 'kind'], properties: { beat: { type: 'number', description: 'beats into this shot' }, kind: { type: 'string', enum: ['grow', 'rise', 'fall', 'tension'] }, beats: { type: 'number' }, from: { type: 'number', description: 'pitch in Hz, 45 to 260' }, to: { type: 'number' }, gain: { type: 'number', description: '0.5 to 0.9' } } } } } } },
  video_title: { ...str, description: 'max 70 characters: first the main character and the famous event or opponent by the names people search for, then what makes people curious, like "Krishna vs Kaliya Naag: He Jumped Into a River of Poison"' }, caption: { ...str, description: 'the description under the video, no hashtags: 1 or 2 punchy lines, an empty line, then 1 to 3 natural sentences with the names people search for: every character in the film, the famous event (and what else it is called), the place and the source. Only what is really in the film' }, hashtags: strs, concept: str, why_viral: str, predicted_score: { type: 'number', description: '0 to 100, calibrated' },
} };
const shotProps = { id: str, code: { ...str, description: 'the body of draw(k, t, b)' }, cam: { ...str, description: '"[zoom, dx, dy, tilt]" as an expression of k and b' }, shake: nums, flash: { type: 'number' }, grade: { type: 'array', items: {} }, soft: { type: 'number' }, raw: { type: 'number' }, impactY: { type: 'number' }, bend: { type: 'number' }, start: obj, acts: obj, flying: obj, sway: obj };
/** A change the owner asked for may also move cuts, add or drop shots, change the music or the texts; a repair may not. */
const wholeSchema = { type: 'object', description: 'only when the change needs it: what is different about the film as a whole. Leave out everything that stays', properties: {
  times: { type: 'array', items: { type: 'object', required: ['id', 'at'], properties: { id: str, at: { type: 'number' } } }, description: 'when cuts move, or a shot is added or dropped: EVERY shot of the film with its new start beat, in order (a shot that is not in here is dropped). Impacts and score have to move with them' },
  beats: { type: 'number', description: 'the length of the film' }, beatFrames: { type: 'number', description: 'frames a beat lasts: 11 fast to 13 slow' }, impacts: nums, thumb: { type: 'number' }, names: strs,
  score: { ...obj, description: 'only the parts of the score that change, in the form they have now: groove, raga, levels, swells, silences, hits, bells, conches' }, title: str, video_title: str, caption: str } };
const codeSchema = (fix = false) => ({ type: 'object', required: ['shots', ...(fix ? ['saw'] : [])], properties: { ...(fix ? { saw: { ...str, description: 'what was wrong in the pictures and what you changed, short' } } : {}), shots: { type: 'array', items: { type: 'object', required: ['id', 'code', 'grade'], properties: shotProps } }, drawings: { type: 'array', items: { type: 'object', required: ['name', 'code'], properties: { name: str, code: str } }, description: 'only a drawing that is new or changed: the whole function' } } });
const drawingSchema = { type: 'object', required: ['drawings', 'people'], properties: { drawings: { type: 'array', items: { type: 'object', required: ['name', 'about', 'how', 'code', 'test'], properties: { name: str, about: { ...str, description: 'what it is, one line' }, how: { ...str, description: 'how it is called: "garuda(x, y, s, t, open) , foot at x, y; open 0 to 1 spreads the wings"' }, code: { ...str, description: 'the whole function, "function garuda(...) { ... }", drawing on c' }, test: { ...str, description: 'code that shows it large in the middle of the picture on paper(), moving with t; if it can do something, let k do it' } } } }, people: { type: 'array', items: { type: 'object', required: ['key', 'about', 'look'], properties: { key: str, about: str, look: { ...obj, description: 'the cast entry' } } } } } };

/** What the engine draws while a shot isn't written yet. */
const BLANK = "c.fillStyle = '#20242a'; c.fillRect(0, 0, W, H);";
const BANNED = /\b(require|import|process|globalThis|global|eval|Function|fetch|child_process|XMLHttpRequest|WebSocket|setTimeout|setInterval|Math\.random|Date)\b/;
const clean = (code: unknown) => String(code ?? '').replace(/^```\w*\n?|```$/g, '').trim();
const banned = (code: string) => BANNED.exec(code)?.[0];

/** The channel's own drawings this film needs: asked for in the storyboard, or simply used in the code (or by another drawing it uses). */
function fromLibrary(st: State, lib: Library): Drawing[] {
  const own = new Set((st.drawings ?? []).map((d) => d.name)), asked = new Set([...(st.board!.uses ?? []), ...(st.board!.needs ?? []).map((n) => n.name)]), out: Drawing[] = [];
  let code = [...Object.values(st.shots ?? {}).map((s) => s.code ?? ''), ...(st.drawings ?? []).map((d) => d.code)].join('\n');
  for (let more = true; more; ) { more = false; for (const d of lib.drawings) if (!own.has(d.name) && !out.includes(d) && (asked.has(d.name) || new RegExp(`\\b${d.name}\\(`).test(code))) { out.push(d); code += d.code; more = true; } }
  return out;
}
function assemble(st: State, lib: Library): { film: Film; problems: string[] } {
  const b = st.board!, used = fromLibrary(st, lib), people = { ...Object.fromEntries(Object.entries(lib.people).map(([k, v]) => [k, v.look])), ...Object.fromEntries(Object.entries(st.people ?? {}).map(([k, v]) => [k, v.look])) };
  const levels: [number, number][] = []; for (const s of b.shots) { const l = Math.min(4, Math.max(1, Math.round(s.music))); if (!levels.length || levels.at(-1)![1] !== l) levels.push([Math.max(1, Math.round(s.at)), l]); }
  return tidy({ title: b.title, beats: b.beats, beatFrames: b.beatFrames ?? 12, impacts: b.impacts, names: b.names, thumb: b.thumb, pulseFrom: b.impacts?.length ? [...b.impacts].sort((x, y) => x - y)[Math.floor(b.impacts.length / 3)] : undefined, cast: people, helpers: [...used, ...(st.drawings ?? [])].map((d) => d.code).join('\n'), designs: [...used, ...(st.drawings ?? [])].map(({ name, about, how }) => ({ name, about, how })), people: Object.fromEntries(Object.entries(st.people ?? {}).map(([k, v]) => [k, v.about])), story: { tale: st.tale!.tale, source: st.tale!.source, url: st.tale!.url },
    score: { groove: b.groove, raga: b.raga, levels, silences: b.silence?.length === 2 ? [b.silence] : [], bells: b.bells, conches: b.conches, swells: b.shots.flatMap((s) => (s.swells ?? []).map((w) => ({ ...w, at: Number(s.at) + Number(w.beat ?? 0) }))) },
    shots: b.shots.map((s) => ({ see: s.see, code: BLANK, ...(st.shots?.[s.id] ?? {}), id: s.id, at: s.at })) });
}
/** Draws shots and says what is wrong with them; code that doesn't run is a problem like any other, not a crash. */
async function see(film: Film, dir: string, shots: string[], per?: number): Promise<{ sheets: string[]; shots: ShotReport[]; notes: string[] }> {
  try { const r = await look(film, dir, { shots, per }); return { ...r, notes: r.shots.flatMap((s) => [...(s.error ? [`shot "${s.id}" does not run: ${s.error}`] : []), ...s.notes.map((n) => `shot "${s.id}": ${n}`)]) }; }
  catch (e) { return { sheets: [], shots: [], notes: [`nothing could be drawn: ${e instanceof Error ? e.message : e}`] }; } finally { rmSync(dir, { recursive: true, force: true }); }
}
const EYES = `Look at every picture the way the owner does, frame by frame. He turned films down for exactly these things:
- a body that can't be: an arm that bends the wrong way or comes out of nowhere, a hand turned the wrong way round (palm and back must be obvious), a head stuck on without a neck, a head too big for the body, strong arms on a weak body;
- something held that floats beside the hand; somebody or something hanging in the air; a building without ground; a sea that ends;
- arms hidden behind or in front of the body; stiff, small poses; somebody standing still;
- faces covering each other in a group; a face cut off by the edge or behind letters;
- everything close up and packed; an empty or confusing picture; two shots after each other that look the same;
- Hanuman looking angry, or grinning with clenched teeth;
- small or plain lettering; words that are not a name, a sound or the title;
- a drawing that looks like a rough sketch next to the characters: flat, without outline, shadow side and detail.`;

export async function planFilm(channel: Channel, post: Post, run: Run, redo?: { idea: Idea; spec: SimSpec; problems: string }): Promise<{ idea: Idea; spec: SimSpec }> {
  const meta = { channelId: channel.id, postId: post.id, agent: 'ideator' as const }, t0 = Date.now(), dir = join(config.workDir, `katha-${post.id}`), lib = await library(channel), o = { model: config.storyModel };
  const rules = `${instructionsFor('ideator', channel, { format: getFormat(FORMAT), family: KATHA_FAMILY })}\n\nLEARNED - LESSONS FROM REVIEWING PAST FILMS:\n${lessonsText(await lessonsFor(channel, FORMAT))}`;
  const own = lib.drawings.length || Object.keys(lib.people).length ? `THE CHANNEL'S OWN DRAWINGS (made for earlier films, ready to use):\n${lib.drawings.map((d) => `- ${d.name}: ${d.about}. ${d.how}`).join('\n')}\n${Object.entries(lib.people).map(([k, v]) => `- ${k} (a person, for fig): ${v.about}`).join('\n')}` : '';
  const system = `You are the director and animator of "${channel.name}" (niche: ${channel.niche}). You make short films with no narration that people watch twice. You think in pictures, movement and rhythm, and you write clean, careful drawing code.`;
  const example = `HANUMAN'S LEAP, THE WHOLE FILM (this is the standard. Learn how the shots are built, lit, staged and timed. Never copy its pictures into another story)\n${readFileSync(REFERENCE, 'utf8')}`;
  const st: State = redo ? {} : (await read<State>(key(post))) ?? {}, save = async (what: string) => { if (!redo) { st.at = new Date().toISOString(); await write(key(post), st); } if (!redo && Date.now() - t0 > SLICE_MIN * 60_000) throw new FilmPause(what); };

  if (redo) {
    const { spec: _, ...idea } = redo.idea as Idea, was = (await read<State>(key(post))) ?? {}, film = (redo.spec.custom as any).katha as Film, problems = was.ask ? `${redo.problems}\nThis film was just changed because the owner asked for it. Keep that change: """${was.ask}"""` : redo.problems, keep = { ask: was.ask, was: was.was, before: was.before };
    await write(key(post), { ...keep, finished: { idea, film }, fix: problems });
    return finish(keep, await repair({ ...redo, problems }));
  }
  // the owner asked for a change, or an earlier run stopped after this film was finished: go on with it
  if (st.ask && !st.before) { await openEdit(post, st); await write(key(post), st); }
  if (st.owner && !st.finished) { const f = openOwners(st), film = pack(f.idea, f.film); await run.log(`"${f.idea.title}" is a film you approved yourself: rendering it as it is.`); return film; }
  if (st.finished) {
    const ready = pack(st.finished.idea, st.finished.film); if (!st.fix) { await run.log('This film was already finished; going on with it.'); return ready; }
    return finish({ ask: st.ask, was: st.was, before: st.before }, await repair({ ...ready, problems: st.fix }, st.ask && st.fix === asOwner(st.ask) ? st.ask : undefined));
  }

  // ---- 1. the tale
  if (!st.tale) {
    const { data } = await db.from('posts').select('title,spec,status,publications(views)').eq('channel_id', channel.id).neq('id', post.id).not('spec->custom->katha', 'is', null).order('created_at', { ascending: false }).limit(200);
    const past = ((data ?? []) as any[]).map((r) => ({ t: r.spec?.custom?.katha?.story?.tale ?? r.title, v: (r.publications ?? []).reduce((m: number, p: any) => m + (p.views ?? 0), 0), s: r.status })), play = (channel.style as any)?.strategy?.playbook;
    const { data: pins } = await db.from('refs').select('title,url,notes').eq('channel_id', channel.id).eq('active', true).or('source.eq.user,pinned.eq.true').limit(10);
    st.tale = await askJSON<Tale>(`${rules}\n\n${CRAFT}\n\n${play ? `LEARNED - STRATEGIST PLAYBOOK:\n- Do: ${(play.do ?? []).join(' | ')}\n- Avoid: ${(play.dont ?? []).join(' | ')}\n\n` : ''}${(pins ?? []).length ? `WHAT THE OWNER PINNED:\n${(pins ?? []).map((r: any) => `- ${r.title ?? r.url}${r.notes ? `: ${r.notes}` : ''}`).join('\n')}\n\n` : ''}TALES WE ALREADY TOLD (never again): Hanuman's leap to Lanka; ${past.map((p) => `${p.t}${p.s === 'published' ? ` (${p.v.toLocaleString()} views)` : ''}`).join('; ') || 'nothing else yet'}\n\n${post.origin === 'user' && post.prompt ? `THE OWNER WANTS THIS FILM (follow it faithfully): """${post.prompt}"""\n` : 'Pick the next tale. Think of ten, then take the one that is strongest WITHOUT WORDS: a hero you understand from one picture, a want you can see, places and creatures that are a joy to draw, at least three very different obstacles or turns, one moment so big that people tell somebody about it, and a warm end. Different in kind and in place from the last ones. '}Then get it right: ${config.llmProvider === 'claude-code' ? 'open one or two reliable pages about it and' : ''} write down what happens as the source tells it, and what people usually get wrong.`, taleSchema, `You choose and check the tales for "${channel.name}". You know the sources and you never invent an event.`, 4000, meta, { ...o, web: config.llmProvider === 'claude-code' });
    await run.log(`Tale: ${st.tale.tale} (${st.tale.source})`, 'info', { tale: st.tale }); await save('the tale');
  }
  const tale = `THE TALE: ${st.tale.tale} (${st.tale.source})\n${st.tale.hero} wants: ${st.tale.wants}\nWhat happens, as the source tells it:\n${st.tale.happens.map((x, i) => `${i + 1}. ${x}`).join('\n')}\nBe careful: ${(st.tale.careful ?? []).join(' | ') || '-'}`;

  // ---- 2. the storyboard, and a second director who is hard to please
  if (!st.board) {
    st.board = await askJSON<Board>(`${rules}\n\n${CRAFT}\n\n${tools()}\n\n${own}\n\n${example}\n\n${tale}\n\nDraw up the film, shot by shot, on the beat grid. Every shot is one moment you can see, on a whole beat. Decide what each picture is before you decide where the camera is.`, boardSchema, system, 14000, meta, o);
    await run.log(`Storyboard: "${st.board.title}", ${st.board.shots.length} shots`, 'info', { board: st.board }); await save('the storyboard');
  }
  if (!st.directed) {
    const { problems } = assemble(st, lib);
    const b = await askJSON<Board & { changed: string }>(`${rules}\n\n${CRAFT}\n\n${own}\n\n${tale}\n\nA COLLEAGUE'S STORYBOARD:\n${JSON.stringify(st.board)}\n\n${problems.length ? `MEASURED PROBLEMS (fix all):\n- ${problems.join('\n- ')}\n\n` : ''}You are the second director and hard to please. Go through it shot by shot with the sound off, as somebody who has never heard this tale. Where do they get lost? Where is it a list of events instead of one person fighting for something? Which shots look like each other, or like the one before? Which shots are over before they are understood, and which events can go so that the rest gets 3 to 5 seconds each? Which moment deserves to be bigger, slower, or seen from an angle nobody expects? Is the first second a picture people stop for? Are at least a third of the shots small figures in a big place? Does the colour have a curve? Is every obstacle beaten in its own way? Is there one shot people will send to a friend? Rewrite whatever isn't excellent and return the whole storyboard.`, { ...boardSchema, required: ['changed', ...boardSchema.required], properties: { changed: { ...str, description: 'what you changed and why, short' }, ...boardSchema.properties } }, system, 14000, meta, o);
    if (b.shots?.length >= 12) { const { changed, ...rest } = b; st.board = rest; await run.log(`Second director: ${changed.slice(0, 400)}`); }
    st.directed = true; await save('the storyboard');
  }

  // ---- 3. who and what has to be designed
  if (!st.drawings) {
    const b = st.board!, needs = (b.needs ?? []).filter((n) => !lib.drawings.some((d) => d.name === n.name)), people = (b.people ?? []).filter((p) => !lib.people[p.key]); let out: { drawings: Drawing[]; people: { key: string; about: string; look: Record<string, unknown> }[] } = { drawings: [], people: [] };
    if (needs.length || people.length) {
      const ask = `${rules}\n\n${tools()}\n\n${own}\n\n${example}\n\n${tale}\n\nDESIGN THESE FOR THE FILM "${b.title}"\n${needs.map((n) => `- drawing ${n.name}: ${n.what}`).join('\n')}\n${people.map((p) => `- person ${p.key}: ${p.what}`).join('\n')}\n\nThey stand next to the engine's own characters and have to be just as good: a strong shape you recognise as a black shadow, thick outline, one hard shadow side, pattern and jewellery like South Indian temple art, 30 to 80 lines of careful shapes for the important ones. Everything alive moves with t (breath, wings, hair, tail). Things that are ridden or held say where.`;
      out = await askJSON(ask, drawingSchema, system, 16000, meta, o);
      for (let round = 0; round < 2; round++) {
        const test: State = { tale: st.tale, board: { ...b, impacts: [], uses: [], shots: [] }, drawings: out.drawings, people: Object.fromEntries(out.people.map((p) => [p.key, p])) }, film = assemble(test, lib).film, bad = out.drawings.map((d) => banned(`${d.code} ${d.test}`) && `${d.name} uses "${banned(`${d.code} ${d.test}`)}", which isn't allowed`).filter(Boolean) as string[];
        film.shots = [...out.drawings.map((d, i) => ({ id: d.name, at: i * 4, code: clean(d.test) })), ...out.people.map((p, i) => ({ id: p.key, at: (out.drawings.length + i) * 4, code: `paper(); fig(c, '${p.key}', 'idle', t, { x: 290, y: 1500, s: .9, rim: BONE }); fig(c, '${p.key}', { ...P.heroic, hv: 'f' }, t, { x: 800, y: 1500, s: .9, ex: 'smile', rim: BONE });` }))]; film.beats = film.shots.length * 4;
        const p = bad.length ? { sheets: [], notes: bad } : await see(film, join(dir, `d${round}`), film.shots.map((s) => s.id)); const real = p.notes.filter((n) => /does not run|nothing could|allowed|ms to draw/.test(n)); if (round && !real.length) break;
        const next: typeof out = await askJSON(`${ask}\n\nWHAT YOU MADE:\n${JSON.stringify(out)}\n\n${real.length ? `PROBLEMS:\n- ${real.join('\n- ')}\n\n` : ''}${p.sheets.length ? 'The pictures show each one a few times. ' : ''}${EYES}\nMake every one better: truer shape, more life, more care. Return all of them, whole.`, drawingSchema, system, 16000, meta, { ...o, images: p.sheets });
        if (next.drawings?.length >= out.drawings.length && next.people?.length >= out.people.length) out = next;
      }
    }
    st.drawings = out.drawings.map((d) => ({ ...d, code: clean(d.code) })).filter((d) => !banned(d.code)); st.people = Object.fromEntries(out.people.map((p) => [p.key.replace(/\W/g, '').toLowerCase(), { about: p.about, look: p.look }]));
    await run.log(`Designed ${[...st.drawings.map((d) => d.name), ...Object.keys(st.people)].join(', ') || 'nothing new'}`); await save('the designs');
  }

  // ---- 4. the shots, a few at a time, each one looked at
  st.shots ??= {}; st.seen ??= []; const all = st.board!.shots;
  const made = () => `THE DRAWINGS OF THIS FILM (in scope):\n${[...fromLibrary(st, lib), ...st.drawings!].map((d) => `- ${d.how || d.name}: ${d.about}`).join('\n') || '- none'}\nPEOPLE MADE FOR THIS FILM: ${Object.entries(st.people ?? {}).map(([k, v]) => `${k} (${v.about})`).join(', ') || 'none'}`;
  const boardText = () => all.map((s, i) => `${s.id} (beat ${s.at} to ${all[i + 1]?.at ?? st.board!.beats}${st.board!.impacts.includes(s.at) ? ', IMPACT' : ''}): ${s.see} | ${s.frame}; ${s.camera} | ${s.colour} | feel: ${s.feel} | at the cut: ${s.at_cut}${s.words ? ` | words: ${s.words}` : ''}${s.sound ? ` | sound: ${s.sound}` : ''}${s.swells?.length ? ` | urumi: ${s.swells.map((w) => `${w.kind} at +${w.beat}`).join(', ')}` : ''}`).join('\n');
  const take = (out: { shots?: any[]; drawings?: { name: string; code: string }[] }, ids: string[]) => {
    const bad: string[] = []; for (const s of out.shots ?? []) { if (!ids.includes(s.id)) continue; const code = clean(s.code), no = banned(`${code} ${s.cam ?? ''}`); if (no) { bad.push(`shot "${s.id}" uses "${no}", which isn't allowed`); continue; } const { id, ...rest } = s; st.shots![id] = { ...rest, code }; }
    for (const d of out.drawings ?? []) { const code = clean(d.code); if (banned(code)) continue; const x = st.drawings!.find((q) => q.name === d.name); if (x) x.code = code; else st.drawings!.push({ name: d.name, about: '', how: d.name, code }); } return bad; };
  const base = () => `${rules}\n\n${CRAFT}\n\n${tools()}\n\n${example}\n\n${tale}\n\nTHE STORYBOARD OF "${st.board!.title}"\n${boardText()}\n\n${made()}`;
  for (let i = 0; i < all.length; i += BATCH) {
    const ids = all.slice(i, i + BATCH).map((s) => s.id); if (ids.every((id) => st.seen!.includes(id))) continue;
    const before = all.slice(Math.max(0, i - 2), i).map((s) => `//# shot ${s.id}\n${JSON.stringify(st.shots![s.id] ?? {})}`).join('\n');
    const first = await askJSON<any>(`${base()}\n\n${before ? `THE TWO SHOTS JUST BEFORE (already drawn; follow on from them, and look different):\n${before}\n\n` : ''}Now write these shots, complete: ${ids.join(', ')}. As rich as the ones in Hanuman's Leap: a place with depth, a camera that moves through it, bodies in the middle of an action with acts that run past the cut, light, and the grade. Work out positions with numbers: 1080 wide, 1920 high, figures about 1000 x s tall standing on their y.`, codeSchema(), system, 16000, meta, o);
    let bad = take(first, ids);
    for (let round = 0; round < 3; round++) {
      const { film } = assemble(st, lib), missing = ids.filter((id) => !st.shots![id]?.code).map((id) => `shot "${id}" was not written`), p = await see(film, join(dir, `s${i}-${round}`), ids), words = wholeFilm(film, p.shots).filter((x) => /writes|too long/.test(x)), notes = [...bad, ...missing, ...p.notes, ...words]; if (round && !notes.length) break;
      if (round === 2) { if (notes.some((n) => /does not run|nothing could|not written/.test(n))) await run.log(`Still broken: ${notes.join('; ').slice(0, 500)}`, 'warn'); break; } // the last pass over the whole film gets another go
      const fix = await askJSON<any>(`${base()}\n\nTHE SHOTS AS YOU WROTE THEM:\n${ids.map((id) => `//# shot ${id}\n${JSON.stringify(st.shots![id] ?? {})}`).join('\n')}\n\n${p.sheets.length ? 'The pictures show each shot from start to end (the label is the shot and the beat). ' : ''}${notes.length ? `MEASURED PROBLEMS (fix all of them):\n- ${notes.join('\n- ')}\n\n` : ''}${EYES}\nThen ask of each: does it show what the storyboard promised, at once, without words? Is it as good as its counterpart in Hanuman's Leap? What would make somebody stop on it? Return the shots you improve, whole (leave out the ones that are already right).`, codeSchema(true), system, 16000, meta, { ...o, images: p.sheets });
      bad = take(fix, ids); await run.log(`Shots ${ids.join(', ')}: ${String(fix.saw ?? '').slice(0, 300)}`);
    }
    st.seen.push(...ids); await save(`${st.seen.length} of ${all.length} shots`);
  }

  // ---- 5. the whole film, first as a stranger, then as the director
  for (st.watched ??= 0; st.watched < 2; ) {
    const { film, problems } = assemble(st, lib), ids = film.shots.map((s) => s.id), p = await see(film, join(dir, `w${st.watched}`), ids, 1), notes = [...problems, ...p.notes, ...wholeFilm(film, p.shots)]; if (st.watched && !notes.length) break;
    const cold = p.sheets.length && !st.watched ? await askJSON<{ told: string; lost: string[]; dull: string[] }>(`These are the shots of a one-minute film without words, in order, one picture each. You know nothing about it. Tell what happens, as you understand it. Say where you got lost or could have understood something else, and which pictures you would scroll past.`, { type: 'object', required: ['told', 'lost', 'dull'], properties: { told: str, lost: strs, dull: strs } }, 'You are an ordinary viewer on your phone. Be honest and specific.', 1500, meta, { ...o, images: p.sheets }) : null;
    const fix = await askJSON<any>(`${base()}\n\nTHE FILM AS IT IS:\n${film.shots.map((s) => `//# shot ${s.id}\n${JSON.stringify(st.shots![s.id] ?? {})}`).join('\n')}\n\nThe pictures show one moment of every shot, in order.\n${cold ? `A STRANGER WATCHED IT AND TOLD THIS: ${cold.told}\nGot lost: ${cold.lost.join(' | ') || '-'}\nWould scroll past: ${cold.dull.join(' | ') || '-'}\n` : ''}${notes.length ? `MEASURED PROBLEMS (fix all of them):\n- ${notes.join('\n- ')}\n` : ''}\n${EYES}\nTake the weakest shots, at most 8, and rebuild them until they are the best in the film. Everything measured or misunderstood has to be solved. Return only the shots you changed, whole.`, codeSchema(true), system, 16000, meta, { ...o, images: p.sheets });
    const keep = JSON.stringify([st.shots, st.drawings]); take(fix, ids); const ch = (fix.shots ?? []).map((s: any) => s.id).filter((x: string) => ids.includes(x));
    if (ch.length) { const q = await see(assemble(st, lib).film, join(dir, `v${st.watched}`), ch); const broke = q.notes.filter((n) => /does not run|nothing could/.test(n)); if (broke.length) { [st.shots, st.drawings] = JSON.parse(keep); await run.log(`Kept the earlier version: ${broke.join('; ').slice(0, 300)}`, 'warn'); } else await run.log(`Watched the whole film: ${String(fix.saw ?? '').slice(0, 400)}`); }
    st.watched!++; await save('the whole film');
  }
  const { film, problems } = assemble(st, lib), last = await see(film, join(dir, 'end'), film.shots.map((s) => s.id), 1), dead = last.notes.filter((n) => /does not run|nothing could/.test(n)); rmSync(dir, { recursive: true, force: true });
  if (dead.length) { st.watched = 1; await write(key(post), st); throw new Error(`The film isn't finished: ${dead.join('; ').slice(0, 400)}`); }
  if (problems.length) await run.log(`Still open: ${problems.join('; ')}`, 'warn');
  const b = st.board!, n = Number(b.predicted_score); return finish({}, pack({ title: String(b.video_title || b.title).slice(0, 90), concept: b.concept ?? '', why_viral: b.why_viral ?? '', predicted_score: Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 50, caption: b.caption ?? '', hashtags: (b.hashtags ?? []).slice(0, 6).map(String) }, film));

  /** Saved until it is approved: a run that stops after this goes on with this film. */
  async function finish(keep: EditState, r: { idea: Idea; spec: SimSpec }) { const { spec: _, ...idea } = r.idea as Idea; await write(key(post), { ...keep, finished: { idea, film: (r.spec.custom as any).katha } }); return r; }

  /** The reviewer turned it down, or the owner wants something else (ask): only the shots it is about change. */
  async function repair(r: NonNullable<typeof redo>, ask?: string): Promise<{ idea: Idea; spec: SimSpec }> {
    let film = structuredClone((r.spec.custom as any).katha) as Film; const first = structuredClone(film), idea = { ...r.idea }, ids = film.shots.map((s) => s.id); let notes: string[] = [], images: string[] = [], changed: string[] = [], recut = false;
    for (let round = 0; round < (recut ? 4 : 2); round++) {
      const out = await askJSON<any>(`${rules}\n\n${CRAFT}\n\n${tools()}\n\nTHE FILM (drawings, then its shots)\n${film.helpers}\n${film.shots.map(({ code, ...s }) => `//# shot ${JSON.stringify(s)}\n${code}`).join('\n')}\n\nThe score: ${JSON.stringify(film.score)}\n\n${ask ? `${r.problems}\nDo exactly that, everywhere in the film it applies, and so that he sees the difference at once. If it is about timing, shots to add or drop, music or texts, return "whole" too. A shot that gets longer needs its acting stretched over the whole of its new length (acts end a beat after the cut), so return those shots as well.` : `IT WAS RENDERED AND TURNED DOWN: ${r.problems}`}\n${notes.length ? `AFTER YOUR LAST CHANGE:\n- ${notes.join('\n- ')}\n` : ''}${images.length ? 'The pictures show the shots you changed.\n' : ''}\n${EYES}\n${ask ? 'Change nothing he did not ask for: every other shot stays exactly as it is.' : 'Fix every problem at its root and change nothing else: the timing, the framing and the shots that work stay as they are.'} Return only the shots you changed, whole.`, ask ? { ...codeSchema(true), properties: { ...codeSchema(true).properties, whole: wholeSchema } } : codeSchema(true), system, ask ? 32000 : 16000, meta, { ...o, images });
      const was = structuredClone(film); if (ask && out.whole) { film = change(film, idea, out); const len = (f: Film, id: string) => { const i = f.shots.findIndex((s) => s.id === id); return i < 0 ? -1 : (f.shots[i + 1]?.at ?? f.beats) - f.shots[i].at; }; changed.push(...film.shots.filter((s) => len(film, s.id) !== len(was, s.id)).map((s) => s.id)); recut ||= film.shots.length !== was.shots.length || changed.length > 6; } for (const s of out.shots ?? []) { const x = film.shots.find((q) => q.id === s.id); if (x && !banned(`${clean(s.code)} ${s.cam ?? ''}`)) { Object.assign(x, s, { id: x.id, at: x.at, code: clean(s.code) }); changed.push(x.id); } } for (const d of out.drawings ?? []) if (!banned(clean(d.code))) film.helpers = `${film.helpers ?? ''}\n${new RegExp(`^function ${d.name}\\b`, 'm').test(film.helpers ?? '') ? clean(d.code).replace(new RegExp(`^function ${d.name}\\b`), `${d.name} = function`) : clean(d.code)}`;
      changed = [...new Set(changed)].filter((id) => film.shots.some((s) => s.id === id)); const p = await see(film, join(dir, `r${round}`), changed.length ? changed : ids.slice(0, 1)); if (p.notes.some((n) => /does not run|nothing could/.test(n)) && round) film = was; notes = [...p.notes, ...(ask ? tidy(structuredClone(film)).problems.filter((x) => !tidy(structuredClone(first)).problems.includes(x)) : [])]; images = p.sheets; await run.log(`Fixed ${changed.join(', ')}: ${String(out.saw ?? '').slice(0, 300)}`); if (!notes.length) break;
    }
    rmSync(dir, { recursive: true, force: true });
    if (ask) { film = tidy(film).film; if (JSON.stringify([film.shots, film.score, film.helpers, film.title, idea]) === JSON.stringify([tidy(first).film.shots, tidy(first).film.score, first.helpers, tidy(first).film.title, { ...r.idea }])) throw new Error('Nothing in the film changed. Say it another way, for example which moment and what should be different.'); }
    return pack(idea, film);
  }
}
/** The owner's change to the film as a whole. New shots come in with their time, dropped ones go, the rest keeps its drawing. */
export function change(film: Film, idea: { title: string; caption: string }, out: { whole: any; shots?: any[] }): Film {
  const w = out.whole, f = { ...film }; let shots = film.shots;
  if (Array.isArray(w.times) && w.times.length >= 8) shots = w.times.flatMap((x: any) => { const s = film.shots.find((q) => q.id === x.id) ?? out.shots?.find((q) => q.id === x.id && !banned(`${clean(q.code)} ${q.cam ?? ''}`)); return s ? [{ ...s, code: clean(s.code), at: Number(x.at) }] : []; });
  for (const k of ['beats', 'beatFrames', 'thumb'] as const) if (Number.isFinite(Number(w[k] ?? NaN))) f[k] = Number(w[k]);
  if (w.times || w.score || w.beats || w.beatFrames) delete f.track; // the finished soundtrack fits only the film as it was: the composer takes over
  if (Array.isArray(w.impacts)) f.impacts = w.impacts; if (Array.isArray(w.names)) f.names = w.names; if (w.title) f.title = String(w.title);
  if (w.score && typeof w.score === 'object') f.score = { ...f.score, ...w.score };
  if (w.video_title) idea.title = String(w.video_title).slice(0, 90); if (w.caption) idea.caption = String(w.caption);
  return tidy({ ...f, shots }).film;
}
const pack = (idea: Omit<Idea, 'spec'>, film: Film): { idea: Idea; spec: SimSpec } => { const spec: SimSpec = { template: FORMAT, seed: 1, durationSec: Math.min(SECONDS.max, (film.beats * film.beatFrames) / 30), hook: film.title, competitors: [], custom: { katha: film }, palette: { bg: '#07090c', fg: '#ebe5d8', accent: '#dca23a' }, twist: { kind: 'none', atSec: 10, banner: '' }, params: {}, endCard: '', sound: { scale: 'pentatonic', root: 62 } }; return { idea: { ...idea, spec } as Idea, spec }; };

/** After a film is approved, what was drawn for it belongs to the channel: the next film can use Garuda again, and he looks the same. */
export async function keepDrawings(channel: Channel, spec: SimSpec) {
  const film = (spec.custom as any)?.katha as Film | undefined; if (!film) return; const lib = await library(channel), known = new Set(lib.drawings.map((d) => d.name));
  for (const m of (film.helpers ?? '').matchAll(/^function (\w+)\(([^)]*)\) \{/gm)) { if (known.has(m[1])) continue; const from = m.index!, next = (film.helpers ?? '').slice(from + 1).search(/^(function |\w+ = function|const |let )/m), code = (film.helpers ?? '').slice(from, next < 0 ? undefined : from + 1 + next).trim(); const d = film.designs?.find((x) => x.name === m[1]); lib.drawings.push({ name: m[1], about: d?.about || `drawn for "${film.title}"`, how: d?.how || `${m[1]}(${m[2]})`, code }); }
  for (const [k, look] of Object.entries(film.cast ?? {})) lib.people[k] ??= { about: film.people?.[k] ?? `from "${film.title}"`, look };
  lib.drawings = lib.drawings.slice(-60); await write(libKey(channel), lib);
}
/** A post that is gone leaves no half-made film behind. */
export async function forgetOldFilms() { const old = new Date(Date.now() - 10 * 86400_000).toISOString(); await db.from('worker_state').delete().like('key', 'katha:post:%').lt('updated_at', old); }
export const isPause = (e: unknown) => isFilmPause(e) || isPlanLimit(e);
