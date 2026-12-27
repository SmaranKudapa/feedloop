/**
 * One Million Studios scripting skits (family 'studio'): the plan, its checks and its timeline.
 *
 * A skit is two characters talking, the way the owner's own NAS Group shorts were made (Dec 26 2026, "RemoteEvents &
 * RemoteFunctions EXPLAINED"): Noob wants to make something, Diggy explains it at a whiteboard, the code appears in the
 * black bars at the moment it is named, Noob jokes, and it ends on "follow to become a better scripter!".
 * Every line is spoken in its character's cloned voice and shown as a caption in that character's colour.
 * Everything is a number of seconds once timeline() has run, so the stage can draw any frame on its own.
 */

export const CAST = ['diggy', 'noob'] as const;
export type Who = (typeof CAST)[number];
/** Where a line is filmed. A new set is a cut. "board" sets use the tall band, the others the 16:9 band. */
export const SETS = ['lobby', 'close_noob', 'close_diggy', 'board', 'board_close', 'board_angle', 'wide'] as const;
export type SetName = (typeof SETS)[number];
export const TALL = new Set<SetName>(['board', 'board_close', 'board_angle']);
/** Moves a character can make during a line (each has its own length and loops if the line is longer). */
export const MOVES = ['idle', 'talk', 'point', 'point_board', 'wave', 'facepalm', 'shrug', 'think', 'cheer', 'throw', 'nod', 'shake_head', 'cross_arms', 'scratch_head', 'jump', 'clap', 'type', 'shock'] as const;
export type Move = (typeof MOVES)[number];
/** Faces (the classic face, drawn new for each mood). */
export const FACES = ['smile', 'grin', 'annoyed', 'worried', 'shock', 'smug', 'sad', 'sleepy'] as const;
export type Face = (typeof FACES)[number];
/** Things that go on the board or pop up next to a character. Studio items look like Explorer entries (icon + name). */
export const ITEMS = ['Script', 'LocalScript', 'ModuleScript', 'RemoteEvent', 'RemoteFunction', 'BindableEvent', 'Part', 'Model', 'Folder', 'Player', 'Humanoid', 'Tool', 'Sound', 'ScreenGui', 'TextButton', 'TextLabel', 'Frame', 'IntValue', 'StringValue', 'BoolValue', 'Attachment', 'ProximityPrompt', 'ClickDetector', 'Camera', 'ReplicatedStorage', 'ServerScriptService', 'ServerStorage', 'StarterGui', 'StarterPlayer', 'Workspace', 'DataStore', 'button', 'coin', 'text', 'check', 'cross', 'question', 'server', 'client', 'number'] as const;
export type ItemKind = (typeof ITEMS)[number];

export interface BoardItem { id: string; kind: ItemKind; label?: string; at: [number, number]; throw?: boolean }
export interface Arrow { from: string; to: string; label?: string; curve?: number }
export interface Line {
  who: Who;
  say: string; // what is said and captioned
  set: SetName;
  diggy?: Move; noob?: Move; // what each one does during the line (default: talk for the speaker, idle for the other)
  face?: { diggy?: Face; noob?: Face };
  add?: BoardItem[]; // pinned to the whiteboard, in order, spread over the line
  arrows?: Arrow[]; // drawn on the board between two items, after the items of this line
  remove?: string[]; // item ids taken off the board
  clear?: boolean; // wipe the board before this line
  glow?: string[]; // items that light up during this line
  pop?: { kind: ItemKind; label?: string }[]; // chips that pop up beside the speaker (shots without the board)
  code?: { top?: string; bottom?: string; key?: string; wrong?: 'top' | 'bottom' }; // snippets in the black bars; key = the word to colour as the point; wrong = that card is broken code on purpose (red frame, not checked)
  hold?: number; // silence after the line (s)
  speed?: number; // 0.85-1.15
}
export interface ProgramFile { name: string; kind: 'Script' | 'LocalScript' | 'ModuleScript'; parent: string; code: string }
export interface StudioPlan {
  title: string; // the words at the top of the first shot, e.g. "Remote Events EXPLAINED!"
  topic: string;
  lines: Line[];
  end: string; // closing words over the last shot
  program: ProgramFile[]; // the real, complete scripts the snippets come from (checked by luau-lsp, studio/luau.ts)
  facts?: string[]; // what a viewer learns, in plain words (the reviewer checks the lines against these)
}

export interface LineVoice { dur: number; words: { w: string; s: number; e: number }[] }
export interface ResolvedLine extends Line { i: number; t0: number; t1: number; end: number; words: { w: string; s: number; e: number }[]; shot: number }
export interface Shot { set: SetName; t0: number; t1: number; lines: number[] }
export interface Resolved { plan: StudioPlan; lines: ResolvedLine[]; shots: Shot[]; duration: number; titleUntil: number; endAt: number }

