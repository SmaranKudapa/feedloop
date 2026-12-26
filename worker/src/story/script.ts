import type { CharDesign, Item } from './characters.js';
import { EXPRS, type Expr } from '../render/story/puppet.js';
import { ITEMS } from './characters.js';
import { ACTIONS, STANCES, type Action, type Stance } from '../render/story/acting.js';
import type { DepthName } from '../render/story/stage.js';
import { CROWDS, type CrowdKind, type CrowdSpec } from '../render/story/crowd.js';
import { joinVocabulary } from '../render/story/library.js';
import { MOODS, SCENES, type Mood, type Scene } from '../render/story/scenes.js';

/**
 * A Guru Tales video is a narrated script of beats (spec.custom.story). Each beat = one or two narrated
 * sentences + what is on screen while they are spoken (scene, mood, cast with poses, camera shot, effects,
 * props, one text card). The renderer times every beat to its narration.
 */
export type Shot = 'flyover' | 'establish' | 'wide' | 'two' | 'medium' | 'close' | 'extreme' | 'low' | 'high' | 'push_in' | 'pull_out' | 'reveal' | 'track';
/**
 * The shots the planner may use (owner, Dec 14 2026: the "cool perspective" shots never worked out and made the
 * videos hard to follow). Clean, readable framing only: a place, everyone, two people, one person, a face, and a
 * slow push toward the focus. Older plans that still use the other shot words are drawn with the nearest clean
 * shot (CLEAN_SHOT), so they render the same calm way.
 */
export const SHOTS: Partial<Record<Shot, string>> = {
  establish: 'the place first: the whole setting with everyone in it, full bodies (opening a scene)', wide: 'everyone in the scene, full bodies, side by side',
  two: 'two characters (focus + with) facing each other, knees up; anyone else in the cast is out of the picture', medium: 'the focus character from the waist up', close: 'the focus character\'s face and shoulders (emotion, a key line)',
  push_in: 'a slow, gentle push from everyone toward the focus (tension, a revelation)',
};
export const CLEAN_SHOT: Record<Shot, Shot> = { flyover: 'establish', establish: 'establish', wide: 'wide', two: 'two', medium: 'medium', close: 'close', extreme: 'close', low: 'medium', high: 'wide', push_in: 'push_in', pull_out: 'wide', reveal: 'medium', track: 'medium' };
export type Move = 'enter_left' | 'enter_right' | 'exit_left' | 'exit_right' | 'cross_left' | 'cross_right' | 'approach' | 'walk_to' | 'fly_in' | 'fly_across' | 'rise' | 'grow' | 'shrink' | 'fade_in' | 'fade_out' | 'glow' | 'float';
export const MOVES: Record<Move, string> = {
  enter_left: 'walks in from the left', enter_right: 'walks in from the right', exit_left: 'walks out to the left', exit_right: 'walks out to the right', approach: 'walks a few steps toward the others', cross_left: 'walks steadily toward the left through the whole beat (a procession, a crossing, a journey)', cross_right: 'walks steadily toward the right through the whole beat (a procession, a crossing, a journey)',
  walk_to: 'walks from its previous place to the new "at"', fly_in: 'flies in from the sky and lands', fly_across: 'flies across the screen (Hanuman\'s leap)', rise: 'rises into the air', grow: 'grows huge (set size 1.5-3)',
  shrink: 'becomes tiny (set size 0.3-0.6)', fade_in: 'appears', fade_out: 'vanishes', glow: 'starts to glow with divine light', float: 'hovers, gently bobbing (gods, visions)',
};
/** v1 moves that are now actions (kept so older plans still render). */
const MOVE_TO_ACT: Record<string, Action> = { strike: 'strike', recoil: 'recoil', bow: 'bow', fall: 'fall', tremble: 'tremble' };
export type Fx = 'rays' | 'dust' | 'embers' | 'petals' | 'rain' | 'snow' | 'fog' | 'lightning' | 'fire' | 'sparkles' | 'glow' | 'smoke' | 'shake';
export const FXS: Record<Fx, string> = {
  rays: 'god rays from above', dust: 'floating dust motes', embers: 'rising sparks', petals: 'falling flower petals (blessings, victory)', rain: 'rain', snow: 'snow', fog: 'drifting mist',
  lightning: 'lightning flashes', fire: 'flames along the bottom of the picture, in front of everyone (a burning city)', sparkles: 'twinkles around the focus character', glow: 'a warm glow in the centre', smoke: 'drifting smoke', shake: 'the camera shakes',
};
export type EventKind = 'arrow' | 'chakra' | 'clash' | 'flash' | 'lightning' | 'blessing' | 'reveal' | 'burst' | 'fire' | 'light_column' | 'cosmic' | 'torrent';
export const EVENTS: Record<EventKind, string> = {
  arrow: 'a glowing arrow flies from one character to another and stays lodged where it hits; someone outside the shot is off screen and the arrow comes in or goes out at the edge on their side (use a wide shot to see both)', chakra: 'the spinning Sudarshan discus flies from one character to another', clash: 'two characters\' blows meet with a flash and a boom',
  flash: 'a white flash', lightning: 'a lightning bolt strikes', blessing: 'golden light streams from one character to another', reveal: 'a burst of light and the focus character appears',
  burst: 'a ring of energy bursts from the focus character', fire: 'a big fire behind the people (with a yagna prop: the altar\'s own fire flares up, tall)', light_column: 'a column of divine light descends and the focus appears inside it (a god arriving)',
  cosmic: 'a swirling galaxy opens behind the focus (a cosmic form, a vision)',
  torrent: 'a mighty river pours down from the sky (on the word): with to = a character it crashes onto their head (Ganga falling into Shiva\'s hair); with from = a character a thin stream flows out of their hair down to the earth (Shiva releasing Ganga)',
};
export type Prop = 'mountain' | 'shivling' | 'chariot' | 'tree' | 'yagna' | 'diyas' | 'sun' | 'moon' | 'planets' | 'kundli' | 'bridge' | 'deer' | 'ring' | 'sandals' | 'big_bow' | 'lotus' | 'cow' | 'horse' | 'serpent' | 'kalash' | 'boulder' | 'book' | 'throne';
// library props join the vocabulary while their library is active (story library)
joinVocabulary('props', (k, d) => { (PROPS as Record<string, string>)[k] = d.about || k; }, (k) => { delete (PROPS as Record<string, string>)[k]; });
export const PROPS: Record<Prop, string> = {
  mountain: 'a mountain with glowing herbs (Dronagiri; Govardhan) - put it ON a character in pose carry to lift it', shivling: 'a Shiva linga', chariot: 'a war chariot', tree: 'a big tree',
  yagna: 'a sacred fire altar', diyas: 'a row of oil lamps', sun: 'a huge sun in the sky', moon: 'a big moon', planets: 'the nine planets (navagraha) as glowing orbs', kundli: 'a birth chart diagram',
  bridge: 'a bridge of floating stones (Ram Setu)', deer: 'the golden deer', ring: 'Ram\'s ring, glowing', sandals: 'Ram\'s sandals (paduka)', big_bow: 'Shiva\'s great bow',
  lotus: 'a giant lotus (riders [god]: the god stands or sits on it)', cow: 'a cow', horse: 'a white horse', serpent: 'a giant many-hooded serpent (Sheshnag, Kaliya): riders [character] = they stand or dance on its bowed hoods; wraps: character = its coils are wound around them', kalash: 'a golden pot (amrit)',
  boulder: 'a huge rock', book: 'an open sacred book', throne: 'a golden throne',
};
export type Pos = 'far_left' | 'left' | 'left_center' | 'center' | 'right_center' | 'right' | 'far_right';
export const POS_X: Record<Pos, number> = { far_left: -470, left: -300, left_center: -150, center: 0, right_center: 150, right: 300, far_right: 470 };

