/**
 * The `film` job of .github/workflows/worker.yml: makes one Ithihasa film from its brief (src/ithihasa/film.ts).
 *   narrator -> director (Claude writes ithihasa/GUIDE.md-style film.py, sees contact sheets and measurements, fixes) -> critic
 *   (a separate Claude, compares with the film the owner approved) -> real frames, music, final video.
 * This job has no database or platform keys. The film's code is written by Claude, so it runs without network, as another
 * user, without our environment.   usage: tsx scripts/ithihasa-film.ts <brief.json> <out dir>
 */
import { spawn, execFileSync } from 'node:child_process';
import { chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { FilmBrief } from '../src/ithihasa/film.js';
import { scriptText } from '../src/ithihasa/plan.js';

const [briefPath, outDir] = process.argv.slice(2).map((p) => resolve(p));
const brief = JSON.parse(readFileSync(briefPath, 'utf8')) as FilmBrief, plan = brief.plan;
const CH = brief.chapter, WIDE = !!CH || !!brief.cover, REF = WIDE ? 'reference-wide.jpg' : 'reference.jpg'; // a chapter of a weekly episode is wide and has its own bar
if (brief.recut) { mkdirSync(outDir, { recursive: true }); writeFileSync(join(outDir, 'result.json'), JSON.stringify({ post: brief.post, ok: true })); console.log('Nothing to film: the finished chapters are cut together next.'); process.exit(0); }
const HOME_KIT = resolve('ithihasa'), T0 = Date.now(), min = () => (Date.now() - T0) / 60_000;
const DIRECT_UNTIL = Number(process.env.DIRECT_UNTIL_MIN || 255), LOOKS = Number(process.env.MAX_LOOKS || 14), BAR = 8, DRAW_MAX = Number(process.env.DRAW_MAX_MIN || 55);
/** What a film may cost, in the CLI's own weight (a whole Moo News video is about 3.5). Past it, the film is finished with what it has; a second try starts from nearly finished work. */
const BUDGET = Number(process.env.FILM_BUDGET || (brief.try > 1 ? 30 : 45)), sofar = new Map<string, number>(); let spent = 0;
const desk = join(tmpdir(), 'desk'), pub = join(tmpdir(), 'stage'); // desk: what the director sees; stage: where the film runs
for (const d of [outDir, desk, pub]) { mkdirSync(d, { recursive: true }); }
chmodSync(pub, 0o777);
const KIT = join(pub, 'kit'); rmSync(KIT, { recursive: true, force: true }); cpSync(HOME_KIT, KIT, { recursive: true, filter: (p) => !/__pycache__/.test(p) }); // the film's own user can't see our folders
const notes: string[] = [], usage: any[] = [], note = (s: string) => { const l = `[${min().toFixed(0)} min] ${s}`; console.log(l); notes.push(l); writeFileSync(join(outDir, 'log.md'), notes.join('\n')); };

// ---- running the film's code, locked away
const ENV: Record<string, string> = { PATH: process.env.PATH ?? '', HOME: '/tmp', SAY: join(pub, 'say'), PYTHONDONTWRITEBYTECODE: '1', NUMBA_CACHE_DIR: '/tmp/ithihasa-numba', ...(WIDE ? { FILM: 'wide', TAIL: '2' } : {}), LD_LIBRARY_PATH: process.env.LD_LIBRARY_PATH ?? '' };
const locked = (cmd: string[], ENV_ = ENV) => process.env.GITHUB_ACTIONS ? ['sudo', 'unshare', '-n', 'sudo', '-u', 'nobody', 'env', '-i', ...Object.entries(ENV_).map(([k, v]) => `${k}=${v}`), ...cmd] : cmd;
function run(cmd: string[], timeoutMin: number, cwd = pub, env = ENV): Promise<{ ok: boolean; text: string }> {
  const full = locked(cmd, env);
  return new Promise((done) => { const p = spawn(full[0], full.slice(1), { cwd, env, timeout: Math.round(timeoutMin * 60_000) }); let text = ''; for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { text = (text + d).slice(-6000); }); p.on('error', (e) => done({ ok: false, text: String(e) })); p.on('close', (c) => done({ ok: c === 0, text: text.split('\n').filter((l) => !/fontconfig/i.test(l)).join('\n') || (c === null ? 'took too long' : '') })); });
}
const studio = (args: string[], m = 20) => run(['python3', join(KIT, 'studio.py'), join(pub, 'film.py'), ...args], m);

