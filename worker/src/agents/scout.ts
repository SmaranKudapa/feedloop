import { config } from '../config.js';
import { db, must, Run, type Channel } from '../db.js';
import { askJSON } from '../llm.js';
import { instructionsFor } from '../instructions.js';
import { diagnose, report } from '../health.js';
import { saveTrending } from '../vault.js';
import { monidTrends, type Found } from './trends.js';
import { refreshHeroIdeas } from './taglines.js';
import { refreshScreenCast } from './screen-cast.js';
import { channelFamily } from '../formats/lifecycle.js';
import { CRUSH_FAMILY } from '../formats/index.js';

/**
 * Trend scout. YouTube Data API gives public Shorts with view counts (free).
 * With MONID_API_KEY set, TikTok, Reddit and Instagram trends also come in through
 * Monid's pay-per-use data wallet (see trends.ts for endpoints and prices).
 * To add a source, push more rows into `found` in the same shape.
 */

async function searchQueries(channel: Channel, run: Run): Promise<string[]> {
  const saved = (channel.style as any)?.search_queries as string[] | undefined;
  if (saved?.length) return saved;
  const out = await askJSON<{ queries: string[] }>(
    `${instructionsFor('scout', channel)}\n\nChannel niche: "${channel.niche}". Twist: "${channel.twist ?? ''}".\nGive 6 short YouTube search queries (2-4 words) that surface viral short-form videos in this niche and adjacent ones we could learn from.`,
    { type: 'object', properties: { queries: { type: 'array', items: { type: 'string' } } }, required: ['queries'] },
    undefined, 1000, { channelId: channel.id, agent: 'scout' },
  );
  const queries = out.queries.slice(0, 6);
  await db.from('channels').update({ style: { ...channel.style, search_queries: queries } }).eq('id', channel.id);
  await run.log(`Picked search queries: ${queries.join(', ')}`);
  return queries;
}

async function yt(path: string, params: Record<string, string>) {
  const r = await fetch(`https://www.googleapis.com/youtube/v3/${path}?${new URLSearchParams({ ...params, key: config.youtubeApiKey! })}`);
  const j: any = await r.json();
  if (j.error) throw new Error(`YouTube API: ${j.error.message}`);
  return j;
}

async function youtubeStats(ids: string[]) {
  const out: Record<string, any> = {};
  for (let i = 0; i < ids.length; i += 50) {
    const v = await yt('videos', { part: 'snippet,statistics', id: ids.slice(i, i + 50).join(',') });
    for (const item of v.items ?? []) out[item.id] = item;
  }
  return out;
}

/** A title cut in the middle of an emoji (or with a stray null) is refused by the database, and the whole scan with it. */
const whole = (t: string) => String(t ?? '').replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]|\u0000/g, '');

