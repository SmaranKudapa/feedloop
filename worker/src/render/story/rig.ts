import { Path2D, type SKRSContext2D } from '@napi-rs/canvas';
import { LIB, drawBaby, isBaby } from './library.js';
import { ITEMS } from '../../story/characters.js';
import type { CharDesign, Item } from '../../story/characters.js';
import { mix, rgba, shade } from './color.js';
import { INK, ink, inked, noInk } from './ink.js';
import { itemFlags, drawItem, glowCircle, goldFill } from './items.js';
import { libItemBox } from './library.js';
import {
  backHair, belt, birdHead, crownOf, elephantHead, geom, hairCap, halo, limb, lionHead, lower, necklace, quiver, snake, tail, wings, type Expr, type G,
} from './puppet.js';

/**
 * The Guru Tales character rig (v2, owner Dec 8: "make rigs so the characters can be easily animated").
 * A character is a jointed puppet drawn from its saved design:
 *  - yaw turns the body from a front view (0) to a three-quarter view either way (±1): the far shoulder and
 *    eye foreshorten, the face features and nose slide toward the facing side, the far arm goes behind the body;
 *  - arms are forward-kinematics chains (shoulder angle, elbow bend, wrist) with hands that have five fingers
 *    in 11 shapes; legs are two-bone limbs placed by foot positions (walk cycles, kneeling, jumping);
 *  - the face has eyes that look at a target, eyebrows, blinks with in-between frames, lip-sync mouth shapes;
 *  - everything solid gets a thick ink outline (the reference channel pata_katha's look).
 * Origin = the point between the feet on the ground; y up is negative; a regular adult is ~900 units tall.
 */
type Ctx = SKRSContext2D;
const TAU = Math.PI * 2;
const GOLD = '#e8b84a';

export type Hand = 'relaxed' | 'open' | 'fist' | 'point' | 'grip' | 'palm' | 'flat' | 'count1' | 'count2' | 'count3' | 'mudra' | 'pray';
/** Body points a hand can reach for (solved with IK so hands really meet the body: namaste, hips, heart, chin...). */
export type Anchor = 'sternum' | 'heart' | 'chin' | 'mouth' | 'face' | 'brow' | 'hip' | 'belly' | 'shoulder_opp' | 'elbow_opp' | 'front_low' | 'front_mid' | 'draw';
export interface ArmRig { a: number; e: number; w?: number; hand: Hand; to?: Anchor; dx?: number; dy?: number; /** this far-side hand really is behind the body (hands behind the back) */ back?: boolean; /** IK elbow high and back (drawing a bowstring) */ up?: boolean; /** set by IK: the hand rests on the body / in front of it */ body?: boolean; /** depth foreshortening of the whole arm (an arm reaching toward the camera looks shorter) */ fs?: number; /** foreshortening of the upper arm / the forearm alone (set by the body-point solver) */ fu?: number; ff?: number; /** placed by the body-point solver (a natural elbow), not by free joint angles */ anchored?: boolean }
export interface Rig {
  t: number;
  yaw: number; // -1..1: − faces screen-left, + faces screen-right
  lean: number; // whole-body tilt (rad, + = toward the facing side)
  bob: number; // vertical lift of the whole body (walk bob, jump, hover), world units (+ = up)
  crouch: number; // 0..1 knee bend
  seat: 'stand' | 'sit' | 'kneel';
  chest: number; // upper-body bend (rad, + = forward)
  head: { tilt: number; nod: number; turn: number };
  near: ArmRig; far: ArmRig; // near = camera side arm (in front of the body), far = behind
  upper?: [ArmRig, ArmRig]; // four-armed: the raised pair (near, far)
  feet: { near: [number, number]; far: [number, number] }; // [forward offset, lift] per foot
  expr: Expr; brow: number; look: [number, number]; mouth: number; blink: number; tear: number;
  glow: number;
  lie?: number; // 0..1 lying down (the engine rotates the body to the ground)
  pitch?: number; // 0..1 body tipped forward to horizontal (flying)
  noShadow?: boolean; // the story engine draws the shadow itself (on the ground, away from the sun)
  hipX?: number; // the hips shifted over one foot (weight), feet staying put
  trail?: number; // what trails behind the body: + = blown to screen right (scarf ends, long hair)
  hold?: { near?: Item; far?: Item; un?: Item; uf?: Item; both?: { o: string; size?: number; twins?: boolean } }; // items or props in each hand, or one object in both hands
  nock?: number; // 0..1 an arrow is drawn on the bow (string pulled back to the other hand)
  arrows?: boolean[]; // arrows lodged in the chest: true = it came from the side they face, false = from behind
  itemRot?: { near?: number; far?: number }; // extra turn of what each hand holds (radians, + toward the facing side)
  /** a head cut off and growing back (many-headed demons): cut 0..1 = the severed head flying off, regrow 0..1 = the new head growing */
  sever?: { cut: number; regrow: number };
}

export const restRig = (t = 0): Rig => ({
  t, yaw: 0.55, lean: 0, bob: 0, crouch: 0, seat: 'stand', chest: 0, head: { tilt: 0, nod: 0, turn: 0 },
  near: { a: 0.12, e: 0.22, hand: 'relaxed' }, far: { a: 0.1, e: 0.25, hand: 'relaxed' },
  upper: [{ a: -2.25, e: -0.45, hand: 'grip' }, { a: 2.3, e: 0.4, hand: 'grip' }], // two hands on each side: the near raised pair goes up and back, the far one up and forward
  feet: { near: [0, 0], far: [0, 0] }, expr: 'neutral', brow: 0, look: [0.4, 0], mouth: 0, blink: 0, tear: 0, glow: 0,
});

/** Which hand holds each of the design's items: bows, shields and offerings forward in the far hand, weapons in the near hand. */
const FAR_ITEMS: Item[] = ['bow', 'shield', 'lotus', 'book', 'conch', 'kamandalu', 'diya', 'veena'];
export function itemsFor(d: CharDesign): NonNullable<Rig['hold']> {
  const list = [d.hold?.r, d.hold?.l].filter((x): x is Item => !!x && x !== 'none');
  let near: Item | undefined, far: Item | undefined;
  for (const it of list) { if ((FAR_ITEMS.includes(it) || LIB.items.get(it)?.hand === 'left') ? !far : near) far = far ?? it; else near = near ?? it; }
  for (const it of list) if (it !== near && it !== far) { if (!near) near = it; else if (!far) far = it; }
  return { near, far, un: d.hold?.ur, uf: d.hold?.ul };
}

