import { forgetDrawn, isDrawPause } from '../render/toon/remote.js';
import { dropPlan, keepPlan } from '../toon/store.js';
import { fixStory } from './fixer.js';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { config } from '../config.js';
import { db, must, Run, type Channel, type Post } from '../db.js';
import { compactStat, resolveStats } from '../data/countries.js';
import { brandFor } from '../brand.js';
import { recordRender, recordStorage, recordTts } from '../costs.js';
import { ENGINE_PAUSE, engineTag } from '../formats/engine-recover.js';
import { CLIP_FAMILY, KATHA_FAMILY, FORMATS, getFormat, MATH_FAMILY, NEWS_FAMILY, refreshable, renderVersion, STORY_FAMILY, STUDIO_FAMILY, ITHIHASA_FAMILY, TOON_FAMILY } from '../formats/index.js';
import { isNoFootage } from '../clips/store.js';
import { clipOf } from '../render/clip.js';
import { prepareStory } from '../story/store.js';
import { askedFor, forgetFilm, keptSlot, ownersFilm, undoEdit } from '../katha/edits.js';
import { keepDrawings } from '../katha/store.js';
import { forgetNewsEdit, newsEdit, undoNewsEdit } from '../news/edits.js';
import { TAKES } from '../render/news/render.js';
import { forgetTake, isStudioWait } from '../studio/record.js';
import { prepareMath, recordMath } from '../math/store.js';
import { handOver } from '../ithihasa/film.js';
import { searchText } from '../ithihasa/plan.js';
import { readKept } from '../ithihasa/store.js';
import { channelFamily } from '../formats/lifecycle.js';
import { linkPlannedSeries } from '../series.js';
import { ideate, revise } from './ideator.js';
import { reviewerOn, reviewVideo, type Verdict } from './reviewer.js';
import { recordLessons } from '../lessons.js';
import type { SimSpec } from '../render/types.js';
import { report } from '../health.js';
import { localDay, nextSlot, seriesDays } from './schedule.js';

async function voiceover(line: string, dir: string): Promise<string | undefined> {
  if (!config.voiceover || !config.openaiKey || !line) return undefined;
  const r = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.openaiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'gpt-4o-mini-tts', voice: 'ash', input: line, response_format: 'mp3', instructions: 'Energetic, curious short-form narrator.' }),
  });
  if (!r.ok) return undefined;
  const p = join(dir, 'voice.mp3');
  writeFileSync(p, Buffer.from(await r.arrayBuffer()));
  return p;
}

export async function upload(path: string, key: string, type: string, meta: { channelId: string; postId: string | null }) {
  const bytes = readFileSync(path);
  // storage sometimes fails for a second: hours of work must not be lost to that (Jan 2 2027)
  for (let go = 0; ; go++) {
    const r = await db.storage.from('videos').upload(key, bytes, { contentType: type, upsert: true }).catch((e) => ({ data: null, error: e as Error }));
    if (!r.error) break; if (go >= 3) throw new Error(`Saving ${key} failed: ${r.error.message || r.error.name || 'storage gave no reason'}`);
    await new Promise((d) => setTimeout(d, 4000 * (go + 1)));
  }
  void recordStorage(bytes.length, meta);
  return db.storage.from('videos').getPublicUrl(key).data.publicUrl;
}

const MAX_ATTEMPTS = 3;

const short = (t: string, max: number) => { const s = t.replace(/\s+/g, ' ').trim(); return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s; };
/** Why the reviewer turned a try down, in one short line: what blocked it, or its verdict when nothing single did (a low score). */
function objections(v: Verdict): string {
  const main = [...v.issues.filter((i) => i.severity === 'blocker').map((i) => i.problem), ...v.violated.filter((l) => l.source === 'owner').map((l) => `breaks the owner's rule "${l.rule}"`)];
  const all = main.length ? main : [v.summary, ...v.violated.map((l) => `breaks the rule "${l.rule}"`), ...v.issues.map((i) => i.problem)];
  return `${v.score}/10: ${short(all.filter(Boolean).join('; ') || 'no reason given', 180)}`;
}

