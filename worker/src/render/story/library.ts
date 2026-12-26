import type { SKRSContext2D } from '@napi-rs/canvas';
import { ITEMS, type Item } from '../../story/characters.js';
import { mix, rgba, shade } from './color.js';
import { flame, glowCircle, goldFill } from './items.js';
import { ink } from './ink.js';

/**
 * The Guru Tales STORY LIBRARY (owner, Dec 9: "if a new video idea ever needs a new character, background, weapon,
 * pose, animation or literally anything, make it and add it to the resources so it can be reused later").
 *
 * Everything a story can ask for that the engine doesn't have built in is described as DATA, so the planner can
 * design it while writing the script, the worker saves it for the channel (table story_assets) and every later
 * video can reuse it by key:
 *   items   weapons and held objects, drawn from simple vector shapes, gripped at (0,0), pointing up
 *   props   objects that stand on the ground or float in the sky, from vector shapes
 *   scenes  new places: a sky and ground style, a backdrop, a floor, an optional palace wall, and objects placed
 *           in perspective (built-in trees, huts, pillars, peaks... or library props)
 *   moods   new colour palettes (sky, ground, light, air)
 *   poses   new held poses: arm angles or hands placed on the body, seated / kneeling, lean, head
 *   acts    new timed animations: keyframes of poses around the word they land on
 *   crowds  new background crowds: a base crowd with its own colours and weapon
 * (Characters are saved the same way, in story_characters.)
 *
 * setLibrary() makes a channel's library the active one: its keys join the engine's vocabularies (so the script
 * sanitizer, the plan schema and the drawing code all accept them) and leave again when another library is set.
 */
type Ctx = SKRSContext2D;
const TAU = Math.PI * 2;

export interface Shape {
  t: 'rect' | 'ellipse' | 'poly' | 'line' | 'glow' | 'flame';
  x?: number; y?: number; w?: number; h?: number; rx?: number; ry?: number; r?: number; rot?: number;
  pts?: [number, number][]; fill?: string; line?: string; width?: number; open?: boolean;
  anim?: { spin?: number; sway?: number; bob?: number; flicker?: boolean; px?: number; py?: number };
}
export interface ItemDef { key: string; about: string; hand: 'right' | 'left'; shapes: Shape[]; glow?: string }
export interface PropDef { key: string; about: string; shapes: Shape[] }
export interface SceneObj { o: string; x: number; z: number; s?: number; flip?: boolean }
export interface SceneDef {
  key: string; about: string; kind: 'outdoor' | 'interior' | 'sky' | 'cave';
  ground: string; floor: 'plain' | 'tiles' | 'path' | 'water' | 'sand' | 'snow' | 'grass';
  backdrop: 'hills' | 'peaks' | 'sea' | 'forest' | 'clouds' | 'city' | 'none';
  wall?: { color: string; windows: boolean }; objects: SceneObj[];
  particles?: 'leaf' | 'petal' | 'snow' | 'ember' | 'dust' | 'firefly' | 'spray' | 'none';
  /** A causeway / road running from the near ground to the horizon at world x (e.g. a bridge of stones over the sea). */
  bridge?: { x: number; w: number; color: string; mark?: string };
}
export interface MoodDef { key: string; about: string; skyTop: string; skyBot: string; far: string; mid: string; near: string; ground: string; light: string; accent: string; fog: string; sun: 'sun' | 'moon' | 'none' }
export type Anchor = 'sternum' | 'heart' | 'chin' | 'mouth' | 'face' | 'brow' | 'hip' | 'belly' | 'shoulder_opp' | 'elbow_opp' | 'front_low' | 'front_mid';
export interface ArmSpec { a?: number; e?: number; to?: Anchor; dx?: number; dy?: number; hand: string }
export interface PosePart { near?: ArmSpec; far?: ArmSpec; seat?: 'stand' | 'sit' | 'kneel'; crouch?: number; lean?: number; chest?: number; head?: { tilt?: number; nod?: number; turn?: number }; pitch?: number; lie?: number; expr?: string; mouth?: number; glow?: number; bob?: number }
export interface PoseDef extends PosePart { key: string; about: string }
export interface ActDef { key: string; about: string; keys: [number, PosePart][]; end: number; hit?: 'impact' | 'roar' | 'bless' | 'arrow' | 'throw' }
export interface CrowdDef { key: string; about: string; base: string; skin?: string; cloth?: string; weapon?: 'spear' | 'club' | 'staff' | 'bow' | 'none'; float?: boolean }
export interface Library { items: ItemDef[]; props: PropDef[]; scenes: SceneDef[]; moods: MoodDef[]; poses: PoseDef[]; acts: ActDef[]; crowds: CrowdDef[] }
export type AssetKind = keyof Library;
export const ASSET_KINDS: AssetKind[] = ['items', 'props', 'scenes', 'moods', 'poses', 'acts', 'crowds'];
export const emptyLibrary = (): Library => ({ items: [], props: [], scenes: [], moods: [], poses: [], acts: [], crowds: [] });

