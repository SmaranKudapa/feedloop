import type { CharDesign } from '../../story/characters.js';
import { geom } from './puppet.js';
import { armPoints, type Rig } from './rig.js';

/**
 * The pose check (owner, Dec 10 2026: "it all needs to be physically possible"; there is no reviewer to catch it).
 * Tests one rig against what a real body can do and what reads right on screen. Used by the pose sheet
 * (npm run story:poses) and by the story engine's QA (every rendered frame of every character).
 */
const norm = (x: number) => { while (x > Math.PI) x -= 2 * Math.PI; while (x < -Math.PI) x += 2 * Math.PI; return x; };
type P = { x: number; y: number };
const lerpP = (a: P, b: P, k: number): P => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });

export function checkPose(d: CharDesign, r: Rig): string[] {
  if ((r.lie ?? 0) > 0.3 || (r.pitch ?? 0) > 0.3) return []; // lying down or flying: the body is rotated, arms are free
  const g = geom(d.build ?? 'regular');
  const { F, near, far, farFront, both: held } = armPoints(d, r);
  const bad: string[] = [];
  const face = { x: F.headX, y: g.headY + F.drop + r.head.nod * 14, rx: g.faceW * 0.95, ry: g.faceH * 0.95 };
  const inFace = (p: P) => ((p.x - face.x) / face.rx) ** 2 + ((p.y - face.y) / face.ry) ** 2 < 1;
  const chinY = g.headY + g.faceH * 1.05 + F.drop;
  for (const [name, arm, a] of [['near', near, r.near], ['far', far, r.far]] as const) {
    // the shoulder angle in the same range as the body limits (acting.ts): -135 to 225 degrees, so a raised arm a little
    // past straight up reads as raised, not as twisted round
    let sh = a.a; while (sh > Math.PI * 1.25) sh -= 2 * Math.PI; while (sh < -Math.PI * 0.75) sh += 2 * Math.PI;
    const e = norm(a.e);
    // in this 3/4 view a forward bend shows as e > 0; the far arm reaching ACROSS the chest (its forearm drawn in front of
    // the body) shows as e < 0 even though the elbow bends forward in 3D. A bowstring draw folds the elbow fully.
    const across = name === 'far' && farFront;
    // arms placed by the body-point solver have a natural elbow by construction (and are foreshortened, so their 2D
    // angles say little); free arms must bend forward only
    if (!a.up && !a.anchored && (across ? e > 0.05 && arm.hx * F.f < arm.s.x * F.f - g.hand : e < -0.05)) bad.push(`${name} elbow bends backwards`);
    if (!a.up && !a.anchored && Math.abs(e) > 2.85) bad.push(`${name} elbow folded past what a body can do`);
    // a body-placed elbow stays on its own side of the chest and below the shoulder (face and chest reaches)
    if (a.anchored && !a.up) {
      const own = (name === 'near' ? -F.f : F.f);
      if (arm.e.x * own < -g.shW * 0.25) bad.push(`${name} elbow crossed to the other side of the body`); // the solver stops it at 0.15; blends may pass a little
      if (arm.e.y < arm.s.y - 10) bad.push(`${name} elbow raised above the shoulder`);
    }
    if (!a.up && (sh < -1.45 || sh > 3.5)) bad.push(`${name} shoulder twisted round`);
    // drawn over the face: the near arm always is; the far arm only when its forearm comes in front
    const shown = name === 'near' || farFront;
    if (!shown) continue;
    if (name === 'near') for (const k of [0.35, 0.6, 0.85, 1]) if (inFace(lerpP(arm.s, arm.e, k))) { bad.push(`${name} upper arm across the face`); break; }
    if (!a.up && arm.e.y < chinY - 10) for (const k of [0.15, 0.4, 0.65]) if (inFace(lerpP(arm.e, arm.wr, k))) { bad.push(`${name} forearm across the face from a raised elbow`); break; }
  }
  // the far forearm comes in front of the body only when the elbow is really bent toward the front
  // (a hand placed on the body, foreshortened, can look straight in 2D: it is in front because it reaches across)
  if (farFront && Math.abs(norm(r.far.e)) < 0.55 && !r.far.back && !r.far.anchored && !r.hold?.both) bad.push('far forearm in front of the body with a straight arm');
  // one thing held in both hands: both hands must be on it
  if (r.hold?.both) {
    const dn = Math.hypot(near.gx - held.x, near.gy - held.y), df = Math.hypot(far.gx - held.x, far.gy - held.y);
    if (Math.min(dn, df) > g.shW * 0.9) bad.push(`held object ${Math.round(Math.min(dn, df))} away from both hands`);
  }
  return bad;
}
