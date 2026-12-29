/**
 * The `deliver` job of .github/workflows/worker.yml: takes the finished film back into Feedloop. Runs none of the film's code.
 * Good enough: the Reviewer watches it, then it is uploaded and scheduled. Not good enough or unfinished: it goes back in line with
 * what was wrong (its narration and code are kept), up to MAX_TRIES times.   usage: tsx scripts/ithihasa-deliver.ts <brief.json> <film dir>
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { recordLlm, recordRender } from '../src/costs.js';
import { db, must, Run, type Channel, type Post } from '../src/db.js';
import { LOCK, MAX_TRIES, type FilmBrief } from '../src/ithihasa/film.js';
import { settingsOf, planOf } from '../src/ithihasa/store.js';
import { report } from '../src/health.js';
import { recordLessons } from '../src/lessons.js';
import { captionFor, upload } from '../src/agents/producer.js';
import { pause, resetTime } from '../src/limits.js';
import { reviewerOn, reviewVideo } from '../src/agents/reviewer.js';
import { nextSlot, localDay } from '../src/agents/schedule.js';

const [briefPath, dir] = process.argv.slice(2).map((p) => resolve(p)), brief = JSON.parse(readFileSync(briefPath, 'utf8')) as FilmBrief;
const post = must(await db.from('posts').select('*').eq('id', brief.post).single()) as Post & { locked_by: string | null; series_id: string | null };
const channel = must(await db.from('channels').select('*').eq('id', post.channel_id).single()) as Channel, meta = { channelId: channel.id, postId: post.id };
if (post.locked_by !== LOCK) { console.log('This film was changed or removed in the meantime; nothing to do.'); process.exit(0); }
const read = (f: string) => existsSync(join(dir, f)) ? JSON.parse(readFileSync(join(dir, f), 'utf8')) : null, r = read('result.json') ?? { ok: false, error: 'the film job stopped without a result' };
for (const u of read('usage.json') ?? []) await recordLlm('claude-code', (u.in ?? 0) + (u.cached ?? 0) + (u.wrote ?? 0), u.out ?? 0, { ...meta, agent: 'director' }, { fresh: u.in, cache_read: u.cached, cache_write: u.wrote, equiv: u.equiv });
if (r.minutes) await recordRender(r.minutes * 60, meta);
const stamp = Date.now().toString(36), epic = (post.spec?.custom as any)?.ithihasa ?? {}, title = post.title ?? 'the film';
const spec = (more: object) => ({ ...post.spec, custom: { ...post.spec.custom, ithihasa: { ...epic, ...more } } });

/** Back in line (or dropped after the last try), with what was wrong. */
async function again(run: Run, why: string, problems: string[], free = false) {
  const tries = Number(epic.tries ?? 1), last = !free && tries >= MAX_TRIES; let resume = epic.resume; if (existsSync(join(dir, 'state.tgz'))) resume = await upload(join(dir, 'state.tgz'), `films/${post.id}-${stamp}.tgz`, 'application/gzip', meta);
  must(await db.from('posts').update(last ? { status: 'failed', locked_by: null, error: `Didn't pass review after ${tries} tries: ${why}`.slice(0, 900) } : { status: 'queued', locked_by: null, error: null, spec: spec({ resume, problems, tries: free ? tries - 1 : tries }) }).eq('id', post.id));
  await run.ok(last ? `Dropped "${title}" after ${tries} tries: ${why}` : `"${title}" goes back to the studio: ${why}`, { problems, log: existsSync(join(dir, 'log.md')) ? readFileSync(join(dir, 'log.md'), 'utf8').slice(-4000) : undefined });
  if (last) void report(`film:${channel.id}`, 'Video quality', 'warn', `${channel.name}: "${title}" was not good enough after ${tries} tries, so it won't be posted.`, 'Nothing to do: the next story is on its way.', channel.id);
}
if (r.limit) await pause(resetTime(String(r.error))); // everyone waits until the plan resets
const run = await Run.start('reviewer', channel.id, post.id, `The film "${title}" is back from the studio`);
try {
  const video = join(dir, 'film.mp4');
  if (!r.ok || !existsSync(video)) await again(run, r.limit ? 'the Claude plan limit was reached; it goes on where it stopped' : String(r.error ?? 'no film').slice(0, 300), r.limit ? epic.problems ?? [] : [String(r.error ?? '').slice(0, 600)], !!r.limit);
  else {
    const m = r.measured ?? {}, score = Number(r.critic?.score ?? 0), qa = [{ key: 'ithihasa_grounded', label: 'Feet and hooves stay on the ground', value: m.ground ?? 1 }, { key: 'ithihasa_faces', label: 'Faces not covered', value: m.faces ?? 1 }, { key: 'ithihasa_reach', label: 'Hands reach what they hold', value: m.grips ?? 1 }, { key: 'ithihasa_alive', label: 'Everyone moves', value: m.life ?? 1 }, { key: 'ithihasa_critic', label: "The studio critic's score against the Bhim film", value: score / 10 }];
    const caption = captionFor(String(post.caption ?? ''), post.spec), v = !reviewerOn(channel) ? null : await reviewVideo(channel, { videoPath: video, dir, duration: r.seconds, winner: null, qa: qa as any, spec: post.spec, title, caption, postId: post.id });
    const ivid = await upload(video, `${v && !v.pass ? `iterations/${post.id}/${stamp}` : `${channel.id}/${post.id}-${stamp}`}.mp4`, 'video/mp4', meta), thumb = await upload(join(dir, 'thumb.png'), `${v && !v.pass ? `iterations/${post.id}/${stamp}` : `${channel.id}/${post.id}-${stamp}`}.png`, 'image/png', meta);
    if (v) await recordLessons(channel, post.spec.template, v.violated, v.issues.map((i) => ({ rule: i.rule, applies_to: i.applies_to, example: i.problem, fix_in: 'plan' as const, severity: i.severity })));
    if (v && !v.pass) {
      const { count } = await db.from('post_iterations').select('id', { count: 'exact', head: true }).eq('post_id', post.id); await db.from('post_iterations').insert({ post_id: post.id, attempt: (count ?? 0) + 1, video_url: ivid, thumbnail_url: thumb, spec: post.spec, score: v.score, issues: v.issues });
      await again(run, `${v.score}/10: ${v.summary}`, [...v.issues.map((i) => `${i.severity}: ${i.problem}`), ...(r.critic?.must_fix ?? []).map((x: any) => `[${x.shot} ${x.at}s] ${x.what}`), v.fix].filter(Boolean));
    } else {
      const at = await slot(); must(await db.from('posts').update({ status: 'scheduled', locked_by: null, error: null, video_url: ivid, thumbnail_url: thumb, scheduled_for: at.toISOString(), reviewed_at: new Date().toISOString(), review: v ? { score: v.score, summary: v.summary, minor: v.issues.map((i) => i.problem), attempts: Number(epic.tries ?? 1) } : null, spec: spec({ resume: undefined, problems: undefined }) }).eq('id', post.id));
      await run.ok(`${v ? `Approved (${v.score}/10): ${v.summary}` : 'Queued without a review.'} The studio's critic gave it ${score}/10 after ${r.looks} looks. Scheduled for ${at.toLocaleString('en-US', { timeZone: channel.timezone })}.`, { video: ivid, critic: r.critic, story: planOf(post.spec)?.story });
    }
  }
} catch (e) {
  await run.fail(e); await again(run, 'the review was not possible; it is made again from its saved state', epic.problems ?? [], true); // e.g. out of plan
}
/** Parts of a weekly series only go out on their own weekday. */
async function slot(): Promise<Date> {
  const s = await nextSlot(channel, { id: post.id, series_id: post.series_id }), name = planOf(post.spec)?.series?.title, day = settingsOf(channel).series?.find((x) => x.title === name)?.day; if (post.post_now) return new Date(); if (day == null) return s;
  for (let i = 0, d = s; i < 8; i++, d = new Date(+d + 86400_000)) if (new Date(`${localDay(d, channel.timezone)}T12:00:00Z`).getUTCDay() === day) return d; return s;
}
process.exit(0);
