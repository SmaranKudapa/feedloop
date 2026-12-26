/**
 * The reviewer's hands (owner, Dec 25 2026: "the reviewer should be able to fix the videos directly"). It used to only write
 * notes: another agent rewrote the whole plan from them and the video was rendered again blind. For stories the reviewer now works
 * like an animator: it draws the scenes as stills (no voice needed, a few seconds), looks at them, changes the staging of the
 * scenes that are wrong itself, draws those again and looks again. The full render, with its slow narration, comes after.
 *
 * It changes the PICTURES only. The spoken words were already checked by the script editor and a first-time listener,
 * so words, verses, speakers and the order of the scenes always stay. An edit is kept only if the engine's own measurements
 * don't get worse. What no staging can fix (a bug in how something is drawn) is reported for the Engine overseer.
 */
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { createCanvas } from '@napi-rs/canvas';
import { config } from '../config.js';
import type { Channel } from '../db.js';
import { familyFor, reviewFor } from '../families.js';
import { getFormat } from '../formats/index.js';
import { instructionsFor } from '../instructions.js';
import { askJSON } from '../llm.js';
import { StorySim, type Timed } from '../render/story/engine.js';
import { registerStoryFonts } from '../render/story/fonts.js';
import { setLibrary } from '../render/story/library.js';
import type { SimSpec } from '../render/types.js';
import { cleanCharacter, type CharDesign } from '../story/characters.js';
import { sanitizeStory, storySchema, storyVocabulary, type Beat, type Story } from '../story/script.js';
import type { Issue } from './reviewer.js';

const ROUNDS = 3, PER_BEAT = 3, PER_SHEET = 12;
interface Drawn { empty: number; sheets: string[]; fails: string[]; notes: string[]; score: number }

const castOf = (spec: SimSpec) => (((spec.custom as any)?.cast ?? []) as unknown[]).map(cleanCharacter).filter((c): c is CharDesign => !!c);

/** Drawn pictures live outside JavaScript's own memory, so Node doesn't notice gigabytes of them: hand them back before the narrator's model needs the room. */
let gc: (() => void) | null = null;
const freePictures = () => { try { if (!gc) { setFlagsFromString('--expose-gc'); gc = runInNewContext('gc') as () => void; } gc(); } catch { /* only saves memory */ } };

/** The plan drawn as labelled stills (all scenes, or only some), with what the engine measures. The timing is estimated: nothing is spoken yet. */
export function drawStory(spec: SimSpec, story: Story, only?: Set<number>): Drawn {
  try { return draw(spec, story, only); } finally { freePictures(); }
}
function draw(spec: SimSpec, story: Story, only?: Set<number>): Drawn {
  registerStoryFonts();
  setLibrary((spec.custom as any)?.assets ?? null);
  let t = 0.3;
  const timed: Timed[] = story.beats.map((b) => {
    const start = t, words = b.say.split(/\s+/).map((w) => { const a = t; t += 0.16 + Math.min(9, w.length) * 0.03 + (/[.!?]$/.test(w) ? 0.28 : /,$/.test(w) ? 0.12 : 0); return [w, a, a + (t - a) * 0.85] as [string, number, number]; });
    const dur = t - start; t += 0.35; return { start, dur, words };
  });
  const sim = new StorySim({ ...spec, durationSec: t }, story, timed, t, new Map(castOf(spec).map((c) => [c.key, c])));
  const qa = sim.qaSummary(), notes = sim.notes();
  let empty = 0;
  story.beats.forEach((b, i) => {
    const seen = sim.showing(i), gone = b.cast.filter((c) => !seen.includes(c.c)).map((c) => c.c);
    if (b.cast.length && !seen.length) empty++;
    if (gone.length) notes.push(`beat ${i + 1}: ${gone.join(' and ')} can't be seen at any moment`);
  });
  const shots = timed.flatMap((b, i) => (only && !only.has(i) ? [] : Array.from({ length: PER_BEAT }, (_, k) => ({ i, t: b.start + b.dur * [0.12, 0.55, 0.95][k] }))));
  const big = createCanvas(1080, 1920), c = big.getContext('2d'), sheets: string[] = [];
  for (let at = 0; at < shots.length; at += PER_SHEET) {
    const part = shots.slice(at, at + PER_SHEET), cols = Math.min(6, part.length), w = 330, h = 587, sheet = createCanvas(cols * (w + 6), Math.ceil(part.length / cols) * (h + 34)), s = sheet.getContext('2d');
    s.fillStyle = '#ffffff'; s.fillRect(0, 0, sheet.width, sheet.height);
    part.forEach((p, n) => {
      sim.t = p.t; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 1080, 1920); sim.draw(c);
      const x = (n % cols) * (w + 6), y = Math.floor(n / cols) * (h + 34);
      s.drawImage(big, x, y + 28, w, h); s.fillStyle = '#111111'; s.font = 'bold 20px sans-serif'; s.fillText(`Beat ${p.i + 1} (${p.t.toFixed(1)}s)`, x + 6, y + 21);
    });
    sheets.push(`data:image/png;base64,${sheet.toBuffer('image/png').toString('base64')}`);
  }
  return { empty, sheets, notes, fails: qa.filter((q) => q.min !== undefined && q.value < q.min).map((q) => `${q.label}: ${Math.round(q.value * 100)}% (needs ${Math.round(q.min! * 100)}%)`), score: qa.reduce((m, q) => m + Math.min(1, q.value / (q.min ?? 1)), 0) - qa.filter((q) => q.min !== undefined && q.value < q.min).length };
}

