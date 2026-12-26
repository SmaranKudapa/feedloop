import type { SKRSContext2D } from '@napi-rs/canvas';
import type { Beat } from '../../story/script.js';
import { ITEMS } from '../../story/characters.js';
import { rgba } from './color.js';
import { drawItem, glowCircle } from './items.js';
import { LIB } from './library.js';
import { heldDraw } from './rig.js';

/**
 * Objects in a beat (owner, Dec 9: "a character can hold multiple objects; make sure a character is actually
 * holding the object; objects can be thrown or given to someone else; held with one hand or both").
 * Every object (an item or a prop, built-in or from the story library) has a TRACK: a list of phases over time.
 *   held   in a character's right / left hand or in both hands (the rig draws it in the hand)
 *   move   travelling between two points: thrown on an arc, handed over, flying into a mouth (shrinking)
 *   world  lying on the ground / floating on the water / hanging in the sky at a world position
 *   prop   still the scene prop it started as (drawn by the props pass)
 *   gone   eaten or out of the picture
 * Acts with an "obj" change the track at the word they land on: grab, throw, give, eat, lift, drop.
 */
type Ctx = SKRSContext2D;
export type Hand = 'right' | 'left' | 'both';
export type Pt = { who: string; part: Hand | 'mouth' | 'chest' | 'feet' } | { world: { x: number; y: number; z: number } } | { prop: number };
export type Phase =
  | { t0: number; k: 'held'; who: string; hand: Hand }
  | { t0: number; k: 'move'; from: Pt; to: Pt; dur: number; arc: number; spin: number; shrink?: boolean; splash?: boolean; impact?: boolean }
  | { t0: number; k: 'world'; x: number; y: number; z: number; float?: boolean }
  | { t0: number; k: 'prop'; idx: number }
  | { t0: number; k: 'gone' };
export interface Track { o: string; size: number; phases: Phase[] }

export interface ActorRef { key: string; x: number; z: number; face: number; acts: { act: string; at: number; obj?: string; to?: string }[]; holds: { o: string; hand: Hand; size: number }[] }
export interface PlaceFn { (who: ActorRef, place: string): { x: number; y: number; z: number; water: boolean } }

const isItem = (o: string) => (ITEMS as string[]).includes(o) || LIB.items.has(o);
/** An arrow, built-in or from the story library (fire_arrow). */
export const isArrow = (o: string) => /(^|_)arrow$/.test(o);
const BIG =(o: string, size: number) => !isItem(o) && size >= 0.6 || size >= 1.4;