// ------------------------------------------------------------------ the active library
export const LIB = {
  items: new Map<string, ItemDef>(), props: new Map<string, PropDef>(), scenes: new Map<string, SceneDef>(), moods: new Map<string, MoodDef>(),
  poses: new Map<string, PoseDef>(), acts: new Map<string, ActDef>(), crowds: new Map<string, CrowdDef>(),
};
/** Vocabularies that library keys join (registered by the modules that own them, to avoid import cycles). */
const joins: { kind: AssetKind; add: (key: string, def: any) => void; remove: (key: string) => void }[] = [];
export function joinVocabulary(kind: AssetKind, add: (key: string, def: any) => void, remove: (key: string) => void) { joins.push({ kind, add, remove }); }
let active: Library = emptyLibrary();
export function setLibrary(lib: Partial<Library> | null | undefined) {
  for (const k of ASSET_KINDS) for (const a of active[k]) { (LIB[k] as Map<string, any>).delete(a.key); for (const j of joins) if (j.kind === k) j.remove(a.key); if (k === 'items') { const i = ITEMS.indexOf(a.key as Item); if (i >= 0) ITEMS.splice(i, 1); } }
  active = { ...emptyLibrary(), ...(lib ?? {}) } as Library;
  for (const k of ASSET_KINDS) for (const a of active[k] ?? []) {
    (LIB[k] as Map<string, any>).set(a.key, a);
    for (const j of joins) if (j.kind === k) j.add(a.key, a);
    if (k === 'items' && !ITEMS.includes(a.key as Item)) ITEMS.splice(ITEMS.length - 1, 0, a.key as Item);
  }
}
export const activeLibrary = () => active;

// ------------------------------------------------------------------ validation (the planner's designs are untrusted data)
const HEX = /^#[0-9a-fA-F]{6}$/;
const WORDS = ['gold', 'accent', 'light', 'near', 'mid', 'far', 'ground', 'fog', 'none'];
const col = (c: unknown, d: string) => typeof c === 'string' && (HEX.test(c) || WORDS.includes(c)) ? c : d;
const hex = (c: unknown, d: string) => typeof c === 'string' && HEX.test(c) ? c : d;
const num = (v: unknown, a: number, b: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : d; };
const str = (v: unknown, n = 140) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '';
export const assetKey = (v: unknown) => str(v, 40).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32);
const oneOf = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list as readonly string[]).includes(v as string) ? v as T : d;

