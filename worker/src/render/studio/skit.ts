/**
 * One Million Studios skits (family 'studio'), the parts that don't think: what a skit is, its checks, its pictures.
 * A skit is Luau against scripts/roblox/kit.luau. The very same code is looked at here (scripts/roblox/skit.py, no Studio needed)
 * and recorded for real in Roblox Studio on the owner's PC (studio/record.ts).
 */
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { newsPython } from '../news/render.js';

export const ROBLOX = join(resolve(dirname(fileURLToPath(import.meta.url)), '../../..'), 'scripts/roblox');
export const KIT = readFileSync(join(ROBLOX, 'kit.luau'), 'utf8');
export const KIT_VERSION = KIT.match(/VERSION="([^"]+)"/)![1];
export const SOUNDS = JSON.parse(readFileSync(join(ROBLOX, 'sounds.json'), 'utf8')) as Record<string, string>;
export const REFERENCE = JSON.parse(readFileSync(join(ROBLOX, 'films/remote_events.json'), 'utf8')) as Film;
export const TONES = { d: ['explain', 'calm', 'hyped', 'deadpan'], n: ['confused', 'hyped', 'panic', 'sneaky'], real: ['real:what', 'real:what2', 'real:huh', 'real:ow', 'real:yes'] };
export const SECONDS = { min: 24, max: 50 };
export const TUNES = ['bounce', 'stroll', 'tiptoe'];

export interface SkitLine { id: string; who: 'n' | 'd'; text: string; tone: string; gap?: number; off?: boolean; from: number; to: number; words?: number[] }
export interface Beat { id: string; from: number; to: number; see?: string; code: string }
export interface Film { title: string; topic: string; dur: number; tune?: string; thumb?: number; lines: SkitLine[]; setup: string; always: string; beats: Beat[]; data?: unknown }
export interface ProgramFile { name: string; kind: string; parent: string; code: string }
export interface Look { error: string | null; notes: string[]; sheets: string[]; data: { sfx: unknown[]; cards: [number, number, string, string][]; music: unknown[] } }

export const sh = (cmd: string, args: string[], ms: number, env: NodeJS.ProcessEnv = process.env) => new Promise<string>((res, rej) => execFile(cmd, args, { timeout: ms, maxBuffer: 1 << 27, env, cwd: ROBLOX }, (e, o, err) => (e ? rej(new Error(`${cmd.split('/').pop()}: ${String(err || e.message).trim().split('\n').slice(-6).join(' | ').slice(-900)}`)) : res(String(o)))));
let python: Promise<string> | null = null;
/** Moo News' Python: it has the voice model (Qwen3-TTS) and faster-whisper; a few small things are added. */
export const studioPython = () => (python ??= (async () => { if (process.env.STUDIO_PYTHON) return process.env.STUDIO_PYTHON; const py = await newsPython(); await sh(py, ['-m', 'pip', 'install', '-q', '--no-cache-dir', 'pillow', 'scipy', 'soundfile', 'librosa', 'praat-parselmouth'], 15 * 60_000); return py; })().catch((e) => { python = null; throw new Error(`Couldn't set up the skits' Python: ${e.message}`); }));

// ---- Luau itself and the checker with Roblox's API (both MIT), downloaded once per run
const DIR = join(homedir(), '.cache/feedloop/luau');
async function download(url: string, to: string) { const r = await fetch(url); if (!r.ok) throw new Error(`Couldn't download ${url}: HTTP ${r.status}`); writeFileSync(to, Buffer.from(await r.arrayBuffer())); }
let ready: Promise<{ luau: string; lsp: string; defs: string }> | null = null;
export const luauTools = () => (ready ??= (async () => {
  mkdirSync(DIR, { recursive: true }); const get = async (name: string, zip: string, env?: string) => { if (env && existsSync(env)) return env; const f = join(DIR, name); if (!existsSync(f)) { const z = join(DIR, `${name}.zip`); await download(zip, z); await sh('unzip', ['-o', '-q', z, '-d', DIR], 60_000); chmodSync(f, 0o755); } return f; };
  const luau = await get('luau', 'https://github.com/luau-lang/luau/releases/latest/download/luau-ubuntu.zip', process.env.LUAU), lsp = await get('luau-lsp', 'https://github.com/JohnnyMorganz/luau-lsp/releases/latest/download/luau-lsp-linux-x86_64.zip', process.env.LUAU_LSP), defs = join(DIR, 'globalTypes.d.luau');
  if (!existsSync(defs)) await download('https://raw.githubusercontent.com/JohnnyMorganz/luau-lsp/main/scripts/globalTypes.d.luau', defs); return { luau, lsp, defs };
})().catch((e) => { ready = null; throw e; }));

