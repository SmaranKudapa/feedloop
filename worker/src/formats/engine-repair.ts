/**
 * Self-repair for formats the Reviewer paused because of renderer problems (lessons kind 'engine').
 *
 * Once per run at most, for one paused format:
 * 1. Claude (Format Lab, on the owner's plan) writes a patch for that format's engine only:
 *    - built-in engine: a module that subclasses it (api.builtins.<id>) and overrides what's broken
 *    - invented engine: a corrected copy of its module
 *    The patch is data in worker_state 'engine_repair'. It never edits the repo, and it only ever runs
 *    in the sandbox (no secrets, no files outside its job folder), like Format Lab engines.
 * 2. It re-renders the videos that were rejected (plus one fresh seed) with the patch, checks the
 *    engine-measured numbers (leader on screen, fighters in frame...) and runs the Reviewer on them.
 * 3. All pass: the patch goes live, the format returns to rotation with a clear reason.
 *    Otherwise: the attempt is logged and tried again later (at most 2 a day per format). After 4
 *    failed attempts since the pause, the format is retired with a reason saying why. A format the owner
 *    locked in is never retired here: it stays paused (no more attempts) until its renderer is fixed.
 * Skipped without using an attempt (the format stays paused, the others go on): an engine with no code a patch can
 * start from (stories, math fights, clips), and a format with no rejected video to test on yet.
 * Every attempt shows in Activity (Format Lab) and in System health (Video engines).
 * Telegram: the format status change itself is announced by the lifecycle alert, so nothing is sent here.
 */
import { readFileSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';
import { db, must, Run, type Channel } from '../db.js';
import { report } from '../health.js';
import { askJSON } from '../llm.js';
import { isPlanLimit } from '../limits.js';
import type { SimSpec } from '../render/types.js';
import { CONTRACT, CRUSH_CONTRACT, SCENE_CONTRACT } from '../agents/inventor.js';
import { QA_MIN, reviewVideo } from '../agents/reviewer.js';
import { upload } from '../agents/producer.js';
import { api } from './api.js';
import { ENGINE_PAUSE } from './engine-recover.js';
import { codeVersion, currentEngineCode, getFormat, loadRegistry, ownCodeHash, patchedRender, recipeOf, REPAIR_KEY, type FormatDef, type RepairState } from './index.js';

export const PER_DAY = 2; // repair attempts per format per day (protects the Claude plan)
export const RETIRE_AFTER = 4; // failed attempts since the pause before the format is retired
const MIN_MINUTES_LEFT = 20; // one attempt is ~2 Claude calls + 2 renders + 2 reviews
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..'); // worker/src

interface PausedRow { channel_id: string; format_id: string; reason: string; status_since: string; locked: boolean }

async function loadState(): Promise<RepairState> {
  const { data } = await db.from('worker_state').select('value').eq('key', REPAIR_KEY).maybeSingle();
  const v = ((data as any)?.value ?? {}) as Partial<RepairState>;
  // tries logged before Dec 24 2026 that stopped for lack of test videos never tested anything, so they don't count
  const attempts = Object.fromEntries(Object.entries(v.attempts ?? {}).map(([k, a]) => [k, a.filter((x) => !x.summary.startsWith('error: no rejected videos to test a fix against'))]));
  return { patches: v.patches ?? {}, attempts };
}
async function saveState(s: RepairState) {
  // keep the log short: the last 20 attempts per format
  for (const k of Object.keys(s.attempts)) s.attempts[k] = s.attempts[k].slice(-20);
  await db.from('worker_state').upsert({ key: REPAIR_KEY, value: s, updated_at: new Date().toISOString() });
}

/** The engine that draws a format (variants reuse a built-in one). */
const engineIdOf = (def: FormatDef) => (def.kind === 'variant' ? def.engine! : def.id);
/** Is there engine code a patch can start from? Not for engines outside api.builtins (stories, math fights, clips):
 *  a "patch" there would be a whole new engine written blind, so those wait for a fix in the worker's own code. */
const patchable = (def: FormatDef) => (def.kind !== 'generated' && engineIdOf(def) in api.builtins) || !!(currentEngineCode(def.id) ?? def.code);

/** One plain line per worker run for a format self-repair leaves alone for now. True the first time. */
const noted = new Set<string>();
function note(formatId: string, line: string) {
  const key = `${formatId}: ${line}`;
  if (noted.has(key)) return false;
  noted.add(key);
  console.log(`[inventor] ${line}`);
  return true;
}

/** Source of a built-in engine class (and the Sim base class), read from the worker's own files. */
function builtinSource(engineId: string) {
  const Cls = (api.builtins as Record<string, { name: string }>)[engineId];
  if (!Cls) return null;
  const files = ['render/formats.ts', 'render/sims.ts', 'render/string-battle.ts', 'render/creative.ts', 'render/crush-core.ts', 'render/crush-machines.ts', 'render/crush-scene.ts'].map((f) => readFileSync(join(ROOT, f), 'utf8'));
  const grab = (name: string) => {
    for (const src of files) {
      const i = src.search(new RegExp(`export (abstract )?class ${name}\\b`));
      if (i < 0) continue;
      const next = src.slice(i + 10).search(/\n(export |\/\/ -{10})/);
      return src.slice(i, next < 0 ? undefined : i + 10 + next);
    }
    return '';
  };
  // the engine plus the classes between it and Sim (Floating cog -> Cog crusher -> CrushSim)
  const chain: string[] = [];
  for (let C: any = Cls; C?.name && C !== api.Sim; C = Object.getPrototypeOf(C)) chain.push(C.name);
  return { className: Cls.name, cls: chain.map(grab).join('\n\n'), base: grab('Sim'), contract: chain.includes('CrushScene') ? SCENE_CONTRACT : chain.includes('CrushSim') ? CRUSH_CONTRACT : CONTRACT };
}

const patchSchema = {
  type: 'object', required: ['code', 'explanation'],
  properties: {
    code: { type: 'string', description: 'The complete patch module (TypeScript, no imports)' },
    explanation: { type: 'string', description: 'One plain-English sentence for the owner: what was wrong and what the patch changes (no code words)' },
  },
};

/** Cheap checks before spending a Reviewer call: the engine's own measurements and that it finishes. */
function hardProblems(res: { qa: { key: string; label: string; value: number; min?: number }[]; durationSec: number }) {
  const out: string[] = [];
  for (const q of res.qa ?? []) {
    const lim = QA_MIN[q.key];
    if (lim && q.value < lim.min) out.push(`${lim.problem} (${Math.round(q.value * 100)}%, needs ${Math.round(lim.min * 100)}%)`);
    // the engine's own floor, which the producer drops videos for
    else if (q.min != null && q.value < q.min) out.push(`${q.label}: ${(q.value * 100).toFixed(1)}% (needs ${(q.min * 100).toFixed(0)}%)`);
  }
  if (res.durationSec > 75) out.push(`video is ${Math.round(res.durationSec)}s long; the sim never resolves`);
  return out;
}

/**
 * Rejected specs for this format (the failures to fix), newest first, plus one fresh seed. Empty if there are none.
 * The Reviewer's rejections are iterations; a video that failed the engine's own checks never gets that far
 * (agents/producer.ts), so its plan is only on the dropped post.
 */
async function testSpecs(formatId: string): Promise<SimSpec[]> {
  const its = must(await db.from('post_iterations').select('post_id,spec,created_at').eq('spec->>template', formatId).order('created_at', { ascending: false }).limit(4)) as { post_id: string; spec: SimSpec; created_at: string }[];
  const dropped = must(await db.from('posts').select('id,spec,updated_at').eq('status', 'failed').like('error', "Didn't pass review after%").eq('spec->>template', formatId).order('updated_at', { ascending: false }).limit(4)) as { id: string; spec: SimSpec; updated_at: string }[];
  const specs = [
    ...its.map((r) => ({ spec: r.spec, at: Date.parse(r.created_at) })),
    ...dropped.filter((p) => !its.some((r) => r.post_id === p.id)).map((p) => ({ spec: p.spec, at: Date.parse(p.updated_at) })),
  ].sort((a, b) => b.at - a.at).map((r) => r.spec);
  const out: SimSpec[] = [];
  if (specs[0]) out.push(specs[0]);
  if (specs[1] && JSON.stringify(specs[1].competitors) !== JSON.stringify(specs[0].competitors)) out.push(specs[1]);
  else if (specs[0]) out.push({ ...specs[0], seed: (Number(specs[0].seed ?? 1) * 7919 + 13) % 1e9 });
  return out;
}

async function issueText(formatId: string, channelId: string) {
  const { data: les } = await db.from('lessons').select('rule,example,hits').eq('channel_id', channelId).eq('kind', 'engine').eq('format_id', formatId).eq('active', true).order('hits', { ascending: false }).limit(8);
  const { data: its } = await db.from('post_iterations').select('issues,score').eq('spec->>template', formatId).order('created_at', { ascending: false }).limit(3);
  const lessons = (les ?? []).map((l: any) => `- ${l.rule}${l.example ? ` (e.g. ${l.example})` : ''} — seen ${l.hits}×`).join('\n');
  const recent = (its ?? []).flatMap((i: any) => (i.issues ?? []).filter((x: any) => x.fix_in === 'engine' && x.severity === 'blocker').map((x: any) => `- ${x.problem}`)).slice(0, 8).join('\n');
  return { lessons, recent };
}

function prompt(def: FormatDef, engineId: string, issues: { lessons: string; recent: string }, reason: string, history: string, previous?: { code: string; problems: string[] }) {
  const patchCode = currentEngineCode(def.id);
  const builtin = def.kind !== 'generated' ? builtinSource(engineId) : null;
  const what = builtin
    ? `This format is drawn by the built-in engine class ${builtin.className}. Write a PATCH MODULE that subclasses it and overrides only the methods needed to fix the problems:

export default function create(api) { return class extends api.builtins.${engineId} { /* overridden methods; call super.x() where useful */ } }

The patch runs in a sandbox with no imports: anything the class uses from its own file that isn't a method (helper functions, constants) is not reachable, so copy what you need into the module. Extra helpers on api: leaderboardOutro(n, delay), leaderboardTicks(sim, n, delay), countryOutline(code), plus everything listed below. Private/protected fields are ordinary properties at runtime. Keep every intended behaviour (see BY DESIGN) and keep it deterministic (this.rng only).

ENGINE CLASS (read-only source):
\`\`\`ts
${builtin.cls}
\`\`\`

BASE CLASS Sim (read-only source):
\`\`\`ts
${builtin.base.slice(0, 22000)}
\`\`\`${patchCode ? `\n\nAn earlier self-repair patch is in use; start from it (return a complete new patch module):\n\`\`\`ts\n${patchCode}\n\`\`\`` : ''}`
    : `This format's engine was written by the Format Lab. Return the COMPLETE corrected module (same contract).\n\nCURRENT ENGINE:\n\`\`\`ts\n${patchCode ?? def.code ?? ''}\n\`\`\``;
  // a Crush Labs engine is repaired against the contract it was written for
  const src = patchCode ?? def.code ?? '';
  const contract = builtin ? builtin.contract : /api\.CrushScene\b/.test(src) ? SCENE_CONTRACT : /api\.CrushSim\b/.test(src) ? CRUSH_CONTRACT : CONTRACT;
  return `${contract}

THE FORMAT: ${def.label} — ${def.pitch}
BY DESIGN (must stay exactly like this): ${def.design ?? def.guide}

WHY IT WAS PAUSED: ${reason}

RENDERER PROBLEMS THE REVIEWER KEEPS FINDING (fix all of them):
${issues.lessons || '- (none filed)'}
${issues.recent ? `\nIN THE LATEST REJECTED VIDEOS:\n${issues.recent}` : ''}
${history ? `\nEARLIER SELF-REPAIR ATTEMPTS THAT DID NOT WORK:\n${history}\n` : ''}
Engine-measured checks the videos must pass: ${Object.entries(QA_MIN).map(([k, v]) => `${k} >= ${Math.round(v.min * 100)}% (${v.rule})`).join('; ')}.

${what}${previous ? `\n\nYOUR LAST PATCH FAILED TESTING:\n${previous.problems.map((p) => `- ${p}`).join('\n')}\n\nLAST PATCH:\n\`\`\`ts\n${previous.code}\n\`\`\`\nFix it and return the complete module.` : ''}

