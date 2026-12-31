/**
 * Plans gameplay clips: picks a recording we may use, finds its moments (once), lets Claude look at the best unused
 * ones and choose, and turns the choice into a plan the renderer can cut (render/clip.ts).
 */
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { Idea } from '../agents/ideator.js';
import { config } from '../config.js';
import { db, must, type Channel, type Post, type Run } from '../db.js';
import { catalog, CLIP_FAMILY } from '../formats/index.js';
import { liveFormats } from '../formats/lifecycle.js';
import { report } from '../health.js';
import { instructionsFor } from '../instructions.js';
import { lessonsFor, lessonsText } from '../lessons.js';
import { askJSON } from '../llm.js';
import { clipOf, LAYOUTS, type Box, type ClipPlan, type Layout } from '../render/clip.js';
import type { SimSpec } from '../render/types.js';
import { briefing, loadVault } from '../vault.js';
import { cleanEdit, SAYS, SFX, timeline, type Edit } from './edit.js';
import { videoExtras } from '../brand.js';
import { facesFor, MOVES, PLACES } from './reactions.js';
import { captionLines, fetchFootage, payOf, permissionProblem, type Footage, type Moment } from './footage.js';
import { gameTurn, slotFormat, type GameResult } from './tries.js';
import { findMoments, HOP, loudness, SHORT } from './moments.js';

const PER_LOOK = 6, LOOKS = 3; // moments Claude sees at once, and how many times it may ask for others
export const MIN_SEC = 8, MAX_SEC = 45;
const CUT = 'clip_cut', CUT_MIN = 4; // "perfectly cut" clips may be much shorter and stop at their peak
const TEASER = 'clip_teaser', REPLAY = 'clip_replay'; // formats that differ in how the moment is told
const minSec = (template: string, f?: Pick<Footage, 'end_line'>) => (template === CUT && !f?.end_line?.trim() ? CUT_MIN : MIN_SEC);

const length = (sec: number) => (sec < 90 ? `${Math.round(sec)} seconds` : `${Math.round(sec / 60)} minutes`);
const save = async (id: string, patch: Partial<Footage>) => must(await db.from('footage').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id).select('id'));

export type Window = { footage: string; start: number; end: number };
/** Moments not used by a video yet: a moment is used when a third of it is already in one. */
export function unused(moments: Moment[], used: { start: number; end: number }[]): Moment[] {
  return moments.filter((m) => !m.skip && used.every((u) => Math.min(m.end, u.end) - Math.max(m.start, u.start) < (m.end - m.start) / 3));
}
/** Every stretch this channel's videos already took (rejected tries too, so a bad moment never comes back). */
async function usedWindows(channel: Channel, postId: string): Promise<{ windows: Window[]; last: string | null; recent: string[]; titles: string[]; formats: string[]; made: Map<string, number> }> {
  const posts = must(await db.from('posts').select('id,title,spec,status').eq('channel_id', channel.id).neq('id', postId).not('spec->custom->clip', 'is', null).order('created_at', { ascending: false }).limit(500)) as { id: string; title: string | null; spec: SimSpec; status: string }[];
  const { data: tries } = await db.from('post_iterations').select('spec,posts!inner(channel_id)').eq('posts.channel_id', channel.id).order('created_at', { ascending: false }).limit(300);
  const windows = [...posts, ...((tries ?? []) as unknown as { spec: SimSpec }[])].map((r) => clipOf(r.spec ?? {})).filter((c): c is ClipPlan => !!c).map(({ footage, start, end }) => ({ footage, start, end }));
  const recent = posts.slice(0, 20).flatMap((p) => clipOf(p.spec)?.footage ?? []);
  // a video that never came out was no try for its format
  const formats = posts.filter((p) => p.status !== 'failed').map((p) => p.spec.template), made = new Map<string, number>();
  for (const f of formats) made.set(f, (made.get(f) ?? 0) + 1);
  return { windows, recent, formats, made, last: recent[0] ?? null, titles: posts.slice(0, 20).map((p) => p.title ?? '').filter(Boolean) };
}

