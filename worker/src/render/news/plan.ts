/**
 * A Moo News episode as data: who is in it, and shot by shot what is said, seen and heard. The planner (news/store.ts)
 * writes one, `check()` cleans it, `timeline()` turns every "on this word" into seconds, and stage.js draws it.
 */
export type At = string | number; // a word of the shot's line ("away"), "end" (when the line ends), or seconds from the shot's start
export interface Actor { id: string; kind: string; [look: string]: unknown }
export interface Prop { id: string; kind?: string; text?: string; color?: string; parts?: Part[]; [k: string]: unknown }
export interface Part { shape: string; size: number[]; at: number[]; rot?: number[]; color: string; color2?: string; text?: string; glow?: boolean }
export interface Placed { id: string; at: [number, number]; y?: number; turn?: number; scale?: number; puff?: number; pose?: string; face?: string; look?: number; hidden?: boolean; roll?: number; on?: string }
export interface Act { who: string; do: string; at?: At; dur?: number; to?: any; end?: number; on?: string; style?: string; stay?: boolean; why?: string; keys?: Record<string, unknown>[] }
/** During a shot, on a word, the camera punches in on something (at most 2 per shot). */
export interface Zoom { at?: At; on: string[]; size?: string; from?: string }
export interface Cam { size?: string; on?: string | string[] | number[]; from?: string; move?: string; follow?: boolean; zoom?: Zoom[] }
export interface Fx { kind: string; at?: At; on?: string; pos?: number[]; size?: number }
export interface Sound { s: string; at?: At; v?: number }
export interface Shot {
  part: 'story' | 'reveal' | 'explain' | 'ending'; gag?: string; say?: string; /** How the narrator says this line (an acting note for the voice). */ tone?: string; speed?: number; wait?: number; hold?: number; dur?: number; cut?: boolean; card?: string;
  set?: string; mood?: string; cam?: Cam; cast?: Placed[]; props?: Placed[]; acts?: Act[]; fx?: Fx[]; sounds?: Sound[]; music?: string; shows?: { word: string; id: string }[]; links?: { from: string; to: string }[]; witness?: { show?: boolean; leaves?: At | null };
}
/** What a viewer has to know for the story to make sense, and the line that tells them (owner, Dec 25 2026: "give context, like the invisible ink"). */
export interface Why { question: string; answer: string; line: string }
/** A middle joke as it is meant: what we expect, what happens instead. */
export interface Joke { kind: string; setup: string; turn: string; why_funny: string; see?: string }
export interface NewsPlan { headline: string; fact: string; source: string; when?: string; url?: string; facts?: string[]; why?: Why; jokes?: Joke[]; say_as?: { word: string; like: string }[]; cast: Actor[]; props?: Prop[]; shots: Shot[] }

