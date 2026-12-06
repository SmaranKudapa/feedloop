import Anthropic from '@anthropic-ai/sdk';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { config } from './config.js';
import { recordLlm, type CostMeta } from './costs.js';
import { diagnose, report } from './health.js';

let anthropic: Anthropic | null = null;
export interface AskOpts { model?: string; images?: string[] /* data: URLs */ }

/**
 * Structured output from whichever LLM is configured: forces one tool/function call whose
 * arguments follow the JSON schema. OpenAI (default when OPENAI_API_KEY is set) or Anthropic.
 */
export async function askJSON<T>(prompt: string, schema: Record<string, unknown>, system?: string, maxTokens = 4000, meta?: CostMeta, opts: AskOpts = {}): Promise<T> {
  const model = opts.model ?? config.model;
  const name = { 'claude-code': 'Claude (your subscription, via Claude Code)', openai: 'OpenAI API', anthropic: 'Anthropic API' }[config.llmProvider];
  try {
    const out = await ask<T>(prompt, schema, system, maxTokens, meta, opts, model);
    void report('llm', 'AI model', 'ok', `${name} is working (${model}).`);
    return out;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const d = diagnose(msg);
    const fix = d.status === 'warn' ? undefined : config.llmProvider === 'claude-code'
      ? 'On your computer run `claude setup-token`, then replace the GitHub secret CLAUDE_CODE_OAUTH_TOKEN with the new token (repo Settings → Secrets and variables → Actions).'
      : config.llmProvider === 'openai' ? 'Create a new key at platform.openai.com/api-keys (and check billing), then update the GitHub secret OPENAI_API_KEY.'
      : 'Create a new key in the Claude Console, then update the GitHub secret ANTHROPIC_API_KEY.';
    void report('llm', 'AI model', d.status, `${name}: ${d.why}. ${msg.slice(0, 300)}`, fix);
    throw e;
  }
}

async function ask<T>(prompt: string, schema: Record<string, unknown>, system: string | undefined, maxTokens: number, meta: CostMeta | undefined, opts: AskOpts, model: string): Promise<T> {
  if (config.llmProvider === 'claude-code') return askClaudeCode<T>(prompt, schema, system, meta, model, opts.images);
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

/**
 * Claude Code in print mode, signed in with your Claude subscription (CLAUDE_CODE_OAUTH_TOKEN).
 * Uses your plan's usage limits instead of API credits. Runs with no tools (or only Read, to look
 * at QA frames) in an empty folder, and returns the schema-validated structured output.
 */
async function askClaudeCode<T>(prompt: string, schema: Record<string, unknown>, system: string | undefined, meta: CostMeta | undefined, model: string, images?: string[]): Promise<T> {
  const dir = mkdtempSync(join(tmpdir(), 'feedloop-cc-'));
  try {
    let text = prompt;
    if (images?.length) {
      const paths = images.map((u, i) => { const p = join(dir, `frame-${i}.png`); writeFileSync(p, Buffer.from(u.slice(u.indexOf(',') + 1), 'base64')); return p; });
      text = `Look at these image files first (use the Read tool on each):\n${paths.join('\n')}\n\n${prompt}`;
    }
    const args = ['-p', '--output-format', 'json', '--json-schema', JSON.stringify(schema), '--model', model,
      '--tools', images?.length ? 'Read' : '', ...(images?.length ? ['--allowedTools', 'Read'] : []), '--max-turns', images?.length ? '10' : '4'];
    if (system) args.push('--system-prompt', `${system}\nAnswer only through the structured output. Do not ask questions.`);
    const env = { ...process.env };
    delete env.ANTHROPIC_API_KEY; // never let the CLI fall back to paid API billing
    let lastErr = '';
    for (let attempt = 0; attempt < 2; attempt++) {
      const out = await new Promise<string>((res, rej) => {
        const p = spawn('claude', args, { cwd: dir, env, stdio: ['pipe', 'pipe', 'pipe'] });
        let o = '', e = '';
        p.stdout.on('data', (d) => { o += d; });
        p.stderr.on('data', (d) => { e = (e + d).slice(-3000); });
        const timer = setTimeout(() => { p.kill('SIGKILL'); rej(new Error('Claude Code timed out after 15 min')); }, 15 * 60_000);
        p.on('error', (err) => { clearTimeout(timer); rej(new Error(`Could not start Claude Code (is it installed? npm i -g @anthropic-ai/claude-code): ${err.message}`)); });
        p.on('close', (c) => { clearTimeout(timer); c === 0 || o.trim().startsWith('{') ? res(o) : rej(new Error(`Claude Code exited ${c}: ${(e || o).slice(-800)}`)); });
        p.stdin.end(text);
      });
      let j: any;
      try { j = JSON.parse(out.trim().split('\n').filter((l) => l.startsWith('{')).pop() ?? out); } catch { lastErr = `unparseable output: ${out.slice(0, 300)}`; continue; }
      const u = j.usage ?? {};
      void recordLlm('claude-code', (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0), u.output_tokens ?? 0, meta);
      if (j.is_error) { lastErr = String(j.result ?? j.subtype ?? 'error'); if (/limit|usage/i.test(lastErr)) break; continue; }
      if (j.structured_output && typeof j.structured_output === 'object') return j.structured_output as T;
      try { return JSON.parse(String(j.result).replace(/^```(json)?|```$/g, '').trim()) as T; } catch { lastErr = 'no structured output'; }
    }
    throw new Error(`Claude Code failed: ${lastErr.slice(0, 500)}${/limit|usage/i.test(lastErr) ? ' (your Claude plan\'s usage limit was hit; the worker retries on its next run)' : ''}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
