import { familyOf } from './families.js';
import { config } from './config.js';
import { report } from './health.js';
import { db, type Channel } from './db.js';
import { addSeen, pickTrending, SCOUT_TAKE, SEEN_FILE, seenText, videoKey, withNumbers, type Seen } from './trending.js';

/**
 * The Obsidian vault lives in the repo under vault/. The worker reads it through the
 * GitHub API (so it always sees your latest edits from Obsidian) and writes new notes
 * back in one commit per run (flushNotes). Without GITHUB_TOKEN these functions quietly do nothing.
 */
export const enabled = () => !!(config.github.token && config.github.repo);
export const api = (path: string, init?: RequestInit) =>
  fetch(`https://api.github.com/repos/${config.github.repo}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${config.github.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(init?.headers ?? {}) },
  });

const safe = (s: string) => s.replace(/[\\/:*?"<>|#^[\]]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80);

const blobCache = new Map<string, string>();

export interface Note { path: string; name: string; props: Record<string, any>; body: string }

export function parseNote(path: string, text: string): Note {
  const m = text.match(/^---\n([\s\S]*?)\n---\n?/);
  const props: Record<string, any> = {};
  if (m) {
    for (const line of m[1].split('\n')) {
      const i = line.indexOf(':');
      if (i < 0) continue;
      const k = line.slice(0, i).trim();
      const raw = line.slice(i + 1).trim();
      if (!raw) continue;
      try { props[k] = JSON.parse(raw); } catch { props[k] = raw.replace(/^"|"$/g, ''); }
    }
  }
  return { path, name: path.split('/').pop()!.replace(/\.md$/, ''), props, body: m ? text.slice(m[0].length) : text };
}

/**
 * Vault layout (one folder per channel, so adding a channel is copying one folder):
 *   Shared/                  hooks, principles, platform notes for every channel
 *   Channels/<channel>/      everything for one channel (home note, Decisions, Research,
 *                            Formats, Hooks, Benchmarks, References, Strategy, Lessons learned)
 *   Templates/New channel/   the folder a new channel starts from (copied automatically)
 */
export const CHANNELS_DIR = 'Channels';
export const TEMPLATE_DIR = 'Templates/New channel';

/** The channel's folder name under Channels/: style.vault_folder, else the channel's name. */
export const vaultFolder = (ch: Pick<Channel, 'name' | 'style'>) => safe(String((ch.style as any)?.vault_folder || ch.name)) || 'Untitled channel';
/** Vault-relative path of the channel's folder, e.g. "Channels/Fun Sims". */
export const channelDir = (ch: Pick<Channel, 'name' | 'style'>) => `${CHANNELS_DIR}/${vaultFolder(ch)}`;

/** Every note in Shared/, the channel's engine family's Families/<group>/ folder, and the channel's folder. A channel with no folder yet gets one from the template. */
export async function loadVault(ch: Channel): Promise<Note[]> {
  const dir = channelDir(ch);
  if (!enabled()) { void report('vault', 'Obsidian vault', 'warn', 'Vault not connected: the agents are working without your references and research.', 'Set GITHUB_TOKEN for the worker (on GitHub Actions it is automatic).'); return []; }
  try {
    const { notes, created } = await loadVaultInner(ch, dir);
    const own = notes.filter((n) => n.path.startsWith(`${dir}/`)).length;
    void report('vault', 'Obsidian vault', notes.length ? 'ok' : 'warn',
      notes.length ? `Reading ${notes.length} notes (Shared + ${dir}${own ? '' : ', which is empty'}).${created ? ` Created ${dir} from the template; fill in its home note.` : ''}` : `No notes found in vault/${dir} or vault/Shared.`,
      notes.length ? undefined : `Create the folder vault/${dir} in Obsidian (copy vault/${TEMPLATE_DIR}), or set the channel's vault folder to an existing one.`);
    return notes;
  } catch (e) {
    void report('vault', 'Obsidian vault', 'error', `Could not read the vault: ${e instanceof Error ? e.message : e}`, 'Check that GITHUB_TOKEN can read this repo (Contents: read).');
    throw e;
  }
}

async function blobText(sha: string): Promise<string | undefined> {
  let text = blobCache.get(sha);
  if (text === undefined) {
    const b = await api(`/git/blobs/${sha}`);
    if (!b.ok) return undefined;
    text = Buffer.from((await b.json()).content, 'base64').toString('utf8');
    blobCache.set(sha, text);
  }
  return text;
}

