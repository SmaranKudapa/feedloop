/** TEMPORARY (never merged): a watchable copy of one finished chapter. */
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { upload } from '../src/agents/producer.js';
const d = process.argv[2], r = JSON.parse(readFileSync(`${d}/result.json`, 'utf8')), v = `${d}/film.mp4`, o = `${d}/show.mp4`;
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', v, '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-maxrate', '4200k', '-bufsize', '8400k', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', o], { stdio: 'inherit' });
console.log('SIZE', statSync(v).size, statSync(o).size, 'CRITIC', r.critic?.score); for (const m of r.critic?.must_fix ?? []) console.log('FIX', m.shot, m.at, m.what); for (const b of r.critic?.better ?? []) console.log('LIFT', b);
console.log('LINK', await upload(o, 'kept/004b12e4-ch4-v2-show.mp4', 'video/mp4', { channelId: '76babf77-414a-48d3-aa02-6a28dcce0099', postId: '004b12e4-cfe8-4426-8971-a834dbba52ba' })); process.exit(0);
