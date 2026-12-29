/**
 * Draws a film. Runs in a child process with no keys, no access to the repo and only its job folder to write to (sandbox.ts),
 * because the shots are code an agent wrote.
 *   frames <job> <from> <to> : raw RGBA frames to stdout
 *   look   <job>             : job/look.json {shots?: [ids], sheets?: bool, checks?: bool} -> sheet-N.png and report.json
 */
const { readFileSync, writeFileSync } = require('node:fs'); const { join } = require('node:path'); const E = require('./engine/stage.cjs'); const { K, W, H } = E;
const [mode, job, a, z] = process.argv.slice(2), film = JSON.parse(readFileSync(join(job, 'film.json'), 'utf8')); E.loadFonts(job); E.load(film); const { B, END, FPS, SHOTS } = E.info(), per = Math.round(B * FPS);
const frameOf = b => Math.min(Math.ceil(END * per) - 1, Math.max(0, Math.ceil(b * per - 1e-6)));

async function frames() { for (let f = +a; f < +z; f++) if (!process.stdout.write(Buffer.from(E.frame(f).data()))) await new Promise(r => process.stdout.once('drain', r)); }

const endOf = i => (i + 1 < SHOTS.length ? SHOTS[i + 1].at : END), small = E.createCanvas(54, 96), sx = small.getContext('2d');
const thumb = src => { sx.drawImage(src, 0, 0, 54, 96); return sx.getImageData(0, 0, 54, 96).data; };
const stats = d => { let n = 0, m = 0, q = 0, sat = 0; for (let i = 0; i < d.length; i += 4) { const l = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11, hi = Math.max(d[i], d[i + 1], d[i + 2]); m += l; q += l * l; sat += hi > 24 ? (hi - Math.min(d[i], d[i + 1], d[i + 2])) / hi : 0; n++; } m /= n; return { mean: m, std: Math.sqrt(Math.max(0, q / n - m * m)), sat: sat / n }; };
const diff = (p, q) => { let s = 0; for (let i = 0; i < p.length; i += 4) s += Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]); return s / (p.length / 4 * 3); };

/** Draws one instant of a shot without the grade, and says who was where. */
function peek(i, f) { const t = f / FPS, b = t / B + 1e-6, m = SHOTS[i], bb = b - m.at, k = bb / (endOf(i) - m.at); E.reset(); K.ACT.seen = []; K.ACT.text = []; K.ACT.hands = {}; E.enter(m, bb, k); m.draw(k, t, bb); const r = { seen: K.ACT.seen, text: K.ACT.text }; K.ACT.seen = null; return r; }

