import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { db } from '../db.js';
import { api, enabled } from '../vault.js';
import { config } from '../config.js';
import { report } from '../health.js';
import { FORMATS, getFormat, CLIP_FAMILY, KATHA_FAMILY, NEWS_FAMILY, STORY_FAMILY, STUDIO_FAMILY, ITHIHASA_FAMILY, TOON_FAMILY } from '../formats/index.js';
import { BOT, MARK, NOT_UNDONE, REFUSED, UNDONE } from './paths.js';
import { caseText, DAY, iso, save, tell, type Case, type Fix } from './store.js';

/**
 * Code fixes. An overseer can't change the code: it writes down what is wrong (`requested`) and the worker hands it
 * to the other jobs of worker.yml, one thing per run:
 *   fix      Claude edits a copy of the repo, checks it, renders the failing videos (scripts/overseer-fix.ts)
 *   propose  opens a pull request with it
 *   check    a second Claude that didn't write it looks for reasons not to merge, after tests of the result: types,
 *            start-up, one video per format before and after (scripts/overseer-guard.ts)
 *   merge    merges it, or closes it with the reason
 *   undo     takes a merge back: when the watch (merges.ts) asks for it, or when the first run after it crashes
 * With "Merge by itself" off on the Merge overseer, it stops at the pull request and the owner merges.
 * The jobs hold no database keys. They report back through the branch and the pull request (labels and comments).
 */
const TRIES = 2, CHECKS = 4, SETTLE = 6 * 3600_000; // SETTLE: one change at a time, so it's clear which one broke something
export const branchOf = (caseId: string, n: number) => `overseer/${caseId.slice(0, 8)}-${n}`;
export const requestFix = (caseId: string, f: { title: string; brief: string; format_id?: string | null }): Fix =>
  ({ state: 'requested', title: f.title.slice(0, 100), brief: f.brief.slice(0, 6000), format_id: f.format_id ?? null, branch: branchOf(caseId, 1), tries: 0, at: iso() });

/** Cases whose merge is still being watched or undone. A solved case can be among them. */
export async function mergedCases(): Promise<Case[]> {
  const { data, error } = await db.from('overseer_cases').select('*').in('fix->>state', ['merged', 'undoing']);
  if (error) throw new Error(error.message);
  return ((data ?? []) as Case[]).filter((c) => c.fix && !c.fix.watched);
}

/** Hands one thing to this workflow's other jobs. Called at the very end of a run. */
export async function handOver(cases: Case[], auto: boolean) {
  const file = process.env.OVERSEER_BRIEF, out = process.env.GITHUB_OUTPUT;
  if (!file || !out) return;
  const merged = await mergedCases(), undo = merged.find((c) => c.fix!.state === 'undoing' && c.fix!.sha);
  if (undo) {
    appendFileSync(out, `undo=${undo.fix!.sha}\n`);
    await save(undo, { fix: { ...undo.fix!, undo: { ...undo.fix!.undo!, asked: undo.fix!.undo!.asked + 1 } } });
    return;
  }
  if (cases.some((c) => c.fix?.state === 'running') || merged.some((c) => Date.now() - Date.parse(c.fix!.merged_at ?? c.acted_at ?? iso()) < SETTLE)) return;
  // a pull request nobody checked yet (the check didn't get to it, or merging was switched on later); 100 minutes: one may still be running
  const open = auto ? cases.find((x) => x.fix?.state === 'proposed' && x.fix.number && x.status !== 'yours' && Date.now() - Date.parse(x.fix.at) > 100 * 60_000 && (x.fix.checks ?? 0) < CHECKS) : undefined;
  const c = open ?? cases.find((x) => x.fix?.state === 'requested' && x.status !== 'yours');
  if (!c?.fix) return;
  const tries = open ? c.fix.tries : c.fix.tries + 1, branch = open ? c.fix.branch : branchOf(c.id, tries);
  // the videos that failed, so the fix can be tried on them, and for the check one real video of every built-in format
  const { data } = c.fix.format_id ? await db.from('post_iterations').select('spec').eq('spec->>template', c.fix.format_id).order('created_at', { ascending: false }).limit(2) : { data: [] };
  const samples = auto ? await sampleSpecs() : [];
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ branch, title: c.fix.title, problem: caseText(c), brief: c.fix.brief, auto, specs: (data ?? []).map((r: any) => r.spec), samples }));
  await save(c, { fix: { ...c.fix, tries, branch, at: iso(), ...(open ? { checks: (c.fix.checks ?? 0) + 1 } : { state: 'running', checks: 0, url: undefined, number: undefined }) } });
  appendFileSync(out, `${open ? '' : 'fix=true\n'}${auto ? 'check=true\n' : ''}`);
}

