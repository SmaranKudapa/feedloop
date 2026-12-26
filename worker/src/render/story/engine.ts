import { createCanvas, type Canvas, type SKRSContext2D } from '@napi-rs/canvas';
import type { CharDesign } from '../../story/characters.js';
import { CLEAN_SHOT, POS_X, PLACES, type Beat, type CastSlot, type PathStop, type Shot, type Story } from '../../story/script.js';
import type { Competitor, SimSpec, SoundEvent } from '../types.js';
import { mix, rgba, shade } from './color.js';
import { actorRig, actHit, type Action, type ActorPlan, type Stance } from './acting.js';
import { bolt, drawFx, fireRow, lightStream } from './fx.js';
import { drawItem, glowCircle } from './items.js';
import { caption, drawCard, partChip, phrases, title } from './overlay.js';
import { checkPose } from './posecheck.js';
import { DECKS, drawChariot, drawProp } from './props.js';
import { drawCoils } from './creatures.js';
import { drawRig, itemsFor, rigFaceY, rigHeight } from './rig.js';
import { drawBack, drawFront, layer, PALETTES, view, type Pal } from './scenes.js';
import { setOpts } from './sets.js';
import { isBaby, LIB } from './library.js';
import { DEPTH, DIST, frame, glide, H, mixCam, project, pushed, W, type Cam } from './stage.js';
import { registerStoryFonts } from './fonts.js';
import { drawCrowd } from './crowd.js';
import { buildTracks, drawObject, impactFlash, isArrow, phaseAt, splash, type Pt, type Track } from './objects.js';
import { HANDS } from './rig.js';
import { propHeight } from './props.js';

/**
 * Guru Tales story engine v2. Plays a narrated script (story/script.ts) as an animated film:
 *  - characters are rigged puppets (rig.ts) that act (acting.ts): they walk to their marks, turn to whoever they
 *    talk to, point, gesture, strike, gasp and bow on the words of the narration, blink and breathe;
 *  - the stage is in perspective (stage.ts): people stand at depths, the camera has a height and a lens, and
 *    every beat is a SHOT (establishing, two-shot, over-the-shoulder, close, extreme close, low and high angles,
 *    push-ins, crane reveals, tracking) with a slow push during holds and kicks on impacts;
 *  - close shots blur the background (depth of field), far things are hazed, grand moments get light columns,
 *    cosmic swirls and god rays, and the whole frame is graded to the mood.
 * Each beat lasts exactly as long as its narration. Same scene -> cut (or glide when the shot barely changes),
 * new scene -> a short crossfade. Implements the small sim interface render.ts expects (t, step, draw, events).
 */
type Ctx = SKRSContext2D;
const TR = 0.45; // crossfade seconds between scenes
const GLIDE = 0.75; // glide seconds between similar shots
const PROJ = 0.75; // seconds an arrow or discus takes from the archer to the target (they stand far apart)
const FPS = 30;
const CHARIOT_DECK = 300;
const BACK_ROW = 650; // the second row of a bigger group (DEPTH.mid) // height of a chariot's floor (world units at size 1)
export interface Timed { start: number; dur: number; words: [string, number, number][] }
interface Seg { a: number; b: number; beat: Beat; timed: Timed; i: number; actors: Actor[]; evT: number; projDur: number; glideIn: boolean; tracks: Track[]; proj?: { from: string; to: string; t0: number; dur: number }; propLay: PropLay[]; splashes?: { t: number; x: number; z: number }[]; cut?: { t: number; shot: Shot; focus?: string }; lunges?: { a: Actor; tg: Actor; t0: number; t1: number; back: number }[] }
/** Where a beat prop really stands: x, depth z (0 = the cast's row), and the character riding in it (a chariot). */
interface PropLay { x: number; z: number; on?: string; wraps?: string; rider?: string; face?: number; size?: number; long?: boolean }
interface Actor {
  slot: CastSlot; d: CharDesign; x: number; z: number; size0: number; size1: number;
  plan: ActorPlan; lift: (t: number) => number; xAt: (t: number) => number | null; alpha: (t: number) => number; glow: (t: number) => number;
  airborne: (t: number) => boolean; enterT: number; flyFrom?: number; flyTo?: number; stepTo?: number;
  zAt?: (t: number) => number; wet?: boolean; // jumping into the water: how far out, and hidden below the surface
  rot?: (t: number) => number; sizeK?: (t: number) => number; // free movement (cast path)
  arrows?: { t0: number; front: boolean }[]; // arrows lodged in the body, from when, and whether they came from the side they face
  deck?: number; // standing in a chariot: the height of its floor
}
interface Drawn { a: Actor; x: number; z: number; size: number; lift: number; alpha: number; sx: number; sy: number; s: number; f: number }

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x: number) => { const u = clamp(x); return u * u * (3 - 2 * u); };
const easeOut = (x: number) => 1 - (1 - clamp(x)) ** 3;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const norm = (w: string) => w.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '');
/** Did the plan itself put this character on the left or right (not the middle, not an automatic spread)? */
const sided = (c: CastSlot) => !c.spread && Math.abs(typeof c.at === 'number' ? c.at * 500 : POS_X[c.at ?? 'center']) > 40;
const RAISED: Stance[] = ['raise', 'hold_up', 'carry', 'fly', 'fight'];
const TIGHT = new Set(['medium', 'close', 'extreme', 'two', 'track']);
const SOLO = new Set(['close', 'extreme', 'medium', 'low', 'reveal', 'track']);
/** How long the title shows at the start, and how fast the opening shot pushes in (Dec 22 2026: no still title card). */
const TITLE_SEC = 2.6, OPEN_PUSH = 0.035;
const MOVING = new Set(['push_in', 'pull_out', 'reveal', 'track', 'flyover']);
const DOF: Record<string, number> = { close: 7, extreme: 9, medium: 3.5, two: 2.5, track: 3, low: 1.5 };

export class StorySim {
  t = 0;
  events: SoundEvent[] = [];
  finished = false;
  finishT = Infinity;
  winner: Competitor | null = null;
  thumbT: number;
  private segs: Seg[];
  private cache: { i: number; canvas: Canvas } | null = null;
  private poseLog: string[] = [];
  private back = createCanvas(W / 2, H / 2);
  private lay = createCanvas(W, H);
  private qa: { framed: number; captions: number; pose: number; clear: number };
  private hits: { t: number; amp: number }[] = [];
  private mir: boolean[] = [];

  constructor(public spec: SimSpec, private story: Story, timed: Timed[], private total: number, private roster: Map<string, CharDesign>, private env?: { fps: number; v: Float32Array }) {
    registerStoryFonts();
    // clean shots only (owner, Dec 14 2026): older plans' flyovers, low/high angles, cranes and extreme close-ups are
    // drawn with the nearest clean shot; at most 3 acts per character (no acting for its own sake)
    this.segs = story.beats.map((b0, i) => {
      const beat: Beat = { ...b0, shot: CLEAN_SHOT[b0.shot] ?? 'wide', cast: b0.cast.map((c) => ({ ...c, act: (c.act ?? []).slice(0, 3), path: c.path && c.path.some((q) => (q.y ?? 0) < -0.02) && !c.path.some((q) => q.into) && b0.cast.length > 1 ? c.path.map((q) => ({ ...q, size: q.size && Math.min(1.5, q.size) })) : c.path })) }; // a giant rising beside people is at most 1.5 times their size, or they shrink to dots
      return { beat, timed: timed[i], i, a: i === 0 ? 0 : Math.max(0, timed[i].start - 0.2), b: 0, actors: [], evT: 0, projDur: PROJ, glideIn: false, tracks: [], propLay: [] };
    });
    this.segs.forEach((s, i) => { s.b = i < this.segs.length - 1 ? this.segs[i + 1].a : total; });
    this.sceneRoles();
    this.plan();
    this.planCuts();
    this.lodge();
    this.thumbT = this.pickThumb();
    this.buildSound();
    this.qa = this.measure();
  }

  outroSec() { return 0; }
  step(dt: number) {
    this.t += dt;
    if (!this.finished && this.t >= this.total - 1e-6) { this.finished = true; this.finishT = this.total; }
  }
  /** Where and when a check failed, in words (who is cut off or overlapping, in which beat). */
  notes() { return [...this.poseLog]; }
  /** Who can really be seen in a beat: inside the picture and not faded, at some moment of it. */
  showing(beat: number): string[] {
    const seen = new Set<string>();
    for (const s of this.segs.filter((x) => x.i === beat)) for (const k of [0.1, 0.35, 0.6, 0.95]) {
      const tt = s.a + (s.b - s.a) * k, eff = this.eff(s, tt), two = this.pairOf(s, eff);
      for (const d of this.placed(s, this.camAt(s.i, tt), tt)) {
        if (two && !two.has(d.a)) continue;
        if (SOLO.has(eff.shot) && d.a.slot.c !== eff.focus && s.actors.length > 1) continue;
        const face = d.sy + (rigFaceY(d.a.d) - d.lift) * d.s;
        if (d.alpha > 0.3 && d.sx > 0 && d.sx < W && face > 0 && face < 1700) seen.add(d.a.slot.c);
      }
    }
    return [...seen];
  }
  qaSummary() {
    return [
      { key: 'story_framed', label: 'Characters fully inside the frame', value: this.qa.framed, min: 0.95 },
      { key: 'story_captions_fit', label: 'Caption lines fit the screen', value: this.qa.captions },
      { key: 'story_pose_ok', label: 'Character frames with physically possible poses and held objects in hand', value: this.qa.pose, min: 0.97 },
      { key: 'story_clear', label: 'Frames where no character overlaps or hides another', value: this.qa.clear, min: 0.95 },
    ];
  }

  // ------------------------------------------------------------ planning (once): marks, walks, acts on words
  /** Beats grouped into scenes (a run of beats in the same place). */
  private scenes() {
    const runs: Seg[][] = [];
    for (const s of this.segs) { const prev = runs[runs.length - 1]; if (prev && prev[0].beat.scene === s.beat.scene) prev.push(s); else runs.push([s]); }
    return runs;
  }
  /**
   * Who matters in each scene (owner, Dec 15 2026), and who holds their own weapons in each beat (Dec 26 2026):
   * - a character's signature objects (bow, mace, flute) are in hand only in a beat whose plan arms them: "armed", a bow
   *   drawn or shot, a weapon raised or thrown, an arrow, discus or lightning they send. A strike, a block, a fighting
   *   stance or a battlefield alone is bare-handed, and nothing carries over from other beats.
   *   Upper hands of many-armed gods keep their emblems (that is the form, not something carried).
   * - the people who matter (speak, are spoken to, act, are the focus, send or take an event) stand in front.
   */
  private matters = new Map<number, Set<string>>();
  private sceneRoles() {
    const armed = (c: CastSlot, b: Beat) => !!c.armed || !!c.hold || c.pose === 'bow_draw' || !!c.act?.some((q) => q.do === 'shoot' || q.do === 'raise_weapon' || (q.do === 'throw' && !q.obj))
      || (b.event?.from === c.c && ['arrow', 'chakra', 'lightning'].includes(b.event.kind));
    for (const run of this.scenes()) {
      const key = new Set<string>();
      for (const s of run) {
        const b = s.beat;
        if (b.focus) key.add(b.focus);
        if (b.with && b.shot === 'two') key.add(b.with);
        if (b.speaker) key.add(b.speaker);
        if (b.event?.from) key.add(b.event.from);
        if (b.event?.to) key.add(b.event.to);
        for (const c of b.cast) {
          if (c.speaking || c.act?.length || c.holds?.length || c.move || c.c === b.speaker || (c.face && b.cast.some((o) => o.c === c.face))) { key.add(c.c); if (c.face) key.add(c.face); }
        }
      }
      for (const s of run) {
        this.matters.set(s.i, key);
        s.beat.cast = s.beat.cast.map((c) => armed(c, s.beat) ? c : { ...c, hold: { r: 'none' as never, l: 'none' as never } });
      }
    }
  }
  private x0(s: CastSlot) { return typeof s.at === 'number' ? s.at * 500 : POS_X[s.at ?? 'center']; }
  /**
   * Screen direction (the 180° rule): once a character has a side of the screen, it keeps it. A beat whose plan gives no
   * sides and that would put the characters on the wrong ones is mirrored as a whole. Planned sides and paths are never turned.
   */
  private sideOf = new Map<string, number>();
  private camps = new Map<number, Map<string, number>>();
  private sidesFor() {
    const sides = new Map<string, number>(), mir: boolean[] = [];
    for (const s of this.segs) {
      const placed = s.beat.cast.map((c) => ({ c: c.c, x: this.x0(c) })).filter((q) => Math.abs(q.x) > 40);
      let agree = 0, clash = 0;
      for (const q of placed) { const sd = sides.get(q.c); if (sd) { if (Math.sign(q.x) === sd) agree++; else clash++; } }
      // sides the plan gives itself always stay (Dec 26 2026): only a beat whose places were spread out automatically is turned round
      const given = s.beat.cast.some((c) => sided(c) || c.path?.some((q) => q.x !== undefined));
      const m = !given && clash > agree;
      mir.push(m);
      for (const q of placed) if (!sides.has(q.c)) sides.set(q.c, Math.sign(q.x) * (m ? -1 : 1));
    }
    this.sideOf = sides;
    return mir;
  }
  private wordTime(s: Seg, word: string | undefined, used: Set<number>) {
    if (!word) return null;
    const w = norm(word);
    if (!w) return null;
    const ws = s.timed.words;
    for (let k = 0; k < ws.length; k++) if (!used.has(k) && (norm(ws[k][0]) === w || norm(ws[k][0]).startsWith(w) || (w.length > 3 && norm(ws[k][0]).includes(w)))) { used.add(k); return ws[k][1]; }
    return null;
  }

  /**
   * ONE clean row (owner, Dec 14 2026: "the positioning of characters makes the video extremely hard to follow ... why
   * are the characters so close together?"). Everyone on the ground stands side by side at the front of the stage, a
   * body's width apart, in the left-to-right order the plan gave them; nobody stands behind or in front of anyone, so
   * nobody overlaps or hides anyone. Flyers keep their own x; a small floating vision stays behind the row.
   */
  private layout(s: Seg, M: number) {
    const out = new Map<string, { x: number; z: number }>();
    const row: { c: CastSlot; x: number; w: number; k: number }[] = [];
    // a chariot crew (warrior + charioteer) takes one wide place in the row; placeProps puts them in the car
    const crews = new Map<string, string>();
    for (const p of s.beat.props) if (p.p === 'chariot' && p.riders?.length === 2 && !p.move && p.riders.every((r) => s.beat.cast.some((c) => c.c === r))) crews.set(p.riders[1], p.riders[0]);
    s.beat.cast.forEach((c, k) => {
      if (!this.roster.has(c.c) || crews.has(c.c)) return;
      const x0 = M * this.x0(c);
      if (c.move === 'float' && (c.size ?? 1) < 0.8) { out.set(c.c, { x: x0, z: DEPTH.mid }); return; }
      if (['fly_across', 'fly_in', 'rise'].includes(c.move ?? '') || c.pose === 'fly') { out.set(c.c, { x: x0, z: 0 }); return; }
      const sz = Math.max(0.6, c.size ?? 1), d = this.roster.get(c.c)!;
      // room for what sticks out: many heads, an arm held out (a drawn bow, a point), and a ranged fight's distance
      const heads = (d.extras?.heads ?? 1) > 1 ? 1.7 : 1, reach = ['bow_draw', 'point', 'fight', 'arms_out', 'explain'].includes(c.pose ?? '') || c.act?.some((q) => ['shoot', 'point', 'reach', 'strike', 'throw', 'raise_weapon'].includes(q.do)) ? 220 : 0;
      const both = !['two', 'medium', 'close'].includes(s.beat.shot) || s.beat.cast.length === 2; // a shot that leaves the archer out doesn't push the others apart
      const ranged = both && ['arrow', 'chakra'].includes(s.beat.event?.kind ?? '') && (s.beat.event?.from === c.c || s.beat.event?.to === c.c) ? 380 : 0;
      const crew = [...crews.values()].includes(c.c) ? 520 * sz : 0;
      row.push({ c, x: x0, k, w: ((c.pose === 'lie' || c.act?.some((q) => q.do === 'fall') ? Math.min(820, 470 / Math.max(0.6, rigHeight(d) / 900) + 130) : 470 * heads) * sz + 110) * Math.max(0.62, Math.min(1.1, rigHeight(d) / 900)) + reach + ranged + crew });
    });
    // sides (owner, Dec 14 2026: "if A and B are fighting against C, B should be on the side of A", in conversations
    // too): who opposes or addresses whom decides the camps; allies stand together on their side, nobody stands
    // between two people facing off, and a little more room separates the two camps
    // within a scene everyone keeps the camp they had in its earlier beats
    const prevSeg = this.segs[s.i - 1], memo = prevSeg && prevSeg.beat.scene === s.beat.scene ? this.camps.get(prevSeg.i) : undefined;
    const camp = new Map<string, number>([...(memo ?? new Map<string, number>())].filter(([k, v]) => v !== 0 && s.beat.cast.some((c) => c.c === k)));
    this.camps.set(s.i, camp);
    // a side the plan gives wins over the earlier beats and over the grouping below
    const fixed = new Set(row.filter((r) => sided(r.c)).map((r) => r.c.c));
    for (const r of row) if (fixed.has(r.c.c)) camp.set(r.c.c, Math.sign(r.x));
    const target = (c: CastSlot) => {
      const t = new Set<string>();
      if (c.face && this.roster.has(c.face)) t.add(c.face);
      for (const q of c.act ?? []) if (q.to && this.roster.has(q.to)) t.add(q.to);
      if (s.beat.event?.from === c.c && s.beat.event.to) t.add(s.beat.event.to);
      if (s.beat.event?.to === c.c && s.beat.event.from) t.add(s.beat.event.from);
      return [...t].filter((k) => k !== c.c && s.beat.cast.some((o) => o.c === k));
    };
    // two-colour the "faces off / talks to" graph: people linked are on opposite sides, people linked to the same
    // person are on the same side; each connected group is turned to agree best with the planned left/right marks
    const keys = row.map((r) => r.c.c), adj = new Map<string, Set<string>>(keys.map((k) => [k, new Set<string>()]));
    for (const r of row) for (const k of target(r.c)) if (adj.has(k)) { adj.get(r.c.c)!.add(k); adj.get(k)!.add(r.c.c); }
    for (const k0 of keys) {
      if (camp.has(k0) || !adj.get(k0)!.size) continue;
      const col = new Map<string, number>([[k0, 1]]), queue = [k0];
      let ok = true;
      while (queue.length) { const u = queue.shift()!; for (const v of adj.get(u)!) { if (!col.has(v)) { col.set(v, -col.get(u)!); queue.push(v); } else if (col.get(v) === col.get(u)) ok = false; } }
      if (!ok) { for (const k of col.keys()) if (!fixed.has(k)) camp.set(k, 0); continue; } // a three-way tangle: keep the planned order
      const vote = [...col].reduce((m, [k, c]) => { const r = row.find((q) => q.c.c === k)!; return m + c * (Math.sign(r.x) || this.sideOf.get(k) || 0); }, 0);
      const flip = vote < 0 || (vote === 0 && (this.sideOf.get(k0) ?? -1) < 0) ? -1 : 1;
      for (const [k, c] of col) if (!fixed.has(k)) camp.set(k, c * flip);
    }
    const offs = [...camp.values()].some((v) => v > 0) && [...camp.values()].some((v) => v < 0);
    // the rest (not facing anyone) keep their planned side; in the middle they join the side they keep in the video
    for (const r of row) if (!camp.has(r.c.c)) camp.set(r.c.c, Math.sign(r.x) || (offs ? this.sideOf.get(r.c.c) || -1 : 0));
    const facingOff = offs;
    row.sort((p, q) => (facingOff ? (camp.get(p.c.c) ?? 0) - (camp.get(q.c.c) ?? 0) : 0) || p.x - q.x || p.k - q.k);
    // a bigger group (4+) where only some matter: the others stand in a second row behind, in the gaps between the
    // people in front (perspective with a reason, owner Dec 15 2026); a small group or one where everyone matters is one row
    const key = this.matters.get(s.i) ?? new Set<string>();
    const front = row.filter((r) => key.has(r.c.c)), back = row.filter((r) => !key.has(r.c.c));
    const twoRows = row.length >= 4 && front.length >= 1 && back.length >= 2;
    const lineUp = twoRows ? front : row;
    if (lineUp.length === 1) out.set(lineUp[0].c.c, { x: Math.max(-260, Math.min(260, lineUp[0].x)), z: 0 });
    else if (lineUp.length > 1) {
      const total = lineUp.reduce((m, r) => m + r.w, 0), mean = lineUp.reduce((m, r) => m + r.x, 0) / lineUp.length;
      const GAP = 240, split = facingOff ? lineUp.findIndex((r) => (camp.get(r.c.c) ?? 0) > 0) : -1, gap = split > 0 ? GAP : 0;
      let cur = Math.max(-200, Math.min(200, mean * 0.5)) - (total + gap) / 2;
      lineUp.forEach((r, j) => { if (j === split && split > 0) cur += GAP; out.set(r.c.c, { x: cur + r.w / 2, z: 0 }); cur += r.w; });
    }
    if (twoRows) {
      // gaps between the front people (and beyond each end), as screen positions; a back-row spot at depth z lands
      // on that screen position when pushed out from the row's centre by the perspective ratio
      const fx = lineUp.map((r) => ({ x: out.get(r.c.c)!.x, w: r.w })), c0 = (fx[0].x + fx[fx.length - 1].x) / 2, k = (BACK_ROW + DIST) / DIST;
      const gaps: number[] = [];
      for (let j = 0; j + 1 < fx.length; j++) gaps.push((fx[j].x + fx[j + 1].x) / 2);
      for (let j = 1; gaps.length < back.length; j++) { gaps.push(fx[fx.length - 1].x + fx[fx.length - 1].w * (j - 0.5) * 0.75 + 150); if (gaps.length < back.length) gaps.push(fx[0].x - fx[0].w * (j - 0.5) * 0.75 - 150); }
      const spots = gaps.slice(0, back.length).sort((p, q) => p - q);
      back.forEach((r, j) => out.set(r.c.c, { x: c0 + (spots[j] - c0) * k, z: BACK_ROW }));
    }
    for (const [driver, warrior] of crews) { const w = out.get(warrior); if (w) out.set(driver, { ...w }); }
    return out;
  }