export type Place = 'left' | 'right' | 'up' | 'down' | 'sea' | 'far' | 'ground';
export const PLACES: Place[] = ['left', 'right', 'up', 'down', 'sea', 'far', 'ground'];
/** A timed action; obj = the object it uses (held, grabbed, thrown, given, eaten), to = a character key or a place. */
export interface ActSlot { do: Action; on?: string; to?: string; obj?: string }
/** Something a character holds at the start of the beat: an item or a prop, in one hand or both. */
export interface HoldSlot { o: string; hand: 'right' | 'left' | 'both'; size: number }
/**
 * Free movement (owner, Dec 24 2026: "whatever happens in the story, it can be visually reciprocated"): the stops of a path,
 * each reached on a word. x is a position (-1.5..1.5, 1 = 500 units off centre), y how high off the ground (body heights),
 * rot a turn of the whole body (degrees, + = forward), size a new size, alpha 0..1. What a stop leaves out stays as it was.
 */
export interface PathStop { on?: string; at?: number; x?: number; y?: number; rot?: number; size?: number; alpha?: number; into?: 'water'; ease?: 'smooth' | 'fast' | 'fall' | 'bounce' }
export interface CastSlot { path?: PathStop[]; c: string; at?: Pos | number; depth?: DepthName; face?: string; pose?: Stance; expr?: Expr; size?: number; move?: Move; act?: ActSlot[]; holds?: HoldSlot[]; speaking?: boolean; glow?: number; hold?: { r?: Item; l?: Item }; armed?: boolean;
  arrow?: boolean; // arrows that hit stay lodged in later beats: false = gone from this beat on, true = one is lodged from this beat on
  spread?: boolean; // the plan gave no place: "at" was spread out automatically
}
export interface PropSlot { p: Prop; at?: Pos | number; size?: number; on?: string; high?: boolean; flip?: boolean; move?: 'left' | 'right'; speed?: 'walk' | 'run'; riders?: string[]; wraps?: string; path?: PathStop[] }
export type Card =
  | { kind: 'rank'; n: number; label: string }
  | { kind: 'cite'; text: string }
  | { kind: 'verse'; dev: string; roman?: string }
  | { kind: 'define'; term: string; meaning: string }
  | { kind: 'quote'; text: string }
  | { kind: 'name'; text: string }
  | { kind: 'number'; value: string; label: string }
  | { kind: 'question'; text: string; sub?: string };