/** Puts the reviewer's version of some beats into the story. Words, language, speaker and scene order can't change; beats it didn't touch stay exactly as they were. */
export function applyEdits(story: Story, edits: { beat: number; plan: any }[], cast: CharDesign[]): { story: Story; changed: number[] } {
  const raw = { ...story, beats: story.beats.map((b) => ({ ...b })) as any[] }, touched = new Set<number>();
  for (const e of edits) {
    const i = Math.round(Number(e?.beat)) - 1, was = story.beats[i];
    if (!was || !e.plan || typeof e.plan !== 'object') continue;
    // the plan it returns is complete: an event, effect, prop or card it left out was taken out (merging kept drawing a removed blessing)
    raw.beats[i] = { ...was, event: undefined, fx: [], props: [], text: undefined, ...e.plan, say: was.say, lang: was.lang, speaker: was.speaker, ...(was.text?.kind === 'verse' ? { text: was.text } : {}) };
    touched.add(i);
  }
  const clean = sanitizeStory(raw, cast);
  if (clean.beats.length !== story.beats.length) return { story, changed: [] };
  const beats: Beat[] = story.beats.map((b, i) => (touched.has(i) ? { ...clean.beats[i], say: b.say, lang: b.lang, speaker: b.speaker } : b));
  // nobody who matters may vanish: a scene that had people still has some
  for (const i of touched) if (story.beats[i].cast.length && !beats[i].cast.length) { beats[i] = story.beats[i]; touched.delete(i); }
  return { story: { ...story, beats }, changed: [...touched].filter((i) => JSON.stringify(beats[i]) !== JSON.stringify(story.beats[i])).sort((a, b) => a - b) };
}

const schema = () => ({
  type: 'object', required: ['good', 'seen', 'edits', 'engine'],
  properties: {
    good: { type: 'boolean', description: 'true when every scene is right as drawn: nothing left to change' },
    seen: { type: 'string', description: 'What is wrong in the pictures, scene by scene, or what you like about them if nothing is. At most 80 words.' },
    edits: { type: 'array', maxItems: 8, description: 'the scenes you are changing (empty when good)', items: { type: 'object', required: ['beat', 'why', 'plan'], properties: { beat: { type: 'integer', description: 'the number printed above its pictures' }, why: { type: 'string', description: 'what was wrong and what you changed, one short sentence' }, plan: (storySchema() as any).properties.beats.items } } },
    engine: { type: 'array', maxItems: 4, description: 'mistakes in how the engine draws something, that no change to the plan can fix', items: { type: 'string' } },
  },
});

export interface FixResult { spec: SimSpec; fixed: string[]; engine: string[]; good: boolean }
/**
 * The reviewer looks at the drawn scenes and repairs them, at most three rounds. `problems` are things already known to be wrong
 * (from watching the finished video). Returns the same spec when there is nothing to do or the AI isn't available.
 */
