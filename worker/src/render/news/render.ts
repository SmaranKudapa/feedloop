/** Renders a Moo News plan: narration (Qwen3-TTS, acted line by line), the 3D stage in headless Chrome, sound, and one MP4. */
import { execFile, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium, type Browser, type Page } from 'playwright-core';
import type { RenderResult } from '../render.js';
import type { SimSpec } from '../types.js';
import { check, guessVoice, spoken, timeline, VOCAB, type LineVoice, type NewsPlan, type Resolved, type Shot } from './plan.js';
import { writeMix } from './sound.js';

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, '../../..'), FPS = 30;
/** Bump when the drawing changes (formats/index.ts RENDER_VERSIONS). */
export const NEWS_VERSION = 'news-12';
/** The narrator the owner picked by ear on Dec 29 2026 (voice 2 of 5): it takes a tone for every line. */
export const NEWS_VOICE = 'Aiden';

/** Chrome: on GitHub's runner it is already installed; CHROME_PATH points anywhere else. */
function chromePath(): string {
  const pw = ['/opt/pw-browsers', join(process.env.HOME ?? '', '.cache/ms-playwright')].flatMap((d) => (existsSync(d) ? readdirSync(d).filter((x) => /^chromium-\d+$/.test(x)).flatMap((x) => ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((c) => join(d, x, c))) : []));
  const p = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', ...pw].find((x) => x && existsSync(x));
  if (!p) throw new Error('Moo News needs Chrome to draw its videos, and none was found (set CHROME_PATH).'); return p;
}
let bundle: Promise<string> | null = null;
const stageCode = () => (bundle ??= build({ entryPoints: [join(HERE, 'stage.js')], bundle: true, format: 'iife', write: false, minify: true, absWorkingDir: ROOT, logLevel: 'silent' }).then((r) => r.outputFiles[0].text));

