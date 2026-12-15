/**
 * Reviewer: watches every rendered video before it can be queued.
 * Looks at a 12-frame (24 for stories) contact sheet plus the plan (hook, competitors, data, winner, caption) and
 * checks it makes sense, the important action is visible, the channel's own rules are followed, the text is
 * readable, and every lesson learned so far is respected (rules come from worker/src/instructions.ts). Bad videos become
 * "iterations" and get fixed; problems become new lessons so they aren't repeated.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Channel } from '../db.js';
import { getFormat, hasLeaderboard, STORY_FAMILY } from '../formats/index.js';
import { config } from '../config.js';
import { familyOf } from '../families.js';
import { instructionsFor } from '../instructions.js';
import { allowsFor, lessonsFor, lessonsText, type Lesson } from '../lessons.js';
import type { QaFact } from '../render/render.js';

/** Engine-measured facts below these values fail the video outright (no need to trust a vision guess). */
export const QA_MIN: Record<string, { min: number; problem: string; rule: string }> = {
  leader_on_screen: { min: 0.97, problem: 'The leading marble left the screen during the race', rule: 'Race camera must keep the leading marble between the hook and the leaderboard at all times' },
  balls_in_arena: { min: 0.99, problem: 'A ball escaped the String battle arena', rule: 'String battle physics must keep every ball inside the round arena' },
  crush_contained: { min: 0.99, problem: 'Balls got outside the Crush Labs arena before it burst', rule: 'Crusher physics must keep every ball inside the ring until the explosion' },
  math_contained: { min: 0.99, problem: 'A math ball left the Math War arena', rule: 'Math duel physics must keep every ball inside the graph-paper arena' },
  math_finished: { min: 1, problem: 'The math fight ran out of time instead of ending by knockout', rule: 'Math duels must end by knockout (the engine tunes the fight length)' },
  story_framed: { min: 0.9, problem: 'A character the shot is about was outside the frame', rule: 'The story camera must keep the focus character\'s face inside the frame in every shot' },
  story_clear: { min: 0.95, problem: 'Characters overlapped or hid each other', rule: 'The story engine must stand everyone side by side in one row, a body\'s width apart' },
  story_captions_fit: { min: 1, problem: 'A caption line was too wide for the screen', rule: 'Story captions must break into phrases that fit the screen width' },
  fighters_in_frame: { min: 0.95, problem: 'Fighters on the platform went outside the frame', rule: 'Data showdown zoom must keep every fighter on the platform inside the frame' },
};
import { askJSON } from '../llm.js';
import type { SimSpec } from '../render/types.js';

export interface Issue { problem: string; severity: 'blocker' | 'minor'; rule: string; applies_to: 'this_format' | 'all'; fix_in: 'plan' | 'engine' }
export type Strictness = 'relaxed' | 'normal' | 'strict';
/** The owner can turn the reviewer off for a channel (dashboard → Settings → Reviewer): videos are then queued unchecked. */
export const reviewerOn = (ch: Channel) => (ch as any).style?.reviewer?.enabled !== false;
export const strictnessOf = (ch: Channel): Strictness => (['relaxed', 'normal', 'strict'].includes((ch as any).style?.reviewer?.strictness) ? (ch as any).style.reviewer.strictness : 'normal');
const STRICT_NOTE: Record<Strictness, string> = {
  relaxed: 'Only mark a blocker if a viewer would be confused or feel cheated. Polish issues are minor. A simple, clear video passes.',
  normal: 'Mark a blocker if it would make a viewer scroll away or feel cheated.',
  strict: 'Hold a high bar: anything that looks unpolished or unclear is a blocker.',
};

export interface Verdict { pass: boolean; score: number; summary: string; issues: Issue[]; violated: Lesson[]; fix: string }

function contactSheet(videoPath: string, duration: number, dir: string, n = 12) {
  const out = join(dir, 'review-sheet.png');
  // story videos get 24 frames (6x4) so a hidden character, a popping prop or a bad camera cut is not missed
  const tile = n === 24 ? '4x6' : '4x3';
  // 360px-wide frames so flags, labels and small marbles are actually legible to the reviewer
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', videoPath, '-vf', `fps=${(n / Math.max(1, duration)).toFixed(4)},scale=360:-1,tile=${tile}:padding=6:color=white`, '-frames:v', '1', out]);
  const last = join(dir, 'review-end.png');
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-sseof', '-0.6', '-i', videoPath, '-frames:v', '1', '-vf', 'scale=720:-1', last]); // big enough to read a full leaderboard
  return [out, last].map((p) => `data:image/png;base64,${readFileSync(p).toString('base64')}`);
}

