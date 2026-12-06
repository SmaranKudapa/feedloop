import { createClient } from '@supabase/supabase-js';
import { config } from './config.js';

export const db = createClient(config.supabaseUrl, config.supabaseServiceKey, { auth: { persistSession: false } });

export type Agent = 'scout' | 'ideator' | 'renderer' | 'publisher' | 'analyst' | 'planner' | 'strategist' | 'inventor';
export type Platform = 'youtube' | 'tiktok' | 'instagram';

export interface Channel {
  id: string; name: string; niche: string; twist: string | null; style: Record<string, unknown>;
  autopilot: boolean; require_approval: boolean; posts_per_day: number; post_times: string[];
  timezone: string; status: 'active' | 'paused';
}
export interface PlatformAccount {
  id: string; channel_id: string; platform: Platform; handle: string | null; external_id: string | null;
  credentials: Record<string, any>; enabled: boolean; privacy: string | null;
}
export interface Post {
  id: string; channel_id: string; origin: 'agent' | 'user'; prompt: string | null; post_now: boolean;
  priority: number; status: string; title: string | null; hook: string | null; caption: string | null;
  hashtags: string[] | null; idea: any; spec: any; predicted_score: number | null; video_url: string | null;
  thumbnail_url: string | null; scheduled_for: string | null;
}

export function must<T>(res: { data: T | null; error: any }): T {
  if (res.error) throw new Error(res.error.message ?? String(res.error));
  return res.data as T;
}

/** A unit of agent work that shows up live on the dashboard. */
export class Run {
  private constructor(public id: string, public channelId: string | null, public agent: Agent) {}

  static async start(agent: Agent, channelId: string | null, postId: string | null = null, summary = '') {
    const row = must(await db.from('agent_runs').insert({ agent, channel_id: channelId, post_id: postId, summary }).select('id').single());
    const run = new Run((row as any).id, channelId, agent);
    if (summary) await run.log(summary);
    return run;
  }

  async log(message: string, level: 'info' | 'warn' | 'error' = 'info') {
    console.log(`[${this.agent}] ${level === 'info' ? '' : level.toUpperCase() + ' '}${message}`);
    await db.from('agent_events').insert({ run_id: this.id, channel_id: this.channelId, agent: this.agent, level, message });
  }

  async ok(summary: string) {
    await this.log(summary);
    await db.from('agent_runs').update({ status: 'succeeded', summary, finished_at: new Date().toISOString() }).eq('id', this.id);
  }

  async fail(err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    await this.log(msg, 'error');
    await db.from('agent_runs').update({ status: 'failed', summary: msg.slice(0, 500), finished_at: new Date().toISOString() }).eq('id', this.id);
  }
}

export async function lastRunAt(agent: Agent, channelId: string): Promise<number> {
  const { data } = await db.from('agent_runs').select('started_at').eq('agent', agent).eq('channel_id', channelId)
    .order('started_at', { ascending: false }).limit(1).maybeSingle();
  return data ? new Date((data as any).started_at).getTime() : 0;
}