  /**
   * Where the beat's props stand, so the set makes sense (owner, Dec 14 2026: "if it's a chariot why are they even
   * standing on a platform?"): a chariot at a standing warrior's mark carries him (he stands IN it, on its floor, the
   * front rail over his legs, facing the way he faces); any other ground prop that nobody uses stands behind the row
   * (a parked chariot, a throne, a tree), never in front of a body. Props someone grabs, eats or lifts stay on their mark.
   */
  /**
   * Nobody ends up inside somebody else (owner, Dec 25 2026: make sure it can't happen again). Later steps move people (a walk to
   * someone, a giant, a landing), so the row is spread out once more at the end: everyone keeps their order and gets their own room.
   */
  private apart(s: Seg) {
    const meets = new Set(s.actors.flatMap((a) => (a.slot.act ?? []).filter((x) => x.do === 'step_on' && x.to).flatMap((x) => [a.slot.c, x.to!])));
    const fixed = (a: Actor) => a.deck !== undefined; // aboard a chariot or on a serpent: the others make room
    const row = s.actors.filter((a) => a.z === 0 && !a.slot.path && !meets.has(a.slot.c) && a.plan.stance !== 'fly' && !['fly_across', 'exit_left', 'exit_right'].includes(a.slot.move ?? ''));
    if (row.length < 2) return;
    const half = (a: Actor) => (fixed(a) ? 330 : a.plan.stance === 'lie' ? 470 : 200) * a.size1, from = (a: Actor) => a.plan.walk?.from ?? a.x;
    row.sort((p, q) => p.x - q.x || from(p) - from(q));
    const x = row.map((a) => a.x);
    for (let n = 0; n < 40; n++) { let moved = false; for (let i = 1; i < row.length; i++) { const fa = fixed(row[i - 1]), fb = fixed(row[i]); if (fa && fb) continue; const need = half(row[i - 1]) + half(row[i]) + 20, gap = x[i] - x[i - 1]; if (gap < need - 1) { const d = need - gap; if (!fa) x[i - 1] -= fb ? d : d / 2; if (!fb) x[i] += fa ? d : d / 2; moved = true; } } if (!moved) break; }
    row.forEach((a, i) => { const dx = x[i] - a.x, was = a.xAt; if (Math.abs(dx) < 1) return; a.x = x[i]; a.xAt = (t) => { const v = was(t); return v === null ? null : v + dx; }; if (a.plan.walk) a.plan.walk = { ...a.plan.walk, to: x[i] }; });
  }

  private placeProps(s: Seg): PropLay[] {
    const M = this.mir[s.i] ? -1 : 1, riders = new Set<Actor>();
    const STANDING = new Set(['stand', 'hips', 'bow_draw', 'fight', 'raise', 'point', 'explain', 'bless', 'cross', 'hold_up', 'arms_out', 'chest', 'think', 'namaste']);
    return s.beat.props.map((p) => {
      const x = M * (typeof p.at === 'number' ? p.at * 500 : POS_X[p.at ?? 'center']);
      if (p.high || p.on || p.move) return { x, z: 0 };
      // a serpent wound around someone: it is where they are
      const held = p.wraps && p.p === 'serpent' ? s.actors.find((a) => a.slot.c === p.wraps) : undefined;
      if (held) held.plan.walk = undefined;
      if (held) return { x: held.x, z: held.z, wraps: held.slot.c, size: held.size1 };
      // someone standing ON it (Krishna on Kaliya's hoods, a god on a lotus): the thing goes under their feet
      const deck = DECKS[p.p], top = deck ? s.actors.find((a) => (p.riders ?? []).includes(a.slot.c)) : undefined;
      if (deck && top) {
        const size = p.size ?? 1, base = top.lift;
        riders.add(top); top.deck = deck * size; top.plan.walk = undefined; top.plan.float = false; top.z = 0;
        top.lift = (t) => base(t) + deck * size / top.size1;
        return { x: top.x, z: 0, on: top.slot.c, size };
      }
      if (s.actors.some((a) => a.slot.act?.some((q) => q.obj === p.p) || a.slot.holds?.some((h) => h.o === p.p))) return { x, z: 0 };
      // somebody rises out of the fire: the altar is right under them
      const riser = p.p === 'yagna' ? s.actors.find((a) => a.slot.path?.some((q) => (q.y ?? 0) < -0.02) && !a.wet) : undefined;
      if (riser) return { x: riser.xAt(s.b) ?? riser.x, z: 40, size: p.size ?? 1 };
      if (p.p === 'chariot') {
        // the warrior the plan put at the chariot's own mark, else the nearest one standing still (not falling or leaping)
        const ok = (a: Actor) => !riders.has(a) && a.z === 0 && STANDING.has(a.plan.stance) && !a.plan.walk && !a.slot.move && !a.slot.act?.some((q) => ['fall', 'jump', 'leap', 'kneel_down', 'dive', 'run'].includes(q.do));
        // the plan's riders (the warrior, then his charioteer) when it names them, else the warrior at its mark
        // (a named rider who was walking to his place just stands in the car: the crew is already aboard)
        const named = (p.riders ?? []).map((c) => s.actors.find((a) => a.slot.c === c && ok({ ...a, plan: { ...a.plan, walk: undefined } } as Actor))).filter((a): a is Actor => !!a);
        for (const a of named) a.plan.walk = undefined;
        const r = named[0] ?? s.actors.find((a) => ok(a) && a.slot.at === p.at) ?? s.actors.filter((a) => ok(a) && Math.abs(M * this.x0(a.slot) - x) < 200).sort((u, v) => Math.abs(M * this.x0(u.slot) - x) - Math.abs(M * this.x0(v.slot) - x))[0];
        if (r) {
          const driver = named[1];
          const face = Math.sign((r.plan.faceX ?? -r.x) - r.x) || 1, size = r.size1;
          const board = (a: Actor) => { riders.add(a); a.deck = CHARIOT_DECK * size; const base = a.lift; a.lift = (t) => base(t) + CHARIOT_DECK * size / a.size1; };
          board(r);
          if (!driver) return { x: r.x - face * 40 * size, z: 0, rider: r.slot.c, face, size };
          // a long car with two aboard: the charioteer at the front (the horses' end), the warrior behind him; both
          // face the way the chariot faces. Whoever stood next to them in the row moves aside to make room.
          board(driver);
          const cx = r.x;
          r.x = cx - face * 190 * size; driver.x = cx + face * 200 * size;
          driver.plan.faceX = driver.x + face * 1e4;
          return { x: cx, z: 0, rider: r.slot.c, face, size, long: true };
        }
      }
      // behind the row, and beside the people rather than straight behind one (a chariot behind someone's back reads as a platform)
      const row = s.actors.filter((a) => a.z === 0 && !riders.has(a));
      const near = row.filter((a) => Math.abs(a.x - x) < 420);
      if (!near.length) return { x, z: 520 };
      const side = Math.sign(x - near.reduce((m, a) => m + a.x, 0) / near.length) || Math.sign(x) || 1;
      const edge = side > 0 ? Math.max(...row.map((a) => a.x)) : Math.min(...row.map((a) => a.x));
      return { x: edge + side * 520, z: 520 };
    });
  }

