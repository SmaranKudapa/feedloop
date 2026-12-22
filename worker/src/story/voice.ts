import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, createWriteStream } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { NAMES, SAY, SAY_FULL } from './names.js';

/**
 * Narration for Guru Tales: Kokoro TTS (free, open source) running on the worker itself, no API (owner,
 * Dec 2026: no OpenAI). The model files (~200 MB) are downloaded from the kokoro-onnx GitHub release once and
 * cached (the workflow caches ~/.cache/feedloop/kokoro between runs).
 */
const RELEASE = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0';
const FILES = { model: 'kokoro-v1.0.fp16.onnx', voices: 'voices-v1.0.bin' };
export const KOKORO_DIR = process.env.KOKORO_DIR || join(homedir(), '.cache/feedloop/kokoro');
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const SCRIPT = join(ROOT, 'scripts/tts.py'), CLONE_SCRIPT = join(ROOT, 'scripts/tts_clone.py');
/** Cloned voices (Chatterbox, zero-shot from a short reference recording kept in the repo). */
export const CLONED: Record<string, string> = {
  storyteller: join(ROOT, 'assets/voices/storyteller.wav'), storyteller_full: join(ROOT, 'assets/voices/storyteller.wav'), storyteller_clean: join(ROOT, 'assets/voices/storyteller_clean.wav'),
  narrator: join(ROOT, 'assets/voices/narrator.wav'), narrator_mio: join(ROOT, 'assets/voices/narrator.wav'),
  narrator_f5: join(ROOT, 'assets/voices/narrator_f5.wav'),
};
/** Cloned voices spoken by Indic-Mio (Indian English + Indian scripts: every Sanskrit sound, emotion tags) instead of
 * Chatterbox. narrator.wav: 11 s of the owner's old channel's narrator, music removed (Dec 10 2026). */
export const MIO = new Set(['narrator_mio']);
/** Cloned voices spoken by IndicF5 (MIT, AI4Bharat): the narration is written in Devanagari the way an Indian narrator
 * says it (scripts/indic_english.py), so it speaks clear Indian English and every Sanskrit name with its own sounds.
 * narrator_f5.wav: 8.6 s of the old channel's narrator (the Pashupatastra line, music removed); its transcript, in
 * Devanagari, is narrator_f5.txt. Picked by the owner on Dec 11 2026 ("It's great!"). */
export const F5 = new Set(['narrator_f5']);
/** Cloned voices spoken by the full Chatterbox model instead of Turbo: slower (a story ~15-25 min), with expression
 * controls. storyteller_full is the voice of the first clone test (Dec 9), the owner's favourite (Dec 11 2026). Its
 * name spellings: SAY, overridden by SAY_FULL where the full model says a name better another way. */
export const FULL = new Set(['storyteller_full']);

/** Voices the owner can pick (channels.style.story.voice / verse_voice). */
export const VOICES: Record<string, string> = {
  storyteller: 'Storyteller (Turbo, the owner\'s cloned voice)', storyteller_full: 'Storyteller (full model, the owner\'s cloned voice)', storyteller_clean: 'Storyteller, clean reference (the owner\'s cloned voice)',
  narrator: 'Old channel narrator (cloned; Chatterbox)', narrator_mio: 'Old channel narrator (cloned; Indic-Mio: Indian English, every Sanskrit sound)',
  narrator_f5: 'Old channel narrator (cloned; IndicF5: Indian English, Sanskrit names said right)',
  hm_omega: 'Indian male (Hindi voice reading English)', hm_psi: 'Indian male, softer', hf_alpha: 'Indian female', hf_beta: 'Indian female, softer',
  am_onyx: 'Deep US male', am_michael: 'US male', am_fenrir: 'US male, dramatic', bm_george: 'UK male', bm_fable: 'UK storyteller', af_heart: 'US female (clearest)',
};
export const DEFAULT_VOICE = 'hm_omega';
export const DEFAULT_VERSE_VOICE = 'hm_omega';
/** The voice for female characters' own lines (beats with a female speaker). Built-in voices only. */
export const DEFAULT_FEMALE_VOICE = 'hf_beta';
export const FEMALE_VOICES = ['hf_beta', 'hf_alpha', 'af_heart'];

/** voice: a character's own line in a built-in voice (a female character speaking), instead of the narrator.
 * tone: how the line is said (Indic-Mio voices read it as an emotion tag; the others ignore it). */
export type Tone = 'happy' | 'sad' | 'angry' | 'confused' | 'whisper';
export interface NarrationBeat { text: string; lang?: 'en' | 'hi'; pause?: number; voice?: string; tone?: Tone }
export interface Narration { wav: string; total: number; beats: { start: number; dur: number; words: [string, number, number][] }[] }

