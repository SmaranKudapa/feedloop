// TEMPORARY (branch revoice-2 only): swaps a queued post's video for a new render. Usage: replace_video.ts <postId> <video.mp4>
import { execFileSync } from 'node:child_process';
import { db } from '../../src/db.js';
import { upload } from '../../src/agents/producer.js';
const [id, video] = process.argv.slice(2);
const CHANNEL = '13fcd81a-5c18-42c6-be8e-85e697301ab5';
const thumb = video.replace(/\.mp4$/, '.png');
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', '2.5', '-i', video, '-frames:v', '1', thumb]);
const tag = Math.random().toString(36).slice(2, 10);
const video_url = await upload(video, `${CHANNEL}/${id}-${tag}.mp4`, 'video/mp4', { channelId: CHANNEL, postId: id });
const thumbnail_url = await upload(thumb, `${CHANNEL}/${id}-${tag}.png`, 'image/png', { channelId: CHANNEL, postId: id });
const { error } = await db.from('posts').update({ video_url, thumbnail_url }).eq('id', id).eq('status', 'scheduled');
if (error) throw new Error(error.message);
console.log(`${id}: video replaced`);