Change only what fixes these renderer problems. Don't change the mechanic, the rules, the outcome logic, the text or the look beyond the fix.`;
}

/**
 * Run at most one repair (or retirement) per call. Returns true if it did any work.
 * minutesLeft: time left in this worker run; repairs need about 20 minutes.
 */
export async function repairEngines(minutesLeft = Infinity): Promise<boolean> {
  const { data } = await db.from('channel_formats').select('channel_id,format_id,reason,status_since,locked').eq('status', 'faded').like('reason', `${ENGINE_PAUSE}%`);
  const rows = (data ?? []) as PausedRow[];
  if (!rows.length) return false;
  await loadRegistry(true);
  const state = await loadState();
  const dayAgo = Date.now() - 24 * 3600_000;
  const byFormat = new Map<string, PausedRow[]>();
  for (const r of rows) byFormat.set(r.format_id, [...(byFormat.get(r.format_id) ?? []), r]);

  for (const [formatId, paused] of byFormat) {
    const def = getFormat(formatId);
    const label = def?.label ?? formatId;
    const since = Math.min(...paused.map((r) => new Date(r.status_since).getTime()));
    const log = state.attempts[formatId] ?? [];
    const failed = log.filter((a) => !a.ok && new Date(a.at).getTime() >= since);
    const channelIds = paused.map((r) => r.channel_id);

    // ---- nothing to patch: it stays paused until its code changes (engine-recover.ts), and no try is used
    if (def && !patchable(def)) {
      if (note(formatId, `Self-repair skips ${label}: it can't patch this kind of engine, so the format stays paused until the engine's code is fixed.`)) {
        await report(`engine:${formatId}`, 'Video engines', 'warn', `${label} videos are paused because of a bug in how this format is drawn. Self-repair can't patch this kind of engine. Other formats keep posting.`, `Ask Claude to fix the ${label} renderer. It comes back by itself once the fix is in.`);
      }
      continue;
    }

    // ---- given up: retire it (the lifecycle alert tells the owner, using this reason). Channels that locked
    // it in keep it paused instead; with no other channel left to retire it on, there's nothing to do.
    if (failed.length >= RETIRE_AFTER || !def) {
      const unlocked = def ? paused.filter((r) => !r.locked).map((r) => r.channel_id) : channelIds;
      if (!unlocked.length) continue;
      const why = def ? `Retired: self-repair couldn't fix the renderer in ${failed.length} tries (${failed.at(-1)?.summary ?? 'see Activity'}). The Engine overseer works on a proper fix.` : 'Retired: its engine no longer exists.';
      await db.from('channel_formats').update({ status: 'retired', weight: 0, reason: why.slice(0, 400), status_since: new Date().toISOString() }).in('channel_id', unlocked).eq('format_id', formatId).eq('status', 'faded');
      const run = await Run.start('inventor', unlocked[0], null, `Self-repair: retiring ${label}`);
      await run.ok(why);
      await report(`engine:${formatId}`, 'Video engines', 'warn', `${label} videos are retired: self-repair couldn't fix how this format is drawn after ${failed.length} tries. Other formats keep posting.`, `Nothing to do: the Engine overseer works on a proper fix and puts it in once it passes its checks. Don't want this format any more? Strategy tab → Retired → Retire for good.`);
      return true;
    }
    if (log.filter((a) => new Date(a.at).getTime() > dayAgo).length >= PER_DAY) continue; // daily cap
    if (minutesLeft < MIN_MINUTES_LEFT) return false; // not enough time left in this run; next run
    const { data: ch } = await db.from('channels').select('*').eq('id', channelIds[0]).maybeSingle();
    if (!ch) continue;
    const specs = await testSpecs(formatId);
    if (!specs.length) { note(formatId, `Self-repair waits with ${label}: there is no rejected video to test a fix on yet.`); continue; }
    await attempt(def, ch as Channel, paused, state, failed.length + 1, specs);
    return true;
  }
  return false;
}

