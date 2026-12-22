/**
 * The `fix` job of .github/workflows/worker.yml: writes one code fix an overseer asked for (worker/src/overseers/fixes.ts).
 * Claude edits this checkout with file tools only (no shell, no web), then this script checks the result:
 * types, the paths it touched, and for an engine the failing videos rendered again, whose frames Claude looks at.
 * The job has no database or platform keys and can't push: its only output is a patch, which the `propose` job turns
 * into a pull request (checked by overseer-guard.ts before it merges).   usage: tsx scripts/overseer-fix.ts <brief.json> <out dir>
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { offLimits } from '../src/overseers/paths.js';
import { askClaude, gitIn, sandboxed } from './overseer-lib.js';

const [briefPath, outDir] = process.argv.slice(2).map((p) => resolve(p));
const brief = JSON.parse(readFileSync(briefPath, 'utf8')) as { branch: string; title: string; brief: string; specs: unknown[]; auto?: boolean };
const worker = process.cwd(), root = resolve(worker, '..');
const ROUNDS = 3;
mkdirSync(outDir, { recursive: true });

const schema = { type: 'object', required: ['done', 'title', 'summary'], properties: {
  done: { type: 'boolean', description: 'true when the problem is fixed as far as you can tell' },
  title: { type: 'string', description: 'Pull request title: what changes for the videos or the agents, plain words, under 80 characters, starting with the channel or format name if it is about one' },
  summary: { type: 'string', description: 'For the owner, who is not a programmer: what was wrong and what this changes, 2-4 short sentences' } } };

type Out = { done: boolean; title: string; summary: string };
const claude = askClaude<Out>({ cwd: root, schema, tools: 'Read,Edit,Write,Glob,Grep', dirs: [outDir] });
const run = (cmd: string[], timeoutMin: number) => sandboxed(cmd, worker, timeoutMin);
const git = gitIn(root);

/** What is still wrong with the edit, as feedback for the next round. */
function check(round: number): { problems: string[]; frames: string[] } {
  git('add', '-A');
  const files = git('diff', '--cached', '--name-only').split('\n').filter(Boolean);
  if (!files.length) return { problems: ['You changed no file.'], frames: [] };
  const bad = offLimits(files);
  if (bad.length) return { problems: [`These files may not be changed, restore them: ${bad.join(', ')}`], frames: [] };
  const types = run(['npx', 'tsc', '--noEmit'], 5);
  if (!types.ok) return { problems: [`npx tsc --noEmit fails:\n${types.text}`], frames: [] };
  const problems: string[] = [], frames: string[] = [];
  for (const [i, spec] of brief.specs.entries()) {
    const dir = join(outDir, `round-${round}-video-${i + 1}`);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'spec.json'), JSON.stringify(spec));
    const r = run(['npx', 'tsx', 'src/render/from-spec.ts', join(dir, 'spec.json'), dir], 10);
    const video = readdirSync(dir).find((f) => f.endsWith('.mp4'));
    if (!r.ok || !video) { problems.push(`Rendering test video ${i + 1} fails:\n${r.text}`); continue; }
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', join(dir, video), '-vf', 'fps=1/3,scale=360:-1', '-frames:v', '10', join(dir, 'frame-%02d.png')]);
    frames.push(...readdirSync(dir).filter((f) => f.startsWith('frame-')).sort().map((f) => join(dir, f)));
  }
  return { problems, frames };
}

const RULES = `Work in this repository (worker/ is the system, vault/ the notes). Read CLAUDE.md first and follow it. Make the smallest correct change for the problem below: find the root cause, fix it for every video or run it can affect, not only the example. Change only files under worker/src (and vault/ notes that must match); not the overseers, platforms, database or sandbox code. No new dependencies. When a drawing changes, bump that format's RENDER_VERSIONS entry and keep its guide, design and reviewer text true. You have no shell: types are checked and test videos are rendered for you after you answer.`;
let out = claude(`${RULES}\n\nPROBLEM: ${brief.title}\n\n${brief.brief}\n\n${brief.specs.length ? 'The videos that failed are rendered again with your change and you will see their frames.' : ''}`);
let passed = false;
for (let round = 1; round <= ROUNDS; round++) {
  const { problems, frames } = check(round);
  console.log(`round ${round}:`, problems.length ? problems.join('\n').slice(0, 1500) : `${frames.length} frames to look at`);
  if (!problems.length && !frames.length) { passed = true; break; }
  if (!problems.length) {
    const seen = claude(`Types are fine and the test videos render. Look at these frames (Read each one):\n${frames.join('\n')}\n\nIs the problem really gone, and does everything else in the picture still look right? If yes, answer done: true and change nothing. If not, improve the code and answer done: false.`);
    out = { ...seen, title: seen.title || out.title };
    if (seen.done) { passed = !check(round + 10).problems.length; break; }
  } else if (round < ROUNDS) out = claude(`That doesn't work yet:\n${problems.join('\n\n')}\n\nFix it.`);
}
if (!passed) { console.log('No fix that passes its checks; nothing is proposed.'); process.exit(0); }

git('add', '-A');
const patch = git('diff', '--cached', '--binary');
const secret = process.env.CLAUDE_CODE_OAUTH_TOKEN;
if (secret && patch.includes(secret)) throw new Error('the patch contains a key');
writeFileSync(join(outDir, 'fix.patch'), patch);
writeFileSync(join(outDir, 'title.txt'), out.title.replace(/\s+/g, ' ').slice(0, 100));
writeFileSync(join(outDir, 'body.md'), `${out.summary}\n\n**Why:** ${brief.title}\n\n**Checked:** types are clean${brief.specs.length ? `; the ${brief.specs.length === 1 ? 'video that failed was' : 'videos that failed were'} rendered again and looked at` : ''}.\n\n---\n_Written by Feedloop's overseers. ${brief.auto ? 'It merges by itself if it passes the check, and is taken out again if it breaks something. Close it and they leave this alone.' : 'Nothing changes until you merge it; close it and they leave this alone.'}_\n`);
console.log(`Fix ready: ${out.title}`);
