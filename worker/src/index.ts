import { config } from './config.js';
import { closeFinishedSeries, episodeReady } from './series.js';
import { db, lastRunAt, must, Run, type Channel, type Post } from './db.js';
import { analyze } from './agents/analyst.js';
import { produce } from './agents/producer.js';
import { refreshEndings } from './agents/refresh.js';
import { publish, uploadAhead } from './agents/publisher.js';
import { awake, nextSlot } from './agents/schedule.js';
import { scout } from './agents/scout.js';
import { strategize } from './agents/strategist.js';
import { allFormats, FORMATS, loadRegistry } from './formats/index.js';
import { recoverFixedEngines } from './formats/engine-recover.js';
import { repairEngines } from './formats/engine-repair.js';
import { channelFamily, liveFormats, resolveFamily } from './formats/lifecycle.js';
import { savePromptPreview, syncInstructionsNote } from './instructions.js';
import { inventFormat } from './agents/inventor.js';
import { ideaLab, singleFormatId } from './agents/themes.js';
import { diagnose, flushAlerts, report } from './health.js';
import { formatChanges, sendAlerts } from './alerts.js';
import { checkToken } from './platforms/index.js';
import { reviewerOn, reviewVideo } from './agents/reviewer.js';
import { consolidate, recordLessons } from './lessons.js';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { flushNotes, loadVault, syncRefs } from './vault.js';
import { keepOrder, undoEdit } from './katha/edits.js';
import { undoNewsEdit } from './news/edits.js';
import { isFilmPause } from './katha/store.js';
import { HELD_BY, isDrawPause, wakeDrawn } from './render/toon/remote.js';
import { isPlanLimit, loadSettings, pausedUntil } from './limits.js';
import { duetOn, duetTurn, operatorMode } from './duet.js';
import { cleanupStorage } from './cleanup.js';
import { syncChangelog } from './changelog.js';
import { morningDigest } from './digest.js';
import { finishOverseers, oversee, overseerCommand } from './overseers/index.js';
import { syncPortraits } from './story/portraits.js';
import { CLIP_FAMILY, KATHA_FAMILY, ITHIHASA_FAMILY, TOON_FAMILY, STUDIO_FAMILY, MATH_FAMILY, NEWS_FAMILY } from './formats/index.js';
import { filmBusy, overBudget, sendBack } from './ithihasa/film.js';
import { isEpisodePost, startEpisodes } from './ithihasa/store.js';
import { holdPost, isStudioWait, watchRecordings } from './studio/record.js';
import { footageHealth, footageLeft, holdForFootage, isNoFootage, watchFootage } from './clips/store.js';
import { trackPayouts } from './clips/payouts.js';
import { syncSeason, trackSeason } from './math/season.js';

const PIPELINE = ['queued', 'ideating', 'rendering', 'awaiting_approval', 'scheduled'];

async function channels(): Promise<Channel[]> {
  const list = must(await db.from('channels').select('*').eq('status', 'active')) as Channel[];
  // the kind of video each channel makes is picked here, never by the owner (Claude only for a brand-new channel)
  const askAI = !(await pausedUntil());
  return Promise.all(list.map((c) => resolveFamily(c, askAI)));
}

