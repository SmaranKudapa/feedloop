// npm run clips:sample <recording.mp4> [credit]  -> lists its moments and cuts the best one in every layout into ./out/clips/
import { LAYOUTS, renderClip } from '../render/clip.js';
import type { SimSpec } from '../render/types.js';
import { findMoments } from './moments.js';

const [file, credit = '@creator'] = process.argv.slice(2);
if (!file) throw new Error('Give a video file');
process.env.CLIP_LOCAL_FILE = file;
const t0 = Date.now(), { duration, moments } = await findMoments(file);
console.log(`${moments.length} moments in ${(duration / 60).toFixed(1)} min (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
console.table(moments.slice(0, 12));
if (moments[0]) for (const layout of LAYOUTS) {
  const t = Date.now(), { start, end, peak } = moments[0];
  const clip = { footage: 'sample', url: '', start, end, peak, layout, focusX: 0.5, face: { x: 0, y: 0.68, w: 0.25, h: 0.32 }, hook: layout === 'crop' ? 'Wait for the ending' : undefined, credit, caption: [] };
  const r = await renderClip({ custom: { clip } } as unknown as SimSpec, `out/clips/${layout}`);
  console.log(`${layout}: ${r.videoPath} (${r.durationSec.toFixed(1)}s, made in ${((Date.now() - t) / 1000).toFixed(1)}s)`);
}
