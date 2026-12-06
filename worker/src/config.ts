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
  // LLM: OpenAI by default (you pay per use with an API key); Anthropic works too if you set its key instead.
  llmProvider: (process.env.LLM_PROVIDER || (process.env.OPENAI_API_KEY ? 'openai' : 'anthropic')) as 'openai' | 'anthropic',
  anthropicKey: opt('ANTHROPIC_API_KEY'),
  model: process.env.LLM_MODEL || (process.env.OPENAI_API_KEY && process.env.LLM_PROVIDER !== 'anthropic' ? 'gpt-6.2-sol' : process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5'),
  // the format inventor writes renderer code; a stronger model is worth it there (runs ~weekly)
  codeModel: process.env.LLM_CODE_MODEL || (process.env.OPENAI_API_KEY && process.env.LLM_PROVIDER !== 'anthropic' ? 'gpt-6.2-sol' : 'claude-opus-5-5'),

  youtubeApiKey: opt('YOUTUBE_API_KEY'), // trend scouting (public data)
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