function cleanShapes(raw: unknown, lim = 3000): Shape[] {
  if (!Array.isArray(raw)) return [];
  const P = (v: unknown) => num(v, -lim, lim, 0);
  return raw.slice(0, 48).map((s: any): Shape | null => {
    const t = oneOf(s?.t ?? s?.type, ['rect', 'ellipse', 'poly', 'line', 'glow', 'flame'] as const, 'poly');
    const pts = Array.isArray(s?.pts) ? s.pts.slice(0, 32).map((p: any) => [P(p?.[0] ?? p?.x), P(p?.[1] ?? p?.y)] as [number, number]) : undefined;
    if ((t === 'poly' || t === 'line') && (!pts || pts.length < 2)) return null;
    const anim = s?.anim && typeof s.anim === 'object' ? { spin: num(s.anim.spin, -6, 6, 0) || undefined, sway: num(s.anim.sway, -0.6, 0.6, 0) || undefined, bob: num(s.anim.bob, 0, 120, 0) || undefined, flicker: !!s.anim.flicker || undefined, px: P(s.anim.px), py: P(s.anim.py) } : undefined;
    return {
      t, x: P(s?.x), y: P(s?.y), w: num(s?.w, 0, lim * 2, 100), h: num(s?.h, 0, lim * 2, 100), rx: num(s?.rx ?? s?.r, 0, lim, 50), ry: num(s?.ry ?? s?.r, 0, lim, 50), r: num(s?.r, 0, lim, 50), rot: num(s?.rot, -7, 7, 0),
      pts, fill: col(s?.fill, t === 'line' ? 'none' : '#8a6a4a'), line: col(s?.line, t === 'line' ? '#24151c' : 'none'), width: num(s?.width, 0, 120, t === 'line' ? 10 : 0), open: !!s?.open, anim,
    };
  }).filter((s): s is Shape => !!s);
}
const ANCHORS: Anchor[] = ['sternum', 'heart', 'chin', 'mouth', 'face', 'brow', 'hip', 'belly', 'shoulder_opp', 'elbow_opp', 'front_low', 'front_mid'];
const HANDS = ['relaxed', 'open', 'fist', 'point', 'grip', 'palm', 'flat', 'count1', 'count2', 'count3', 'mudra'];
function cleanArm(a: any): ArmSpec | undefined {
  if (!a || typeof a !== 'object') return undefined;
  const hand = oneOf(a.hand, HANDS, 'relaxed');
  if (a.to && ANCHORS.includes(a.to)) return { to: a.to, hand, dx: num(a.dx, -300, 300, 0), dy: num(a.dy, -300, 300, 0) };
  return { a: num(a.a, -1.2, 3.2, 0.12), e: num(a.e, -2.6, 2.9, 0.25), hand };
}
function cleanPart(p: any): PosePart {
  const out: PosePart = {};
  if (!p || typeof p !== 'object') return out;
  const n = cleanArm(p.near), f = cleanArm(p.far);
  if (n) out.near = n; if (f) out.far = f;
  if (p.seat) out.seat = oneOf(p.seat, ['stand', 'sit', 'kneel'] as const, 'stand');
  for (const [k, a, b] of [['crouch', 0, 0.6], ['lean', -0.4, 0.5], ['chest', -0.3, 0.7], ['pitch', 0, 1], ['lie', 0, 1], ['mouth', 0, 1], ['glow', 0, 1], ['bob', 0, 400]] as const) if (p[k] !== undefined) (out as any)[k] = num(p[k], a, b, 0);
  if (p.head && typeof p.head === 'object') out.head = { tilt: num(p.head.tilt, -0.4, 0.4, 0), nod: num(p.head.nod, -0.6, 0.6, 0), turn: num(p.head.turn, -0.6, 0.6, 0) };
  if (p.expr) out.expr = oneOf(p.expr, ['neutral', 'calm', 'smile', 'angry', 'fierce', 'sad', 'surprised', 'closed'], 'neutral');
  return out;
}
export const SCENE_OBJECTS = ['tree_banyan', 'tree_mango', 'tree_pine', 'tree_palm', 'bush', 'bush_flowers', 'rock', 'hut', 'pillar', 'lamp', 'chariot', 'flag', 'shikhara', 'gold_tower', 'peak', 'snow_peak', 'cloud', 'fire', 'smoke', 'boat', 'well', 'statue'] as const;
const CROWD_BASES = ['vanaras', 'soldiers', 'rakshasas', 'sages', 'devotees', 'villagers', 'devas', 'kauravas', 'pandavas'];

