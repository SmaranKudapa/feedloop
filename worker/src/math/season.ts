import { TEAM_WIN } from './texts.js';
import { db, Run, type Channel } from '../db.js';
import type { FormatDef } from '../formats/index.js';
import { plainMath } from '../render/math-glyph.js';
import { EXTRA_KNOBS, SEED_BALLS, seasonBall, type MathBall } from './roster.js';

/**
 * The Math War restart (owner, Dec 23 2026): once the tournament below is over, the channel starts again as
 * "season 2": one attack per ball (moves2.ts), every record back to 0-0, every ball debuts again, matchups and
 * tournament numbers start over, titles and captions in plain English, and a slightly different look.
 *
 * Everything is worked out from the posts of the current season (spec.custom.season, missing = 1), so nothing old
 * is deleted: setting the season back to 1 brings back the old moves, look, titles and records.
 * State: channels.style.math.season = { n, startedAt, roster }. To go back: set n to 1 (keep the object, so it
 * doesn't restart again). Queued videos of the other season are remade by themselves (syncSeason).
 */
export const RESTART_AFTER = 'Tournament #2';

export interface SeasonState { n: number; startedAt?: string; roster?: number }
export const seasonState = (channel: Pick<Channel, 'style'>): SeasonState | undefined => (channel.style as any)?.math?.season;
export const seasonOf = (channel: Pick<Channel, 'style'>): number => (Number(seasonState(channel)?.n) >= 2 ? 2 : 1);
export const seasonOfSpec = (spec: any): number => (Number(spec?.custom?.season) >= 2 ? 2 : 1);

/** Saves the season on the channel (fresh copy of the style, so nothing saved meanwhile is lost). */
async function save(channel: Channel, st: SeasonState) {
  const { data, error } = await db.from('channels').select('style').eq('id', channel.id).single();
  if (error) throw new Error(`Couldn't read the channel: ${error.message}`);
  const style = (data as any)?.style ?? {};
  const next = { ...style, math: { ...(style.math ?? {}), season: st } };
  const { error: e2 } = await db.from('channels').update({ style: next }).eq('id', channel.id);
  if (e2) throw new Error(`Couldn't save the season: ${e2.message}`);
  channel.style = next;
}

/**
 * Runs every tick and right after a Math War video is published. Starts season 2 when the tournament is done,
 * keeps the saved roster (shown on the dashboard) on the season's moves, and sends queued videos of the other
 * season back to be remade, so the first video after the final is already the new kind.
 */
export async function syncSeason(channel: Channel) {
  let st = seasonState(channel);
  if (!st) {
    const { data } = await db.from('series').select('status').eq('channel_id', channel.id).eq('kind', 'tournament').eq('title', RESTART_AFTER).limit(1);
    if ((data as any[] | null)?.[0]?.status !== 'done') return;
    st = { n: 2, startedAt: new Date().toISOString(), roster: 1 };
    await save(channel, st);
    const run = await Run.start('strategist', channel.id, null, 'Restarting Math War');
    await run.ok(`${RESTART_AFTER} is over, so Math War starts again: one attack per ball, records back to 0-0, plain-English titles and the new look. The Growth tab compares it with before.`);
  }
  const n = seasonOf(channel);
  if ((st.roster ?? 1) !== n) {
    for (const b of SEED_BALLS) {
      const { error } = await db.from('math_balls').update({ ball: seasonBall(b, n) }).eq('channel_id', channel.id).eq('key', b.key).eq('created_by', 'seed');
      if (error) throw new Error(`Couldn't update the roster: ${error.message}`);
    }
    await save(channel, { ...st, roster: n });
  }
  const { data: waiting } = await db.from('posts').select('id,title,spec').eq('channel_id', channel.id).eq('status', 'scheduled');
  for (const p of (waiting ?? []) as any[]) {
    if (!String(p.spec?.template ?? '').startsWith('math_') || seasonOfSpec(p.spec) === n) continue;
    await db.from('posts').update({ status: 'queued', scheduled_for: null, video_url: null, thumbnail_url: null, reviewed_at: null, series_id: null, episode: null, spec: null, priority: 5, locked_by: null }).eq('id', p.id).eq('status', 'scheduled');
  }
}

