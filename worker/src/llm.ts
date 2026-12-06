import Anthropic from '@anthropic-ai/sdk';
import { config } from './config.js';
import { recordLlm, type CostMeta } from './costs.js';

let anthropic: Anthropic | null = null;
export interface AskOpts { model?: string; images?: string[] /* data: URLs */ }

/**
 * Structured output from whichever LLM is configured: forces one tool/function call whose
 * arguments follow the JSON schema. OpenAI (default when OPENAI_API_KEY is set) or Anthropic.
 */
export async function askJSON<T>(prompt: string, schema: Record<string, unknown>, system?: string, maxTokens = 4000, meta?: CostMeta, opts: AskOpts = {}): Promise<T> {
  const model = opts.model ?? config.model;
  if (config.llmProvider === 'openai') return askOpenAI<T>(prompt, schema, system, maxTokens, meta, model, opts.images);
  if (!config.anthropicKey) throw new Error('No LLM key: set OPENAI_API_KEY (or ANTHROPIC_API_KEY)');
  anthropic ??= new Anthropic({ apiKey: config.anthropicKey });
  const content: any[] = [...(opts.images ?? []).map((u) => ({ type: 'image', source: { type: 'base64', media_type: u.slice(5, u.indexOf(';')), data: u.slice(u.indexOf(',') + 1) } })), { type: 'text', text: prompt }];
  const res = await anthropic.messages.create({
    model, max_tokens: maxTokens, system,
    tools: [{ name: 'answer', description: 'Return the answer', input_schema: schema as any }],
    tool_choice: { type: 'tool', name: 'answer' },
    messages: [{ role: 'user', content }],
  });
  void recordLlm(model, res.usage.input_tokens, res.usage.output_tokens, meta);
  const block = res.content.find((b) => b.type === 'tool_use');
  if (!block || block.type !== 'tool_use') throw new Error('Model returned no structured answer');
  return block.input as T;
}

async function askOpenAI<T>(prompt: string, schema: Record<string, unknown>, system: string | undefined, maxTokens: number, meta: CostMeta | undefined, model: string, images?: string[]): Promise<T> {
  if (!config.openaiKey) throw new Error('OPENAI_API_KEY is not set');
  const user = images?.length ? [{ type: 'text', text: prompt }, ...images.map((url) => ({ type: 'image_url', image_url: { url, detail: 'low' } }))] : prompt;
  const body = {
    model,
    messages: [...(system ? [{ role: 'system', content: system }] : []), { role: 'user', content: user }],
    tools: [{ type: 'function', function: { name: 'answer', description: 'Return the answer', parameters: schema } }],
    tool_choice: { type: 'function', function: { name: 'answer' } },
    // reasoning models count thinking against this budget, so leave headroom
    max_completion_tokens: Math.max(maxTokens * 3, 8000),
  };
  let lastErr = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST', headers: { Authorization: `Bearer ${config.openaiKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    if (res.status === 429 || res.status >= 500) { lastErr = `${res.status} ${await res.text()}`; await new Promise((r) => setTimeout(r, 4000 * (attempt + 1))); continue; }
    const j: any = await res.json();
    if (!res.ok) throw new Error(`OpenAI ${res.status}: ${j?.error?.message ?? JSON.stringify(j).slice(0, 300)}`);
    void recordLlm(model, j.usage?.prompt_tokens ?? 0, j.usage?.completion_tokens ?? 0, meta);
    const call = j.choices?.[0]?.message?.tool_calls?.[0];
    if (!call) throw new Error('Model returned no structured answer');
    try { return JSON.parse(call.function.arguments) as T; } catch { lastErr = 'invalid JSON in tool call'; }
  }
  throw new Error(`OpenAI failed: ${lastErr}`);
}
