/** Renders a film: the shots in the sandbox (two halves at once), the score, and one MP4. */
import { execFile, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { join } from 'node:path';
import type { RenderResult } from '../render.js';
import type { SimSpec } from '../types.js';
import { REFERENCE, scorePlan, tidy, wholeFilm, type Film } from './film.js';
import { look, prepare, ROOT, start } from './sandbox.js';

/** Under 50 MB for 66 seconds: Supabase's free storage takes no bigger file (b:v below). */
/** Bump when the drawing or the music changes (formats/index.ts RENDER_VERSIONS). */
export const KATHA_VERSION = 'katha-1';
const FPS = 30;
const run = (cmd: string, args: string[], ms = 10 * 60_000) => new Promise<string>((res, rej) => execFile(cmd, args, { timeout: ms, maxBuffer: 1 << 26 }, (e, o, err) => (e ? rej(new Error(`${cmd}: ${String(err || e.message).slice(-800)}`)) : res(String(o)))));
const python = process.env.PYTHON || 'python3';
let ready: Promise<unknown> | null = null; // the composer needs numpy and scipy; the runner usually has them from the narrators
const needs = () => (ready ??= run(python, ['-c', 'import numpy, scipy']).catch(() => run(python, ['-m', 'pip', 'install', '-q', 'numpy', 'scipy'])).catch((e) => { ready = null; throw e; }));

async function part(job: string, from: number, to: number, file: string, tick: () => void) {
  const { p, done } = start(job, ['frames', String(from), String(to)], 60 * 60_000), ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '1080x1920', '-r', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', String(FPS), file], { stdio: ['pipe', 'ignore', 'pipe'] });
  let err = '', bytes = 0; ff.stderr.on('data', (d) => { err = (err + d).slice(-2000); }); p.stdout.on('data', (d: Buffer) => { const n = Math.floor((bytes + d.length) / 8294400) - Math.floor(bytes / 8294400); bytes += d.length; for (let i = 0; i < n; i++) tick(); }); p.stdout.pipe(ff.stdin); ff.stdin.on('error', () => {});
  const coded = new Promise<void>((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg: ${err}`))))); await Promise.all([done, coded]); if (bytes !== (to - from) * 8294400) throw new Error('some frames are missing');
}

export async function renderKatha(spec: SimSpec, outDir: string, opts: { onProgress?: (pct: number) => void } = {}): Promise<RenderResult> {
  const { film } = tidy((spec.custom as any)?.katha as Film); if (!film.shots.length) throw new Error('This film has no shots'); mkdirSync(outDir, { recursive: true });
  const job = await prepare(film, join(outDir, 'job')), total = Math.round(film.beats * film.beatFrames), n = Math.min(4, Math.max(1, cpus().length - 1), Math.ceil(total / 300)), cut = (i: number) => Math.round((total * i) / n), track = film.track && /^[a-z0-9-]+$/.test(film.track) ? join(REFERENCE, '..', `${film.track}.m4a`) : null, wav = track ?? join(outDir, 'score.wav'), videoPath = join(outDir, 'video.mp4'), thumbPath = join(outDir, 'thumb.png'); let drawn = 0;
  const tick = () => { if (++drawn % 30 === 0) opts.onProgress?.(Math.round((drawn / total) * 100)); };
  // the timeline is where the reviewer finds the cuts (agents/reviewer.ts cutTimes)
  mkdirSync(join(outDir, 'voice'), { recursive: true }); writeFileSync(join(outDir, 'voice', 'timeline.json'), JSON.stringify({ beats: film.shots.map((s) => ({ start: (s.at * film.beatFrames) / FPS + 0.2 })) }));
  await needs(); writeFileSync(join(outDir, 'score.json'), JSON.stringify(scorePlan(film)));
  const [music] = await Promise.all([track ? { on_beat: 1, steady: 1, off_grid: 0 } : run(python, [join(ROOT, 'scripts/katha_score.py'), join(outDir, 'score.json'), join(ROOT, 'assets/katha/sounds'), wav]).then((o) => JSON.parse(o.trim().split('\n').pop()!) as { on_beat: number; steady: number; off_grid: number }), ...Array.from({ length: n }, (_, i) => part(job, cut(i), cut(i + 1), join(outDir, `part-${i}.mp4`), tick))]);
  writeFileSync(join(outDir, 'parts.txt'), Array.from({ length: n }, (_, i) => `file part-${i}.mp4`).join('\n')); await run('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(outDir, 'parts.txt'), '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'fast', '-b:v', '4800k', '-maxrate', '8M', '-bufsize', '12M', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', videoPath], 30 * 60_000);
  // the picture for the grid: the film's own choice, or just after its second hit
  const at = Number(film.thumb), tb = at > 0 && at < film.beats ? at : (film.impacts[1] ?? film.beats / 2) + 1.6; await run('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String((tb * film.beatFrames) / FPS), '-i', videoPath, '-frames:v', '1', thumbPath]);
  const { shots } = await look(film, join(outDir, 'check'), { sheets: false }), people = shots.filter((s) => s.alive != null), avg = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 1), words = wholeFilm(film, shots).filter((x) => /writes|too long/.test(x));
  return { videoPath, thumbPath, durationSec: total / FPS, winner: null, qa: [
    { key: 'katha_alive', label: 'Shots where everybody is still moving at the cut', value: people.length ? people.filter((s) => s.alive! >= 0.07).length / people.length : 1, note: shots.flatMap((s) => s.notes.filter((x) => /standing still/.test(x)).map((x) => `${s.id}: ${x}`)).join('; ') || undefined },
    { key: 'katha_clear', label: 'Nobody covers anybody else\'s face', value: avg(shots.map((s) => s.clear ?? 1)) },
    { key: 'katha_framed', label: 'The main figure\'s face is in the picture', value: avg(shots.map((s) => s.framed ?? 1)) },
    { key: 'katha_drawn', label: 'No empty pictures', value: avg(shots.map((s) => s.drawn ?? 1)) },
    { key: 'katha_words', label: 'Only the title, names and sounds are written', value: words.length ? 0 : 1, note: words.join('; ') || undefined },
    { key: 'katha_beat', label: 'Drum strokes exactly on the beat', value: music.off_grid ? 0 : music.on_beat }, { key: 'katha_steady', label: 'Each bar keeps the same rhythm', value: music.steady },
  ] };
}
