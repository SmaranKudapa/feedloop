import { familyOf } from './families.js';
import { config } from './config.js';
import { report } from './health.js';
import { db, type Channel } from './db.js';
import { cut } from './text.js';

/**
 * The Obsidian vault lives in the repo under vault/. The worker reads it through the
 * GitHub API (so it always sees your latest edits from Obsidian) and writes new notes
 * back as commits. Without GITHUB_TOKEN these functions quietly do nothing.
 */
export const enabled = () => !!(config.github.token && config.github.repo);
export const api = (path: string, init?: RequestInit) =>
  fetch(`https://api.github.com/repos/${config.github.repo}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${config.github.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(init?.headers ?? {}) },
  });

const safe = (s: string) => cut(s.replace(/[\\/:*?"<>|#^[\]]/g, '').replace(/\s+/g, ' ').trim(), 80);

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
  const have = new Set(tree.map((t) => t.path));
  if (!have.has(`${root}/${dir}/${vaultFolder(ch)}.md`)) {
    for (const t of md.filter((t) => t.path.startsWith(`${root}/${TEMPLATE_DIR}/`))) {
      const text = await blobText(t.sha);
      if (text === undefined) continue;
      const { path, content } = fromTemplate(t.path.slice(`${root}/${TEMPLATE_DIR}/`.length), text, ch);
      if (have.has(`${root}/${dir}/${path}`)) continue;
      if (await writeNote(`${dir}/${path}`, content, `vault: start ${dir} from the template`)) created++;
      notes.push(parseNote(`${dir}/${path}`, content));
    }
  }
  // Shared/ is for every channel; Families/<group>/ only for channels whose engine family is in that group
  const group = familyOf((ch.style as any)?.format_family).vaultGroup;
  for (const t of md.filter((t) => t.path.startsWith(`${root}/Shared/`) || t.path.startsWith(`${root}/${dir}/`) || (group && t.path.startsWith(`${root}/Families/${group}/`)))) {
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

/** Mirror vault references into the refs table so the dashboard shows them. */
export async function syncRefs(ch: Channel, notes: Note[]) {
  const rows = notes.filter((n) => n.props.type === 'reference' && n.props.url).map((n) => ({
    channel_id: ch.id, source: n.props.source === 'you' ? 'user' : 'vault', platform: /youtu/.test(n.props.url) ? 'youtube' : /tiktok/.test(n.props.url) ? 'tiktok' : 'web',
    url: /youtube\.com|youtu\.be|tiktok\.com/.test(n.props.url) ? n.props.url : `${n.props.url}#${encodeURIComponent(n.name)}`,
    title: n.name, views: typeof n.props.views === 'number' ? n.props.views : null,
    published_at: n.props.published ? new Date(n.props.published).toISOString() : null,
    pinned: !!n.props.pinned, active: true,
    notes: (n.body.split('## Why it works')[1] ?? '').replace(/^[^\n]*\n/, '').trim().slice(0, 400) || null,
  }));
  if (rows.length) await db.from('refs').upsert(rows, { onConflict: 'channel_id,url' });
  return rows.length;
}

/** Create a note (skips if it already exists). */
export async function writeNote(relPath: string, content: string, message: string) {
  if (!enabled()) return false;
  const path = `${config.github.vaultDir}/${relPath}`.split('/').map(encodeURIComponent).join('/');
  const exists = await api(`/contents/${path}?ref=${config.github.branch}`);
  if (exists.ok) return false;
  const res = await api(`/contents/${path}`, {
    method: 'PUT',
    body: JSON.stringify({ message, content: Buffer.from(content).toString('base64'), branch: config.github.branch }),
  });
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
    content: `---\n${fmLines.join('\n')}\n---\n# ${r.title}\n\n- **Link:** ${r.url}\n${r.views ? `- **Views:** ${r.views.toLocaleString()}\n` : ''}${r.velocity ? `- **Views/hour:** ${Math.round(r.velocity).toLocaleString()}\n` : ''}${r.score ? `- **Viral potential:** ${r.score}/100\n` : ''}\n## Why it works / what to take from it\n${r.notes || (r.source === 'scout' ? 'Found by the scout. Add your take here; the ideator reads it.' : '')}\n`,
  };
}

/** Create or overwrite a note (used for living documents like "Lessons learned"). */
export async function putNote(relPath: string, content: string, message: string) {
  if (!enabled()) return false;
  const path = `${config.github.vaultDir}/${relPath}`.split('/').map(encodeURIComponent).join('/');
  const cur = await api(`/contents/${path}?ref=${config.github.branch}`);
  const sha = cur.ok ? (await cur.json()).sha : undefined;
  const res = await api(`/contents/${path}`, { method: 'PUT', body: JSON.stringify({ message, content: Buffer.from(content).toString('base64'), branch: config.github.branch, ...(sha ? { sha } : {}) }) });
  return res.ok;
}