// ---------------------------------------------------------------- hands
const CURL: Record<Hand, [number[], number, number]> = { // finger curls (index..pinky), thumb curl, spread
  relaxed: [[0.35, 0.42, 0.48, 0.55], 0.35, 0.9], open: [[0, 0, 0, 0], 0, 1.35], fist: [[1, 1, 1, 1], 0.85, 0.8], point: [[0, 1, 1, 1], 0.85, 0.9],
  grip: [[0.82, 0.85, 0.88, 0.9], 0.7, 0.85], palm: [[0, 0, 0, 0], 0.1, 0.95], flat: [[0, 0, 0, 0], 0.05, 0.45], count1: [[0, 1, 1, 1], 0.9, 0.95],
  count2: [[0, 0, 1, 1], 0.9, 1.1], count3: [[0, 0, 0, 1], 0.9, 1.1], mudra: [[0.95, 0, 0, 0], 0.65, 1.0], pray: [[0, 0, 0, 0], 0.15, 0.2],
};
/** A hand at (x, y) pointing along `ang` (screen radians), s = hand size; side picks the thumb side. */
export function drawHand(ctx: Ctx, x: number, y: number, ang: number, s: number, shape: Hand, side: 1 | -1, skin: string) {
  const [curls, tc, spread] = CURL[shape];
  if (shape === 'pray') {
    // namaste: both palms pressed together, fingers pointing up, seen from the side as one slim leaf-shaped hand
    ctx.save(); ctx.translate(x, y); ctx.rotate(-side * 0.12);
    const fill = shade(skin, 0.02), lw = Math.max(1.6, s * 0.09), w = s * 0.34, h = s * 1.55;
    ctx.fillStyle = fill; ctx.strokeStyle = INK; ctx.lineWidth = lw * 1.2;
    ctx.beginPath(); ctx.moveTo(-w, s * 0.15); ctx.bezierCurveTo(-w * 1.05, -h * 0.45, -w * 0.5, -h * 0.85, 0, -h); ctx.bezierCurveTo(w * 0.5, -h * 0.85, w * 1.05, -h * 0.45, w, s * 0.15);
    ctx.quadraticCurveTo(0, s * 0.35, -w, s * 0.15); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.lineWidth = lw * 0.8; ctx.strokeStyle = rgba(INK, 0.7); // the seam between the palms and the thumbs
    ctx.beginPath(); ctx.moveTo(0, -h * 0.95); ctx.lineTo(side * w * 0.12, s * 0.1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(side * w * 0.95, -h * 0.05); ctx.quadraticCurveTo(side * w * 1.25, -h * 0.3, side * w * 0.55, -h * 0.42); ctx.stroke();
    ctx.restore(); return;
  }
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang - Math.PI / 2); // local +y = along the forearm
  const fill = shade(skin, 0.02), lw = Math.max(1.6, s * 0.09);
  const finger = (vx: number, base: number, len: number, w: number, c: number, splay: number) => {
    const vis = len * (1 - 0.72 * c);
    const ex = vx + Math.sin(splay) * vis, ey = base + Math.cos(splay) * vis;
    ctx.fillStyle = fill; limb(ctx, vx, base, w, ex, ey, w * 0.9);
    ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.beginPath();
    const a = Math.atan2(ey - base, ex - vx), n = a + Math.PI / 2;
    ctx.moveTo(vx + Math.cos(n) * w, base + Math.sin(n) * w); ctx.lineTo(ex + Math.cos(n) * w * 0.9, ey + Math.sin(n) * w * 0.9);
    ctx.arc(ex, ey, w * 0.9, n, n - Math.PI, true); ctx.lineTo(vx - Math.cos(n) * w, base - Math.sin(n) * w); ctx.stroke();
    if (c > 0.6) { ctx.fillStyle = rgba(shade(skin, -0.4), 0.35); ctx.beginPath(); ctx.arc(ex, ey, w * 0.6, 0, TAU); ctx.fill(); }
  };
  // fingers behind the palm edge
  const lens = [0.78, 0.86, 0.8, 0.64], fw = s * 0.17;
  const vxs = [-0.33, -0.11, 0.11, 0.32].map((v) => v * s * (shape === 'flat' ? 0.8 : 1) * side);
  // the palm
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.ellipse(0, s * 0.5, s * 0.46, s * 0.55, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = lw * 1.2; ctx.stroke();
  for (let i = 3; i >= 0; i--) finger(vxs[i], s * 0.88, lens[i] * s, fw, curls[i], (i - 1.5) * 0.09 * spread * side);
  if (shape === 'fist' || shape === 'grip') { ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(0, s * 0.95, s * 0.44, s * 0.22, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.stroke(); }
  // thumb
  const tx = side * s * 0.4, ty = s * 0.42;
  finger(tx, ty, s * 0.62, fw * 1.1, tc, side * (0.75 - tc * 0.6));
  if (shape === 'palm') { ctx.strokeStyle = rgba(shade(skin, -0.45), 0.5); ctx.lineWidth = lw * 0.8; ctx.beginPath(); ctx.arc(0, s * 0.45, s * 0.22, 0.2, 2.6); ctx.stroke(); ctx.fillStyle = '#d42a2a'; ctx.beginPath(); ctx.arc(0, s * 0.55, s * 0.07, 0, TAU); ctx.fill(); }
  ctx.restore();
}

// ---------------------------------------------------------------- the character
export interface DrawOpts { silhouette?: string } // fill everything with one colour (over-the-shoulder foregrounds)

/** The body frame the rig draws in for this pose (shared by drawRig and the arm IK, so they always agree). */
function frameOf(d: CharDesign, r: Pick<Rig, 'yaw' | 'seat' | 'crouch' | 'chest'>) {
  const g = geom(d.build ?? 'regular');
  const f: 1 | -1 = r.yaw >= 0 ? 1 : -1, ay = Math.min(1, Math.abs(r.yaw)), k = g.H / 900;
  const drop = r.seat === 'sit' ? -g.waistY - 150 * k : r.seat === 'kneel' ? 165 * k : r.crouch * 110 * k;
  const w = g.shW * (1 - 0.14 * ay);
  const sNear = { x: -f * (w - 14), y: g.shY + 22 + drop }, sFar = { x: f * (w - 14) * (1 - 0.48 * ay), y: g.shY + 24 + drop };
  const headX = f * ay * g.shW * 0.16;
  return { g, f, ay, k, drop, w, sNear, sFar, headX };
}

/** Where the hands (and mouth) ended up in the last drawRig call, in canvas pixels: thrown or eaten things start/end here. */
export const HANDS = { near: { x: 0, y: 0 }, far: { x: 0, y: 0 }, both: { x: 0, y: 0 }, mouth: { x: 0, y: 0 }, chest: { x: 0, y: 0 }, crown: { x: 0, y: 0 }, scale: 1 };
const toCanvas = (ctx: Ctx, x: number, y: number) => { const m = ctx.getTransform(); return { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f }; };
/** Forward kinematics of one arm: elbow, wrist, the palm centre and the forearm angle (same maths the drawing uses). */
function armFK(g: G, s: { x: number; y: number }, a: ArmRig, f: number, t: number, behind: boolean) {
  const sway = Math.sin(t * 1.3 + (behind ? 1 : 0)) * 0.02;
  const th1 = f * (a.a + sway), th2 = th1 + f * a.e;
  const fs = a.fs ?? 1, fu = a.fu ?? fs, ff = a.ff ?? fs;
  const e = { x: s.x + Math.sin(th1) * g.armU * fu, y: s.y + Math.cos(th1) * g.armU * fu };
  const wr = { x: e.x + Math.sin(th2) * g.armF * ff, y: e.y + Math.cos(th2) * g.armF * ff };
  const ang = Math.atan2(wr.y - e.y, wr.x - e.x) + (a.w ?? 0) * f;
  const hx = wr.x + Math.cos(ang) * g.hand * 0.2, hy = wr.y + Math.sin(ang) * g.hand * 0.2;
  return { th1, th2, e, wr, ang, hx, hy, gx: hx + Math.cos(ang) * g.hand * 0.6, gy: hy + Math.sin(ang) * g.hand * 0.6 };
}
/** The joints of both arms for a pose, in body units (the same maths drawRig uses): for the pose check and hand placement. */
export function armPoints(d: CharDesign, r: Rig) {
  const F = frameOf(d, r), { g, f } = F;
  const n = armFK(g, F.sNear, r.near, f, r.t, false), fa = armFK(g, F.sFar, r.far, f, r.t, true);
  return { F, near: { s: F.sNear, ...n }, far: { s: F.sFar, ...fa }, farFront: farInFront(g, F, r, fa, !!(r.hold ?? itemsFor(d)).both), both: bothAt(g, n, fa) };
}
/** Where one object held in BOTH hands is drawn: between the hands while both are on it; when one hand leaves it (to
 *  eat, point, wave...) it stays in the other hand, the lower one, instead of floating in the air between them. */
function bothAt(g: G, pN: ReturnType<typeof armFK>, pF: ReturnType<typeof armFK>) {
  const gap = Math.hypot(pN.gx - pF.gx, pN.gy - pF.gy);
  if (gap <= g.shW * 1.35) return { x: (pN.gx + pF.gx) / 2, y: (pN.gy + pF.gy) / 2, hands: 2 as const };
  const p = pN.gy > pF.gy ? pN : pF;
  return { x: p.gx, y: p.gy + g.hand * 0.4, hands: 1 as const };
}
/** Is the far forearm drawn IN FRONT of the body (the hand crosses over the chest), or does the whole far arm stay behind? */
function farInFront(g: G, F: ReturnType<typeof frameOf>, r: Rig, pF: ReturnType<typeof armFK>, both: boolean) {
  const { f, drop, sFar } = F;
  // the far forearm only comes in front when the elbow really bends to bring the hand across the body (owner, Dec 10):
  // an arm swinging back while walking, or hanging straight, stays behind even if its hand passes inside the shoulder
  const inward = f * pF.hx < f * sFar.x - g.hand * 0.35 && pF.hy > g.shY - 40 + drop && pF.hy < g.waistY + 220 + drop && Math.abs(normA(r.far.e)) > 0.55;
  // one thing in both hands: the far forearm comes round in front to hold it while the hands are below the shoulders;
  // lifted overhead, the far arm goes up behind the head (drawn in front, it would cross the face)
  const carry = both && pF.hy > g.shY - 40 + drop;
  return !r.far.back && (inward || !!r.far.body || carry);
}
const WEAPONS = new Set(['gada', 'sword', 'axe', 'spear', 'trishul', 'vajra', 'goad', 'chakra', 'arrow']);
/** A held thing: an item (built-in or library) gripped at the hand, or a prop (built-in or library) centred in the hand. */
export const heldDraw: { prop: ((ctx: Ctx, key: string, size: number, t: number) => boolean) | null } = { prop: null };
function drawHeld(ctx: Ctx, key: string, scale: number, t: number, gold: string, size = 1, twins = false) {
  if (isBaby(key)) { drawBaby(ctx, key, scale * Math.min(1.15, Math.max(0.9, size)), t, twins); return; }
  // a story-library object held in both hands is centred between the hands and kept a sensible size for a person:
  // at most ~0.4 of their height (owner, Dec 14 2026: Karna's chariot wheel was drawn upward from his hands, bigger
  // than him, over his face)
  const box = LIB.items.has(key) ? libItemBox(key) : null;
  if (box) {
    const k = Math.min(size, (0.4 * 900) / Math.max(1, box.h, box.w));
    ctx.save(); ctx.translate(-box.cx * scale * k, -box.cy * scale * k); drawItem(ctx, key as Item, scale * k, t, gold); ctx.restore();
    return;
  }
  if ((ITEMS as string[]).includes(key) || LIB.items.has(key)) { drawItem(ctx, key as Item, scale * size, t, gold); return; }
  heldDraw.prop?.(ctx, key, scale * size, t);
}

const normA = (x: number) => { while (x > Math.PI) x -= 2 * Math.PI; while (x < -Math.PI) x += 2 * Math.PI; return x; };
/**
 * A hand placed on a body point (owner, Dec 10 2026: "the hands get to where they need to be, but you are not paying
 * attention to the actual arms ... it all needs to be physically possible"). Instead of a plain two-bone IK (whose
 * second answer bends the elbow backwards or swings the upper arm across the face), the ELBOW goes where a body puts
 * it, and the hand reaches from there:
 *  - hand to the face (mouth, chin, cheek, brow): elbow below its own shoulder, in front of the chest;
 *  - hand on the chest or belly, arms crossed: elbow down by the waist on its own side;
 *  - hand on the hip: elbow out to its own side (akimbo).
 * The arm reaching toward the camera is drawn shorter (each bone foreshortened on its own), never longer than the bone,
 * so the pose is always one a body can make; the far forearm crossing the chest is drawn in front of it.
 * up: a bowstring draw (elbow high and back) keeps the two-bone solve.
 */
export function solveArm(d: CharDesign, r: Pick<Rig, 'yaw' | 'seat' | 'crouch' | 'chest'>, which: 'near' | 'far', arm: ArmRig): ArmRig {
  if (!arm.to) return arm;
  const F = frameOf(d, r), { g, f, ay, drop, headX } = F;
  const s = which === 'near' ? F.sNear : F.sFar;
  const cx = headX + f * ay * g.faceW * 0.24;
  const side = which === 'near' ? -f : f; // this arm's own side of the body, on screen
  const P: Record<Anchor, [number, number]> = {
    sternum: [f * ay * 22, g.shY + 105], heart: [f * ay * 22 + f * 34 * (1 - 0.4 * ay), g.shY + 112], chin: [cx + f * 6, g.headY + g.faceH * 1.05],
    mouth: [cx, g.headY + g.faceH * 0.6], face: [cx + side * g.faceW * 0.35, g.headY + g.faceH * 0.15], brow: [cx + f * 10, g.headY - g.faceH * 0.45],
    hip: [side * (g.hipW + 8) * (which === 'far' ? 1 - 0.45 * ay : 1), g.waistY + 18], belly: [f * ay * 18, g.waistY - 20],
    shoulder_opp: [-side * g.shW * 0.55, g.shY + 40], elbow_opp: [-side * g.shW * 0.75, g.shY + 150],
    front_low: [f * (g.shW * 0.55 + 70), g.waistY - 10], front_mid: [f * (g.shW * 0.5 + 110), g.shY + 90],
    draw: [cx - f * g.faceW * 0.3, g.headY + g.faceH * 1.0], // the bowstring anchor: at the jaw, in front of the face
  };
  const [tx, ty0] = P[arm.to];
  const px = tx + (arm.dx ?? 0) * f, py = ty0 + drop + (arm.dy ?? 0);
  const L1 = g.armU, L2 = g.armF;
  if (arm.up) {
    // bowstring (owner, Dec 10: physically possible arms): the drawing elbow sits out behind the shoulder at about
    // shoulder height, in line with the arrow; the upper arm points back (foreshortened in this 3/4 view) and the forearm
    // runs level to the hand at the jaw. A plain two-bone solve put the elbow above the head, with the arm across the face.
    // the far arm drawing (facing left, the bow in the near hand): its elbow is out behind the back, past the near
    // shoulder, and the arm is drawn behind the body and head; only the near arm draws in front of the face
    const behind = which === 'far';
    let ex = s.x - f * (behind ? 0.98 : 0.55) * L1, ey = s.y - 0.06 * L1;
    let fx = px - ex, fy = py - ey, FD = Math.hypot(fx, fy);
    if (FD > L2 * 0.97) { ex = px - (fx / FD) * L2 * 0.97; ey = py - (fy / FD) * L2 * 0.97; }
    // the upper arm stays visible as a short stub out behind (never folded to nothing, never in front of the shoulder)
    if ((ex - s.x) * f > -0.3 * L1) ex = s.x - f * 0.3 * L1;
    if (ey > s.y + 0.15 * L1) ey = s.y + 0.15 * L1;
    if (ey < s.y - 0.2 * L1) ey = s.y - 0.2 * L1;
    fx = px - ex; fy = py - ey; FD = Math.hypot(fx, fy);
    let hx = px, hy = py;
    if (FD > L2) { hx = ex + (fx / FD) * L2; hy = ey + (fy / FD) * L2; FD = L2; }
    const U = Math.hypot(ex - s.x, ey - s.y);
    const th1 = Math.atan2(ex - s.x, ey - s.y), th2 = Math.atan2(hx - ex, hy - ey);
    return { ...arm, a: normA(th1 * f), e: normA((th2 - th1) * f), to: undefined, body: true, anchored: true, ...(behind ? { back: true } : {}), fu: Math.max(0.3, Math.min(1, U / L1)), ff: Math.max(0.25, Math.min(1, FD / L2)) };
  }
  // where a body puts the elbow for this kind of reach
  const kind = (['chin', 'mouth', 'face', 'brow', 'draw'] as Anchor[]).includes(arm.to) ? 'face' : arm.to === 'hip' ? 'hip' : 'body';
  let ex: number, ey: number;
  if (kind === 'face') { ex = s.x + side * 0.06 * L1 + f * 0.1 * L1; ey = s.y + (arm.to === 'brow' ? 0.42 : arm.to === 'face' ? 0.5 : 0.58) * L1; }
  else if (kind === 'hip') { ex = s.x + side * 0.72 * L1; ey = s.y + 0.6 * L1; }
  else { ex = s.x + side * 0.12 * L1 + f * 0.05 * L1; ey = s.y + 0.86 * L1; }
  // the hand must be reachable from the elbow (the forearm is never drawn longer than it is) ...
  let fx = px - ex, fy = py - ey, FD = Math.hypot(fx, fy);
  let hx = px, hy = py;
  if (FD > L2 * 0.97) {
    ex = px - (fx / FD) * L2 * 0.97; ey = py - (fy / FD) * L2 * 0.97;
    // a long reach across the body (arms crossed, a clap) never drags the elbow past the middle of the chest: the hand
    // stops a little short of the point instead
    const lim = -side * g.shW * 0.15;
    if ((ex - lim) * side < 0) { ex = lim; const dx2 = px - ex, dy2 = py - ey, D2 = Math.hypot(dx2, dy2); if (D2 > L2 * 0.97) { hx = ex + (dx2 / D2) * L2 * 0.97; hy = ey + (dy2 / D2) * L2 * 0.97; } }
    // nor lifts the elbow above the shoulder for a hand on the body (a short-armed child wiping an eye): the hand stops
    // a little short instead
    if (ey < s.y) { ey = s.y; const dx2 = px - ex, dy2 = py - ey, D2 = Math.hypot(dx2, dy2); if (D2 > L2 * 0.97) { hx = ex + (dx2 / D2) * L2 * 0.97; hy = ey + (dy2 / D2) * L2 * 0.97; } }
  }
  // ... and so must the elbow from the shoulder
  const ux = ex - s.x, uy = ey - s.y, U = Math.hypot(ux, uy);
  if (U > L1 * 0.98) { ex = s.x + (ux / U) * L1 * 0.98; ey = s.y + (uy / U) * L1 * 0.98; }
  fx = hx - ex; fy = hy - ey; FD = Math.hypot(fx, fy);
  const Uu = Math.max(1, Math.hypot(ex - s.x, ey - s.y));
  const th1 = Math.atan2(ex - s.x, ey - s.y), th2 = Math.atan2(fx, fy);
  return {
    ...arm, a: normA(th1 * f), e: normA((th2 - th1) * f), to: undefined, body: arm.to !== 'hip', anchored: true,
    fu: Math.max(0.3, Math.min(1, Uu / L1)), ff: Math.max(0.25, Math.min(1, FD / L2)), fs: undefined,
  };
}

export function drawRig(ctx0: Ctx, d: CharDesign, r: Rig) {
  const g = geom(d.build ?? 'regular');
  const f: 1 | -1 = r.yaw >= 0 ? 1 : -1;
  const ay = Math.min(1, Math.abs(r.yaw));
  const k = g.H / 900;
  const skin = d.skin, gold = d.jewelry?.gold ?? GOLD;
  const hold = r.hold ?? itemsFor(d);
  const ctx = inked(ctx0);
  ink.width = 3;
  ctx.save();
  ctx.scale(d.height ?? 1, d.height ?? 1);
  // ground contact shadow (stays on the ground when the body lifts)
  if (r.seat !== 'sit' && !r.noShadow) noInk(() => { const sg = ctx.createRadialGradient(0, 0, 10, 0, 0, g.hemW * 1.9); sg.addColorStop(0, `rgba(0,0,0,${0.34 / (1 + Math.max(0, r.bob) / 200)})`); sg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = sg; ctx.save(); ctx.scale(1, 0.16); ctx.beginPath(); ctx.arc(0, 0, g.hemW * 1.9, 0, TAU); ctx.fill(); ctx.restore(); });
  // lying down: the body pivots about the feet onto the ground (head away from the facing side)
  const lie = r.lie ?? 0;
  if (lie > 0.01) { ctx.translate(f * g.H * 0.5 * lie, -30 * lie); ctx.rotate(-f * lie * Math.PI / 2 * 0.96); }
  ctx.translate(0, -r.bob);
  // flying: the whole body tips forward about the hips until it is almost horizontal, head leading
  if (r.pitch) { const cy = g.H * -0.5; ctx.translate(0, cy); ctx.rotate(f * r.pitch * 1.42); ctx.translate(0, -cy); }
  if (r.lean) ctx.rotate(r.lean * f * 0.8); // about the feet, so they stay on the ground
  if (r.hipX) ctx.translate(r.hipX, 0); // the feet take it back out (legs), so they stay planted
  const breathe = 1 + Math.sin(r.t * 1.75) * 0.011;
  // seated / kneeling / crouching lower the upper body; the body frame is shared with the arm IK
  const { drop, sNear, sFar, headX } = frameOf(d, r);
  // the chest bend turns the whole upper body (arms, back hair, head) about the waist, so nothing comes apart
  const chestT = (c: Ctx) => { if (r.chest) { c.translate(0, g.waistY + drop); c.rotate(r.chest * f * 0.6); c.translate(0, -(g.waistY + drop)); } };
  // the head turns about the neck and nods; hair behind, face, hair cap and crown all use this one transform
  const pivotY = g.headY + g.faceH * 0.6 + drop;
  const headT = (c: Ctx) => { c.translate(headX, pivotY); c.rotate(r.head.tilt * f); c.translate(-headX, -pivotY); c.translate(0, r.head.nod * 14); };
  const hyaw = Math.max(-1, Math.min(1, r.yaw + r.head.turn)), hf = hyaw >= 0 ? 1 : -1, hay = Math.min(1, Math.abs(hyaw));

  // --- behind everything: aura, halo, wings
  const auraC = d.extras?.aura ?? d.extras?.halo;
  if (auraC && r.glow > 0) glowCircle(ctx, 0, g.headY * 0.55 + drop, g.H * 0.8, auraC, 0.38 * r.glow);
  if (d.extras?.halo) halo(ctx, headX, g.headY + drop - 10 + r.head.nod * 14, g.faceW * (d.head === 'elephant' || d.head === 'lion' ? 3.4 : 2.7), d.extras.halo, r.t, r.glow);
  if (d.extras?.wings) wings(ctx, g, drop, d.extras.wings, r.t);

  ctx.save(); ctx.scale(1, breathe); ctx.translate(0, drop - drop / breathe);
  // --- tail, hair mass, quiver, sash ends, the raised pair of arms (4-armed gods), the far arm
  if (!d.head || d.head === 'human') { ctx.save(); chestT(ctx); headT(ctx); ctx.translate(headX - hf * hay * g.faceW * 0.12, drop); backHair(ctx, g, d, r.t, r.trail ?? 0); ctx.restore(); }
  ctx.save(); ctx.translate(0, drop);
  if (d.extras?.tail) { ctx.save(); ctx.scale(-f, 1); tail(ctx, g, d.fur ?? skin, r.t); ctx.restore(); }
  if (d.extras?.quiver) { ctx.save(); ctx.scale(-f, 1); quiver(ctx, g); ctx.restore(); }
  const sash = d.outfit.sash ?? '';
  if (sash) sashBehind(ctx, g, sash, r.t, f, ay, r.trail ?? 0);
  ctx.restore();
  ctx.save(); chestT(ctx);
  if (d.extras?.arms === 4 && r.upper) {
    arm(ctx, g, d, { x: sNear.x * 0.85, y: sNear.y + 10 }, r.upper[0], f, hold.un, true, r.t);
    arm(ctx, g, d, { x: sFar.x * 0.85, y: sFar.y + 10 }, r.upper[1], f, hold.uf, true, r.t);
  }
  arm(ctx, g, d, sFar, r.far, f, hold.far, true, r.t, r.itemRot?.far, !!(r.nock && hold.far === 'bow'));
  r.arrows?.forEach((front, i) => { if (!front) lodgedArrow(ctx, g, f, ay, drop, false, i); });
  ctx.restore();
  const pN = armFK(g, sNear, r.near, f, r.t, false), pF = armFK(g, sFar, r.far, f, r.t, true);

  // --- legs and the lower garment
  if (r.seat === 'sit') lower(ctx, g, d, 'sit', gold, drop);
  else legs(ctx, g, d, r, f, ay, drop, gold);

  // --- torso
  ctx.save(); chestT(ctx); ctx.translate(0, drop);
  torso3q(ctx, g, d, f, ay, gold, sash);
  ctx.save(); ctx.translate(f * ay * g.shW * 0.12, 0); ctx.scale(1 - 0.2 * ay, 1);
  necklace(ctx, g, d, gold);
  if (d.extras?.snake) snake(ctx, g, r.t);
  ctx.restore();
  // neck + head(s)
  ctx.fillStyle = shade(skin, -0.2);
  if (d.head !== 'elephant' && d.head !== 'lion') { ctx.beginPath(); ctx.rect(headX - g.neckW, g.headY + g.faceH * 0.55, g.neckW * 2, g.shY - g.headY - g.faceH * 0.55 + 16); ctx.fill(); }
  ctx.save(); ctx.translate(0, -drop); headT(ctx); ctx.translate(0, drop);
  if ((d.extras?.heads ?? 1) > 1) extraHeads(ctx, g, d, r, f, ay, headX);
  if (r.sever && r.sever.cut > 0) {
    // the severed head flies off backward, spinning, and falls; a new one grows out of the neck in a flash of light
    const { cut, regrow } = r.sever;
    if (cut < 1) { ctx.save(); const cx = headX, cy = g.headY + drop; ctx.translate(cx - f * 420 * cut, cy - 260 * cut + 1300 * cut * cut); ctx.rotate(-f * 5 * cut); ctx.globalAlpha *= 1 - Math.max(0, cut - 0.75) * 4; ctx.translate(-cx, -cy); head3q(ctx, g, d, r, f, hyaw, headX, 1); ctx.restore(); }
    if (regrow > 0) {
      const cx = headX, cy = g.headY + g.faceH * 0.9 + drop;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; const gr = ctx.createRadialGradient(cx, cy - g.faceH * 0.6, 0, cx, cy - g.faceH * 0.6, g.faceW * 2.4);
      gr.addColorStop(0, `rgba(255,230,170,${0.7 * (1 - regrow)})`); gr.addColorStop(1, 'rgba(255,230,170,0)'); ctx.fillStyle = gr; ctx.fillRect(cx - g.faceW * 3, cy - g.faceH * 3, g.faceW * 6, g.faceH * 4); ctx.restore();
      ctx.save(); ctx.translate(cx, cy); ctx.scale(regrow, regrow); ctx.translate(-cx, -cy); head3q(ctx, g, d, r, f, hyaw, headX, 1); ctx.restore();
    } else { ctx.fillStyle = '#7a1414'; ctx.beginPath(); ctx.ellipse(headX, g.shY - 6 + drop, g.neckW * 1.15, g.neckW * 0.45, 0, 0, Math.PI * 2); ctx.fill(); }
  } else head3q(ctx, g, d, r, f, hyaw, headX, 1);
  HANDS.mouth = toCanvas(ctx, headX + hf * hay * g.faceW * 0.3, g.headY + g.faceH * 0.62); // (the seat drop is already in the transform)
  HANDS.crown = toCanvas(ctx, headX, g.headY - g.faceH * 0.45); // the top of the head (a river pouring into Shiva's hair)
  ctx.restore();
  ctx.restore();

  // --- the far forearm and hand come IN FRONT of the body when the hand crosses over it (a hand on the chest, a two-handed
  // grip, a reach across): only the upper arm stays behind. Clipped at the elbow so the shoulder joint stays hidden.
  ctx.save(); chestT(ctx);
  r.arrows?.forEach((front, i) => { if (front) lodgedArrow(ctx, g, f, ay, drop, true, i); });
  {
    if (farInFront(g, frameOf(d, r), r, pF, !!hold.both)) {
      arm(ctx, g, d, sFar, r.far, f, hold.far, true, r.t, r.itemRot?.far, !!(r.nock && hold.far === 'bow'), true);
    }
  }
  // --- one object held in BOTH hands sits between them, in front of the body, under the near hand
  HANDS.near = toCanvas(ctx, pN.gx, pN.gy); HANDS.far = toCanvas(ctx, pF.gx, pF.gy);
  const { x: bx, y: by } = bothAt(g, pN, pF);
  HANDS.both = toCanvas(ctx, bx, by); HANDS.chest = toCanvas(ctx, f * ay * 20, g.shY + 110 + drop);
  { const m = ctx.getTransform(); HANDS.scale = Math.hypot(m.a, m.b); }
  if (hold.both) { ctx.save(); ctx.translate(bx, by); drawHeld(ctx, hold.both.o, g.H / 900, r.t, gold, hold.both.size ?? 1, hold.both.twins); ctx.restore(); }
  // an arrow on the bow: the string pulled back to the other hand, the arrow pointing past the bow at the target
  const bowArm = hold.far === 'bow' ? pF : hold.near === 'bow' ? pN : null, pullArm = bowArm === pF ? pN : pF;
  if (r.nock && bowArm) {
    const k = r.nock, tip = 300 * g.H / 900, bxx = bowArm.gx, byy = bowArm.gy;
    const dx = bxx - pullArm.gx, dy = byy - pullArm.gy, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
    const px = -uy, py = ux;
    noInk(() => {
      const sx = lerpN(bxx, pullArm.gx, k), sy = lerpN(byy, pullArm.gy, k);
      ctx.strokeStyle = 'rgba(245,235,215,0.9)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(bxx + px * tip, byy + py * tip); ctx.lineTo(sx, sy); ctx.lineTo(bxx - px * tip, byy - py * tip); ctx.stroke();
      if (k > 0.2) {
        ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(bxx + ux * 170, byy + uy * 170); ctx.stroke();
        ctx.fillStyle = '#c9ccd6'; ctx.beginPath(); ctx.moveTo(bxx + ux * 205, byy + uy * 205); ctx.lineTo(bxx + ux * 165 + px * 12, byy + uy * 165 + py * 12); ctx.lineTo(bxx + ux * 165 - px * 12, byy + uy * 165 - py * 12); ctx.closePath(); ctx.fill();
      }
    });
  }
  // --- the near arm in front of everything (it moves with the chest too)
  arm(ctx, g, d, sNear, r.near, f, hold.near, false, r.t, r.itemRot?.near, !!(r.nock && hold.near === 'bow'));
  ctx.restore();
  ctx.restore();
  ctx.restore();
}

/** An arrow lodged in the chest: the shaft and its feathers stand out toward where it came from. No blood. Part of the upper body, so it follows every pose. */
function lodgedArrow(ctx: Ctx, g: G, f: number, ay: number, drop: number, front: boolean, i: number) {
  const k = g.H / 900, dir = front ? f : -f, up = [0.2, 0.06, 0.34][i % 3], L = (front ? 200 : 230) * k;
  noInk(() => {
    ctx.save(); ctx.translate(front ? f * ay * g.shW * 0.14 : -f * g.shW * 0.45, g.shY + drop + [74, 128, 40][i % 3] * k); ctx.rotate(dir > 0 ? -up : Math.PI + up);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const feathers = () => { ctx.beginPath(); for (const q of [-1, 1]) { ctx.moveTo(L - 52 * k, 0); ctx.lineTo(L - 36 * k, q * 16 * k); ctx.lineTo(L + 6 * k, q * 16 * k); ctx.lineTo(L - 8 * k, 0); ctx.closePath(); } };
    ctx.strokeStyle = INK; ctx.lineWidth = 14 * k; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(L, 0); ctx.stroke();
    ctx.lineWidth = 7 * k; feathers(); ctx.stroke();
    ctx.fillStyle = '#e8e0d0'; feathers(); ctx.fill();
    ctx.strokeStyle = '#9a6a3a'; ctx.lineWidth = 8 * k; ctx.beginPath(); ctx.moveTo(2 * k, 0); ctx.lineTo(L, 0); ctx.stroke();
    ctx.restore();
  });
}

// ---------------------------------------------------------------- body
function sashBehind(ctx: Ctx, g: G, c: string, t: number, f: number, ay: number, trail: number) {
  // the scarf ends hang well outside the arms so they never blend into them (owner, Dec 8); each is a strip of cloth
  // that ripples from the shoulder down and swings out behind when the body moves (Dec 24 2026: no more stiff boards)
  const len = g.hipY + 215 - g.shY, N = 9;
  for (const s of [-1, 1]) {
    const far = s === f, x0 = s * (g.shW - 12) * (far ? 1 - 0.45 * ay : 1), out = s * (far ? 26 : 60);
    const L: [number, number][] = [], R: [number, number][] = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, wave = Math.sin(t * 2.3 - u * 3.4 + s * 1.3) * 17 * u * u + Math.sin(t * 5.1 - u * 6 + s) * 5 * u * Math.min(1, Math.abs(trail) + 0.25);
      const x = x0 + out * Math.sin(Math.min(1, u * 1.5) * Math.PI / 2) + wave + trail * 190 * u ** 1.6, y = g.shY + 10 + len * u * (1 - 0.2 * Math.min(1, Math.abs(trail)) * u);
      const w = (13 + 19 * Math.sin(Math.min(1, u * 1.25) * Math.PI / 2)) * (0.86 + 0.14 * Math.cos(t * 2.3 - u * 5 + s));
      L.push([x - w, y]); R.push([x + w, y + 4 * s]);
    }
    const strip = () => { ctx.beginPath(); smoothTo(ctx, L, true); smoothTo(ctx, [...R].reverse(), false); ctx.closePath(); };
    const gr = ctx.createLinearGradient(0, g.shY, 0, g.shY + len); gr.addColorStop(0, shade(c, -0.3)); gr.addColorStop(0.45, shade(c, -0.08)); gr.addColorStop(1, shade(c, -0.2));
    ctx.fillStyle = gr; strip(); ctx.fill();
    noInk(() => {
      ctx.save(); strip(); ctx.clip();
      ctx.strokeStyle = rgba(shade(c, -0.5), 0.35); ctx.lineWidth = 4; ctx.beginPath(); smoothTo(ctx, L.map(([x, y], i) => [x * 0.62 + R[i][0] * 0.38, y]), true); ctx.stroke();
      ctx.strokeStyle = rgba('#ffe9b0', 0.75); ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(L[N][0], L[N][1] - 12); ctx.lineTo(R[N][0], R[N][1] - 12); ctx.stroke(); // a gold hem
      ctx.restore();
    });
  }
}
/** A smooth curve through points (start: moveTo the first, else lineTo it). */
export function smoothTo(ctx: Ctx, p: [number, number][], start: boolean) {
  if (start) ctx.moveTo(p[0][0], p[0][1]); else ctx.lineTo(p[0][0], p[0][1]);
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
    ctx.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
  }
}