export const VOCAB = {
  kinds: ['person', 'cow', 'calf', 'cat', 'dog', 'pig', 'goat', 'horse', 'raccoon', 'bear'],
  sets: ['field', 'cave', 'street', 'town_square', 'store', 'shop', 'classroom', 'police_room', 'living_room', 'bathroom', 'office', 'stage', 'airport', 'zoo'],
  moods: ['day', 'sunset', 'night', 'eerie', 'alarm', 'cozy', 'dim'],
  faces: ['deadpan', 'happy', 'worry', 'scared', 'awe', 'smirk', 'angry', 'sad', 'calm', 'relief', 'side_l', 'side_r', 'look_up', 'strain', 'asleep', 'shout', 'laugh', 'cry', 'shock', 'suspicious', 'confused', 'nervous', 'disgusted', 'proud', 'bored', 'embarrassed', 'wink', 'dizzy', 'love'],
  poses: ['stand', 'sit', 'lie', 'kneel', 'arms_up', 'panic', 'point_l', 'point_r', 'point', 'hold', 'mic', 'think', 'crossed', 'pull', 'push', 'thumbs_up', 'hips', 'shrug', 'facepalm', 'hands_on_head', 'cover_mouth', 'cover_eyes', 'crouch', 'lean_back', 'slump', 'salute', 'flex', 'pray', 'reach', 'surrender', 'lounge', 'sneak', 'type', 'drive'],
  hats: ['helmet', 'police', 'hardhat', 'cap', 'headband', 'chef', 'santa', 'crown'], wear: ['suit', 'vest', 'apron', 'badge'], hair: ['spiky', 'flat', 'long', 'bun', 'bald'],
  facial: ['mustache', 'pencil', 'handlebar', 'walrus', 'goatee', 'sideburns', 'beard', 'long_beard'],
  items: ['mic', 'clipboard', 'phone', 'flashlight', 'coffee', 'medal', 'meter', 'rope', 'box', 'screw', 'donut', 'trophy', 'paper', 'lemon'],
  props: ['desk', 'table', 'chair', 'bed', 'sofa', 'shelf', 'lamp', 'hanging_lamp', 'car', 'police_car', 'fire_truck', 'ladder', 'rope_coil', 'box', 'crate', 'cone', 'rock', 'bush', 'tree', 'plant', 'christmas_tree', 'sign', 'arrow_sign', 'lights_text', 'screen', 'timer', 'hole', 'bundle', 'mattress', 'medal_stand', 'bowl', 'bucket', 'house', 'reindeer', 'trophy', 'rug', 'stairs', 'fence', 'anvil', 'bomb', 'dynamite', 'trampoline', 'ceiling_hole', 'toilet', 'cage', 'counter', 'cart'],
  acts: ['go', 'slide', 'fly', 'turn', 'grow', 'puff', 'look', 'shake', 'jump', 'bounce', 'spin', 'fall', 'tip', 'launch', 'drop', 'sink', 'show', 'hide', 'face', 'pose', 'nod', 'no', 'emote', 'grab', 'toss', 'move', 'coyote', 'zip', 'flatten', 'boing', 'wild_take', 'steam', 'stars', 'soot'],
  toons: ['coyote', 'zip', 'flatten', 'boing', 'wild_take', 'steam', 'stars', 'soot'],
  gestures: ['clap', 'laugh', 'cry', 'shrug', 'facepalm', 'bow', 'salute', 'cheer', 'dance', 'stretch', 'yawn', 'look_around', 'double_take', 'gasp', 'shiver', 'stomp', 'punch', 'kick', 'throw', 'dig', 'climb', 'beckon', 'scratch_head', 'sneeze', 'trip', 'dizzy', 'pant', 'whisper', 'brush_off', 'hammer', 'wave', 'faint', 'rub_face'],
  gaits: ['walk', 'run', 'sneak', 'stomp', 'strut', 'sad', 'back'], marks: ['!', '?', '!?', '...', 'anger', 'zzz', 'heart', 'idea', 'music', 'sweat', 'star'],
  sizes: ['wide', 'medium', 'close', 'extreme'], from: ['front', 'left', 'right', 'low', 'high', 'top', 'behind'], moves: ['still', 'push', 'pull', 'slide', 'snap', 'zoom', 'shake'],
  fx: ['boom', 'gas', 'smoke', 'dust', 'confetti', 'papers'],
  sounds: ['whoosh', 'pop', 'boom', 'thud', 'bell', 'ding', 'moo', 'meow', 'oink', 'bark', 'screech', 'gurgle', 'fart', 'toot', 'snip', 'crickets', 'wind', 'siren', 'click', 'scratch', 'steps', 'riser', 'buzzer', 'drip', 'alarm', 'cheer', 'heartbeat', 'whistle_down', 'whistle_up', 'boing', 'zip', 'splat', 'bonk', 'clang', 'tiptoe', 'kettle', 'twang'],
  music: ['beat', 'eerie', 'tense', 'soft', 'none'],
};
/** The kinds of middle jokes this channel has (see families.ts for what each one is). */
export const GAGS = ['quiet_exit', 'cut_off', 'sus_then_normal', 'narrator_corrected', 'smash_cut', 'the_witness', 'dead_silence', 'background_guy', 'called_it', 'time_card', 'build_up', 'cartoon', 'own_idea'];
/** Things a body can only do TO something: that something has to be in the shot, within reach (or on a rope, for pull). */
export const NEEDS_THING = ['pull', 'push', 'type', 'drive', 'dig', 'climb', 'hammer', 'punch', 'kick'];
/** Shots with cartoon physics in one episode, at most. More than that and it stops being a surprise (owner, Dec 25 2026). */
export const MAX_TOON_SHOTS = 2;
/** Punch-ins per shot. In a two-second shot a second one (in and straight back out) only makes the eye search again (Dec 26 2026: "hard to follow"). */
export const MAX_ZOOMS = 1;
/** Shots in one episode, at most. Every cut makes a phone viewer find the people again; past this the story turns into flashes (Dec 26 2026). */
export const MAX_SHOTS = 13;
/** Length (owner, Dec 29 2026: "take out some of the jokes, it's just a lot", about 39 seconds and five comic ideas; Jan 1 2027: the gas corner episode is "perfect", and it has 120 words in 13 shots, so the limit is what that one needs: the number of comic ideas was the problem, not the length). Words before a plan is too long, words after the newspaper's own line, and seconds. */
export const LENGTH = { words: 120, tail: 28, seconds: 45 };
/** Pace (owner, Dec 25 2026: "limit the humor gaps"). A joke pause is a hold of 0.5 s or more, or a shot where nobody speaks. */
export const PACE = { pauses: 2, hold: 0.9, lastHold: 1.3, wait: 0.4, silentShot: 2.8, quiet: 5.5, reveal: 13 };
/** Is a joke of this kind really built, or is it only a label on a shot? `run` = the shots tagged with it. Returns what is missing. */
const BUILT: Record<string, (run: Shot[], next?: Shot) => string | null> = {
  cut_off: (r) => (r.some((s) => s.cut) ? null : 'a line with cut: true, and the thing going wrong right after it'),
  smash_cut: (r) => (r.length >= 2 ? null : 'the calm line, then a shot of the chaos, then calm again'),
  sus_then_normal: (r) => (r.length >= 2 && new Set(r.map((s) => s.mood)).size > 1 ? null : 'at least one dark, tense shot and then a bright one (another mood) with the harmless truth'),
  narrator_corrected: (r) => (r.some((s) => s.acts?.some((a) => a.do === 'no')) ? null : 'the person it is about shaking their head at us ("no") while or after the narrator praises them'),
  the_witness: (r) => (r.length >= 2 ? null : 'the serious question, and then the answer in a shot of its own'),
  dead_silence: (r, n) => (r.length + (n ? 1 : 0) >= 3 ? null : 'the wait for something big, the nothing, and the thing that happens once nobody is looking'),
  build_up: (r) => (r.length >= 3 ? null : 'at least three steps, each bigger than the last'), quiet_exit: (r) => (r.length >= 2 ? null : 'at least two shots in which it gets worse and everybody moves further away'),
  cartoon: (r) => (r.some((s) => s.acts?.some((a) => VOCAB.toons.includes(a.do))) ? null : 'a cartoon physics move (coyote, flatten, zip, wild_take, steam, stars, soot) caused by what just happened'),
  time_card: (r) => (r.some((s) => s.card) ? null : 'a black card'),
};
/** Middle jokes that need the whole room in the picture (the thing behind them, everybody moving away): their shots may show more than 3 things. */
const WIDE_GAGS = ['background_guy', 'quiet_exit'];
/** Middle jokes that live from a silence: one of them per episode is plenty. */
const SLOW_GAGS = ['quiet_exit', 'the_witness', 'dead_silence'];
/** Every news reveal starts with these words (owner, Dec 25 2026). */
export const REVEAL_LINE = 'This is a true story.';
export const MOO = 'moo';
/** Seconds a cut-off word stays on screen after the voice is gone. */
export const CUT_WORD_STAYS = 1;