async function withStats(spec: SimSpec): Promise<SimSpec> {
  // real numbers only: the data step fills in each competitor's stat from the dataset / World Bank
  if (!spec.stat) return spec;
  if (getFormat(spec.template)?.kind === 'generated') {
    // an invented data format draws these numbers as its answer: better no video than one with made-up numbers.
    // Its text spots are small, so the values come in short form ("345.4M")
    const r = await resolveStats(spec.competitors, spec.stat);
    return { ...spec, stat: r.stat, competitors: r.competitors.map((c) => ({ ...c, statText: compactStat(c.stat ?? 0, r.stat?.unit ?? '') })) };
  }
  try {
    const r = await resolveStats(spec.competitors, spec.stat);
    return { ...spec, competitors: r.competitors, stat: r.stat };
  } catch {
    const fallback = spec.template === 'stat_arena' ? { key: 'area', label: 'Land area', source: '', effect: 'size' as const } : undefined;
    return fallback ? { ...spec, ...(await resolveStats(spec.competitors, fallback)) } : { ...spec, stat: undefined };
  }
}

/**
 * queued -> ideating -> rendering -> reviewing -> scheduled. No human approval step: the reviewer
 * agent checks every render. A failed render is kept as an "iteration", the plan is fixed using
 * the reviewer's notes, and it renders again (up to 3 tries). Only a passing video is queued.
 */
