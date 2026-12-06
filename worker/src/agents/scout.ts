import { config } from '../config.js';
import { db, must, Run, type Channel } from '../db.js';
import { askJSON } from '../llm.js';
import { diagnose, report } from '../health.js';
import { referenceNote, vaultNiche, writeNote } from '../vault.js';
import { MonidError, monidRun } from '../monid.js';

/**
 * Trend scout. YouTube Data API gives public Shorts with view counts (free).
 * With MONID_API_KEY set, TikTok keyword search also runs through Monid's paid data
 * wallet (TikHub, ~$0.001 per search). That data comes from Monid's provider, never from
 * our posting accounts, so it can't get them flagged.
 * To add a source, push more rows into `found` in the same shape.
 */
interface Found { platform: string; url: string; title: string; views: number; likes: number; comments: number; published_at: string }

async function searchQueries(channel: Channel, run: Run): Promise<string[]> {
  const saved = (channel.style as any)?.search_queries as string[] | undefined;
  if (saved?.length) return saved;
  const out = await askJSON<{ queries: string[] }>(
    `Channel niche: "${channel.niche}". Twist: "${channel.twist ?? ''}".\nGive 6 short YouTube search queries (2-4 words) that surface viral short-form videos in this niche and adjacent ones we could learn from.`,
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

/** TikTok videos from the last 7 days for each query, most liked first. ~$0.001 per query. */
async function tiktokSearch(queries: string[], run: Run): Promise<Found[]> {
  const out: Found[] = [];
  let spent = 0;
  for (const q of queries) {
    const r = await monidRun<any>('tikhub', '/api/v1/tiktok/app/v3/fetch_video_search_result',
      { queryParams: { keyword: q, count: 20, sort_type: 1, publish_time: 7, region: 'US' } },
      { maxCost: 0.01, tag: 'feedloop-scout' });
    spent += r.cost?.value ?? 0;
    const items: any[] = r.output?.data?.search_item_list ?? r.output?.search_item_list ?? [];
    for (const it of items) {
      const a = it.aweme_info;
      if (!a?.aweme_id || a.is_ads) continue;
      const st = a.statistics ?? {};
      out.push({
        platform: 'tiktok', url: `https://www.tiktok.com/@${a.author?.unique_id ?? '_'}/video/${a.aweme_id}`,
        title: String(a.desc || q).slice(0, 200),
        views: +(st.play_count ?? 0), likes: +(st.digg_count ?? 0), comments: +(st.comment_count ?? 0),
        // create_time is unix seconds; if it's missing, assume mid-window (search is limited to 7 days)
        published_at: new Date(a.create_time ? a.create_time * 1000 : Date.now() - 3.5 * 86400_000).toISOString(),
      });
    }
  }
  await run.log(`TikTok via Monid: ${out.length} videos from ${queries.length} searches ($${spent.toFixed(4)})`);
  return out;
}

export async function scout(channel: Channel) {
  const run = await Run.start('scout', channel.id, null, 'Scanning platforms for trending references');
  try {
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
    // TikTok is a bonus source: if Monid fails, keep the YouTube results and flag it in System health
    if (config.monidApiKey) {
      try {
        const tt = await tiktokSearch(queries, run);
        found.push(...tt);
        void report('monid', 'TikTok trends (Monid)', 'ok', `Monid working: ${tt.length} TikTok videos found.`);
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        const status = e instanceof MonidError && e.status === 401 ? 'error' : 'warn';
        const fix = e instanceof MonidError && e.status === 402 ? 'Top up your Monid wallet at app.monid.ai.'
          : status === 'error' ? 'Check the MONID_API_KEY GitHub secret (app.monid.ai → Access → API keys).' : undefined;
        void report('monid', 'TikTok trends (Monid)', status, msg.slice(0, 300), fix);
        await run.log(`TikTok via Monid failed: ${msg.slice(0, 200)}`, 'warn');
      }
    }

    // Viral-potential score: momentum (views/hour, log-scaled) + engagement + freshness
    const scored = found.map((f) => {
      const hours = Math.max(1, (Date.now() - new Date(f.published_at).getTime()) / 3600_000);
      const velocity = f.views / hours;
      const engagement = f.views ? (f.likes + 2 * f.comments) / f.views : 0;
      return { ...f, velocity, engagement, fresh: Math.max(0, 1 - hours / 240) };
    });
    const maxV = Math.max(1, ...scored.map((s) => Math.log10(1 + s.velocity)));
    const maxE = Math.max(0.0001, ...scored.map((s) => s.engagement));
    const rows = scored.map((s) => ({
      channel_id: channel.id, source: 'agent', platform: s.platform, url: s.url, title: s.title,
      views: s.views, likes: s.likes, comments: s.comments, published_at: s.published_at,
      velocity: Math.round(s.velocity),
      score: Math.round(100 * (0.6 * Math.log10(1 + s.velocity) / maxV + 0.25 * s.engagement / maxE + 0.15 * s.fresh)),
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
    // the best new finds also become notes in the Obsidian vault
    let saved = 0;
    for (const r of rows.slice(0, 6)) {
      const note = referenceNote({ title: r.title, url: r.url, niche: vaultNiche(channel), views: r.views, published: r.published_at, velocity: r.velocity, score: r.score, source: 'scout' });
      if (await writeNote(note.path, note.content, `scout: ${r.title}`.slice(0, 72)).catch(() => false)) saved++;
    }
    if (saved) await run.log(`Saved ${saved} new references to the vault`, 'info', { notes: rows.slice(0, 6).map((r) => r.title) });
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
