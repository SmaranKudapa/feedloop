/**
 * Format Lab: invents new video formats so a channel never gets stuck on the same few.
 *
 * 1. Proposes a format from trends, the vault research and what has/hasn't worked here.
 *    - "variant": an existing engine with new fixed rules (cheap, always renders)
 *    - "new_engine": a brand-new renderer, written as code
 * 2. New engines are tested in the sandbox (no secrets, no file access outside its folder):
 *    it must finish in 12-60s, move, make sound, render fast enough, and pass a visual check of
 *    sample frames. Failures go back to the model with the errors (up to 3 attempts).
 * 3. Passing formats are saved, a sample video is uploaded, and the format enters this channel's
 *    rotation as an experiment. The strategist promotes or retires it from real results.
 */
import { readFileSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';
import { db, Run, type Channel } from '../db.js';
import { allFormats, CONCEPT_TAG, CLIP_FAMILY, CRUSH_FAMILY, SCENE_STYLE, MATH_FAMILY, NEWS_FAMILY, KATHA_FAMILY, STORY_FAMILY, STUDIO_FAMILY, ITHIHASA_FAMILY, TOON_FAMILY, FORMATS, fromRow, loadRegistry, type FormatDef, type FormatRow } from '../formats/index.js';
import { channelFamily, channelFormats, needsConcept } from '../formats/lifecycle.js';
import { renderGenerated, sampleGenerated, simulateGenerated } from '../formats/generated.js';
import { askJSON } from '../llm.js';
import { channelRules, instructionsFor } from '../instructions.js';
import { STATS } from '../data/countries.js';
import { briefing, channelDir, loadVault, writeNote } from '../vault.js';
import { sanitize } from './ideator.js';
import { engineLessonsText, lessonsFor, lessonsText } from '../lessons.js';
import { brandFor } from '../brand.js';

const CRUSH_EXAMPLE = readFileSync(join(resolve(dirname(fileURLToPath(import.meta.url)), '../..'), 'src/formats/examples/crusher.ts'), 'utf8');
const SCENE_EXAMPLE = readFileSync(join(resolve(dirname(fileURLToPath(import.meta.url)), '../..'), 'src/formats/examples/scene.ts'), 'utf8');
const EXAMPLE = readFileSync(join(resolve(dirname(fileURLToPath(import.meta.url)), '../..'), 'src/formats/examples/drain.ts'), 'utf8');

export const CONTRACT = `HOW A FORMAT ENGINE IS WRITTEN (TypeScript, one file, no imports):

export default function create(api) { return class extends api.Sim { ... } }

api = { Sim, Rng, W:1080, H:1920, CX:540, CY:1020, R:430, TAU, hexA(hex, alpha), planck (planck.js physics, use 40 px per meter),
        flagBall(ctx, x, y, r, competitor, alpha=1, showLabel=true) /* draws a shiny ball with the country flag if competitor.code is set, else its color, label under it */,
        flagImage(code) /* decoded flag image or undefined */, statRadii(competitors, rmin, rmax) /* radii proportional to competitor.stat */,
        textFit(ctx, text, weight, size, maxW), MELODIES /* {key: {title, notes:[[noteName|'R', beats]], bpm}} */, toMidi(noteName) }

Base class Sim gives you (already constructed with the spec):
- this.spec: { hook, competitors:[{label,color,code?,stat?,statText?}], palette:{bg,fg,accent}, twist:{kind,atSec,banner}, params:{speed,gravity,...}, durationSec, sound, melody?, custom? }
- this.comps (= spec.competitors), this.t (seconds), this.rng.next()/this.rng.range(a,b) — ALWAYS use this.rng, NEVER Math.random or Date (the video is simulated twice and both runs must match exactly)
- this.balls + this.makeBall(team, x, y, r, speed?) -> {x,y,vx,vy,r,team,alive,hp,score,trail,hitFlash}; this.collideBalls(onHit?) elastic ball-ball collisions
- this.gy, this.gx (gravity px/s², from params), this.baseSpeed (params.speed)
- this.emit(kind, strength0to1): sound effects. kinds: 'bounce' (rising scale note), 'flip', 'break', 'death', 'twist', 'win', 'thunk', 'note' (with this.events.push({t:this.t, kind:'note', midi, dur, strength}) for exact pitches)
- this.burst(x, y, color, n) particles (drawn for you)
- this.finish(winnerCompetitor|null, '', bigText?) — call exactly once when the video is resolved; ~2s of end card follow automatically. If you never call it, the base ends at durationSec using scoreboard() ranks.
- this.twistApplied/this.twistT: the base fires applyTwist() at spec.twist.atSec and shows the banner. Built-in twist kinds (gravity_flip, speed_up, chaos, split) are handled by the base; override applyTwist() for your own (call super.applyTwist()). this.arenaScale() returns 0.7-1 after a shrink_arena twist.
- Drawing order is done for you: background -> drawWorld(ctx) -> particles -> hook text (top, y 180-480) -> drawScoreboard(ctx) -> twist banner -> drawEndCard(ctx) when finished -> mascot (bottom-left corner, x 40-180, y 1380-1500).
You MUST implement: physics(dt) (called 240x per second while not finished), drawWorld(ctx), scoreboard() -> [{value:'', rank:number}] per competitor (rank decides a time-up winner).
You MAY override: drawScoreboard(ctx) (default draws name chips at the bottom; override with a minimal counter or nothing), drawEndCard(ctx) (default: dark overlay + winner name big), applyTwist(), focus() -> {x,y} (where the mascot looks).

RULES:
- Keep the action between y=540 and y=1460 (and away from the bottom-left corner if the channel shows a mascot).
- Text: the engine draws the hook (if you ever draw spec.hook yourself, take out its *asterisks* first: they only mark coloured words); add only competitor names under balls (flagBall does it) and at most one short number (e.g. "4 LEFT") unless the channel rules ask for more.
- Must resolve in 15-45 seconds with a clear winner/answer that follows from the setup/data; a viewer should want to pick a side in the first second.
- Ignore spec.twist entirely (sim plans never carry a twist). Tension comes from the mechanic itself; no sudden speed-ups, gravity flips, shrinking or chaos unless the CHANNEL RULES above ask for them.
- The thing viewers care about (the leader / the contested object) must be visible; if the world is bigger than the screen, the camera follows it (the channel rules may be stricter).
- Performance: physics(dt) must be cheap (it runs 240x/s); drawWorld must stay under ~15 ms (avoid per-pixel loops; cache static drawings is not possible across frames, so keep shapes simple).
- Deterministic (this.rng only). No timers, no async, no network, no file access, no globals.
- Put any knobs of your own in spec.custom (read them with defaults, e.g. Number(this.spec.custom?.rows ?? 8)).

A COMPLETE, WORKING EXAMPLE ("Drain": balls in a circle with a widening hole in the floor; fall out = eliminated):
\`\`\`ts
${EXAMPLE}
\`\`\``;

/** Crush Labs: new engines are crushers in the shared house style; the model writes only the machine. */
export const CRUSH_CONTRACT = `HOW A CRUSHER ENGINE IS WRITTEN (TypeScript, one file, no imports). This channel's look, physics, counter,
multiplying and explosion are shared by every crusher: you ONLY design the machine (where its steel parts are at time t).

export default function create(api) { return class extends api.CrushSim { ... } }

constructor(spec, tuned) { super(spec, { gravity: true|false, mult: 2-6, speed: 260-360 (zero-g ball speed), counter: 'balls'|'crushed', burstFill: 0.55-0.86 }, tuned); ... this.update(0); }
  ALWAYS pass \`tuned\` through to super (the engine is auto-timed to spec.durationSec by trying machine paces/seeds).
update(t) {  // called 120x per second; set this.caps = [...] for time t (same number and order of capsules every call)
  // a capsule = a thick line segment: { ax, ay, bx, by, rad, body, grind?, nx?, ny?, solid? }
  // body: capsules of one rigid part share a body id. A ball is CRUSHED when two different bodies (or a body and the ring)
  //   press it from opposite sides in the same step; grind:true crushes on touch; solid:false = drawn only (balls pass).
  // nx,ny: one-sided wall (balls always pushed to that side) for walls that pack lots of balls.
  // Use this.pace (0.35-2.6, chosen by tuning) to scale every speed/period: e.g. period = 2.5 / this.pace.
}
crushOn() { return true }   // optional: only allow crushes while the machine is closing (avoids crushes from gentle contact)
drawMachine(ctx) { for (const c of this.caps) api.steelCap(ctx, c); }  // ALWAYS draw with api.steelCap / api.steelPath / api.rod / api.gear so parts take the video's own colours (they differ per video; never hard-code or copy a colour)
spawn(x, y, gen, nx, ny) // optional: where the new balls appear (default: fanned out where the ball was crushed)

Arena: centre (api.CX, api.AY), radius api.AR (balls stay inside). this.t, this.n (balls), this.r (ball radius), this.emit('thunk', 1) for a slam sound.
RULES: the machine moves on a fixed rhythm (no random events); balls must be able to dodge (chance), but every 2-3 s something can crush;
keep parts inside the ring; don't draw text, backgrounds, rings or balls (the base does all of that); deterministic (no Math.random/Date).

A COMPLETE, WORKING EXAMPLE (the hydraulic press):
\`\`\`ts
${CRUSH_EXAMPLE}
\`\`\``;

/** Crush Labs concepts: a new idea in the shared drawing style; the model writes the world and its rule. */
export const SCENE_CONTRACT = `HOW A CONCEPT ENGINE IS WRITTEN (TypeScript, one file, no imports). Background, balls, steel,
font, counter and ending glow are drawn for you, in different colours in every video; you design the world, the rule and the ending.

export default function create(api) { return class extends api.CrushScene { ... } }

constructor(spec, tuned) { super(spec, tuned); ... }   // ALWAYS pass tuned through: the engine tries seeds and paces and keeps the run that ends nearest durationSec
MUST implement:
- physics(dt): called 240x per second until the end. Usually: set this.caps for this.t, spawn balls, this.moveOrbs(dt), check the rule, and call this.end() exactly once when the outcome is decided (this.end(true) adds a white flash for a big final hit).
- drawScene(ctx): draw the world in world coordinates (the camera is applied for you), then this.drawOrbs(ctx).
- counter() -> { value: number, label: 'left' }: the ONE live number under the action (one short word). It is the answer to the title's question; the engine draws it and makes it grow and glow at the end.
MAY override: paces() -> list of speeds to try (use this.pace to scale every period, spawn rate or toughness; needed unless the run length is fixed by spec.durationSec); dullness() -> penalty for a boring finished run (nobody or everybody survived, a stage where nothing happened); onCrush(ball) (default: the ball pops and is gone).
You have:
- this.addOrb(x, y, r, color, vx, vy) -> ball {x,y,vx,vy,r,color,alive,hero}; this.orbs (all balls), this.alive() (how many are left), this.pop(ball), this.houseColor(i) (ALWAYS use these colours; for anything else read api.HOUSE.ring / steel / steelDark / text / glow while drawing. They change per video and some backgrounds are light, so never hard-code or copy a colour)
- this.moveOrbs(dt, bounce=0.3): gravity (this.gy, default 1500 px/s², 0 = floating), ball-ball collisions, walls at this.wallL / this.wallR (110 / 970; steel walls: this.drawWalls(ctx)), and the steel parts in this.caps. Fine up to ~250 live balls.
- this.caps = [...] steel parts at time t (SAME number and order every call; their motion is measured from it): { ax, ay, bx, by, rad, body, press?, grind?, solid? } = a thick line segment. A ball squeezed between a part with press:true (set it only while the part is closing in) and any other body or wall is crushed; grind:true crushes on touch; solid:false = drawn only. this.drawCaps(ctx) draws them all; also api.steelCap(ctx, cap, glow0to1), api.steelPath(ctx, points, rad), api.rod(ctx, ax, ay, bx, by), api.gear(ctx, x, y, r, teeth, angle)
- this.camY: the world y at the top of the screen; ease it to follow the action in a tall world. this.t, this.rng.next()/range(a,b), this.burst(x, y, color, n) debris, this.hero / this.heroColor (set from spec.custom.hero; make one ball hero: true with that colour)
- this.emit(kind, strength): 'thunk' (slam), 'pop', 'hit', 'break', 'bounce', 'death' (big blast)
RULES: the action fills the full width between screen y 120 and 1290 from the first second (below that is the counter: never draw text or a counter yourself, no hook, no end card); balls big enough for a phone (radius 18+ unless there are hundreds); one simple fixed rule, no random events; it must resolve by itself in 20-45 s with an outcome that isn't obvious; deterministic (this.rng only, no Math.random/Date); cheap physics; spec knobs of your own come from this.spec.custom with defaults.

A COMPLETE, WORKING EXAMPLE ("Stamp line"):
\`\`\`ts
${SCENE_EXAMPLE}
\`\`\``;

const proposalSchema = {
  type: 'object',
  required: ['kind', 'id', 'label', 'pitch', 'why', 'design'],
  properties: {
    kind: { type: 'string', enum: ['variant', 'new_engine'] },
    id: { type: 'string', description: 'snake_case, unique, max 24 chars' },
    label: { type: 'string', description: 'Short name, max 22 chars, e.g. "Gravity plinko"' },
    pitch: { type: 'string', description: 'One sentence a human understands' },
    why: { type: 'string', description: 'Evidence: which trends/references/results suggest this will do well here' },
    design: { type: 'string', description: 'Exact mechanics: setup, what competitors are, how they interact, how tension builds, how it ends, what sounds happen, the hook question. No mid-video twist (the engine has none). Detailed enough to implement.' },
    base: { type: 'string', description: 'variant only: engine id it remixes' },
    fixed: { type: 'object', description: 'variant only: spec fields forced for every video, e.g. {"params":{"gravity":1200},"stat":{"key":"population"}}' },
    guide: { type: 'string', description: 'variant only: instructions for the ideator (how many competitors, what to pick, how to phrase the hook)' },
    min_competitors: { type: 'number' }, max_competitors: { type: 'number' }, countries: { type: 'boolean' },
  },
};

/** Crush Labs may also propose concepts; when it is short of them, only concepts. */
const crushProposalSchema = (conceptOnly: boolean) => ({ ...proposalSchema, properties: { ...proposalSchema.properties, kind: { type: 'string', enum: conceptOnly ? ['new_concept'] : ['new_concept', 'new_engine', 'variant'] } } });

const codeSchema = {
  type: 'object',
  required: ['code', 'guide', 'design', 'min_competitors', 'max_competitors', 'countries', 'sample_spec'],
  properties: {
    code: { type: 'string', description: 'The complete TypeScript module' },
    guide: { type: 'string', description: 'Instructions for the ideator: competitor count/type, which spec fields matter, custom knobs and ranges, how to phrase the hook, typical length. Plans never carry a twist, and competitor numbers are never typed: if the format compares real data on countries, say to set stat.key and the numbers are filled in from the data source' },
    design: { type: 'string', description: 'For the reviewer, 2-4 sentences: what the FINISHED engine draws and does on purpose (setup, what moves, every text or counter on screen, how it ends, what the last frame shows), so none of it is flagged as a mistake' },
    min_competitors: { type: 'number' }, max_competitors: { type: 'number' },
    countries: { type: 'boolean', description: 'true if competitors must be countries with ISO codes (flags)' },
    sample_spec: { type: 'object', description: 'A full spec to test it with: {hook, durationSec, competitors:[{label,color,code?}], palette:{bg,fg,accent}, params:{speed,gravity}, sound:{scale,root}, stat?:{key}, melody?, custom?}' },
  },
};

const visionSchema = {
  type: 'object', required: ['score', 'watchable', 'problems'],
  properties: { score: { type: 'number', description: '0-10: would this stop a scroller and keep them watching?' }, watchable: { type: 'boolean', description: 'false if broken: blank/garbled frames, things off-screen, overlapping mess, nothing happening, unreadable' }, text_heavy: { type: 'boolean' }, problems: { type: 'array', items: { type: 'string' } } },
};

interface QA { ok: boolean; problems: string[]; score?: number }

export async function qaGenerated(code: string, spec: any, dir: string, channel: Channel, concept = false): Promise<QA> {
  const problems: string[] = [];
  let pre;
  try { pre = await simulateGenerated(code, spec, dir); } catch (e) { return { ok: false, problems: [String((e as Error).message).slice(0, 1500)] }; }
  if (!pre.finished) problems.push(`never called finish() before durationSec (${spec.durationSec}s); make it resolve on its own`);
  if (pre.duration < 13) problems.push(`too short: resolved after ${pre.duration.toFixed(1)}s, needs 15-45s`);
  if (pre.duration > 62) problems.push(`too long: ${pre.duration.toFixed(1)}s`);
  if (pre.events.length < 8) problems.push(`almost silent: only ${pre.events.length} sound events; emit sounds on impacts/progress`);
  if (pre.simMs > 25_000) problems.push(`physics too slow: ${Math.round(pre.simMs / 1000)}s to simulate`);
  if (problems.length) return { ok: false, problems };
  let samples;
  try { samples = await sampleGenerated(code, spec, dir); } catch (e) { return { ok: false, problems: [String((e as Error).message).slice(0, 1500)] }; }
  if (samples.msPerFrame > 90) problems.push(`drawing too slow: ${Math.round(samples.msPerFrame)} ms per frame (budget ~40)`);
  const st = samples.stats;
  if (st.every((s) => s.std < 6)) problems.push('frames are nearly blank');
  const moved = st.slice(1, -1).map((s, i) => s.small.reduce((m, v, k) => m + Math.abs(v - st[i].small[k]), 0) / s.small.length);
  if (moved.length && Math.max(...moved) < 1.2) problems.push('nothing visibly moves between 25%, 50% and 75% of the video');
  if (problems.length) return { ok: false, problems };
  const images = samples.images.map((p) => `data:image/png;base64,${readFileSync(p).toString('base64')}`);
  const crushy = !concept && channelFamily(channel) === CRUSH_FAMILY;
  const v = await askJSON<{ score: number; watchable: boolean; text_heavy?: boolean; problems: string[] }>(
    `These are 5 frames (start, 25%, 50%, 75%, ${crushy ? 'just after the arena exploded (a nearly empty frame is intended there)' : concept ? 'the end: the final count grown and glowing under the action' : 'end card'}) from an auto-generated vertical short video for the channel "${channel.name}". Concept: ${spec.hook}.${crushy ? ' Crusher videos have no text except a small counter, start with ONE ball and fill up exponentially: early frames with few balls are intended.' : ''}${concept ? ` ${SCENE_STYLE}` : ''} Judge it like a TikTok viewer and a QA tester. Fail it for: broken rendering, elements off-screen or overlapping, nothing happening, unclear what is going on, more text than the channel rules allow (text_heavy), ugly or amateur visuals.\n\n${channelRules(channel, 'reviewer')}`,
    visionSchema, `You are the QA reviewer for "${channel.name}". The channel's rules come first.`, 800, { channelId: channel.id, agent: 'inventor' }, { images },
  );
  if (!v.watchable || v.score < 6 || v.text_heavy) return { ok: false, problems: [`visual review ${v.score}/10${v.text_heavy ? ', too much text' : ''}: ${v.problems.join('; ')}`], score: v.score };
  return { ok: true, problems: [], score: v.score };
}

async function uniqueId(base: string) {
  let id = base.toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/_+/g, '_').slice(0, 24) || 'format';
  const { data } = await db.from('formats').select('id').like('id', `${id}%`);
  const taken = new Set((data ?? []).map((r: any) => r.id).concat(FORMATS.map((f) => f.id)));
  let k = 2, out = id;
  while (taken.has(out)) out = `${id}_${k++}`;
  return out;
}