/** How many clips can still be made: unused moments, plus one for every recording that wasn't searched yet (it may hold more). */
export async function footageLeft(channel: Channel): Promise<{ left: number; unsearched: number }> {
  const [{ windows }, rows] = await Promise.all([
    usedWindows(channel, '00000000-0000-0000-0000-000000000000'),
    db.from('footage').select('id,status,moments').eq('channel_id', channel.id).in('status', ['new', 'ready']).then((r) => must(r) as Pick<Footage, 'id' | 'status' | 'moments'>[]),
  ]);
  const unsearched = rows.filter((f) => !f.moments).length;
  return { unsearched, left: unsearched + rows.reduce((n, f) => n + unused(f.moments ?? [], windows.filter((w) => w.footage === f.id)).length, 0) };
}
const LOW_DAYS = 3; // warn while there is still time to add more
/** What System health (and so Telegram) says about a clip channel's footage: fine, running low, or out. */
export function footageHealth(name: string, f: { left: number; unsearched: number }, perDay: number): { status: 'ok' | 'warn' | 'error'; message: string; fix?: string } {
  const fix = 'Open the channel → References and add recordings you may use. The footage agent (a scheduled task in Claude) also adds some every day while your PC is on.';
  if (!f.left) return { status: 'error', message: `${name} is out of clips, so it has stopped making videos.`, fix };
  const days = f.left / Math.max(1, perDay);
  if (days > LOW_DAYS) return { status: 'ok', message: `${name} has enough footage.` };
  return { status: 'warn', message: `${name} is running out of clips: ${f.left} left${f.unsearched ? ' (maybe more in recordings not searched yet)' : ''}, about ${days < 1 ? 'less than a day' : `${Math.floor(days)} day${Math.floor(days) === 1 ? '' : 's'}`} at ${perDay} a day.`, fix };
}

/** Thrown when every moment is used or turned down: expected, the post waits for new footage. Anything else planClip throws is a real error. */
export class NoFootage extends Error { constructor() { super('No good moment is left in this channel\'s footage. Add more on the References tab.'); this.name = 'NoFootage'; } }
export const isNoFootage = (e: unknown): e is NoFootage => e instanceof NoFootage;

/** While a post waits for footage it is 'rendering', held by this name, so no run picks it up (the way skits wait for their recording). */
export const FOOTAGE_HOLD = 'footage';
export const holdForFootage = (post: Pick<Post, 'id'>) => db.from('posts').update({ status: 'rendering', locked_by: FOOTAGE_HOLD }).eq('id', post.id);

/** Every tick: waiting posts go back in line, oldest first, as many as there are moments for. The owner gets the channel's one Footage check, not a message per post. */
export async function watchFootage(channel: Channel): Promise<void> {
  const held = must(await db.from('posts').select('id').eq('channel_id', channel.id).eq('status', 'rendering').eq('locked_by', FOOTAGE_HOLD).order('created_at')) as { id: string }[];
  if (!held.length) return;
  const f = await footageLeft(channel), h = footageHealth(channel.name, f, channel.posts_per_day);
  void report(`footage:${channel.id}`, 'Footage', h.status, h.message, h.fix, channel.id);
  const go = held.slice(0, f.left).map((p) => p.id), stay = held.slice(f.left).map((p) => p.id);
  if (go.length) must(await db.from('posts').update({ status: 'queued', locked_by: null }).in('id', go).eq('locked_by', FOOTAGE_HOLD).select('id'));
  // saved again so its updated_at stays fresh: a post that waits on purpose isn't stuck
  if (stay.length) must(await db.from('posts').update({ locked_by: FOOTAGE_HOLD }).in('id', stay).eq('locked_by', FOOTAGE_HOLD).select('id'));
}

/** A moment together with the recording it is in: moments of several short files can be compared side by side. */
interface Look { m: Moment; f: Footage; file: string }
/** Rows of six frames, one row per moment, so Claude sees what happens and where the action and the face camera are. */
function sheet(looks: Look[], dir: string): string {
  mkdirSync(dir, { recursive: true });
  looks.forEach(({ m, file }, r) => {
    for (let k = 0; k < 6; k++) {
      const t = m.start + ((m.end - m.start) * (k + 0.5)) / 6;
      execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', t.toFixed(2), '-i', file, '-frames:v', '1', '-vf', 'scale=320:180:force_original_aspect_ratio=decrease,pad=320:180:(ow-iw)/2:(oh-ih)/2', join(dir, `m-${String(r * 6 + k).padStart(3, '0')}.png`)]);
    }
  });
  const out = join(dir, 'sheet.png');
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', join(dir, 'm-%03d.png'), '-vf', `tile=6x${looks.length}:padding=6:color=white`, '-frames:v', '1', out]);
  return `data:image/png;base64,${readFileSync(out).toString('base64')}`;
}

