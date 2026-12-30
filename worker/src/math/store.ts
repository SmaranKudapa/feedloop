import { db, type Channel } from '../db.js';
import type { SimSpec } from '../render/types.js';
import { plainMath } from '../render/math-glyph.js';
import type { Bracket } from '../render/math-duel.js';
import { ABILITY_TYPES, abilityLine, cleanBall, SEED_BALLS, seasonBall, slugKey, type MathBall } from './roster.js';
import { NEW_BALL_RULE, seasonOf, seasonOfSpec, syncSeason } from './season.js';
import { activeSeries, attachEpisode, canContinue, finishSeries, startSeries, type Series } from '../series.js';

/**
 * Math War roster storage (table math_balls) and the rules around it.
 *
 * Everything about what has happened (debuts, matchups used, records, tournament results) is worked out
 * from the posts themselves every time, never from counters kept on the side (owner, Dec 8 2026: removed
 * videos must not count). So deleting a post frees its matchup, takes its result off the records, and
 * doesn't count as anyone's debut.
 * - a ball DEBUTS only in a published Math duel (a non-tournament 1v1); before that it may only appear in
 *   Math duel videos (owner, Dec 7/8);
 * - a matchup never repeats (any post that isn't failed reserves it);
 * - records (wins/losses/uses on the roster) count ONLY published videos (owner, Dec 10 2026: a video that
 *   fails to post must never have touched anyone's record);
 * - a video's on-screen record is worked out when it is made as "what viewers will have seen by the time it
 *   airs" (published + already queued videos), and checked again right before it posts (mathBeforePublish):
 *   if a queued video failed or was removed meanwhile, it is re-rendered with the published-only numbers;
 * - tournaments: a series (worker/src/series.ts, kind 'tournament'): 8 balls, QF -> SF -> Final, one match
 *   per video, posted in order and mixed with other videos; the series stores the seeding, results come
 *   from the posts. A match only moves the bracket on (next round, champion) once its video is published.
 * - all of it counts one SEASON only (math/season.ts): when the channel restarts, records, debuts, matchups and
 *   tournament numbers start over, and the old season's posts stay untouched.
 */
export interface RosterRow { key: string; ball: MathBall; wins: number; losses: number; uses: number; created_by: string }
type Round = 'qf' | 'sf' | 'f';
interface Past { id: string; status: string; template: string; keys: string[]; labels: string[]; result: string | null; tour?: { id: string; round: Round; index: number } }
/** A Math War tournament is a series (worker/src/series.ts, kind 'tournament'); data.slots = the 8 seeds. */
type Tour = { id: string; title: string; slots: string[] };
async function runningTournament(channel: Channel): Promise<(Tour & { s: Series }) | null> {
  const s = (await activeSeries(channel, 'tournament')).find((x) => (x.data?.season ?? 1) === seasonOf(channel));
  return s && Array.isArray(s.data?.slots) ? { id: s.id, title: s.title, slots: s.data.slots, s } : null;
}

export async function loadRoster(channel: Channel): Promise<RosterRow[]> {
  const { data, error } = await db.from('math_balls').select('key,ball,wins,losses,uses,created_by').eq('channel_id', channel.id).eq('active', true);
  if (error) throw new Error(`Roster unavailable: ${error.message}`);
  // after the restart seed balls take their one move from the code, invented ones from the table
  const season = seasonOf(channel), seeds = new Map(SEED_BALLS.map((b) => [b.key, b]));
  const ballOf = (r: any) => { const b = (season > 1 && r.created_by === 'seed' && seeds.get(r.key)) || cleanBall(r.ball); return b && seasonBall(b, season); };
  if (data?.length) return data.map((r: any) => ({ ...r, ball: ballOf(r) })).filter((r: any) => r.ball) as RosterRow[];
  const rows = SEED_BALLS.map((b) => ({ channel_id: channel.id, key: b.key, ball: seasonBall(b, season), created_by: 'seed' }));
  await db.from('math_balls').upsert(rows, { onConflict: 'channel_id,key', ignoreDuplicates: true });
  return SEED_BALLS.map((b) => ({ key: b.key, ball: seasonBall(b, season), wins: 0, losses: 0, uses: 0, created_by: 'seed' }));
}

