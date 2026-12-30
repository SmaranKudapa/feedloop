"""Bodies and things are solid. This file knows the true thickness of every figure and keeps things out of it, before anything is drawn:

    a thing in a hand       turns round the fist, as little as it can, until it clears the arm, the head, the trunk and the legs of whoever holds it (hold)
    a hand or an elbow      goes round OTHER people instead of through them; it may lie on them (Crowd, used by anatomy.solve)
    a bow                   is held as real ones are: the arrow lies on top of the bow hand, beside the wood, above the forearm (solid.bow3)

What can still go wrong is measured by studio.check() with the real shapes: every solid of the picture against every figure (measure). Nothing here is about looks.
Everything moves smoothly when the pose does: a push grows from zero, so nothing pops."""
import math
import numpy as np
V = lambda *a: np.array(a, float)
def _u(v): return v / (np.linalg.norm(v) + 1e-9)
PARTS = ('head', 'body', 'upper arm', 'forearm', 'thigh', 'shin')

class Solid:
    """One figure as thick shapes: round limbs (tapering stretches a-b), an oval trunk, a head."""
    def __init__(s, z, J, who='', limbs=None, legs=True):
        s.who = who; A, B, R, Q, N = [], [], [], [], []
        for sd in 'LR':
            for nm, P, rr in limbs(sd) if limbs else ():
                if P is None: continue
                n = len(P); r = np.asarray(rr, float); i = np.arange(n - 1); A += list(P[:-1]); B += list(P[1:]); R += list(np.stack([r[:-1], r[1:]], 1)); side = 'left ' if sd == 'L' else 'right '; N += [side + (nm[0] if k < (n - 1) / 2 else nm[1]) for k in i]; Q += [(sd, nm[0] == 'upper arm', k / (n - 1)) for k in i]
        s.A, s.B, s.R, s.N, s.Q = np.array(A).reshape(-1, 3), np.array(B).reshape(-1, 3), np.array(R).reshape(-1, 2), N, Q
        s.head = np.asarray(J['head'], float); s.hr = z['head'] * .96; TT, T, BB = J['TT'], J['T'], J['B']; ch, hip, nk = (np.asarray(J[k], float) for k in ('chest', 'hip', 'neck')); to = z['torso']; cw, cd = z['chest']; ww, wd = z['waist']; pw, pd = z['hip']
        s.rows = [(hip - T[:, 1] * .10, BB, pw * .95, pd * .95), (hip, BB, pw, pd), ((hip * .55 + ch * .45), T, ww, wd), (ch - TT[:, 1] * .03, TT, cw, cd), (ch + TT[:, 1] * .05, TT, cw, cd * .92), (ch * .35 + nk * .65, TT, cw * .60, cd * .60), (nk, TT, .06, .055)]
        s.c = (hip + ch) / 2; s.big = float(max(np.linalg.norm(s.head - s.c) + s.hr, max([np.linalg.norm(p - s.c) for p in s.B], default=0))) + .12
    def limbs(s, P, skip=()):
        """How deep the points P are inside the arms and legs: (depth, which stretch, way out)."""
        if not len(s.A): return np.full(len(P), -9.), np.zeros(len(P), int), np.zeros((len(P), 3))
        e = s.B - s.A; L = (e * e).sum(1) + 1e-9; w = P[:, None] - s.A[None]; u = np.clip((w * e).sum(-1) / L, 0, 1); d = w - e * u[..., None]; n = np.linalg.norm(d, axis=-1); g = s.R[:, 0] + (s.R[:, 1] - s.R[:, 0]) * u - n
        for sd, f0 in skip:   # the hand that holds the thing, and the wrist behind it
            g[:, [i for i, q in enumerate(s.Q) if q[0] == sd and q[1] and q[2] >= f0]] = -9.
        i = g.argmax(1); k = np.arange(len(P)); return g[k, i], i, d[k, i] / (n[k, i][:, None] + 1e-9)
    def trunk(s, P):
        """(depth, way out)"""
        G = np.full(len(P), -9.); D = np.zeros((len(P), 3))
        for (a, A, wa, da), (b, B, wb, db) in zip(s.rows, s.rows[1:]):
            e = b - a; h = (P - a) @ e / (e @ e); ok = (h >= -.02) & (h <= 1.02)
            if not ok.any(): continue
            h_ = np.clip(h, 0, 1)[:, None]; w = wa + (wb - wa) * h_[:, 0]; dp = da + (db - da) * h_[:, 0]; X = _un(A[:, 0] + (B[:, 0] - A[:, 0]) * h_); Z = _un(A[:, 2] + (B[:, 2] - A[:, 2]) * h_); l = P - (a + e * h_); x, z = (l * X).sum(1) / w, (l * Z).sum(1) / dp; m = np.hypot(x, z) + 1e-9; g = np.where(ok, (1 - m) * np.hypot(x / m * w, z / m * dp), -9.); t = g > G; G = np.where(t, g, G); n = _un(X * (x / w)[:, None] + Z * (z / dp)[:, None]); D[t] = n[t]
        return G, D
    def depth(s, P, skip=()):
        """How far each point is inside this figure (metres, negative: outside), what part it is in, and the way out."""
        P = np.asarray(P, float); g, i, n = s.limbs(P, skip); nm = np.array([*s.N, 'head', 'body'], object); k = i.copy(); d = P - s.head; m = np.linalg.norm(d, axis=1); h = s.hr - m; t = h > g; g = np.where(t, h, g); k[t] = len(s.N); n[t] = (d / (m[:, None] + 1e-9))[t]; q, D = s.trunk(P); t = q > g; g = np.where(t, q, g); k[t] = len(s.N) + 1; n[t] = D[t]; return g, nm[k], n
