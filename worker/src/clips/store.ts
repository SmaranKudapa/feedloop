/**
 * Plans gameplay clips: picks a recording we may use, finds its moments (once), lets Claude look at the best unused
 * ones and choose, and turns the choice into a plan the renderer can cut (render/clip.ts).
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { Idea } from '../agents/ideator.js';
import { config } from '../config.js';
import { db, must, type Channel, type Post, type Run } from '../db.js';
import { catalog, CLIP_FAMILY } from '../formats/index.js';
import { liveFormats } from '../formats/lifecycle.js';
import { instructionsFor } from '../instructions.js';
import { lessonsFor, lessonsText } from '../lessons.js';
import { askJSON } from '../llm.js';
import { clipOf, LAYOUTS, type Box, type ClipPlan, type Layout } from '../render/clip.js';
import type { SimSpec } from '../render/types.js';
import { briefing, loadVault } from '../vault.js';
import { captionLines, fetchFootage, payOf, permissionProblem, type Footage, type Moment } from './footage.js';
import { findMoments } from './moments.js';

const PER_LOOK = 6, LOOKS = 3; // moments Claude sees at once, and how many times it may ask for others
export const MIN_SEC = 8, MAX_SEC = 45;

const length = (sec: number) => (sec < 90 ? `${Math.round(sec)} seconds` : `${Math.round(sec / 60)} minutes`);
const save = async (id: string, patch: Partial<Footage>) => must(await db.from('footage').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id).select('id'));

/** Is there anything left to clip? Without it the planner queues nothing (index.ts). */
export async function hasFootage(channel: Channel): Promise<boolean> {
  const { count } = await db.from('footage').select('id', { count: 'exact', head: true }).eq('channel_id', channel.id).in('status', ['new', 'ready']);
  return (count ?? 0) > 0;
}

export type Window = { footage: string; start: number; end: number };
/** Moments not used by a video yet: a moment is used when a third of it is already in one. */
export function unused(moments: Moment[], used: { start: number; end: number }[]): Moment[] {
  return moments.filter((m) => !m.skip && used.every((u) => Math.min(m.end, u.end) - Math.max(m.start, u.start) < (m.end - m.start) / 3));
}
/** Every stretch this channel's videos already took (rejected tries too, so a bad moment never comes back). */
async function usedWindows(channel: Channel, postId: string): Promise<{ windows: Window[]; last: string | null; titles: string[] }> {
  const posts = must(await db.from('posts').select('id,title,spec').eq('channel_id', channel.id).neq('id', postId).not('spec->custom->clip', 'is', null).order('created_at', { ascending: false }).limit(500)) as { id: string; title: string | null; spec: SimSpec }[];
  const { data: tries } = await db.from('post_iterations').select('spec,posts!inner(channel_id)').eq('posts.channel_id', channel.id).order('created_at', { ascending: false }).limit(300);
  const windows = [...posts, ...((tries ?? []) as unknown as { spec: SimSpec }[])].map((r) => clipOf(r.spec ?? {})).filter((c): c is ClipPlan => !!c).map(({ footage, start, end }) => ({ footage, start, end }));
  return { windows, last: posts.length ? clipOf(posts[0].spec)?.footage ?? null : null, titles: posts.slice(0, 20).map((p) => p.title ?? '').filter(Boolean) };
}

