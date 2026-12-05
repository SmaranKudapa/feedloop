import { readFileSync, statSync } from 'node:fs';
import { config } from '../config.js';
import { db, type PlatformAccount, type Post } from '../db.js';
import type { PublishResult, StatsResult } from './index.js';

const API = 'https://open.tiktokapis.com/v2';

/** Access tokens last 24h; refresh tokens a year. Refresh when < 1h left. */
async function token(acct: PlatformAccount): Promise<string> {
  const c = acct.credentials;
  if (c.access_token && c.expires_at && c.expires_at - Date.now() > 3600_000) return c.access_token;
  const res = await fetch(`${API}/oauth/token/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_key: config.tiktok.clientKey!, client_secret: config.tiktok.clientSecret!, grant_type: 'refresh_token', refresh_token: c.refresh_token }),
  });
  const j: any = await res.json();
  if (!j.access_token) throw new Error(`TikTok token refresh failed: ${JSON.stringify(j)}`);
  const credentials = { ...c, access_token: j.access_token, refresh_token: j.refresh_token ?? c.refresh_token, expires_at: Date.now() + j.expires_in * 1000 };
  await db.from('platform_accounts').update({ credentials }).eq('id', acct.id);
  acct.credentials = credentials;
  return j.access_token;
}

async function call(acct: PlatformAccount, path: string, body?: unknown, method = 'POST') {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${await token(acct)}`, 'Content-Type': 'application/json; charset=UTF-8' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j: any = await res.json();
  if (j.error && j.error.code !== 'ok') throw new Error(`TikTok ${path}: ${j.error.code} ${j.error.message}`);
  return j.data;
}

export async function publishTikTok(acct: PlatformAccount, post: Post, file: string): Promise<PublishResult> {
  const info = await call(acct, '/post/publish/creator_info/query/');
  const options: string[] = info.privacy_level_options ?? ['SELF_ONLY'];
  // Unaudited apps may only post SELF_ONLY; once audited, set account privacy to PUBLIC_TO_EVERYONE.
  const wanted = acct.privacy || 'PUBLIC_TO_EVERYONE';
  const privacy = options.includes(wanted) ? wanted : 'SELF_ONLY';

  const size = statSync(file).size;
  const chunk = size <= 64 * 1024 * 1024 ? size : 10 * 1024 * 1024;
  const total = Math.max(1, Math.floor(size / chunk));
  const caption = `${post.caption ?? post.title ?? ''} ${(post.hashtags ?? []).join(' ')}`.trim().slice(0, 2200);
  const init = await call(acct, '/post/publish/video/init/', {
    post_info: { title: caption, privacy_level: privacy, disable_duet: false, disable_comment: false, disable_stitch: false, video_cover_timestamp_ms: 1500 },
    source_info: { source: 'FILE_UPLOAD', video_size: size, chunk_size: chunk, total_chunk_count: total },
  });

  const bytes = readFileSync(file);
  for (let i = 0; i < total; i++) {
    const start = i * chunk;
    const end = i === total - 1 ? size - 1 : start + chunk - 1;
    const put = await fetch(init.upload_url, {
      method: 'PUT',
      headers: { 'Content-Type': 'video/mp4', 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1) },
      body: bytes.subarray(start, end + 1),
    });
    if (!put.ok) throw new Error(`TikTok upload chunk ${i} failed: ${put.status} ${await put.text()}`);
  }

  for (let tries = 0; tries < 60; tries++) {
    await new Promise((r) => setTimeout(r, 5000));
    const st = await call(acct, '/post/publish/status/fetch/', { publish_id: init.publish_id });
    if (st.status === 'PUBLISH_COMPLETE') {
      const id = st.publicaly_available_post_id?.[0] ? String(st.publicaly_available_post_id[0]) : init.publish_id;
      const url = st.publicaly_available_post_id?.[0] && acct.handle ? `https://www.tiktok.com/@${acct.handle}/video/${id}` : null;
      return { externalId: id, url, note: privacy === 'SELF_ONLY' ? 'Posted as private (app not audited yet)' : undefined };
    }
    if (st.status === 'FAILED') throw new Error(`TikTok publish failed: ${st.fail_reason}`);
  }
  throw new Error('TikTok publish timed out');
}

export async function statsTikTok(acct: PlatformAccount, videoIds: string[]): Promise<StatsResult> {
  const user = await call(acct, '/user/info/?fields=follower_count,likes_count,video_count', undefined, 'GET');
  const videos: StatsResult['videos'] = {};
  const numeric = videoIds.filter((id) => /^\d+$/.test(id));
  for (let i = 0; i < numeric.length; i += 20) {
    const d = await call(acct, '/video/query/?fields=id,view_count,like_count,comment_count,share_count', { filters: { video_ids: numeric.slice(i, i + 20) } });
    for (const v of d.videos ?? []) videos[v.id] = { views: v.view_count ?? 0, likes: v.like_count ?? 0, comments: v.comment_count ?? 0, shares: v.share_count ?? 0 };
  }
  const totalViews = Object.values(videos).reduce((m, v) => m + v.views, 0);
  return { followers: user.user?.follower_count ?? 0, totalViews, videos };
}