def _un(v): return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)

_RING = [(0., 0.)] + [(t, a + (k % 2) * .2) for k, t in enumerate((.12, .26, .42, .60, .80, 1.02, 1.28, 1.56)) for a in np.linspace(0, 2 * math.pi, 16, endpoint=False)]
_T = np.array([t for t, _ in _RING]); _CT, _ST, _CA, _SA = np.cos(_T), np.sin(_T), np.array([math.cos(a) for _, a in _RING]), np.array([math.sin(a) for _, a in _RING])
def hold(sol, h, d, pts, sd, r=.014):
    """A thing held in the fist at h, asked to lie along d; pts: (along, thickness) places on it. Returns the direction nearest to d in which it goes through nobody's arm, head, trunk or legs.
    129 directions round d are weighed at once (how far it has to turn, how much would still be inside) and the good ones averaged, so it glides to the free side and never sticks or jumps."""
    a = np.array([p for p, _ in pts], float); w = np.array([q for _, q in pts], float); keep = np.abs(a) > .085; a, w = a[keep], w[keep]; d = _u(d); wrist = ((sd, .86),)
    if not len(a): return d
    need = lambda D, pad: np.maximum(0, (sol.depth((h + D[:, None] * a[None, :, None]).reshape(-1, 3), wrist)[0].reshape(len(D), -1) + w + pad))
    if need(d[None], .04).max() == 0: return d
    x = _u(np.cross(d, V(.31, 1, .17) if abs(d[1]) < .9 else V(1, .2, .1))); y = np.cross(d, x); D = d * _CT[:, None] + (x * _CA[:, None] + y * _SA[:, None]) * _ST[:, None]
    g = need(D, r); c = .5 * _T ** 2 + 45 * g.max(1) + 2 * g.sum(1); q = np.exp(-(c - c.min()) / .05); m = (D * q[:, None]).sum(0); best = D[c.argmin()]
    if np.linalg.norm(m) / q.sum() < .75: m = best    # two sides are equally good: the average would lie between them, inside the body
    m = _u(m)
    for _ in range(8):   # the last centimetre
        k, _, n = sol.depth(h + m * a[:, None], wrist); k = k + w + r * .5; b = k > 0
        if not b.any(): break
        t = (n[b] * (k[b] / a[b])[:, None]); t = t - np.outer(t @ m, m); i = np.linalg.norm(t, axis=1).argmax(); m = _u(m + t[i] * .7)
    return m if need(m[None], 0).max() <= need(best[None], 0).max() + .004 else best

