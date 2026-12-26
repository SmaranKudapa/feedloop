import type { CharDesign } from '../../story/characters.js';
import type { Expr } from './puppet.js';
import { joinVocabulary, LIB, type ArmSpec, type PosePart } from './library.js';
import { armPoints, restRig, solveArm, type Anchor, type ArmRig, type Hand, type Rig } from './rig.js';
import { geom } from './puppet.js';

/**
 * Acting for the Guru Tales rig (owner, Dec 8: "the characters should be moving around, their limbs, in frame").
 * A character's rig at time t = its STANCE (a held pose) + IDLE life (breathing, weight shifts, small head
 * moves, shaped blinks) + its ACTIONS (timed gestures that land on a word of the narration, with anticipation
 * and follow-through) + WALKING / flying + facing and looking at whoever it addresses + lip sync.
 * Timing follows the measured grammar of good animated shorts: an action lands 0-3 frames before its word,
 * holds, then settles; a strike has a held wind-up and a one-frame hit; blinks come every 0.6-2.6 s.
 */
export type Stance = 'stand' | 'hips' | 'namaste' | 'bless' | 'point' | 'raise' | 'fight' | 'bow_draw' | 'cross' | 'meditate' | 'kneel' | 'fly' | 'carry' | 'explain' | 'hold_up' | 'mourn' | 'think' | 'chest' | 'arms_out' | 'lie' | 'dance';
export const STANCES: Stance[] = ['stand', 'hips', 'namaste', 'bless', 'point', 'raise', 'fight', 'bow_draw', 'cross', 'meditate', 'kneel', 'fly', 'carry', 'explain', 'hold_up', 'mourn', 'think', 'chest', 'arms_out', 'lie', 'dance'];
export type Action = 'step' | 'step_on' | 'regrow' | 'grab' | 'give' | 'eat' | 'lift' | 'drop' | 'throw2' | 'catch' | 'leap' | 'dive' | 'run' | 'point' | 'gesture' | 'count' | 'bless' | 'fist' | 'reach' | 'offer' | 'nod' | 'shake_head' | 'turn_away' | 'turn_to' | 'bow' | 'namaste' | 'gasp' | 'laugh' | 'cry' | 'roar' | 'strike' | 'shoot' | 'throw' | 'block' | 'raise_weapon' | 'look_up' | 'look_down' | 'kneel_down' | 'stand_up' | 'jump' | 'fall' | 'recoil' | 'hand_on_heart' | 'think' | 'wave' | 'tremble' | 'clap';
export const ACTIONS: Record<Exclude<Action, 'throw2'>, string> = {
  point: 'points at someone (to) or ahead', gesture: 'an open-palm explaining gesture', count: 'counts 1, 2, 3 on the fingers', bless: 'raises the palm in blessing (light flows to "to")',
  fist: 'shakes a clenched fist (anger, resolve)', reach: 'reaches out toward someone', offer: 'holds out both hands, offering', nod: 'nods', shake_head: 'shakes the head (no)',
  turn_away: 'turns away', turn_to: 'turns to face someone', bow: 'bows deeply with folded hands', namaste: 'folds the hands', gasp: 'gasps, hands up in shock', laugh: 'laughs',
  cry: 'weeps, hand to the face', roar: 'roars with rage (camera shakes)', strike: 'steps in, winds up and strikes someone (to); bare-handed unless armed', shoot: 'draws a bow and looses an arrow at someone',
  throw: 'throws what it holds (obj) at someone or somewhere (to)', grab: 'grabs an object (obj): from the ground, the sky, a prop or someone', give: 'hands what it holds (obj) to someone (to)',
  eat: 'puts an object (obj) in its mouth and swallows it', lift: 'lifts what it holds (obj) high over its head with both hands', drop: 'drops what it holds (obj)', catch: 'catches something thrown at it',
  step: 'takes ONE big step forward, toward where they face (a single stride, e.g. a giant\'s step across the world; repeat it for each step the narration counts)',
  step_on: 'raises a foot and sets it down on someone in front (Vamana\'s third step on Bali\'s head): stand them close, the other one kneeling',
  regrow: 'a head is cut off and flies away, and a new one grows back in a flash (a many-headed demon like Ravan; the cut lands on the word)',
  leap: 'a huge leap: crouch, spring and soar (use with move fly_across / fly_in, or alone for a jump)', dive: 'dives forward, head first', run: 'a burst of speed (use with a walk/enter move)', block: 'raises an arm or weapon to block', raise_weapon: 'raises the weapon high', look_up: 'looks up (to the sky, a god)', look_down: 'looks down',
  kneel_down: 'drops to one knee', stand_up: 'rises from kneeling', jump: 'leaps up', fall: 'collapses to the ground', recoil: 'is knocked back', hand_on_heart: 'puts a hand on the heart',
  think: 'hand to the chin, thinking', wave: 'waves', tremble: 'trembles (fear, rage)', clap: 'claps',
};

const A = (a: number, e: number, hand: Hand = 'relaxed', w = 0): ArmRig => ({ a, e, hand, w });
/** A hand placed ON the body (IK): it really meets the chest, hip, chin... whatever the turn and build. dx is toward the facing side. */
const T = (to: Anchor, hand: Hand, dx = 0, dy = 0, w = 0): ArmRig => ({ a: 0.4, e: 1.5, hand, w, to, dx, dy });
const RELAX_N = A(0.12, 0.22), RELAX_F = A(0.1, 0.25);
interface Partial2 { footN?: [number, number]; nock?: number; pitch?: number; near?: ArmRig; far?: ArmRig; upper?: [ArmRig, ArmRig]; seat?: Rig['seat']; crouch?: number; lean?: number; chest?: number; head?: Partial<Rig['head']>; bob?: number; expr?: Expr; mouth?: number; brow?: number; tear?: number; glow?: number; yawK?: number; lie?: number }