/** Keep about one day of posts in the pipeline for every autopilot channel. */
async function plan(channel: Channel) {
  if (!channel.autopilot || channel.posts_per_day < 1) return;
  // one-format channel whose format isn't built yet: make nothing, rather than failing every video
  const single = singleFormatId(channel);
  if (single && !allFormats().some((f) => f.id === single)) return;
  // a channel whose kind of video has no engine yet makes nothing (it's flagged instead, never forced into a sim)
  if (!single && channelFamily(channel) === 'none') {
    void report(`engine-missing:${channel.id}`, 'Video engines', 'warn', `${channel.name} needs its own video engine: none of the existing ones makes this kind of video, so it isn't making videos yet.`, 'Ask Claude to build an engine (a format family) for this channel.', channel.id);
    return;
  }
  // clips need footage: with none left the channel waits for more instead of failing every video
  if (channelFamily(channel) === CLIP_FAMILY) {
    const f = await footageLeft(channel), h = footageHealth(channel.name, f, channel.posts_per_day);
    void report(`footage:${channel.id}`, 'Footage', h.status, h.message, h.fix, channel.id);
    if (!f.left) return;
  }
  let { count } = await db.from('posts').select('id', { count: 'exact', head: true }).eq('channel_id', channel.id).in('status', PIPELINE);
  // weekly episodes come on top of the daily Shorts, on their own track
  if (channelFamily(channel) === ITHIHASA_FAMILY) { await startEpisodes(channel); const { data } = await db.from('posts').select('spec').eq('channel_id', channel.id).in('status', PIPELINE); count = (data ?? []).filter((p: any) => !isEpisodePost(p.spec)).length; }
  // skits wait for the owner's PC, so a few are always on their way: one day without the PC is no day without a video
  const missing = channel.posts_per_day * (channelFamily(channel) === STUDIO_FAMILY ? 3 : 1) - (count ?? 0);
  if (missing <= 0) return;
  const run = await Run.start('planner', channel.id);
  for (let i = 0; i < missing; i++) await db.from('posts').insert({ channel_id: channel.id, origin: 'agent' });
  await run.ok(`Queued ${missing} new post${missing > 1 ? 's' : ''} to keep ${channel.posts_per_day}/day going`);
}

async function handleCommands() {
  const { data } = await db.from('commands').select('*').eq('status', 'pending').order('created_at').limit(10);
  for (const cmd of data ?? []) {
    try {
      const { data: raw } = await db.from('channels').select('*').eq('id', cmd.channel_id).single();
      const ch = raw ? await resolveFamily(raw as Channel, !(await pausedUntil())) : raw;
      if (cmd.type === 'scout_now' && ch) await scout(ch as Channel);
      if (cmd.type === 'analyze_now' && ch) await analyze(ch as Channel);
      if (cmd.type === 'strategize_now' && ch) await strategize(ch as Channel);
      // one-format channels get a new idea theme instead of a new format
      if (cmd.type === 'invent_format' && ch) await (singleFormatId(ch as Channel) ? ideaLab(ch as Channel, cmd.payload?.brief ?? 'requested from the dashboard', (ch as any).style?.strategy?.playbook) : inventFormat(ch as Channel, cmd.payload?.brief ?? 'requested from the dashboard', (ch as any).style?.strategy?.playbook));
      if (cmd.type.startsWith('overseer_')) await overseerCommand(cmd.type, cmd.payload ?? {}, must(await db.from('channels').select('*')) as Channel[]);
      if (cmd.type === 'vault_sync' && ch) {
        const run = await Run.start('scout', (ch as Channel).id, null, 'Syncing references from the Obsidian vault');
        const n = await syncRefs(ch as Channel, await loadVault(ch as Channel));
        await run.ok(`Synced ${n} vault references`);
      }
      if (cmd.type === 'publish_now') await db.from('posts').update({ status: 'scheduled', scheduled_for: new Date().toISOString() }).eq('id', cmd.payload.post_id).in('status', ['scheduled', 'awaiting_approval']);
      if (cmd.type === 'retry_post' && cmd.payload?.note) { const no = await sendBack(cmd.payload.post_id, String(cmd.payload.note).slice(0, 1500)); if (no) await db.from('posts').update({ error: `Your note could not be used: ${no}` }).eq('id', cmd.payload.post_id); }
      else if (cmd.type === 'retry_post') {
        const { data: p } = await db.from('posts').select('video_url').eq('id', cmd.payload.post_id).single();
        const { data: edit } = await db.from('worker_state').select('key').eq('key', `toon:edit:${cmd.payload.post_id}`).maybeSingle(); // an edit that didn't work is tried again, the old video isn't posted instead
        await db.from('posts').update(p?.video_url && !edit ? { status: 'scheduled', scheduled_for: new Date().toISOString(), error: null } : { status: 'queued', error: null }).eq('id', cmd.payload.post_id);
      }
      await db.from('commands').update({ status: 'done', done_at: new Date().toISOString() }).eq('id', cmd.id);
    } catch (e) {
      if (isPlanLimit(e)) continue; // try again once the Claude plan resets
      console.error('command failed', cmd.type, e);
      await db.from('commands').update({ status: 'failed', done_at: new Date().toISOString() }).eq('id', cmd.id);
    }
  }
}

