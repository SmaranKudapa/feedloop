import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { config } from '../config.js';
import { db, must, Run, type Channel, type Post } from '../db.js';
import { brandFor } from '../brand.js';
import { fmt, STATS } from '../data/countries.js';
import { getFormat, isMythFormat, refreshable, renderVersion } from '../formats/index.js';
import { mythOpening } from '../story/store.js';
import type { SimSpec } from '../render/types.js';
import { upload } from './producer.js';
import { nextLook, recentVideos, wantsVariety } from './variety.js';

const PER_RUN = 4; // renders are ~10-60 s each and need no AI

/**
 * Videos already waiting in the queue were rendered with an older ending or look. Re-render them
 * from their saved spec (same seed, same data; rendering needs no AI), then send them back through
 * the reviewer, because the engine may have changed since they were first made. A video that fails
 * that review goes back to be remade, like any other. Videos due within 20 minutes are left alone.
 */
export async function refreshEndings(): Promise<boolean> {
  const soon = new Date(Date.now() + 20 * 60_000).toISOString();
  const { data } = await db.from('posts').select('*').eq('status', 'scheduled').not('video_url', 'is', null).gt('scheduled_for', soon)
    .order('scheduled_for').limit(30);
  const todo = ((data as Post[] | null) ?? []).filter((p) => refreshable(p.spec?.template) && !String(p.spec?.ending ?? '').startsWith(renderVersion(p.spec.template))).slice(0, PER_RUN);
  for (const p of todo) {
    const old = p.spec as SimSpec & { ending?: string };
    const fmtDef = getFormat(old.template);
    if (!fmtDef) continue;
    // re-format values with today's formatter (e.g. Vatican was "0 km²", now "0.44 km²"); the numbers themselves are unchanged
    const unit = old.stat ? STATS[old.stat.key]?.unit ?? old.stat.unit : undefined;
    const competitors = old.competitors.map((c) => (unit && typeof c.stat === 'number' ? { ...c, statText: fmt(c.stat, unit) } : c));
    const version = renderVersion(old.template);
    // today's channel extras (mascot, jingle, music on/off), not the ones it was first rendered with
    const { data: ch } = await db.from('channels').select('*').eq('id', p.channel_id).maybeSingle();
    const spec: SimSpec & { ending?: string } = { ...old, competitors, ending: version, ...(ch ? { brand: brandFor(ch as Channel) } : {}) };
    // Crush Labs videos planned before looks existed get one, different from their neighbours'
    if (ch && wantsVariety(ch as Channel) && !(spec.custom as any)?.look) spec.custom = { ...(spec.custom ?? {}), look: nextLook(spec, await recentVideos(ch as Channel, p.id)) } as SimSpec['custom'];
    // a queued myth-vs-scripture video gets the "Did ... really ...?" opening line too (no AI: from its own title)
    const story = (spec.custom as any)?.story;
    if (story?.beats?.length && isMythFormat(spec.template)) mythOpening(story);
    const run = await Run.start('renderer', p.channel_id, p.id, `Re-rendering queued "${p.title}" with the latest ${fmtDef.label} look`);
    const dir = join(config.workDir, `refresh-${p.id}`);
    try {
      const res = await fmtDef.render(spec, dir);
      const bad = (res.qa ?? []).filter((q) => q.min != null && q.value < q.min);
      if (bad.length) throw new Error(`The new version failed the engine's own checks (${bad.map((q) => `${q.label}: ${Math.round(q.value * 100)}%`).join('; ')}); the video it had stays`);
      // the post may have been published, moved or remade while this rendered: only swap if it is still the same video
      const { data: now } = await db.from('posts').select('status,video_url').eq('id', p.id).maybeSingle();
      if ((now as any)?.status !== 'scheduled' || (now as any)?.video_url !== p.video_url) { await run.ok('Skipped: the video changed while this was rendering.'); continue; }
      const meta = { channelId: p.channel_id, postId: p.id };
      const stamp = Date.now().toString(36);
      const video_url = await upload(res.videoPath, `${p.channel_id}/${p.id}-${stamp}.mp4`, 'video/mp4', meta);
      const thumbnail_url = await upload(res.thumbPath, `${p.channel_id}/${p.id}-${stamp}.png`, 'image/png', meta);
      must(await db.from('posts').update({ video_url, thumbnail_url, spec, reviewed_at: null }).eq('id', p.id).eq('status', 'scheduled'));
      await run.ok(`Re-rendered with the latest look (${res.durationSec.toFixed(0)}s, result: ${res.winner ?? 'n/a'}). Same slot; the reviewer checks it again.`, { video: video_url, previous: p.video_url });
    } catch (e) {
      await run.fail(e);
      // mark it so a broken spec isn't retried every hour; it still posts with its old ending
      await db.from('posts').update({ spec: { ...old, ending: `${version}-failed` } }).eq('id', p.id).eq('status', 'scheduled');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  return todo.length > 0;
}
