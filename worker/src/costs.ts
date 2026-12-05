import { config } from './config.js';
import { db } from './db.js';

/**
 * Every billable action is written to the costs table so the dashboard can show spend
 * per day, per channel and per video. Prices are list prices (USD) and can be overridden
 * with env vars if they change.
 */
export interface CostMeta { channelId?: string | null; postId?: string | null; agent?: string }

// $ per million tokens [input, output] - Claude API list prices, Dec 2026
const LLM_PRICES: Record<string, [number, number]> = {
  'claude-sonnet-5-5': [2, 10],
  'claude-haiku-5-5': [0.1, 0.5],
  'claude-opus-5-5': [4, 20],
};

export const PRICES = {
  llm: () => {
    const env = process.env.LLM_PRICE_PER_MTOK; // "in,out"
    if (env) { const [i, o] = env.split(',').map(Number); return [i, o] as [number, number]; }
    return LLM_PRICES[config.model] ?? [2, 10];
  },
  // worker compute while rendering: ~1 vCPU + 1 GB on Railway = $20 + $10 per month = ~$0.041/hour of busy time
  renderPerHour: Number(process.env.RENDER_USD_PER_HOUR ?? 0.041),
  ttsPer1kChars: Number(process.env.TTS_USD_PER_1K_CHARS ?? 0),
  storagePerGbMonth: Number(process.env.STORAGE_USD_PER_GB_MONTH ?? 0.021),
};

async function insert(row: Record<string, unknown>) {
  try { await db.from('costs').insert(row); } catch { /* cost logging must never break the pipeline */ }
}

export async function recordLlm(usage: { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number | null } | undefined, meta?: CostMeta) {
  if (!usage) return;
  const [pin, pout] = PRICES.llm();
  const usd = (usage.input_tokens * pin + usage.output_tokens * pout) / 1e6;
  await insert({
    channel_id: meta?.channelId ?? null, post_id: meta?.postId ?? null, kind: 'llm', provider: config.model,
    units: usage.input_tokens + usage.output_tokens, unit_label: 'tokens', usd,
    meta: { agent: meta?.agent, input: usage.input_tokens, output: usage.output_tokens },
  });
}

export async function recordRender(seconds: number, meta: CostMeta) {
  await insert({ channel_id: meta.channelId, post_id: meta.postId, kind: 'render', provider: 'worker', units: Math.round(seconds), unit_label: 'seconds', usd: (seconds / 3600) * PRICES.renderPerHour, meta: {} });
}

export async function recordTts(chars: number, meta: CostMeta) {
  await insert({ channel_id: meta.channelId, post_id: meta.postId, kind: 'tts', provider: 'openai', units: chars, unit_label: 'characters', usd: (chars / 1000) * PRICES.ttsPer1kChars, meta: {} });
}

/** Storage is billed monthly; we log the bytes plus one month of their cost so totals stay simple. */
export async function recordStorage(bytes: number, meta: CostMeta) {
  await insert({ channel_id: meta.channelId, post_id: meta.postId, kind: 'storage', provider: 'supabase', units: bytes, unit_label: 'bytes', usd: (bytes / 1e9) * PRICES.storagePerGbMonth, meta: {} });
}
