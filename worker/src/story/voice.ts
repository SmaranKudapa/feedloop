import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync, createWriteStream } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { writeScore } from './score.js';
import { hindiNames, NAMES, SAY, SAY_FULL } from './names.js';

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
  gentle: join(ROOT, 'assets/voices/gentle.wav'), storyteller_vox: join(ROOT, 'assets/voices/storyteller.wav'),
  deep: join(ROOT, 'assets/voices/deep.wav'), young: join(ROOT, 'assets/voices/young.wav'), storyteller_qwen: join(ROOT, 'assets/voices/storyteller.wav'),
};
/** Voices spoken by VoxCPM2 (Apache 2.0, OpenBMB): English and Hindi in one model, so names go in as Devanagari (names.ts
 * hindiNames) and the rest stays normal English. gentle: designed from a description, no real person (Dec 24 2026), the
 * owner's pick of ten ("soft and gentle"). Its reference clip and transcript keep it the same voice in every video. */
export const VOX = new Set(['gentle', 'storyteller_vox']);
/** Voices spoken by Qwen3-TTS (Apache 2.0, Alibaba): no Hindi, so names are respelled (SAY). deep and young were designed from a
 * description too. Kept by the owner for later. */
export const QWEN = new Set(['deep', 'young', 'storyteller_qwen']);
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
  gentle: 'Gentle narrator (VoxCPM2: soft Indian storyteller, names in Hindi sounds)', storyteller_vox: 'Storyteller on VoxCPM2 (the owner\'s cloned voice)',
  deep: 'Deep narrator (Qwen3-TTS, Indian storyteller)', young: 'Young narrator (Qwen3-TTS, Indian storyteller)', storyteller_qwen: 'Storyteller on Qwen3-TTS (the owner\'s cloned voice)',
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
export interface NarrationBeat { text: string; lang?: 'en' | 'hi'; pause?: number; voice?: string; tone?: Tone; /** with a VoxCPM2 narrator: a recording this line is spoken like (a character), and how it is acted */ ref?: string; how?: string; /** numbers of the words that carry the weight (scripts/stress.py) */ stress?: number[] }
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

/** VoxCPM2 and Qwen3-TTS each get their own Python too (their torch and transformers clash with Chatterbox's), made the
 * first time a channel uses one in a run. VOX_PYTHON / QWEN_PYTHON point at existing ones. */
async function ownPython(name: 'vox' | 'qwen', packages: string[], torch: string): Promise<string> {
  const given = process.env[`${name.toUpperCase()}_PYTHON`];
  if (given && existsSync(given)) return given;
  const dir = join(homedir(), `${name}-venv`), py = join(dir, 'bin', 'python'), pip = join(dir, 'bin', 'pip'), done = join(dir, 'ready');
  if (existsSync(done)) return py;
  await run(process.env.PYTHON || 'python3', ['-m', 'venv', '--clear', dir], 120_000);
  await run(pip, ['install', '-q', `torch==${torch}`, `torchaudio==${torch}`, '--index-url', 'https://download.pytorch.org/whl/cpu'], 15 * 60_000);
  await run(pip, ['install', '-q', ...packages], 15 * 60_000);
  writeFileSync(done, new Date().toISOString());
  return py;
}