let runDeadline = Infinity; // --once: when this run must stop

async function tick(): Promise<boolean> {
  let busy = false;
  await db.from('worker_heartbeats').upsert({ worker_id: config.workerId, seen_at: new Date().toISOString(), info: { version: 1 } });
  await loadRegistry();
  await handleCommands();
  const chans = await channels();
  const byId = new Map(chans.map((c) => [c.id, c]));

  // Claude plan limit hit earlier? Skip every AI step until it resets (publishing still runs).
  const aiOk = async () => !(await pausedUntil());
  // scouting, making and reviewing videos follow the owner's Claude / Duet switch (duet.ts)
  const canMake = async () => { const mode = await operatorMode(); return mode === 'duet' ? duetTurn() : (await aiOk()) || (mode === 'auto' && await duetOn()); };
  for (const ch of chans) {
    // Moo News, the katha films, Comic TV and Ithihasa find their stories themselves (news/store.ts, katha/store.ts, ithihasa/store.ts); the scout's trend search costs money and nothing there would read it
    if (![NEWS_FAMILY, KATHA_FAMILY, ITHIHASA_FAMILY, TOON_FAMILY, STUDIO_FAMILY].includes(channelFamily(ch)) && await canMake() && Date.now() - (await lastRunAt('scout', ch.id)) > config.scoutEveryHours * 3600_000) await scout(ch);
    if (Date.now() - (await lastRunAt('analyst', ch.id)) > config.analyzeEveryHours * 3600_000) await analyze(ch);
    await plan(ch);
    if (channelFamily(ch) === STUDIO_FAMILY) await watchRecordings(ch).catch((e) => console.error('skit recordings', e));
    if (channelFamily(ch) === CLIP_FAMILY) await watchFootage(ch).catch((e) => console.error('waiting for footage', e));
    if (channelFamily(ch) === CLIP_FAMILY) await trackPayouts(ch); // anything the publisher couldn't save
    await closeFinishedSeries(ch).catch(() => {});
    if (channelFamily(ch) === MATH_FAMILY) {
      await syncSeason(ch).catch((e) => console.error('Math War season', e));
      await trackSeason(ch).catch((e) => console.error('Math War before/after', e));
    }
    // channel instructions: mirror to the vault when changed, and save what each agent is told for the dashboard
    await syncInstructionsNote(ch).catch((e) => console.error('instructions note', e));
    await savePromptPreview(ch, (await liveFormats(ch).catch(() => [])).map((x) => x.def)).catch((e) => console.error('prompt preview', e));
  }

  // approved posts arrive as scheduled with no time yet -> give them the next slot
  const { data: unslotted } = await db.from('posts').select('id,channel_id,series_id').eq('status', 'scheduled').is('scheduled_for', null);
  for (const p of unslotted ?? []) {
    const ch = byId.get(p.channel_id);
    if (ch) await db.from('posts').update({ scheduled_for: (await nextSlot(ch, p as any)).toISOString() }).eq('id', p.id);
  }

  // publish everything that's due
  const { data: due } = await db.from('posts').select('*').eq('status', 'scheduled').lte('scheduled_for', new Date().toISOString()).order('scheduled_for');
  for (const p of (due ?? []) as Post[]) {
    const ch = byId.get(p.channel_id);
    if (!ch) continue;
    // missed its slot by hours (worker or channel was paused)? give it the next slot instead of a burst
    if (Date.now() - new Date(p.scheduled_for!).getTime() > 2 * 3600_000) { await db.from('posts').update({ scheduled_for: (await nextSlot(ch, p as any)).toISOString() }).eq('id', p.id); if ((ch.style as any)?.format_family === 'katha') await keepOrder(ch, p.id); continue; }
    // series: in order, and at most one episode of a series per day (worker/src/series.ts)
    if (!(await episodeReady(ch, p as any))) { await db.from('posts').update({ scheduled_for: (await nextSlot(ch, p as any)).toISOString(), post_now: false }).eq('id', p.id); continue; }
    busy = true; await publish(ch, p);
  }

  // weekly episodes are uploaded as soon as they are finished, set to go public at their time (publisher.ts)
  const { data: ahead } = await db.from('posts').select('*').eq('status', 'scheduled').gt('scheduled_for', new Date(Date.now() + 30 * 60_000).toISOString()).not('spec->custom->ithihasa->master', 'is', null);
  for (const p of (ahead ?? []) as Post[]) { const ch = byId.get(p.channel_id); if (ch) try { busy = (await uploadAhead(ch, p)) || busy; } catch (e) { console.error('episode upload failed', e); } }

  // a platform that failed on an already-published video (e.g. a setting since fixed) gets retried: one video per run, 3 tries, 2 days
  try {
    const { data: retries } = await db.from('publications').select('post_id,channel_id,failed_at,posts!inner(status,published_at)')
      .eq('status', 'failed').lt('attempts', 3).eq('posts.status', 'published')
      .gte('posts.published_at', new Date(Date.now() - 48 * 3600_000).toISOString())
      .lt('failed_at', new Date(Date.now() - 45 * 60_000).toISOString()).limit(1);
    const r = (retries ?? [])[0] as any;
    const ch = r && byId.get(r.channel_id);
    if (ch && ch.status !== 'paused') {
      const { data: p } = await db.from('posts').select('*').eq('id', r.post_id).single();
      if (p && !((p as any).spec?.custom?.clip?.pay && !awake(ch, Date.now()))) { busy = true; await publish(ch, p as Post, true); }
    }
  } catch (e) { console.error('platform retry failed', e); }

  // formats paused for renderer problems come back once their renderer version changes
  try { await recoverFixedEngines(); } catch (e) { console.error('engine recovery failed', e); }
  // videos already waiting get the current ending of their format (no AI: a re-render of the same spec)
  try { busy = (await refreshEndings()) || busy; } catch (e) { console.error('ending refresh failed', e); }

  // circuit breaker: if a channel's videos keep failing review, stop burning plan usage on it this hour
  // only failures since the last code change count: a fix shouldn't be blocked by the bug it fixed
  const since = new Date(Math.max(Date.now() - 3 * 3600_000, breakerResetAt)).toISOString();
  const { data: recentFails } = await db.from('posts').select('channel_id').eq('status', 'failed').gte('updated_at', since);
  const failing = new Set<string>();
  for (const ch of chans) if ((recentFails ?? []).filter((r: any) => r.channel_id === ch.id).length >= 3) {
    failing.add(ch.id);
    void report(`breaker:${ch.id}`, 'Video quality', 'warn', `${ch.name}: 3+ videos failed review in the last 3 hours, so making new ones is paused for this hour to save your Claude plan.`, 'Open the Queue tab: each dropped video says why. Usually a format needs fixing; it resumes automatically next hour.', ch.id);
  } else void report(`breaker:${ch.id}`, 'Video quality', 'ok', `${ch.name}: videos are passing review.`, undefined, ch.id);

  // reviewer calibration: if it turns down almost everything, tell the owner how to loosen it
  for (const ch of chans) {
    if (!reviewerOn(ch)) continue; // the owner turned the reviewer off for this channel
    const { data: rv } = await db.from('agent_runs').select('summary').eq('agent', 'reviewer').eq('channel_id', ch.id).eq('status', 'succeeded').gte('started_at', new Date(Date.now() - 24 * 3600_000).toISOString()).order('started_at', { ascending: false }).limit(12);
    const verdicts = (rv ?? []).map((r: any) => String(r.summary)).filter((x) => /^(Approved|Rejected)/.test(x));
    const rejected = verdicts.filter((x) => x.startsWith('Rejected')).length;
    if (verdicts.length >= 8 && rejected / verdicts.length >= 0.75) void report(`reviewer_rate:${ch.id}`, 'Video quality', 'warn', `${ch.name}: the reviewer turned down ${rejected} of the last ${verdicts.length} videos.`, 'Watch a few rejected iterations on the Queue tab. If they look fine, press "Use this one" (the reviewer learns from that), mark its notes "Not a problem" on the Strategy tab, or set Reviewer strictness to Relaxed there.', ch.id);
    else if (verdicts.length >= 4) void report(`reviewer_rate:${ch.id}`, 'Video quality', 'ok', `${ch.name}: the reviewer passed ${verdicts.length - rejected} of the last ${verdicts.length} videos.`, undefined, ch.id);
  }

  await wakeDrawn().catch((e) => console.error('waking drawn episodes failed', e));
  // make one video per tick (user prompts first, thanks to priority)
  const { data: claimed } = (failing.size === chans.length && chans.length) || !(await canMake()) ? { data: [] } : await db.rpc('claim_next_post', { worker: config.workerId });
  const post = (claimed as Post[] | null)?.[0];
  if (post && failing.has(post.channel_id)) await db.from('posts').update({ status: 'queued', locked_by: null }).eq('id', post.id);
  // one Ithihasa film at a time: the next waits in line without holding up the others
  else if (post && channelFamily(byId.get(post.channel_id) ?? ({ style: {} } as Channel)) === ITHIHASA_FAMILY && (await filmBusy() || await overBudget(byId.get(post.channel_id)!))) await db.from('posts').update({ status: 'queued', locked_by: null, priority: -1 }).eq('id', post.id);
  else if (post) {
    busy = true;
    const ch = byId.get(post.channel_id);
    if (ch) {
      try {
        await produce(ch, post);
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        // no reviewer available (e.g. AI usage limit): never post unreviewed; try again next run
        // a film that isn't finished yet lets the other channels go first, then goes on where it stopped
        // a finished skit is recorded on the owner's PC first; it comes back by itself (studio/record.ts)
        if (isStudioWait(e)) await holdPost(post, (e as Error).message.match(/^"(.+)" is ready/)?.[1]);
        else if (isNoFootage(e)) await holdForFootage(post); // comes back by itself once there is footage (clips/store.ts)
        else if (isFilmPause(e)) await db.from('posts').update({ status: 'queued', locked_by: null, priority: -1 }).eq('id', post.id);
        else if (isDrawPause(e)) await db.from('posts').update({ status: 'rendering', locked_by: HELD_BY }).eq('id', post.id); // other machines draw it (render/toon/remote.ts)
        else if (isPlanLimit(e) || msg.startsWith('Review unavailable')) await db.from('posts').update({ status: 'queued', locked_by: null }).eq('id', post.id);
        else if (await undoEdit(post.id, msg).catch(() => false)) { /* the owner's change failed: the version from before is back */ }
        else if (await undoNewsEdit(post.id, e).catch(() => false)) { /* the same for Moo News */ }
        else await db.from('posts').update({ status: 'failed', error: msg, locked_by: null }).eq('id', post.id);
      }
    }
  }
  // videos queued before the reviewer existed (or while it was unavailable) get reviewed too
  if (!post && await canMake()) busy = (await reviewBacklog(byId)) || busy;

  // formats paused for renderer problems: Claude patches that format's engine (sandboxed), tests it, and
  // brings it back only if the test videos pass (at most one attempt per run, 2 a day per format)
  if (await aiOk()) {
    try { busy = (await repairEngines((runDeadline - Date.now()) / 60_000)) || busy; } catch (e) { if (!isPlanLimit(e)) console.error('engine repair failed', e); }
  }

  // keep the video bucket under the free 1 GB (no-op unless 2 hours have passed)
  await cleanupStorage();

  // story channels: every character has a portrait on the dashboard (new and changed designs are drawn here)
  // paused channels too: drawing needs no AI, and the owner looks at the cast while a channel is paused
  const { data: allChans } = await db.from('channels').select('*');
  for (const ch of ((allChans as Channel[] | null) ?? chans)) {
    if ((ch.style as { format_family?: string })?.format_family !== 'story') continue;
    try { const n = await syncPortraits(ch); if (n) console.log(`drew ${n} character portrait(s) for ${ch.name}`); } catch (e) { console.error('portraits failed', e); }
  }

  // slow, thoughtful work last, so it never holds up a due post or the next video
  for (const ch of chans) {
    if (await aiOk() && Date.now() - (await lastRunAt('strategist', ch.id)) > config.strategizeEveryHours * 3600_000) { busy = true; await strategize(ch); }
  }
  // the overseers look at everything once per run, after the channels' own agents
  try { await oversee(chans, (runDeadline - Date.now()) / 60_000); } catch (e) { console.error('overseers failed', e); }
  return busy;
}