const schema = {
  type: 'object', required: ['pass', 'score', 'summary', 'issues', 'violated_lessons', 'fix'],
  properties: {
    pass: { type: 'boolean', description: 'true only if this is good enough to post as-is' },
    score: { type: 'number', description: '0-10 overall quality as a short-form video' },
    summary: { type: 'string', description: 'One sentence verdict' },
    issues: { type: 'array', items: { type: 'object', required: ['problem', 'severity', 'rule', 'applies_to', 'fix_in'], properties: {
      fix_in: { type: 'string', enum: ['plan', 'engine'], description: 'plan = fixable by choosing different competitors/data/hook/length/caption; engine = a drawing/physics/camera/layout problem in the renderer itself that no plan change can fix' },
      problem: { type: 'string', description: 'What is wrong in THIS video, concretely (which frame, what)' },
      severity: { type: 'string', enum: ['blocker', 'minor'] },
      rule: { type: 'string', description: 'For plan issues: a general rule for future plans (one sentence). For engine issues: a short description of the code fix needed.' },
      applies_to: { type: 'string', enum: ['this_format', 'all'] },
    } } },
    violated_lessons: { type: 'array', items: { type: 'number' }, description: 'Numbers of existing lessons this video breaks (re-use these instead of writing a new rule that says the same thing)' },
    fix: { type: 'string', description: 'Concrete changes to the plan/spec that would fix the blockers (or "" if it passes)' },
  },
};

/**
 * The reviewer's prompt. Every rule comes from the layers in worker/src/instructions.ts (channel rules first,
 * then the format's design, then the engine family); this function only adds the video's own facts and the
 * checklist. Nothing about taste is written here: "how much text" etc. is the channel's call.
 */
export function reviewPrompt(channel: Channel, a: { duration: number; winner: string | null; qa?: QaFact[]; spec: SimSpec; title: string; caption: string; lessons: Lesson[]; allows: Lesson[]; strictness: Strictness }): string {
  const { spec } = a;
  const fmt = getFormat(spec.template);
  const fam = familyOf(fmt?.family);
  const leaderboard = hasLeaderboard(spec.template);
  const r = fam.review(spec, { leaderboard });
  const comps = spec.competitors.map((c) => `${c.label}${c.statText ? ` (${spec.stat?.label}: ${c.statText})` : ''}`).join(', ');
  const mascot = spec.brand?.mascot?.enabled ? ` The channel's mascot ${spec.brand.mascot.name ? `${spec.brand.mascot.name} ` : ''}in the bottom-left corner is its signature and always stays.` : '';
  const hookOnScreen = fam.id === 'physics-sim';
  return `You are reviewing a vertical short video before it is posted on "${channel.name}".
Image 1: ${fam.id === STORY_FAMILY ? 24 : 12} frames in order (left to right, top to bottom) spread across the whole ${Math.round(a.duration)}s video. Image 2: the final frame (${r.lastFrame}).

${instructionsFor('reviewer', channel, { format: fmt, family: fmt?.family })}

ENGINE NOTES FOR REVIEWING (by design, never flag): on screen the engine draws ${r.text}.${r.notRandom ? ` ${r.notRandom}` : ''}${r.extra ? ` ${r.extra}` : ''}${mascot}${a.allows.length ? `\n\nTHE OWNER SAID THESE ARE FINE (never flag them again): ${a.allows.map((x) => x.rule.replace(/^Fine by the owner:\s*/i, '')).join(' | ')}` : ''}

THIS VIDEO
- Format: ${fmt?.label ?? spec.template} — ${fmt?.pitch ?? ''}
- Strictness the owner chose: ${a.strictness.toUpperCase()}. ${STRICT_NOTE[a.strictness]}
- ${hookOnScreen ? 'Hook on screen' : 'Hook (title idea only, NOT drawn on screen)'}: "${spec.hook.replace(/\*/g, '')}"
- Competitors: ${comps || '(none)'}
- ${spec.stat ? `Data: competitor size = real ${spec.stat.label}` : 'No data stat'}${spec.melody ? `\n- Melody: ${spec.melody}` : ''}
- Result the engine reported: ${a.winner ?? 'n/a'}
${(a.qa ?? []).length ? `- Measured by the engine on every frame (exact, trust these over what you think you see): ${(a.qa ?? []).map((q) => `${q.label}: ${Math.round(q.value * 100)}%`).join('; ')}` : ''}
- Title: "${a.title}"  Caption: "${a.caption}"

CHECK EVERYTHING
1. It makes sense: ${r.sense}.${leaderboard ? ' On the final leaderboard, place 1 is the winner and each value matches the competitor data above.' : ''}
2. The important action is visible the whole time (nothing key is off-screen, cut off, or hidden behind text, a leaderboard or a mascot).
3. Every CHANNEL RULE above is followed.
4. Text on screen: only what the engine draws (above) and what the channel rules allow; readable, not overlapping, not cut off.
5. Looks good: not blank or glitchy, competitors distinguishable, labels correct, no overlapping mess, no huge empty areas.
6. Title/caption don't spoil or hint the answer, and only promise what the video shows.
7. Every lesson below is respected (unless a channel rule says otherwise).

LEARNED - LESSONS SO FAR (numbered):
${lessonsText(a.lessons)}

Grade on this scale: 9-10 = scroll-stopping and flawless; 7-8 = clear and satisfying, small nitpicks only; 5-6 = works but something is off; under 5 = confusing or broken. A clean, understandable video with an obvious result should pass even if it's simple.

Say for each problem whether a different PLAN (competitors, data, hook, length, caption) would fix it, or whether it's in the ENGINE (drawing, camera, physics, layout). Re-use existing lesson numbers instead of restating them.`;
}