/** Speaks every beat (with gaps) into one track and returns where each beat and word falls. */
export async function narrate(beats: NarrationBeat[], dir: string, opts: { voice?: string; verseVoice?: string; speed?: number; sounds?: Record<string, string>; /** VoxCPM2: every line is heard back, said again when a word is wrong, and its word times are the real ones */ listen?: boolean } = {}): Promise<Narration> {
  const files = await ensureVoiceModel();
  mkdirSync(dir, { recursive: true });
  const job = {
    ...files, voice: VOICES[opts.voice ?? ''] ? opts.voice : DEFAULT_VOICE, verse_voice: VOICES[opts.verseVoice ?? ''] ? opts.verseVoice : DEFAULT_VERSE_VOICE,
    listen: opts.listen, speed: opts.speed ?? 0.95, lead: 0.35, gap: 0.38, tail: 1.6, names: { ...(opts.sounds ?? {}), ...NAMES }, hindi: VOX.has(opts.voice ?? '') ? hindiNames(opts.sounds) : undefined, say: FULL.has(opts.voice ?? '') ? { ...SAY, ...SAY_FULL } : SAY,
    beats: beats.map((b) => (b.voice && VOICES[b.voice] && !CLONED[b.voice] ? b : { ...b, voice: undefined })),
  };
  // A cloned verse voice can only speak the verses when it is also the narrator (one cloned model per run); with
  // another narrator the verses go to the built-in verse voice instead of failing (Kokoro has no cloned voices)
  if (CLONED[job.verse_voice ?? ''] && job.verse_voice !== job.voice) job.verse_voice = DEFAULT_VERSE_VOICE;
  // an Indic-Mio voice may also speak the verses (verse voice set to the same voice)
  if (MIO.has(opts.verseVoice ?? '') && opts.verseVoice === job.voice) job.verse_voice = opts.verseVoice;
  // an IndicF5 voice may also speak the verses (verse voice set to the same voice): it reads Sanskrit in Devanagari
  if (F5.has(opts.verseVoice ?? '') && opts.verseVoice === job.voice) job.verse_voice = opts.verseVoice;
  // so may a VoxCPM2 voice (it reads Hindi)
  if (VOX.has(opts.verseVoice ?? '') && opts.verseVoice === job.voice) job.verse_voice = opts.verseVoice;
  const jp = join(dir, 'tts-job.json');
  const ref = CLONED[job.voice ?? ''];
  const mio = MIO.has(job.voice ?? ''), f5 = F5.has(job.voice ?? '');
  const full = FULL.has(job.voice ?? '');
  const vox = VOX.has(job.voice ?? ''), qwen = QWEN.has(job.voice ?? '');
  const engine = vox ? 'voxcpm' : qwen ? 'qwen' : f5 ? 'indicf5' : mio ? 'mio' : full ? 'full' : process.env.CLONE_ENGINE || 'turbo';
  const refText = f5 || vox || qwen ? readFileSync(ref.replace(/\.wav$/, '.txt'), 'utf8').trim() : undefined;
  writeFileSync(jp, JSON.stringify(ref ? { ...job, ref, ref_text: refText, engine, exaggeration: 0.55, cfg: 0.45, kokoro_python: process.env.PYTHON || 'python3' } : job));
  // a cloned voice runs Chatterbox or Indic-Mio on the CPU: slower than Kokoro (minutes for a one-minute story).
  // Indic-Mio has its own Python (its packages clash with Chatterbox's)
  // IndicF5 has its own Python too, and takes ~20 s of CPU per second of speech (a one-minute story: ~20 min; slower
  // speech, e.g. speed 0.75, is proportionally longer). It speaks at the channel's speed setting (Kokoro voices too;
  // Chatterbox has no speed control)
  const py = vox ? await ownPython('vox', ['voxcpm==2.0.3', 'torchcodec==0.7.0', 'soundfile', 'faster-whisper'], '2.8.0') : qwen ? await ownPython('qwen', ['qwen-tts==0.1.1', 'soundfile'], '2.8.0') : mio ? await mioPython() : f5 ? await f5Python() : process.env.PYTHON || 'python3';
  // VoxCPM2 takes about 15x the length of the speech on GitHub's fast machines and 40x on its slow ones (measured Dec 25 2026;
  // more threads or float32 don't help), so a one-minute story can need 45 minutes
  const out = await run(py, [ref ? CLONE_SCRIPT : SCRIPT, jp, dir], (f5 ? 75 : full ? 60 : vox || qwen ? 75 : ref ? 40 : 8) * 60_000, mio ? { HF_HOME: process.env.MIO_HF_HOME || join(homedir(), '.cache/mio-hf') } : undefined);
  const line = out.trim().split('\n').filter((l) => l.startsWith('{')).pop();
  if (!line) throw new Error('Narration failed: no timing output');
  const r = JSON.parse(line);
  return { wav: join(dir, 'narration.wav'), total: r.total, beats: r.beats };
}

/**
 * Finishes the narration the way a studio does (it used to go into the video exactly as the model made it: dry and
 * uneven). Rumble and boxiness out, a little warmth and clarity in, sharp S sounds softened, loud and quiet words brought together, a
 * short soft room around the voice, and the loudness YouTube plays at (-14 LUFS). Length is unchanged, so word times
 * stay right. Any failure keeps the plain narration.
 */
