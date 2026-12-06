import { config } from './config.js';
import { report } from './health.js';
import { db, type Channel } from './db.js';

/**
 * The Obsidian vault lives in the repo under vault/. The worker reads it through the
 * GitHub API (so it always sees your latest edits from Obsidian) and writes new notes
 * back as commits. Without GITHUB_TOKEN these functions quietly do nothing.
 */
const enabled = () => !!(config.github.token && config.github.repo);
const api = (path: string, init?: RequestInit) =>
  fetch(`https://api.github.com/repos/${config.github.repo}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${config.github.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(init?.headers ?? {}) },
  });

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

/** Every note in Shared/ plus the channel's niche folder. */
export async function loadVault(niche: string): Promise<Note[]> {
  if (!enabled()) { void report('vault', 'Obsidian vault', 'warn', 'Vault not connected: the agents are working without your references and research.', 'Set GITHUB_TOKEN for the worker (on GitHub Actions it is automatic).'); return []; }
  try {
    const notes = await loadVaultInner(niche);
    void report('vault', 'Obsidian vault', notes.length ? 'ok' : 'warn', notes.length ? `Reading ${notes.length} notes (Shared + Niches/${niche}).` : `No notes found in vault/Niches/${niche} or vault/Shared.`, notes.length ? undefined : `Create the folder vault/Niches/${niche} in Obsidian, or set the channel's vault niche to an existing folder.`);
    return notes;
  } catch (e) {
    void report('vault', 'Obsidian vault', 'error', `Could not read the vault: ${e instanceof Error ? e.message : e}`, 'Check that GITHUB_TOKEN can read this repo (Contents: read).');
    throw e;
  }
}

async function loadVaultInner(niche: string): Promise<Note[]> {
  const res = await api(`/git/trees/${config.github.branch}?recursive=1`);
  if (!res.ok) throw new Error(`Vault tree: ${res.status}`);
  const tree: { path: string; type: string; sha: string }[] = (await res.json()).tree;
  const root = config.github.vaultDir;
  const wanted = tree.filter((t) => t.type === 'blob' && t.path.endsWith('.md') &&
    (t.path.startsWith(`${root}/Shared/`) || t.path.startsWith(`${root}/Niches/${niche}/`)));
  const notes: Note[] = [];
  for (const t of wanted) {
    let text = blobCache.get(t.sha);
    if (text === undefined) {
      const b = await api(`/git/blobs/${t.sha}`);
      if (!b.ok) continue;
      text = Buffer.from((await b.json()).content, 'base64').toString('utf8');
      blobCache.set(t.sha, text);
    }
    notes.push(parseNote(t.path.slice(root.length + 1), text));
  }
  return notes;
}

export const vaultNiche = (ch: Channel) => String((ch.style as any)?.vault_niche || ch.niche);

/** Compact briefing for the ideator: decision + research + formats + hooks + best references. */
export function briefing(notes: Note[]): string {
  if (!notes.length) return '';
  const strip = (s: string, n: number) => s.replace(/```[\s\S]*?```/g, '').replace(/\[\[([^\]|]+)(\|[^\]]+)?\]\]/g, '$1').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
  const by = (type: string) => notes.filter((n) => n.props.type === type);
  const decisions = by('decision').sort((a, b) => String(b.props.date).localeCompare(String(a.props.date)));
  const refs = by('reference').sort((a, b) => Number(!!b.props.pinned) - Number(!!a.props.pinned) || (b.props.views ?? 0) - (a.props.views ?? 0));
  const parts = [
    decisions[0] && `CURRENT STRATEGY (from the vault, follow it):\n${strip(decisions[0].body, 3500)}`,
    by('research')[0] && `RESEARCH SUMMARY:\n${strip(by('research')[0].body, 2000)}`,
    `FORMATS (status in brackets):\n${by('format').map((f) => `- ${f.name} [${f.props.status ?? '?'}]: ${strip(f.body.split('\n').find((l) => l.startsWith('**State')) ?? '', 200)}`).join('\n')}`,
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

const safe = (s: string) => s.replace(/[\\/:*?"<>|#^[\]]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80);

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

export function referenceNote(r: { title: string; url: string; niche: string; views?: number | null; published?: string | null; velocity?: number | null; score?: number | null; source: 'scout' | 'you'; notes?: string | null; channel?: string | null }) {
  const props: Record<string, unknown> = {
    type: 'reference', niche: r.niche, source: r.source, url: r.url, channel: r.channel ?? null, views: r.views ?? null,
    published: r.published?.slice(0, 10) ?? null, velocity: r.velocity ?? null, score: r.score ?? null, pinned: r.source === 'you',
    tags: ['reference', r.source === 'scout' ? 'trending' : 'owner'],
  };
  const fmLines = Object.entries(props).filter(([, v]) => v !== null && v !== undefined).map(([k, v]) => `${k}: ${JSON.stringify(v)}`);
  return {
    path: r.source === 'scout'
      ? `Niches/${r.niche}/References/Trending/${new Date().toISOString().slice(0, 10)} ${safe(r.title)}.md`
      : `Niches/${r.niche}/References/${safe(r.title || r.url)}.md`,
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
