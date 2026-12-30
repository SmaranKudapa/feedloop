/**
 * The `deliver` job of .github/workflows/worker.yml: takes the finished film back into Feedloop. Runs none of the film's code.
 * Good enough: the Reviewer watches it, then it is uploaded and scheduled. Not good enough or unfinished: it goes back in line with
 * what was wrong (its narration and code are kept), up to MAX_TRIES times.   usage: tsx scripts/ithihasa-deliver.ts <brief.json> <film dir>
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { recordLlm, recordRender } from '../src/costs.js';
import { db, must, Run, type Channel, type Post } from '../src/db.js';
import { LOCK, MAX_TRIES, type FilmBrief } from '../src/ithihasa/film.js';
import { execFileSync } from 'node:child_process';
import { describe, editor, join_, thumbnail, type ChapterState } from '../src/ithihasa/cut.js';
import { dropMasters, getMaster, putMaster } from '../src/ithihasa/masters.js';
import { chapterPlan } from '../src/ithihasa/plan.js';
import { episodeOf, isEpisodePost, settingsOf, planOf } from '../src/ithihasa/store.js';
import { report } from '../src/health.js';
import { recordLessons } from '../src/lessons.js';
import { captionFor, upload } from '../src/agents/producer.js';
import { pause, resetTime } from '../src/limits.js';
import { reviewerOn, reviewVideo } from '../src/agents/reviewer.js';
import { nextSlot, localDay, localToUtc } from '../src/agents/schedule.js';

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
if (brief.recut) { mkdirSync(dir, { recursive: true }); await finalCut(episodeOf(post.spec)!, epic.chapters); process.exit(0); }
if (brief.cover) { await cover(); process.exit(0); }
if (brief.chapter) { await chapter(brief.chapter.i); process.exit(0); }
/** The thumbnails the studio drew: every one is kept, the best one is used. */
async function covers(tall: boolean): Promise<{ url: string; words: string; why: string }[]> {
  const c = read('covers.json') as { words: string; why: string }[] | null, out: { url: string; words: string; why: string }[] = [];
  for (const [k, x] of (c ?? []).entries()) { const f = join(dir, `cover${k + 1}.png`); if (existsSync(f)) out.push({ url: await upload(thumbnail(f, join(dir, `cover${k + 1}.jpg`), tall), `kept/${post.id}-${stamp}-cover${k + 1}.jpg`, 'image/jpeg', meta), words: x.words, why: x.why }); }
  return out; // best first
}
/** The code and pictures of a finished film, small, so later parts of the series can draw the same people, places and things again. */
async function keep(films: { name: string; tgz: string }[]): Promise<string | undefined> {
  if (!post.series_id) return undefined;
  try {
    const k = join(dir, 'kept'); mkdirSync(k, { recursive: true });
    for (const f of films) { const d = join(dir, `k-${f.name}`); mkdirSync(d, { recursive: true }); execFileSync('tar', ['-xzf', f.tgz, '-C', d, '--no-same-owner', 'film.py', 'sheet.jpg']); writeFileSync(join(k, `${f.name}.py`), readFileSync(join(d, 'film.py'))); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(d, 'sheet.jpg'), '-vf', 'scale=1300:-1', '-q:v', '6', join(k, `${f.name}.jpg`)]); }
    execFileSync('tar', ['-czf', join(dir, 'kept.tgz'), '-C', k, '.']); return await upload(join(dir, 'kept.tgz'), `kept/${post.id}-${stamp}.tgz`, 'application/gzip', meta);
  } catch (e) { console.error('the drawings could not be kept', e instanceof Error ? e.message : e); return epic.kept; }
}
/** The episode's thumbnail is back. Without one the episode is cut all the same, with the editor's choice of frame. */
async function cover() {
  const run = await Run.start('reviewer', channel.id, post.id, `The thumbnails for "${title}" are back`), c = r.limit ? [] : await covers(false).catch(() => []);
  if (r.limit) { must(await db.from('posts').update({ status: 'queued', priority: -1, locked_by: null }).eq('id', post.id)); return void await run.ok('The Claude plan limit was reached; the thumbnails are drawn later.'); }
  epic.cover = c.length ? c : 'none'; must(await db.from('posts').update({ spec: spec({ cover: epic.cover }) }).eq('id', post.id));
  await run.ok(c.length ? `Thumbnail: "${c[0].words}". ${c[0].why}` : `No thumbnail came back (${String(r.error ?? 'nothing drawn').slice(0, 200)}); a frame of the episode is used.`, { covers: c }); await finalCut(episodeOf(post.spec)!, epic.chapters);
}
const run = await Run.start('reviewer', channel.id, post.id, `The film "${title}" is back from the studio`);
try {
  const video = join(dir, 'film.mp4');
  if (!r.ok || !existsSync(video)) await again(run, r.limit ? 'the Claude plan limit was reached; it goes on where it stopped' : String(r.error ?? 'no film').slice(0, 300), r.limit ? epic.problems ?? [] : [String(r.error ?? '').slice(0, 600)], !!r.limit);
  else {
    const m = r.measured ?? {}, score = Number(r.critic?.score ?? 0), qa = qaOf(m, score);
    const caption = captionFor(String(post.caption ?? ''), post.spec), v = !reviewerOn(channel) ? null : await reviewVideo(channel, { videoPath: video, dir, duration: r.seconds, winner: null, qa: qa as any, spec: post.spec, title, caption, postId: post.id });
    const ivid = await upload(video, `${v && !v.pass ? `iterations/${post.id}/${stamp}` : `${channel.id}/${post.id}-${stamp}`}.mp4`, 'video/mp4', meta), thumb = await upload(join(dir, 'thumb.png'), `${v && !v.pass ? `iterations/${post.id}/${stamp}` : `${channel.id}/${post.id}-${stamp}`}.png`, 'image/png', meta);
    if (v) await recordLessons(channel, post.spec.template, v.violated, v.issues.map((i) => ({ rule: i.rule, applies_to: i.applies_to, example: i.problem, fix_in: 'plan' as const, severity: i.severity })));
    if (v && !v.pass) {
      const { count } = await db.from('post_iterations').select('id', { count: 'exact', head: true }).eq('post_id', post.id); await db.from('post_iterations').insert({ post_id: post.id, attempt: (count ?? 0) + 1, video_url: ivid, thumbnail_url: thumb, spec: post.spec, score: v.score, issues: v.issues });
      await again(run, `${v.score}/10: ${v.summary}`, [...v.issues.map((i) => `${i.severity}: ${i.problem}`), ...(r.critic?.must_fix ?? []).map((x: any) => `[${x.shot} ${x.at}s] ${x.what}`), v.fix].filter(Boolean));
    } else {
      const at = await slot(), art = await covers(true).catch(() => []), kept = existsSync(join(dir, 'state.tgz')) ? await keep([{ name: 'film', tgz: join(dir, 'state.tgz') }]) : undefined; must(await db.from('posts').update({ status: 'scheduled', locked_by: null, error: null, video_url: ivid, thumbnail_url: art[0]?.url ?? thumb, scheduled_for: at.toISOString(), reviewed_at: new Date().toISOString(), review: v ? { score: v.score, summary: v.summary, minor: v.issues.map((i) => i.problem), attempts: Number(epic.tries ?? 1) } : null, spec: spec({ resume: existsSync(join(dir, 'state.tgz')) ? await upload(join(dir, 'state.tgz'), `films/${post.id}-${stamp}.tgz`, 'application/gzip', meta) : epic.resume, problems: undefined, kept, cover: art.length ? art : undefined }) }).eq('id', post.id));
      await run.ok(`${v ? `Approved (${v.score}/10): ${v.summary}` : 'Queued without a review.'} The studio's critic gave it ${score}/10 after ${r.looks} looks. Scheduled for ${at.toLocaleString('en-US', { timeZone: channel.timezone })}.`, { video: ivid, critic: r.critic, story: planOf(post.spec)?.story });
    }
  }
} catch (e) {
  await run.fail(e); await again(run, 'the review was not possible; it is made again from its saved state', epic.problems ?? [], true); // e.g. out of plan
}
/** One chapter of a weekly episode is back: reviewed, kept, and the next one put in line. After the last one the episode is cut together. */
async function chapter(i: number) {
  const ep = episodeOf(post.spec)!, st: ChapterState[] = epic.chapters ?? [], c = ep.chapters[i], n = ep.chapters.length, me = `chapter ${i + 1} of ${n}, "${c.title}"`;
  const back = async (run: Run, why: string, problems: string[], free = false) => {
    const tries = Number(st[i]?.tries ?? 1), last = !free && tries >= MAX_TRIES; let resume = st[i]?.resume; if (existsSync(join(dir, 'state.tgz'))) resume = await upload(join(dir, 'state.tgz'), `films/${post.id}-ch${i + 1}-${stamp}.tgz`, 'application/gzip', meta);
    st[i] = { ...st[i], done: false, resume, problems, tries: free ? tries - 1 : tries };
    // an episode is a week's work: a weak chapter waits for the owner instead of throwing the other chapters away
    must(await db.from('posts').update({ status: last ? 'failed' : 'queued', priority: -1, locked_by: null, error: last ? `Chapter ${i + 1} ("${c.title}") didn't pass review after ${tries} tries: ${why}. The other chapters are kept; press Retry to try it again.`.slice(0, 900) : null, spec: spec({ chapters: last ? st.map((x, k) => (k === i ? { ...x, tries: 0 } : x)) : st }) }).eq('id', post.id));
    await run.ok(`${last ? 'Stopped at' : 'Back to the studio:'} ${me}: ${why}`, { problems, log: existsSync(join(dir, 'log.md')) ? readFileSync(join(dir, 'log.md'), 'utf8').slice(-4000) : undefined });
    if (last) void report(`film:${channel.id}`, 'Video quality', 'warn', `${channel.name}: ${me} of this week's episode "${title}" was not good enough after ${tries} tries.`, 'The finished chapters are kept. Open the post in the Queue and press Retry, or ask Claude to look at it.', channel.id);
  };
  const run = await Run.start('reviewer', channel.id, post.id, `${me[0].toUpperCase()}${me.slice(1)} of "${title}" is back from the studio`), video = join(dir, 'film.mp4');
  try {
    if (!r.ok || !existsSync(video)) return void await back(run, r.limit ? 'the Claude plan limit was reached; it goes on where it stopped' : String(r.error ?? 'no film').slice(0, 300), r.limit ? st[i]?.problems ?? [] : [String(r.error ?? '').slice(0, 600)], !!r.limit);
    const m = r.measured ?? {}, score = Number(r.critic?.score ?? 0), one = { ...post.spec, custom: { ...post.spec.custom, ithihasa: { ...epic, plan: chapterPlan(ep, i) } } } as typeof post.spec;
    const v = !reviewerOn(channel) ? null : await reviewVideo(channel, { videoPath: video, dir, duration: r.seconds, winner: null, qa: qaOf(m, score) as any, spec: one, title: `${title} (${me})`, caption: '', postId: post.id });
    if (v) await recordLessons(channel, post.spec.template, v.violated, v.issues.map((x) => ({ rule: x.rule, applies_to: x.applies_to, example: x.problem, fix_in: 'plan' as const, severity: x.severity })));
    if (v && !v.pass) return void await back(run, `${v.score}/10: ${v.summary}`, [...v.issues.map((x) => `${x.severity}: ${x.problem}`), ...(r.critic?.must_fix ?? []).map((x: any) => `[${x.shot} ${x.at}s] ${x.what}`), v.fix].filter(Boolean));
    await dropMasters([st[i]?.film, st[i]?.score]); const key = `${post.id.slice(0, 8)}-ch${i + 1}-${stamp}`;
    const [film, sc, state, th] = await Promise.all([putMaster(video, `${key}.mp4`, 'video/mp4'), putMaster(join(dir, 'score.wav'), `${key}.wav`, 'audio/wav'), upload(join(dir, 'state.tgz'), `films/${post.id}-ch${i + 1}-${stamp}.tgz`, 'application/gzip', meta), upload(join(dir, 'thumb.png'), `films/${post.id}-ch${i + 1}-${stamp}.png`, 'image/png', meta)]);
    st[i] = { done: true, tries: st[i]?.tries, resume: state, film, score: sc, thumb: th, seconds: r.seconds, critic: score, review: v?.score }; epic.chapters = st; const left = st.filter((x) => !x.done).length + Math.max(0, n - st.length);
    // saved before anything else can go wrong
    must(await db.from('posts').update({ spec: spec({ chapters: st }), updated_at: new Date().toISOString(), ...(left ? { status: 'queued', priority: -1, locked_by: null, error: null } : {}) }).eq('id', post.id));
    await run.ok(`${me[0].toUpperCase()}${me.slice(1)} is finished (critic ${score}/10${v ? `, reviewer ${v.score}/10` : ''}). ${left ? `${left} to go.` : 'All chapters are done; next come the thumbnail and the final cut.'}`, { critic: r.critic });
  } catch (e) { await run.fail(e); return void await back(run, 'the review was not possible; it is made again from its saved state', st[i]?.problems ?? [], true); }
  // all chapters are done: the post is in line again, first for its thumbnail, then for the final cut
  if (st.length === n && st.every((x) => x.done)) { if (epic.cover) await finalCut(ep, st); else must(await db.from('posts').update({ status: 'queued', priority: -1, locked_by: null, error: null }).eq('id', post.id)); }
}
async function finalCut(ep: NonNullable<ReturnType<typeof episodeOf>>, st: ChapterState[]) {
  const run = await Run.start('reviewer', channel.id, post.id, `Cutting "${title}" together`);
  try {
    const films: string[] = [], scores: string[] = [], thumbs: string[] = [];
    for (const [k, c] of st.entries()) { films.push(await getMaster(c.film!, join(dir, `c${k}.mp4`))); scores.push(await getMaster(c.score!, join(dir, `c${k}.wav`))); const t = join(dir, `t${k}.png`); writeFileSync(t, Buffer.from(await (await fetch(c.thumb!)).arrayBuffer())); thumbs.push(t); }
    const cut = join_(films, scores, dir), v = await editor(channel, { id: post.id, title }, ep, cut.video, cut.starts, cut.seconds, thumbs, dir), rounds = Number(epic.cuts ?? 0) + 1, redo = v.redo.filter((x) => st[x.chapter - 1] && x.problems.length);
    if (redo.length && v.score < 8 && rounds <= 2) {
      for (const x of redo) st[x.chapter - 1] = { ...st[x.chapter - 1], done: false, tries: 0, problems: x.problems };
      must(await db.from('posts').update({ status: 'queued', priority: -1, locked_by: null, error: null, spec: spec({ chapters: st, cuts: rounds }) }).eq('id', post.id)); return void await run.ok(`The whole episode gets ${v.score}/10: ${v.summary} Made again: chapter ${redo.map((x) => x.chapter).join(', ')}.`, { editor: v });
    }
    const tgz: { name: string; tgz: string }[] = []; for (const [k, c] of st.entries()) if (c.resume) { const f = join(dir, `s${k}.tgz`); writeFileSync(f, Buffer.from(await (await fetch(c.resume)).arrayBuffer())); tgz.push({ name: `ch${k + 1}`, tgz: f }); }
    const kept = tgz.length ? await keep(tgz) : epic.kept, art = Array.isArray(epic.cover) ? epic.cover as { url: string }[] : [], jpg = art[0] ? null : thumbnail(thumbs[Math.min(thumbs.length, Math.max(1, Math.round(v.thumb || 1))) - 1], join(dir, 'thumb.jpg')), key = `${channel.id}/${post.id}-${stamp}`;
    const [master, video_url, thumbnail_url] = await Promise.all([putMaster(cut.video, `${post.id.slice(0, 8)}-episode-${stamp}.mp4`, 'video/mp4'), upload(cut.preview, `${key}.mp4`, 'video/mp4', meta), jpg ? upload(jpg, `${key}.jpg`, 'image/jpeg', meta) : art[0].url]), at = await episodeSlot();
    must(await db.from('posts').update({ status: 'scheduled', locked_by: null, error: null, video_url, thumbnail_url, scheduled_for: at.toISOString(), reviewed_at: new Date().toISOString(), review: { score: v.score, summary: v.summary, minor: v.redo.flatMap((x) => x.problems), attempts: rounds }, caption: describe(String(post.caption ?? ''), ep, cut.starts), spec: spec({ chapters: st, starts: cut.starts, master, cuts: rounds, kept, recuts: 0 }) /* every chapter stays until the episode is out: the owner can still send one back (sendBack in film.ts) */ }).eq('id', post.id));
    if (epic.master) await dropMasters([epic.master]); await tidy(); await run.ok(`The episode is finished: ${Math.floor(cut.seconds / 60)}:${String(Math.round(cut.seconds % 60)).padStart(2, '0')}, ${v.score}/10. ${v.summary} It goes out ${at.toLocaleString('en-US', { timeZone: channel.timezone })}.`, { video: video_url, editor: v });
  } catch (e) {
    await run.fail(e); must(await db.from('posts').update({ status: 'queued', priority: -1, locked_by: null, spec: spec({ chapters: st}) }).eq('id', post.id)); // every chapter is kept; the next run cuts it again
  }
}
/** Episodes that are out need their single chapters no more. */
async function tidy() {
  const { data } = await db.from('posts').select('id,spec').eq('channel_id', channel.id).eq('status', 'published').not('spec->custom->ithihasa->starts', 'is', null).limit(20);
  for (const p of (data ?? []) as any[]) { const e = p.spec.custom.ithihasa, st = (e.chapters ?? []) as ChapterState[]; if (!st.some((c) => c.film)) continue; await dropMasters(st.flatMap((c) => [c.film, c.score])); await db.from('posts').update({ spec: { ...p.spec, custom: { ...p.spec.custom, ithihasa: { ...e, chapters: st.map((c) => ({ done: true, seconds: c.seconds, critic: c.critic, review: c.review })) } } } }).eq('id', p.id); }
}
/** The series' own weekday at the episode time, at least a day and a half ahead so it can be uploaded and set as a Premiere first. */
async function episodeSlot(): Promise<Date> {
  const set = settingsOf(channel), day = set.series?.find((x) => x.title === episodeOf(post.spec)?.series?.title)?.day ?? 0, [hh, mm] = (set.episode_time ?? '09:00').split(':').map(Number);
  const { data } = await db.from('posts').select('scheduled_for,spec').eq('channel_id', channel.id).neq('id', post.id).in('status', ['scheduled', 'publishing', 'published']).gte('scheduled_for', new Date(Date.now() - 86400_000).toISOString()), taken = new Set(((data ?? []) as any[]).filter((p) => isEpisodePost(p.spec)).map((p) => localDay(Date.parse(p.scheduled_for), channel.timezone)));
  for (let k = 0; k < 36; k++) { const [y, mo, d] = localDay(Date.now() + k * 86400_000, channel.timezone).split('-').map(Number), at = localToUtc(y, mo - 1, d, hh, mm, channel.timezone); if (new Date(Date.UTC(y, mo - 1, d)).getUTCDay() === day && +at - Date.now() > 36 * 3600_000 && !taken.has(localDay(at, channel.timezone))) return at; }
  return nextSlot(channel, { id: post.id, series_id: post.series_id });
}
function qaOf(m: any, score: number) { return [{ key: 'ithihasa_grounded', label: 'Feet and hooves stay on the ground', value: m.ground ?? 1 }, { key: 'ithihasa_faces', label: 'Faces not covered', value: m.faces ?? 1 }, { key: 'ithihasa_reach', label: 'Hands reach what they hold', value: m.grips ?? 1 }, { key: 'ithihasa_alive', label: 'Everyone moves', value: m.life ?? 1 }, { key: 'ithihasa_critic', label: "The studio critic's score against the film the owner approved", value: score / 10 }]; }
/** Parts of a weekly series only go out on their own weekday. */
async function slot(): Promise<Date> {
  const s = await nextSlot(channel, { id: post.id, series_id: post.series_id }), name = planOf(post.spec)?.series?.title, day = settingsOf(channel).series?.find((x) => x.title === name)?.day; if (post.post_now) return new Date(); if (day == null) return s;
  for (let i = 0, d = s; i < 8; i++, d = new Date(+d + 86400_000)) if (new Date(`${localDay(d, channel.timezone)}T12:00:00Z`).getUTCDay() === day) return d; return s;
}
process.exit(0);
