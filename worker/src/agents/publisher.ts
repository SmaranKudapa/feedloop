import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { config } from '../config.js';
import { db, must, Run, type Channel, type PlatformAccount, type Post } from '../db.js';
import { platforms } from '../platforms/index.js';
import { diagnose, report } from '../health.js';
import { notify } from '../alerts.js';
import { getFormat, MATH_FAMILY } from '../formats/index.js';
import { mathBeforePublish, mathPublished } from '../math/store.js';
import type { SimSpec } from '../render/types.js';
import { upload } from './producer.js';
import { dropMasters, getMaster } from '../ithihasa/masters.js';
import { strictSeries } from '../series.js';
import { trackPayouts } from '../clips/payouts.js';

const warned = new Map<string, number>();

/** scheduled (due) -> publishing -> published | failed. Posts the same video to every connected platform. */
export async function publish(channel: Channel, post: Post, retry = false) {
  const { data: accts } = await db.from('platform_accounts').select('*').eq('channel_id', channel.id).eq('enabled', true);
  const master = (post.spec?.custom as any)?.ithihasa?.master as string | undefined; // a weekly episode: wide and minutes long, so YouTube only
  const accounts = ((accts ?? []) as PlatformAccount[]).filter((a) => !master || a.platform === 'youtube');
  if (!accounts.length) {
    void report(`connect:${channel.id}`, 'Platforms', 'warn', `${channel.name} has no platforms connected, so finished videos are waiting to post.`, `Open ${channel.name} → Accounts and connect YouTube, TikTok or Instagram.`, channel.id);
    if (Date.now() - (warned.get(channel.id) ?? 0) > 3600_000) {
      warned.set(channel.id, Date.now());
      const run = await Run.start('publisher', channel.id, post.id);
      await run.ok(`"${post.title}" is ready but no platforms are connected. Connect one on the Accounts tab and it will go out.`);
    }
    return;
  }
  void report(`connect:${channel.id}`, 'Platforms', 'ok', `${channel.name}: posting to ${accounts.map((a) => a.platform).join(', ')}.`, undefined, channel.id);
  const claimed = must(await db.from('posts').update({ status: 'publishing', locked_by: config.workerId }).eq('id', post.id).eq('status', retry ? 'published' : 'scheduled').select('id'));
  if (!(claimed as any[]).length) return; // another worker took it

  const run = await Run.start('publisher', channel.id, post.id, `${retry ? 'Retrying' : 'Publishing'} "${post.title}" to ${accounts.map((a) => a.platform).join(', ')}`);
  const dir = join(config.workDir, `pub-${post.id}`);
  mkdirSync(dir, { recursive: true });
  const file = join(dir, 'video.mp4');
  const math = getFormat(post.spec?.template)?.family === MATH_FAMILY;
  try {
    // Math War: the record / bracket on screen was worked out when the video was made, assuming the videos
    // queued before it would post. If one of them failed or was removed, re-render it with the real numbers.
    if (math && !retry) {
      const fixed = await mathBeforePublish(channel, post.spec as SimSpec, post.id);
      if (fixed) post = { ...post, ...(await rerenderMath(channel, post, fixed, dir, run)) };
    }
    const { data: done } = await db.from('publications').select('platform,status,attempts').eq('post_id', post.id);
    const already = new Set((done ?? []).filter((d: any) => d.status === 'published').map((d: any) => d.platform));
    const tries = new Map((done ?? []).map((d: any) => [d.platform, d.attempts ?? 0]));
    let ok = already.size;
    const links: string[] = [];
    if (accounts.some((a) => !already.has(a.platform))) await fetchVideo(post, file); // an episode uploaded ahead is on YouTube already
    for (const acct of accounts) {
      if (already.has(acct.platform)) continue;
      try {
        const r = await platforms[acct.platform].publish(acct, post, file);
        await db.from('publications').upsert({ post_id: post.id, channel_id: channel.id, platform: acct.platform, external_id: r.externalId, url: r.url, status: 'published', error: null, published_at: new Date().toISOString() }, { onConflict: 'post_id,platform' });
        await run.log(`${acct.platform}: live${r.url ? ` at ${r.url}` : ''}${r.note ? ` (${r.note})` : ''}`, 'info', { url: r.url, external_id: r.externalId, note: r.note });
        void report(`platform:${channel.id}:${acct.platform}`, 'Platforms', 'ok', `${channel.name} · ${acct.platform}: last post went out fine.`, undefined, channel.id);
        links.push(`${({ youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram' } as Record<string, string>)[acct.platform] ?? acct.platform}: ${r.url ?? 'posted'}${r.note ? ` (${r.note})` : ''}`);
        ok++;
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        await db.from('publications').upsert({ post_id: post.id, channel_id: channel.id, platform: acct.platform, status: 'failed', error: msg, attempts: (tries.get(acct.platform) ?? 0) + 1, failed_at: new Date().toISOString() }, { onConflict: 'post_id,platform' });
        await run.log(`${acct.platform}: ${msg}`, 'error');
        const d = diagnose(msg);
        void report(`platform:${channel.id}:${acct.platform}`, 'Platforms', d.status, `${channel.name} · ${acct.platform}: posting failed. ${d.why}. ${msg.slice(0, 250)}`, d.status === 'error' ? d.fix ?? `Reconnect ${acct.platform} on ${channel.name}'s Accounts tab (tokens expire or get revoked). If it keeps failing, check the app's status in the ${acct.platform} developer portal.` : undefined, channel.id);
      }
    }
    const told = links.length > 0 && await trackPayouts(channel, post.id); // paid clips: on the list and on the owner's phone right away
    const status = ok > 0 ? 'published' : 'failed';
    if (retry) {
      await db.from('posts').update({ status: 'published', locked_by: null }).eq('id', post.id);
      if (links.length) { await run.ok(`Posted to ${links.length} more platform${links.length > 1 ? 's' : ''}`); if (!told) await notify(`📺 POSTED: ${channel.name}\n\nWhat happened: "${post.title ?? post.hook ?? 'New video'}" went out on a platform that failed earlier.\n\n${links.join('\n')}`, 'posts'); }
      else await run.fail(new Error('Retry failed again'));
      return;
    }
    // a series part (any channel) that failed everywhere is NOT dropped: it stays queued and tries again later, and the
    // later parts wait for it (series.ts episodeReady), so no part of a series is ever skipped
    if (!ok && await strictSeries((post as any).series_id)) { await holdSeriesPart(channel, post, 'Every platform failed'); await run.fail(new Error('Every platform failed; this series part stays queued and tries again in 2 hours')); return; }
    await db.from('posts').update({ status, published_at: ok ? new Date().toISOString() : null, error: ok ? null : 'Every platform failed - see agent log', locked_by: null }).eq('id', post.id);
    if (ok && (post as any).series_id && (post as any).error?.startsWith("Couldn't post")) void report(`series-hold:${post.id}`, 'Platforms', 'ok', `${channel.name}: "${post.title ?? 'the series part'}" went out after all.`, undefined, channel.id);
    if (ok && master) await dropMasters([master]); // YouTube has it now
    // Math War: wins/losses, debuts and the tournament only move once a video is actually live
    if (ok && math) await mathPublished(channel).catch((e) => run.log(`Couldn't update the Math War records: ${e instanceof Error ? e.message : e}`, 'warn'));
    if (ok) await run.ok(`Published to ${ok}/${accounts.length} platforms`); else await run.fail(new Error('Every platform failed'));
    // Telegram ping per published video (a paid clip's own message already says it is live)
    if (links.length && !told) await notify(`📺 POSTED: ${channel.name}\n\nWhat happened: "${post.title ?? post.hook ?? 'New video'}" is live.\n\n${links.join('\n')}`, 'posts');
  } catch (e) {
    if (!retry && await strictSeries((post as any).series_id).catch(() => false)) { await holdSeriesPart(channel, post, e instanceof Error ? e.message : String(e)); await run.fail(e); return; }
    await db.from('posts').update({ status: retry ? 'published' : 'failed', error: e instanceof Error ? e.message : String(e), locked_by: null }).eq('id', post.id);
    await run.fail(e);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function fetchVideo(post: Post, file: string) {
  const master = (post.spec?.custom as any)?.ithihasa?.master; if (master) return void await getMaster(master, file);
  const res = await fetch(post.video_url!); if (!res.ok) throw new Error(`Could not download rendered video (${res.status})`); writeFileSync(file, Buffer.from(await res.arrayBuffer()));
}
/**
 * Weekly episodes go to YouTube as soon as they are finished: private, and set to go public at their time. That leaves the owner time to tick "Set as
 * Premiere" in YouTube Studio (the API has no such setting). The post itself stays scheduled; at its time publish() finds it uploaded and marks it as posted.
 */
export async function uploadAhead(channel: Channel, post: Post): Promise<boolean> {
  if (channel.status !== 'active') return false;
  const { data: acct } = await db.from('platform_accounts').select('*').eq('channel_id', channel.id).eq('platform', 'youtube').eq('enabled', true).maybeSingle(); if (!acct) return false;
  const { data: had } = await db.from('publications').select('status,attempts,failed_at').eq('post_id', post.id).eq('platform', 'youtube').maybeSingle(), h = had as any;
  if (h?.status === 'published' || (h && (h.attempts >= 3 || Date.now() - +new Date(h.failed_at) < 45 * 60_000))) return false;
  const run = await Run.start('publisher', channel.id, post.id, `Uploading the episode "${post.title}" ahead of time`), dir = join(config.workDir, `ahead-${post.id}`), file = join(dir, 'video.mp4'), when = new Date(post.scheduled_for!); mkdirSync(dir, { recursive: true });
  try {
    await fetchVideo(post, file); const p = await platforms.youtube.publish(acct as PlatformAccount, { ...post, publish_at: when.toISOString() } as Post, file), studio = `https://studio.youtube.com/video/${p.externalId}/edit`, local = when.toLocaleString('en-US', { timeZone: channel.timezone, weekday: 'long', hour: 'numeric', minute: '2-digit' });
    await db.from('publications').upsert({ post_id: post.id, channel_id: channel.id, platform: 'youtube', external_id: p.externalId, url: p.url, status: 'published', error: null, published_at: when.toISOString() }, { onConflict: 'post_id,platform' });
    await run.ok(`Uploaded. It goes public ${local}. To make it a Premiere: ${studio}`, { url: p.url, studio, note: p.note });
    await notify(`🎬 EPISODE READY: ${channel.name}\n\nWhat happened: "${post.title}" is on YouTube and goes public ${local}.\n\nWhat to do (optional): to make it a Premiere, open ${studio} , press Visibility, and tick "Set as Premiere".`, 'posts'); return true;
  } catch (e) {
    await db.from('publications').upsert({ post_id: post.id, channel_id: channel.id, platform: 'youtube', status: 'failed', error: e instanceof Error ? e.message : String(e), attempts: (h?.attempts ?? 0) + 1, failed_at: new Date().toISOString() }, { onConflict: 'post_id,platform' }); await run.fail(e); return true;
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/** A series part that couldn't post goes back in the queue for another try in 2 hours (and the owner is told). */
async function holdSeriesPart(channel: Channel, post: Post, why: string) {
  const at = new Date(Date.now() + 2 * 3600_000).toISOString();
  await db.from('posts').update({ status: 'scheduled', scheduled_for: at, post_now: false, error: `Couldn't post (${why.slice(0, 200)}); trying again ${at}. Later parts of the series wait for it.`, locked_by: null }).eq('id', post.id);
  void report(`series-hold:${post.id}`, 'Platforms', 'warn', `${channel.name}: "${post.title ?? 'a series part'}" couldn't post, so it stays in the queue and tries again in 2 hours. The next parts of the series wait for it, so none is skipped.`, 'Check the platform error on the Activity tab (often an account needs reconnecting on the Accounts tab).', channel.id);
}

/** Re-renders a Math War video with corrected on-screen numbers (same seed: same fight) and swaps it in. */
async function rerenderMath(channel: Channel, post: Post, spec: SimSpec, dir: string, run: Run) {
  const fmt = getFormat(spec.template);
  if (!fmt) throw new Error(`Unknown format ${spec.template}`);
  await run.log('A video queued before this one never posted, so its win-loss record / bracket is out of date. Re-rendering it with the published results first.');
  const res = await fmt.render(spec, join(dir, 'rerender'));
  // same seed, so normally the same winner; if the engine changed since, save what this video actually shows
  const fixed = { ...spec, custom: { ...(spec.custom ?? {}), result: res.winner ?? (spec.custom as any)?.result ?? null } };
  const meta = { channelId: channel.id, postId: post.id };
  const stamp = Date.now().toString(36);
  const video_url = await upload(res.videoPath, `${channel.id}/${post.id}-${stamp}.mp4`, 'video/mp4', meta);
  const thumbnail_url = await upload(res.thumbPath, `${channel.id}/${post.id}-${stamp}.png`, 'image/png', meta);
  must(await db.from('posts').update({ video_url, thumbnail_url, spec: fixed }).eq('id', post.id));
  await run.log(`Re-rendered (result: ${res.winner ?? 'n/a'}). Posting the corrected video.`, 'info', { video: video_url, previous: post.video_url });
  return { video_url, thumbnail_url, spec: fixed };
}