/** Review one already-queued video that never passed the reviewer; bad ones go back to be remade. */
const backlogFailed = new Set<string>(); // videos whose review failed during this run: not retried until the next run
async function reviewBacklog(byId: Map<string, Channel>): Promise<boolean> {
  const { data } = await db.from('posts').select('*').eq('status', 'scheduled').is('reviewed_at', null).not('video_url', 'is', null).order('scheduled_for').limit(10);
  // channels with the reviewer off are skipped (their videos stay queued unchecked)
  const p = ((data as Post[] | null) ?? []).find((x) => !backlogFailed.has(x.id) && (!byId.get(x.channel_id) || reviewerOn(byId.get(x.channel_id)!)));
  const ch = p && byId.get(p.channel_id);
  if (!p || !ch) return false;
  const dir = join(config.workDir, `review-${p.id}`);
  mkdirSync(dir, { recursive: true });
  const run = await Run.start('reviewer', ch.id, p.id, `Checking already-queued "${p.title}"`);
  try {
    const file = join(dir, 'video.mp4');
    const res = await fetch(p.video_url!);
    if (!res.ok) throw new Error(`could not download the video (${res.status})`);
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    const duration = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString()) || 30;
    const spec = p.spec as any;
    const v = await reviewVideo(ch, { videoPath: file, dir, duration, winner: null, spec, title: p.title ?? '', caption: p.caption ?? '', postId: p.id });
    const added = await recordLessons(ch, spec.template, v.violated, v.issues.map((i) => ({ rule: i.rule, applies_to: i.applies_to, example: i.problem, fix_in: i.fix_in, severity: i.severity })));
    const detail = { score: v.score, summary: v.summary, issues: v.issues, broke_lessons: v.violated.map((l) => l.rule), new_lessons: added };
    if (v.pass) {
      await db.from('posts').update({ reviewed_at: new Date().toISOString(), review: { score: v.score, summary: v.summary, attempts: 1 } }).eq('id', p.id);
      await run.ok(`Approved (${v.score}/10): ${v.summary}`, detail);
    } else {
      const { count } = await db.from('post_iterations').select('id', { count: 'exact', head: true }).eq('post_id', p.id);
      await db.from('post_iterations').insert({ post_id: p.id, attempt: (count ?? 0) + 1, video_url: p.video_url, thumbnail_url: p.thumbnail_url, spec, score: v.score, issues: v.issues });
      await db.from('posts').update({ status: 'queued', scheduled_for: null, video_url: null, thumbnail_url: null, priority: 5 }).eq('id', p.id);
      await run.ok(`Rejected (${v.score}/10): ${v.summary} Sent back to be remade.`, detail);
    }
  } catch (e) {
    await run.fail(e);
    backlogFailed.add(p.id);
    return false; // don't spin on the same video; it's tried again next run
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return true;
}

