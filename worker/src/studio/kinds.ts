/**
 * Three kinds of skits (owner, Dec 30 2026: "Some videos should be simple concepts and some should be advanced. Some could even be non scripting
 * completely. I want Feedloop to try each type and figure out which ones are good."). The kind is picked before the format: every kind gets the same
 * number of videos until TRIAL of each were really judged by viewers, then its share follows its results (the strategist's lift, like formats).
 */
import type { FormatDef } from '../formats/index.js';
import type { FormatStats } from '../formats/lifecycle.js';

export type Kind = 'simple' | 'advanced' | 'cartoon';
export const KINDS: Record<Kind, { label: string; topic: string; write: string; viewer: string; understands: string }> = {
  simple: { label: 'Simple concept', topic: 'a basic idea of Roblox scripting or Studio that somebody meets in their first weeks (Anchored, Touched, a kill brick, Script or LocalScript). Everybody who ever opened Studio can follow it',
    write: 'KIND: SIMPLE. For somebody who has opened Studio twice. One basic idea, no word that isn\'t shown, nothing assumed.', viewer: 'You play Roblox and have opened Studio twice.', understands: 'somebody who has opened Roblox Studio twice understands the idea and could say it back in one sentence' },
  advanced: { label: 'Advanced concept', topic: 'something for people who already make games and script: how the engine really works, a professional pattern or a new API (session locking for data, network ownership, server checks against exploiters, object pooling, spatial queries, buffers, parallel Luau, AnimationConstraint). It should make a good scripter say "oh, so THAT\'s why"',
    write: 'KIND: ADVANCED. For somebody who already scripts and has a game. Skip the basics, name the real API and go one step deeper than the usual tutorial: the reason behind it, the case where it breaks. Still ONE idea, still a physical object, and still funny to somebody who gets only half of it.', viewer: 'You make your own Roblox games and can write scripts, but you don\'t know this topic yet.', understands: 'somebody who already scripts Roblox games learns something real and could say it back in one sentence (a beginner may miss words, but still follows what happens and laughs)' },
  cartoon: { label: 'No scripting', topic: 'a cartoon with nothing about scripting, Studio or making games at all: Roblox life as every player knows it (the last jump of an obby, trading, lag, the friend who is AFK, a boss fight, a tycoon) or simply a funny story with Diggy and Nooby in this world',
    write: 'KIND: NO SCRIPTING. Pure cartoon: no code, no Studio, nothing about making games, nothing to learn. A 10 year old who only plays has to laugh.', viewer: 'You play Roblox and have never opened Studio.', understands: 'somebody who only plays Roblox gets the situation at once, it grows step by step, and the ending was set up earlier' },
};
export const KIND_IDS = Object.keys(KINDS) as Kind[];
export const kindFits = (k: Kind, d: FormatDef) => (k === 'cartoon') === d.tags.includes('story');
/** The kind of a finished plan (skits from before the kinds existed: by their format). */
export const kindOf = (spec: any): Kind | null => { const s = spec?.custom?.studio; return !s ? null : KINDS[s.kind as Kind] ? s.kind : spec.template === 'studio_story' ? 'cartoon' : 'simple'; };

const TRIAL = 4, UNSEEN = 8, FLOOR = 0.1;
export interface KindShare { kind: Kind; share: number; trial: boolean; judged: number; posted: number; lift: number | null; avg_views: number }
/** Equal while any kind is still on trial (a kind YouTube barely shows doesn't hold it up forever), then by results, never under FLOOR. */
export function kindShares(stats: Map<string, FormatStats>): KindShare[] {
  const rows = KIND_IDS.map((kind) => ({ kind, s: stats.get(kind) ?? { n: 0, lift: 0, avgViews: 0, posted: 0 } })), trial = rows.some(({ s }) => s.n < TRIAL && s.posted < UNSEEN);
  const raw = rows.map(({ s }) => (trial ? 1 : Math.exp(3 * s.lift))), sum = raw.reduce((a, b) => a + b, 0), spare = 1 - FLOOR * rows.length;
  return rows.map(({ kind, s }, i) => ({ kind, share: trial ? 1 / rows.length : FLOOR + (spare * raw[i]) / sum, trial, judged: s.n, posted: s.posted, lift: s.n ? s.lift : null, avg_views: s.avgViews }));
}
/** The kind that is furthest behind its share. `made` = the kinds of the latest skits, newest first (all of them while on trial); never the same one three times in a row. */
export function pickKind(shares: KindShare[] | undefined, made: Kind[], can: Kind[] = KIND_IDS): Kind {
  const rows = (shares?.length ? shares : kindShares(new Map())).filter((r) => can.includes(r.kind)), last = rows[0]?.trial ? made : made.slice(0, 12), twice = made.length > 1 && made[0] === made[1] && rows.length > 1 ? made[0] : null;
  const sum = rows.reduce((a, r) => a + r.share, 0) || 1, behind = (r: KindShare) => (r.share / sum) * (last.length + 1) - last.filter((k) => k === r.kind).length;
  return rows.filter((r) => r.kind !== twice).sort((a, b) => behind(b) - behind(a) || made.indexOf(b.kind) - made.indexOf(a.kind))[0]?.kind ?? 'simple';
}