async function loadVaultInner(ch: Channel, dir: string): Promise<{ notes: Note[]; created: number }> {
  const res = await api(`/git/trees/${config.github.branch}?recursive=1`);
  if (!res.ok) throw new Error(`Vault tree: ${res.status}`);
  const tree: { path: string; type: string; sha: string }[] = (await res.json()).tree;
  const root = config.github.vaultDir;
  const md = tree.filter((t) => t.type === 'blob' && t.path.endsWith('.md'));
  const notes: Note[] = [];
  let created = 0;
  // a new channel (no home note yet): copy the template's notes into Channels/<channel>/,
  // keeping any note the scout or strategist already wrote there
  const have = new Set([...tree.map((t) => t.path), ...[...waiting].filter(([, n]) => n.content !== null).map(([p]) => repoPath(p))]);
  if (!have.has(`${root}/${dir}/${vaultFolder(ch)}.md`)) {
    for (const t of md.filter((t) => t.path.startsWith(`${root}/${TEMPLATE_DIR}/`))) {
      const text = await blobText(t.sha);
      if (text === undefined) continue;
      const { path, content } = fromTemplate(t.path.slice(`${root}/${TEMPLATE_DIR}/`.length), text, ch);
      if (have.has(`${root}/${dir}/${path}`)) continue;
      if (await writeNote(`${dir}/${path}`, content, `vault: start ${dir} from the template`)) created++;
    }
  }
  // Shared/ is for every channel; Families/<group>/ only for channels whose engine family is in that group
  const group = familyOf((ch.style as any)?.format_family).vaultGroup;
  // notes written in this run count too, though GitHub doesn't have them yet (waiting)
  const mine = new Set([...waiting].filter(([p, n]) => p.startsWith(`${dir}/`) && p.endsWith('.md') && !(n.isNew && tree.some((t) => t.path === repoPath(p)))).map(([p]) => repoPath(p)));
  for (const p of mine) {
    const text = waiting.get(p.slice(root.length + 1))!.content;
    if (text !== null) notes.push(parseNote(p.slice(root.length + 1), text)); // null: about to be removed
  }
  for (const t of md.filter((t) => t.path.startsWith(`${root}/Shared/`) || t.path.startsWith(`${root}/${dir}/`) || (group && t.path.startsWith(`${root}/Families/${group}/`)))) {
    if (mine.has(t.path)) continue;
    const text = await blobText(t.sha);
    if (text !== undefined) notes.push(parseNote(t.path.slice(root.length + 1), text));
  }
  return { notes, created };
}

/** Fill a template note for a channel: {{channel}} and {{niche}} placeholders, and "New channel.md" becomes "<channel>.md". */
export function fromTemplate(relPath: string, text: string, ch: Pick<Channel, 'name' | 'niche' | 'style'>) {
  const fill = (s: string) => s.replaceAll('{{channel}}', ch.name).replaceAll('{{niche}}', ch.niche || '');
  return { path: relPath === 'New channel.md' ? `${vaultFolder(ch)}.md` : relPath, content: fill(text) };
}

/** Compact briefing for the ideator: decision + research + formats + hooks + best references. */
/** live = the channel's formats as they stand now; a note about one of them shows that status, not the one written in the note. */
export function briefing(notes: Note[], live: { def: { id: string }; row?: { status?: string } | null }[] = []): string {
  if (!notes.length) return '';
  const strip = (s: string, n: number) => s.replace(/```[\s\S]*?```/g, '').replace(/\[\[([^\]|]+)(\|[^\]]+)?\]\]/g, '$1').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
  // notes marked draft (template stubs not filled in yet) are skipped
  const by = (type: string) => notes.filter((n) => n.props.type === type && n.props.draft !== true && n.props.draft !== 'true');
  const about = by('channel-home')[0]?.body.match(/## About this channel\n([\s\S]*?)(?=\n## |\n\*\*|$)/)?.[1];
  const decisions = by('decision').sort((a, b) => String(b.props.date).localeCompare(String(a.props.date)));
  const refs = by('reference').sort((a, b) => Number(!!b.props.pinned) - Number(!!a.props.pinned) || (b.props.views ?? 0) - (a.props.views ?? 0));
  const formatLine = (n: Note) => {
    const now = live.find((x) => x.def.id === (n.props.format_id ?? n.props.engine));
    if (now) return `- ${n.name} [${now.row?.status ?? 'active'}]`;
    return `- ${n.name} [${n.props.status ?? '?'}]: ${strip(n.body.split('\n').find((l) => l.startsWith('**State')) ?? '', 200)}`;
  };
  const parts = [
    about?.trim() && `ABOUT THIS CHANNEL (from the vault; the CHANNEL RULES above win if anything here disagrees):\n${strip(about, 1500)}`,
    decisions[0] && `CURRENT STRATEGY (from the vault, follow it unless the channel rules say otherwise):\n${strip(decisions[0].body, 3500)}`,
    by('research')[0] && `RESEARCH SUMMARY:\n${strip(by('research')[0].body, 2000)}`,
    `FORMATS (status in brackets):\n${by('format').map(formatLine).join('\n')}`,
    `HOOKS THAT WORK:\n${by('hook').map((h) => `- ${h.name.replace('Hook - ', '')}: ${strip(h.body.split('\n').slice(2).join(' '), 180)}`).join('\n')}`,
    `REFERENCES (pinned first, then by views):\n${refs.slice(0, 30).map((r) => `- "${r.name}"${r.props.views ? ` ${Number(r.props.views).toLocaleString()} views` : ''}${r.props.source === 'you' ? ' [ADDED BY OWNER]' : ''} — ${strip(r.body.split('## Why it works')[1] ?? r.body.split('## Why it works / what to take from it')[1] ?? '', 220)}`).join('\n')}`,
  ];
  return parts.filter(Boolean).join('\n\n');
}

