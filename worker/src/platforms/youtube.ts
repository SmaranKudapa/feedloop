import { createReadStream } from 'node:fs';
import { google } from 'googleapis';
import { config } from '../config.js';
import type { PlatformAccount, Post } from '../db.js';
import type { PublishResult, StatsResult } from './index.js';

function client(acct: PlatformAccount) {
  const auth = new google.auth.OAuth2(config.google.clientId, config.google.clientSecret);
  auth.setCredentials({ refresh_token: acct.credentials.refresh_token });
  return google.youtube({ version: 'v3', auth });
}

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
  const tags = (post.hashtags ?? []).map((h) => h.replace(/^#/, ''));
  const title = `${post.title ?? post.hook ?? 'Simulation'}`.slice(0, 90) + ' #Shorts';
  const description = `${post.caption ?? ''}\n\n${(post.hashtags ?? []).join(' ')}`.trim();
  const res = await yt.videos.insert({
    part: ['snippet', 'status'],
    requestBody: {
      snippet: { title, description, tags, categoryId: '24' },
      // Note: API projects that haven't passed Google's audit can only upload as private.
      status: { privacyStatus: (acct.privacy as any) || 'public', selfDeclaredMadeForKids: false },
    },
    media: { body: createReadStream(file) },
  });
  const id = res.data.id!;
  return { externalId: id, url: `https://youtube.com/shorts/${id}` };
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
  return { followers: +(s?.subscriberCount ?? 0), totalViews: +(s?.viewCount ?? 0), videos };
}
