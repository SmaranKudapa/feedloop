// TEMPORARY (branch revoice-samples only): puts rendered Guru Tales samples into the channel's queue as scheduled
// posts. Usage: npx tsx scripts/probe/queue_samples.ts <dir with <key>/video.mp4> key1 key2 ...
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { db, type Channel } from '../../src/db.js';
import { upload } from '../../src/agents/producer.js';
import { nextSlot } from '../../src/agents/schedule.js';
import { sampleSpec } from '../../src/render/story/sample.js';

const CHANNEL = '13fcd81a-5c18-42c6-be8e-85e697301ab5'; // Guru Tales
const META: Record<string, { title: string; caption: string; tags: string[]; concept: string }> = {
  tale: { title: 'How Hanuman ji forgot his own powers', caption: 'A curse made Hanuman ji forget his own strength until Jambavan reminded him who he was.', tags: [], concept: 'Why Hanuman forgot his powers, and how Jambavan reminded him before the leap to Lanka.' },
  ganga: { title: 'The river that fell from heaven', caption: 'King Bhagirath brings the river Ganga down from heaven, and Shiva catches her in his hair.', tags: [], concept: 'Ganga\'s descent: Bhagirath\'s prayer, Ganga\'s warning in her own voice, Shiva catching her in his hair.' },
  shabari: { title: 'Why did Ram eat bitten berries?', caption: 'Shabari waits her whole life for Shri Ram and tastes every berry so only the sweet ones reach him.', tags: [], concept: 'Shabari\'s berries: she waits for years, speaks to Ram in her own voice, and he eats the tasted berries with love.' },
  vamana: { title: 'The boy who took the universe in three steps', caption: 'A boy priest wins the whole universe back from a demon king in three steps.', tags: [], concept: 'Vamana and King Bali: three steps, a kept promise, and Onam.' },
  setu: { title: 'The bridge of floating stones', caption: 'Nala builds a bridge to Lanka from stones that float because Shri Ram\'s name is written on them.', tags: [], concept: 'Ram Setu: Nala builds a bridge of floating stones with Ram\'s name on each one.' },
  duel: { title: 'The one arrow that could kill Ravan', caption: 'Ravan\'s heads keep growing back until his own brother reveals where his life is hidden.', tags: [], concept: 'Ram and Ravan\'s last duel: the amrit in Ravan\'s navel and the arrow of Brahma.' },
};

const [dir, ...keys] = process.argv.slice(2);
const { data: channel } = await db.from('channels').select('*').eq('id', CHANNEL).single();
if (!channel) throw new Error('Guru Tales channel not found');
for (const k of keys) {
  const video = join(dir, k, 'video.mp4');
  if (!existsSync(video)) { console.log(`${k}: no video at ${video}, skipped`); continue; }
  const id = randomUUID(), m = META[k];
  const thumb = join(dir, k, 'thumb.png');
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', '2.5', '-i', video, '-frames:v', '1', thumb]);
  const tag = Math.random().toString(36).slice(2, 10);
  const video_url = await upload(video, `${CHANNEL}/${id}-${tag}.mp4`, 'video/mp4', { channelId: CHANNEL, postId: id });
  const thumbnail_url = await upload(thumb, `${CHANNEL}/${id}-${tag}.png`, 'image/png', { channelId: CHANNEL, postId: id });
  const spec = sampleSpec(k);
  const scheduled_for = (await nextSlot(channel as Channel)).toISOString();
  const { error } = await db.from('posts').insert({
    id, channel_id: CHANNEL, origin: 'user', prompt: 'Sample story revoiced by Claude (Dec 10)', status: 'scheduled', title: m.title, hook: m.title,
    caption: m.caption, hashtags: m.tags, idea: { format: spec.template, concept: m.concept }, spec, video_url, thumbnail_url, scheduled_for,
    reviewed_at: new Date().toISOString(), priority: 0, post_now: false,
  });
  if (error) throw new Error(`${k}: ${error.message}`);
  console.log(`${k}: queued ${id} for ${scheduled_for}`);
}