/**
 * Mirror vault references into the refs table so the dashboard shows them. The scout's own notes stay out (unless you
 * pinned one in Obsidian): their videos are in the table already, with their score, and writing them again would take
 * them off the Trending list and undo pins made on the dashboard. Rows are never deleted here.
 */
export async function syncRefs(ch: Channel, notes: Note[]) {
  const all = notes.filter((n) => n.props.type === 'reference' && n.props.url && (n.props.source !== 'scout' || n.props.pinned === true)).map((n) => ({
    channel_id: ch.id, source: n.props.source === 'you' ? 'user' : 'vault', platform: /youtu/.test(n.props.url) ? 'youtube' : /tiktok/.test(n.props.url) ? 'tiktok' : 'web',
    url: /youtube\.com|youtu\.be|tiktok\.com/.test(n.props.url) ? n.props.url : `${n.props.url}#${encodeURIComponent(n.name)}`,
    title: n.name, views: typeof n.props.views === 'number' ? n.props.views : null,
    published_at: n.props.published ? new Date(n.props.published).toISOString() : null,
    pinned: !!n.props.pinned, active: true,
    notes: (n.body.split('## Why it works')[1] ?? '').replace(/^[^\n]*\n/, '').trim().slice(0, 400) || null,
  }));
  // one row per link: the database refuses the whole batch when a link is in it twice
  const rows = [...new Map(all.map((r) => [r.url, r])).values()];
  if (rows.length) {
    const { error } = await db.from('refs').upsert(rows, { onConflict: 'channel_id,url' });
    if (error) { console.error('vault references not synced:', error.message); throw new Error(`Vault references: ${error.message}`); }
  }
  return rows.length;
}

/**
 * Notes wait here and go to GitHub together, as one commit per run (flushNotes). Vercel counts every commit
 * against the free plan's 100 deployments a day, even the ones it skips, so one commit per note used them up
 * and blocked dashboard updates (Dec 25 2026).
 */
// content null = remove the note. `was`: the version this change was made from; if it changed since (you edited it), yours stays.
const waiting = new Map<string, { content: string | null; isNew: boolean; message: string; at: number; was?: string }>();
const repoPath = (relPath: string) => `${config.github.vaultDir}/${relPath}`;
const urlOf = (path: string) => path.split('/').map(encodeURIComponent).join('/');

/** Create a note (skips if it already exists). Saved with the run's other notes. */
export async function writeNote(relPath: string, content: string, message: string) {
  if (!enabled() || waiting.has(relPath)) return false;
  const exists = await api(`/contents/${urlOf(repoPath(relPath))}?ref=${config.github.branch}`);
  if (exists.ok) return false;
  waiting.set(relPath, { content, isNew: true, message, at: Date.now() });
  return true;
}

/** Create or overwrite a note (used for living documents like "Lessons learned"). Saved with the run's other notes. */
export async function putNote(relPath: string, content: string, message: string) {
  if (!enabled()) return false;
  waiting.set(relPath, { content, isNew: false, message, at: waiting.get(relPath)?.at ?? Date.now() });
  return true;
}

