import { randomUUID } from 'node:crypto';
import { db } from './db.js';

/**
 * Claude Duet standing in while the Claude plan limit is reached (owner, Dec 25 2026).
 * Duet can't be called from here, so it's a mailbox in worker_state:
 *   duet            { }                      Duet touches updated_at while it is on duty
 *   duet_job:<id>   { status: waiting|answered, prompt, schema, images, ..., answer }
 * The worker leaves one question, waits, checks the answer against the schema and carries on as usual. Duet
 * never touches posts, channels or code. With nobody on duty, or no good answer in time, the worker does
 * what it always did at the limit: the post goes back in line and AI work waits for the reset.
 */
const FRESH = 10 * 60_000;
const WAIT = Number(process.env.DUET_WAIT_MS || 12 * 60_000), POLL = Number(process.env.DUET_POLL_MS || 5000);
const MAX_WRONG = 2;
// a run may take 100 minutes in all (worker.yml) and the last video can need 40 of them after its final answer
const LAST = Date.now() + Number(process.env.DUET_MAX_MS || 50 * 60_000);
const KEY = 'duet_job:', BUCKET = 'videos';
/** These wait for the reset: they write code or change how channels are run. */
const NOT_FOR_DUET = ['inventor', 'strategist', 'overseer'];

let gaveUp = false; // Duet didn't answer once: leave it alone for the rest of this run
let swept = false;

/** Is Duet on duty? Never throws: any doubt means no. */
export async function duetOn(): Promise<boolean> {
  if (gaveUp || Date.now() > LAST) return false;
  try {
    const { data } = await db.from('worker_state').select('updated_at').eq('key', 'duet').maybeSingle();
    const at = Date.parse((data as { updated_at?: string } | null)?.updated_at ?? '');
    return Date.now() - at < FRESH;
  } catch { return false; }
}

export const duetMay = (agent?: string) => !NOT_FOR_DUET.includes(agent ?? '');

/** Questions left behind by a run that was stopped. Only one worker runs at a time, so all of them are old. */
async function sweep() {
  if (swept) return;
  swept = true;
  const { data } = await db.from('worker_state').select('key,value').like('key', `${KEY}%`);
  for (const r of (data ?? []) as { key: string; value: { files?: string[] } }[]) await drop(r.key, r.value?.files ?? []);
}
async function drop(key: string, files: string[]) {
  try { await db.from('worker_state').delete().eq('key', key); } catch { /* swept next time */ }
  if (files.length) try { await db.storage.from(BUCKET).remove(files); } catch { /* best effort */ }
}

/** Duet's answer, or null when there isn't a usable one. */
export async function askDuet<T>(q: { prompt: string; schema: Record<string, unknown>; system?: string; images?: string[]; web?: boolean; agent?: string }): Promise<T | null> {
  const id = randomUUID(), key = KEY + id, files: string[] = [];
  try {
    await sweep();
    const images: string[] = [];
    for (const [i, u] of (q.images ?? []).entries()) {
      const type = u.slice(5, u.indexOf(';')), path = `duet/${id}/${i + 1}.${type.split('/')[1]}`;
      const { error } = await db.storage.from(BUCKET).upload(path, Buffer.from(u.slice(u.indexOf(',') + 1), 'base64'), { contentType: type });
      if (error) throw new Error(error.message);
      files.push(path);
      images.push(db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl);
    }
    const job = { agent: q.agent ?? null, system: q.system ?? null, prompt: q.prompt, prompt_chars: q.prompt.length, schema: q.schema, images, web: !!q.web, files, asked_at: new Date().toISOString() };
    const put = async (extra: Record<string, unknown>) => {
      const { error } = await db.from('worker_state').upsert({ key, value: { ...job, ...extra }, updated_at: new Date().toISOString() });
      if (error) throw new Error(error.message);
    };
    await put({ status: 'waiting' });
    console.log(`[duet] asked Claude Duet (${q.agent ?? 'agent'}, ${images.length} image(s))`);
    let wrong = 0;
    for (const end = Math.min(Date.now() + WAIT, LAST); Date.now() < end;) {
      await new Promise((r) => setTimeout(r, POLL));
      const { data } = await db.from('worker_state').select('value').eq('key', key).maybeSingle();
      const v = (data as { value?: { status?: string; answer?: unknown } } | null)?.value;
      if (v?.status === 'declined') { console.log('[duet] Duet could not do this one'); break; }
      if (v?.status !== 'answered') continue;
      let answer = v.answer;
      if (typeof answer === 'string') try { answer = JSON.parse(answer); } catch { /* reported below */ }
      const problem = mismatch(answer, q.schema);
      if (!problem) return answer as T;
      console.log(`[duet] answer doesn't fit: ${problem}`);
      if (++wrong > MAX_WRONG) break;
      await put({ status: 'waiting', problem: `Your last answer didn't fit the schema: ${problem}` });
    }
  } catch (e) { console.error('[duet]', e instanceof Error ? e.message : e); } finally { await drop(key, files); }
  gaveUp = true;
  return null;
}

/** First way a value breaks a JSON schema (the parts our schemas use), or null. Claude Code checks this itself; Duet's answers are checked here. */
export function mismatch(v: any, s: any, at = 'answer'): string | null {
  if (!s || typeof s !== 'object') return null;
  const kind = v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v;
  if (s.type) {
    const types: string[] = [s.type].flat();
    if (!types.some((t) => t === kind || (t === 'integer' && Number.isInteger(v)))) return `${at} is ${kind}, expected ${types.join(' or ')}`;
  }
  if (s.enum && !s.enum.includes(v)) return `${at} must be one of ${JSON.stringify(s.enum).slice(0, 300)}`;
  if ('const' in s && v !== s.const) return `${at} must be ${JSON.stringify(s.const)}`;
  for (const k of ['anyOf', 'oneOf']) if (Array.isArray(s[k])) {
    const all = s[k].map((x: any) => mismatch(v, x, at));
    if (all.every(Boolean)) return all[0];
  }
  for (const x of s.allOf ?? []) { const m = mismatch(v, x, at); if (m) return m; }
  if (kind === 'number') {
    if (s.minimum != null && v < s.minimum) return `${at} is below ${s.minimum}`;
    if (s.maximum != null && v > s.maximum) return `${at} is above ${s.maximum}`;
  }
  if (kind === 'string') {
    if (s.minLength != null && v.length < s.minLength) return `${at} is too short`;
    if (s.maxLength != null && v.length > s.maxLength) return `${at} is longer than ${s.maxLength} characters`;
    if (s.pattern && !new RegExp(s.pattern).test(v)) return `${at} doesn't match ${s.pattern}`;
  }
  if (kind === 'array') {
    if (s.minItems != null && v.length < s.minItems) return `${at} needs at least ${s.minItems} items`;
    if (s.maxItems != null && v.length > s.maxItems) return `${at} may have at most ${s.maxItems} items`;
    if (s.items) for (let i = 0; i < v.length; i++) { const m = mismatch(v[i], s.items, `${at}[${i}]`); if (m) return m; }
  }
  if (kind === 'object') {
    for (const k of s.required ?? []) if (!(k in v)) return `${at}.${k} is missing`;
    for (const [k, x] of Object.entries(v)) {
      if (s.properties?.[k]) { const m = mismatch(x, s.properties[k], `${at}.${k}`); if (m) return m; }
      else if (s.additionalProperties === false) return `${at}.${k} isn't allowed`;
      else if (s.additionalProperties && typeof s.additionalProperties === 'object') { const m = mismatch(x, s.additionalProperties, `${at}.${k}`); if (m) return m; }
    }
  }
  return null;
}