function torso3q(ctx: Ctx, g: G, d: CharDesign, f: number, ay: number, gold: string, sash: string) {
  const skin = d.skin, top = d.outfit.top ?? 'bare';
  const nearW = g.shW * (1 - 0.1 * ay), farW = g.shW * (1 - 0.5 * ay);
  const nwW = g.waistW * (1 - 0.05 * ay), fwW = g.waistW * (1 - 0.4 * ay);
  const sx = (side: number) => (side === -f ? nearW : farW), wx = (side: number) => (side === -f ? nwW : fwW);
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(-g.neckW - 6 + f * ay * 12, g.shY - 18);
    for (const side of [-1, 1]) {
      const S = sx(side), Wd = wx(side);
      if (side === -1) {
        ctx.quadraticCurveTo(-S + 30, g.shY - 14, -S + 6, g.shY + 8);
        ctx.quadraticCurveTo(-S - 10, g.shY + 40, -S + 12, g.shY + 86); // deltoid bulge
        ctx.bezierCurveTo(-S + 24, g.shY + 150, -Wd - 10, g.waistY - 80, -Wd - 4, g.waistY + 8);
        ctx.lineTo(wx(1) + 4, g.waistY + 8);
      } else {
        ctx.bezierCurveTo(Wd + 10, g.waistY - 80, S - 24, g.shY + 150, S - 12, g.shY + 86);
        ctx.quadraticCurveTo(S + 10, g.shY + 40, S - 6, g.shY + 8);
        ctx.quadraticCurveTo(S - 30, g.shY - 14, g.neckW + 6 + f * ay * 12, g.shY - 18);
      }
    }
    ctx.closePath();
  };
  const grad = (base: string) => { const gr = ctx.createLinearGradient(-g.shW * f, 0, g.shW * f, 0); gr.addColorStop(0, shade(base, -0.16)); gr.addColorStop(0.45, base); gr.addColorStop(1, shade(base, 0.1)); return gr; };
  ctx.fillStyle = grad(skin); path(); ctx.fill();
  ctx.save(); path(); ctx.clip();
  noInk(() => {
    const cx = f * ay * g.shW * 0.2;
    if (top === 'bare') {
      ctx.strokeStyle = rgba(shade(skin, -0.55), 0.38); ctx.lineWidth = 3.4;
      if (!g.female && !g.child) {
        // pecs, a sternum line and abs: more muscle on broad builds
        for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + s * 6, g.shY + 104); ctx.quadraticCurveTo(cx + s * g.shW * 0.42 * (s === f ? 1 - 0.4 * ay : 1), g.shY + 136, cx + s * (g.shW - 30) * (s === f ? 1 - 0.45 * ay : 1), g.shY + 74); ctx.stroke(); }
        ctx.beginPath(); ctx.moveTo(cx, g.shY + 60); ctx.lineTo(cx, g.shY + 130); ctx.stroke();
        const rows = (d.build ?? 'regular') === 'broad' ? 3 : (d.build ?? 'regular') === 'regular' ? 2 : 0;
        for (let i = 0; i < rows; i++) { const yy = g.shY + 168 + i * 42; ctx.beginPath(); ctx.moveTo(cx - 24, yy); ctx.quadraticCurveTo(cx, yy + 6, cx + 24, yy); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx, yy - 22); ctx.lineTo(cx, yy + 14); ctx.stroke(); }
        // shade under the pecs
        ctx.fillStyle = rgba(shade(skin, -0.5), 0.12); ctx.beginPath(); ctx.ellipse(cx, g.shY + 140, g.shW * 0.6, 18, 0, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = rgba(shade(skin, -0.5), 0.4); ctx.beginPath(); ctx.ellipse(cx, g.waistY - 32, 4, 6, 0, 0, TAU); ctx.fill();
    } else if (top === 'blouse') {
      const c = d.outfit.topColor ?? shade(d.outfit.lower, -0.1);
      ctx.fillStyle = grad(c); ctx.fillRect(-g.shW - 20, g.shY - 30, g.shW * 2 + 40, 170 * (g.H / 860));
      ctx.fillStyle = grad(d.outfit.lower);
      ctx.beginPath(); ctx.moveTo(-f * (g.shW + 10), g.shY - 30); ctx.lineTo(-f * (g.shW - 60), g.shY - 30); ctx.quadraticCurveTo(-f * 10, g.shY + 160, f * (g.waistW + 20), g.waistY + 10); ctx.lineTo(f * (g.waistW - 40), g.waistY + 10); ctx.quadraticCurveTo(f * 40, g.shY + 160, -f * (g.shW + 10), g.shY + 40); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = d.outfit.border ?? gold; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-f * (g.shW - 60), g.shY - 30); ctx.quadraticCurveTo(-f * 10, g.shY + 160, f * (g.waistW + 20), g.waistY + 10); ctx.stroke();
    } else if (top === 'robe') {
      ctx.fillStyle = grad(d.outfit.topColor ?? d.outfit.lower);
      ctx.beginPath(); ctx.moveTo(-f * (g.shW + 10), g.shY - 30); ctx.lineTo(f * g.shW * 0.2, g.shY - 30); ctx.lineTo(f * (g.shW + 10), g.shY + 120); ctx.lineTo(f * (g.shW + 10), g.waistY + 20); ctx.lineTo(-f * (g.shW + 10), g.waistY + 20); ctx.closePath(); ctx.fill();
    } else if (top === 'armor') {
      const c = d.outfit.armor ?? gold;
      ctx.fillStyle = goldFill(ctx, -g.shW, g.shY, g.shW, g.waistY, c); ctx.fillRect(-g.shW - 20, g.shY - 30, g.shW * 2 + 40, g.waistY - g.shY + 50);
      ctx.strokeStyle = rgba(shade(c, -0.5), 0.5); ctx.lineWidth = 2.5;
      for (let row = 0; row < 9; row++) for (let col = -5; col <= 5; col++) { const x = col * 24 + (row % 2) * 12 + cx, y = g.shY + 40 + row * 24; ctx.beginPath(); ctx.arc(x, y, 12, 0.15, Math.PI - 0.15); ctx.stroke(); }
    }
  });
  ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = 5; path(); ctx.stroke();
  // warrior plates
  if (d.outfit.armor && top !== 'armor') {
    const c = d.outfit.armor;
    for (const s of [-1, 1]) {
      const S = s === -f ? nearW : farW;
      ctx.fillStyle = goldFill(ctx, s * S - 40, g.shY - 10, s * S + 40, g.shY + 60, c);
      ctx.beginPath(); ctx.ellipse(s * (S - 6), g.shY + 26, 50 * (s === f ? 1 - 0.4 * ay : 1), 38, s * 0.35, 0, TAU); ctx.fill();
    }
    const cx = f * ay * g.shW * 0.16;
    ctx.fillStyle = goldFill(ctx, -60, g.shY + 40, 60, g.shY + 200, c);
    ctx.beginPath(); ctx.moveTo(cx - g.shW * 0.6 * (1 - 0.2 * ay), g.shY + 30); ctx.quadraticCurveTo(cx, g.shY + 70, cx + g.shW * 0.6 * (1 - 0.35 * ay), g.shY + 30); ctx.lineTo(cx + g.shW * 0.48, g.shY + 120); ctx.quadraticCurveTo(cx, g.shY + 175, cx - g.shW * 0.48, g.shY + 120); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c8283c'; ctx.beginPath(); ctx.arc(cx, g.shY + 112, 9, 0, TAU); ctx.fill();
  }
  if (sash) {
    ctx.fillStyle = sash;
    ctx.beginPath(); ctx.moveTo(-f * (nearW - 12), g.shY + 4); ctx.lineTo(-f * (nearW - 46), g.shY - 2);
    ctx.quadraticCurveTo(0, g.shY + 150, f * (g.waistW + 4), g.waistY - 6); ctx.lineTo(f * g.waistW, g.waistY + 26);
    ctx.quadraticCurveTo(-f * 20, g.shY + 190, -f * (nearW - 12), g.shY + 4); ctx.fill();
  }
  if (d.jewelry?.janeu) noInk(() => { ctx.strokeStyle = '#f4ead2'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(-f * (nearW - 30), g.shY - 2); ctx.quadraticCurveTo(f * 10, g.shY + 170, f * (g.waistW - 4), g.waistY - 2); ctx.stroke(); });
}

