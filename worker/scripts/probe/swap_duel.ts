// TEMPORARY (branch revoice-duel only): swaps the queued Ravan duel for a standalone render (not a Ramayana series part).
import { execFileSync } from 'node:child_process';
import { db } from '../../src/db.js';
import { upload } from '../../src/agents/producer.js';
import { sampleSpec } from '../../src/render/story/sample.js';
const ID = '69821a32-d202-4d53-93fe-f5de3f2c7b60', CHANNEL = '13fcd81a-5c18-42c6-be8e-85e697301ab5';
const video = process.argv[2], thumb = video.replace(/\.mp4$/, '.png');
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', '2.5', '-i', video, '-frames:v', '1', thumb]);
const tag = Math.random().toString(36).slice(2, 10);
const video_url = await upload(video, `${CHANNEL}/${ID}-${tag}.mp4`, 'video/mp4', { channelId: CHANNEL, postId: ID });
const thumbnail_url = await upload(thumb, `${CHANNEL}/${ID}-${tag}.png`, 'image/png', { channelId: CHANNEL, postId: ID });
const spec = sampleSpec('duel');
const { error } = await db.from('posts').update({ video_url, thumbnail_url, spec, idea: { format: 'story_tale', concept: 'Ram and Ravan\'s last duel: the amrit in Ravan\'s navel and the arrow of Brahma (a standalone tale).' } }).eq('id', ID).eq('status', 'scheduled');
if (error) throw new Error(error.message);
console.log(`${ID}: swapped for the standalone render (${spec.template})`);