/** Problems we can see before doing any work: missing keys/logins. */
async function bootChecks() {
  const hasLlm = config.llmProvider === 'claude-code' ? !!process.env.CLAUDE_CODE_OAUTH_TOKEN || config.workerId !== 'github-actions' : config.llmProvider === 'openai' ? !!config.openaiKey : !!config.anthropicKey;
  if (!hasLlm) await report('llm', 'AI model', 'error', 'No AI login is set, so the agents cannot write ideas or learn.', 'Run `claude setup-token` on your computer and add it as the GitHub secret CLAUDE_CODE_OAUTH_TOKEN.');
  const { data: accts } = await db.from('platform_accounts').select('platform').eq('enabled', true);
  const need = new Set((accts ?? []).map((a: any) => a.platform));
  const missing = [need.has('youtube') && !config.google.clientId && 'GOOGLE_CLIENT_ID/SECRET', need.has('tiktok') && !config.tiktok.clientKey && 'TIKTOK_CLIENT_KEY/SECRET'].filter(Boolean);
  await report('platform_keys', 'Platforms', missing.length ? 'error' : 'ok', missing.length ? `Connected accounts need app keys the worker doesn't have: ${missing.join(', ')}.` : 'Worker has the app keys for every connected platform.', missing.length ? 'Add those as GitHub secrets (same values as in Vercel).' : undefined);
  // expired or revoked platform sign-ins (e.g. YouTube in Testing mode lapses after 7 days): catch it before a post is due
  const { data: full } = await db.from('platform_accounts').select('*, channels(name)').eq('enabled', true);
  for (const a of (full ?? []) as any[]) {
    const label = `${a.channels?.name ?? 'Channel'} · ${a.platform}`;
    try {
      if (!(await checkToken(a))) continue;
      await report(`signin:${a.channel_id}:${a.platform}`, 'Platforms', 'ok', `${label}: signed in.`, undefined, a.channel_id);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      const d = diagnose(msg);
      if (d.status !== 'error') continue; // network blips: try again next run
      await report(`signin:${a.channel_id}:${a.platform}`, 'Platforms', 'error', `${label}: the sign-in stopped working, so videos can't post there. ${d.why}.`, `Open ${a.channels?.name ?? 'the channel'} → Accounts and press Connect on ${a.platform} again.`, a.channel_id);
    }
  }
}