export const MODE_BY_FORMAT: Record<string, string> = { math_duel: 'duel', math_boss: 'boss', math_ffa: 'ffa', math_tournament: 'tournament' };
const matchKey = (keys: string[], mode: string) => `${mode === 'duel' || mode === 'tournament' ? 'duel' : mode}:${(mode === 'boss' ? [keys[0], ...keys.slice(1).sort()] : [...keys].sort()).join('|')}`;
const ROUND_LABEL = { qf: 'QUARTERFINAL', sf: 'SEMIFINAL', f: 'FINAL' } as const;
/** Videos viewers will have seen by the time a newly made video airs (used only for its on-screen numbers). */
const PASSED = new Set(['scheduled', 'publishing', 'published']);
/** Videos that count: records, debuts, tournament progress. */
const PUBLISHED = new Set(['published']);

/** Every Math War video of this season that wasn't failed or removed (optionally leaving one post out). */
async function pastFights(channel: Channel, except?: string, season = seasonOf(channel)): Promise<Past[]> {
  const { data, error } = await db.from('posts').select('id,status,spec').eq('channel_id', channel.id).not('status', 'in', '(failed,rejected)').limit(3000);
  if (error) throw new Error(`Couldn't read Math War history: ${error.message}`);
  return ((data ?? []) as any[]).filter((p) => p.id !== except && seasonOfSpec(p.spec) === season && MODE_BY_FORMAT[p.spec?.template] && Array.isArray(p.spec?.custom?.fighters)).map((p) => ({
    id: p.id, status: p.status, template: p.spec.template, keys: p.spec.custom.fighters.map(String),
    labels: (p.spec.competitors ?? []).map((c: any) => c.label), result: p.spec.custom.result ?? null, tour: p.spec.custom.tour,
  }));
}

type Rec = Map<string, { w: number; l: number; uses: number }>;
function tally(past: Past[], counts: Set<string>): Rec {
  const rec: Rec = new Map();
  for (const p of past) {
    if (!counts.has(p.status)) continue;
    const mode = MODE_BY_FORMAT[p.template];
    const wi = p.result ? p.labels.indexOf(p.result) : -1;
    const won = (i: number) => (mode === 'boss' && wi > 0 ? i > 0 : i === wi); // boss fight: the challengers are one team
    p.keys.forEach((k, i) => {
      const r = rec.get(k) ?? { w: 0, l: 0, uses: 0 };
      r.uses++; if (won(i)) r.w++; else if (wi >= 0) r.l++;
      rec.set(k, r);
    });
  }
  return rec;
}

/**
 * Debuts, used matchups and records, all from the posts. rec = published videos only (the real records);
 * expected = published + queued, i.e. what viewers will have seen when a video made now airs.
 */
export function summarize(past: Past[]) {
  const debuted = new Set<string>(), matchups = new Set<string>();
  for (const p of past) {
    matchups.add(matchKey(p.keys, MODE_BY_FORMAT[p.template]));
    if (p.template === 'math_duel' && p.status === 'published') p.keys.forEach((k) => debuted.add(k));
  }
  return { debuted, matchups, rec: tally(past, PUBLISHED), expected: tally(past, PASSED) };
}

/** Keeps the roster table's wins/losses/uses (shown on the dashboard) equal to what the posts say. */
async function syncCounters(channel: Channel, roster: RosterRow[], rec: Rec) {
  for (const r of roster) {
    const x = rec.get(r.key) ?? { w: 0, l: 0, uses: 0 };
    if (x.w === r.wins && x.l === r.losses && x.uses === r.uses) continue;
    r.wins = x.w; r.losses = x.l; r.uses = x.uses;
    await db.from('math_balls').update({ wins: x.w, losses: x.l, uses: x.uses, updated_at: new Date().toISOString() }).eq('channel_id', channel.id).eq('key', r.key);
  }
}

/**
 * The tournament's results so far (from the posts) and the next match that can be played now. By default only
 * published matches count (a queued match holds its slot as busy); pass PASSED to also show queued results.
 */
