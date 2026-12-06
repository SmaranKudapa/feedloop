/**
 * Parent side of the sandbox: renders and tests AI-written formats in a child process that has
 * no secrets, can only read the worker's code + its job folder, and can only write its job folder.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encode, type Pre, type RenderResult } from '../render/render.js';
import type { SimSpec } from '../render/types.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..'); // worker/
const MODULES = join(ROOT, 'node_modules');
// The child runs as one plain-JS bundle that lives inside node_modules, so it never needs to read
// anything else in the worker folder (no .env, no source, no git config).
const BUNDLE = join(MODULES, '.feedloop-sandbox', 'child.mjs');
let bundled: Promise<void> | null = null;

function ensureBundle() {
  bundled ??= (async () => {
    const { build } = await import('esbuild');
    await build({ entryPoints: [join(ROOT, 'src/formats/sandbox-child.ts')], bundle: true, platform: 'node', format: 'esm', target: 'node22', outfile: BUNDLE, external: ['@napi-rs/canvas'], logLevel: 'error' });
  })();
  return bundled;
}

async function prepare(code: string, spec: SimSpec, dir: string) {
  await ensureBundle();
  const job = join(dir, 'sandbox');
  mkdirSync(join(job, 'tmp'), { recursive: true });
  const { transform } = await import('esbuild');
  writeFileSync(join(job, 'format.mjs'), (await transform(code, { loader: 'ts', format: 'esm', target: 'node22' })).code);
  writeFileSync(join(job, 'spec.json'), JSON.stringify(spec));
  return job;
}

function child(mode: string, job: string, timeoutMs: number, onStdout?: (b: Buffer) => void, onSpawn?: (p: import('node:child_process').ChildProcess) => void) {
  const readable = [MODULES, job, '/usr/share/fonts', '/etc/fonts', '/usr/local/share/fonts', '/usr/share/fontconfig'].filter(existsSync);
  const args = ['--no-warnings', '--permission', '--allow-addons', ...readable.map((p) => `--allow-fs-read=${p}`), `--allow-fs-write=${job}`, BUNDLE, mode, job];
  // a clean environment: no API keys or tokens ever reach generated code
  const env = { PATH: process.env.PATH ?? '/usr/bin:/bin', HOME: join(job, 'tmp'), TMPDIR: join(job, 'tmp') };
  return new Promise<void>((res, rej) => {
    const p = spawn(process.execPath, args, { cwd: job, env, stdio: ['ignore', onStdout ? 'pipe' : 'ignore', 'pipe'] });
    let err = '';
    p.stderr!.on('data', (d) => { err = (err + d).slice(-6000); });
    if (onStdout) p.stdout!.on('data', onStdout);
    onSpawn?.(p);
    const timer = setTimeout(() => { p.kill('SIGKILL'); rej(new Error(`sandbox ${mode} timed out after ${timeoutMs / 1000}s`)); }, timeoutMs);
    p.on('close', (c) => {
      clearTimeout(timer);
      if (c === 0) return res();
      // keep the actual error + the first stack frames from the format's own code
      const lines = err.split('\n').filter((l) => l.trim() && !/SecurityWarning|trace-warnings|ExperimentalWarning/.test(l));
      const i = lines.findIndex((l) => /Error|error:/.test(l));
      const core = (i >= 0 ? lines.slice(Math.max(0, i - 2), i + 6) : lines.slice(-10)).join('\n');
      rej(new Error(`sandbox ${mode} failed: ${core}`));
    });
  });
}

export async function simulateGenerated(code: string, spec: SimSpec, dir: string): Promise<Pre & { simMs: number }> {
  const job = await prepare(code, spec, dir);
  await child('simulate', job, 90_000);
  return JSON.parse(readFileSync(join(job, 'pre.json'), 'utf8'));
}

export async function sampleGenerated(code: string, spec: SimSpec, dir: string) {
  const job = join(dir, 'sandbox');
  await child('samples', job, 240_000);
  const meta = JSON.parse(readFileSync(join(job, 'samples.json'), 'utf8')) as { stats: { frame: number; mean: number; std: number; small: number[] }[]; msPerFrame: number };
  const images = [0, 1, 2, 3, 4].map((i) => join(job, `sample-${i}.png`)).filter(existsSync);
  return { ...meta, images };
}

export async function renderGenerated(code: string, spec: SimSpec, dir: string, opts: { voicePath?: string; onProgress?: (pct: number) => void } = {}): Promise<RenderResult> {
  const pre = await simulateGenerated(code, spec, dir);
  const job = join(dir, 'sandbox');
  const FRAME = 1080 * 1920 * 4;
  // re-chunk the child's stdout into whole frames for the encoder
  const queue: Buffer[] = [];
  // chunks are gathered in a list and copied once per frame (re-concatenating a growing 8 MB buffer on
  // every 64 KB chunk made sandboxed renders ~6x slower than the built-in renderer)
  let parts: Buffer[] = [], have = 0, ended = false, failed: Error | null = null, wake: (() => void) | null = null;
  let proc: import('node:child_process').ChildProcess | null = null;
  const run = child('frames', job, 15 * 60_000, (b) => {
    parts.push(b); have += b.length;
    while (have >= FRAME) {
      const all = parts.length === 1 ? parts[0] : Buffer.concat(parts, have);
      queue.push(Buffer.from(all.subarray(0, FRAME)));
      const rest = all.subarray(FRAME);
      parts = rest.length ? [Buffer.from(rest)] : []; have = rest.length;
    }
    if (queue.length > 24) proc?.stdout?.pause(); // backpressure: don't hold more than ~200 MB of frames
    wake?.();
  }, (p) => { proc = p; }).then(() => { ended = true; wake?.(); }, (e) => { failed = e; ended = true; wake?.(); });
  async function* frames() {
    for (;;) {
      if (queue.length) { const f = queue.shift()!; if (queue.length < 8) proc?.stdout?.resume(); yield f; continue; }
      if (failed) throw failed;
      if (ended) return;
      await new Promise<void>((r) => { wake = r; });
      wake = null;
    }
  }
  const res = await encode(spec, pre, frames(), dir, opts);
  await run;
  if (failed) throw failed;
  return res;
}