export async function reviewVideo(channel: Channel, args: { videoPath: string; dir: string; duration: number; winner: string | null; qa?: QaFact[]; spec: SimSpec; title: string; caption: string; postId?: string }): Promise<Verdict> {
  const { spec } = args;
  const lessons = await lessonsFor(channel, spec.template);
  const allows = await allowsFor(channel, spec.template);
  const strictness = strictnessOf(channel);
  const images = contactSheet(args.videoPath, args.duration, args.dir, getFormat(spec.template)?.family === STORY_FAMILY ? 24 : 12);
  const v = await askJSON<{ pass: boolean; score: number; summary: string; issues: Issue[]; violated_lessons: number[]; fix: string }>(
    reviewPrompt(channel, { ...args, lessons, allows, strictness }),
    schema,
    `You are the QA reviewer and short-form video editor for "${channel.name}". You follow the channel's rules first. You look carefully at every frame.`,
    2000, { channelId: channel.id, postId: args.postId, agent: 'reviewer' }, { images, ...(getFormat(spec.template)?.family === STORY_FAMILY ? { model: config.storyModel } : {}) },
  );
  const issues = Array.isArray(v.issues) ? v.issues : [];
  const blockers = issues.filter((i) => i.severity === 'blocker');
  const violated = (v.violated_lessons ?? []).map((n) => lessons[n - 1]).filter(Boolean);
  // hard engine checks (these always count, whatever the strictness)
  const hard: Issue[] = [];
  for (const q of args.qa ?? []) {
    const lim = QA_MIN[q.key];
    if (lim && q.value < lim.min) {
      const issue: Issue = { problem: `${lim.problem} (${Math.round(q.value * 100)}% of the time it was fine; needs ${Math.round(lim.min * 100)}%)`, severity: 'blocker', rule: lim.rule, applies_to: 'this_format', fix_in: 'engine' };
      issues.push(issue); blockers.push(issue); hard.push(issue);
    }
  }
  const ownerBroken = violated.some((l) => l.source === 'owner');
  const score = Number(v.score) || 0;
  const pass = strictness === 'relaxed' ? score >= 5 && hard.length === 0 && !ownerBroken
    : strictness === 'strict' ? !!v.pass && score >= 7 && blockers.length === 0 && violated.length === 0
    : !!v.pass && score >= 6 && blockers.length === 0 && !ownerBroken;
  return { pass, score: Number(v.score) || 0, summary: v.summary ?? '', issues, violated, fix: v.fix ?? '' };
}