async function download(url: string, to: string) {
  const r = await fetch(url, { redirect: 'follow' });
  if (!r.ok || !r.body) throw new Error(`Couldn't download the narration model (${r.status}) from ${url}`);
  await pipeline(Readable.fromWeb(r.body as any), createWriteStream(to + '.part'));
  const { renameSync } = await import('node:fs');
  renameSync(to + '.part', to);
}

export async function ensureVoiceModel() {
  mkdirSync(KOKORO_DIR, { recursive: true });
  for (const f of Object.values(FILES)) {
    const p = join(KOKORO_DIR, f);
    if (!existsSync(p)) await download(`${RELEASE}/${f}`, p);
  }
  return { model: join(KOKORO_DIR, FILES.model), voices: join(KOKORO_DIR, FILES.voices) };
}

const run = (cmd: string, args: string[], timeoutMs: number, env?: Record<string, string>) => new Promise<string>((res, rej) =>
  execFile(cmd, args, { timeout: timeoutMs, maxBuffer: 32 * 1024 * 1024, env: env ? { ...process.env, ...env } : process.env }, (e, out, err) => (e ? rej(new Error(`${e.message}\n${String(err).slice(-1500)}`)) : res(out))));

/**
 * Indic-Mio's own Python. Its packages (transformers 4.57, miocodec) clash with Chatterbox's, so it gets a separate
 * virtualenv, made the first time a channel uses an Indic-Mio voice in a run (a few minutes, only then: every other
 * run stays as fast as before). MIO_PYTHON points at an existing one; the models go to MIO_HF_HOME.
 */
const MIO_VENV = join(homedir(), 'mio-venv');
async function mioPython(): Promise<string> {
  if (process.env.MIO_PYTHON && existsSync(process.env.MIO_PYTHON)) return process.env.MIO_PYTHON;
  const py = join(MIO_VENV, 'bin', 'python');
  if (existsSync(py)) return py;
  const base = process.env.PYTHON || 'python3', pip = join(MIO_VENV, 'bin', 'pip');
  await run(base, ['-m', 'venv', MIO_VENV], 120_000);
  await run(pip, ['install', '-q', 'torch==2.6.0', 'torchaudio==2.6.0', '--index-url', 'https://download.pytorch.org/whl/cpu'], 15 * 60_000);
  await run(pip, ['install', '-q', 'transformers==4.57.1', 'accelerate', 'soundfile', 'kokoro-onnx==0.6.1', 'miocodec @ git+https://github.com/Aratako/MioCodec@f41765d4d6f48649461fbb0c67add80169ce0f00'], 15 * 60_000);
  return py;
}

/**
 * IndicF5's own Python (3.10, as AI4Bharat's package expects; its packages clash with Chatterbox's and Kokoro's, so a
 * female character's line is made by the main Python through scripts/kokoro_one.py), made the first time
 * a channel uses an IndicF5 voice in a run (a few minutes, only then). F5_PYTHON points at an existing one. Its weights
 * (~1.4 GB) are downloaded on first use into F5_DIR (default ~/.cache/feedloop/indicf5).
 */
const F5_VENV = join(homedir(), 'f5-venv');
async function f5Python(): Promise<string> {
  if (process.env.F5_PYTHON && existsSync(process.env.F5_PYTHON)) return process.env.F5_PYTHON;
  const py = join(F5_VENV, 'bin', 'python');
  if (existsSync(py)) return py;
  const base = await run('python3.10', ['--version'], 10_000).then(() => 'python3.10', () => process.env.PYTHON || 'python3');
  const pip = join(F5_VENV, 'bin', 'pip'), cpu = 'https://download.pytorch.org/whl/cpu';
  await run(base, ['-m', 'venv', F5_VENV], 120_000);
  // a fresh venv's old pip picks source packages from the CPU torch index it can't build: newer pip, and PyPI as well
  await run(pip, ['install', '-q', '--upgrade', 'pip'], 5 * 60_000);
  await run(pip, ['install', '-q', 'torch==2.6.0', 'torchaudio==2.6.0', '--index-url', cpu, '--extra-index-url', 'https://pypi.org/simple'], 15 * 60_000);
  await run(pip, ['install', '-q', '--extra-index-url', cpu, 'git+https://github.com/ai4bharat/IndicF5.git', 'huggingface_hub', 'safetensors', 'soundfile', 'cmudict', 'num2words'], 20 * 60_000);
  return py;
}