export async function produce(channel: Channel, post: Post) {
  // Ithihasa: once a film is written, its own job makes it and scripts/ithihasa-deliver.ts queues it. Its reviewer reads the script, before the film is made (ithihasa/script-review.ts); the finished film is never turned down
  if (channelFamily(channel) === ITHIHASA_FAMILY) {
    const kept = (post.spec?.custom as any)?.ithihasa?.plan ? post.spec as SimSpec : null; // a film sent back for another try keeps its story
    if (kept) return void await handOver(channel, post, post.title ?? 'film', await readKept(channel, post, kept));
    const { idea, spec } = await ideate(channel, post), full = { ...spec, brand: brandFor(channel) };
    must(await db.from('posts').update({ title: idea.title, hook: spec.hook, caption: captionFor(idea.caption, spec), hashtags: idea.hashtags, idea: { concept: idea.concept, why_viral: idea.why_viral, format: spec.template }, spec: full, predicted_score: idea.predicted_score }).eq('id', post.id));
    return void await handOver(channel, post, idea.title, full);
  }
  let { idea, spec: rawSpec } = await ideate(channel, post);
  let spec: SimSpec = await withStats({ ...rawSpec, brand: brandFor(channel) });
  spec = await mathReady(channel, spec, post.id);
  // generic series (formats marked series: true): link this post to the series its plan continues or starts
  if (getFormat(spec.template)?.series && !isMath(spec)) await linkPlannedSeries(channel, post.id, spec.template, (spec.custom as any)?.series);
  spec = await storyReady(channel, spec, post.id);
  spec = await lookFirst(channel, spec, idea.title, post.id);
  const meta = { channelId: channel.id, postId: post.id };
  const { count: prior } = await db.from('post_iterations').select('id', { count: 'exact', head: true }).eq('post_id', post.id);
  let attempt = (prior ?? 0);
  const turnedDown: string[] = []; // one line per try: why it wasn't good enough

  // comic TV is drawn on other machines, over several runs: the tries of earlier runs count
  for (let tries = isToon(spec) ? Math.min(prior ?? 0, MAX_ATTEMPTS - 1) : 0; tries < MAX_ATTEMPTS; tries++) {
    attempt++;
    if (isToon(spec)) { spec = { ...spec, custom: { ...(spec.custom as any), post: post.id } }; await keepPlan(post.id, idea, (spec.custom as any).toon, !!(spec.custom as any).edited); }
    must(await db.from('posts').update({
      status: 'rendering', title: (spec.custom as any)?.title ?? idea.title, hook: spec.hook, caption: captionFor(idea.caption, spec), hashtags: idea.hashtags,
      idea: { concept: idea.concept, why_viral: idea.why_viral, voiceover: idea.voiceover, format: spec.template, theme: idea.theme, tags: idea.tags }, spec: refreshable(spec.template) ? { ...spec, ending: renderVersion(spec.template) } : spec, predicted_score: idea.predicted_score,
    }).eq('id', post.id));

    const format = getFormat(spec.template) ?? FORMATS[0];
    const run = await Run.start('renderer', channel.id, post.id, `Rendering a ${format.label} video${attempt > 1 ? ` (try ${attempt})` : ''}`);
    const dir = join(config.workDir, `${post.id}-${attempt}`);
    try {
      const voice = await voiceover(idea.voiceover ?? '', dir).catch(() => undefined);
      if (voice) void recordTts((idea.voiceover ?? '').length, meta);
      let lastPct = -1;
      const t0 = Date.now();
      const res = await format.render(spec, dir, {
        voicePath: voice,
        onProgress: (pct) => { if (pct - lastPct >= 25) { lastPct = pct; void run.log(`Rendering... ${pct}%`); } },
      });
      void recordRender((Date.now() - t0) / 1000, meta);
      void report('render', 'Rendering', 'ok', `Last video rendered fine (${format.label}).`);
      // ---- hard QA floors (measured by the engine, e.g. physically possible poses): checked here so a broken
      // drawing is never queued, even when the reviewer is off. One re-roll, then the format pauses like an engine bug.
      const below = (res.qa ?? []).filter((q) => q.min != null && q.value < q.min);
      if (below.length) {
        const what = below.map((q) => `${q.label}: ${(q.value * 100).toFixed(1)}% (needs ${(q.min! * 100).toFixed(0)}%)`).join('; ');
        turnedDown.push(`Try ${tries + 1}, failed the engine's own checks: ${short(what, 180)}`);
        if (tries >= 1) {
          await run.fail(new Error(`The ${format.label} renderer failed its own checks again (${what}). Pausing this format until it's fixed.`));
          await db.from('channel_formats').update({ status: 'faded', weight: 0.02, reason: `${ENGINE_PAUSE} (failed its own checks: ${below.map((q) => q.key).join(', ')}). Needs a code fix.${engineTag(spec.template)}`, status_since: new Date().toISOString() }).eq('channel_id', channel.id).eq('format_id', spec.template);
          void report(`engine:${spec.template}`, 'Video engines', 'warn', `${channel.name}: ${format.label} videos are paused. Their renders failed the engine's own checks (${what.slice(0, 200)}). Other formats keep posting.`, `Nothing to do yet: self-repair will try to fix the ${format.label} renderer automatically and bring it back if its test videos pass.`);
          break;
        }
        await run.ok(`Rendered, but it failed the engine's own checks (${what}). Not queued; rendering again.`);
        // a story doesn't change with a new seed: the reviewer moves the people who are cut off or overlapping
        const own = isStory(spec) && reviewerOn(channel) ? await repairScenes(channel, spec, idea.title, post.id, below.map((q) => ({ problem: `Measured by the engine: ${q.label} ${(q.value * 100).toFixed(0)}%, needs ${(q.min! * 100).toFixed(0)}%`, severity: 'blocker' as const }))) : null;
        spec = own ?? { ...spec, seed: Math.floor(Math.random() * 1e9) };
        continue;
      }
      await run.ok(`Rendered ${res.durationSec.toFixed(0)}s video (result: ${res.winner ?? 'n/a'}). Sending it to the reviewer.`, { seconds: Math.round(res.durationSec), format: format.label, ...(isKatha(spec) || isToon(spec) || isStudio(spec) ? {} : { spec }) });

      // ---- review (skipped when the owner turned the reviewer off for this channel: queued unchecked)
      const mine = isKatha(spec) && await ownersFilm(post.id), off = mine || !reviewerOn(channel);
      const rv = await Run.start('reviewer', channel.id, post.id, mine ? `Queuing "${idea.title}": you approved it yourself` : off ? `Reviewer is off: queuing "${idea.title}" unchecked` : `Watching "${idea.title}"${attempt > 1 ? ` (try ${attempt})` : ''}`);
      let verdict;
      if (off) verdict = { pass: true, score: 0, summary: mine ? 'Approved by you.' : 'Not reviewed (the reviewer is off for this channel).', issues: [] as Awaited<ReturnType<typeof reviewVideo>>['issues'], violated: [] as Awaited<ReturnType<typeof reviewVideo>>['violated'], fix: '' };
      else try {
        verdict = await reviewVideo(channel, { videoPath: res.videoPath, dir, duration: res.durationSec, winner: res.winner, qa: res.qa ?? [], spec, title: idea.title, caption: captionFor(idea.caption, spec), postId: post.id, asked: isKatha(spec) ? await askedFor(post.id) : isNews(spec) ? (await newsEdit(post.id))?.asked : undefined });
      } catch (e) {
        // reviewer unavailable (e.g. AI limit): don't post unreviewed videos; retry the whole post later
        await rv.fail(e);
        if ((e as any)?.name === 'PlanLimitError') throw e;
        throw new Error(`Review unavailable: ${e instanceof Error ? e.message : e}`);
      }
      // the owner watched the last version and said what to change: the reviewer still looks, but doesn't overrule them
      const edited = (isToon(spec) || isNews(spec)) && !!(spec.custom as any).edited;
      if (edited && !verdict.pass) verdict = { ...verdict, pass: true };
      const added = off || edited ? 0 : await recordLessons(channel, spec.template, verdict.violated, verdict.issues.map((i) => ({ rule: i.rule, applies_to: i.applies_to, example: i.problem, fix_in: i.fix_in, severity: i.severity })));
      const detail = { score: verdict.score, summary: verdict.summary, issues: verdict.issues, broke_lessons: verdict.violated.map((l) => l.rule), fix: verdict.fix || undefined, new_lessons: added };

      if (verdict.pass) {
        // a fresh file name per render: re-made posts never overwrite (or show a cached copy of) an older video
        const stamp = Date.now().toString(36);
        const video_url = await upload(res.videoPath, `${channel.id}/${post.id}-${stamp}.mp4`, 'video/mp4', meta);
        const thumbnail_url = await upload(res.thumbPath, `${channel.id}/${post.id}-${stamp}.png`, 'image/png', meta);
        // series episodes: re-read the link (set while planning) so the one-per-day rule applies to "post now" too
        const { data: link } = await db.from('posts').select('series_id').eq('id', post.id).single();
        const sid = (link as any)?.series_id ?? null;
        const nowOk = post.post_now && (!sid || !(await seriesDays(channel, sid, post.id)).has(localDay(Date.now(), channel.timezone)));
        const scheduled_for = (isKatha(spec) && !nowOk && await keptSlot(channel, post.id)) || (edited && !nowOk && await sameSlot(channel, post, isNews(spec))) || (nowOk ? new Date().toISOString() : (await nextSlot(channel, { id: post.id, series_id: sid })).toISOString());
        // Moo News: the spoken lines stay with the video, so changing one line later doesn't change how the others sound
        const takes = join(dir, TAKES), news = isNews(spec) ? { spec: { ...spec, custom: { ...(spec.custom as any), edited: undefined, from: undefined, voice: existsSync(takes) ? await upload(takes, `voice/${post.id}-${stamp}.json`, 'application/json', meta) : undefined } }, error: edited ? (await newsEdit(post.id))?.left.join(' ').slice(0, 600) || null : null } : {};
        must(await db.from('posts').update({ ...news, status: 'scheduled', video_url, thumbnail_url, scheduled_for, locked_by: null, reviewed_at: new Date().toISOString(), review: off ? null : { score: verdict.score, summary: verdict.summary, minor: verdict.issues.filter((i) => edited || i.severity === 'minor').map((i) => i.problem), attempts: attempt } }).eq('id', post.id));
        if (isToon(spec)) { await dropPlan(post.id); await forgetDrawn((spec.custom as any).toon); }
        if (isKatha(spec)) { await keepDrawings(channel, spec).catch((e) => rv.log(`Couldn't keep the film's drawings: ${e instanceof Error ? e.message : e}`, 'warn')); await forgetFilm(post.id); }
        if (isNews(spec) && edited) await forgetNewsEdit(post.id);
        if (isStudio(spec)) await forgetTake(post.id).catch(() => {});
        if (isMath(spec)) await recordMath(channel, spec, res.winner, post.id).catch((e) => rv.log(`Couldn't save the fight result: ${e instanceof Error ? e.message : e}`, 'warn'));
        await rv.ok(`${mine ? 'Queued as it is: you approved this film yourself.' : off ? 'Queued without a review (the reviewer is off for this channel).' : `Approved (${verdict.score}/10): ${verdict.summary}`} Scheduled for ${new Date(scheduled_for).toLocaleString('en-US', { timeZone: channel.timezone })}.`, { ...detail, video: video_url });
        return;
      }

      // ---- rejected: keep it as an iteration, learn, fix the plan, try again
      const istamp = Date.now().toString(36);
      const ivid = await upload(res.videoPath, `iterations/${post.id}/${istamp}.mp4`, 'video/mp4', meta);
      const ithumb = await upload(res.thumbPath, `iterations/${post.id}/${istamp}.png`, 'image/png', meta);
      const { count: prior } = await db.from('post_iterations').select('id', { count: 'exact', head: true }).eq('post_id', post.id);
      await db.from('post_iterations').insert({ post_id: post.id, attempt: (prior ?? 0) + 1, video_url: ivid, thumbnail_url: ithumb, spec, score: verdict.score, issues: verdict.issues });
      if (isToon(spec)) await forgetDrawn((spec.custom as any).toon);
      const blockers = verdict.issues.filter((i) => i.severity === 'blocker');
      turnedDown.push(`Try ${tries + 1}, ${objections(verdict)}`);
      // only engine problems (drawing/camera/physics)? A new plan can't fix those: one re-roll, then stop
      // and push this format out of rotation until its renderer is fixed. (Clips are never drawn, so a new cut is always the fix; a film's drawings are its plan.)
      const engineOnly = !clipOf(spec) && !isKatha(spec) && !isToon(spec) && blockers.length > 0 && blockers.every((i) => i.fix_in === 'engine');
      if (engineOnly && tries >= 1 && !isStory(spec)) {
        await rv.fail(new Error(`The ${format.label} renderer itself has problems a new plan can't fix: ${blockers.map((b) => b.problem).join('; ').slice(0, 300)}. Pausing this format until it's fixed.`));
        await db.from('channel_formats').update({ status: 'faded', weight: 0.02, reason: `${ENGINE_PAUSE} (${blockers.map((b) => b.rule).join('; ').slice(0, 200)}). Needs a code fix.${engineTag(spec.template)}`, status_since: new Date().toISOString() }).eq('channel_id', channel.id).eq('format_id', spec.template);
        void report(`engine:${spec.template}`, 'Video engines', 'warn', `${channel.name}: ${format.label} videos are paused. The reviewer keeps rejecting them because of a bug in how this format is drawn (${blockers.map((b) => b.rule).join('; ').slice(0, 200)}). Other formats keep posting.`, `Nothing to do yet: self-repair will try to fix the ${format.label} renderer automatically (at most 2 tries a day) and bring it back if its test videos pass. Details in your vault (Lessons learned.md → Engine problems).`);
        break;
      }
      await rv.log(`Rejected (${verdict.score}/10): ${verdict.summary}${added ? ` Learned ${added} new lesson${added > 1 ? 's' : ''}.` : ''}`, 'warn', { ...detail, video: ivid });
      // a video that isn't good enough is an expected outcome: the review itself worked, so it's no error (and has no stack trace)
      if (tries === MAX_ATTEMPTS - 1) { await rv.ok(`Dropped "${short(idea.title, 90)}" after ${MAX_ATTEMPTS} tries, not good enough to post. ${turnedDown.join(' | ')}`, { ...detail, dropped: true, post_id: post.id, tries: MAX_ATTEMPTS, reasons: turnedDown }); break; }
      await rv.ok(`Rejected (${verdict.score}/10). Fixing: ${verdict.fix || verdict.issues.map((i) => i.problem).join('; ')}`);
      if (engineOnly && !isStory(spec)) { spec = { ...spec, seed: Math.floor(Math.random() * 1e9) }; continue; } // different physics outcome, same plan
      // stories: the reviewer repairs the scenes itself and only those change; a new plan is the fallback
      const own = isStory(spec) ? await repairScenes(channel, spec, idea.title, post.id, verdict.issues) : null;
      if (own) { spec = own; continue; }
      const revised = await revise(channel, post, idea, spec, verdict);
      idea = revised.idea;
      spec = await storyReady(channel, await mathReady(channel, await withStats({ ...revised.spec, brand: brandFor(channel) }), post.id, spec), post.id);
      spec = await lookFirst(channel, spec, idea.title, post.id);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (isStudioWait(e)) { if ((e as any).fromRender) await run.ok(`The recording was broken. ${msg}`); throw e; } // fixed, and waiting to be recorded again
      if (isNoFootage(e)) throw e; // the render was fine; the post waits for footage (index.ts)
      if (isDrawPause(e)) await run.ok(msg).catch(() => {});
      else if ((e as any)?.name === 'PlanLimitError') await run.fail(e).catch(() => {});
      else if (!/^Review unavailable/.test(msg)) {
        // the drawing machines' error names a step and a run number, which can look like a storage problem ("upload-artifact", "...413...")
        const storage = !msg.startsWith('The drawing machines failed') && /storage|bucket|upload|413|payload/i.test(msg);
        void report(storage ? 'storage' : 'render', storage ? 'Storage' : 'Rendering', 'error', `${storage ? 'Upload to Supabase Storage failed' : `Rendering a ${format.label} video failed`}: ${msg.slice(0, 250)}`, storage ? 'Check the Supabase project is active (free projects pause after a week without activity) and the "videos" bucket exists.' : 'Usually a one-off; the post is retried. If it repeats, look at the renderer runs in the activity log.');
        await run.fail(e).catch(() => {});
      }
      throw e;
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  if (isToon(spec)) await dropPlan(post.id);
  if (isKatha(spec)) { if (await undoEdit(post.id, turnedDown.at(-1) ?? '')) return; await forgetFilm(post.id); }
  // the first words are how the morning summary (digest.ts) and self-repair (engine-repair.ts) recognise a dropped video
  must(await db.from('posts').update({ status: 'failed', locked_by: null, error: `Didn't pass review after ${turnedDown.length} tries. ${turnedDown.join(' | ')}` }).eq('id', post.id));
}

/** The time a video the owner changed had before, when that hasn't passed and nothing else took it. `late`: when it passed while the change was made, it goes out right away. */
async function sameSlot(channel: Channel, post: Post, late = false): Promise<string | null> {
  const at = post.scheduled_for; if (!at) return null;
  if (Date.parse(at) < Date.now() + 5 * 60_000) return late ? new Date().toISOString() : null;
  const { data } = await db.from('posts').select('id').eq('channel_id', channel.id).neq('id', post.id).in('status', ['scheduled', 'publishing', 'published']).eq('scheduled_for', at).limit(1);
  return data?.length ? null : new Date(at).toISOString();
}

const isStudio = (spec: SimSpec) => getFormat(spec.template)?.family === STUDIO_FAMILY;
const isNews = (spec: SimSpec) => getFormat(spec.template)?.family === NEWS_FAMILY;
const isToon = (spec: SimSpec) => getFormat(spec.template)?.family === TOON_FAMILY;
const isKatha = (spec: SimSpec) => getFormat(spec.template)?.family === KATHA_FAMILY;
const isMath = (spec: SimSpec) => getFormat(spec.template)?.family === MATH_FAMILY;
/** Math War: turns the plan's fighter keys into saved roster balls (and runs tournaments / no-repeat matchups). */
async function mathReady(channel: Channel, spec: SimSpec, postId: string, prev?: SimSpec) {
  return isMath(spec) ? prepareMath(channel, spec, postId, prev) : spec;
}

const isStory = (spec: SimSpec) => getFormat(spec.template)?.family === STORY_FAMILY;
/** Guru Tales: cleans the script against the saved characters, links saga parts, copies the designs and the voice. */
async function storyReady(channel: Channel, spec: SimSpec, postId: string) {
  return isStory(spec) ? prepareStory(channel, spec, postId) : spec;
}

/** Before a story is spoken and rendered, the reviewer looks at its scenes as stills and fixes them itself (agents/fixer.ts). Off when the channel's reviewer is off. */
async function lookFirst(channel: Channel, spec: SimSpec, title: string, postId: string): Promise<SimSpec> {
  if (!isStory(spec) || !reviewerOn(channel)) return spec;
  const run = await Run.start('reviewer', channel.id, postId, `Looking through the scenes of "${title}" before it is rendered`);
  try {
    const r = await fixStory(channel, spec, title, postId, (m) => run.log(m));
    await run.ok(r.fixed.length ? `Fixed ${r.fixed.length} scene${r.fixed.length > 1 ? 's' : ''} before rendering: ${short(r.fixed.join(' '), 400)}` : 'Every scene looks right. Rendering it.', { fixed: r.fixed, engine: r.engine });
    await fileEngine(channel, spec, r.engine);
    return r.spec;
  } catch (e) { await run.fail(e); if ((e as any)?.name === 'PlanLimitError') throw e; return spec; } // it is still watched after the render
}
/** Drawing mistakes no plan can avoid: filed as engine problems, which the Engine overseer turns into a code fix when they keep coming. */
const fileEngine = (channel: Channel, spec: SimSpec, seen: string[]) => (seen.length ? recordLessons(channel, spec.template, [], seen.map((e) => ({ rule: e, applies_to: 'this_format' as const, fix_in: 'engine' as const, severity: 'blocker' }))).catch(() => 0) : Promise.resolve(0));
/** After watching the finished story: the reviewer repairs the scenes it turned down. Null when it changed nothing. */
async function repairScenes(channel: Channel, spec: SimSpec, title: string, postId: string, issues: { problem: string; severity: 'blocker' | 'minor' }[]): Promise<SimSpec | null> {
  const run = await Run.start('reviewer', channel.id, postId, `Fixing "${title}" itself`);
  try {
    const r = await fixStory(channel, spec, title, postId, (m) => run.log(m), issues);
    await run.ok(r.fixed.length ? `Fixed ${short(r.fixed.join(' '), 400)}. Rendering it again.` : 'Nothing it could fix by changing the scenes; the ideator plans it again.', { fixed: r.fixed, engine: r.engine });
    await fileEngine(channel, spec, r.engine);
    return r.fixed.length ? r.spec : null;
  } catch (e) { await run.fail(e); if ((e as any)?.name === 'PlanLimitError') throw e; return null; }
}

/** The words that used to be on screen live in the caption now: the question + where the data came from. */
export function captionFor(caption: string, spec: SimSpec) {
  const lines = [caption.trim()];
  // a story's caption is exactly what was planned: the filler question of the sims doesn't belong there
  if (![STORY_FAMILY, CLIP_FAMILY, NEWS_FAMILY, KATHA_FAMILY, ITHIHASA_FAMILY, TOON_FAMILY, STUDIO_FAMILY].includes(getFormat(spec.template)?.family ?? '') && spec.endCard && !caption.includes(spec.endCard)) lines.push(spec.endCard);
  const names = searchText((spec.custom as any)?.ithihasa?.plan?.search); if (names) lines.push('', names); // Ithihasa: characters and famous events, so people find it
  if (isToon(spec)) lines.push('Voices are AI generated.');
  if (isKatha(spec)) lines.push('⚡ Contains flashing images. Instrument samples: FluidR3 GM (CC BY 3.0), VCSL (CC0).');
  // clips: the creator's credit and what the campaign asks for (clips/footage.ts)
  const extra = clipOf(spec)?.caption ?? [];
  if (extra.includes('#ad')) lines[0] = `#ad ${lines[0]}`; // campaigns want the paid label first, where nobody can miss it
  lines.push(...extra.filter((l) => l !== '#ad'));
  if (spec.stat?.source) lines.push(`Data: ${spec.stat.label} (${spec.stat.source})`);
  return lines.filter((l) => l || names).join('\n');
}