export async function polishNarration(n: Narration): Promise<Narration> {
  const out = n.wav.replace(/\.wav$/, '') + '-polished.wav', ir = n.wav.replace(/\.wav$/, '') + '-room.wav';
  try {
    await run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'anoisesrc=r=48000:a=0.5:d=1.1:c=pink:s=7', '-f', 'lavfi', '-i', 'anoisesrc=r=48000:a=0.5:d=1.1:c=pink:s=11', '-filter_complex',
      "[0:a][1:a]join=inputs=2:channel_layout=stereo,volume='exp(-6.2*t)':eval=frame:precision=float,highpass=f=220,lowpass=f=5200,adelay=18|24", '-c:a', 'pcm_f32le', ir], 60_000);
    const dry = 'aresample=48000,highpass=f=70,equalizer=f=140:t=q:w=0.9:g=2,equalizer=f=330:t=q:w=1.1:g=-2.5,equalizer=f=3200:t=q:w=1:g=2,highshelf=f=8500:g=2.5,deesser=i=0.35:m=0.5:f=0.5,acompressor=threshold=-21dB:ratio=3:attack=12:release=160:makeup=4dB:knee=5,aformat=channel_layouts=stereo';
    const clean = n.wav.replace(/\.wav$/, '') + '-clean.wav', wet = n.wav.replace(/\.wav$/, '') + '-wet.wav', sec = n.total.toFixed(3);
    const level = async (args: string[], re: RegExp) => { const v = Number((await new Promise<string>((res, rej) => execFile('ffmpeg', ['-hide_banner', ...args, '-f', 'null', '-'], { timeout: 120_000, maxBuffer: 1 << 26 }, (e, _o, err) => (e ? rej(e) : res(String(err)))))).match(re)?.[1]); if (!Number.isFinite(v)) throw new Error('could not measure the narration'); return v; };
    const rms = (f: string) => level(['-i', f, '-af', 'volumedetect'], /mean_volume: (-?[\d.]+) dB/);
    await run('ffmpeg', ['-y', '-v', 'error', '-i', n.wav, '-af', dry, '-c:a', 'pcm_f32le', clean], 120_000);
    await run('ffmpeg', ['-y', '-v', 'error', '-i', clean, '-i', ir, '-filter_complex', `[0:a]volume=0.25[q];[q][1:a]afir[w];[w]atrim=0:${sec}[o]`, '-map', '[o]', '-c:a', 'pcm_f32le', wet], 120_000);
    // the room is set by measuring it: ffmpeg versions scale a reverb differently
    const room = (await rms(clean)) + ROOM_DB - (await rms(wet));
    const mix = `[1:a]volume=${room.toFixed(2)}dB[r];[0:a][r]amix=inputs=2:duration=first:normalize=0`;
    const lufs = await level(['-i', clean, '-i', wet, '-filter_complex', `${mix},loudnorm=I=-14:TP=-1.5:LRA=9:print_format=json[o]`, '-map', '[o]'], /"input_i"\s*:\s*"(-?[\d.]+)"/);
    await run('ffmpeg', ['-y', '-v', 'error', '-i', clean, '-i', wet, '-filter_complex', `${mix},volume=${(-14 - lufs).toFixed(2)}dB,alimiter=limit=0.84:level=false:attack=4:release=60,atrim=0:${sec}[o]`, '-map', '[o]', '-c:a', 'pcm_s16le', out], 120_000);
    return { ...n, wav: out };
  } catch (e) { console.error('narration polish skipped:', e instanceof Error ? e.message : e); return n; }
}
/** How loud the room is under the voice, in dB. */
const ROOM_DB = -19;

/** The narration with the score under it (story/score.ts), at the volume the owner picked: -32 LUFS against a -14 LUFS voice,
 * dipping a little more while he speaks. Returns the plain narration if anything goes wrong. */
export async function underscore(n: Narration): Promise<string> {
  const out = n.wav.replace(/\.wav$/, '') + '-score.wav', music = n.wav.replace(/\.wav$/, '') + '-music.wav';
  try {
    writeScore(music, n.total + 1);
    await run('ffmpeg', ['-y', '-v', 'error', '-i', n.wav, '-i', music, '-filter_complex',
      `[0:a]aresample=48000,aformat=channel_layouts=stereo,asplit=2[v][k];[1:a]loudnorm=I=-32:TP=-6,aresample=48000[m];[m][k]sidechaincompress=threshold=0.05:ratio=3:attack=30:release=500[md];[v][md]amix=inputs=2:duration=first:normalize=0,afade=t=out:st=${Math.max(0, n.total - 0.9).toFixed(2)}:d=0.9,alimiter=limit=0.84:level=false[o]`,
      '-map', '[o]', '-c:a', 'pcm_s16le', out], 180_000);
    return out;
  } catch (e) { console.error('score skipped:', e instanceof Error ? e.message : e); return n.wav; }
}

/** narrate(), remembering what this run already spoke (the gentle voice takes 15 to 45 minutes): same lines, same voice, same recording. */
export async function narrateOnce(lines: NarrationBeat[], dir: string, opts: Parameters<typeof narrate>[2]): Promise<Narration> {
  const keep = join(tmpdir(), 'feedloop-spoken'), key = createHash('sha1').update(JSON.stringify([lines, opts])).digest('hex').slice(0, 20), wav = join(keep, `${key}.wav`), meta = join(keep, `${key}.json`);
  if (existsSync(wav) && existsSync(meta)) {
    mkdirSync(dir, { recursive: true }); const to = join(dir, 'narration.wav'); copyFileSync(wav, to);
    return { ...(JSON.parse(readFileSync(meta, 'utf8')) as Narration), wav: to };
  }
  const n = await narrate(lines, dir, opts);
  try { mkdirSync(keep, { recursive: true }); copyFileSync(n.wav, wav); writeFileSync(meta, JSON.stringify(n)); } catch { /* only a shortcut */ }
  return n;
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