/** Rows of six frames, one row per moment, so Claude sees what happens and where the action and the face camera are. */
function sheet(file: string, moments: Moment[], dir: string): string {
  mkdirSync(dir, { recursive: true });
  moments.forEach((m, r) => {
    for (let k = 0; k < 6; k++) {
      const t = m.start + ((m.end - m.start) * (k + 0.5)) / 6;
      execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', t.toFixed(2), '-i', file, '-frames:v', '1', '-vf', 'scale=320:180:force_original_aspect_ratio=decrease,pad=320:180:(ow-iw)/2:(oh-ih)/2', join(dir, `m-${String(r * 6 + k).padStart(3, '0')}.png`)]);
    }
  });
  const out = join(dir, 'sheet.png');
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', join(dir, 'm-%03d.png'), '-vf', `tile=6x${moments.length}:padding=6:color=white`, '-frames:v', '1', out]);
  return `data:image/png;base64,${readFileSync(out).toString('base64')}`;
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
  let end = num(c.end, Math.min(total, m.peak + 1.5), Math.min(total, m.end + 10), m.end);
  if (end - start > MAX_SEC) start = end - MAX_SEC;
  if (end - start < MIN_SEC) start = Math.max(0, end - MIN_SEC);
  if (end - start < MIN_SEC) end = Math.min(total, start + MIN_SEC);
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
    credit: f.permission === 'own' ? undefined : f.creator!.trim().slice(0, 40), caption: captionLines(f), pay: payOf(f),
  };
}

export function toIdea(c: Choice, clip: ClipPlan): { idea: Idea; spec: SimSpec } {
  const title = String(c.title || c.concept).slice(0, 90);
  const spec: SimSpec = {
    template: c.template, seed: 1, durationSec: clip.end - clip.start, hook: clip.hook ?? title, competitors: [], custom: { clip },
    palette: { bg: '#000000', fg: '#ffffff', accent: '#ffffff' }, twist: { kind: 'none', atSec: 10, banner: '' }, params: {}, endCard: '', sound: { scale: 'pentatonic', root: 62 },
  };
  return { idea: { title, concept: c.concept, why_viral: c.why_viral, predicted_score: num(c.predicted_score, 0, 100, 50), caption: String(c.caption ?? ''), hashtags: Array.isArray(c.hashtags) ? c.hashtags.slice(0, 6).map(String) : [], spec }, spec };
}

