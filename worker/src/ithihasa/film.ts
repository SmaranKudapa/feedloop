/**
 * Hands a written film to the `film` job of .github/workflows/worker.yml and takes the result back (scripts/ithihasa-deliver.ts).
 * The film job runs code written by Claude, so it has no database or platform keys, and it takes hours without holding up the other channels.
 * A film in the making is a post with status 'rendering' and locked_by 'film'.
 */
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { db, must, Run, type Channel, type Post } from '../db.js';
import { getFormat } from '../formats/index.js';
import { instructionsFor } from '../instructions.js';
import { lessonsFor } from '../lessons.js';
import type { SimSpec } from '../render/types.js';
import { planOf } from './store.js';

export const LOCK = 'film', MAX_TRIES = 3, STALE_H = 9;
export interface FilmBrief { post: string; channel: string; title: string; try: number; plan: any; voice: string; speed: number; rules: string; lessons: string[]; resume?: string; problems?: string[] }
/** One film at a time: the director uses a lot of the owner's Claude plan. */
export async function filmBusy(): Promise<boolean> {
  if (process.env.FILM_BRIEF && existsSync(process.env.FILM_BRIEF)) return true; // already handed one over in this run
  const old = new Date(Date.now() - STALE_H * 3600_000).toISOString();
  await db.from('posts').update({ status: 'queued', locked_by: null }).eq('locked_by', LOCK).eq('status', 'rendering').lt('updated_at', old); // its job died without a word
  const { count } = await db.from('posts').select('id', { count: 'exact', head: true }).eq('locked_by', LOCK).eq('status', 'rendering'); return !!count;
}
export async function handOver(channel: Channel, post: Post, title: string, spec: SimSpec): Promise<boolean> {
  const file = process.env.FILM_BRIEF, out = process.env.GITHUB_OUTPUT; if (!file || !out) throw new Error('Ithihasa films are made in their own GitHub job; this worker is running somewhere else.');
  const e = (spec.custom as any).ithihasa, plan = planOf(spec), tries = Number(e.tries ?? 0) + 1;
  const brief: FilmBrief = { post: post.id, channel: channel.name, title, try: tries, plan, voice: e.voice, speed: e.speed, rules: instructionsFor('reviewer', channel, { format: getFormat(spec.template) }), lessons: (await lessonsFor(channel, spec.template)).map((l) => l.rule), resume: e.resume, problems: e.problems };
  must(await db.from('posts').update({ status: 'rendering', locked_by: LOCK, updated_at: new Date().toISOString(), spec: { ...spec, custom: { ...(spec.custom as object), ithihasa: { ...e, tries } } } }).eq('id', post.id));
  mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(brief)); appendFileSync(out, 'film=true\n');
  const run = await Run.start('renderer', channel.id, post.id, `Sending "${title}" to the film studio${tries > 1 ? ` (try ${tries})` : ''}`);
  await run.ok('The narrator, the director and the critic are at work. A film takes a few hours.'); return true;
}