/** Held poses (the "pose" of a cast member). Angles: shoulder from straight down, + = toward the facing side. */
export function stance(s: Stance): Partial2 {
  switch (s) {
    case 'hips': return { near: T('hip', 'fist'), far: T('hip', 'fist') };
    case 'namaste': return { near: T('sternum', 'pray', 18, 10), far: T('sternum', 'pray', 18, 10) };
    case 'bless': return { far: A(0.4, 2.45, 'palm', -0.3), near: RELAX_N };
    case 'point': return { far: A(1.45, 0.08, 'point'), near: RELAX_N };
    case 'raise': return { near: A(2.95, 0.1, 'fist'), far: RELAX_F };
    case 'fight': return { near: A(2.4, 0.6, 'grip'), far: A(1.1, 0.7, 'fist'), crouch: 0.25, lean: 0.06 };
    case 'bow_draw': return { far: A(1.56, 0, 'grip'), near: { ...T('draw', 'grip'), up: true }, nock: 1, head: { tilt: -0.04 } }; // bow arm straight at the target, string drawn to the jaw
    case 'cross': return { near: T('elbow_opp', 'grip'), far: T('shoulder_opp', 'grip', 0, 70) };
    case 'meditate': return { seat: 'sit', near: A(0.25, 0.75, 'mudra'), far: A(0.25, 0.75, 'mudra'), head: { nod: 0.2 }, expr: 'closed' };
    case 'kneel': return { seat: 'kneel', near: T('sternum', 'pray', 18, 10), far: T('sternum', 'pray', 18, 10), head: { nod: 0.3 } };
    case 'fly': return { near: A(3.0, 0.06, 'fist'), far: A(0.3, 0.2, 'open'), pitch: 1 }; // tipped to horizontal, one fist leading
    case 'carry': return { near: A(2.95, 0.25, 'open'), far: A(3.0, 0.3, 'open') };
    case 'explain': return { far: A(0.8, 0.95, 'palm', 0.4), near: RELAX_N };
    case 'hold_up': return { near: A(2.95, 0.15, 'grip'), far: RELAX_F };
    case 'mourn': return { near: T('face', 'open'), far: T('face', 'open'), head: { nod: 0.45 }, expr: 'sad' };
    case 'think': return { near: T('chin', 'fist'), far: T('belly', 'grip', -10), head: { tilt: 0.08 } };
    case 'chest': return { near: T('heart', 'flat'), far: RELAX_F };
    case 'arms_out': return { near: A(1.2, 0.35, 'open'), far: A(1.15, 0.3, 'open') };
    case 'dance': return { near: A(2.2, 0.6, 'mudra'), far: A(0.9, 1.1, 'palm') };
    case 'lie': return { lie: 1, near: A(0.3, 0.2), far: A(0.2, 0.3), expr: 'closed' };
    default: { const lp = LIB.poses.get(s); return lp ? fromLib(lp) : { near: RELAX_N, far: RELAX_F }; }
  }
}

