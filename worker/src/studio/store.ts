/**
 * Plans One Million Studios skits (family 'studio').
 *
 * 1. Topics are found over time (owner, Dec 27 2026: "the topics should also be generated over time"): a bank of topics
 *    in worker_state, refilled from what is new in Roblox (announcements, Creator Hub updates, trending games), what this
 *    channel's videos and the old NAS Group shorts did, and what beginners keep asking. A topic is never used twice.
 * 2. The skit is written for the format picked for this slot (the four built-ins, or one the Format Lab invented).
 * 3. Its scripts are type-checked with Roblox's API (render/studio/luau.ts) and the plan is checked; problems go back to
 *    the writer, up to twice.
 * 4. A picture of every line is drawn and looked at before anything is rendered, with one chance to fix what is wrong.
 */
import { readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Idea } from '../agents/ideator.js';
import { config } from '../config.js';
import { db, type Channel, type Post, type Run } from '../db.js';
import { STUDIO_FAMILY, type FormatDef } from '../formats/index.js';
import { instructionsFor } from '../instructions.js';
import { lessonsFor, lessonsText } from '../lessons.js';
import { isPlanLimit } from '../limits.js';
import { askJSON } from '../llm.js';
import { checkProgram } from '../render/studio/luau.js';
import { check, type StudioPlan } from '../render/studio/plan.js';
import { preview } from '../render/studio/render.js';
import type { SimSpec } from '../render/types.js';

const EXAMPLE = join(dirname(fileURLToPath(import.meta.url)), 'samples/remote-events.json');
const studioOf = (spec: any): StudioPlan | null => spec?.custom?.studio ?? null;
const norm = (s: string) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
type Meta = { channelId: string; postId: string; agent: 'ideator' };

export interface Topic { topic: string; format: string; hook: string; why: string; source?: string; added?: string }
interface Draft { title: string; caption: string; hashtags: string[]; concept: string; why_viral: string; predicted_score: number; plan: StudioPlan }

/** What this channel already made, newest first, with views: topics are never repeated and results steer the next ones. */
async function history(channel: Channel, postId: string) {
  const { data } = await db.from('posts').select('title,spec,status,publications(views)').eq('channel_id', channel.id).neq('id', postId).not('spec->custom->studio', 'is', null).order('created_at', { ascending: false }).limit(300);
  const rows = (data ?? []) as any[];
  const topics = new Set(rows.map((r) => norm(studioOf(r.spec)?.topic ?? '')).filter(Boolean));
  const recent = rows.slice(0, 12).map((r) => { const v = (r.publications ?? []).reduce((m: number, x: any) => m + (x.views ?? 0), 0); return `- "${r.title}" (${r.spec?.template}, topic: ${studioOf(r.spec)?.topic ?? '?'})${r.status === 'published' ? `: ${v} views` : ` (${r.status})`}`; });
  return { topics, recent };
}

/** The topic bank. Refilled when fewer than 6 fresh topics fit the formats this channel uses now. */
async function topicFor(channel: Channel, def: FormatDef, formats: FormatDef[], used: Awaited<ReturnType<typeof history>>, meta: Meta, run: Run): Promise<Topic> {
  const key = `studio-topics:${channel.id}`, { data } = await db.from('worker_state').select('value').eq('key', key).maybeSingle();
  let bank = (((data as any)?.value?.topics ?? []) as Topic[]).filter((t) => t?.topic && !used.topics.has(norm(t.topic)));
  const fits = (t: Topic) => t.format === def.id;
  if (bank.filter(fits).length < 2 || bank.length < 6) {
    const today = new Date().toISOString().slice(0, 10);
    const out = await askJSON<{ topics: Topic[] }>(
      `${instructionsFor('scout', channel)}\n\nToday is ${today}. Find 16 topics for "${channel.name}", a YouTube Shorts channel that explains Roblox Studio scripting and building to beginners as short skits (niche: ${channel.niche}).\n\nWHERE TOPICS COME FROM (search the web; open the pages):\n- What is new in Roblox for creators in the last two months: DevForum announcements, Creator Hub release notes and new APIs, Studio features. A new feature explained early is the biggest win (this channel's best videos were "how to change your game to R6" right after the update, 273K views, and "add ANY avatar" with a new plugin, 315K).\n- Mechanics from games that are trending on Roblox right now ("how to make the X from <game>").\n- What beginners keep asking (DevForum Scripting Support, r/robloxgamedev): the concepts people get stuck on.\n- Classic beginner topics that did well before on the old NAS Group shorts: all types of scripts (88K), morph pad (103K), talking NPC (63K), kick a player (47K), loading screen (35K), currency GUI (34K), RemoteEvents (32K), stamina bar (31K), raycasting (28K), leaderstats (28K), kill brick (28K).\n\nOUR VIDEOS SO FAR (never repeat a topic; lean towards what got views):\n${used.recent.join('\n') || '(none yet)'}\n\nFORMATS (give each topic the format it fits best; spread them over all of them):\n${formats.map((f) => `- ${f.id} (${f.label}): ${f.pitch}`).join('\n')}\n\nEach topic must be teachable in under a minute with real Luau code that works today. Say where it came from (source: the page, or "classic").`,
      { type: 'object', required: ['topics'], properties: { topics: { type: 'array', items: { type: 'object', required: ['topic', 'format', 'hook', 'why'], properties: { topic: { type: 'string', description: 'the concept or mechanic, a few words' }, format: { type: 'string', enum: formats.map((f) => f.id) }, hook: { type: 'string', description: 'what Noob wants to make, one line' }, why: { type: 'string', description: 'why people want this now' }, source: { type: 'string' } } } } } },
      `You find video topics for "${channel.name}". You never invent a Roblox feature or API; you check it on the web.`, 4000, meta, { web: true });
    const fresh = (out.topics ?? []).filter((t) => t?.topic && !used.topics.has(norm(t.topic)) && !bank.some((b) => norm(b.topic) === norm(t.topic))).map((t) => ({ ...t, added: today }));
    bank = [...bank, ...fresh].slice(-60);
    await run.log(`Found ${fresh.length} new topics: ${fresh.slice(0, 6).map((t) => t.topic).join(', ')}${fresh.length > 6 ? '...' : ''}`, 'info', { topics: fresh });
  }
  const pick = bank.find(fits) ?? bank[0];
  if (!pick) throw new Error('No fresh topic was found for this skit; trying again on the next run.');
  await db.from('worker_state').upsert({ key, value: { topics: bank.filter((t) => t !== pick) }, updated_at: new Date().toISOString() });
  return pick;
}

