import { createClient } from '@supabase/supabase-js';
import { config } from './config.js';

export const db = createClient(config.supabaseUrl, config.supabaseServiceKey, { auth: { persistSession: false } });

export type Agent = 'scout' | 'ideator' | 'renderer' | 'publisher' | 'analyst' | 'planner' | 'strategist' | 'inventor' | 'reviewer' | 'overseer';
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

  /** detail: anything worth seeing in full on the dashboard (ideas considered, specs, code, errors...) */
  async log(message: string, level: 'info' | 'warn' | 'error' = 'info', detail?: unknown) {
    console.log(`[${this.agent}] ${level === 'info' ? '' : level.toUpperCase() + ' '}${message}`);
    await db.from('agent_events').insert({ run_id: this.id, channel_id: this.channelId, agent: this.agent, level, message, detail: detail === undefined ? null : clip(detail) });
  }

  async ok(summary: string, detail?: unknown) {
    await this.log(summary, 'info', detail);
    await db.from('agent_runs').update({ status: 'succeeded', summary, finished_at: new Date().toISOString() }).eq('id', this.id);
  }

  async fail(err: unknown) {
    // Claude plan limit: the run that hit it leaves one quiet note; runs skipped because of an earlier
    // hit vanish (they did nothing). The real notice lives in System health → Claude plan.
    if ((err as any)?.name === 'PlanLimitError') {
      if (!(err as any).fresh) { await db.from('agent_runs').delete().eq('id', this.id); return; }
      const msg = (err as Error).message.replace(/ \(.*\)$/, '');
      await this.log(`Paused: ${msg}`, 'warn');
      await db.from('agent_runs').update({ status: 'failed', summary: `Paused: ${msg}`.slice(0, 500), finished_at: new Date().toISOString() }).eq('id', this.id);
      return;
    }
    const msg = err instanceof Error ? err.message : String(err);
    await this.log(msg, 'error', err instanceof Error && err.stack ? { stack: err.stack.split('\n').slice(0, 8).join('\n') } : undefined);
    await db.from('agent_runs').update({ status: 'failed', summary: msg.slice(0, 500), finished_at: new Date().toISOString() }).eq('id', this.id);
  }
}

export async function lastRunAt(agent: Agent, channelId: string): Promise<number> {
  const { data } = await db.from('agent_runs').select('started_at').eq('agent', agent).eq('channel_id', channelId)
    .order('started_at', { ascending: false }).limit(1).maybeSingle();
  return data ? new Date((data as any).started_at).getTime() : 0;
}

/**
 * Saves some of a channel's settings and leaves the rest as they are NOW. An agent's own copy of channel.style can be many minutes old:
 * saving that whole copy erased a profile picture the owner had just set (Dec 29 2026).
 */
export async function patchStyle(channelId: string, patch: Record<string, unknown>): Promise<void> {
  const { data, error } = await db.from('channels').select('style').eq('id', channelId).single();
  if (error || !data) throw new Error(`Couldn't read the channel's settings: ${error?.message ?? 'not found'}`);
  const { error: e2 } = await db.from('channels').update({ style: { ...((data as any).style ?? {}), ...patch } }).eq('id', channelId);
  if (e2) throw new Error(`Couldn't save the channel's settings: ${e2.message}`);
}

/** Keep event details reasonably small (long strings trimmed, ~60 KB max). */
function clip(v: unknown): unknown {
  const walk = (x: any, depth: number): any => {
    if (typeof x === 'string') return x.length > 20000 ? x.slice(0, 20000) + '…' : x;
    if (Array.isArray(x)) return depth > 6 ? '[…]' : x.slice(0, 60).map((y) => walk(y, depth + 1));
    if (x && typeof x === 'object') return depth > 6 ? '{…}' : Object.fromEntries(Object.entries(x).slice(0, 80).map(([k, y]) => [k, walk(y, depth + 1)]));
    return x;
  };
  const out = walk(v, 0);
  return JSON.stringify(out).length > 60000 ? { note: 'detail too large, trimmed', preview: JSON.stringify(out).slice(0, 60000) } : out;
}
