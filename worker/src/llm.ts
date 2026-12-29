import { assertNotPaused, displayTz, isPlanLimit, pause, PlanLimitError, resetTime } from './limits.js';
import Anthropic from '@anthropic-ai/sdk';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { config } from './config.js';
import { recordLlm, type CostMeta } from './costs.js';
import { diagnose, report } from './health.js';
import { answeredBy, askDuet, duetMay, duetOn, duetTurn, operatorMode } from './duet.js';

let anthropic: Anthropic | null = null;
export interface AskOpts { model?: string; images?: string[] /* data: URLs */; web?: boolean /* may search and read the web (Claude Code only) */ }

/**
 * Structured output from whichever LLM is configured: forces one tool/function call whose
 * arguments follow the JSON schema. OpenAI (default when OPENAI_API_KEY is set) or Anthropic.
 */
export async function askJSON<T>(prompt: string, schema: Record<string, unknown>, system?: string, maxTokens = 4000, meta?: CostMeta, opts: AskOpts = {}): Promise<T> {
  const model = opts.model ?? config.model;
  const name = { 'claude-code': 'Claude (your subscription, via Claude Code)', openai: 'OpenAI API', anthropic: 'Anthropic API' }[config.llmProvider];
  // the owner's switch: Claude, Claude Duet, or Duet only while the plan limit is reached (duet.ts)
  const mode = config.llmProvider === 'claude-code' && duetMay(meta?.agent) ? await operatorMode() : 'claude';
  const duet = async () => (await (mode === 'duet' ? duetTurn() : duetOn())) ? askDuet<T>({ prompt, schema, system, images: opts.images, web: opts.web, agent: meta?.agent }) : null;
  if (mode === 'duet') {
    const out = await duet();
    if (out !== null) return out;
    throw new PlanLimitError(new Date(Date.now() + 3600_000), false, 'Claude Duet is away'); // waits its turn, like at the plan limit
  }
  try {
    await assertNotPaused(); // inside a plan-limit window: don't call Claude at all
    const out = await ask<T>(prompt, schema, system, maxTokens, meta, opts, model);
    void report('llm', 'AI model', 'ok', `${name} is working (${model}).`);
    void answeredBy('claude', meta?.agent);
    return out;
  } catch (e) {
    if (isPlanLimit(e) && mode === 'auto') {
      const out = await duet(); // Duet stands in until the reset
      if (out !== null) return out;
    }
    if (isPlanLimit(e)) throw e; // shown once, in System health (Claude plan), not as an AI-model error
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
  if (config.llmProvider === 'claude-code') return askClaudeCode<T>(prompt, schema, system, meta, model, opts.images, opts.web, maxTokens);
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
 * at QA frames, or only web search and fetch) in an empty folder, and returns the schema-validated structured output.
 */
async function askClaudeCode<T>(prompt: string, schema: Record<string, unknown>, system: string | undefined, meta: CostMeta | undefined, model: string, images?: string[], web = false, maxTokens = 0): Promise<T> {
  const dir = mkdtempSync(join(tmpdir(), 'feedloop-cc-'));
  try {
    let text = prompt;
    if (images?.length) {
      const paths = images.map((u, i) => { const p = join(dir, `frame-${i}.${u.startsWith('data:image/jpeg') ? 'jpg' : 'png'}`); writeFileSync(p, Buffer.from(u.slice(u.indexOf(',') + 1), 'base64')); return p; });
      text = `Look at these image files first (use the Read tool on each):\n${paths.join('\n')}\n\n${prompt}`;
    }
    const tools = [...(images?.length ? ['Read'] : []), ...(web ? ['WebSearch', 'WebFetch'] : [])].join(',');
    const args = ['-p', '--output-format', 'stream-json', '--verbose', '--json-schema', JSON.stringify(schema), '--model', model,
      '--tools', tools, ...(tools ? ['--allowedTools', tools] : []), '--max-turns', web ? '40' : images?.length ? '10' : '4'];
    if (system) args.push('--system-prompt', `${system}\nAnswer only through the structured output. Do not ask questions.`);
    const env = { ...process.env };
    const long = maxTokens > 20000; if (long) env.CLAUDE_CODE_MAX_OUTPUT_TOKENS = '64000'; // a whole episode's plan is a long answer
    delete env.ANTHROPIC_API_KEY; // never let the CLI fall back to paid API billing
    let lastErr = '', resetsAt: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      const out = await new Promise<string>((res, rej) => {
        const p = spawn('claude', args, { cwd: dir, env, stdio: ['pipe', 'pipe', 'pipe'] });
        let o = '', e = '';
        p.stdout.on('data', (d) => { o += d; });
        p.stderr.on('data', (d) => { e = (e + d).slice(-3000); });
        const timer = setTimeout(() => { p.kill('SIGKILL'); rej(new Error(`Claude Code timed out after ${long ? 35 : 15} min`)); }, (long ? 35 : 15) * 60_000);
        p.on('error', (err) => { clearTimeout(timer); rej(new Error(`Could not start Claude Code (is it installed? npm i -g @anthropic-ai/claude-code): ${err.message}`)); });
        p.on('close', (c) => { clearTimeout(timer); c === 0 || o.trim().startsWith('{') ? res(o) : rej(new Error(`Claude Code exited ${c}: ${(e || o).slice(-800)}`)); });
        p.stdin.end(text);
      }).catch(async (err: Error) => {
        // the CLI can also exit non-zero with the limit message on stderr
        if (/hit your .*limit|usage limit|rate limit/i.test(err.message)) {
          const until = resetTime(err.message, resetsAt);
          await pause(until);
          await notePlan({ status: 'rejected', message: err.message, resetsAt: until.getTime() });
          throw new PlanLimitError(until, true, err.message.slice(-200));
        }
        throw err;
      });
      // stream-json: one event per line. Keep the final result and any plan rate-limit events.
      const events = out.split('\n').filter((l) => l.startsWith('{')).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
      for (const ev of events) if (/rate_limit/.test(String(ev.type))) { const info = ev.rate_limit_info ?? ev; resetsAt = info.resetsAt ?? info.resets_at ?? resetsAt; void notePlan(info); }
      let j: any = events.filter((ev) => ev.type === 'result').pop() ?? events.at(-1);
      if (!j) { lastErr = `unparseable output: ${out.slice(0, 300)}`; continue; }
      const u = j.usage ?? {};
      // Keep the token breakdown and the CLI's API-equivalent figure: cache reads are far cheaper
      // than fresh input, so the dashboard weighs each request by `equiv` to estimate plan %.
      // (Internal weight only; the subscription has no per-token charge and the UI never shows it as money.)
      void recordLlm('claude-code', (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0), u.output_tokens ?? 0, meta, {
        fresh: u.input_tokens ?? 0, cache_read: u.cache_read_input_tokens ?? 0, cache_write: u.cache_creation_input_tokens ?? 0,
        equiv: typeof j.total_cost_usd === 'number' ? j.total_cost_usd : undefined,
        models: j.modelUsage && typeof j.modelUsage === 'object' ? Object.keys(j.modelUsage) : undefined,
      });
      if (j.is_error) { lastErr = String(j.result ?? j.subtype ?? 'error'); if (/limit|usage/i.test(lastErr)) {
        const until = resetTime(lastErr, resetsAt);
        await pause(until);
        await notePlan({ status: 'rejected', message: lastErr, resetsAt: until.getTime() });
        throw new PlanLimitError(until, true, lastErr.slice(0, 200));
      } if (/sign|auth|401|bearer/i.test(lastErr)) break; continue; }
      void notePlan({ status: 'allowed', quiet: true });
      if (j.structured_output && typeof j.structured_output === 'object') return j.structured_output as T;
      try { return JSON.parse(String(j.result).replace(/^```(json)?|```$/g, '').trim()) as T; } catch { lastErr = 'no structured output'; }
    }
    throw new Error(`Claude Code failed: ${lastErr.slice(0, 500)}${/limit|usage/i.test(lastErr) ? ' (your Claude plan\'s usage limit was hit; the worker retries on its next run)' : ''}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Your Claude plan's status, as seen from Feedloop's calls. Claude Code doesn't give headless runs a
 * usage percentage, only a status (allowed / nearing the limit / limited) and when the window resets.
 */
let lastPlan = '';
async function notePlan(info: any) {
  const status = String(info.status ?? info.rate_limit_status ?? '').toLowerCase();
  const kind = String(info.rateLimitType ?? info.rate_limit_type ?? info.type ?? '').replace(/_/g, ' ').replace('five hour', '5-hour').replace('seven day', 'weekly');
  const resetsRaw = info.resetsAt ?? info.resets_at ?? info.resetAt;
  const resets = resetsRaw ? new Date(typeof resetsRaw === 'number' && resetsRaw < 1e12 ? resetsRaw * 1000 : resetsRaw) : null;
  const pctRaw = info.utilization ?? info.used_percentage ?? info.usedPercentage;
  const pct = typeof pctRaw === 'number' ? Math.round(pctRaw <= 1 ? pctRaw * 100 : pctRaw) : null;
  const when = resets && !isNaN(+resets) ? resets.toLocaleString('en-US', { timeZone: displayTz, weekday: 'short', hour: 'numeric', minute: '2-digit' }) : null;
  let health: 'ok' | 'warn' | 'error' = 'ok', msg = 'Your Claude plan has room: Feedloop\'s last request went through.';
  if (/reject|exceed|limited/.test(status)) { health = 'warn'; msg = `Your Claude plan's ${kind || 'usage'} limit is reached${when ? ` until ${when}` : ''}. Feedloop pauses its thinking until then and catches up after.`; }
  else if (/warn/.test(status)) { health = 'warn'; msg = `Your Claude plan is close to its ${kind || 'usage'} limit${pct != null ? ` (${pct}% used)` : ''}${when ? `; resets ${when}` : ''}.`; }
  else if (pct != null) msg = `Your Claude plan: ${pct}% of the ${kind || 'current'} limit used${when ? `; resets ${when}` : ''}.`;
  const key = `${health}|${msg}`;
  if (info.quiet && lastPlan) return; // don't overwrite a more specific status with a generic "ok"
  if (key === lastPlan) return;
  lastPlan = key;
  await report('claude_plan', 'Claude plan', health, msg, health === 'warn' && /reached/.test(msg) ? 'Nothing to do; it resumes automatically. To use Claude less, lower videos per day or check claude.ai/settings/usage.' : undefined);
  if (pct != null) try { // a real % from Claude: the dashboard uses it to calibrate its per-video estimates
    const { db } = await import('./db.js');
    await db.from('worker_state').upsert({ key: `plan_pct_${/week/.test(kind) ? 'weekly' : '5h'}`, value: { pct, kind, resets_at: resets?.toISOString() ?? null, at: new Date().toISOString() }, updated_at: new Date().toISOString() });
  } catch { /* best effort */ }
  try { const { db } = await import('./db.js'); await db.from('worker_heartbeats').update({ info: { plan: { status: status || 'allowed', kind, resets_at: resets?.toISOString() ?? null, pct, at: new Date().toISOString() } } }).eq('worker_id', config.workerId); } catch { /* best effort */ }
}