/** Validate one designed asset. Unknown or broken parts fall back to safe defaults; an asset with nothing drawable is dropped. */
export function cleanAsset(kind: AssetKind, raw: any, propKeys: string[] = []): any | null {
  if (!raw || typeof raw !== 'object') return null;
  const key = assetKey(raw.key ?? raw.name), about = str(raw.about ?? raw.description);
  if (!key) return null;
  switch (kind) {
    case 'items': { const shapes = cleanShapes(raw.shapes, 900); return shapes.length ? { key, about, hand: raw.hand === 'left' ? 'left' : 'right', shapes, glow: raw.glow ? hex(raw.glow, '#ffd77a') : undefined } satisfies ItemDef : null; }
    case 'props': { const shapes = cleanShapes(raw.shapes); return shapes.length ? { key, about, shapes } satisfies PropDef : null; }
    case 'scenes': {
      const objects = (Array.isArray(raw.objects) ? raw.objects : []).slice(0, 48).map((o: any) => ({ o: String(o?.o ?? o?.object ?? ''), x: num(o?.x, -6000, 6000, 0), z: num(o?.z, -1500, 14000, 2000), s: num(o?.s ?? o?.scale, 0.2, 4, 1), flip: !!o?.flip }))
        .filter((o: SceneObj) => (SCENE_OBJECTS as readonly string[]).includes(o.o) || propKeys.includes(o.o));
      return {
        key, about, kind: oneOf(raw.kind, ['outdoor', 'interior', 'sky', 'cave'] as const, 'outdoor'), ground: hex(raw.ground, '#6f5d3e'),
        floor: oneOf(raw.floor, ['plain', 'tiles', 'path', 'water', 'sand', 'snow', 'grass'] as const, 'plain'), backdrop: oneOf(raw.backdrop, ['hills', 'peaks', 'sea', 'forest', 'clouds', 'city', 'none'] as const, 'hills'),
        wall: raw.wall && typeof raw.wall === 'object' ? { color: hex(raw.wall.color, '#a8845a'), windows: raw.wall.windows !== false } : undefined, objects,
        particles: oneOf(raw.particles, ['leaf', 'petal', 'snow', 'ember', 'dust', 'firefly', 'spray', 'none'] as const, 'none'),
        bridge: raw.bridge && typeof raw.bridge === 'object' ? { x: num(raw.bridge.x, -4000, 4000, 1500), w: num(raw.bridge.w, 200, 1600, 600), color: hex(raw.bridge.color, '#9a8f84'), mark: typeof raw.bridge.mark === 'string' ? raw.bridge.mark.slice(0, 6) : undefined } : undefined,
      } satisfies SceneDef;
    }
    case 'moods': return { key, about, skyTop: hex(raw.skyTop, '#33241f'), skyBot: hex(raw.skyBot, '#d8915a'), far: hex(raw.far, '#7a5440'), mid: hex(raw.mid, '#4f3628'), near: hex(raw.near, '#3a271d'), ground: hex(raw.ground, '#2b1d16'), light: hex(raw.light, '#ffd9a0'), accent: hex(raw.accent, '#e8b84a'), fog: hex(raw.fog, '#e8b88a'), sun: oneOf(raw.sun, ['sun', 'moon', 'none'] as const, 'none') } satisfies MoodDef;
    case 'poses': { const p = cleanPart(raw); return p.near || p.far || p.seat || p.pitch || p.lie ? { key, about, ...p } satisfies PoseDef : null; }
    case 'acts': {
      const keys = (Array.isArray(raw.keys) ? raw.keys : []).slice(0, 10).map((k: any) => [num(Array.isArray(k) ? k[0] : k?.t, -1.5, 4, 0), cleanPart(Array.isArray(k) ? k[1] : k?.pose ?? k)] as [number, PosePart]).sort((a: any, b: any) => a[0] - b[0]);
      if (keys.length < 2) return null;
      return { key, about, keys, end: raw.hold ? 99 : num(raw.end, keys[keys.length - 1][0] + 0.1, 6, keys[keys.length - 1][0] + 0.4), hit: raw.hit ? oneOf(raw.hit, ['impact', 'roar', 'bless', 'arrow', 'throw'] as const, 'impact') : undefined } satisfies ActDef;
    }
    case 'crowds': return { key, about, base: oneOf(raw.base, CROWD_BASES, 'villagers'), skin: raw.skin ? hex(raw.skin, '#c68a5a') : undefined, cloth: raw.cloth ? hex(raw.cloth, '#8a2a2a') : undefined, weapon: raw.weapon ? oneOf(raw.weapon, ['spear', 'club', 'staff', 'bow', 'none'] as const, 'none') : undefined, float: !!raw.float || undefined } satisfies CrowdDef;
  }
  return null;
}

