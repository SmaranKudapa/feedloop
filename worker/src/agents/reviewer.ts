/**
 * Reviewer: watches every rendered video before it can be queued.
 * Looks at a 12-frame (24 for stories and news skits) contact sheet plus the plan (hook, competitors, data, winner, caption) and
 * checks it makes sense, the important action is visible, the channel's own rules are followed, the text is
 * readable, and every lesson learned so far is respected (rules come from worker/src/instructions.ts). Bad videos become
 * "iterations" and get fixed; problems become new lessons so they aren't repeated.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Channel } from '../db.js';
import { engineOf, KATHA_FAMILY, getFormat, hasLeaderboard, NEWS_FAMILY, STORY_FAMILY, STUDIO_FAMILY, ITHIHASA_FAMILY, TOON_FAMILY } from '../formats/index.js';
import { config } from '../config.js';
import { familyFor, reviewFor } from '../families.js';
import { instructionsFor } from '../instructions.js';
import { allowsFor, lessonsFor, lessonsText, type Lesson } from '../lessons.js';
import type { QaFact } from '../render/render.js';
import { clipOf } from '../render/clip.js';
import { db } from '../db.js';

/** Engine-measured facts below these values fail the video outright (no need to trust a vision guess). */
export const QA_MIN: Record<string, { min: number; problem: string; rule: string; fix_in?: 'plan' }> = {
  studio_words: { min: 0.88, problem: 'A character said the wrong words', rule: 'Every line is spoken word for word', fix_in: 'plan' },
  studio_clear: { min: 0.75, problem: 'The music or effects were louder than the voices', rule: 'Every spoken line can be understood', fix_in: 'plan' },
  studio_take: { min: 1, problem: 'The recording from Roblox Studio is broken', rule: 'The recording is whole, never white and never frozen' },
  toon_words: { min: 0.93, problem: 'A character said the wrong words', rule: 'Every line is spoken word for word', fix_in: 'plan' },
  toon_clear: { min: 0.8, problem: 'The music or effects were louder than the voices', rule: 'Every spoken line can be understood', fix_in: 'plan' },
  toon_cards: { min: 1, problem: 'A channel had no name card of its own', rule: 'The remote, static and a card (Channel, number, kind of show) in its own lettering at every channel', fix_in: 'plan' },
  katha_alive: { min: 0.8, problem: 'Somebody stood still when a shot ended', rule: 'Every action is still going when the cut comes', fix_in: 'plan' },
  katha_clear: { min: 0.93, problem: 'Characters covered each other\'s faces', rule: 'In a group everybody is seen', fix_in: 'plan' },
  katha_framed: { min: 0.85, problem: 'The main figure\'s face was outside the picture', rule: 'The face of whoever a shot is about is in the picture', fix_in: 'plan' },
  katha_drawn: { min: 0.95, problem: 'Part of the film is an empty picture', rule: 'Every shot shows something', fix_in: 'plan' },
  katha_words: { min: 1, problem: 'Words that are not the title, a name or a sound are on screen', rule: 'The only words are the title, names and drawn sounds', fix_in: 'plan' },
  katha_beat: { min: 0.95, problem: 'Drum strokes were off the beat', rule: 'Every stroke and note is on the beat grid' },
  katha_steady: { min: 0.8, problem: 'The rhythm changed during the film', rule: 'One groove from start to end' },
  news_framed: { min: 0.85, problem: 'Who a shot is about was not in the picture', rule: 'Every shot shows the people and things it is about', fix_in: 'plan' },
  news_clear: { min: 0.85, problem: 'Characters stood inside each other', rule: 'People and animals never overlap', fix_in: 'plan' },
  news_pace: { min: 0.68, problem: 'Too much of the video is silent', rule: 'At most two short pauses for a joke; the rest plays while the narrator talks', fix_in: 'plan' },
  news_grounded: { min: 0.95, problem: 'Something hung in the air', rule: 'Everything stands on something, is held in a hand, or really flies', fix_in: 'plan' },
  news_obvious: { min: 0.6, problem: 'A joke depends on something that is hard to notice', rule: 'The camera zooms in on the thing that makes a joke funny', fix_in: 'plan' },
  news_shown: { min: 0.85, problem: 'The narrator named things that were not on screen', rule: 'Everything the narrator names is visible when it is named', fix_in: 'plan' },
  ithihasa_grounded: { min: 0.94, problem: 'Feet or hooves slid over the ground', rule: 'Whoever walks moves exactly as fast as their feet (walk, steps)', fix_in: 'plan' },
  ithihasa_faces: { min: 0.93, problem: 'A face was hidden behind somebody else', rule: 'Nobody who matters stands in front of somebody else\'s face', fix_in: 'plan' },
  ithihasa_reach: { min: 0.90, problem: 'Hands did not get to what they reach for', rule: 'Arms can really reach what they hold or touch', fix_in: 'plan' },
  ithihasa_alive: { min: 0.85, problem: 'Somebody stood stiff for a whole shot', rule: 'Everyone in the picture moves like a living person', fix_in: 'plan' },
  ithihasa_critic: { min: 0.8, problem: 'The film is below the bar set by the Bhim film', rule: 'Every film is at least as good as the one the owner approved', fix_in: 'plan' },
  leader_on_screen: { min: 0.97, problem: 'The leading marble left the screen during the race', rule: 'Race camera must keep the leading marble between the hook and the leaderboard at all times' },
  balls_in_arena: { min: 0.99, problem: 'A ball escaped the String battle arena', rule: 'String battle physics must keep every ball inside the round arena' },
  crush_contained: { min: 0.99, problem: 'Balls got outside the Crush Labs arena before it burst', rule: 'Crusher physics must keep every ball inside the ring until the explosion' },
  math_contained: { min: 0.99, problem: 'A math ball left the Math War arena', rule: 'Math duel physics must keep every ball inside the graph-paper arena' },
  math_finished: { min: 1, problem: 'The math fight ran out of time instead of ending by knockout', rule: 'Math duels must end by knockout (the engine tunes the fight length)' },
  story_framed: { min: 0.95, problem: 'A character was cut off by the edge of the picture', rule: 'The story camera must keep every character whole (arms, heads and weapon) inside the frame' },
  story_clear: { min: 0.95, problem: 'Characters overlapped or hid each other', rule: 'The story engine must stand the people who matter side by side, a body\'s width apart (in groups of 4+ the others in a second row, in the gaps)' },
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

function contactSheet(videoPath: string, duration: number, dir: string, n = 12, wide = false) {
  const out = join(dir, 'review-sheet.png');
  // story videos get 24 frames (6x4) so a hidden character, a popping prop or a bad camera cut is not missed
  const tile = n === 48 ? '8x6' : n === 24 ? '4x6' : '4x3'; // films cut every two seconds, so they get 48
  // 360px-wide frames so flags, labels and small marbles are actually legible to the reviewer
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', videoPath, '-vf', `fps=${(n / Math.max(1, duration)).toFixed(4)},scale=${wide ? 560 : 360}:-1,tile=${wide ? '3x8' : tile}:padding=6:color=white`, '-frames:v', '1', out]);
  const last = join(dir, 'review-end.png');
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-sseof', '-0.6', '-i', videoPath, '-frames:v', '1', '-vf', 'scale=720:-1', last]); // big enough to read a full leaderboard
  return [out, last].map((p) => `data:image/png;base64,${readFileSync(p).toString('base64')}`);
}

/**
 * The frames right before and right after every cut (owner, Dec 14 2026: glitches hide at transitions, e.g. soldiers
 * flashing in the sky as a shot ended). Cuts come from ffmpeg's scene-change score; each cut gets three frames (0.45 s and 0.12 s before,
 * 0.15 s after), two cuts to a row. Up to 14 cuts, spread over the video. Null when the video has no cuts or ffmpeg fails.
 */
export function cutTimes(videoPath: string, timeline?: string): number[] {
  // every beat change (a story writes its beat timeline next to the video; shots change about 0.2 s before the words)
  let beats: number[] = [];
  try { if (timeline && existsSync(timeline)) beats = (JSON.parse(readFileSync(timeline, 'utf8')).beats ?? []).slice(1).map((b: { start: number }) => Math.max(0.3, b.start - 0.2)); } catch { beats = []; }
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', videoPath, '-vf', "scale=270:-1,select='gt(scene,0.18)',showinfo", '-an', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const times = [...beats, ...[...String(r.stderr ?? '').matchAll(/pts_time:([\d.]+)/g)].map((m) => +m[1])].filter((x) => x > 0.3).sort((p, q) => p - q);
  const cuts: number[] = [];
  for (const t of times) if (!cuts.length || t - cuts[cuts.length - 1] > 0.6) cuts.push(t);
  if (cuts.length <= 14) return cuts;
  return Array.from({ length: 14 }, (_, k) => cuts[Math.round((k * (cuts.length - 1)) / 13)]);
}
export function cutSheet(videoPath: string, dir: string, cuts: number[]) {
  if (!cuts.length) return null;
  try {
    const frames: string[] = [];
    cuts.forEach((t, k) => {
      for (const [j, at] of [Math.max(0, t - 0.45), Math.max(0, t - 0.12), t + 0.15].entries()) {
        const f = join(dir, `cut-${String(k * 3 + j).padStart(3, '0')}.png`);
        execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', at.toFixed(2), '-i', videoPath, '-frames:v', '1', '-vf', 'scale=270:-1', f]);
        frames.push(f);
      }
    });
    const out = join(dir, 'review-cuts.png'), rows = Math.ceil(frames.length / 6);
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', join(dir, 'cut-%03d.png'), '-vf', `tile=6x${rows}:padding=6:color=white`, '-frames:v', '1', out]);
    return `data:image/png;base64,${readFileSync(out).toString('base64')}`;
  } catch { return null; }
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
export function reviewPrompt(channel: Channel, a: { cuts?: number[]; duration: number; winner: string | null; qa?: QaFact[]; spec: SimSpec; title: string; caption: string; lessons: Lesson[]; allows: Lesson[]; strictness: Strictness; recent?: string[]; asked?: string }): string {
  const { spec } = a;
  const fmt = getFormat(spec.template);
  const fam = familyFor(fmt?.family, channel);
  const engine = engineOf(spec.template); // a variant ends the way the engine it reuses does
  const leaderboard = hasLeaderboard(engine);
  const r = reviewFor(fam, fmt?.tags, { ...spec, template: engine as SimSpec['template'] }, { leaderboard });
  const comps = spec.competitors.map((c) => `${c.label}${c.statText ? ` (${spec.stat?.label}: ${c.statText})` : ''}`).join(', ');
  const mascot = spec.brand?.mascot?.enabled ? ` The channel's mascot ${spec.brand.mascot.name ? `${spec.brand.mascot.name} ` : ''}in the bottom-left corner is its signature and always stays.` : '';
  const hookOnScreen = fam.id === 'physics-sim' || !!clipOf(spec)?.hook;
  return `You are reviewing ${spec.template === 'ithihasa_episode' ? 'one chapter of a weekly episode (wide picture, 16:9)' : 'a vertical short video'} before it is posted on "${channel.name}".
Image 1: ${[STORY_FAMILY, NEWS_FAMILY, ITHIHASA_FAMILY, TOON_FAMILY, STUDIO_FAMILY].includes(fam.id) ? 24 : fam.id === KATHA_FAMILY ? 48 : 12} frames in order (left to right, top to bottom) spread across the whole ${Math.round(a.duration)}s video. Image 2: the final frame (${r.lastFrame}).${a.cuts?.length ? ` Image 3: the frames just BEFORE and just AFTER each of the video's ${a.cuts.length} cuts (at ${a.cuts.map((t) => `${t.toFixed(1)}s`).join(', ')}), three frames per cut (0.45 s before, 0.12 s before, 0.15 s after), two cuts to a row. Glitches hide at transitions: check these frames for anything that flashes, pops, jumps or appears where it should not (people or objects in the sky, a character missing or doubled, a wrong-sized prop).` : ''}

${instructionsFor('reviewer', channel, { format: fmt })}

ENGINE NOTES FOR REVIEWING (by design, never flag): on screen the engine draws ${r.text}.${r.notRandom ? ` ${r.notRandom}` : ''}${r.extra ? ` ${r.extra}` : ''}${mascot}${a.allows.length ? `\n\nTHE OWNER SAID THESE ARE FINE (never flag them again): ${a.allows.map((x) => x.rule.replace(/^Fine by the owner:\s*/i, '')).join(' | ')}` : ''}${a.asked ? `\n\nTHE OWNER ASKED FOR THIS CHANGE after watching the version before: """${a.asked}"""\nCheck that it is there: when it isn't, that is a blocker. What he asked for is never a problem, whatever the rules say.` : ''}

THIS VIDEO
- Format: ${fmt?.label ?? spec.template} — ${fmt?.pitch ?? ''}
- Strictness the owner chose: ${a.strictness.toUpperCase()}. ${STRICT_NOTE[a.strictness]}
- ${hookOnScreen ? 'Hook on screen' : 'Hook (title idea only, NOT drawn on screen)'}: "${spec.hook.replace(/\*/g, '')}"
- Competitors: ${comps || '(none)'}
- ${spec.stat ? `Data: competitor size = real ${spec.stat.label}` : 'No data stat'}${spec.melody ? `\n- Melody: ${spec.melody}` : ''}
- Result the engine reported: ${a.winner ?? 'n/a'}
${(a.qa ?? []).length ? `- Measured by the engine on every frame (exact, trust these over what you think you see): ${(a.qa ?? []).map((q) => `${q.label}: ${Math.round(q.value * 100)}%`).join('; ')}` : ''}
- Title: "${a.title}"  Caption: "${a.caption}"${r.script ? `\n- SCRIPT, shot by shot (the frames are evenly spread over ${Math.round(a.duration)}s, so several belong to one shot):\n${r.script}` : ''}${a.recent?.length ? `\n\nTHIS CHANNEL'S VIDEOS OF THE LAST 14 DAYS, NEWEST FIRST (posted or waiting; only for rules about not repeating: without such a rule above, likeness is no reason to turn a video down. Judge looks only from what is listed here):\n${a.recent.join('\n')}` : ''}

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

/** What the channel posted or queued lately, one line each: rules like "no line-up twice in 14 days" can only be checked with it. */
async function recentLines(channel: Channel, postId: string): Promise<string[]> {
  const { data } = await db.from('posts').select('title,spec,status,scheduled_for,published_at').eq('channel_id', channel.id).neq('id', postId).in('status', ['published', 'publishing', 'scheduled'])
    .gte('created_at', new Date(Date.now() - 14 * 86400_000).toISOString()).order('created_at', { ascending: false }).limit(40);
  return ((data ?? []) as any[]).map((p) => recentLine(p));
}
export function recentLine(p: { title: string | null; spec: any; status: string; scheduled_for?: string | null; published_at?: string | null }): string {
  const s = p.spec ?? {}, c = s.custom ?? {}, day = String(p.published_at ?? p.scheduled_for ?? '').slice(0, 10);
  const setup = [
    s.outline?.country && `shape: ${s.outline.country}`, (s.competitors ?? []).map((x: any) => x?.label).filter(Boolean).slice(0, 12).join(', '), s.melody && `melody: ${s.melody}`,
    ...Object.entries(c).filter(([, v]) => ['string', 'number'].includes(typeof v) && String(v).length <= 40).slice(0, 8).map(([k, v]) => `${k}: ${v}`),
    c.look && `look: ${Object.values(c.look).join(' / ')}`,
  ].filter(Boolean).join('; ');
  return `- ${day} | ${getFormat(s.template)?.label ?? s.template ?? '?'} | "${p.title ?? ''}"${setup ? ` | ${setup}` : ''}`.slice(0, 400);
}

export async function reviewVideo(channel: Channel, args: { videoPath: string; dir: string; duration: number; winner: string | null; qa?: QaFact[]; spec: SimSpec; title: string; caption: string; postId?: string; asked?: string }): Promise<Verdict> {
  const { spec } = args;
  const lessons = await lessonsFor(channel, spec.template);
  const allows = await allowsFor(channel, spec.template);
  const strictness = strictnessOf(channel);
  const isStory = getFormat(spec.template)?.family === STORY_FAMILY, isNews = [NEWS_FAMILY, ITHIHASA_FAMILY, TOON_FAMILY, STUDIO_FAMILY].includes(getFormat(spec.template)?.family ?? ''), isKatha = getFormat(spec.template)?.family === KATHA_FAMILY;
  const images = contactSheet(args.videoPath, args.duration, args.dir, isKatha ? 48 : isStory || isNews ? 24 : 12, spec.template === 'ithihasa_episode');
  const cuts = isStory || isNews || isKatha ? cutTimes(args.videoPath, join(args.dir, 'voice', 'timeline.json')) : [];
  const cutImg = cutSheet(args.videoPath, args.dir, cuts);
  if (cutImg) images.push(cutImg);
  const recent = args.postId ? await recentLines(channel, args.postId).catch(() => []) : []; // no post = a self-repair test
  const v = await askJSON<{ pass: boolean; score: number; summary: string; issues: Issue[]; violated_lessons: number[]; fix: string }>(
    reviewPrompt(channel, { ...args, lessons, allows, strictness, recent, cuts: cutImg ? cuts : [] }),
    schema,
    `You are the QA reviewer and short-form video editor for "${channel.name}". You follow the channel's rules first. You look carefully at every frame.`,
    2000, { channelId: channel.id, postId: args.postId, agent: 'reviewer' }, { images, ...(isStory || isNews || isKatha ? { model: config.storyModel } : {}) },
  );
  const issues = Array.isArray(v.issues) ? v.issues : [];
  const blockers = issues.filter((i) => i.severity === 'blocker');
  const violated = (v.violated_lessons ?? []).map((n) => lessons[n - 1]).filter(Boolean);
  // hard engine checks (these always count, whatever the strictness)
  const hard: Issue[] = [];
  for (const q of args.qa ?? []) {
    const lim = QA_MIN[q.key];
    if (lim && q.value < lim.min) {
      const issue: Issue = { problem: `${lim.problem} (${Math.round(q.value * 100)}% of the time it was fine; needs ${Math.round(lim.min * 100)}%)${q.note ? `: ${q.note}` : ''}`, severity: 'blocker', rule: lim.rule, applies_to: 'this_format', fix_in: lim.fix_in ?? 'engine' };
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
