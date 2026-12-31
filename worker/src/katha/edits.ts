/**
 * Changing a film that is already finished. Two things rest on it:
 *  - a finished film stays saved until it is approved, so a run that stops during rendering, review or a fix goes on with THIS film
 *    (before Dec 30 2026 the next run planned a whole new one);
 *  - the owner can ask for a change in his own words (dashboard: Queue, Edit). Only the shots it is about are redrawn, the reviewer checks
 *    that the change is there, and the version from before stays until the new one passes.
 * Both live in worker_state "katha:post:<id>", next to the steps of a film that is still being planned.
 *  - a film the owner made and approved himself can go in the queue: { owner: 'hanumans-leap', idea, slot }. It is rendered from
 *    render/katha/films/<owner>.js and queued as it is: the reviewer doesn't get a say in it.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Idea } from '../agents/ideator.js';
import { db, type Channel, type Post } from '../db.js';
import { readFilm, REFERENCE, tidy, type Film } from '../render/katha/film.js';

/** The post as it was before the owner's change. The film itself is kept as an earlier version (post_iterations). */
export interface Before { status: string; title: string | null; hook: string | null; caption: string | null; hashtags: string[] | null; idea: unknown; predicted_score: number | null; scheduled_for: string | null; reviewed_at: string | null; review: unknown; version?: string }
export interface Finished { idea: Omit<Idea, 'spec'>; film: Film }
/** ask, was: written by the dashboard (what to change, and the post's status until then). fix: what still has to be changed in the finished film. */
export interface EditState { /** The file of a film the owner already approved, the time it goes out, and its texts. */ owner?: string; slot?: string; idea?: Finished['idea']; ask?: string; was?: string; before?: Before; finished?: Finished; fix?: string }

const key = (postId: string) => `katha:post:${postId}`;
const read = async (postId: string) => ((await db.from('worker_state').select('value').eq('key', key(postId)).maybeSingle()).data as any)?.value as EditState | undefined;
export const forgetFilm = async (postId: string) => { await db.from('worker_state').delete().eq('key', key(postId)); };
/** What the owner asked for, while that change is being made. */
export const askedFor = async (postId: string) => (await read(postId))?.ask;
/** The owner made and approved this film himself. */
export const ownersFilm = async (postId: string) => !!(await read(postId))?.owner;
export function openOwners(st: EditState): Finished {
  if (!/^[a-z0-9-]+$/.test(st.owner!) || !st.idea) throw new Error('This film has no file or no texts.');
  return { idea: st.idea, film: tidy({ ...readFilm(join(REFERENCE, '..', `${st.owner}.js`)), ...(existsSync(join(REFERENCE, '..', `${st.owner}.m4a`)) ? { track: st.owner } : {}) }).film };
}
export const asOwner = (ask: string) => `The owner watched the finished film and wants this change: """${ask}"""`;

/** The owner's change, picked up for the first time: remember everything as it is now. */
export async function openEdit(post: Post, st: EditState): Promise<void> {
  const { data } = await db.from('posts').select('*').eq('id', post.id).single(), p = data as any, film = p?.spec?.custom?.katha as Film | undefined;
  if (!film) throw new Error('This video has no saved film to change.');
  const { count } = await db.from('post_iterations').select('id', { count: 'exact', head: true }).eq('post_id', post.id);
  const { data: v, error } = await db.from('post_iterations').insert({ post_id: post.id, attempt: (count ?? 0) + 1, video_url: p.video_url, thumbnail_url: p.thumbnail_url, spec: p.spec, score: p.review?.score ?? null, issues: [] }).select('id').single();
  if (error) throw new Error(`Couldn't keep the version from before the change: ${error.message}`);
  st.before = { status: st.was ?? 'scheduled', title: p.title, hook: p.hook, caption: p.caption, hashtags: p.hashtags, idea: p.idea, predicted_score: p.predicted_score, scheduled_for: p.scheduled_for, reviewed_at: p.reviewed_at, review: p.review, version: (v as any)?.id };
  // the caption's fixed last line is added again when it is saved
  const caption = String(p.caption ?? '').split('\n').filter((l) => !l.startsWith('⚡ Contains flashing images')).join('\n').trim();
  st.finished = { film, idea: { title: p.title ?? film.title, concept: p.idea?.concept ?? '', why_viral: p.idea?.why_viral ?? '', predicted_score: p.predicted_score ?? 50, caption, hashtags: p.hashtags ?? [] } as Finished['idea'] };
  st.fix = asOwner(st.ask!);
}

/** The time a changed film goes out: the one it had, when that hasn't passed and nothing else took it. */
export async function keptSlot(channel: Channel, postId: string): Promise<string | null> {
  const st = await read(postId), at = st?.before?.scheduled_for ?? st?.slot; if (!at || new Date(at).getTime() < Date.now() + 5 * 60_000) return null;
  const { data } = await db.from('posts').select('id').eq('channel_id', channel.id).neq('id', postId).in('status', ['scheduled', 'publishing', 'published']).eq('scheduled_for', at).limit(1);
  return data?.length ? null : at;
}

/** A film that missed its time got a new one behind the others: they all move back instead, so the films go out in the order they were in. */
export async function keepOrder(channel: Channel, postId: string): Promise<void> {
  const { data } = await db.from('posts').select('id,scheduled_for').eq('channel_id', channel.id).eq('status', 'scheduled').eq('post_now', false).not('scheduled_for', 'is', null).order('scheduled_for');
  const line = (data ?? []) as { id: string; scheduled_for: string }[], first = line.find((x) => x.id === postId); if (!first) return;
  const now = [first, ...line.filter((x) => x !== first)]; for (let i = 0; i < now.length; i++) if (now[i].id !== line[i].id) await db.from('posts').update({ scheduled_for: line[i].scheduled_for }).eq('id', now[i].id).eq('status', 'scheduled');
}

/** The change didn't work out: the version from before comes back. False when this wasn't the owner's change. */
export async function undoEdit(postId: string, why: string): Promise<boolean> {
  const b = (await read(postId))?.before; if (!b) return false;
  const { data } = b.version ? await db.from('post_iterations').select('spec,video_url,thumbnail_url').eq('id', b.version).single() : { data: null }, v = data as any; if (!v) return false;
  const { version, ...row } = b;
  const { error } = await db.from('posts').update({ ...row, spec: v.spec, ...(v.video_url ? { video_url: v.video_url, thumbnail_url: v.thumbnail_url } : {}), scheduled_for: b.scheduled_for && new Date(b.scheduled_for).getTime() > Date.now() ? b.scheduled_for : null, locked_by: null, error: `Your change didn't work out, so this is the version from before. ${why}`.slice(0, 600) }).eq('id', postId);
  if (error) return false;
  if (version) await db.from('post_iterations').delete().eq('id', version);
  await forgetFilm(postId); return true;
}