// ---------------------------------------------------------------- before / after
/** One video's numbers when it was a week old. s = season, v = views, l = likes, c = comments, w = % watched, g = subs gained, d = its age in days when read. */
export interface Snap { s: number; at: string; v: number; l: number; c: number; w: number | null; g: number | null; d: number }
const WEEK = 7 * 86400_000;
/** Saves every video's numbers once, when it turns 7 days old, so old and new videos are compared at the same age
 *  (videos already older than that when this started are read as they are; views have mostly settled by then). */
export async function trackSeason(channel: Channel) {
  const key = `season_track:${channel.id}`;
  const { data: row, error: e0 } = await db.from('worker_state').select('value').eq('key', key).maybeSingle();
  if (e0) throw new Error(e0.message); // never start over from an empty record because one read failed
  const videos: Record<string, Snap> = { ...((row as any)?.value?.videos ?? {}) };
  const { data, error } = await db.from('publications').select('post_id,published_at,stats_at,views,likes,comments,avg_view_pct,subs_gained,posts!inner(spec)')
    .eq('channel_id', channel.id).eq('platform', 'youtube').eq('status', 'published').lte('published_at', new Date(Date.now() - WEEK).toISOString()).order('published_at', { ascending: false }).limit(300);
  if (error) throw new Error(error.message);
  let added = 0;
  for (const p of (data ?? []) as any[]) {
    const age = Date.parse(p.stats_at ?? '') - Date.parse(p.published_at);
    if (videos[p.post_id] || !(age >= WEEK)) continue; // wait for numbers read after its first week
    videos[p.post_id] = { s: seasonOfSpec(p.posts?.spec), at: p.published_at, v: Number(p.views) || 0, l: Number(p.likes) || 0, c: Number(p.comments) || 0, w: p.avg_view_pct == null ? null : Number(p.avg_view_pct), g: p.subs_gained == null ? null : Number(p.subs_gained), d: +(age / 86400_000).toFixed(1) };
    added++;
  }
  if (added || !row) await db.from('worker_state').upsert({ key, value: { after: RESTART_AFTER, videos }, updated_at: new Date().toISOString() });
}