export async function fixStory(channel: Channel, spec: SimSpec, title: string, postId: string | null, log: (m: string) => unknown, problems: Pick<Issue, 'problem' | 'severity'>[] = [], ask: typeof askJSON = askJSON): Promise<FixResult> {
  const cast = castOf(spec), fmt = getFormat(spec.template), fam = familyFor(fmt?.family, channel);
  let story = (spec.custom as any).story as Story, now = drawStory(spec, story), show: Set<number> | undefined;
  const fixed: string[] = [], engine: string[] = [], tried: string[] = [];
  let good = false;
  let undo = new Map<number, Beat>(); // the beats changed in the latest round, as they were before it
  // one look more than there are repairs: nothing the reviewer changed goes out without being looked at
  for (let round = 0; round <= ROUNDS; round++) {
    const last = round === ROUNDS;
    if (last && !undo.size) break;
    const r = reviewFor(fam, fmt?.tags, { ...spec, custom: { ...(spec.custom as any), story } } as SimSpec, { leaderboard: false });
    const out = await ask<{ good: boolean; seen: string; edits: { beat: number; why: string; plan: any }[]; engine: string[] }>(
      `${last ? 'LAST LOOK: no more changes after this one. Return under "edits" only the scenes that look WORSE than what your list of changes set out to fix; those go back to how they were.\n\n' : ''}You are the reviewer of "${channel.name}", and you can fix a video yourself. The pictures show ${show ? `the scenes you just changed (beats ${[...show].map((i) => i + 1).join(', ')}), drawn again` : 'every scene of the next video, three moments per scene, in order'}, exactly as the engine draws them. Nothing is spoken or rendered yet, so changing a scene is quick.\n\n${instructionsFor('reviewer', channel, { format: fmt })}\n\nBY DESIGN (never "fix" these): on screen the engine draws ${r.text}.${r.notRandom ? ` ${r.notRandom}` : ''}${r.extra ? ` ${r.extra}` : ''}\n\n${storyVocabulary()}\n\nCHARACTERS IN THIS VIDEO (you can't add others): ${cast.map((c) => `${c.key} (${c.name})`).join(', ')}\nOBJECTS MADE FOR IT: ${[...((spec.custom as any)?.assets?.items ?? []), ...((spec.custom as any)?.assets?.props ?? [])].map((x: any) => `${x.key} (${x.about ?? ''})`).join('; ') || 'none'}\n\nTITLE: ${title}\nTHE PLAN, one line per beat:\n${story.beats.map((b, i) => `${i + 1}. ${JSON.stringify(b)}`).join('\n')}\n\nMEASURED BY THE ENGINE: ${[...now.fails, ...now.notes].join('; ') || 'everyone is whole in the frame and nobody overlaps'}\n${problems.length ? `\nFOUND WHEN THE FINISHED VIDEO WAS WATCHED:\n${problems.map((p) => `- [${p.severity}] ${p.problem}`).join('\n')}\n` : ''}${tried.length ? `\nYOUR EARLIER CHANGES:\n${tried.map((x) => `- ${x}`).join('\n')}\n` : ''}\nLook at every picture closely, as a viewer would. For each scene ask: does it show what its words say, at the moment they say it? Is it clear who it is about, and are they big enough to read? Is anybody cut off, overlapping, facing the wrong way, standing somewhere impossible (in a fire, in the air, in water that isn't there)? Is every object recognisable and in the right hands? Does it make sense after the scene before it, with people on the same sides?\nFix each scene that is wrong by returning its COMPLETE new plan (every field you want to keep, copied, plus your changes; an event, fx, props or text you leave out is removed). Change only what is needed: a scene that works stays out of your answer. You can't change the words, only the picture. Copy act words exactly from "say". If something looks wrong because of how the engine draws it and no plan can avoid it, stage the scene around it if you can, and name it under "engine".`,
      schema(), `You are a careful animation director. You look at the actual pictures, fix what is wrong yourself, and leave alone what works.`, 12000,
      { channelId: channel.id, postId, agent: 'reviewer' }, { images: now.sheets, model: config.storyModel });
    for (const e of (Array.isArray(out?.engine) ? out.engine : []).map(String)) if (e && !engine.includes(e)) engine.push(e.slice(0, 240));
    const edits = Array.isArray(out?.edits) ? out.edits : [];
    if (out?.good || !edits.length) { good = !!out?.good && !now.fails.length; await log(`Looked at ${show ? 'the changed scenes' : 'every scene'}: ${String(out?.seen ?? 'nothing to change').slice(0, 300)}`); break; }
    if (last) {
      const back = edits.map((e) => Math.round(Number(e?.beat)) - 1).filter((i) => undo.has(i));
      if (back.length) { story = { ...story, beats: story.beats.map((b, i) => (back.includes(i) ? undo.get(i)! : b)) }; for (const i of back) { const k = fixed.map((x) => x.startsWith(`beat ${i + 1}:`)).lastIndexOf(true); if (k >= 0) fixed.splice(k, 1); } }
      await log(`Last look: ${back.length ? `put beat ${back.map((i) => i + 1).join(', ')} back to how it was before the last change` : 'kept the changes'}`);
      break;
    }
    undo = new Map();
    // scene by scene: a change that makes the measurements worse is dropped, the others stay
    const kept = new Set<number>();
    for (const e of edits) {
      const next = applyEdits(story, [e], cast); if (!next.changed.length) continue;
      let after: Drawn; try { after = drawStory(spec, next.story, new Set()); } catch (err) { tried.push(`beat ${e.beat}: the engine could not draw your version (${err instanceof Error ? err.message.slice(0, 80) : err})`); continue; }
      if (after.score < now.score - 0.005 || after.empty > now.empty) { tried.push(`beat ${e.beat}: NOT kept, it made the engine's checks worse (${[...after.fails, ...after.notes].slice(0, 3).join('; ')})`); continue; }
      const i = next.changed[0]; if (!undo.has(i)) undo.set(i, story.beats[i]);
      story = next.story; now = { ...after, sheets: now.sheets }; kept.add(next.changed[0]);
      const line = `beat ${e.beat}: ${String(e.why ?? '').slice(0, 200)}`; tried.push(line); fixed.push(line);
    }
    if (kept.size) await log(`Fixed ${[...kept].map((i) => i + 1).join(', ')}: ${fixed.slice(-kept.size).join(' ')}`);
    // look again at what changed (or, when nothing could be kept, at everything once more with the reasons)
    show = kept.size ? kept : undefined;
    now = drawStory(spec, story, show);
  }
  return { spec: fixed.length ? { ...spec, custom: { ...(spec.custom as any), story } } : spec, fixed, engine, good };
}
