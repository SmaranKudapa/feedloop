// Acting: nobody is ever a still. Every figure breathes, settles after a cut, and is in the middle of a second action when the shot ends.
const K = require('./cast.cjs'), P = require('./poses.cjs'); const { lerp, clamp, expr, CAST } = K;
// the running shot: id, b (beats since it began), k (0..1 through it), shot (its plan), hands (where hands are), seen (what was drawn, for the checks)
const ACT = { n: '', b: 9, k: 0, shot: {}, hands: {}, seen: null, text: [], dir: '' };
const bare = p => { const q = { ...(typeof p === 'string' ? P[p] : p) }; delete q.item; delete q.wa; return q; };
const pose = p => { const q = typeof p === 'string' ? P[p] : p; if (!q) throw new Error(`there is no pose "${p}"; poses are: ${Object.keys(P).join(', ')}`); return q; };
const lerpPose = (a, b, k) => K.mixP(K.key(pose(a)), K.key(pose(b)), k);
// shot.start = { who: pose changes from the first frame }, shot.acts = { who: [starts at beat, would finish at beat (after the cut), pose changes, face] }
const act = (who, q0) => { const S = ACT.shot, s0 = S.start?.[who]; if (s0 && !(s0.hv && q0.hv)) q0 = { ...q0, ...s0 }; const a = S.acts?.[who]; if (!a) return [q0, null, 0]; const [t0, t1, ov, ex] = a, x = clamp((ACT.b - t0) / (t1 - t0)); if (x <= 0) return [q0, null, 0]; const e = x * x * (3 - 2 * x), g = { ...q0, done: 0 }; for (const f of ['L', 'R']) { delete g[f + 't']; if (ov[f + 't']) delete g[f]; } const q1 = K.key({ ...g, ...ov }); return [{ ...K.mixP(q0, q1, e), done: 1, plant: q0.plant }, ex, clamp(x * 2.6)]; };
function fig(c, D, p, t, o = {}) {
  const who = typeof D === 'string' ? D : '', [q0, exN, exk] = act(who, K.key(pose(p))), q = { ...q0, L: [...q0.L], R: [...q0.R], done: 1 }, sd = (typeof D === 'string' ? D.length * 1.7 : 1) + (o.flip ? 2 : 0), w = (f, a, s = 0) => a * Math.sin(t * f + sd + s);
  if (typeof D === 'string' && !CAST[D]) throw new Error(`there is no character "${D}"; characters are: ${Object.keys(CAST).join(', ')}`);
  // breath, weight, a settle after each cut, and a slow follow-through that is still going when the next cut comes
  const st = Math.exp(-ACT.b * 1.5) * Math.cos(ACT.b * 5.2), dr = ACT.k; q.sh += w(3.1, .12); q.lean += w(1.6, .02) - .1 * st + .035 * dr; q.bend += w(3.1, .03, 1) + .12 * st; q.head += w(1.4, .035, 2) + .09 * Math.exp(-ACT.b * 1.2) * Math.cos(ACT.b * 5.2 - .7) - .04 * dr; q.L[0] += w(1.9, 3.6) + 13 * st - 7 * dr; q.L[1] += w(2.3, 5, 2) + 12 * st - 4 * dr; q.R[0] += w(2.1, 3.6, 1) - 13 * st + 7 * dr; q.R[1] += w(1.7, 5, 3) - 10 * st + 4 * dr; q.hy += w(3.1, 2.5);
  // shot.sway = { who: [[field, index or null, speed, size, delay], ...] }: extra life for a long last shot
  for (const [f, i, sp, a, z = 0] of ACT.shot.sway?.[who] ?? []) { const v = a * Math.sin(ACT.b * sp + sd + z); if (i === null) q[f] += v; else q[f][i] += v; }
  if (q0.plant) { q.R = [...q0.R]; q.lean = q0.lean; q.bend = q0.bend; q.hy = q0.hy; q.sh = q0.sh; q.L[0] += 6 * Math.sin(t * 5); }
  // shot.flying = { who: [[from beat, 't' (toward us) | 'a' (away) | '' (sideways) | 'dir' (the shot sets ACT.dir)], ...] }
  let dv = ''; for (const [b0, d] of ACT.shot.flying?.[who] ?? []) if (ACT.b > b0) dv = d; if (dv === 'dir') dv = ACT.dir || '';
  const E = exN ? K.lerpE(expr(o.ex || 'calm'), expr(exN), exk) : { ...expr(o.ex || 'calm') }, bl = (t * .37 + sd * .31) % 1; if (bl > .965 && E.op > .3) E.op *= .1; const tn = dv ? (dv === 't' ? -.2 : .16) + .16 * Math.sin(ACT.b * 1.7) : 0;
  const m0 = ACT.seen && c.getTransform(), r = dv ? K.fly3(c, D, dv, t, { ...o, E, s: (o.s || 1) * (dv === 't' ? .92 : 1), flip: 0, rot: (o.rot || 0) * .3 * (o.flip ? -1 : 1), turn: tn }) : K.fig(c, D, q, t, { ...o, E, hv: q.hv || o.hv }); ACT.hands[who] = [r.L, r.R];
  if (ACT.seen) ACT.seen.push(look(m0, who, D, q, r, o, dv));
  if (dv && r.tip) { const dx = r.tip[0] - 60, dy = r.tip[1] + 540, cs = Math.cos(tn), sn = Math.sin(tn), z = dv === 't' ? .92 : 1; return [(60 + dx * cs - dy * sn) * z * (o.flip ? -1 : 1), (-540 + dx * sn + dy * cs) * z]; } return r.tip || [0, 0]; }
// where a figure is on the canvas, for the engine's own checks (render/katha/child.cjs)
function look(m, who, D, q, r, o, dv) { const s = (o.s || 1) * (dv === 't' ? .92 : 1), a = o.rot || 0, f = o.flip ? -1 : 1, at = (x, y) => { const X = x * s * f, Y = y * s, u = (o.x || 0) + X * Math.cos(a) - Y * Math.sin(a), v = (o.y || 0) + X * Math.sin(a) + Y * Math.cos(a); return [m.a * u + m.c * v + m.e, m.b * u + m.d * v + m.f]; }; const J = dv ? null : r.J, S = s * Math.hypot(m.a, m.b), h = J ? at(...J.head) : at(60, -760), ch = J ? at(...J.ch) : at(60, -540);
  return { who, head: h, r: 105 * S, chest: ch, size: 900 * S, L: r.L && at(...r.L), R: r.R && at(...r.R), back: !!o.back, fly: dv, front: J ? [J.sL, J.sR].map(p => at(...p)) : null, line: !!(o.rim || 1), item: !!(o.item || q.item) }; }
const headOf = (c, D, ex, b) => K.headOf(c, D, typeof ex === 'string' ? expr(ex) : ex, b);
module.exports = { ...K, P, pose, bare, fig, lerpPose, headOf, ACT, fig6: K.fig, act };
