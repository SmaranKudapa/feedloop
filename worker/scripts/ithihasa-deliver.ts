/**
 * The `deliver` job of .github/workflows/worker.yml: takes the finished film back into Feedloop. Runs none of the film's code.
 * It is uploaded and scheduled. Nobody turns a finished film down: what a reviewer has to say was said about the script, before it was drawn
 * (src/ithihasa/script-review.ts). Only a film that could not be finished goes back in line, up to MAX_TRIES times.   usage: tsx scripts/ithihasa-deliver.ts <brief.json> <film dir>
 */
import { addFilm } from '../src/ithihasa/library.js';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { recordLlm, recordRender } from '../src/costs.js';
import { db, must, Run, type Channel, type Post } from '../src/db.js';
import { LOCK, MAX_TRIES, type FilmBrief } from '../src/ithihasa/film.js';
import { execFileSync } from 'node:child_process';
import { describe, join_, thumbnail, type ChapterState } from '../src/ithihasa/cut.js';
import { dropMasters, getMaster, putMaster } from '../src/ithihasa/masters.js';
import { episodeOf, isEpisodePost, settingsOf, planOf } from '../src/ithihasa/store.js';
import { report } from '../src/health.js';
import { upload } from '../src/agents/producer.js';
import { pause, resetTime } from '../src/limits.js';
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
  must(await db.from('posts').update(last ? { status: 'failed', locked_by: null, error: `It could not be made in ${tries} tries: ${why}`.slice(0, 900) } : { status: 'queued', locked_by: null, error: null, spec: spec({ resume, problems, tries: free ? tries - 1 : tries }) }).eq('id', post.id));
  await run.ok(last ? `Dropped "${title}" after ${tries} tries: ${why}` : `"${title}" goes back to the studio: ${why}`, { problems, log: existsSync(join(dir, 'log.md')) ? readFileSync(join(dir, 'log.md'), 'utf8').slice(-4000) : undefined });
  if (last) void report(`film:${channel.id}`, 'Video quality', 'warn', `${channel.name}: "${title}" could not be made in ${tries} tries (${why.slice(0, 200)}).`, 'The next story is on its way. Press Retry in the Queue to go on with this one.', channel.id);
}
if (r.limit) await pause(resetTime(String(r.error))); // everyone waits until the plan resets
if (brief.recut) { mkdirSync(dir, { recursive: true }); await finalCut(episodeOf(post.spec)!, epic.chapters); process.exit(0); }
if (brief.cover) { await cover(); process.exit(0); }
if (brief.chapter) { await chapter(brief.chapter.i); process.exit(0); }
/** Storage takes files up to 50 MB. A longer or busier film is packed a little tighter instead of being lost (Dec 31 2026: a finished film of 72 MB went back to be filmed again). */
function fits(video: string, mb = 46): string {
  if (statSync(video).size <= 49 * 1024 * 1024) return video;
  const seconds = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', video]).toString()), k = Math.floor(mb * 8 * 1024 * 1024 / seconds / 1000) - 170, out = join(dir, 'film-small.mp4');
  for (const pass of ['1', '2']) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', video, '-map', '0:v', ...(pass === '2' ? ['-map', '0:a'] : []), '-c:v', 'libx264', '-preset', 'slow', '-b:v', `${k}k`, '-maxrate', `${Math.round(k * 1.6)}k`, '-bufsize', `${k * 3}k`, '-pix_fmt', 'yuv420p', '-pass', pass, '-passlogfile', join(dir, 'pass'), ...(pass === '1' ? ['-f', 'mp4', '/dev/null'] : ['-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', out])], { stdio: 'inherit' });
  console.log(`Packed from ${(statSync(video).size / 1048576).toFixed(0)} to ${(statSync(out).size / 1048576).toFixed(0)} MB.`); return out;
}
/** The thumbnails the studio drew: every one is kept, the best one is used. */
async function covers(tall: boolean): Promise<{ url: string; words: string; why: string }[]> {
  const c = read('covers.json') as { words: string; why: string }[] | null, out: { url: string; words: string; why: string }[] = [];
  for (const [k, x] of (c ?? []).entries()) { const f = join(dir, `cover${k + 1}.png`); if (existsSync(f)) out.push({ url: await upload(thumbnail(f, join(dir, `cover${k + 1}.jpg`), tall), `kept/${post.id}-${stamp}-cover${k + 1}.jpg`, 'image/jpeg', meta), words: x.words, why: x.why }); }
  return out; // best first
}
/** What this film drew goes into the channel's library, so every later film uses the same people, places and things (library.ts). */
async function shelve(run: Run, chapter?: number): Promise<void> {
  try {
    if (!existsSync(join(dir, 'film.py'))) return;
    const r = await addFilm({ channel: channel.id, post: post.id, chapter, title: chapter == null ? title : `${title}, chapter ${chapter + 1}`, wide: chapter != null, code: readFileSync(join(dir, 'film.py'), 'utf8'), made: join(dir, 'lib'), upload: (file, key, type) => upload(file, key, type, meta) });
    if (r.added.length) await run.log(`New in the library: ${r.added.join(', ')}`.slice(0, 400));
  } catch (e) { const m = e instanceof Error ? e.message : String(e); console.error('library:', m); void report(`library:${channel.id}`, 'Ithihasa library', 'warn', `${channel.name}: what "${title}" drew could not be saved for later films (${m.slice(0, 200)}).`, 'Later films may draw it differently. Ask Claude to add it.', channel.id); }
}
/** The episode's thumbnail is back. Without one the episode is cut all the same, with the editor's choice of frame. */
async function cover() {
  const run = await Run.start('renderer', channel.id, post.id, `The thumbnails for "${title}" are back`), c = r.limit ? [] : await covers(false).catch(() => []);
  if (r.limit) { must(await db.from('posts').update({ status: 'queued', priority: -1, locked_by: null }).eq('id', post.id)); return void await run.ok('The Claude plan limit was reached; the thumbnails are drawn later.'); }
  epic.cover = c.length ? c : 'none'; must(await db.from('posts').update({ spec: spec({ cover: epic.cover }) }).eq('id', post.id));
  await run.ok(c.length ? `Thumbnail: "${c[0].words}". ${c[0].why}` : `No thumbnail came back (${String(r.error ?? 'nothing drawn').slice(0, 200)}); a frame of the episode is used.`, { covers: c }); await finalCut(episodeOf(post.spec)!, epic.chapters);
}
const run = await Run.start('renderer', channel.id, post.id, `The film "${title}" is back from the studio`);
try {
  const video = join(dir, 'film.mp4');
  if (!r.ok || !existsSync(video)) await again(run, r.limit ? 'the Claude plan limit was reached; it goes on where it stopped' : String(r.error ?? 'no film').slice(0, 300), r.limit ? epic.problems ?? [] : [String(r.error ?? '').slice(0, 600)], !!r.limit);
  else {
    const score = Number(r.critic?.score ?? 0);
    const ivid = await upload(fits(video), `${channel.id}/${post.id}-${stamp}.mp4`, 'video/mp4', meta), thumb = await upload(join(dir, 'thumb.png'), `${channel.id}/${post.id}-${stamp}.png`, 'image/png', meta);
    {
      const at = await slot(), art = await covers(true).catch(() => []); await shelve(run); must(await db.from('posts').update({ status: 'scheduled', locked_by: null, error: null, video_url: ivid, thumbnail_url: art[0]?.url ?? (epic.edit && Array.isArray(epic.cover) ? epic.cover[0]?.url : null) ?? thumb, scheduled_for: at.toISOString(), reviewed_at: new Date().toISOString(), review: null, spec: spec({ resume: existsSync(join(dir, 'state.tgz')) ? await upload(join(dir, 'state.tgz'), `films/${post.id}-${stamp}.tgz`, 'application/gzip', meta) : epic.resume, problems: undefined, edit: undefined, cover: art.length ? art : epic.cover }) }).eq('id', post.id));
      await run.ok(`The film is finished; its script was checked before it was drawn. The studio's own critic gave the drafts ${score}/10 after ${r.looks} looks. Scheduled for ${at.toLocaleString('en-US', { timeZone: channel.timezone })}.`, { video: ivid, critic: r.critic, story: planOf(post.spec)?.story });
    }
  }
} catch (e) {
  await run.fail(e); await again(run, 'saving it was not possible; it goes on from its saved state', epic.problems ?? [], true); // e.g. out of plan
}
/** One chapter of a weekly episode is back: kept, and the next one put in line. After the last one the episode is cut together. */
async function chapter(i: number) {
  const ep = episodeOf(post.spec)!, st: ChapterState[] = epic.chapters ?? [], c = ep.chapters[i], n = ep.chapters.length, me = `chapter ${i + 1} of ${n}, "${c.title}"`;
  const back = async (run: Run, why: string, problems: string[], free = false) => {
    const tries = Number(st[i]?.tries ?? 1), last = !free && tries >= MAX_TRIES; let resume = st[i]?.resume; if (existsSync(join(dir, 'state.tgz'))) resume = await upload(join(dir, 'state.tgz'), `films/${post.id}-ch${i + 1}-${stamp}.tgz`, 'application/gzip', meta);
    st[i] = { ...st[i], done: false, resume, problems, tries: free ? tries - 1 : tries };
    // an episode is a week's work: a chapter that fails waits for the owner instead of throwing the other chapters away
    must(await db.from('posts').update({ status: last ? 'failed' : 'queued', priority: -1, locked_by: null, error: last ? `Chapter ${i + 1} ("${c.title}") could not be made in ${tries} tries: ${why}. The other chapters are kept; press Retry to try it again.`.slice(0, 900) : null, spec: spec({ chapters: last ? st.map((x, k) => (k === i ? { ...x, tries: 0 } : x)) : st }) }).eq('id', post.id));
    await run.ok(`${last ? 'Stopped at' : 'Back to the studio:'} ${me}: ${why}`, { problems, log: existsSync(join(dir, 'log.md')) ? readFileSync(join(dir, 'log.md'), 'utf8').slice(-4000) : undefined });
    if (last) void report(`film:${channel.id}`, 'Video quality', 'warn', `${channel.name}: ${me} of this week's episode "${title}" could not be made in ${tries} tries.`, 'The finished chapters are kept. Open the post in the Queue and press Retry, or ask Claude to look at it.', channel.id);
  };
  const run = await Run.start('renderer', channel.id, post.id, `${me[0].toUpperCase()}${me.slice(1)} of "${title}" is back from the studio`), video = join(dir, 'film.mp4');
  try {
    if (!r.ok || !existsSync(video)) return void await back(run, r.limit ? 'the Claude plan limit was reached; it goes on where it stopped' : String(r.error ?? 'no film').slice(0, 300), r.limit ? st[i]?.problems ?? [] : [String(r.error ?? '').slice(0, 600)], !!r.limit);
    const score = Number(r.critic?.score ?? 0);
    await dropMasters([st[i]?.film, st[i]?.score]); const key = `${post.id.slice(0, 8)}-ch${i + 1}-${stamp}`;
    const [film, sc, state, th] = await Promise.all([putMaster(video, `${key}.mp4`, 'video/mp4'), putMaster(join(dir, 'score.wav'), `${key}.wav`, 'audio/wav'), upload(join(dir, 'state.tgz'), `films/${post.id}-ch${i + 1}-${stamp}.tgz`, 'application/gzip', meta), upload(join(dir, 'thumb.png'), `films/${post.id}-ch${i + 1}-${stamp}.png`, 'image/png', meta)]);
    st[i] = { done: true, tries: st[i]?.tries, resume: state, film, score: sc, thumb: th, seconds: r.seconds, critic: score }; epic.chapters = st; await shelve(run, i); const left = st.filter((x) => !x.done).length + Math.max(0, n - st.length);
    // saved before anything else can go wrong
    must(await db.from('posts').update({ spec: spec({ chapters: st }), updated_at: new Date().toISOString(), ...(left ? { status: 'queued', priority: -1, locked_by: null, error: null } : {}) }).eq('id', post.id));
    await run.ok(`${me[0].toUpperCase()}${me.slice(1)} is finished (critic ${score}/10). ${left ? `${left} to go.` : 'All chapters are done; next come the thumbnail and the final cut.'}`, { critic: r.critic });
  } catch (e) { await run.fail(e); return void await back(run, 'saving it was not possible; it goes on from its saved state', st[i]?.problems ?? [], true); }
  // all chapters are done: the post is in line again, first for its thumbnail, then for the final cut
  if (st.length === n && st.every((x) => x.done)) { if (epic.cover) await finalCut(ep, st); else must(await db.from('posts').update({ status: 'queued', priority: -1, locked_by: null, error: null }).eq('id', post.id)); }
}
async function finalCut(ep: NonNullable<ReturnType<typeof episodeOf>>, st: ChapterState[]) {
  const run = await Run.start('renderer', channel.id, post.id, `Cutting "${title}" together`);
  try {
    const films: string[] = [], scores: string[] = [], thumbs: string[] = [];
    for (const [k, c] of st.entries()) { films.push(await getMaster(c.film!, join(dir, `c${k}.mp4`))); scores.push(await getMaster(c.score!, join(dir, `c${k}.wav`))); const t = join(dir, `t${k}.png`); writeFileSync(t, Buffer.from(await (await fetch(c.thumb!)).arrayBuffer())); thumbs.push(t); }
    const cut = join_(films, scores, dir); await new Promise((d) => setTimeout(d, 2000)); /* nothing else ran while ffmpeg did: connections closed in the meantime are noticed now */ const rounds = Number(epic.cuts ?? 0) + 1;
    const art = Array.isArray(epic.cover) ? epic.cover as { url: string }[] : [], jpg = art[0] ? null : thumbnail(thumbs[0], join(dir, 'thumb.jpg')), key = `${channel.id}/${post.id}-${stamp}`;
    const [master, video_url, thumbnail_url] = await Promise.all([putMaster(cut.video, `${post.id.slice(0, 8)}-episode-${stamp}.mp4`, 'video/mp4'), upload(cut.preview, `${key}.mp4`, 'video/mp4', meta), jpg ? upload(jpg, `${key}.jpg`, 'image/jpeg', meta) : art[0].url]), at = await episodeSlot();
    must(await db.from('posts').update({ status: 'scheduled', locked_by: null, error: null, video_url, thumbnail_url, scheduled_for: at.toISOString(), reviewed_at: new Date().toISOString(), review: null, caption: describe(String(post.caption ?? ''), ep, cut.starts), spec: spec({ chapters: st, starts: cut.starts, master, cuts: rounds, recuts: 0 }) /* every chapter stays until the episode is out: the owner can still send one back (sendBack in film.ts) */ }).eq('id', post.id));
    if (epic.master) await dropMasters([epic.master]); await tidy(); await run.ok(`The episode is finished: ${Math.floor(cut.seconds / 60)}:${String(Math.round(cut.seconds % 60)).padStart(2, '0')}. It goes out ${at.toLocaleString('en-US', { timeZone: channel.timezone })}.`, { video: video_url });
  } catch (e) {
    await run.fail(e); must(await db.from('posts').update({ status: 'queued', priority: -1, locked_by: null, spec: spec({ chapters: st}) }).eq('id', post.id)); // every chapter is kept; the next run cuts it again
  }
}
/** Episodes that are out need their single chapters no more. */
async function tidy() {
  const { data } = await db.from('posts').select('id,spec').eq('channel_id', channel.id).eq('status', 'published').not('spec->custom->ithihasa->starts', 'is', null).limit(20);
  for (const p of (data ?? []) as any[]) { const e = p.spec.custom.ithihasa, st = (e.chapters ?? []) as ChapterState[]; if (!st.some((c) => c.film)) continue; await dropMasters(st.flatMap((c) => [c.film, c.score])); await db.from('posts').update({ spec: { ...p.spec, custom: { ...p.spec.custom, ithihasa: { ...e, chapters: st.map((c) => ({ done: true, seconds: c.seconds, critic: c.critic })) } } } }).eq('id', p.id); }
}
/** The series' own weekday at the episode time, at least a day and a half ahead so it can be uploaded and set as a Premiere first. */
async function episodeSlot(): Promise<Date> {
  const set = settingsOf(channel), day = set.series?.find((x) => x.title === episodeOf(post.spec)?.series?.title)?.day ?? 0, [hh, mm] = (set.episode_time ?? '09:00').split(':').map(Number);
  const { data } = await db.from('posts').select('scheduled_for,spec').eq('channel_id', channel.id).neq('id', post.id).in('status', ['scheduled', 'publishing', 'published']).gte('scheduled_for', new Date(Date.now() - 86400_000).toISOString()), taken = new Set(((data ?? []) as any[]).filter((p) => isEpisodePost(p.spec)).map((p) => localDay(Date.parse(p.scheduled_for), channel.timezone)));
  for (let k = 0; k < 36; k++) { const [y, mo, d] = localDay(Date.now() + k * 86400_000, channel.timezone).split('-').map(Number), at = localToUtc(y, mo - 1, d, hh, mm, channel.timezone); if (new Date(Date.UTC(y, mo - 1, d)).getUTCDay() === day && +at - Date.now() > 36 * 3600_000 && !taken.has(localDay(at, channel.timezone))) return at; }
  return nextSlot(channel, { id: post.id, series_id: post.series_id });
}
/** Parts of a weekly series only go out on their own weekday. */
async function slot(): Promise<Date> {
  const s = await nextSlot(channel, { id: post.id, series_id: post.series_id }), name = planOf(post.spec)?.series?.title, day = settingsOf(channel).series?.find((x) => x.title === name)?.day; if (post.post_now) return new Date(); if (day == null) return s;
  for (let i = 0, d = s; i < 8; i++, d = new Date(+d + 86400_000)) if (new Date(`${localDay(d, channel.timezone)}T12:00:00Z`).getUTCDay() === day) return d; return s;
}
process.exit(0);
