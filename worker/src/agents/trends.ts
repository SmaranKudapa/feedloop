import { db, type Channel, type Run } from '../db.js';
import { askJSON } from '../llm.js';
import { instructionsFor } from '../instructions.js';
import { report } from '../health.js';
import { MonidError, monidDiscover, monidRun } from '../monid.js';
import { cut } from '../text.js';

/**
 * Social trend sources paid from the Monid wallet (monid.ai). Data comes from Monid's
 * providers, never from our posting accounts, so it can't get them flagged.
 *
 * Source    | Provider endpoint                                          | Price (Dec 2026)     | How often
 * TikTok    | tikhub /api/v1/tiktok/app/v3/fetch_video_search_result     | $0.001 per search    | every scout (6 h)
 * Reddit    | apify /practicaltools/apify-reddit-api                     | ~$0.002 per post     | once a day
 * Instagram | apify /apify/instagram-hashtag-scraper                     | per post (see Monid) | once a day
 *
 * Each source fails on its own: the others still run, and System health shows what broke.
 * If an endpoint is gone or its inputs changed, Monid's free catalog search is asked for
 * alternatives and they're logged in Activity.
 */
export interface Found { platform: string; url: string; title: string; views: number; likes: number; comments: number; published_at: string }

const DAY = 86400_000;
const ts = (v: unknown, fallbackDaysAgo: number) => {
  const n = typeof v === 'number' ? (v < 1e12 ? v * 1000 : v) : v ? Date.parse(String(v)) : NaN;
  return new Date(Number.isFinite(n) ? n : Date.now() - fallbackDaysAgo * DAY).toISOString();
};
type Result = { found: Found[]; cost: number; raw?: unknown };
const list = (out: any): any[] => (Array.isArray(out) ? out : out?.items ?? out?.data ?? []);

async function tiktok(queries: string[]): Promise<Result> {
  const found: Found[] = [];
  let cost = 0;
  for (const q of queries) {
    const r = await monidRun<any>('tikhub', '/api/v1/tiktok/app/v3/fetch_video_search_result',
      { queryParams: { keyword: q, count: 20, sort_type: 1, publish_time: 7, region: 'US' } },
      { maxCost: 0.01, tag: 'feedloop-scout-tiktok' });
    cost += r.cost?.value ?? 0;
    const items: any[] = r.output?.data?.search_item_list ?? r.output?.search_item_list ?? [];
    for (const it of items) {
      const a = it.aweme_info;
      if (!a?.aweme_id || a.is_ads) continue;
      const st = a.statistics ?? {};
      found.push({
        platform: 'tiktok', url: `https://www.tiktok.com/@${a.author?.unique_id ?? '_'}/video/${a.aweme_id}`,
        title: cut(String(a.desc || q), 200),
        views: +(st.play_count ?? 0), likes: +(st.digg_count ?? 0), comments: +(st.comment_count ?? 0),
        published_at: ts(a.create_time, 3.5),
      });
    }
  }
  return { found, cost };
}

async function reddit(queries: string[]): Promise<Result> {
  // Uses Reddit's official API (the trudax scraper returned no output at all on two live runs: Reddit blocks it)
  const r = await monidRun<any>('apify', '/practicaltools/apify-reddit-api', {
    // maxItems is per search: 6 searches x 5 = 30 posts (~$0.06/day). 30 here gave 150 posts ($0.30).
    body: { searches: queries, sort: 'top', time: 'week', maxItems: 5, searchPosts: true, includeNSFW: false, skipCommunity: true },
  }, { maxCost: 0.1, tag: 'feedloop-scout-reddit' });
  const num = (...v: unknown[]) => +(v.find((x) => typeof x === 'number' || (typeof x === 'string' && x !== '' && !isNaN(+x))) ?? 0);
  const found = list(r.output)
    .filter((p) => p && (p.url || p.permalink) && p.title && !/comment|community|user/i.test(String(p.dataType ?? p.type ?? 'post')))
    .map((p) => {
      const link = String(p.permalink ? (String(p.permalink).startsWith('http') ? p.permalink : `https://www.reddit.com${p.permalink}`) : p.url);
      // Reddit has no public view counts; upvotes stand in (scores are ranked within each platform)
      const up = num(p.upVotes, p.upvotes, p.ups, p.score);
      return {
        platform: 'reddit', url: link, title: cut(String(p.title), 200),
        views: up, likes: up, comments: num(p.numberOfComments, p.numComments, p.num_comments, p.commentCount, p.commentsCount, p.comments),
        published_at: ts(p.createdAt ?? p.created_utc ?? p.created, 3.5),
      };
    });
  return { found, cost: r.cost?.value ?? 0, raw: r.output };
}

