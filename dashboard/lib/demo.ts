// Sample data for DEMO mode (no Supabase env set). Clearly fictional; lets you click
// through the dashboard before connecting anything. Lives in server memory only.
import type { AgentEvent, AgentRun, Channel, Metric, PlatformAccount, Post, Publication, Ref } from './types';

export interface DemoState {
  channels: Channel[]; accounts: PlatformAccount[]; refs: Ref[]; posts: Post[]; publications: Publication[];
  runs: AgentRun[]; events: AgentEvent[]; metrics: Metric[]; commands: { type: string; channel_id: string; payload: unknown }[];
}

const H = 3600_000;
const iso = (msAgo: number) => new Date(Date.now() - msAgo).toISOString();
const id = () => Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);

function build(): DemoState {
  const ch: Channel = {
    id: 'demo-channel', name: 'Sample: Physics Picks', niche: '2D physics simulations',
    twist: 'Every sim is a prediction game: a question in the first second, competitors named after what is trending this week, and a surprise rule change halfway through.',
    style: {}, autopilot: true, require_approval: false, posts_per_day: 2, post_times: ['09:00', '17:30'],
    timezone: 'America/Los_Angeles', status: 'active', created_at: iso(30 * 24 * H),
  };
  const accounts: PlatformAccount[] = [
    { id: id(), channel_id: ch.id, platform: 'youtube', handle: 'sample-handle', enabled: true, privacy: 'public', created_at: iso(29 * 24 * H) },
    { id: id(), channel_id: ch.id, platform: 'tiktok', handle: 'sample.handle', enabled: true, privacy: 'SELF_ONLY', created_at: iso(29 * 24 * H) },
  ];
  const refs: Ref[] = [
    { id: id(), channel_id: ch.id, source: 'user', platform: 'youtube', url: 'https://youtube.com/shorts/sample00001', title: 'Sample reference you added', notes: 'Love how the ring shatters with a bass hit. Copy that energy.', views: 2_400_000, velocity: 9800, score: null, pinned: true, active: true, created_at: iso(3 * 24 * H) },
    ...[
      ['Sample trend: 100 balls, 1 escapes', 1_900_000, 21000, 94], ['Sample trend: Countries battle in a circle', 860_000, 7400, 81],
      ['Sample trend: Ball grows every bounce', 530_000, 5100, 72], ['Sample trend: Pong wars but 4 teams', 310_000, 2600, 61],
      ['Sample trend: Marble race elimination', 220_000, 1500, 52],
    ].map(([title, views, velocity, score], i) => ({
      id: id(), channel_id: ch.id, source: 'agent' as const, platform: 'youtube', url: `https://youtube.com/shorts/sample1000${i}`,
      title: title as string, notes: null, views: views as number, velocity: velocity as number, score: score as number, pinned: false, active: true, created_at: iso((i + 2) * H),
    })),
  ];
  const mk = (p: Partial<Post>): Post => ({
    id: id(), channel_id: ch.id, origin: 'agent', prompt: null, post_now: false, priority: 0, status: 'queued', title: null, hook: null,
    caption: null, hashtags: null, idea: null, spec: null, predicted_score: null, video_url: null, thumbnail_url: null,
    scheduled_for: null, published_at: null, error: null, created_at: iso(H), ...p,
  });
  const posts: Post[] = [
    mk({ status: 'rendering', title: 'Which ball breaks the MOST rings?', hook: 'Which ball breaks the *MOST* rings?', spec: { template: 'ring_escape' }, predicted_score: 78, idea: { why_viral: 'Builds on the top trend (1 escapes) but adds teams so viewers pick a side.' }, created_at: iso(0.2 * H) }),
    mk({ status: 'queued', origin: 'user', prompt: 'Battle royale of this week\'s top 6 snacks, arena shrinks at 10s', priority: 10, created_at: iso(0.1 * H) }),
    mk({ status: 'scheduled', title: 'Cats vs Dogs vs Birds: who takes the map?', hook: 'Cats vs Dogs vs Birds', spec: { template: 'territory_war' }, predicted_score: 71, scheduled_for: new Date(Date.now() + 5 * H).toISOString(), created_at: iso(2 * H) }),
  ];
  const publications: Publication[] = [];
  const titles = ['Planets fight. Last one standing wins.', 'It grows every bounce. How many to fill it?', 'Can ONE ball escape 12 rings?', '4 colors, 1 map, 30 seconds', 'Gravity flips at 10s. Who survives?', 'Pick a ball before it starts'];
  const templates = ['battle_royale', 'growth_bounce', 'ring_escape', 'territory_war', 'battle_royale', 'ring_escape'];
  titles.forEach((title, i) => {
    const p = mk({ status: 'published', title, hook: title, spec: { template: templates[i] }, predicted_score: 55 + i * 4, published_at: iso((i * 12 + 6) * H), scheduled_for: iso((i * 12 + 6) * H), created_at: iso((i * 12 + 8) * H) });
    posts.push(p);
    const base = [41000, 12000, 88000, 6400, 23000, 15000][i];
    publications.push(
      { id: id(), post_id: p.id, platform: 'youtube', url: 'https://youtube.com/shorts/sample', status: 'published', error: null, views: base, likes: Math.round(base * 0.06), comments: Math.round(base * 0.008), shares: 0, published_at: p.published_at },
      { id: id(), post_id: p.id, platform: 'tiktok', url: null, status: 'published', error: null, views: Math.round(base * 1.7), likes: Math.round(base * 0.12), comments: Math.round(base * 0.015), shares: Math.round(base * 0.01), published_at: p.published_at },
    );
  });
  posts.push(mk({ status: 'failed', title: 'Snacks battle royale', error: 'Sample error: TikTok token expired - reconnect TikTok on the Accounts tab', spec: { template: 'battle_royale' }, created_at: iso(80 * H) }));

  const metrics: Metric[] = [];
  for (let d = 30; d >= 0; d--) {
    const k = (30 - d) / 30;
    metrics.push({ channel_id: ch.id, platform: 'youtube', followers: Math.round(40 + 2100 * k ** 1.8), total_views: Math.round(1000 + 190000 * k ** 2), captured_at: iso(d * 24 * H) });
    metrics.push({ channel_id: ch.id, platform: 'tiktok', followers: Math.round(10 + 3600 * k ** 2.2), total_views: Math.round(500 + 310000 * k ** 2.3), captured_at: iso(d * 24 * H) });
  }

  const runs: AgentRun[] = [];
  const events: AgentEvent[] = [];
  const log = (agent: AgentRun['agent'], status: AgentRun['status'], summary: string, ago: number, postId: string | null = null) => {
    const r: AgentRun = { id: id(), channel_id: ch.id, post_id: postId, agent, status, summary, started_at: iso(ago), finished_at: status === 'running' ? null : iso(ago - 60_000) };
    runs.push(r);
    events.push({ id: events.length + 1, channel_id: ch.id, agent, level: status === 'failed' ? 'error' : 'info', message: summary, created_at: iso(ago - 60_000) });
  };
  log('analyst', 'succeeded', 'youtube: 2,140 followers · tiktok: 3,610 followers', 1.5 * H);
  log('scout', 'succeeded', 'Found 38 trending references. Hottest: "Sample trend: 100 balls, 1 escapes" (21,000 views/hr)', 1.2 * H);
  log('planner', 'succeeded', 'Queued 1 new post to keep 2/day going', 0.3 * H);
  log('ideator', 'succeeded', 'Picked "Which ball breaks the MOST rings?" - ring_escape, predicted 78/100.', 0.25 * H, posts[0].id);
  log('renderer', 'running', 'Rendering ring escape sim... 50%', 0.05 * H, posts[0].id);
  return { channels: [ch], accounts, refs, posts, publications, runs, events, metrics, commands: [] };
}

const g = globalThis as unknown as { __simDemo?: DemoState };
export function demo(): DemoState {
  if (!g.__simDemo) g.__simDemo = build();
  return g.__simDemo;
}
export const newId = id;
