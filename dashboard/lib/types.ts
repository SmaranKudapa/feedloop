export type Platform = 'youtube' | 'tiktok' | 'instagram';
export const PLATFORMS: Platform[] = ['youtube', 'tiktok', 'instagram'];
export const PLATFORM_LABEL: Record<Platform, string> = { youtube: 'YouTube Shorts', tiktok: 'TikTok', instagram: 'Instagram Reels' };

export type PostStatus = 'queued' | 'ideating' | 'rendering' | 'awaiting_approval' | 'scheduled' | 'publishing' | 'published' | 'failed' | 'rejected';
export type AgentName = 'scout' | 'ideator' | 'renderer' | 'publisher' | 'analyst' | 'planner' | 'strategist' | 'inventor' | 'reviewer' | 'overseer';

export interface Channel {
  id: string; name: string; niche: string; twist: string | null; style: Record<string, unknown>;
  autopilot: boolean; require_approval: boolean; posts_per_day: number; post_times: string[];
  timezone: string; status: 'active' | 'paused'; created_at: string;
}
export interface PlatformAccount {
  id: string; channel_id: string; platform: Platform; handle: string | null; external_id?: string | null; enabled: boolean; privacy: string | null; created_at: string;
}
export interface Ref {
  id: string; channel_id: string; source: 'agent' | 'user' | 'vault'; platform: string | null; url: string | null; title: string | null;
  notes: string | null; views: number | null; velocity: number | null; score: number | null; pinned: boolean; active: boolean; created_at: string;
}
export interface Publication {
  id: string; post_id: string; platform: Platform; url: string | null; status: 'pending' | 'published' | 'failed'; error: string | null;
  views: number; likes: number; comments: number; shares: number; published_at: string | null;
  engaged_views?: number | null; avg_view_pct?: number | null; avg_view_sec?: number | null; subs_gained?: number | null;
  /** when views/likes were last fetched */
  stats_at?: string | null;
}
/**
 * The strategist's verdict on a published video (worker/src/scoring.ts), from what viewers did, not views. quality: 0 = typical for
 * the channel. verdict: only 'judged' ones are scored. beats: % of the channel's judged videos it did better than.
 */
export interface Perf { verdict?: 'judged' | 'not_shown' | 'too_new' | 'no_data'; beats?: number | null; score: number; reach: number; quality: number; potential: boolean; signals: Record<string, { value: number; vs: number }>; at?: string }
export interface Post {
  id: string; channel_id: string; origin: 'agent' | 'user'; prompt: string | null; post_now: boolean; priority: number;
  status: PostStatus; title: string | null; hook: string | null; caption: string | null; hashtags: string[] | null;
  idea: { concept?: string; why_viral?: string } | null; spec: { template?: string } | null; predicted_score: number | null;
  video_url: string | null; thumbnail_url: string | null; scheduled_for: string | null; published_at: string | null;
  error: string | null; created_at: string; publications?: Publication[];
  perf?: Perf | null;
  reviewed_at?: string | null; review?: { score: number; summary: string; minor?: string[]; attempts?: number } | null; iterations?: Iteration[];
  series_id?: string | null; episode?: number | null; series?: { title: string; total_episodes: number | null } | null;
}
export interface AgentRun {
  id: string; channel_id: string | null; post_id: string | null; agent: AgentName; status: 'running' | 'succeeded' | 'failed';
  summary: string | null; started_at: string; finished_at: string | null;
}
export interface AgentEvent { id: number; run_id?: string | null; channel_id: string | null; agent: AgentName | null; level: 'info' | 'warn' | 'error'; message: string; detail?: unknown; created_at: string }
export interface RunWithEvents extends AgentRun { events: AgentEvent[] }
export type OverseerKey = 'channel' | 'engine' | 'workflow' | 'merge'; // merge has no cases of its own: it handles the others' fixes
/** One problem an overseer found and what it is doing about it (worker/src/overseers/store.ts). */
export interface OverseerCase {
  id: string; overseer: OverseerKey; channel_id: string | null; key: string; status: 'open' | 'working' | 'needs_you' | 'yours' | 'resolved'; title: string;
  signal: { text?: string }; analysis: { headline: string; happening: string; causes: { cause: string; evidence: string; confidence: string }[]; plan: string[]; owner_todo: string[] } | null;
  actions: { at: string; type: string; text: string; why: string; undo?: unknown; undone?: string }[];
  fix: { state: 'requested' | 'running' | 'proposed' | 'merged' | 'undoing' | 'closed' | 'failed'; title: string; url?: string; merged_at?: string; self?: boolean; watched?: boolean } | null;
  act_at: string | null; check_at: string | null; outcome: string | null; opened_at: string; resolved_at: string | null;
}
export interface OverseerState { switches?: Partial<Record<OverseerKey, { on?: boolean; act?: boolean }>>; checked?: Partial<Record<OverseerKey, string>> }
export interface SystemCheck { key: string; area: string; status: 'ok' | 'warn' | 'error'; message: string; fix: string | null; channel_id: string | null; updated_at: string }
export interface Metric { channel_id: string; platform: Platform; followers: number | null; total_views: number | null; captured_at: string }