const clean = (s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim();
const oneOf = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);
const num = (v: unknown, a: number, b: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; };

/**
 * What the voice actually says: code words read the way a scripter says them ("FireServer" -> "fire server",
 * ":Connect()" -> "connect", "task.wait" -> "task dot wait"). Captions keep the original words.
 */
export function spoken(s: string): string {
  return clean(s)
    .replace(/[`*]/g, '')
    .replace(/\(\)/g, '')
    .replace(/([a-z])\.([A-Za-z])/g, '$1 dot $2')
    .replace(/:(?=[A-Z])/g, ' ')
    .replace(/\b([A-Z]{2,})([A-Z][a-z])/g, '$1 $2')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/\bGUI\b/g, 'gooey').replace(/\bUI\b/g, 'U I').replace(/\bNPC\b/g, 'N P C').replace(/\bCFrame\b/gi, 'C frame');
}

/** A guess at how long a line takes before the real voice exists (planning and previews). */
export function guessVoice(say: string, speed = 1): LineVoice {
  const words = clean(say).split(' ').filter(Boolean), rate = 2.9 * speed; let t = 0.05;
  const out = words.map((w) => { const d = Math.max(0.16, (w.replace(/[^\w]/g, '').length * 0.062 + 0.09) / speed) + (/[.,!?;:]$/.test(w) ? 0.16 : 0); const x = { w, s: t, e: t + d }; t += d; return x; });
  return { dur: Math.max(t + 0.05, words.length / rate * 0.6), words: out };
}

/** Normalises code so a snippet can be found in the program: no spaces, every call's arguments dropped. */
export function codeKey(s: string): string {
  let x = String(s).replace(/--[^\n]*/g, '').replace(/\s+/g, '');
  for (let i = 0; i < 4; i++) x = x.replace(/\([^()]*\)/g, '()');
  return x;
}

/** Cleans a plan from the model and lists what is wrong with it (empty = good to render). */
export function check(raw: any): { plan: StudioPlan; problems: string[] } {
  const p = raw ?? {}, problems: string[] = [];
  const lines: Line[] = (Array.isArray(p.lines) ? p.lines : []).slice(0, 30).map((l: any): Line => ({
    who: oneOf(l?.who, CAST, 'diggy'), say: clean(l?.say).slice(0, 160), set: oneOf(l?.set, SETS, 'lobby'),
    diggy: l?.diggy ? oneOf(l.diggy, MOVES, 'talk') : undefined, noob: l?.noob ? oneOf(l.noob, MOVES, 'talk') : undefined,
    face: l?.face && typeof l.face === 'object' ? { diggy: l.face.diggy ? oneOf(l.face.diggy, FACES, 'smile') : undefined, noob: l.face.noob ? oneOf(l.face.noob, FACES, 'smile') : undefined } : undefined,
    add: Array.isArray(l?.add) ? l.add.slice(0, 4).map((a: any) => ({ id: clean(a?.id || a?.label || a?.kind).slice(0, 24), kind: oneOf(a?.kind, ITEMS, 'text'), label: a?.label != null ? clean(a.label).slice(0, 22) : undefined, at: [num(a?.at?.[0], 0, 4, 2), num(a?.at?.[1], 0, 3, 1)] as [number, number], throw: !!a?.throw })) : undefined,
    arrows: Array.isArray(l?.arrows) ? l.arrows.slice(0, 3).map((a: any) => ({ from: clean(a?.from), to: clean(a?.to), label: a?.label ? clean(a.label).slice(0, 18) : undefined, curve: num(a?.curve, -1, 1, 0.25) })) : undefined,
    remove: Array.isArray(l?.remove) ? l.remove.map(clean) : undefined, clear: !!l?.clear,
    glow: Array.isArray(l?.glow) ? l.glow.map(clean) : undefined,
    pop: Array.isArray(l?.pop) ? l.pop.slice(0, 3).map((x: any) => ({ kind: oneOf(x?.kind, ITEMS, 'text'), label: x?.label != null ? clean(x.label).slice(0, 22) : undefined })) : undefined,
    code: l?.code && (l.code.top || l.code.bottom) ? { top: l.code.top ? String(l.code.top).trim().slice(0, 64) : undefined, bottom: l.code.bottom ? String(l.code.bottom).trim().slice(0, 64) : undefined, key: l.code.key ? clean(l.code.key) : undefined, wrong: l.code.wrong === 'top' || l.code.wrong === 'bottom' ? l.code.wrong : undefined } : undefined,
    hold: l?.hold != null ? num(l.hold, 0, 1.4, 0.15) : undefined, speed: l?.speed != null ? num(l.speed, 0.85, 1.15, 1) : undefined,
  })).filter((l: Line) => l.say);
  const program: ProgramFile[] = (Array.isArray(p.program) ? p.program : []).slice(0, 4).map((f: any) => ({ name: clean(f?.name).slice(0, 40) || 'Script', kind: oneOf(f?.kind, ['Script', 'LocalScript', 'ModuleScript'] as const, 'Script'), parent: clean(f?.parent).slice(0, 40) || 'ServerScriptService', code: String(f?.code ?? '').slice(0, 4000) })).filter((f: ProgramFile) => f.code.trim());
  const plan: StudioPlan = { title: clean(p.title).slice(0, 48), topic: clean(p.topic).slice(0, 80), lines, end: clean(p.end).slice(0, 48) || 'follow to become a better scripter!', program, facts: Array.isArray(p.facts) ? p.facts.slice(0, 6).map(clean) : [] };

  if (!plan.title) problems.push('give the video a title for the top of the first shot (at most 5 words, like "Remote Events EXPLAINED!")');
  if (lines.length < 6) problems.push(`only ${lines.length} lines; a skit needs 8 to 16`);
  if (lines.length > 20) problems.push(`${lines.length} lines is too many for under a minute; keep it to 16`);
  if (!lines.some((l) => l.who === 'noob') || !lines.some((l) => l.who === 'diggy')) problems.push('both Diggy and Noob must speak');
  if (lines[0] && lines[0].who !== 'noob' && !/noob/i.test(lines[0].say)) problems.push('open on what Noob wants to make, in his words or about him');
  const words = lines.reduce((n, l) => n + l.say.split(' ').length, 0);
  if (words < 70) problems.push(`only ${words} words are said; aim for 95 to 150 (45 to 60 seconds)`);
  if (words > 175) problems.push(`${words} words are said; cut to at most 150 so it stays under a minute`);
  for (const [i, l] of lines.entries()) {
    if (l.say.split(' ').length > 22) problems.push(`line ${i + 1} has ${l.say.split(' ').length} words; split it (at most 18)`);
    if ((l.add?.length || l.arrows?.length || l.glow?.length) && !TALL.has(l.set)) problems.push(`line ${i + 1} changes the board but is filmed in "${l.set}"; use board, board_close or board_angle`);
  }
  // the board: ids are unique, arrows join things that are on it
  const on = new Set<string>(); let seenBoard = false;
  for (const [i, l] of lines.entries()) {
    if (l.clear) on.clear();
    for (const r of l.remove ?? []) on.delete(r);
    for (const a of l.add ?? []) { if (on.has(a.id)) problems.push(`line ${i + 1}: "${a.id}" is already on the board`); on.add(a.id); }
    for (const a of l.arrows ?? []) for (const end of [a.from, a.to]) if (!on.has(end)) problems.push(`line ${i + 1}: the arrow needs "${end}" on the board first`);
    for (const g of l.glow ?? []) if (!on.has(g)) problems.push(`line ${i + 1}: can't light up "${g}", it isn't on the board`);
    if (TALL.has(l.set)) seenBoard = true;
  }
  if (!seenBoard) problems.push('the lesson needs the whiteboard: put the explaining lines on the board set');
  // code: every snippet comes from the real program
  const snippets = lines.flatMap((l) => [l.code?.wrong === 'top' ? undefined : l.code?.top, l.code?.wrong === 'bottom' ? undefined : l.code?.bottom]).filter((x): x is string => !!x);
  if (!snippets.length) problems.push('show the code: at least two lines need a code snippet');
  if (snippets.length && !program.length) problems.push('add "program": the complete scripts the snippets come from, so they can be checked');
  const all = program.map((f) => codeKey(f.code)).join('\n');
  for (const s of snippets) if (program.length && !all.includes(codeKey(s))) problems.push(`the snippet "${s}" is not in the program; copy it from the scripts exactly`);
  return { plan, problems };
}

/** Times every line, word and shot. voices[i] is the real (or guessed) voice of line i. */
export function timeline(plan: StudioPlan, voices: (LineVoice | null)[]): Resolved {
  const lead = 0.25; let t = lead; const lines: ResolvedLine[] = []; const shots: Shot[] = [];
  for (const [i, l] of plan.lines.entries()) {
    const v = voices[i] ?? guessVoice(l.say, l.speed), hold = l.hold ?? 0.14;
    if (!shots.length || shots.at(-1)!.set !== l.set) { if (shots.length) shots.at(-1)!.t1 = t; shots.push({ set: l.set, t0: t, t1: t, lines: [] }); }
    const r: ResolvedLine = { ...l, i, t0: t, t1: t + v.dur, end: t + v.dur + hold, words: v.words.map((w) => ({ w: w.w, s: t + w.s, e: t + w.e })), shot: shots.length - 1 };
    shots.at(-1)!.lines.push(i); lines.push(r); t = r.end;
  }
  const endAt = t + 0.1, duration = endAt + 1.6; if (shots.length) shots.at(-1)!.t1 = duration;
  return { plan, lines, shots, duration, titleUntil: Math.min(lines[1]?.t0 ?? 2.6, 3.2), endAt };
}
