import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { db, must, type Channel, type Post } from '../src/db.js';
import { produce } from '../src/agents/producer.js';
import { changes, undoNewsEdit } from '../src/news/edits.js';
const SRC = '2d17827b-363b-48c5-888c-4008f154f986', OUT = 'edittest/out', FAR = '2027-06-01T01:00:00.000Z';
mkdirSync(OUT, { recursive: true });
const src = must(await db.from('posts').select('*').eq('id', SRC).single()) as any, ch = must(await db.from('channels').select('*').eq('id', src.channel_id).single()) as Channel;
const { data: c0, error } = await db.from('posts').insert({ channel_id: src.channel_id, origin: 'user', status: 'rendering', locked_by: 'edit-test', title: `[test copy] ${src.title}`, hook: src.hook, caption: src.caption, hashtags: src.hashtags, idea: src.idea, spec: src.spec, predicted_score: src.predicted_score, video_url: src.video_url, thumbnail_url: src.thumbnail_url, review: src.review, reviewed_at: src.reviewed_at, scheduled_for: FAR, priority: 0 }).select('*').single(); if (error) throw error;
const id = (c0 as any).id as string; console.log('copy', id);
const get = async () => must(await db.from('posts').select('*').eq('id', id).single()) as any;
const report: any[] = [];
for (const [name, notes] of JSON.parse(process.env.TESTS!) as [string, string][]) {
  const before = await get(), t0 = Date.now(); await db.from('worker_state').upsert({ key: `news:edit:${id}`, value: { notes, was: 'scheduled' } });
  await db.from('posts').update({ status: 'rendering', locked_by: 'edit-test' }).eq('id', id);
  let err = ''; try { await produce(ch, { ...before, status: 'ideating' } as Post); } catch (e) { err = `${(e as Error).name}: ${(e as Error).message}`; if (!(await undoNewsEdit(id, e))) err += ' (NOT UNDONE)'; }
  const after = await get(), a = before.spec.custom.news, b = after.spec.custom.news;
  const runs = must(await db.from('agent_runs').select('agent,status,summary,started_at,finished_at').eq('post_id', id).gte('started_at', new Date(t0).toISOString()).order('started_at')) as any[] | null;
  const r = { name, notes, err, minutes: (Date.now() - t0) / 60000, steps: (runs ?? []).map((x) => `${x.agent} ${((Date.parse(x.finished_at) - Date.parse(x.started_at)) / 60000).toFixed(1)} min ${x.status}: ${String(x.summary).slice(0, 160)}`), changed: a.shots.length === b.shots.length ? changes(a, b, a.shots.map((_: unknown, i: number) => i)) : 'shots added or removed', status: after.status, time_kept: Date.parse(after.scheduled_for) === Date.parse(FAR), text_kept: after.title === before.title && after.caption === before.caption, new_video: before.video_url !== after.video_url, shown: after.error, review: after.review, voice: !!after.spec.custom.voice, open: !!(await db.from('worker_state').select('key').eq('key', `news:edit:${id}`).maybeSingle()).data };
  report.push(r); console.log(JSON.stringify(r, null, 1)); writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1)); writeFileSync(`${OUT}/${name}.json`, JSON.stringify({ before: a, after: b }));
  for (const [k, p] of [['before', before], ['after', after]] as const) { const f = `/tmp/${name}-${k}`; writeFileSync(`${f}.mp4`, Buffer.from(await (await fetch(p.video_url)).arrayBuffer())); execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${f}.mp4`, '-vf', 'scale=360:-2', '-crf', '26', '-c:a', 'aac', `${OUT}/${name}-${k}.mp4`]); if (p.spec.custom.voice) writeFileSync(`${OUT}/${name}-${k}-voice.json`, Buffer.from(await (await fetch(p.spec.custom.voice)).arrayBuffer())); }
}
process.exit(0);