// ---------------------------------------------------------------- titles and captions in plain English
const NAMES: [string, string][] = [['sin(x)', 'sine'], ['cos(x)', 'cosine'], ['tan(x)', 'tangent'], ['sin', 'sine'], ['cos', 'cosine'], ['tan', 'tangent'], ['ln', 'the natural log'], ['e^x', 'e to the x'], ['x^2', 'x squared'], ['x^3', 'x cubed'], ['sqrt(x)', 'the square root'], ['±', 'plus or minus '], ['≤', 'at most'], ['≥', 'at least'], ['≠', 'is not'], ['²', ' squared'], ['³', ' cubed'], ['√', 'the square root of '], ['ε', 'epsilon'], ['°', ' degrees']];
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Swaps every math symbol for how people say it ("Can d/dx beat eˣ?" -> "Can the derivative beat e to the x?"). One pass, longest symbol first. */
export function plainEnglish(text: string, balls: MathBall[]): string {
  const said = new Map<string, string>();
  for (const [k, v] of [...balls.map((b): [string, string] => [plainMath(b.symbol), seasonBall(b, 2).say ?? b.name]), ...NAMES]) if (k && !said.has(k) && k !== 'mod' && k !== 'log') said.set(k, v);
  const alt = [...said.keys()].sort((a, b) => b.length - a.length).map((k) => {
    if ('²³√±°≤≥≠'.includes(k)) return esc(k);
    // whole symbols only: "e" never touches a word or "e.g.", "0" never touches 100, "−" never touches "1-0"
    const latin = /^[\x00-\x7f]+$/.test(k);
    return `(?<![\\p{L}\\p{N}^/${latin ? "\\-'’" : ''}])${esc(k)}(?![\\p{L}\\p{N}^/]${latin ? "|[-!][\\p{L}\\p{N}]|\\.[\\p{L}\\p{N}]|['’](?!s\\b)" : ''})`;
  }).join('|');
  // a name that is already in words stays as it is: the "e" in "e to the x" is not Euler's number
  const spoken = [...new Set([...said.values()].filter((v) => /\s/.test(v)))].sort((a, b) => b.length - a.length).map(esc).join('|');
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${spoken}|e to the(?= (?:power|minus|negative|[a-z](?![\\p{L}]))))(?![\\p{L}\\p{N}])|(?:\\b(the|a|an|one|this|that|our|every|which)(\\s+))?(${alt})`, 'giu');
  return text.replace(re, (m: string, art: string | undefined, gap: string | undefined, k: string | undefined, at: number) => {
    if (!k) return m;
    const v = said.get(k);
    if (v == null) return m; // the case differs ("E", "Sin"): a word or a name, not the symbol
    const start = !art && /(^|[.?!]\s+|\n\s*)$/.test(text.slice(0, at));
    return art ? art + gap + v.replace(/^the /, '') : start ? v[0].toUpperCase() + v.slice(1) : v;
  }).replace(/[ \t]{2,}/g, ' ').replace(/ ([?!,.:;])/g, '$1');
}
/** Math symbols still left in a title or caption. */
export const symbolsIn = (text: string) => [...new Set(text.match(/[\u0370-\u03ff\u2070-\u209f\u2100-\u214f\u2200-\u22ff²³¹×÷±√ℱℒ]|\b[a-z]\/[a-z]+\b|\^/gu) ?? [])];

// ---------------------------------------------------------------- what the agents are told in season 2
const TITLES = 'TITLE, CAPTION and HOOK are in PLAIN ENGLISH, never math symbols: write the name given as "say" in the roster ("the derivative", not d/dx; "e to the x", not eˣ; "sine", not sin x; "infinity", not ∞), so people can find the video by searching. The symbols only appear on the balls themselves.';
const COMMON = `Math balls fight on a coordinate plane until one is left; every ball starts at 100 HP. EVERY BALL HAS EXACTLY ONE ATTACK, which is what that thing does in math. Fighters come from the MATH BALL ROSTER by key in custom.fighters. No competitors needed (they come from the fighters). The channel started over: records, debuts and used matchups count only videos made since then. Never repeat a matchup from the list (one from before the restart may come back). The hook is the TITLE idea only (nothing but the header, HP bars with one short explanation each, attack-name chips and the result is on screen). ${TITLES} The title and caption may only name the fighters in the video, may only describe an attack a fighter really has, and only mention a boss, a group or a bracket stage when this format shows it. Don't mention a season, restart or reset. durationSec 25-40 (the fight is tuned to end by knockout at ~80% of it, close).`;
/** The house style up to the winner screen; what comes after it differs (a tournament match goes on to the bracket). */
const HOUSE = [
  'Math War house style (owner\'s choices, Dec 2026). A very dark green chalkboard; the arena is dark green graph paper with chalk-white x/y axes and tick numbers (-4..4).',
  'Balls are dark discs with a neon rim, a thin second ring inside it, and their math symbol in a math font. They glide and bounce like billiard balls, and turn toward each other when nobody has been hurt for a moment (on purpose: HP keeps moving); every ball starts at 100 HP (only a Boss fight boss has more).',
  'Header at the top: the fighters\' icons with their names and VS. Under the arena: one row per fighter with its icon, an HP bar and "hp/max"; above each bar its ONE attack is explained in a few words (e.g. "Tangent line: burns along the enemy\'s own slope") and lights up when it fires. Each ball having a single attack that it repeats is on purpose (owner, Dec 23). Every hit has a hit sound.',
  'When a ball attacks, a small chip with the attack\'s name pops above it (under it at the top wall) for about a second. Damage numbers pop in the attacker\'s colour and stack instead of overlapping. Numbers carried by shots show how strong they are compared with each other; the damage dealt is scaled, so the two numbers differ on purpose.',
  'GRAPH ATTACKS: the ball\'s OWN function drawn as a real graph on the axes, which may be negated, flipped, stretched or shifted so it passes through the enemy: a downward parabola or a shifted hyperbola is CORRECT. Graphs carry NO equation label on purpose. Dashed asymptote lines move with the graph.',
  'Other attacks: shots (some carry numbers, e.g. Fibonacci 1, 1, 2, 3, 5, 8), a derivative\'s line lying along the enemy\'s path, an integral filling the area under a curve with bars, a limit\'s circle closing in, a triangle closing in, a square that stretches, a loop the enemy can\'t leave, circles that pull the enemy in, i turning the enemy 90° around the origin and Euler\'s identity 180° (a shaded sector shows the turn), satellites on a circle or a figure eight, a right triangle whose long side hits, straight lines across the arena, an opening angle, dashes, numbered minions, shots that wrap around the edges, split into smaller copies or grow in flight, and a tether that takes HP away.',
  '"FIGHT!" flashes over the first second while the balls already move. A knocked-out ball bursts into particles, its icons dim and its HP bar drains to 0. The end: the arena darkens, the winning ball, "WINS" and its win-loss RECORD in big numbers (including this fight; records restarted from 0-0, so small numbers are right)',
].join(' ');
const DESIGN = HOUSE + ', and the video ends ~2.8 s after the knockout.';
const TEXT: Record<string, { guide: string; design: string }> = {
  math_duel: {
    guide: `${COMMON} custom.fighters = 2 keys. The core of the channel and the ONLY format where a ball debuts (its first published video since the channel started over must be a Math duel, not a tournament match), so famous balls debut again here: bring the most recognisable ones back first. When the idea needs a ball that isn't in the roster, invent it in custom.newBalls (max 2). Pick matchups with a math story people get instantly: rivals (sine vs cosine, the derivative vs the integral), a famous clash (pi vs Euler's number, zero vs infinity), opposites, an underdog. Title e.g. "Can the derivative beat e to the x?".`,
    design: 'Two balls, 1v1. ' + DESIGN,
  },
  math_boss: {
    guide: `${COMMON} custom.fighters = 3-4 keys: fighters[0] is the BOSS (bigger, more HP than the 100 the challengers start with), the rest team up against it. Only balls that already debuted can appear (balls marked NEW in the roster are not allowed here). Pick a boss people see as overpowered and challengers with a reason to team up. Title e.g. "Can sine, cosine and tangent take down infinity?".`,
    design: 'Boss fight: the first fighter is the boss, drawn bigger with much more HP than the 100 the 2-3 challengers start with (the owner\'s exception); the challengers team up on it and share the win. Its header icon is biggest. ' + DESIGN + TEAM_WIN,
  },
  math_ffa: {
    guide: `${COMMON} custom.fighters = 3-4 keys, everyone for themselves. Only balls that already debuted can appear (balls marked NEW in the roster are not allowed here). Pick a group with a theme viewers argue about: a family (sine, cosine and tangent; addition, subtraction, multiplication and division), or a "which is the strongest" question. Title e.g. "Which is the strongest: pi, zero or infinity?".`,
    design: 'Free-for-all: 3-4 balls, each for itself; balls also hit each other, the last one standing wins. ' + DESIGN,
  },
  math_tournament: {
    guide: `${COMMON} One match of an 8-ball bracket per video (quarterfinals, semifinals, final), shown with a stage label and the bracket at the end. A tournament is a SERIES: its matches post in order, one at a time, mixed with other videos (never two matches in a row, at most one match per day), so this format is only offered when the next match can be made. See the TOURNAMENT note under the roster: the match is picked automatically; to start a new tournament give custom.fighters 8 keys of balls that already debuted, in seeding order. Write the title about the exact match and stage, e.g. "Quarterfinal 3: Can the square root beat pi?".`,
    design: 'Tournament: a 1v1 match from an 8-ball bracket, with a stage chip above the header (e.g. "QUARTERFINAL · MATCH 3", "SEMIFINAL · MATCH 1", "FINAL"). After the winner screen the bracket replaces the arena: QF → SEMI → FINAL → CHAMP columns, earlier winners filled in, this match\'s winner fading into its next slot, empty slots shown as dashed circles with "?". The video ends on the bracket (~4.6 s after the knockout). ' + HOUSE + ', then the bracket as described above.',
  },
};
/** A Math War format with the guide and design of the channel's current season (any other format: unchanged). */
export function seasonFormat<T extends FormatDef | null | undefined>(def: T, channel: Pick<Channel, 'style'>): T {
  const t = def && seasonOf(channel) >= 2 ? TEXT[def.id] : undefined;
  return t ? { ...def, ...t } : def;
}
export const NEW_BALL_RULE = `A new ball after the restart has exactly ONE ability, which must be what the thing does in math (a function attacks with its own graph, a number or sequence with its own numbers, an operator does its operation), must hurt, and has "what": a plain-English explanation of at most 42 characters. The ball also has "say": how titles name it in words. No passive.\nMORE KNOBS:\n${EXTRA_KNOBS}`;
