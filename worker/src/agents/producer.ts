import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { config } from '../config.js';
import { db, must, Run, type Channel, type Post } from '../db.js';
import { resolveStats } from '../data/countries.js';
import { brandFor } from '../brand.js';
import { recordRender, recordStorage, recordTts } from '../costs.js';
import { FORMATS, getFormat } from '../formats/index.js';
import { ideate } from './ideator.js';
import type { SimSpec } from '../render/types.js';
import { report } from '../health.js';
import { nextSlot } from './schedule.js';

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

async function upload(path: string, key: string, type: string, meta: { channelId: string; postId: string }) {
  const bytes = readFileSync(path);
  must(await db.storage.from('videos').upload(key, bytes, { contentType: type, upsert: true }));
  void recordStorage(bytes.length, meta);
  return db.storage.from('videos').getPublicUrl(key).data.publicUrl;
}

/** queued -> ideating -> rendering -> scheduled (no approval step: it posts at the next slot) */
export async function produce(channel: Channel, post: Post) {
  const { idea, spec: rawSpec } = await ideate(channel, post);
  // real numbers only: the data step fills in each competitor's stat from the dataset / World Bank
  let spec = { ...rawSpec, brand: brandFor(channel) };
  if (rawSpec.stat) {
    try {
      const r = await resolveStats(rawSpec.competitors, rawSpec.stat);
      spec = { ...spec, competitors: r.competitors, stat: r.stat };
    } catch (e) {
      spec = { ...spec, stat: rawSpec.template === 'stat_arena' ? { key: 'area', label: 'Land area', source: '', effect: 'size' } : undefined };
      if (spec.stat) spec = { ...spec, ...(await resolveStats(spec.competitors, spec.stat)) };
    }
  }
  must(await db.from('posts').update({
    status: 'rendering', title: idea.title, hook: spec.hook, caption: captionFor(idea.caption, spec), hashtags: idea.hashtags,
    idea: { concept: idea.concept, why_viral: idea.why_viral, voiceover: idea.voiceover, format: spec.template }, spec, predicted_score: idea.predicted_score,
  }).eq('id', post.id));

  const format = getFormat(spec.template) ?? FORMATS[0];
  const meta = { channelId: channel.id, postId: post.id };
  const run = await Run.start('renderer', channel.id, post.id, `Rendering a ${format.label} video`);
  const dir = join(config.workDir, post.id);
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
    const video_url = await upload(res.videoPath, `${channel.id}/${post.id}.mp4`, 'video/mp4', meta);
    const thumbnail_url = await upload(res.thumbPath, `${channel.id}/${post.id}.png`, 'image/png', meta);

    const scheduled_for = post.post_now ? new Date().toISOString() : (await nextSlot(channel)).toISOString();
    must(await db.from('posts').update({ status: 'scheduled', video_url, thumbnail_url, scheduled_for, locked_by: null }).eq('id', post.id));
    void report('render', 'Rendering', 'ok', `Last video rendered and uploaded fine (${format.label}).`);
    await run.ok(`Rendered ${res.durationSec.toFixed(0)}s video (winner: ${res.winner ?? 'n/a'}). Scheduled for ${new Date(scheduled_for).toLocaleString('en-US', { timeZone: channel.timezone })}.`, { video: video_url, thumbnail: thumbnail_url, seconds: Math.round(res.durationSec), format: format.label, caption: captionFor(idea.caption, spec), spec });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const storage = /storage|bucket|upload|413|payload/i.test(msg);
    void report(storage ? 'storage' : 'render', storage ? 'Storage' : 'Rendering', 'error', `${storage ? 'Upload to Supabase Storage failed' : `Rendering a ${format.label} video failed`}: ${msg.slice(0, 250)}`, storage ? 'Check the Supabase project is active (free projects pause after a week without activity) and the "videos" bucket exists.' : 'Usually a one-off; the post is retried. If it repeats, look at the renderer runs in the activity log.');
    await run.fail(e);
    throw e;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** The words that used to be on screen live in the caption now: the question + where the data came from. */
function captionFor(caption: string, spec: SimSpec) {
  const lines = [caption.trim()];
  if (spec.endCard && !caption.includes(spec.endCard)) lines.push(spec.endCard);
  if (spec.stat?.source) lines.push(`Data: ${spec.stat.label} (${spec.stat.source})`);
  return lines.filter(Boolean).join('\n');
}
