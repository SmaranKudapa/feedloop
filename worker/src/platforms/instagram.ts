import { config } from '../config.js';
import { db, type PlatformAccount, type Post } from '../db.js';
import type { PublishResult, StatsResult } from './index.js';

// Two ways in: Instagram Login (graph.instagram.com) or, for newer Meta apps, Unified login via
// Facebook Login for Business (graph.facebook.com, never-expiring system-user token). Same endpoints.
const viaFacebook = (acct: PlatformAccount) => acct.credentials?.via === 'facebook';
const base = (acct: PlatformAccount) => `https://graph.${viaFacebook(acct) ? 'facebook' : 'instagram'}.com/${config.instagram.graphVersion}`;

/** Long-lived tokens last 60 days; refresh when fewer than 10 days remain. */
async function token(acct: PlatformAccount): Promise<string> {
  const c = acct.credentials;
  if (viaFacebook(acct)) return c.access_token; // system-user token: doesn't expire
  if (c.expires_at && c.expires_at - Date.now() > 10 * 86400_000) return c.access_token;
  const r = await fetch(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(c.access_token)}`);
  const j: any = await r.json();
  if (!j.access_token) return c.access_token; // too young to refresh, or failed: keep using the current one
  const credentials = { ...c, access_token: j.access_token, expires_at: Date.now() + j.expires_in * 1000 };
  await db.from('platform_accounts').update({ credentials }).eq('id', acct.id);
  acct.credentials = credentials;
  return j.access_token;
}

async function ig(acct: PlatformAccount, path: string, params: Record<string, string> = {}, method: 'GET' | 'POST' = 'GET') {
  const qs = new URLSearchParams({ ...params, access_token: await token(acct) });
  const res = await fetch(`${base(acct)}${path}${method === 'GET' ? `?${qs}` : ''}`, method === 'POST' ? { method, body: qs } : undefined);
  const j: any = await res.json();
  if (j.error) throw new Error(`Instagram ${path}: ${j.error.message}`);
  return j;
}

/** Instagram pulls the video from a public URL, so post.video_url must be publicly fetchable. */
export async function publishInstagram(acct: PlatformAccount, post: Post): Promise<PublishResult> {
  if (!post.video_url) throw new Error('No public video URL');
  const igId = acct.external_id!;
  const caption = `${post.caption ?? post.title ?? ''}\n\n${(post.hashtags ?? []).join(' ')}`.trim().slice(0, 2200);
  const container = await ig(acct, `/${igId}/media`, { media_type: 'REELS', video_url: post.video_url, caption, share_to_feed: 'true' }, 'POST');
  for (let tries = 0; tries < 72; tries++) {
    await new Promise((r) => setTimeout(r, 5000));
    const st = await ig(acct, `/${container.id}`, { fields: 'status_code,status' });
    if (st.status_code === 'FINISHED') break;
    if (st.status_code === 'ERROR' || st.status_code === 'EXPIRED') throw new Error(`Instagram processing ${st.status_code}: ${st.status ?? ''}`);
    if (tries === 71) throw new Error('Instagram processing timed out');
  }
  const pub = await ig(acct, `/${igId}/media_publish`, { creation_id: container.id }, 'POST');
  const media = await ig(acct, `/${pub.id}`, { fields: 'permalink' });
  return { externalId: pub.id, url: media.permalink ?? null };
}

export async function statsInstagram(acct: PlatformAccount, mediaIds: string[]): Promise<StatsResult> {
  const me = await ig(acct, viaFacebook(acct) ? `/${acct.external_id}` : '/me', { fields: 'followers_count,media_count' });
  const videos: StatsResult['videos'] = {};
  for (const id of mediaIds) {
    try {
      const ins = await ig(acct, `/${id}/insights`, { metric: 'views,likes,comments,shares' });
      const get = (n: string) => ins.data?.find((m: any) => m.name === n)?.values?.[0]?.value ?? 0;
      videos[id] = { views: get('views'), likes: get('likes'), comments: get('comments'), shares: get('shares') };
    } catch {
      const m = await ig(acct, `/${id}`, { fields: 'like_count,comments_count' });
      videos[id] = { views: 0, likes: m.like_count ?? 0, comments: m.comments_count ?? 0, shares: 0 };
    }
  }
  const totalViews = Object.values(videos).reduce((m, v) => m + v.views, 0);
  return { followers: me.followers_count ?? 0, totalViews, videos };
}
