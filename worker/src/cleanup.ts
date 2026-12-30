import { db, Run } from './db.js';
import { report } from './health.js';

/**
 * Keeps the Supabase "videos" bucket small (Free plan: 1 GB). Runs once a tick, does nothing most of the time.
 *  1. Rejected iterations: files deleted 1 day after they were made (the row, score and issues stay).
 *  2. Published videos: the mp4 is deleted 3 days after it went live everywhere (the platforms keep the video); the
 *     thumbnail stays.
 * (Owner, Dec 13 2026: 3 days / 1 day. 14 / 7 days filled the bucket to 85% at ~14-18 videos a day.)
 *  2b. Space pressure: if the bucket is still over TARGET_BYTES, the mp4s of videos that are already live everywhere are
 *     deleted early, oldest first, until it fits. (Dec 15 2026: Crusher Labs ~17 MB and Guru Tales 25-44 MB a video
 *     filled 1 GB inside the 3-day window.) Queued/scheduled videos are never touched by this.
 *  3. Leftovers: any file nothing points to (deleted posts, replaced renders) is deleted after a 2-hour grace period.
 * Format samples (formats/) and character portraits (characters/) are never touched.
 */
const DAY = 86400_000;
export const ITERATION_DAYS = 1;
export const PUBLISHED_DAYS = 3;
export const TARGET_BYTES = 700 * 1024 ** 2; // keep the bucket under ~70% of the Free plan's 1 GB
const GRACE_MS = 2 * 3600_000; // an upload lands a moment before the row that points to it
const EVERY_MS = 2 * 3600_000;

const BUCKET = 'videos';
const keyOf = (url: string | null | undefined) => {
  if (!url) return null;
  const m = url.split('?')[0].match(/\/object\/public\/videos\/(.+)$/);
  return m ? decodeURIComponent(m[1]) : null;
};

async function remove(keys: string[]) {
  for (let i = 0; i < keys.length; i += 100) {
    const { error } = await db.storage.from(BUCKET).remove(keys.slice(i, i + 100));
    if (error) throw new Error(`Storage delete failed: ${error.message}`);
  }
}

async function allObjects() {
  const out: { name: string; bytes: number; created_at: string }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.rpc('video_storage_objects').range(from, from + 999);
    if (error) throw new Error(`Could not list storage: ${error.message}`);
    out.push(...((data ?? []) as typeof out));
    if (!data || data.length < 1000) return out;
  }
}

