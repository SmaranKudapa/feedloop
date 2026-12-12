// TEMPORARY (branches revoice-turbo / revoice-full only): swaps each queued Guru Tales sample post's video for its new render.
// Usage: swap_all.ts <dir with <key>/video.mp4>
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { db } from '../../src/db.js';
import { upload } from '../../src/agents/producer.js';
import { sampleSpec } from '../../src/render/story/sample.js';
const CHANNEL = '13fcd81a-5c18-42c6-be8e-85e697301ab5';
const POSTS: Record<string, string> = {
  tale: 'b7dc5f5f-3662-40a0-bce7-1e294250b702', ganga: '15fd11dc-474f-41dd-a1ca-13022d32e5d4', shabari: '25b3d911-e82d-463c-bd2e-3fdee201147a',
  vamana: '2d0696cd-09bf-41b3-b0fc-a8ed0e79402d', setu: 'b2694a33-9fe8-4cfc-9a91-49ed6770cc79', duel: '69821a32-d202-4d53-93fe-f5de3f2c7b60',
};
const dir = process.argv[2];
for (const [k, id] of Object.entries(POSTS)) {
  const video = join(dir, k, 'video.mp4');
  if (!existsSync(video)) { console.log(`${k}: no new render, kept the queued one`); continue; }
  // the engine's own thumbnail frame (as the worker uses); a frame at 2.5 s if it is missing
  const thumb = join(dir, k, 'thumb.png');
  if (!existsSync(thumb)) execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', '2.5', '-i', video, '-frames:v', '1', thumb]);
  const tag = Math.random().toString(36).slice(2, 10);
  const video_url = await upload(video, `${CHANNEL}/${id}-${tag}.mp4`, 'video/mp4', { channelId: CHANNEL, postId: id });
  const thumbnail_url = await upload(thumb, `${CHANNEL}/${id}-${tag}.png`, 'image/png', { channelId: CHANNEL, postId: id });
  const { error, data } = await db.from('posts').update({ video_url, thumbnail_url, spec: sampleSpec(k), reviewed_at: new Date().toISOString() }).eq('id', id).eq('status', 'scheduled').select('id');
  if (error) throw new Error(`${k}: ${error.message}`);
  console.log(`${k}: ${data?.length ? 'swapped' : 'post no longer scheduled, skipped'}`);
}