export async function openStage(r: Resolved): Promise<{ page: Page; close: () => Promise<void> }> {
  const browser: Browser = await chromium.launch({ executablePath: chromePath(), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-dev-shm-usage'] });
  try {
    const page = await browser.newPage(); const errs: string[] = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.addScriptTag({ content: await stageCode() }); if (errs.length) throw new Error(errs[0]);
    const font = readFileSync(join(ROOT, 'assets/news/caption.ttf')).toString('base64'); await page.evaluate(([p, f]) => (window as any).boot(p, f), [r, font] as any);
    return { page, close: () => browser.close() };
  } catch (e) { await browser.close(); throw e; }
}
const frame = async (page: Page, t: number, q = 0.93) => Buffer.from(((await page.evaluate(([a, b]) => (window as any).frame(a, b), [t, q])) as string).split(',')[1], 'base64');

/**
 * The narrator's own Python (its packages clash with Guru Tales' voices). Made the first time a Moo News video is rendered in a run
 * (a few minutes with the model's 4.5 GB, which stays out of the shared Hugging Face cache). NEWS_PYTHON points at an existing one.
 */
let python: Promise<string> | null = null;
export const newsPython = () => (python ??= (async () => {
  if (process.env.NEWS_PYTHON && existsSync(process.env.NEWS_PYTHON)) return process.env.NEWS_PYTHON;
  const dir = join(homedir(), 'moo-venv'), py = join(dir, 'bin', 'python'), done = join(dir, 'ready-1'); if (existsSync(done)) return py;
  const run = (cmd: string, args: string[]) => new Promise<void>((res, rej) => execFile(cmd, args, { timeout: 15 * 60_000, maxBuffer: 1 << 25 }, (e, _o, err) => (e ? rej(new Error(`Couldn't set up the narrator: ${e.message}\n${String(err).slice(-800)}`)) : res())));
  await run(process.env.PYTHON || 'python3', ['-m', 'venv', '--clear', dir]);
  await run(py, ['-m', 'pip', 'install', '-q', '--no-cache-dir', 'torch==2.8.0', 'torchaudio==2.8.0', '--index-url', 'https://download.pytorch.org/whl/cpu']);
  await run(py, ['-m', 'pip', 'install', '-q', '--no-cache-dir', 'qwen-tts==0.1.1', 'faster-whisper', 'soundfile']);
  writeFileSync(done, new Date().toISOString()); return py;
})().catch((e) => { python = null; throw e; }));

/** A line without a tone of its own (older plans) is said the way its part of the episode usually is. */
const toneOf = (s: Shot) => s.tone || ({ story: 'plain, matter-of-fact, a little amused', reveal: 'firm and clear, like a news anchor who still can\'t believe it', explain: 'warm and plain', ending: 'dry and flat, dead serious' } as const)[s.part];
/** One spoken line, saved with the video: a change to another line must not change how this one sounds. */
interface Take extends LineVoice { key: string; flac: string }
interface Said { text: string; tone: string; speed?: number; cut?: boolean; sounds: Record<string, string>; seed: number }
const takeKey = (l: Said) => createHash('sha1').update(JSON.stringify([NEWS_VOICE, l.text, l.tone, l.speed ?? 1.08, !!l.cut, Object.entries(l.sounds).filter(([w]) => l.text.toLowerCase().includes(w.toLowerCase()))])).digest('hex');
async function savedTakes(url?: string): Promise<Take[]> { if (!url) return []; try { const r = await fetch(url); return r.ok ? ((await r.json()) as { lines: Take[] }).lines ?? [] : []; } catch { return []; } }
/** Where the takes of a finished render are (producer.ts keeps them until the video is posted). */
export const TAKES = 'voice/takes.json';
/**
 * Speaks every line; returns one voice per shot (null = nothing is said). Lines that are the same as in `had` (words, tone, speed, cut) keep
 * their recording. Without a recording (older videos) the seed is the line's old number (`from`), which gives the same reading again.
 */
async function speak(plan: NewsPlan, dir: string, had: Take[] = [], from?: (number | null)[]): Promise<{ voices: (LineVoice | null)[]; wav: (i: number) => string }> {
  mkdirSync(dir, { recursive: true }); const job = join(dir, 'job.json');
  const all: Said[] = plan.shots.map((s, i) => ({ text: spoken(s.say), tone: toneOf(s), speed: s.speed, cut: s.cut, sounds: Object.fromEntries((plan.say_as ?? []).map((x) => [x.word, x.like])), seed: from?.[i] ?? i })), file = (i: number) => join(dir, `line-${i}.wav`), kept = new Map<number, Take>();
  for (const [i, l] of all.entries()) { const t = l.text && had.find((x) => x.key === takeKey(l) && ![...kept.values()].includes(x)); if (!t) continue; writeFileSync(`${file(i)}.flac`, Buffer.from(t.flac, 'base64')); await ff(['-loglevel', 'error', '-i', `${file(i)}.flac`, '-map_metadata', '-1', '-fflags', '+bitexact', '-c:a', 'pcm_s16le', file(i)]); kept.set(i, t); }
  const pack = async (lines: LineVoice[]) => { const out: Take[] = []; for (const [i, l] of lines.entries()) { if (!l.words.length) continue; if (kept.has(i)) { out.push(kept.get(i)!); continue; } await ff(['-loglevel', 'error', '-i', file(i), '-c:a', 'flac', '-compression_level', '12', `${file(i)}.flac`]); out.push({ dur: l.dur, cutAt: l.cutAt, words: l.words, key: takeKey(all[i]), flac: readFileSync(`${file(i)}.flac`).toString('base64') }); } writeFileSync(join(dir, 'takes.json'), JSON.stringify({ lines: out })); return { voices: lines.map((l) => (l.words.length ? l : null)), wav: file }; };
  if (all.every((l, i) => !l.text || kept.has(i))) return pack(all.map((_, i) => kept.get(i) ?? { dur: 0, words: [] })); // nothing new is said: the voice isn't even loaded
  const py = await newsPython();
  writeFileSync(job, JSON.stringify({ voice: NEWS_VOICE, lines: all.map((l, i) => (kept.has(i) ? { ...l, text: '' } : l)) }));
  const out = await new Promise<string>((res, rej) => execFile(py, [join(ROOT, 'scripts/tts_moo.py'), job, dir], { timeout: 40 * 60_000, maxBuffer: 1 << 25, env: { ...process.env, HF_HOME: join(homedir(), 'moo-models') } }, (e, o, err) => (e ? rej(new Error(`Narration failed: ${e.message}\n${String(err).slice(-800)}`)) : res(o))));
  const r = JSON.parse(out.trim().split('\n').filter((l) => l.startsWith('{')).pop() ?? '{}'); if (!r.lines) throw new Error('Narration failed: no timing output');
  return pack(r.lines.map((l: LineVoice, i: number) => kept.get(i) ?? l));
}
const ff = (args: string[]) => new Promise<string>((res, rej) => execFile('ffmpeg', ['-hide_banner', '-y', ...args], { timeout: 10 * 60_000, maxBuffer: 1 << 26 }, (e, _o, err) => (e ? rej(new Error(String(err).slice(-800))) : res(String(err)))));

/** Seconds the thing a joke depends on has to be plain to see (owner, Dec 25 2026: "more obvious"). */
const SEEN = 0.6;
/** What is wrong with the picture, shot by shot (measured, not guessed). */
export async function measure(page: Page): Promise<{ framed: number; clear: number; shown: number; grounded: number; obvious: number; notes: string[] }> {
  const m = (await page.evaluate(() => (window as any).measure())) as { framed: number; clear: number; hits: string[]; lost: string[]; named: number; air: string[] }[];
  const jokes = (await page.evaluate(() => (window as any).obvious())) as { id: string; kind: string; shots: number[]; secs: number }[], hard = jokes.filter((j) => j.secs < SEEN);
  const notes = [...hard.map((j) => `shot ${j.shots.map((i) => i + 1).join(', ')}: the joke "${j.kind}" depends on seeing "${j.id}", and it is big and uncovered for only ${j.secs.toFixed(1)} s. Zoom in on it (cam.zoom) on the word that matters, and keep it there for a second`), ...m.flatMap((x, i) => [...(x.framed < 1 ? [`shot ${i + 1}: who the camera is on is not in the picture`] : []), ...(x.hits.length ? [`shot ${i + 1}: ${x.hits.join(', ')} stand inside each other; move them apart`] : []), ...x.lost.map((l) => `shot ${i + 1}: the line says ${l}, but it can't be seen; get it into the picture (cam.on, place) or change the line`), ...x.air.map((l) => `shot ${i + 1}: ${l}. Stand it on something, build it in one piece, or let someone hold it (grab)`)])];
  return { obvious: jokes.length ? 1 - hard.length / jokes.length : 1, grounded: 1 - m.filter((x) => x.air.length).length / Math.max(1, m.length), framed: m.reduce((a, x) => a + x.framed, 0) / Math.max(1, m.length), clear: m.reduce((a, x) => a + x.clear, 0) / Math.max(1, m.length), shown: 1 - m.reduce((a, x) => a + x.lost.length, 0) / Math.max(1, m.reduce((a, x) => a + x.named, 0)), notes };
}
/** One picture per shot (two for shots where things happen), with estimated timing: the planner looks at this before anything is rendered. `only`: just these shots (from 0). */
export async function preview(plan: NewsPlan, dir: string, only?: number[]): Promise<{ sheets: string[]; notes: string[]; duration: number }> {
  mkdirSync(dir, { recursive: true }); const r = timeline(plan, plan.shots.map((s) => (s.say ? guessVoice(s.say, s.speed) : null))), st = await openStage(r);
  try {
    const { notes } = await measure(st.page); r.shots.forEach((s, i) => { for (const a of s.acts) if (VOCAB.toons.includes(a.do) && a.t + a.dur > s.t1 + 0.1) notes.push(`shot ${i + 1}: "${a.do}" is cut off ${(a.t + a.dur - s.t1).toFixed(1)} s before it is done; start it earlier or give it a shorter dur`); }); const files: string[] = []; for (const [i, s] of r.shots.entries()) if (!only || only.includes(i)) for (const k of s.acts.length > 1 ? [0.25, 0.85] : [0.6]) { const f = join(dir, `p-${String(files.length).padStart(3, '0')}.jpg`); writeFileSync(f, await frame(st.page, s.t0 + (s.t1 - s.t0) * k, 0.8)); files.push(f); void i; }
    const sheets: string[] = []; for (let a = 0; a < files.length; a += 12) { const out = join(dir, `sheet-${a}.png`), n = Math.min(12, files.length - a); await ff(['-loglevel', 'error', '-start_number', String(a), '-i', join(dir, 'p-%03d.jpg'), '-frames:v', '1', '-vf', `scale=300:-1,tile=6x${Math.ceil(n / 6)}:padding=6:color=white:nb_frames=${n}`, out]); sheets.push(`data:image/png;base64,${readFileSync(out).toString('base64')}`); }
    return { sheets, notes, duration: r.duration };
  } finally { await st.close(); }
}

export async function renderNews(spec: SimSpec, outDir: string, opts: { onProgress?: (pct: number) => void } = {}): Promise<RenderResult> {
  const { plan } = check((spec.custom as any)?.news); if (!plan.shots.length) throw new Error('This Moo News plan has no shots'); mkdirSync(outDir, { recursive: true });
  const { voices, wav } = await speak(plan, join(outDir, 'voice'), await savedTakes((spec.custom as any)?.voice), (spec.custom as any)?.from), r = timeline(plan, voices), raw = join(outDir, 'mix.wav'), silent = join(outDir, 'silent.mp4'), videoPath = join(outDir, 'video.mp4'), thumbPath = join(outDir, 'thumb.png');
  const spokenFor = r.voice.reduce((m, v) => m + (v.until ?? voices[v.line]!.dur), 0) / Math.max(1, r.duration); writeMix(r, wav, raw); const st = await openStage(r); let qa: Awaited<ReturnType<typeof measure>>;
  try {
    qa = await measure(st.page); const n = Math.ceil(r.duration * FPS), hot = r.shots.find((s) => s.fx.length) ?? r.shots[Math.min(1, r.shots.length - 1)], thumbT = Math.min(hot.t1 - 0.05, hot.t0 + 0.45);
    const p = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', silent], { stdio: ['pipe', 'ignore', 'pipe'] }); let err = ''; p.stderr.on('data', (d) => { err = (err + d).slice(-2000); }); const done = new Promise<void>((res, rej) => p.on('close', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg exited ${c}: ${err}`)))));
    for (let f = 0; f < n; f++) { if (!p.stdin.write(await frame(st.page, f / FPS))) await new Promise((q) => p.stdin.once('drain', q)); if (f % 60 === 0) opts.onProgress?.(Math.round((f / n) * 100)); } p.stdin.end(); await done;
    const tj = join(outDir, 'thumb.jpg'); writeFileSync(tj, await frame(st.page, thumbT)); await ff(['-loglevel', 'error', '-i', tj, thumbPath]);
  } finally { await st.close(); }
  await ff(['-loglevel', 'error', '-i', silent, '-i', raw, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=9', '-ar', '48000', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-shortest', videoPath]);
  return { videoPath, thumbPath, durationSec: r.duration, winner: null, qa: [{ key: 'news_framed', label: 'Who the shot is about is in the picture', value: qa.framed }, { key: 'news_clear', label: 'Nobody stands inside anybody else', value: qa.clear }, { key: 'news_pace', label: 'Part of the video with narration', value: spokenFor }, { key: 'news_shown', label: 'What the narrator names can be seen', value: qa.shown, note: qa.notes.join('; ') || undefined }, { key: 'news_grounded', label: 'Shots where nothing hangs in the air', value: qa.grounded, note: qa.notes.filter((x) => /air|float/.test(x)).join('; ') || undefined }, { key: 'news_obvious', label: 'Jokes whose key thing is big and easy to see', value: qa.obvious, note: qa.notes.filter((x) => /depends on seeing/.test(x)).join('; ') || undefined }] };
}