  private plan() {
    const lastX = new Map<string, { x: number; scene: string }>();
    const lastFace = new Map<string, { dir: number; scene: string }>(); // which way each character faced at the end of the last beat
    const mirror = this.sidesFor();
    this.mir = mirror;
    for (const s of this.segs) {
      const M = mirror[s.i] ? -1 : 1;
      const b = s.beat, L = s.b - s.a, T0 = s.timed.start, TD = Math.max(0.5, s.timed.dur);
      const prev = this.segs[s.i - 1];
      const sameScene = !!prev && prev.beat.scene === b.scene;
      // the event (arrow, blessing...) lands on the first matching act of its source, else 30% into the narration
      const fromSlot = b.cast.find((c) => c.c === b.event?.from);
      const used = new Set<number>();
      const hitOf = (slot: CastSlot, k: number, n: number, on?: string) => this.wordTime(s, on, used) ?? T0 + TD * ((k + 1) / (n + 1)) * 0.9;
      let evT = T0 + TD * 0.3;
      const ev = b.event?.kind;
      const evAct: Partial<Record<string, Action>> = { arrow: 'shoot', chakra: 'throw', blessing: 'bless', clash: 'strike', lightning: 'raise_weapon', burst: 'roar' };
      if (fromSlot?.act?.length) {
        const a = fromSlot.act.find((x) => ['shoot', 'throw', 'strike', 'bless', 'raise_weapon', 'roar', 'point'].includes(x.do));
        if (a) evT = this.wordTime(s, a.on, new Set()) ?? evT;
      }
      s.evT = Math.max(s.a + 0.9, Math.min(s.b - 0.6, evT));
      // an arrow lands on the word where the target is struck ("...flew across the battlefield and STRUCK"): up to 2.4 s of flight
      s.projDur = PROJ;
      if (ev === 'arrow' || ev === 'chakra') {
        const tgt = b.cast.find((c) => c.c === b.event?.to), hit = tgt?.act?.find((x) => x.do === 'recoil' || x.do === 'fall' || x.do === 'regrow');
        const th = hit ? this.wordTime(s, hit.on, new Set()) : null;
        if (th !== null && th !== undefined && th - s.evT > 0.35 && th - s.evT < 2.4) s.projDur = th - s.evT;
        s.projDur = Math.min(s.projDur, Math.max(0.3, s.b - s.evT - 0.3)); // it lands before the picture changes
      }
      s.actors = [];
      const row = this.layout(s, M);
      b.cast.forEach((slot, ci) => {
        const d = this.roster.get(slot.c);
        if (!d) return;
        const { x, z } = row.get(slot.c) ?? { x: M * this.x0(slot), z: 0 };
        // walking in and out happens on the character's OWN side of the screen
        const mv0 = slot.move;
        const mv: typeof mv0 = (mv0 === 'enter_left' || mv0 === 'enter_right') && Math.abs(x) > 40 ? (x < 0 ? 'enter_left' : 'enter_right')
          : (mv0 === 'exit_left' || mv0 === 'exit_right') && Math.abs(x) > 40 ? (x < 0 ? 'exit_left' : 'exit_right')
          : (mv0 === 'enter_left' || mv0 === 'enter_right' || mv0 === 'exit_left' || mv0 === 'exit_right') && M < 0 ? (({ enter_left: 'enter_right', enter_right: 'enter_left', exit_left: 'exit_right', exit_right: 'exit_left' } as const)[mv0])
          : (mv0 === 'cross_left' || mv0 === 'cross_right') && M < 0 ? (mv0 === 'cross_left' ? 'cross_right' : 'cross_left') : mv0;
        const acts: { act: Action; at: number; obj?: string; to?: string }[] = (slot.act ?? []).map((a, k, all) => ({ act: a.do, at: hitOf(slot, k, all.length, a.on), obj: a.obj, to: a.to }));
        // automatic acting so nobody is a statue: event sources perform the event, targets react, speakers gesture
        if (ev && b.event?.from === slot.c && !acts.length && evAct[ev]) acts.push({ act: ev === 'arrow' && !itemsFor(d).far?.includes('bow') && !itemsFor(d).near?.includes('bow') ? 'throw' : evAct[ev]!, at: s.evT });
        if (ev && b.event?.to === slot.c && ['arrow', 'chakra', 'clash', 'lightning'].includes(ev) && this.outcome(s) === 'hit' && !acts.some((a) => ['fall', 'recoil'].includes(a.act) && a.at >= s.evT)) acts.push({ act: 'recoil', at: s.evT + (ev === 'arrow' || ev === 'chakra' ? s.projDur : 0.02) });
        if (ev === 'blessing' && b.event?.to === slot.c && !acts.length) acts.push({ act: 'namaste', at: s.evT + 0.2 });
        const stillPose = ['stand', 'hips', 'explain', 'cross'].includes(slot.pose ?? 'stand');
        if (slot.speaking && !acts.length && stillPose && TD > 1.6) {
          const ws = s.timed.words, k = Math.min(ws.length - 1, Math.max(0, Math.floor(ws.length * 0.25)));
          acts.push({ act: TD > 4 && (ci % 2) ? 'count' : 'gesture', at: ws[k]?.[1] ?? T0 + 0.4 });
        }
        if (slot.move === 'grow' && !acts.length) acts.push({ act: 'roar', at: T0 + TD * 0.55 });
        // no filler acting (owner, Dec 14 2026: "animations are done for no reason"): someone the narration gives nothing
        // to do just stands, breathes, blinks and looks at whoever is talking (idle life in acting.ts)
        acts.sort((p, q) => p.at - q.at);
        for (const a of acts) if (actHit(a.act) === 'impact' || actHit(a.act) === 'roar') this.hits.push({ t: a.at, amp: actHit(a.act) === 'roar' ? 10 : 16 });
        // movement
        let walk: ActorPlan['walk'];
        const prevSlot = sameScene ? prev.beat.cast.find((c) => c.c === slot.c) : undefined;
        // a changed mark is walked in wide shots; after a cut to a tight shot the character is simply on the new mark (the cut hides it)
        const walkable = mv === 'walk_to' || ['wide', 'establish', 'high', 'two', 'track', 'push_in', 'pull_out'].includes(b.shot);
        const prevX = prevSlot && walkable && (prevSlot.at !== slot.at || prevSlot.depth !== slot.depth || mv === 'walk_to') ? lastX.get(slot.c) : undefined;
        const stepTime = (dist: number) => Math.min(1.8, Math.max(0.7, dist / 480));
        let lift = (_t: number) => 0, xAt = (_t: number): number | null => null, airborne = (_t: number) => false, enterT = s.a;
        const flyDir = slot.face === 'left' ? -M : slot.face === 'right' ? M : this.waterSide(s) || 1;
        let leapDir: number | undefined, stepDir: number | undefined;
        if (mv === 'enter_left' || mv === 'enter_right') { const from = x + (mv === 'enter_left' ? -1500 : 1500); walk = { from, to: x, t0: s.a, t1: s.a + stepTime(1500) * 1.1 }; }
        else if (mv === 'exit_left' || mv === 'exit_right') { const t0 = Math.max(s.a + 0.3, s.b - 1.9); walk = { from: x, to: x + (mv === 'exit_left' ? -1600 : 1600), t0, t1: t0 + 1.8 }; }
        else if (mv === 'cross_left' || mv === 'cross_right') { const d = mv === 'cross_left' ? -1 : 1; walk = { from: x - d * 520, to: x + d * 520, t0: s.a, t1: s.b }; }
        else if (mv === 'approach') walk = { from: x + (x >= 0 ? 320 : -320), to: x, t0: s.a + 0.1, t1: s.a + 1.3 };
        else if ((mv === 'walk_to' || (!mv && prevX)) && prevX && Math.abs(prevX.x - x) > 50) walk = { from: prevX.x, to: x, t0: s.a, t1: s.a + stepTime(Math.abs(prevX.x - x)) };
        else if (mv === 'fly_in') {
          const t0 = s.a, d1 = 0.75;
          lift = (t) => lerp(1300, 0, easeOut((t - t0) / d1)); xAt = (t) => lerp(x + 800, x, easeOut((t - t0) / d1)); airborne = (t) => t - t0 < d1 * 0.85;
        } else if (mv === 'fly_across') {
          // which way: an explicit face, else across the water (to the far shore), else left to right
          const leapAt = acts.find((x) => x.act === 'leap')?.at;
          const tStart = leapAt ?? s.a, x0f = leapAt !== undefined ? x : -1350 * flyDir;
          // very fast: ~3200 world units a second, so clouds, sea and land rush past the camera that follows
          // alone the camera follows the flyer at full speed; with others in a held wide shot the leap has to read on screen: a high, quick arc
          const held = b.cast.length > 1, vx = held ? 1900 : 3200, top = held ? 760 : 420;
          xAt = (t) => t < tStart ? x0f : x0f + flyDir * ((t - tStart) * vx + (held ? 250 : 900) * easeOut((t - tStart) / 0.4));
          lift = (t) => t < tStart ? 0 : top * easeOut((t - tStart) / (held ? 0.35 : 0.45)) + Math.sin(t * 2) * 20;
          airborne = (t) => t >= tStart + 0.12;
          for (const x2 of acts) if (x2.act === 'roar' && leapAt === undefined) x2.act = 'fist'; // no wind-up crouch in mid-air
        } else if (mv === 'rise') lift = (t) => lerp(0, 380, ease((t - s.a) / L));
        // single strides: the body travels one step forward with each, in time with the lifted foot
        const steps = acts.filter((x) => x.act === 'step').map((x) => x.at);
        if (steps.length && !['fly_across', 'fly_in', 'cross_left', 'cross_right'].includes(mv ?? '')) {
          const dir = slot.face === 'left' ? -M : slot.face === 'right' ? M : this.waterSide(s) || Math.sign(-x) || 1, len = 420 * (slot.size ?? 1);
          const baseX = xAt; xAt = (t) => { const b0 = baseX(t) ?? x; return b0 + dir * len * steps.reduce((n, at) => n + ease(Math.max(0, Math.min(1, (t - at - 0.1) / 0.7))), 0); };
          stepDir = dir;
        }
        // a leap on its own (no flying move): crouch, spring, and SOAR up and away out of the shot, all the way through
        const leapSolo = acts.find((x) => x.act === 'leap')?.at;
        if (leapSolo !== undefined && !['fly_across', 'fly_in'].includes(mv ?? '')) {
          leapDir = flyDir;
          const base = lift, tl = leapSolo;
          lift = (t) => t < tl ? base(t) : base(t) + 2600 * (t - tl) + 900 * (t - tl) ** 2;
          xAt = (t) => t < tl ? null : x + leapDir! * (1700 * (t - tl) + 400 * easeOut((t - tl) / 0.3));
          airborne = (t) => t >= tl + 0.1;
        }
        // falling out of the sky (struck while flying or floating): a plunge down and out of the shot, not lying down in mid-air
        const fallAt = acts.find((x) => x.act === 'fall')?.at;
        if (fallAt !== undefined && (mv === 'float' || mv === 'rise' || slot.pose === 'fly')) {
          const base = lift; lift = (t) => t < fallAt ? base(t) : base(t) - 2400 * ((t - fallAt) / 0.8) ** 2;
          for (const x2 of acts) if (x2.act === 'fall') x2.act = 'recoil';
        }
        if (walk && acts.some((x) => x.act === 'run')) walk = { ...walk, t1: walk.t0 + (walk.t1 - walk.t0) * 0.4, run: true } as typeof walk;
        if ((walk as { run?: boolean } | null | undefined)?.run) this.events.push({ t: walk!.t0 + 0.05, kind: 'whoosh', strength: 0.7 }); // a run rushes; a walk is silent
        const sz = slot.size ?? 1;
        const size0 = mv === 'grow' ? 1 : mv === 'shrink' ? 1 : sz;
        const alpha = mv === 'fade_in' ? (t: number) => clamp((t - s.a) / 0.7) : mv === 'fade_out' ? (t: number) => 1 - clamp((t - (s.b - 1)) / 0.8) : (b.event?.kind === 'reveal' || b.event?.kind === 'light_column') && b.focus === slot.c ? (t: number) => clamp((t - s.a - (b.event?.kind === 'light_column' ? 0.55 : 0.15)) / 0.6) : () => 1;
        let alphaF: (t: number) => number = alpha;
        const g0 = slot.glow ?? 0;
        const glowF = (t: number) => Math.max(g0, mv === 'glow' ? clamp((t - s.a) / 1.2) : 0, ev === 'blessing' && b.event?.to === slot.c ? clamp((t - s.evT) / 1) * 0.8 : 0, ev === 'light_column' && b.focus === slot.c ? 1 : 0, ev === 'cosmic' && b.focus === slot.c ? 0.9 : 0);
        const plan: ActorPlan = {
          stance: slot.pose ?? 'stand', expr: slot.expr ?? 'neutral', acts, walk, fly: false, float: mv === 'float', glow: g0,
          faceX: null, look: null, speaking: !!slot.speaking, phase: (d.key.charCodeAt(0) * 0.37 + ci * 1.3) % 1,
        };
        const prevSlot2 = prev?.beat.cast.find((c) => c.c === slot.c);
        // a pose only blends over from the previous beat when the camera doesn't cut (a cut shows the new pose at once),
        // and never out of a flight or a fall
        // (owner, Dec 14 2026: movement must be fluid, not stiff): within a scene a changed pose always flows into the new one
        const sameShot = !!prev && prev.beat.scene === b.scene;
        if (sameShot && prevSlot2?.pose && prevSlot2.pose !== plan.stance && !['fly', 'lie'].includes(prevSlot2.pose) && !['fly_across', 'fly_in', 'rise'].includes(prevSlot2.move ?? '')) { plan.prevStance = prevSlot2.pose; plan.stanceT0 = s.a; }
        const free = slot.path ? this.pathOf(s, slot.path, { x, y: 0, rot: 0, size: sz, alpha: 1 }, M, z) : null;
        const wet = !!slot.path?.some((q) => q.into);
        if (free) {
          const lift0 = lift, xAt0 = xAt, alpha0 = alpha, H1 = rigHeight(d);
          lift = (t) => lift0(t) + free(t).y * H1; xAt = (t) => slot.path!.some((q) => q.x !== undefined || q.into) ? free(t).x : xAt0(t); alphaF = (t) => alpha0(t) * free(t).alpha;
          airborne = () => false; // the pose is the plan's: a path can carry any pose through the air
        }
        s.actors.push({ ...(free ? { ...(wet ? { zAt: (t: number) => free(t).z, wet: true } : {}), rot: (t: number) => free(t).rot, sizeK: (t: number) => free(t).size / sz } : {}), slot: { ...slot, move: mv }, d, x, z, size0, size1: sz, plan, lift, xAt, alpha: alphaF, glow: glowF, airborne, enterT, flyFrom: mv === 'fly_in' ? 800 : undefined, flyTo: mv === 'fly_across' ? flyDir : leapDir, stepTo: stepDir });
        lastX.set(slot.c, { x: mv === 'exit_left' || mv === 'exit_right' ? x : x, scene: b.scene });
      });
      // an arrow or discus between two people flies across the row (they keep their places; the camera holds on both)
      const pf = s.actors.find((a) => a.slot.c === b.event?.from), pt = s.actors.find((a) => a.slot.c === b.event?.to);
      if ((ev === 'arrow' || ev === 'chakra') && pf && pt && pf !== pt) s.proj = { from: pf.slot.c, to: pt.slot.c, t0: s.evT, dur: s.projDur };
      // who faces whom: an explicit face, else the speaker / focus, else the nearest other character.
      // A facing DIRECTION is a point FAR away (FAR): a nearby point gets overtaken by a stride, leap or flight and the
      // character would turn round mid-move (Vishnu's giant steps did exactly that)
      const FAR = 1e6;
      for (const a of s.actors) {
        const f = a.slot.face;
        const other = (k?: string) => s.actors.find((o) => o.slot.c === k && o !== a);
        let tgt: Actor | undefined;
        if (a.slot.move === 'fly_across' || a.flyTo !== undefined) { a.plan.faceX = a.x + (a.flyTo ?? 1) * FAR; continue; }
        if (a.stepTo !== undefined) { a.plan.faceX = a.x + a.stepTo * FAR; continue; } // striding: facing the way he steps // a flyer (and a leaper before take-off) faces where he is going
        // an act aimed at a PLACE (throwing into the sea, pointing at the sky over the left) turns them to that side
        const placeTo = a.slot.act?.find((x) => x.to && (PLACES as string[]).includes(x.to))?.to;
        if (placeTo && f !== 'camera') {
          const ws = this.waterSide(s), dir = placeTo === 'sea' ? ws : placeTo === 'left' ? -M : placeTo === 'right' ? M : 0;
          if (dir) { a.plan.faceX = a.x + dir * FAR; a.plan.look = { x: a.x + dir * FAR, y: 0 }; continue; }
        }
        if (f === 'camera') { a.plan.faceX = null; continue; }
        if (f === 'left' || f === 'right') { a.plan.faceX = a.x + (f === 'left' ? -FAR : FAR) * M; continue; }
        // shooting at (or being shot by) someone who isn't in this beat: they face the side that person stands on
        if (b.event && (ev === 'arrow' || ev === 'chakra') && !other(f)) {
          const out = b.event.from === a.slot.c, sd = (out || b.event.to === a.slot.c) && !other(out ? b.event.to : b.event.from) ? this.shotDir(s, b.event.from, b.event.to) * (out ? 1 : -1) : 0;
          if (sd) { a.plan.faceX = a.x + sd * FAR; a.plan.look = { x: a.x + sd * FAR, y: 0 }; continue; }
        }
        // whom to face: the person spoken to (or the speaker); otherwise the nearest person across the screen
        // (the other side: the opponent in a battle), never an ally standing beside you
        const across = s.actors.filter((o) => o !== a && Math.abs(o.x) > 40 && Math.abs(a.x) > 40 && Math.sign(o.x) !== Math.sign(a.x)).sort((p, q) => Math.abs(p.x - a.x) - Math.abs(q.x - a.x))[0];
        const actTo = a.slot.act?.find((x) => x.to)?.to;
        // nothing in this beat gives them a reason to turn (they don't speak, nobody speaks to them, they don't act,
        // move or take part in the event): they keep facing the way they faced in the last beat of this scene
        const spk = s.actors.find((o) => o !== a && o.plan.speaking);
        const reason = !!other(f) || a.plan.speaking || !!spk || !!actTo || !!a.slot.act?.length || !!a.plan.walk || b.event?.from === a.slot.c || b.event?.to === a.slot.c;
        const kept = lastFace.get(a.slot.c);
        if (!reason && kept && kept.scene === b.scene) { a.plan.faceX = a.x + kept.dir * M * FAR; continue; }
        tgt = other(f) ?? (a.plan.speaking ? other(b.focus) ?? other(b.with) : spk ?? across ?? other(b.focus));
        if (actTo) tgt = other(actTo) ?? tgt;
        if (!tgt && s.actors.length > 1) tgt = across ?? s.actors.filter((o) => o !== a).sort((p, q) => Math.abs(p.x - a.x) - Math.abs(q.x - a.x))[0];
        if (tgt) { a.plan.faceX = tgt.x; a.plan.look = { x: tgt.x, y: 0 }; }
        else if (this.waterSide(s)) a.plan.faceX = a.x + this.waterSide(s) * FAR; // alone on a shore: looking out to sea
      }
      // a foot set down on someone (Vamana's third step): the one stepped on kneels right where the foot comes down
      for (const a of s.actors) {
        const st = a.slot.act?.find((x) => x.do === 'step_on' && x.to);
        const tg = st && s.actors.find((o) => o.slot.c === st.to && o !== a);
        if (!tg) continue;
        const dir = Math.sign(tg.x - a.x) || 1;
        tg.x = a.x + dir * 330 * a.size1; tg.z = a.z; tg.plan.walk = undefined;
        a.plan.faceX = tg.x; a.plan.look = { x: tg.x, y: 0 };
      }
      for (const a of s.actors) { if (a.plan.faceX === null) lastFace.delete(a.slot.c); else lastFace.set(a.slot.c, { dir: (Math.sign(a.plan.faceX - (a.plan.walk?.to ?? a.x)) || 1) * M, scene: b.scene }); } // in story sides (M), as a beat may be mirrored
      // people stand back from somebody rising out of the ground or a fire
      const riser = s.actors.find((a) => !a.wet && a.slot.path?.some((q) => (q.y ?? 0) < -0.02));
      if (riser) for (const side of [-1, 1]) {
        const rx = riser.xAt(s.b) ?? riser.x, big = Math.max(1, ...riser.slot.path!.map((q) => q.size ?? 1));
        s.actors.filter((a) => a !== riser && !a.slot.path && a.z === 0 && (Math.sign(a.x - rx) || 1) === side).sort((p, q) => Math.abs(p.x - rx) - Math.abs(q.x - rx)).forEach((a, k) => { const min = 250 * big + 170 + k * 330; if (Math.abs(a.x - rx) < min) { a.x = rx + side * min; a.plan.walk = undefined; } });
      }
      s.propLay = this.placeProps(s);
      this.apart(s);
      if (b.water === 'in') for (const [k, L] of s.propLay.entries()) if (['serpent', 'lotus', 'boulder', 'mountain'].includes(b.props[k].p)) L.z = 0; // they rise out of the water, at the waterline
      for (const a of s.actors) if (a.deck !== undefined) lastX.set(a.slot.c, { x: a.x, scene: b.scene }); // where the chariot put its crew
      // objects: who holds what, and what gets grabbed, thrown, given, eaten, lifted or dropped (objects.ts)
      const refs = s.actors.map((a) => ({ key: a.slot.c, x: a.x, z: a.z, face: Math.sign((a.plan.faceX ?? (a.x > 0 ? -1e4 : 1e4)) - a.x) || 1, acts: a.plan.acts, holds: a.slot.holds ?? [] }));
      const built = buildTracks(b, refs, s.a, (who, pl) => this.placeOf(s, who, pl));
      s.tracks = built.tracks;
      for (const r of built.reactions) { const a = s.actors.find((x) => x.slot.c === r.who); if (a) { a.plan.acts.push({ act: r.act as Action, at: r.at }); a.plan.acts.sort((p, q) => p.at - q.at); } }
      this.hits.push(...built.hits);
      // a two-handed throw uses both arms
      for (const a of s.actors) for (const x of a.plan.acts) if (x.act === 'throw' && x.obj && s.tracks.some((tr) => tr.o === x.obj && tr.phases.some((ph) => ph.k === 'held' && ph.who === a.slot.c && ph.hand === 'both'))) x.act = 'throw2';
      this.closeIn(s);
      // glide only between similar shots of the same scene (big reframes are cuts, like an editor would)
      s.glideIn = !!prev && sameScene && prev.beat.mood === b.mood && prev.beat.shot === b.shot && prev.beat.focus === b.focus && !['push_in', 'pull_out', 'reveal'].includes(b.shot);
    }
  }

  // ------------------------------------------------------------ blows and arrows (Dec 26 2026)
  /** Whom a strike is meant for: the one the plan names, the other side of a clash, or the opponent in front who is hit, blocks or fights back. */
  private foeOf(s: Seg, a: Actor, x: { at: number; to?: string }): Actor | undefined {
    const e = s.beat.event, who = (k?: string) => s.actors.find((o) => o !== a && o.slot.c === k);
    if (x.to) return who(x.to);
    const clash = e?.kind === 'clash' ? who(e.from === a.slot.c ? e.to : e.to === a.slot.c ? e.from : undefined) : undefined;
    if (clash) return clash;
    const dir = a.plan.faceX === null ? 0 : Math.sign(a.plan.faceX - a.x);
    return s.actors.filter((o) => o !== a && dir && Math.sign(o.x - a.x) === dir && (o.plan.stance === 'fight' || o.plan.acts.some((q) => ['recoil', 'fall', 'block', 'strike'].includes(q.act) && Math.abs(q.at - x.at) < 1.2)))
      .sort((p, q) => Math.abs(p.x - a.x) - Math.abs(q.x - a.x))[0];
  }
  /** How far in front of the body the striking hand (or the weapon in it) reaches at time t, measured from the drawing. */
  private strikeFront(s: Seg, a: Actor, t: number, dir: number): number {
    const keep = new Map(this.hands), size = this.sizeAt(a, s, t), k = 0.17 / Math.max(1, a.d.height ?? 1);
    const m = this.spanAt(a, s, t), h = this.hands.get(a.slot.c); this.hands = keep;
    if (!m || !h) return 330 * size;
    const near = (h.near.x - 210) / k * size * dir, far = (h.far.x - 210) / k * size * dir, hand = Math.max(near, far);
    const hold = this.rigFor(s, { a, x: this.posAt(a, t), z: a.z, size, lift: 0, alpha: 1, sx: 210, sy: 330, s: k, f: 1 }, t).hold, item = near >= far ? hold?.near : hold?.far;
    return hold?.both || (item && item !== 'none' && item !== 'bow') ? Math.max(hand, Math.min(dir > 0 ? m.r : m.l, hand + 340 * size)) : hand;
  }
  /** A strike lands: people stand a body's width apart, so the attacker steps in, the blow meets the body, and they step back to their mark. */
  private closeIn(s: Seg) {
    const blows = s.actors.flatMap((a) => a.plan.acts.filter((x) => x.act === 'strike').map((x) => ({ a, x }))).sort((p, q) => p.x.at - q.x.at);
    for (const { a, x } of blows) {
      if (a.slot.path || a.deck !== undefined || a.flyTo !== undefined || a.plan.stance === 'fly' || ['fly_in', 'fly_across', 'rise', 'float'].includes(a.slot.move ?? '')) continue;
      const tg = this.foeOf(s, a, x); if (!tg || Math.abs(tg.z - a.z) > 1) continue;
      const xa = this.posAt(a, x.at), xt = this.posAt(tg, x.at), dir = Math.sign(xt - xa); if (!dir) continue;
      if (s.actors.some((o) => o !== a && o !== tg && Math.abs(o.z - a.z) < 1 && (this.posAt(o, x.at) - xa) * dir > 0 && (xt - this.posAt(o, x.at)) * dir > 0)) continue; // never through somebody
      if (a.plan.faceX === null || Math.sign(a.plan.faceX - xa) !== dir) { a.plan.faceX = a.x + dir * 1e6; a.plan.look = { x: a.plan.faceX, y: 0 }; }
      const need = Math.max(this.strikeFront(s, a, x.at + 0.1, dir) + 60 * tg.size1 * (tg.d.height ?? 1), 275 * Math.max(a.size1, tg.size1)), go = Math.abs(xt - xa) - need;
      if (go < 20) continue;
      const w0 = a.plan.walk, was = a.xAt, ax = a.x, base = (t: number) => was(t) ?? (w0 ? lerp(w0.from, w0.to, clamp((t - w0.t0) / Math.max(0.01, w0.t1 - w0.t0))) : ax);
      const busy = Math.max(s.a, ...(s.lunges ?? []).filter((l) => l.a === tg && l.tg === a).map((l) => l.back)); // the other one is still in from their own blow
      const t1 = Math.max(s.a + 0.05, x.at - 0.06), t0 = Math.min(t1 - 0.05, Math.max(busy, t1 - clamp(go / 900, 0.3, 0.9)));
      const home = clamp(go / 700, 0.4, 1), back = Math.max(x.at + 0.2, Math.min(x.at + 0.45, s.b - home)), len = Math.max(0.2, Math.min(home, s.b - back));
      a.xAt = (t) => base(t) + dir * go * (t < t1 ? clamp((t - t0) / (t1 - t0)) : 1 - ease((t - back) / len));
      if (!w0) a.plan.walk = { from: ax, to: ax + dir * go, t0, t1 }; // the feet really step (xAt above moves the body)
      (s.lunges ??= []).push({ a, tg, t0, t1, back });
    }
  }
  /** Does the arrow or discus of this beat hit? The plan can say it is blocked or misses; a target who blocks or catches is not hit. */
  private outcome(s: Seg): 'hit' | 'blocked' | 'missed' {
    const e = s.beat.event; if (!e || !['arrow', 'chakra'].includes(e.kind)) return 'hit';
    return e.result ?? (s.beat.cast.find((c) => c.c === e.to)?.act?.some((x) => x.do === 'block' || x.do === 'catch') ? 'blocked' : 'hit');
  }
  /** The side of the screen (-1 / 1) somebody has in the beat closest to this one, 0 when no beat says. */
  private sideNear(s: Seg, key?: string): number {
    if (key) for (let k = 1; k < this.segs.length; k++) for (const j of [s.i - k, s.i + k]) {
      const c = this.segs[j]?.beat.cast.find((q) => q.c === key), x = c ? this.x0(c) : 0;
      if (Math.abs(x) > 40) return Math.sign(x) * (this.mir[j] ? -1 : 1);
    }
    return 0;
  }
  /** Which way something flies across the screen from one character to another, also when one of them isn't in the beat. 0 = nobody can tell. */
  private shotDir(s: Seg, from?: string, to?: string): number {
    const pf = s.actors.find((a) => a.slot.c === from), pt = s.actors.find((a) => a.slot.c === to && a !== pf), M = this.mir[s.i] ? -1 : 1;
    if (pf && pt) return Math.sign(this.posAt(pt, s.evT) - this.posAt(pf, s.evT));
    const here = pf ?? pt;
    if (!here) { const f = this.sideNear(s, from), t = this.sideNear(s, to); return !t ? -f : f !== t ? t : 0; }
    const side = this.sideNear(s, pf ? to : from), own = Math.abs(here.x) > 40 ? Math.sign(here.x) : 0, f = here.slot.face;
    const toward = f === 'left' ? -M : f === 'right' ? M : side && side !== own ? side : here.plan.faceX !== null ? Math.sign(here.plan.faceX - here.x) : 0;
    return pf ? toward : -toward;
  }
  /** Is this character really in the picture at time t (drawn, and not beyond the edge)? */
  private inPicture(s: Seg, t: number, key?: string) { return this.onScreen(s, this.placed(s, this.camAt(s.i, t), t), t).some((d) => d.a.slot.c === key && d.sx > -60 && d.sx < W + 60); }
  /**
   * An arrow that hits stays in the body: for the rest of the beat and in later beats, until the plan says "arrow": false (healed,
   * pulled out, an earlier time). The only thing that carries over between beats. The opening picture often shows a later moment
   * before the story goes back: its arrow is gone once the place changes, or when the same person is hit again later. So is the
   * arrow of a shot that is told a second time (first one side, then the other): see retold().
   */
  private lodge() {
    const body = new Map<string, boolean[]>(), opening = new Set<string>(), goes: { at: number; key: string }[] = [];
    this.segs.forEach((s, i) => {
      const e = s.beat.event;
      for (const g of goes) if (g.at === i) body.delete(g.key);
      if (i && s.beat.scene !== this.segs[0].beat.scene) { for (const k of opening) body.delete(k); opening.clear(); }
      for (const a of s.actors) {
        if (a.slot.arrow === false) { body.delete(a.slot.c); opening.delete(a.slot.c); }
        if (a.slot.arrow === true) { opening.delete(a.slot.c); if (!body.has(a.slot.c)) body.set(a.slot.c, [true]); }
        a.arrows = (body.get(a.slot.c) ?? []).map((front) => ({ t0: -1, front }));
      }
      const hits: { key: string; t0: number; dir: number }[] = [];
      if (e?.kind === 'arrow' && e.to && e.to !== e.from && this.outcome(s) === 'hit') {
        // one shot told in two beats (he shoots, then it lands): it sticks where the hit is seen
        const n = this.segs[i + 1]?.beat.event, t0 = s.evT + s.projDur, again = n?.kind === 'arrow' && n.to === e.to && n.from === e.from;
        if (!again || this.inPicture(s, t0, e.to)) hits.push({ key: e.to, t0, dir: this.shotDir(s, e.from, e.to) });
      }
      for (const tr of s.tracks) if (isArrow(tr.o) && tr.phases.some((p) => p.k === 'gone')) for (const p of tr.phases) {
        if (p.k !== 'move' || !p.impact || !('who' in p.to)) continue;
        const key = p.to.who, by = 'who' in p.from ? p.from.who : undefined;
        if (!hits.some((h) => h.key === key)) hits.push({ key, t0: p.t0 + p.dur, dir: this.shotDir(s, by, key) });
      }
      for (const h of hits) {
        const a = s.actors.find((q) => q.slot.c === h.key);
        if (a?.plan.acts.some((x) => x.act === 'regrow')) continue; // it took a head off
        const face = !a ? 0 : a.plan.faceX === null ? (a.x > 60 ? -1 : 1) : Math.sign(a.plan.faceX - a.x) || 1, front = !face || !h.dir || face !== h.dir;
        if (a && (a.arrows?.length ?? 0) < 3) (a.arrows ??= []).push({ t0: h.t0, front });
        if (!i && this.segs.slice(1).some((q) => q.beat.event?.kind === 'arrow' && q.beat.event.to === h.key)) continue;
        if (!i) opening.add(h.key);
        body.set(h.key, [...(body.get(h.key) ?? []), front].slice(0, 3));
        const back = this.retold(i, h.key); if (back) goes.push({ at: back, key: h.key });
      }
    });
    this.reaches.clear(); // what sticks out of them is measured too
  }
  /**
   * The beat where the story goes back to before the arrow of beat i: the place changes, and later the same archer shoots the same
   * person again (the same moment from the other side). 0 = it doesn't, or the plan clears the arrow itself in between.
   */
  private retold(i: number, key: string): number {
    const e = this.segs[i].beat.event; if (e?.kind !== 'arrow' || e.to !== key || !e.from) return 0;
    const moved = this.segs.findIndex((q, k) => k > i && q.beat.scene !== this.segs[i].beat.scene); if (moved < 0) return 0;
    const again = this.segs.findIndex((q, k) => k >= moved && q.beat.event?.kind === 'arrow' && q.beat.event.from === e.from && q.beat.event.to === key);
    return again < 0 || this.segs.slice(i + 1, again + 1).some((q) => q.beat.cast.some((c) => c.c === key && c.arrow === false)) ? 0 : moved;
  }