/** What can be measured is measured, so nobody has to notice it by eye (the owner's corrections, Dec 28 and 29 2026). */
function check(i) {
  const m = SHOTS[i], f0 = frameOf(m.at), f1 = frameOf(endOf(i)) - 1, notes = [], out = { id: m.id, notes }; let n = 0, still = 0, dark = 0, hidden = 0, off = 0, over = '', overN = 0, prev = null, big = 0, bigN = 0, ms = 0; const text = new Map(), track = {}, tail = f1 - 10;
  for (let f = f0; f <= f1; f += f >= tail ? 1 : Math.min(3, Math.max(1, tail - f))) {
    const t0 = Date.now(); let p; try { p = peek(i, f); } catch (e) { K.ACT.seen = null; out.error = `${e.message}${/ is not defined/.test(e.message) ? ' (it is not one of the engine\'s tools and not in the helpers)' : ''}, ${((f - f0) / per).toFixed(1)} beats into the shot`; return out; } ms += Date.now() - t0; n++;
    for (const [k, s] of p.text) text.set(`${k}:${s}`, 1);
    const who = p.seen.filter(s => s.size > 260 && s.head[0] > -400 && s.head[0] < W + 400), main = who.reduce((q, s) => (!q || s.size > q.size ? s : q), null); if (main) { big += main.size; bigN++; if (main.head[0] < -main.r * .4 || main.head[0] > W + main.r * .4 || main.head[1] < -main.r * .4 || main.head[1] > H) off++; }
    for (const s of who) { if (!s.back && !s.fly && s.L && s.R && s.size > 420) { const near = q => Math.hypot(q[0] - s.chest[0], q[1] - s.chest[1]) < s.size * .15; if (near(s.L) && near(s.R) && s === main) hidden++; } if (f >= tail) (track[`${s.who}`] ??= []).push(s); }
    let hit = ''; for (let x = 0; x < who.length; x++) for (let y = x + 1; y < who.length; y++) { const p1 = who[x], p2 = who[y]; if (p1.who === p2.who || p1.r < 34 || p2.r < 34) continue; if (Math.hypot(p1.head[0] - p2.head[0], p1.head[1] - p2.head[1]) < (p1.r + p2.r) * .62) hit = `${p1.who} and ${p2.who}`; } if (hit) { over = hit; overN++; }
    const d = Uint8ClampedArray.from(thumb(E.canvas())); if (!m.raw && stats(d).std < 5) dark++; if (prev && f < tail && diff(prev, d) < .35) still++; prev = d; }
  let alive = null; for (const w in track) { const h = track[w]; if (h.length < 6) continue; let v = 0; for (let j = 1; j < h.length; j++) for (const s of ['L', 'R', 'head']) if (h[j][s] && h[j - 1][s]) v = Math.max(v, Math.hypot(h[j][s][0] - h[j - 1][s][0], h[j][s][1] - h[j - 1][s][1]) * FPS / h[j].size); if (alive === null || v < alive.v) alive = { w, v }; }
  Object.assign(out, { beats: endOf(i) - m.at, ms: Math.round(ms / n), text: [...text.keys()], size: bigN ? Math.round(big / bigN) : 0, alive: alive ? +alive.v.toFixed(3) : null, clear: 1 - overN / n, framed: bigN ? 1 - off / bigN : 1, drawn: 1 - dark / n });
  if (alive && alive.v < .07) notes.push(`${alive.w || 'a figure'} is standing still, or hardly moves, when the shot ends; give them a bigger action that is still going at the cut (acts: {"${alive.w}": [start beat, a beat well AFTER the cut, pose changes, face]}), and t * 0.8 or more`);
  if (overN / n > .15) notes.push(`${over} cover each other's faces; move them apart or let one stand lower`);
  if (bigN && off / bigN > .4) notes.push('the biggest figure\'s face is outside the picture for much of the shot');
  if (bigN && hidden / n > .75) notes.push('the main figure keeps both arms in front of the body the whole time; open the pose up so the arms read');
  if (dark / n > .15) notes.push('part of the shot is an empty, flat picture');
  if (still / n > .25) notes.push('the picture stands still for part of the shot; move the camera, the world or the figure');
  if (ms / n > 900) notes.push(`it takes ${Math.round(ms / n)} ms to draw one frame, far too slow; draw fewer things, or cache them with sprite()`);
  return out;
}

function look() {
  const q = JSON.parse(readFileSync(join(job, 'look.json'), 'utf8')), ids = q.shots ?? SHOTS.map(s => s.id), report = { shots: [], sheets: [] }, cells = [];
  for (const id of ids) { const i = SHOTS.findIndex(s => s.id === id); if (i < 0) continue; const len = endOf(i) - SHOTS[i].at; let r = q.checks === false ? { id, notes: [] } : check(i);
    if (!r.error && q.sheets !== false) { const at = q.per === 1 ? [.55] : len > 5 ? [.12, .4, .7, .96] : [.15, .55, .95], hit = E.info().IMP.some(b => Math.abs(b - SHOTS[i].at) < .01); let sat = 0;
      for (const k of at) { try { const f = Math.max(frameOf(SHOTS[i].at) + (hit ? 7 : 0), frameOf(SHOTS[i].at + len * k)); cells.push([`${id} ${(len * k).toFixed(1)}`, E.createCanvas(330, 587)]); const g = cells.at(-1)[1].getContext('2d'); g.drawImage(E.frame(f), 0, 0, 330, 587); sat += stats(thumb(E.out())).sat; } catch (e) { r = { ...r, error: e.message }; cells.pop(); break; } } r.sat = +(sat / at.length).toFixed(2); }
    report.shots.push(r); }
  for (let n = 0; n < cells.length; n += 12) { const part = cells.slice(n, n + 12), cols = Math.min(6, part.length), cv = E.createCanvas(cols * 336, Math.ceil(part.length / 6) * 615), g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 9999, 9999); g.font = 'bold 19px sans-serif'; part.forEach(([label, im], j) => { const X = j % 6 * 336, Y = Math.floor(j / 6) * 615; g.fillStyle = '#000'; g.fillText(label, X + 6, Y + 19); g.drawImage(im, X + 3, Y + 26); }); const f = join(job, `sheet-${n / 12}.png`); writeFileSync(f, cv.toBuffer('image/png')); report.sheets.push(f); }
  writeFileSync(join(job, 'report.json'), JSON.stringify(report));
}
(mode === 'frames' ? frames() : Promise.resolve().then(look)).then(() => process.exitCode = 0, e => { console.error(e.stack || e); process.exit(1); });
