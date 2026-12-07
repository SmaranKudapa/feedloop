import type { Platform, PlatformAccount, Post } from '../db.js';
import { publishInstagram, statsInstagram } from './instagram.js';
import { publishTikTok, statsTikTok } from './tiktok.js';
import { checkYouTube, publishYouTube, statsYouTube } from './youtube.js';

export interface PublishResult { externalId: string; url: string | null; note?: string }
export interface StatsResult {
  followers: number;
  totalViews: number;
  videos: Record<string, VideoStats>;
  /** Set when quality stats (retention, shares, subs) couldn't be read, e.g. the sign-in lacks the analytics permission. */
  qualityError?: string;
}
export interface VideoStats {
  views: number; likes: number; comments: number; shares: number;
  // quality signals, where the platform gives them (YouTube Analytics)
  engaged_views?: number; avg_view_pct?: number; avg_view_sec?: number; subs_gained?: number;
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

/** True if the saved sign-in still works; throws if the platform rejects it; false if there's no cheap check. */
export async function checkToken(acct: PlatformAccount): Promise<boolean> {
  return acct.platform === 'youtube' ? checkYouTube(acct) : false;
}