export interface ChannelSummary extends Channel {
  followers: number; followers7dAgo: number; views7d: number; pipeline: number; published: number; accounts: Platform[];
  /** when the channel's stats (followers or any video's views) were last fetched from the platforms */
  statsAt: string | null;
}

export type CostKind = 'llm' | 'render' | 'tts' | 'storage' | 'api' | 'hosting';
export interface Cost { channel_id: string | null; post_id: string | null; kind: CostKind; provider: string | null; units: number; unit_label: string | null; usd: number; created_at: string; meta?: CostMeta }
export interface CostMeta { agent?: string; input?: number; output?: number; fresh?: number; cache_read?: number; cache_write?: number; equiv?: number; models?: string[] }

export interface Brand {
  name: string; handle?: string; catchphrase: string; primary: string; secondary: string; intro: boolean;
  mascot: { enabled: boolean; name: string; color: string };
  /** the channel's profile picture (a URL or a /public path); shown instead of the mascot on the dashboard */
  avatar?: string;
}
export interface Strategy {
  weights: Record<string, number>; updated_at: string; sample: number; confidence: 'low' | 'medium' | 'high';
  playbook: { insights: string[]; do: string[]; dont: string[]; next_ideas: string[] };
  top: { id: string; title: string; views: number; format: string; quality?: number }[];
  potential?: { id: string; title: string; views: number; format: string; quality: number; why: string }[];
  lifts: { feature: string; value: string; n: number; lift: number; avgViews: number }[];
  /** One Million Studios: simple, advanced, no scripting, and each one's share (worker/src/studio/kinds.ts) */
  kinds?: { kind: string; share: number; trial: boolean; judged: number; posted: number; lift: number | null; avg_views: number }[];
}
export interface FormatInfo { id: string; family: string; label: string; pitch: string; tags: string[] }

export function brandOf(c: Pick<Channel, 'name' | 'style'>): Brand {
  const b = ((c.style as { brand?: Partial<Brand> })?.brand ?? {}) as Partial<Brand>;
  return {
    name: b.name || c.name, handle: b.handle || undefined, catchphrase: b.catchphrase ?? '',
    primary: b.primary || '#ffc93c', secondary: b.secondary || '#ff6b6b', intro: b.intro ?? false,
    mascot: { enabled: b.mascot?.enabled ?? false, name: b.mascot?.name || '', color: b.mascot?.color || b.primary || '#ffc93c' },
    avatar: b.avatar || undefined,
  };
}

/** The owner's instructions for a channel (worker/src/instructions.ts): house rules every agent follows first,
 *  plus an optional note per agent. The one place channel taste lives; mirrored to the vault. */