/** Save the waiting notes as one commit. `minAge`: only once the oldest has waited this long. Never throws; what couldn't be saved stays waiting. */
export async function flushNotes(minAge = 0): Promise<void> {
  const batch = [...waiting];
  if (!batch.length || !enabled() || Date.now() - Math.min(...batch.map(([, n]) => n.at)) < minAge) return;
  const call = async (path: string, init?: RequestInit) => {
    const res = await api(path, init);
    if (!res.ok) throw new Error(`GitHub ${res.status} for ${path.split('?')[0]}`);
    return res.json() as Promise<any>;
  };
  const post = (path: string, body: unknown) => call(path, { method: 'POST', body: JSON.stringify(body) });
  for (let tries = 1; ; tries++) {
    try {
      const head = (await call(`/git/ref/heads/${config.github.branch}`)).object.sha as string;
      const base = (await call(`/git/commits/${head}`)).tree.sha as string;
      const listed = await call(`/git/trees/${base}?recursive=1`);
      const have = new Map((listed.tree as { path: string; sha: string }[]).map((t) => [t.path, t.sha]));
      // a new note never replaces one that appeared meanwhile (you may have written it in Obsidian), a change or removal
      // never undoes an edit made meanwhile, and what is gone already can't be removed
      const save = batch.filter(([p, n]) => {
        const sha = have.get(repoPath(p));
        return !(n.isNew && sha) && !(n.was && n.was !== sha) && !(n.content === null && !sha);
      });
      if (save.length) {
        const tree = await post('/git/trees', { base_tree: base, tree: save.map(([p, n]) => ({ path: repoPath(p), mode: '100644', type: 'blob', ...(n.content === null ? { sha: null } : { content: n.content }) })) });
        if (tree.sha !== base) { // the same text again is no commit
          const message = save.length === 1 ? save[0][1].message : `notes: ${save.length} from the agents\n\n${[...new Set(save.map(([, n]) => `- ${n.message}`))].join('\n')}`;
          const commit = await post('/git/commits', { message, tree: tree.sha, parents: [head] });
          // not forced: if someone else saved to main meanwhile, GitHub refuses and we start again from theirs
          await call(`/git/refs/heads/${config.github.branch}`, { method: 'PATCH', body: JSON.stringify({ sha: commit.sha, force: false }) });
          console.log(`saved ${save.length} note(s) to the vault in one commit`);
        }
      }
      for (const [p, n] of batch) if (waiting.get(p) === n) waiting.delete(p);
      return;
    } catch (e) {
      if (tries >= 4) { console.error(`could not save ${batch.length} note(s) to the vault:`, e instanceof Error ? e.message : e); return; }
      await new Promise((r) => setTimeout(r, tries * 1500));
    }
  }
}

/** The scout's finds, newest numbers included. */
export interface Find { title: string; url: string; views: number; published_at: string; velocity: number; score: number }

/**
 * Save the scout's best finds in References/Trending/ and keep that folder near KEEP notes (trending.ts has the rule).
 * `best` may become new notes; notes that exist already get their newest numbers from `all`. A video whose note was
 * removed before is never saved again (seen.json). Everything waits for the run's one commit (flushNotes).
 */