const COLS = 5, ROWS = 6, SHEETS = 3;
/** The whole cut, frame by frame, each with its exact time: this is what the edit is timed on. */
async function filmstrip(file: string, start: number, end: number, dir: string): Promise<{ images: string[]; every: number }> {
  mkdirSync(dir, { recursive: true });
  const every = Math.max(1 / 6, (end - start) / (COLS * ROWS * SHEETS)), times: number[] = [];
  for (let t = start; t < end - 0.05; t += every) times.push(t);
  const w = 300, h = 188, images: string[] = [];
  for (let s = 0; s < times.length; s += COLS * ROWS) {
    const part = times.slice(s, s + COLS * ROWS), c = createCanvas(COLS * (w + 4), Math.ceil(part.length / COLS) * (h + 4)), ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    for (const [i, t] of part.entries()) {
      const p = join(dir, 'f.jpg'), x = (i % COLS) * (w + 4), y = Math.floor(i / COLS) * (h + 4);
      execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', t.toFixed(3), '-i', file, '-frames:v', '1', '-q:v', '3', '-vf', `scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2`, p]);
      ctx.drawImage(await loadImage(readFileSync(p)), x, y);
      ctx.fillStyle = '#000'; ctx.fillRect(x, y + h - 26, 66, 26); ctx.fillStyle = '#ffe14d'; ctx.font = '700 20px Inter, "DejaVu Sans", sans-serif'; ctx.fillText(t.toFixed(2), x + 6, y + h - 6);
    }
    images.push(`data:image/png;base64,${c.toBuffer('image/png').toString('base64')}`);
  }
  return { images, every };
}

const stretch = (what: string, spot = false) => ({ type: 'object', required: ['from', 'to', ...(spot ? ['x', 'y'] : [])], description: what, properties: { from: { type: 'number' }, to: { type: 'number' }, ...(spot ? { x: { type: 'number', description: '0 left, 1 right edge of the WHOLE picture' }, y: { type: 'number', description: '0 top, 1 bottom' } } : {}) } });
const editSchema = (faces: string[], template: string) => ({
  type: 'object', required: ['what_happens', 'start', 'end', 'hits', 'counter', 'hitSound', 'captions', 'skips', 'focus', 'title', ...(template === TEASER ? ['teaser'] : template === REPLAY ? ['replay'] : [])],
  properties: {
    ...(template === TEASER ? { teaser: stretch('the 0.7 to 1.4 seconds of the recording shown first') } : template === REPLAY ? { replay: stretch('the 0.7 to 1.5 seconds of the recording shown again at half speed', true) } : {}),
    what_happens: { type: 'string', description: 'first, for yourself: what really happens, with times, only what the frames show' },
    start: { type: 'number' }, end: { type: 'number' },
    hits: { type: 'array', items: { type: 'number' }, description: 'the time of the FIRST frame in which each payoff has just happened (the kill, the save, the fall), at most 8' },
    counter: { type: 'boolean', description: 'show one slot per hit that fills as they land (only when the hits are the same kind of thing)' },
    hitSound: { type: 'string', enum: SFX },
    captions: { type: 'array', items: { type: 'object', required: ['t', 'text', 'sound'], properties: { t: { type: 'number' }, text: { type: 'string', description: 'max 7 words; put *stars* around the words to colour' }, sound: { type: 'string', enum: SFX }, say: { type: 'string', enum: SAYS, description: 'pop = all at once, build = word by word, wait = the *starred* last words come a beat after the rest, flat = small and deadpan' }, gap: { type: 'number', description: 'for wait: the beat before the starred words, 0.25-1.4 s' } } } },
    ...(faces.length ? { reactions: { type: 'array', items: { type: 'object', required: ['t', 'face', 'at', 'move', 'sec', 'sound'], properties: { t: { type: 'number' }, face: { type: 'string', enum: faces }, at: { type: 'string', enum: PLACES }, move: { type: 'string', enum: MOVES }, sec: { type: 'number' }, sound: { type: 'string', enum: SFX } } }, description: 'faces thrown on screen, at most 6' } } : {}),
    punches: { type: 'array', items: { type: 'object', required: ['t', 'x', 'y', 'zoom', 'gray', 'hold', 'sound'], properties: { t: { type: 'number' }, x: { type: 'number', description: '0 left, 1 right edge of the WHOLE picture' }, y: { type: 'number', description: '0 top, 1 bottom' }, zoom: { type: 'number', description: '1.2-3.5' }, gray: { type: 'boolean' }, hold: { type: 'number', description: '0.2-1.4 s' }, sound: { type: 'string', enum: SFX } } }, description: 'freeze zooms, at most 4' },
    skips: { type: 'array', items: { type: 'object', required: ['from', 'to'], properties: { from: { type: 'number' }, to: { type: 'number' } } }, description: 'dead time to cut out' },
    focus: { type: 'array', items: { type: 'object', required: ['t', 'x'], properties: { t: { type: 'number' }, x: { type: 'number' } } }, description: 'where the crop looks over time (0 left edge, 0.5 middle, 1 right edge of the whole picture)' },
    title: { type: 'string', description: 'the title, corrected if the frames show it was wrong; max 70 characters' },
  },
});