export const AGENT_KEYS = ['ideator', 'reviewer', 'strategist', 'scout', 'formatLab', 'overseer'] as const;
export type AgentKey = (typeof AGENT_KEYS)[number];
export const AGENT_LABEL: Record<AgentKey, string> = { ideator: 'Ideator (plans videos)', reviewer: 'Reviewer (checks videos)', strategist: 'Strategist (reads results)', scout: 'Scout (finds trends)', formatLab: 'Format Lab (invents formats)', overseer: 'Overseer (steps in on problems)' };
export interface ChannelInstructions { house: string[]; agents: Partial<Record<AgentKey, string>>; updated_at?: string; mirrored?: string }
/** The house rules as a list. A value saved as text (a JSON list, or one rule per line) counts too: the owner's rules must never be dropped because of how they were stored. */
function houseRules(raw: unknown): string[] {
  let v = raw;
  if (typeof v === 'string') { try { v = JSON.parse(v); } catch { v = String(v).split('\n'); } }
  return (Array.isArray(v) ? v : []).map((r) => String(r).trim()).filter(Boolean);
}
export function instructionsOf(c: Pick<Channel, 'style'>): ChannelInstructions {
  const raw = ((c.style as { instructions?: Partial<ChannelInstructions> })?.instructions ?? {}) as Partial<ChannelInstructions>;
  const agents: ChannelInstructions['agents'] = {};
  for (const k of AGENT_KEYS) { const v = String(raw.agents?.[k] ?? '').trim(); if (v) agents[k] = v; }
  return { house: houseRules(raw.house), agents, updated_at: raw.updated_at, mirrored: raw.mirrored };
}
export const strategyOf = (c: Pick<Channel, 'style'>) => ((c.style as { strategy?: Strategy })?.strategy ?? null);
export const formatsOf = (c: Pick<Channel, 'style'>) => ((c.style as { formats?: string[] })?.formats ?? null);
/** One-format channel: the format every video uses (null = normal mixed-format channel). See worker/src/agents/themes.ts. */
/** Which family of built-in formats a channel uses (worker/src/formats/lifecycle.ts channelFamily). */
export const FORMAT_FAMILIES = [
  { id: 'physics-sim', label: 'Physics sims', hint: 'Races, stat fights, songs, puzzles (Fun Sims)' },
  { id: 'crush-sim', label: 'Crushers', hint: 'Crushing machines, gauntlets and smash-through sims (Crush Labs)' },
  { id: 'math-duel', label: 'Math fights', hint: 'Math balls battle with abilities from what they do in math (Math War)' },
  { id: 'clips', label: 'Gameplay clips', hint: 'Moments cut from recordings you may use' },
  { id: 'studio', label: 'Roblox Studio skits', hint: 'Roblox scripting as cartoons recorded inside Roblox Studio, with Diggy and Nooby (One Million Studios)' },
  { id: 'toon', label: 'Comic TV', hint: 'Flips through made-up TV channels: comedy in a comic-book 3D look with character voices (Interdimensional Comics)' },
  { id: 'katha', label: 'Katha films', hint: 'Old Indian tales as wordless one-minute films with drums (the style of Hanuman\'s Leap)' },
  { id: 'news', label: 'News skits', hint: 'True stories that sound impossible, told as 3D skits (Moo News)' },
  { id: 'ithihasa', label: 'Narrated epics', hint: 'Films from the Ramayana, Mahabharata and Hanuman Chalisa (Ithihasa)' },
] as const;

/** Why a recording may be used. Keep in step with worker/src/clips/footage.ts and migration 0014. */
export const PERMISSIONS = [
  { id: 'campaign', label: 'Clipping campaign', proof: 'Link to the campaign' },
  { id: 'written', label: 'The creator said yes', proof: 'Link to where they said yes' },
  { id: 'cc-by', label: 'Creative Commons (CC BY)', proof: 'Link to the original video' },
  { id: 'own', label: 'It’s mine', proof: '' },
] as const;
export type Permission = (typeof PERMISSIONS)[number]['id'];
export interface Footage {
  id: string; channel_id: string; url: string; title: string; creator: string | null; permission: Permission;
  status: 'new' | 'ready' | 'used_up' | 'error' | 'removed'; error: string | null; moments: unknown[] | null; created_at: string;
  pay_site: PaySite | null; pay_campaign: string | null; paid: boolean;
}