/** The latest published video of every built-in format (stories and Moo News need voices the check has no models for, clips need their footage, films take too long). */
async function sampleSpecs() {
  const ids = FORMATS.filter((f) => f.kind === 'builtin' && f.family !== STORY_FAMILY && f.family !== CLIP_FAMILY && f.family !== NEWS_FAMILY && f.family !== KATHA_FAMILY && f.family !== ITHIHASA_FAMILY && f.family !== TOON_FAMILY && f.family !== STUDIO_FAMILY).map((f) => f.id);
  const rows = await Promise.all(ids.map((id) => db.from('posts').select('spec').eq('status', 'published').eq('spec->>template', id).order('published_at', { ascending: false }).limit(1).maybeSingle()));
  return rows.flatMap(({ data }) => (data as any)?.spec ?? []);
}

type Pull = { number: number; html_url: string; state: string; merged_at: string | null; merge_commit_sha: string | null; labels: { name: string }[] };
/** What the workflow's job wrote on the pull request. Only its own comments count: anyone can write on a public repo. */
async function said(n: number): Promise<string> {
  const res = await api(`/issues/${n}/comments?per_page=100`);
  if (!res.ok) return '';
  const own = ((await res.json()) as { body: string; user: { login: string } }[]).filter((c) => c.user.login === BOT && c.body.startsWith(MARK));
  return own.at(-1)?.body.slice(MARK.length).trim().slice(0, 1500) ?? '';
}

/** What became of the fixes: opened, refused, merged, undone, closed, or nothing came out. */
export async function followFixes(cases: Case[], auto: boolean) {
  if (!enabled()) return;
  const [owner] = config.github.repo.split('/');
  const pull = async (branch: string) => {
    const res = await api(`/pulls?state=all&head=${encodeURIComponent(`${owner}:${branch}`)}`);
    return res.ok ? ((await res.json()) as Pull[])[0] ?? null : undefined; // undefined: GitHub didn't answer, look again next run
  };
  for (const c of cases) {
    const f = c.fix;
    if (!f || !['running', 'proposed'].includes(f.state)) continue;
    const pr = await pull(f.branch);
    if (pr === undefined) continue;
    if (!pr) {
      if (f.state !== 'running') continue;
      const branch = await api(`/branches/${encodeURIComponent(f.branch)}`);
      if (branch.ok) await propose(c, { url: `https://github.com/${config.github.repo}/compare/${config.github.branch}...${f.branch}?expand=1` }); // GitHub wouldn't let the job open it: one tap for the owner
      else if (Date.now() - Date.parse(f.at) > 2 * 3600_000) await again(c, 'No version of the fix worked.');
      continue;
    }
    const at = { url: pr.html_url, number: pr.number };
    if (pr.merged_at) await landed(c, pr);
    else if (pr.state === 'closed' && pr.labels.some((l) => l.name === REFUSED)) {
      await save(c, { fix: { ...f, ...at } });
      await again(c, `The check before merging refused it: ${await said(pr.number) || 'it was not safe enough.'}`);
    } else if (pr.state === 'closed') await save(c, { fix: { ...f, state: 'closed', ...at }, status: 'yours', outcome: 'You closed the fix, so it leaves this alone.' });
    else if (auto && (f.checks ?? 0) < CHECKS) {
      if (f.state === 'running' || c.status === 'needs_you') await save(c, { fix: { ...f, state: 'proposed', ...at, at: f.state === 'running' ? iso() : f.at }, status: 'working', check_at: null, outcome: 'A fix is written. It merges by itself once it passes the check.' });
    } else if (f.state === 'running' || c.status === 'working') await propose(c, at);
  }
  for (const c of await mergedCases()) if (c.fix!.number) {
    const pr = await pull(c.fix!.branch);
    if (pr) await undone(c, pr);
  }
}

/** The owner has to merge this one: merging by itself is off, or the check couldn't be done. */
async function propose(c: Case, pr: { url: string; number?: number }) {
  await save(c, { fix: { ...c.fix!, state: 'proposed', at: iso(), ...pr }, status: 'needs_you', outcome: 'A fix is ready for you to merge.' });
  await tell(`🔧 FIX READY: ${c.title}`, [['What happened', caseText(c)], ['The fix', c.fix!.title], ['What to do', `Look at it and merge it: ${pr.url}`]]);
}

