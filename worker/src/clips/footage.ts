/**
 * Footage for the clips family: whose it is, why we may use it, and getting the file.
 * A recording without a permission on record is never opened. Reads no config or database, so a render works anywhere.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { createWriteStream, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync, utimesSync } from 'node:fs';
import { isIP } from 'node:net';
import { join } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';

export type Permission = 'campaign' | 'written' | 'cc-by' | 'own';
/** One recording (table `footage`, migration 0014). */
export interface Footage {
  id: string; channel_id: string; url: string; title: string; creator: string | null; game: string | null;
  permission: Permission; proof_url: string | null; rules: string | null; caption_line: string | null; end_line?: string | null; logo_url?: string | null; paid: boolean;
  pay_site?: PaySite | null; pay_campaign?: string | null; pay_rates?: Record<string, number> | null; pay_cap?: number | null;
  status: 'new' | 'ready' | 'used_up' | 'error' | 'removed'; error: string | null;
  duration: number | null; moments: Moment[] | null; created_at: string;
}
export type PaySite = 'content-rewards' | 'metaclip' | 'other';
/** The campaign a clip earns from, saved inside the clip's plan so each video always knows whose money it is. */
export interface Pay { site: PaySite; campaign: string; url: string; rates: Record<string, number>; cap: number | null }
export const payOf = (f: Footage): Pay | undefined => f.paid ? { site: f.pay_site ?? 'other', campaign: f.pay_campaign ?? f.creator ?? f.title, url: f.proof_url!, rates: f.pay_rates ?? {}, cap: f.pay_cap == null ? null : Number(f.pay_cap) } : undefined;
export interface Moment { start: number; end: number; peak: number; score: number; why: string; skip?: boolean }

const MAX_BYTES = 6 * 1024 ** 3;
const DIR = () => join(process.env.WORK_DIR || '/tmp/feedloop', 'footage');

/** Why this recording may not be used, or null. */
export function permissionProblem(f: Pick<Footage, 'permission' | 'proof_url' | 'creator'>): string | null {
  if (!['campaign', 'written', 'cc-by', 'own'].includes(f.permission)) return 'no permission is recorded for it';
  if (f.permission === 'own') return null;
  if (!f.creator?.trim()) return 'the creator to credit is missing';
  if (!/^https?:\/\/\S+$/.test(f.proof_url ?? '')) return 'the link that shows the permission is missing';
  return null;
}

/** Lines every caption of this recording's clips must carry: credit, the owner's own line, and a paid label. */
export function captionLines(f: Pick<Footage, 'permission' | 'proof_url' | 'creator' | 'title' | 'caption_line' | 'paid'>): string[] {
  const out: string[] = [];
  if (f.permission === 'cc-by') out.push(`Footage: "${f.title}" by ${f.creator} (${f.proof_url}), CC BY, edited`);
  else if (f.permission !== 'own') out.push(`Clip from ${f.creator}`);
  if (f.caption_line?.trim()) out.push(f.caption_line.trim());
  if (f.paid) out.push('#ad');
  return out;
}