/** Type-checks the scripts the skit teaches (strict, Roblox's API): wrong code in front of real developers would hurt the channel more than a missed day. */
export async function checkProgram(files: ProgramFile[]): Promise<string[]> {
  if (!files.length) return []; const { lsp, defs } = await luauTools(), dir = join(tmpdir(), `luau-${process.pid}-${Date.now()}`); mkdirSync(dir, { recursive: true });
  try {
    const names = files.map((f, i) => { const n = `${String(f.name).replace(/[^\w]/g, '') || 'Script'}${i}${f.kind === 'Script' ? '.server' : f.kind === 'LocalScript' ? '.client' : ''}.luau`; writeFileSync(join(dir, n), /^\s*--!strict/.test(f.code) ? f.code : `--!strict\n${f.code}`); return n; });
    const out = await new Promise<string>((res) => execFile(lsp, ['analyze', '--platform=roblox', `--definitions=@roblox=${defs}`, ...names], { cwd: dir, timeout: 180_000 }, (_e, o, err) => res(`${o}${err}`)));
    return out.split('\n').filter((l) => /\(\d+,\d+\):/.test(l)).map((l) => l.replace(/\d+(\.server|\.client)?\.luau/, (m) => files[Number(m.match(/\d+/)![0])]?.name ?? m).trim()).slice(0, 12);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/** Draws moments of the skit and measures it. Without `beats`: all of it. */
export async function look(film: Film, dir: string, o: { beats?: string[]; per?: number } = {}): Promise<Look> {
  const py = await studioPython(), { luau } = await luauTools(); mkdirSync(dir, { recursive: true }); const f = join(dir, 'film.json'); writeFileSync(f, JSON.stringify(film));
  await sh(py, ['skit.py', 'look', f, dir, '--per', String(o.per ?? 6), ...(o.beats ? ['--beats', o.beats.join(',')] : [])], 12 * 60_000, { PATH: process.env.PATH, HOME: '/tmp', LUAU: luau, LANG: 'C.UTF-8' });
  const r = JSON.parse(readFileSync(join(dir, 'report.json'), 'utf8')) as Look; return { ...r, sheets: r.sheets.map((s) => `data:image/jpeg;base64,${readFileSync(s).toString('base64')}`) };
}
/** The whole skit as the one ModuleScript that goes into Roblox Studio. */
export async function moduleOf(film: Film): Promise<{ code: string; hash: string }> {
  const dir = join(tmpdir(), `skit-${process.pid}-${Date.now()}`); mkdirSync(dir, { recursive: true }); const f = join(dir, 'film.json');
  try { writeFileSync(f, JSON.stringify(film)); const code = await sh(await studioPython(), ['skit.py', 'module', f], 60_000); return { code, hash: createHash('sha256').update(code).digest('hex').slice(0, 16) }; } finally { rmSync(dir, { recursive: true, force: true }); }
}
/** Where the recording is split: Studio's recorder stops at 30 seconds, so a longer skit is recorded in pieces that overlap by 1.6 s. */
export function pieces(dur: number): number[] { const most = 20, lap = 1.6, n = Math.max(1, Math.ceil((dur - lap) / (most - lap))), step = (dur - lap) / n; return Array.from({ length: n }, (_, i) => Math.round(i * step * 10) / 10); }