// ---- Claude
class PlanLimit extends Error {}
/** The director can look at any moment of its film while it works (scripts/ithihasa-see.mjs): two tools, no shell. */
const EYES = join(tmpdir(), 'eyes.json'), SEE = 'mcp__studio__see,mcp__studio__check';
writeFileSync(EYES, JSON.stringify({ mcpServers: { studio: { command: process.execPath, args: [resolve('scripts/ithihasa-see.mjs')], env: { PATH: process.env.PATH ?? '', SEE_DESK: desk, SEE_STAGE: pub, SEE_RUN: JSON.stringify(locked(['python3', join(KIT, 'studio.py')])), SEE_ENV: JSON.stringify(ENV) } } } }));
async function claude<T>(o: { prompt: string; schema: object; session?: string; tools: string; cwd: string; system?: string; eyes?: boolean | string }): Promise<{ out: T; session: string }> {
  const args = ['-p', '--output-format', 'json', '--json-schema', JSON.stringify(o.schema), '--model', process.env.LLM_CODE_MODEL || 'opus', '--tools', o.tools, '--allowedTools', o.eyes ? `${o.tools},${SEE}` : o.tools, ...(o.eyes ? ['--mcp-config', typeof o.eyes === 'string' ? o.eyes : EYES, '--strict-mcp-config'] : []), '--max-turns', o.eyes ? '260' : '120', ...(o.system && !o.session ? ['--append-system-prompt', o.system] : []), ...(o.session ? ['--resume', o.session] : [])];
  for (let go = 0; ; go++) {
    const r = await new Promise<{ code: number | null; o: string; e: string }>((done) => { const p = spawn('claude', args, { cwd: o.cwd, env: { ...process.env, CLAUDE_CODE_MAX_OUTPUT_TOKENS: '64000', MCP_TOOL_TIMEOUT: '780000', MAX_MCP_OUTPUT_TOKENS: '60000' }, timeout: Math.round(Math.max(15, Math.min(o.eyes ? 100 : 50, DIRECT_UNTIL + 40 - min())) * 60_000) /* whole milliseconds, or node refuses: Dec 30 2026 this ended a film after four hours */ }); let a = '', b = ''; p.stdout.on('data', (d) => { a += d; }); p.stderr.on('data', (d) => { b = (b + d).slice(-3000); }); p.on('error', (e) => done({ code: 1, o: a, e: String(e) })); p.on('close', (code) => done({ code, o: a, e: b })); p.stdin.end(o.prompt); });
    let j: any = {}; try { const x = JSON.parse(r.o || '{}'); j = Array.isArray(x) ? x.find((q: any) => q.type === 'result') ?? {} : x; } catch { /* not json */ }
    const said = String(j.result ?? r.e ?? '').slice(-600); if (j.usage) {
      // total_cost_usd is the running total of the whole session when it is resumed: count only what this call added
      const id = String(j.session_id ?? o.session ?? go), total = Number(j.total_cost_usd ?? 0), had = sofar.get(id) ?? 0, added = total >= had ? total - had : total; sofar.set(id, total); spent += added; usage.push({ in: j.usage.input_tokens, cached: j.usage.cache_read_input_tokens, wrote: j.usage.cache_creation_input_tokens, out: j.usage.output_tokens, equiv: added, turns: j.num_turns }); writeFileSync(join(outDir, 'usage.json'), JSON.stringify(usage)); }
    if (/hit your .*limit|usage limit|rate limit|limit reached/i.test(said) && !j.structured_output) throw new PlanLimit(said);
    if (j.structured_output) return { out: j.structured_output, session: j.session_id ?? o.session! };
    if (go >= 1) throw new Error(`Claude: ${said || 'no answer'}`);
    if (j.session_id) { const k = args.indexOf('--resume'); if (k >= 0) args[k + 1] = j.session_id; else args.push('--resume', j.session_id); }
  }
}
const obj = (properties: Record<string, any>) => ({ type: 'object', required: Object.keys(properties), properties }), list = (items: object, description = '') => ({ type: 'array', items, description }), str = (description: string) => ({ type: 'string', description });
const answer = obj({ done: { type: 'boolean', description: 'true only when you looked at every shot and nothing is left to improve' }, changed: list({ type: 'string' }, 'shots you changed this time (all of them the first time)'), look: list({ type: 'string' }, 'up to 9 moments you want to see big next time, as shot:seconds'), thumb: str('the best single moment for the thumbnail, as shot:seconds'), note: str('what you did and what still bothers you, 1-3 sentences') });
type Answer = { done: boolean; changed: string[]; look: string[]; thumb: string; note: string };
const verdict = obj({ score: { type: 'number', description: '0-10. The reference film is an 8. Be strict: 8 only if you would be as proud of this one' }, must_fix: list(obj({ shot: str('shot name'), at: { type: 'number', description: 'seconds into the shot' }, what: str('what is wrong and what it should look like') }), 'everything a viewer would call broken, unclear, ugly, empty or dull; empty if nothing'), better: list({ type: 'string' }, 'the 3 changes that would lift it the most'), best: str('the best moment') });
type Verdict = { score: number; must_fix: { shot: string; at: number; what: string }[]; better: string[]; best: string };

// ---- the pictures and measurements of the current film
interface Look { error?: string; sheets: string[]; stills?: string; findings: any[]; report?: any }
let done_ = { looks: 0, critics: 0 };
let round = 0;
/** What earlier tries of this same film spent, and how often each measured fault was shown to the director. Kept in progress.json, next to film.py. */
let past = { min: 0, looks: 0, critics: 0, seen: {} as Record<string, number> };
const TOTAL = Number(process.env.FILM_TOTAL_MIN || 330); // minutes of directing for one film, over all its tries
const WAIVE = new Set(['through', 'air hit', 'reach', 'body', 'slides', 'floats', 'pops']);
async function look(changed: string[] | null, stills: string[]): Promise<Look> {
  round++; copyFileSync(join(desk, 'film.py'), join(pub, 'film.py')); chmodSync(join(pub, 'film.py'), 0o644); const dir = join(pub, `look${round}`); mkdirSync(dir); chmodSync(dir, 0o777);
  const t = await studio(['time'], 3); if (!t.ok) return { error: t.text, sheets: [], findings: [] };
  const only = changed?.length ? changed.join(',') : '', [a, b, c] = await Promise.all([studio(['shots', join(dir, 'shots'), only], 25), studio(['check', join(dir, 'report.json')], 30), stills.length ? studio(['look', join(dir, 'stills.jpg'), ...stills.slice(0, 9)], 10) : Promise.resolve({ ok: true, text: '' })]);
  if (!a.ok || !b.ok) return { error: (a.ok ? b : a).text, sheets: [], findings: [] };
  const see = join(desk, 'look'); rmSync(see, { recursive: true, force: true }); cpSync(dir, see, { recursive: true }); const report = JSON.parse(readFileSync(join(dir, 'report.json'), 'utf8'));
  if (CH && (report.seconds < CH.sec.min - 1 || report.seconds > CH.sec.max + 0.5)) report.findings.unshift({ must: true, shot: 'length', at: 0, text: `the chapter runs ${report.seconds}s and has to run ${CH.sec.min} to ${CH.sec.max}s: ${report.seconds < CH.sec.min ? 'let more happen (new shots, more action and reaction), don\'t stretch what is there' : 'tighten or drop the weakest shots'}` });
  // the measuring can be wrong. A fault that the director has been shown three times and left as it is no longer holds up the film (Dec 31 2026: 23 wing beats kept one going round for six hours)
  for (const f of report.findings) if (f.must && WAIVE.has(f.kind)) { const k = `${f.shot}|${f.kind}|${f.who}`, n = past.seen[k] = (past.seen[k] ?? 0) + 1; if (n > 3) { f.must = false; f.text += ' (shown before, the director judged it by eye)'; } }
  return { sheets: existsSync(join(see, 'shots')) ? readdirSync(join(see, 'shots')).sort().map((f) => `look/shots/${f}`) : [], stills: stills.length && c.ok ? 'look/stills.jpg' : undefined, findings: report.findings, report };
}
const said = (L: Look) => L.findings.length ? `MEASURED (exact; "must" ones are real faults, the others you judge by eye):\n${L.findings.slice(0, 40).map((f: any) => `- ${f.must ? 'MUST' : 'maybe'} [${f.shot} ${f.at}s] ${f.text}${f.times > 1 ? ` (${f.times}x)` : ''}`).join('\n')}` : 'MEASURED: nothing wrong with feet, hands, faces, timing.';