/** The address the file itself downloads from. Video pages are refused: their sites don't allow downloading from them. */
export function fileUrl(link: string): string {
  let u: URL;
  try { u = new URL(link); } catch { throw new Error('That is not a link'); }
  if (u.protocol !== 'https:') throw new Error('Footage links must start with https://');
  const host = u.hostname.replace(/^www\.|^m\./, '');
  if (/(^|\.)(youtube\.com|youtu\.be|twitch\.tv|kick\.com|tiktok\.com|instagram\.com)$/.test(host)) throw new Error('That is a video page, not a file. Use the file the creator or campaign shares (Google Drive, Dropbox or a direct .mp4 link)');
  if (host === 'drive.google.com' || host === 'docs.google.com') {
    if (/\/folders\//.test(u.pathname)) throw new Error('That is a Google Drive folder. Add each video file\'s own link');
    const id = u.pathname.match(/\/d\/([\w-]{10,})/)?.[1] ?? u.searchParams.get('id');
    if (!id) throw new Error('No file found in that Google Drive link');
    return `https://drive.usercontent.google.com/download?id=${encodeURIComponent(id)}&export=download`;
  }
  if (host === 'dropbox.com') { u.searchParams.set('dl', '1'); return u.toString(); }
  return u.toString();
}

const isPrivate = (ip: string) => /^(0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(ip.replace(/^::ffff:/i, '')) || /^(::1?$|f[cd]|fe[89ab])/i.test(ip);
/** Redirects are followed by hand so a link can never lead into the worker's own network. */
async function open(link: string): Promise<Response> {
  let url = new URL(link);
  for (let hop = 0; hop < 8; hop++) {
    if (url.protocol !== 'https:') throw new Error('The link leads to an address that is not https');
    const host = url.hostname.replace(/^\[|\]$/g, '');
    const ips = isIP(host) ? [host] : (await lookup(host, { all: true })).map((a) => a.address);
    if (ips.some(isPrivate)) throw new Error('The link leads to a private address');
    const r = await fetch(url, { redirect: 'manual' });
    const to = r.status >= 300 && r.status < 400 ? r.headers.get('location') : null;
    if (!to) return r;
    await r.body?.cancel();
    url = new URL(to, url);
  }
  throw new Error('The link redirects too many times');
}

/** The campaign's logo as a picture file's bytes. Small on purpose: it is a label, not footage. */
export async function fetchLogo(link: string): Promise<Buffer> {
  const r = await open(fileUrl(link));
  if (!r.ok) { await r.body?.cancel(); throw new Error(`The campaign's logo could not be downloaded (${r.status})`); }
  const type = r.headers.get('content-type') ?? '';
  if (/text\/html/.test(type) || Number(r.headers.get('content-length')) > 8 * 1024 ** 2) { await r.body?.cancel(); throw new Error('The logo link must lead to a picture under 8 MB that anyone can open'); }
  const b = Buffer.from(await r.arrayBuffer());
  if (b.length > 8 * 1024 ** 2) throw new Error('The logo link must lead to a picture under 8 MB that anyone can open');
  return b;
}

/** Drive answers with a "Download anyway" page for files too large for its virus scan. This is where that page's button leads, or null. */
export function driveConfirm(html: string): string | null {
  const text = (v: string) => v.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const attr = (tag: string, name: string) => { const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i')); return m ? text(m[1] ?? m[2]) : null; };
  const form = html.match(/<form\b[^>]*>[\s\S]*?<\/form>/i)?.[0];
  const action = form && attr(form, 'action');
  if (!form || !action) return null;
  let u: URL;
  try { u = new URL(action); } catch { return null; }
  if (u.protocol !== 'https:' || u.hostname !== 'drive.usercontent.google.com' || u.pathname !== '/download') return null; // only Drive's own button
  for (const tag of form.match(/<input\b[^>]*>/gi) ?? []) { const k = attr(tag, 'name'); if (k) u.searchParams.set(k, attr(tag, 'value') ?? ''); }
  return u.searchParams.get('id') && u.searchParams.get('confirm') ? u.toString() : null;
}

/** What a page says, in one short line, so an error names the real reason. */
const pageText = (html: string) => html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);

export interface Probe { duration: number; width: number; height: number; audio: boolean }
export function probe(file: string): Probe {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height', '-of', 'json', file], { encoding: 'utf8' });
  const j = r.status === 0 ? JSON.parse(r.stdout) : {};
  const v = (j.streams ?? []).find((s: any) => s.codec_type === 'video');
  const duration = Number(j.format?.duration);
  if (!v || !(duration > 0)) throw new Error('The file is not a video that can be read');
  return { duration, width: v.width, height: v.height, audio: (j.streams ?? []).some((s: any) => s.codec_type === 'audio') };
}

/** The recording on disk: downloaded once per run, the latest ones kept. */
export async function fetchFootage(link: string): Promise<string> {
  if (process.env.CLIP_LOCAL_FILE) return process.env.CLIP_LOCAL_FILE; // trying the engine on a file (clips/sample.ts)
  const url = fileUrl(link), dir = DIR();
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${createHash('sha1').update(url).digest('hex')}.video`);
  if (existsSync(file)) { utimesSync(file, new Date(), new Date()); return file; }
  const old = readdirSync(dir).map((n) => join(dir, n)).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  // the latest one always stays, and more as long as they are small (short ready-made clips are looked at together)
  let kept = 0;
  old.forEach((f, i) => { kept += statSync(f).size; if (i && kept > 1.5 * 1024 ** 3) rmSync(f, { force: true }); });
  let r = await open(url);
  if (r.ok && new URL(url).hostname === 'drive.usercontent.google.com' && /text\/html/.test(r.headers.get('content-type') ?? '')) {
    const html = await r.text(), next = driveConfirm(html);
    if (!next) throw new Error(`Google Drive shows a page instead of the video. Share the file with "anyone with the link"; if it already is, this is what Drive says: ${pageText(html) || 'nothing'}`);
    r = await open(next);
  }
  if (r.status === 401 || r.status === 403) throw new Error(`The site refused the download (${r.status}). Share the file with "anyone with the link"; if it is already open to everyone, that site blocks Feedloop, so put the file on Google Drive and use that link`);
  if (!r.ok || !r.body) throw new Error(`The footage could not be downloaded (${r.status})`);
  if (/text\/html/.test(r.headers.get('content-type') ?? '')) { await r.body.cancel(); throw new Error('The link opens a web page, not a video. Share the file with "anyone with the link"'); }
  if (Number(r.headers.get('content-length')) > MAX_BYTES) { await r.body.cancel(); throw new Error('The footage is over 6 GB. Split it into shorter files'); }
  let n = 0;
  const limit = new Transform({ transform(c, _e, cb) { n += c.length; cb(n > MAX_BYTES ? new Error('The footage is over 6 GB. Split it into shorter files') : null, c); } });
  const part = `${file}.part`;
  try {
    await pipeline(Readable.fromWeb(r.body as any), limit, createWriteStream(part));
    probe(part);
    renameSync(part, file);
  } finally { rmSync(part, { force: true }); }
  return file;
}
