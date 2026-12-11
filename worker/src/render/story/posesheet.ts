// npm run story:poses [outDir] -> contact sheets of every stance and action on a few characters (both facings),
// at the moment each action lands, plus the pose check (render/story/posecheck.ts) for each one.
// The quick way to see what the rig does without rendering a video.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCanvas } from '@napi-rs/canvas';
import { SEED_CHARACTERS, type CharDesign } from '../../story/characters.js';
import { ACTIONS, STANCES, actorRig, type Action, type ActorPlan, type Stance } from './acting.js';
import { drawRig, itemsFor, type Rig } from './rig.js';
import { registerStoryFonts } from './fonts.js';
import { checkPose } from './posecheck.js';
import './props.js'; // registers how held props are drawn

const out = process.argv[2] || 'out/poses';
mkdirSync(out, { recursive: true });
registerStoryFonts();
const who = (process.env.POSE_CAST || 'rama,lakshmana,shabari,hanuman').split(',');
const cast = who.map((k) => SEED_CHARACTERS.find((c) => c.key === k)).filter((c): c is CharDesign => !!c);
const CW = 300, CH = 420, S = 0.4;

let cur: CharDesign | null = null; // the character being drawn: its own items are in its hands, as in a video
function plan(stance: Stance, act?: Action, faceX = 1000, both = false): ActorPlan {
  const it = cur ? itemsFor(cur) : {};
  return { stance, expr: 'neutral', acts: act ? [{ act, at: 1.0 }] : [], glow: 0, faceX, look: null, speaking: false, phase: 0, items: { right: both || !!it.near, left: both || !!it.far }, bothHold: both };
}

type Cell = { label: string; rig: Rig; d: CharDesign };
function sheet(name: string, rows: { label: string; make: (d: CharDesign, face: number) => Rig }[]) {
  const cols = cast.length * 2;
  const c = createCanvas(cols * CW + 180, rows.length * CH);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2a2420'; ctx.fillRect(0, 0, c.width, c.height);
  const problems: string[] = [];
  rows.forEach((row, ri) => {
    ctx.fillStyle = '#f2e6c8'; ctx.font = '22px sans-serif'; ctx.fillText(row.label, 8, ri * CH + 30);
    cast.forEach((d, ci) => [1000, -1000].forEach((face, fi) => {
      cur = d;
      const rig = row.make(d, face);
      if (!rig.hold) { const it = itemsFor(d), right = rig.yaw >= 0; rig.hold = { near: right ? it.near : it.far, far: right ? it.far : it.near, un: right ? it.un : it.uf, uf: right ? it.uf : it.un }; } // as the engine does
      const x = 180 + (ci * 2 + fi) * CW + CW / 2, y = ri * CH + CH - 20;
      ctx.save(); ctx.translate(x, y); ctx.scale(S, S);
      drawRig(ctx, d, rig);
      ctx.restore();
      const bad = checkPose(d, rig);
      if (bad.length) {
        problems.push(`${row.label} / ${d.key} facing ${face > 0 ? 'right' : 'left'}: ${bad.join('; ')}`);
        ctx.strokeStyle = '#ff3030'; ctx.lineWidth = 4; ctx.strokeRect(x - CW / 2 + 4, ri * CH + 4, CW - 8, CH - 8);
      }
    }));
  });
  writeFileSync(join(out, `${name}.png`), c.toBuffer('image/png'));
  return problems;
}

const t = Number(process.env.POSE_T || 1.05); // just after each act lands (acts hit at t = 1.0)
const at = (a: Action) => (process.env.POSE_ALL_T ? Number(process.env.POSE_ALL_T) : t);
const acts = Object.keys(ACTIONS) as Action[];
const probs = [
  ...sheet('stances', STANCES.map((s) => ({ label: s, make: (d, f) => actorRig(d, plan(s, undefined, f), 1, 0, () => 0).rig }))),
  ...sheet('actions-1', acts.slice(0, Math.ceil(acts.length / 2)).map((a) => ({ label: a, make: (d, f) => actorRig(d, plan('stand', a, f), at(a), 0, () => 0).rig }))),
  ...sheet('actions-2', acts.slice(Math.ceil(acts.length / 2)).map((a) => ({ label: a, make: (d, f) => actorRig(d, plan('stand', a, f), at(a), 0, () => 0).rig }))),
  // the in-betweens on the way into an act: half way through the blend
  ...sheet('blends', ['eat', 'gasp', 'cry', 'hand_on_heart', 'think', 'namaste', 'offer', 'kneel_down', 'bless', 'point'].map((a) => ({ label: `${a} (mid)`, make: (d, f) => actorRig(d, plan('stand', a as Action, f), 0.9, 0, () => 0).rig }))),
  // carrying one thing in both hands, standing, walking, and with an act that needs one hand
  ...sheet('carry', [
    { label: 'carry still', make: (d, f) => { const r = actorRig(d, plan('stand', undefined, f, true), 1, 0, () => 0).rig; r.hold = { both: { o: 'kalash', size: 0.5 } }; return r; } },
    { label: 'carry walk', make: (d, f) => { const p = { ...plan('stand', undefined, f, true), walk: { from: 0, to: 600 * Math.sign(f), t0: 0, t1: 3 } }; const r = actorRig(d, p, 1.2, 0, () => 0).rig; r.hold = { both: { o: 'kalash', size: 0.5 } }; return r; } },
    { label: 'carry + eat', make: (d, f) => { const r = actorRig(d, plan('stand', 'eat', f, true), 0.95, 0, () => 0).rig; r.hold = { both: { o: 'kalash', size: 0.5 } }; return r; } },
    { label: 'carry + offer', make: (d, f) => { const r = actorRig(d, plan('stand', 'offer', f, true), 1.05, 0, () => 0).rig; r.hold = { both: { o: 'kalash', size: 0.5 } }; return r; } },
  ]),
];
writeFileSync(join(out, 'problems.txt'), probs.join('\n') + '\n');
console.log(`${probs.length} pose problems -> ${out}/problems.txt`);
for (const p of probs.slice(0, 60)) console.log('  ' + p);