function legs(ctx: Ctx, g: G, d: CharDesign, r: Rig, f: number, ay: number, drop: number, gold: string) {
  const k = g.H / 900, len = d.outfit.length ?? (g.female ? 'saree' : 'ankle');
  const c = d.outfit.lower, skin = d.skin;
  const hipY = g.hipY + 30 + drop;
  // limb lengths fit the hip height so a standing leg is almost straight (a slight knee bend only)
  const legLen = -(g.hipY + 30) - 24 * k, thigh = legLen * 0.505, shin = legLen * 0.505;
  const kneel = r.seat === 'kneel';
  const hips = { near: { x: -f * g.hipW * 0.48, y: hipY }, far: { x: f * g.hipW * 0.48 * (1 - 0.5 * ay), y: hipY } };
  const foot = (which: 'near' | 'far') => {
    const base = which === 'near' ? -f * 40 * (1 - 0.35 * ay) : f * 40 * (1 - 0.6 * ay) + f * 16 * ay;
    const [dx, lift] = r.feet[which];
    if (kneel) return which === 'near' ? { x: -f * 70, y: -10 } : { x: f * 150, y: 0 };
    return { x: base + f * dx - (r.hipX ?? 0), y: -lift };
  };
  const knee = (h: { x: number; y: number }, ft: { x: number; y: number }, which: 'near' | 'far') => {
    if (kneel && which === 'near') return { x: f * 40, y: -20 };
    const dx = ft.x - h.x, dy = ft.y - h.y, D = Math.max(1, Math.hypot(dx, dy)), L = Math.min(thigh + shin - 1, D);
    const a = Math.atan2(dy, dx), A = Math.acos(Math.max(-1, Math.min(1, (thigh * thigh + L * L - shin * shin) / (2 * thigh * L))));
    const k1 = { x: h.x + Math.cos(a + A) * thigh, y: h.y + Math.sin(a + A) * thigh }, k2 = { x: h.x + Math.cos(a - A) * thigh, y: h.y + Math.sin(a - A) * thigh };
    const kk = (k1.x - k2.x) * f > 0 ? k1 : k2; // knees bend forward
    const sx = h.x + (ft.x - h.x) * (thigh / (thigh + shin));
    return { x: sx + (kk.x - sx) * (0.25 + 0.75 * ay), y: kk.y }; // seen from the front, a knee doesn't swing sideways
  };
  const order: ('near' | 'far')[] = ['far', 'near'];
  const skirt = len === 'saree' || len === 'robe';
  for (const which of order) {
    const h = hips[which], ft = foot(which), kn = knee(h, ft, which);
    const T = g.legT * (which === 'far' ? 0.92 : 1), dark = which === 'far' ? -0.14 : 0;
    // a leg is one shape: every part is inked first, then filled, so no seam shows at the knee
    const solid = (parts: Path2D[], fill: any) => {
      ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = ink.width * 2; ctx.lineJoin = 'round';
      if (!ink.suspend) for (const q of parts) ctx.stroke(q);
      ctx.fillStyle = fill; for (const q of parts) ctx.fill(q);
      ctx.restore();
    };
    // the foot: heel, arch and toes, pointing the way they face; toes drop while the foot is in the air
    const lift = Math.max(0, -ft.y), tilt = f * Math.min(0.75, lift / 170) * 0.8;
    ctx.save(); ctx.translate(ft.x, ft.y); ctx.rotate(tilt);
    const long = k * (1 - 0.3 * (1 - ay));
    ctx.fillStyle = shade(skin, which === 'far' ? -0.14 : -0.03);
    ctx.beginPath(); ctx.moveTo(-f * 22 * long, -4 * k); ctx.quadraticCurveTo(-f * 26 * long, -30 * k, -f * 12 * long, -36 * k); ctx.lineTo(f * 16 * long, -36 * k);
    ctx.quadraticCurveTo(f * 28 * long, -22 * k, f * 50 * long, -17 * k); ctx.quadraticCurveTo(f * 66 * long, -9 * k, f * 56 * long, 0); ctx.lineTo(-f * 14 * long, 0); ctx.quadraticCurveTo(-f * 22 * long, 0, -f * 22 * long, -4 * k); ctx.closePath(); ctx.fill();
    ctx.restore();
    if (len === 'knee' || kneel) solid([limbPath(kn.x, kn.y, T * 0.95, ft.x, ft.y - 24 * k, T * 0.56), (() => { const q = new Path2D(); q.ellipse(kn.x + (ft.x - kn.x) * 0.3 - f * T * 0.16, kn.y + (ft.y - kn.y) * 0.3, T * 0.86, T * 1.5, Math.atan2(ft.y - kn.y, ft.x - kn.x) - Math.PI / 2, 0, TAU); return q; })()], shade(skin, which === 'far' ? -0.14 : 0));
    noInk(() => { ctx.fillStyle = goldFill(ctx, ft.x - 16 * k, 0, ft.x + 16 * k, 0, gold); ctx.fillRect(ft.x - 15 * k, ft.y - 44 * k, 30 * k, 9 * k); });
    if (skirt) continue;
    // the dhoti: full at the thigh, gathered at the calf
    const gr = ctx.createLinearGradient(h.x - T * 1.6, 0, h.x + T * 1.6, 0); gr.addColorStop(f > 0 ? 0 : 1, shade(c, dark - 0.2)); gr.addColorStop(0.5, shade(c, dark)); gr.addColorStop(f > 0 ? 1 : 0, shade(c, dark + 0.1));
    const parts = [limbPath(h.x, h.y - 20, T * 1.55, kn.x, kn.y, T * 1.36)];
    if (len !== 'knee' && !(kneel && which === 'near')) parts.push(limbPath(kn.x, kn.y, T * 1.36, ft.x, ft.y - 52 * k, T * 0.82));
    if (kneel && which === 'near') parts.push(limbPath(kn.x, kn.y, T * 1.2, ft.x, ft.y - 20, T * 0.9));
    solid(parts, gr);
    noInk(() => { // cloth folds that run with the leg
      ctx.strokeStyle = rgba(shade(c, -0.5), 0.34); ctx.lineWidth = 3.2; ctx.lineCap = 'round';
      for (const o of [-0.7, 0, 0.65]) { ctx.beginPath(); ctx.moveTo(h.x + o * T * 1.1, h.y + 60 * k); ctx.quadraticCurveTo(kn.x + o * T * 1.5, kn.y - 20, kn.x + (ft.x - kn.x) * 0.45 + o * T * 0.8, kn.y + (ft.y - kn.y) * 0.45); ctx.stroke(); }
      if (len !== 'knee' && !kneel) { ctx.strokeStyle = d.outfit.border ?? gold; ctx.lineWidth = 8 * k; ctx.beginPath(); ctx.moveTo(ft.x - T * 0.8, ft.y - 56 * k); ctx.quadraticCurveTo(ft.x, ft.y - 46 * k, ft.x + T * 0.8, ft.y - 56 * k); ctx.stroke(); }
    });
  }
  if (skirt) {
    const fn = foot('near'), ff = foot('far');
    const hemL = Math.min(fn.x, ff.x) - g.hemW * 0.75, hemR = Math.max(fn.x, ff.x) + g.hemW * 0.75;
    ctx.fillStyle = (() => { const gr = ctx.createLinearGradient(hemL, 0, hemR, 0); gr.addColorStop(0, shade(c, -0.12 * f)); gr.addColorStop(1, shade(c, 0.1 * f)); return gr; })();
    ctx.beginPath(); ctx.moveTo(-g.waistW - 5, g.waistY + drop);
    ctx.bezierCurveTo(-g.hipW - 10, hipY - 20, hemL + 10, -200, hemL, -28); ctx.quadraticCurveTo((hemL + hemR) / 2, -6, hemR, -28);
    ctx.bezierCurveTo(hemR - 10, -200, g.hipW + 10, hipY - 20, g.waistW + 5, g.waistY + drop); ctx.closePath(); ctx.fill();
    noInk(() => {
      ctx.strokeStyle = rgba(shade(c, -0.45), 0.4); ctx.lineWidth = 3;
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 6, hipY + 10); ctx.quadraticCurveTo(i * 12 + (fn.x + ff.x) * 0.15, (hipY - 28) / 2, i * 22 + (fn.x + ff.x) * 0.3, -18); ctx.stroke(); }
      ctx.strokeStyle = d.outfit.border ?? gold; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(hemL + 4, -34); ctx.quadraticCurveTo((hemL + hemR) / 2, -12, hemR - 4, -34); ctx.stroke();
    });
  } else {
    // the waist panel joining the legs, with the front pleat
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.moveTo(-g.waistW - 6, g.waistY + drop); ctx.lineTo(g.waistW + 6, g.waistY + drop); ctx.lineTo(g.hipW + 8, hipY + 30); ctx.quadraticCurveTo(0, hipY + 70, -g.hipW - 8, hipY + 30); ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade(c, -0.12);
    const px = f * ay * 18, tr = -(r.trail ?? 0) * 26 + Math.sin(r.t * 1.9) * 3;
    ctx.beginPath(); ctx.moveTo(px - 14, g.waistY + drop + 10); ctx.lineTo(px + 14, g.waistY + drop + 10); ctx.lineTo(px + 20 - tr, hipY + 175 * k); ctx.quadraticCurveTo(px - tr, hipY + 192 * k, px - 20 - tr, hipY + 175 * k); ctx.closePath(); ctx.fill();
    if (d.outfit.pattern === 'tiger') noInk(() => { ctx.strokeStyle = 'rgba(30,20,15,0.75)'; ctx.lineWidth = 7; for (let i = 0; i < 6; i++) { const x = -g.hipW + i * g.hipW * 0.4, y = hipY + 60 + (i % 3) * 60; ctx.beginPath(); ctx.moveTo(x - 14, y); ctx.quadraticCurveTo(x, y + 16, x + 14, y + 4); ctx.stroke(); } });
  }
  ctx.save(); ctx.translate(0, drop); belt(ctx, g, d, gold); ctx.restore();
}