/** Build the object tracks of a beat from the cast's holds and their object acts. Returns tracks and extra reactions. */
export function buildTracks(beat: Beat, actors: ActorRef[], t0: number, place: PlaceFn): { tracks: Track[]; reactions: { who: string; act: string; at: number }[]; hits: { t: number; amp: number }[] } {
  const tracks: Track[] = [], reactions: { who: string; act: string; at: number }[] = [], hits: { t: number; amp: number }[] = [];
  const at = (tr: Track, t: number) => { let p = tr.phases[0]; for (const q of tr.phases) if (q.t0 <= t) p = q; return p; };
  for (const a of actors) for (const h of a.holds) tracks.push({ o: h.o, size: h.size, phases: [{ t0: -1, k: 'held', who: a.key, hand: h.hand }] });
  const events = actors.flatMap((a) => a.acts.filter((x) => x.obj).map((x) => ({ a, ...x }))).sort((p, q) => p.at - q.at);
  const usedProps = new Set<number>();
  for (const ev of events) {
    const o = ev.obj!;
    // which track: one this character holds, else a scene prop of that kind, else one someone else holds, else a new one
    let tr = tracks.find((x) => x.o === o && (() => { const p = at(x, ev.at - 0.01); return p.k === 'held' && p.who === ev.a.key; })())
      ?? (() => { const idx = beat.props.findIndex((p, i) => p.p === o && !usedProps.has(i)); if (idx < 0) return undefined; usedProps.add(idx); const nt: Track = { o, size: beat.props[idx].size ?? 1, phases: [{ t0: -1, k: 'prop', idx }] }; tracks.push(nt); return nt; })()
      ?? tracks.find((x) => x.o === o);
    if (!tr) {
      // nobody has it yet: a thing to grab lies at the character's feet; anything else starts in their hand
      tr = { o, size: 1, phases: [ev.act === 'grab' || ev.act === 'eat' ? { t0: -1, k: 'world', x: ev.a.x + ev.a.face * 220, y: 0, z: ev.a.z + 40 } : { t0: -1, k: 'held', who: ev.a.key, hand: BIG(o, 1) ? 'both' : 'right' }] };
      tracks.push(tr);
    }
    const cur = at(tr, ev.at - 0.01);
    const fromPt = (): Pt => cur.k === 'held' ? { who: cur.who, part: cur.hand } : cur.k === 'prop' ? { prop: cur.idx } : cur.k === 'world' ? { world: { x: cur.x, y: cur.y, z: cur.z } } : { who: ev.a.key, part: 'right' };
    const hand: Hand = BIG(o, tr.size) ? 'both' : 'right';
    switch (ev.act) {
      case 'grab': case 'catch':
        tr.phases.push({ t0: ev.at - 0.12, k: 'move', from: fromPt(), to: { who: ev.a.key, part: hand }, dur: 0.22, arc: 0, spin: 0 }, { t0: ev.at + 0.1, k: 'held', who: ev.a.key, hand });
        break;
      case 'lift':
        if (cur.k !== 'held' || cur.who !== ev.a.key) tr.phases.push({ t0: ev.at - 0.3, k: 'move', from: fromPt(), to: { who: ev.a.key, part: 'both' }, dur: 0.25, arc: 0, spin: 0 });
        tr.phases.push({ t0: ev.at - 0.05, k: 'held', who: ev.a.key, hand: 'both' });
        break;
      case 'eat': {
        // eating FROM something (a basket of berries, a pot of sweets, a fruit someone else holds): one bite-sized piece
        // goes to the mouth and the thing itself stays where it is (owner, Dec 10: a basket must never fly into a mouth).
        // The piece comes out of the eater's own container, or from their hand when the container is someone else's.
        const container = BIG(o, tr.size) || (cur.k === 'held' && cur.who !== ev.a.key) || (cur.k === 'held' && cur.hand === 'both') || (!isItem(o) && tr.size >= 0.25 && /basket|pot|bowl|plate|tray|jar|sack|kalash/.test(o));
        if (container) {
          const mine = cur.k === 'held' && cur.who === ev.a.key;
          tracks.push({ o: `__piece:${o}`, size: 1, phases: [{ t0: -1, k: 'gone' }, { t0: ev.at - 0.18, k: 'move', from: mine ? fromPt() : { who: ev.a.key, part: 'right' }, to: { who: ev.a.key, part: 'mouth' }, dur: 0.3, arc: 0, spin: 0, shrink: true }, { t0: ev.at + 0.12, k: 'gone' }] });
          break;
        }
        tr.phases.push({ t0: ev.at - 0.1, k: 'move', from: fromPt(), to: { who: ev.a.key, part: 'mouth' }, dur: cur.k === 'held' ? 0.35 : 0.7, arc: 0, spin: 0, shrink: true }, { t0: ev.at + (cur.k === 'held' ? 0.25 : 0.6), k: 'gone' });
        break;
      }
      case 'give': {
        const to = actors.find((x) => x.key === ev.to);
        if (!to) break;
        const h2: Hand = BIG(o, tr.size) ? 'both' : 'right';
        tr.phases.push({ t0: ev.at, k: 'move', from: fromPt(), to: { who: to.key, part: h2 }, dur: 0.45, arc: 0.05, spin: 0 }, { t0: ev.at + 0.45, k: 'held', who: to.key, hand: h2 });
        if (!to.acts.some((x) => Math.abs(x.at - ev.at) < 0.8)) reactions.push({ who: to.key, act: 'catch', at: ev.at + 0.35 });
        break;
      }
      case 'drop':
        tr.phases.push({ t0: ev.at, k: 'move', from: fromPt(), to: { who: ev.a.key, part: 'feet' }, dur: 0.3, arc: 0, spin: 1.5 }, { t0: ev.at + 0.3, k: 'world', x: ev.a.x + ev.a.face * 120, y: 0, z: ev.a.z + 30 });
        break;
      case 'throw': case 'throw2': case 'shoot': {
        const target = actors.find((x) => x.key === ev.to);
        if (target) {
          const dist = Math.abs(target.x - ev.a.x) + Math.abs(target.z - ev.a.z) * 0.5;
          const dur = Math.max(0.28, Math.min(0.8, dist / 3200));
          tr.phases.push({ t0: ev.at, k: 'move', from: fromPt(), to: { who: target.key, part: 'chest' }, dur, arc: 0.12, spin: isItem(o) ? 0 : 3, impact: true },
            // an arrow that hits stays in the body (the engine draws it there), anything else, or a blocked one, drops to the ground
            isArrow(o) && !target.acts.some((x) => x.act === 'block' || x.act === 'catch') ? { t0: ev.at + dur, k: 'gone' } : { t0: ev.at + dur, k: 'world', x: target.x - ev.a.face * 160, y: 0, z: target.z + 20 });
          if (!target.acts.some((x) => ['fall', 'recoil'].includes(x.act) && Math.abs(x.at - (ev.at + dur)) < 0.6)) reactions.push({ who: target.key, act: 'recoil', at: ev.at + dur });
          hits.push({ t: ev.at + dur, amp: 14 });
        } else {
          const pl = place(ev.a, ev.to ?? 'far');
          const dist = Math.hypot(pl.x - ev.a.x, pl.z - ev.a.z);
          const dur = Math.max(0.35, Math.min(1.1, dist / 3000));
          tr.phases.push({ t0: ev.at, k: 'move', from: fromPt(), to: { world: pl }, dur, arc: 0.28, spin: isItem(o) ? 0 : 2.5, splash: pl.water },
            pl.y < -900 ? { t0: ev.at + dur, k: 'gone' } : { t0: ev.at + dur, k: 'world', x: pl.x, y: 0, z: pl.z, float: pl.water });
        }
        break;
      }
    }
  }
  void t0;
  return { tracks, reactions, hits };
}

