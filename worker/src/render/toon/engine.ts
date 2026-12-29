/** Runs the comic engine (scripts/toon, Blender as a Python module). The shots' code was written by an agent: it runs in a process without any keys, and stage.py lets it only stage. */
import { execFile, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { TOON, type Episode, type LookReport } from './film.js';

const setup = (cmd: string, args: string[]) => new Promise<void>((res, rej) => execFile(cmd, args, { timeout: 15 * 60_000, maxBuffer: 1 << 25 }, (e, _o, err) => (e ? rej(new Error(`Couldn't set up the comic engine: ${e.message}\n${String(err).slice(-800)}`)) : res())));
let python: Promise<string> | null = null;
/** Blender 5.3 needs its own Python 3.13 (made once per run, under a minute). TOON_PYTHON points at an existing one. */
export const toonPython = () => (python ??= (async () => {
  if (process.env.TOON_PYTHON) return process.env.TOON_PYTHON;
  const dir = join(homedir(), 'toon-venv'), py = join(dir, 'bin', 'python'), done = join(dir, 'ready-1'); if (existsSync(done)) return py;
  await setup('python3.13', ['-m', 'venv', '--clear', dir]);
  await setup(py, ['-m', 'pip', 'install', '-q', '--no-cache-dir', 'bpy==5.3.1', 'numpy', 'scipy', 'pillow', 'opencv-python-headless', 'OpenEXR', 'soundfile']);
  // Blender's window libraries, which a server doesn't have
  if (process.env.CI) await setup('sudo', ['apt-get', 'install', '-y', '-qq', 'libxi6', 'libxxf86vm1', 'libxfixes3', 'libxrender1', 'libxkbcommon0', 'libsm6', 'libice6', 'libgl1', 'libegl1', 'libgomp1']);
  writeFileSync(done, new Date().toISOString()); return py;
})().catch((e) => { python = null; throw e; }));

/** One call of toon.py; its last words are the error. */
export async function toon(args: string[], ms: number, line?: (l: string) => void, threads?: number): Promise<void> {
  const py = await toonPython();
  await new Promise<void>((res, rej) => {
    const p = spawn(py, [join(TOON, 'toon.py'), ...args], { cwd: TOON, env: { PATH: process.env.PATH ?? '/usr/bin:/bin', HOME: '/tmp', LANG: 'C.UTF-8', PYTHONDONTWRITEBYTECODE: '1', ...(threads ? { OMP_NUM_THREADS: String(threads) } : {}) }, stdio: ['ignore', 'pipe', 'pipe'] });
    let err = '', rest = ''; const timer = setTimeout(() => { p.kill('SIGKILL'); rej(new Error(`the comic engine took longer than ${Math.round(ms / 60_000)} minutes and was stopped`)); }, ms);
    p.stdout.on('data', (d) => { const ls = (rest + d).split('\n'); rest = ls.pop() ?? ''; ls.forEach((l) => line?.(l)); }); p.stderr.on('data', (d) => { err = (err + d).slice(-4000); });
    p.on('error', (e) => { clearTimeout(timer); rej(e); }); p.on('close', (c) => { clearTimeout(timer); if (c === 0) res(); else rej(new Error(err.split('\n').filter((l) => l.trim() && !/Deprecation|use_nodes/.test(l)).slice(-3).join(' | ') || `the comic engine stopped (${c})`)); });
  });
}
/** Draws a few pictures of each shot: one strip per shot, errors as notes. */
export async function look(ep: Episode, dir: string, o: { shots?: string[]; per?: number } = {}): Promise<{ sheets: string[]; shots: LookReport[]; notes: string[] }> {
  mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, 'ep.json'), JSON.stringify(ep));
  await toon(['look', join(dir, 'ep.json'), dir, '--per', String(o.per ?? 4), ...(o.shots ? ['--shots', o.shots.join(',')] : [])], 25 * 60_000);
  const { shots, sheets } = JSON.parse(readFileSync(join(dir, 'report.json'), 'utf8')) as { shots: LookReport[]; sheets: string[] };
  return { shots, sheets: sheets.map((f) => `data:image/png;base64,${readFileSync(f).toString('base64')}`), notes: shots.flatMap((s) => [...(s.error ? [`shot "${s.id}" does not run: ${s.error}`] : []), ...(s.notes ?? []).map((n) => `shot "${s.id}": ${n}`)]) };
}
