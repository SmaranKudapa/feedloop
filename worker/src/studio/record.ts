/**
 * Roblox Studio only runs on the owner's PC, so a finished skit waits there to be recorded:
 *
 *   worker_state "studio:record:<post>" = { status: 'waiting', title, code (the ModuleScript), hash, kit, dur, pieces, seconds of note... }
 *   -> the recorder (docs/studio-recorder.md, a scheduled Claude task on the owner's computer) plays it in Studio, records it, joins the
 *      pieces with scripts/roblox/finish.py, pushes the file to the branch "skit-take/<post>" and sets status 'recorded'
 *   -> the post goes back in the queue and the worker finishes the video. The branch is deleted once the video is approved or dropped.
 *
 * While it waits the post is 'rendering', held by "roblox-studio", so no worker picks it up and nobody calls it stuck.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { db, type Channel, type Post } from '../db.js';
import { report } from '../health.js';
import { KIT_VERSION, moduleOf, pieces, sh, studioPython, type Film, type SkitLine } from '../render/studio/skit.js';
import type { StudioPlan } from '../render/studio/render.js';

export const RECORDER = 'roblox-studio';
export const REPO = process.env.GITHUB_REPO || 'SmaranKudapa/feedloop';
export const recordKey = (post: string) => `studio:record:${post}`;
const VOICE_FILE = 'diggy-voices.tar';
const voicesKey = (post: string) => `studio:voices:${post}`;
export interface Recording { status: 'waiting' | 'recorded'; title: string; post: string; channel: string; code: string; hash: string; kit: string; dur: number; pieces: number[]; branch: string; asked_at: string; tries: number; note?: string; take?: { sha: string; at: string } }
export const readKey = async <T,>(k: string): Promise<T | null> => ((await db.from('worker_state').select('value').eq('key', k).maybeSingle()).data as any)?.value ?? null;
export const writeKey = async (k: string, value: unknown) => { const { error } = await db.from('worker_state').upsert({ key: k, value, updated_at: new Date().toISOString() }); if (error) throw new Error(`Couldn't save the skit's progress: ${error.message}`); };

/** Thrown when a skit is ready and has to be recorded on the PC first. */
export class StudioWait extends Error { constructor(title: string) { super(`"${title}" is ready and waits to be recorded in Roblox Studio on your PC.`); this.name = 'StudioWait'; } }
export const isStudioWait = (e: unknown) => (e as any)?.name === 'StudioWait';

export async function askForRecording(channel: Channel, post: Post, film: Film, title: string, note?: string): Promise<never> {
  const { code, hash } = await moduleOf(film), was = await readKey<Recording>(recordKey(post.id));
  await writeKey(recordKey(post.id), { status: 'waiting', title, post: post.id, channel: channel.id, code, hash, kit: KIT_VERSION, dur: film.dur, pieces: pieces(film.dur), branch: `skit-take/${post.id.slice(0, 8)}`, asked_at: new Date().toISOString(), tries: (was?.tries ?? 0) + 1, note } satisfies Recording);
  throw new StudioWait(title);
}
/** The recording was broken: the same skit goes back on the list. */
export async function recordAgain(postId: string, why: string): Promise<never> { const r = await readKey<Recording>(recordKey(postId)); if (!r) throw new Error(`The recording is broken (${why}) and its request is gone`); const { take: _, ...rest } = r; await writeKey(recordKey(postId), { ...rest, status: 'waiting', asked_at: new Date().toISOString(), note: `Record it again: ${why}` }); throw Object.assign(new StudioWait(r.title), { fromRender: true }); }
/** What index.ts does with a post that waits. */
export const holdPost = (post: Post, title?: string) => db.from('posts').update({ status: 'rendering', locked_by: RECORDER, ...(title ? { title } : {}) }).eq('id', post.id);

/** The recording asked for with exactly this code, or null. */
export async function recordingOf(postId: string, film: Film): Promise<Recording | null> { const r = await readKey<Recording>(recordKey(postId)); return r?.status === 'recorded' && r.take && r.hash === (await moduleOf(film)).hash ? r : null; }