/** Publish the format catalog so the dashboard can offer it per channel. */
async function syncFormats() {
  await db.from('formats').upsert(FORMATS.map((f) => ({ id: f.id, family: f.family, label: f.label, pitch: f.pitch, tags: f.tags, origin: 'builtin', guide: f.guide, min_competitors: f.minCompetitors, max_competitors: f.maxCompetitors, countries: !!f.countries, updated_at: new Date().toISOString() })));
  await fixScaleExamples();
  await fixBridgePalette();
}

/** tilt_scale is an invented format, so its guide lives in its row. Its area examples used Brazil and Australia, only ~10% apart,
 *  against its own "at least 15%" rule; Algeria (2.38M km²) and Mexico (1.96M km²) keep it. Does nothing once the row is fixed. */
async function fixScaleExamples() {
  const { data } = await db.from('formats').select('guide').eq('id', 'tilt_scale').maybeSingle();
  const guide = (data as { guide: string | null } | null)?.guide;
  const fixed = guide?.replace(/\bBrazil(\s+(?:vs\.?|or|and)\s+)Australia\b/g, 'Algeria$1Mexico');
  if (fixed && fixed !== guide) must(await db.from('formats').update({ guide: fixed, updated_at: new Date().toISOString() }).eq('id', 'tilt_scale'));
}