  /** A free path as a function of time: every stop is reached on its word, eased the way it says. */
  private pathOf(s: Seg, stops: PathStop[], from: { x: number; y: number; rot: number; size: number; alpha: number }, M: number, z0 = 0) {
    const used = new Set<number>(), T0 = s.timed.start, TD = Math.max(0.5, s.timed.dur);
    const keys: { t: number; x: number; y: number; z: number; rot: number; size: number; alpha: number; ease: string; wet?: boolean }[] = [{ t: s.a, ...from, z: z0, ease: 'smooth' }];
    stops.forEach((q, i) => {
      const prev = keys[keys.length - 1];
      const t = Math.max(prev.t + (i || q.on || q.at ? 0.12 : 0), (q.at !== undefined ? T0 + TD * q.at : this.wordTime(s, q.on, used)) ?? (i === 0 && !q.on ? s.a : T0 + TD * ((i + 1) / (stops.length + 0.5))));
      if (q.into === 'water') { // up, over, and in: the water's own place, never where somebody stands
        const w = this.openWater(s, prev.x), up = Math.max(prev.t + 0.05, t - 0.34);
        keys.push({ ...prev, t: up, x: lerp(prev.x, w.x, 0.4), z: lerp(prev.z, w.z, 0.3), y: Math.max(prev.y, 0.25) + 0.45, rot: 0.5, ease: 'fast' });
        keys.push({ ...prev, t: Math.max(up + 0.28, t), x: w.x, z: w.z, y: 0, rot: 2.5, ease: 'fall' });
        const hit = keys[keys.length - 1].t;
        keys.push({ ...prev, t: hit + 0.22, x: w.x, z: w.z, y: -1.4, rot: 2.8, ease: 'fast', wet: true }, { ...prev, t: hit + 0.3, x: w.x, z: w.z, y: -1.4, rot: 2.8, alpha: 0, ease: 'fast', wet: true });
        s.splashes = [...(s.splashes ?? []).filter((v) => Math.abs(v.t - hit) > 0.01 || v.x !== w.x), { t: hit - 0.04, x: w.x, z: w.z }];
        return;
      }
      const k = { t, z: prev.z, x: q.x !== undefined ? q.x * 500 * M : prev.x, y: q.y ?? prev.y, rot: q.rot !== undefined ? q.rot * Math.PI / 180 : prev.rot, size: q.size ?? prev.size, alpha: q.alpha ?? prev.alpha, ease: q.ease ?? 'smooth' };
      if (i === 0 && !q.on && q.at === undefined) keys[0] = { ...k, t: s.a }; else keys.push(k); // a first stop with no word is where it starts
    });
    return (t: number) => {
      let i = 0; while (i < keys.length - 1 && t >= keys[i + 1].t) i++;
      const a = keys[i], b = keys[i + 1];
      if (!b) return a;
      // it leaves in time to arrive on the word (a quick move doesn't creep there over the whole beat)
      const len = b.ease === 'fast' ? 0.35 : b.ease === 'fall' ? 0.55 : b.ease === 'bounce' ? 0.7 : 1.6, t0 = Math.max(a.t, b.t - len), u = clamp((t - t0) / Math.max(0.05, b.t - t0));
      const k = b.ease === 'fall' ? u * u : b.ease === 'fast' ? easeOut(u) : b.ease === 'bounce' ? 1 - Math.abs(Math.cos(u * Math.PI * 1.5)) * (1 - u) : ease(u);
      return { t, z: lerp(a.z, b.z, k), wet: true, x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), rot: lerp(a.rot, b.rot, k), size: lerp(a.size, b.size, k), alpha: lerp(a.alpha, b.alpha, clamp(u)), ease: '' };
    };
  }

  /** Open water to jump into: on the water's side of the shore, away from everyone who stands on the bank (on screen). */
  private openWater(s: Seg, x0: number) {
    const side = this.waterSide(s);
    if (side) return { x: side * 1050, z: 350 };
    if (s.beat.water === 'in') return { x: x0 + (x0 > 0 ? -260 : 260), z: 350 };
    const z = s.beat.scene === 'ocean' ? 1500 : 2050, k = DIST / (z + DIST); // how much closer to the middle things look out there
    const others = s.actors.filter((a) => Math.abs(a.x - x0) > 5).map((a) => a.x);
    if (s.beat.scene === 'river') others.push(1200 * DIST / (3600 + DIST)); // the moored boat
    const at = [-420, -280, -140, 0, 140, 280, 420].map((sx) => ({ sx, free: Math.min(300, ...others.map((o) => Math.abs(o - sx))) - Math.abs(sx - x0) * 0.3 })).sort((p, q) => q.free - p.free)[0].sx;
    return { x: at / k, z };
  }

  private pickThumb() {
    const s = this.segs.find((x) => ['close', 'medium', 'low', 'extreme'].includes(x.beat.shot) && x.actors.length) ?? this.segs[0];
    return Math.min(this.total - 0.1, s ? (s.timed.start + Math.min(1.6, s.timed.dur * 0.5)) : 1);
  }

  // ------------------------------------------------------------ sound
  private buildSound() {
    const ev = (t: number, kind: SoundEvent['kind'], strength = 0.6, extra: Partial<SoundEvent> = {}) => this.events.push({ t, kind, strength, ...extra });
    // background music is mixed under the narration (story/score.ts, render.ts); here only sound effects
    ev(0.05, 'bell', 0.8);
    ev(0.02, 'whoosh', 0.9); ev(0.35, 'boom', 0.55); // the opening punch-in
    for (const s of this.segs) {
      // no sound on a scene change: a bell or whoosh on every cut sounded like clicking (owner, Dec 25 2026). Only what happens in the story makes a sound.
      for (const a of s.actors) {
        for (const v of s.splashes ?? []) if (a.wet) { ev(v.t - 0.45, 'whoosh', 0.6); ev(v.t, 'boom', 0.8); ev(v.t + 0.05, 'whoosh', 0.9); }
        if (a.slot.move === 'fly_in' || a.slot.move === 'fly_across') ev(s.a + 0.1, 'whoosh', 0.7);
        if (a.slot.move === 'glow' || a.slot.move === 'grow') ev(s.a + 0.2, 'shimmer', 0.6);
        for (const x of a.plan.acts) {
          const h = actHit(x.act);
          if (h === 'impact') ev(x.at, 'boom', 0.75);
          if (h === 'roar') ev(x.at, 'boom', 0.5);
          if (h === 'arrow' || h === 'throw') ev(x.at, 'whoosh', 0.8);
          if (h === 'bless') ev(x.at, 'shimmer', 0.5);
        }
      }
      const e = s.beat.event?.kind, T = s.evT;
      if (e === 'arrow' || e === 'chakra') {
        ev(T, 'whoosh', 0.8);
        if (this.outcome(s) !== 'missed' && this.inPicture(s, T + s.projDur, s.beat.event?.to)) { ev(T + s.projDur, 'boom', 0.8); this.hits.push({ t: T + s.projDur, amp: 18 }); } // no blow and no kick for a hit nobody sees
      }
      if (e === 'clash' || e === 'lightning' || e === 'burst') { ev(T, 'boom', 1); this.hits.push({ t: T, amp: 22 }); }
      if (e === 'torrent') { ev(T, 'boom', 0.7); this.hits.push({ t: T + 0.7, amp: 10 }); }
      if (e === 'flash' || e === 'reveal' || e === 'blessing' || e === 'light_column' || e === 'cosmic') ev(e === 'reveal' || e === 'light_column' ? s.a + 0.15 : T, 'shimmer', 0.9);
      if (s.beat.fx.includes('lightning')) for (let k = Math.ceil(s.a / 3.1); k * 3.1 < s.b; k++) ev(k * 3.1 + 0.02, 'boom', 0.5);
      if (s.beat.fx.includes('shake')) this.hits.push({ t: s.a + 0.2, amp: 14 });
    }
    ev(Math.max(0, this.total - 1.4), 'bell', 0.6);
    this.events.sort((a, b) => a.t - b.t);
  }

  // ------------------------------------------------------------ actors at time t
  private segAt(t: number) { let i = 0; while (i < this.segs.length - 1 && t >= this.segs[i + 1].a) i++; return i; }
  private sizeAt(a: Actor, s: Seg, t: number): number { if (a.sizeK) return a.size1 * a.sizeK(t); return a.slot.move === 'grow' || a.slot.move === 'shrink' ? lerp(a.size0, a.size1 === 1 ? (a.slot.move === 'grow' ? 2.2 : 0.45) : a.size1, ease((t - s.a) / ((s.b - s.a) * 0.75))) : a.size1; }
  private posAt(a: Actor, t: number) {
    const fx = a.xAt(t);
    if (fx !== null) return fx;
    const w = a.plan.walk;
    if (!w) return a.x;
    return lerp(w.from, w.to, clamp((t - w.t0) / Math.max(0.01, w.t1 - w.t0)));
  }
  /** Framing height of an actor (crown, raised arms) in world units at its size; growing actors count at 55% of the way. */
  private bodyH(a: Actor, s: Seg, final = false) {
    const sz = a.slot.move === 'grow' ? lerp(1, a.size1 === 1 ? 2.2 : a.size1, final ? 1 : 0.55) : a.size1;
    return rigHeight(a.d) * sz * (RAISED.includes(a.plan.stance) ? 1.35 : (a.d.extras?.heads ?? 1) > 1 || a.d.crown?.type === 'tall' ? 1.25 : 1.15);
  }
  private staticLift(a: Actor) { return (a.deck ?? 0) + (a.slot.move === 'float' ? 120 : a.slot.move === 'rise' ? 380 : a.slot.move === 'fly_across' ? 380 : a.plan.stance === 'fly' ? 260 : 0); }

  private mouth(t: number) {
    if (this.env) { const i = Math.floor(t * this.env.fps); const v = this.env.v[i] ?? 0; return clamp(v * 2.4); }
    const s = this.segs[this.segAt(t)];
    for (let k = 0; k < s.timed.words.length; k++) { const w = s.timed.words[k]; if (t >= w[1] && t < w[2]) return 0.2 + 0.6 * Math.abs(Math.sin((t - w[1]) * 16 + k)); }
    return 0;
  }

  // ------------------------------------------------------------ the camera
  /** The beat as it is framed at time t: a long beat cuts once, to a closer clean shot (see planCuts). */
  private eff(s: Seg, t: number): Beat { return s.cut && t >= s.cut.t ? { ...s.beat, shot: s.cut.shot, focus: s.cut.focus ?? s.beat.focus } : s.beat; }
  private shotStart(s: Seg, t: number) { return s.cut && t >= s.cut.t ? s.cut.t : s.a; }
  /**
   * Editing (Dec 24 2026): one held picture for 4-6 seconds is what made the videos feel like slides. A long beat cuts
   * once, on a word, from the wide picture to the person it is about, or from the waist to the face. Never while
   * something still has to happen in the wide picture (a flight, a fall, an arrow, someone else acting or walking).
   */
  private planCuts() {
    for (const s of this.segs) {
      const b = s.beat, L = s.b - s.a;
      if (L < 3.2 || s.proj || b.lang === 'hi' || (b.event && ['arrow', 'chakra', 'clash', 'torrent', 'light_column', 'cosmic', 'reveal'].includes(b.event.kind))) continue;
      const wideShot = ['wide', 'establish', 'two', 'push_in'].includes(b.shot);
      if (!wideShot && !(b.shot === 'medium' && L > 4.4)) continue;
      const w = s.timed.words.find((q) => q[1] >= s.a + L * (b.shot === 'establish' ? 0.42 : 0.52));
      const t = w?.[1] ?? 0;
      if (!t || s.b - t < 1.1 || t - s.a < 1.1) continue;
      const target = s.actors.find((a) => a.plan.speaking) ?? s.actors.find((a) => a.slot.c === b.focus) ?? s.actors.find((a) => a.plan.acts.length) ?? s.actors[0];
      if (!target || target.sizeK || s.propLay.some((q) => q.on === target.slot.c) || ['grow', 'shrink', 'exit_left', 'exit_right', 'fly_across', 'fly_in', 'rise', 'cross_left', 'cross_right', 'fade_out'].includes(target.slot.move ?? '')) continue;
      if (target.plan.acts.some((x) => ['fall', 'leap', 'step', 'step_on', 'jump', 'dive', 'kneel_down', 'regrow', 'throw', 'throw2', 'shoot'].includes(x.act) && x.at > s.a + 0.4)) continue;
      if (s.actors.some((a) => (a !== target && a.plan.acts.some((x) => x.at > t - 0.5)) || (a.plan.walk && a.plan.walk.t1 > t))) continue;
      if (b.props.some((q) => q.path || q.move || q.on || q.wraps) || s.tracks.length) continue;
      s.cut = { t: t - 0.06, shot: b.shot === 'establish' && s.actors.length > 1 ? 'wide' : b.shot === 'medium' ? 'close' : 'medium', focus: target.slot.c };
    }
  }
  /** The widest lens that keeps a group inside [YT, YB] (feet or knees at YB) and inside the screen width. */
  /** Half-widths the camera keeps clear for an actor: a body's normal width, or as far as their arms, heads and weapon really go. */
  private sides(a: Actor, s: Seg): { w: number; wl: number; wr: number } {
    if (a.plan.stance === 'fly' || a.airborne(s.a + 0.5)) { const w = this.bodyH(a, s) * 0.6; return { w, wl: w, wr: w }; }
    const m = this.reach(a, s), wl = Math.max(230 * a.size1, m.l + 14), wr = Math.max(230 * a.size1, m.r + 14);
    return { w: Math.max(wl, wr), wl, wr };
  }
  private solve(s: Seg, list: Actor[], o: { YT: number; YB: number; hc: number; knee?: boolean; SX?: number; extra?: { x: number; z: number; h: number; lift: number; w: number; wl?: number; wr?: number }[] }): Cam {
    if (!list.length && !o.extra?.length) return { x: 0, F: DIST, horizon: 900, hc: o.hc, roll: 0 };
    const B = [...list.map((a) => ({ x: a.slot.move === 'fly_across' && !a.slot.act?.some((x) => x.do === 'leap') ? 0 : a.x, z: a.z, h: this.bodyH(a, s), lift: this.staticLift(a), ...this.sides(a, s) })), ...(o.extra ?? [])];
    const L = (b: { w: number; wl?: number }) => b.wl ?? b.w, R = (b: { w: number; wr?: number }) => b.wr ?? b.w;
    const xmin = Math.min(...B.map((b) => b.x - L(b))), xmax = Math.max(...B.map((b) => b.x + R(b)));
    const cx = (xmin + xmax) / 2;
    const horizonFor = (F: number) => o.YB - Math.max(...B.map((b) => (o.hc - (o.knee ? b.h * 0.27 : 0)) * F / (b.z + DIST)));
    const ok = (F: number) => {
      const hz = horizonFor(F);
      for (const b of B) {
        const sc = F / (b.z + DIST);
        if (hz + (o.hc - b.h - b.lift) * sc < o.YT) return false;
        if (Math.max(Math.abs(b.x - L(b) - cx), Math.abs(b.x + R(b) - cx)) * sc > W / 2 - 40) return false;
      }
      return true;
    };
    let lo = 250, hi = 14000;
    for (let k = 0; k < 26; k++) { const m = Math.sqrt(lo * hi); if (ok(m)) lo = m; else hi = m; }
    const cam: Cam = { x: cx, F: lo, horizon: horizonFor(lo), hc: o.hc, roll: 0 };
    // a group too wide for a tall frame can't fill it: instead of leaving them at the bottom under an empty sky, the
    // camera tilts down so they sit in the middle of the picture, full bodies on the ground (owner, Dec 14 2026)
    const tops = B.map((b) => cam.horizon + (o.hc - b.h - b.lift) * (lo / (b.z + DIST))), feet = B.map((b) => cam.horizon + o.hc * (lo / (b.z + DIST)));
    const top = Math.min(...tops), bottom = Math.min(1700, Math.max(...feet));
    if (o.YT < 600 && top > o.YT + 60) cam.horizon -= Math.min(top - o.YT - 60, Math.max(0, (top + bottom) / 2 - 1000));
    if (o.SX !== undefined) cam.x = cx - (o.SX - W / 2) / (lo / (B[0].z + DIST));
    return cam;
  }

  /** A leap that soars out of the shot is followed: the camera picks the leaper up in the air and flies with him. */
  private shotCam(s: Seg, t: number): Cam {
    let base = this.shotCamBase(s, t);
    // a focus walking or running across the beat is followed in the wide shots (he must not run out of the picture)
    const fc = s.actors.find((a) => a.slot.c === s.beat.focus);
    if (fc && (fc.slot.move === 'cross_left' || fc.slot.move === 'cross_right' || fc.stepTo !== undefined) && ['wide', 'establish', 'high', 'two', 'medium_two', 'low'].includes(this.eff(s, t).shot)) base = { ...base, x: base.x + this.posAt(fc, t) - fc.x };
    const lp = s.actors.find((a) => a.flyTo !== undefined && a.slot.move !== 'fly_across' && (a.slot.c === s.beat.focus || s.actors.length === 1));
    const tl = lp?.plan.acts.find((x) => x.act === 'leap')?.at;
    if (!lp || tl === undefined || t < tl + 0.2) return base;
    const sz = this.sizeAt(lp, s, t), xf = this.posAt(lp, t), lf = lp.lift(t) * sz, hh = rigHeight(lp.d) * sz, dir = lp.flyTo ?? 1;
    const follow = frame(xf, lp.z, -(lf + hh * 0.75) - 300, 720, -lf + hh * 0.25 + 200, 1480, 700, W / 2 - 160 * dir); // he flies horizontally, so his height on screen is about half his standing height
    return mixCam(base, follow, glide((t - tl - 0.2) / 0.55));
  }
  private shotCamBase(s: Seg, t: number): Cam {
    const b = this.eff(s, t), u = t - this.shotStart(s, t), L = Math.max(0.5, s.b - this.shotStart(s, t));
    const acts = s.actors.filter((a) => !['fly_across', 'exit_left', 'exit_right'].includes(a.slot.move ?? '') || s.actors.length === 1 || (a.slot.move === 'fly_across' && a.slot.act?.some((x) => x.do === 'leap')));
    const focus = acts.find((a) => a.slot.c === b.focus) ?? acts.find((a) => a.plan.speaking) ?? acts[0];
    const withA = acts.find((a) => a.slot.c === b.with && a !== focus) ?? acts.find((a) => a !== focus);
    // props someone grabs, catches or eats in this beat stay in the wide shots (the sun Hanuman reaches for must be seen)
    const extra = b.props.flatMap((p, i) => !p.high && !p.on && s.actors.some((a) => a.slot.act?.some((x) => x.obj === p.p && ['grab', 'catch', 'eat', 'lift', 'reach'].includes(x.do))) ? [{ x: (this.mir[s.i] ? -1 : 1) * (typeof p.at === 'number' ? p.at * 500 : POS_X[p.at ?? 'center']), z: 0, h: propHeight(p.p) * (p.size ?? 1), lift: 0, w: propHeight(p.p) * (p.size ?? 1) * 0.5 }] : []);
    // big things in the scene belong in the picture: a serpent, a mountain or a horse is never cut off by the frame
    for (const [i, p] of b.props.entries()) {
      const L0 = s.propLay[i]; if (p.high || p.on || p.move || L0?.wraps || (p.path && Math.abs(p.path[0].on || p.path[0].at ? 0 : p.path[0].x ?? 0) > 1.3)) continue;
      const h = propHeight(p.p) * (L0?.size ?? p.size ?? 1);
      if (p.p === 'chariot' && L0?.rider) { const k = L0.size ?? 1; extra.push({ x: L0.x, z: L0.z, h: 500 * k, lift: 0, w: (L0.long ? 560 : 430) * k }); } // a chariot somebody rides is never cut off either
      if (p.p === 'yagna') { const k = L0?.size ?? p.size ?? 1; extra.push({ x: L0?.x ?? 0, z: L0?.z ?? 0, h: 420 * k, lift: 0, w: 200 * k }); } // the fire everybody is looking at
      if (h > 420 && ['serpent', 'mountain', 'horse', 'cow', 'deer', 'boulder', 'lotus'].includes(p.p)) extra.push({ x: L0?.x ?? 0, z: L0?.z ?? 0, h, lift: 0, w: h * (p.p === 'serpent' ? 0.56 : 0.42) });
    }
    for (const p of b.props) for (const q of p.path ?? []) if (!p.high && q.x !== undefined && Math.abs(q.x) <= 1.3 && (q.y ?? 0) <= 1.7) extra.push({ x: q.x * 500 * (this.mir[s.i] ? -1 : 1), z: 0, h: 160, lift: Math.max(0, q.y ?? 0) * 900, w: 120 });
    // where somebody goes into the water is always in the picture, with room for the leap and the splash
    for (const a of acts) if (a.wet) for (const v of s.splashes ?? []) { extra.push({ x: v.x, z: v.z, h: 620, lift: 0, w: 420 }); extra.push({ x: a.x, z: 0, h: this.bodyH(a, s), lift: rigHeight(a.d) * 0.75, w: 300 }); }
    // and so do the stops of a free path (unless they leave the picture on purpose)
    for (const a of acts) for (const q of a.slot.path ?? []) if (Math.abs(q.x ?? 0) <= 1.3 && (q.y ?? 0) <= 1.7) extra.push({ x: q.x !== undefined ? q.x * 500 * (this.mir[s.i] ? -1 : 1) : a.x, z: 0, h: this.bodyH(a, s) * (q.size ? q.size / a.size1 : 1), lift: Math.max(0, q.y ?? 0) * rigHeight(a.d), w: Math.max(260 * (q.size ?? a.size1), this.sides(a, s).w * (q.size ? q.size / a.size1 : 1)) });
    const wide = () => this.solve(s, acts, { YT: 400, YB: 1530, hc: 540, extra });
    const pathX = b.crowd?.path !== undefined ? b.crowd.path * (this.mir[this.segs.indexOf(s)] ? -1 : 1) : 0;
    if (!focus && extra.length) return this.solve(s, [], { YT: 460, YB: 1500, hc: 700, extra });
    if (!focus) return b.shot === 'flyover' ? { x: pathX * 0.8, F: DIST * 0.8, horizon: 560, hc: 1250 - 350 * glide(u / L), roll: 0, z: 5200 * glide(u / L) } : b.shot === 'high' ? { ...WIDE_HIGH } : { x: 0, F: DIST * 0.9, horizon: 1050, hc: 600, roll: 0 };
    const facing = Math.sign((focus.plan.faceX ?? (focus.x > 0 ? -1 : 1) * 1e4) - focus.x) || 1;
    const fx = focus.slot.move === 'exit_left' || focus.slot.move === 'exit_right' ? focus.x : this.posAt(focus, t), fz = focus.z, h = this.bodyH(focus, s) * (['meditate', 'sit'].includes(focus.plan.stance) ? 0.62 : 1), lift = this.staticLift(focus);
    const fs = this.sizeAt(focus, s, Math.min(t, s.a + L * 0.55));
    // seated / kneeling people have their face lower: frame where it really is
    const seatDrop = ['meditate', 'sit'].includes(focus.plan.stance) ? 0.4 : focus.plan.stance === 'kneel' ? 0.18 : 0;
    const faceY = rigFaceY(focus.d) * (focus.slot.move === 'grow' ? lerp(1, focus.size1, 0.55) : fs) - lift + seatDrop * rigHeight(focus.d) * fs, hh = rigHeight(focus.d) * fs;
    const room = W / 2 - facing * 110;
    const medium = () => {
      const c = frame(fx, fz, -(h + lift) - 20, 470, seatDrop >= 0.4 ? -lift + 40 : -(hh * 0.47 + lift), 1380, hh * 0.72, room);
      // four arms, ten heads or a wide weapon don't fit a waist shot: step back until they do
      const w = this.sides(focus, s), sc = c.F / (fz + DIST);
      return room - w.wl * sc < 0 || room + w.wr * sc > W ? this.solve(s, [focus], { YT: 430, YB: 1720, hc: 620, knee: true }) : c;
    };
    const close = () => frame(fx, fz, faceY - hh * 0.15, 620, faceY + hh * 0.16, 1290, -faceY, room);
    const extreme = () => frame(fx, fz, faceY - hh * 0.06, 640, faceY + hh * 0.095, 1400, -faceY, W / 2);
    // an arrow / discus flies across the row: a wide shot holds on both (no whip pans: they were hard to follow). A two, medium
    // or close shot stays what was planned, and the arrow comes in or goes out at the edge of the picture (Dec 26 2026)
    if (s.proj && !['two', 'medium', 'close'].includes(b.shot)) return wide();
    const two = this.pairOf(s, b), pair = two ? acts.filter((a) => two.has(a)) : acts;
    // a flight across the sky: the camera follows the flyer (a static wide shot would be empty most of the beat)
    if (focus.slot.move === 'fly_across' && ['wide', 'establish', 'track', 'medium'].includes(b.shot)) {
      const xf = this.posAt(focus, t), lf = focus.lift(t);
      return frame(xf, fz, -(hh * 0.5 + lf) - 700, 520, -lf + 300, 1340, 700, W / 2 - 160);
    }
    // when one of a two shot collapses, both stay in the picture and it opens down to the ground
    if (b.shot === 'two' && withA) {
      const who = pair.length ? pair : acts, down = Math.min(...who.flatMap((a) => a.plan.acts.filter((x) => x.act === 'fall').map((x) => x.at)));
      const knees = this.solve(s, who, { YT: 430, YB: 1760, hc: 620, knee: true });
      return t > down ? mixCam(knees, this.solve(s, who, { YT: 430, YB: 1540, hc: 620 }), glide((t - down + 0.1) / 0.5)) : knees;
    }
    // a focus that collapses pulls the camera down to the ground with it
    const fall = focus.plan.acts.find((x) => x.act === 'fall');
    if (fall && t > fall.at && TIGHT.has(b.shot)) {
      const base = b.shot === 'close' || b.shot === 'extreme' ? close() : medium();
      const ground = frame(fx, fz, -hh, 640, 0, 1500, 300, W / 2);
      return mixCam(base, ground, glide((t - fall.at + 0.1) / 0.5));
    }
    switch (b.shot) {
      case 'establish': return this.solve(s, acts, { YT: 640, YB: 1500, hc: 820, extra });
      case 'flyover': { // high above, flying forward into the scene (the cast passes below and behind)
        const c0 = this.solve(s, acts, { YT: 1000, YB: 1620, hc: 1700 });
        return { ...c0, z: 4200 * glide(u / L), hc: 1700 - 500 * glide(u / L) };
      }
      case 'high': return this.solve(s, acts, { YT: 820, YB: 1520, hc: 2600 });
      case 'low': return this.solve(s, [focus], { YT: 280, YB: 1760, hc: 70, SX: room });
      case 'two': case 'medium': case 'track': return medium(); // two: only when nobody shares it (see above)
      case 'close': return close();
      case 'extreme': return extreme();
      case 'push_in': return mixCam(wide(), acts.length > 1 ? this.solve(s, acts, { YT: 430, YB: 1760, hc: 620, knee: true, extra }) : medium(), ( // everybody stays whole: a push never cuts a third person in half
        focus.deck && !s.propLay.some((q) => q.rider === focus.slot.c) ? 0.3 : 0.8) * glide(u / L)); // someone on a serpent or a lotus is seen with it
  // a gentle push toward the focus (or the focus and the one they face off with), never a lurch into a face
      case 'pull_out': return mixCam(close(), wide(), glide(u / L));
      case 'reveal': {
        const a = frame(fx, fz, -(hh * 0.4 + lift), 560, -lift, 1700, 80, W / 2);
        const c = frame(fx, fz, -(this.bodyH(focus, s, true) + lift) - 30, 360, -(rigHeight(focus.d) * focus.size1 * 0.45 + lift), 1500, 160, W / 2);
        return mixCam(a, c, glide((u - 0.2) / (L * 0.8)));
      }
      default: return wide();
    }
  }

  /** The slow push stops where it would start to cut somebody off (on a long line it used to push people out of the picture). */
  private keepIn(s: Seg, t: number, still: Cam, cam: Cam): Cam {
    const shot = this.eff(s, t).shot; if (shot === 'close' || shot === 'extreme') return cam;
    const two = this.pairOf(s, this.eff(s, t));
    const who = s.actors.filter((a) => (!two || two.has(a)) && (!SOLO.has(shot) || a.slot.c === this.eff(s, t).focus || s.actors.length === 1) && !a.wet && !a.airborne(t) && a.alpha(t) > 0.5 && !['exit_left', 'exit_right', 'fly_across', 'fade_out'].includes(a.slot.move ?? '') && !a.slot.path?.some((q) => Math.abs(q.x ?? 0) > 1.3 || (q.y ?? 0) > 1.7));
    const over = (c: Cam) => Math.max(-1e4, ...who.map((a) => { const m = this.reach(a, s), p = project(c, this.posAt(a, t), 0, a.zAt?.(t) ?? a.z); return Math.max(8 - (p.x - m.l * p.s), p.x + m.r * p.s - (W - 8)); }));
    if (over(cam) <= 0) return cam;
    if (over(still) >= over(cam)) return cam;
    let lo = 0, hi = 1; for (let k = 0; k < 9; k++) { const m = (lo + hi) / 2; if (over(mixCam(still, cam, m)) <= 0) lo = m; else hi = m; }
    return mixCam(still, cam, lo);
  }
  private camAt(i: number, t: number): Cam {
    const s = this.segs[i], u = t - s.a, shot = this.eff(s, t).shot;
    let cam = this.shotCam(s, t);
    const still = cam;
    if (!MOVING.has(shot)) cam = pushed(cam, t - this.shotStart(s, t), i === 0 ? OPEN_PUSH : shot === 'establish' ? 0.02 : 0.022);
    if (cam !== still) cam = this.keepIn(s, t, still, cam); // the opening shot moves from the first frame (a still opening gets swiped)
    if (i === 0 && u < 1.2) { const k = glide(u / 1.2); cam = mixCam({ ...cam, F: cam.F * 0.86, horizon: H * 0.45 + (cam.horizon - H * 0.45) * 0.86, x: cam.x * 0.9 }, cam, k); } // a soft settle-in, not a punch
    if (s.glideIn && u < GLIDE) { const p = this.segs[i - 1]; cam = mixCam(pushed(this.shotCam(p, s.a), s.a - p.a, 0.028), cam, glide(u / GLIDE)); }
    return cam;
  }

  /** Impact kick: the frame jumps and alternates sign every frame for ~7 frames, decaying. */
  private kick(t: number) {
    let x = 0, y = 0;
    for (const h of this.hits) {
      const n = Math.floor((t - h.t) * FPS);
      if (n < 0 || n >= 8) continue;
      const a = h.amp * (1 - n / 8), sg = n % 2 ? -1 : 1;
      x += sg * a; y += -sg * a * 0.6;
    }
    return { x, y };
  }

  // ------------------------------------------------------------ drawing
  draw(ctx: Ctx) {
    const t = Math.min(this.t, this.total - 1e-3);
    const i = this.segAt(t), s = this.segs[i], u = t - s.a, prev = this.segs[i - 1];
    const fade = !!prev && (prev.beat.scene !== s.beat.scene || prev.beat.mood !== s.beat.mood);
    this.drawBeat(ctx, i, t);
    if (fade && u < TR) {
      if (!this.cache || this.cache.i !== i - 1) {
        const canvas = this.cache?.canvas ?? createCanvas(W, H);
        this.drawBeat(canvas.getContext('2d'), i - 1, s.a);
        this.cache = { i: i - 1, canvas };
      }
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1 - ease(u / TR); ctx.drawImage(this.cache.canvas, 0, 0); ctx.restore();
    }
    if (t < 0.3) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(0,0,0,${1 - t / 0.3})`; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    this.drawText(ctx, i, t);
  }

  private drawText(ctx: Ctx, i: number, t: number) {
    const s = this.segs[i], u = t - s.a;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const fadeIn = clamp((t - 0.1) / 0.5);
    const titleA = i === 0 && this.story.title ? clamp(u / 0.5) * clamp((Math.min(s.b, TITLE_SEC) - t) / 0.4) : 0; // title only for the first ~2.5 s, so the opening reads as action, not a title card
    const cardA = s.beat.text ? clamp((u - (s.beat.shot === 'reveal' ? (s.b - s.a) * 0.6 : 0.15)) / 0.35) * clamp((s.b - t) / 0.3) : 0;
    const scrim = Math.max(titleA, cardA, this.story.part ? 0.5 : 0);
    if (scrim > 0) { const g = ctx.createLinearGradient(0, 0, 0, 760); g.addColorStop(0, `rgba(8,5,3,${0.55 * scrim})`); g.addColorStop(1, 'rgba(8,5,3,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, 760); }
    if (this.story.part) partChip(ctx, this.story.part.toUpperCase(), fadeIn);
    title(ctx, this.story.title, titleA, this.story.part ? 320 : 300);
    if (s.beat.text) drawCard(ctx, s.beat.text, cardA, t, titleA > 0 ? 210 : this.story.part ? 30 : 0);
    if (this.story.captions && s.beat.lang !== 'hi') { const g = ctx.createLinearGradient(0, 1430, 0, 1760); g.addColorStop(0, 'rgba(8,5,3,0)'); g.addColorStop(0.5, 'rgba(8,5,3,0.35)'); g.addColorStop(1, 'rgba(8,5,3,0)'); ctx.fillStyle = g; ctx.fillRect(0, 1430, W, 330); caption(ctx, s.timed.words, t); }
  }

  /** How fast an actor moves through the world right now (units per second). */
  private speedOf(a: Actor, t: number) { const dt = 1 / 30; return Math.hypot(this.posAt(a, t) - this.posAt(a, t - dt), a.lift(t) - a.lift(t - dt)) / dt; }
  /** Streaks of air rushing past a fast mover. */
  private speedLines(ctx: Ctx, d: Drawn, sp: number, t: number) {
    const k = Math.min(1, (sp - 1400) / 2600);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.lineCap = 'round';
    const cy = d.sy - (rigHeight(d.a.d) * 0.5 + d.lift) * d.s;
    for (let i = 0; i < 26; i++) {
      const r = Math.sin(i * 91.7) * 0.5 + 0.5, y = cy + (r - 0.5) * 900 * Math.max(0.6, d.s), len = 200 + 500 * k * (0.5 + r);
      const x = ((t * (2600 + r * 1800) + i * 263) % (W + len * 2)) - len;
      ctx.strokeStyle = `rgba(255,255,255,${(0.12 + 0.25 * k) * (0.5 + r * 0.5)})`; ctx.lineWidth = 2 + 4 * r;
      ctx.beginPath(); ctx.moveTo(W - x, y); ctx.lineTo(W - x + len, y); ctx.stroke();
    }
    ctx.restore();
  }

  /** Whom a two shot shows when more people are in the beat: its two, anybody between them, and whoever is speaking. Null = the shot doesn't leave anybody out this way. */
  private pairOf(s: Seg, b: Beat): Set<Actor> | null {
    if (b.shot !== 'two' || s.actors.length < 3) return null;
    const f = s.actors.find((a) => a.slot.c === b.focus) ?? s.actors.find((a) => a.plan.speaking) ?? s.actors[0], w = s.actors.find((a) => a.slot.c === b.with && a !== f) ?? s.actors.find((a) => a !== f)!;
    const lo = Math.min(f.x, w.x), hi = Math.max(f.x, w.x);
    return new Set(s.actors.filter((a) => a === f || a === w || a.plan.speaking || (a.x > lo && a.x < hi)));
  }
  /** Who is drawn at time t: a two shot shows its two, a shot of one person nobody half in frame beside them (except the other one of a blow). */
  private onScreen(s: Seg, now: Drawn[], t: number): Drawn[] {
    const b = this.eff(s, t), two = this.pairOf(s, b), f = now.find((d) => d.a.slot.c === b.focus) ?? now[0];
    if (two) return now.filter((d) => two.has(d.a));
    if (!SOLO.has(b.shot) || !f) return [...now];
    const blow = (d: Drawn) => !!s.lunges?.some((l) => t >= l.t0 && t <= l.back + 1 && ((l.a === d.a && l.tg === f.a) || (l.tg === d.a && l.a === f.a)));
    return now.filter((d) => d === f || this.clearOf(d, f) || blow(d));
  }

  /** Another actor far enough to the side of the focus that it doesn't overlap it on screen (can stay in a medium shot). */
  private clearOf(d: Drawn, f: Drawn) { return Math.abs(d.sx - f.sx) > 300 * Math.max(d.s, f.s) && Math.abs(d.z - f.z) < 300 && d.sx > -80 && d.sx < W + 80; }

  /** Where each actor is right now, on screen. */
  private placed(s: Seg, cam: Cam, t: number): Drawn[] {
    const out: Drawn[] = [];
    for (const a of s.actors) {
      const x = this.posAt(a, t), size = this.sizeAt(a, s, t), lift = a.lift(t), alpha = a.alpha(t);
      const z = a.zAt?.(t) ?? a.z;
      if (z - (cam.z ?? 0) + DIST < 150) continue; // the camera has flown past them
      const p = project(cam, x, 0, z);
      out.push({ a, x, z, size, lift, alpha, sx: p.x, sy: p.y, s: p.s * size, f: 1 });
    }
    return out;
  }

  private drawBeat(ctx: Ctx, i: number, t: number) {
    const s = this.segs[i], b = this.eff(s, t), pal = PALETTES[b.mood];
    let cam = this.camAt(i, t);
    const k = this.kick(t);
    const s0 = cam.F / DIST;
    cam = { ...cam, x: cam.x - k.x / s0, horizon: cam.horizon + k.y };
    const now = this.placed(s, cam, t);
    setOpts.waterSide = this.waterSide(s);
    const wading = b.water === 'in' && ['river', 'ocean', 'lanka'].includes(b.scene);
    setOpts.inWater = wading;
    // background (blurred for tight shots: depth of field)
    const dof = DOF[b.shot] ?? 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (dof > 0) {
      const bc = this.back.getContext('2d');
      view.base = 0.5;
      drawBack(bc, b.scene, b.mood, cam, t);
      this.drawProps(bc, s, cam, t, true);
      if (b.crowd) { bc.setTransform(0.5, 0, 0, 0.5, 0, 0); drawCrowd(bc, b.crowd, cam, t, pal, this.mir[i] ? -1 : 1, s.a); }
      view.base = 1;
      ctx.save(); ctx.filter = `blur(${dof}px)`; ctx.drawImage(this.back, -dof * 2, -dof * 2, W + dof * 4, H + dof * 4); ctx.restore();
    } else {
      drawBack(ctx, b.scene, b.mood, cam, t);
      this.drawProps(ctx, s, cam, t, true);
      if (b.crowd) { ctx.setTransform(1, 0, 0, 1, 0, 0); drawCrowd(ctx, b.crowd, cam, t, pal, this.mir[i] ? -1 : 1, s.a); }
    }
    // cosmic form opens behind the focus
    const focusD = now.find((d) => d.a.slot.c === b.focus) ?? now[0];
    if (b.event?.kind === 'cosmic' && focusD) this.cosmic(ctx, focusD, t - s.a, pal.accent, pal.light);
    if (b.event?.kind === 'light_column' && focusD) this.lightColumn(ctx, focusD, t - s.a, pal.light, false);
    this.drawProps(ctx, s, cam, t, false);
    if (b.event?.kind === 'fire') this.groundFire(ctx, s, cam, t, 'back');
    // characters, far to near; the focus and speakers in front at equal depth
    // close shots show ONE person: nobody else half in frame in front of or behind them
    const solo = SOLO.has(b.shot) && !!focusD;
    const order = this.onScreen(s, now, t).sort((p, q) => q.z - p.z || (p.a.plan.speaking ? 1 : 0) - (q.a.plan.speaking ? 1 : 0) || (p.a.slot.c === b.focus ? 1 : 0) - (q.a.slot.c === b.focus ? 1 : 0));
    const zf = focusD?.z ?? 0;
    for (const d of order) this.groundShadow(ctx, s, d, t, cam); // all shadows first: they lie on the ground, never over somebody
    for (const d of order) {
      if (d.alpha <= 0.01) continue;
      const haze = clamp(d.z / 2400) * 0.55;
      // the back row of a group is a touch soft in wide shots (just enough to put the eye on the people in front)
      const blur = TIGHT.has(b.shot) && d !== focusD ? Math.min(6, Math.abs(d.z - zf) / 260 + (b.shot === 'close' || b.shot === 'extreme' ? 3 : 1)) : d.z > 900 ? d.z / 1400 : d.z === BACK_ROW && d !== focusD ? 1.1 : 0;
      // fast movers (flying, leaping, sprinting) leave afterimages and streak lines behind them
      const sp = this.speedOf(d.a, t);
      if (sp > 1400 && d.alpha > 0.5) {
        this.speedLines(ctx, d, sp, t);
        for (const k of [3, 2, 1]) { const tt = t - k * 0.03, gx = this.posAt(d.a, tt); const q = project(cam, gx, 0, d.z); ctx.save(); this.drawActor(ctx, s, { ...d, x: gx, sx: q.x, lift: d.a.lift(tt), alpha: 0.12 + 0.1 * (3 - k) }, tt); ctx.restore(); }
      }
      // someone coming up out of the ground or a fire (a path that starts below it) is only seen above it
      const from = this.risesFrom(s, d, cam);
      if (from !== null) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.beginPath(); ctx.rect(0, 0, W, from); ctx.clip(); }
      this.lit(ctx, s, d, t, pal, haze, blur);
      if (from !== null) ctx.restore();
    }
    if (b.event?.kind === 'fire') this.groundFire(ctx, s, cam, t, 'front');
    this.drawChariotFronts(ctx, s, { ...cam, t });
    if (wading) this.waterFront(ctx, cam, t, pal, b.scene === 'river');
    for (const v of s.splashes ?? []) { const u = (t - v.t) / 0.95; if (u > 0 && u < 1) { const q = project(cam, v.x, 0, v.z); splash(ctx, q.x, q.y, Math.max(0.5, q.s * 1.5), u); this.plume(ctx, q.x, q.y, Math.max(0.5, q.s * 1.6), u); if (u < 0.7) splash(ctx, q.x, q.y, Math.max(0.3, q.s * 0.7), u / 0.7); } }
    this.drawObjects(ctx, s, t, now, cam);
    this.drawEvent(ctx, s, t, now, cam, order);
    if (b.event?.kind === 'light_column' && focusD) this.lightColumn(ctx, focusD, t - s.a, pal.light, true);
    if (b.event?.kind === 'torrent') this.torrent(ctx, s, t, now);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    view.base = 1;
    drawFront(ctx, b.scene, b.mood, cam, t);
    const fsx = focusD?.sx ?? W / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const f of b.fx) if (f !== 'shake') drawFx(ctx, f, t, clamp((t - s.a) / 0.5) * clamp((s.b - t) / 0.4 + (i < this.segs.length - 1 && this.segs[i + 1].beat.fx.includes(f) ? 1 : 0)), pal, fsx);
    // god rays from glowing characters
    for (const d of order) { const g = d.a.glow(t); if (g > 0.45 && d.alpha > 0.3 && (!solo || d === focusD)) this.rays(ctx, d.sx, d.sy - (rigFaceY(d.a.d) * -1 + d.lift) * d.s, d.s, pal.light, (g - 0.45) * d.alpha, t); }
    this.grade(ctx, pal.light, pal.fog);
  }

  /** The altar in this beat, if any: its place, and the height of its fire bowl. */
  private altarOf(s: Seg) { const i = s.beat.props.findIndex((p) => p.p === 'yagna' && !p.high && !p.on); if (i < 0) return null; const L = s.propLay[i], size = L.size ?? s.beat.props[i].size ?? 1; return { x: L.x, z: L.z, size, top: 118 * size }; }
  /** The screen height below which somebody rising out of the ground (or out of the altar's fire) can't be seen yet. */
  private risesFrom(s: Seg, d: Drawn, cam: Cam): number | null {
    if (!d.a.slot.path?.some((q) => (q.y ?? 0) < -0.02) || d.a.wet || s.beat.water === 'in' || ['sky', 'cosmos', 'underwater', 'heaven'].includes(s.beat.scene)) return null;
    const al = this.altarOf(s), q = project(cam, d.x, 0, d.z);
    return al && Math.abs(al.x - d.x) < 200 * al.size ? q.y - al.top * q.s : q.y;
  }
  /**
   * A fire on the ground (owner, Dec 25 2026: nobody stands in the flames, and they never end in a straight line). With an
   * altar in the scene the fire is the altar's, tall in its bowl; without one it burns in rows behind the people.
   */
  private groundFire(ctx: Ctx, s: Seg, cam: Cam, t: number, layer: 'back' | 'front') {
    const on = clamp((t - s.a + 0.25) / 0.7), al = this.altarOf(s);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (al) {
      const q = project(cam, al.x, 0, al.z), k = q.s * al.size, y = q.y - 122 * k;
      if (layer === 'back') { glowCircle(ctx, q.x, y - 160 * k, 760 * k, '#ff8a2e', 0.5 * on); fireRow(ctx, t, q.x - 150 * k, q.x + 150 * k, () => y + 10 * k, 520 * k * on, 5, 0.95, 5); }
      else fireRow(ctx, t, q.x - 140 * k, q.x + 140 * k, () => y + 16 * k, 150 * k * on, 7, 0.95, 17);
    } else if (layer === 'back') for (const [z, h, n, a] of [[1500, 520, 13, 0.55], [800, 430, 11, 0.8]] as const) {
      const q = project(cam, 0, 0, z); fireRow(ctx, t + z, -90, W + 90, (x) => q.y + Math.sin(x * 0.011 + z) * 26 * q.s, h * q.s * on, n, a, z);
    }
    ctx.restore();
  }

  /**
   * How far a character really reaches to each side and up in a beat, with everything on them (raised arms, ten heads, a
   * held weapon), measured from the drawing itself. The camera and the frame check use it, so nothing is cut off
   * (owner, Dec 25 2026). World units, at the character's size.
   */
  private reach(a: Actor, s: Seg): { l: number; r: number; top: number } {
    const key = `${s.i}:${a.slot.c}`, have = this.reaches.get(key); if (have) return have;
    const out = { l: 0, r: 0, top: 0 }; this.reaches.set(key, out);
    const L = s.b - s.a, hands = new Map(this.hands);
    for (const u of [0.12, 0.35, 0.55, 0.75, 0.95, ...a.plan.acts.slice(0, 3).map((x) => clamp((x.at + 0.35 - s.a) / L))]) { const m = this.spanAt(a, s, s.a + L * u); if (m) { out.l = Math.max(out.l, m.l); out.r = Math.max(out.r, m.r); out.top = Math.max(out.top, m.top); } }
    this.hands = hands;
    return out;
  }
  private reaches = new Map<string, { l: number; r: number; top: number }>();
  private spanAt(a: Actor, s: Seg, t: number): { l: number; r: number; top: number } | null {
    const n = 420, size = this.sizeAt(a, s, t), k = 0.17 / Math.max(1, (a.d.height ?? 1)), c = this.span.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, n, n);
    this.drawActor(c, s, { a, x: this.posAt(a, t), z: a.z, size, lift: 0, alpha: 1, sx: n / 2, sy: n - 90, s: k, f: 1 }, t);
    const px = c.getImageData(0, 0, n, n).data; let x0 = n, x1 = -1, y0 = n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (px[(y * n + x) * 4 + 3] > 150) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; }
    return x1 < 0 ? null : { l: (n / 2 - x0) / k * size, r: (x1 - n / 2) / k * size, top: (n - 90 - y0) / k * size };
  }
  private span = createCanvas(420, 420);

  private rigFor(s: Seg, d: Drawn, t: number) {
    const a = d.a;
    const preLeap = a.slot.move === 'fly_across' && !a.airborne(t);
    const flying = preLeap ? false : a.airborne(t) || a.plan.stance === 'fly';
    const canon00 = a.slot.hold ? itemsFor({ ...a.d, hold: { ...a.d.hold, ...a.slot.hold } }) : itemsFor(a.d);
    // what this character holds right now from the beat's objects: a right/left hand thing replaces that hand's own item
    // for a while; one thing in both hands puts both hand items away (you can't carry a boulder and a mace)
    let both: { o: string; size: number } | undefined;
    const canon0 = { ...canon00 } as typeof canon00;
    for (const tr of s.tracks) { const { p } = phaseAt(tr, t); if (p.k !== 'held' || p.who !== a.slot.c) continue; if (p.hand === 'both') both = { o: tr.o, size: tr.size }; else if (p.hand === 'right') canon0.near = tr.o as never; else canon0.far = tr.o as never; }
    // a hand item this character threw, gave away or ate is no longer in the hand
    for (const tr of s.tracks) {
      const p0 = tr.phases[0], { p } = phaseAt(tr, t);
      if (p0?.k !== 'held' || p0.who !== a.slot.c || (p.k === 'held' && p.who === a.slot.c)) continue;
      if (canon0.near === tr.o) canon0.near = undefined;
      if (canon0.far === tr.o) canon0.far = undefined;
    }
    // a baby is always carried in both arms, and twins together
    const babies = [canon0.near, canon0.far].filter((o) => !!o && isBaby(o as string));
    if (!both && babies.length) both = { o: babies[0] as string, size: 1 };
    const twins = babies.length === 2;
    if (both) { canon0.near = undefined; canon0.far = undefined; }
    const plan = { ...a.plan, ...(preLeap && a.plan.stance === 'fly' ? { stance: 'stand' as never } : {}), fly: flying, glow: a.glow(t), bothHold: !!both, items: { right: !!both || (!!canon0.near && canon0.near !== 'none'), left: !!both || (!!canon0.far && canon0.far !== 'none') }, flyDir: a.flyTo !== undefined ? Math.sign(a.flyTo) || 1 : a.slot.move === 'fly_in' ? -Math.sign(a.flyFrom ?? 1) || -1 : undefined };
    const { rig } = actorRig(a.d, plan, t, d.x, (tt) => this.mouth(tt), [s.a]);
    if (a.slot.move === 'fly_across' || a.slot.move === 'fly_in') rig.bob = 0;
    if (flying && a.slot.move !== 'fly_in' && a.slot.move !== 'fly_across') rig.bob = 240 + Math.sin(t * 2) * 16;
    if (a.slot.move === 'fly_in' && !flying) rig.pitch = 0;
    rig.bob += d.lift / (a.d.height ?? 1); // drawRig scales by the character's height: a short child stands exactly on the deck too
    // Items belong to a HAND, not to a side of the screen: the weapon hand is the right hand, which is the camera-side
    // arm when the character faces right and the far arm when it faces left. Items never jump between hands
    // (the acting moves the arm poses instead, see acting.ts).
    const canon = canon0;
    const right = rig.yaw >= 0;
    const hold = { near: right ? canon.near : canon.far, far: right ? canon.far : canon.near, un: right ? canon.un : canon.uf, uf: right ? canon.uf : canon.un, both: both && twins ? { ...both, twins } : both };
    rig.hold = hold;
    rig.arrows = a.arrows?.filter((q) => t >= q.t0).map((q) => q.front);
    return rig;
  }

  /** The water thrown up where somebody goes in: a crown of white water that rises, breaks and falls back. */
  private plume(ctx: Ctx, x: number, y: number, k: number, u: number) {
    const h = Math.sin(Math.min(1, u * 1.15) * Math.PI) * 430 * k; if (h <= 2) return;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 0.9 * (1 - u * u);
    for (const [dx, hh, w] of [[-120, 0.55, 46], [120, 0.6, 46], [-62, 0.85, 52], [66, 0.8, 52], [0, 1, 58]] as const) {
      const tx = x + dx * k * (1 + u * 0.9), g = ctx.createLinearGradient(0, y - h * hh, 0, y); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(190,226,236,0.55)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x + dx * k * 0.6 - w * k, y); const r = w * k * 0.62, top = y - h * hh + r; ctx.quadraticCurveTo(tx - r * 0.7, y - h * hh * 0.45, tx - r, top); ctx.arc(tx, top, r, Math.PI, 0); ctx.quadraticCurveTo(tx + r * 0.7, y - h * hh * 0.45, x + dx * k * 0.6 + w * k, y); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  /** The water in front of people who stand in it: it covers their feet, breaks around them, and runs on toward us. */
  private waterFront(ctx: Ctx, cam: Cam, t: number, pal: Pal, river: boolean) {
    const q = project(cam, 0, 0, 0), y0 = q.y - 78 * q.s, deep = mix(river ? '#2a7486' : '#1f5488', pal.skyBot, 0.12);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    const wave = (x: number) => y0 + Math.sin(x * 0.012 + t * 1.7) * 9 * q.s + Math.sin(x * 0.031 - t * 2.3) * 5 * q.s;
    ctx.beginPath(); ctx.moveTo(0, wave(0)); for (let x = 24; x <= W + 24; x += 24) ctx.lineTo(x, wave(x)); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath();
    const g = ctx.createLinearGradient(0, y0, 0, H); g.addColorStop(0, rgba(mix(deep, pal.light, 0.2), 0.72)); g.addColorStop(0.25, rgba(deep, 0.93)); g.addColorStop(1, shade(deep, -0.35)); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(244,250,246,0.75)'; ctx.lineWidth = Math.max(3, 7 * q.s); ctx.beginPath(); for (let x = 0; x <= W + 24; x += 24) if (x) ctx.lineTo(x, wave(x)); else ctx.moveTo(x, wave(x)); ctx.stroke();
    ctx.lineCap = 'round'; ctx.lineWidth = 4;
    for (let i = 0; i < 26; i++) { const k = (i * 0.618) % 1, y = y0 + 40 + k * k * (H - y0), x = ((i * 397 + t * (30 + k * 60)) % (W + 300)) - 150, w = 50 + k * 120; ctx.strokeStyle = rgba(mix(deep, '#ffffff', 0.45), 0.4); ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x, y - 9, x + w, y); ctx.stroke(); }
    ctx.restore();
  }

  /**
   * Where the light comes from in this beat, for shadows. The sun and moon are drawn behind the characters on the right, so
   * shadows lie toward us and to the left: long at dawn and dusk, short by day. No sun (storm, mist), indoors and under
   * water: only the soft dark patch where something touches the ground. In the water or in the sky: none at all.
   */
  private shade(s: Seg): { contact: number; cast: number; len: number; lean: number } {
    const b = s.beat, pal = PALETTES[b.mood];
    if (b.water === 'in' || ['sky', 'cosmos'].includes(b.scene)) return { contact: 0, cast: 0, len: 0, lean: 0 };
    const indoors = ['palace', 'throne', 'temple', 'cave', 'underworld', 'underwater', 'void', 'heaven'].includes(b.scene) || ['interior', 'cave', 'sky'].includes(LIB.scenes.get(b.scene)?.kind ?? '');
    if (indoors || pal.sun === 'none' || b.fx.includes('rain')) return { contact: 0.42, cast: 0, len: 0, lean: 0 };
    const low = pal.sunY > -700; // the sun near the horizon
    return { contact: 0.36, cast: pal.sun === 'moon' ? 0.2 : 0.32, len: low ? 0.3 : 0.17, lean: low ? 0.5 : 0.28 };
  }
  /** Lays what is in this.lay (standing at sx, sy on the ground) down on the ground as a soft shadow that starts at its feet. */
  private castLayer(ctx: Ctx, box: [number, number, number, number], sx: number, sy: number, tall: number, L: { cast: number; len: number; lean: number }, k: number) {
    const [x0, y0, w, h] = box; if (w < 4 || h < 4) return;
    const r = this.rim.getContext('2d');
    r.setTransform(1, 0, 0, 1, 0, 0); r.globalAlpha = 1; r.globalCompositeOperation = 'source-over'; r.clearRect(x0 - 2, y0 - 2, w + 4, h + 4); r.drawImage(this.lay, x0, y0, w, h, x0, y0, w, h);
    r.globalCompositeOperation = 'source-in';
    const g = r.createLinearGradient(0, sy, 0, sy - Math.max(40, tall)); g.addColorStop(0, 'rgba(14,6,24,1)'); g.addColorStop(1, 'rgba(14,6,24,0.35)'); // fainter the farther it falls
    r.fillStyle = g; r.fillRect(x0, y0, w, h); r.globalCompositeOperation = 'source-over';
    // a point y above the feet goes lean*y to the left and len*y toward us; the feet themselves don't move
    ctx.save(); ctx.setTransform(1, 0, L.lean, -L.len, -L.lean * sy, sy * (1 + L.len)); ctx.globalAlpha = L.cast * k; ctx.filter = 'blur(2.5px)';
    ctx.drawImage(this.rim, x0, y0, w, h, x0, y0, w, h); ctx.restore(); ctx.filter = 'none';
  }
  private patch(ctx: Ctx, sx: number, sy: number, half: number, alpha: number) {
    ctx.save(); ctx.setTransform(1, 0, 0, 0.17, sx, sy); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, half); g.addColorStop(0, `rgba(12,6,20,${alpha})`); g.addColorStop(0.55, `rgba(12,6,20,${alpha * 0.55})`); g.addColorStop(1, 'rgba(12,6,20,0)');
    ctx.fillStyle = g; ctx.fillRect(-half, -half, half * 2, half * 2); ctx.restore();
  }
  private groundShadow(ctx: Ctx, s: Seg, d: Drawn, t: number, cam: Cam) {
    const L = this.shade(s); if (!L.contact || d.alpha < 0.05 || d.a.deck || d.sy > H + 300) return;
    if (d.a.wet && d.z > 1200) return; // out over the water
    if (d.lift < -20) return; // still below the ground
    const a = d.a, H1 = rigHeight(a.d), up = Math.max(0, d.lift) / Math.max(1, H1), k = d.alpha * clamp(1 - up / 1.6); // higher up = fainter
    if (k <= 0.02) return;
    const lying = a.plan.stance === 'lie' || a.plan.acts.some((x) => x.act === 'fall' && t > x.at + 0.3), wide = (a.plan.stance === 'meditate' ? 260 : 150) * (H1 / 900) * d.s * (1 + up);
    if (!lying) this.patch(ctx, d.sx, d.sy, wide, L.contact * k);
    if (!L.cast) return;
    const reach = 880 * d.s, x0 = Math.max(0, Math.floor(d.sx - reach)), x1 = Math.min(W, Math.ceil(d.sx + reach)), y0 = Math.max(0, Math.floor(d.sy - (H1 * 1.5 + d.lift + 200) * d.s)), y1 = Math.min(H, Math.ceil(d.sy + 30 * d.s));
    if (x1 - x0 < 4 || y1 - y0 < 4) return;
    const c = this.lay.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(x0 - 2, y0 - 2, x1 - x0 + 4, y1 - y0 + 4);
    c.save(); c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip(); this.drawActor(c, s, { ...d, alpha: 1 }, t); c.restore();
    this.castLayer(ctx, [x0, y0, x1 - x0, y1 - y0], d.sx, d.sy, (H1 + d.lift) * d.s, L, k);
    void cam;
  }

  private rim = createCanvas(W, H);
  /**
   * An actor in the light of the scene (Dec 24 2026: flat cut-outs on a backdrop looked pasted on): the sun side is
   * warmer and brighter, the other side falls into the colour of the sky, a bright edge separates the body from the
   * background. Drawn once into a layer, only where the actor is.
   */
  private lit(ctx: Ctx, s: Seg, d: Drawn, t: number, pal: Pal, haze: number, blur: number) {
    // room for what they hold up: a lifted mountain is part of the actor's layer
    const held = Math.max(0, ...s.beat.props.filter((p) => p.on === d.a.slot.c).map((p) => propHeight(p.p) * (p.size ?? 1)));
    const reach = Math.max(880, held * 0.75) * d.s, up = (rigHeight(d.a.d) * 1.75 + d.lift + 330 + held) * d.s;
    const x0 = Math.max(0, Math.floor(d.sx - reach)), x1 = Math.min(W, Math.ceil(d.sx + reach)), y0 = Math.max(0, Math.floor(d.sy - up)), y1 = Math.min(H, Math.ceil(d.sy + 140 * d.s));
    const w = x1 - x0, h = y1 - y0;
    if (w < 4 || h < 4) return;
    const c = this.lay.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(x0 - 2, y0 - 2, w + 4, h + 4);
    c.save(); c.beginPath(); c.rect(x0, y0, w, d.a.wet && d.z > 100 ? Math.max(0, Math.min(h, d.sy - y0)) : h); c.clip(); this.drawActor(c, s, d, t); c.restore(); // below the surface nothing is seen
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-atop';
    const half = 190 * d.s, side = c.createLinearGradient(d.sx - half, 0, d.sx + half, 0), cool = mix(pal.skyTop, '#1c1238', 0.45);
    side.addColorStop(0, rgba(cool, 0.34)); side.addColorStop(0.45, rgba(cool, 0.06)); side.addColorStop(0.62, rgba(pal.light, 0)); side.addColorStop(1, rgba(pal.light, 0.24));
    c.fillStyle = side; c.fillRect(x0, y0, w, h);
    const low = c.createLinearGradient(0, d.sy - rigHeight(d.a.d) * 0.55 * d.s - d.lift * d.s, 0, d.sy - d.lift * d.s); low.addColorStop(0, rgba(cool, 0)); low.addColorStop(1, rgba(cool, 0.28)); // darker toward the ground
    c.fillStyle = low; c.fillRect(x0, y0, w, h);
    if (haze > 0.05) { c.fillStyle = rgba(pal.fog, haze * 0.7); c.fillRect(x0, y0, w, h); }
    c.globalCompositeOperation = 'source-over';
    const r = this.rim.getContext('2d'), edge = Math.max(2.5, Math.min(6, 6 * d.s));
    const mask = (dx: number, dy: number, color: string) => { r.setTransform(1, 0, 0, 1, 0, 0); r.globalCompositeOperation = 'source-over'; r.clearRect(x0 - 2, y0 - 2, w + 4, h + 4); r.drawImage(this.lay, x0, y0, w, h, x0, y0, w, h); if (dx || dy) { r.globalCompositeOperation = 'destination-out'; r.drawImage(this.lay, x0, y0, w, h, x0 + dx, y0 + dy, w, h); } r.globalCompositeOperation = 'source-in'; r.fillStyle = color; r.fillRect(x0, y0, w, h); r.globalCompositeOperation = 'source-over'; };
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (blur > 0.6) ctx.filter = `blur(${blur.toFixed(1)}px)`;
    ctx.drawImage(this.lay, x0, y0, w, h, x0, y0, w, h);
    ctx.filter = 'none';
    if (d.alpha > 0.6 && blur < 2) { mask(-edge, edge * 0.7, mix(pal.light, '#ffffff', 0.25)); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.3; ctx.drawImage(this.rim, x0, y0, w, h, x0, y0, w, h); }
    ctx.restore();
  }

  private hands = new Map<string, typeof HANDS>();
  private drawActor(ctx: Ctx, s: Seg, d: Drawn, t: number) {
    const rig = this.rigFor(s, d, t);
    rig.noShadow = true; // groundShadow() draws it
    ctx.setTransform(d.s, 0, 0, d.s, d.sx, d.sy);
    const turn = d.a.rot?.(t) ?? 0; // a free turn of the whole body, about its middle
    if (turn) { const cy = -(rigHeight(d.a.d) * 0.5 + rig.bob); ctx.translate(0, cy); ctx.rotate(turn * (rig.yaw >= 0 ? 1 : -1)); ctx.translate(0, -cy); }
    ctx.globalAlpha = d.alpha;
    drawRig(ctx, d.a.d, rig);
    this.hands.set(d.a.slot.c, JSON.parse(JSON.stringify(HANDS)));
    // a prop lifted by this character (pose carry)
    for (const p of s.beat.props.filter((q) => q.on === d.a.slot.c)) {
      ctx.save(); ctx.translate(0, -(rigHeight(d.a.d) * 1.08 + rig.bob)); ctx.scale((p.size ?? 1) * 0.8, (p.size ?? 1) * 0.8); drawProp(ctx, p.p, PALETTES[s.beat.mood], t); ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  /** Where a thrown thing lands when it is aimed at a place, not a person. */
  private placeOf(s: Seg, who: { x: number; z: number; face: number }, pl: string) {
    const water = ['ocean', 'river', 'lanka'].includes(s.beat.scene) || ['water', 'sea'].includes((LIB.scenes.get(s.beat.scene)?.floor as string) ?? '') || LIB.scenes.get(s.beat.scene)?.backdrop === 'sea';
    const side = this.waterSide(s);
    switch (pl) {
      case 'left': case 'right': { const d = (pl === 'left' ? -1 : 1) * (this.mir[s.i] ? -1 : 1); return { x: who.x + d * 1600, y: 0, z: who.z + 500, water: water && side === d }; }
      case 'up': return { x: who.x + who.face * 400, y: -2600, z: who.z + 800, water: false };
      case 'down': case 'ground': return { x: who.x + who.face * 260, y: 0, z: who.z + 40, water: false };
      case 'sea': return side ? { x: who.x + side * 1500, y: 0, z: who.z + 1400, water: true } : { x: who.x + who.face * 500, y: 0, z: who.z + 2600, water: true };
      default: return { x: who.x + who.face * 2400, y: 0, z: who.z + 3200, water };
    }
  }
  /** Which side of the screen the water is on in this beat (-1 left, 1 right, 0 behind / none). */
  private waterSide(s: Seg): number { const w = s.beat.water; const m = this.mir[s.i] ? -1 : 1; return w === 'left' ? -m : w === 'right' ? m : 0; }

  /** A beat prop's position and scale on screen (where a grabbed or eaten prop starts from). */
  private propPoint(s: Seg, idx: number, cam: Cam) {
    const p = s.beat.props[idx], px = s.propLay[idx]?.x ?? (this.mir[s.i] ? -1 : 1) * (typeof p.at === 'number' ? p.at * 500 : POS_X[p.at ?? 'center']), zoom = cam.F / DIST, sz0 = p.size ?? 1;
    if (p.high) { const z = DIST * (1 / 0.3 - 1), sz = cam.F / (z - (cam.z ?? 0) + DIST); return { x: W / 2 - cam.x * sz + zoom * px * 1.6, y: cam.horizon + cam.hc * sz + zoom * (-1150 - propHeight(p.p) / 2 * sz0), s: zoom * sz0 }; }
    return { x: W / 2 + (px - cam.x) * zoom, y: cam.horizon + cam.hc * zoom - propHeight(p.p) / 2 * sz0 * zoom, s: zoom * sz0 };
  }
  private ptScreen(s: Seg, pt: Pt, now: Drawn[], cam: Cam) {
    if ('prop' in pt) return this.propPoint(s, pt.prop, cam);
    if ('world' in pt) { const q = project(cam, pt.world.x, pt.world.y, pt.world.z); return { x: q.x, y: q.y, s: q.s }; }
    const d = now.find((x) => x.a.slot.c === pt.who), h = this.hands.get(pt.who);
    if (h && d) {
      const part = pt.part === 'feet' ? null : pt.part === 'right' ? (d.a.plan.faceX === null || (d.a.plan.faceX ?? 0) >= d.x ? h.near : h.far) : pt.part === 'left' ? (d.a.plan.faceX === null || (d.a.plan.faceX ?? 0) >= d.x ? h.far : h.near) : (h as any)[pt.part];
      if (part) return { x: part.x, y: part.y, s: h.scale };
    }
    if (d) return { x: d.sx, y: pt.part === 'feet' ? d.sy : d.sy - rigHeight(d.a.d) * (pt.part === 'mouth' ? 0.86 : 0.6) * d.s, s: d.s };
    return { x: W / 2, y: H * 0.5, s: cam.F / DIST };
  }
  /** Objects that are not in a hand: flying, being handed over, flying into a mouth, lying on the ground, floating. */
  private drawObjects(ctx: Ctx, s: Seg, t: number, now: Drawn[], cam: Cam) {
    for (const tr of s.tracks) {
      const { p, u } = phaseAt(tr, t);
      if (p.k === 'move') {
        const A = this.ptScreen(s, p.from, now, cam), B = this.ptScreen(s, p.to, now, cam);
        const e = p.shrink ? u * u : u;
        const x = lerp(A.x, B.x, e), y = lerp(A.y, B.y, e) - Math.sin(u * Math.PI) * p.arc * Math.hypot(B.x - A.x, B.y - A.y);
        const sc = lerp(A.s, B.s, e) * tr.size * (p.shrink ? 1 - 0.85 * u : 1);
        const rot = p.spin ? p.spin * Math.PI * 2 * (t - p.t0) : Math.atan2(B.y - A.y, B.x - A.x) + Math.PI / 2;
        // fast things leave a streak behind them
        if (p.arc > 0 || p.impact) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); const tail = Math.max(0, u - 0.25), tx = lerp(A.x, B.x, tail), ty = lerp(A.y, B.y, tail) - Math.sin(tail * Math.PI) * p.arc * Math.hypot(B.x - A.x, B.y - A.y); const g = ctx.createLinearGradient(tx, ty, x, y); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,248,225,0.6)'); ctx.strokeStyle = g; ctx.lineWidth = 60 * sc + 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke(); ctx.restore(); }
        drawObject(ctx, tr.o, x, y, sc, p.spin || p.impact ? rot : 0, t);
      } else if (p.k === 'world') {
        const q = project(cam, p.x, p.y, p.z);
        const bob = p.float ? Math.sin(t * 2 + p.x) * 10 * q.s : 0;
        drawObject(ctx, tr.o, q.x, q.y - propHeight(tr.o) / 2 * q.s * tr.size * (p.float ? 0.4 : 1) + bob, q.s * tr.size, p.float ? Math.sin(t * 1.3) * 0.05 : 0, t);
      }
      // landings: a splash on the water, a flash on a hit
      for (const ph of tr.phases) if (ph.k === 'move' && (ph.splash || ph.impact)) {
        const v = (t - ph.t0 - ph.dur) / 0.6;
        if (v > 0 && v < 1) { const B = this.ptScreen(s, ph.to, now, cam); if (ph.splash) splash(ctx, B.x, B.y, B.s, v); else impactFlash(ctx, B.x, B.y, B.s, v); }
      }
    }
  }
  private propHidden(s: Seg, idx: number, t: number) { return s.tracks.some((tr) => tr.phases[0].k === 'prop' && (tr.phases[0] as { idx: number }).idx === idx && phaseAt(tr, t).p.k !== 'prop'); }

  private drawProps(ctx: Ctx, s: Seg, cam: Cam, t: number, high: boolean) {
    const pal = PALETTES[s.beat.mood];
    for (const [i, p] of s.beat.props.entries()) {
      if (p.on || !!p.high !== high || this.propHidden(s, i, t)) continue;
      const L = s.propLay[i] ?? { x: 0, z: 0 };
      const M = this.mir[s.i] ? -1 : 1, dir = p.move ? (p.move === 'left' ? -1 : 1) * M : 0;
      // a moving prop (a horse, a chariot, a bird) travels across the shot, centred on its mark mid-beat
      const free = p.path ? this.pathOf(s, p.path, { x: L.x, y: 0, rot: 0, size: L.size ?? p.size ?? 1, alpha: 1 }, M)(t) : null;
      const px = free ? free.x : L.x + dir * (p.speed === 'run' ? 950 : 380) * (t - (s.a + s.b) / 2);
      const fl = L.face ?? (p.flip ? -1 : 1) * (dir ? dir : M), sz = free?.size ?? L.size ?? p.size ?? 1, gait = dir ? (p.speed === 'run' ? 2 : 1) : 0;
      const beast = ['horse', 'cow', 'deer'].includes(p.p), bob = dir && !beast ? Math.abs(Math.sin(t * (p.speed === 'run' ? 14 : 7))) * (p.speed === 'run' ? 22 : 8) : 0;
      if (p.high) { layer(ctx, cam, 0.3); ctx.save(); ctx.translate(px * 1.6, -1150 - bob - (free?.y ?? 0) * 900); if (free) { ctx.rotate(free.rot); ctx.globalAlpha *= free.alpha; } ctx.scale(sz * fl, sz); drawProp(ctx, p.p, pal, t * (dir ? 2 : 1)); ctx.restore(); }
      else {
        const depth = DIST / ((free?.z ?? L.z) + DIST), y = free?.y ?? 0;
        if (free && p.path!.some((q) => q.into) && y < 0) continue; // under the surface
        const paint = (c: Ctx, body: () => void) => { layer(c, cam, depth); c.save(); c.translate(px, -bob - y * 900); if (free) { c.rotate(free.rot); c.globalAlpha *= free.alpha; } body(); c.restore(); };
        if (L.wraps) { const a = s.actors.find((q) => q.slot.c === L.wraps); if (a) paint(ctx, () => drawCoils(ctx, t, rigHeight(a.d) * (p.size ?? 1), 'back')); continue; }
        const thing = (c: Ctx) => {
          c.scale(sz * fl, sz);
          // only a moving chariot's wheels turn; a chariot with a rider is drawn in two parts around him (its front after him)
          if (p.p === 'chariot') drawChariot(c, pal, dir ? t * 2 : 0, L.rider ? 'back' : 'all', t, L.long);
          else drawProp(c, p.p, pal, t * (dir && !beast ? 2 : 1), { gait, ridden: !!L.on, part: L.on ? 'back' : 'all' });
        };
        // its shadow: a dark patch where it stands, and its shape laid down away from the sun
        const Q = this.shade(s), q = project(cam, px, 0, free?.z ?? L.z), k = clamp(1 - y / 1.6) * (free?.alpha ?? 1), flat = ['diyas', 'bridge', 'sandals', 'ring', 'sun', 'moon', 'planets', 'kundli', 'book', 'yagna'].includes(p.p);
        if (Q.contact && k > 0.02 && !(free?.z && free.z > 1200) && !flat) {
          this.patch(ctx, q.x, q.y, Math.min(560, propHeight(p.p) * 0.5) * sz * q.s, Q.contact * k);
          if (Q.cast && q.y < H + 300) {
            const c = this.lay.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, W, H);
            paint(c, () => thing(c));
            this.castLayer(ctx, [0, 0, W, Math.min(H, Math.ceil(q.y + 30 * q.s))], q.x, q.y, propHeight(p.p) * sz * q.s, Q, k);
          }
        }
        paint(ctx, () => thing(ctx));
      }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  /** The front of each chariot that carries someone (rail and near wheel), drawn over the rider's legs. */
  private drawChariotFronts(ctx: Ctx, s: Seg, cam: Cam & { t?: number }) {
    const pal = PALETTES[s.beat.mood];
    for (const [i, p] of s.beat.props.entries()) {
      const L = s.propLay[i];
      if (L?.wraps) { const a = s.actors.find((q) => q.slot.c === L.wraps); if (a) { layer(ctx, cam, 1); const f = p.path ? this.pathOf(s, p.path, { x: L.x, y: 0, rot: 0, size: 1, alpha: 1 }, this.mir[s.i] ? -1 : 1)(cam.t ?? s.a) : null; ctx.save(); ctx.translate(f?.x ?? L.x, -(f?.y ?? 0) * 900); ctx.globalAlpha = f?.alpha ?? 1; drawCoils(ctx, cam.t ?? 0, rigHeight(a.d) * (p.size ?? 1), 'front'); ctx.restore(); } continue; }
      if (L?.on && p.p === 'lotus') { layer(ctx, cam, 1); ctx.save(); ctx.translate(L.x, 0); ctx.scale(L.size ?? 1, L.size ?? 1); drawProp(ctx, 'lotus', pal, cam.t ?? 0, { part: 'front' }); ctx.restore(); continue; }
      if (!L?.rider || p.p !== 'chariot') continue;
      layer(ctx, cam, 1); ctx.save(); ctx.translate(L.x, 0); ctx.scale((L.size ?? 1) * (L.face ?? 1), L.size ?? 1); drawChariot(ctx, pal, 0, 'front', 0, L.long); ctx.restore();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  // ------------------------------------------------------------ grand effects
  private cosmic(ctx: Ctx, d: Drawn, u: number, c1: string, c2: string) {
    const on = clamp(u / 1.2);
    const cx = d.sx, cy = d.sy - rigHeight(d.a.d) * 0.62 * d.s;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter';
    glowCircle(ctx, cx, cy, 900, mix(c1, '#6a3cff', 0.5), 0.55 * on);
    const n = 900, rot = u * 0.35;
    for (let k = 0; k < n; k++) {
      const arm = k % 4, r = 40 + ((k * 7919) % 1000) / 1000 * 980 * on, ang = arm * Math.PI / 2 + r / 210 + rot + ((k * 104729) % 100) / 400;
      const x = cx + Math.cos(ang) * r, y = cy + Math.sin(ang) * r * 0.85, sz = 1.5 + ((k * 31) % 7) * 0.6;
      ctx.fillStyle = rgba(k % 3 ? c2 : k % 5 ? '#b9a8ff' : c1, 0.55 * on * (1 - r / 1100));
      ctx.beginPath(); ctx.arc(x, y, sz, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  /** A river from the sky: crashing onto someone's head (to), or a thin stream let out of someone's hair (from). */
  private torrent(ctx: Ctx, s: Seg, t: number, now: Drawn[]) {
    const e = s.beat.event!, prev = this.segs[s.i - 1]?.beat.event;
    const cont = !!e.to && prev?.kind === 'torrent' && prev.to === e.to;
    const u = cont ? 5 : t - (s.a + 0.25), who = e.to ?? e.from ?? s.beat.focus, h = who ? this.hands.get(who) : undefined, d = now.find((q) => q.a.slot.c === who);
    if (u < 0 || !d) return;
    const out = !e.to && !!e.from, sc = d.s * d.size; // rig units -> screen px
    const tall = d.a.d.hair?.style === 'jata' || d.a.d.crown?.type === 'tall' || d.a.d.crown?.type === 'jata_moon';
    const hx = h?.crown.x ?? d.sx, hy = (h?.crown.y ?? d.sy - 800 * sc) - (tall ? 150 : 40) * sc; // the very top of the head / hair
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    // a tapered band of water along a path (wide at the start or end), with falling streaks and dark edges
    const stream = (pts: [number, number][], w0: number, w1: number, a: number) => {
      const n = pts.length, L: number[] = [0];
      for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const left: [number, number][] = [], right: [number, number][] = [];
      for (let i = 0; i < n; i++) {
        const p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(n - 1, i + 1)], dx = p1[0] - p0[0], dy = p1[1] - p0[1], l = Math.hypot(dx, dy) || 1;
        const k = L[i] / (L[n - 1] || 1), w = lerp(w0, w1, k) * (1 + 0.04 * Math.sin(L[i] * 0.03 - t * 10));
        left.push([pts[i][0] - dy / l * w / 2, pts[i][1] + dx / l * w / 2]); right.push([pts[i][0] + dy / l * w / 2, pts[i][1] - dx / l * w / 2]);
      }
      ctx.beginPath(); left.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); for (let i = n - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]); ctx.closePath();
      ctx.fillStyle = rgba('#3a7fc2', 0.9 * a); ctx.fill();
      ctx.save(); ctx.clip();
      for (let j = 0; j < 3; j++) { ctx.strokeStyle = rgba(j === 1 ? '#e6f5ff' : '#9fd0f2', (j === 1 ? 0.9 : 0.6) * a); ctx.lineWidth = Math.max(w0, w1) * (j === 1 ? 0.22 : 0.12); ctx.beginPath(); pts.forEach(([x, y], i) => { const o = (j - 1) * Math.max(w0, w1) * 0.25; i ? ctx.lineTo(x + o, y) : ctx.moveTo(x + o, y); }); ctx.stroke(); }
      ctx.strokeStyle = rgba('#ffffff', 0.7 * a); ctx.lineWidth = 3;
      for (let k = 0; k < 40; k++) { const p = (t * 1.8 + k * 0.618) % 1, i = Math.min(n - 2, Math.floor(p * (n - 1))), f = p * (n - 1) - i, x = lerp(pts[i][0], pts[i + 1][0], f) + (Math.sin(k * 7.1) * 0.4) * lerp(w0, w1, p), y = lerp(pts[i][1], pts[i + 1][1], f); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (pts[i + 1][0] - pts[i][0]) * 0.08, y + (pts[i + 1][1] - pts[i][1]) * 0.08 + 30); ctx.stroke(); }
      ctx.restore();
      ctx.strokeStyle = rgba('#1d4a78', 0.8 * a); ctx.lineWidth = 4; ctx.beginPath(); left.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); ctx.beginPath(); right.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
    };
    if (!out) {
      const front = ease(clamp(u / 0.6)), yEnd = lerp(-40, hy, front), N = 12;
      const pts: [number, number][] = Array.from({ length: N + 1 }, (_, i) => [hx + Math.sin(i * 0.9 + t * 3) * 6, lerp(-60, yEnd, i / N)]);
      stream(pts, 300 * sc + 120, 150 * sc + 30, 1);
      if (front >= 1) { // foam where it pours into the hair, spray flying out
        glowCircle(ctx, hx, hy, 220 * sc + 50, '#eaf6ff', 0.6);
        for (let k = 0; k < 36; k++) { const a = k * 2.4, p = ((t * 1.6 + k / 36) % 1); ctx.fillStyle = rgba('#f4fbff', 0.85 * (1 - p)); ctx.beginPath(); ctx.arc(hx + Math.cos(a) * p * 380 * sc, hy - Math.abs(Math.sin(a)) * p * 160 * sc + p * p * 260 * sc, 5 + (k % 3) * 4, 0, Math.PI * 2); ctx.fill(); }
      }
    } else {
      // out of the side of the hair, arcing away from the face, falling to the earth and flowing off
      const grow = ease(clamp(u / 1.4)), dir = d.sx > W / 2 ? -1 : 1, N = 18;
      const p0: [number, number] = [hx + dir * 90 * sc, hy + 70 * sc], p1: [number, number] = [hx + dir * 380 * sc, hy + 120 * sc], p2: [number, number] = [hx + dir * 560 * sc, d.sy + 40];
      const all: [number, number][] = Array.from({ length: N + 1 }, (_, i) => { const k = i / N; return [(1 - k) ** 2 * p0[0] + 2 * (1 - k) * k * p1[0] + k * k * p2[0], (1 - k) ** 2 * p0[1] + 2 * (1 - k) * k * p1[1] + k * k * p2[1]]; });
      const m = Math.max(2, Math.round(grow * N) + 1), pts = all.slice(0, m);
      if (m === N + 1) pts.push([p2[0] + dir * 900 * sc * clamp(grow * 2 - 1), d.sy + 60]);
      stream(pts, 40 * sc + 12, 160 * sc + 30, 1);
    }
    ctx.restore();
  }
  private lightColumn(ctx: Ctx, d: Drawn, u: number, c: string, front: boolean) {
    const on = clamp(u / 0.5) * (1 - 0.55 * clamp((u - 1.4) / 1.5));
    const w = 330 * d.s * d.size / Math.max(0.3, d.size);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter';
    if (!front) {
      const g = ctx.createLinearGradient(d.sx - w, 0, d.sx + w, 0);
      g.addColorStop(0, rgba(c, 0)); g.addColorStop(0.5, rgba('#ffedc0', 0.5 * on)); g.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = g; ctx.fillRect(d.sx - w, 0, w * 2, d.sy + 20);
      glowCircle(ctx, d.sx, d.sy, w * 2.2, c, 0.4 * on);
    } else {
      for (let k = 0; k < 70; k++) {
        const p = ((u * 0.4 + k / 70) % 1), x = d.sx + Math.sin(k * 12.9) * w * 0.9, y = d.sy - p * 1600;
        glowCircle(ctx, x, y, 10 + (k % 4) * 4, '#fff2c0', 0.6 * on * (1 - p));
      }
      const flash = 1 - clamp((u - 0.45) / 0.5);
      if (u > 0.4) { ctx.fillStyle = `rgba(255,248,225,${0.6 * flash})`; ctx.fillRect(0, 0, W, H); }
    }
    ctx.restore();
  }

  private rays(ctx: Ctx, x: number, y: number, s: number, c: string, a: number, t: number) {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter';
    const n = 14, R = 1300;
    for (let k = 0; k < n; k++) {
      const ang = (k / n) * Math.PI * 2 + t * 0.06, wd = 0.06 + 0.04 * Math.sin(k * 3.1 + t);
      const g = ctx.createRadialGradient(x, y, 60 * s, x, y, R);
      g.addColorStop(0, rgba(c, 0.22 * a)); g.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, R, ang - wd, ang + wd); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  /** Mood grade + vignette: one warm or cool wash over the whole frame, darker corners to hold the eye. */
  private grade(ctx: Ctx, light: string, fog: string) {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = rgba(light, 0.22); ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    const v = ctx.createRadialGradient(W / 2, H * 0.46, H * 0.3, W / 2, H * 0.46, H * 0.78);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, rgba(mix(fog, '#120a1e', 0.85), 0.36));
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  /**
   * Where something flying from one character to another starts and ends on screen. Somebody who can't be seen is never replaced by
   * another person: the end on their side is beyond the edge of the picture (seen: false). Null = nobody to draw it for, or no
   * telling which way it goes.
   */
  private ends(s: Seg, seen: Drawn[], from?: string, to?: string) {
    const at = (key?: string) => {
      const d = seen.find((q) => q.a.slot.c === key && q.alpha > 0.05 && q.sx > -60 && q.sx < W + 60); if (!d) return null;
      const h = this.hands.get(d.a.slot.c)?.chest;
      return { x: h?.x ?? d.sx, y: h?.y ?? d.sy - (rigHeight(d.a.d) * 0.62 + d.lift) * d.s, s: d.s, seen: true };
    };
    const A = at(from), B = at(to), dir = this.shotDir(s, from, to);
    if (A && B) return from === to ? null : { A, B, dir };
    const p = A ?? B ?? (s.actors.length ? null : { x: W / 2, y: H * 0.42, s: 0.8, seen: false });
    if (!p || !dir) return null;
    const edge = (side: number) => ({ x: side > 0 ? W + 260 * p.s : -260 * p.s, y: p.y - 60 * p.s, s: p.s, seen: false });
    return { A: A ?? edge(-dir), B: B ?? edge(dir), dir };
  }

  private drawEvent(ctx: Ctx, s: Seg, t: number, now: Drawn[], cam: Cam, seen: Drawn[]) {
    const e = s.beat.event;
    if (!e) return;
    const T = s.evT, pal = PALETTES[s.beat.mood];
    const chest = (key?: string, fallback = 0) => { const d = now.find((x) => x.a.slot.c === key) ?? now[fallback]; return d ? { x: d.sx, y: d.sy - (rigHeight(d.a.d) * 0.62 + d.lift) * d.s, s: d.s } : { x: W / 2, y: H * 0.45, s: cam.F / DIST }; };
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    switch (e.kind) {
      case 'arrow': case 'chakra': {
        const way = this.ends(s, seen, e.from, e.to); if (!way) break;
        const { A, dir } = way, p = (t - T) / s.projDur, end = this.outcome(s), hit = way.B, u = Math.hypot(hit.x - A.x, hit.y - A.y) || 1;
        // a miss flies on over the target and out of the picture; an arrow that hits stops with its point in the body
        const B = end === 'missed' ? { ...hit, x: dir > 0 ? W + 260 * hit.s : -260 * hit.s, y: hit.y - 200 * hit.s } : e.kind === 'arrow' && hit.seen ? { ...hit, x: hit.x - (hit.x - A.x) / u * Math.min(u, 260 * A.s), y: hit.y - (hit.y - A.y) / u * Math.min(u, 260 * A.s) } : hit, arc = end === 'missed' ? 420 : 60;
        if (p > 0 && p < 1) {
          const x = lerp(A.x, B.x, p), y = lerp(A.y, B.y, p) - Math.sin(p * Math.PI) * arc * A.s;
          ctx.globalCompositeOperation = 'lighter';
          const tail = Math.max(0, p - 0.35), tx = lerp(A.x, B.x, tail), ty = lerp(A.y, B.y, tail) - Math.sin(tail * Math.PI) * arc * A.s;
          const g = ctx.createLinearGradient(tx, ty, x, y); g.addColorStop(0, rgba(pal.light, 0)); g.addColorStop(1, rgba('#fff4cc', 0.9));
          ctx.strokeStyle = g; ctx.lineWidth = 14 * A.s; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
          glowCircle(ctx, x, y, 120 * A.s, pal.light, 0.7);
          ctx.globalCompositeOperation = 'source-over';
          ctx.translate(x, y); ctx.scale(A.s, A.s);
          if (e.kind === 'arrow') { ctx.rotate(Math.atan2(B.y - A.y, B.x - A.x) + Math.PI / 2); drawItem(ctx, 'arrow', 1.3, t); }
          else drawItem(ctx, 'chakra', 1.8, t * 3);
        }
        if (p >= 1 && p < 1.8 && hit.seen && end !== 'missed') { ctx.globalCompositeOperation = 'lighter'; glowCircle(ctx, hit.x, hit.y, (end === 'hit' ? 280 : 170) * hit.s, '#fff2c8', 0.8 * (1.8 - p) / 0.8); } // only on somebody we can see
        break;
      }
      case 'clash': case 'burst': {
        const p = (t - T) / 0.6;
        const A = chest(e.from, 0), B = chest(e.to, 1), F = chest(s.beat.focus);
        const x = e.kind === 'clash' ? (A.x + B.x) / 2 : F.x, y = e.kind === 'clash' ? (A.y + B.y) / 2 : F.y, sc = e.kind === 'clash' ? A.s : F.s;
        if (p > 0 && p < 1) {
          ctx.globalCompositeOperation = 'lighter';
          glowCircle(ctx, x, y, 520 * sc, '#fff2c8', 0.9 * (1 - p));
          ctx.strokeStyle = rgba('#fff6dc', 1 - p); ctx.lineWidth = (12 * (1 - p) + 2) * sc; ctx.beginPath(); ctx.arc(x, y, (60 + p * 800) * sc, 0, Math.PI * 2); ctx.stroke();
          for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2 + k; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 50 * sc, y + Math.sin(a) * 50 * sc); ctx.lineTo(x + Math.cos(a) * (140 + p * 380) * sc, y + Math.sin(a) * (140 + p * 380) * sc); ctx.stroke(); }
        }
        break;
      }
      case 'blessing': {
        const on = clamp((t - T) / 0.4) * clamp((s.b - 0.2 - t) / 0.4); if (on <= 0) break;
        const rest = (not?: string) => seen.find((d) => d.a.slot.c !== not)?.a.slot.c, to = e.to ?? rest(e.from), from = e.from ?? rest(to), way = this.ends(s, seen, from, to);
        if (way) lightStream(ctx, way.A, way.B, way.A.s, t, on, ease((t - T) / 0.7), pal.accent);
        break;
      }
      case 'reveal': {
        const u = t - s.a, F = chest(s.beat.focus), p = u / 1.1;
        if (p < 1) { ctx.globalCompositeOperation = 'lighter'; glowCircle(ctx, F.x, F.y, 1000 * (0.3 + p), '#fff4d0', 0.9 * (1 - p)); }
        break;
      }
      case 'lightning': case 'flash': {
        const p = (t - T) / 0.6;
        if (p > 0 && p < 1) {
          if (e.kind === 'lightning') { const tgt = now.find((x) => x.a.slot.c === (e.to ?? s.beat.focus)); bolt(ctx, tgt ? tgt.sx : W / 2, 0, Math.min(H * 0.85, tgt ? tgt.sy - rigHeight(tgt.a.d) * 0.4 * tgt.s : H * 0.7), Math.floor(s.a * 10), 1 - p); }
          ctx.fillStyle = `rgba(255,250,235,${0.85 * (1 - p)})`; ctx.fillRect(0, 0, W, H);
        }
        break;
      }
      case 'fire': break; // drawn behind the people (groundFire)
    }
    ctx.restore();
  }

  // ------------------------------------------------------------ QA (measured from the plan, exact)
  private measure() {
    let framed = 0, total = 0, captionsOk = 0, captionsN = 0, poseN = 0, poseBad = 0, clearN = 0, clearBad = 0;
    const scratch = createCanvas(W, 200).getContext('2d');
    for (const s of this.segs) {
      const L = s.b - s.a;
      for (const tt of [s.a + L * 0.5, s.b - 0.05]) {
        const cam = this.camAt(s.i, tt);
        const two = this.pairOf(s, this.eff(s, tt));
        for (const d of this.placed(s, cam, tt)) {
          if (two && !two.has(d.a)) continue; // not drawn in this shot
          const mv = d.a.slot.move ?? '';
          if (['exit_left', 'exit_right', 'fly_across', 'fade_out'].includes(mv)) continue;
          if (d.alpha < 0.5 || d.a.wet || d.a.slot.path?.some((q) => Math.abs(q.x ?? 0) > 1.3 || (q.y ?? 0) > 1.7)) continue; // leaves the picture on purpose
          const shot = this.eff(s, tt).shot, solo = SOLO.has(shot);
          if (solo && d.a.slot.c !== this.eff(s, tt).focus && s.actors.length > 1) continue;
          total++;
          const seated = ['meditate', 'sit'].includes(d.a.plan.stance) ? 0.4 * rigHeight(d.a.d) : 0;
          const hy = d.sy + (rigFaceY(d.a.d) + seated - d.lift - (d.a.plan.stance === 'fly' ? 240 : 0)) * d.s;
          const isFocus = s.beat.focus === d.a.slot.c || s.actors.length === 1;
          // from the drawing itself: every arm, head and weapon is inside the picture (a close-up only has to show the face)
          const m = d.a.airborne(tt) || shot === 'close' || shot === 'extreme' ? null : this.spanAt(d.a, s, tt), k = d.s / Math.max(0.01, d.size);
          const okX = m ? d.sx - m.l * k > -6 && d.sx + m.r * k < W + 6 : d.sx > 60 && d.sx < W - 60, okY = hy > 120 && hy < 1500;
          const rising = d.lift < -20;
          if ((okX && (okY || rising)) || (!isFocus && solo)) framed++;
          else if (this.poseLog.length < 12) this.poseLog.push(`${tt.toFixed(1)}s ${d.a.slot.c} is cut off by the frame in beat ${s.i + 1} (${shot})`);
        }
      }
      // the pose check on every character every 0.2 s (owner, Dec 10: no physically impossible arms, no floating objects)
      for (let tt = s.a + 0.05; tt < s.b; tt += 0.2) {
        const cam = this.camAt(s.i, tt);
        // the frame-by-frame staging check (owner, Dec 14 2026): two people on the ground in the same shot never overlap
        // (their bodies, about 400 wide, share less than a third of the narrower one); shots of one person don't count
        if (!SOLO.has(this.eff(s, tt).shot)) {
          const row = this.onScreen(s, this.placed(s, cam, tt), tt).filter((d) => d.alpha > 0.5 && !d.a.slot.path && !d.a.airborne(tt) && d.a.plan.stance !== 'fly' && (d.a.z === 0 || (d.a.z === BACK_ROW && d.a.slot.move !== 'float')));
          const crew = (p: Drawn, q: Drawn) => s.propLay.some((L) => L.long && L.rider && [p, q].every((d) => d.a.deck !== undefined && Math.abs(d.x - L.x) < 500 * (L.size ?? 1)));
          // same row: bodies share less than a third of the narrower one; a back-row face stays clear of the body in front
          const hides = (p: Drawn, q: Drawn) => p.a.z === q.a.z
            ? Math.max(0, Math.min(p.sx + 200 * p.s, q.sx + 200 * q.s) - Math.max(p.sx - 200 * p.s, q.sx - 200 * q.s)) > 0.33 * 400 * Math.min(p.s, q.s)
            : Math.abs(p.sx - q.sx) < 150 * Math.max(p.s, q.s);
          clearN++;
          if (row.some((p, k) => row.some((q, j) => j > k && !crew(p, q) && hides(p, q)))) {
            clearBad++;
            if (this.poseLog.length < 12) this.poseLog.push(`${tt.toFixed(1)}s overlap in beat ${s.i + 1}`);
          }
        }
        for (const d of this.placed(s, cam, tt)) {
          poseN++;
          const bad = checkPose(d.a.d, this.rigFor(s, d, tt));
          if (bad.length) { poseBad++; if (this.poseLog.length < 12) this.poseLog.push(`${tt.toFixed(1)}s ${d.a.slot.c}: ${bad.join('; ')}`); }
        }
      }
      if (this.story.captions && s.beat.lang !== 'hi') {
        scratch.font = '600 50px Cinzel';
        for (const p of phrases(s.timed.words)) { captionsN++; const w = p.reduce((m, x) => m + scratch.measureText(x[0]).width, 0) + 18 * (p.length - 1); if (w <= 870 * 1.35) captionsOk++; }
      }
    }
    if (this.poseLog.length) console.warn(`pose check: ${poseBad} of ${poseN} character frames have a problem\n  ${this.poseLog.join('\n  ')}`);
    return { framed: total ? framed / total : 1, captions: captionsN ? captionsOk / captionsN : 1, pose: poseN ? 1 - poseBad / poseN : 1, clear: clearN ? 1 - clearBad / clearN : 1 };
  }
}

const WIDE_HIGH: Cam = { x: 0, F: DIST * 0.8, horizon: -400, hc: 2600, roll: 0 };
export const storyFocusColor = (pal: string, k: number) => mix(pal, '#ffffff', k);