// ================================================================= the thumbnail
interface CoverIdea { shot: string; words: string; why: string }
/** Three thumbnails, drawn with the same kit and the film's own people and things, judged by somebody who only sees them. Saved best first: cover1.png .. cover3.png, covers.json. */
async function covers(about: { series: string; part: number; label?: string; hook: string; story: string }, films: { name: string; py: string; jpg?: string }[]): Promise<number> {
  note('The thumbnail.'); const fixed = WIDE ? `Episode ${about.part}` : about.label; // the owner's words: the series and the episode or the verse
  const cd = join(tmpdir(), 'cover-desk'), cs = join(tmpdir(), 'cover-stage'); for (const d of [cd, cs]) { rmSync(d, { recursive: true, force: true }); mkdirSync(d, { recursive: true }); } chmodSync(cs, 0o777);
  cpSync(KIT, join(cd, 'kit'), { recursive: true, filter: (p) => !/__pycache__|\.ttf$|voice\.ts$|_score\.py$/.test(p) }); for (const f of ['GUIDE.md', 'reference-cover.jpg']) copyFileSync(join(KIT, f), join(cd, f));
  for (const f of films) { for (const to of [cd, cs]) { copyFileSync(f.py, join(to, `${f.name}.py`)); chmodSync(join(to, `${f.name}.py`), 0o644); } if (f.jpg && existsSync(f.jpg)) copyFileSync(f.jpg, join(cd, `${f.name}.jpg`)); }
  const env = { ...ENV, SAY: '' }, eyes = join(tmpdir(), 'eyes-cover.json'), draw = (args: string[], m: number) => { copyFileSync(join(cd, 'film.py'), join(cs, 'film.py')); chmodSync(join(cs, 'film.py'), 0o644); return run(['python3', join(KIT, 'studio.py'), join(cs, 'film.py'), ...args], m, cs, env); };
  writeFileSync(eyes, JSON.stringify({ mcpServers: { studio: { command: process.execPath, args: [resolve('scripts/ithihasa-see.mjs')], env: { PATH: process.env.PATH ?? '', SEE_DESK: cd, SEE_STAGE: cs, SEE_MAX: '30', SEE_RUN: JSON.stringify(locked(['python3', join(KIT, 'studio.py')], env)), SEE_ENV: JSON.stringify(env) } } } }));
  const idea = obj({ covers: list(obj({ shot: str('its function name'), words: str('the words on it'), why: str('the question it puts in a stranger\'s head, one sentence') }), 'the three thumbnails'), note: str('what you did') });
  const ask = `Draw the THUMBNAIL of a film of "${brief.channel}": "${brief.title}"${about.series ? ` (${about.series}, part ${about.part})` : ''}. ${WIDE ? 'It is wide (1920x1080), for the front page of YouTube, mostly seen on a phone, about as big as a thumb, between twenty others.' : 'It is the cover of a Short (1080x1920), seen small in a grid on the channel page and in search.'}
Read GUIDE.md ("Thumbnails" first), look at reference-cover.jpg (the quality the owner approved) and read kit/films/cover_stay.py, kit/films/cover_bhim.py and kit/films/cover_verse.py. ${films.map((f) => `${f.name}.py and ${f.name}.jpg`).join(', ')}: the finished film. Use ITS people, clothes, creatures and places: from ${films[0].name} import ...

THE FILM
${about.story.slice(0, 14000)}

Think of ten pictures first. Then draw the three best as three shots of one second in film.py: SHOTS = [(1., name_a), (1., name_b), (1., name_c)], no score, no spoken lines. Three really different ideas: another moment, another face${fixed ? '' : ', other words'}. Every one is a picture of its own, staged for this, not a frame of the film. Look at each with see at .5 until it is as strong as the reference. The rules that matter most:
- ONE face with ONE big feeling, close (the head at least a quarter of the height), and ONE danger, wonder or absurd thing, huge. Nothing else.
- Somebody who knows nothing sees in half a second that something impossible is happening, and wants to know why or what then. It never shows how it ends.
- It is honest: this really happens in the film. Gods and saints look dignified, nobody's wound or dead body is shown.
${WIDE ? `- The words are the owner's and always the same, on all three: cover(c, ${JSON.stringify([about.series, `Episode ${about.part}`])}, <the free part of the picture>, key='Episode'). Nothing else is written on it, so the PICTURE alone has to make people curious. In "words" you answer "${about.series} / Episode ${about.part}".` : about.label ? `- The words are the owner's and always the same, on all three: cover(c, ${JSON.stringify([...about.series.split(' '), about.label])}, <the free part of the picture>, key=${JSON.stringify(about.label.split(' ')[0])}). Nothing else is written on it, so the PICTURE alone has to make people curious. In "words" you answer "${about.series} / ${about.label}".` : `- cover(c, [...]): one to four words in all, big, that add something to the title "${brief.title}" instead of repeating it.`} Never over a face or a hand that matters.
- Strong difference between the figure and what is behind it (tone, glow, ray help), two or three main colours, no small details.${WIDE ? ' The bottom right corner stays unimportant: YouTube writes the length there.' : ' Nothing important in the lowest quarter or at the very top.'}`;
  const who = 'You make the thumbnails people cannot scroll past, for films their makers are proud of. You draw with code, and you look at your own picture small before you call it done.';
  let a = await claude<{ covers: CoverIdea[]; note: string }>({ prompt: ask, schema: idea, tools: 'Read,Edit,Write,Glob,Grep', cwd: cd, system: who, eyes }), C: CoverIdea[] = [], best: { order: number[]; score: number } | null = null; note(`Thumbnails: ${a.out.covers.map((x) => `"${x.words}"`).join(', ')}`);
  const verdictOf = obj({ order: list({ type: 'number' }, 'the numbers of the thumbnails, best first (1 = first)'), score: { type: 'number', description: '0-10 for the best one; the reference is an 8' }, must_fix: list({ type: 'string' }, 'what is wrong, with the number of the thumbnail and what it should look like; empty if nothing') });
  for (let go = 0; ; go++) {
    const drawn: CoverIdea[] = []; let err = '';
    for (const [k, x] of a.out.covers.slice(0, 3).entries()) { const f = join(cs, `n${k + 1}.png`), r = /^\w+$/.test(x.shot) ? await draw(['still', f, `${x.shot}:.5`], 6) : { ok: false, text: `"${x.shot}" is not a function name` }; if (r.ok && existsSync(f)) drawn.push(x); else err += `${x.shot}: ${r.text.slice(-1200)}\n`; if (r.ok && drawn.length !== k + 1) copyFileSync(f, join(cs, `n${drawn.length}.png`)); }
    if (!drawn.length) { if (go >= 2) throw new Error(`the thumbnails fail: ${err.slice(-300)}`); a = await claude({ prompt: `They fail:\n${err}\nFix film.py and answer again.`, schema: idea, tools: 'Read,Edit,Write,Glob,Grep', cwd: cd, system: who, eyes, session: a.session }); continue; }
    // the judge sees each one large, and small on white and on black, the way it is really met
    const jd = join(tmpdir(), `judge${go}`); mkdirSync(jd); copyFileSync(join(KIT, 'reference-cover.jpg'), join(jd, 'reference.jpg'));
    drawn.forEach((_, k) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(cs, `n${k + 1}.png`), '-filter_complex', WIDE ? '[0]split=3[a][b][c];[a]scale=960:540,setsar=1[A];[b]scale=168:94,pad=300:270:66:88:white,setsar=1[B];[c]scale=168:94,pad=300:270:66:88:black,setsar=1[C];[B][C]vstack[D];[A][D]hstack' : '[0]split=3[a][b][c];[a]scale=540:960,setsar=1[A];[b]scale=120:213,pad=240:480:60:130:white,setsar=1[B];[c]scale=120:213,pad=240:480:60:130:black,setsar=1[C];[B][C]vstack[D];[A][D]hstack', '-frames:v', '1', '-q:v', '3', join(jd, `${k + 1}.jpg`)]));
    const v = (await claude<{ order: number[]; score: number; must_fix: string[] }>({ prompt: `Read reference.jpg (three thumbnails the owner approved) and ${drawn.map((_, k) => `${k + 1}.jpg`).join(', ')}: ${drawn.length} possible thumbnails for "${brief.title}", each large and, at the right, as small as people really see it.\nWhat the film is about: ${about.story.slice(0, 700)}\n\nWhich one would a stranger tap, and which last? Judge the small ones first: is it clear in half a second who and what, can the words be read, does it make you want to know? Then the large ones for faults: a hidden or cut-off face, words over a face, hands that hold nothing, broken bodies, a thing nobody can name, an empty or muddy picture, colours that melt together, the ending given away, a god or saint made ridiculous${fixed ? `, any words other than "${about.series}" and "${fixed}" (those two are the owner's rule, so do not judge the words themselves, only whether they can be read)` : ', words that only repeat the title'}. ${drawn.map((x, k) => `${k + 1}: "${x.words}"`).join(', ')}.`, schema: verdictOf, tools: 'Read', cwd: jd, system: 'You choose thumbnails for a living. You are strict and you say exactly what is wrong.' })).out;
    note(`Thumbnail judge: ${v.score}/10${v.must_fix.length ? `, ${v.must_fix.length} to fix` : ''}.`);
    const order = [...new Set(v.order.map((x) => Math.round(x)).filter((x) => x >= 1 && x <= drawn.length))]; for (let k = 1; k <= drawn.length; k++) if (!order.includes(k)) order.push(k);
    if (!best || v.score > best.score) { best = { order, score: v.score }; C = order.map((k) => drawn[k - 1]); order.forEach((k, i) => copyFileSync(join(cs, `n${k}.png`), join(outDir, `cover${i + 1}.png`))); for (let k = drawn.length + 1; k <= 3; k++) rmSync(join(outDir, `cover${k}.png`), { force: true }); const secret = process.env.CLAUDE_CODE_OAUTH_TOKEN, text = JSON.stringify(C); if (secret && text.includes(secret)) throw new Error('the answer contains a key'); writeFileSync(join(outDir, 'covers.json'), text); }
    if ((v.score >= 8 && !v.must_fix.length) || go >= 2 || min() > 300) break;
    a = await claude({ prompt: `Somebody who chooses thumbnails for a living gives the best one ${v.score}/10 (the bar is 8).\nTO FIX:\n${v.must_fix.map((x) => `- ${x}`).join('\n') || '- stronger, simpler, clearer when tiny'}\nFix it in film.py, replace a weak idea with a better one, look at each with see, and answer again.`, schema: idea, tools: 'Read,Edit,Write,Glob,Grep', cwd: cd, system: who, eyes, session: a.session });
  }
  return C.length;
}
// every chapter of an episode is finished: this job draws only its thumbnail
if (brief.cover) {
  try {
    const films: { name: string; py: string; jpg?: string }[] = [];
    for (const b of brief.cover.before) { const d = join(tmpdir(), `ch${b.i + 1}`); mkdirSync(d, { recursive: true }); execFileSync('curl', ['-sSfL', '-o', join(d, 's.tgz'), b.state]); execFileSync('tar', ['-xzf', join(d, 's.tgz'), '-C', d]); films.push({ name: `ch${b.i + 1}`, py: join(d, 'film.py'), jpg: join(d, 'sheet.jpg') }); }
    if (!films.length) throw new Error('no finished chapters came with it'); const n = await covers(brief.cover, films); writeFileSync(join(outDir, 'result.json'), JSON.stringify({ post: brief.post, ok: n > 0, minutes: Math.round(min()) }));
  } catch (e) { const limit = e instanceof PlanLimit; note(`${limit ? 'Claude plan limit' : 'Failed'}: ${e instanceof Error ? e.message : e}`); writeFileSync(join(outDir, 'result.json'), JSON.stringify({ post: brief.post, ok: false, limit, error: String(e instanceof Error ? e.message : e).slice(0, 800), minutes: Math.round(min()) })); }
  process.exit(0);
}
// ================================================================= the film
try {
  // 1. the desk
  cpSync(KIT, join(desk, 'kit'), { recursive: true, filter: (p) => !/__pycache__|\.ttf$|voice\.ts$|_score\.py$/.test(p) }); for (const f of ['GUIDE.md', 'reference.jpg', ...(WIDE ? ['reference-wide.jpg'] : [])]) copyFileSync(join(KIT, f), join(desk, f)); writeFileSync(join(desk, 'plan.json'), JSON.stringify(plan, null, 1));
  if (brief.resume) try { execFileSync('curl', ['-sSfL', '-o', join(tmpdir(), 'resume.tgz'), brief.resume]); execFileSync('tar', ['-xzf', join(tmpdir(), 'resume.tgz'), '-C', desk]); note('Going on from the last try.'); } catch (e) { note(`Could not fetch the last try: ${e}`); }
  // what the tries before this one already spent: a film that a plan limit interrupts goes on, it does not start its rounds anew
  if (existsSync(join(desk, 'progress.json'))) try { past = { ...past, ...JSON.parse(readFileSync(join(desk, 'progress.json'), 'utf8')) }; note(`Before this: ${past.min.toFixed(0)} minutes, ${past.looks} looks, ${past.critics} critics.`); } catch { /* begins at nothing */ }
  // the finished chapters of this episode: their code (ch1.py, ...) can be imported, their pictures show how everybody looks
  const earlier: string[] = [];
  for (const b of CH?.before ?? []) try {
    const d = join(tmpdir(), `ch${b.i + 1}`), n = `ch${b.i + 1}`; mkdirSync(d, { recursive: true }); execFileSync('curl', ['-sSfL', '-o', join(d, 's.tgz'), b.state]); execFileSync('tar', ['-xzf', join(d, 's.tgz'), '-C', d]);
    for (const to of [desk, pub]) { copyFileSync(join(d, 'film.py'), join(to, `${n}.py`)); chmodSync(join(to, `${n}.py`), 0o644); } if (existsSync(join(d, 'sheet.jpg'))) copyFileSync(join(d, 'sheet.jpg'), join(desk, `${n}.jpg`)); earlier.push(n);
  } catch (e) { note(`Could not fetch chapter ${b.i + 1}: ${e}`); }
  // the library: everything the channel has drawn before, by name (kit/library.py). What the script names of it has to be used: the check looks for it
  let shelf: Record<string, { kind: string; about: string; use: string; pic: string; film: string }> = {}; const need = brief.library?.need ?? [];
  if (brief.library) {
    // without it people would look different: then the film waits instead
    const f = join(tmpdir(), 'library.tgz'); execFileSync('curl', ['-sSfL', '--retry', '4', '--retry-all-errors', '-o', f, brief.library.url]);
    for (const to of [desk, pub]) { const d = join(to, 'library'); mkdirSync(d, { recursive: true }); execFileSync('tar', ['-xzf', f, '-C', d, '--no-same-owner']); writeFileSync(join(d, 'need.json'), JSON.stringify(need)); const all = JSON.parse(readFileSync(join(d, 'index.json'), 'utf8')); for (const [k, x] of Object.entries(all) as any) if (x.module === brief.library.me) delete all[k]; writeFileSync(join(d, 'index.json'), JSON.stringify(all, null, 1)); execFileSync('chmod', ['-R', 'a+rX', d]); }
    shelf = JSON.parse(readFileSync(join(desk, 'library', 'index.json'), 'utf8')); note(`Library: ${Object.keys(shelf).length} things, ${need.length} of them in this film.`);
  }
  // 2. the narrator (slow: 20 to 75 minutes for the gentle voice), while the director already starts on the pictures? No: shot lengths follow the voice.
  const say = join(desk, 'say');
  // only what changed is spoken: a line keeps its recording while its words and its acting stay the same. Recordings that were made with effects (before Dec 30 2026) are all made anew
  const old = existsSync(join(say, 'say.json')) ? JSON.parse(readFileSync(join(say, 'say.json'), 'utf8')) : null, same = (a: any, b: any) => a && b && (a.raw ?? a.text) === (b.raw ?? b.text) && (a.how ?? '') === (b.how ?? '') && (a.mood ?? 'calm') === (b.mood ?? 'calm');
  if (!old?.pure || old.lines.length !== plan.lines.length || plan.lines.some((l: any, i: number) => !same(l, old.lines[i]))) {
    note(old?.pure ? 'Some lines are spoken again.' : 'The narrator speaks.'); if (old) brief.problems = ['Lines were spoken anew, so their lengths changed: fit the shots to SPOKEN LINES, nothing else.', ...(brief.problems ?? [])];
    writeFileSync(join(desk, 'lines.json'), JSON.stringify({ voice: brief.voice, speed: brief.speed, sounds: Object.fromEntries((plan.sounds ?? []).map((s: any) => [s.word.toLowerCase(), s.hindi])), speakers: plan.speakers, lines: plan.lines }));
    const fresh = join(desk, 'say-new'), v = await new Promise<number | null>((done) => { const e: NodeJS.ProcessEnv = { ...process.env }; delete e.CLAUDE_CODE_OAUTH_TOKEN; const p = spawn('npx', ['tsx', 'ithihasa/voice.ts', join(desk, 'lines.json'), fresh, ...(old?.pure ? [say] : [])], { env: e, stdio: 'inherit', timeout: 100 * 60_000 }); p.on('close', done); });
    if (v !== 0) throw new Error('The narrator failed.'); const j = JSON.parse(readFileSync(join(fresh, 'say.json'), 'utf8')); for (const f of readdirSync(fresh)) if (f !== 'say.json' && f !== j.wav) rmSync(join(fresh, f), { recursive: true });
    rmSync(say, { recursive: true, force: true }); cpSync(fresh, say, { recursive: true }); rmSync(fresh, { recursive: true });
  }
  cpSync(say, join(pub, 'say'), { recursive: true }); const spoken = JSON.parse(readFileSync(join(say, 'say.json'), 'utf8')).lines as { text: string; dur: number; who?: string; how?: string }[]; note(`Narration: ${spoken.reduce((m, l) => m + l.dur, 0).toFixed(1)}s in ${spoken.length} lines.`);
  // 3. the director
  const dir0 = `You direct one film for "${brief.channel}": "${brief.title}". Your desk is this folder. Read GUIDE.md completely, look at ${WIDE ? 'reference-wide.jpg and reference.jpg, read kit/films/eye.py (the wide sample) and kit/films/bhim.py' : 'reference.jpg, read kit/films/bhim.py'} (the film the owner loved), kit/films/settings.py (what a place can be) and, if anybody fights, kit/films/karna.py (what a battle can be), and look things up in kit/*.py as you need them (signatures!). kit/ is read-only: everything you make goes into film.py.
${CH ? `
THIS IS CHAPTER ${CH.i + 1} OF ${CH.n} OF A WEEKLY EPISODE, IN WIDE PICTURE (1920x1080): "${CH.title}"
The whole episode:
${CH.outline}
Where: ${CH.where}. What changes for the hero: ${CH.change}. The question that keeps people watching: ${CH.question}
This chapter's own bold way of looking: ${CH.view}
Colours and light of the episode: ${CH.look}. The object that keeps returning: ${CH.motif}. The running joke: ${CH.joke}. The grand scene: ${CH.set_piece}
It runs ${CH.sec.min} to ${CH.sec.max} seconds, never shorter and never longer (the owner set the length of the episode). The characters act it out: they speak with their own voices, the narrator now and then, and where no line is given the pictures tell it alone, with only sounds and music: give those stretches your best acting, noises and music, and never fill them by letting a line run over. Whoever speaks is seen, big enough to read their face, acting the line with body and hands; cut to whoever listens and see it land. Fill the time with more happening: more detail in what people do, reactions, a place seen from new sides, one more beat of the joke or the danger. Never with waiting, slow pans or repeats. Something changes at least every 20 seconds. ${CH.i ? 'No title in this chapter; begin right on the picture the last one ended on, or on its opposite.' : 'Chapter 1 opens in the middle of the action, without a word: 4 to 5 seconds in which the most gripping moment is already going on, with the place and the people who matter in it, the music, and the title card over nobody\'s face, shown only there (the series, the episode number and the title in big letters). The next shots push that moment further. Nobody may be able to click away in the first 20 seconds.'} ${CH.i === CH.n - 1 ? 'It ends the episode: pay off the object, the joke and the lesson. If the plan ends on a cliffhanger or a hook, build that last picture up and cut at its highest point, with the music breaking off or holding one note; otherwise let the last picture breathe for a few seconds.' : 'It ends on its question: no fade to black, no goodbye.'}
${earlier.length ? `Chapters already made: ${earlier.map((x) => `${x}.py and ${x}.jpg`).join(', ')}. Look at their pictures and read their code first. The same people wear the same things, the same places look the same, and whatever they drew specially (a prop, a creature, a costume, a place) and that is not in the library, you import instead of building it again: from ch1 import mask. Do not repeat a view, a joke or a composition they used.` : 'You set the look for the chapters after you: put every special prop, person or place into its own function or constant at the top of film.py, so they can import it.'}
Never restrict yourself. The wide picture can hold two events at once, a tiny person in an enormous place, a journey from one side to the other, several pictures side by side. Use at least five clearly different ways of looking in this chapter (GUIDE.md, "The wide picture"), invent at least one that is in neither sample, and never look the same way twice in a row.
` : ''}${brief.looks ? `
THE CHANNEL SO FAR: viewers know these people, places and things. They look exactly like this again:\n${brief.looks}\n` : ''}
THE LIBRARY keeps the channel free of continuity errors. The owner wants none at all: not in a face, a jewel, a prop, a building, a tree.
${need.length ? `In this film you MUST use what exists, never draw it again (from library import get; GUIDE.md, "The library"). Look at the pictures first:\n${need.map((k) => `- get(${JSON.stringify(k)}): ${shelf[k]?.about} Use: ${shelf[k]?.use} Picture: library/${shelf[k]?.pic}`).join('\n')}` : 'Nothing the script names is in it yet.'}
${Object.keys(shelf).length ? 'library/index.json lists everything there is; look there before you make any person, place or thing of your own.' : ''}
Whatever you draw new that has a name or could come back (a person that is not in WHO, a place as this story has it, a special thing) goes into its own constant or function at the top of film.py and into LIBRARY, once. Inside this film the same place is the same function with the same values in every shot; only the camera, the light and what happens there change.
THE FILM
${plan.story}
Hero: ${plan.hero}. Wants: ${plan.wants}. At stake: ${plan.stakes}.
Lesson: ${plan.lesson}
Funny: ${plan.comedy}
Spectacle: ${plan.spectacle.join(' | ')}
Ends on: ${plan.ends_on}
Title on screen: ${CH && !CH.i && plan.series ? `the episode card, exactly this: episode(c, ${JSON.stringify(plan.series.title)}, ${plan.series.part}, ${JSON.stringify(plan.title_card)}, a, t)` : plan.title_card.join(' / ') || '(none in this chapter)'}

SPOKEN LINES (number, exact length; a line may run on into the next shot, the next line starts after it):
${spoken.map((l, i) => `${i}. ${l.dur.toFixed(2)}s ${l.who && l.who !== 'narrator' ? `${l.who.toUpperCase()} SAYS${l.how ? ` (${l.how})` : ''}` : 'narrator'}: "${l.text}"`).join('\n')}

SHOTS AS WRITTEN (improve them as a director: merge, split, move, invent; the story, facts and order stay):
${scriptText(plan)}
Cameras: ${plan.shots.map((s: any) => `${s.name}: ${s.camera}`).join(' | ')}
Sounds: ${plan.shots.map((s: any) => `${s.name}: ${s.sound}`).join(' | ')}

THE CHANNEL'S RULES
${brief.rules}
${brief.lessons.length ? `\nLEARNED FROM EARLIER FILMS:\n${brief.lessons.map((l) => `- ${l}`).join('\n')}` : ''}${brief.problems?.length ? `\nFROM THE LAST TIME (fix these first; where it still paints things of the world flat with pen.shape or c.drawPath, build them as solids, GUIDE.md "Solid"):\n${brief.problems.map((l) => `- ${l}`).join('\n')}` : ''}

You have no shell, but you have eyes: the tool see draws any moments of film.py as it is right now ("climb:1.2"), and check measures it. Work like a painter: write one shot, look at 2 to 4 moments of it, fix it until you would be proud of it, then write the next. Never answer with a change you have not looked at. In between I also show you every shot of the whole film. The bar: every single shot at least as rich, clear and alive as the ones in ${REF}.`;
  const boss = 'You are a brilliant animation director and Python programmer who builds solid scenes with code. You never settle: you look at your own pictures like a stranger would and fix what is weak.';
  let S: string | undefined, a: Answer, prompt = existsSync(join(desk, 'film.py')) && brief.edit ? `${dir0}\n\nfilm.py is a FINISHED film the owner likes. He wants one thing changed (above). Read the shots it is about, find the cause with see, change only that, look at it with see, and make sure nothing else is different. No other improvements, however tempting. In "changed" name exactly the shots you touched.` : existsSync(join(desk, 'film.py')) ? `${dir0}\n\nfilm.py from the last try is here. Read it, fix what was wrong, then answer.` : `${dir0}\n\nMake the complete film.py now, shot by shot, looking at each one with see before you go on: every shot staged in full, SHOTS (add each shot as soon as it exists), and score(). Take your time with each shot; 30 to 60 lines for the big ones. Answer when the whole film is there and you have looked at all of it.`;
  let L: Look = { sheets: [], findings: [] }, best: Verdict | null = null, bestCode = '', top = 0, tunes = 0, slowed = 0, draw = 0, broken = 0, silent = 0, looks = 0, critics = past.critics, thumb = '';
  const director = async (p: string) => { const r = await claude<Answer>({  prompt: p, schema: answer, session: S, tools: 'Read,Edit,Write,Glob,Grep', cwd: desk, system: boss, eyes: true }); S = r.session; thumb = r.out.thumb || thumb; note(`Director: ${r.out.note}`); return r.out; };
  /** After the first version: an answer that never came must not throw the film away; what is on the desk counts. */
  const improve = async (p: string): Promise<Answer> => { try { return await director(p); } catch (e) { if (e instanceof PlanLimit || !existsSync(join(desk, 'film.py'))) throw e; note(`The director did not answer (${e instanceof Error ? e.message.slice(0, 200) : e}); going on with what is on the desk.`); return { done: false, changed: [], look: [], thumb, note: '' }; } };
  a = await director(prompt); let all = true;
  for (;;) {
    if (!existsSync(join(desk, 'film.py'))) { if (++broken > 3) throw new Error('No film was written.'); a = await director('film.py does not exist yet. Write it.'); continue; }
    L = await look(all ? null : a.changed, a.look ?? []); all = false;
    if (L.error) { if (++broken > 8) throw new Error(`The film's code keeps failing: ${L.error.slice(-400)}`); note('The code fails; the director fixes it.'); a = await improve(`film.py fails:\n${L.error.slice(-3500)}\n\nFix it (check for the same mistake elsewhere).`); all = true; continue; }
    looks++; const must = L.findings.filter((f: any) => f.must), late = min() > until() || past.min + min() > TOTAL || past.looks + looks >= LOOKS + 4 || looks >= LOOKS || spent > BUDGET; done_ = { looks, critics };
    if (brief.edit && ((!must.length && looks > 1) || (a.done && looks > 1) || looks > 4 || late)) break; // the owner wanted one thing changed: no critic, nothing else is touched
    if ((a.done && !must.length && past.looks + looks > 2) || late) {
      // the music's rules are tried here, while there is still time, not only after hours of drawing
      if (!late && tunes < 2) { const snd = await music(); if (!snd.ok) { tunes++; note(`The music fails: ${snd.text.slice(-300)}`); a = { ...await improve(`score() fails:\n${snd.text.slice(-2500)}\nFix only score() (GUIDE.md: "MUSIC FLOWS").`), done: true }; continue; } }
      // the real frames have a time limit: measured here, so that slow shots are made lighter while there is time (Jan 2 2027: a chapter was lost after 70 minutes of drawing)
      if (slowed < 2 && min() < until()) {
        const q = await studio(['speed'], 25), m = /SPEED (\{.*\})/.exec(q.text), s = m ? JSON.parse(m[1]) as { minutes: number; shots: { shot: string; frame: number; minutes: number }[] } : null; if (!s) { slowed++; note(`The drawing time could not be measured: ${q.text.slice(-200)}`); } else { draw = s.minutes; note(`The real frames will take about ${draw.toFixed(0)} minutes; slowest: ${s.shots.slice(0, 3).map((x) => `${x.shot} ${x.minutes}`).join(', ')}.`); }
        if (s && draw > DRAW_MAX) { slowed++; a = { ...await improve(`Drawing the real frames would take about ${draw.toFixed(0)} minutes; it must stay under ${DRAW_MAX}. The slowest shots (minutes in all, seconds for one frame):\n${s.shots.slice(0, 7).map((x) => `- ${x.shot}: ${x.minutes} min, ${x.frame} s`).join('\n')}\nMake them lighter without changing what one sees: build what stands still once (once), don't draw what is hidden or outside the picture, draw far things and big crowds with less detail, compute a path or a hit once and not in every frame. Look at each changed shot with see: it must look the same.`), done: true }; continue; }
      }
      // a critic who can't answer must not throw away hours of work: he is asked once more, then the film is finished with what it has
      let V: Verdict; try { V = await critic(L); } catch (e) { if (e instanceof PlanLimit) throw e; note(`The critic did not answer: ${e instanceof Error ? e.message.slice(0, 200) : e}`); if (++silent > 1 || late) break; a = { ...a, changed: [], done: true }; continue; }
      critics++; done_ = { looks, critics }; note(`Critic (spent ${spent.toFixed(0)} of ${BUDGET}): ${V.score}/10, ${V.must_fix.length} to fix. Best: ${V.best}`);
      // the newer draft has the last list mended, and two critics easily differ by half a point (and by a few faults): only a clear drop brings the older one back
      top = Math.max(top, V.score); if (!best || V.score >= top - .5) { best = V; bestCode = readFileSync(join(desk, 'film.py'), 'utf8'); }
      if ((V.score >= BAR && !V.must_fix.length && !must.length) || (late && (critics > 1 || min() > until() || spent > BUDGET)) || critics >= 3) break; // what the first critic says is always mended once
      a = await improve(`A critic who has never met you compared the film with ${REF} and gives it ${V.score}/10 (the bar is ${BAR}).\nMUST FIX:\n${V.must_fix.map((x) => `- [${x.shot} ${x.at}s] ${x.what}`).join('\n') || '- (nothing)'}\nWOULD LIFT IT MOST:\n${V.better.map((x) => `- ${x}`).join('\n')}\n${said(L)}\n\nFix all of it in film.py. Rebuild a weak shot from scratch when patching won't do, and look at every fix with see before you answer.`); continue;
    }
    a = await improve(`Look number ${looks}. Read EVERY image, one by one:\n${[...L.sheets, L.stills].filter(Boolean).join('\n')}\n(frames run left to right, top to bottom, with shot and second.)\nThe film runs ${L.report.seconds}s.\n${said(L)}\n\nFor each shot ask: Would a stranger get it in one second? Is the frame full and the subject big enough? Is anything of the world painted flat instead of solid (only the picture of the lesson is flat on purpose)? Is anything broken: hands off their objects, limbs through bodies, faces hidden, feet floating, things popping, people cut off, text over faces? Does the body act, does the face react? Is every greeting, prayer and thank-you a real namaste(...)? Is it as rich and alive as ${REF}? Is it beautiful?${WIDE ? ' Is the whole width used, or is something small lost in the middle? Would a cleverer angle tell it better?' : ''} Be hard on yourself, then fix everything you found in film.py${looks === 1 ? ' (the first version is never good enough: rebuild the weakest shots)' : ''}. Say done: true only if you changed nothing because nothing is left.`);
  }
  /** A film that takes longer to draw has to stop directing earlier. */
  function until() { return DIRECT_UNTIL - Math.max(0, draw - DRAW_MAX); }
  async function music(lenient = false) { return run(['python3', join(KIT, 'studio.py'), join(pub, 'film.py'), 'score', join(pub, 'score.wav')], 15, pub, lenient ? { ...ENV, MUSIC_LENIENT: '1' } : ENV); }
  async function critic(L: Look): Promise<Verdict> {
    const d = join(tmpdir(), `critic${round}-${critics}-${silent}`); mkdirSync(d, { recursive: true }); copyFileSync(join(KIT, REF), join(d, 'reference.jpg')); for (const n of WIDE ? readdirSync(desk).filter((f) => /^ch\d\.jpg$/.test(f)) : []) copyFileSync(join(desk, n), join(d, n)); const x = join(pub, `look${round}`, 'all.jpg'); await studio(['sheet', x, '24', WIDE ? '4' : '8'], 10); copyFileSync(x, join(d, 'film.jpg')); await studio(['shots', join(pub, `look${round}`, 'full')], 25); cpSync(join(pub, `look${round}`, 'full'), join(d, 'shots'), { recursive: true });
    return (await claude<Verdict>({ cwd: d, tools: 'Read', schema: verdict, system: 'You are a feared, fair film critic and animation supervisor. You judge only what you see.', prompt: `reference.jpg shows a film the channel's owner loved (every video must be at least this good). film.jpg shows the new one, and shots/ has a sheet per shot (${readdirSync(join(d, 'shots')).sort().join(', ')}). Read all of them.\n\nWHAT IT TELLS:\n${scriptText(plan)}\nThe funny moment: ${plan.comedy}\n\nTHE CHANNEL'S RULES\n${brief.rules}\n\n${said(L)}\n\n${CH ? `This is chapter ${CH.i + 1} of ${CH.n} of an episode in wide picture. ch1.jpg and so on, if there are any, show the chapters before it: people, clothes, places and props must match them, and it must not repeat their views. Its own bold way of looking should be: ${CH.view}. Also judge: is the wide picture really used, are there at least five different ways of looking, does it build, is every important moment big enough on screen?\n\n` : ''}Compare shot by shot with the reference: staging, scale, colour, light, poses, faces, variety of cameras, spectacle, comedy, clarity. Then hunt for faults: hands that don't touch what they hold, broken or crossing limbs, jewellery or cloth layered over the wrong limb, floating or cut-off people, hidden faces, things of the world painted flat among solid ones (the whole picture turning flat and graphic while the lesson is told is wanted), emptiness, dull shots, two shots that look the same, anything that doesn't match the words or is wrong for the characters.` })).out;
  }
  // 4. the real thing
  if (bestCode) writeFileSync(join(desk, 'film.py'), bestCode); copyFileSync(join(desk, 'film.py'), join(pub, 'film.py')); chmodSync(join(pub, 'film.py'), 0o644); note('Drawing the real frames.');
  const fr = join(pub, 'frames'), n = cpus().length, parts = await Promise.all(Array.from({ length: n }, (_, i) => studio(['frames', fr, String(i), String(n)], Math.max(70, 338 - min())))); const no = parts.find((p) => !p.ok); if (no) throw new Error(`Drawing failed: ${no.text.slice(-500)}`);
  // the music: its rules (few pieces that flow, tracks.py) are the director's to mend, twice; after that they no longer stop the film
  for (let go = 0; ; go++) {
    const snd = await music(go > 1); if (snd.ok) break;
    note(`The music fails: ${snd.text.slice(-300)}`); if (go > 2) throw new Error(`The music failed: ${snd.text.slice(-300)}`);
    await director(`score() fails:\n${snd.text.slice(-2500)}\nFix only score() (GUIDE.md: "MUSIC FLOWS").`); copyFileSync(join(desk, 'film.py'), join(pub, 'film.py')); chmodSync(join(pub, 'film.py'), 0o644);
  }
  const video = join(outDir, 'film.mp4'); execFileSync('bash', [join(KIT, 'finish.sh'), fr, join(pub, 'score.wav'), video], { stdio: 'inherit' });
  const t = thumb && /^\w+:[\d.]+$/.test(thumb) ? thumb : `${plan.shots[0].name}:1`; const th = await studio(['still', join(pub, 'thumb.png'), t], 5); if (!th.ok) await studio(['still', join(pub, 'thumb.png'), '1'], 5); copyFileSync(join(pub, 'thumb.png'), join(outDir, 'thumb.png')); await studio(['sheet', join(pub, 'sheet.jpg'), '24', WIDE ? '4' : '8'], 10); copyFileSync(join(pub, 'sheet.jpg'), join(outDir, 'sheet.jpg')); copyFileSync(join(pub, 'sheet.jpg'), join(desk, 'sheet.jpg')); if (WIDE) copyFileSync(join(pub, 'score.wav'), join(outDir, 'score.wav'));
  { const lib = join(pub, 'lib'); mkdirSync(lib, { recursive: true }); chmodSync(lib, 0o777); writeFileSync(join(pub, 'plan.json'), JSON.stringify({ shots: plan.shots })); const k = await studio(['library', lib, join(pub, 'plan.json')], 20); if (k.ok) cpSync(lib, join(outDir, 'lib'), { recursive: true }); else note(`The library could not be filled: ${k.text.slice(-300)}`); }
  await studio(['check', join(pub, 'final.json')], 30); const final = JSON.parse(readFileSync(join(pub, 'final.json'), 'utf8'));
  save({ ok: true, seconds: final.seconds, measured: final.measured, must: final.findings.filter((f: any) => f.must).map((f: any) => `[${f.shot} ${f.at}s] ${f.text}`), critic: best, looks, spent: Math.round(spent * 10) / 10, minutes: Math.round(min()) }); note(`Done: ${final.seconds}s, critic ${best?.score}/10.`);
  // the film is safe now; its own thumbnail comes last (the frame above stays when none is good)
  if (min() < 285 && !brief.edit) await covers({ series: plan.series?.title ?? '', part: plan.series?.part ?? 0, label: plan.series?.label, hook: plan.title_card.join(' '), story: `${plan.story}\nHero: ${plan.hero}\n\n${scriptText(plan)}` }, [{ name: 'ch1', py: join(desk, 'film.py'), jpg: join(desk, 'sheet.jpg') }]).then((n) => { if (n) copyFileSync(join(outDir, 'cover1.png'), join(outDir, 'thumb.png')); }).catch((e) => note(`No thumbnail: ${e instanceof Error ? e.message.slice(0, 300) : e}`));
} catch (e) {
  const limit = e instanceof PlanLimit; note(`${limit ? 'Claude plan limit' : 'Failed'}: ${e instanceof Error ? e.message : e}`); save({ ok: false, limit, error: String(e instanceof Error ? e.message : e).slice(0, 800), minutes: Math.round(min()) });
}
/** The result, and everything needed to go on from here next time. */
function save(r: object) {
  writeFileSync(join(outDir, 'result.json'), JSON.stringify({ post: brief.post, ...r }, null, 1)); writeFileSync(join(desk, 'progress.json'), JSON.stringify((r as any).ok ? {} : { min: past.min + min(), looks: past.looks + done_.looks, critics: done_.critics || past.critics, seen: past.seen })); const keep = ['film.py', 'say', 'sheet.jpg', 'progress.json'].filter((f) => existsSync(join(desk, f))); if (keep.length) execFileSync('tar', ['-czf', join(outDir, 'state.tgz'), '-C', desk, ...keep]); if (existsSync(join(desk, 'film.py'))) copyFileSync(join(desk, 'film.py'), join(outDir, 'film.py'));
  const secret = process.env.CLAUDE_CODE_OAUTH_TOKEN; if (secret) for (const f of ['film.py', 'log.md', 'result.json']) if (existsSync(join(outDir, f)) && readFileSync(join(outDir, f), 'utf8').includes(secret)) { rmSync(outDir, { recursive: true }); throw new Error('the result contains a key'); }
}
process.exit(0);
