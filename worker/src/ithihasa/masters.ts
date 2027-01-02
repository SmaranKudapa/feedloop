/**
 * Big finished files (episode chapters and masters, 40 MB a minute) live as assets of a DRAFT GitHub release: free, 2 GB a file, and only people with push
 * rights can see a draft. The Supabase bucket (1 GB in all) only gets a small preview. An asset is named by its id: "gh:123".
 */
import { createReadStream, createWriteStream, statSync } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { config } from '../config.js';
import { api as once, enabled } from '../vault.js';

/** While ffmpeg cuts an episode for minutes, GitHub closes the idle connection; the next request then fails at once ("fetch failed"). Asked again, it gets a new one. */
const api: typeof once = async (...a) => { for (let go = 0; ; go++) try { return await once(...a); } catch (e) { if (go >= 3) throw e; await new Promise((d) => setTimeout(d, 1500 * (go + 1))); } };

const TAG = 'ithihasa-films';
async function release(): Promise<number> {
  if (!enabled()) throw new Error('Films are kept on GitHub, which needs GITHUB_TOKEN and GITHUB_REPO.');
  for (let p = 1; p < 6; p++) { const r = await api(`/releases?per_page=100&page=${p}`); if (!r.ok) throw new Error(`GitHub releases: ${r.status}`); const all = await r.json() as any[], hit = all.find((x) => x.draft && x.tag_name === TAG); if (hit) return hit.id; if (all.length < 100) break; }
  const r = await api('/releases', { method: 'POST', body: JSON.stringify({ tag_name: TAG, name: 'Ithihasa films (kept by Feedloop, not a release)', draft: true, body: 'Chapters and finished episodes waiting to be posted. Feedloop adds and deletes them.' }) }); if (!r.ok) throw new Error(`Could not make the film store on GitHub (${r.status} ${(await r.text()).slice(0, 200)})`); return (await r.json() as any).id;
}
export async function putMaster(file: string, name: string, type: string): Promise<string> {
  const id = await release(), size = statSync(file).size;
  for (let go = 0; ; go++) {
    const r = await fetch(`https://uploads.github.com/repos/${config.github.repo}/releases/${id}/assets?name=${encodeURIComponent(name)}`, { method: 'POST', headers: { Authorization: `Bearer ${config.github.token}`, 'Content-Type': type, 'Content-Length': String(size) }, body: Readable.toWeb(createReadStream(file)) as any, duplex: 'half' } as any).catch((e) => ({ ok: false, status: 0, text: async () => String(e), json: async () => ({}) }) as unknown as Response);
    if (r.ok) return `gh:${(await r.json() as any).id}`;
    if (go >= 2) throw new Error(`Saving ${name} on GitHub failed (${r.status} ${(await r.text()).slice(0, 200)})`); await new Promise((d) => setTimeout(d, 5000 * (go + 1)));
  }
}
export async function getMaster(ref: string, file: string): Promise<string> {
  const r = await api(`/releases/assets/${ref.replace(/^gh:/, '')}`, { headers: { Accept: 'application/octet-stream' } }); if (!r.ok || !r.body) throw new Error(`Could not fetch a finished film from GitHub (${r.status})`); await pipeline(Readable.fromWeb(r.body as any), createWriteStream(file)); return file;
}
export async function dropMasters(refs: (string | undefined | null)[]) { for (const ref of refs) if (ref?.startsWith('gh:')) await api(`/releases/assets/${ref.slice(3)}`, { method: 'DELETE' }).catch(() => {}); }
