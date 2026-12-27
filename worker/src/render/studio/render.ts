/** Renders a One Million Studios skit: the code check, both cloned voices (Chatterbox), the 3D stage in headless Chrome, sound, one MP4. */
import { execFile, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium, type Browser, type Page } from 'playwright-core';
import type { RenderResult } from '../render.js';
import type { SimSpec } from '../types.js';
import { checkProgram } from './luau.js';
import { check, guessVoice, spoken, timeline, type LineVoice, type Resolved, type StudioPlan } from './plan.js';
import { writeMix } from './sound.js';

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, '../../..'), FPS = 30;
/** Bump when the drawing changes (formats/index.ts RENDER_VERSIONS). */
export const STUDIO_VERSION = 'studio-2';
/** The cloned voices (owner's own, from his RemoteEvents short; Nooby is his voice with a filter). */
export const STUDIO_VOICES = { diggy: join(ROOT, 'assets/voices/diggy.wav'), noob: join(ROOT, 'assets/voices/nooby.wav') };

function chromePath(): string {
  const pw = ['/opt/pw-browsers', join(process.env.HOME ?? '', '.cache/ms-playwright')].flatMap((d) => (existsSync(d) ? readdirSync(d).filter((x) => /^chromium-\d+$/.test(x)).flatMap((x) => ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((c) => join(d, x, c))) : []));
  const p = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', ...pw].find((x) => x && existsSync(x));
  if (!p) throw new Error('The studio skits need Chrome to draw their videos, and none was found (set CHROME_PATH).'); return p;
}
let bundle: Promise<string> | null = null;
const stageCode = () => (bundle ??= build({ entryPoints: [join(HERE, 'stage.js')], bundle: true, format: 'iife', write: false, minify: true, absWorkingDir: ROOT, logLevel: 'silent' }).then((r) => r.outputFiles[0].text));

