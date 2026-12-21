import { config } from './config.js';
import { db, type Channel } from './db.js';
import { api, channelDir, enabled } from './vault.js';

/**
 * The dashboard's Updates tab: what changed behind each channel, and when. Every run copies from GitHub into
 * worker_state `changelog`:
 *  - code: commits on main that touched the worker or the database (vault notes and dashboard-only work are left out).
 *    Listed from the commit this run is executing, so an update shows up once the agents really use it.
 *  - rules: edits to a channel's instructions (their mirrored vault note), with the lines added and removed.
 * Which channel a code change belongs to is decided when it is shown (dashboard/lib/changelog.ts), as are the
 * agents' own changes (self-repairs, invented formats), which are already in agent_runs.
 */
export const CHANGELOG_KEY = 'changelog';
const CODE_PATHS = ['worker', 'supabase/migrations', '.github/workflows/worker.yml'];
const PAGES = 3; // newest 300 per path

export interface CodeChange { sha: string; at: string; title: string; body: string; files: string[] }
export interface RuleChange { sha: string; at: string; channel_id: string; added: string[]; removed: string[] }
export interface Changelog { synced_at?: string; code: CodeChange[]; rules: RuleChange[] }

type Listed = { sha: string; commit: { message: string; committer: { date: string } } };

async function get<T>(path: string): Promise<T> {
  const res = await api(path);
  if (!res.ok) throw new Error(`GitHub ${res.status} for ${path}`);
  return res.json() as Promise<T>;
}

async function commits(path: string, ref: string): Promise<Listed[]> {
  const all: Listed[] = [];
  for (let page = 1; page <= PAGES; page++) {
    const list = await get<Listed[]>(`/commits?${new URLSearchParams({ path, sha: ref, per_page: '100', page: String(page) })}`);
    all.push(...list);
    if (list.length < 100) break;
  }
  return all;
}

/** The commit's own words, without sign-offs, session links and squash separators. */
export function cleanBody(message: string) {
  return message.split('\n').slice(1).filter((l) => !/^(co-authored-by|claude-session|signed-off-by):|^-{3,}$/i.test(l.trim()))
    .join('\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 1500);
}

/** Rule lines added and removed in a diff of a "Channel instructions" note (the note's own header doesn't count). */
export function ruleLines(patch: string) {
  const pick = (sign: string) => patch.split('\n').filter((l) => l.startsWith(sign)).map((l) => l.slice(1).replace(/^- /, '').trim())
    .filter((l) => l && !/^((type|channel|updated|tags): |---$|# |## House rules$|The owner's rules for this channel\.|\(none set\)$)/.test(l)).map((l) => l.slice(0, 600)).slice(0, 30);
  return { added: pick('+'), removed: pick('-') };
}

/** Runs `job` over the list a few at a time; one that fails is skipped (the next run picks it up). */
async function each<A, B>(list: A[], job: (a: A) => Promise<B>): Promise<B[]> {
  const out: B[] = [];
  for (let i = 0; i < list.length; i += 6) {
    for (const r of await Promise.allSettled(list.slice(i, i + 6).map(job))) {
      if (r.status === 'fulfilled') out.push(r.value); else console.error('changelog', r.reason);
    }
  }
  return out;
}

const newest = <T extends { at: string }>(list: T[], max: number) => list.sort((a, b) => +new Date(b.at) - +new Date(a.at)).slice(0, max);

/** What's saved plus everything new on GitHub. Only commits not saved yet are opened. */
export async function collectChanges(prev: Changelog, channels: Pick<Channel, 'id' | 'name' | 'style'>[]): Promise<Changelog> {
  type Detail = { files?: { filename: string; patch?: string }[] };
  const seen = new Set(prev.code.map((c) => c.sha));
  const found = new Map<string, Listed>();
  for (const path of CODE_PATHS) for (const c of await commits(path, process.env.GITHUB_SHA || config.github.branch)) if (!seen.has(c.sha)) found.set(c.sha, c);
  const code = await each([...found.values()].filter((c) => !/^Merge /.test(c.commit.message)), async (c): Promise<CodeChange> => {
    const d = await get<Detail>(`/commits/${c.sha}`);
    return {
      sha: c.sha, at: c.commit.committer.date, title: c.commit.message.split('\n')[0], body: cleanBody(c.commit.message),
      files: (d.files ?? []).map((f) => f.filename).filter((f) => CODE_PATHS.some((p) => f === p || f.startsWith(`${p}/`))).slice(0, 80),
    };
  });

  const rules: RuleChange[] = [];
  for (const ch of channels) {
    const path = `${config.github.vaultDir}/${channelDir(ch)}/Channel instructions.md`;
    const known = new Set(prev.rules.filter((r) => r.channel_id === ch.id).map((r) => r.sha));
    const list = (await commits(path, config.github.branch)).filter((c) => c.commit.message.startsWith('instructions:') && !known.has(c.sha));
    rules.push(...await each(list, async (c) => {
      const d = await get<Detail>(`/commits/${c.sha}`);
      return { sha: c.sha, at: c.commit.committer.date, channel_id: ch.id, ...ruleLines(d.files?.find((f) => f.filename === path)?.patch ?? '') };
    }));
  }
  return { synced_at: new Date().toISOString(), code: newest([...prev.code, ...code], 300), rules: newest([...prev.rules, ...rules], 300) };
}

/** Once per run. Paused channels are included: their engine still changes. */
export async function syncChangelog() {
  if (!enabled()) return;
  const [saved, chans] = await Promise.all([
    db.from('worker_state').select('value').eq('key', CHANGELOG_KEY).maybeSingle(),
    db.from('channels').select('id,name,style'),
  ]);
  if (saved.error || chans.error) throw new Error((saved.error ?? chans.error)!.message);
  const v = (saved.data as { value?: Partial<Changelog> } | null)?.value;
  const next = await collectChanges({ code: v?.code ?? [], rules: v?.rules ?? [] }, (chans.data ?? []) as Channel[]);
  const { error } = await db.from('worker_state').upsert({ key: CHANGELOG_KEY, value: next, updated_at: next.synced_at });
  if (error) throw new Error(error.message);
}
