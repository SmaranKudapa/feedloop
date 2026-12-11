/**
 * The animation viewer on the dashboard's Characters page (owner, Dec 10 2026: "an easy way to see if there's an
 * issue with any animations"). dashboard/scripts/build-rig.mjs bundles this file into dashboard/public/rig-viewer.js
 * (global `FeedloopRig`), so the page draws every pose and act with exactly the code the videos use, and runs the
 * same pose check (posecheck.ts) on every frame. Keep this file and everything it imports free of Node modules.
 */
import { SEED_CHARACTERS, type CharDesign } from '../../story/characters.js';
import { ACTIONS, STANCES, actSpan, actorRig, type Action, type ActorPlan, type Stance } from './acting.js';
import { drawRig, itemsFor, type Rig } from './rig.js';
import { checkPose } from './posecheck.js';
import { ASSET_KINDS, LIB, cleanAsset, emptyLibrary, setLibrary, type AssetKind } from './library.js';
import './props.js'; // how held props are drawn

export { SEED_CHARACTERS };

/** Make a channel's story library active (its poses, acts, items and props), as the worker does before a video. */
export function useLibrary(rows: { kind: string; key: string; asset: unknown }[]) {
  const lib = emptyLibrary();
  const propKeys = rows.filter((r) => r.kind === 'props').map((r) => r.key);
  for (const r of rows) {
    if (!ASSET_KINDS.includes(r.kind as AssetKind)) continue;
    const a = cleanAsset(r.kind as AssetKind, { ...(r.asset as object), key: r.key }, propKeys);
    if (a) (lib[r.kind as AssetKind] as unknown[]).push(a);
  }
  setLibrary(lib);
}

export interface Anim { key: string; kind: 'pose' | 'act'; about: string; library: boolean }
/** Every pose (held stance) and act (timed animation) the engine knows right now, the story library's included. */
export function animations(): Anim[] {
  const acts = Object.entries(ACTIONS).map(([key, about]) => ({ key, kind: 'act' as const, about: LIB.acts.get(key)?.about ?? about, library: LIB.acts.has(key) }));
  const poses = STANCES.map((key) => ({ key, kind: 'pose' as const, about: LIB.poses.get(key)?.about ?? '', library: LIB.poses.has(key) }));
  return [...acts, ...poses];
}

export interface View { anim: string; kind: 'pose' | 'act'; facing: 1 | -1; walk?: boolean; carry?: boolean }
const HIT_AFTER = 0.6; // seconds of plain stance before an act's lead-in
/** When the act lands in the clip, and how long the clip is (it loops). A pose plays 4 s of idle (breathing, blinks). */
export function timing(v: View) {
  if (v.kind === 'pose') return { at: 0, length: 4 };
  const s = actSpan(v.anim) ?? { lead: 0.3, last: 0.5, end: 1 };
  const at = HIT_AFTER + s.lead;
  return { at, length: at + Math.min(s.end, Math.max(s.last, 0.4) + 1.2) + 0.8 };
}

function plan(d: CharDesign, v: View): ActorPlan {
  const it = itemsFor(d), { at, length } = timing(v);
  return {
    stance: (v.kind === 'pose' ? v.anim : 'stand') as Stance, expr: 'neutral', acts: v.kind === 'act' ? [{ act: v.anim as Action, at }] : [],
    glow: 0, faceX: v.facing * 1000, look: null, speaking: false, phase: 0,
    items: { right: !!v.carry || !!it.near, left: !!v.carry || !!it.far }, bothHold: !!v.carry,
    ...(v.walk ? { walk: { from: 0, to: v.facing * 400 * length, t0: 0, t1: length } } : {}),
  };
}

/** The rig at time t of the clip, holding what it holds in the videos, and what the pose check says about it. */
export function frame(d: CharDesign, v: View, t: number): { rig: Rig; problems: string[] } {
  const { rig } = actorRig(d, plan(d, v), t, 0, () => 0);
  if (v.carry) rig.hold = { both: { o: 'kalash', size: 0.5 } };
  else { const it = itemsFor(d), right = rig.yaw >= 0; rig.hold = { near: right ? it.near : it.far, far: right ? it.far : it.near, un: right ? it.un : it.uf, uf: right ? it.uf : it.un }; }
  return { rig, problems: checkPose(d, rig) };
}

/** Draws the character with its feet at (0, 0), 900 units tall (scale the context to fit). */
export function draw(ctx: CanvasRenderingContext2D, d: CharDesign, rig: Rig) { drawRig(ctx as never, d, rig); }

/** The pose check over the whole clip (every 1/15 s): the frames with a problem. */
export function scan(d: CharDesign, v: View): { t: number; problems: string[] }[] {
  const out: { t: number; problems: string[] }[] = [];
  const { length } = timing(v);
  for (let t = 0; t <= length + 1e-6; t += 1 / 15) { const { problems } = frame(d, v, t); if (problems.length) out.push({ t: Math.round(t * 100) / 100, problems }); }
  return out;
}
