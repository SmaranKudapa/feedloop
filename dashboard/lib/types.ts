export type Platform = 'youtube' | 'tiktok' | 'instagram';
export const PLATFORMS: Platform[] = ['youtube', 'tiktok', 'instagram'];
export const PLATFORM_LABEL: Record<Platform, string> = { youtube: 'YouTube Shorts', tiktok: 'TikTok', instagram: 'Instagram Reels' };

export type PostStatus = 'queued' | 'ideating' | 'rendering' | 'awaiting_approval' | 'scheduled' | 'publishing' | 'published' | 'failed' | 'rejected';
export type AgentName = 'scout' | 'ideator' | 'renderer' | 'publisher' | 'analyst' | 'planner';

export interface Channel {
  id: string; name: string; niche: string; twist: string | null; style: Record<string, unknown>;
  autopilot: boolean; require_approval: boolean; posts_per_day: number; post_times: string[];
  timezone: string; status: 'active' | 'paused'; created_at: string;
}
export interface PlatformAccount {
  id: string; channel_id: string; platform: Platform; handle: string | null; enabled: boolean; privacy: string | null; created_at: string;
}
export interface Ref {
  id: string; channel_id: string; source: 'agent' | 'user' | 'vault'; platform: string | null; url: string | null; title: string | null;
  notes: string | null; views: number | null; velocity: number | null; score: number | null; pinned: boolean; active: boolean; created_at: string;
}
export interface Publication {
  id: string; post_id: string; platform: Platform; url: string | null; status: 'pending' | 'published' | 'failed'; error: string | null;
  views: number; likes: number; comments: number; shares: number; published_at: string | null;
}
export interface Post {
  id: string; channel_id: string; origin: 'agent' | 'user'; prompt: string | null; post_now: boolean; priority: number;
  status: PostStatus; title: string | null; hook: string | null; caption: string | null; hashtags: string[] | null;
  idea: { concept?: string; why_viral?: string } | null; spec: { template?: string } | null; predicted_score: number | null;
  video_url: string | null; thumbnail_url: string | null; scheduled_for: string | null; published_at: string | null;
  error: string | null; created_at: string; publications?: Publication[];
}
export interface AgentRun {
  id: string; channel_id: string | null; post_id: string | null; agent: AgentName; status: 'running' | 'succeeded' | 'failed';
  summary: string | null; started_at: string; finished_at: string | null;
}
export interface AgentEvent { id: number; channel_id: string | null; agent: AgentName | null; level: 'info' | 'warn' | 'error'; message: string; created_at: string }
export interface Metric { channel_id: string; platform: Platform; followers: number | null; total_views: number | null; captured_at: string }

export interface ChannelSummary extends Channel {
  followers: number; followers7dAgo: number; views7d: number; pipeline: number; published: number; accounts: Platform[];
}