function arm(ctx: Ctx, g: G, d: CharDesign, s: { x: number; y: number }, a: ArmRig, f: number, item: Item | undefined, behind: boolean, t: number, rot = 0, noString = false, foreOnly = false) {
  const skin = d.skin, gold = d.jewelry?.gold ?? GOLD;
  const { th1, th2, e, wr } = armFK(g, s, a, f, t, behind);
  const T = g.armT * (behind ? 0.94 : 1);
  const col = behind ? shade(skin, -0.14) : skin;
  // upper arm with a biceps bulge, then the forearm, outlined as ONE shape: every part is stroked thick first,
  // then all parts are filled, so the inner seams (biceps, elbow) disappear and only the silhouette is inked
  // foreOnly: just the forearm and hand (the far forearm brought in front of the body; the upper arm stays behind)
  const parts: Path2D[] = foreOnly ? [limbPath(e.x, e.y, T * 0.8, wr.x, wr.y, T * 0.6)] : [limbPath(s.x, s.y, T * 1.02, e.x, e.y, T * 0.8), limbPath(e.x, e.y, T * 0.8, wr.x, wr.y, T * 0.6)];
  const bx = s.x + (e.x - s.x) * 0.45, by = s.y + (e.y - s.y) * 0.45, perp = th1 + Math.PI / 2 * f;
  if (!foreOnly && !g.female && !g.child) { const p = new Path2D(); p.ellipse(bx + Math.sin(perp) * T * 0.18, by + Math.cos(perp) * T * 0.18, T * 1.02, T * 0.6, -th1 + Math.PI / 2, 0, TAU); parts.push(p); }
  ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = ink.width * 2; ctx.lineJoin = 'round';
  if (!ink.suspend) for (const p of parts) ctx.stroke(p);
  ctx.fillStyle = col; for (const p of parts) ctx.fill(p);
  // a soft highlight down the arm reads as roundness
  if (!foreOnly) noInk(() => { ctx.strokeStyle = rgba('#ffffff', 0.12); ctx.lineWidth = T * 0.35; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(s.x - Math.cos(th1) * T * 0.35 * f, s.y + Math.sin(th1) * T * 0.35 * f); ctx.lineTo(e.x - Math.cos(th1) * T * 0.3 * f, e.y + Math.sin(th1) * T * 0.3 * f); ctx.stroke(); });
  ctx.restore();
  noInk(() => {
    // elbow crease + armband + bracelet
    ctx.strokeStyle = rgba(shade(skin, -0.5), 0.35); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(e.x, e.y, T * 0.5, th1 - 0.5, th1 + 0.5); ctx.stroke();
    if (!foreOnly && d.jewelry?.armbands !== false) { const ux = s.x + (e.x - s.x) * 0.3, uy = s.y + (e.y - s.y) * 0.3; ctx.save(); ctx.translate(ux, uy); ctx.rotate(-th1); ctx.fillStyle = goldFill(ctx, -T, 0, T, 0, gold); ctx.fillRect(-T - 2, -7, (T + 2) * 2, 14); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(-T - 2, -7, (T + 2) * 2, 14); ctx.restore(); }
    ctx.save(); ctx.translate(wr.x - Math.sin(th2) * 10, wr.y - Math.cos(th2) * 10); ctx.rotate(-th2); ctx.fillStyle = goldFill(ctx, -T, 0, T, 0, gold); ctx.fillRect(-T * 0.7, -5, T * 1.4, 10); ctx.restore();
  });
  const { ang, hx, hy } = armFK(g, s, a, f, t, behind);
  // hands joined in namaste put down whatever they held (a weapon across the chest or the face reads as a mistake)
  const hand = item && item !== 'none' && a.hand !== 'fist' ? 'grip' : a.hand;
  if (item && item !== 'none') {
    ctx.save(); ctx.translate(hx + Math.cos(ang) * g.hand * 0.6, hy + Math.sin(ang) * g.hand * 0.6);
    let turn = 0;
    if (item === 'bow') {
      // the bow stands across the aim line once the arm is raised; its belly faces the target, the string the archer
      const k = Math.max(0, Math.min(1, (a.a - 0.8) / 0.6));
      turn = k * (f > 0 ? ang : ang - Math.PI);
    } else {
      const up = item === 'gada' || item === 'axe' ? f * 0.3 : 0;
      // a weapon held in front of the body leans out to the hand's own side, so it never covers the face or chest
      const inFront = Math.abs(hx) < g.shW * 1.05 && hy > g.shY - 40 && !['lotus', 'conch', 'book', 'diya', 'kamandalu', 'flute', 'veena'].includes(item);
      const side = behind ? f : -f;
      const fold = inFront ? Math.max(0.35, Math.min(1, 1 - Math.abs(hx) / (g.shW * 1.05))) : 0;
      turn = up * (1 - fold) + fold * side * 0.95;
      // raised or swinging, a weapon follows the forearm (overhead it points up, in a strike it points at the enemy)
      if (WEAPONS.has(item) || LIB.items.get(item)?.hand === 'right') {
        const k = Math.max(0, Math.min(1, (a.a - 1.0) / 0.8));
        let along = ang + Math.PI / 2; while (along > Math.PI) along -= 2 * Math.PI; while (along < -Math.PI) along += 2 * Math.PI;
        turn = turn * (1 - k) + along * k;
      }
    }
    ctx.rotate(turn + rot * f);
    if (f > 0 && (item === 'bow' || item === 'flute')) ctx.scale(-1, 1);
    itemFlags.noString = noString;
    drawHeld(ctx, item, g.H / 900, t, gold);
    itemFlags.noString = false;
    ctx.restore();
  }
  drawHand(ctx, hx, hy, ang, g.hand * 1.08, hand, (behind ? f : -f) as 1 | -1, behind ? shade(skin, -0.1) : skin);
}