export interface Beat {
  say: string; lang?: 'en' | 'hi';
  speaker?: string; // a character key: this beat is that character's own line, in their voice (female characters: the channel's female voice)
  scene: Scene; mood: Mood; cast: CastSlot[]; shot: Shot; focus?: string; with?: string;
  fx: Fx[]; props: PropSlot[]; text?: Card; event?: { kind: EventKind; from?: string; to?: string; result?: 'blocked' | 'missed' };
  crowd?: CrowdSpec; // background crowd (armies, sages, devotees) behind the cast
  water?: 'left' | 'right' | 'back' | 'in'; // where the water is in a shore scene (geography: the shore on the other side)
}
export interface Story { title: string; part?: string; captions: boolean; beats: Beat[] }

const str = (v: unknown, max: number, d = '') => (typeof v === 'string' && v.trim() ? v.trim().replace(/\s+/g, ' ').slice(0, max) : d);
const num = (v: unknown, lo: number, hi: number, d: number) => { const x = Number(v); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
const oneOf = <T extends string>(v: unknown, ok: Record<T, unknown> | readonly T[], d: T): T => {
  const keys = (Array.isArray(ok) ? ok : Object.keys(ok)) as T[];
  return keys.includes(v as T) ? (v as T) : d;
};

/** Finds a character by key, name or alias. */
export function resolveKey(name: string, roster: CharDesign[]): string | null {
  const n = name.toLowerCase().trim().replace(/\s+/g, ' ');
  const hit = roster.find((c) => c.key === n) ?? roster.find((c) => c.name.toLowerCase() === n) ?? roster.find((c) => (c.aliases ?? []).some((a) => a.toLowerCase() === n))
    ?? roster.find((c) => c.name.toLowerCase().replace(/^(shri|mata|maa|bhagwan|king|maharishi|narad) /, '') === n.replace(/^(shri|mata|maa|bhagwan|king|lord|sri) /, ''));
  return hit?.key ?? null;
}

/**
 * Makes any story JSON safe to render: known scenes/poses only, cast members that exist, sensible lengths.
 * Scene, mood and cast carry over from the previous beat when a beat leaves them out.
 */
/** An object a character can hold or use: any item or prop the engine (or the story library) can draw. */
const objKey = (v: unknown): string | undefined => typeof v === 'string' && ((ITEMS as string[]).includes(v) || v in PROPS) && v !== 'none' ? v : undefined;

function cleanPath(v: any): PathStop[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const opt = (x: unknown, a: number, b: number) => (x === undefined || x === null || !Number.isFinite(Number(x)) ? undefined : Math.max(a, Math.min(b, Number(x))));
  const out = v.slice(0, 8).filter((q) => q && typeof q === 'object').map((q: any): PathStop => ({
    on: q.on ? String(q.on).slice(0, 30) : undefined, at: opt(q.at, 0, 1), x: opt(q.x, -4, 4), y: opt(q.y, -1.5, 4), rot: opt(q.rot, -1080, 1080), size: opt(q.size, 0.1, 5), alpha: opt(q.alpha, 0, 1), into: q.into === 'water' ? 'water' : undefined,
    ease: ['smooth', 'fast', 'fall', 'bounce'].includes(q.ease) ? q.ease : undefined,
  }));
  return out.length ? out : undefined;
}
export function sanitizeStory(raw: any, roster: CharDesign[], opts: { maxBeats?: number } = {}): Story {
  const beatsIn: any[] = Array.isArray(raw?.beats) ? raw.beats.slice(0, opts.maxBeats ?? 24) : [];
  let scene: Scene = 'void', mood: Mood = oneOf(raw?.mood, MOODS, 'dawn'), cast: CastSlot[] = [], shot: Shot = 'wide';
  let crowd: CrowdSpec | undefined;
  let water: 'left' | 'right' | 'back' | 'in' | undefined;
  const beats: Beat[] = [];
  for (const b of beatsIn) {
    const say = str(b?.say, 320);
    const speaker = b?.speaker ? resolveKey(String(b.speaker), roster) ?? undefined : undefined;
    const lang = b?.lang === 'hi' ? 'hi' : 'en';
    if (!say) continue;
    const newScene = b?.scene !== undefined && b.scene !== scene;
    scene = oneOf(b?.scene, SCENES, scene);
    mood = oneOf(b?.mood, MOODS, mood);
    if (Array.isArray(b?.cast)) {
      const seen = new Set<string>();
      cast = b.cast.slice(0, 6).map((s: any): CastSlot | null => {
        const key = resolveKey(String(s?.c ?? s?.character ?? s?.key ?? ''), roster);
        if (!key || seen.has(key)) return null;
        seen.add(key);
        const at = typeof s?.at === 'number' ? num(s.at, -1, 1, 0) : oneOf<Pos>(s?.at, POS_X, 'center');
        const acts: ActSlot[] = (Array.isArray(s?.act) ? s.act : s?.act ? [s.act] : []).slice(0, 3).map((a: any) => typeof a === 'string' ? { do: a } : a).filter((a: any) => (ACTIONS as any)[a?.do]).map((a: any) => ({ do: a.do as Action, on: a.on ? String(a.on).slice(0, 30) : undefined, to: a.to ? (PLACES.includes(a.to) ? a.to : resolveKey(String(a.to), roster) ?? undefined) : undefined, obj: objKey(a.obj) }));
        const holds: HoldSlot[] = (Array.isArray(s?.holds) ? s.holds : s?.holds ? [s.holds] : []).slice(0, 3).map((h: any) => typeof h === 'string' ? { o: h } : h)
          .map((h: any) => ({ o: objKey(h?.o ?? h?.obj) ?? '', hand: (['right', 'left', 'both'] as const).includes(h?.hand) ? h.hand : 'right', size: num(h?.size, 0.2, 3, 1) } as HoldSlot)).filter((h: HoldSlot) => h.o);
        if (s?.move && MOVE_TO_ACT[s.move]) acts.unshift({ do: MOVE_TO_ACT[s.move] });
        const face = typeof s?.face === 'string' ? (['left', 'right', 'camera'].includes(s.face) ? s.face : resolveKey(s.face, roster) ?? undefined) : undefined;
        return {
          c: key, at, depth: oneOf<DepthName>(s?.depth, { front: 1, mid: 1, back: 1, far: 1 } as any, 'front'), face, act: acts,
          pose: oneOf<Stance>(s?.pose === 'sit' ? 'meditate' : s?.pose, STANCES, 'stand'), expr: oneOf(s?.expr, EXPRS, 'neutral'),
          size: num(s?.size, 0.25, 3.2, 1), move: s?.move && (MOVES as any)[s.move] ? s.move : undefined, speaking: !!s?.speaking,
          glow: num(s?.glow, 0, 1, 0), hold: s?.hold && typeof s.hold === 'object' ? { r: s.hold.r, l: s.hold.l } : undefined, holds: holds.length ? holds : undefined,
          ...(s?.armed === true ? { armed: true } : {}), ...(typeof s?.arrow === 'boolean' ? { arrow: s.arrow } : {}), ...(s?.spread === true && typeof s?.at === 'number' ? { spread: true } : {}), ...(cleanPath(s?.path) ? { path: cleanPath(s.path) } : {}),
        };
      }).filter((x: CastSlot | null): x is CastSlot => !!x);
      // auto-spread a cast that left out positions
      const unplaced = cast.filter((s, i) => (b.cast[i] ?? {}).at === undefined);
      if (unplaced.length === cast.length && cast.length > 1) {
        const n = cast.length, span = n === 2 ? 480 : n === 3 ? 660 : 920;
        cast.forEach((s, i) => { s.at = (-span / 2 + (span * i) / (n - 1)) / 500; s.spread = true; });
      }
    } else {
      // same cast, but one-off moves don't repeat
      cast = cast.filter((s) => s.move !== 'exit_left' && s.move !== 'exit_right' && s.move !== 'fade_out').map((s) => ({ ...s, move: s.move === 'float' || s.move === 'glow' ? s.move : undefined, size: s.move === 'grow' || s.move === 'shrink' ? (s.size ?? 1) : s.size, act: [], speaking: false, path: undefined, arrow: undefined }));
    }
    const rawShot = b?.shot === 'pan_up' ? 'reveal' : b?.shot === 'ots' ? 'close' : b?.shot;
    shot = typeof rawShot === 'string' && rawShot in CLEAN_SHOT ? CLEAN_SHOT[rawShot as Shot] : newScene ? 'establish' : Array.isArray(b?.cast) ? 'wide' : shot;
    const focus = b?.focus ? resolveKey(String(b.focus), roster) ?? undefined : cast.find((s) => s.speaking)?.c ?? (cast.length === 1 ? cast[0].c : undefined);
    if (!['establish', 'wide'].includes(shot) && !focus && !cast.length) shot = 'wide';
    const withKey = b?.with ? resolveKey(String(b.with), roster) ?? undefined : cast.find((c) => c.c !== focus)?.c;
    if (shot === 'two' && (!withKey || !cast.some((c) => c.c === withKey))) shot = 'medium';
    const fx = (Array.isArray(b?.fx) ? b.fx : []).map((f: unknown) => oneOf(f, FXS, 'dust')).filter((f: Fx, i: number, a: Fx[]) => a.indexOf(f) === i).slice(0, 3);
    const props: PropSlot[] = (Array.isArray(b?.props) ? b.props : []).slice(0, 3).map((p: any) => ({
      p: oneOf(p?.p ?? p?.prop, PROPS, 'boulder'), at: typeof p?.at === 'number' ? num(p.at, -1, 1, 0) : oneOf<Pos>(p?.at, POS_X, 'center'),
      size: num(p?.size, 0.3, 3, 1), on: p?.on ? resolveKey(String(p.on), roster) ?? undefined : undefined, high: !!p?.high, flip: !!p?.flip, move: p?.move === 'left' || p?.move === 'right' ? p.move : undefined, speed: p?.speed === 'run' ? 'run' : p?.move ? 'walk' : undefined,
      ...(p?.wraps && resolveKey(String(p.wraps), roster) ? { wraps: resolveKey(String(p.wraps), roster)! } : {}), ...(cleanPath(p?.path) ? { path: cleanPath(p.path) } : {}),
      ...(Array.isArray(p?.riders) ? { riders: p.riders.map((r: unknown) => resolveKey(String(r), roster)).filter((r: string | null | undefined): r is string => !!r).slice(0, 2) } : {}),
    }));
    const text = card(b?.text);
    const ev = b?.event && typeof b.event === 'object' ? { kind: oneOf(b.event.kind, EVENTS, 'flash'), from: b.event.from ? resolveKey(String(b.event.from), roster) ?? undefined : undefined, to: b.event.to ? resolveKey(String(b.event.to), roster) ?? undefined : undefined, ...(b.event.result === 'blocked' || b.event.result === 'missed' ? { result: b.event.result as 'blocked' | 'missed' } : {}) } : undefined;
    const ck = (v: any): CrowdKind | undefined => (typeof v === 'string' && (CROWDS as any)[v] ? v as CrowdKind : undefined);
    if (newScene) { crowd = undefined; water = undefined; }
    if (['left', 'right', 'back', 'in'].includes(b?.water)) water = b.water;
    if (b?.crowd !== undefined) {
      const c = b.crowd;
      crowd = typeof c === 'string' ? (c === 'none' ? undefined : ck(c) ? { all: ck(c) } : undefined)
        : c && typeof c === 'object' ? { left: ck(c.left), right: ck(c.right), all: ck(c.all), march: ['left', 'right', 'away', 'toward', 'up'].includes(c.march) ? c.march : undefined, path: typeof c.path === 'number' ? num(c.path, -3000, 3000, 0) : undefined } : undefined;
    }
    if (!crowd && (scene as Scene) === 'battlefield') crowd = { all: 'soldiers' }; // a battle always has armies behind it
    if (speaker) {  // the speaker is on screen with lips moving
      const slot = cast.find((s) => s.c === speaker);
      if (slot) slot.speaking = true;
    }
    beats.push({ say, lang, ...(speaker && lang === 'en' ? { speaker } : {}), scene, mood, cast: cast.map((s) => ({ ...s })), shot, focus, with: withKey, fx, props, text, event: ev, crowd, water });
  }
  return { title: str(raw?.title, 70), part: str(raw?.part, 48) || undefined, captions: raw?.captions !== false, beats }; // subtitles on (owner, Dec 9)
}

function card(c: any): Card | undefined {
  if (!c || typeof c !== 'object') return undefined;
  switch (c.kind) {
    case 'rank': return { kind: 'rank', n: Math.round(num(c.n, 1, 20, 1)), label: str(c.label, 24, '') };
    case 'cite': return str(c.text, 60) ? { kind: 'cite', text: str(c.text, 60) } : undefined;
    case 'verse': return str(c.dev, 140) ? { kind: 'verse', dev: str(c.dev, 140), roman: str(c.roman, 140) || undefined } : undefined;
    case 'define': return str(c.term, 24) ? { kind: 'define', term: str(c.term, 24), meaning: str(c.meaning, 48) } : undefined;
    case 'quote': return str(c.text, 110) ? { kind: 'quote', text: str(c.text, 110) } : undefined;
    case 'name': return str(c.text, 28) ? { kind: 'name', text: str(c.text, 28) } : undefined;
    case 'number': return str(c.value, 16) ? { kind: 'number', value: str(c.value, 16), label: str(c.label, 40) } : undefined;
    case 'question': return str(c.text, 60) ? { kind: 'question', text: str(c.text, 60), sub: str(c.sub, 48) || undefined } : undefined;
    default: return undefined;
  }
}

/** Every character key the story uses (cast, focus, events, props riding on someone). */
export function storyKeys(s: Story) {
  const k = new Set<string>();
  for (const b of s.beats) { b.cast.forEach((c) => { k.add(c.c); c.act?.forEach((a) => a.to && k.add(a.to)); }); if (b.focus) k.add(b.focus); if (b.event?.from) k.add(b.event.from); if (b.event?.to) k.add(b.event.to); }
  return [...k];
}

/** JSON schema the ideator fills in for custom.story (kept compact; the guide explains the vocabulary). */
const PATH_PROPS = { on: { type: 'string', description: 'the word it arrives on (copied from "say")' }, x: { type: 'number', description: '-1.5..1.5 across the screen (0 = middle)' }, y: { type: 'number', description: 'height off the ground in body heights (negative = sinking below it)' }, rot: { type: 'number', description: 'whole-body turn in degrees, + = tipping forward (360 = a somersault)' }, size: { type: 'number' }, alpha: { type: 'number' }, into: { type: 'string', enum: ['water'], description: 'they jump, dive or fall INTO the water on this word (river and ocean scenes): the engine finds open water, arcs them in and makes the splash. Give only on + into, no x or y' }, ease: { type: 'string', enum: ['smooth', 'fast', 'fall', 'bounce'] } };
/** The plan schema for a story (built on demand: the active story library adds its keys to the enums). */
export const storySchema = () => ({
  type: 'object',
  description: 'The narrated script. 7-12 beats, 35-50 seconds of narration in total, about 85-120 spoken words (the finished video must stay under 60 s: longer Shorts are rarely shown in the feed, so tell one story tightly rather than everything about it).',
  properties: {
    title: { type: 'string', description: 'Shown at the top during the first beat: the hook as a short question or title, max 7 words' },
    mood: { type: 'string', enum: Object.keys(MOODS) },
    beats: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          say: { type: 'string', description: 'What the narrator says in this beat: 1-2 short sentences, max ~28 words. Plain spoken English (verse beats: the Devanagari verse with lang "hi").' },
          lang: { type: 'string', enum: ['en', 'hi'] },
          speaker: { type: 'string', description: 'a character key when this beat is that character speaking in their own words (only the quoted line, first person, no "she said"); leave out for narration. Female characters\' lines are spoken in the channel\'s female voice' },
          scene: { type: 'string', enum: Object.keys(SCENES) },
          mood: { type: 'string', enum: Object.keys(MOODS) },
          cast: { type: 'array', description: 'Who is on screen (0-5). Leave out to keep the previous beat\'s cast.', items: { type: 'object', properties: {
            c: { type: 'string', description: 'character key from the CHARACTERS list' }, at: { type: 'string', enum: Object.keys(POS_X) },
            face: { type: 'string', description: 'who or where they face: a character key, "left", "right" or "camera" (default: whoever they address)' },
            pose: { type: 'string', enum: STANCES, description: 'the held pose' }, expr: { type: 'string', enum: EXPRS },
            act: { type: 'array', description: '0-3 timed actions, each landing on a word of this beat\'s narration', items: { type: 'object', properties: { do: { type: 'string', enum: Object.keys(ACTIONS) }, on: { type: 'string', description: 'the word it lands on (copied from "say")' }, to: { type: 'string', description: 'a character key, or a place: left, right, up, down, sea, far, ground' }, obj: { type: 'string', description: 'the object it uses (an item or prop key): what it grabs, throws, gives, eats, lifts or drops' } }, required: ['do'] } },
            holds: { type: 'array', description: 'objects held at the start of the beat besides the character\'s own weapons (max 3)', items: { type: 'object', properties: { o: { type: 'string', description: 'item or prop key' }, hand: { type: 'string', enum: ['right', 'left', 'both'] }, size: { type: 'number' } }, required: ['o'] } },
            size: { type: 'number', description: '1 = normal; 1.5-3 giants and true forms; 0.3-0.6 tiny' }, move: { type: 'string', enum: Object.keys(MOVES) }, speaking: { type: 'boolean', description: 'true when the narration quotes this character (lips move)' },
            path: { type: 'array', description: 'FREE MOVEMENT when no act or move shows it: up to 8 stops, each reached on a word: climbing, circling, being thrown, sinking, tumbling, being dragged, rising out of water...', items: { type: 'object', properties: PATH_PROPS } },
            armed: { type: 'boolean', description: 'true = holds their own signature weapon or object (bow, mace, flute, trident) in this beat. Only when the scene calls for it: a battle, the object is used or named, or it defines the moment. Set it in EVERY beat they hold it in. Default false: hands free, also in a fight (a strike is then bare-handed)' },
            arrow: { type: 'boolean', description: 'only about an arrow lodged in them. An arrow that hit someone stays in their body in all later beats by itself. false = it is gone from this beat on (pulled out, healed, or the beat is set at an earlier time); true = they already have one in this beat (e.g. back from a flashback)' },
          }, required: ['c'] } },
          shot: { type: 'string', enum: Object.keys(SHOTS) },
          focus: { type: 'string', description: 'character key the camera frames' }, with: { type: 'string', description: 'the second character for a two shot' },
          fx: { type: 'array', items: { type: 'string', enum: Object.keys(FXS) } },
          props: { type: 'array', items: { type: 'object', properties: { p: { type: 'string', enum: Object.keys(PROPS) }, at: { type: 'string', enum: Object.keys(POS_X) }, size: { type: 'number' }, on: { type: 'string', description: 'character key holding it up (pose carry)' }, high: { type: 'boolean', description: 'in the sky' }, flip: { type: 'boolean', description: 'mirror it (an animal facing the other way)' }, move: { type: 'string', enum: ['left', 'right'], description: 'it travels across the shot that way through the beat (a horse, a chariot, a bird, a boat)' }, speed: { type: 'string', enum: ['walk', 'run'] }, path: { type: 'array', description: 'free movement of the prop, like a cast path', items: { type: 'object', properties: PATH_PROPS } }, wraps: { type: 'string', description: 'serpent only: the character its coils are wound around' }, riders: { type: 'array', items: { type: 'string' }, description: 'who stands ON it: a serpent (on its bowed hoods), a lotus, a boulder, a mountain top: [character]. A chariot: who stands in it, the warrior first, then his charioteer if the story has one (e.g. ["arjun", "krishna"]); they are drawn standing inside it' } }, required: ['p'] } },
          text: { type: 'object', description: 'At most one short card, only when it adds something: rank {n,label}, cite {text: "Valmiki Ramayana · Sundara Kanda"}, verse {dev, roman}, define {term, meaning}, quote {text}, name {text}, number {value,label}, question {text, sub}', properties: { kind: { type: 'string', enum: ['rank', 'cite', 'verse', 'define', 'quote', 'name', 'number', 'question'] }, n: { type: 'number' }, label: { type: 'string' }, text: { type: 'string' }, dev: { type: 'string' }, roman: { type: 'string' }, term: { type: 'string' }, meaning: { type: 'string' }, value: { type: 'string' }, sub: { type: 'string' } }, required: ['kind'] },
          event: { type: 'object', properties: { kind: { type: 'string', enum: Object.keys(EVENTS) }, from: { type: 'string' }, to: { type: 'string' }, result: { type: 'string', enum: ['blocked', 'missed'], description: 'arrow or chakra only: it is stopped, or flies past. Leave out when it hits' } }, required: ['kind'] },
          water: { type: 'string', enum: ['left', 'right', 'back', 'in'], description: 'in = the scene is IN the water (no bank): people wade in it, a serpent rises out of it. Otherwise, for shore scenes: which side of the screen the water is on (the land on the other side); back = the sea stretches ahead to the horizon (looking out to sea, a flyover along a bridge). Keep the side the same through the ground shots of a scene' },
          crowd: { type: 'object', description: 'a crowd far behind the cast (armies, sages, devotees): {left, right} for two sides of a battle (left = the side the heroes stand on), or {all}; march makes it move (left, right, away, toward; up = they rise into the sky one by one: souls freed, gods ascending); path (an x position) lines it up in a column along a road or bridge running into the distance; "none" removes it', properties: { left: { type: 'string', enum: Object.keys(CROWDS) }, right: { type: 'string', enum: Object.keys(CROWDS) }, all: { type: 'string', enum: Object.keys(CROWDS) }, march: { type: 'string', enum: ['left', 'right', 'away', 'toward', 'up'] }, path: { type: 'number' } } },
        },
        required: ['say'],
      },
    },
  },
  required: ['title', 'beats'],
});

