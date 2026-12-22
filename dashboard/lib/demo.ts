// Sample data for DEMO mode (no Supabase env set). Clearly labelled as a sample; lets you click
// through the dashboard before connecting anything. Lives in server memory only.
import type { Changelog } from './changelog';
import type { AgentEvent, AgentRun, Channel, ChannelFormat, Iteration, Lesson, SystemCheck, Cost, Metric, OverseerCase, OverseerState, PlatformAccount, Post, Publication, Ref, Strategy } from './types';

export interface DemoState {
  changelog: Changelog;
  channels: Channel[]; accounts: PlatformAccount[]; refs: Ref[]; posts: Post[]; publications: Publication[];
  overseerCases: OverseerCase[]; overseerState: OverseerState;
  runs: AgentRun[]; events: AgentEvent[]; checks: SystemCheck[]; iterations: Iteration[]; lessons: Lesson[]; metrics: Metric[]; costs: Cost[]; channelFormats: ChannelFormat[]; commands: { type: string; channel_id: string; payload: unknown }[];
}

const H = 3600_000, D = 24 * H;
const iso = (msAgo: number) => new Date(Date.now() - msAgo).toISOString();
const id = () => Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);

// deterministic pseudo-random so the sample looks the same on every reload
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function build(): DemoState {
  seed = 7;
  const strategy: Strategy = {
    weights: { stat_arena: 0.5, note_staircase: 0.26, gravity_plinko: 0.12, fit_outline: 0.08, elimination_race: 0.04 },
    updated_at: iso(5 * H), sample: 22, confidence: 'medium',
    playbook: {
      insights: [
        'Country-vs-country Data showdowns average 3.1× the views of everything else: viewers comment to defend their own country.',
        'Hooks phrased as a question (“Who stays on?”) beat statements by about 40% on watch time.',
        'Name that tune works best with songs everyone knows by the 4th note (Jingle Bells, Ode to Joy); obscure melodies flop.',
        'Videos with 9–16 competitors outperform smaller fields: more chances that the viewer’s pick is in it.',
      ],
      do: ['Use population or land area as the stat: instantly understood', 'Put the viewer’s likely country (US, India, Brazil) in every showdown', 'Keep the hook a question with one highlighted word'],
      dont: ['Avoid stats that need explaining (GDP per capita lost people)', 'Stop using 4-competitor fields', 'Skip Will it fit? on tiny countries nobody recognises'],
      next_ideas: ['Every country sized by population: who survives the shrinking platform?', 'Guess the song: Für Elise played on 40 steps', 'Will it fit? Japan built from 9 pieces'],
    },
    top: [], lifts: [
      { feature: 'format', value: 'stat_arena', n: 9, lift: 0.42, avgViews: 61200 },
      { feature: 'hook_question', value: 'question', n: 14, lift: 0.21, avgViews: 38900 },
      { feature: 'competitors', value: '9-16', n: 11, lift: 0.18, avgViews: 41700 },
      { feature: 'stat', value: 'population', n: 5, lift: 0.15, avgViews: 52300 },
      { feature: 'post_time', value: 'evening (18-24)', n: 8, lift: 0.06, avgViews: 30100 },
      { feature: 'length', value: '30-40s', n: 6, lift: -0.04, avgViews: 22800 },
      { feature: 'format', value: 'elimination_race', n: 4, lift: -0.19, avgViews: 12100 },
      { feature: 'competitors', value: '1-3', n: 3, lift: -0.27, avgViews: 8300 },
      { feature: 'hook_question', value: 'statement', n: 8, lift: -0.31, avgViews: 14800 },
    ],
  };
  const ch: Channel = {
    id: 'demo-channel', name: 'Fun Sims (sample)', niche: '2D Simulations',
    twist: 'The real world decides: every video is a prediction game built on real data, songs or places, so viewers pick a side in the first second.',
    style: { brand: { name: 'Fun Sims', catchphrase: 'You pick. Physics decides.', primary: '#ffc93c', secondary: '#ff6b6b', intro: true, mascot: { enabled: true, name: 'Pip', color: '#ffc93c' } }, strategy },
    autopilot: true, require_approval: false, posts_per_day: 2, post_times: ['09:00', '17:30'],
    timezone: 'America/Los_Angeles', status: 'active', created_at: iso(16 * D),
  };
  const accounts: PlatformAccount[] = [
    { id: id(), channel_id: ch.id, platform: 'youtube', handle: '@funsims-sample', external_id: null, enabled: true, privacy: 'public', created_at: iso(15 * D) },
    { id: id(), channel_id: ch.id, platform: 'tiktok', handle: 'funsims.sample', external_id: null, enabled: true, privacy: 'PUBLIC_TO_EVERYONE', created_at: iso(15 * D) },
  ];
  const refs: Ref[] = [
    { id: id(), channel_id: ch.id, source: 'user', platform: 'youtube', url: 'https://youtube.com/shorts/sample00001', title: 'Sample reference you added', notes: 'Love the bass hit when a country gets knocked out.', views: 2_400_000, velocity: 9800, score: null, pinned: true, active: true, created_at: iso(3 * H) },
    ...([['Sample trend: every country sized by population', 1_900_000, 21000, 94], ['Sample trend: 8 marbles play one song', 860_000, 7400, 81], ['Sample trend: perfect fit satisfying', 530_000, 5100, 72]] as const).map(([title, v, velocity, score], i) => ({
      id: id(), channel_id: ch.id, source: 'agent' as const, platform: 'youtube', url: `https://youtube.com/shorts/sample1000${i}`,
      title, notes: null, views: v, velocity, score, pinned: false, active: true, created_at: iso((i + 2) * H),
    })),
  ];
  const mk = (p: Partial<Post>): Post => ({
    id: id(), channel_id: ch.id, origin: 'agent', prompt: null, post_now: false, priority: 0, status: 'queued', title: null, hook: null,
    caption: null, hashtags: null, idea: null, spec: null, predicted_score: null, video_url: null, thumbnail_url: null,
    scheduled_for: null, published_at: null, error: null, created_at: iso(H), ...p,
  });
  const posts: Post[] = [
    mk({ status: 'rendering', title: 'Every country sized by population. Who stays on?', hook: 'Every country sized by its *real* population', spec: { template: 'stat_arena' }, predicted_score: 81, thumbnail_url: '/demo/stat_arena.jpg', idea: { why_viral: 'Strategist: population showdowns are the top format; 12 countries incl. US, India, Brazil.' }, created_at: iso(0.2 * H) }),
    mk({ status: 'queued', origin: 'user', prompt: 'Name that tune with the Tetris theme, 50 steps', priority: 10, created_at: iso(0.1 * H) }),
    mk({ status: 'scheduled', title: 'Which song is this? Guess before the end', hook: 'Which song is this?', spec: { template: 'note_staircase' }, predicted_score: 72, thumbnail_url: '/demo/note_staircase.jpg', scheduled_for: new Date(Date.now() + 5 * H).toISOString(), created_at: iso(2 * H) }),
  ];
  const publications: Publication[] = [];
  const costs: Cost[] = [];
  const catalog: [string, string, number][] = [
    ['stat_arena', 'Every country sized by land area. Who stays on?', 88000], ['note_staircase', 'Guess the song before the last step', 41000],
    ['fit_outline', 'Will these pieces fit? Guess the country', 23000], ['stat_arena', 'Countries sized by GDP fight on a shrinking platform', 31000],
    ['elimination_race', 'Last marble out each round is eliminated', 9000], ['stat_arena', 'Which country has the most neighbours? Physics decides', 64000],
    ['note_staircase', 'Can you name this tune in 5 notes?', 52000], ['fit_outline', 'Italy in 7 pieces. Will it fit?', 18000],
    ['stat_arena', 'Every country sized by population. Last one on wins', 143000], ['elimination_race', '12 countries race. Who makes the podium?', 14000],
    ['note_staircase', 'This song is 200 years old. Name it', 27000],
  ];
  // two posts a day for 11 days -> a live streak
  for (let i = 0; i < 22; i++) {
    const [template, title, base0] = catalog[i % catalog.length];
    const base = Math.round(base0 * (0.55 + rnd() * 0.9) * (i < 2 ? 0.35 : 1));
    const at = (i * 0.5 + 0.25) * D + rnd() * 3 * H;
    const p = mk({ status: 'published', title, hook: title, spec: { template }, predicted_score: 55 + Math.round(rnd() * 35), thumbnail_url: `/demo/${template}.jpg`, origin: i % 7 === 3 ? 'user' : 'agent', published_at: iso(at), scheduled_for: iso(at), created_at: iso(at + 2 * H) });
    posts.push(p);
    publications.push(
      { id: id(), post_id: p.id, platform: 'youtube', url: 'https://youtube.com/shorts/sample', status: 'published', error: null, views: base, likes: Math.round(base * 0.06), comments: Math.round(base * 0.008), shares: 0, published_at: p.published_at },
      { id: id(), post_id: p.id, platform: 'tiktok', url: 'https://www.tiktok.com/@funsims.sample', status: 'published', error: null, views: Math.round(base * 1.6), likes: Math.round(base * 0.11), comments: Math.round(base * 0.014), shares: Math.round(base * 0.01), published_at: p.published_at },
    );
    const made = new Date(p.created_at).getTime();
    const inTok = 9000 + Math.round(rnd() * 5000), outTok = 1800 + Math.round(rnd() * 900);
    costs.push(
      { channel_id: ch.id, post_id: p.id, kind: 'llm', provider: 'claude-code', units: inTok + outTok, unit_label: 'tokens', usd: 0, created_at: new Date(made).toISOString(), meta: { agent: 'ideator' } },
      { channel_id: ch.id, post_id: p.id, kind: 'llm', provider: 'claude-code', units: 6000 + Math.round(rnd() * 2500), unit_label: 'tokens', usd: 0, created_at: new Date(made + 70_000).toISOString(), meta: { agent: 'reviewer' } },
      { channel_id: ch.id, post_id: p.id, kind: 'render', provider: 'worker', units: 25 + rnd() * 20, unit_label: 'seconds', usd: 0, created_at: new Date(made + 60_000).toISOString() },
      { channel_id: ch.id, post_id: p.id, kind: 'storage', provider: 'supabase', units: 6.5e6, unit_label: 'bytes', usd: 0, created_at: new Date(made + 90_000).toISOString() },
    );
  }
  for (let d = 0; d < 16; d++) {
    costs.push({ channel_id: ch.id, post_id: null, kind: 'llm', provider: 'claude-code', units: 18000 + Math.round(rnd() * 6000), unit_label: 'tokens', usd: 0, created_at: iso(d * D + 3 * H), meta: { agent: 'scout' } });
    costs.push({ channel_id: ch.id, post_id: null, kind: 'llm', provider: 'claude-code', units: 9000, unit_label: 'tokens', usd: 0, created_at: iso(d * D + 5 * H), meta: { agent: 'strategist' } });
    if (d % 7 === 1) costs.push({ channel_id: ch.id, post_id: null, kind: 'llm', provider: 'claude-code', units: 85000, unit_label: 'tokens', usd: 0, created_at: iso(d * D + 6 * H), meta: { agent: 'inventor' } });
  }
  posts.push(mk({ status: 'failed', title: 'Snacks battle royale', error: 'Sample error: TikTok token expired - reconnect TikTok on the Accounts tab', spec: { template: 'battle_royale' }, created_at: iso(80 * H) }));

  const metrics: Metric[] = [];
  for (let d = 16; d >= 0; d--) {
    const k = (16 - d) / 16;
    metrics.push({ channel_id: ch.id, platform: 'youtube', followers: Math.round(30 + 2400 * k ** 1.8), total_views: Math.round(1000 + 590000 * k ** 2), captured_at: iso(d * D) });
    metrics.push({ channel_id: ch.id, platform: 'tiktok', followers: Math.round(10 + 4100 * k ** 2.1), total_views: Math.round(500 + 910000 * k ** 2.2), captured_at: iso(d * D) });
  }

  const runs: AgentRun[] = [];
  const events: AgentEvent[] = [];
  const log = (agent: AgentRun['agent'], status: AgentRun['status'], summary: string, ago: number, postId: string | null = null, steps: [string, unknown?, AgentEvent['level']?][] = []) => {
    const runId = id();
    runs.push({ id: runId, channel_id: ch.id, post_id: postId, agent, status, summary, started_at: iso(ago), finished_at: status === 'running' ? null : iso(ago - 60_000) });
    steps.forEach(([message, detail, level], i) => events.push({ id: events.length + 1, run_id: runId, channel_id: ch.id, agent, level: level ?? 'info', message, detail, created_at: iso(ago - (i + 1) * 8000) }));
    events.push({ id: events.length + 1, run_id: runId, channel_id: ch.id, agent, level: status === 'failed' ? 'error' : 'info', message: summary, created_at: iso(ago - 60_000) });
  };
  log('inventor', 'succeeded', 'New format “Gravity plinko” passed testing and is now an experiment (~12% of videos). The strategist keeps it if it beats the channel average after 4 videos.', 26 * H);
  log('publisher', 'succeeded', 'Posted “Every country sized by population. Last one on wins” to YouTube Shorts and TikTok', 7 * H, posts[11].id);
  log('strategist', 'succeeded', 'Learned from 22 videos. Leaning into Data showdown (46%). Top insight: country-vs-country showdowns average 3.1× the views of everything else.', 5 * H);
  log('analyst', 'succeeded', 'youtube: 2,430 followers · tiktok: 4,110 followers', 1.5 * H);
  log('scout', 'succeeded', 'Found 38 trending references. Hottest: “Sample trend: every country sized by population” (21,000 views/hr)', 1.2 * H);
  log('planner', 'succeeded', 'Queued 1 new post to keep 2/day going', 0.3 * H);
  log('ideator', 'succeeded', 'Picked “Every country sized by population. Who stays on?” (Data showdown, predicted 81/100)', 0.25 * H, posts[0].id, [
    ['Brainstorming the next video from trends and past results'],
    ['Read 119 vault notes'],
    ['Format for this slot: Data showdown (50% share)'],
    ['Considered: “Every country sized by population…” (81), “Tiny countries vs giants” (64), “Richest vs most populated” (58)', { ideas: [
      { title: 'Every country sized by population. Who stays on?', predicted: 81, concept: '12 countries sized by real population on a shrinking platform', why_viral: 'Population showdowns are the top format; US, India and Brazil give most viewers a side.' },
      { title: 'Tiny countries vs giants', predicted: 64, concept: 'Monaco, Vatican, Malta vs Russia, Canada, China by land area', why_viral: 'David vs Goliath upset potential.' },
      { title: 'Richest vs most populated', predicted: 58, concept: 'GDP vs population teams', why_viral: 'Debate bait, but GDP needs explaining (strategist says avoid).' },
    ] }],
  ]);
  log('renderer', 'running', 'Rendering Data showdown… 50%', 0.05 * H, posts[0].id);
  const cf = (format_id: string, status: ChannelFormat['status'], weight: number, videos: number, avg: number | null, lift: number | null, reason: string, sinceDays: number, format: ChannelFormat['format']): ChannelFormat =>
    ({ format_id, status, weight, videos, avg_views: avg, lift, reason, locked: false, status_since: iso(sinceDays * D), format });
  const builtin = (label: string, pitch: string) => ({ label, pitch, origin: 'builtin' as const, base: null, sample_url: null, created_at: null });
  const channelFormats: ChannelFormat[] = [
    cf('stat_arena', 'active', 0.5, 9, 61200, 0.42, 'Starting format', 16, builtin('Data showdown', 'Countries sized by a real stat fight to stay on a shrinking platform.')),
    cf('note_staircase', 'active', 0.26, 6, 52000, 0.12, 'Starting format', 16, builtin('Name that tune', 'A marble plays a famous public-domain melody, note by note, in rhythm.')),
    cf('gravity_plinko', 'experimental', 0.12, 1, 38000, null, 'New experiment: plinko + marble-race trend (8 marbles play one song: 14M views) suggests drop-and-bounce mechanics travel; nothing like it in rotation yet.', 1, { label: 'Gravity plinko', pitch: 'Flag marbles drop through a peg board; the slot each lands in is worth its real stat.', origin: 'generated', base: null, sample_url: '/demo/stat_arena.jpg', created_at: iso(26 * H) }),
    cf('fit_outline', 'active', 0.08, 4, 23000, -0.08, 'Starting format', 16, builtin('Will it fit?', 'Wooden pieces fill a country-shaped hole; the last piece decides it.')),
    cf('elimination_race', 'faded', 0.04, 7, 12100, -0.24, 'Underperforming (-24% vs average over 7 videos), being phased out', 2, builtin('Elimination race', 'Flag marbles race down an obstacle track; podium at the end.')),
    cf('pop_or_drop', 'retired', 0, 4, 4100, -0.38, 'Failed its trial: 4 videos, -38% vs channel average', 5, { label: 'Pop or drop', pitch: 'Balloons with country flags rise; spikes pop the slowest each round.', origin: 'generated', base: null, sample_url: null, created_at: iso(12 * D) }),
    cf('battle_royale', 'retired', 0, 0, null, null, 'Older format, not in use', 16, builtin('Battle royale', 'Labelled balls lose HP on every hit; last one standing wins.')),
  ];
  const checks: SystemCheck[] = [
    { key: 'llm', area: 'AI model', status: 'ok', message: 'Claude (your subscription, via Claude Code) is working (sonnet).', fix: null, channel_id: null, updated_at: iso(0.25 * H) },
    { key: 'vault', area: 'Obsidian vault', status: 'ok', message: 'Reading 119 notes (Shared + Channels/Fun Sims).', fix: null, channel_id: null, updated_at: iso(0.25 * H) },
    { key: 'youtube_api', area: 'Trend scouting', status: 'ok', message: 'YouTube API working: 40 trending videos found.', fix: null, channel_id: null, updated_at: iso(1.2 * H) },
    { key: `platform:${ch.id}:tiktok`, area: 'Platforms', status: 'error', message: 'Fun Sims (sample) · tiktok: posting failed. Login or key rejected (expired or wrong). Sample: access_token_invalid', fix: 'Reconnect tiktok on Fun Sims (sample)’s Accounts tab (tokens expire or get revoked).', channel_id: ch.id, updated_at: iso(80 * H) },
    { key: 'render', area: 'Rendering', status: 'ok', message: 'Last video rendered and uploaded fine (Name that tune).', fix: null, channel_id: null, updated_at: iso(2 * H) },
  ];
  const iterations: Iteration[] = [
    { id: id(), post_id: posts[2].id, attempt: 1, video_url: null, thumbnail_url: '/demo/elimination_race.jpg', score: 4, created_at: iso(3 * H), issues: [
      { problem: 'The first-place marble drops below the screen for about 4 seconds in the middle of the race.', severity: 'blocker', rule: 'In races the leader must stay on screen at all times.' },
      { problem: '"SPINNERS X2" banner appears at 9s: a random event that changes the outcome.', severity: 'blocker', rule: 'No random mid-video events.' },
    ] },
    { id: id(), post_id: posts[2].id, attempt: 2, video_url: null, thumbnail_url: '/demo/note_staircase.jpg', score: 5, created_at: iso(2.6 * H), issues: [
      { problem: 'Hook says "Guess before the end" but the song title is readable in the caption.', severity: 'blocker', rule: 'Captions never name or hint the song.' },
    ] },
  ];
  posts[2].review = { score: 8, summary: 'Clear and readable; the melody is recognisable by the 4th step and the answer lands on the last note.', attempts: 3 };
  posts[2].reviewed_at = iso(2.4 * H);
  const lesson = (rule: string, source: Lesson['source'], hits: number, format_id: string | null = null, example: string | null = null): Lesson => ({ id: id(), channel_id: ch.id, format_id, rule, source, example, hits, active: true, created_at: iso(30 * H), last_seen_at: iso(3 * H) });
  const lessons: Lesson[] = [
    lesson('The marble in first place must be on screen the whole time; the camera follows the leader.', 'owner', 3, 'elimination_race'),
    lesson('No random mid-video events (no speed-ups, gravity flips, chaos, splits or shrinking twists).', 'owner', 2),
    lesson('Captions and titles never name or hint the song, country or winner.', 'reviewer', 2, null, 'Caption said "boot-shaped" for Italy'),
    lesson('Use at least 6 competitors in Data showdown so viewers find their country.', 'reviewer', 1, 'stat_arena', 'Only 4 countries: the video felt empty'),
  ];
  const changelog: DemoState['changelog'] = {
    synced_at: iso(0.4 * H),
    code: [
      { sha: 'sample1', at: iso(2 * H), title: 'Data showdown: keep big fighters in frame (#18)', body: 'The camera now also fits the fighters themselves, not only the platform, so nobody sticks out past the sides.', files: ['worker/src/render/formats.ts', 'worker/src/formats/index.ts'] },
      { sha: 'sample2', at: iso(3 * D), title: 'Telegram message for every published video (#8)', body: '', files: ['worker/src/alerts.ts', 'worker/src/agents/publisher.ts'] },
    ],
    rules: [{ sha: 'sample3', at: iso(30 * H), channel_id: ch.id, added: ['Every video has its own colours and backdrop.'], removed: ['Every video uses the same dark background.'] }],
  };
  const on = { channel_id: ch.id, check_at: null, act_at: null, resolved_at: null, outcome: null, fix: null, actions: [] };
  const overseerCases: OverseerCase[] = [
    { ...on, id: id(), overseer: 'engine', key: 'engine:fit_outline', status: 'working', title: 'Will it fit? can’t be drawn properly', opened_at: iso(9 * H), signal: { text: 'Will it fit? was dropped because of a drawing bug that self-repair couldn’t fix.' }, outcome: 'A fix is written. It merges by itself once it passes the check.',
      analysis: { headline: 'Long, narrow countries shrink to a thin line', happening: 'The puzzle can’t be read when the country is long and narrow.', causes: [{ cause: 'The grid is sized by the longest side', evidence: 'Chile is only two squares wide', confidence: 'likely' }], plan: [], owner_todo: [] },
      fix: { state: 'proposed', title: 'Draw narrow countries with smaller squares', url: 'https://github.com' } },
    { ...on, id: id(), overseer: 'channel', key: `views:${ch.id}`, status: 'working', title: `${ch.name} is losing views`, opened_at: iso(5 * D), check_at: iso(-3 * D), signal: { text: 'The last 6 videos got about 480 views each, 58% below usual. It used to get about 1,140.' }, outcome: 'Fewer, more different videos, with a faster opening.',
      analysis: { headline: 'The videos look too much alike', happening: 'Views fell by more than half in a week.', causes: [{ cause: 'Six videos a day in three formats look alike', evidence: '14 of the last 18 are country races', confidence: 'likely' }, { cause: 'Slow openings', evidence: 'Only 41% don’t swipe away', confidence: 'possible' }], plan: [], owner_todo: ['In YouTube Studio, open Analytics → Reach and check “Shown in feed”.'] },
      actions: [{ at: iso(2 * D), type: 'post_less', text: '6 videos a day → 3 (11:00, 15:00, 19:00)', why: 'Gives each video more room.', undo: {} }, { at: iso(2 * D), type: 'rest_format', text: 'Far fewer Marble race videos', why: 'It fills most of the queue.', undo: {}, undone: iso(1 * D) }] },
    { ...on, id: id(), overseer: 'channel', key: `subs:${ch.id}`, status: 'open', title: `${ch.name} gains few subscribers`, opened_at: iso(1 * D), act_at: iso(-2 * D), signal: { text: '49,000 views in the last 7 days brought only 14 subscribers (1 per 3,500 views).' },
      analysis: { headline: 'Nothing gives viewers a reason to come back', happening: 'People watch, but hardly anyone follows.', causes: [{ cause: 'Every video stands alone', evidence: 'No series or running score in the last 30 videos', confidence: 'likely' }], plan: ['Start a running tournament so there is a next episode.'], owner_todo: [] } },
    { ...on, id: id(), overseer: 'workflow', key: 'error:scout', status: 'resolved', title: 'Scout keeps failing', opened_at: iso(8 * D), resolved_at: iso(1 * D), signal: { text: 'The Scout failed 3 times this week with the same error.' }, analysis: null, outcome: 'Fixed.', fix: { state: 'merged', title: 'Clean broken characters before saving trends', url: 'https://github.com', merged_at: iso(1 * D), self: true } },
  ];
  const overseerState: OverseerState = { checked: { channel: iso(0.4 * H), engine: iso(0.4 * H), workflow: iso(0.4 * H), merge: iso(0.4 * H) } };
  return { overseerCases, overseerState, changelog, channels: [ch], accounts, refs, posts, publications, runs, events, metrics, costs, channelFormats, checks, iterations, lessons, commands: [] };
}

const g = globalThis as unknown as { __feedloopDemo?: DemoState };
export function demo(): DemoState {
  if (!g.__feedloopDemo) g.__feedloopDemo = build();
  return g.__feedloopDemo;
}
export const newId = id;