// ---------------------------------------------------------------- heads
function extraHeads(ctx: Ctx, g: G, d: CharDesign, r: Rig, f: number, ay: number, headX: number) {
  const n = d.extras?.heads ?? 1, order: { x: number; y: number; s: number }[] = [];
  for (let i = 1; i < n; i++) { const side = i % 2 ? 1 : -1, rank = Math.ceil(i / 2); order.push({ x: side * g.faceW * 1.28 * rank * (1 - rank * 0.03) * (1 - 0.25 * ay), y: rank * 6 + rank * rank * 2, s: 1 - rank * 0.06 }); }
  order.sort((a, b) => Math.abs(b.x) - Math.abs(a.x));
  for (const o of order) { ctx.save(); ctx.translate(headX + o.x, g.headY + o.y); ctx.scale(o.s, o.s); ctx.translate(-headX, -g.headY); head3q(ctx, g, d, { ...r, mouth: 0, blink: 0 }, f, r.yaw, headX, 0.82); ctx.restore(); }
}

export function head3q(ctx: Ctx, g: G, d: CharDesign, r: Rig, f0: number, hy: number, hx: number, light: number) {
  const kind = d.head ?? 'human';
  const legacy = { pose: 'stand' as const, expr: r.expr, t: r.t, talk: r.mouth, blink: r.blink > 0.5 };
  if (kind === 'elephant' || kind === 'lion' || kind === 'bird') {
    ctx.save(); ctx.translate(hx, 0);
    const skin = light < 1 ? shade(d.skin, -0.18) : d.skin;
    if (kind === 'elephant') elephantHead(ctx, g, d, skin, legacy, r.t, legacy.blink, light);
    else if (kind === 'lion') lionHead(ctx, g, d, skin, legacy, r.t, legacy.blink, light);
    else birdHead(ctx, g, d, skin, legacy, r.t, legacy.blink, light);
    ctx.restore(); return;
  }
  const f = hy >= 0 ? 1 : -1, ay = Math.min(1, Math.abs(hy));
  const vanara = kind === 'vanara' || kind === 'bear', bear = kind === 'bear';
  const skin = light < 1 ? shade(d.skin, -0.18) : d.skin;
  const fur = light < 1 ? shade(d.fur ?? d.skin, -0.18) : d.fur ?? d.skin;
  const mz = light < 1 ? shade(d.muzzle ?? '#f2dab4', -0.15) : d.muzzle ?? '#f2dab4';
  const y = g.headY, w = g.faceW, h = g.faceH;
  const cx = hx + f * ay * w * 0.24; // features slide toward the facing side
  const fc = d.face ?? {};
  ctx.save();
  // ears: the near ear shows at the back of the head in a three-quarter view
  const earN = hx - f * w * (1 - 0.12 * ay), earF = hx + f * w * (1 - 0.6 * ay);
  if (vanara) {
    for (const [ex, show] of [[earN, true], [earF, ay < 0.45]] as [number, boolean][]) {
      if (!show) continue;
      if (bear) { ctx.fillStyle = fur; ctx.beginPath(); ctx.arc(ex * 0.82 + hx * 0.18, y - h * 0.86, 26, 0, TAU); ctx.fill(); continue; }
      ctx.fillStyle = fur; ctx.beginPath(); ctx.arc(ex + (ex - hx) * 0.18, y - 4, 24, 0, TAU); ctx.fill();
      noInk(() => { ctx.fillStyle = shade(mz, -0.1); ctx.beginPath(); ctx.arc(ex + (ex - hx) * 0.18, y - 4, 12, 0, TAU); ctx.fill(); });
    }
  } else {
    ctx.fillStyle = shade(skin, -0.12);
    ctx.beginPath(); ctx.ellipse(earN, y + 6, 10, 18, -f * 0.15, 0, TAU); ctx.fill();
    if (ay < 0.4) { ctx.beginPath(); ctx.ellipse(earF, y + 6, 10 * (1 - ay), 18, f * 0.15, 0, TAU); ctx.fill(); }
  }
  // face shape: back of the head on the near side, jaw and cheek bulging toward the facing side
  const back = w * (1 + 0.06 * ay), front = w * (1 - 0.1 * ay);
  const L = f > 0 ? back : front, R = f > 0 ? front : back;
  const jaw = f * ay * w * 0.14;
  const facePath = () => {
    ctx.beginPath();
    ctx.moveTo(hx, y - h);
    ctx.bezierCurveTo(hx + R * 0.82, y - h, hx + R * 1.03, y - h * 0.55, hx + R, y - h * 0.05);
    ctx.bezierCurveTo(hx + R * 0.98 + jaw * 0.5, y + h * 0.45, hx + R * 0.62 + jaw, y + h * 0.86, hx + jaw, y + h);
    ctx.bezierCurveTo(hx - L * 0.62 + jaw, y + h * 0.86, hx - L * 0.98 + jaw * 0.5, y + h * 0.45, hx - L, y - h * 0.05);
    ctx.bezierCurveTo(hx - L * 1.03, y - h * 0.55, hx - L * 0.82, y - h, hx, y - h);
    ctx.closePath();
  };
  ctx.fillStyle = (() => { const base = vanara ? fur : skin; const gr = ctx.createRadialGradient(cx - f * w * 0.2, y - h * 0.3, 4, hx, y, h * 1.25); gr.addColorStop(0, shade(base, 0.1)); gr.addColorStop(0.7, base); gr.addColorStop(1, shade(base, -0.16)); return gr; })();
  facePath(); ctx.fill();
  if (vanara) noInk(() => {
    ctx.save(); facePath(); ctx.clip();
    ctx.fillStyle = mz;
    if (bear) { ctx.beginPath(); ctx.ellipse(cx, y + h * 0.45, w * 0.55, h * 0.42, 0, 0, TAU); ctx.fill(); }
    else {
      ctx.beginPath();
      ctx.moveTo(cx, y - h * 0.42);
      ctx.bezierCurveTo(cx + w * 0.35, y - h * 0.62, cx + w * 0.95 * (f > 0 ? 1 - 0.2 * ay : 1), y - h * 0.45, cx + w * 0.84, y + h * 0.05);
      ctx.bezierCurveTo(cx + w * 0.93, y + h * 0.55, cx + w * 0.5, y + h * 0.96, cx, y + h * 0.96);
      ctx.bezierCurveTo(cx - w * 0.5, y + h * 0.96, cx - w * 0.93, y + h * 0.55, cx - w * 0.84, y + h * 0.05);
      ctx.bezierCurveTo(cx - w * 0.95, y - h * 0.45, cx - w * 0.35, y - h * 0.62, cx, y - h * 0.42);
      ctx.fill();
    }
    ctx.restore();
  });
  if (vanara && !bear) {
    // the vanara muzzle: a raised oval around the mouth, outlined, that pushes toward the facing side in a turn
    const mx = cx + f * ay * w * 0.14, my = y + h * 0.56, rx = w * 0.56 * (1 - 0.12 * ay), ry = h * 0.4;
    ctx.fillStyle = (() => { const gr = ctx.createRadialGradient(mx - f * rx * 0.25, my - ry * 0.4, 2, mx, my, rx * 1.1); gr.addColorStop(0, shade(mz, 0.1)); gr.addColorStop(1, shade(mz, -0.08)); return gr; })();
    ctx.beginPath(); ctx.ellipse(mx, my, rx, ry, -f * 0.06 * ay, 0, TAU); ctx.fill();
    noInk(() => { ctx.strokeStyle = INK; ctx.lineWidth = 3.6; ctx.beginPath(); ctx.ellipse(mx, my, rx, ry, -f * 0.06 * ay, 0, TAU); ctx.stroke();
      // the upper lip line meeting the nose (the vanara philtrum)
      ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(mx + f * ay * 4, my - ry * 0.78); ctx.lineTo(mx + f * ay * 4, my - ry * 0.25); ctx.stroke(); });
  }
  ctx.strokeStyle = INK; ctx.lineWidth = 4.5; facePath(); ctx.stroke();
  // beard
  if (fc.beard && fc.beard !== 'none') {
    ctx.fillStyle = fc.beardColor ?? d.hair?.color ?? '#1a1410';
    const len = fc.beard === 'long' ? h * 2.3 : fc.beard === 'pointed' ? h * 1.5 : h * 1.15, nar = fc.beard === 'pointed' ? 0.3 : 0.7;
    ctx.beginPath();
    ctx.moveTo(hx - L * 0.96, y + h * 0.05);
    ctx.bezierCurveTo(hx - L * 0.95, y + h * 0.7, cx - w * nar, y + len * 0.85, cx + jaw * 0.5, y + len);
    ctx.bezierCurveTo(cx + w * nar, y + len * 0.85, hx + R * 0.95, y + h * 0.7, hx + R * 0.96, y + h * 0.05);
    ctx.bezierCurveTo(cx + w * 0.6, y + h * 0.5, cx + w * 0.4, y + h * 0.4, cx, y + h * 0.42);
    ctx.bezierCurveTo(cx - w * 0.4, y + h * 0.4, cx - w * 0.6, y + h * 0.5, hx - L * 0.96, y + h * 0.05);
    ctx.fill();
  }
  const crown = d.crown?.type ?? 'none';
  if (!vanara) { ctx.save(); ctx.translate(hx - f * ay * w * 0.03, 0); ctx.scale(1 + 0.08 * ay, 1); hairCap(ctx, { ...g, headY: y } as G, d, crown); ctx.restore(); }
  // eyes (the far eye foreshortens), pupils look toward the target
  const eyeY = y - h * 0.02;
  const fierce = r.expr === 'angry' || r.expr === 'fierce' || fc.eyes === 'fierce';
  const eyes = vanara ? 'round' : fc.eyes ?? 'almond';
  const nearX = cx - f * w * 0.37 * (1 - 0.08 * ay), farX = cx + f * w * 0.37 * (1 - 0.42 * ay);
  eye3q(ctx, nearX, eyeY, -f as 1 | -1, eyes, r, fierce, 1, light);
  eye3q(ctx, farX, eyeY, f as 1 | -1, eyes, r, fierce, 1 - 0.42 * ay, light);
  // brows
  const browC = vanara ? shade(fur, -0.45) : fc.beardColor && d.build === 'old' ? fc.beardColor : shade(d.hair?.color ?? '#17120e', 0.05);
  noInk(() => {
    ctx.strokeStyle = browC; ctx.lineCap = 'round'; ctx.lineWidth = fc.brows === 'bold' || fierce ? 7 : 5;
    const lift = r.expr === 'surprised' ? -10 : r.expr === 'sad' ? -2 : 0;
    for (const [bx, s, sc] of [[nearX, -f, 1], [farX, f, 1 - 0.42 * ay]] as [number, number, number][]) {
      const by = eyeY - h * 0.27 + lift, inner = bx - s * w * 0.18 * sc, outer = bx + s * w * 0.2 * sc;
      const a = (fierce ? 1 : 0) * 9 + r.brow * 6, sad = r.expr === 'sad' ? 8 : 0;
      ctx.beginPath(); ctx.moveTo(inner, by + a - sad); ctx.quadraticCurveTo(bx, by - 8 + (fierce ? 2 : 0), outer, by - 2 - a * 0.4 + sad); ctx.stroke();
    }
  });
  // nose: a profile line that points toward the facing side
  noInk(() => {
    ctx.strokeStyle = INK; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    if (vanara) { ctx.fillStyle = shade(fur, -0.55); ctx.beginPath(); ctx.ellipse(cx + f * ay * w * (bear ? 0.1 : 0.16), y + h * (bear ? 0.3 : 0.24), w * 0.2, h * 0.09, 0, 0, TAU); ctx.fill(); }
    else {
      const nx = cx + f * ay * w * 0.08;
      ctx.beginPath(); ctx.moveTo(nx - f * 2, eyeY + 6); ctx.quadraticCurveTo(nx + f * (6 + 12 * ay), y + h * 0.22, nx + f * (4 + 10 * ay), y + h * 0.34); ctx.quadraticCurveTo(nx, y + h * 0.4, nx - f * 9, y + h * 0.35); ctx.stroke();
    }
  });
  // moustache
  if (fc.mustache && fc.mustache !== 'none') {
    ctx.fillStyle = fc.beardColor ?? d.hair?.color ?? '#1a1410';
    const my = y + h * 0.47, mw = (fc.mustache === 'thin' ? w * 0.42 : w * 0.56) * (1 - 0.15 * ay), mx = cx + f * ay * w * 0.06;
    ctx.beginPath(); ctx.moveTo(mx, my - 6);
    ctx.quadraticCurveTo(mx + mw * 0.6, my - 10, mx + mw, my + (fc.mustache === 'curled' ? -2 : 6));
    if (fc.mustache === 'curled') ctx.quadraticCurveTo(mx + mw * 1.35, my - 18, mx + mw * 1.15, my - 26);
    ctx.quadraticCurveTo(mx + mw * 0.6, my + 4, mx, my + 2);
    ctx.quadraticCurveTo(mx - mw * 0.6, my + 4, mx - mw, my + (fc.mustache === 'curled' ? -2 : 6));
    if (fc.mustache === 'curled') { ctx.lineTo(mx - mw * 1.15, my - 26); ctx.quadraticCurveTo(mx - mw * 1.35, my - 18, mx - mw, my - 2); }
    ctx.quadraticCurveTo(mx - mw * 0.6, my - 10, mx, my - 6); ctx.fill();
  }
  // mouth (lip sync opens it), tears, tilak, earrings
  mouth3q(ctx, cx + f * ay * w * (vanara && !bear ? 0.14 : 0.06), y + h * (vanara && !bear ? 0.64 : vanara ? 0.62 : 0.6), w * (vanara && !bear ? 0.8 : 1) * (1 - 0.15 * ay), r, !!fc.fangs, vanara);
  if (r.tear > 0) noInk(() => { ctx.fillStyle = `rgba(190,225,255,${0.85 * r.tear})`; for (const ex of [nearX, farX]) { ctx.beginPath(); ctx.ellipse(ex - f * 4, eyeY + 16 + (r.t * 30 % 40), 4, 7, 0, 0, TAU); ctx.fill(); } });
  const ty = y - h * 0.56;
  noInk(() => {
    if (fc.tilak === 'vaishnava') { ctx.strokeStyle = '#f6efe0'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx - 9, ty - 26); ctx.quadraticCurveTo(cx - 7, ty + 16, cx, ty + 22); ctx.quadraticCurveTo(cx + 7, ty + 16, cx + 9, ty - 26); ctx.stroke(); ctx.strokeStyle = '#d42a2a'; ctx.beginPath(); ctx.moveTo(cx, ty - 22); ctx.lineTo(cx, ty + 14); ctx.stroke(); }
    else if (fc.tilak === 'shaiva') { ctx.strokeStyle = 'rgba(246,239,224,0.9)'; ctx.lineWidth = 3.5; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(cx - w * 0.48, ty - 14 + i * 9); ctx.quadraticCurveTo(cx, ty - 18 + i * 9, cx + w * 0.48, ty - 14 + i * 9); ctx.stroke(); } if (!fc.thirdEye) { ctx.fillStyle = '#d42a2a'; ctx.beginPath(); ctx.arc(cx, ty - 5, 5, 0, TAU); ctx.fill(); } }
    else if (fc.tilak === 'dot' || fc.tilak === 'bindi') { ctx.fillStyle = '#d42a2a'; ctx.beginPath(); ctx.arc(cx, fc.tilak === 'bindi' ? eyeY - h * 0.3 : ty + 6, fc.tilak === 'bindi' ? 5 : 6, 0, TAU); ctx.fill(); }
    if (fc.thirdEye) { ctx.fillStyle = '#f6efe0'; ctx.beginPath(); ctx.ellipse(cx, ty + 4, 5, 11, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#c8283c'; ctx.beginPath(); ctx.ellipse(cx, ty + 4, 2.5, 6, 0, 0, TAU); ctx.fill(); }
  });
  if (d.jewelry?.earrings !== false && !vanara) { ctx.fillStyle = goldFill(ctx, earN - 10, y + 20, earN + 10, y + 50, d.jewelry?.gold ?? GOLD); ctx.beginPath(); ctx.arc(earN - f * 2, y + 34, 9, 0, TAU); ctx.fill(); }
  ctx.save(); ctx.translate(hx + f * ay * w * 0.03, 0); ctx.scale(1 - 0.08 * ay, 1); crownOf(ctx, g, d, crown, r.t, light, vanara); ctx.restore();
  ctx.restore();
}