/** Second look: Claude sees the whole cut frame by frame and edits it. The first look only chose the moment. */
async function planEdit(channel: Channel, post: Post, c: Choice, clip: ClipPlan, f: Footage, file: string, before?: { edit?: Edit; problems: string }): Promise<{ clip: ClipPlan; title: string }> {
  const dir = join(config.workDir, `edit-${post.id}`);
  try {
    const hard = minSec(c.template, f) === CUT_MIN, min = hard ? CUT_MIN : MIN_SEC;
    // a cut on a scream needs room after the planned end, to choose where exactly it stops
    const last = hard ? Math.min(Number(f.duration) || clip.end, clip.end + 2) : clip.end;
    const { images, every } = await filmstrip(file, clip.start, last, dir);
    const extras = videoExtras(channel), most = Number.isInteger(extras.captions) ? Math.max(0, extras.captions!) : Infinity;
    const faces = facesFor(extras.reactions), db = await loudness(file), sound: string[] = [];
    for (let t = clip.start; t < last - 0.05; t += every) { const part = [...db.slice(Math.floor(t / HOP), Math.max(Math.floor(t / HOP) + 1, Math.floor((t + every) / HOP)))]; sound.push(`${t.toFixed(2)}:${Math.round(Math.max(...part, -90))}`); }
    const e = await askJSON<Partial<Edit> & { start: number; end: number; title: string }>(
      `${instructionsFor('ideator', channel, { family: CLIP_FAMILY })}\n\nTHE CLIP TO EDIT: "${c.title}": ${c.concept}\nRecording: "${f.title}"${f.game ? `, game: ${f.game}` : ''}. The cut runs from ${clip.start}s to ${clip.end}s, layout "${clip.layout}".${f.rules ? `\nTHE CREATOR'S OR CAMPAIGN'S RULES (as binding as the channel's rules):\n"""${f.rules}"""` : ''}${clip.endLine ? `\nAdded after your edit: "${clip.endLine}" over the last 2.4 seconds. Don't write it yourself.` : ''}\n\nFRAMES (images, left to right, top to bottom): the whole cut, one every ${every.toFixed(2)}s, its time in the recording in yellow at the bottom left. Use these times.\nSOUND LEVEL at the same times (dB, higher = louder; a sudden jump is a scream, a bang or a hit): ${sound.join(' ')}${before ? `\n\nTHE LAST EDIT WAS TURNED DOWN: ${JSON.stringify(before.edit)}\nProblems: ${before.problems}` : ''}\n\nTASK: edit this clip so that someone scrolling stops at the first second and stays to the end.\n1. Go through the frames one by one and write down what really happens.\n2. hits: the exact payoffs. Take the first frame that shows each one. Count them carefully: a hit that is not in the frames is a lie.\n3. captions: ${most === Infinity ? '' : `AT MOST ${most} in the whole clip; the rest is cut. `}The first one starts at the start of the cut and makes people need to know how it ends.${most > 1 ? ' Each later one, as many as the channel\'s rules ask for, adds something new right when it happens (a threat, a turn, a reaction).' : ' After it the picture, the zooms and the sounds tell the story.'} Nothing you can't see in the frames: no made-up numbers, distances or misses.\n4. skips: stretches where nothing happens. focus: only when the action leaves the middle.\n5. punches, as much as the channel's rules ask for: each one answers something that just happened in the frames.${Object.keys(faces).length ? ` The same goes for reactions: a face sticker slams, slides or shakes in at the left, right or center, or slowly creeps closer ("full" cuts away to the face alone while the recording waits, 0.5-1.3 s), 0.3 s or more after the thing it answers. FACES: ${Object.entries(faces).map(([k, v]) => `${k} (${v})`).join('; ')}.` : ' Nothing else pops up on the picture.'}\n6. ${hard ? `This is a PERFECTLY CUT clip: it stops dead on the scare, scream or surprise. Set end 0.2 to 1.2 seconds after the sound jumps or the thing appears, never later, so it cuts off in the middle of it, on a frame where the thing is big and clearly visible (some games go dark for an instant first: wait until it is lit). Build-up first: calm, quiet, few captions (one that sets it up, at most one more), no caption on or after the scare, no counter, hits only if something before the end deserves one, and jokes only in the build-up, never in the last 1.5 seconds. Keep it between ${CUT_MIN} and 15 seconds.` : `Tighten start and end if that helps; keep at least ${MIN_SEC} seconds.`}${c.template === TEASER ? '\n7. This is a COLD OPEN. teaser: the instant that makes people ask how it came to this, shown first; then a flash, and the clip plays from its start. Choose frames where the thing is large and clear, and STOP the teaser before the result shows: the danger, never how it ends. It lies near the payoff, at least 3 seconds after the start of the cut, and what follows has to get there quickly: skip what doesn\'t lead to it. The opening line is on screen from the teaser on, so it must fit both.' : c.template === REPLAY ? '\n7. This is an INSTANT REPLAY. replay: the payoff itself, shown once more at half speed right after the end, leaning in on the spot x, y. Choose the stretch in which it can be seen best (from just before the impact to just after it), with the thing large and clear. End the cut about half a second after the payoff: the replay is the ending. A freeze zoom belongs on the thing as it appears, not on the payoff itself, or that is shown three times.' : ''}`,
      editSchema(Object.keys(faces), c.template), `You are the clip editor of "${channel.name}" (niche: ${channel.niche}).`, 4000, { channelId: channel.id, postId: post.id, agent: 'ideator' }, { images });
    let start = num(e.start, clip.start, clip.end, clip.start), end = num(e.end, clip.start, last, clip.end);
    if (end - start < min) { start = clip.start; end = clip.end; }
    const pay = num([...(e.hits ?? [])].at(-1), start, end, num(clip.peak, start, end, end)); // where the payoff is, when the edit forgot to say
    const told = c.template === TEASER ? { teaser: e.teaser ?? { from: pay - 1, to: pay - 0.1 }, replay: undefined } : c.template === REPLAY ? { teaser: undefined, replay: e.replay ?? { from: pay - 0.7, to: pay + 0.6 } } : { teaser: undefined, replay: undefined };
    const edit = cleanEdit({ ...e, ...told, ...(Object.keys(faces).length ? {} : { reactions: [] }), hardEnd: hard, ...(hard ? { counter: false } : {}) }, start, end, min);
    edit.captions = edit.captions.slice(0, most);
    const hook = edit.captions[0] && edit.captions[0].t < start + 1.5 ? edit.captions[0].text.replace(/\*/g, '') : clip.hook;
    return { clip: { ...clip, start, end, peak: num(edit.hits.at(-1), start, end, num(clip.peak, start, end, end)), edit, hook }, title: String(e.title || c.title) };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

export interface Choice {
  pick: number; template: string; start: number; end: number; layout: string; focusX: number; face?: Box;
  title: string; hook: string; caption: string; hashtags: string[]; concept: string; why_viral: string; predicted_score: number;
}
const box = { type: 'object', properties: { x: { type: 'number' }, y: { type: 'number' }, w: { type: 'number' }, h: { type: 'number' } }, required: ['x', 'y', 'w', 'h'] };
const choiceSchema = (ids: string[]) => ({
  type: 'object', required: ['pick', 'template', 'start', 'end', 'layout', 'focusX', 'title', 'hook', 'caption', 'hashtags', 'concept', 'why_viral', 'predicted_score'],
  properties: {
    pick: { type: 'number', description: 'number of the moment to clip, or 0 if none of these would make a good video' },
    template: { type: 'string', enum: ids, description: 'the format that says honestly what kind of moment it is' },
    start: { type: 'number', description: 'seconds in the recording; a little before the build-up' },
    end: { type: 'number', description: 'seconds in the recording; just after the payoff' },
    layout: { type: 'string', enum: LAYOUTS }, focusX: { type: 'number', description: '0 = left edge, 0.5 = middle, 1 = right edge: where the action is' },
    face: { ...box, description: 'only for layout stack: the face camera, as fractions (0-1) of the frame' },
    title: { type: 'string', description: 'max 70 characters' }, hook: { type: 'string', description: 'text drawn over the first 3 seconds, max 8 words, or "" for no text' },
    caption: { type: 'string' }, hashtags: { type: 'array', items: { type: 'string' } },
    concept: { type: 'string', description: 'what happens in the clip, in one sentence' }, why_viral: { type: 'string' }, predicted_score: { type: 'number' },
  },
});

const num = (v: unknown, lo: number, hi: number, d: number) => { const x = Number(v); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };

/** Claude's choice made safe to render: the cut stays around the moment, the crop inside the picture, the credit always there. */
export function toPlan(c: Choice, m: Moment, f: Footage): ClipPlan {
  const total = Number(f.duration ?? m.end);
  let start = num(c.start, Math.max(0, m.start - 8), Math.max(0, m.peak - 2), m.start);
  const min = minSec(c.template, f), after = min === CUT_MIN ? 0.1 : 1.5;
  let end = num(c.end, Math.min(total, m.peak + after), Math.min(total, m.end + 10), m.end);
  if (end - start > MAX_SEC) start = end - MAX_SEC;
  if (end - start < min) start = Math.max(0, end - min);
  if (end - start < min) end = Math.min(total, start + min);
  let layout: Layout = LAYOUTS.includes(c.layout as Layout) ? (c.layout as Layout) : 'square';
  let face: Box | undefined;
  if (layout === 'stack') {
    const w = num(c.face?.w, 0, 0.6, 0), h = num(c.face?.h, 0, 0.8, 0);
    if (w >= 0.08 && h >= 0.08) face = { w, h, x: num(c.face?.x, 0, 1 - w, 0), y: num(c.face?.y, 0, 1 - h, 0) };
    else layout = 'square'; // no usable face camera
  }
  const r = (x: number) => Math.round(x * 100) / 100;
  return {
    footage: f.id, url: f.url, start: r(start), end: r(end), peak: m.peak, layout, focusX: num(c.focusX, 0, 1, 0.5), face,
    hook: String(c.hook ?? '').trim().split(/\s+/).slice(0, 8).join(' ').slice(0, 60) || undefined,
    endLine: f.end_line?.trim().slice(0, 60) || undefined,
    logo: f.logo_url?.trim() || undefined, game: f.game?.trim() || undefined,
    credit: f.permission === 'own' ? undefined : f.creator!.trim().slice(0, 40), caption: captionLines(f), pay: payOf(f),
  };
}

export function toIdea(c: Choice, clip: ClipPlan): { idea: Idea; spec: SimSpec } {
  const title = String(c.title || c.concept).slice(0, 90);
  const spec: SimSpec = {
    template: c.template, seed: 1, durationSec: timeline(clip.start, clip.end, cleanEdit(clip.edit, clip.start, clip.end, clip.edit?.hardEnd ? CUT_MIN : undefined), clip.endLine).duration, hook: clip.hook ?? title, competitors: [], custom: { clip },
    palette: { bg: '#000000', fg: '#ffffff', accent: '#ffffff' }, twist: { kind: 'none', atSec: 10, banner: '' }, params: {}, endCard: '', sound: { scale: 'pentatonic', root: 62 },
  };
  return { idea: { title, concept: c.concept, why_viral: c.why_viral, predicted_score: num(c.predicted_score, 0, 100, 50), caption: String(c.caption ?? ''), hashtags: Array.isArray(c.hashtags) ? c.hashtags.slice(0, 6).map(String) : [], spec }, spec };
}

/** The moment a cut was made from. An edit moves the cut's start, end and peak, so it is recognised by what they share. */
export function momentOf(moments: Moment[], cut: { start: number; end: number }): Moment | undefined {
  const shared = (m: Moment) => Math.min(m.end, cut.end) - Math.max(m.start, cut.start);
  return moments.filter((m) => shared(m) > 0).sort((a, b) => shared(b) - shared(a))[0];
}

/** The next clip for this slot. `redo` = the reviewer turned the last try down: its own moment is edited again first, and only
 *  when the moment itself is the problem another one is looked for. Throws NoFootage when there is none. */
export async function planClip(channel: Channel, post: Post, run: Run, redo?: { idea: Idea; spec: SimSpec; problems: string }): Promise<{ idea: Idea; spec: SimSpec }> {
  const [{ windows, last, recent, titles, formats, made }, live, vault, lessons] = await Promise.all([usedWindows(channel, post.id), liveFormats(channel), loadVault(channel).catch(() => []), lessonsFor(channel)]);
  if (!live.length) throw new Error(`${channel.name} has no clip formats in rotation`);
  const before = redo && clipOf(redo.spec);
  const { data: own } = await db.from('post_iterations').select('spec').eq('post_id', post.id);
  // when another moment is needed, every one tried for this post is out (the turned-down one gets its second chance before that, below)
  const mine = (own ?? []).map((r: any) => clipOf(r.spec ?? {})).filter((c): c is ClipPlan => !!c);
  const taken: Window[] = [...windows, ...mine, ...(before ? [before] : [])];
  const rows = must(await db.from('footage').select('*').eq('channel_id', channel.id).in('status', ['new', 'ready']).order('created_at')) as Footage[];
  // the recording being redone first, then the game that hasn't been on for the longest, so games and campaigns take turns
  const { data: seen } = recent.length ? await db.from('footage').select('id,game').in('id', [...new Set(recent)]) : { data: [] };
  const gameOf = new Map((seen ?? []).map((f) => [f.id as string, f.game as string | null]));
  const games = ((channel.style as any)?.strategy?.games ?? []) as GameResult[]; // a game that does well comes back a little sooner
  const since = (f: Footage) => { const n = recent.findIndex((id) => f.game != null && gameOf.get(id) === f.game); return gameTurn(n < 0 ? null : n, games.find((g) => g.game === f.game)); };
  const order = [...rows].sort((a, b) => Number(b.id === before?.footage) - Number(a.id === before?.footage) || since(b) - since(a) || (a.game ?? '').localeCompare(b.game ?? '') || Number(a.id === last) - Number(b.id === last));
  const playbook = (channel.style as any)?.strategy?.playbook;
  /** Shows Claude some moments; the one it picks comes back planned and edited. `again` = the turned-down moment, on its own. */
  const look = async (looks: Look[], again = false): Promise<{ idea: Idea; spec: SimSpec } | null> => {
    const dir = join(config.workDir, `look-${post.id}`), files = [...new Set(looks.map((l) => l.f))], many = files.length > 1;
    const about = (f: Footage) => `"${f.title}"${f.creator ? ` by ${f.creator}` : ''}${f.game ? `, game: ${f.game}` : ''}, ${length(Number(f.duration))}`;
    const rules = [...new Set(files.map((f) => f.rules).filter(Boolean))], own = [...new Set(files.flatMap(captionLines))].join(' | '), ends = [...new Set(files.map((f) => f.end_line?.trim()).filter(Boolean))];
    // a clip that must close with a line can't stop dead, so that kind isn't offered for it
    const fits = ends.length ? live.filter((x) => x.def.id !== CUT) : live, kinds = fits.length ? fits : live, all = kinds.reduce((n, x) => n + x.weight, 0) || 1; // shares are among the kinds on offer
    const goal = again ? null : redo ? redo.spec.template : slotFormat(kinds.map((x) => ({ id: x.def.id, weight: x.weight, faded: x.row?.status === 'faded' })), formats, made), aim = kinds.find((x) => x.def.id === goal)?.def;
    let c: Choice;
    try {
      c = await askJSON<Choice>(
        `${instructionsFor('ideator', channel, { family: CLIP_FAMILY })}\n\nLEARNED - LESSONS FROM REVIEWING PAST VIDEOS:\n${lessonsText(lessons)}${playbook ? `\n\nLEARNED - PLAYBOOK: do: ${(playbook.do ?? []).join(' | ')}. Avoid: ${(playbook.dont ?? []).join(' | ')}` : ''}\n\n${briefing(vault, live)}\n\nFORMATS (kinds of moments, and ways to tell one; the share says how much this channel wants of each, so between two equally good moments take the bigger share):\n${kinds.map((x) => `[${Math.round((x.weight / all) * 100)}%] ${catalog([x.def])}`).join('\n')}${aim ? `\n\nTHIS SLOT TESTS: ${aim.id} (${aim.label}). The channel compares formats, and each one needs a fair number of tries. Use it when at least one good moment honestly fits it. Only when none does, take the format that fits the best moment: a good clip in another format beats a forced one.` : ''}\n\n${many ? 'THE RECORDINGS: several short ones, one moment each (named below)' : `THE RECORDING: ${about(files[0])}`}.${rules.length ? `\nTHE CREATOR'S OR CAMPAIGN'S RULES (as binding as the channel's rules):\n"""${rules.join('\n---\n')}"""` : ''}\nAdded to the caption for you (don't write these yourself): ${own || 'nothing'}${ends.length ? `\nDrawn over the last seconds for you: "${ends.join('" or "')}"` : ''}\n\nMOMENTS (image: one row per moment in this order, six frames each from its start to its end):\n${looks.map(({ m, f }, i) => `${i + 1}. ${many ? `${about(f)}: ` : ''}${m.start}s to ${m.end}s, peak at ${m.peak}s, score ${m.score}: ${m.why}`).join('\n')}\n\nTITLES ALREADY USED: ${titles.join(' | ') || '(none)'}\n${post.origin === 'user' && post.prompt ? `\nTHE OWNER'S BRIEF FOR THIS VIDEO: """${post.prompt}"""\n` : ''}${redo ? `\nTHE LAST TRY WAS TURNED DOWN. It was "${redo.idea.title}", ${JSON.stringify(before)}. Problems: ${redo.problems}\n${again ? 'The moment above is the one it was made from. If another cut, crop, layout, format, text, zoom, sound or title can fix every problem, pick 1 and plan it that way. If the moment itself is the problem (what happens in it), pick 0: another moment is looked for.' : 'That moment is out. Pick one that doesn\'t have these problems.'}\n` : ''}\nTASK: pick the one moment that makes the best stand-alone short, and plan its cut (you edit it in the next step). Someone who never saw the recording must get it. You can't hear the sound, so only claim what the frames show. If none is good enough, pick 0.`,
        choiceSchema(kinds.map((x) => x.def.id)), `You are the clip editor of "${channel.name}" (niche: ${channel.niche}).`, 3000,
        { channelId: channel.id, postId: post.id, agent: 'ideator' }, { images: [sheet(looks, dir)] });
    } finally { rmSync(dir, { recursive: true, force: true }); }
    const l = looks[Math.round(Number(c.pick)) - 1];
    if (l) {
      const r = await planEdit(channel, post, c, toPlan(c, l.m, l.f), l.f, l.file, again ? { edit: before!.edit, problems: redo!.problems } : undefined);
      await run.log(`Edited "${r.title}": ${r.clip.edit!.hits.length} hits, ${r.clip.edit!.captions.length} captions`, 'info', { edit: r.clip.edit });
      if (aim) await run.log(c.template === aim.id ? `This slot tests the format ${aim.label}` : `This slot was for ${aim.label}, but no good moment fitted it`);
      // no usable stretch to show first or again: it is an ordinary clip, so it isn't judged as that format
      const plain = (c.template === TEASER && !r.clip.edit!.teaser) || (c.template === REPLAY && !r.clip.edit!.replay);
      return toIdea({ ...c, title: r.title, ...(plain ? { template: 'clip_wild' } : {}) }, r.clip);
    }
    for (const x of looks) x.m.skip = true;
    for (const f of files) await save(f.id, { moments: f.moments, ...((f.moments ?? []).every((m) => m.skip) ? { status: 'used_up' as const } : {}) });
    await run.log(again ? 'Another edit can\'t fix this moment, so a different one is needed' : `None of the ${looks.length} moments shown were good enough`);
    return null;
  };
  const broken: string[] = []; // why recordings couldn't be opened, so the error says that instead of "add more"
  /** The recording on disk with its moments found, or null when it can't be used. */
  const open = async (f: Footage): Promise<string | null> => {
    const no = permissionProblem(f);
    if (no) { f.status = 'error'; await save(f.id, { status: 'error', error: `Not used: ${no}` }); await run.log(`Skipped "${f.title}": ${no}`, 'warn'); return null; }
    try {
      const file = await fetchFootage(f.url);
      if (!f.moments) {
        await run.log(`Listening through "${f.title}" for moments`);
        const r = await findMoments(file);
        Object.assign(f, { ...r, status: r.moments.length ? 'ready' : 'used_up' });
        await save(f.id, { duration: r.duration, moments: r.moments, status: f.status, error: null });
        await run.log(`Found ${r.moments.length} moments in ${length(r.duration)} of "${f.title}"`, 'info', { moments: r.moments });
      }
      return file;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      f.status = 'error';
      await save(f.id, { status: 'error', error: msg.slice(0, 400) });
      broken.push(msg);
      await run.log(`"${f.title}" can't be used: ${msg}`, 'warn');
      return null;
    }
  };
  if (before) {
    // its recording may be marked used up by now, often because this very post took its last moment: that doesn't count against it
    const f = rows.find((r) => r.id === before.footage) ?? (must(await db.from('footage').select('*').eq('id', before.footage).eq('channel_id', channel.id).eq('status', 'used_up')) as Footage[])[0];
    const m = f && momentOf(f.moments ?? [], before), file = m && await open(f);
    if (m && file) { const r = await look([{ m, f, file }], true); if (r) return r; }
  }
  let short: Look[] = []; // ready-made clips wait here, so Claude picks the best of several and not the first one
  for (const f of order) {
    if (f.status === 'error') continue; // couldn't be opened just now
    const file = await open(f);
    if (!file) continue;
    const free = () => unused(f.moments ?? [], taken.filter((w) => w.footage === f.id)).slice(0, PER_LOOK).map((m) => ({ m, f, file }));
    if (Number(f.duration) <= SHORT) {
      const one = free();
      if (!one.length) { await save(f.id, { status: 'used_up' }); continue; }
      // only clips of the same game are compared: another game has its own rules and closing line
      if (short.length && short[0].f.game !== f.game) { const r = await look(short); if (r) return r; short = []; }
      short.push(...one);
      if (short.length >= PER_LOOK) { const r = await look(short); if (r) return r; short = []; }
      continue;
    }
    for (let k = 0; k < LOOKS; k++) {
      const batch = free();
      if (!batch.length) { await save(f.id, { status: 'used_up' }); break; }
      const r = await look(batch);
      if (r) return r;
    }
  }
  if (short.length) { const r = await look(short); if (r) return r; }
  if (broken.length) throw new Error(`${broken.length} recording${broken.length > 1 ? 's' : ''} couldn't be opened, and the others have no moments left. ${broken[0]}`);
  throw new NoFootage();
}
