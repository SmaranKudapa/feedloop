import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync, createWriteStream } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { NAMES, SAY } from './names.js';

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
  storyteller: join(ROOT, 'assets/voices/storyteller.wav'), storyteller_clean: join(ROOT, 'assets/voices/storyteller_clean.wav'),
  narrator: join(ROOT, 'assets/voices/narrator.wav'), narrator_mio: join(ROOT, 'assets/voices/narrator.wav'),
};
/** Cloned voices spoken by Indic-Mio (Indian English + Indian scripts: every Sanskrit sound, emotion tags) instead of
 * Chatterbox. narrator.wav: 11 s of the owner's old channel's narrator, music removed (Dec 10 2026). */
export const MIO = new Set(['narrator_mio']);

/** Voices the owner can pick (channels.style.story.voice / verse_voice). */
export const VOICES: Record<string, string> = {
  storyteller: 'Storyteller (the owner\'s cloned voice)', storyteller_clean: 'Storyteller, clean reference (the owner\'s cloned voice)',
  narrator: 'Old channel narrator (cloned; Chatterbox)', narrator_mio: 'Old channel narrator (cloned; Indic-Mio: Indian English, every Sanskrit sound)',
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

/** Speaks every beat (with gaps) into one track and returns where each beat and word falls. */
export async function narrate(beats: NarrationBeat[], dir: string, opts: { voice?: string; verseVoice?: string; speed?: number } = {}): Promise<Narration> {
  const files = await ensureVoiceModel();
  mkdirSync(dir, { recursive: true });
  const job = {
    ...files, voice: VOICES[opts.voice ?? ''] ? opts.voice : DEFAULT_VOICE, verse_voice: VOICES[opts.verseVoice ?? ''] ? opts.verseVoice : DEFAULT_VERSE_VOICE,
    speed: opts.speed ?? 0.95, lead: 0.35, gap: 0.38, tail: 1.6, names: NAMES, say: SAY,
    beats: beats.map((b) => (b.voice && VOICES[b.voice] && !CLONED[b.voice] ? b : { ...b, voice: undefined })),
  };
  // an Indic-Mio voice may also speak the verses (verse voice set to the same voice)
  if (MIO.has(opts.verseVoice ?? '') && opts.verseVoice === job.voice) job.verse_voice = opts.verseVoice;
  const jp = join(dir, 'tts-job.json');
  const ref = CLONED[job.voice ?? ''];
  const mio = MIO.has(job.voice ?? '');
  writeFileSync(jp, JSON.stringify(ref ? { ...job, ref, engine: mio ? 'mio' : process.env.CLONE_ENGINE || 'turbo', exaggeration: 0.55, cfg: 0.45 } : job));
  // a cloned voice runs Chatterbox or Indic-Mio on the CPU: slower than Kokoro (minutes for a one-minute story).
  // Indic-Mio has its own Python (its packages clash with Chatterbox's)
  const py = mio ? await mioPython() : process.env.PYTHON || 'python3';
  const out = await run(py, [ref ? CLONE_SCRIPT : SCRIPT, jp, dir], (ref ? 40 : 8) * 60_000, mio ? { HF_HOME: process.env.MIO_HF_HOME || join(homedir(), '.cache/mio-hf') } : undefined);
  const line = out.trim().split('\n').filter((l) => l.startsWith('{')).pop();
  if (!line) throw new Error('Narration failed: no timing output');
  const r = JSON.parse(line);
  return { wav: join(dir, 'narration.wav'), total: r.total, beats: r.beats };
}