export function tournamentNow(t: { id: string; slots: string[] }, past: Past[], counts: Set<string> = PUBLISHED) {
  const results: Bracket['results'] = { qf: [null, null, null, null], sf: [null, null], f: null };
  const busy = new Set<string>();
  for (const p of past) {
    if (p.template !== 'math_tournament' || p.tour?.id !== t.id) continue;
    const at = `${p.tour.round}${p.tour.index}`;
    const wi = p.result ? p.labels.indexOf(p.result) : -1;
    if (counts.has(p.status) && (wi === 0 || wi === 1)) { if (p.tour.round === 'f') results.f = wi; else results[p.tour.round][p.tour.index] = wi; }
    else busy.add(at); // being made right now
  }
  const qfW = (i: number) => (results.qf[i] == null ? null : t.slots[i * 2 + results.qf[i]!]);
  const sfW = (i: number) => { const r = results.sf[i]; return r == null ? null : r === 0 ? qfW(i * 2) : qfW(i * 2 + 1); };
  let next: { round: Round; index: number; sides: [string, string] } | null = null;
  const cands: { round: Round; index: number; sides: [string | null, string | null] }[] = [
    ...[0, 1, 2, 3].map((i) => ({ round: 'qf' as Round, index: i, sides: [t.slots[i * 2], t.slots[i * 2 + 1]] as [string, string] })),
    ...[0, 1].map((i) => ({ round: 'sf' as Round, index: i, sides: [qfW(i * 2), qfW(i * 2 + 1)] as [string | null, string | null] })),
    { round: 'f' as Round, index: 0, sides: [sfW(0), sfW(1)] as [string | null, string | null] },
  ];
  for (const c of cands) {
    const done = c.round === 'f' ? results.f != null : results[c.round][c.index] != null;
    if (done || busy.has(`${c.round}${c.index}`) || !c.sides[0] || !c.sides[1]) continue;
    next = { round: c.round, index: c.index, sides: [c.sides[0], c.sides[1]] }; break;
  }
  const champion = results.f == null ? null : sfW(results.f === 0 ? 0 : 1);
  return { results, next, champion };
}

/**
 * Which Math War formats can run right now. The ideator only picks from these, so a plan never puts an
 * undebuted ball outside a 1v1 or promises a bracket the video can't show.
 */
export async function mathAvailable(channel: Channel): Promise<Set<string>> {
  const past = await pastFights(channel);
  const { debuted } = summarize(past);
  const ok = new Set(['math_duel']);
  if (debuted.size >= 3) { ok.add('math_boss'); ok.add('math_ffa'); }
  // a running tournament continues one match at a time, never back to back (series rules)
  const t = await runningTournament(channel);
  if (t ? !!tournamentNow(t, past).next && (await canContinue(channel, t.s)).ok : debuted.size >= 8) ok.add('math_tournament');
  return ok;
}

