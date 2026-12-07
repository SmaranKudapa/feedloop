import 'server-only';
import type { Platform } from './types';

const appUrl = () => (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
export const redirectUri = (p: Platform) => `${appUrl()}/api/oauth/${p}/callback`;

export function configured(p: Platform): boolean {
  if (p === 'youtube') return !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  if (p === 'tiktok') return !!(process.env.TIKTOK_CLIENT_KEY && process.env.TIKTOK_CLIENT_SECRET);
  return !!(process.env.INSTAGRAM_APP_ID && process.env.INSTAGRAM_APP_SECRET);
}

export function authorizeUrl(p: Platform, state: string): string {
  if (p === 'youtube') {
    return 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: redirectUri(p), response_type: 'code',
      scope: 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly',
      access_type: 'offline', prompt: 'consent', state,
    });
  }
  if (p === 'tiktok') {
    return 'https://www.tiktok.com/v2/auth/authorize/?' + new URLSearchParams({
      client_key: process.env.TIKTOK_CLIENT_KEY!, redirect_uri: redirectUri(p), response_type: 'code',
      scope: 'user.info.basic,user.info.profile,user.info.stats,video.publish,video.upload,video.list', state,
    });
  }
  return 'https://www.instagram.com/oauth/authorize?' + new URLSearchParams({
    client_id: process.env.INSTAGRAM_APP_ID!, redirect_uri: redirectUri(p), response_type: 'code',
    scope: 'instagram_business_basic,instagram_business_content_publish,instagram_business_manage_insights', state,
  });
}

export interface Connected { handle: string | null; external_id: string | null; credentials: Record<string, unknown>; privacy: string | null }

async function json(r: Response) {
  const j = await r.json().catch(() => ({}));
  // TikTok sends error: { code: 'ok' } on success, so only a real error code counts
  const failed = typeof j.error === 'string' ? !!j.error : !!j.error && j.error.code !== 'ok';
  if (!r.ok || failed) throw new Error(typeof j.error === 'string' ? `${j.error}: ${j.error_description ?? ''}` : (j.error?.message || j.error?.code) ?? `HTTP ${r.status}`);
  return j;
}

/** Exchange the OAuth code for long-lived credentials the worker can refresh on its own. */
export async function exchange(p: Platform, code: string): Promise<Connected> {
  if (p === 'youtube') {
    const t = await json(await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, redirect_uri: redirectUri(p), grant_type: 'authorization_code' }),
    }));
    if (!t.refresh_token) throw new Error('Google returned no refresh token. Remove the app at myaccount.google.com/permissions and connect again.');
    const ch = await json(await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', { headers: { Authorization: `Bearer ${t.access_token}` } }));
    const item = ch.items?.[0];
    return { handle: item?.snippet?.customUrl ?? item?.snippet?.title ?? null, external_id: item?.id ?? null, credentials: { refresh_token: t.refresh_token }, privacy: 'public' };
  }
  if (p === 'tiktok') {
    const t = await json(await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_key: process.env.TIKTOK_CLIENT_KEY!, client_secret: process.env.TIKTOK_CLIENT_SECRET!, code, grant_type: 'authorization_code', redirect_uri: redirectUri(p) }),
    }));
    const u = await json(await fetch('https://open.tiktokapis.com/v2/user/info/?fields=open_id,username,display_name', { headers: { Authorization: `Bearer ${t.access_token}` } }));
    return {
      handle: u.data?.user?.username ?? u.data?.user?.display_name ?? null, external_id: t.open_id,
      credentials: { access_token: t.access_token, refresh_token: t.refresh_token, expires_at: Date.now() + t.expires_in * 1000 },
      privacy: 'SELF_ONLY', // TikTok forces private posts until your app passes its audit
    };
  }
  const short = await json(await fetch('https://api.instagram.com/oauth/access_token', {
    method: 'POST',
    body: new URLSearchParams({ client_id: process.env.INSTAGRAM_APP_ID!, client_secret: process.env.INSTAGRAM_APP_SECRET!, grant_type: 'authorization_code', redirect_uri: redirectUri(p), code }),
  }));
  const shortToken = short.access_token ?? short.data?.[0]?.access_token;
  const long = await json(await fetch(`https://graph.instagram.com/access_token?${new URLSearchParams({ grant_type: 'ig_exchange_token', client_secret: process.env.INSTAGRAM_APP_SECRET!, access_token: shortToken })}`));
  const me = await json(await fetch(`https://graph.instagram.com/me?fields=user_id,username&access_token=${encodeURIComponent(long.access_token)}`));
  return { handle: me.username ?? null, external_id: String(me.user_id ?? me.id), credentials: { access_token: long.access_token, expires_at: Date.now() + long.expires_in * 1000 }, privacy: null };
}
