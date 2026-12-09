import { db, type Channel } from '../db.js';
import type { SimSpec } from '../render/types.js';
import { plainMath } from '../render/math-glyph.js';
import type { Bracket } from '../render/math-duel.js';
import { ABILITY_TYPES, abilityLine, cleanBall, SEED_BALLS, slugKey, type MathBall } from './roster.js';

/**
 * Math War roster storage (table math_balls) and the rules around it:
 * - the roster is seeded with SEED_BALLS the first time a math channel needs it;
 * - balls the ideator invents (spec.custom.newBalls) are saved and reused in later videos;
 * - a matchup never repeats (owner's channel twist), checked against style.math.matchups;
 * - tournaments: 8 balls, QF -> SF -> Final, one match per video (style.math.tournament);
 * - wins/losses/uses are recorded when a video passes review.
 */
export interface RosterRow { key: string; ball: MathBall; wins: number; losses: number; uses: number; created_by: string }
export interface Tournament { id: number; slots: string[]; results: Bracket['results']; pending: { round: 'qf' | 'sf' | 'f'; index: number; postId: string } | null; done: boolean; champion?: string }
interface MathState { matchups: string[]; tournament?: Tournament | null; tournaments?: number }

const stateOf = (channel: Channel): MathState => {
  const m = (channel.style as any)?.math ?? {};
  return { matchups: Array.isArray(m.matchups) ? m.matchups : [], tournament: m.tournament ?? null, tournaments: Number(m.tournaments ?? 0) };
};
async function saveState(channel: Channel, st: MathState) {
  const { data } = await db.from('channels').select('style').eq('id', channel.id).single();
  const style = { ...((data as any)?.style ?? channel.style ?? {}), math: { ...st, matchups: st.matchups.slice(-3000) } };
  await db.from('channels').update({ style }).eq('id', channel.id);
  channel.style = style;
}

export async function loadRoster(channel: Channel): Promise<RosterRow[]> {
  const { data, error } = await db.from('math_balls').select('key,ball,wins,losses,uses,created_by').eq('channel_id', channel.id).eq('active', true);
  if (error) throw new Error(`Roster unavailable: ${error.message}`);
  if (data?.length) return data.map((r: any) => ({ ...r, ball: cleanBall(r.ball) })).filter((r: any) => r.ball) as RosterRow[];
  const rows = SEED_BALLS.map((b) => ({ channel_id: channel.id, key: b.key, ball: b, created_by: 'seed' }));
  await db.from('math_balls').upsert(rows, { onConflict: 'channel_id,key', ignoreDuplicates: true });
  return SEED_BALLS.map((b) => ({ key: b.key, ball: b, wins: 0, losses: 0, uses: 0, created_by: 'seed' }));
}

export const MODE_BY_FORMAT: Record<string, string> = { math_duel: 'duel', math_boss: 'boss', math_ffa: 'ffa', math_tournament: 'tournament' };
const matchKey = (keys: string[], mode: string) => `${mode === 'duel' || mode === 'tournament' ? 'duel' : mode}:${(mode === 'boss' ? [keys[0], ...keys.slice(1).sort()] : [...keys].sort()).join('|')}`;

function nextMatch(t: Tournament): { round: 'qf' | 'sf' | 'f'; index: number; sides: [string, string] } | null {
  if (t.done || t.pending) return null;
  const qfW = (i: number) => (t.results.qf[i] == null ? null : t.slots[i * 2 + t.results.qf[i]!]);
  const sfW = (i: number) => { const r = t.results.sf[i]; if (r == null) return null; return r === 0 ? qfW(i * 2) : qfW(i * 2 + 1); };
  for (let i = 0; i < 4; i++) if (t.results.qf[i] == null) return { round: 'qf', index: i, sides: [t.slots[i * 2], t.slots[i * 2 + 1]] };
  for (let i = 0; i < 2; i++) if (t.results.sf[i] == null) return { round: 'sf', index: i, sides: [qfW(i * 2)!, qfW(i * 2 + 1)!] };
  if (t.results.f == null) return { round: 'f', index: 0, sides: [sfW(0)!, sfW(1)!] };
  return null;
}
const ROUND_LABEL = { qf: 'QUARTERFINAL', sf: 'SEMIFINAL', f: 'FINAL' } as const;

