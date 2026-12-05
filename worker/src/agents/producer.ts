import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { config } from '../config.js';
import { db, must, Run, type Channel, type Post } from '../db.js';
import { resolveStats } from '../data/countries.js';
import { renderSim } from '../render/render.js';
import { ideate } from './ideator.js';
import { nextSlot } from './schedule.js';

async function voiceover(line: string, dir: string): Promise<string | undefined> {
  if (!config.openaiKey || !line) return undefined;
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

async function upload(path: string, key: string, type: string) {
  must(await db.storage.from('videos').upload(key, readFileSync(path), { contentType: type, upsert: true }));
  return db.storage.from('videos').getPublicUrl(key).data.publicUrl;
}

/** queued -> ideating -> rendering -> awaiting_approval | scheduled */
export async function produce(channel: Channel, post: Post) {
  const { idea, spec: rawSpec } = await ideate(channel, post);
  // real numbers only: the data step fills in each competitor's stat from the dataset / World Bank
  let spec = rawSpec;
  if (rawSpec.stat) {
    try {
      const r = await resolveStats(rawSpec.competitors, rawSpec.stat);
      spec = { ...rawSpec, competitors: r.competitors, stat: r.stat };
    } catch (e) {
      spec = { ...rawSpec, stat: rawSpec.template === 'stat_arena' ? { key: 'area', label: 'Land area', source: '', effect: 'size' } : undefined };
      if (spec.stat) spec = { ...spec, ...(await resolveStats(spec.competitors, spec.stat)) };
    }
  }
  must(await db.from('posts').update({
    status: 'rendering', title: idea.title, hook: spec.hook, caption: idea.caption, hashtags: idea.hashtags,
    idea: { concept: idea.concept, why_viral: idea.why_viral, voiceover: idea.voiceover }, spec, predicted_score: idea.predicted_score,
  }).eq('id', post.id));

  const run = await Run.start('renderer', channel.id, post.id, `Rendering ${spec.template.replace('_', ' ')} sim`);
  const dir = join(config.workDir, post.id);
  try {
    const voice = await voiceover(idea.voiceover ?? '', dir).catch(() => undefined);
    let lastPct = -1;
    const res = await renderSim(spec, dir, {
      voicePath: voice,
      onProgress: (pct) => { if (pct - lastPct >= 25) { lastPct = pct; void run.log(`Rendering... ${pct}%`); } },
    });
    const video_url = await upload(res.videoPath, `${channel.id}/${post.id}.mp4`, 'video/mp4');
    const thumbnail_url = await upload(res.thumbPath, `${channel.id}/${post.id}.png`, 'image/png');

    const hold = channel.require_approval && !post.post_now;
    const scheduled_for = hold ? null : post.post_now ? new Date().toISOString() : (await nextSlot(channel)).toISOString();
    must(await db.from('posts').update({ status: hold ? 'awaiting_approval' : 'scheduled', video_url, thumbnail_url, scheduled_for, locked_by: null }).eq('id', post.id));
    await run.ok(`Rendered ${res.durationSec.toFixed(0)}s video (winner: ${res.winner ?? 'n/a'}). ${hold ? 'Waiting for your approval.' : `Scheduled for ${new Date(scheduled_for!).toLocaleString('en-US', { timeZone: channel.timezone })}.`}`);
  } catch (e) {
    await run.fail(e);
    throw e;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