/** The roster block for the ideator's prompt: every ball with its abilities and record, plus the rules. */
export async function rosterPrompt(channel: Channel): Promise<string> {
  const roster = await loadRoster(channel);
  const past = await pastFights(channel);
  const { debuted, matchups, rec } = summarize(past);
  await syncCounters(channel, roster, rec);
  const t = await runningTournament(channel);
  const nm = t ? tournamentNow(t, past).next : null;
  const can = t ? await canContinue(channel, t.s) : { ok: true, why: '' };
  const byKey = new Map(roster.map((r) => [r.key, r.ball]));
  const nameOf = (k: string) => (byKey.get(k) ? `${plainMath(byKey.get(k)!.symbol)} (${k})` : k);
  const tour = !t
    ? `TOURNAMENT: none running. To START one (Tournament format), set custom.fighters to 8 roster keys of balls that already debuted, in seeding order (1v8 style: strong vs weak, rivals in different halves); this video plays quarterfinal 1 (fighters[0] vs fighters[1]). A tournament is a series: its matches post in order, one at a time, mixed with other videos.`
    : nm && can.ok ? `${t.title.toUpperCase()} IN PROGRESS (a series: matches post in order, one at a time): next match is ${ROUND_LABEL[nm.round]}${nm.round === 'f' ? '' : ` ${nm.index + 1}`} - ${nameOf(nm.sides[0])} vs ${nameOf(nm.sides[1])}. A Tournament video plays this match (fighters are filled in automatically): write its title about this exact match.`
      : `${t.title.toUpperCase()} IN PROGRESS, but its next match can't be made yet (${nm ? can.why : 'waiting on an earlier match'}): don't pick the Tournament format now.`;
  const lines = roster.sort((a, b) => b.uses - a.uses || a.key.localeCompare(b.key)).map((r) => `- ${r.key}: ${plainMath(r.ball.symbol)} = ${r.ball.name}${r.ball.say ? ` (say: "${r.ball.say}")` : ''} [${r.ball.field}] ${debuted.has(r.key) ? `${r.wins}W-${r.losses}L, ${r.uses} videos` : 'NEW (no published Math duel yet: it may ONLY appear in a Math duel)'}. ${abilityLine(r.ball)}`);
  return `MATH BALL ROSTER (saved; reuse these by key in custom.fighters):
${lines.join('\n')}

MATCHUPS ALREADY USED (never repeat one; the same balls in another mode are fine): ${[...matchups].slice(-150).join(', ') || '(none yet)'}

${tour}

INVENTING NEW BALLS: anything in math is fair game if people recognise it as a thing in math (+, π, sin, ∫, a matrix, the Pythagorean theorem, a prime, a set...), not a bare symbol like ~. When the idea needs a ball that isn't in the roster, add it to custom.newBalls (max 2 per video) and use its key in custom.fighters; it is saved to the roster for future videos. A new ball: { key (snake_case), symbol (markup: x^{2}, F_{n}, sqrt{2}, frac{d}{dx}, Unicode Greek/math characters; max ~8 visible characters), name, field, color (#hex, bright, readable on near-black), concept (what it is and how that shows in its moves), stats { speed 180-420, size 34-60 } (every ball starts at 100 HP), abilities: 1-2 of the pieces below (at least one must deal damage: shot, curve, zone, dash, summon, orbit, beam or drain) with a short name (max 16 chars, a math phrase: "ε closes in", "Tangent line"), passive (optional: regen|armor|thorns|haste|growth, value 0-1, name) }. Abilities must follow from what the thing DOES in math, and be different from how other channels show it. Keep a new ball balanced with the roster (similar damage). A ball DEBUTS only when a Math duel (a plain 1v1, not a tournament match) with it is published; until then it may only appear in Math duel videos, so only invent balls in Math duel videos.
ABILITY PIECES (type: knobs):
${Object.entries(ABILITY_TYPES).filter(([k]) => k !== 'rotate' || seasonOf(channel) > 1).map(([k, v]) => `- ${k}: ${v}; plus name, cd (seconds 1-8), dmg`).join('\n')}${seasonOf(channel) > 1 ? `\n${NEW_BALL_RULE}` : ''}`;
}

/** Saves balls the ideator invented (spec.custom.newBalls) and swaps them for their keys. */
export async function absorbNewBalls(channel: Channel, spec: any, log?: (m: string) => Promise<void>) {
  const c = spec?.custom;
  if (!c || !Array.isArray(c.newBalls) || !c.newBalls.length) return spec;
  const roster = await loadRoster(channel);
  const taken = new Set(roster.map((r) => r.key));
  const rename = new Map<string, string>();
  const added: MathBall[] = [];
  for (const raw of c.newBalls.slice(0, 2)) {
    const clean = cleanBall(raw);
    if (!clean) continue;
    const b = seasonBall(clean, seasonOf(channel));
    // the same thing already in the roster under another key? reuse it
    const same = roster.find((r) => r.ball.name.toLowerCase() === b.name.toLowerCase() || r.ball.symbol === b.symbol);
    if (same) { rename.set(String(raw.key ?? b.key), same.key); continue; }
    let key = b.key; while (taken.has(key)) key = slugKey(`${key}_2`);
    taken.add(key); rename.set(String(raw.key ?? b.key), key);
    added.push({ ...b, key });
  }
  if (added.length) {
    const { error } = await db.from('math_balls').insert(added.map((b) => ({ channel_id: channel.id, key: b.key, ball: b, created_by: 'ideator' })));
    if (error) throw new Error(`Couldn't save new math balls: ${error.message}`);
    await log?.(`New math ball${added.length > 1 ? 's' : ''} saved to the roster: ${added.map((b) => `${plainMath(b.symbol)} (${b.name})`).join(', ')}`);
  }
  const fighters = (Array.isArray(c.fighters) ? c.fighters : []).map((k: unknown) => rename.get(String(k)) ?? String(k));
  const { newBalls, ...rest } = c;
  return { ...spec, custom: { ...rest, fighters } };
}

/**
 * Turns the plan's fighter keys into full balls on the spec (custom.balls, competitors, records), enforces
 * the debut rule and the mode's size, never repeats a matchup, and runs tournaments.
 * Throws if the format can't run with the balls available, so a plan is never silently changed into
 * something its title doesn't describe.
 */