// ------------------------------------------------------------------ drawing vector shapes
export interface Tones { accent: string; light: string; near: string; mid: string; far: string; ground: string; fog: string }
function paint(ctx: Ctx, c: string | undefined, tones: Tones, box: [number, number, number, number], tint: (c: string) => string) {
  if (!c || c === 'none') return null;
  if (c === 'gold') return goldFill(ctx, box[0], box[1], box[2], box[3], tint(tones.accent));
  const w = (tones as any)[c];
  return tint(w ?? c);
}
/** Draw a recipe of shapes with thick ink outlines (like the hand-made art). tint fades colours into the air for far objects. */
export function drawShapes(ctx: Ctx, shapes: Shape[], tones: Tones, t: number, tint: (c: string) => string = (c) => c) {
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  shapes.forEach((s, i) => {
    ctx.save();
    const a = s.anim;
    if (a) {
      const px = a.px ?? s.x ?? 0, py = a.py ?? s.y ?? 0;
      if (a.bob) ctx.translate(0, Math.sin(t * 2 + i) * a.bob);
      if (a.spin || a.sway) { ctx.translate(px, py); ctx.rotate((a.spin ?? 0) * t + (a.sway ? Math.sin(t * 1.6 + i) * a.sway : 0)); ctx.translate(-px, -py); }
      if (a.flicker) ctx.globalAlpha = 0.75 + 0.25 * Math.sin(t * 13 + i * 3);
    }
    const x = s.x ?? 0, y = s.y ?? 0;
    const strokeW = s.width || (ink.suspend ? 0 : 6);
    const stroke = s.line && s.line !== 'none' ? paint(ctx, s.line, tones, [x, y, x + 1, y + 1], tint) : s.t === 'line' ? null : tint('#24151c');
    ctx.beginPath();
    switch (s.t) {
      case 'rect': { if (s.rot) { ctx.translate(x + (s.w ?? 0) / 2, y + (s.h ?? 0) / 2); ctx.rotate(s.rot); ctx.rect(-(s.w ?? 0) / 2, -(s.h ?? 0) / 2, s.w ?? 0, s.h ?? 0); } else ctx.rect(x, y, s.w ?? 0, s.h ?? 0); break; }
      case 'ellipse': ctx.ellipse(x, y, s.rx ?? 50, s.ry ?? 50, s.rot ?? 0, 0, TAU); break;
      case 'poly': case 'line': { const p = s.pts!; ctx.moveTo(p[0][0], p[0][1]);
        if (s.t === 'line' && p.length > 2) for (let k = 0; k < p.length - 1; k++) { const a = p[Math.max(0, k - 1)], b = p[k], c = p[k + 1], d = p[Math.min(p.length - 1, k + 2)]; ctx.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]); }
        else for (let k = 1; k < p.length; k++) ctx.lineTo(p[k][0], p[k][1]); if (s.t === 'poly' && !s.open) ctx.closePath(); break; }
      case 'glow': { ctx.globalCompositeOperation = 'lighter'; glowCircle(ctx, x, y, s.r ?? 100, tint(paint(ctx, s.fill, tones, [0, 0, 1, 1], tint) as string ?? '#ffd77a'), 0.6); ctx.restore(); return; }
      case 'flame': { flame(ctx, x, y, (s.r ?? 60) / 60, t + i); ctx.restore(); return; }
    }
    const xs = (s.pts ?? [[x, y], [x + (s.w ?? s.rx ?? 0), y + (s.h ?? s.ry ?? 0)]]).map((p) => p[0]), ys = (s.pts ?? [[x, y], [x + (s.w ?? 0), y + (s.h ?? 0)]]).map((p) => p[1]);
    const fill = s.t === 'line' ? null : paint(ctx, s.fill, tones, [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], tint);
    if (fill) { ctx.fillStyle = fill as any; ctx.fill(); }
    // a thick line with a colour in "fill" is that colour with an ink edge (it used to come out solid black: the planner's
    // fill was ignored and the default ink colour drawn instead)
    if (s.t === 'line' && s.fill && s.fill !== 'none' && (!s.line || s.line === '#24151c')) {
      const w = s.width || 10, cap = paint(ctx, s.fill, tones, [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], tint);
      if (w >= 12) { ctx.strokeStyle = tint('#24151c'); ctx.lineWidth = w + 9; ctx.stroke(); }
      ctx.strokeStyle = cap as any; ctx.lineWidth = w; ctx.stroke(); ctx.restore(); return;
    }
    if (stroke) { ctx.strokeStyle = stroke as any; ctx.lineWidth = s.t === 'line' ? (s.width || 10) : strokeW; ctx.stroke(); }
    ctx.restore();
  });
  ctx.restore();
}