const DUR: Record<string, number> = { slide: 0.5, fly: 0.8, turn: 0.35, grow: 0.5, puff: 0.6, look: 0.35, shake: 0.8, jump: 0.55, bounce: 1.2, spin: 0.7, fall: 0.5, tip: 0.45, launch: 9, drop: 0.55, sink: 1.2, nod: 0.9, no: 1.1, emote: 1.2, toss: 0.7, grab: 0.45, wave: 1.4, clap: 1.4, laugh: 1.6, cry: 1.8, shrug: 1.1, facepalm: 1.5, bow: 1.3, salute: 1, cheer: 1.5, dance: 2, stretch: 1.5, yawn: 1.5, look_around: 1.6, double_take: 1.1, gasp: 1, shiver: 1.4, stomp: 1.4, punch: 0.6, kick: 0.7, throw: 0.7, dig: 1.8, climb: 1.8, beckon: 1.2, scratch_head: 1.3, sneeze: 1.1, trip: 0.9, dizzy: 1.8, pant: 1.6, whisper: 1.3, brush_off: 0.9, hammer: 1.5, faint: 1, rub_face: 2, coyote: 1.6, zip: 0.75, flatten: 1.5, boing: 1.2, wild_take: 1.3, steam: 1.6, stars: 2, soot: 0 };
/** Cartoon physics comes with its own sounds: [sound, seconds after the act starts (from its end when negative), loudness]. */
const TOON_SOUND: Record<string, [string, number, number][]> = { coyote: [['whistle_down', -0.45, 1], ['thud', 0.5, 0.9]], zip: [['zip', 0, 1]], flatten: [['splat', 0, 1], ['boing', -0.1, 1]], boing: [['boing', 0, 1]], wild_take: [['twang', 0.06, 1]], steam: [['kettle', 0.1, 1]] };
/** An invented move: up to 14 key frames of joint angles, kept inside what a body can do. */
const JOINTS: Record<string, [string, number[], number[]]> = { armL: ['aL', [-60, -30, 0, -90], [180, 170, 140, 90]], armR: ['aR', [-60, -30, 0, -90], [180, 170, 140, 90]], legL: ['lL', [-70, -20, 0], [120, 60, 130]], legR: ['lR', [-70, -20, 0], [120, 60, 130]], waist: ['up', [-45, -70, -45], [90, 70, 45]], head: ['hd', [-50, -80, -40], [50, 80, 40]] };
const moveKeys = (l: unknown) => { let last = 0; return (Array.isArray(l) ? l : []).slice(0, 14).map((k: any, i: number) => { const o: Record<string, unknown> = { t: (last = Math.max(last + (i ? 0.05 : 0), num(k?.t, 0, 6, i * 0.3))) }; for (const [n, [to, lo, hi]] of Object.entries(JOINTS)) if (Array.isArray(k?.[n])) o[to] = lo.map((m, q) => num(k[n][q], m, hi[q], 0)); if (k?.lift !== undefined) o.y = num(k.lift, -0.6, 3, 0); if (Array.isArray(k?.body)) o.ro = [num(k.body[0], -2, 2, 0), 0, num(k.body[1], -2, 2, 0), num(k.body[2], -180, 180, 0), num(k.body[3], -720, 720, 0), num(k.body[4], -180, 180, 0)]; if (VOCAB.faces.includes(k?.face)) o.face = k.face; return o; }); };
const num = (v: unknown, lo: number, hi: number, d: number) => { const x = Number(v); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };
const one = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);
const hex = (v: unknown) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : undefined);
const text = (v: unknown, n: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
export const spoken = (say?: string) => String(say ?? '').replace(/\*/g, '').replace(/[—–]/g, '-').trim();

const nounsOf = (kind = '') => kind.split('_').filter((w) => !['hanging', 'arrow', 'fire', 'police', 'text', 'ceiling', 'stand', 'coil'].includes(w));
const NOUNS = new Set([...VOCAB.kinds.filter((k) => k !== 'person'), ...VOCAB.props.flatMap(nounsOf), ...VOCAB.items].filter((w) => !['box', 'screw', 'meter', 'bundle'].includes(w)));
const singular = (w: string) => { const x = w.toLowerCase().replace(/'s$/, '').replace(/[^a-z]/g, ''); return NOUNS.has(x) ? x : NOUNS.has(x.replace(/s$/, '')) ? x.replace(/s$/, '') : NOUNS.has(x.replace(/es$/, '')) ? x.replace(/es$/, '') : x; };
/** Does the picture match the words, does every move have something to act on, and is each cartoon moment earned? */
function sense(cast: Actor[], props: Prop[], shots: Shot[]): string[] {
  const out: string[] = [], all = new Map<string, any>([...cast, ...props].map((x) => [x.id, x])); let here: Placed[] = [], things: Placed[] = [], toons = 0, takes = 0;
  shots.forEach((s, i) => {
    const n = i + 1, prev = shots[i - 1]; if (s.props) things = s.props; else if (s.cast) things = []; if (s.cast) here = s.cast; const inShot = [...here, ...things], ids = new Set(inShot.map((x) => x.id)), acts = s.acts ?? [];
    if (s.card || s.part === 'reveal') return;
    // 1. what the narrator names is on screen
    if (s.say) {
      if (!s.shows?.length) out.push(`shot ${n}: fill in "shows": which id in this shot is each person, animal, thing or event the line names`);
      for (const x of s.shows ?? []) if (!ids.has(x.id)) out.push(`shot ${n}: the line says "${x.word}", but "${x.id}" is not in this shot. Show it, or change the line`);
      const seen = new Set(inShot.flatMap((x) => { const a = all.get(x.id) ?? {}; return [...nounsOf(a.kind), ...nounsOf(a.hold), ...String(a.id).toLowerCase().split(/[^a-z]+/), ...String(a.text ?? '').toLowerCase().split(/[^a-z]+/)]; })), named = new Set((s.shows ?? []).filter((x) => ids.has(x.id)).flatMap((x) => x.word.split(/\s+/).map(singular)));
      for (const w of new Set(spoken(s.say).split(/[\s-]+/).map(singular))) if (NOUNS.has(w) && !seen.has(w) && !named.has(w)) out.push(`shot ${n}: the line says "${w}", but there is none in the picture. Show it, or change the line`);
    }
    // 2. nobody mimes: pulling, pushing, typing... needs the thing itself
    const doing = [...here.filter((c) => NEEDS_THING.includes(c.pose ?? '')).map((c) => ({ who: c.id, what: c.pose!, on: c.on })), ...acts.flatMap((a) => { const what = a.do === 'pose' ? String(a.to) : a.do; return NEEDS_THING.includes(what) ? [{ who: a.who, what, on: a.on ?? here.find((c) => c.id === a.who)?.on }] : []; })];
    for (const d of doing) { const me = here.find((c) => c.id === d.who), it = inShot.find((c) => c.id === d.on); if (!me || all.get(d.who)?.kind !== 'person') continue; const gone = acts.filter((a) => a.who === d.who && ['go', 'slide', 'zip'].includes(a.do) && Array.isArray(a.to)).map((a) => a.to as number[]); if (!it) { out.push(`shot ${n}: ${d.who} does "${d.what}" on thin air. Give it "on": the id of what they ${d.what}, and put that in the shot next to them`); continue; } const far = Math.min(...[me.at, ...gone].map((p) => Math.hypot(p[0] - it.at[0], p[1] - it.at[1]))); if (far > (d.what === 'pull' ? 6 : 3.4)) out.push(`shot ${n}: ${d.who} does "${d.what}" on "${it.id}", which is ${far.toFixed(1)} away; move them next to it`); }
    for (const c of here) { const pose = [c.pose, ...acts.filter((a) => a.who === c.id && a.do === 'pose').map((a) => a.to)], has = all.get(c.id)?.hold; if ((pose.includes('hold') && !has && !acts.some((a) => a.who === c.id && a.do === 'grab') && !ids.has(c.on ?? '')) || (pose.includes('mic') && has !== 'mic')) out.push(`shot ${n}: ${c.id} holds nothing; give them the thing ("hold" in the cast, or grab a prop) or another pose`); }
    // 3. cartoon physics only where something causes it, and rarely
    const wild = acts.filter((a) => VOCAB.toons.includes(a.do) && cast.some((c) => c.id === a.who)); if (!wild.length) return; toons++; takes += wild.filter((a) => a.do === 'wild_take').length;
    const HITS = ['drop', 'fall', 'tip', 'coyote', 'trip', 'launch'], near = (p?: Placed, q?: Placed) => !!p && !!q && Math.hypot(p.at[0] - q.at[0], p.at[1] - q.at[1]) < 2.4;
    /** Did they fall or land themselves, or did something fall on or hit them, in this shot or the one before? */
    const struck = (id: string) => [...(prev?.acts ?? []), ...acts].some((a) => (a.who === id && HITS.includes(a.do)) || (a.on === id && ['toss', 'punch', 'kick', 'push'].includes(a.do))) || acts.some((a) => a.who !== id && ['drop', 'fall', 'tip', 'toss'].includes(a.do) && near(inShot.find((x) => x.id === (a.do === 'toss' ? a.on : a.who)), here.find((x) => x.id === id)));
    const bang = [...(prev?.fx ?? []), ...(s.fx ?? [])].some((f) => f.kind === 'boom');
    for (const a of wild) {
      const me = here.find((c) => c.id === a.who); if (!text(a.why, 160)) out.push(`shot ${n}: "${a.do}" needs "why": the event on screen that causes it. If nothing does, use a normal reaction`);
      if (a.do === 'coyote' && !(me && things.some((p) => /hole/.test(String(all.get(p.id)?.kind)) && Math.hypot(p.at[0] - me.at[0], p.at[1] - me.at[1]) < 2.2)) && !ids.has(a.on ?? '')) out.push(`shot ${n}: "coyote" is for ground that is suddenly gone: put a hole under ${a.who} (or "on": the edge they ran off)`);
      if (a.do === 'soot' && !bang) out.push(`shot ${n}: "soot" only comes from an explosion (fx boom in this shot or the one before)`);
      if (a.do === 'flatten' && !struck(a.who) && !ids.has(a.on ?? '')) out.push(`shot ${n}: "flatten" needs a fall or something heavy landing on ${a.who} first`);
      if (a.do === 'stars' && !struck(a.who) && !bang) out.push(`shot ${n}: "stars" only follow a knock or a fall`);
    }
  });
  if (toons > MAX_TOON_SHOTS) out.push(`${toons} shots use cartoon physics; keep it to the ${MAX_TOON_SHOTS} where the story itself does something physical, and play the others straight`); if (takes > 1) out.push('one "wild_take" per episode is enough');
  const marks = shots.reduce((m, s) => m + (s.acts ?? []).filter((a) => a.do === 'emote').length, 0); if (marks > 4) out.push(`${marks} marks above heads; keep the 4 that help`);
  return out;
}

/** Makes a plan safe to draw whatever the model wrote, and lists what is wrong with it as an episode. */
export function check(raw: any): { plan: NewsPlan; problems: string[] } {
  const problems: string[] = [], ids = new Set<string>([MOO]);
  const cast: Actor[] = [{ id: MOO, kind: 'cow', tie: true }];
  for (const c of (Array.isArray(raw?.cast) ? raw.cast : []).slice(0, 12)) {
    const id = text(c?.id, 24); if (!id || ids.has(id)) continue; ids.add(id);
    cast.push({ id, kind: one(c.kind, VOCAB.kinds, 'person'), ...Object.fromEntries(['shirt', 'pants', 'skin', 'hair', 'color', 'color2'].map((k) => [k, hex(c[k])]).filter(([, v]) => v)), style: VOCAB.hair.includes(c.style) ? c.style : undefined, hat: VOCAB.hats.includes(c.hat) ? c.hat : undefined, wear: VOCAB.wear.includes(c.wear) ? c.wear : undefined, hold: VOCAB.items.includes(c.hold) ? c.hold : undefined, glasses: !!c.glasses, facial: VOCAB.facial.includes(c.facial) ? c.facial : c.beard ? 'beard' : undefined, facial_color: hex(c.facial_color), text: c.text ? text(c.text, 14) : undefined });
  }
  const props: Prop[] = [];
  for (const p of (Array.isArray(raw?.props) ? raw.props : []).slice(0, 24)) {
    const id = text(p?.id, 24); if (!id || ids.has(id)) continue; ids.add(id);
    const parts = (Array.isArray(p.parts) ? p.parts : []).slice(0, 40).map((q: any) => ({ shape: one(q?.shape, ['box', 'cyl', 'ball', 'cone', 'text'], 'box'), size: [0, 1, 2].map((i) => num(q?.size?.[i], 0.03, 14, num(q?.size?.[0], 0.03, 14, 1))), at: [0, 1, 2].map((i) => num(q?.at?.[i], -14, 14, 0)), rot: Array.isArray(q?.rot) ? [0, 1, 2].map((i) => num(q.rot[i], -360, 360, 0)) : undefined, color: hex(q?.color) ?? '#c9925a', color2: hex(q?.color2), text: q?.text ? text(q.text, 40) : undefined, glow: !!q?.glow }));
    if (!parts.length && !VOCAB.props.includes(p.kind)) problems.push(`prop "${id}": unknown kind "${p.kind}" and no parts`);
    props.push({ id, kind: one(p.kind, VOCAB.props, 'box'), text: p.text ? text(p.text, 40) : undefined, color: hex(p.color), color2: hex(p.color2), dir: p.dir === 'left' ? 'left' : undefined, floats: p.floats ? text(p.floats, 80) : undefined, parts: parts.length ? parts : undefined });
  }
  const isCast = new Set(cast.map((c) => c.id)), isProp = new Set(props.map((p) => p.id));
  const place = (l: any, ok: Set<string>, n: number): Placed[] | undefined => (Array.isArray(l) ? l.filter((x) => ok.has(x?.id) || (problems.push(`shot ${n}: "${x?.id}" is not in the ${ok === isCast ? 'cast' : 'props'} list`), false)).slice(0, 14).map((x) => ({
    id: x.id, at: [num(x.at?.[0], -9, 9, 0), num(x.at?.[1], -12, 6, 0)] as [number, number], y: num(x.y, -4, 12, 0), turn: num(x.turn, -360, 360, 0), scale: num(x.scale, 0.2, 4, 1), puff: num(x.puff, 1, 2.4, 1), pose: one(x.pose, VOCAB.poses, 'stand'), face: one(x.face, VOCAB.faces, 'deadpan'), look: num(x.look, -100, 100, 0), hidden: !!x.hidden, roll: num(x.roll, -180, 180, 0), on: ids.has(x.on) ? x.on : undefined })) : undefined);
  const shots: Shot[] = []; let set = 'field', mood = 'day', music = 'beat';
  (Array.isArray(raw?.shots) ? raw.shots : []).slice(0, 26).forEach((s: any, i: number) => {
    const n = i + 1; set = one(s?.set, VOCAB.sets, set as any); mood = one(s?.mood, VOCAB.moods, mood as any); music = one(s?.music, VOCAB.music, music as any);
    const on = Array.isArray(s?.cam?.on) && typeof s.cam.on[0] === 'number' ? s.cam.on.slice(0, 3).map((x: unknown) => num(x, -12, 12, 0)) : (Array.isArray(s?.cam?.on) ? s.cam.on : [s?.cam?.on]).filter((x: any) => ids.has(x));
    const say = text(s?.say, 220), tone = text(s?.tone, 110).replace(/[.\s]+$/, '');
    shots.push({
      part: one(s?.part, ['story', 'reveal', 'explain', 'ending'], 'story'), gag: GAGS.includes(s?.gag) ? s.gag : undefined, say: say || undefined, tone: say && tone ? tone : undefined, speed: num(s?.speed, 0.9, 1.2, 1.08), wait: num(s?.wait, 0, PACE.wait, 0), hold: s?.cut ? 0 : num(s?.hold, 0, PACE.lastHold, 0.22), dur: num(s?.dur, 0.3, PACE.silentShot, 1.4), cut: !!s?.cut && !!say, card: s?.card ? text(s.card, 60) : undefined, set, mood, music,
      cam: { size: one(s?.cam?.size, VOCAB.sizes, 'medium'), on, from: one(s?.cam?.from, VOCAB.from, 'front'), move: one(s?.cam?.move, VOCAB.moves, 'push'), follow: !!s?.cam?.follow, zoom: (Array.isArray(s?.cam?.zoom) ? s.cam.zoom : []).map((z: any) => ({ at: z?.at, on: (Array.isArray(z?.on) ? z.on : [z?.on]).filter((x: any) => ids.has(x)), size: one(z?.size, VOCAB.sizes, 'close'), from: VOCAB.from.includes(z?.from) ? z.from : undefined })).filter((z: Zoom) => z.on.length).slice(0, MAX_ZOOMS) },
      cast: place(s?.cast, isCast, n), props: place(s?.props, isProp, n),
      acts: (Array.isArray(s?.acts) ? s.acts : []).filter((a: any) => ids.has(a?.who) && (VOCAB.acts.includes(a?.do) || VOCAB.gestures.includes(a?.do))).slice(0, 48), fx: (Array.isArray(s?.fx) ? s.fx : []).filter((f: any) => VOCAB.fx.includes(f?.kind)).slice(0, 5), sounds: (Array.isArray(s?.sounds) ? s.sounds : []).filter((x: any) => VOCAB.sounds.includes(x?.s)).slice(0, 14),
      shows: (Array.isArray(s?.shows) ? s.shows : []).map((x: any) => ({ word: text(x?.word, 40), id: text(x?.id, 24) })).filter((x: { word: string; id: string }) => x.word && x.id).slice(0, 10), links: (Array.isArray(s?.links) ? s.links : []).filter((x: any) => ids.has(x?.from) && ids.has(x?.to) && x.from !== x.to).map((x: any) => ({ from: x.from, to: x.to })).slice(0, 4),
      witness: { show: s?.witness?.show !== false, leaves: s?.witness?.leaves ?? null },
    });
  });
  // ---- the shape every episode has: story with one big middle joke, one true-story reveal, a short funny ending with the cow
  const rev = shots.findIndex((s) => s.part === 'reveal');
  if (rev < 0) problems.push('there is no reveal shot'); else {
    shots.forEach((s, i) => { if (i < rev) s.part = 'story'; else if (i > rev) s.part = s.part === 'explain' && i <= rev + 2 && ['reveal', 'explain'].includes(shots[i - 1].part) ? 'explain' : 'ending'; });
    const r = shots[rev]; let rest = spoken(r.say).replace(/^(and |but )?this is (a |actually a )?(true|real)( story)?[.,!]?\s*/i, ''); rest = rest ? rest[0].toUpperCase() + rest.slice(1) : ''; r.say = `This is a *true* *story.* ${rest}`.trim(); r.cut = false; if (!rest) problems.push('the reveal says nothing after "This is a true story."'); const rw = rest.split(/\s+/).filter(Boolean).length; if (rw > PACE.reveal) problems.push(`the reveal says ${rw} words after "This is a true story."; keep it to ${PACE.reveal}, the newspaper is a still picture`);
    const end = shots.slice(rev + 1).filter((s) => s.part === 'ending'), told = shots.filter((s) => s.part === 'explain'); if (!end.length) problems.push('nothing happens after the reveal: every episode needs a short funny ending');
    if (!told.some((s) => s.say)) problems.push('there is no "explain" shot after the reveal: say how it really happened or the most interesting real detail, in one or two plain sentences');
    const words = end.reduce((m, s) => m + spoken(s.say).split(/\s+/).filter(Boolean).length, 0); if (words > 26) problems.push(`the ending is ${words} words; keep it to 22 or fewer`); if (end.length && !end.some((s) => s.say)) problems.push('the ending has no spoken joke');
  }
  problems.push(...sense(cast, props, shots));
  // ---- jokes that are really built, and the reason behind the story said out loud
  for (const g of new Set(shots.filter((s) => s.part === 'story' && s.gag).map((s) => s.gag!))) { const idx = shots.map((s, i) => (s.gag === g && s.part === 'story' ? i : -1)).filter((i) => i >= 0), miss = BUILT[g]?.(idx.map((i) => shots[i]), shots[idx.at(-1)! + 1]); if (miss) problems.push(`shot ${idx.map((i) => i + 1).join(', ')}: tagged "${g}" but the joke isn't built. It needs ${miss}. Build it like its sample, or use another joke`); }
  const jokes = (Array.isArray(raw?.jokes) ? raw.jokes : []).map((j: any) => ({ kind: one(j?.kind, GAGS, 'own_idea'), setup: text(j?.setup, 200), turn: text(j?.turn, 200), why_funny: text(j?.why_funny, 200), see: ids.has(j?.see) ? String(j.see) : undefined })).filter((j: Joke) => j.setup && j.turn).slice(0, 6); if (!jokes.length) problems.push('list in "jokes" the one big joke before the newspaper: the setup, the turn, and why it is funny'); if (jokes.length > 2) problems.push(`${jokes.length} middle jokes are too many; keep the best one (a second only if it is small and on the same idea) and tell the rest plainly`);
  for (const j of jokes) { const at = shots.filter((s) => s.gag === j.kind && s.part === 'story'); if (!at.length) problems.push(`the joke "${j.kind}" is listed, but no shot before the reveal is tagged with it`); else if (!j.see) problems.push(`joke "${j.kind}": fill in "see": the id of the one thing a viewer has to notice to laugh`); }
  const plain = (x: string) => spoken(x).toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim(), why = raw?.why ? { question: text(raw.why.question, 160), answer: text(raw.why.answer, 240), line: text(raw.why.line, 220) } : undefined;
  if (!why?.answer || !why.line) problems.push('fill in "why": the question every viewer asks about this story (why did they do it, how could that work), its true answer, and the line of the script that says it');
  else if (!shots.some((s) => s.say && (plain(s.say).includes(plain(why.line)) || plain(why.line).includes(plain(s.say))))) problems.push(`nobody says why: "${why.line}" is not in any line. The viewer has to hear the reason (${why.answer})`);
  // ---- pace: few silences, short ones; the last shot may breathe a little longer
  const lastSaid = shots.map((s) => !!s.say).lastIndexOf(true); shots.forEach((s, i) => { if (i !== lastSaid && (s.hold ?? 0) > PACE.hold) s.hold = PACE.hold; });
  // a shot without words where the thing goes off is the joke itself, not a wait
  const payoff = (s: Shot, i: number) => !!shots[i - 1]?.cut || !!s.fx?.some((f) => f.kind === 'boom');
  const pauses = shots.map((s, i) => ({ s, i })).filter(({ s, i }) => !s.card && i !== lastSaid && (s.say ? (s.hold ?? 0) >= 0.5 : !payoff(s, i))); if (pauses.length > PACE.pauses) problems.push(`${pauses.length} pauses for a joke (shots ${pauses.map((x) => x.i + 1).join(', ')}); keep the best ${PACE.pauses} and let the others play while the narrator goes on talking (hold 0.2)`);
  const quiet = shots.reduce((m, s) => m + (s.wait ?? 0) + (s.say ? (s.hold ?? 0) : s.dur ?? 1.4), 0); if (quiet > PACE.quiet + shots.length * 0.1) problems.push(`about ${quiet.toFixed(1)} seconds without narration; bring it under ${PACE.quiet}`);
  const slow = [...new Set(shots.map((s) => s.gag).filter((g) => g && SLOW_GAGS.includes(g)))]; if (slow.length > 1) problems.push(`${slow.join(' and ')} both need a long silence; keep one and make the other joke a fast one`);
  const gags = [...new Set(shots.filter((s) => s.part === 'story' && s.gag).map((s) => s.gag))]; if (!gags.length) problems.push('no shot before the reveal is marked with "gag"; mark the one big joke');
  if (shots[0]?.cast && !shots[0].card && (shots[0].cam?.size === 'wide' || (Array.isArray(shots[0].cam?.on) && shots[0].cam!.on.length > 2))) problems.push('shot 1 opens too far away: start medium or close, with the camera on the one or two things the first line is about, so the strange thing is big from the first frame');
  // ---- easy to follow (Dec 26 2026: "the story and jokes are hard to follow"): few cuts, one thread, the reason before the jokes, a camera on a few things
  if (shots.length > MAX_SHOTS) problems.push(`${shots.length} shots; tell it in ${MAX_SHOTS} or fewer. Every cut makes a phone viewer find the people again: join lines that happen in the same place into one shot, and cut the beat that adds least`);
  if (gags.length > 2) problems.push(`${gags.length} kinds of middle joke (${gags.join(', ')}) are too many; keep the best one, a second only if it is small and on the same idea, and tell the rest plainly`);
  const whyAt = why?.line ? shots.findIndex((s) => s.say && (plain(s.say).includes(plain(why.line)) || plain(why.line).includes(plain(s.say)))) : -1, firstGag = shots.findIndex((s) => s.part === 'story' && s.gag && s.gag !== 'own_idea');
  if (whyAt > 3 || (whyAt >= 0 && firstGag >= 0 && whyAt > firstGag)) problems.push(`the reason ("${why!.line}") comes in shot ${whyAt + 1}; say it in the first 4 shots, before any joke builds on it, so the viewer knows what everybody wants`);
  shots.forEach((s, i) => { const on = Array.isArray(s.cam?.on) ? s.cam!.on.length : 0; if (s.part === 'story' && on > 3 && !WIDE_GAGS.includes(s.gag ?? '')) problems.push(`shot ${i + 1}: the camera is on ${on} things, so everybody is small on a phone; keep it on the 2 or 3 that matter in this line (cam.on) and leave the rest out of the shot`); });
  const total = shots.reduce((m, s) => m + spoken(s.say).split(/\s+/).filter(Boolean).length, 0); if (total > LENGTH.words) problems.push(`${total} spoken words is too long; aim for 80 to 115 (30 to 42 seconds). Cut a joke or a comment first, not a step of the story`);
  const tail = rev < 0 ? 0 : shots.slice(rev + 1).reduce((m, s) => m + spoken(s.say).split(/\s+/).filter(Boolean).length, 0); if (tail > LENGTH.tail) problems.push(`${tail} words after the newspaper line; keep it to ${LENGTH.tail}: one short true line, then the last joke`); if (shots.filter((s) => s.part === 'explain').length > 1) problems.push('two explain shots; one short true line is enough before the last joke');
  // ---- the voice acts (owner, Dec 29 2026): every line has its tone, and it changes where the feeling changes
  const said = shots.filter((s) => s.say), flat = said.filter((s) => !s.tone); if (flat.length) problems.push(`shot ${flat.map((s) => shots.indexOf(s) + 1).join(', ')}: fill in "tone": how the narrator says this line`); else if (new Set(said.map((s) => s.tone!.toLowerCase())).size < Math.min(4, said.length)) problems.push('the narrator says nearly every line in the same tone; change it where the feeling changes, most of all on the turn of a joke');
  const facts = (Array.isArray(raw?.facts) ? raw.facts : []).map((f: unknown) => text(f, 160)).filter(Boolean).slice(0, 8); if (facts.length < 3) problems.push('list in "facts" at least 3 true, interesting things the narrator tells the viewer out loud');
  const say_as = (Array.isArray(raw?.say_as) ? raw.say_as : []).map((x: any) => ({ word: text(x?.word, 30), like: text(x?.like, 40) })).filter((x: { word: string; like: string }) => x.word && x.like).slice(0, 12);
  shots.forEach((s, i) => { if (/\bno \w+[.,] no \w+/i.test(spoken(s.say))) problems.push(`shot ${i + 1}: never use the "no this, no that" phrasing`); if (!s.cast && !s.card && i === 0) problems.push('shot 1 has no cast'); for (const x of s.sounds ?? []) { const m = /^end\+([\d.]+)$/.exec(String(x.at ?? '')); if (m && s.say && !s.cut && Number(m[1]) > (s.hold ?? 0) - 0.2) problems.push(`shot ${i + 1}: "${x.s}" at "${x.at}" starts when the scene is nearly over and sounds stop at the end of their scene; start it on a word of the line instead`); } });
  // the cow is in every ending: when the plan forgot it, it stares at the viewer for a moment at the very end
  if (rev >= 0 && !shots.slice(rev + 1).some((s) => s.part === 'ending' && s.cast?.some((c) => c.id === MOO && !c.hidden))) shots.push({ part: 'ending', dur: 1.3, wait: 0, hold: 0, speed: 1, set, mood, music: 'none', cam: { size: 'close', on: [MOO], from: 'front', move: 'push' }, cast: [{ id: MOO, at: [0, 0] }], props: [], acts: [], fx: [], sounds: [{ s: 'moo', at: 0.25 }], witness: { show: false, leaves: null } });
  return { plan: { headline: text(raw?.headline, 80), fact: text(raw?.fact, 90), source: text(raw?.source, 60), when: raw?.when ? text(raw.when, 30) : undefined, url: raw?.url ? text(raw.url, 400) : undefined, facts, why, jokes, say_as, cast, props, shots }, problems };
}

/** `cutAt`: where a cut-off line is chopped, late enough in its last word that the word is still recognisable. */
export interface LineVoice { dur: number; cutAt?: number | null; words: [string, number, number][] }
/** Rough timing without the voice, for previews. */
export const guessVoice = (say: string, speed = 1.08): LineVoice => { let t = 0; const words = spoken(say).split(/\s+/).filter(Boolean).map((w) => { const d = ((0.13 + w.length * 0.036 + (/[.!?]$/.test(w) ? 0.22 : /,$/.test(w) ? 0.2 : 0)) * 0.97) / speed; const r: [string, number, number] = [w, t, t + d]; t += d; return r; }); return { dur: t, words }; };
const bare = (w: string) => w.toLowerCase().replace(/[^a-z0-9']/g, '');

export interface Resolved { clues: { id: string; kind: string; shots: number[] }[]; cast: Actor[]; props: Prop[]; reveal: { headline: string; fact: string; source: string; when?: string }; shots: any[]; lines: any[]; duration: number; sounds: { s: string; t: number; v: number; until: number }[]; music: { kind: string; t0: number; t1: number }[]; voice: { line: number; t: number; until?: number }[] }
/** Puts the plan on the clock. `voices[i]` is the narration of shot i. */
export function timeline(plan: NewsPlan, voices: (LineVoice | null)[]): Resolved {
  let t = 0; const shots: any[] = [], lines: any[] = [], sounds: Resolved['sounds'] = [], music: Resolved['music'] = [], voice: Resolved['voice'] = [];
  let last: Record<string, Placed> = {}, lastProps: Placed[] = [];
  plan.shots.forEach((s, i) => {
    const v = voices[i], t0 = t, say0 = t0 + (i === 0 ? 0.08 : 0.05) + (s.wait ?? 0); let end = say0;
    if (v && s.say) {
      const lw = v.words.at(-1)!; const spokenDur = s.cut ? v.cutAt ?? lw[1] + (lw[2] - lw[1]) * 0.8 : v.dur; end = say0 + spokenDur;
      const big = new Set([...s.say.matchAll(/\*([^*]+)\*/g)].flatMap((m) => m[1].split(/\s+/).map(bare)));
      const before = lines.at(-1); if (before && before.t1 > say0) before.t1 = say0;
      // a chopped word stays on screen, whole with a dash, for a second of what interrupts it (owner, Dec 25 2026)
      lines.push({ t0: say0, t1: s.cut ? end + CUT_WORD_STAYS : end, cut: !!s.cut, raw: v.words.map(([w]) => w), words: v.words.map(([w, a], k) => ({ w: s.cut && k === v.words.length - 1 ? bare(w) + '-' : w.toLowerCase().replace(/[.,!?;:"]+$/g, '').replace(/^"/, ''), t: say0 + a, big: big.has(bare(w)) })) });
      voice.push({ line: i, t: say0, until: s.cut ? spokenDur : undefined }); t = end + (s.cut ? 0 : s.hold ?? 0.22);
    } else t = t0 + (s.wait ?? 0) + (s.dur ?? 1.4);
    const when = (a: At | undefined, d = 0) => { if (a === undefined || a === null) return t0 + d; if (typeof a === 'number' || /^\d*\.?\d+$/.test(String(a))) return t0 + Number(a); if (a === 'end') return end; const [w, plus] = String(a).split('+'); if (w.trim() === 'end') return end + (Number(plus) || 0); const hit = v?.words.find((x) => bare(x[0]) === bare(w)); return (hit ? say0 + hit[1] : t0 + d) + (Number(plus) || 0); };
    const cast = (s.cast ?? Object.values(last)).map((c) => ({ ...c })), props = (s.props ?? (s.cast ? [] : lastProps)).map((c) => ({ ...c }));
    const pos: Record<string, Placed> = Object.fromEntries([...cast, ...props].map((c) => [c.id, { ...c }]));
    const acts = (s.acts ?? []).map((a) => ({ who: a.who, do: a.do, t: when(a.at), dur: a.dur, to: a.to, end: a.end, on: a.on, style: a.style, stay: a.stay, keys: a.keys, why: a.why } as any)).sort((a, b) => a.t - b.t).filter((a) => {
      const p = pos[a.who]; if (!p) return false; const xz = Array.isArray(a.to) ? a.to.map((x: unknown) => num(x, -14, 14, 0)) : null;
      if (['go', 'slide', 'fly', 'zip'].includes(a.do)) { if (!xz || xz.length < (a.do === 'fly' ? 3 : 2)) return false; a.to = xz; if (a.do === 'go' && !VOCAB.gaits.includes(a.style)) a.style = undefined; if (a.do === 'go') a.dur = num(a.dur, 0.2, 6, Math.max(0.4, Math.hypot(xz[0] - p.at[0], xz[1] - p.at[1]) / 3.4)); if (a.do === 'fly') { p.at = [xz[0], xz[2]]; p.y = xz[1]; } else p.at = [xz[0], xz[1]]; if ((a.do === 'go' || a.do === 'zip') && a.end !== undefined) p.turn = num(a.end, -360, 360, 0); } else if (a.do === 'grab' || a.do === 'toss') { const o = pos[a.on ?? a.to]; if (!o || o === p) return false; a.on = o.id; if (a.do === 'toss') { const g = Array.isArray(a.to) ? xz! : [p.at[0] + 3, p.at[1]]; a.to = [g[0], g[1]]; o.at = [g[0], g[1]]; o.y = 0; } else { a.to = ['right', 'left', 'both'].includes(a.to) ? a.to : undefined; if (a.t <= t0) a.t = t0 - 1; /* already in their hands when the shot starts */ } } else if (a.do === 'move') { a.keys = moveKeys(a.keys); if (a.keys.length < 2) return false; a.to = num(a.to, 1, 20, 1); a.dur = a.keys.at(-1).t * a.to; a.stay = !!a.stay; } else if (a.do === 'emote') { if (!VOCAB.marks.includes(a.to)) return false; } else if (VOCAB.gestures.includes(a.do)) { a.to = undefined; } else if (['face', 'pose'].includes(a.do)) { const l = a.do === 'face' ? VOCAB.faces : VOCAB.poses; if (!l.includes(a.to)) return false; (p as any)[a.do] = a.to; if (a.do === 'pose') { if (a.on && !pos[a.on]) a.on = undefined; p.on = a.on ?? p.on; } } else if (['turn', 'puff', 'look'].includes(a.do)) { a.to = num(a.to, a.do === 'puff' ? 1 : -360, a.do === 'puff' ? 2.4 : 360, a.do === 'puff' ? 1.5 : 0); (p as any)[a.do] = a.to; } else if (a.do === 'grow') { a.to = num(a.to, 0.2, 5, 1.4); p.scale = a.to; } else { if (a.to !== undefined) a.to = num(a.to, -720, 720, 1); if (a.do === 'hide' || a.do === 'launch' || a.do === 'coyote') p.hidden = true; if (a.do === 'show' || a.do === 'drop') p.hidden = false; }
      a.dur = num(a.dur, 0, 9, DUR[a.do] ?? 0); return true;
    });
    for (const a of acts) for (const [n, at, v2] of TOON_SOUND[a.do] ?? []) if (!(a.do === 'boing' && props.some((p) => p.id === a.who) && Math.abs(a.to ?? 1) < 0.6) && !(s.sounds ?? []).some((x) => x.s === n)) sounds.push({ s: n, t: a.t + (at < 0 ? a.dur + at : a.do === 'coyote' ? a.dur + at : at), v: v2, until: t });
    const auto: Fx[] = acts.filter((a) => a.do === 'zip').map((a) => ({ kind: 'dust', at: a.t - t0, pos: [cast.find((c) => c.id === a.who)?.at[0] ?? 0, 0.3, cast.find((c) => c.id === a.who)?.at[1] ?? 0], size: 0.3 }));
    const fx = [...(s.fx ?? []), ...auto].map((f) => { const p = f.on ? pos[f.on] : undefined; const xyz = Array.isArray(f.pos) ? [0, 1, 2].map((k) => num(f.pos![k], -14, 14, 0)) : p ? [p.at[0], 1.2, p.at[1]] : [0, 1, 0]; const ft = when(f.at); if (f.kind === 'boom') sounds.push({ s: 'boom', t: ft, v: 1.5, until: t }); return { kind: f.kind, t: ft, at: xyz, size: num(f.size, 0.2, 2, 1) }; });
    for (const x of s.sounds ?? []) sounds.push({ s: x.s, t: when(x.at), v: num(x.v, 0.1, 2, 1), until: t });
    if (i > 0 && !plan.shots[i - 1].cut && s.music !== 'none' && s.music !== 'eerie') sounds.push({ s: 'whoosh', t: Math.max(0, t0 - 0.12), v: 0.6, until: t });
    if (s.part === 'reveal') sounds.push({ s: 'bell', t: t0 + 0.38, v: 0.8, until: t });
    // music runs through the whole video; "none" only means silence after this shot's line (or for a shot nobody speaks in)
    const quiet = s.music === 'none', kind = quiet ? [...music].reverse().find((q) => q.kind !== 'none')?.kind ?? 'beat' : s.music ?? 'beat', stop = quiet ? (v && s.say ? Math.min(end + 0.04, t) : t0) : t;
    for (const [k, a, b] of [[kind, t0, stop], ['none', stop, t]] as [string, number, number][]) { if (b - a < 0.01) continue; const m = music.at(-1); if (m && m.kind === k) m.t1 = b; else music.push({ kind: k, t0: a, t1: b }); }
    const leaves = s.witness?.leaves === null || s.witness?.leaves === undefined ? null : when(s.witness.leaves);
    // whoever works on something faces it
    for (const c of cast) { const o = c.on && pos[c.on]; if (o && NEEDS_THING.includes(c.pose ?? '')) c.turn = (Math.atan2(o.at[0] - c.at[0], o.at[1] - c.at[1]) * 180) / Math.PI; }
    const shows = s.part === 'reveal' || s.card ? [] : (s.shows ?? []).map((x) => ({ ...x, t: Math.min(t - 0.05, when(x.word.split(/\s+/)[0]) + 0.2) }));
    const zoom = (s.cam?.zoom ?? []).map((z) => ({ t: when(z.at), on: z.on, size: z.size, from: z.from })).sort((a, b) => a.t - b.t);
    shots.push({ zoom, shows, links: s.links ?? [], t0, t1: t, part: s.part, set: s.set, mood: s.mood, cam: s.cam?.on?.length ? s.cam : { ...s.cam, on: cast.filter((c) => !c.hidden).map((c) => c.id) }, cast, props, acts, fx, card: s.card, paper: s.part === 'reveal', witness: { show: s.witness?.show !== false && !cast.some((c) => c.id === MOO), leaves } });
    last = Object.fromEntries(cast.map((c) => [c.id, pos[c.id]])); lastProps = props.map((p) => pos[p.id]);
  });
  const clues = (plan.jokes ?? []).filter((j) => j.see).map((j) => ({ id: j.see!, kind: j.kind, shots: plan.shots.map((s, i) => (s.gag === j.kind && s.part === 'story' ? i : -1)).filter((i) => i >= 0) })).filter((c) => c.shots.length);
  return { clues, cast: plan.cast, props: plan.props ?? [], reveal: { headline: plan.headline, fact: plan.fact, source: plan.source, when: plan.when }, shots, lines, duration: t, sounds, music, voice };
}