/** Puts recorded skits back in line, and tells the owner when they wait for long. */
export async function watchRecordings(channel: Channel) {
  const { data } = await db.from('worker_state').select('key,value').like('key', 'studio:record:%'); const mine = ((data ?? []) as { key: string; value: Recording }[]).filter((r) => r.value?.channel === channel.id);
  for (const r of mine) {
    const { data: p } = await db.from('posts').select('id,status,locked_by').eq('id', r.value.post).maybeSingle();
    if (!p || ['published', 'rejected'].includes((p as any).status)) { await forgetTake(r.value.post); continue; }
    if (r.value.status === 'recorded' && (p as any).locked_by === RECORDER) await db.from('posts').update({ status: 'queued', locked_by: null, priority: 5 }).eq('id', r.value.post);
  }
  const waiting = mine.filter((r) => r.value.status === 'waiting'), oldest = Math.min(...waiting.map((r) => Date.parse(r.value.asked_at)));
  if (waiting.length && Date.now() - oldest > 36 * 3600_000) void report(`studio-recorder:${channel.id}`, 'Recording', 'warn', `${channel.name}: ${waiting.length} skit${waiting.length > 1 ? 's are' : ' is'} waiting to be recorded in Roblox Studio (${waiting.map((r) => r.value.title).slice(0, 3).join(', ')}).`, 'They are recorded on your PC once a day. Leave the PC on with the Claude app open, or tell Claude "record the skits".', channel.id);
  else void report(`studio-recorder:${channel.id}`, 'Recording', 'ok', waiting.length ? `${channel.name}: ${waiting.length} skit${waiting.length > 1 ? 's' : ''} ready for the next recording.` : `${channel.name}: nothing is waiting to be recorded.`, undefined, channel.id);
}

// ---- the voices are made before the animation (it is timed to them), so they are kept until the video is done
export async function makeVoices(postId: string, lines: SkitLine[], dir: string, only?: string[]): Promise<Record<string, { dur: number; words: number[]; match: number; heard: string }>> {
  // his real voice: only in the private bucket, never in the (public) repo
  mkdirSync(dir, { recursive: true }); const job = join(dir, 'job.json'), out = join(dir, 'v'), tar = process.env.STUDIO_VOICES || join(dir, 'voices.tar');
  if (!process.env.STUDIO_VOICES) { const { data, error } = await db.storage.from('private').download(VOICE_FILE); if (error || !data) throw new Error(`The owner's voice recordings are missing (private storage, ${VOICE_FILE})`); writeFileSync(tar, Buffer.from(await data.arrayBuffer())); }
  try { writeFileSync(job, JSON.stringify({ voices: tar, lines: only ? lines.filter((l) => only.includes(l.id)) : lines })); await sh(await studioPython(), ['voice.py', job, out], 60 * 60_000); } finally { if (!process.env.STUDIO_VOICES) rmSync(tar, { force: true }); }
  const info = JSON.parse(readFileSync(join(out, 'voice.json'), 'utf8')), kept = (only && (await readKey<any>(voicesKey(postId)))) || { files: {}, info: {} };
  for (const f of readdirSync(out).filter((x) => x.endsWith('.wav'))) { const o = join(out, f.replace(/wav$/, 'ogg')); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(out, f), '-c:a', 'libopus', '-b:a', '96k', o]); kept.files[f.slice(0, -4)] = readFileSync(o).toString('base64'); }
  Object.assign(kept.info, info); await writeKey(voicesKey(postId), kept); rmSync(dir, { recursive: true, force: true }); return kept.info;
}

/** Brings the recording and the voices to this machine. The plan only names them (`take` = branch@commit, `voices` = the post). */
export async function fetchTake(p: StudioPlan, dir: string): Promise<{ take: string; voices: string }> {
  const voices = join(dir, 'lines'), v = await readKey<{ files: Record<string, string> }>(voicesKey(p.voices!)); if (!v) throw new Error('The voices of this skit are gone; it has to be planned again'); mkdirSync(voices, { recursive: true });
  for (const [name, b64] of Object.entries(v.files)) { const o = join(voices, `${name}.ogg`); writeFileSync(o, Buffer.from(b64, 'base64')); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', o, '-ar', '48000', '-ac', '1', join(voices, `${name}.wav`)]); rmSync(o); }
  if (p.take!.startsWith('/')) return { take: p.take!, voices };
  const take = join(dir, 'take.mp4'), [branch, sha] = p.take!.split('@'), r = await fetch(`https://raw.githubusercontent.com/${REPO}/${sha || branch}/take.mp4`, { headers: process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {} });
  if (!r.ok) throw new Error(`Couldn't get the recording from ${branch}: HTTP ${r.status}`); writeFileSync(take, Buffer.from(await r.arrayBuffer())); return { take, voices };
}
/** The video is approved or dropped: the recording, the voices and the saved steps can go. */
export async function forgetTake(postId: string) {
  const r = await readKey<Recording>(recordKey(postId)); await db.from('worker_state').delete().in('key', [recordKey(postId), voicesKey(postId), `studio:post:${postId}`]);
  if (r?.branch && process.env.GITHUB_TOKEN) await fetch(`https://api.github.com/repos/${REPO}/git/refs/heads/${r.branch}`, { method: 'DELETE', headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json' } }).catch(() => {});
}
export const scratch = (name: string) => mkdtempSync(join(tmpdir(), `skit-${name}-`));
