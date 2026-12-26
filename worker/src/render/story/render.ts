import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanCharacter, type CharDesign } from '../../story/characters.js';
import { sanitizeStory, type Story } from '../../story/script.js';
import { setLibrary } from './library.js';
import { DEFAULT_FEMALE_VOICE, fitNarration, narrateOnce, polishNarration, underscore, type Tone } from '../../story/voice.js';
import { encode, frameStream, simulate, type RenderResult } from '../render.js';
import type { Sim } from '../sims.js';
import type { SimSpec } from '../types.js';
import { StorySim } from './engine.js';
import { registerStoryFonts } from './fonts.js';
import { drawSeriesThumb, type SeriesThumb } from './thumb.js';

/**
 * Renders a Guru Tales video: narrate the script (Kokoro TTS on the worker), time every beat to its narration,
 * play the beats with the story engine, then encode with Feedloop's usual encoder (music + voice).
 * spec.custom = { story: Story, cast: CharDesign[] (saved designs, so a re-render looks the same), voice?: {...} }
 */
export async function renderStory(spec: SimSpec, outDir: string, opts: { onProgress?: (pct: number) => void } = {}): Promise<RenderResult> {
  registerStoryFonts();
  const custom = (spec.custom ?? {}) as any;
  // the story library assets this story uses (saved designs: weapons, props, places, poses, acts...) are active for the render
  setLibrary(custom.assets ?? null);
  const cast = ((custom.cast ?? []) as unknown[]).map(cleanCharacter).filter((c): c is CharDesign => !!c);
  const story: Story = custom.story?.beats?.[0]?.scene ? custom.story : sanitizeStory(custom.story, cast);
  if (!story.beats.length) throw new Error('The story has no beats to narrate');
  const roster = new Map(cast.map((c) => [c.key, c]));
  const v = custom.voice ?? {};
  // a female character's own line (beat.speaker) is spoken in the channel's female voice; everything else by the narrator
  const female = (b: Story['beats'][number]) => !!b.speaker && roster.get(b.speaker)?.build === 'female';
  // how a character's own line is said, from the speaker's face in that beat (Indic-Mio voices read it as a tone tag)
  const TONE: Partial<Record<string, Tone>> = { smile: 'happy', sad: 'sad', angry: 'angry', fierce: 'angry', surprised: 'confused' };
  const tone = (b: Story['beats'][number]) => (b.speaker ? TONE[b.cast.find((c) => c.c === b.speaker)?.expr ?? ''] : undefined);
  const lines = story.beats.map((b) => ({ text: b.say, lang: b.lang, voice: female(b) ? (v.female ?? DEFAULT_FEMALE_VOICE) : undefined, tone: tone(b) }));
  // the same words in the same voice are spoken once per run: a scene fixed after watching the video doesn't cost another narration
  const spoken = await narrateOnce(lines, join(outDir, 'voice'), { voice: v.voice, verseVoice: v.verse, speed: v.speed, sounds: custom.sounds });
  // under 60 s (owner, Dec 22 2026): a long narration is sped up a little to fit
  const fitted = await fitNarration(spoken), narration = { ...(await polishNarration(fitted)), speedup: fitted.speedup };
  if (narration.speedup > 1) console.log(`narration ${spoken.total.toFixed(1)}s sped up ${narration.speedup.toFixed(2)}x to ${narration.total.toFixed(1)}s`);
  // the beat timeline, for the reviewer (it reads it next to the video)
  writeFileSync(join(outDir, 'voice', 'timeline.json'), JSON.stringify({ total: narration.total, beats: narration.beats.map((b, i) => ({ start: b.start, dur: b.dur, say: story.beats[i].say })) }));
  const s2: SimSpec = { ...spec, durationSec: narration.total };
  const env = voiceEnvelope(narration.wav, 30);
  const factory = (sp: SimSpec) => new StorySim(sp, story, narration.beats, narration.total, roster, env ?? undefined) as unknown as Sim;
  const pre = simulate(s2, factory);
  const res = await encode(s2, pre, frameStream(s2, pre.duration, factory), outDir, { voicePath: spec.brand?.music === false ? narration.wav : await underscore(narration), // lips follow the voice alone (env)
     voiceDelayMs: 0, voiceVolume: 1.0, quality: 'high', onProgress: opts.onProgress });
  // a series part's thumbnail says which part of which series it is (custom.series = { n, label, title })
  const series = custom.series as SeriesThumb | undefined;
  if (series?.n && series.label) {
    try { await drawSeriesThumb(res.thumbPath, res.thumbPath, series); } catch (e) { console.error('series thumbnail failed', e instanceof Error ? e.message : e); }
  }
  return res;
}

/** Loudness of the narration per video frame (0..~0.5), for lip sync. Reads 16-bit or float WAV. */
export function voiceEnvelope(path: string, fps: number): { fps: number; v: Float32Array } | null {
  try {
    const buf = readFileSync(path);
    let p = 12, rate = 24000, ch = 1, bits = 16, fmt = 1, data: Buffer | null = null;
    while (p + 8 <= buf.length) {
      const id = buf.toString('ascii', p, p + 4), size = buf.readUInt32LE(p + 4);
      if (id === 'fmt ') { fmt = buf.readUInt16LE(p + 8); ch = buf.readUInt16LE(p + 10); rate = buf.readUInt32LE(p + 12); bits = buf.readUInt16LE(p + 22); }
      if (id === 'data') { data = buf.subarray(p + 8, p + 8 + size); break; }
      p += 8 + size + (size % 2);
    }
    if (!data) return null;
    const bps = bits / 8, n = Math.floor(data.length / (bps * ch)), per = rate / fps;
    const v = new Float32Array(Math.ceil(n / per) + 1);
    for (let f = 0; f < v.length; f++) {
      let sum = 0, cnt = 0;
      for (let i = Math.floor(f * per); i < Math.min(n, Math.floor((f + 1) * per)); i += 4) {
        const o = i * bps * ch;
        const x = fmt === 3 ? data.readFloatLE(o) : bits === 16 ? data.readInt16LE(o) / 32768 : bits === 32 ? data.readInt32LE(o) / 2147483648 : 0;
        sum += x * x; cnt++;
      }
      v[f] = cnt ? Math.sqrt(sum / cnt) : 0;
    }
    // smooth a little so the jaw doesn't jitter
    for (let f = 1; f < v.length; f++) v[f] = v[f] * 0.65 + v[f - 1] * 0.35;
    return { fps, v };
  } catch { return null; }
}