class Crowd:
    """Everybody else in the picture, for the arms of one figure."""
    def __init__(s, others): s.o = others
    def near(s, p, r): return [q for q in s.o if np.linalg.norm(q.c - p) < q.big + r]
    def out(s, h, pad=.018):
        """A hand may lie on somebody. It does not go into them. Near the middle of a body there is no nearest way out, so there the push fades away instead of flipping."""
        for q in s.near(h, .1):
            d = h - q.head; m = float(np.linalg.norm(d)); R = q.hr + pad
            if m < R: h = q.head + d / max(m, 1e-6) * (m + (R - m) * min(1., m / (.45 * R)))
            g, D = q.trunk(h[None]); g = float(g[0]) + pad
            if g > 0: h = h + D[0] * g * min(1., max(0., (.16 - g) / .05))
        return h
    def price(s, E, h):
        """For 72 places of an elbow: how much of the forearm would run through somebody."""
        c = np.zeros(len(E)); O = s.near(E.mean(0), .35)
        for q in O:
            for v in (0., .3, .6): P = E + (h - E) * v; g, _ = q.trunk(P); m = q.hr - np.linalg.norm(P - q.head, axis=1); c += 60 * np.maximum(0, np.maximum(g, m) + .045) ** 2
        return c

# ------------------------------------------------ measuring
def surface(X, T, most=.03, cap=9000):
    """Points all over a mesh, none farther than about `most` apart: (points, which triangle)."""
    A, B, C = X[T[:, 0]], X[T[:, 1]], X[T[:, 2]]; L = np.maximum.reduce([np.linalg.norm(B - A, axis=1), np.linalg.norm(C - B, axis=1), np.linalg.norm(A - C, axis=1)]); n = np.clip(np.ceil(L / most).astype(int), 1, 24); P, I = [], []
    for k in np.unique(n):
        i = np.where(n == k)[0]; u, v = np.meshgrid(np.arange(k + 1), np.arange(k + 1), indexing='ij'); ok = u + v <= k; u, v = (u[ok] / k)[None, :, None], (v[ok] / k)[None, :, None]; Q = A[i][:, None] * (1 - u - v) + B[i][:, None] * u + C[i][:, None] * v; P.append(Q.reshape(-1, 3)); I.append(np.repeat(i, Q.shape[1]))
    P, I = np.concatenate(P), np.concatenate(I)
    if len(P) > cap: k = np.linspace(0, len(P) - 1, cap).astype(int); P, I = P[k], I[k]
    return P, I
def measure(things, people):
    """things: (name, holder or None, hands that hold it, points). people: Solids. -> [(thing, who, part, metres deep, way out, holder)], the deepest per pair."""
    out = []
    for nm, holder, hands, X, T in things:
        lo, hi = X.min(0), X.max(0)
        for q in people:
            if np.any(q.c + q.big < lo) or np.any(q.c - q.big > hi): continue
            c = X[T].mean(1); r = np.linalg.norm(X[T] - c[:, None], axis=2).max(1); near = np.linalg.norm(c - q.c, axis=1) < q.big + r
            if not near.any(): continue
            P, _ = surface(X, T[near]); own = holder is q
            if own: P = P[np.all([np.linalg.norm(P - h, axis=1) > .085 for h in hands], axis=0)] if hands else P
            if not len(P): continue
            g, part, n = q.depth(P, tuple((sd, .86) for sd in 'LR') if own else ()); i = int(g.argmax()); g[i] > .012 and out.append((nm, q, part[i], float(g[i]), n[i], holder))
    return out
def between(people):
    """Arms, legs and heads of one figure inside another."""
    out = []
    for i, a in enumerate(people):
        for b in people:
            if a is b or np.linalg.norm(a.c - b.c) > a.big + b.big: continue
            P = np.concatenate([a.A, (a.A + a.B) / 2]) if len(a.A) else np.zeros((0, 3)); nm = [*a.N, *a.N]
            if len(P): g, part, n = b.depth(P); k = int(g.argmax()); g[k] > .02 and out.append((a, nm[k], b, part[k], float(g[k]), n[k]))
            if a.who <= b.who: d = a.head - b.head; m = float(np.linalg.norm(d)); g = (a.hr + b.hr) * .92 - m; g > .02 and out.append((a, 'head', b, 'head', g, d / (m + 1e-9)))
    return out
WAYS = (('to their left', 0, 1), ('to their right', 0, -1), ('up', 1, 1), ('down', 1, -1), ('forward', 2, 1), ('back', 2, -1))
def way(n): x = [('to +x', n[0]), ('to -x', -n[0]), ('up', n[1]), ('down', -n[1]), ('to +z', n[2]), ('to -z', -n[2])]; return max(x, key=lambda q: q[1])[0]
