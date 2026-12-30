/**
 * The channel's library (owner, Dec 30 2026: "I don't want continuity errors at all ... some sort of simple way to save the scenes"). Every finished film leaves the code of what it drew:
 * people, places, things and all its shots. Later films call them by name (ithihasa/library.py), so they are the very same drawing, never a copy.
 * One archive for the channel (kept/library-<channel>-<stamp>.tgz: index.json, one module per film, one picture per thing); worker_state 'ithihasa:library:<channel>' points at the newest.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, copyFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { db } from '../db.js';

export interface Item { kind: 'person' | 'place' | 'thing' | 'scene'; about: string; film: string; module: string; code: string; at: string; use: string; pic: string; wide?: boolean; seconds?: number }
export interface Library { url: string; prev?: string; items: Record<string, Item> }
const place = (channel: string) => `ithihasa:library:${channel}`;
export async function libraryOf(channel: string): Promise<Library | null> {
  const { data, error } = await db.from('worker_state').select('value').eq('key', place(channel)).maybeSingle(); if (error) throw new Error(`Could not read the library: ${error.message}`);
  return ((data as any)?.value as Library) ?? null;
}
/** Chapters import each other as ch1, ch2 ...; in the library every film has a name of its own. */
export const asModule = (code: string, post: string) => code.replace(/^(\s*)(from|import)\s+ch(\d)\b/gm, (_m, s, w, n) => `${s}${w} ${moduleName(post, Number(n) - 1)}${w === 'import' ? ` as ch${n}` : ''}`);
export const moduleName = (post: string, chapter?: number) => `f${post.slice(0, 8)}${chapter == null ? '' : `_ch${chapter + 1}`}`;
/** Adds a finished film (or chapter). made: the folder "lib" of the film job with new.json and the pictures. A film that is made again replaces its own things, never somebody else's. */
export async function addFilm(o: { channel: string; post: string; chapter?: number; title: string; wide: boolean; code: string; made: string; upload: (file: string, key: string, type: string) => Promise<string> }): Promise<{ added: string[] }> {
  if (!existsSync(join(o.made, 'new.json'))) return { added: [] };
  const lib = await libraryOf(o.channel), d = mkdtempSync(join(tmpdir(), 'library-')), files = join(d, 'l'), me = moduleName(o.post, o.chapter); mkdirSync(files);
  if (lib) { const r = await fetch(lib.url); if (!r.ok) throw new Error(`The library could not be fetched (${r.status})`); writeFileSync(join(d, 'l.tgz'), Buffer.from(await r.arrayBuffer())); execFileSync('tar', ['-xzf', join(d, 'l.tgz'), '-C', files, '--no-same-owner']); }
  const fresh = JSON.parse(readFileSync(join(o.made, 'new.json'), 'utf8')) as Record<string, Item>, items: Record<string, Item> = Object.fromEntries(Object.entries(lib?.items ?? {}).filter(([, x]) => x.module !== me)), added: string[] = [], pics = new Set(readdirSync(o.made));
  writeFileSync(join(files, `${me}.py`), asModule(o.code, o.post));
  if (pics.has('cams.json')) copyFileSync(join(o.made, 'cams.json'), join(files, `${me}.cams.json`));
  for (const [k, x] of Object.entries(fresh)) {
    const name = x.kind === 'scene' ? `${k} (${me})` : k; if (items[name] || !/^[\w-]+\.jpg$/.test(x.pic) || !pics.has(x.pic) || !/^\w+$/.test(x.code)) continue; // the first film that drew it decides
    const pic = `${me}-${x.pic}`; copyFileSync(join(o.made, x.pic), join(files, pic)); items[x.kind === 'scene' ? `scene ${me} ${x.code.toLowerCase()}` : name] = { ...x, about: String(x.about).slice(0, 300), use: String(x.use).slice(0, 200), pic, module: me, film: o.title.slice(0, 90), ...(o.wide ? { wide: true } : {}) }; if (x.kind !== 'scene') added.push(k);
  }
  writeFileSync(join(files, 'index.json'), JSON.stringify(items, null, 1)); execFileSync('tar', ['-czf', join(d, 'new.tgz'), '-C', files, '.']);
  const url = await o.upload(join(d, 'new.tgz'), `kept/library-${o.channel.slice(0, 8)}-${Date.now().toString(36)}.tgz`, 'application/gzip');
  const { error } = await db.from('worker_state').upsert({ key: place(o.channel), value: { url, prev: lib?.url, items }, updated_at: new Date().toISOString() }); if (error) throw new Error(`The library could not be saved: ${error.message}`);
  const old = lib?.prev?.match(/\/object\/public\/([^/]+)\/(kept\/library-[\w-]+\.tgz)$/); if (old && lib!.prev !== url) await db.storage.from(old[1]).remove([old[2]]).catch(() => {}); // the newest two stay
  return { added };
}
const norm = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `;
/** Everything of the library this script names: the film must use it. */
export const needed = (lib: Library | null, script: string) => { const t = norm(script); return Object.entries(lib?.items ?? {}).filter(([k, x]) => (x.kind !== 'scene' ? t.includes(norm(k)) : t.includes(norm(k)) || t.includes(norm(`${x.module} ${x.code}`)))).map(([k]) => k); };
/** For the writer: what exists already, by the names to use. */
export function libraryText(lib: Library | null): string {
  const I = Object.entries(lib?.items ?? {}); if (!I.length) return ''; const of = (kind: string) => I.filter(([, x]) => x.kind === kind);
  return `THE LIBRARY (drawn already and used again exactly as it is; write these names letter for letter in "see" whenever the person, place or thing appears, and never describe them differently):\n${(['person', 'place', 'thing'] as const).map((k) => of(k).slice(-80).map(([n, x]) => `- ${n} (${k}): ${x.about}`).join('\n')).filter(Boolean).join('\n')}\nSCENES that can be shown again for a look back (a few seconds at most; write "again: <name>" in "see"):\n${of('scene').slice(-60).map(([n, x]) => `- ${n}: ${x.about.slice(0, 110)}${x.wide ? '' : ' (tall picture)'}`).join('\n')}`;
}
