/**
 * The edit of a clip: what is laid over the cut to keep people watching. Pure functions, no AI and no files.
 * Times in an Edit are seconds in the RECORDING; timeline() turns them into seconds of the finished video, because
 * dead time is cut out ("skips") and the picture freezes for an instant on every hit.
 */
import { isFace, MOVES, PLACES, type Move, type Place } from './reactions.js';

export type Sfx = 'bell' | 'boom' | 'vine' | 'whoosh' | 'pop' | 'riser' | 'scratch' | 'crickets' | 'airhorn' | 'trombone' | 'none';
export const SFX: Sfx[] = ['bell', 'boom', 'vine', 'whoosh', 'pop', 'riser', 'scratch', 'crickets', 'airhorn', 'trombone', 'none'];
/** How a caption arrives: all at once; word by word; the setup first and the *starred* words a beat later; or small and flat. */
export type Say = 'pop' | 'build' | 'wait' | 'flat';
export const SAYS: Say[] = ['pop', 'build', 'wait', 'flat'];
export interface Caption { t: number; text: string; sound: Sfx; say?: Say; gap?: number } // *stars* around the words drawn in colour; gap = the beat of 'wait'
export interface Reaction { t: number; face: string; at: Place; move: Move; sec: number; sound: Sfx }
export interface Punch { t: number; x: number; y: number; zoom: number; gray: boolean; hold: number; sound: Sfx } // x, y = the spot in the whole recording
/** A stretch shown out of order: `teaser` before everything else, `replay` again in slow motion after the end. x, y = the spot a replay leans in on. */
export interface Extra { from: number; to: number; x?: number; y?: number }
export interface Edit {
  hits: number[];       // the instants that matter (a kill, a save, a fall): bell, zoom, flash, freeze
  counter: boolean;     // one empty slot per hit at the top, filled as they happen
  hitSound: Sfx;
  captions: Caption[];
  skips: { from: number; to: number }[];
  focus: { t: number; x: number }[]; // where the crop looks, moving smoothly between these
  reactions?: Reaction[]; // faces thrown on screen (clips/reactions.ts); 'full' cuts away to the face while the recording waits
  punches?: Punch[];     // the picture freezes and snaps in on one spot
  teaser?: Extra;       // "cold open": a flash of the payoff comes first, then the clip plays from its start
  replay?: Extra;       // "instant replay": after the end, the payoff once more at half speed
  hardEnd?: boolean;    // "perfectly cut": the video stops dead at its end, mid-scream, with nothing after it
}
export interface Cue { t: number; kind: Sfx; level: number; step: number }
export interface Timeline {
  frames: number[];     // recording time shown by every output frame
  duration: number;
  hits: number[]; captions: { from: number; to: number; text: string; say: Say; reveal: number }[]; cues: Cue[];
  reactions: (Reaction & { from: number; to: number })[]; punches: (Punch & { from: number; to: number })[];
  teaser?: { to: number }; replay?: { from: number; to: number; x: number; y: number };
  end?: { from: number; text: string };
}

export const FPS = 30, END_SEC = 2.4, MIN_OUT = 8;
const EXTRA_MIN = 0.6, EXTRA_MAX = 1.6, SLOW = 2; // a teaser or replay in seconds of recording; a replay shows every picture twice
const HOLD = 0.1, LAST_HOLD = 0.45, CAPTION_MAX = 2.8;
const num = (v: unknown, lo: number, hi: number, d: number) => { const x = Number(v); return v != null && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };
const r2 = (x: number) => Math.round(x * 100) / 100;

/** A teaser or replay made safe: a short stretch inside the cut. */
function cleanExtra(x: Partial<Extra> | undefined, start: number, end: number, earliest: number): Extra | undefined {
  const a = Number(x?.from), b = Number(x?.to);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) return undefined;
  const to = Math.min(end - 0.1, Math.max(a + EXTRA_MIN, Math.min(b, a + EXTRA_MAX))), from = Math.max(start, Math.min(a, to - EXTRA_MIN));
  return from < earliest || to - from < EXTRA_MIN - 0.05 ? undefined : { from: r2(from), to: r2(to), x: num(x?.x, 0, 1, 0.5), y: num(x?.y, 0, 1, 0.5) };
}