function eye3q(ctx: Ctx, x: number, y: number, s: 1 | -1, kind: string, r: Rig, fierce: boolean, sx: number, light: number) {
  const open = (1 - r.blink) * (r.expr === 'surprised' ? 1.3 : r.expr === 'closed' ? 0 : 1);
  const ew = (kind === 'round' ? 15 : 18) * sx, eh = kind === 'round' ? 13 : fierce ? 7.5 : 9.5;
  ctx.save(); ctx.translate(x, y);
  if (fierce) ctx.rotate(s * -0.12);
  if (open < 0.15) { noInk(() => { ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-ew, 0); ctx.quadraticCurveTo(0, 7, ew, 0); ctx.stroke(); }); ctx.restore(); return; }
  noInk(() => {
    ctx.fillStyle = light < 1 ? '#d8cfc2' : '#fbf5ea';
    ctx.beginPath();
    if (kind === 'round') ctx.ellipse(0, 0, ew, eh * open, 0, 0, TAU);
    else { ctx.moveTo(-ew, 2); ctx.quadraticCurveTo(0, -eh * 1.6 * open, ew, 0); ctx.quadraticCurveTo(0, eh * 1.15 * open, -ew, 2); }
    ctx.fill();
    ctx.save(); ctx.clip();
    const px = r.look[0] * ew * 0.45, py = r.look[1] * eh * 0.4;
    ctx.fillStyle = '#3a2214'; ctx.beginPath(); ctx.ellipse(px, py, eh * (kind === 'round' ? 0.78 : 1.02) * Math.max(0.6, sx), eh * (kind === 'round' ? 0.78 : 1.02), 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#0d0806'; ctx.beginPath(); ctx.arc(px, py, eh * 0.45, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(px - 3, py - 3, 2.4, 0, TAU); ctx.fill();
    // heavy lids: calm, sad, half-blink
    const lid = kind === 'calm' || r.expr === 'calm' ? 0.42 : r.expr === 'sad' ? 0.35 : 0;
    const lidK = Math.max(lid, r.blink > 0 ? 0.55 : 0);
    if (lidK > 0) { ctx.fillStyle = shade(r.expr === 'sad' ? '#7a4a3a' : '#6a3e2c', 0); ctx.globalAlpha = 0.9; ctx.fillRect(-ew - 2, -eh * 2, ew * 2 + 4, eh * 2 * lidK + eh * 0.4); ctx.globalAlpha = 1; }
    ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
    ctx.beginPath();
    if (kind === 'round') ctx.ellipse(0, 0, ew, eh * open, 0, Math.PI * 1.05, Math.PI * 1.95);
    else { ctx.moveTo(-ew - 1, 2); ctx.quadraticCurveTo(0, -eh * 1.6 * open, ew + 3, -1); ctx.lineTo(ew + 7 * s * s, -4); }
    ctx.stroke();
  });
  ctx.restore();
}