/** The next clip for this slot. `redo` = the reviewer turned the last try down. */
export async function planClip(channel: Channel, post: Post, run: Run, redo?: { idea: Idea; spec: SimSpec; problems: string }): Promise<{ idea: Idea; spec: SimSpec }> {
  const [{ windows, last, titles }, live, vault, lessons] = await Promise.all([usedWindows(channel, post.id), liveFormats(channel), loadVault(channel).catch(() => []), lessonsFor(channel)]);
  if (!live.length) throw new Error(`${channel.name} has no clip formats in rotation`);
  const before = redo && clipOf(redo.spec);
  const { data: own } = await db.from('post_iterations').select('spec').eq('post_id', post.id);
  // on a second try the turned-down moment may be cut differently; anything tried before that is out
  const mine = (own ?? []).map((r: any) => clipOf(r.spec ?? {})).filter((c): c is ClipPlan => !!c && c.peak !== before?.peak);
  const taken = [...windows.filter((w) => !(before && w.footage === before.footage && before.peak > w.start && before.peak < w.end)), ...mine];
  const rows = must(await db.from('footage').select('*').eq('channel_id', channel.id).in('status', ['new', 'ready']).order('created_at')) as Footage[];
  // the recording being redone first, then others than the last video's, so the channel isn't one creator in a row
  const order = [...rows].sort((a, b) => Number(b.id === before?.footage) - Number(a.id === before?.footage) || Number(a.id === last) - Number(b.id === last));
  const playbook = (channel.style as any)?.strategy?.playbook;
  const broken: string[] = []; // why recordings couldn't be opened, so the error says that instead of "add more"
  for (const f of order) {
    const no = permissionProblem(f);
    if (no) { await save(f.id, { status: 'error', error: `Not used: ${no}` }); await run.log(`Skipped "${f.title}": ${no}`, 'warn'); continue; }
    let file: string;
    try {
      file = await fetchFootage(f.url);
      if (!f.moments) {
        await run.log(`Listening through "${f.title}" for moments`);
        const r = await findMoments(file);
        Object.assign(f, { ...r, status: r.moments.length ? 'ready' : 'used_up' });
        await save(f.id, { duration: r.duration, moments: r.moments, status: f.status, error: null });
        await run.log(`Found ${r.moments.length} moments in ${length(r.duration)} of "${f.title}"`, 'info', { moments: r.moments });
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await save(f.id, { status: 'error', error: msg.slice(0, 400) });
      broken.push(msg);
      await run.log(`"${f.title}" can't be used: ${msg}`, 'warn');
      continue;
    }
    for (let look = 0; look < LOOKS; look++) {
      const batch = unused(f.moments ?? [], taken.filter((w) => w.footage === f.id)).slice(0, PER_LOOK);
      if (!batch.length) { await save(f.id, { status: 'used_up' }); break; }
      const dir = join(config.workDir, `look-${post.id}`);
      let c: Choice;
      try {
        c = await askJSON<Choice>(
          `${instructionsFor('ideator', channel, { family: CLIP_FAMILY })}\n\nLEARNED - LESSONS FROM REVIEWING PAST VIDEOS:\n${lessonsText(lessons)}${playbook ? `\n\nLEARNED - PLAYBOOK: do: ${(playbook.do ?? []).join(' | ')}. Avoid: ${(playbook.dont ?? []).join(' | ')}` : ''}\n\n${briefing(vault, live)}\n\nFORMATS (kinds of moments; the share says how much this channel wants of each, so between two equally good moments take the bigger share):\n${live.map((x) => `[${Math.round(x.weight * 100)}%] ${catalog([x.def])}`).join('\n')}\n\nTHE RECORDING: "${f.title}"${f.creator ? ` by ${f.creator}` : ''}${f.game ? `, game: ${f.game}` : ''}, ${length(Number(f.duration))}.${f.rules ? `\nTHE CREATOR'S OR CAMPAIGN'S RULES (as binding as the channel's rules):\n"""${f.rules}"""` : ''}\nAdded to the caption for you (don't write these yourself): ${captionLines(f).join(' | ') || 'nothing'}${f.end_line?.trim() ? `\nDrawn over the last 3 seconds for you: "${f.end_line.trim()}"` : ''}\n\nMOMENTS (image: one row per moment in this order, six frames each from its start to its end):\n${batch.map((m, i) => `${i + 1}. ${m.start}s to ${m.end}s, peak at ${m.peak}s, score ${m.score}: ${m.why}`).join('\n')}\n\nTITLES ALREADY USED: ${titles.join(' | ') || '(none)'}\n${post.origin === 'user' && post.prompt ? `\nTHE OWNER'S BRIEF FOR THIS VIDEO: """${post.prompt}"""\n` : ''}${redo ? `\nTHE LAST TRY WAS TURNED DOWN. It was "${redo.idea.title}", ${JSON.stringify(before)}. Problems: ${redo.problems}\nCut that moment differently if that fixes them, or pick another.\n` : ''}\nTASK: pick the one moment that makes the best stand-alone short, and plan its cut. Someone who never saw the recording must get it. You can't hear the sound, so only claim what the frames show. If none is good enough, pick 0.`,
          choiceSchema(live.map((x) => x.def.id)), `You are the clip editor of "${channel.name}" (niche: ${channel.niche}).`, 3000,
          { channelId: channel.id, postId: post.id, agent: 'ideator' }, { images: [sheet(file, batch, dir)] });
      } finally { rmSync(dir, { recursive: true, force: true }); }
      const m = batch[Math.round(Number(c.pick)) - 1];
      if (m) return toIdea(c, toPlan(c, m, f));
      for (const b of batch) b.skip = true;
      await save(f.id, { moments: f.moments });
      await run.log(`None of the ${batch.length} moments shown from "${f.title}" were good enough`);
    }
  }
  if (broken.length) throw new Error(`${broken.length} of ${order.length} recordings couldn't be opened, and the others have no moments left. ${broken[0]}`);
  throw new Error('No good moment is left in this channel\'s footage. Add more on the References tab.');
}
