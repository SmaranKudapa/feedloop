/** Runs a film's drawing code in a child process: no keys in its environment, it can read only the engine bundle and its own job folder, and write only there. */
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Film, ShotReport } from './film.js';

const HERE = dirname(fileURLToPath(import.meta.url)); export const ROOT = resolve(HERE, '../../..');
const MODULES = join(ROOT, 'node_modules'), BUNDLE = join(MODULES, '.feedloop-sandbox', 'katha.cjs');
let bundled: Promise<unknown> | null = null;
// one plain bundle inside node_modules, so the child never has to read the worker folder. Names are kept: the shots' code looks them up
const bundle = () => (bundled ??= import('esbuild').then(({ build }) => build({ entryPoints: [join(HERE, 'child.cjs')], bundle: true, platform: 'node', format: 'cjs', target: 'node22', outfile: BUNDLE, external: ['@napi-rs/canvas'], logLevel: 'error' })).catch((e) => { bundled = null; throw e; }));

export async function prepare(film: Film, dir: string) { await bundle(); mkdirSync(join(dir, 'tmp'), { recursive: true }); writeFileSync(join(dir, 'film.json'), JSON.stringify(film)); copyFileSync(join(ROOT, 'assets/katha/fonts/dela-gothic-one.ttf'), join(dir, 'dela-gothic-one.ttf')); return dir; }

/** Starts the child; frames come out of stdout. */
export function start(job: string, args: string[], timeoutMs: number) {
  const readable = [MODULES, job, '/usr/share/fonts', '/etc/fonts', '/usr/local/share/fonts', '/usr/share/fontconfig'].filter(existsSync);
  const p = spawn(process.execPath, ['--no-warnings', '--permission', '--allow-addons', ...readable.map((x) => `--allow-fs-read=${x}`), `--allow-fs-write=${job}`, BUNDLE, args[0], job, ...args.slice(1)], { cwd: job, env: { PATH: process.env.PATH ?? '/usr/bin:/bin', HOME: join(job, 'tmp'), TMPDIR: join(job, 'tmp') }, stdio: ['ignore', 'pipe', 'pipe'] });
  let err = ''; p.stderr.on('data', (d) => { err = (err + d).slice(-4000); });
  const done = new Promise<void>((res, rej) => { const timer = setTimeout(() => { p.kill('SIGKILL'); rej(new Error(`drawing took longer than ${Math.round(timeoutMs / 1000)} s and was stopped`)); }, timeoutMs); p.on('error', (e) => { clearTimeout(timer); rej(e); }); p.on('close', (c) => { clearTimeout(timer); if (c === 0) res(); else rej(new Error(err.split('\n').filter((l) => l.trim() && !/Warning|trace-warnings/.test(l)).find((l) => /Error|error/.test(l)) ?? (err.slice(-300) || `drawing stopped (${c})`))); }); });
  return { p, done };
}

/** Draws and measures shots: three or four pictures each on contact sheets (data URLs), and a report per shot. */
export async function look(film: Film, dir: string, o: { shots?: string[]; per?: number; sheets?: boolean; checks?: boolean } = {}): Promise<{ sheets: string[]; shots: ShotReport[] }> {
  const ids = o.shots ?? film.shots.map((s) => s.id), n = Math.min(4, Math.max(1, cpus().length), Math.ceil(ids.length / 4)), size = Math.ceil(ids.length / n);
  // several at once, each with its own folder; the order of the shots is kept
  const parts = await Promise.all(Array.from({ length: n }, async (_, i) => { const part = ids.slice(i * size, (i + 1) * size); if (!part.length) return { sheets: [], shots: [] }; const job = await prepare(film, join(dir, `p${i}`)); writeFileSync(join(job, 'look.json'), JSON.stringify({ ...o, shots: part })); const { p, done } = start(job, ['look'], 12 * 60_000); p.stdout.resume(); await done; return JSON.parse(readFileSync(join(job, 'report.json'), 'utf8')) as { sheets: string[]; shots: ShotReport[] }; }));
  return { shots: parts.flatMap((r) => r.shots), sheets: parts.flatMap((r) => r.sheets).map((f) => `data:image/png;base64,${readFileSync(f).toString('base64')}`) };
}