/** Speaks every beat (with gaps) into one track and returns where each beat and word falls. */
export async function narrate(beats: NarrationBeat[], dir: string, opts: { voice?: string; verseVoice?: string; speed?: number } = {}): Promise<Narration> {
  const files = await ensureVoiceModel();
  mkdirSync(dir, { recursive: true });
  const job = {
    ...files, voice: VOICES[opts.voice ?? ''] ? opts.voice : DEFAULT_VOICE, verse_voice: VOICES[opts.verseVoice ?? ''] ? opts.verseVoice : DEFAULT_VERSE_VOICE,
    speed: opts.speed ?? 0.95, lead: 0.35, gap: 0.38, tail: 1.6, names: NAMES, say: FULL.has(opts.voice ?? '') ? { ...SAY, ...SAY_FULL } : SAY,
    beats: beats.map((b) => (b.voice && VOICES[b.voice] && !CLONED[b.voice] ? b : { ...b, voice: undefined })),
  };
  // A cloned verse voice can only speak the verses when it is also the narrator (one cloned model per run); with
  // another narrator the verses go to the built-in verse voice instead of failing (Kokoro has no cloned voices)
  if (CLONED[job.verse_voice ?? ''] && job.verse_voice !== job.voice) job.verse_voice = DEFAULT_VERSE_VOICE;
  // an Indic-Mio voice may also speak the verses (verse voice set to the same voice)
  if (MIO.has(opts.verseVoice ?? '') && opts.verseVoice === job.voice) job.verse_voice = opts.verseVoice;
  // an IndicF5 voice may also speak the verses (verse voice set to the same voice): it reads Sanskrit in Devanagari
  if (F5.has(opts.verseVoice ?? '') && opts.verseVoice === job.voice) job.verse_voice = opts.verseVoice;
  const jp = join(dir, 'tts-job.json');
  const ref = CLONED[job.voice ?? ''];
  const mio = MIO.has(job.voice ?? ''), f5 = F5.has(job.voice ?? '');
  const full = FULL.has(job.voice ?? '');
  const engine = f5 ? 'indicf5' : mio ? 'mio' : full ? 'full' : process.env.CLONE_ENGINE || 'turbo';
  const refText = f5 ? readFileSync(ref.replace(/\.wav$/, '.txt'), 'utf8').trim() : undefined;
  writeFileSync(jp, JSON.stringify(ref ? { ...job, ref, ref_text: refText, engine, exaggeration: 0.55, cfg: 0.45, kokoro_python: process.env.PYTHON || 'python3' } : job));
  // a cloned voice runs Chatterbox or Indic-Mio on the CPU: slower than Kokoro (minutes for a one-minute story).
  // Indic-Mio has its own Python (its packages clash with Chatterbox's)
  // IndicF5 has its own Python too, and takes ~20 s of CPU per second of speech (a one-minute story: ~20 min; slower
  // speech, e.g. speed 0.75, is proportionally longer). It speaks at the channel's speed setting (Kokoro voices too;
  // Chatterbox has no speed control)
  const py = mio ? await mioPython() : f5 ? await f5Python() : process.env.PYTHON || 'python3';
  const out = await run(py, [ref ? CLONE_SCRIPT : SCRIPT, jp, dir], (f5 ? 75 : full ? 60 : ref ? 40 : 8) * 60_000, mio ? { HF_HOME: process.env.MIO_HF_HOME || join(homedir(), '.cache/mio-hf') } : undefined);
  const line = out.trim().split('\n').filter((l) => l.startsWith('{')).pop();
  if (!line) throw new Error('Narration failed: no timing output');
  const r = JSON.parse(line);
  return { wav: join(dir, 'narration.wav'), total: r.total, beats: r.beats };
}

/** Longest a Guru Tales video may run (owner, Dec 22 2026: under 60 s; the 60 s videos were the only ones YouTube showed in the feed). */
export const MAX_STORY_SEC = 58;
/** Most a too-long narration is sped up to fit MAX_STORY_SEC (beyond ~1.15x speech starts to sound rushed). */
const MAX_FIT_SPEED = 1.15;

/**
 * Hard length guard: when the spoken track runs past MAX_STORY_SEC, speed it up (pitch kept, ffmpeg atempo) by
 * up to MAX_FIT_SPEED and scale every beat and word time to match. The script prompt aims for 35-50 s, so this
 * only trims the odd long script; past the cap the video stays a little long rather than sound rushed.
 */
export async function fitNarration(n: Narration, maxSec = MAX_STORY_SEC): Promise<Narration & { speedup: number }> {
  if (!(n.total > maxSec)) return { ...n, speedup: 1 };
  const k = Math.min(MAX_FIT_SPEED, n.total / maxSec);
  const out = n.wav.replace(/\.wav$/, '') + '-fit.wav';
  await run('ffmpeg', ['-y', '-v', 'error', '-i', n.wav, '-filter:a', `atempo=${k.toFixed(4)}`, out], 120_000);
  const s = (x: number) => x / k;
  return {
    wav: out, total: s(n.total), speedup: k,
    beats: n.beats.map((b) => ({ start: s(b.start), dur: s(b.dur), words: b.words.map(([w, a, z]) => [w, s(a), s(z)] as [string, number, number]) })),
  };
}