/** Where paid clips are handed in. Keep in step with worker/src/clips/payouts.ts and migration 0014. */
export const PAY_SITES = [
  { id: 'content-rewards', label: 'Content Rewards' },
  { id: 'metaclip', label: 'MetaClip' },
  { id: 'other', label: 'Another site' },
] as const;
export type PaySite = (typeof PAY_SITES)[number]['id'];
export type PayoutStatus = 'to_submit' | 'submitted' | 'approved' | 'rejected' | 'paid' | 'skipped';
/** One paid clip on one platform: which campaign it belongs to and how far its money is. */
export interface Payout {
  id: string; post_id: string | null; platform: Platform; title: string | null; clip_url: string | null; site: PaySite; campaign: string; campaign_url: string;
  rate: number | null; cap: number | null; posted_at: string; submit_by: string | null; status: PayoutStatus; received: number; views: number | null;
}
/** A paid clip that is made but not posted yet. due = the last moment to hand it in if it goes up on time; null = no time limit. */
export interface WaitingPayout { id: string; title: string | null; campaign: string; campaign_url: string; at: string | null; due: string | null }
/** What a clip should bring in before fees, from its views. null = the rate isn't known. */
export function payoutEstimate(p: Pick<Payout, 'rate' | 'cap' | 'views' | 'site'>): number | null {
  if (p.rate == null || p.views == null) return null;
  if (p.site === 'metaclip' && p.views < 1000) return 0; // earns nothing before 1,000 views
  const x = (p.views / 1000) * Number(p.rate);
  return p.cap == null ? x : Math.min(x, Number(p.cap));
}

export const formatFamilyOf = (c: Pick<Channel, 'style'>) => { const v = (c.style as { format_family?: unknown })?.format_family; return typeof v === 'string' && v ? v : 'physics-sim'; };
/** A format belongs to a channel if it is a built-in of the channel's family, or invented (own family names). */
export const inFamily = (f: { family: string }, family: string) => f.family === family || !FORMAT_FAMILIES.some((x) => x.id === f.family);
/** Retired: put away, never deleted. Its agents stay off, and Home lists it under Retired instead of with the running channels. */
export const retiredOf = (c: Pick<Channel, 'style'>) => !!(c.style as { retired_at?: string })?.retired_at;
export const singleFormatOf = (c: Pick<Channel, 'style'>) => { const v = (c.style as { single_format?: unknown })?.single_format; return typeof v === 'string' && v ? v : null; };
export interface Theme { id: string; label: string; brief: string; status: FormatStatus; weight: number; videos: number; avg_views: number | null; lift: number | null; reason: string | null; status_since: string; origin: 'lab' | 'owner' }
export interface IdeaDim { key: string; label: string; values: string[] }
export const ideasOf = (c: Pick<Channel, 'style'>) => { const v = (c.style as { ideas?: { themes?: Theme[]; dims?: IdeaDim[] } })?.ideas ?? {}; return { themes: v.themes ?? [], dims: v.dims ?? [] }; };

export type FormatStatus = 'experimental' | 'active' | 'faded' | 'retired';
/** Set by the database on a format the owner retired for good; nothing can bring it back (migration 0013). */
export const GONE = 'Retired for good by you';
export interface ChannelFormat {
  format_id: string; status: FormatStatus; weight: number; videos: number; avg_views: number | null; lift: number | null;
  reason: string | null; locked: boolean; status_since: string;
  format: { label: string; pitch: string; origin: 'builtin' | 'variant' | 'generated'; base: string | null; sample_url: string | null; created_at: string | null };
}

