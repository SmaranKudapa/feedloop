/** What a comic TV episode is made of (family 'toon'), and what can be checked without drawing it. */
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
export const TOON = join(ROOT, 'scripts/toon');
/** The episode the owner approved the style on: every new one is held against it. */
export const REFERENCE = join(TOON, 'films/ep3.py');
export const LOOKS = ['documentary', 'sale', 'court', 'news', 'cartoon', 'horror', 'tape'] as const;
export const SKIES = ['day', 'dusk', 'night', 'deep', 'dark', 'rays_yellow', 'rays_red', 'rays_blue', 'rays_green'] as const;
export const SECONDS = { min: 38, max: 62 };

export interface ToonLine { id: string; who: string; text: string; tone: string; say?: string; speed?: number }
export interface ToonShot { id: string; ch: number; say?: string[]; pre?: number; gap?: number | number[]; post?: number; min?: number; whip?: [number, number]; sky?: string; air?: string; see?: string; code: string }
export interface ToonChannel { no: number; name: string; look: string; sky?: string; music?: string; premise?: string }
export interface Episode { title: string; channels: ToonChannel[]; cast: Record<string, string>; lines: ToonLine[]; shots: ToonShot[]; helpers?: string; end?: string; /** the name on the television: the channel's own */ set?: string }
export interface LookReport { id: string; sheet?: string; error?: string; notes?: string[]; moves?: number }

const syllables = (t: string) => (t.match(/[A-Za-z']+|\d+/g) ?? []).reduce((n, w) => n + Math.max(1, (w.toLowerCase().match(/[aeiouy]+/g) ?? []).length), 0);
/** The television itself (scripts/toon/tvset.py): the way in at the start, and between two channels the way out, the remote and the way in. */
const TV_IN = 0.8, TV_SWITCH = 2;
/** About how long it will be, before the voices are recorded (scripts/toon/timeline.py works it out exactly). */
export const seconds = (e: Episode) => e.shots.reduce((t, s, i) => {
  const said = (s.say ?? []).map((id) => e.lines.find((l) => l.id === id)).filter(Boolean) as ToonLine[], gaps = said.slice(1).reduce((g, _, k) => g + (Array.isArray(s.gap) ? s.gap[k] ?? 0.2 : s.gap ?? 0.2), 0);
  return t + (i === 0 || s.ch !== e.shots[i - 1].ch ? (i ? TV_SWITCH : TV_IN + TV_SWITCH) : 0) + Math.max(s.min ?? 0.8, (s.pre ?? 0.15) + said.reduce((x, l) => x + syllables(l.text) / 4.4 + 0.25, 0) + gaps + (s.post ?? 0.3));
}, 0);

/** Everything about the plan that a program can judge. */
export function problems(e: Episode): string[] {
  const out: string[] = [], ids = new Set(e.lines.map((l) => l.id)), used = e.shots.flatMap((s) => s.say ?? []), order = e.shots.map((s) => s.ch), sec = seconds(e);
  const runs = order.filter((c, i) => c !== order[i - 1]);
  if (new Set(runs).size !== runs.length) out.push('a channel comes back after another one: keep every channel in one piece');
  if (e.channels.length < 2 || e.channels.length > 4) out.push(`${e.channels.length} channels: use 2 to 4 (3 is right)`);
  for (const c of e.channels) { if (!order.includes(c.no)) out.push(`channel ${c.no} has no shots`); if (!c.name?.trim() || c.name.length > 22) out.push(`channel ${c.no}: its name is the kind of show on the name card, 1 to 22 letters`); if (!LOOKS.includes(c.look as any)) out.push(`channel ${c.no}: look must be one of ${LOOKS.join(', ')}`); }
  if (new Set(e.channels.map((c) => c.look)).size !== e.channels.length) out.push('two channels have the same look: every channel needs its own');
  for (const s of e.shots) { if (!e.channels.some((c) => c.no === s.ch)) out.push(`shot "${s.id}" is on channel ${s.ch}, which does not exist`); for (const l of s.say ?? []) if (!ids.has(l)) out.push(`shot "${s.id}" says "${l}", which is not a line`); if (!/^\w+$/.test(s.id)) out.push(`shot id "${s.id}" must be one word`); }
  for (const l of e.lines) { if (used.filter((x) => x === l.id).length !== 1) out.push(`line "${l.id}" must be said in exactly one shot`); if (!e.cast[l.who]) out.push(`"${l.who}" speaks but has no voice in the cast`); if (l.text.split(/\s+/).length > 11) out.push(`line "${l.id}" is ${l.text.split(/\s+/).length} words long: at most 11, most under 7`); }
  if (new Set(e.shots.map((s) => s.id)).size !== e.shots.length) out.push('two shots have the same id');
  if (sec < SECONDS.min || sec > SECONDS.max) out.push(`it is about ${Math.round(sec)} seconds long: aim for 45 to 60, the television included`);
  const words = e.lines.reduce((n, l) => n + l.text.split(/\s+/).length, 0); if (words > 85) out.push(`${words} words are spoken: at most 75. Show more, say less`);
  return out;
}
/** A plan the engine can always read, whatever the model returned. */
export function tidy(raw: Episode): Episode {
  const num = (v: unknown, d: number, a: number, b: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; };
  return { title: String(raw.title ?? '').slice(0, 80), end: '', ...(raw.set ? { set: String(raw.set).slice(0, 40) } : {}), helpers: raw.helpers ?? '', cast: Object.fromEntries(Object.entries(raw.cast ?? {}).map(([k, v]) => [k, String(v).slice(0, 400)])),
    channels: (raw.channels ?? []).map((c) => ({ ...c, no: Math.round(num(c.no, 1, 1, 9999)), name: String(c.name ?? '').slice(0, 24), look: LOOKS.includes(c.look as any) ? c.look : 'tape', sky: SKIES.includes(c.sky as any) ? c.sky : 'dark' })),
    lines: (raw.lines ?? []).map((l) => ({ id: String(l.id), who: String(l.who), text: String(l.text).trim(), tone: String(l.tone ?? 'natural').slice(0, 200), ...(l.say ? { say: String(l.say) } : {}), speed: num(l.speed, 1, 0.85, 1.25) })),
    shots: (raw.shots ?? []).map((s) => ({ id: String(s.id), ch: Math.round(Number(s.ch)), say: (s.say ?? []).map(String), pre: num(s.pre, 0.15, 0, 2), post: num(s.post, 0.3, 0, 3), min: num(s.min, 0.8, 0.5, 5), gap: Array.isArray(s.gap) ? s.gap.map((g) => num(g, 0.2, 0, 2)) : num(s.gap, 0.2, 0, 2), ...(Array.isArray(s.whip) && s.whip.length === 2 ? { whip: s.whip } : {}), ...(SKIES.includes(s.sky as any) ? { sky: s.sky } : {}), ...(['day', 'dusk', 'night'].includes(String(s.air)) ? { air: s.air } : {}), see: s.see, code: String(s.code ?? '') })) };
}