export async function openStage(r: Resolved): Promise<{ page: Page; close: () => Promise<void> }> {
  const browser: Browser = await chromium.launch({ executablePath: chromePath(), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-dev-shm-usage', '--no-zygote'] });
  try {
    const page = await browser.newPage(); const errs: string[] = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.addScriptTag({ content: await stageCode() }); if (errs.length) throw new Error(errs[0]);
    const fonts = { Cap: readFileSync(join(ROOT, 'assets/news/caption.ttf')).toString('base64'), Mono: readFileSync(join(ROOT, 'assets/studio/mono.ttf')).toString('base64') };
    await page.evaluate(([p, f]) => (window as any).boot(p, f), [r, fonts] as any); await page.evaluate(() => (window as any).ready());
    if (errs.length) throw new Error(errs[0]);
    return { page, close: () => browser.close() };
  } catch (e) { await browser.close(); throw e; }
}
const frame = async (page: Page, t: number, q = 0.93) => Buffer.from(((await page.evaluate(([a, b]) => (window as any).frame(a, b), [t, q])) as string).split(',')[1], 'base64');
const run = (cmd: string, args: string[], ms: number) => new Promise<string>((res, rej) => execFile(cmd, args, { timeout: ms, maxBuffer: 1 << 26 }, (e, o, err) => (e ? rej(new Error(`${e.message}\n${String(err).slice(-800)}`)) : res(String(o)))));
const ff = (args: string[]) => run('ffmpeg', ['-hide_banner', '-y', '-loglevel', 'error', ...args], 10 * 60_000);

/** Speaks every line in its character's voice. Chatterbox runs on the CPU: a few minutes for a one-minute skit. */
async function speak(plan: StudioPlan, dir: string): Promise<{ voices: LineVoice[]; wav: (i: number) => string }> {
  mkdirSync(dir, { recursive: true }); const job = join(dir, 'job.json');
  writeFileSync(job, JSON.stringify({ refs: STUDIO_VOICES, temperature: 0.8, lines: plan.lines.map((l) => ({ who: l.who, text: l.say, speak: spoken(l.say) })) }));
  const out = await run(process.env.PYTHON || 'python3', [join(ROOT, 'scripts/tts_studio.py'), job, dir], 40 * 60_000);
  const r = JSON.parse(out.trim().split('\n').filter((l) => l.startsWith('{')).pop() ?? '{}'); if (!r.lines) throw new Error('The voices failed: no timing output');
  return { voices: r.lines, wav: (i) => join(dir, `line-${i}.wav`) };
}

/** One picture per line (two where the board changes), with guessed timing: the planner looks at this before rendering. */
export async function preview(plan: StudioPlan, dir: string): Promise<{ sheets: string[]; duration: number }> {
  mkdirSync(dir, { recursive: true }); const r = timeline(plan, plan.lines.map((l) => guessVoice(l.say, l.speed))), st = await openStage(r);
  try {
    const files: string[] = [];
    for (const l of r.lines) for (const k of l.add?.length || l.arrows?.length ? [0.35, 0.98] : [0.7]) { const f = join(dir, `p-${String(files.length).padStart(3, '0')}.jpg`); writeFileSync(f, await frame(st.page, l.t0 + (l.end - l.t0) * k, 0.8)); files.push(f); }
    const sheets: string[] = [];
    for (let a = 0; a < files.length; a += 12) { const o = join(dir, `sheet-${a}.png`), n = Math.min(12, files.length - a); await ff(['-start_number', String(a), '-i', join(dir, 'p-%03d.jpg'), '-frames:v', '1', '-vf', `scale=270:-1,tile=6x${Math.ceil(n / 6)}:padding=6:color=white:nb_frames=${n}`, o]); sheets.push(`data:image/png;base64,${readFileSync(o).toString('base64')}`); }
    return { sheets, duration: r.duration };
  } finally { await st.close(); }
}

export async function renderStudio(spec: SimSpec, outDir: string, opts: { onProgress?: (pct: number) => void; silent?: boolean } = {}): Promise<RenderResult> {
  const { plan, problems } = check((spec.custom as any)?.studio); if (plan.lines.length < 3) throw new Error(`This skit plan can't be drawn: ${problems.join('; ')}`);
  mkdirSync(outDir, { recursive: true });
  // the code is checked first: a video never shows code that doesn't compile against Roblox's API
  const code = await checkProgram(plan.program); if (!code.ok) throw new Error(`The skit's scripts have errors, so it wasn't rendered: ${code.errors.join('; ')}`);
  const sp = opts.silent ? { voices: plan.lines.map((l) => guessVoice(l.say, l.speed)), wav: () => null as string | null } : await speak(plan, join(outDir, 'voice'));
  const r = timeline(plan, sp.voices), raw = join(outDir, 'mix.wav'), silent = join(outDir, 'silent.mp4'), videoPath = join(outDir, 'video.mp4'), thumbPath = join(outDir, 'thumb.png');
  writeMix(r, (i) => { const f = sp.wav(i); return f && existsSync(f) ? f : null; }, raw);
  const st = await openStage(r);
  try {
    const n = Math.ceil(r.duration * FPS);
    const p = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', silent], { stdio: ['pipe', 'ignore', 'pipe'] });
    let err = ''; p.stderr.on('data', (d) => { err = (err + d).slice(-2000); }); const done = new Promise<void>((res, rej) => p.on('close', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg exited ${c}: ${err}`)))));
    for (let f = 0; f < n; f++) { if (!p.stdin.write(await frame(st.page, f / FPS))) await new Promise((q) => p.stdin.once('drain', q)); if (f % 60 === 0) opts.onProgress?.(Math.round((f / n) * 100)); }
    p.stdin.end(); await done;
    // thumbnail: the board with the most on it
    const best = [...r.lines].reverse().find((l) => l.set === 'board' && l.add?.length) ?? r.lines[Math.min(2, r.lines.length - 1)], tj = join(outDir, 'thumb.jpg');
    writeFileSync(tj, await frame(st.page, best.end - 0.05)); await ff(['-i', tj, thumbPath]);
  } finally { await st.close(); }
  await ff(['-i', silent, '-i', raw, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=9', '-ar', '48000', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-shortest', videoPath]);
  const spokenFor = r.lines.reduce((m, l) => m + (l.t1 - l.t0), 0) / Math.max(1, r.duration);
  const snippets = plan.lines.filter((l) => l.code).length;
  return { videoPath, thumbPath, durationSec: r.duration, winner: null, qa: [
    { key: 'studio_code', label: 'Scripts pass the Luau checker', value: code.ok ? 1 : 0 },
    { key: 'studio_pace', label: 'Part of the video with someone talking', value: spokenFor },
    { key: 'studio_shown', label: 'Code snippets shown', value: Math.min(1, snippets / 2), note: problems.length ? problems.join('; ') : undefined },
  ] };
}