const planSchema = () => ({ type: 'object', required: ['title', 'caption', 'hashtags', 'concept', 'why_viral', 'predicted_score', 'plan'], properties: {
  title: { type: 'string', description: 'the video title, max 70 characters, says what they will be able to make or understand' }, caption: { type: 'string', description: '1-2 lines' }, hashtags: { type: 'array', items: { type: 'string' } },
  concept: { type: 'string' }, why_viral: { type: 'string' }, predicted_score: { type: 'number' },
  plan: { type: 'object', description: 'custom.studio, exactly as THE PLAN describes', required: ['title', 'topic', 'lines', 'end', 'program'], properties: { title: { type: 'string' }, topic: { type: 'string' }, facts: { type: 'array', items: { type: 'string' } }, end: { type: 'string' }, lines: { type: 'array', items: { type: 'object' } }, program: { type: 'array', items: { type: 'object', required: ['name', 'kind', 'parent', 'code'], properties: { name: { type: 'string' }, kind: { type: 'string', enum: ['Script', 'LocalScript', 'ModuleScript'] }, parent: { type: 'string' }, code: { type: 'string' } } } } } },
} });

const toIdea = (d: Draft, plan: StudioPlan, def: FormatDef, topic?: Topic): { idea: Idea; spec: SimSpec } => {
  const title = String(d.title || plan.title).slice(0, 90), n = Number(d.predicted_score), spec: SimSpec = {
    template: def.id, seed: 1, durationSec: 55, hook: plan.title || title, competitors: [], custom: { studio: plan }, palette: { bg: '#000000', fg: '#ffffff', accent: '#4aa8ff' }, twist: { kind: 'none', atSec: 10, banner: '' }, params: {}, endCard: '', sound: { scale: 'major', root: 60 } } as SimSpec;
  return { idea: { title, concept: String(d.concept ?? topic?.topic ?? ''), why_viral: String(d.why_viral ?? topic?.why ?? ''), predicted_score: Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 50, caption: String(d.caption ?? '').trim(), hashtags: Array.isArray(d.hashtags) ? d.hashtags.slice(0, 6).map(String) : [], spec }, spec };
};

/** Every problem with a plan: the plan's own checks and the Luau checker's errors. */
async function problemsOf(raw: unknown): Promise<{ plan: StudioPlan; problems: string[] }> {
  const { plan, problems } = check(raw); if (!plan.program.length) return { plan, problems };
  const code = await checkProgram(plan.program);
  return { plan, problems: [...problems, ...code.errors.map((e) => `the scripts don't pass Luau's checker (strict, Roblox types): ${e}`)] };
}