/** The phase of a track at time t (and how far into a move). */
export function phaseAt(tr: Track, t: number): { p: Phase; u: number } {
  let p = tr.phases[0];
  for (const q of tr.phases) if (q.t0 <= t) p = q;
  return { p, u: p.k === 'move' ? Math.max(0, Math.min(1, (t - p.t0) / p.dur)) : 0 };
}

/** Draw a free object (flying, handed over, lying in the world) centred at a screen point. */
export function drawObject(ctx: Ctx, o: string, x: number, y: number, scale: number, rot: number, t: number, alpha = 1) {
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate(rot);
  if (o.startsWith('__piece:')) { pieceOf(ctx, o.slice(8), scale); ctx.restore(); return; }
  if (isItem(o)) { ctx.translate(0, 120 * scale); drawItem(ctx, o as never, scale, t); }
  else heldDraw.prop?.(ctx, o, scale, t);
  ctx.restore();
}
/** One bite-sized piece of a container's contents (a berry from the basket): coloured like the smallest round part of
 *  the container's own drawing, which for a basket of fruit is the fruit. */
function pieceOf(ctx: Ctx, container: string, scale: number) {
  const shapes = (LIB.props.get(container) as { shapes?: { t: string; rx?: number; ry?: number; r?: number; fill?: string }[] } | undefined)?.shapes ?? [];
  const round = shapes.filter((q) => (q.t === 'ellipse' || q.t === 'circle') && q.fill && q.fill.startsWith('#')).sort((a, b) => (a.rx ?? a.r ?? 0) * (a.ry ?? a.r ?? 0) - (b.rx ?? b.r ?? 0) * (b.ry ?? b.r ?? 0));
  const fill = round[0]?.fill ?? '#c8352a', r = 34 * scale + 2;
  ctx.fillStyle = fill; ctx.strokeStyle = '#1c1612'; ctx.lineWidth = Math.max(1.5, 5 * scale);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.arc(-r * 0.35, -r * 0.35, r * 0.3, 0, Math.PI * 2); ctx.fill();
}

/** A splash on the water where something lands. */
export function splash(ctx: Ctx, x: number, y: number, s: number, u: number) {
  if (u <= 0 || u >= 1) return;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.strokeStyle = rgba('#ffffff', 0.8 * (1 - u)); ctx.lineWidth = 6 * s + 1;
  for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.ellipse(x, y, (120 + u * 520 + k * 90) * s, (30 + u * 110 + k * 24) * s, 0, 0, Math.PI * 2); ctx.stroke(); }
  ctx.fillStyle = rgba('#ffffff', 0.7 * (1 - u));
  for (let k = 0; k < 14; k++) { const a = -Math.PI * (0.1 + 0.8 * (k / 13)), r = (80 + u * 420) * s; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r * 1.4 - Math.sin(u * Math.PI) * 160 * s, 10 * s + 2, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
export function impactFlash(ctx: Ctx, x: number, y: number, s: number, u: number) {
  if (u <= 0 || u >= 1) return;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter';
  glowCircle(ctx, x, y, 360 * s * (0.5 + u), '#fff2c8', 0.9 * (1 - u));
  ctx.restore();
}