export async function cleanupStorage(force = false) {
  const { data: st } = await db.from('worker_state').select('value').eq('key', 'storage_cleanup').maybeSingle();
  if (!force && Date.now() - new Date((st as any)?.value?.at ?? 0).getTime() < EVERY_MS) return;
  const run = await Run.start('publisher', null, null, 'Cleaning up old video files');
  try {
    const now = Date.now();
    const toDelete = new Set<string>();

    // 1. iterations older than ITERATION_DAYS (not while their post is being made: "Use this one" may still want them)
    const { data: its } = await db.from('post_iterations').select('id,video_url,thumbnail_url,posts!inner(status)').lt('created_at', new Date(now - ITERATION_DAYS * DAY).toISOString()).not('video_url', 'is', null);
    const oldIts = (its ?? []).filter((i: any) => !['ideating', 'rendering'].includes(i.posts?.status));
    for (const i of oldIts as any[]) for (const k of [keyOf(i.video_url), keyOf(i.thumbnail_url)]) if (k) toDelete.add(k);
    if (oldIts.length) await db.from('post_iterations').update({ video_url: null, thumbnail_url: null }).in('id', oldIts.map((i: any) => i.id));

    // 2. published PUBLISHED_DAYS+ ago on every platform it was sent to: drop the mp4, keep the thumbnail
    const { data: pubs } = await db.from('posts').select('id,video_url,publications(status)').eq('status', 'published').lt('published_at', new Date(now - PUBLISHED_DAYS * DAY).toISOString()).not('video_url', 'is', null);
    const donePosts = (pubs ?? []).filter((p: any) => (p.publications ?? []).length > 0 && p.publications.every((x: any) => x.status === 'published'));
    for (const p of donePosts as any[]) { const k = keyOf(p.video_url); if (k) toDelete.add(k); }
    if (donePosts.length) await db.from('posts').update({ video_url: null }).in('id', donePosts.map((p: any) => p.id));

    // 3. leftovers: files no row points to any more
    const used = new Set<string>();
    const [posts, iters, formats] = await Promise.all([
      db.from('posts').select('video_url,thumbnail_url'),
      db.from('post_iterations').select('video_url,thumbnail_url'),
      db.from('formats').select('sample_url'),
    ]);
    for (const r of [...(posts.data ?? []), ...(iters.data ?? [])] as any[]) for (const k of [keyOf(r.video_url), keyOf(r.thumbnail_url)]) if (k) used.add(k);
    for (const r of (formats.data ?? []) as any[]) { const k = keyOf(r.sample_url); if (k) used.add(k); }
    // unfinished Ithihasa films go on from their saved work (films/): keep it until the film is posted
    const films = await db.from('posts').select('state:spec->custom->ithihasa').in('status', ['queued', 'ideating', 'rendering', 'awaiting_approval', 'scheduled', 'publishing', 'failed']).not('spec->custom->ithihasa', 'is', null);
    if (films.error) throw new Error('Could not read which unfinished films are saved; skipped deleting leftovers.');
    for (const r of (films.data ?? []) as any[]) for (const u of [r.state?.resume, ...((r.state?.chapters ?? []) as any[]).flatMap((c) => [c.resume, c.thumb])]) { const k = keyOf(u); if (k) used.add(k); }
    // the spoken lines of Moo News videos that can still be changed (news/edits.ts)
    const voices = await db.from('posts').select('voice:spec->custom->>voice').neq('status', 'published').like('spec->custom->>voice', '%/voice/%');
    if (voices.error) throw new Error('Could not read which voices are saved; skipped deleting leftovers.');
    for (const r of (voices.data ?? []) as any[]) { const k = keyOf(r.voice); if (k) used.add(k); }
    if (posts.error || iters.error || formats.error) throw new Error('Could not read which files are in use; skipped deleting leftovers.');
    const objects = await allObjects();
    const sizes = new Map(objects.map((o) => [o.name, Number(o.bytes)]));
    for (const o of objects) {
      if (o.name.startsWith('formats/') || o.name.startsWith('characters/') || o.name.startsWith('kept/') /* Ithihasa: drawings later parts of a series copy, and thumbnails */ || used.has(o.name)) continue;
      if (now - new Date(o.created_at).getTime() > GRACE_MS) toDelete.add(o.name);
    }
    // 2b. still too full: drop the mp4s of videos already live everywhere, oldest first (thumbnails stay)
    let projected = objects.reduce((s, o) => s + Number(o.bytes), 0) - [...toDelete].reduce((s, k) => s + (sizes.get(k) ?? 0), 0);
    if (projected > TARGET_BYTES) {
      const { data: live } = await db.from('posts').select('id,video_url,published_at,publications(status)').eq('status', 'published').not('video_url', 'is', null).order('published_at', { ascending: true });
      const early: string[] = [];
      for (const p of (live ?? []) as any[]) {
        if (projected <= TARGET_BYTES) break;
        if (!(p.publications ?? []).length || !p.publications.every((x: any) => x.status === 'published')) continue;
        const k = keyOf(p.video_url);
        if (!k || toDelete.has(k)) continue;
        // skip a file another row (a scheduled post, an iteration) still points to
        if ((iters.data ?? []).some((r: any) => keyOf(r.video_url) === k) || (posts.data ?? []).filter((r: any) => keyOf(r.video_url) === k).length > 1) continue;
        toDelete.add(k); used.delete(k); early.push(p.id);
        projected -= sizes.get(k) ?? 0;
      }
      if (early.length) await db.from('posts').update({ video_url: null }).in('id', early);
    }

    // never delete a file something still uses ("Use this one" copies an iteration's file onto its post)
    for (const k of toDelete) if (used.has(k)) toDelete.delete(k);

    const keys = [...toDelete].filter((k) => sizes.has(k));
    await remove(keys);
    const freed = keys.reduce((s, k) => s + (sizes.get(k) ?? 0), 0);
    const left = objects.reduce((s, o) => s + Number(o.bytes), 0) - freed;
    await db.from('worker_state').upsert({ key: 'storage_cleanup', value: { at: new Date().toISOString(), files: keys.length, freed, left }, updated_at: new Date().toISOString() });
    const mb = (b: number) => `${(b / 1048576).toFixed(0)} MB`;
    const pct = (left / 1024 ** 3) * 100; // 2b keeps this near 70%; above 85% means the queue itself is that big
    void report('storage', 'Storage', pct >= 85 ? 'warn' : 'ok', `Video storage: ${mb(left)} of 1 GB used (${pct.toFixed(0)}%).`, pct >= 85 ? 'Published videos are already removed early to make room, so what is left is mostly the queue of videos waiting to post. Ask Claude to shrink the video files or the queue.' : undefined);
    await run.ok(keys.length ? `Deleted ${keys.length} old video file${keys.length > 1 ? 's' : ''}, freed ${mb(freed)}. ${mb(left)} in use.` : `Nothing to clean up. ${mb(left)} in use.`);
  } catch (e) {
    await run.fail(e);
  }
}