/** This version is out. Another try that knows why, or the end of the road. */
async function again(c: Case, why: string, head = '') {
  const f = c.fix!, more = f.tries < TRIES;
  const brief = `${f.brief}\n\nAN EARLIER VERSION OF THIS FIX DIDN'T MAKE IT: ${why}\nMake one that avoids that.`.slice(-8000);
  await save(c, more ? { fix: { ...f, state: 'requested', brief }, status: 'working', check_at: null, outcome: `${why} It tries once more.`.slice(0, 600) }
    : { fix: { ...f, state: 'failed' }, status: 'needs_you', outcome: `It couldn’t come up with a fix that works. ${why}`.slice(0, 600) });
  if (head) await tell(`${head}: ${c.title}`, [['What happened', why], [more ? 'Next' : 'What you can do', more ? 'it writes a better fix.' : `Ask Claude: “${f.title}”.`]]);
  else if (!more) await tell(`🙋 NEEDS YOU: ${c.title}`, [['What happened', `${c.signal.text ?? c.title} The overseer tried to fix it ${TRIES} times and nothing worked. ${why}`], ['What you can do', `Ask Claude: “${f.title}”.`]]);
}

async function landed(c: Case, pr: Pull) {
  const f = c.fix!;
  const [full, files] = await Promise.all([api(`/pulls/${pr.number}`), api(`/pulls/${pr.number}/files?per_page=100`)]);
  const self = full.ok && ((await full.json()) as { merged_by?: { login: string } }).merged_by?.login === BOT;
  await comeBack(f);
  await save(c, {
    fix: { ...f, state: 'merged', url: pr.html_url, number: pr.number, sha: pr.merge_commit_sha ?? undefined, merged_at: pr.merged_at!, self, files: files.ok ? ((await files.json()) as { filename: string }[]).map((x) => x.filename) : [] },
    status: 'working', acted_at: pr.merged_at, check_at: iso(Date.now() + 3 * DAY), outcome: 'The fix is in. Watching that it stays fixed and breaks nothing else.',
  });
  if (self && !pr.labels.some((l) => l.name === UNDONE)) await tell(`🔀 FIX MERGED: ${c.title}`, [['What happened', caseText(c)], ['The fix', f.title], ['Next', `nothing to do. It passed its checks and is watched for two days; if it breaks something it is taken out again. ${pr.html_url}`]]);
}

/** Was this merge taken back (by the undo job, for whatever reason)? */
async function undone(c: Case, pr: Pull) {
  const f = c.fix!, has = (l: string) => pr.labels.some((x) => x.name === l);
  if (has(UNDONE)) {
    const why = f.undo?.why ?? (await said(pr.number) || 'The first run after it crashed.');
    if (f.format_id) await db.from('channel_formats').update({ status: 'retired', weight: 0, reason: 'Retired: self-repair couldn’t fix it, and the overseer’s fix was undone.', status_since: iso() })
      .eq('format_id', f.format_id).eq('gone', false).like('reason', `${BACK}%`);
    // solved in the meantime: the problem may be back, so it gets its case back unless a new one is open
    if (c.status === 'resolved') {
      const { data } = await db.from('overseer_cases').select('id').eq('key', c.key).neq('status', 'resolved').limit(1);
      if (data?.length) { await save(c, { fix: { ...f, watched: true }, outcome: 'Its fix was undone.' }); return; }
      await save(c, { resolved_at: null, status: 'working' });
    }
    await again(c, `The merged fix was taken out again. ${why}`, '↩️ FIX UNDONE');
  } else if (f.state === 'undoing' && (has(NOT_UNDONE) || f.undo!.asked >= 3)) {
    await save(c, { fix: { ...f, watched: true }, ...(c.status === 'resolved' ? {} : { status: 'needs_you' }), outcome: 'Its fix broke something and couldn’t be undone automatically.' });
    await tell(`🔴 A FIX BROKE SOMETHING: ${c.title}`, [['What happened', f.undo!.why], ['What you can do', `Undoing it didn’t work because newer changes build on it. Ask Claude: “Undo pull request #${f.number}”. ${f.url}`]]);
  }
}

const BACK = 'Renderer fixed by an overseer; back in rotation.';
/** A format that was retired only because nobody could fix its drawing goes back into rotation with the fix. */
async function comeBack(f: Fix) {
  if (!f.format_id) return;
  const { data } = await db.from('channel_formats').update({ status: 'active', weight: 0.15, reason: `${BACK} Results decide from here.`, status_since: iso() })
    .eq('format_id', f.format_id).eq('status', 'retired').eq('gone', false).like('reason', 'Retired: self-repair%').select('format_id');
  if (data?.length) await report(`engine:${f.format_id}`, 'Video engines', 'ok', `${getFormat(f.format_id)?.label ?? f.format_id}: renderer fixed, back in rotation.`);
}