/** Claude's edit made safe: inside the cut, in order, never on top of each other, and no hit cut out. */
export function cleanEdit(e: Partial<Edit> | undefined, start: number, end: number, minOut = MIN_OUT): Edit {
  const inside = (t: unknown) => Number.isFinite(Number(t)) && Number(t) >= start - 0.05 && Number(t) <= end - 0.1;
  const hits: number[] = [];
  for (const t of (Array.isArray(e?.hits) ? e.hits : []).filter(inside).map(Number).sort((a, b) => a - b)) if (!hits.length || t - hits[hits.length - 1] > 0.5) hits.push(r2(Math.max(start, t)));
  hits.splice(8);
  const captions: Caption[] = [];
  for (const c of (Array.isArray(e?.captions) ? e.captions : []).filter((c) => c && inside(c.t) && String(c.text ?? '').trim()).sort((a, b) => a.t - b.t)) {
    if (captions.length && c.t - captions[captions.length - 1].t < 0.6) continue; // nobody can read it that fast
    const text = String(c.text).replace(/\s+/g, ' ').trim().slice(0, 48);
    // a beat needs something before it and something after it
    const say: Say = SAYS.includes(c.say as Say) && (c.say !== 'wait' || /^[^*]*[^*\s][^*]*\*[^*]+\*\W*$/.test(text)) ? c.say as Say : 'pop';
    captions.push({ t: r2(Math.max(start, Number(c.t))), text, sound: SFX.includes(c.sound) ? c.sound : 'none', ...(say !== 'pop' ? { say } : {}), ...(say === 'wait' ? { gap: r2(num(c.gap, 0.25, 1.4, 0.6)) } : {}) });
  }
  // a cut that stops dead is its own punchline: nothing may sit on its last second and a half
  const until = e?.hardEnd ? end - 1.5 : end - 0.3;
  const punches: Punch[] = [];
  for (const p of (Array.isArray(e?.punches) ? e.punches : []).filter((p) => p && inside(p.t) && p.t <= until).sort((a, b) => a.t - b.t)) {
    if (punches.length >= 4 || (punches.length && p.t - punches[punches.length - 1].t < 1)) continue;
    punches.push({ t: r2(Math.max(start, Number(p.t))), x: num(p.x, 0, 1, 0.5), y: num(p.y, 0, 1, 0.5), zoom: num(p.zoom, 1.2, 3.5, 1.8), gray: !!p.gray, hold: r2(num(p.hold, 0.2, 1.4, 0.6)), sound: SFX.includes(p.sound) ? p.sound : 'none' });
  }
  const reactions: Reaction[] = [];
  for (const r of (Array.isArray(e?.reactions) ? e.reactions : []).filter((r) => r && inside(r.t) && r.t <= until && isFace(r.face)).sort((a, b) => a.t - b.t)) {
    if (reactions.length >= 6 || (reactions.length && r.t - reactions[reactions.length - 1].t < 0.5)) continue;
    const at: Place = PLACES.includes(r.at) ? r.at : 'center';
    reactions.push({ t: r2(Math.max(start, Number(r.t))), face: r.face, at, move: MOVES.includes(r.move) ? r.move : 'slam', sec: r2(num(r.sec, 0.4, at === 'full' ? 1.3 : 2.5, 1)), sound: SFX.includes(r.sound) ? r.sound : 'none' });
  }
  const skips: Edit['skips'] = [];
  let out = end - start;
  for (const s of (Array.isArray(e?.skips) ? e.skips : []).map((s) => ({ from: num(s?.from, start, end, start), to: num(s?.to, start, end, start) })).sort((a, b) => a.from - b.from)) {
    const from = Math.max(s.from, skips.at(-1)?.to ?? start), len = s.to - from;
    if (len < 0.4 || [...hits, ...punches.map((p) => p.t), ...reactions.map((r) => r.t)].some((h) => h > from - 0.35 && h < s.to + 0.5) || out - len < minOut) continue;
    skips.push({ from: r2(from), to: r2(s.to) }); out -= len;
  }
  const focus = (Array.isArray(e?.focus) ? e.focus : []).filter((f) => f && inside(f.t)).map((f) => ({ t: r2(Number(f.t)), x: num(f.x, 0, 1, 0.5) })).sort((a, b) => a.t - b.t).slice(0, 12);
  // a flash of something that comes anyway within two seconds is no reason to stay
  const teaser = e?.hardEnd ? undefined : cleanExtra(e?.teaser, start, end, start + 2), replay = e?.hardEnd ? undefined : cleanExtra(e?.replay, start, end, start);
  return { hits, counter: !!e?.counter && hits.length > 1, hitSound: SFX.includes(e?.hitSound as Sfx) ? e!.hitSound as Sfx : 'none', captions, skips, focus, ...(reactions.length ? { reactions } : {}), ...(punches.length ? { punches } : {}), ...(teaser ? { teaser } : {}), ...(replay ? { replay } : {}), ...(e?.hardEnd ? { hardEnd: true } : {}) };
}

