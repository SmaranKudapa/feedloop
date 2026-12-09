/**
 * Reviewer: watches every rendered video before it can be queued.
 * Looks at a 12-frame contact sheet plus the plan (hook, competitors, data, winner, caption) and
 * checks it makes sense, the important action is visible, nothing random happens, the text is
 * minimal and readable, and every lesson learned so far is respected. Bad videos become
 * "iterations" and get fixed; problems become new lessons so they aren't repeated.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Channel } from '../db.js';
import { CRUSH_FAMILY, getFormat, hasLeaderboard, MATH_FAMILY } from '../formats/index.js';
import { allowsFor, lessonsFor, lessonsText, type Lesson } from '../lessons.js';
import type { QaFact } from '../render/render.js';

/** Engine-measured facts below these values fail the video outright (no need to trust a vision guess). */
export const QA_MIN: Record<string, { min: number; problem: string; rule: string }> = {
  leader_on_screen: { min: 0.97, problem: 'The leading marble left the screen during the race', rule: 'Race camera must keep the leading marble between the hook and the leaderboard at all times' },
  balls_in_arena: { min: 0.99, problem: 'A ball escaped the String battle arena', rule: 'String battle physics must keep every ball inside the round arena' },
  crush_contained: { min: 0.99, problem: 'Balls got outside the Crush Labs arena before it burst', rule: 'Crusher physics must keep every ball inside the ring until the explosion' },
  math_contained: { min: 0.99, problem: 'A math ball left the Math War arena', rule: 'Math duel physics must keep every ball inside the graph-paper arena' },
  math_finished: { min: 1, problem: 'The math fight ran out of time instead of ending by knockout', rule: 'Math duels must end by knockout (the engine tunes the fight length)' },
  fighters_in_frame: { min: 0.95, problem: 'Fighters on the platform went outside the frame', rule: 'Data showdown zoom must keep every fighter on the platform inside the frame' },
};
import { askJSON } from '../llm.js';
import type { SimSpec } from '../render/types.js';

export interface Issue { problem: string; severity: 'blocker' | 'minor'; rule: string; applies_to: 'this_format' | 'all'; fix_in: 'plan' | 'engine' }
export type Strictness = 'relaxed' | 'normal' | 'strict';
export const strictnessOf = (ch: Channel): Strictness => (['relaxed', 'normal', 'strict'].includes((ch as any).style?.reviewer?.strictness) ? (ch as any).style.reviewer.strictness : 'normal');
const STRICT_NOTE: Record<Strictness, string> = {
  relaxed: 'Only mark a blocker if a viewer would be confused or feel cheated. Polish issues are minor. A simple, clear video passes.',
  normal: 'Mark a blocker if it would make a viewer scroll away or feel cheated.',
  strict: 'Hold a high bar: anything that looks unpolished or unclear is a blocker.',
};

export interface Verdict { pass: boolean; score: number; summary: string; issues: Issue[]; violated: Lesson[]; fix: string }

