import { searchTags } from '../ithihasa/plan.js';
import { createReadStream } from 'node:fs';
import { google } from 'googleapis';
import { config } from '../config.js';
import type { PlatformAccount, Post } from '../db.js';
import type { PublishResult, StatsResult } from './index.js';

function auth(acct: PlatformAccount) {
  const a = new google.auth.OAuth2(config.google.clientId, config.google.clientSecret);
  a.setCredentials({ refresh_token: acct.credentials.refresh_token });
  return a;
}
const client = (acct: PlatformAccount) => google.youtube({ version: 'v3', auth: auth(acct) });

/** Throws if Google refuses the saved sign-in (expired or revoked). Costs no API quota. */
export async function checkYouTube(acct: PlatformAccount): Promise<boolean> {
  if (!config.google.clientId || !config.google.clientSecret) return false; // missing keys are reported separately
  const auth = new google.auth.OAuth2(config.google.clientId, config.google.clientSecret);
  auth.setCredentials({ refresh_token: acct.credentials.refresh_token });
  await auth.getAccessToken();
  return true;
}

export async function publishYouTube(acct: PlatformAccount, post: Post, file: string): Promise<PublishResult> {
  const yt = client(acct);
  // names of characters and events first (Ithihasa); YouTube takes 500 characters of tags in all
  let room = 460; const tags = [...searchTags((post.spec?.custom as any)?.ithihasa?.plan?.search), ...(post.hashtags ?? []).map((h) => h.replace(/^#/, ''))].filter((t, i, a) => a.findIndex((x) => x.toLowerCase() === t.toLowerCase()) === i && (room -= t.length + 3) > 0);
  const episode = !!(post.spec?.custom as any)?.ithihasa?.master, at = (post as { publish_at?: string }).publish_at; // a weekly episode is a normal wide video; at = goes public then
  const title = episode ? `${post.title ?? 'Episode'}`.slice(0, 100) : `${post.title ?? post.hook ?? 'Simulation'}`.slice(0, 90) + ' #Shorts';
  const description = `${post.caption ?? ''}\n\n${(post.hashtags ?? []).join(' ')}`.trim();
  // paid clips: YouTube's own "includes paid promotion" label. It goes in with the upload itself, because changing a video
  // afterwards (videos.update) needs a wider permission than the channels' sign-ins have (Dec 29 2026).
  const paid = !!(post.spec?.custom as any)?.clip?.pay;
  const insert = (label: boolean) => yt.videos.insert({
    part: ['snippet', 'status', ...(label ? ['paidProductPlacementDetails'] : [])],
    requestBody: {
      snippet: { title, description, tags, categoryId: '24' },
      // Note: API projects that haven't passed Google's audit can only upload as private.
      status: at ? { privacyStatus: 'private', publishAt: at, selfDeclaredMadeForKids: false } : { privacyStatus: (acct.privacy as any) || 'public', selfDeclaredMadeForKids: false },
      ...(label ? { paidProductPlacementDetails: { hasPaidProductPlacement: true } } : {}),
    },
    media: { body: createReadStream(file) },
  });
  let refused = false;
  const res = await insert(paid).catch((e) => {
    // a 400 means YouTube turned the request down and made no video, so trying once without the label can't post it twice
    if (!paid || Number(e?.status ?? e?.code) !== 400) throw e;
    console.error('upload with the paid label refused, trying without it', e instanceof Error ? e.message : e);
    refused = true;
    return insert(false);
  });
  const id = res.data.id!;
  // a series part gets its designed thumbnail ("Day N" + the series name), so people can find the next part; an Ithihasa film has one drawn for it
  if ((post.spec?.custom?.series || post.spec?.custom?.ithihasa || episode) && post.thumbnail_url) await setThumbnail(yt, id, post.thumbnail_url).catch((e) => console.error('thumbnail not set', id, e instanceof Error ? e.message : e));
  // an accepted upload has the label, even though YouTube's answer leaves it out (seen on the public pages, Dec 29 2026)
  const note = refused ? 'YouTube\'s paid promotion label could not be set: turn it on in YouTube Studio' : undefined;
  return { externalId: id, url: episode ? `https://www.youtube.com/watch?v=${id}` : `https://youtube.com/shorts/${id}`, note };
}

/** Custom thumbnail for a Short: YouTube applies it only after processing has finished, so wait for that first
 *  (up to ~3 minutes). Needs a phone-verified channel; if YouTube refuses, the video keeps its own frame. */
async function setThumbnail(yt: ReturnType<typeof client>, id: string, url: string) {
  for (let i = 0; i < 18; i++) {
    const v = await yt.videos.list({ part: ['processingDetails'], id: [id] });
    const st = v.data.items?.[0]?.processingDetails?.processingStatus;
    if (st === 'succeeded' || st === 'failed' || st === 'terminated') break;
    await new Promise((r) => setTimeout(r, 10_000));
  }
  const r = await fetch(url);
  if (!r.ok) throw new Error(`couldn't fetch the thumbnail (${r.status})`);
  const { Readable } = await import('node:stream');
  await yt.thumbnails.set({ videoId: id, media: { mimeType: /\.jpe?g(\?|$)/.test(url) ? 'image/jpeg' : 'image/png', body: Readable.from(Buffer.from(await r.arrayBuffer())) } });
}

export async function statsYouTube(acct: PlatformAccount, videoIds: string[]): Promise<StatsResult> {
  const yt = client(acct);
  const ch = await yt.channels.list({ part: ['statistics'], mine: true });
  const s = ch.data.items?.[0]?.statistics;
  const videos: StatsResult['videos'] = {};
  for (let i = 0; i < videoIds.length; i += 50) {
    const r = await yt.videos.list({ part: ['statistics'], id: videoIds.slice(i, i + 50) });
    for (const v of r.data.items ?? []) {
      videos[v.id!] = { views: +(v.statistics?.viewCount ?? 0), likes: +(v.statistics?.likeCount ?? 0), comments: +(v.statistics?.commentCount ?? 0), shares: 0 };
    }
  }
  let qualityError: string | undefined;
  try { await addAnalytics(acct, videos); } catch (e) { qualityError = e instanceof Error ? e.message : String(e); }
  return { followers: +(s?.subscriberCount ?? 0), totalViews: +(s?.viewCount ?? 0), videos, qualityError };
}

/**
 * Retention, shares and subscribers gained come from the YouTube Analytics API (needs the
 * yt-analytics.readonly permission, added 2026-12; older sign-ins must reconnect once).
 * Its numbers lag a day or two behind the public counters, so brand-new videos may be missing.
 */
async function addAnalytics(acct: PlatformAccount, videos: StatsResult['videos']) {
  const ids = Object.keys(videos);
  if (!ids.length) return;
  const ya = google.youtubeAnalytics({ version: 'v2', auth: auth(acct) });
  const endDate = new Date().toISOString().slice(0, 10);
  const startDate = new Date(Date.now() - 400 * 86400_000).toISOString().slice(0, 10);
  for (let i = 0; i < ids.length; i += 200) {
    const batch = ids.slice(i, i + 200);
    const r = await ya.reports.query({
      ids: 'channel==MINE', startDate, endDate, dimensions: 'video', filters: `video==${batch.join(',')}`,
      metrics: 'engagedViews,averageViewPercentage,averageViewDuration,shares,subscribersGained', maxResults: 200, sort: '-engagedViews',
    });
    const cols = (r.data.columnHeaders ?? []).map((c) => c.name!);
    for (const row of r.data.rows ?? []) {
      const get = (k: string) => Number(row[cols.indexOf(k)] ?? 0);
      const v = videos[String(row[cols.indexOf('video')])];
      if (!v) continue;
      v.engaged_views = get('engagedViews');
      v.avg_view_pct = get('averageViewPercentage');
      v.avg_view_sec = get('averageViewDuration');
      v.shares = Math.max(v.shares, get('shares'));
      v.subs_gained = get('subscribersGained');
    }
  }
}