// ---------------------------------------------------------------- actions (keyframes around the hit, seconds)
type Key = [number, Partial2];
interface ActDef { keys: Key[]; end: number; hit?: 'impact' | 'arrow' | 'throw' | 'bless' | 'roar' }
const ACTS: Record<Action, ActDef> = {
  point: { keys: [[-0.35, {}], [-0.12, { far: A(1.1, 0.5, 'point') }], [0, { far: A(1.5, 0.05, 'point'), lean: 0.04, chest: 0.05 }], [1.3, { far: A(1.46, 0.08, 'point') }]], end: 1.75 },
  gesture: { keys: [[-0.3, {}], [0, { far: A(0.85, 0.95, 'palm', 0.5), head: { tilt: 0.05 } }], [0.5, { far: A(1.0, 0.65, 'open', 0.3) }], [1.0, { far: A(0.75, 1.05, 'palm', 0.4) }]], end: 1.4 },
  count: { keys: [[-0.3, {}], [0, { near: A(0.75, 1.75, 'count1') }], [0.55, { near: A(0.78, 1.75, 'count2') }], [1.1, { near: A(0.8, 1.75, 'count3') }], [1.7, { near: A(0.8, 1.75, 'count3') }]], end: 2.1 },
  bless: { keys: [[-0.4, {}], [0, { far: A(0.4, 2.45, 'palm', -0.3), glow: 0.8, expr: 'calm' }], [1.6, { far: A(0.4, 2.45, 'palm', -0.3), glow: 0.8 }]], end: 2.0, hit: 'bless' },
  fist: { keys: [[-0.3, {}], [0, { near: A(0.75, 1.8, 'fist'), expr: 'angry', brow: 1 }], [0.18, { near: A(0.85, 1.6, 'fist') }], [0.36, { near: A(0.72, 1.85, 'fist') }], [0.54, { near: A(0.85, 1.6, 'fist') }], [0.9, { near: A(0.75, 1.75, 'fist') }]], end: 1.3 }, // the fist at shoulder height, beside the face, not in front of it
  reach: { keys: [[-0.35, {}], [0, { far: A(1.4, 0.2, 'open'), near: A(0.9, 0.5, 'open'), lean: 0.08, chest: 0.1 }], [1.2, { far: A(1.42, 0.18, 'open'), lean: 0.08 }]], end: 1.6 },
  offer: { keys: [[-0.35, {}], [0, { near: A(0.9, 0.9, 'open', -0.5), far: A(0.85, 0.95, 'open', -0.5), chest: 0.08 }], [1.4, { near: A(0.9, 0.9, 'open', -0.5), far: A(0.85, 0.95, 'open', -0.5) }]], end: 1.8 },
  nod: { keys: [[-0.15, {}], [0, { head: { nod: 0.35 } }], [0.2, { head: { nod: -0.05 } }], [0.4, { head: { nod: 0.3 } }], [0.6, { head: { nod: 0 } }]], end: 0.7 },
  shake_head: { keys: [[-0.15, {}], [0, { head: { turn: -0.35 } }], [0.2, { head: { turn: 0.35 } }], [0.4, { head: { turn: -0.3 } }], [0.6, { head: { turn: 0.2 } }], [0.75, { head: { turn: 0 } }]], end: 0.9 },
  turn_away: { keys: [[-0.3, {}], [0, { yawK: -1, head: { nod: 0.15 } }], [1.6, { yawK: -1 }]], end: 99 },
  turn_to: { keys: [[-0.3, {}], [0, { yawK: 1 }]], end: 99 },
  bow: { keys: [[-0.4, {}], [0, { near: T('sternum', 'pray', 18, 10), far: T('sternum', 'pray', 18, 10), chest: 0.45, head: { nod: 0.5 }, expr: 'closed' }], [1.4, { near: T('sternum', 'pray', 18, 10), far: T('sternum', 'pray', 18, 10), chest: 0.45, head: { nod: 0.5 } }]], end: 1.9 },
  namaste: { keys: [[-0.35, {}], [0, { near: T('sternum', 'pray', 18, 10), far: T('sternum', 'pray', 18, 10), head: { nod: 0.15 }, expr: 'calm' }], [1.8, { near: T('sternum', 'pray', 18, 10), far: T('sternum', 'pray', 18, 10) }]], end: 2.2 },
  gasp: { keys: [[-0.12, {}], [0, { near: T('mouth', 'open', 0, 25), far: T('chin', 'open', 20, 40), expr: 'surprised', lean: -0.06, head: { nod: -0.15 } }], [1.1, { near: T('mouth', 'open', 0, 25), far: T('chin', 'open', 20, 40), expr: 'surprised' }]], end: 1.5 },
  laugh: { keys: [[-0.1, {}], [0, { expr: 'smile', mouth: 0.7, head: { nod: -0.25 }, bob: 6 }], [0.15, { mouth: 0.3, bob: 0 }], [0.3, { mouth: 0.7, bob: 6, head: { nod: -0.25 } }], [0.45, { mouth: 0.3, bob: 0 }], [0.6, { mouth: 0.6, bob: 5 }], [0.9, { expr: 'smile' }]], end: 1.2 },
  cry: { keys: [[-0.3, {}], [0, { near: T('face', 'open'), expr: 'sad', tear: 1, head: { nod: 0.35 } }], [2.0, { near: T('face', 'open'), expr: 'sad', tear: 1, head: { nod: 0.4 } }]], end: 2.4 },
  roar: { keys: [[-0.35, { chest: -0.05 }], [-0.15, { crouch: 0.2, near: A(0.7, 1.4, 'fist'), far: A(0.7, 1.4, 'fist') }], [0, { expr: 'fierce', mouth: 1, near: A(1.6, 0.6, 'fist'), far: A(1.5, 0.6, 'fist'), head: { nod: -0.25 }, chest: -0.12 }], [0.9, { expr: 'fierce', mouth: 0.9, near: A(1.6, 0.6, 'fist'), far: A(1.5, 0.6, 'fist') }]], end: 1.3, hit: 'roar' },
  strike: { keys: [[-0.45, {}], [-0.3, { near: A(2.9, 0.4, 'fist'), lean: -0.1, crouch: 0.2, expr: 'fierce' }], [-0.06, { near: A(3.0, 0.35, 'fist'), lean: -0.12, crouch: 0.22 }], [0, { near: A(1.45, 0.05, 'fist'), lean: 0.18, crouch: 0.1, expr: 'fierce' }], [0.35, { near: A(1.3, 0.2, 'fist'), lean: 0.12 }]], end: 0.9, hit: 'impact' },
  shoot: { keys: [[-0.8, {}], [-0.6, { far: A(1.56, 0, 'grip'), near: A(1.45, 0.25, 'grip'), nock: 0.05, expr: 'angry' }], [-0.12, { far: A(1.56, 0, 'grip'), near: { ...T('draw', 'grip'), up: true }, nock: 1, expr: 'angry' }], [0, { far: A(1.56, 0, 'grip'), near: { ...T('draw', 'open', -60, -10), up: true }, nock: 0 }], [0.6, { far: A(1.54, 0.02, 'grip'), near: { ...T('draw', 'open', -90, 0), up: true }, nock: 0 }]], end: 1.0, hit: 'arrow' },
  grab: { keys: [[-0.35, {}], [-0.1, { near: A(1.25, 0.25, 'open'), lean: 0.12, chest: 0.12 }], [0, { near: A(1.3, 0.2, 'grip'), lean: 0.12 }], [0.35, { near: A(0.7, 1.3, 'grip'), lean: 0.02 }]], end: 0.8 },
  give: { keys: [[-0.35, {}], [0, { near: A(1.15, 0.5, 'open', -0.4), far: A(1.1, 0.55, 'open', -0.4), lean: 0.1, chest: 0.12, expr: 'smile' }], [0.6, { near: A(1.1, 0.55, 'open', -0.4), far: A(1.05, 0.6, 'open', -0.4) }]], end: 1.1 },
  catch: { keys: [[-0.2, {}], [0, { near: A(1.4, 0.4, 'open'), far: A(1.35, 0.45, 'open'), lean: -0.06 }], [0.25, { near: T('front_mid', 'grip', -90, 60), far: T('front_mid', 'grip', -20, 60), lean: 0 }]], end: 0.7 },
  eat: { keys: [[-0.4, {}], [-0.12, { near: T('mouth', 'grip', 30, 40), head: { nod: -0.15 }, mouth: 1, expr: 'smile' }], [0.15, { near: T('mouth', 'grip', 10, 10), head: { nod: -0.25 }, mouth: 1 }], [0.45, { near: A(0.4, 1.2, 'relaxed'), mouth: 0.1, expr: 'smile' }]], end: 0.9 },
  lift: { keys: [[-0.45, { crouch: 0.3, chest: 0.25 }], [0, { near: A(2.95, 0.45, 'grip'), far: A(3.0, 0.5, 'grip'), crouch: 0.05, head: { nod: -0.15 }, expr: 'fierce' }], [1.4, { near: A(2.95, 0.45, 'grip'), far: A(3.0, 0.5, 'grip') }]], end: 1.9 },
  drop: { keys: [[-0.15, {}], [0, { near: A(0.5, 0.2, 'open'), far: A(0.45, 0.25, 'open'), expr: 'surprised' }]], end: 0.8 },
  throw2: { keys: [[-0.5, { crouch: 0.35, chest: 0.3, near: A(0.5, 0.6, 'grip'), far: A(0.5, 0.6, 'grip') }], [-0.16, { crouch: 0.1, near: A(2.9, 0.6, 'grip'), far: A(2.95, 0.6, 'grip'), head: { nod: -0.2 } }], [0, { lean: 0.18, near: A(1.6, 0.1, 'open'), far: A(1.55, 0.1, 'open'), expr: 'fierce' }], [0.5, { lean: 0.05, near: A(1.2, 0.3, 'open'), far: A(1.15, 0.3, 'open') }]], end: 1.0, hit: 'throw' },
  step: { keys: [[-0.05, {}], [0.3, { footN: [260, 200], lean: 0.08, far: A(-0.35, 0.3, 'relaxed'), near: A(0.4, 0.3, 'relaxed') }], [0.7, { footN: [0, 0], lean: 0.02 }], [1.0, {}]], end: 1.1 },
  step_on: { keys: [[-0.7, {}], [-0.3, { footN: [170, 330], lean: -0.06 }], [0, { footN: [300, 235], lean: 0.02 }]], end: 99 },
  regrow: { keys: [[-0.2, {}], [0, { lean: -0.12, head: { nod: -0.1 } }], [0.5, { lean: -0.05 }], [1.4, { expr: 'fierce' }]], end: 1.8 },
  leap: { keys: [[-0.6, {}], [-0.3, { crouch: 0.5, chest: 0.3, near: A(0.4, 0.4, 'fist'), far: A(0.35, 0.4, 'fist'), expr: 'fierce' }], [-0.08, { crouch: 0.6, chest: 0.3, near: A(0.4, 0.4, 'fist'), far: A(0.35, 0.4, 'fist'), expr: 'fierce' }], [0, { crouch: 0, lean: 0.25, near: A(2.9, 0.1, 'fist'), far: A(2.6, 0.2, 'open'), bob: 120 }], [0.3, { near: A(3.0, 0.08, 'fist'), far: A(0.4, 0.2, 'open'), pitch: 0.8, bob: 260 }]], end: 99 },
  dive: { keys: [[-0.3, { crouch: 0.3 }], [0, { pitch: 0.9, near: A(3.05, 0.05, 'flat'), far: A(3.0, 0.05, 'flat'), bob: 60 }]], end: 99 },
  run: { keys: [[-0.15, {}], [0, { lean: 0.22, chest: 0.12, near: A(-0.5, 1.6, 'fist'), far: A(0.9, 1.5, 'fist') }], [1.2, { lean: 0.22, chest: 0.12 }]], end: 1.6 },
  throw: { keys: [[-0.5, {}], [-0.25, { near: A(3.0, 0.9, 'grip'), lean: -0.1 }], [0, { near: A(1.3, 0.1, 'open'), lean: 0.15 }], [0.4, { near: A(1.1, 0.3, 'open'), lean: 0.08 }]], end: 0.9, hit: 'throw' },
  block: { keys: [[-0.15, {}], [0, { near: A(1.6, 1.5, 'fist'), crouch: 0.2, lean: -0.08, expr: 'angry' }], [0.8, { near: A(1.6, 1.5, 'fist'), crouch: 0.2 }]], end: 1.2 },
  raise_weapon: { keys: [[-0.4, {}], [0, { near: A(2.85, 0.25, 'grip'), expr: 'fierce', head: { nod: -0.15 } }], [1.5, { near: A(2.85, 0.25, 'grip') }]], end: 2.0 },
  look_up: { keys: [[-0.3, {}], [0, { head: { nod: -0.45 } }], [1.6, { head: { nod: -0.45 } }]], end: 2.0 },
  look_down: { keys: [[-0.3, {}], [0, { head: { nod: 0.45 } }], [1.6, { head: { nod: 0.45 } }]], end: 2.0 },
  kneel_down: { keys: [[-0.3, {}], [0, { seat: 'kneel', near: T('sternum', 'pray', 18, 10), far: T('sternum', 'pray', 18, 10) }]], end: 99 },
  stand_up: { keys: [[-0.3, { seat: 'kneel' }], [0, { seat: 'stand' }]], end: 99 },
  jump: { keys: [[-0.3, {}], [-0.12, { crouch: 0.45 }], [0, { bob: 60, crouch: 0 }], [0.25, { bob: 180, near: A(2.6, 0.3, 'fist'), far: A(2.5, 0.4, 'open') }], [0.5, { bob: 60 }], [0.62, { bob: 0, crouch: 0.35 }], [0.85, { crouch: 0 }]], end: 1.0 },
  // the body goes limp as it falls (owner, Dec 14 2026: a fallen warrior's arms must not stay raised): arms swing loose, then lie along the body
  fall: { keys: [[-0.25, { expr: 'surprised' }], [0, { lie: 0.4, expr: 'surprised', nock: 0, near: A(1.2, 0.5, 'open'), far: A(0.9, 0.6, 'open') }], [0.35, { lie: 1, expr: 'closed', nock: 0, near: A(0.3, 0.2), far: A(0.2, 0.3) }]], end: 99, hit: 'impact' },
  recoil: { keys: [[-0.05, {}], [0, { lean: -0.25, expr: 'surprised', near: A(0.9, 1.5, 'open'), head: { nod: -0.3 } }], [0.5, { lean: -0.08, expr: 'angry' }]], end: 1.0 },
  hand_on_heart: { keys: [[-0.35, {}], [0, { near: T('heart', 'flat'), expr: 'calm', head: { tilt: 0.06 } }], [1.6, { near: T('heart', 'flat') }]], end: 2.0 },
  think: { keys: [[-0.35, {}], [0, { near: T('chin', 'fist'), far: T('belly', 'grip', -10), head: { tilt: 0.1, nod: 0.05 } }], [1.8, { near: T('chin', 'fist'), far: T('belly', 'grip', -10) }]], end: 2.2 },
  wave: { keys: [[-0.3, {}], [0, { far: A(2.5, 0.6, 'open'), expr: 'smile' }], [0.2, { far: A(2.6, 0.2, 'open') }], [0.4, { far: A(2.5, 0.6, 'open') }], [0.6, { far: A(2.6, 0.2, 'open') }]], end: 1.0 },
  tremble: { keys: [[0, { expr: 'sad', crouch: 0.1 }], [1.5, { expr: 'sad', crouch: 0.1 }]], end: 1.8 },
  clap: { keys: [[-0.2, {}], [0, { near: T('front_mid', 'flat', -60, 60), far: T('front_mid', 'flat', -60, 60) }], [0.15, { near: T('front_mid', 'open', -110, 60), far: T('front_mid', 'open', -10, 60) }], [0.3, { near: T('front_mid', 'flat', -60, 60), far: T('front_mid', 'flat', -60, 60) }], [0.45, { near: T('front_mid', 'open', -110, 60), far: T('front_mid', 'open', -10, 60) }], [0.6, { near: T('front_mid', 'flat', -60, 60), far: T('front_mid', 'flat', -60, 60) }]], end: 1.0 },
};
/** Acts done with a thing held in both hands; the others leave a two-handed carry alone (see actorRig). */
const CARRY_ACTS = new Set(['lift', 'throw', 'throw2', 'drop', 'give', 'offer', 'eat', 'catch']);
/** An act from the built-in set or the story library. */
const actDef = (a: string): ActDef | undefined => (ACTS as Record<string, ActDef>)[a] ?? (() => { const l = LIB.acts.get(a); return l ? { keys: l.keys.map(([t, p]) => [t, fromLib(p)] as Key), end: l.end, hit: l.hit } : undefined; })();
export const actHit = (a: Action) => actDef(a)?.hit;
export const actLead = (a: Action) => -(actDef(a)?.keys[0]?.[0] ?? 0.3);
/** An act's timing around its hit: lead-in before it, its last keyframe after it, and when it ends (99 = held). */
export const actSpan = (a: string) => { const d = actDef(a); return d ? { lead: -(d.keys[0]?.[0] ?? 0.3), last: d.keys[d.keys.length - 1]?.[0] ?? 0, end: d.end } : undefined; };
const armOf = (a?: ArmSpec): ArmRig | undefined => !a ? undefined : a.to ? T(a.to, a.hand as Hand, a.dx ?? 0, a.dy ?? 0) : A(a.a ?? 0.12, a.e ?? 0.25, a.hand as Hand);
function fromLib(p: PosePart): Partial2 {
  const { near, far, expr, ...rest } = p;
  return { ...rest, near: armOf(near), far: armOf(far), expr: expr as Expr | undefined } as Partial2;
}
// library poses and acts join the vocabularies the planner sees and the sanitizer accepts
joinVocabulary('poses', (k, d) => { if (!STANCES.includes(k as Stance)) STANCES.push(k as Stance); }, (k) => { const i = STANCES.indexOf(k as Stance); if (i >= 0) STANCES.splice(i, 1); });
joinVocabulary('acts', (k, d) => { (ACTIONS as Record<string, string>)[k] = d.about || k; }, (k) => { delete (ACTIONS as Record<string, string>)[k]; });

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (x: number) => { const u = clamp(x); return u * u * u * (u * (6 * u - 15) + 10); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** The angle b, unwrapped to within half a turn of a: blends always take the short way round (an arm never swings
 *  up over the head on its way from the side to the mouth). */
const near = (a: number, b: number) => { while (b - a > Math.PI) b -= 2 * Math.PI; while (b - a < -Math.PI) b += 2 * Math.PI; return b; };
/** How far an angle is from straight up (0..π). */
const offUp = (x: number) => Math.abs(near(Math.PI, x) - Math.PI);
const mixArm = (a: ArmRig, b: ArmRig, k: number): ArmRig => {
  const bA = near(a.a, b.a), lo = Math.min(a.a, bA), hi = Math.max(a.a, bA);
  // an arm going from in front to out behind (drawing a bowstring) turns through depth, past the camera: it shortens on
  // the way instead of sweeping up over the head (which is what blending the 2D angle alone would draw)
  const overHead = Math.floor((hi - Math.PI) / (2 * Math.PI)) > Math.floor((lo - Math.PI) / (2 * Math.PI)) && offUp(a.a) > 0.6 && offUp(bA) > 0.6;
  const thru = overHead ? 1 - 0.7 * Math.sin(Math.PI * k) : 1;
  return {
    a: lerp(a.a, bA, k), e: lerp(a.e, near(a.e, b.e), k), w: lerp(a.w ?? 0, b.w ?? 0, k), hand: k < 0.5 ? a.hand : b.hand, body: k < 0.5 ? a.body : b.body, back: k < 0.5 ? a.back : b.back,
    up: k < 0.5 ? a.up : b.up, anchored: k < 0.5 ? a.anchored : b.anchored,
    fu: lerp(a.fu ?? a.fs ?? 1, b.fu ?? b.fs ?? 1, k) * thru, ff: lerp(a.ff ?? a.fs ?? 1, b.ff ?? b.fs ?? 1, k),
  };
};

export interface ActorPlan {
  stance: Stance; expr: Expr;
  acts: { act: Action; at: number; obj?: string; to?: string }[]; // at = the hit time (seconds, absolute)
  walk?: { from: number; to: number; t0: number; t1: number; run?: boolean }; // x positions (world) and times; run = a sprint
  fly?: boolean; float?: boolean; glow: number;
  faceX: number | null; // world x the character turns toward (null = the camera)
  look: { x: number; y: number } | null; // what the eyes look at (world)
  speaking: boolean;
  phase: number;
  prevStance?: Stance; stanceT0?: number; // the pose in the previous beat (blended out at the start of this one)
  flyDir?: number;
  items?: { right: boolean; left: boolean }; // which hands hold something (the right hand is the weapon hand)
  bothHold?: boolean; // one object held in both hands (arms carry it in front unless a pose or act says otherwise)
}

/** The blink amount at time t (0 open, 1 shut): 4 frames (half, shut, shut, half) every 0.6-2.6 s, plus on expression swaps. */
function blinkAt(t: number, seed: number, swaps: number[]) {
  const frame = 1 / 30;
  const fr = (s: number) => { const x = Math.sin(s * 127.1 + seed * 311.7) * 43758.5453; return x - Math.floor(x); };
  let start = (seed % 1) * 1.5;
  const starts: number[] = [...swaps];
  for (let i = 0; start < t + 1 && i < 400; i++) { starts.push(start); start += 0.6 + fr(i) * 2.0; }
  for (const s of starts) { const n = Math.floor((t - s) / frame); if (n >= 0 && n < 4) return n === 0 || n === 3 ? 0.55 : 1; }
  return 0;
}

/**
 * The character's full rig at time t, with WEIGHT (owner, Dec 24 2026: "everything is very stiff"). The poses and keyframes
 * (rigAt) say where each joint should be; every joint then follows its target like a damped spring, each at its own
 * speed: the body leads, the upper arm follows, the forearm and wrist drag behind and swing a little past before they
 * settle, the head comes last. So every act, pose change and stop gets overlap and follow-through without its own
 * keyframes. Pure in t (the last 0.6 s are replayed), so any frame can be drawn on its own.
 */
export function actorRig(d: CharDesign, p: ActorPlan, t: number, x0: number, mouthEnv: (t: number) => number, swaps: number[] = []): { rig: Rig; x: number } {
  const at = (tt: number) => rigAt(d, p, tt, x0, mouthEnv, swaps).rig;
  const { rig: r, x } = rigAt(d, p, t, x0, mouthEnv, swaps);
  const N = 18, DT = 1 / 30, LEAD = 0.045; // the targets are read a frame ahead, so hits still land on their word
  const past: Rig[] = [];
  for (let i = N; i >= 0; i--) past.push(at(t - i * DT + LEAD));
  // after a turn (or sitting down) near and far mean other arms: the spring starts again from there
  let from = 0;
  for (let i = 1; i <= N; i++) if (Math.sign(past[i].yaw || 1) !== Math.sign(past[i - 1].yaw || 1) || past[i].seat !== past[i - 1].seat) from = i;
  const spring = (get: (q: Rig) => number, w: number, z: number, start = 0) => {
    let y = get(past[start]), v = 0;
    for (let i = start + 1; i <= N; i++) {
      const a = get(past[i - 1]), b = get(past[i]);
      for (let k = 1; k <= 4; k++) { const tg = a + (b - a) * (k / 4), h = DT / 4; v += (w * w * (tg - y) - 2 * z * w * v) * h; y += v * h; }
    }
    return { y, v };
  };
  for (const k of ['near', 'far'] as const) {
    const cur = r[k];
    if (cur.up || (r.nock ?? 0) > 0.05) continue; // a drawn bow is held still
    const a0 = spring((q) => q[k].a, 26, 0.62, from), e0 = spring((q) => q[k].e, 19, 0.55, from), w0 = spring((q) => q[k].w ?? 0, 15, 0.5, from);
    r[k] = { ...cur, a: a0.y, e: e0.y, w: w0.y + clamp(-a0.v * 0.035, -0.35, 0.35) }; // the hand drags behind the arm
  }
  if (r.upper) { // the raised pair of a four-armed god floats a little instead of being frozen
    const s1 = Math.sin(t * 1.1 + p.phase * 5) * 0.06, s2 = Math.sin(t * 1.1 + p.phase * 5 + 1.2) * 0.06;
    r.upper = [{ ...r.upper[0], a: r.upper[0].a + s1 }, { ...r.upper[1], a: r.upper[1].a + s2 }];
  }
  const lean = spring((q) => q.lean, 17, 0.55, from), chest = spring((q) => q.chest, 15, 0.55);
  r.lean = lean.y; r.chest = chest.y;
  r.crouch = Math.max(0, spring((q) => q.crouch, 20, 0.6, from).y);
  r.head = { tilt: spring((q) => q.head.tilt, 12, 0.6).y - clamp(lean.v * 0.03, -0.12, 0.12), nod: spring((q) => q.head.nod, 13, 0.55).y + clamp(chest.v * 0.05, -0.2, 0.2), turn: spring((q) => q.head.turn, 11, 0.7).y };
  // turning round: the body comes through a front view (and dips) instead of snapping to the other side
  let turnAt = Infinity;
  for (let k = -5; k <= 5; k++) if (Math.sign(at(t + k * DT).yaw || 1) !== Math.sign(at(t + (k + 1) * DT).yaw || 1)) turnAt = Math.min(turnAt, Math.abs(k + 0.5) * DT);
  if (turnAt < 0.17) { const k = smooth(turnAt / 0.17); r.yaw *= 0.06 + 0.94 * k; r.crouch += (1 - k) * 0.12; r.blink = Math.max(r.blink, k < 0.4 ? 1 : 0); }
  // getting down on a knee and up again goes through a deep bend
  if (r.seat !== 'sit') for (let k = 1; k <= 6; k++) {
    if (r.seat === 'stand' && at(t + k * DT).seat === 'kneel') { r.crouch = Math.max(r.crouch, 1.25 * (1 - (k - 1) / 6)); break; }
    if (r.seat === 'stand' && at(t - k * DT).seat === 'kneel') { r.crouch = Math.max(r.crouch, 1.25 * (1 - (k - 1) / 6)); break; }
  }
  // what trails behind the body: scarf ends, long hair (they lag the walk, the lean and the turn)
  const speedOf = (tt: number) => p.walk && tt > p.walk.t0 && tt < p.walk.t1 ? (p.walk.to - p.walk.from) / Math.max(0.1, p.walk.t1 - p.walk.t0) : 0;
  let wy = 0, wv = 0;
  for (let i = N; i >= 0; i--) { const tg = -clamp(speedOf(t - i * DT) / 700, -1.2, 1.2); for (let k = 0; k < 4; k++) { wv += (81 * (tg - wy) - 2 * 0.3 * 9 * wv) * DT / 4; wy += wv * DT / 4; } }
  r.trail = clamp(wy - lean.v * Math.sign(r.yaw || 1) * 0.22, -1.6, 1.6);
  bodyLimits(d, r);
  return { rig: r, x };
}
function rigAt(d: CharDesign, p: ActorPlan, t: number, x0: number, mouthEnv: (t: number) => number, swaps: number[] = []): { rig: Rig; x: number } {
  const r = restRig(t);
  // walking: a step every ~0.36 s, bob, the body leans into the walk, arms swing, feet planted
  let x = x0, walking = false, dir = 1;
  if (p.walk) {
    const u = clamp((t - p.walk.t0) / Math.max(0.01, p.walk.t1 - p.walk.t0));
    x = lerp(p.walk.from, p.walk.to, u < 1 ? u : 1);
    dir = Math.sign(p.walk.to - p.walk.from) || 1;
    walking = t > p.walk.t0 && t < p.walk.t1;
  }
  // facing first (hands placed on the body depend on the turn): toward faceX, or slightly toward the screen centre
  const want = p.faceX === null ? (x > 60 ? -0.35 : x < -60 ? 0.35 : 0.3) : Math.sign(p.faceX - x || 1) * 0.62;
  r.yaw = walking ? dir * 0.75 : want;
  if (p.fly) r.yaw = (p.flyDir ?? (walking ? dir : Math.sign(want) || 1)) * 0.8;
  // Items stay in their hand, so a pose's ARMS swap instead: a gesture or a hand on the body goes to the free hand,
  // a weapon move goes to the hand with the weapon. Decided before the IK, so each hand is solved from its own shoulder.
  const holdN = r.yaw >= 0 ? !!p.items?.right : !!p.items?.left, holdF = r.yaw >= 0 ? !!p.items?.left : !!p.items?.right;
  // how much a pose needs an empty hand: 2 = a gesture or a hand at the face/chest, 1 = a hand resting on the belly/hip/arm
  const gest = (x?: ArmRig) => !x ? 0 : ['chin', 'mouth', 'face', 'brow', 'heart', 'sternum'].includes(x.to ?? '') || (!x.to && ['point', 'palm', 'flat', 'open', 'count1', 'count2', 'count3', 'mudra'].includes(x.hand)) || (!x.to && x.hand === 'fist' && x.e > 1.2) ? 2 : x.to && !x.to.startsWith('front') ? 1 : 0; // a bent fist (shaking it) is a free-hand gesture too
  const wmove = (x?: ArmRig) => !!x && !x.to && (x.hand === 'grip' || x.hand === 'fist') && (x.a > 1.6 || (x.a > 1.15 && x.e < 0.45));
  const swapArms = (q: Partial2): Partial2 => {
    const n = q.near, f = q.far;
    if (!n && !f) return q;
    const sw = (holdN && !holdF && gest(n) > gest(f)) || (holdF && !holdN && gest(f) > gest(n)) || (!holdN && wmove(n) && holdF && !wmove(f)) || (!holdF && wmove(f) && holdN && !wmove(n));
    const out = sw ? { ...q, near: f ?? (n ? RELAX_N : undefined), far: n ?? (f ? RELAX_F : undefined) } : q;
    // a hand that still holds a weapon, bow or staff stays down by its side instead of joining a gesture at the face or
    // chest (a bow across the face reads as a mistake); a two-handed carry and namaste have their own rules
    const atBody = (x?: ArmRig) => !!x?.to && ['chin', 'mouth', 'face', 'brow', 'heart', 'sternum', 'belly', 'shoulder_opp', 'elbow_opp'].includes(x.to) && x.hand !== 'pray';
    if (!p.bothHold && holdN && atBody(out.near)) out.near = RELAX_N;
    if (!p.bothHold && holdF && atBody(out.far)) out.far = RELAX_F;
    // folded hands (namaste, a bow, kneeling in prayer) with a weapon or object in one hand: that hand keeps holding it
    // down at the side and the free hand alone comes to the chest (owner, Dec 14 2026: things vanished and reappeared
    // whenever someone did a pose, because joined hands used to put the held thing away for the pose)
    if (!p.bothHold && holdN && out.near?.hand === 'pray') out.near = RELAX_N;
    if (!p.bothHold && holdF && out.far?.hand === 'pray') out.far = RELAX_F;
    return out;
  };
  const res = (q0: Partial2): Partial2 => {
    const q = swapArms(q0);
    if (!q.near?.to && !q.far?.to) return q;
    const geo = { yaw: r.yaw, seat: q.seat ?? r.seat, crouch: q.crouch ?? r.crouch, chest: q.chest ?? r.chest };
    return { ...q, near: q.near ? solveArm(d, geo, 'near', q.near) : q.near, far: q.far ? solveArm(d, geo, 'far', q.far) : q.far };
  };
  // the held pose; a pose carried over from the previous beat blends into the new one instead of snapping
  const base = res(stance(p.stance));
  if (p.prevStance && p.prevStance !== p.stance && p.stanceT0 !== undefined && t < p.stanceT0 + 0.7) {
    apply(r, res(stance(p.prevStance)), 1);
    apply(r, base, smooth((t - p.stanceT0) / 0.7));
  } else apply(r, base, 1);
  r.expr = base.expr ?? p.expr;
  r.glow = p.glow;
  // carrying something in both hands: the arms hold it in front of the chest (poses that already raise both arms keep theirs)
  // at the waist, so even a big thing (a chariot wheel) never covers the face (owner, Dec 14 2026)
  if (p.bothHold && !(r.near.a > 2.2 && r.far.a > 2.2)) apply(r, res({ near: T('front_low', 'grip', -70, 0), far: T('front_low', 'grip', 0, 0) }), 1);
  if (walking) {
    // a real walk: the foot on the ground stays where it was put while the body travels over it, the other one swings
    // through; stride and rhythm come from how fast the character really moves, so feet never slide
    const run = !!p.walk!.run, W0 = p.walk!, v = Math.abs(W0.to - W0.from) / Math.max(0.1, W0.t1 - W0.t0) / (d.height ?? 1);
    const legs = geom(d.build ?? 'regular').H / 900, half = clamp(v * (run ? 0.13 : 0.2), 34, run ? 210 : 135) * legs;
    const cycle = (4 * half) / Math.max(60, v), u0 = (t - W0.t0) / cycle;
    const amp = smooth(clamp((t - W0.t0) / 0.18)) * smooth(clamp((W0.t1 - t) / 0.18));
    const foot = (ph: number): [number, number] => {
      const q = ph - Math.floor(ph);
      if (q < 0.5) return [half * (1 - 4 * q) * amp, 0];
      const k = (q - 0.5) * 2; return [half * (-1 + 2 * smooth(k)) * amp, Math.sin(k * Math.PI) * (run ? 95 : 42) * legs * amp];
    };
    r.feet.near = foot(u0); r.feet.far = foot(u0 + 0.5);
    const sw = Math.cos(u0 * 2 * Math.PI) * amp, dip = Math.abs(Math.cos(u0 * 2 * Math.PI));
    r.crouch = Math.max(r.crouch, (run ? 0.2 : 0.06) + dip * (run ? 0.18 : 0.13)); // lowest when the legs are apart
    if (run) r.bob = (1 - dip) * 34;
    r.lean = run ? 0.24 : 0.07; r.chest += (run ? 0.1 : 0.03) + sw * 0.03; r.hipX = sw * 7;
    r.head.nod += dip * 0.12; r.head.tilt -= sw * 0.03;
    // carrying something in both hands, the arms keep holding it while walking or running (no swing: it would float)
    if (run && !p.bothHold) { r.near = A(0.15 - sw * 1.0, 1.55, 'fist'); r.far = A(0.15 + sw * 1.0, 1.55, 'fist'); }
    else if (p.stance === 'stand' && !p.bothHold) { r.near = A(0.1 - sw * 0.52, 0.32 + Math.max(0, -sw) * 0.35, 'relaxed'); r.far = A(0.1 + sw * 0.52, 0.32 + Math.max(0, sw) * 0.35, 'relaxed'); }
  }
  if (p.fly) { apply(r, stance('fly'), 1); r.bob = 260 + Math.sin(t * 2) * 18; r.feet.near = [-30, 10]; r.feet.far = [-60, 30]; }
  if (p.float) r.bob = Math.max(r.bob, 110 + Math.sin(t * 1.6) * 16);
  // idle life: breathing, weight shifts, small head moves (nobody is ever frozen)
  const ph2 = t + p.phase * 7;
  if (p.stance === 'dance' && !walking && !p.fly) {
    // dancing (Krishna on Kaliya's hoods, Nataraja, a festival): stamp, lift the knee, sway; the arms trade places
    const bpm = 1.55, ph = t * bpm * Math.PI, s1 = Math.sin(ph), up = Math.max(0, s1), dn = Math.max(0, -s1), stamp = Math.abs(Math.cos(ph)) ** 6, L = geom(d.build ?? 'regular').H / 900;
    r.feet.near = [up * 95 * L, up * 165 * L]; r.feet.far = [dn * 80 * L, dn * 150 * L];
    r.crouch = 0.16 + stamp * 0.26; r.hipX = -s1 * 24 * L; r.lean = s1 * 0.09; r.chest = -s1 * 0.05;
    r.near = A(1.75 + s1 * 0.95, 0.85 - s1 * 0.5, 'mudra', 0.4); r.far = A(1.7 - s1 * 0.95, 0.85 + s1 * 0.5, 'palm', -0.4);
    r.head.tilt = -s1 * 0.13; r.head.turn = s1 * 0.18; r.expr = p.expr === 'neutral' ? 'smile' : p.expr;
  } else if (!walking && !p.fly) {
    // the weight rests on one leg and slowly moves to the other: hips one way, shoulders the other
    const wt = Math.tanh(Math.sin(ph2 * 0.62) * 2.2), br = Math.sin(ph2 * 1.75);
    if (r.seat === 'stand') { r.hipX = wt * 15; r.lean -= wt * 0.022 * Math.sign(r.yaw || 1); r.crouch += 0.02 + Math.abs(wt) * 0.02; r.feet.near[0] -= 9; r.feet.far[0] += 9; }
    r.chest += br * 0.012;
    r.head.turn += Math.sin(ph2 * 0.37) * 0.1 + Math.sin(ph2 * 1.13) * 0.03; r.head.tilt += Math.sin(ph2 * 0.29) * 0.04 + wt * 0.02;
    r.head.nod += Math.sin(ph2 * 0.71) * 0.06 + br * 0.025;
    r.near.a += Math.sin(ph2 * 0.9) * 0.045 + br * 0.015; r.far.a += Math.sin(ph2 * 0.8 + 1) * 0.045 + br * 0.015;
    r.near.e += Math.sin(ph2 * 0.9 - 0.8) * 0.05; r.far.e += Math.sin(ph2 * 0.8 + 0.2) * 0.05;
    // someone speaking moves with the voice: the head marks the stresses and the chest lifts
    if (p.speaking) { let m = 0; for (let i = 0; i < 5; i++) m += mouthEnv(t - i / 30) / 5; r.head.nod -= m * 0.35; r.chest += m * 0.05; r.head.turn += Math.sin(ph2 * 2.3) * m * 0.12; r.brow = Math.max(r.brow, m * 0.5); }
  }
  // actions: blend each one in around its hit and out after its end
  let yawK = 1;
  for (const a of p.acts) {
    const def = actDef(a.act);
    if (!def) continue;
    const rel = t - a.at;
    const first = def.keys[0][0];
    if (rel < first) continue;
    const holdEnd = def.keys[def.keys.length - 1][0];
    const out = def.end >= 99 ? 0 : clamp((rel - holdEnd) / Math.max(0.1, def.end - holdEnd));
    if (def.end < 99 && rel > def.end) continue;
    // find the key pair
    let k0 = def.keys[0], k1 = def.keys[def.keys.length - 1];
    for (let i = 0; i < def.keys.length - 1; i++) if (rel >= def.keys[i][0] && rel <= def.keys[i + 1][0]) { k0 = def.keys[i]; k1 = def.keys[i + 1]; break; }
    const seg = k1[0] > k0[0] ? smooth((rel - k0[0]) / (k1[0] - k0[0])) : 1;
    let pose = rel >= holdEnd ? res(def.keys[def.keys.length - 1][1]) : blendPartial(res(k0[1]), res(k1[1]), seg, r);
    // in the air an act can only move the arms, head and face (no crouching, stepping or springing mid-flight)
    if (p.fly) { const { crouch, seat, lean, bob, chest, lie, pitch, ...upper } = pose; void crouch; void seat; void lean; void bob; void chest; void lie; void pitch; pose = upper; }
    // carrying one thing in both hands, only acts done WITH it (lift, throw, give, eat...) move the arms; any other act
    // (a step, a jump, a roar) plays with the body and face while the hands keep holding it
    if (p.bothHold && !CARRY_ACTS.has(a.act)) { const { near, far, ...rest } = pose; void near; void far; pose = rest; }
    const w = (1 - smooth(out)) * (rel < def.keys[1]?.[0] ? smooth((rel - first) / Math.max(0.05, (def.keys[1]?.[0] ?? 0) - first)) : 1);
    apply(r, pose, w);
    if (pose.yawK !== undefined && w > 0.5) yawK = pose.yawK;
    if (a.act === 'tremble') r.lean += Math.sin(t * 40) * 0.01;
    if (a.act === 'regrow' && rel >= 0 && rel < 1.8) r.sever = { cut: clamp(rel / 1.1), regrow: clamp((rel - 0.55) / 0.75) };
  }
  if (yawK < 0) r.yaw = -r.yaw;
  // eyes look at the target; the head turns a little toward it
  if (p.look) { const dx = p.look.x - x; r.look = [clamp(dx / 300, -1, 1), clamp(p.look.y / 900, -0.6, 0.6)]; }
  r.blink = Math.max(r.blink, blinkAt(t, p.phase * 13.7 + 1, swaps));
  if (p.speaking) r.mouth = Math.max(r.mouth, mouthEnv(t));
  bodyLimits(d, r);
  return { rig: r, x };
}

/**
 * What a body can do, enforced on every frame whatever the pose came from (built-in, the story library or a blend):
 *  - a free arm's elbow only bends forward (0 to ~155 degrees) and the shoulder doesn't twist round;
 *  - a raised near arm never crosses the face: it swings up beside the head instead (the near arm is drawn over the face).
 * Arms placed by the body-point solver (hand on the mouth, chest, hip) already are natural and keep their shape.
 */
export function bodyLimits(d: CharDesign, r: Rig) {
  if ((r.lie ?? 0) > 0.3 || (r.pitch ?? 0) > 0.3) return;
  for (const k of ['near', 'far'] as const) {
    const arm = r[k];
    if (arm.up) continue; // a bowstring draw: elbow high and back, by design
    let a = arm.a; while (a > Math.PI * 1.25) a -= 2 * Math.PI; while (a < -Math.PI * 0.75) a += 2 * Math.PI;
    arm.a = clamp(a, -1.3, 3.35);
    if (!arm.anchored && !arm.up) arm.e = clamp(arm.e, 0, 2.7);
  }
  const g = geom(d.build ?? 'regular');
  // a hand on the body keeps its elbow on its own side of the chest, also half way through a blend between two such
  // poses (blending the angles can swing the elbow across for a frame): the shoulder turns it back
  for (const k of ['near', 'far'] as const) {
    if (!r[k].anchored || r[k].up) continue;
    for (let i = 0; i < 20; i++) {
      const { F, near, far } = armPoints(d, r);
      const arm = k === 'near' ? near : far, own = k === 'near' ? -F.f : F.f;
      if (arm.e.x * own >= -g.shW * 0.15) break;
      const c = Math.cos(F.f * r[k].a);
      r[k].a += (k === 'near' ? -1 : 1) * Math.sign(c || 1) * 0.04;
    }
  }
  for (let i = 0; i < 30 && !r.near.anchored && r.near.a > 1.7; i++) {
    const { F, near } = armPoints(d, r);
    const fx = F.headX, fy = g.headY + F.drop + r.head.nod * 14, rx = g.faceW * 1.05, ry = g.faceH * 1.05;
    const hit = [0.35, 0.6, 0.85, 1].some((q) => { const x = near.s.x + (near.e.x - near.s.x) * q, y = near.s.y + (near.e.y - near.s.y) * q; return ((x - fx) / rx) ** 2 + ((y - fy) / ry) ** 2 < 1; })
      || [0.2, 0.5].some((q) => { const x = near.e.x + (near.wr.x - near.e.x) * q, y = near.e.y + (near.wr.y - near.e.y) * q; return ((x - fx) / rx) ** 2 + ((y - fy) / ry) ** 2 < 1; });
    if (!hit) break;
    r.near.a = Math.min(3.35, r.near.a + 0.06); // more upright, out beside the head
    r.near.e = Math.max(0, r.near.e - 0.04);
  }
}

function blendPartial(a: Partial2, b: Partial2, k: number, cur: Rig): Partial2 {
  const out: Partial2 = { ...b };
  if (a.near || b.near) out.near = mixArm(a.near ?? cur.near, b.near ?? cur.near, k);
  if (a.far || b.far) out.far = mixArm(a.far ?? cur.far, b.far ?? cur.far, k);
  for (const key of ['crouch', 'lean', 'chest', 'bob', 'mouth', 'brow', 'tear', 'glow', 'lie', 'pitch', 'nock'] as const) if (a[key] !== undefined || b[key] !== undefined) (out as any)[key] = lerp((a as any)[key] ?? 0, (b as any)[key] ?? 0, k);
  if (a.head || b.head) out.head = { tilt: lerp(a.head?.tilt ?? 0, b.head?.tilt ?? 0, k), nod: lerp(a.head?.nod ?? 0, b.head?.nod ?? 0, k), turn: lerp(a.head?.turn ?? 0, b.head?.turn ?? 0, k) };
  if (a.footN || b.footN) { const fa = a.footN ?? [cur.feet.near[0], cur.feet.near[1]], fb = b.footN ?? [cur.feet.near[0], cur.feet.near[1]]; out.footN = [lerp(fa[0], fb[0], k), lerp(fa[1], fb[1], k)]; }
  out.expr = k < 0.5 ? a.expr ?? b.expr : b.expr ?? a.expr;
  return out;
}

function apply(r: Rig, p: Partial2, w: number) {
  if (w <= 0) return;
  if (p.near) r.near = mixArm(r.near, p.near, w);
  if (p.far) r.far = mixArm(r.far, p.far, w);
  if (p.upper) r.upper = p.upper;
  if (p.seat && w > 0.5) r.seat = p.seat;
  if (p.crouch !== undefined) r.crouch = lerp(r.crouch, p.crouch, w);
  if (p.lean !== undefined) r.lean = lerp(r.lean, p.lean, w);
  if (p.chest !== undefined) r.chest = lerp(r.chest, p.chest, w);
  if (p.bob !== undefined) r.bob = lerp(r.bob, p.bob, w);
  if (p.mouth !== undefined) r.mouth = lerp(r.mouth, p.mouth, w);
  if (p.brow !== undefined) r.brow = lerp(r.brow, p.brow, w);
  if (p.tear !== undefined) r.tear = lerp(r.tear, p.tear, w);
  if (p.glow !== undefined) r.glow = Math.max(r.glow, p.glow * w);
  if (p.head) { r.head.tilt = lerp(r.head.tilt, p.head.tilt ?? r.head.tilt, w); r.head.nod = lerp(r.head.nod, p.head.nod ?? r.head.nod, w); r.head.turn = lerp(r.head.turn, p.head.turn ?? r.head.turn, w); }
  if (p.expr && w > 0.5) r.expr = p.expr;
  if (p.lie !== undefined) r.lie = lerp(r.lie ?? 0, p.lie, w);
  if (p.pitch !== undefined) r.pitch = lerp(r.pitch ?? 0, p.pitch, w);
  if (p.nock !== undefined) r.nock = lerp(r.nock ?? 0, p.nock, w);
  if (p.footN) r.feet.near = [lerp(r.feet.near[0], p.footN[0], w), lerp(r.feet.near[1], p.footN[1], w)];
}