function contactSheet(videoPath: string, duration: number, dir: string) {
  const out = join(dir, 'review-sheet.png');
  const n = 12;
  // 360px-wide frames so flags, labels and small marbles are actually legible to the reviewer
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', videoPath, '-vf', `fps=${(n / Math.max(1, duration)).toFixed(4)},scale=360:-1,tile=4x3:padding=6:color=white`, '-frames:v', '1', out]);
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

export async function reviewVideo(channel: Channel, args: { videoPath: string; dir: string; duration: number; winner: string | null; qa?: QaFact[]; spec: SimSpec; title: string; caption: string; postId?: string }): Promise<Verdict> {
  const { spec } = args;
  const fmt = getFormat(spec.template);
  const lessons = await lessonsFor(channel, spec.template);
  const allows = await allowsFor(channel, spec.template);
  const strictness = strictnessOf(channel);
  const images = contactSheet(args.videoPath, args.duration, args.dir);
  const board = hasLeaderboard(spec.template);
  const crushy = fmt?.family === CRUSH_FAMILY; // Crush Labs: no hook text, no end card
  const mathy = fmt?.family === MATH_FAMILY; // Math War: header + HP bars + move names, no hook text
  const survival = spec.template === 'last_color_standing', teamCrush = spec.template === 'team_crush';
  const tourney = spec.template === 'math_tournament';
  // What the last frame is, per family (so an intended ending is never flagged)
  const lastFrame = mathy ? (tourney ? 'the tournament bracket with this match\'s winner moving on' : 'the winner screen: the winning ball, "WINS" and its win-loss RECORD')
    : crushy ? (survival ? 'the last colour standing: its count glows and grows under the arena' : teamCrush ? 'just after the explosion: the arena is (nearly) empty because everything flew off screen; under it the winning colour\'s count has grown and glows, the others are dimmed' : 'just after the explosion: the arena is (nearly) empty because everything flew off screen, the final count stays under it')
    : `end card${board ? ': the final leaderboard' : ''}`;
  const comps = spec.competitors.map((c) => `${c.label}${c.statText ? ` (${spec.stat?.label}: ${c.statText})` : ''}`).join(', ');
  const v = await askJSON<{ pass: boolean; score: number; summary: string; issues: Issue[]; violated_lessons: number[]; fix: string }>(
    `You are reviewing a vertical short video before it is posted on "${channel.name}".
Image 1: 12 frames in order (left to right, top to bottom) spread across the whole ${Math.round(args.duration)}s video. Image 2: the final frame (${lastFrame}).

THE PLAN
- Format: ${fmt?.label ?? spec.template} — ${fmt?.pitch ?? ''}
- BY DESIGN (never flag these): ${fmt?.design ?? 'the mechanic described above'} ${spec.brand?.mascot?.enabled === false ? 'This channel has no mascot on purpose.' : "The small host mascot in the bottom-left corner is the channel's signature and always stays."} ${mathy ? 'There is no hook text on screen (the hook is the title idea); the header with the fighters and VS, the HP bars with numbers, the short move explanations above each bar (lit while that move fires), the move-name chip above a ball while it casts, damage numbers, "FIGHT!" and the winner screen with the record are the channel\'s look, not extra text.' : crushy ? `Text is intentionally almost nothing (${teamCrush || survival ? 'one live count per colour under the arena' : 'one live counter under the arena, plus a hero tagline in hero videos'}); there is no hook text and no end card, by the owner\'s choice.` : 'Text is intentionally minimal (hook, 1-2 word banner, answer) by the owner\'s choice.'}${board ? ` The ending is the owner's choice too: the winner for a moment, then a FULL LEADERBOARD that lists every competitor's final place, flag, name${spec.stat ? ` and real ${spec.stat.label} value` : ''}, shown for a quick 1.5 s at the very end (short on purpose; never flag it as too brief). That leaderboard is the answer, not extra text: never call it too much text, a wall of text, subtitles or a dragged-out ending.` : ''}${allows.length ? `
- THE OWNER SAID THESE ARE FINE (never flag them again): ${allows.map((a) => a.rule.replace(/^Fine by the owner:\s*/i, '')).join(' | ')}` : ''}
- Strictness the owner chose: ${strictness.toUpperCase()}. ${STRICT_NOTE[strictness]}
- ${crushy || mathy ? 'Hook (title idea only, NOT drawn on screen)' : 'Hook on screen'}: "${spec.hook.replace(/\*/g, '')}"
- Competitors: ${comps || '(none)'}
- ${spec.stat ? `Data: competitor size = real ${spec.stat.label}` : 'No data stat'}${spec.melody ? `\n- Melody: ${spec.melody}` : ''}
- Result the engine reported: ${args.winner ?? 'n/a'}
${(args.qa ?? []).length ? `- Measured by the engine on every frame (exact, trust these over what you think you see): ${(args.qa ?? []).map((q) => `${q.label}: ${Math.round(q.value * 100)}%`).join('; ')}` : ''}
- Title: "${args.title}"  Caption: "${args.caption}"

CHECK EVERYTHING
1. It makes sense: ${mathy ? 'each ball\'s moves visibly fit its math idea (a graph move is the ball\'s own function, possibly negated, flipped, stretched or shifted to reach the enemy: that is correct, never a bug; graphs have no equation label on purpose), hits lower HP, and the winner shown at the end is the ball still standing' : crushy ? (survival ? 'balls are crushed only where the machine squeezes them and then vanish (nothing multiplies in this mode), colours get wiped out, and the last colour left wins (no explosion in this mode)' : teamCrush ? 'balls are crushed only where the machine squeezes them and pop into more balls of THEIR OWN colour, the colours race, and when the arena is packed it explodes; the biggest count wins' : 'balls get crushed only where the machine squeezes them, crushes multiply the balls, the arena fills up past full and then explodes') : 'what happens matches the hook; the result is clear and consistent with the plan/data; the end card names the right answer'}.${board ? ' On the final leaderboard, place 1 is the winner and each value matches the competitor data above.' : ''}
2. The important action is visible the whole time (e.g. in a race the first-place marble is on screen; nothing key is off-screen, cut off, or hidden behind the hook text, leaderboard or mascot).
3. No random mid-video events (sudden speed-ups, gravity flips, arena/funnel shrinking "twists", chaos).${mathy ? ' In Math War the balls\' own moves are NOT random events: teleports, shrinking ε-zones, pulls and pushes, growing or shrinking balls, walls, minions, orbiting satellites, shields, beams and graph attacks are all abilities of the ball that casts them, and its move name shows when it fires.' : crushy ? ' In Crush Labs the machine moving on its rhythm, the crush multiplying balls, and the ring bulging and reddening as it overfills are the format, not twists.' : ''}
4. Minimal text: ${mathy ? `only the fighter header${tourney ? ' with the stage chip' : ''}, HP bars with their short move explanations, attack-name chips, damage numbers and the result` : crushy ? (teamCrush || survival ? 'only the per-colour counts under the arena' : 'only the counter under the arena (and the hero tagline if there is one)') : 'only the hook, at most a 1-2 word banner, the answer'}${board ? ' (here the answer is the final leaderboard)' : ''}. No subtitles. Text is readable, not overlapping, not cut off.
5. Looks good: not blank or glitchy, competitors distinguishable, flags/labels correct, no overlapping mess, no huge empty areas.
6. Title/caption don't spoil or hint the answer.
7. Every lesson below is respected.

LESSONS LEARNED SO FAR (numbered):
${lessonsText(lessons)}

Grade on this scale: 9-10 = scroll-stopping and flawless; 7-8 = clear and satisfying, small nitpicks only; 5-6 = works but something is off; under 5 = confusing or broken. A clean, understandable video with an obvious result should pass even if it's simple. Don't invent problems to look thorough, and don't flag the same thing twice.

Be strict but fair: a viewer should never be confused. Mark something a blocker only if it would make a viewer scroll away or feel cheated. Say for each problem whether a different PLAN (competitors, data, hook, length, caption) would fix it, or whether it's in the ENGINE (drawing, camera, physics, layout). Re-use existing lesson numbers instead of restating them.`,
    schema,
    'You are a strict QA reviewer and short-form video editor. You look carefully at every frame.',
    2000, { channelId: channel.id, postId: args.postId, agent: 'reviewer' }, { images },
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