/** The next skit. `redo` = the reviewer turned the last try down: same topic, the plan fixed. */
export async function planStudio(channel: Channel, post: Post, run: Run, def: FormatDef, formats: FormatDef[], redo?: { idea: Idea; spec: SimSpec; problems: string }): Promise<{ idea: Idea; spec: SimSpec }> {
  const meta: Meta = { channelId: channel.id, postId: post.id, agent: 'ideator' }, used = await history(channel, post.id), lessons = await lessonsFor(channel, def.id);
  const rules = `${instructionsFor('ideator', channel, { format: def, family: STUDIO_FAMILY })}\n\nLEARNED - LESSONS FROM REVIEWING PAST VIDEOS:\n${lessonsText(lessons)}\n\nA SKIT THE OWNER LIKES (its craft and its shape; for the "${def.label}" format follow that format's guide):\n${JSON.stringify(JSON.parse(readFileSync(EXAMPLE, 'utf8')))}`;
  const play = (channel.style as any)?.strategy?.playbook;
  const past = `${play ? `LEARNED - STRATEGIST PLAYBOOK:\n- Do: ${(play.do ?? []).join(' | ')}\n- Avoid: ${(play.dont ?? []).join(' | ')}\n- Why winners won: ${(play.insights ?? []).join(' | ')}\n\n` : ''}OUR LATEST VIDEOS (don't repeat a topic or a joke):\n${used.recent.join('\n') || '(none yet)'}`;
  const system = `You are the head writer of "${channel.name}". You are a senior Roblox engineer who explains things so a beginner gets them on the first watch, and you write short, warm, funny dialogue.`;
  const before = redo && studioOf(redo.spec), brief = post.origin === 'user' ? post.prompt : null;
  let topic: Topic | undefined, d: Draft;
  if (before) {
    d = await askJSON<Draft>(`${rules}\n\nTHIS SKIT WAS RENDERED AND TURNED DOWN.\nTITLE: ${redo!.idea.title}\nPLAN:\n${JSON.stringify(before)}\n\nPROBLEMS: ${redo!.problems}\n\nReturn the whole plan with every problem fixed. Keep the topic and what works.`, planSchema(), system, 12000, meta, { model: config.storyModel });
  } else {
    topic = brief ? { topic: brief, format: def.id, hook: '', why: 'the owner asked for it' } : await topicFor(channel, def, formats, used, meta, run);
    await run.log(`Topic: ${topic.topic} (${def.label})${topic.why ? `: ${topic.why}` : ''}`, 'info', { topic });
    d = await askJSON<Draft>(`${rules}\n\n${past}\n\n${brief ? `THE OWNER'S BRIEF (follow it faithfully): """${brief}"""` : `THE TOPIC: ${topic.topic}\nWhat Noob wants: ${topic.hook}\nWhy now: ${topic.why}${topic.source ? `\nSource: ${topic.source}` : ''}`}\n\nWrite the skit in the "${def.label}" format. Check every Roblox API you use against the Creator Hub docs if you are not certain it exists and works this way today.`, planSchema(), system, 12000, meta, { model: config.storyModel, web: true });
  }
  let { plan, problems } = await problemsOf(d.plan);
  // fix what the checks found, up to twice
  for (let round = 0; round < 2 && problems.length; round++) {
    await run.log(`Fixing the plan: ${problems.slice(0, 6).join('; ')}`, 'warn');
    const better = await askJSON<Draft>(`${rules}\n\nYOUR PLAN:\n${JSON.stringify({ ...d, plan })}\n\nPROBLEMS (fix every one; for a Luau error fix the script, then copy the snippets from the fixed script again):\n- ${problems.join('\n- ')}\n\nReturn the whole plan.`, planSchema(), system, 12000, meta, { model: config.storyModel });
    const next = await problemsOf(better.plan); if (next.problems.length <= problems.length) { d = better; plan = next.plan; problems = next.problems; }
  }
  if (problems.some((x) => /Luau's checker|not in the program|add "program"/.test(x))) throw new Error(`The skit's code didn't pass the checks, so nothing was made: ${problems.filter((x) => /Luau|program/.test(x)).slice(0, 3).join('; ')}`);
  // look at it before rendering: one picture per line, and one chance to fix what is wrong
  const dir = join(config.workDir, `studio-${post.id}`);
  try {
    const p = await preview(plan, dir);
    const better = await askJSON<Draft & { good: string }>(`${rules}\n\nYOUR PLAN, DRAWN: the images show its lines in order, left to right, top to bottom (two pictures for a line that changes the board). It runs about ${Math.round(p.duration)} seconds.\nTITLE: ${d.title}\nPLAN:\n${JSON.stringify(plan)}\n\n${problems.length ? `STILL OPEN:\n- ${problems.join('\n- ')}\n\n` : ''}Look at every picture as a beginner with the sound on. Is everything a line names on the board or in a code card? Do items overlap or crowd each other? Is a code card cut off? Do the arrows point the way the message goes? Is anyone hidden? Fix what is wrong and return the whole plan; if it is all good, return it unchanged. Say what you checked in "good".`,
      { ...planSchema(), required: [...planSchema().required, 'good'], properties: { ...planSchema().properties, good: { type: 'string' } } }, system, 12000, meta, { model: config.storyModel, images: p.sheets });
    const next = await problemsOf(better.plan); if (next.plan.lines.length >= 6 && next.problems.length <= problems.length) { d = better; plan = next.plan; problems = next.problems; await run.log(`After looking at the drawn plan: ${String(better.good ?? 'done').slice(0, 300)}`); }
  } catch (e) { if (isPlanLimit(e)) throw e; await run.log(`Couldn't check the drawn plan: ${e instanceof Error ? e.message : e}`, 'warn'); } finally { rmSync(dir, { recursive: true, force: true }); }
  if (problems.length) await run.log(`Still open: ${problems.join('; ')}`, 'warn');
  return toIdea(d, plan, def, topic);
}
