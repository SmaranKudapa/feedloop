/**
 * An episode is too much drawing for the machine the worker runs on: it hit GitHub's time limit, and every other channel waited (Dec 30 2026).
 * So the worker only asks for it. Other jobs of the same workflow (worker.yml: toon-voice, toon-draw on eight machines, toon-join) make the video,
 * put it in storage and say so in worker_state "toon:draw:<hash>". Until then the post waits as "rendering", held by "drawing", and wakeDrawn() puts it back in line.
 * What every run drew stays on GitHub for two weeks. worker_state "toon:runs:<post id>" lists those runs, so an edit only draws the shots that changed (scripts/toon/reuse.py).
 */
import { createHash } from 'node:crypto';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { db } from '../../db.js';
import { tidy, type Episode } from './film.js';

/** Bump when the drawing, the sound or the voices change (formats/index.ts RENDER_VERSIONS). */
export const TOON_VERSION = 'toon-4';
export const HELD_BY = 'drawing';
/** A drawing that was asked for this long ago is lost: a run takes about an hour. */
const LOST = 170 * 60_000, TRIES = 3;
export class DrawPause extends Error { constructor(what: string) { super(what); this.name = 'DrawPause'; } }
export const isDrawPause = (e: unknown) => (e as any)?.name === 'DrawPause';
interface Drawing { status: 'asked' | 'drawn' | 'failed'; at: string; tries: number; file?: string; timeline?: unknown; sound?: unknown; voice?: unknown }

/** The same episode always has the same name, also after the database put its keys in another order. */
const sorted = (v: any): any => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, sorted(v[k])])) : v);
export const nameOf = (ep: Episode) => createHash('sha1').update(TOON_VERSION + JSON.stringify(sorted(tidy(ep)))).digest('hex').slice(0, 20);
const key = (name: string) => `toon:draw:${name}`;
const read = async (name: string): Promise<Drawing | null> => ((await db.from('worker_state').select('value').eq('key', key(name)).maybeSingle()).data as any)?.value ?? null;
const lost = (d: Drawing) => d.status === 'asked' && Date.now() - Date.parse(d.at) > LOST;

/** Only where the other jobs exist (on GitHub). Elsewhere the episode is drawn right here. */
export const elsewhere = () => !!(process.env.TOON_BRIEF && process.env.GITHUB_OUTPUT);
let asked = ''; // one episode per run: the workflow has one set of drawing jobs

const runsKey = (postId: string) => `toon:runs:${postId}`;
/** Runs whose pictures this post can use again, and this run added to them. */
async function runsOf(postId?: string): Promise<string[]> {
  if (!postId) return [];
  const was = (((await db.from('worker_state').select('value').eq('key', runsKey(postId)).maybeSingle()).data as any)?.value ?? []) as string[], me = process.env.GITHUB_RUN_ID;
  if (me) await db.from('worker_state').upsert({ key: runsKey(postId), value: [...was.filter((r) => r !== me), me].slice(-8), updated_at: new Date().toISOString() });
  return was.filter((r) => r !== me && /^\d+$/.test(String(r))).slice(-7);
}
/** Puts the finished video in outDir, or asks for it and throws DrawPause. */
export async function fetchDrawn(ep: Episode, outDir: string, postId?: string): Promise<void> {
  const name = nameOf(ep), d = await read(name);
  if (d?.status === 'drawn' && d.file) {
    const { data, error } = await db.storage.from('videos').download(d.file); if (error || !data) throw new Error(`Couldn't fetch the drawn episode: ${error?.message ?? 'nothing there'}`);
    mkdirSync(join(outDir, 'voice'), { recursive: true }); writeFileSync(join(outDir, 'video.mp4'), Buffer.from(await data.arrayBuffer()));
    writeFileSync(join(outDir, 'timeline.json'), JSON.stringify(d.timeline)); writeFileSync(join(outDir, 'sound.json'), JSON.stringify(d.sound)); writeFileSync(join(outDir, 'voice/voice.json'), JSON.stringify(d.voice)); return;
  }
  if (d?.status === 'asked' && !lost(d)) throw new DrawPause('Being drawn on eight machines; it is picked up when it is done.');
  const tries = (d?.tries ?? 0) + 1;
  if (tries > TRIES) { await forgetDrawn(ep); throw new Error(`The drawing machines failed ${TRIES} times. Look at the toon jobs of the last worker runs on GitHub.`); }
  if (asked) throw new DrawPause('Another episode is being drawn; this one is next.');
  const { error } = await db.from('worker_state').upsert({ key: key(name), value: { status: 'asked', at: new Date().toISOString(), tries } satisfies Drawing, updated_at: new Date().toISOString() }); if (error) throw new Error(`Couldn't ask for the drawing: ${error.message}`);
  const file = process.env.TOON_BRIEF!; mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(ep)); writeFileSync(join(dirname(file), 'job.json'), JSON.stringify({ cast: ep.cast, lines: ep.lines, version: TOON_VERSION })); appendFileSync(process.env.GITHUB_OUTPUT!, `toon=${name}\ntoon_tries=${tries}\ntoon_runs=${(await runsOf(postId)).join(' ')}\n`); asked = name;
  throw new DrawPause('Sent to eight machines to be drawn. The other channels go on meanwhile.');
}
/** After the review: the video lives with its post or its iteration now. */
export async function forgetDrawn(ep: Episode): Promise<void> {
  const name = nameOf(ep); await db.storage.from('videos').remove([`work/toon/${name}.mp4`]); await db.from('worker_state').delete().eq('key', key(name));
}
/** Posts whose drawing is done, failed or lost go back in line, first. */
export async function wakeDrawn(): Promise<void> {
  const { data } = await db.from('posts').select('id,spec').eq('status', 'rendering').eq('locked_by', HELD_BY);
  for (const p of (data ?? []) as { id: string; spec: any }[]) {
    const ep = p.spec?.custom?.toon as Episode | undefined, d = ep ? await read(nameOf(ep)) : null;
    // when this run already asked for a drawing, only finished ones are woken: the others would just be told to wait again
    if (!ep || d?.status === 'drawn' || (!asked && (!d || d.status === 'failed' || lost(d)))) await db.from('posts').update({ status: 'queued', locked_by: null, priority: 5 }).eq('id', p.id).eq('locked_by', HELD_BY);
  }
}