/** A held item that is a baby, whoever designed it (baby_ram, infant_krishna, newborn...). */
export const isBaby = (key: string) => LIB.items.has(key) && /(^|_)(baby|infant|newborn|babies|twins)(_|$)/i.test(key);
/**
 * A baby in someone's arms (owner, Dec 25 2026: baby Ram looked like a pod with a ball). Invented baby shapes only
 * give the colours; the drawing is always this one: a round face looking at us from its wrap, lying across the
 * forearms. Drawn centred on the hands, in person units.
 */
export function drawBaby(ctx: Ctx, key: string, s: number, t: number, twins = false) {
  const it = LIB.items.get(key); if (!it) return;
  const real = (c?: string) => (c === 'gold' ? '#e8b84a' : c && /^#[0-9a-f]{6}$/i.test(c) ? c : undefined);
  const solid = it.shapes.filter((q) => q.t !== 'glow' && q.t !== 'line' && real(q.fill));
  const blue = /blue|\bram\b|krishna|vishnu/i.test(`${key.replace(/_/g, ' ')} ${it.about ?? ''}`), cloth = real(solid[0]?.fill) ?? '#e8b84a';
  const skin = blue ? '#7fb0de' : real(solid.find((q) => q.t === 'ellipse' && (q.rx ?? 0) >= 34 && (q.rx ?? 0) <= 62)?.fill) ?? '#e0a878';
  const one = (dx: number, dy: number, k: number, wrap: string) => {
    ctx.save(); ctx.translate(dx * s, (dy + Math.sin(t * 1.6 + dx) * 2) * s); ctx.scale(s * k, s * k); ctx.rotate(-0.3); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = '#24151c'; ctx.lineWidth = 5;
    if (it.glow) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glowCircle(ctx, 40, -50, 210, it.glow, 0.3); ctx.restore(); }
    // the wrapped body, thicker at the shoulders, rounded at the feet
    ctx.fillStyle = shade(wrap, -0.12); ctx.beginPath(); ctx.moveTo(70, -112); ctx.bezierCurveTo(0, -118, -96, -84, -128, -40); ctx.bezierCurveTo(-146, -8, -112, 22, -74, 20); ctx.bezierCurveTo(-10, 20, 62, 14, 92, -8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = wrap; ctx.beginPath(); ctx.moveTo(56, -108); ctx.bezierCurveTo(0, -104, -70, -74, -104, -36); ctx.bezierCurveTo(-60, -20, 10, -18, 70, -24); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = shade(wrap, -0.4); ctx.lineWidth = 4; for (const x of [-70, -26, 18]) { ctx.beginPath(); ctx.moveTo(x, -78 + Math.abs(x) * 0.12); ctx.quadraticCurveTo(x + 14, -36, x + 4, 14); ctx.stroke(); }
    // the hood, the face, a tuft of hair, closed smiling eyes
    ctx.strokeStyle = '#24151c'; ctx.lineWidth = 5; ctx.fillStyle = wrap; ctx.beginPath(); ctx.ellipse(84, -62, 74, 72, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(86, -58, 55, 54, 0, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 3.5; ctx.stroke();
    ctx.fillStyle = '#1b1218'; ctx.beginPath(); ctx.moveTo(50, -92); ctx.quadraticCurveTo(86, -126, 124, -92); ctx.quadraticCurveTo(104, -98, 92, -84); ctx.quadraticCurveTo(80, -98, 50, -92); ctx.fill();
    ctx.fillStyle = 'rgba(214,84,84,0.35)'; for (const x of [58, 114]) { ctx.beginPath(); ctx.ellipse(x, -42, 10, 7, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.lineWidth = 4.5; for (const x of [67, 105]) { ctx.beginPath(); ctx.arc(x, -62, 9, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(86, -42, 10, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke();
    ctx.restore();
  };
  if (twins) { one(-62, -58, 0.8, shade(cloth, 0.22)); one(26, 8, 0.8, cloth); } else one(-10, -4, 1, cloth);
}

/** The bounding box of a library item's shapes (item units; the grip is at 0,0): centre, width and height. */
export function libItemBox(key: string) {
  const it = LIB.items.get(key);
  if (!it) return null;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const add = (x: number, y: number) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
  for (const sh of it.shapes) {
    if (sh.t === 'glow') continue;
    if (sh.pts?.length) for (const [x, y] of sh.pts) add(x, y);
    else if (sh.t === 'rect') { add(sh.x ?? 0, sh.y ?? 0); add((sh.x ?? 0) + (sh.w ?? 0), (sh.y ?? 0) + (sh.h ?? 0)); }
    else { const rx = sh.rx ?? sh.r ?? 50, ry = sh.ry ?? sh.r ?? 50; add((sh.x ?? 0) - rx, (sh.y ?? 0) - ry); add((sh.x ?? 0) + rx, (sh.y ?? 0) + ry); }
  }
  if (!Number.isFinite(x0)) return null;
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
}

/** A library item in a hand (gripped at 0,0, pointing up), never taller than a bow (~0.7 of a body). */
export function drawLibItem(ctx: Ctx, key: string, s: number, t: number, accent = '#e8b84a'): boolean {
  const it = LIB.items.get(key);
  if (!it) return false;
  const box = libItemBox(key);
  if (box) s *= Math.min(1, 640 / Math.max(1, box.w, box.h));
  ctx.save(); ctx.scale(s, s);
  if (it.glow) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glowCircle(ctx, 0, -300, 420, it.glow, 0.35); ctx.restore(); }
  drawShapes(ctx, it.shapes, { accent, light: '#fff1c8', near: '#5a3a24', mid: '#8a6a4a', far: '#a89070', ground: '#5a4a3a', fog: '#e8d8b8' }, t);
  ctx.restore();
  return true;
}
/** A library prop standing at the origin. */
export function drawLibProp(ctx: Ctx, key: string, tones: Tones, t: number, tint?: (c: string) => string): boolean {
  const p = LIB.props.get(key);
  if (!p) return false;
  drawShapes(ctx, p.shapes, tones, t, tint);
  return true;
}
export const libLine = (a: { key: string; about: string }) => `${a.key}${a.about ? ` (${a.about})` : ''}`;
void mix; void rgba; void shade;

/** Clean every asset of a raw {items, props, ...} bundle into a library (props first, so scenes can place them). */
export function libraryFrom(raw: any, base: Library = emptyLibrary()): Library {
  const lib: Library = { ...emptyLibrary(), ...base } as Library;
  for (const k of ASSET_KINDS) lib[k] = [...(base[k] ?? [])] as any;
  if (!raw || typeof raw !== 'object') return lib;
  for (const k of ASSET_KINDS) for (const r of (Array.isArray(raw[k]) ? raw[k] : [])) {
    const a = cleanAsset(k, r, lib.props.map((p) => p.key));
    if (a && !(lib[k] as { key: string }[]).some((x) => x.key === a.key)) (lib[k] as any[]).push(a);
  }
  return lib;
}