/** bridge_snap is an invented format too. Its guide called the palette a free choice, but Crusher sims take every colour from the
 *  engine's look (render/crush-look.ts, crush-scene.ts) and families.ts says so. Left alone if its own code does read the plan's
 *  palette. Does nothing once the row is fixed. */
async function fixBridgePalette() {
  const { data } = await db.from('formats').select('guide,code').eq('id', 'bridge_snap').maybeSingle();
  const row = data as { guide: string | null; code: string | null } | null;
  const fixed = row?.guide?.replace(/\bpalette and sound:\s*free choice\./i, 'sound: free choice. palette: ignored.');
  if (!row || !fixed || fixed === row.guide) return;
  if (!row.code || /\bspec\s*[?!]?\.\s*palette\b|\bpalette\b[^{}=]*\}\s*=\s*(this\.)?spec\b/.test(row.code)) { console.warn('bridge_snap: guide not changed, its engine code is missing or reads the palette'); return; }
  must(await db.from('formats').update({ guide: fixed, updated_at: new Date().toISOString() }).eq('id', 'bridge_snap'));
}

async function recover() {
  // anything this worker was holding when it last stopped goes back in line
  await db.from('posts').update({ status: 'queued', locked_by: null }).eq('locked_by', config.workerId).in('status', ['ideating', 'rendering']);
  await db.from('posts').update({ status: 'scheduled', locked_by: null }).eq('locked_by', config.workerId).eq('status', 'publishing');
  await db.from('agent_runs').update({ status: 'failed', summary: 'Worker restarted', finished_at: new Date().toISOString() }).eq('status', 'running').lt('started_at', new Date(Date.now() - 30 * 60_000).toISOString());
}