async function uploadSample(path: string, id: string) {
  const bytes = readFileSync(path);
  await db.storage.from('videos').upload(`formats/${id}.mp4`, bytes, { contentType: 'video/mp4', upsert: true });
  return db.storage.from('videos').getPublicUrl(`formats/${id}.mp4`).data.publicUrl;
}

export async function inventFormat(channel: Channel, reason: string, playbook?: any, _n?: number): Promise<boolean> {
  // Math War (owner, Dec 7): its 4 formats are fixed and locked in; the Format Lab doesn't invent for it
  if (channelFamily(channel) === MATH_FAMILY) return false;
  if (channelFamily(channel) === CLIP_FAMILY) return false; // clips are cut from footage: there is no engine to invent
  if (channelFamily(channel) === ITHIHASA_FAMILY) return false; // what varies is the story and how it is staged (ithihasa/)
  if (channelFamily(channel) === NEWS_FAMILY) return false; // one fixed format: what varies is the story and its jokes (news/store.ts)
  if (channelFamily(channel) === STUDIO_FAMILY) return false; // five fixed shapes of skit: what varies is the topic (studio/topics.ts)
  if (channelFamily(channel) === TOON_FAMILY) return false; // one fixed format: what varies is the jokes (toon/store.ts)
  if (channelFamily(channel) === KATHA_FAMILY) return false; // one fixed format: what varies is the tale and what is drawn for it (katha/store.ts)
  const run = await Run.start('inventor', channel.id, null, `Inventing a new format (${reason})`);
  const dir = join(config.workDir, `lab-${Date.now()}`);
  try {
    await loadRegistry(true);
    const rows = await channelFormats(channel);
    const { data: refs } = await db.from('refs').select('title,views,velocity,notes,source').eq('channel_id', channel.id).eq('active', true).order('score', { ascending: false, nullsFirst: false }).limit(25);
    const vault = await loadVault(channel).catch(() => []);
    const status = rows.map((r) => { const f = allFormats().find((x) => x.id === r.format_id); return `- ${r.format_id} (${f?.label ?? '?'}, ${f?.kind ?? 'builtin'}): ${r.status}, ${r.videos} videos, lift ${r.lift?.toFixed(2) ?? 'n/a'}${r.reason ? ` - ${r.reason}` : ''}\n    ${f?.pitch ?? ''}`; }).join('\n');
    const fam = channelFamily(channel), crushy = fam === CRUSH_FAMILY;
    const own = FORMATS.filter((f) => f.family === fam);
    const engines = own.map((f) => `${f.id}: ${f.guide}`).join('\n');
    // short of concepts: this one must be a new kind of video, not another machine (also when asked from the dashboard)
    const conceptOnly = !!needsConcept(channel, rows);
    const variants = allFormats().filter((f) => f.kind === 'variant').length, generated = allFormats().filter((f) => f.kind === 'generated').length;

    // everything the reviewer has taught us, so a new format doesn't repeat old mistakes
    const learned = lessonsText(await lessonsFor(channel));
    const engineMistakes = await engineLessonsText(channel);
    const p = await askJSON<any>(
      `${instructionsFor('formatLab', channel, { family: fam })}\n\nCHANNEL: ${channel.name} (niche: ${channel.niche}). Twist: ${channel.twist ?? '-'}\n\nWHY WE NEED A NEW FORMAT: ${reason}\n\nFORMATS SO FAR ON THIS CHANNEL (with results):\n${status}\n\n${playbook ? `WHAT THE STRATEGIST LEARNED:\n${(playbook.insights ?? []).join('\n')}\nDo: ${(playbook.do ?? []).join(' | ')}\nDon't: ${(playbook.dont ?? []).join(' | ')}\n\n` : ''}TRENDING / REFERENCE VIDEOS:\n${(refs ?? []).map((r: any) => `- "${r.title}" ${r.views ? Number(r.views).toLocaleString() + ' views' : ''}${r.velocity ? ` (${r.velocity}/hr)` : ''}${r.notes ? ` - ${r.notes}` : ''}`).join('\n')}\n\n${briefing(vault, rows.map((r) => ({ def: { id: r.format_id }, row: r }))).slice(0, 6000)}\n\nEXISTING ENGINES (for variants):\n${engines}\n\n${fam === 'physics-sim' ? `Real data available for competitors: countries with stats ${Object.keys(STATS).join(', ')}; public-domain melodies; country outlines.` : ''}\nSo far ${variants} variants and ${generated} new engines have been invented.\n\nTASK: propose ONE new format that is genuinely different from everything above (especially from retired ones) and likely to beat the channel average. ${crushy ? `${conceptOnly ? 'It must be a CONCEPT (kind "new_concept"): the channel already has plenty of ring crushers and they all look like the same video.' : 'Prefer a CONCEPT (kind "new_concept") unless the results clearly favour ring crushers.'} The channel\'s results so far come from ring crushers only, so don\'t copy their recipe; use the references for what people like to watch.` : ''} Prefer "new_engine" (a new mechanic people haven't seen on this channel) unless a small rule change to a winning engine is clearly the better bet. It must follow the CHANNEL RULES above (they decide the look, how much text, and anything else about taste).\n\nLESSONS FROM THE REVIEWER (the new format must respect all of them):\n${learned}${engineMistakes ? `\n\nRENDERER MISTAKES THE REVIEWER CAUGHT IN OTHER FORMATS (design so these can't happen):\n${engineMistakes}` : ''}`,
      crushy ? crushProposalSchema(conceptOnly) : proposalSchema,
      `You are the head of format R&D for "${channel.name}". You follow the channel's rules and invent formats from evidence, not taste.`,
      3000, { channelId: channel.id, agent: 'inventor' },
    );
    const concept = crushy && (conceptOnly || p.kind === 'new_concept');
    if (concept) p.kind = 'new_concept';
    const contract = concept ? SCENE_CONTRACT : crushy ? CRUSH_CONTRACT : CONTRACT;
    const id = await uniqueId(p.id || p.label);
    await run.log(`Idea: ${p.label} (${p.kind === 'variant' ? `remix of ${p.base}` : concept ? 'new concept' : 'new engine'}): ${p.pitch}`, 'info', { why: p.why, design: p.design, kind: p.kind, base: p.base, fixed: p.fixed });

    let row: Partial<FormatRow> & Record<string, unknown>;
    let sampleUrl: string | null = null;
    if (fam === STORY_FAMILY && (p.kind !== 'variant' || !own.some((f) => f.id === p.base))) { p.kind = 'variant'; p.base = own.find((f) => !f.locked)?.id ?? 'story_tale'; } // the story engine can't be replaced
    if (p.kind === 'variant' && own.some((f) => f.id === p.base)) {
      row = { id, family: fam, label: String(p.label).slice(0, 28), pitch: p.pitch, tags: ['variant'], origin: 'variant', base: p.base, recipe: { fixed: p.fixed ?? {} }, guide: p.guide ?? p.design, min_competitors: p.min_competitors ?? null, max_competitors: p.max_competitors ?? null, countries: !!p.countries, broken: false };
      const def = fromRow(row as FormatRow)!;
      if (fam !== STORY_FAMILY) { // a story variant only changes the plan's structure: there is nothing new to test-render without a script
      const spec = sanitize({ template: id, hook: p.label, competitors: [], durationSec: 30, palette: {}, twist: { kind: 'none', atSec: 10, banner: '' }, params: {}, sound: {} }, 7, undefined, def);
      const res = await def.render({ ...spec, brand: brandFor(channel) }, dir);
      sampleUrl = await uploadSample(res.videoPath, id);
      }
    } else {
      let code = '', meta: any = null, qa: QA = { ok: false, problems: [] };
      for (let attempt = 1; attempt <= 3 && !qa.ok; attempt++) {
        const prompt = attempt === 1
          ? `${contract}\n\nWRITE THIS FORMAT ENGINE:\nName: ${p.label}\nPitch: ${p.pitch}\nDesign:\n${p.design}\n\nRENDERER MISTAKES THE REVIEWER CAUGHT BEFORE (avoid every one: keep things big and readable on a phone, fill the 9:16 frame, keep the action on screen, show the decisive moment before the end card, no text overlapping):\n${engineMistakes || '- (none yet)'}\n\nReturn the full module, a guide for the ideator, competitor limits, and a sample spec that shows it off.`
          : `${contract}\n\nYour engine for "${p.label}" failed testing:\n${qa.problems.map((x) => `- ${x}`).join('\n')}\n\nCURRENT CODE:\n\`\`\`ts\n${code}\n\`\`\`\nFix every problem and return the complete corrected module (plus guide, limits and sample spec).`;
        meta = await askJSON<any>(prompt, codeSchema, 'You are a senior creative-coding engineer. You write compact, correct, deterministic canvas + physics code that runs first time.', 12000, { channelId: channel.id, agent: 'inventor' }, { model: config.codeModel });
        code = String(meta.code ?? '').replace(/^```[a-z]*\n?|```\s*$/g, '');
        const def: FormatDef = { id, family: 'generated', label: p.label, pitch: p.pitch, tags: [], kind: 'generated', code, guide: meta.guide, minCompetitors: crushy ? 0 : meta.min_competitors ?? 0, maxCompetitors: crushy ? 0 : meta.max_competitors ?? 16, countries: !!meta.countries && !crushy, render: async () => { throw new Error('unused'); } };
        const spec = { ...sanitize({ ...meta.sample_spec, template: id }, 11, undefined, def), brand: brandFor(channel) };
        rmSync(dir, { recursive: true, force: true });
        qa = await qaGenerated(code, spec, dir, channel, concept);
        await run.log(qa.ok ? `Attempt ${attempt} passed testing (visual score ${qa.score}/10)` : `Attempt ${attempt} failed: ${qa.problems.join('; ').slice(0, 400)}`, qa.ok ? 'info' : 'warn', { problems: qa.problems, visual_score: qa.score, guide: meta.guide, sample_spec: meta.sample_spec, code });
        if (qa.ok) {
          const res = await renderGenerated(code, spec, dir);
          sampleUrl = await uploadSample(res.videoPath, id);
        }
      }
      if (!qa.ok) { await run.fail(new Error(`Gave up on "${p.label}" after 3 attempts: ${qa.problems.join('; ').slice(0, 300)}. Will try a different idea tomorrow.`)); return false; }
      row = { id, family: 'generated', label: String(p.label).slice(0, 28), pitch: p.pitch, tags: concept ? ['generated', CONCEPT_TAG] : ['generated'], origin: 'generated', code, recipe: { design: meta.design || p.design }, guide: meta.guide, min_competitors: crushy ? 0 : meta.min_competitors ?? 0, max_competitors: crushy ? 0 : meta.max_competitors ?? 16, countries: !!meta.countries && !crushy, broken: false };
    }

    await db.from('formats').upsert({ ...row, sample_url: sampleUrl, notes: p.why, created_by_channel: channel.id, updated_at: new Date().toISOString() });
    await db.from('channel_formats').upsert({ channel_id: channel.id, format_id: id, status: 'experimental', weight: 0.12, reason: `New experiment: ${p.why}`.slice(0, 400), status_since: new Date().toISOString() }, { onConflict: 'channel_id,format_id' });
    await loadRegistry(true);
    await writeNote(`${channelDir(channel)}/Formats/${String(p.label).replace(/[\\/:*?"<>|#^[\]]/g, '')} (invented).md`,
      `---\ntype: "format"\nstatus: "experimental"\norigin: "${row.origin}"\nformat_id: "${id}"\nchannel: ${JSON.stringify(channel.name)}\nniche: ${JSON.stringify(channel.niche)}\ntags: ["format", "invented"]\n---\n# ${p.label}\n\n**State:** experimental since ${new Date().toISOString().slice(0, 10)}\n\n${p.pitch}\n\n## Why\n${p.why}\n\n## Design\n${p.design}\n\n${sampleUrl ? `[Test render](${sampleUrl})\n` : ''}`,
      `format lab: ${p.label}`).catch(() => false);
    await run.ok(`New format "${p.label}" passed testing and is now an experiment (~12% of videos). The strategist keeps it if it beats the channel average after ${4} videos.`);
    return true;
  } catch (e) {
    await run.fail(e);
    return false;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
