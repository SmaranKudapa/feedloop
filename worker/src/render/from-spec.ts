// npm run render:spec <spec.json> [outDir]  -> renders a stored post spec (same seed = the same video)
// A story plan (any format of the stories family, invented ones too) is drawn silently with estimated word timing: its
// narration needs voice models that aren't there when a code fix is checked (no network). The pictures are the real engine's.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderSim } from './render.js';
import { silentStory } from './story/specvideo.js';
import type { SimSpec } from './types.js';

const STORY_FPS = 15; // half the frames: the checks give a video 8 minutes, several at once

const [file, out = 'out/spec'] = process.argv.slice(2);
if (!file) { console.error('usage: npm run render:spec <spec.json> [outDir]'); process.exit(1); }
const spec = JSON.parse(readFileSync(file, 'utf8')) as SimSpec;
const t0 = Date.now(), took = () => `(${((Date.now() - t0) / 1000).toFixed(0)}s to render)`;
const onProgress = (p: number) => { process.stdout.write(`\r${spec.template}: ${p}%  `); };
const story = !!(spec.custom as any)?.story, video = join(out, 'video.mp4');
(story
  ? silentStory(spec, video, STORY_FPS, onProgress).then((sec) => console.log(`\n${video}  ${sec.toFixed(1)}s  silent, estimated timing  ${took()}`))
  : renderSim(spec, out, { onProgress }).then((r) => console.log(`\n${r.videoPath}  ${r.durationSec.toFixed(1)}s  winner=${r.winner}  ${took()}`)))
  .catch((e) => { console.error(e); process.exit(1); });