async function attempt(def: FormatDef, channel: Channel, paused: PausedRow[], state: RepairState, n: number, specs: SimSpec[]) {
  const formatId = def.id, label = def.label;
  const engineId = engineIdOf(def);
  const run = await Run.start('inventor', channel.id, null, `Self-repair: fixing the ${label} renderer (try ${n} of ${RETIRE_AFTER})`);
  const dir = join(config.workDir, `repair-${formatId}-${Date.now()}`);
  const meta = { channelId: channel.id, agent: 'inventor' as const };
  const record = async (ok: boolean, summary: string) => {
    const s = await loadState(); // re-read: another step may have written meanwhile
    s.attempts[formatId] = [...(s.attempts[formatId] ?? []), { at: new Date().toISOString(), ok, summary: summary.slice(0, 300) }];
    if (ok) Object.assign(s.patches, state.patches);
    await saveState(s);
  };
  try {
    const issues = await issueText(formatId, channel.id);
    const history = (state.attempts[formatId] ?? []).filter((a) => !a.ok).slice(-3).map((a) => `- ${a.summary}`).join('\n');
    let previous: { code: string; problems: string[] } | undefined;
    let code = '', explanation = '';
    let passed: { video: string; score: number }[] = [];

    for (let round = 1; round <= 2; round++) {
      const out = await askJSON<{ code: string; explanation: string }>(prompt(def, engineId, issues, paused[0].reason, history, previous), patchSchema,
        'You are a senior creative-coding engineer fixing a rendering bug in a short-video engine. Make the smallest correct change.', 16000, meta, { model: config.codeModel });
      code = String(out.code ?? '').replace(/^```[a-z]*\n?|```\s*$/g, '');
      explanation = String(out.explanation ?? '').trim();
      await run.log(`Patch ${round}: ${explanation}`, 'info', { code });
      const render = patchedRender(def, code, recipeOf(formatId));
      const problems: string[] = [];
      passed = [];
      for (const [i, spec] of specs.entries()) {
        const vdir = join(dir, `test-${round}-${i}`);
        let res;
        try { res = await render(spec, vdir); } catch (e) { problems.push(`test video ${i + 1} crashed: ${String((e as Error).message).slice(0, 600)}`); break; }
        const hard = hardProblems(res);
        if (hard.length) { problems.push(...hard.map((h) => `test video ${i + 1}: ${h}`)); break; }
        const v = await reviewVideo(channel, { videoPath: res.videoPath, dir: vdir, duration: res.durationSec, winner: res.winner, qa: res.qa, spec, title: '(self-repair test)', caption: '' });
        const engineBlockers = v.issues.filter((x) => x.severity === 'blocker' && x.fix_in === 'engine');
        // the job is the engine: plan-level complaints about an old rejected plan don't block the fix
        const ok = !engineBlockers.length && (v.pass || v.score >= 5);
        await run.log(`Test video ${i + 1}: ${ok ? 'passed' : 'failed'} (${v.score}/10). ${v.summary}`, ok ? 'info' : 'warn', { qa: res.qa, issues: v.issues });
        if (!ok) { problems.push(...engineBlockers.map((x) => `test video ${i + 1}: ${x.problem}`)); if (!problems.length) problems.push(`test video ${i + 1} scored ${v.score}/10: ${v.summary}`); break; }
        if (!passed.length) passed.push({ video: await upload(res.videoPath, `repairs/${formatId}-${Date.now().toString(36)}.mp4`, 'video/mp4', { channelId: channel.id, postId: null }).catch(() => ''), score: v.score });
        else passed.push({ video: '', score: v.score });
      }
      if (passed.length === specs.length) break;
      previous = { code, problems };
      await run.log(`Patch ${round} failed testing: ${problems.join('; ').slice(0, 400)}`, 'warn', { problems });
      // a crash or a measured failure is worth one more round; a Reviewer rejection of a running video is a real verdict
      if (round === 1 && !problems.some((p) => /crashed|%|never resolves/.test(p))) break;
    }

    if (passed.length !== specs.length) {
      const why = previous?.problems.join('; ') ?? 'tests failed';
      await record(false, why);
      const left = RETIRE_AFTER - n;
      await run.fail(new Error(`Self-repair try ${n} of ${RETIRE_AFTER} for ${label} didn't pass: ${why.slice(0, 300)}. ${left > 0 ? `Will try again (at most ${PER_DAY} a day).` : paused.every((r) => r.locked) ? 'Locked in, so it stays paused.' : 'Retiring it next run.'}`));
      await report(`engine:${formatId}`, 'Video engines', 'warn', `${channel.name}: ${label} videos are paused because of a bug in how this format is drawn. Self-repair try ${n} of ${RETIRE_AFTER} didn't fix it. Other formats keep posting.`, left > 0 ? `Nothing to do: it tries again automatically (at most ${PER_DAY} a day) and retires the format after ${RETIRE_AFTER} failed tries${paused.some((r) => r.locked) ? ' (locked-in channels keep it paused instead)' : ''}.` : paused.every((r) => r.locked) ? `It stays paused because you locked it in. Ask Claude to fix the ${label} renderer by hand.` : `It will be retired next run. To keep it, ask Claude to fix the ${label} renderer by hand.`);
      return;
    }

    // ---- passed: save the patch, bring the format back everywhere it was paused for this
    const prev = state.patches[formatId];
    state.patches[formatId] = { code, base: codeVersion(formatId), codeHash: ownCodeHash(formatId), n: (prev?.n ?? 0) + 1, at: new Date().toISOString(), summary: explanation.slice(0, 300) };
    await record(true, explanation);
    await loadRegistry(true);
    const reason = `Self-repair fixed the renderer: ${explanation} Test videos passed the reviewer and the engine checks; back in rotation.`.slice(0, 400);
    await db.from('channel_formats').update({ status: 'active', weight: 0.25, reason, status_since: new Date().toISOString() }).in('channel_id', paused.map((r) => r.channel_id)).eq('format_id', formatId).eq('status', 'faded');
    await report(`engine:${formatId}`, 'Video engines', 'ok', `${label}: self-repair fixed the renderer, back in rotation.`);
    await run.ok(`Fixed ${label} (try ${n}): ${explanation} ${passed.length} test videos passed (${passed.map((p) => `${p.score}/10`).join(', ')}). Back in rotation.`, { video: passed[0]?.video || undefined, code });
  } catch (e) {
    if (isPlanLimit(e)) { await run.fail(e); throw e; } // not the patch's fault: don't count it
    await record(false, `error: ${String((e as Error).message).slice(0, 200)}`);
    await run.fail(e);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