export async function scout(channel: Channel) {
  const run = await Run.start('scout', channel.id, null, 'Scanning platforms for trending references');
  try {
    // Crush Labs: trending names for hero taglines and team names (free sources; works without API keys)
    if (channelFamily(channel) === CRUSH_FAMILY) await refreshHeroIdeas(channel, run).catch((e) => run.log(`Trending names failed: ${e instanceof Error ? e.message : e}`, 'warn'));
    // ...and characters from new movies, shows and trailers (once a day)
    if (channelFamily(channel) === CRUSH_FAMILY) await refreshScreenCast(channel, run).catch((e) => run.log(`New movie characters failed: ${e instanceof Error ? e.message : e}`, 'warn'));
    if (!config.youtubeApiKey && !config.monidApiKey) {
      void report('youtube_api', 'Trend scouting', 'warn', 'No YouTube API key, so the scout is off.', 'Add YOUTUBE_API_KEY as a GitHub secret (Google Cloud console → YouTube Data API v3 → Credentials).');
      await run.ok('Skipped: set YOUTUBE_API_KEY to enable trend scouting. Your own references are still used.');
      return;
    }
    const queries = await searchQueries(channel, run);
    const found: Found[] = [];
    if (config.youtubeApiKey) {
      const since = new Date(Date.now() - 10 * 86400_000).toISOString();
      const ids = new Set<string>();
      for (const q of queries) {
        const s = await yt('search', { part: 'id', q, type: 'video', videoDuration: 'short', order: 'viewCount', publishedAfter: since, maxResults: '15' });
        for (const it of s.items ?? []) ids.add(it.id.videoId);
      }
      const stats = await youtubeStats([...ids]);
      found.push(...Object.values(stats).map((v: any) => ({
        platform: 'youtube', url: `https://youtube.com/shorts/${v.id}`, title: v.snippet.title,
        views: +(v.statistics.viewCount ?? 0), likes: +(v.statistics.likeCount ?? 0), comments: +(v.statistics.commentCount ?? 0),
        published_at: v.snippet.publishedAt,
      })));
    }
    // TikTok / Reddit / Instagram via the Monid wallet: bonus sources that never break the YouTube scan
    if (config.monidApiKey) found.push(...await monidTrends(channel, queries, run));

    // the same video often shows up under several searches/hashtags; one row per URL (upsert needs it)
    const unique = [...new Map(found.map((f) => [f.url, f])).values()];
    found.length = 0;
    found.push(...unique);

    // Viral-potential score: momentum (views/hour, log-scaled) + engagement + freshness
    const scored = found.map((f) => {
      const hours = Math.max(1, (Date.now() - new Date(f.published_at).getTime()) / 3600_000);
      const velocity = f.views / hours;
      const engagement = f.views ? (f.likes + 2 * f.comments) / f.views : 0;
      return { ...f, velocity, engagement, fresh: Math.max(0, 1 - hours / 240) };
    });
    // normalise within each platform: TikTok plays, Reddit upvotes and YouTube views aren't comparable
    const maxV: Record<string, number> = {}, maxE: Record<string, number> = {};
    for (const x of scored) {
      maxV[x.platform] = Math.max(maxV[x.platform] ?? 1, Math.log10(1 + x.velocity));
      maxE[x.platform] = Math.max(maxE[x.platform] ?? 0.0001, x.engagement);
    }
    const rows = scored.map((s) => ({
      channel_id: channel.id, source: 'agent', platform: s.platform, url: s.url, title: whole(s.title),
      views: s.views, likes: s.likes, comments: s.comments, published_at: s.published_at,
      velocity: Math.round(s.velocity),
      score: Math.round(100 * (0.6 * Math.log10(1 + s.velocity) / maxV[s.platform] + 0.25 * Math.min(1, s.engagement / maxE[s.platform]) + 0.15 * s.fresh)),
      active: true,
    })).sort((a, b) => b.score - a.score).slice(0, 40);

    if (rows.length) must(await db.from('refs').upsert(rows, { onConflict: 'channel_id,url' }));
    // retire stale agent refs so the ideator always sees what's hot now
    await db.from('refs').update({ active: false }).eq('channel_id', channel.id).eq('source', 'agent').eq('pinned', false)
      .lt('created_at', new Date(Date.now() - 14 * 86400_000).toISOString());

    // enrich references you added by hand (YouTube links get live stats)
    const { data: mine } = await db.from('refs').select('id,url').eq('channel_id', channel.id).eq('source', 'user');
    const userYt = !config.youtubeApiKey ? [] : (mine ?? []).map((r: any) => ({ id: r.id, vid: r.url?.match(/(?:shorts\/|v=|youtu\.be\/)([\w-]{11})/)?.[1] })).filter((r) => r.vid);
    if (userYt.length) {
      const st = await youtubeStats(userYt.map((r) => r.vid!));
      for (const r of userYt) {
        const v = st[r.vid!];
        if (v) await db.from('refs').update({ title: v.snippet.title, views: +v.statistics.viewCount, likes: +(v.statistics.likeCount ?? 0), comments: +(v.statistics.commentCount ?? 0), published_at: v.snippet.publishedAt }).eq('id', r.id);
      }
    }
    // the best new finds also become notes in the Obsidian vault, which keeps only the best ones (trending.ts)
    const vault = await (async () => {
      const pins = must(await db.from('refs').select('url').eq('channel_id', channel.id).eq('pinned', true)) as { url: string | null }[];
      return saveTrending(channel, rows.slice(0, 6), rows, pins.flatMap((p) => p.url ?? []));
    })().catch(async (e) => { await run.log(`Trending notes not saved: ${e instanceof Error ? e.message : e}`, 'warn'); return null; });
    if (vault && (vault.added || vault.removed)) await run.log(`Vault trending notes: ${vault.added} new, ${vault.updated} updated, ${vault.removed} removed`);
    const top = rows[0];
    if (config.youtubeApiKey) void report('youtube_api', 'Trend scouting', 'ok', `YouTube API working: ${found.filter((f) => f.platform === 'youtube').length} trending videos found.`);
    await run.ok(`Found ${rows.length} trending references${top ? `. Hottest: "${top.title}" (${top.velocity.toLocaleString()} views/hr)` : ''}`, { queries, top: rows.slice(0, 15).map((r) => ({ title: r.title, url: r.url, views: r.views, per_hour: r.velocity, score: r.score })) });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.startsWith('YouTube API')) {
      const d = /quota/i.test(msg) ? { status: 'warn' as const, why: 'Daily YouTube quota used up; resets at midnight Pacific' } : diagnose(msg);
      void report('youtube_api', 'Trend scouting', d.status, `${d.why}. ${msg.slice(0, 200)}`, d.status === 'error' ? 'Check the YOUTUBE_API_KEY secret: the key may be deleted, restricted to the wrong API, or the YouTube Data API v3 may be disabled in your Google Cloud project.' : undefined);
    }
    await run.fail(e);
  }
}
