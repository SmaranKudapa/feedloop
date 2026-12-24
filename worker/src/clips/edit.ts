/**
 * The edit of a clip: what is laid over the cut to keep people watching. Pure functions, no AI and no files.
 * Times in an Edit are seconds in the RECORDING; timeline() turns them into seconds of the finished video, because
 * dead time is cut out ("skips") and the picture freezes for an instant on every hit.
 */
export type Sfx = 'bell' | 'boom' | 'whoosh' | 'pop' | 'riser' | 'none';
export const SFX: Sfx[] = ['bell', 'boom', 'whoosh', 'pop', 'riser', 'none'];
export interface Caption { t: number; text: string; sound: Sfx } // *stars* around the words drawn in colour
export interface Edit {
  hits: number[];       // the instants that matter (a kill, a save, a fall): bell, zoom, flash, freeze
  counter: boolean;     // one empty slot per hit at the top, filled as they happen
  hitSound: Sfx;
  captions: Caption[];
  skips: { from: number; to: number }[];
  focus: { t: number; x: number }[]; // where the crop looks, moving smoothly between these
  hardEnd?: boolean;    // "perfectly cut": the video stops dead at its end, mid-scream, with nothing after it
}
export interface Cue { t: number; kind: Sfx; level: number; step: number }
export interface Timeline {
  frames: number[];     // recording time shown by every output frame
  duration: number;
  hits: number[]; captions: { from: number; to: number; text: string }[]; cues: Cue[];
  end?: { from: number; text: string };
}

export const FPS = 30, END_SEC = 2.4, MIN_OUT = 8;
const HOLD = 0.1, LAST_HOLD = 0.45, CAPTION_MAX = 2.8;
const num = (v: unknown, lo: number, hi: number, d: number) => { const x = Number(v); return v != null && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };
const r2 = (x: number) => Math.round(x * 100) / 100;

/** Claude's edit made safe: inside the cut, in order, never on top of each other, and no hit cut out. */
export function cleanEdit(e: Partial<Edit> | undefined, start: number, end: number, minOut = MIN_OUT): Edit {
  const inside = (t: unknown) => Number.isFinite(Number(t)) && Number(t) >= start - 0.05 && Number(t) <= end - 0.1;
  const hits: number[] = [];
  for (const t of (Array.isArray(e?.hits) ? e.hits : []).filter(inside).map(Number).sort((a, b) => a - b)) if (!hits.length || t - hits[hits.length - 1] > 0.5) hits.push(r2(Math.max(start, t)));
  hits.splice(8);
  const captions: Caption[] = [];
  for (const c of (Array.isArray(e?.captions) ? e.captions : []).filter((c) => c && inside(c.t) && String(c.text ?? '').trim()).sort((a, b) => a.t - b.t)) {
    if (captions.length && c.t - captions[captions.length - 1].t < 0.6) continue; // nobody can read it that fast
    captions.push({ t: r2(Math.max(start, Number(c.t))), text: String(c.text).replace(/\s+/g, ' ').trim().slice(0, 48), sound: SFX.includes(c.sound) ? c.sound : 'none' });
  }
  const skips: Edit['skips'] = [];
  let out = end - start;
  for (const s of (Array.isArray(e?.skips) ? e.skips : []).map((s) => ({ from: num(s?.from, start, end, start), to: num(s?.to, start, end, start) })).sort((a, b) => a.from - b.from)) {
    const from = Math.max(s.from, skips.at(-1)?.to ?? start), len = s.to - from;
    if (len < 0.4 || hits.some((h) => h > from - 0.35 && h < s.to + 0.5) || out - len < minOut) continue;
    skips.push({ from: r2(from), to: r2(s.to) }); out -= len;
  }
  const focus = (Array.isArray(e?.focus) ? e.focus : []).filter((f) => f && inside(f.t)).map((f) => ({ t: r2(Number(f.t)), x: num(f.x, 0, 1, 0.5) })).sort((a, b) => a.t - b.t).slice(0, 12);
  return { hits, counter: !!e?.counter && hits.length > 1, hitSound: SFX.includes(e?.hitSound as Sfx) ? e!.hitSound as Sfx : 'none', captions, skips, focus, ...(e?.hardEnd ? { hardEnd: true } : {}) };
}

export function timeline(start: number, end: number, edit: Edit, endLine?: string): Timeline {
  const frames: number[] = [], map: { src: number; out: number }[] = [], hits: number[] = [];
  const holds = edit.hits.map((t, i) => ({ t, n: Math.round((i === edit.hits.length - 1 && !edit.hardEnd ? LAST_HOLD : HOLD) * FPS) }));
  for (let i = 0; start + i / FPS < end - 1e-6; i++) {
    const t = start + i / FPS;
    if (edit.skips.some((s) => t >= s.from && t < s.to)) continue;
    map.push({ src: t, out: frames.length / FPS });
    frames.push(t);
    while (holds.length && t >= holds[0].t - 1e-6) { hits.push((frames.length - 1) / FPS); for (let k = holds.shift()!.n; k > 0; k--) frames.push(t); }
  }
  // a closing line never covers the last hit: when the recording ends too soon after it, the last picture holds
  if (endLine) while (frames.length / FPS < (hits.at(-1) ?? 0) + 1.7 + END_SEC) frames.push(frames[frames.length - 1]);
  const duration = frames.length / FPS;
  const at = (t: number) => (map.find((m) => m.src >= t - 1e-6) ?? map[map.length - 1]).out;
  const endFrom = endLine ? duration - END_SEC : duration;
  const caps = edit.captions.map((c) => ({ from: at(c.t), text: c.text, sound: c.sound })).filter((c) => c.from < endFrom - 0.4);
  const captions = caps.map((c, i) => ({ from: c.from, to: Math.min(caps[i + 1]?.from ?? Infinity, c.from + CAPTION_MAX, endFrom), text: c.text }));
  const cues: Cue[] = [
    ...hits.map((t, i) => ({ t, kind: edit.hitSound, level: 1, step: i })),
    ...(edit.hitSound !== 'none' && hits.length ? [{ t: hits[hits.length - 1], kind: 'boom' as Sfx, level: 1, step: 0 }] : []),
    // a caption that lands together with a hit leaves the sound to the hit
    ...caps.filter((c) => hits.every((h) => Math.abs(h - c.from) > 0.25)).map((c) => ({ t: c.sound === 'riser' ? c.from : c.from, kind: c.sound, level: 0.6, step: 0 })),
    ...(endLine && edit.hitSound !== 'none' ? [{ t: endFrom, kind: 'whoosh' as Sfx, level: 0.7, step: 0 }] : []),
  ].filter((c) => c.kind !== 'none').sort((a, b) => a.t - b.t);
  return { frames, duration, hits, captions, cues, end: endLine ? { from: endFrom, text: endLine } : undefined };
}
