import { config } from './config.js';

/**
 * Monid (monid.ai): one prepaid wallet for paid data APIs (TikTok, Reddit, web search...).
 * Docs: https://monid.ai/docs/guide/quickstart-api. Every run is billed to the wallet, so each call
 * passes a maxCost cap; failed provider calls and timeouts are not charged.
 */
export class MonidError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) { super(message); }
}

export interface MonidRun<T = any> { runId: string; status: string; output: T | null; cost?: { value: number }; resultCount?: number }

const BASE = 'https://api.monid.ai';
const TERMINAL = new Set(['COMPLETED', 'FAILED', 'BLOCKED', 'STOPPED', 'TIMED_OUT']);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function call(method: 'GET' | 'POST', path: string, body?: unknown): Promise<any> {
  const r = await fetch(`${BASE}${path}`, {
    method,
    headers: { Authorization: `Bearer ${config.monidApiKey}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j: any = await r.json().catch(() => ({}));
  // 200/202 are normal; 408 and 502 still return a (failed, uncharged) run object
  if (r.ok || ((r.status === 408 || r.status === 502) && j?.runId)) return j;
  const msg = r.status === 402 ? 'Monid wallet balance is too low' : j?.message || `HTTP ${r.status}`;
  throw new MonidError(`Monid ${r.status}: ${msg}`, r.status, j?.errorCode);
}

// A provider's own auth/payment errors are about Monid's account with them, not our key or wallet
const providerStatus = (run: any) => {
  const s = Number(run.providerResponse?.httpStatus) || 0;
  return s === 401 || s === 402 || s === 403 ? 502 : s;
};

/** Run one Monid endpoint and wait (up to ~2 min) for its output. */
export async function monidRun<T = any>(provider: string, endpoint: string, input: { body?: unknown; queryParams?: Record<string, unknown>; pathParams?: Record<string, unknown> }, opts: { maxCost: number; tag?: string }): Promise<MonidRun<T>> {
  if (!config.monidApiKey) throw new MonidError('Monid: no MONID_API_KEY set', 401);
  let run: any = await call('POST', '/v1/run', { provider, endpoint, input, maxCost: opts.maxCost, tag: opts.tag ?? 'feedloop' });
  for (let i = 0; i < 40 && !TERMINAL.has(run.status); i++) {
    await sleep(3000);
    run = await call('GET', `/v1/runs/${run.runId}`);
  }
  if (run.status !== 'COMPLETED') {
    const why = run.reason || run.providerResponse?.error || run.status;
    throw new MonidError(`Monid ${provider}${endpoint}: ${typeof why === 'string' ? why : JSON.stringify(why)}`.slice(0, 300), providerStatus(run), run.status);
  }
  return run as MonidRun<T>;
}

/** Free catalog search, used to suggest replacements when an endpoint stops working. */
export async function monidDiscover(query: string): Promise<{ provider: string; endpoint: string; price: string }[]> {
  const j = await call('POST', '/v1/discover', { query });
  const items: any[] = j?.items ?? j?.results ?? j?.endpoints ?? [];
  return items.slice(0, 5).map((it) => ({
    provider: it.provider, endpoint: it.endpoint,
    price: it.price?.amount ? `$${it.price.amount.value} ${String(it.price.type ?? '').toLowerCase()}` : '?',
  }));
}
