/** Renders an episode: every character's voice, the frames (several processes at once), then ink, words, static, music and one MP4. */
import { execFile } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { join } from 'node:path';
import type { RenderResult } from '../render.js';
import type { SimSpec } from '../types.js';
import { newsPython } from '../news/render.js';
import { problems, tidy, TOON, type Episode } from './film.js';
import { toon } from './engine.js';
import { elsewhere, fetchDrawn, TOON_VERSION } from './remote.js';

export { TOON_VERSION };
const run = (cmd: string, args: string[], ms: number) => new Promise<void>((res, rej) => execFile(cmd, args, { timeout: ms, maxBuffer: 1 << 26 }, (e, _o, err) => (e ? rej(new Error(`${cmd}: ${String(err || e.message).slice(-800)}`)) : res())));

export async function renderToon(spec: SimSpec, outDir: string, opts: { onProgress?: (pct: number) => void } = {}): Promise<RenderResult> {
  const ep = tidy((spec.custom as any)?.toon as Episode); if (!ep.shots.length) throw new Error('This episode has no shots');
  const vdir = join(outDir, 'voice');
  if (elsewhere()) await fetchDrawn(ep, outDir, (spec.custom as any)?.post); else await drawHere(ep, outDir, vdir, opts);
  const said = JSON.parse(readFileSync(join(vdir, 'voice.json'), 'utf8')) as Record<string, { match: number; heard: string }>;
  const tl = JSON.parse(readFileSync(join(outDir, 'timeline.json'), 'utf8')) as { end: number; frames: number; shots: { t0: number; flip: boolean }[] }, sound = JSON.parse(readFileSync(join(outDir, 'sound.json'), 'utf8')) as { voice_over_sound_db: Record<string, number> };
  // the reviewer finds the cuts here (agents/reviewer.ts cutTimes)
  writeFileSync(join(vdir, 'timeline.json'), JSON.stringify({ beats: tl.shots.map((s) => ({ start: s.t0 + 0.2 })) }));
  const videoPath = join(outDir, 'video.mp4'), thumbPath = join(outDir, 'thumb.png'); await run('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '1.12', '-i', videoPath, '-frames:v', '1', thumbPath], 60_000);
  const v = Object.entries(said), bad = v.filter(([, x]) => x.match < 0.75), quiet = Object.entries(sound.voice_over_sound_db).filter(([, db]) => db < 3), plan = problems(ep).filter((x) => /name card|same look/.test(x));
  return { videoPath, thumbPath, durationSec: tl.end, winner: null, qa: [
    { key: 'toon_words', label: 'Lines spoken with the right words', value: v.length ? 1 - bad.length / v.length : 1, note: bad.map(([id, x]) => `${id} was heard as "${x.heard}"`).join('; ') || undefined },
    { key: 'toon_clear', label: 'Lines louder than the music and effects', value: v.length ? 1 - quiet.length / v.length : 1, note: quiet.map(([id]) => id).join(', ') || undefined },
    { key: 'toon_cards', label: 'The remote and a card at every channel', value: plan.length ? 0 : 1, note: plan.join('; ') || undefined },
  ] };
}
/** Everything on this machine (npm run toon:sample): an hour and a half or more. */
async function drawHere(ep: Episode, outDir: string, vdir: string, opts: { onProgress?: (pct: number) => void }) {
  const file = join(outDir, 'ep.json'); mkdirSync(vdir, { recursive: true }); writeFileSync(file, JSON.stringify(ep)); writeFileSync(join(outDir, 'job.json'), JSON.stringify({ cast: ep.cast, lines: ep.lines }));
  await run(await newsPython(), [join(TOON, 'voice.py'), join(outDir, 'job.json'), vdir], 70 * 60_000);
  const n = Math.max(1, Math.min(4, Math.floor(cpus().length / 2))); let total = 0, drawn = 0;
  await Promise.all(Array.from({ length: n }, (_, i) => toon(['render', file, outDir, '--voices', vdir, '--part', `${i}/${n}`], 100 * 60_000, (l) => { if (l.startsWith('FRAMES')) total = Number(l.split(' ')[1]); if (l.startsWith('FRAME ') && ++drawn % 10 === 0 && total) opts.onProgress?.(Math.round((drawn / total) * 95)); }, Math.max(1, Math.floor(cpus().length / n)))));
  await Promise.all(Array.from({ length: n }, (_, i) => toon(['room', file, outDir, '--voices', vdir, '--part', `${i}/${n}`], 60 * 60_000, undefined, Math.max(1, Math.floor(cpus().length / n)))));   // the television, the room and the hand with the remote
  await toon(['finish', file, outDir, '--voices', vdir], 30 * 60_000);
}