let breakerResetAt = 0;
/** Fingerprint of the worker's code; when it changes, old review failures stop counting. */
async function noteCodeVersion() {
  const { createHash } = await import('node:crypto');
  const { readdirSync, readFileSync, statSync } = await import('node:fs');
  const h = createHash('sha1');
  const walk = (d: string) => { for (const f of readdirSync(d).sort()) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.ts$/.test(f)) h.update(readFileSync(p)); } };
  walk(join(process.cwd(), 'src'));
  const hash = h.digest('hex');
  const { data } = await db.from('worker_state').select('value').eq('key', 'code').maybeSingle();
  const v = (data as any)?.value ?? {};
  if (v.hash !== hash) await db.from('worker_state').upsert({ key: 'code', value: { hash, changed_at: new Date().toISOString() }, updated_at: new Date().toISOString() });
  breakerResetAt = v.hash !== hash ? Date.now() : new Date(v.changed_at ?? 0).getTime();
}

async function main() {
  console.log(`Feedloop worker ${config.workerId} starting (model ${config.model})`);
  // when this run started: the hourly clock (/api/tick) uses it so a long run doesn't make it skip the next hour
  await db.from('worker_state').upsert({ key: 'run_started', value: { at: new Date().toISOString() }, updated_at: new Date().toISOString() }).then(() => {}, () => {});
  await loadSettings().catch(() => {});
  await noteCodeVersion().catch((e) => console.error('version check failed', e));
  await recover();
  await syncFormats().catch((e) => console.error('format sync failed', e));
  await bootChecks();
  // what changed behind each channel, for the dashboard's Updates tab
  await syncChangelog().catch((e) => console.error('changelog sync failed', e));
  // before any long work (but after the changelog, which it lists), so it arrives at 8 and not when the run ends
  await morningDigest().catch((e) => console.error('morning summary failed', e));
  // merge the reviewer's rules if they've piled up (keeps the ideator's instructions short and sane)
  if (!(await pausedUntil())) for (const ch of await channels()) await consolidate(ch).catch((e) => console.error('lesson merge failed', e));
  // --once: for free schedulers (GitHub Actions). Work until nothing is left to do, then exit.
  if (process.argv.includes('--once')) {
    const started = Date.now();
    const deadline = Date.now() + Number(process.env.ONCE_MAX_MINUTES || 40) * 60_000;
    runDeadline = deadline;
    let idle = 0;
    while (Date.now() < deadline && idle < 2) {
      try { idle = (await tick()) ? 0 : idle + 1; } catch (e) { console.error('tick failed:', e); idle++; }
      await flushNotes(30 * 60_000); // a long run saves half-way, so a stop loses little
    }
    await flushNotes(); // before the overseers' code fixes, which start from main
    await recover();
    await finishOverseers().catch((e) => console.error('overseer fix', e));
    await flushAlerts();
    await sendAlerts();
    await formatChanges();
    await flushNotes();
    // GitHub Actions minutes are the free runner's budget: log what this run used
    const minutes = Math.ceil((Date.now() - started) / 60_000) + 1; // + ~1 min of setup (checkout, npm ci)
    await db.from('costs').insert({ kind: 'hosting', provider: 'github-actions', units: minutes, unit_label: 'minutes', usd: 0, meta: {} }).then(() => {}, () => {});
    process.exit(0);
  }
  for (;;) {
    const t0 = Date.now();
    try {
      await tick();
    } catch (e) {
      console.error('tick failed:', e);
    }
    await flushNotes(30 * 60_000);
    await sendAlerts();
    await formatChanges();
    await morningDigest().catch((e) => console.error('morning summary failed', e));
    await new Promise((r) => setTimeout(r, Math.max(1000, config.tickMs - (Date.now() - t0))));
  }
}

// START_CHECK: load everything and stop (the check before an overseer's fix is merged)
if (process.env.START_CHECK) { console.log('starts'); process.exit(0); } else main();
