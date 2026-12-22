/** Shared by the overseers' jobs in worker.yml (overseer-fix.ts, overseer-guard.ts). */
import { execFileSync, spawn, spawnSync } from 'node:child_process';

/** One Claude Code conversation with a fixed answer format. Each call continues it. */
export function askClaude<T>(o: { cwd: string; schema: object; tools: string; dirs: string[] }): (prompt: string) => T {
  let session: string | undefined;
  return (prompt) => {
    const args = ['-p', '--output-format', 'json', '--json-schema', JSON.stringify(o.schema), '--model', process.env.LLM_CODE_MODEL || 'opus', '--tools', o.tools, '--allowedTools', o.tools, ...o.dirs.flatMap((d) => ['--add-dir', d]), '--max-turns', '80', ...(session ? ['--resume', session] : [])];
    const r = spawnSync('claude', args, { cwd: o.cwd, input: prompt, encoding: 'utf8', timeout: 25 * 60_000, maxBuffer: 1 << 27 });
    const out = JSON.parse(r.stdout || '{}');
    const j = Array.isArray(out) ? out.find((x: any) => x.type === 'result') ?? {} : out;
    if (r.status !== 0 || j.is_error || !j.structured_output) throw new Error(`Claude: ${String(j.result ?? r.stderr).slice(-600)}`);
    session = j.session_id ?? session;
    return j.structured_output;
  };
}

/** Repo code a fix may have changed runs without our environment, and on GitHub's machines without network. */
function sandbox(cmd: string[], extra: Record<string, string> = {}): [string, string[], NodeJS.ProcessEnv] {
  const env = { PATH: process.env.PATH ?? '', HOME: '/tmp', ...extra };
  const full = process.env.GITHUB_ACTIONS ? ['sudo', 'unshare', '-n', 'sudo', '-u', process.env.USER || 'runner', 'env', '-i', ...Object.entries(env).map(([k, v]) => `${k}=${v}`), ...cmd] : cmd;
  return [full[0], full.slice(1), env];
}
export function sandboxed(cmd: string[], cwd: string, timeoutMin: number, extra?: Record<string, string>) {
  const [bin, args, env] = sandbox(cmd, extra);
  const r = spawnSync(bin, args, { cwd, env, encoding: 'utf8', timeout: timeoutMin * 60_000, maxBuffer: 1 << 26 });
  return { ok: r.status === 0, text: `${r.stdout ?? ''}${r.stderr ?? ''}${r.error ?? ''}`.slice(-4000) };
}
/** The same without blocking, to run several at once. */
export const sandboxedAsync = (cmd: string[], cwd: string, timeoutMin: number) => new Promise<{ ok: boolean; text: string }>((done) => {
  const [bin, args, env] = sandbox(cmd);
  const p = spawn(bin, args, { cwd, env, timeout: timeoutMin * 60_000 });
  let text = '';
  for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { text = (text + d).slice(-4000); });
  p.on('error', (e) => done({ ok: false, text: String(e) }));
  p.on('close', (code) => done({ ok: code === 0, text }));
});

export const gitIn = (cwd: string) => (...a: string[]) => execFileSync('git', a, { cwd, encoding: 'utf8', maxBuffer: 1 << 27 });
