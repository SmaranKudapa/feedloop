import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { db } from '../db.js';
import { api, enabled } from '../vault.js';
import { config } from '../config.js';
import { report } from '../health.js';
import { getFormat } from '../formats/index.js';
import { DAY, iso, save, tell, type Case, type Fix } from './store.js';

/**
 * Code fixes. An overseer can't change the code: it writes down what is wrong (`requested`), the worker hands one
 * of these per run to the `fix` job of worker.yml (scripts/overseer-fix.ts: Claude edits a copy of the repo, checks
 * it, renders the failing videos), and the `propose` job opens a pull request. Nothing is live until the owner
 * merges it. The jobs report back only through the branch and the pull request, so they need no database keys.
 */
const TRIES = 2;
export const branchOf = (caseId: string, n: number) => `overseer/${caseId.slice(0, 8)}-${n}`;
export const requestFix = (caseId: string, f: { title: string; brief: string; format_id?: string | null }): Fix =>
  ({ state: 'requested', title: f.title.slice(0, 100), brief: f.brief.slice(0, 6000), format_id: f.format_id ?? null, branch: branchOf(caseId, 1), tries: 0, at: iso() });

/** Hands the oldest waiting fix to this workflow's `fix` job. Called at the very end of a run. */
export async function handOverFix(cases: Case[]) {
  const file = process.env.OVERSEER_BRIEF, out = process.env.GITHUB_OUTPUT;
  if (!file || !out || cases.some((c) => c.fix?.state === 'running')) return;
  const c = cases.find((x) => x.fix?.state === 'requested' && x.status !== 'yours');
  if (!c?.fix) return;
  const tries = c.fix.tries + 1, branch = branchOf(c.id, tries);
  // the videos that failed, so the fix can be tried on them
  const { data } = c.fix.format_id ? await db.from('post_iterations').select('spec').eq('spec->>template', c.fix.format_id).order('created_at', { ascending: false }).limit(2) : { data: [] };
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ branch, title: c.fix.title, brief: c.fix.brief, specs: (data ?? []).map((r: any) => r.spec) }));
  await save(c, { fix: { ...c.fix, state: 'running', tries, branch, at: iso() } });
  appendFileSync(out, 'fix=true\n');
}

/** What became of the fixes: opened, merged, closed, or nothing came out. */
export async function followFixes(cases: Case[]) {
  if (!enabled()) return;
  const [owner] = config.github.repo.split('/');
  for (const c of cases) {
    const f = c.fix;
    if (!f || !['running', 'proposed'].includes(f.state)) continue;
    const res = await api(`/pulls?state=all&head=${encodeURIComponent(`${owner}:${f.branch}`)}`);
    if (!res.ok) continue;
    const pr = ((await res.json()) as { number: number; html_url: string; state: string; merged_at: string | null }[])[0];
    if (!pr) {
      if (f.state !== 'running') continue;
      const branch = await api(`/branches/${encodeURIComponent(f.branch)}`);
      if (branch.ok) await propose(c, { url: `https://github.com/${config.github.repo}/compare/${config.github.branch}...${f.branch}?expand=1` }); // GitHub wouldn't let the job open it: one tap for the owner
      else if (Date.now() - Date.parse(f.at) > 2 * 3600_000) {
        if (f.tries < TRIES) await save(c, { fix: { ...f, state: 'requested' } });
        else {
          await save(c, { fix: { ...f, state: 'failed' }, status: 'needs_you', outcome: 'It couldn’t come up with a fix that works.' });
          await tell(`🙋 NEEDS YOU: ${c.title}`, [['What happened', `${c.signal.text ?? c.title} The overseer tried to fix it ${TRIES} times and nothing worked.`], ['What you can do', `Ask Claude: “${f.title}”.`]]);
        }
      }
      continue;
    }
    if (pr.merged_at) {
      await comeBack(f);
      await save(c, { fix: { ...f, state: 'merged', url: pr.html_url, number: pr.number }, status: 'working', acted_at: pr.merged_at, check_at: iso(Date.now() + 3 * DAY), outcome: 'Fix merged; watching that it stays fixed.' });
    } else if (pr.state === 'closed') await save(c, { fix: { ...f, state: 'closed', url: pr.html_url, number: pr.number }, status: 'yours', outcome: 'You closed the fix, so it leaves this alone.' });
    else if (f.state === 'running') await propose(c, { url: pr.html_url, number: pr.number });
  }
}

async function propose(c: Case, pr: { url: string; number?: number }) {
  await save(c, { fix: { ...c.fix!, state: 'proposed', ...pr }, status: 'needs_you', outcome: 'A fix is ready for you to merge.' });
  await tell(`🔧 FIX READY: ${c.title}`, [['What happened', c.analysis?.happening ?? c.signal.text], ['The fix', c.fix!.title], ['What to do', `Look at it and merge it: ${pr.url}`]]);
}

/** A format that was retired only because nobody could fix its drawing goes back into rotation with the fix. */
async function comeBack(f: Fix) {
  if (!f.format_id) return;
  const { data } = await db.from('channel_formats').update({ status: 'active', weight: 0.15, reason: 'Renderer fixed; back in rotation. Results decide from here.', status_since: iso() })
    .eq('format_id', f.format_id).eq('status', 'retired').eq('gone', false).like('reason', 'Retired: self-repair%').select('format_id');
  if (data?.length) await report(`engine:${f.format_id}`, 'Video engines', 'ok', `${getFormat(f.format_id)?.label ?? f.format_id}: renderer fixed, back in rotation.`);
}