export interface Iteration { id: string; post_id: string; attempt: number; video_url: string | null; thumbnail_url: string | null; score: number | null; issues: { problem: string; severity: 'blocker' | 'minor'; rule: string }[]; created_at: string }
export interface Lesson { id: string; channel_id: string; format_id: string | null; rule: string; source: 'reviewer' | 'owner'; example: string | null; hits: number; active: boolean; created_at: string; last_seen_at: string; kind?: 'rule' | 'engine' | 'allow' }

export interface PlanUsage {
  plan: SystemCheck | null; planInfo: { status?: string; kind?: string; resets_at?: string | null; pct?: number | null; at?: string } | null;
  minutesMonth: number; storageBytes: number;
}

/** Narration voices for story channels. Keep in step with worker/src/story/voice.ts VOICES (and CLONED for the cloned ones). */
export const STORY_VOICES: { id: string; label: string; cloned?: boolean; verse?: boolean }[] = [
  { id: 'gentle', label: 'Gentle narrator (soft Indian storyteller, names in Hindi sounds)', cloned: true, verse: true },
  { id: 'deep', label: 'Deep narrator (Indian storyteller, Qwen)', cloned: true },
  { id: 'young', label: 'Young narrator (Indian storyteller, Qwen)', cloned: true },
  { id: 'storyteller_vox', label: 'Storyteller on VoxCPM (your cloned voice, names in Hindi sounds)', cloned: true, verse: true },
  { id: 'storyteller_qwen', label: 'Storyteller on Qwen (your cloned voice)', cloned: true },
  { id: 'storyteller_full', label: 'Storyteller (full model, your cloned voice)', cloned: true },
  { id: 'storyteller', label: 'Storyteller (Turbo, your cloned voice)', cloned: true },
  { id: 'storyteller_clean', label: 'Storyteller, clean reference (your cloned voice)', cloned: true },
  { id: 'narrator', label: 'Old channel narrator (cloned, Chatterbox)', cloned: true },
  { id: 'narrator_mio', label: 'Old channel narrator (cloned, Indic-Mio: every Sanskrit sound, tones)', cloned: true, verse: true },
  { id: 'narrator_f5', label: 'Old channel narrator (cloned, IndicF5: Indian English, Sanskrit names said right)', cloned: true, verse: true },
  // the US and UK built-in voices are off the dashboard (Smaran, Dec 11 2026: "I would never use those"); the worker still knows them
  { id: 'hm_omega', label: 'Indian male' }, { id: 'hm_psi', label: 'Indian male, softer' },
  { id: 'hf_alpha', label: 'Indian female' }, { id: 'hf_beta', label: 'Indian female, softer' },
];
// Sanskrit verse lines: the built-in voices, or an Indic-Mio or IndicF5 clone (they read Sanskrit; it speaks verses only when it is
// also the narrator)
export const VERSE_VOICES = STORY_VOICES.filter((v) => !v.cloned || v.verse);
/** Who speaks a female character's own lines (worker voice.ts FEMALE_VOICES). */
export const FEMALE_VOICES = STORY_VOICES.filter((v) => ['hf_beta', 'hf_alpha'].includes(v.id));
export interface StoryVoice { voice: string; verse_voice: string; female_voice: string; speed: number }
export const storyVoiceOf = (c: Pick<Channel, 'style'>): StoryVoice => {
  const v = ((c.style as { story?: Partial<StoryVoice> })?.story ?? {}) as Partial<StoryVoice>;
  return { voice: v.voice ?? 'hm_omega', verse_voice: v.verse_voice ?? 'hm_omega', female_voice: v.female_voice ?? 'hf_beta', speed: typeof v.speed === 'number' ? v.speed : 0.95 };
};

/** Is the reviewer on for this channel? (style.reviewer.enabled, on unless turned off) */
export const reviewerOn = (c: Pick<Channel, 'style'>) => (c.style as { reviewer?: { enabled?: boolean } })?.reviewer?.enabled !== false;
