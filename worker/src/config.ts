import { hostname } from 'node:os';

function req(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env var ${name} (see worker/.env.example)`);
  return v;
}
const opt = (name: string) => process.env[name] || undefined;

export const config = {
  workerId: process.env.WORKER_ID || `worker-${hostname()}`,
  supabaseUrl: req('SUPABASE_URL'),
  supabaseServiceKey: req('SUPABASE_SERVICE_ROLE_KEY'),
  // LLM ("thinking" only; rendering never uses it). Picked in this order unless LLM_PROVIDER is set:
  //   claude-code: Claude Code CLI on your Claude subscription (CLAUDE_CODE_OAUTH_TOKEN from `claude setup-token`) - no API credits
  //   openai:      OPENAI_API_KEY, pay per use
  //   anthropic:   ANTHROPIC_API_KEY, pay per use
  llmProvider: (process.env.LLM_PROVIDER || (process.env.CLAUDE_CODE_OAUTH_TOKEN ? 'claude-code' : process.env.OPENAI_API_KEY ? 'openai' : 'anthropic')) as 'claude-code' | 'openai' | 'anthropic',
  anthropicKey: opt('ANTHROPIC_API_KEY'),
  get model() { return process.env.LLM_MODEL || ({ 'claude-code': 'sonnet', openai: 'gpt-6.2-sol', anthropic: 'claude-sonnet-5-5' } as const)[this.llmProvider]; },
  // the Format Lab writes renderer code (runs ~weekly); a stronger model is worth it there
  // Guru Tales scripts (staging, positions, timing on words) are the hardest planning job: the strongest model
  get storyModel() { return process.env.LLM_STORY_MODEL || ({ 'claude-code': 'opus', openai: 'gpt-6.2-sol', anthropic: 'claude-opus-5-5' } as const)[this.llmProvider]; },
  get codeModel() { return process.env.LLM_CODE_MODEL || ({ 'claude-code': 'opus', openai: 'gpt-6.2-sol', anthropic: 'claude-opus-5-5' } as const)[this.llmProvider]; },

  youtubeApiKey: opt('YOUTUBE_API_KEY'), // trend scouting (public data)
  monidApiKey: opt('MONID_API_KEY'), // optional: TikTok/Reddit/Instagram trend scouting via Monid's pay-per-use wallet
  google: { clientId: opt('GOOGLE_CLIENT_ID'), clientSecret: opt('GOOGLE_CLIENT_SECRET') },
  tiktok: { clientKey: opt('TIKTOK_CLIENT_KEY'), clientSecret: opt('TIKTOK_CLIENT_SECRET') },
  instagram: { appId: opt('INSTAGRAM_APP_ID'), appSecret: opt('INSTAGRAM_APP_SECRET'), graphVersion: process.env.IG_GRAPH_VERSION || 'v25.0' },
  openaiKey: opt('OPENAI_API_KEY'),
  voiceover: process.env.VOICEOVER === 'on', // optional spoken hook (OpenAI TTS)

  github: {
    token: opt('GITHUB_TOKEN'), // fine-grained token: Contents read/write on the repo
    repo: process.env.GITHUB_REPO || 'SmaranKudapa/feedloop',
    branch: process.env.GITHUB_BRANCH || 'main',
    vaultDir: process.env.VAULT_DIR || 'vault',
  },

  tickMs: Number(process.env.TICK_MS || 15000),
  scoutEveryHours: Number(process.env.SCOUT_EVERY_HOURS || 6),
  analyzeEveryHours: Number(process.env.ANALYZE_EVERY_HOURS || 3),
  strategizeEveryHours: Number(process.env.STRATEGIZE_EVERY_HOURS || 24),
  workDir: process.env.WORK_DIR || '/tmp/feedloop',
};
