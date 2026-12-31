// npx tsx --test src/clips/store.test.ts: redoing a turned-down clip when footage runs out. No network: the database and the AI are stand-ins; ffmpeg is real.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, beforeEach, test } from 'node:test';
import type { Channel, Post } from '../db.js';

const dir = mkdtempSync(join(tmpdir(), 'clips-test-')), file = join(dir, 'recording.mp4');
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=10:duration=10', '-f', 'lavfi', '-i', 'sine=duration=10', '-c:v', 'mpeg4', '-c:a', 'aac', '-shortest', file]);
// config.ts reads these when it is loaded, so the modules come after
Object.assign(process.env, { SUPABASE_URL: 'http://127.0.0.1:9', SUPABASE_SERVICE_ROLE_KEY: 'none', LLM_PROVIDER: 'openai', OPENAI_API_KEY: 'none', WORK_DIR: dir, CLIP_LOCAL_FILE: file });
delete process.env.GITHUB_TOKEN;

type Row = Record<string, any>;
let tables: Record<string, Row[]> = {}, ids = 0;
/** Just enough of the database client: filters on plain columns, everything else is ignored. */
function from(name: string) {
  const tests: ((r: Row) => boolean)[] = [];
  let patch: Row | null = null, added: Row[] | null = null, one = false;
  const run = () => {
    const rows = (tables[name] ??= []);
    if (added) { added = added.map((r) => ({ id: `row-${++ids}`, ...r })); rows.push(...added); }
    const hit = added ?? rows.filter((r) => tests.every((t) => t(r)));
    if (patch) for (const r of hit) Object.assign(r, patch);
    const data = structuredClone(hit);
    return { data: one ? data[0] ?? null : data, error: null, count: data.length };
  };
  const plain = (c: string) => !/[.>]/.test(c), q: any = {};
  for (const k of ['select', 'order', 'limit', 'not', 'gte', 'lt', 'like']) q[k] = () => q;
  q.eq = (c: string, v: unknown) => { if (plain(c)) tests.push((r) => r[c] === v); return q; };
  q.neq = (c: string, v: unknown) => { if (plain(c)) tests.push((r) => r[c] !== v); return q; };
  q.in = (c: string, v: unknown[]) => { if (plain(c)) tests.push((r) => v.includes(r[c])); return q; };
  q.single = q.maybeSingle = () => { one = true; return q; };
  q.update = (p: Row) => { patch = p; return q; };
  q.insert = q.upsert = (r: Row | Row[]) => { added = Array.isArray(r) ? r : [r]; return q; };
  q.then = (ok: any, no: any) => Promise.resolve().then(run).then(ok, no);
  return q;
}

const { db } = await import('../db.js');
(db as any).from = from;
const { ideate, revise } = await import('../agents/ideator.js');
const { CLIP_FAMILY, FORMATS } = await import('../formats/index.js');
const { FOOTAGE_HOLD, holdForFootage, isNoFootage, watchFootage } = await import('./store.js');
const { clipOf } = await import('../render/clip.js');

let picks: number[] = [], prompts: string[] = [], aiDown = false;
globalThis.fetch = (async (url: unknown, init?: any) => {
  if (!String(url).includes('api.openai.com')) throw new Error(`unexpected request to ${url}`);
  if (aiDown) return new Response(JSON.stringify({ error: { message: 'the model broke' } }), { status: 400 });
  const body = JSON.parse(init.body), schema = body.tools[0].function.parameters;
  let answer: Row = { what_happens: '', start: 1, end: 9.5, hits: [6], counter: false, hitSound: 'bell', captions: [{ t: 1, text: 'new words', sound: 'none' }], skips: [], focus: [], title: 'Edited again' };
  if (schema.properties.pick) {
    assert.ok(picks.length, 'an unexpected look at moments');
    prompts.push(JSON.stringify(body.messages));
    answer = { pick: picks.shift()!, template, start: 1, end: 9.5, layout: 'square', focusX: 0.5, title: 'Again', hook: '', caption: '', hashtags: [], concept: 'a save', why_viral: '', predicted_score: 60 };
  }
  return new Response(JSON.stringify({ choices: [{ message: { tool_calls: [{ function: { arguments: JSON.stringify(answer) } }] } }] }));
}) as typeof fetch;

