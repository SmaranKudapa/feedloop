import type { Platform, PlatformAccount, Post } from '../db.js';
import { publishInstagram, statsInstagram } from './instagram.js';
import { publishTikTok, statsTikTok } from './tiktok.js';
import { publishYouTube, statsYouTube } from './youtube.js';

export interface PublishResult { externalId: string; url: string | null; note?: string }
export interface StatsResult {
  followers: number;
  totalViews: number;
  videos: Record<string, { views: number; likes: number; comments: number; shares: number }>;
}

/** Add a new platform by implementing these two functions and listing it here. */
export const platforms: Record<Platform, {
  publish: (acct: PlatformAccount, post: Post, file: string) => Promise<PublishResult>;
  stats: (acct: PlatformAccount, ids: string[]) => Promise<StatsResult>;
}> = {
  youtube: { publish: publishYouTube, stats: statsYouTube },
  tiktok: { publish: publishTikTok, stats: statsTikTok },
  instagram: { publish: (a, p) => publishInstagram(a, p), stats: statsInstagram },
};