/** The words the ideator may use in a script (scenes, moods, poses, shots...), one line each. */
export function storyVocabulary() {
  const list = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `${k} (${v})`).join('; ');
  return `STORY VOCABULARY (custom.story; the engine draws only these):
- scene: ${list(SCENES)}
- mood (colour of the scene): ${list(MOODS)}
- pose (held): ${STANCES.join(', ')} (bow_draw aims a bow, carry lifts a prop held "on" the character, meditate sits cross-legged on the ground, kneel kneels with folded hands, fly flies horizontally, mourn hides the face, lie lies on the ground, dance dances with stamping feet and raised arms)
- act (timed, lands on a word): ${list(ACTIONS)}
- face: a character key, left, right or camera (characters turn to whoever they talk to by default)
- OBJECTS: any item or prop can be held (cast "holds": [{o, hand: right|left|both, size}]) and used by acts with "obj": grab (from the ground, the sky, a prop in the scene, or someone), throw (to a character or a place: left, right, up, down, sea, far, ground), give (to a character, who then holds it), eat (into the mouth), lift (over the head, both hands), drop. A character can hold several things (one per hand, or one big thing in both hands). If the narration says someone carries, throws, gives or eats something, SHOW it with holds and acts.
- expr: ${EXPRS.join(', ')}
- at (position): ${Object.keys(POS_X).join(', ')}
- shot: ${list(SHOTS as Record<string, string>)}
- move: ${list(MOVES)}
- fx: ${list(FXS)}
- event (with from/to keys): ${list(EVENTS)}
- props: ${list(PROPS)}
- crowd: ${list(CROWDS)}
- text card kinds: rank {n, label}; cite {text}; verse {dev, roman}; define {term, meaning}; quote {text}; name {text}; number {value, label}; question {text, sub}
A beat may leave out scene, mood and cast to keep the previous ones (characters keep their places; a new cast list replaces it).
STAGING (owner, Dec 14 2026: the videos must be CLEAN and easy to follow; the engine enforces most of this, plan it right anyway):
- Everyone stands on the ground in the order of their "at" (left to right), a body's width apart. The engine puts the people who MATTER in the scene (they speak, are spoken to, act, or are the focus) in the front row; in a bigger group (4 or more) the others stand in a second row behind, in the gaps, slightly softer. Never put someone who matters behind someone else. Visions (a small floating god, size under 0.8 with move float) float behind.
- ONLY WHAT REALLY HAPPENED: every position, vehicle, object and action on screen must match the source text. Before planning a beat, ask "where was each person really, and what were they holding?": Krishna drives Arjun's chariot in the war, so he is IN it (props riders ["arjun","krishna"]), never standing on the ground beside it; a character who was not there is not in the shot; nobody does something the story does not say. When unsure, show less.
- SIGNATURE OBJECTS (bows, maces, flutes, tridents) are held only in scenes that call for them: a battle, the moment the object is used or named, or an image the object defines (Krishna playing the flute). Set cast "armed": true there, in every beat they hold it (also on a battlefield): the engine arms nobody by itself, except whoever draws or shoots a bow, raises or throws a weapon, or sends an arrow, discus or lightning in that beat. Everywhere else hands are free (a court, a conversation, a prayer, a journey), and a strike without "armed" is a bare-handed blow. Keep it the same through a scene: nobody's weapon appears and vanishes mid-scene.
- A strike lands: the attacker steps in, hits whoever the act's "to" names, and steps back. Always give "to".
- An arrow that hits stays lodged in the body for the rest of the video. Set cast "arrow": false in the first beat where it is gone (healed, pulled out, or the story is at an earlier time). It goes away by itself only in two cases: the opening picture's arrow, when the story moves to another place or the same person is hit again later; and a shot that is told a second time (the same archer and target again later), when the story moves to another place in between.
- Positions mean something, and the engine keeps the left and right you plan ("at" and path x), so check them against the beats before. Each character keeps ITS side of the screen for the whole video: heroes and their allies on one side (usually left), the opponent and his side on the other. Allies stand TOGETHER: if A and B fight C, B stands beside A, never between A and C; in a group conversation the listeners stand together facing the speaker. Use "face" (and act "to") to say who faces off with or talks to whom: the engine groups the sides from it and keeps them for the whole scene. Two people talking face each other from opposite sides. Nobody walks in from the enemy's side: a character enters from the side it stands on.
- FREE MOVEMENT: cast and props can have a "path" [{on, x, y, rot, size, alpha, ease}], each stop reached on a word. Use it for every event the acts and moves don't cover. x: 0 is the middle, 1 near the edge, 2 out of the picture; y: 0 the ground, 1 one body height up, negative below ground or water; rot 360 = a full somersault. A first stop without "on" is where it starts. Rising out of the ground or a fire: start at y -1 and end at y 0.2 or so (only what is above the ground or the altar shows; the engine puts a yagna altar right under them and moves the others back; at most 1.5 times the others' size).
- The opening beat shows the most striking image of the story (an arrow already flying, a god towering, a palace burning) in a clean shot, then the story goes back to tell how it came to this.
- Act only when the narration gives a reason: a point on "you", a fist on "never", a gasp on "dead", a bow on "bowed". At most 3 acts per character per beat (each one tied to a word). No acting just to fill time: a character who isn't doing anything in the narration simply stands, breathes and looks at whoever is talking.
- Cut between a few clean shots: establish a new place, then wide, two, medium, close. Close and medium shots show one person.
- The SETTING MUST MAKE SENSE in every frame: people stand on the ground of the scene; a warrior "in his chariot" is a chariot prop at his "at" with riders [warrior, charioteer] (both drawn standing inside it, the front rail covering their legs); props stand behind people, never in front of their faces; a held object is a sensible size for the person holding it (a chariot wheel is held at the waist, not over the face); nothing floats unless the story says so. Battles and gatherings get a crowd far behind the cast (vanaras, soldiers, rakshasas, sages, devotees).
- Grand moments look grand: light_column, cosmic, a god at size 2-3, a flight across the sky.`;
}