async function hashtags(channel: Channel): Promise<string[]> {
  const saved = (channel.style as any)?.instagram_hashtags as string[] | undefined;
  if (saved?.length) return saved;
  const out = await askJSON<{ hashtags: string[] }>(
    `${instructionsFor('scout', channel)}\n\nChannel niche: "${channel.niche}". Twist: "${channel.twist ?? ''}".\nGive 4 popular Instagram hashtags (no #, lowercase, one word) where viral Reels in this niche and adjacent ones show up.`,
    { type: 'object', properties: { hashtags: { type: 'array', items: { type: 'string' } } }, required: ['hashtags'] },
    undefined, 500, { channelId: channel.id, agent: 'scout' },
  );
  const tags = out.hashtags.map((h) => h.replace(/[^a-z0-9_]/gi, '').toLowerCase()).filter(Boolean).slice(0, 4);
  const { data } = await db.from('channels').select('style').eq('id', channel.id).single();
  await db.from('channels').update({ style: { ...((data as any)?.style ?? {}), instagram_hashtags: tags } }).eq('id', channel.id);
  return tags;
}

async function instagram(channel: Channel): Promise<Result> {
  const tags = await hashtags(channel);
  const r = await monidRun<any>('apify', '/apify/instagram-hashtag-scraper',
    { body: { hashtags: tags, resultsType: 'reels', resultsLimit: 8 } },
    { maxCost: 0.15, tag: 'feedloop-scout-instagram' });
  const found = list(r.output).filter((p) => p?.url).map((p) => ({
    platform: 'instagram', url: String(p.url), title: cut(String(p.caption ?? '').split('\n')[0].trim() || `Instagram Reel by @${p.ownerUsername ?? 'unknown'}`, 200),
    views: +(p.videoPlayCount ?? p.videoViewCount ?? p.likesCount ?? 0), likes: +(p.likesCount ?? 0), comments: +(p.commentsCount ?? 0),
    published_at: ts(p.timestamp, 3.5),
  }));
  return { found, cost: r.cost?.value ?? 0, raw: r.output };
}

const SOURCES = {
  tiktok: { label: 'TikTok trends (Monid)', daily: false, discover: 'tiktok video search by keyword with play counts' },
  reddit: { label: 'Reddit trends (Monid)', daily: true, discover: 'reddit search top posts by keyword' },
  instagram: { label: 'Instagram trends (Monid)', daily: true, discover: 'instagram hashtag reels posts with view counts' },
} as const;
type Source = keyof typeof SOURCES;

/** Runs every Monid trend source that's due. Never throws; each source reports to System health. */
export async function monidTrends(channel: Channel, queries: string[], run: Run): Promise<Found[]> {
  const lastDaily = Number((channel.style as any)?.monid_daily_at ?? 0);
  const dailyDue = Date.now() - lastDaily > 20 * 3600_000;
  const all: Found[] = [];
  let spent = 0;
  for (const src of Object.keys(SOURCES) as Source[]) {
    const meta = SOURCES[src];
    if (meta.daily && !dailyDue) continue;
    try {
      const { found, cost, raw } = src === 'tiktok' ? await tiktok(queries) : src === 'reddit' ? await reddit(queries) : await instagram(channel);
      all.push(...found);
      spent += cost;
      if (!found.length) {
        // nothing readable came back: keep a sample of the raw output so the parser can be fixed
        await run.log(`${meta.label}: 0 posts ($${cost.toFixed(4)}). Raw output sample in details.`, 'warn', { sample: cut(JSON.stringify(raw ?? null), 2000) });
        void report(`monid_${src}`, meta.label, 'warn', `The call worked but returned no posts we could read ($${cost.toFixed(4)}).`, 'Claude can fix the parser from the raw sample in Activity.');
        continue;
      }
      await run.log(`${meta.label}: ${found.length} posts ($${cost.toFixed(4)})`);
      void report(`monid_${src}`, meta.label, 'ok', `Working: ${found.length} trending posts found.`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      const st = e instanceof MonidError ? e.status : 0;
      const status = st === 401 || st === 403 ? 'error' : 'warn';
      const fix = st === 402 ? 'Top up your Monid wallet at app.monid.ai.'
        : status === 'error' ? 'Check the MONID_API_KEY GitHub secret (app.monid.ai → Access → API keys).' : undefined;
      void report(`monid_${src}`, meta.label, status, cut(msg, 300), fix);
      await run.log(`${meta.label} failed: ${cut(msg, 200)}`, 'warn');
      // endpoint gone or inputs changed: log what the catalog offers instead (discovery is free)
      if (st === 400 || st === 404 || st === 422) {
        const alts = await monidDiscover(meta.discover).catch(() => []);
        if (alts.length) await run.log(`Monid alternatives for ${src}: ${alts.map((a) => `${a.provider}${a.endpoint} (${a.price})`).join('; ')}`, 'warn', alts);
      }
      if (st === 401 || st === 402 || st === 403) break; // the same key/wallet problem hits every source
    }
  }
  if (dailyDue) {
    const { data } = await db.from('channels').select('style').eq('id', channel.id).single();
    await db.from('channels').update({ style: { ...((data as any)?.style ?? {}), monid_daily_at: Date.now() } }).eq('id', channel.id);
  }
  if (spent) await run.log(`Monid spend this scout: $${spent.toFixed(4)}`);
  return all;
}