/**
 * Which Math War formats can run right now (owner rule: a ball debuts in a 1v1 first). The ideator only
 * picks from these, so a plan never promises a boss fight or a bracket that the video can't show.
 */
export async function mathAvailable(channel: Channel): Promise<Set<string>> {
  const roster = await loadRoster(channel);
  const st = stateOf(channel);
  const debuted = new Set([...roster.filter((r) => r.uses > 0).map((r) => r.key), ...st.matchups.filter((m) => m.startsWith('duel:')).flatMap((m) => m.slice(5).split('|'))]);
  const ok = new Set(['math_duel']);
  if (debuted.size >= 3) { ok.add('math_boss'); ok.add('math_ffa'); }
  const t = st.tournament;
  if (t && !t.done ? !!nextMatch(t) : debuted.size >= 8) ok.add('math_tournament');
  return ok;
}

/** The roster block for the ideator's prompt: every ball with its abilities and record, plus the rules. */
export async function rosterPrompt(channel: Channel): Promise<string> {
  const roster = await loadRoster(channel);
  const st = stateOf(channel);
  const t = st.tournament;
  const nm = t ? nextMatch(t) : null;
  const byKey = new Map(roster.map((r) => [r.key, r.ball]));
  const nameOf = (k: string) => (byKey.get(k) ? `${plainMath(byKey.get(k)!.symbol)} (${k})` : k);
  const tour = !t || t.done
    ? `TOURNAMENT: none running. To START one (Tournament format), set custom.fighters to 8 roster keys that already had their 1v1 debut, in seeding order (1v8 style: strong vs weak, rivals in different halves); this video plays quarterfinal 1 (fighters[0] vs fighters[1]).${t?.champion ? ` Last champion: ${nameOf(t.champion)}.` : ''}`
    : nm ? `TOURNAMENT #${t.id} IN PROGRESS: next match is ${ROUND_LABEL[nm.round]} ${nm.round === 'f' ? '' : `${nm.index + 1} `}- ${nameOf(nm.sides[0])} vs ${nameOf(nm.sides[1])}. A Tournament video plays this match (fighters are filled in automatically): write its title about this exact match.`
      : `TOURNAMENT #${t.id} IN PROGRESS but its next match is waiting for an earlier match's result: don't pick the Tournament format now.`;
  const debuted = new Set([...roster.filter((r) => r.uses > 0).map((r) => r.key), ...st.matchups.filter((m) => m.startsWith('duel:')).flatMap((m) => m.slice(5).split('|'))]);
  const lines = roster.sort((a, b) => b.uses - a.uses || a.key.localeCompare(b.key)).map((r) => `- ${r.key}: ${plainMath(r.ball.symbol)} = ${r.ball.name} [${r.ball.field}] ${debuted.has(r.key) ? `${r.wins}W-${r.losses}L, ${r.uses} videos` : 'NEW (not debuted: its first video must be a Math duel)'}. ${abilityLine(r.ball)}`);
  return `MATH BALL ROSTER (saved; reuse these by key in custom.fighters):
${lines.join('\n')}

MATCHUPS ALREADY USED (never repeat one; the same balls in another mode are fine): ${st.matchups.slice(-150).join(', ') || '(none yet)'}

${tour}

INVENTING NEW BALLS: anything in math is fair game if people recognise it as a thing in math (+, π, sin, ∫, a matrix, the Pythagorean theorem, a prime, a set...), not a bare symbol like ~. When the idea needs a ball that isn't in the roster, add it to custom.newBalls (max 2 per video) and use its key in custom.fighters; it is saved to the roster for future videos. A new ball: { key (snake_case), symbol (markup: x^{2}, F_{n}, sqrt{2}, frac{d}{dx}, Unicode Greek/math characters; max ~8 visible characters), name, field, color (#hex, bright, readable on near-black), concept (what it is and how that shows in its moves), stats { speed 180-420, size 34-60 } (every ball starts at 100 HP), abilities: 1-2 of the pieces below (at least one must deal damage: shot, curve, zone, dash, summon, orbit, beam or drain) with a short name (max 16 chars, a math phrase: "ε closes in", "Tangent line"), passive (optional: regen|armor|thorns|haste|growth, value 0-1, name) }. Abilities must follow from what the thing DOES in math, and be different from how other channels show it. Keep a new ball balanced with the roster (similar damage). A NEW ball always debuts in a 1v1 Math duel; only invent balls in Math duel videos.
ABILITY PIECES (type: knobs):
${Object.entries(ABILITY_TYPES).map(([k, v]) => `- ${k}: ${v}; plus name, cd (seconds 1-8), dmg`).join('\n')}`;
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
    const b = cleanBall(raw);
    if (!b) continue;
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
 * Turns the plan's fighter keys into full balls on the spec (custom.balls, competitors), enforces the mode's
 * size, never repeats a matchup, and runs tournaments. prev: the spec before a revision (keeps its fighters).
 */
export async function prepareMath(channel: Channel, spec: SimSpec, postId: string, prev?: SimSpec, log?: (m: string) => Promise<void>): Promise<SimSpec> {
  const roster = await loadRoster(channel);
  const byKey = new Map(roster.map((r) => [r.key, r]));
  const st = stateOf(channel);
  const c: any = { ...(prev?.custom ?? {}), ...(spec.custom ?? {}) };
  delete c.balls; delete c.bracket; delete c.stage; delete c.records;
  let mode: string = MODE_BY_FORMAT[spec.template] ?? 'duel';
  let template = spec.template;
  // a ball's first video is always a 1v1 (owner, Dec 7): other formats only use balls that already debuted
  const debuted = new Set([...roster.filter((r) => r.uses > 0).map((r) => r.key), ...st.matchups.filter((m) => m.startsWith('duel:')).flatMap((m) => m.slice(5).split('|'))]);
  const veteran = (exclude: string[]) => roster.filter((r) => debuted.has(r.key) && !exclude.includes(r.key)).sort((a, b) => a.uses - b.uses || Math.random() - 0.5)[0]?.key;
  let keys: string[] = (Array.isArray(c.fighters) ? c.fighters : []).map(String).filter((k: string) => byKey.has(k));
  keys = [...new Set(keys)];
  const leastUsed = (exclude: string[]) => roster.filter((r) => !exclude.includes(r.key)).sort((a, b) => a.uses - b.uses || Math.random() - 0.5)[0]?.key;
  let bracket: Bracket | undefined, stage = '';

  if (mode === 'tournament') {
    let t = st.tournament && !st.tournament.done ? st.tournament : null;
    // a revision of the same post keeps the match it already reserved
    if (t?.pending && t.pending.postId === postId) t = { ...t, pending: null };
    if (!t && debuted.size < 8) { mode = 'duel'; template = 'math_duel'; await log?.('A tournament needs 8 balls that already had their 1v1 debut; making a Math duel instead.'); }
    else if (!t) {
      const pick = keys.filter((k) => debuted.has(k)).slice(0, 8);
      while (pick.length < 8) pick.push(veteran(pick)!);
      t = { id: (st.tournaments ?? 0) + 1, slots: pick, results: { qf: [null, null, null, null], sf: [null, null], f: null }, pending: null, done: false };
      st.tournaments = t.id;
      await log?.(`New tournament #${t.id}: ${pick.map((k) => plainMath(byKey.get(k)!.ball.symbol)).join(', ')}`);
    }
    const nm = t ? nextMatch(t) : null;
    if (mode !== 'tournament') { /* fell back to a duel above */ }
    else if (t && nm) {
      keys = [...nm.sides];
      t.pending = { round: nm.round, index: nm.index, postId };
      st.tournament = t;
      stage = nm.round === 'f' ? 'FINAL' : `${ROUND_LABEL[nm.round]} · MATCH ${nm.index + 1}`;
      bracket = { slots: t.slots.map((k) => ({ s: byKey.get(k)?.ball.symbol ?? '?', c: byKey.get(k)?.ball.color ?? '#888888' })), results: t.results, match: { round: nm.round, index: nm.index } };
    } else { mode = 'duel'; template = 'math_duel'; await log?.('The tournament\'s next match is waiting on an earlier result, so this video is a Math duel.'); }
  }

  if (mode === 'boss' || mode === 'ffa') {
    keys = keys.filter((k) => debuted.has(k));
    while (keys.length < 3) { const v = veteran(keys); if (!v) break; keys.push(v); }
    if (keys.length < 3) { mode = 'duel'; template = 'math_duel'; keys = (Array.isArray(c.fighters) ? c.fighters : []).map(String).filter((k: string) => byKey.has(k)); await log?.('Not enough balls have had their 1v1 debut yet for this format; making a Math duel instead.'); }
  }
  const want = mode === 'duel' || mode === 'tournament' ? [2, 2] : mode === 'boss' ? [3, 4] : [3, 4];
  keys = keys.slice(0, want[1]);
  while (keys.length < want[0]) keys.push(leastUsed(keys)!);
  const sameAsBefore = !!prev && JSON.stringify((prev.custom as any)?.fighters ?? []) === JSON.stringify(keys);
  if (mode !== 'tournament' && !sameAsBefore) {
    // never repeat a matchup: swap the last fighter for the least-used ball that makes a new one
    let tries = 0;
    while (st.matchups.includes(matchKey(keys, mode)) && tries++ < roster.length) {
      const alt = roster.filter((r) => !keys.includes(r.key)).sort((a, b) => a.uses - b.uses || Math.random() - 0.5).find((r) => !st.matchups.includes(matchKey([...keys.slice(0, -1), r.key], mode)));
      if (!alt) break;
      await log?.(`${keys.map((k) => plainMath(byKey.get(k)!.ball.symbol)).join(' vs ')} was already used; swapped in ${plainMath(alt.ball.symbol)}.`);
      keys = [...keys.slice(0, -1), alt.key];
    }
  }
  const mk = matchKey(keys, mode);
  if (!st.matchups.includes(mk)) st.matchups.push(mk);
  await saveState(channel, st);

  const balls = keys.map((k) => byKey.get(k)!.ball);
  const records = Object.fromEntries(keys.map((k) => [k, { w: byKey.get(k)!.wins, l: byKey.get(k)!.losses }]));
  return {
    ...spec, template,
    competitors: balls.map((b) => ({ label: plainMath(b.symbol).slice(0, 14), color: b.color })),
    custom: { ...c, mode: undefined, tournament: undefined, fighters: keys, balls, records, ...(bracket ? { bracket, stage } : {}) },
  };
}

/** After a video passes review: records wins/losses/uses and advances the tournament. */
export async function recordMath(channel: Channel, spec: SimSpec, winner: string | null, postId: string) {
  const keys: string[] = (spec.custom as any)?.fighters ?? [];
  const balls: MathBall[] = (spec.custom as any)?.balls ?? [];
  if (!keys.length) return;
  const wi = winner ? balls.findIndex((b) => plainMath(b.symbol).slice(0, 14) === winner) : -1;
  const { data } = await db.from('math_balls').select('key,wins,losses,uses').eq('channel_id', channel.id).in('key', keys);
  // Boss fight: the challengers are one team, so if any of them wins they all get the win
  const won = (i: number) => (spec.template === 'math_boss' && wi > 0 ? i > 0 : i === wi);
  for (const r of (data ?? []) as any[]) {
    const i = keys.indexOf(r.key);
    await db.from('math_balls').update({ uses: r.uses + 1, wins: r.wins + (won(i) ? 1 : 0), losses: r.losses + (wi >= 0 && !won(i) ? 1 : 0), updated_at: new Date().toISOString() }).eq('channel_id', channel.id).eq('key', r.key);
  }
  const st = stateOf(channel);
  const t = st.tournament;
  if (spec.template === 'math_tournament' && t?.pending?.postId === postId && wi >= 0) {
    const { round, index } = t.pending;
    if (round === 'qf') t.results.qf[index] = wi as 0 | 1;
    else if (round === 'sf') t.results.sf[index] = wi as 0 | 1;
    else { t.results.f = wi as 0 | 1; t.done = true; t.champion = keys[wi]; }
    t.pending = null;
    await saveState(channel, st);
  }
}

/** A failed/dropped video releases the tournament match it reserved. */
export async function releaseMath(channel: Channel, postId: string) {
  const st = stateOf(channel);
  if (st.tournament?.pending?.postId === postId) { st.tournament.pending = null; await saveState(channel, st); }
}