const template = FORMATS.find((f) => f.family === CLIP_FAMILY && f.id !== 'clip_cut')!.id;
const channel = { id: 'ch', name: 'Clips', niche: 'games', twist: null, style: { format_family: CLIP_FAMILY }, autopilot: true, posts_per_day: 3, post_times: [], timezone: 'UTC', status: 'active' } as unknown as Channel;
const post = { id: 'post', channel_id: 'ch', origin: 'agent', prompt: null, status: 'ideating' } as unknown as Post;
const recording = (id: string, more: Row = {}): Row => ({ id, channel_id: 'ch', url: `https://example.com/${id}.mp4`, title: id, creator: null, game: 'game', permission: 'own', proof_url: null, rules: null, caption_line: null, paid: false, status: 'ready', error: null, duration: 10, moments: [{ start: 0, end: 10, peak: 6, score: 100, why: 'loud' }], ...more });
const spec = { template, custom: { clip: { footage: 'own', url: '', start: 0, end: 9, peak: 6, layout: 'square', focusX: 0.5, caption: [] } } } as any;
const idea = { title: 'First try', concept: 'a save', why_viral: '', predicted_score: 50, caption: '', hashtags: [], spec } as any;
const verdict = { issues: [{ problem: 'It is not good enough', rule: 'r', severity: 'blocker' }], fix: 'do better' };
const lastRun = () => tables.agent_runs.at(-1)!;

beforeEach(() => {
  picks = []; prompts = []; aiDown = false;
  // the usual case behind the bug: this post took the recording's only moment, so the recording is marked used up
  tables = { posts: [{ ...post, spec }], post_iterations: [{ id: 'it', post_id: 'post', spec }], footage: [recording('own', { status: 'used_up' })] };
});
after(() => rmSync(dir, { recursive: true, force: true }));

test('notes about the edit: the post keeps its own moment, even when it is the last one', async () => {
  picks = [1];
  const r = await revise(channel, post, idea, spec, verdict);
  assert.equal(clipOf(r.spec)!.footage, 'own');
  assert.equal(r.idea.title, 'Edited again');
  assert.equal(clipOf(r.spec)!.edit!.captions[0].text, 'new words');
  assert.equal(lastRun().status, 'succeeded');
});

test('the moment itself is turned down: another one is used, never the same again', async () => {
  tables.footage.push(recording('other'));
  picks = [0, 1];
  const r = await revise(channel, post, idea, spec, verdict);
  assert.equal(clipOf(r.spec)!.footage, 'other');
  assert.match(prompts[1], /That moment is out/);
  assert.equal(tables.footage[0].moments[0].skip, true);
});

test('the moment is turned down and none is left: the post waits, and goes on once there is footage', async () => {
  picks = [0];
  await assert.rejects(revise(channel, post, idea, spec, verdict), isNoFootage);
  assert.equal(lastRun().status, 'succeeded'); // expected, not an agent error
  await holdForFootage(post);
  await watchFootage(channel);
  assert.deepEqual([tables.posts[0].status, tables.posts[0].locked_by], ['rendering', FOOTAGE_HOLD]);
  assert.equal(tables.system_checks.at(-1)!.key, 'footage:ch');
  assert.equal(tables.system_checks.at(-1)!.status, 'error');
  tables.footage.push(recording('fresh', { status: 'new', moments: null, duration: null }));
  await watchFootage(channel);
  assert.deepEqual([tables.posts[0].status, tables.posts[0].locked_by], ['queued', null]);
});

test('a real error is still reported as one', async () => {
  aiDown = true;
  await revise(channel, post, idea, spec, verdict);
  assert.equal(lastRun().status, 'failed');
  assert.match(lastRun().summary, /the model broke/);
  tables.footage.push(recording('other'));
  await assert.rejects(ideate(channel, post), (e) => !isNoFootage(e) && /the model broke/.test((e as Error).message));
  assert.equal(lastRun().status, 'failed');
});
