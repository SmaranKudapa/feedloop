/**
 * Checks a skit's scripts before anything is drawn: luau-lsp (MIT, the Luau language server's own checker) in strict
 * mode with Roblox's API types, so a misspelt method, a wrong event name or a type mistake stops the video.
 * Wrong code in front of real Roblox developers would hurt the channel more than a missed day.
 * The tools are downloaded the first time (about 20 MB, into ~/.cache/feedloop/luau). LUAU_LSP points at an existing binary.
 */
import { execFile } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ProgramFile } from './plan.js';

const DIR = join(homedir(), '.cache/feedloop/luau');
const LSP_ZIP = 'https://github.com/JohnnyMorganz/luau-lsp/releases/latest/download/luau-lsp-linux-x86_64.zip';
const DEFS = 'https://raw.githubusercontent.com/JohnnyMorganz/luau-lsp/main/scripts/globalTypes.d.luau';

const run = (cmd: string, args: string[], cwd?: string) => new Promise<{ code: number; out: string }>((res) => execFile(cmd, args, { cwd, timeout: 180_000, maxBuffer: 1 << 24 }, (e, o, err) => res({ code: e ? Number((e as any).code ?? 1) : 0, out: `${o}${err}` })));
let ready: Promise<{ lsp: string; defs: string }> | null = null;
function tools() {
  return (ready ??= (async () => {
    mkdirSync(DIR, { recursive: true });
    const lsp = process.env.LUAU_LSP && existsSync(process.env.LUAU_LSP) ? process.env.LUAU_LSP : join(DIR, 'luau-lsp'), defs = join(DIR, 'globalTypes.d.luau');
    if (!existsSync(lsp)) { const z = join(DIR, 'lsp.zip'); await download(LSP_ZIP, z); const u = await run('unzip', ['-o', '-q', z, '-d', DIR]); if (u.code) throw new Error(`Couldn't unpack luau-lsp: ${u.out.slice(-300)}`); chmodSync(lsp, 0o755); }
    if (!existsSync(defs)) await download(DEFS, defs);
    return { lsp, defs };
  })().catch((e) => { ready = null; throw e; }));
}
async function download(url: string, to: string) {
  const r = await fetch(url); if (!r.ok) throw new Error(`Couldn't download ${url}: HTTP ${r.status}`);
  writeFileSync(to, Buffer.from(await r.arrayBuffer()));
}

export interface LuauResult { ok: boolean; errors: string[] }
/** Type-checks the scripts together (strict, Roblox types). errors are "file(line,col): message". */
export async function checkProgram(files: ProgramFile[]): Promise<LuauResult> {
  if (!files.length) return { ok: false, errors: ['there are no scripts to check'] };
  const { lsp, defs } = await tools(), dir = join(tmpdir(), `luau-${process.pid}-${Date.now()}`); mkdirSync(dir, { recursive: true });
  try {
    const names = files.map((f, i) => { const n = `${String(f.name).replace(/[^\w]/g, '') || 'Script'}${i}${f.kind === 'Script' ? '.server' : f.kind === 'LocalScript' ? '.client' : ''}.luau`; writeFileSync(join(dir, n), /^\s*--!strict/.test(f.code) ? f.code : `--!strict\n${f.code}`); return n; });
    const r = await run(lsp, ['analyze', '--platform=roblox', `--definitions=@roblox=${defs}`, ...names], dir);
    const errors = r.out.split('\n').filter((l) => /\(\d+,\d+\):/.test(l)).map((l) => l.replace(/\d+(\.server|\.client)?\.luau/, (m) => files[Number(m.match(/\d+/)![0])]?.name ?? m).trim());
    if (r.code && !errors.length) errors.push(`the checker stopped: ${r.out.slice(-300)}`);
    return { ok: !errors.length, errors: errors.slice(0, 12) };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