export async function prepareMath(channel: Channel, spec: SimSpec, postId: string, prev?: SimSpec, log?: (m: string) => Promise<void>): Promise<SimSpec> {
  const roster = await loadRoster(channel);
  const byKey = new Map(roster.map((r) => [r.key, r]));
  const past = await pastFights(channel, postId);
  const { debuted, matchups, rec, expected } = summarize(past);
  await syncCounters(channel, roster, rec);
  const c: any = { ...(prev?.custom ?? {}), ...(spec.custom ?? {}) };
  delete c.balls; delete c.bracket; delete c.stage; delete c.records; delete c.result; delete c.tour; delete c.mode; delete c.tournament; delete c.season;
  const mode: string = MODE_BY_FORMAT[spec.template] ?? 'duel';
  let keys: string[] = [...new Set<string>((Array.isArray(c.fighters) ? c.fighters : []).map(String).filter((k: string) => byKey.has(k)))];
  const uses = (k: string) => expected.get(k)?.uses ?? 0;
  const pickFrom = (pool: RosterRow[], exclude: string[]) => pool.filter((r) => !exclude.includes(r.key)).sort((a, b) => uses(a.key) - uses(b.key) || Math.random() - 0.5)[0]?.key;
  const veterans = roster.filter((r) => debuted.has(r.key));
  let bracket: Bracket | undefined, stage = '', tour: Past['tour'] | undefined;

  if (mode === 'tournament') {
    let t = await runningTournament(channel);
    if (!t) {
      if (veterans.length < 8) throw new Error('A tournament needs 8 balls that already had their published 1v1 debut.');
      const pick = keys.filter((k) => debuted.has(k)).slice(0, 8);
      while (pick.length < 8) pick.push(pickFrom(veterans, pick)!);
      const { data: old } = await db.from('series').select('data').eq('channel_id', channel.id).eq('kind', 'tournament');
      const season = seasonOf(channel), count = ((old ?? []) as any[]).filter((x) => (x.data?.season ?? 1) === season).length;
      const s = await startSeries(channel, { kind: 'tournament', title: `Tournament #${count + 1}`, format_id: 'math_tournament', total_episodes: 7, data: { slots: pick, ...(season > 1 ? { season } : {}) } });
      t = { id: s.id, title: s.title, slots: pick, s };
      await log?.(`New ${s.title}: ${pick.map((k) => plainMath(byKey.get(k)!.ball.symbol)).join(', ')}`);
    }
    const now = tournamentNow(t, past);
    if (!now.next) throw new Error('The tournament\'s next match is waiting on an earlier match.');
    const can = await canContinue(channel, t.s, postId);
    if (!can.ok) throw new Error(`${t.title} can't continue right now (${can.why}).`);
    await attachEpisode(postId, t.id);
    keys = [...now.next.sides];
    tour = { id: t.id, round: now.next.round, index: now.next.index };
    stage = now.next.round === 'f' ? 'FINAL' : `${ROUND_LABEL[now.next.round]} · MATCH ${now.next.index + 1}`;
    // the bracket on screen also shows queued matches (they air before this one); mathBeforePublish re-checks it
    bracket = { slots: t.slots.map((k) => ({ s: byKey.get(k)?.ball.symbol ?? '?', c: byKey.get(k)?.ball.color ?? '#888888' })), results: tournamentNow(t, past, PASSED).results, match: { round: now.next.round, index: now.next.index } };
  } else if (mode === 'boss' || mode === 'ffa') {
    // only balls that already debuted in a published 1v1 (owner rule)
    const dropped = keys.filter((k) => !debuted.has(k));
    keys = keys.filter((k) => debuted.has(k)).slice(0, 4);
    if (dropped.length) await log?.(`Left out ${dropped.map((k) => plainMath(byKey.get(k)?.ball.symbol ?? k)).join(', ')}: a ball's first video has to be a 1v1.`);
    while (keys.length < 3) { const v = pickFrom(veterans, keys); if (!v) throw new Error('Not enough balls have had their published 1v1 debut for this format yet.'); keys.push(v); }
  } else {
    keys = keys.slice(0, 2);
    while (keys.length < 2) keys.push(pickFrom(roster, keys)!);
  }
  if (mode !== 'tournament') {
    // never repeat a matchup: swap the last fighter for the least-used allowed ball that makes a new one
    const pool = mode === 'duel' ? roster : veterans;
    let tries = 0;
    while (matchups.has(matchKey(keys, mode)) && tries++ < roster.length) {
      const alt = pool.filter((r) => !keys.includes(r.key)).sort((a, b) => uses(a.key) - uses(b.key) || Math.random() - 0.5).find((r) => !matchups.has(matchKey([...keys.slice(0, -1), r.key], mode)));
      if (!alt) break;
      await log?.(`${keys.map((k) => plainMath(byKey.get(k)!.ball.symbol)).join(' vs ')} was already used; swapped in ${plainMath(alt.ball.symbol)}.`);
      keys = [...keys.slice(0, -1), alt.key];
    }
  }
  const balls = keys.map((k) => byKey.get(k)!.ball);
  const records = Object.fromEntries(keys.map((k) => [k, { w: expected.get(k)?.w ?? 0, l: expected.get(k)?.l ?? 0 }]));
  return {
    ...spec,
    competitors: balls.map((b) => ({ label: plainMath(b.symbol).slice(0, 14), color: b.color })),
    custom: { ...c, ...(seasonOf(channel) > 1 ? { season: seasonOf(channel) } : {}), fighters: keys, balls, records, ...(bracket ? { bracket, stage, tour } : {}) },
  };
}

