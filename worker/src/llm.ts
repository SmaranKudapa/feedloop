import Anthropic from '@anthropic-ai/sdk';
import { config } from './config.js';
import { recordLlm, type CostMeta } from './costs.js';

const anthropic = new Anthropic({ apiKey: config.anthropicKey });

/** Ask Claude for structured output by forcing a single tool call with a JSON schema. */
export async function askJSON<T>(prompt: string, schema: Record<string, unknown>, system?: string, maxTokens = 4000, meta?: CostMeta): Promise<T> {
  const res = await anthropic.messages.create({
    model: config.model,
    max_tokens: maxTokens,
    system,
    tools: [{ name: 'answer', description: 'Return the answer', input_schema: schema as any }],
    tool_choice: { type: 'tool', name: 'answer' },
    messages: [{ role: 'user', content: prompt }],
  });
  void recordLlm(res.usage, meta);
  const block = res.content.find((b) => b.type === 'tool_use');
  if (!block || block.type !== 'tool_use') throw new Error('Model returned no structured answer');
  return block.input as T;
}