export function timeline(start: number, end: number, edit: Edit, endLine?: string): Timeline {
  const frames: number[] = [], map: { src: number; out: number }[] = [], hits: number[] = [];
  const punches = edit.punches ?? [], reactions = edit.reactions ?? [];
  // everything that stops the recording for a moment, in order; a freeze zoom on a hit takes over the hit's own freeze
  const holds = [
    ...edit.hits.map((t, i) => ({ t, hit: true, n: punches.some((p) => Math.abs(p.t - t) < 0.3) ? 0 : Math.round((i === edit.hits.length - 1 && !edit.hardEnd ? LAST_HOLD : HOLD) * FPS), done: () => {} })),
    ...punches.map((p) => ({ t: p.t, hit: false, n: Math.round(p.hold * FPS), done: (from: number, to: number) => { shownPunches.push({ ...p, from, to }); } })),
    ...reactions.filter((r) => r.at === 'full').map((r) => ({ t: r.t + 1e-4, hit: false, n: Math.round(r.sec * FPS), done: (from: number, to: number) => { cutaways.set(r, { from, to }); } })),
  ].sort((a, b) => a.t - b.t);
  const shownPunches: Timeline['punches'] = [], cutaways = new Map<Reaction, { from: number; to: number }>();
  const play = (from: number, to: number, times = 1) => { for (let i = 0; from + i / FPS < to - 1e-6; i++) for (let k = 0; k < times; k++) frames.push(from + i / FPS); };
  if (edit.teaser) play(edit.teaser.from, edit.teaser.to);
  const opened = frames.length / FPS;
  for (let i = 0; start + i / FPS < end - 1e-6; i++) {
    const t = start + i / FPS;
    if (edit.skips.some((s) => t >= s.from && t < s.to)) continue;
    map.push({ src: t, out: frames.length / FPS });
    frames.push(t);
    while (holds.length && t >= holds[0].t - 1e-6) { const h = holds.shift()!, from = (frames.length - 1) / FPS; if (h.hit) hits.push(from); for (let k = h.n; k > 0; k--) frames.push(t); h.done(from, frames.length / FPS); }
  }
  let replay: Timeline['replay'];
  if (edit.replay) {
    const from = frames.length / FPS;
    play(edit.replay.from, edit.replay.to, SLOW);
    replay = { from, to: frames.length / FPS, x: edit.replay.x ?? 0.5, y: edit.replay.y ?? 0.5 };
    if (endLine) play(edit.replay.to, Math.min(end, edit.replay.to + END_SEC)); // the closing line comes after the replay, not over it
    while (frames.length / FPS < replay.to + (endLine ? END_SEC : 0.3)) frames.push(frames[frames.length - 1]);
  }
  const at = (t: number) => (map.find((m) => m.src >= t - 1e-6) ?? map[map.length - 1]).out;
  // a closing line never covers the last hit, freeze zoom or teased instant: when the recording ends too soon after it, the last picture holds
  const seen = Math.max((hits.at(-1) ?? 0) + 1.7, (shownPunches.at(-1)?.to ?? 0) + 0.7, edit.teaser ? at(edit.teaser.to) + 0.9 : 0);
  if (endLine) while (frames.length / FPS < seen + END_SEC) frames.push(frames[frames.length - 1]);
  const duration = frames.length / FPS;
  const endFrom = endLine ? duration - END_SEC : duration;
  // the opening line is there from the very first picture, also when a teaser comes before the cut
  const caps = edit.captions.map((c, i) => ({ from: opened && !i && c.t < start + 0.5 ? 0 : at(c.t), text: c.text, sound: c.sound, say: c.say ?? 'pop' as Say, gap: c.say === 'wait' ? c.gap ?? 0.6 : 0 })).filter((c) => c.from < endFrom - 0.4);
  const captions = caps.map((c, i) => {
    // the setup is gone when the picture snaps in, so nothing covers the joke
    const snap = shownPunches.find((p) => p.from > c.from + c.gap + 0.5)?.from ?? Infinity;
    const to = Math.min(caps[i + 1]?.from ?? Infinity, c.from + CAPTION_MAX + c.gap, endFrom, snap);
    return { from: c.from, to, text: c.text, say: c.say, reveal: c.from + Math.min(c.gap, Math.max(0, to - c.from - 0.6)) }; // the punchline stays readable
  });
  const shown = reactions.map((r) => { const from = cutaways.get(r)?.from ?? at(r.t); return { ...r, from, to: cutaways.get(r)?.to ?? Math.min(from + r.sec, endFrom) }; }).filter((r) => r.to - r.from > 0.2);
  const busy = [...hits, ...shownPunches.filter((p) => p.sound !== 'none').map((p) => p.from), ...shown.filter((r) => r.sound !== 'none').map((r) => r.from)];
  const cues: Cue[] = [
    ...hits.map((t, i) => ({ t, kind: edit.hitSound, level: 1, step: i })),
    ...(edit.hitSound !== 'none' && hits.length ? [{ t: hits[hits.length - 1], kind: 'boom' as Sfx, level: 1, step: 0 }] : []),
    // a caption that lands together with a hit leaves the sound to the hit
    ...caps.map((c, i) => ({ t: captions[i].reveal, kind: c.sound, level: c.sound === 'vine' ? 1 : 0.6, step: 0 })).filter((c) => busy.every((h) => Math.abs(h - c.t) > 0.25)),
    ...shownPunches.map((p) => ({ t: p.from, kind: p.sound, level: 1, step: 0 })),
    ...shown.map((r) => ({ t: r.from, kind: r.sound, level: r.sound === 'vine' ? 1 : 0.8, step: 0 })),
    ...(opened ? [{ t: opened, kind: 'whoosh' as Sfx, level: 0.8, step: 0 }] : []),
    ...(replay ? [{ t: replay.from, kind: 'whoosh' as Sfx, level: 0.8, step: 0 }] : []),
    ...(endLine && edit.hitSound !== 'none' ? [{ t: endFrom, kind: 'whoosh' as Sfx, level: 0.7, step: 0 }] : []),
  ].filter((c) => c.kind !== 'none').sort((a, b) => a.t - b.t).filter((c, i, all) => !all.slice(0, i).some((d) => d.kind === c.kind && c.kind !== 'bell' && c.t - d.t < 0.3)); // never the same sound twice at once
  return { frames, duration, hits, captions, cues, reactions: shown, punches: shownPunches, ...(opened ? { teaser: { to: opened } } : {}), ...(replay ? { replay } : {}), end: endLine ? { from: endFrom, text: endLine } : undefined };
}