/**
 * After a video passes review: saves its result on the post. It counts toward records, debuts and the
 * tournament only once it is published (mathPublished).
 */
export async function recordMath(_channel: Channel, spec: SimSpec, winner: string | null, postId: string) {
  await db.from('posts').update({ spec: { ...spec, custom: { ...(spec.custom ?? {}), result: winner } } }).eq('id', postId);
}

const sameRec = (a: { w?: number; l?: number } | undefined, b: { w: number; l: number }) => (a?.w ?? 0) === b.w && (a?.l ?? 0) === b.l;

/**
 * Right before a Math War video posts: are its on-screen numbers (the winner's record, the bracket) still
 * what the published videos say? It was made assuming the videos queued before it would post; if one of
 * them failed or was removed, returns the corrected spec so the video can be re-rendered (same seed, so
 * the same fight). Returns null when the video is already right.
 */
export async function mathBeforePublish(channel: Channel, spec: SimSpec, postId: string): Promise<SimSpec | null> {
  const c: any = spec.custom ?? {};
  if (!MODE_BY_FORMAT[spec.template] || !Array.isArray(c.fighters)) return null;
  const past = await pastFights(channel, postId, seasonOfSpec(spec));
  const rec = tally(past, PUBLISHED);
  const keys: string[] = c.fighters.map(String);
  const truth = Object.fromEntries(keys.map((k) => [k, { w: rec.get(k)?.w ?? 0, l: rec.get(k)?.l ?? 0 }]));
  const wi = c.result ? (spec.competitors ?? []).findIndex((x) => x.label === c.result) : -1;
  // only the winner's record is drawn; challengers who beat the boss win as a team, so each of theirs is
  const shown = wi < 0 ? [] : MODE_BY_FORMAT[spec.template] === 'boss' && wi > 0 ? keys.slice(1) : [keys[wi]];
  let stale = shown.some((k) => !sameRec(c.records?.[k], truth[k]));
  let bracket = c.bracket;
  if (bracket && c.tour?.id) {
    const { data: s } = await db.from('series').select('id,data').eq('id', c.tour.id).maybeSingle();
    const slots = (s as any)?.data?.slots;
    if (Array.isArray(slots)) {
      const results = tournamentNow({ id: c.tour.id, slots }, past, PUBLISHED).results;
      if (JSON.stringify(results) !== JSON.stringify(bracket.results)) { bracket = { ...bracket, results }; stale = true; }
    }
  }
  return stale ? { ...spec, custom: { ...c, records: truth, ...(bracket ? { bracket } : {}) } } : null;
}

/** After a Math War video is published: update the roster's records and finish the tournament if this was the final. */
export async function mathPublished(channel: Channel) {
  const past = await pastFights(channel);
  await syncCounters(channel, await loadRoster(channel), tally(past, PUBLISHED));
  const t = await runningTournament(channel);
  if (t) {
    const { champion } = tournamentNow(t, past);
    if (champion) await finishSeries(t.id, { ...t.s.data, champion });
  }
  await syncSeason(channel); // the final just posted? the channel restarts now, before the next video is due
}