function mouth3q(ctx: Ctx, x: number, y: number, w: number, r: Rig, fangs: boolean, wide: boolean) {
  const mw = wide ? w * 0.42 : w * 0.3;
  const e = r.expr;
  const open = Math.max(r.mouth, e === 'surprised' ? 0.75 : e === 'fierce' ? 0.55 : 0);
  noInk(() => {
    ctx.save(); ctx.translate(x, y);
    ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    if (open > 0.06) {
      const ow = mw * (e === 'surprised' ? 0.5 : 0.62 + 0.3 * Math.min(1, open)), oh = 3 + open * 13;
      const smileK = e === 'smile' ? 4 : e === 'angry' || e === 'sad' ? -3 : 0;
      ctx.fillStyle = '#4a1a18';
      ctx.beginPath(); ctx.moveTo(-ow, -smileK * 0.3); ctx.quadraticCurveTo(0, -oh * 0.5 - smileK * 0.3, ow, -smileK * 0.3); ctx.quadraticCurveTo(0, oh + smileK, -ow, -smileK * 0.3); ctx.fill(); ctx.stroke();
      if (open > 0.35) { ctx.fillStyle = '#f6efe0'; ctx.fillRect(-ow * 0.6, -oh * 0.4, ow * 1.2, Math.min(5, oh * 0.25)); }
      if (open > 0.45) { ctx.fillStyle = '#c2525a'; ctx.beginPath(); ctx.ellipse(0, oh * 0.55, ow * 0.45, oh * 0.22, 0, 0, TAU); ctx.fill(); }
    } else if (e === 'smile' || e === 'calm') {
      ctx.beginPath(); ctx.moveTo(-mw, -2); ctx.quadraticCurveTo(0, e === 'smile' ? 11 : 6, mw, -2); ctx.stroke();
    } else if (e === 'angry' || e === 'sad') {
      ctx.beginPath(); ctx.moveTo(-mw, 5); ctx.quadraticCurveTo(0, -4, mw, 5); ctx.stroke();
    } else { ctx.beginPath(); ctx.moveTo(-mw, 0); ctx.quadraticCurveTo(0, 4, mw, 0); ctx.stroke(); }
    if (fangs) { ctx.fillStyle = '#f8f2e4'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * mw * 0.5, -1); ctx.lineTo(s * mw * 0.8, -1); ctx.lineTo(s * mw * 0.65, 13); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
    ctx.restore();
  });
}

/** Height of the drawn character (for framing). */
export const rigHeight = (d: CharDesign) => geom(d.build ?? 'regular').H * (d.height ?? 1);
export const rigFaceY = (d: CharDesign) => geom(d.build ?? 'regular').headY * (d.height ?? 1);
export const rigHand = (d: CharDesign) => geom(d.build ?? 'regular').hand;

function limbPath(x1: number, y1: number, r1: number, x2: number, y2: number, r2: number) {
  const a = Math.atan2(y2 - y1, x2 - x1), n = a + Math.PI / 2, p = new Path2D();
  p.moveTo(x1 + Math.cos(n) * r1, y1 + Math.sin(n) * r1);
  p.lineTo(x2 + Math.cos(n) * r2, y2 + Math.sin(n) * r2);
  p.arc(x2, y2, r2, n, n - Math.PI, true);
  p.lineTo(x1 - Math.cos(n) * r1, y1 - Math.sin(n) * r1);
  p.arc(x1, y1, r1, n + Math.PI, n, true);
  p.closePath();
  return p;
}

const lerpN = (a: number, b: number, k: number) => a + (b - a) * k;
