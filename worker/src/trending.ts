import type { Note } from './vault.js';

/**
 * Which of the scout's notes in References/Trending/ stay. Nothing here touches GitHub or the database:
 * vault.ts reads and saves (saveTrending), and `npm run vault:trim` runs the same rule on a local folder.
 *
 * The rule, per channel:
 *  1. One note per video: the scout used to save the same video again every day it trended.
 *  2. Always kept: pinned notes (in Obsidian or on the dashboard), notes the scout didn't write, and notes where
 *     you wrote your own take.
 *  3. The rest fills up to KEEP places, by views that count half as much for every HALF_LIFE_DAYS since the video was published.
 */
export const KEEP = 50;
export const HALF_LIFE_DAYS = 7;
export const SCOUT_TAKE = 'Found by the scout. Add your take here; the ideator reads it.';
const DAY = 86400_000;

/** The same video under any of its links. */
export function videoKey(url: string): string {
  const yt = url.match(/(?:youtube\.com\/(?:shorts\/|embed\/|watch\?(?:.*&)?v=)|youtu\.be\/)([\w-]{11})/)?.[1];
  if (yt) return `youtube:${yt}`;
  const tt = url.match(/tiktok\.com\/.*\/video\/(\d+)/)?.[1];
  if (tt) return `tiktok:${tt}`;
  return url.replace(/^https?:\/\/(www\.)?/, '').replace(/[?#].*$/, '').replace(/\/+$/, '');
}

export const isReference = (n: Note) => n.props.type === 'reference' && !!n.props.url;
const day = (n: Note) => n.name.match(/^\d{4}-\d\d-\d\d/)?.[0] ?? '';
const views = (n: Note) => Number(n.props.views) || 0;

/** Views, halved for every HALF_LIFE_DAYS since the video was published. */
export function worth(n: Note, now = Date.now()): number {
  const at = Date.parse(String(n.props.published ?? day(n)));
  return views(n) * 0.5 ** (Math.max(0, now - (Number.isFinite(at) ? at : 0)) / DAY / HALF_LIFE_DAYS);
}

export function isProtected(n: Note, pinned: Set<string>): boolean {
  const take = (n.body.split(/^## Why it works.*$/m)[1] ?? '').trim();
  return n.props.pinned === true || n.props.source !== 'scout' || pinned.has(videoKey(String(n.props.url))) || (take !== '' && take !== SCOUT_TAKE);
}

/** Split a channel's Trending notes into the ones that stay and the ones that go. `pinned`: keys of videos pinned on the dashboard. */
export function pickTrending(notes: Note[], pinned = new Set<string>(), now = Date.now()): { keep: Note[]; drop: Note[] } {
  const refs = notes.filter(isReference);
  const safe = refs.filter((n) => isProtected(n, pinned));
  const have = new Set(safe.map((n) => videoKey(n.props.url)));
  const best = new Map<string, Note>(); // of a video saved more than once, the note with the latest numbers
  for (const n of refs) {
    const k = videoKey(n.props.url), b = best.get(k);
    if (have.has(k)) continue;
    if (!b || views(n) > views(b) || (views(n) === views(b) && day(n) > day(b))) best.set(k, n);
  }
  const rest = [...best.values()].sort((a, b) => worth(b, now) - worth(a, now) || a.path.localeCompare(b.path));
  const keep = [...safe, ...rest.slice(0, Math.max(0, KEEP - safe.length))];
  const kept = new Set(keep);
  return { keep, drop: refs.filter((n) => !kept.has(n)) };
}

/** Put a video's newest numbers into its note; everything else in it stays as it is. */
export function withNumbers(text: string, r: { views?: number | null; velocity?: number | null; score?: number | null }): string {
  const front = text.match(/^---\n[\s\S]*?\n---\n?/)?.[0];
  if (!front) return text;
  const put = (s: string, k: string, v?: number | null) => (v == null ? s : s.replace(new RegExp(`^${k}: .*$`, 'm'), `${k}: ${v}`));
  const line = (s: string, k: string, v?: string | null) => (v ? s.replace(new RegExp(`^- \\*\\*${k}:\\*\\* .*$`, 'm'), `- **${k}:** ${v}`) : s);
  const props = put(put(put(front, 'views', r.views), 'velocity', r.velocity), 'score', r.score);
  let body = text.slice(front.length);
  body = line(body, 'Views', r.views ? r.views.toLocaleString('en-US') : null);
  body = line(body, 'Views/hour', r.velocity ? Math.round(r.velocity).toLocaleString('en-US') : null);
  body = line(body, 'Viral potential', r.score ? `${r.score}/100` : null);
  return props + body;
}

/**
 * Every video ever saved here, with the day it was first saved: { "youtube:abc": "2026-12-30" }. A video in this list
 * with no note was removed (by the trim, or by you in Obsidian), so the scout never saves it again.
 * Kept next to the notes as seen.json; Obsidian doesn't show it and the agents don't read it.
 */
export const SEEN_FILE = 'seen.json';
export type Seen = Record<string, string>;
const FORGET_DAYS = 365; // the scout only looks at videos from the last days, so a year-old one can't come back
export function addSeen(seen: Seen, notes: Note[], now = Date.now()): Seen {
  const today = new Date(now).toISOString().slice(0, 10), limit = new Date(now - FORGET_DAYS * DAY).toISOString().slice(0, 10);
  const all: Seen = { ...seen };
  for (const n of notes.filter(isReference)) {
    const k = videoKey(n.props.url), d = day(n) || today;
    if (!all[k] || d < all[k]) all[k] = d;
  }
  const here = new Set(notes.filter(isReference).map((n) => videoKey(n.props.url)));
  return Object.fromEntries(Object.entries(all).filter(([k, d]) => d >= limit || here.has(k)).sort(([a], [b]) => (a < b ? -1 : 1)));
}
export const seenText = (s: Seen) => `${JSON.stringify(s, null, 1)}\n`;