export async function saveTrending(ch: Channel, best: Find[], all: Find[], pinnedUrls: string[] = []) {
  if (!enabled()) return { added: 0, updated: 0, removed: 0 };
  const dir = `${channelDir(ch)}/References/Trending`, root = config.github.vaultDir;
  const res = await api(`/git/trees/${config.github.branch}?recursive=1`);
  if (!res.ok) throw new Error(`Vault tree: ${res.status}`);
  const listed = await res.json() as { tree: { path: string; type: string; sha: string }[]; truncated?: boolean };
  // never judge a folder that was only partly read
  if (listed.truncated) throw new Error('GitHub listed only part of the vault, so the trending notes were left as they are');
  const files = new Map<string, { text: string; sha?: string }>(); // as they will be once the waiting notes are saved
  for (const t of listed.tree.filter((t) => t.type === 'blob' && t.path.startsWith(`${root}/${dir}/`))) {
    const text = await blobText(t.sha);
    if (text === undefined) throw new Error(`Could not read ${t.path}, so the trending notes were left as they are`);
    files.set(t.path.slice(root.length + 1), { text, sha: t.sha });
  }
  for (const [p, n] of waiting) if (p.startsWith(`${dir}/`)) { if (n.content === null) files.delete(p); else files.set(p, { text: n.content, sha: n.was }); }

  const seenPath = `${dir}/${SEEN_FILE}`, before = files.get(seenPath)?.text;
  const seen: Seen = before ? JSON.parse(before) : {};
  const old = [...files].filter(([p]) => p.endsWith('.md')).map(([p, f]) => {
    const n = parseNote(p, f.text);
    const now = n.props.type === 'reference' && all.find((r) => videoKey(r.url) === videoKey(String(n.props.url ?? '')));
    return now ? parseNote(p, withNumbers(f.text, now)) : n;
  });
  const here = new Set(old.filter((n) => n.props.url).map((n) => videoKey(String(n.props.url))));
  const fresh = new Map<string, string>(); // path -> text
  for (const r of best) {
    const k = videoKey(r.url);
    if (here.has(k) || seen[k]) continue;
    here.add(k);
    const note = referenceNote({ title: r.title, url: r.url, dir: channelDir(ch), niche: ch.niche, views: r.views, published: r.published_at, velocity: r.velocity, score: r.score, source: 'scout' });
    if (!files.has(note.path)) fresh.set(note.path, note.content);
  }
  const { keep, drop } = pickTrending([...old, ...[...fresh].map(([p, t]) => parseNote(p, t))], new Set(pinnedUrls.map(videoKey)));
  const at = Date.now(), dropped = new Set(drop.map((n) => n.path));
  const added = [...fresh].filter(([p]) => !dropped.has(p)), gone = drop.filter((n) => !fresh.has(n.path));
  const changed = old.filter((n) => !dropped.has(n.path)).flatMap((n) => {
    const now = n.props.type === 'reference' && all.find((r) => videoKey(r.url) === videoKey(String(n.props.url ?? '')));
    const f = files.get(n.path)!, text = now ? withNumbers(f.text, now) : f.text;
    return text === f.text ? [] : [{ path: n.path, text, sha: f.sha }];
  });
  const message = `scout: ${vaultFolder(ch)} trending: ${added.length} new, ${changed.length} updated, ${gone.length} removed`;
  for (const [p, content] of added) waiting.set(p, { content, isNew: true, message, at });
  for (const c of changed) waiting.set(c.path, { content: c.text, isNew: !c.sha, message, at, was: c.sha });
  for (const n of gone) { const sha = files.get(n.path)!.sha; if (sha) waiting.set(n.path, { content: null, isNew: false, message, at, was: sha }); else waiting.delete(n.path); }
  // a new find that got no place was never saved, so it isn't listed: it may still earn one later
  const list = seenText(addSeen(seen, [...old, ...keep]));
  if (list !== before) waiting.set(seenPath, { content: list, isNew: false, message, at });
  return { added: added.length, updated: changed.length, removed: gone.length };
}

/** Create or overwrite a note right away, in a commit of its own. For channel instructions: the dashboard's Updates tab reads those commits (changelog.ts). */
export async function putNoteNow(relPath: string, content: string, message: string) {
  if (!enabled()) return false;
  const path = urlOf(repoPath(relPath));
  const cur = await api(`/contents/${path}?ref=${config.github.branch}`);
  const sha = cur.ok ? (await cur.json()).sha : undefined;
  const res = await api(`/contents/${path}`, { method: 'PUT', body: JSON.stringify({ message, content: Buffer.from(content).toString('base64'), branch: config.github.branch, ...(sha ? { sha } : {}) }) });
  return res.ok;
}

export function referenceNote(r: { title: string; url: string; dir: string; niche: string; views?: number | null; published?: string | null; velocity?: number | null; score?: number | null; source: 'scout' | 'you'; notes?: string | null; channel?: string | null }) {
  const props: Record<string, unknown> = {
    type: 'reference', niche: r.niche, source: r.source, url: r.url, channel: r.channel ?? null, views: r.views ?? null,
    published: r.published?.slice(0, 10) ?? null, velocity: r.velocity ?? null, score: r.score ?? null, pinned: r.source === 'you',
    tags: ['reference', r.source === 'scout' ? 'trending' : 'owner'],
  };
  const fmLines = Object.entries(props).filter(([, v]) => v !== null && v !== undefined).map(([k, v]) => `${k}: ${JSON.stringify(v)}`);
  return {
    path: r.source === 'scout'
      ? `${r.dir}/References/Trending/${new Date().toISOString().slice(0, 10)} ${safe(r.title)}.md`
      : `${r.dir}/References/${safe(r.title || r.url)}.md`,
    content: `---\n${fmLines.join('\n')}\n---\n# ${r.title}\n\n- **Link:** ${r.url}\n${r.views ? `- **Views:** ${r.views.toLocaleString()}\n` : ''}${r.velocity ? `- **Views/hour:** ${Math.round(r.velocity).toLocaleString()}\n` : ''}${r.score ? `- **Viral potential:** ${r.score}/100\n` : ''}\n## Why it works / what to take from it\n${r.notes || (r.source === 'scout' ? SCOUT_TAKE : '')}\n`,
  };
}
