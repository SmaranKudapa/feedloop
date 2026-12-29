/**
 * The director's eyes: a tiny MCP server (stdio, no dependencies) that Claude Code starts next to the director (scripts/ithihasa-film.ts). It has two tools and no shell:
 *   see(moments)  draws those moments of the film.py on the desk and shows them
 *   check(shots)  runs those shots through the measurements (feet, hands, faces, stillness)
 * The film's code runs exactly as everywhere else: without network, as another user, without our environment (SEE_RUN is that command line).
 */
import { spawn } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

const desk = process.env.SEE_DESK, stage = process.env.SEE_STAGE, cmd = JSON.parse(process.env.SEE_RUN), max = Number(process.env.SEE_MAX || 80);
let n = 0, queue = Promise.resolve();
const dir = join(stage, 'see'); mkdirSync(dir, { recursive: true }); chmodSync(dir, 0o777);
const run = (args, min) => new Promise((done) => {
  copyFileSync(join(desk, 'film.py'), join(stage, 'see.py')); chmodSync(join(stage, 'see.py'), 0o644); for (const f of readdirSync(desk)) if (/^ch\d+\.py$/.test(f)) { copyFileSync(join(desk, f), join(stage, f)); chmodSync(join(stage, f), 0o644); }
  const full = [...cmd, join(stage, 'see.py'), ...args], p = spawn(full[0], full.slice(1), { cwd: stage, env: { PATH: process.env.PATH, HOME: '/tmp', ...JSON.parse(process.env.SEE_ENV || '{}') }, timeout: min * 60_000 }); let t = '';
  for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { t = (t + d).slice(-5000); }); p.on('error', (e) => done({ ok: false, t: String(e) })); p.on('close', (c) => done({ ok: c === 0, t: t.split('\n').filter((l) => !/fontconfig/i.test(l)).join('\n') || (c === null ? 'took too long' : '') }));
});
const text = (s, isError = false) => ({ content: [{ type: 'text', text: s }], isError });
async function call(name, a) {
  if (!existsSync(join(desk, 'film.py'))) return text('film.py does not exist yet.', true);
  if (++n > max) return text(`You have looked ${max} times; finish with what you know.`, true); const id = n;
  if (name === 'see') {
    const m = (a.moments ?? []).map(String).filter((x) => /^(\w+:)?\d+(\.\d+)?$/.test(x)).slice(0, 6); if (!m.length) return text('Give moments as shot:seconds, for example ["climb:1.2", "climb:2.4"].', true);
    const out = join(dir, `${id}.jpg`), r = await run(['look', out, ...m], 6); if (!r.ok || !existsSync(out)) return text(`It fails:\n${r.t}`, true);
    return { content: [{ type: 'text', text: `${m.join(', ')} (left to right, top to bottom)` }, { type: 'image', data: readFileSync(out).toString('base64'), mimeType: 'image/jpeg' }] };
  }
  const out = join(dir, `${id}.json`), r = await run(['check', out], 12); if (!r.ok || !existsSync(out)) return text(`It fails:\n${r.t}`, true);
  const j = JSON.parse(readFileSync(out, 'utf8')), want = new Set((a.shots ?? []).map(String)), f = j.findings.filter((x) => !want.size || want.has(x.shot)).slice(0, 30);
  return text(`The film runs ${j.seconds}s.\n${f.map((x) => `${x.must ? 'MUST' : 'maybe'} [${x.shot} ${x.at}s] ${x.text}${x.times > 1 ? ` (${x.times}x)` : ''}`).join('\n') || 'Nothing wrong.'}`);
}
const tools = [
  { name: 'see', description: 'Draws up to 6 moments of the film.py on your desk, as it is right now, and shows them to you big. Use it after every shot you write and after every change: write, look, fix, look again. 2 to 4 moments show a movement. Takes a few seconds. If the code fails you get the error.', inputSchema: { type: 'object', required: ['moments'], properties: { moments: { type: 'array', items: { type: 'string' }, description: 'shot:seconds, e.g. "climb:1.2". A shot must be in SHOTS.' } } } },
  { name: 'check', description: 'Measures the film.py on your desk: sliding feet, hands that do not reach, covered faces, stiff people, jumps, lines that do not fit. Takes about a minute.', inputSchema: { type: 'object', properties: { shots: { type: 'array', items: { type: 'string' }, description: 'only these shots (empty = all)' } } } },
];
const send = (o) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', ...o })}\n`);
createInterface({ input: process.stdin }).on('line', (l) => {
  let q; try { q = JSON.parse(l); } catch { return; } if (q.id === undefined) return;
  if (q.method === 'initialize') return send({ id: q.id, result: { protocolVersion: q.params?.protocolVersion ?? '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'studio', version: '1' } } });
  if (q.method === 'tools/list') return send({ id: q.id, result: { tools } });
  if (q.method === 'ping') return send({ id: q.id, result: {} });
  if (q.method === 'tools/call') { queue = queue.then(() => call(q.params.name, q.params.arguments ?? {})).then((r) => send({ id: q.id, result: r }), (e) => send({ id: q.id, result: text(String(e), true) })); return; }
  send({ id: q.id, error: { code: -32601, message: 'unknown method' } });
});
