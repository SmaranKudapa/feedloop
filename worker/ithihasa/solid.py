"""People as real solids, painted flat. The same skeleton, poses and colours as the drawn people, but every limb, cloth and jewel is a true shape in space:
what is in front is decided point by point, so nothing can lie in the wrong order. The face is the drawn face, laid on the head.
SOLID=1 in the environment (or solid.on()) draws everybody this way; the film itself does not change."""
import math, os, copy
import numpy as np, skia, cv2
from numba import njit
from cast import *
from epic import away

# ---------------------------------------------------------------- the painter's eye: which triangle is nearest in each point
@njit(cache=True, fastmath=True)
def _raster(P, N, U, T, M, Z, I, NB, UB):
    h, w = Z.shape
    for q in range(T.shape[0]):
        a, b, c = T[q, 0], T[q, 1], T[q, 2]; x0, y0, z0 = P[a, 0], P[a, 1], P[a, 2]; x1, y1, z1 = P[b, 0], P[b, 1], P[b, 2]; x2, y2, z2 = P[c, 0], P[c, 1], P[c, 2]
        if z0 < .06 or z1 < .06 or z2 < .06: continue
        ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(ar) < 1e-6: continue
        lx = max(0, int(math.floor(min(x0, x1, x2)))); hx = min(w - 1, int(math.ceil(max(x0, x1, x2)))); ly = max(0, int(math.floor(min(y0, y1, y2)))); hy = min(h - 1, int(math.ceil(max(y0, y1, y2))))
        i0, i1, i2 = 1 / z0, 1 / z1, 1 / z2
        for y in range(ly, hy + 1):
            for x in range(lx, hx + 1):
                px, py = x + .5, y + .5; w1 = ((px - x0) * (y2 - y0) - (x2 - x0) * (py - y0)) / ar; w2 = ((x1 - x0) * (py - y0) - (px - x0) * (y1 - y0)) / ar; w0 = 1 - w1 - w2
                if w0 < -1e-5 or w1 < -1e-5 or w2 < -1e-5: continue
                iz = w0 * i0 + w1 * i1 + w2 * i2; z = 1 / iz
                if z < Z[y, x]:
                    Z[y, x] = z; I[y, x] = M[q]; k0, k1, k2 = w0 * i0 * z, w1 * i1 * z, w2 * i2 * z
                    for j in range(3): NB[y, x, j] = N[a, j] * k0 + N[b, j] * k1 + N[c, j] * k2
                    for j in range(2): UB[y, x, j] = U[a, j] * k0 + U[b, j] * k1 + U[c, j] * k2
@njit(cache=True, fastmath=True)
def _soften(NB, Z, G, r, tol, ax):
    """Where two parts of the same skin meet, their light runs together: an arm grows out of a shoulder without a seam."""
    h, w = Z.shape; O = NB.copy()
    for y in range(h):
        for x in range(w):
            if G[y, x] == 0: continue
            s0 = s1 = s2 = 0.; z = Z[y, x]; g = G[y, x]
            for i in range(-r, r + 1):
                yy, xx = (y + i, x) if ax == 0 else (y, x + i)
                if yy < 0 or xx < 0 or yy >= h or xx >= w or G[yy, xx] != g or abs(Z[yy, xx] - z) > tol: continue
                k = 1 - abs(i) / (r + 1.); s0 += NB[yy, xx, 0] * k; s1 += NB[yy, xx, 1] * k; s2 += NB[yy, xx, 2] * k
            O[y, x, 0] = s0; O[y, x, 1] = s1; O[y, x, 2] = s2
    return O

def _look(tx, x, y):
    """Colours of a painted sheet at points, nothing outside it."""
    n = tx.shape[0]; ok = (x > 0) & (y > 0) & (x < n - 1) & (y < n - 1); g = np.zeros((len(x), 4), np.float32)
    if not ok.any(): return g
    x, y = x[ok], y[ok]; i, j = x.astype(int), y.astype(int); fx, fy = (x - i)[:, None], (y - j)[:, None]; T = tx * np.array([1, 1, 1, 1], np.float32); A = [(T[j + b, i + a], (fx if a else 1 - fx) * (fy if b else 1 - fy)) for a in (0, 1) for b in (0, 1)]; al = sum(c[:, 3:] * w for c, w in A); g[ok] = np.concatenate([sum(c[:, :3] * c[:, 3:] * w for c, w in A) / (al + 1e-6), al], 1); return g
# ---------------------------------------------------------------- shapes
RGB = lambda h: np.array([int(h.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)], np.float32)
def crv(P, n=6):
    P = np.asarray(P, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); u = np.linspace(0, 1, n, endpoint=False)[None, :, None]; a, b, c, d = Q[:-3, None], Q[1:-2, None], Q[2:-1, None], Q[3:, None]
    return np.vstack([(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u ** 2 + (3 * b - a - 3 * c + d) * u ** 3)).reshape(-1, 3), P[-1:]])
nrm = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)
class Body:
    def __init__(s): s.V, s.N, s.U, s.T, s.M, s.n, s.mats = [], [], [], [], [], 0, []
    def mat(s, col, group=0, line=1., tex=None, shade=.26, gloss=0.): s.mats.append(dict(col=col, group=group, line=line, tex=tex, shade=shade, gloss=gloss)); return len(s.mats)
    def grid(s, R, m, closed=True, caps=True, uv=None):
        """R: rings (n, k, 3)."""
        R = np.asarray(R, float); n, k = R.shape[:2]; du = np.roll(R, -1, 1) - np.roll(R, 1, 1) if closed else np.gradient(R, axis=1); dv = np.gradient(R, axis=0); N = np.cross(du, dv); c = R.mean(1, keepdims=True)
        if closed: N = N * np.sign(np.sum(N * (R - c), axis=(1, 2), keepdims=True) + 1e-12)
        N = nrm(N); b = s.n; i = np.arange(n - 1)[:, None] * k; j = np.arange(k if closed else k - 1)[None]; j2 = (j + 1) % k; q = np.stack([i + j, i + j2, i + k + j2, i + k + j], -1).reshape(-1, 4) + b
        s.V.append(R.reshape(-1, 3)); s.N.append(N.reshape(-1, 3)); s.U.append(np.zeros((n * k, 2)) - 9 if uv is None else uv(R.reshape(-1, 3))); s.T.append(q[:, [0, 1, 2]]); s.T.append(q[:, [0, 2, 3]]); s.n += n * k; t = 2 * len(q)
        if closed and caps:
            for e, sg in ((0, -1), (n - 1, 1)):
                d = R[min(n - 1, e + 1)].mean(0) - R[max(0, e - 1)].mean(0); s.V.append(np.vstack([R[e], R[e].mean(0)])); s.N.append(np.tile(nrm(d * sg), (k + 1, 1))); s.U.append(np.zeros((k + 1, 2)) - 9); a = np.arange(k); s.T.append(np.stack([a, (a + 1) % k, np.full(k, k)], 1) + s.n); s.n += k + 1; t += k
        s.M.append(np.full(t, m, np.int32))
    def tube(s, P, R, m, n=14, up=None, flat=1.):
        P = np.asarray(P, float); R = np.broadcast_to(np.asarray(R, float), (len(P),)); T = nrm(np.gradient(P, axis=0)); a = np.asarray(up if up is not None else (V(0, 1, 0) if abs(T[0][1]) < .8 else V(1, 0, 0)), float); A = np.zeros_like(P)
        for i in range(len(P)): a = a - T[i] * (a @ T[i]); a = a / (np.linalg.norm(a) + 1e-9); A[i] = a
        B = np.cross(T, A); h = np.linspace(0, TAU, n, endpoint=False)[None, :, None]; s.grid(P[:, None] + R[:, None, None] * (np.cos(h) * A[:, None] * flat + np.sin(h) * B[:, None]), m)
    def capsule(s, P, R, m, n=14):
        """A tube with round ends."""
        P = np.asarray(P, float); R = np.broadcast_to(np.asarray(R, float), (len(P),)); d0, d1 = nrm(P[0] - P[1]), nrm(P[-1] - P[-2]); a = np.array([.98, .8, .5, .22]); s.tube(np.vstack([P[0] + d0 * R[0] * a[:, None], P, P[-1] + d1 * R[-1] * a[::-1, None]]), np.concatenate([R[0] * np.sqrt(1 - a ** 2), R, R[-1] * np.sqrt(1 - a[::-1] ** 2)]), m, n)
    def ball(s, p, ax, rad, m, n=18, k=11, uv=None):
        b = np.linspace(.03, math.pi - .03, k)[:, None]; h = np.linspace(0, TAU, n, endpoint=False)[None]; L = np.stack([np.sin(b) * np.cos(h), np.cos(b) * np.ones_like(h), np.sin(b) * np.sin(h)], -1) * np.broadcast_to(np.asarray(rad, float), (3,)); s.grid(np.asarray(p, float) + L @ np.asarray(ax, float).T, m, uv=uv)
    def loft(s, rows, m, n=36, bump=None, uv=None, caps=True):
        """rows: (middle, x axis, z axis, half width, half depth)."""
        h = np.linspace(0, TAU, n, endpoint=False); R = []
        for i, (c, x, z, rx, rz) in enumerate(rows): b = 1 if bump is None else 1 + bump(i / (len(rows) - 1), h)[:, None]; R.append(np.asarray(c) + (np.sin(h)[:, None] * rx * np.asarray(x) + np.cos(h)[:, None] * rz * np.asarray(z)) * b)
        s.grid(R, m, uv=uv, caps=caps)
    def ribbon(s, P, W, w, th, m, wave=None):
        P = np.asarray(P, float); T = nrm(np.gradient(P, axis=0)); w = np.broadcast_to(np.asarray(w, float), (len(P),)); A = np.asarray(W, float); A = nrm(A - T * (A * T).sum(1, keepdims=True)); B = np.cross(T, A); xs = np.linspace(-1, 1, 9); f = np.zeros((len(P), 9)) if wave is None else np.array([wave(i / (len(P) - 1), xs) for i in range(len(P))])
        top = P[:, None] + A[:, None] * (w[:, None] * xs)[..., None] + B[:, None] * (f + th)[..., None]; bot = top - B[:, None] * 2 * th; s.grid(np.concatenate([top, bot[:, ::-1]], 1), m)
        return top
    def ring(s, c, x, z, rx, rz, r, m, n=36): h = np.linspace(0, TAU, n + 1); s.tube(np.asarray(c) + np.outer(np.sin(h) * rx, x) + np.outer(np.cos(h) * rz, z), r, m, 10)

# ---------------------------------------------------------------- one painted person
class Flat:
    """What the drawn face needs to be drawn on a sheet of its own."""
def facesheet(s, p, t, HR, R=230, size=560):
    sf = skia.Surface(size, size); c = sf.getCanvas(); c.clear(0); pen = Soft(c, (.6, -.8)); o = size / 2; F = lambda a, b: V(o + a * R, o - b * R); f = p.get('face', 'calm'); f = MOOD[f] if isinstance(f, str) else f
    G = dict(F=F, r=R, f=f, sy=0., yw=0., pt=0., lw=2.6, t=t, back=False, p={**p, 'camyaw': 0.}, x=V(1, 0), u=V(0, -1)); G['skull'] = s.skull(F, 0, max(0, f['mo']) * .17, s.headw * 1.06, s.headh, f); s.blush(c, G); nose = s.__dict__.get('nose_'); s.__dict__['nose_'] = lambda *a: None
    try: s.face_(pen, G)
    finally: s.__dict__.pop('nose_') if nose is None else s.__dict__.__setitem__('nose_', nose)
    return sf.makeImageSnapshot().toarray().astype(np.float32)  # b g r a
def chestsheet(s, R=700, size=420):
    if 'chest3' in s.__dict__: return s.__dict__['chest3']
    sf = skia.Surface(size, size); c = sf.getCanvas(); c.clear(0); o = size / 2; q = lambda x, y: V(o + x * R, o - y * R); dk = mix(s.skin, '#2a0f18', .55); w, h = s.chest[0], s.torso
    for k in (-1, 1): c.drawPath(smooth([q(k * .06 * w, -.10 * h), q(k * .42 * w, -.155 * h), q(k * .86 * w, -.08 * h)], False), paint(dk, .60, stroke=4.6)); c.drawPath(smooth([q(k * .10 * w, .17 * h), q(k * .5 * w, .20 * h), q(k * .85 * w, .17 * h)], False), paint(dk, .30, stroke=3.6)); [c.drawPath(smooth([q(k * .1 * w, y * h), q(k * .36 * w, (y + .012) * h)], False), paint(dk, .28, stroke=3.4)) for y in (-.28, -.38)]
    c.drawPath(smooth([q(0, -.12 * h), q(0, -.3 * h), q(0, -.42 * h)], False), paint(dk, .40, stroke=3.6)); c.drawPath(oval(q(0, -.50 * h), 4, 6), paint(dk, .8)); s.__dict__['chest3'] = a = sf.makeImageSnapshot().toarray().astype(np.float32); return a
def crown3(s, b, F, X, U, Z, r, gold, gem):
    k = s.crown; HR = np.stack([X, U, Z], 1); col = getattr(s, 'crowncol', None)
    if k is None: return
    if k == 'silver' or col: gold = b.mat(col or '#d8d8dc')
    loft = lambda Y, m=gold, n=40, bump=None: b.loft([(F(0, y, -.02), X, Z, w * r, w * 1.05 * r) for y, w in Y], m, n, bump)
    if k in ('band', 'sun', 'peacock', 'tiara'): loft([(.57, .90), (.58, .955), (.68, .975), (.78, .955), (.79, .88)])
    if k in ('band', 'peacock', 'tiara'): b.ball(F(0, .68, .99), HR, V(.07, .07, .05) * r, gem)
    if k == 'sun':
        for i in range(17):
            a = -2.2 + 4.4 * i / 16; h = (.62 if i % 2 == 0 else .42) * (1 - .30 * abs(a) / 2.2); q = lambda y, e, w: F(math.sin(a) * w, y, math.cos(a) * w * 1.05 - .02) + X * r * e * math.cos(a) - Z * r * e * math.sin(a)
            b.grid([[q(.74, -.13, .95), q(.74, 0, .985), q(.74, .13, .95), q(.74, 0, .915)], [q(.74 + h * .5, -.09, 1.0), q(.74 + h * .5, 0, 1.03), q(.74 + h * .5, .09, 1.0), q(.74 + h * .5, 0, .97)], [q(.74 + h, -.006, 1.04), q(.74 + h, 0, 1.045), q(.74 + h, .006, 1.04), q(.74 + h, 0, 1.035)]], gold)
        b.ball(F(0, .70, .99), HR, V(.10, .10, .06) * r, gem)
    if k in ('tall', 'silver'):
        hh = s.crownh; Y = [(.52, .90), (.53, .965), (.74, .985), (.76, .93)]
        for i in range(5): u = i / 5; w = lerp(.86, .20, u); y = .76 + 1.02 * hh * u; Y += [(y + .03 * hh, w), (y + .17 * hh, w * .93), (y + .19 * hh, w * .96)]
        loft(Y + [(.76 + 1.06 * hh, .06)]); b.ball(F(0, .80 + 1.10 * hh, -.02), HR, V(.085, .085, .085) * r, gold); b.ball(F(0, .64, 1.0), HR, V(.08, .08, .05) * r, gem)
        if hh < .8: [b.tube(crv([F(k_ * .90, .62, -.02), F(k_ * 1.07, .68, -.02), F(k_ * 1.19, .86, -.02), F(k_ * 1.15, 1.06, -.02)], 5), np.interp(np.linspace(0, 1, 16), [0, .5, 1], [.12, .10, .02]) * r, gold, 10) for k_ in (-1, 1)]
        else: [b.ball(F(math.sin(a) * .98, .64, math.cos(a) * 1.02), HR, V(.05, .05, .05) * r, gem) for a in (-1.2, -.6, .6, 1.2)]
def hair3(s, b, F, X, U, Z, r, m, t):
    k = getattr(s, 'hairdo', 'long') or 'long'; hl = s.hairlen * {'boy': .62, 'tuft': .55, 'short': .3}.get(k, 1.); cr = .90 if s.crown else 1.; top = [(1.12 * cr, -.10, .10, .10), (1.08 * cr, -.12, .40 * cr, .44 * cr), (.98 * cr, -.14, .64 * cr, .66 * cr), (.80, -.17, .84 * cr, .80 * cr), (.52, -.22, .935 * lerp(1, cr, .8), .80 * cr), (.15, -.32, .97, .72)]
    low = [(lerp(.0, -1.86 * hl, u), lerp(-.36, -.52, u), w, d) for u, w, d in ((.1, .99, .66), (.4, 1.0, .60), (.7, .97, .52), (.9, .80, .40), (1., .45, .22))]; b.loft([(F(math.sin(t * 1.7 - y) * .02 * (y < 0), y, z), X, Z, w * r, d * r) for y, z, w, d in top + low], m, 44, lambda u, h: .034 * ease(u, .35, .8) * np.sin(h * 13))
    if s.knot or k == 'topknot': b.ball(F(0, 1.22, -.30), np.stack([X, U, Z], 1), V(.36, .32, .36) * r, m)
def beard3(s, b, F, X, U, Z, r, m, mo, t):
    L = s.beard; pt_ = getattr(s, 'beardkind', '') == 'pointed'; o = mo * .20; w = .05 * math.sin(t * 1.7); short = L < 1.2; Y = np.array([-.20, -.45, -.70, -.95]) if not short else np.array([-.30, -.5, -.7, -.95]); rows = []
    # a shell of hair round the jaw, open where the mouth is, then falling to a point
    A = np.linspace(-1.62, 1.62, 27)
    def edge(a, y, e): wd = .80 * s.headw / .8 * math.sqrt(max(.05, 1 - (max(0, -y) * .55) ** 2)); return F(math.sin(a) * (wd + e), y, math.cos(a) * (.90 - .10 * max(0, -y - .4) + e) + .04)
    out = []
    for u in np.linspace(0, 1, 8):
        row = []
        for a in A: hi = lerp(-.70 - o, .0, ease(abs(a), .42, 1.25)); y = lerp(hi, -1.02 - o, u); row.append(edge(a, y, .035 + .07 * math.sin(u * math.pi * .7)))
        out.append(row)
    out = np.array(out); inn = out - (out - np.asarray(F(0, -.4, 0))) * .10; b.grid(np.concatenate([out, inn[:, ::-1]], 1), m)
    b.loft([(F(w * u, lerp(-.86, -L, u) - o, lerp(.44, .74, u ** .7)), X, Z, r * wd * s.headw / .8, r * dp) for u, wd, dp in ((0, .62, .50), (.2, .60, .46), (.45, .48, .36), (.7, .30 if pt_ else .40, .24), (.9, .12 if pt_ else .28, .11), (1., .02 if pt_ else .10, .02))], m, 30, lambda u, h: .035 * u * np.sin(h * 9))
def hand3(b, J, sd, H, m, grip, axis=None):
    """A hand with a palm, four fingers and a thumb. axis: what it is closed around."""
    P = H[-1]; d = nrm(H[-1] - H[-4]); out = nrm(J['TT'][:, 0] * (1 if sd == 'L' else -1)); k = 1 if sd == 'L' else -1
    if axis is not None: a = nrm(axis - d * (axis @ d)); 
    else:
        u = J['TT'][:, 2]; a = u - d * (u @ d)
        if np.linalg.norm(a) < .25: a = V(0, 1, 0) - d * d[1]
        a = nrm(a)
    pm = np.cross(a, d) * k  # the palm looks this way
    if axis is not None and grip == 'fist':
        g = P + d * .014; b.ball(g, np.stack([d, a, pm], 1), (.037, .041, .025), m)
        for i in range(4): c = g + a * (.029 - .0185 * i) + d * .024; b.capsule(crv([c - pm * .016, c + d * .017 - pm * .010, c + d * .020 + pm * .010, c + d * .004 + pm * .024, c - d * .014 + pm * .021], 4), .0104, m, 10)
        b.capsule(crv([g + a * .026 - d * .016 + pm * .006, g + a * .040 + pm * .018 + d * .004, g + a * .030 + pm * .033 + d * .016], 4), .0112, m, 10); return
    curl = {'fist': 1., 'relax': .45, 'open': .06, 'flat': .03, 'cup': .30, 'point': .06}.get(grip, .35); g = P + d * .030; b.ball(g, np.stack([d, a, pm], 1), (.046, .037, .019), m)
    for i in range(4):
        L = (.068, .076, .070, .056)[i]; cu = curl if not (grip == 'point' and i > 0) else 1.; c = g + d * .034 + a * (.026 - .0175 * i); q = [c]; an = .15 * cu; sp = (.10 - .066 * i) * (1 - cu)
        for sg in (.42, .32, .26): an += cu * 1.35 + .04; q.append(q[-1] + (d * math.cos(an) + pm * math.sin(an) + a * sp) * L * sg)
        b.capsule(crv(q, 4), np.linspace(.0108, .0088, 13), m, 10)
    q = g + a * .030 - d * .018; b.capsule(crv([q, q + a * .022 * (1 - .4 * curl) + d * .022 + pm * .010, q + a * .026 * (1 - .8 * curl) + d * .048 + pm * (.012 + .016 * curl)], 4), .0115, m, 10)
def limb3(s, J, a, b_, c, R):
    q = J[b_] + (J[b_] - (J[a] + J[c]) / 2) * .10; P = crv([lerp(J[a], q, k) for k in (0, .5, .86)] + [lerp(q, J[c], k) for k in (.14, .5, 1)], 5); return P, np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(R)), R)
def bow3(b, h, o, k, nocked, wood, gold, white, red, steel, fire=False):
    f = nrm(h - o); u = nrm(V(0, 1, 0) - f * f[1]); pull = np.linalg.norm(h - o) / k; b_ = .05 + .10 * min(1, pull / .6); Tp = [h + u * q * k * (.62 - .10 * min(1, pull)) - f * k * (b_ + .06) for q in (1, -1)]
    P = crv([Tp[0] - f * k * .05, Tp[0] - u * k * .04 + f * k * .02, h + u * k * .30 + f * k * .015, h, h - u * k * .30 + f * k * .015, Tp[1] + u * k * .04 + f * k * .02, Tp[1] - f * k * .05], 7); R = np.interp(np.linspace(0, 1, len(P)), [0, .15, .5, .85, 1], [.006, .016, .020, .016, .006]) * k; b.capsule(P, R, wood)
    [b.tube(P[i - 1:i + 2], R[i] * 1.22, gold) for i in (6, 13, len(P) - 14, len(P) - 7)]; nk = o + f * k * .02; [b.tube([a, lerp(a, nk, .5), nk], .0026, white, 6) for a in Tp]
    if nocked:
        tip = h + f * k * .16; b.tube([nk, lerp(nk, tip, .5), tip], .0055, wood, 8); b.tube([tip - f * .006, tip + f * .012, tip + f * .066], [.006, .020, .0008], steel, 10); w = np.cross(f, u)
        for a in (u, w): b.ribbon([nk + f * q for q in (.015, .045, .080)], [a] * 3, [.018, .018, .010], .0015, red)
    return f
def build(s, p, t):
    J = s.solve(p); J['head'] = J['neck'] + (J['head'] - J['neck']) * s.nk / .95; b = Body(); T, TT, B = J['T'], J['TT'], J['B']; X, Up, Z = TT.T; hx, hu, hz = T.T; bx, _, bz = B.T; hip, ch, nk = J['hip'], J['chest'], J['neck']; to = s.torso; cw, cd = s.chest; ww, wd = s.waist; pw, pd = s.hip
    skin = b.mat(s.skin, group=1, shade=.30); gold = b.mat(GOLDC, shade=.36, gloss=1.); gem = b.mat(s.gem, line=.7, gloss=1.); hair = b.mat(s.hair, shade=.40); cloth = b.mat(s.wear, group=3, shade=.26); silk = b.mat(s.sash, shade=.32) if s.sash else 0; hem = b.mat('#f2c04a', shade=.3)
    chm = b.mat(s.skin, group=1, tex=chestsheet(s), shade=.30); uvc = lambda V_: np.where((((V_ - ch) @ Z) > cd * .15)[:, None], np.stack([.5 + ((V_ - ch) @ X) * 700 / 420, .5 - ((V_ - ch) @ Up) * 700 / 420], 1), -9.)
    # trunk
    N = 40; m1, m2 = lerp(hip, ch, .30), lerp(hip, ch, .62); trunk = [(hip - hu * .045, hx, hz, pw * .74, pd * .74), (hip + hu * .03, hx, hz, lerp(pw, ww, .5), lerp(pd, wd, .5)), (m1, hx, hz, ww * 1.0, wd * 1.0), (lerp(hip, ch, .48), nrm(lerp(hx, X, .4)), nrm(lerp(hz, Z, .4)), ww * 1.05, wd * 1.03), (m2 + Up * .01, nrm(lerp(hx, X, .6)), nrm(lerp(hz, Z, .6)), lerp(ww, cw, .62), lerp(wd, cd, .60)), (ch - Up * .035, X, Z, cw * .99, cd * 1.03), (ch + Up * .02, X, Z, cw * 1.03, cd * 1.02), (ch + Up * .065, X, Z, cw * .98, cd * .86), (lerp(ch + Up * .065, nk, .62), X, Z, cw * .66, cd * .62), (nk - Up * .004, X, Z, s.neckr * 1.32, s.neckr * 1.16), (nk + Up * .03, X, Z, s.neckr * 1.02, s.neckr * 1.02), (J['head'] - Up * .04, X, Z, s.neckr * .98, s.neckr * .98)]; b.loft(trunk, chm, 44, uv=uvc)
    [b.ball(ch + X * k * cw * .44 + Z * cd * .50 - Up * .006, TT, (cw * .47, to * .115, cd * .46), chm, uv=uvc) for k in (-1, 1)]
    H = {}; F_ = {}
    for sd, k in (('L', 1), ('R', -1)):
        P, R = limb3(s, J, 'sh' + sd, 'el' + sd, 'ha' + sd, s.ra); H[sd] = P; b.capsule(P, R, skin, 18); b.ball(lerp(J['sh' + sd], ch, .10) + V(0, .002, 0), TT, V(1.10, 1.08, 1.06) * s.ra[0], skin)
        if s.armlet:
            for fr, e in ((.25, 1.12), (.90, 1.18)):
                i = int(fr * (len(P) - 1)); d = nrm(P[i + 1] - P[i - 1]); a = nrm(np.cross(d, V(.2, 1, .1))); c = np.cross(d, a); rr = float(np.interp(i / (len(P) - 1), np.linspace(0, 1, len(s.ra)), s.ra)) * e; b.ring(P[i], a, c, rr, rr, .0105 * (1 if fr < .5 else .85), gold, 26); o = X * k; o = nrm(o - d * (o @ d) + Z * .3); b.ball(P[i] + o * (rr + .007), np.eye(3), .0088, gem, 10, 7)
    # head: the skull, the nose, the ears
    hy, pt, rl = (*p.get('head', (0, 0, 0)), 0, 0)[:3]; HR = rotY(hy) @ rotX(pt) @ rotZ(-rl); hd = J['head']; r = s.head; hX, hU, hZ = HR.T; F = lambda a, b_, c=0.: hd + (hX * a + hU * b_ + hZ * c) * r; f = p.get('face', 'calm'); f = MOOD[f] if isinstance(f, str) else f; mo = max(0, f['mo']); jaw = mo * .17
    sheet = facesheet(s, p, t, HR); RS = 230 / 560; uvf = lambda V_: np.where((((V_ - hd) @ hZ) > .10 * r)[:, None], np.stack([.5 + ((V_ - hd) @ hX) / r * RS, .5 - ((V_ - hd) @ hU) / r * RS], 1), -9.); face = b.mat(s.skin, group=2, tex=sheet, shade=.26); hw = s.headw; rows = []
    for y in np.linspace(-1., 1., 26): e = ease(-y, .10, 1.); w = max(0, 1 - abs(y) ** 2.7) ** .5; rows.append((F(0, y * s.headh - jaw * e, .08 * e), hX, hZ, (w * hw * (1.02 - .20 * e)) * r + .001, (max(0, 1 - abs(y) ** 2.9) ** .5 * (.90 - .12 * e)) * r + .001))
    b.loft(rows, face, 48, uv=uvf); nz = b.mat(s.skin, group=2, shade=.22, line=.55); b.capsule([F(0, .14, .80), F(0, .02, .875), F(0, -.12, .955), F(0, -.215, .985)], np.array([.060, .078, .112, .128]) * r, nz, 14); [b.ball(F(k * .095, -.225, .87), HR, V(.085, .078, .10) * r, nz, 12, 8) for k in (-1, 1)]
    if s.ears: [b.ball(F(k * hw * 1.03, -.08, -.04), HR @ rotY(-k * .25), V(.06, .21, .125) * r, nz) for k in (-1, 1)]; [b.ball(F(k * hw * 1.10, -.42, -.02), HR, V(.11, .11, .11) * r, gold) for k in (-1, 1)]
    hair3(s, b, F, hX, hU, hZ, r, hair, t); crown3(s, b, F, hX, hU, hZ, r, gold, gem)
    if s.beard: beard3(s, b, F, hX, hU, hZ, r, b.mat(s.hair, shade=.20), mo, t)
    # belt, necklace, breastplate, silk
    b.ring(hip + hu * .035, hx, hz, lerp(pw, ww, .5) + .008, lerp(pd, wd, .5) + .008, .0165, gold); b.ball(hip + hu * .035 + hz * (lerp(pd, wd, .5) + .024), T, (.015, .015, .008), gem)
    q = lambda x, y, z: ch + X * x * cw + Up * y * to + Z * z * cd; plate = bool(s.armor); e = .10 if plate else 0
    if plate:
        A = np.linspace(-1.05, 1.05, 27); out = []
        for u in np.linspace(0, 1, 14):
            row = []
            for h in A: x = h / 1.05; top = .115 - .08 * (1 - x * x); bot = -.42 + .24 * x * x; y = lerp(bot, top, u); g = ease(y, -.45, -.10); row.append(ch + Up * y * to + X * math.sin(h) * (lerp(ww * 1.05, cw * 1.04, g) + .008) + Z * math.cos(h) * (lerp(wd * 1.05, cd * 1.06, g) + .020))
            out.append(row)
        out = np.array(out); inn = out - nrm(out - ch - Up * -.05) * .014; pm_ = b.mat(s.armor, shade=.34, gloss=.6); b.grid(np.concatenate([out, inn[:, ::-1]], 1), pm_)
        for yy in (3, 6, 9): b.tube(out[yy] + nrm(out[yy] - ch) * .001, .0030, b.mat('#c08a2c', line=0), 6)
        b.tube(np.vstack([out[-1]]), .006, gold, 8); s.sash or b.ball(out[7][13] + Z * .004, TT, (.016, .016, .007), gem)
    nec = crv([q(x, y, z) for x, y, z in ((-.40, .37, -.35), (-.42, .29, .30), (-.24, .14, .98 + e), (0, .075, 1.12 + e), (.24, .14, .98 + e), (.42, .29, .30), (.40, .37, -.35))], 6); b.tube(nec, .0080, gold, 10); [b.ball(nec[i] - Up * .013 + Z * .004, np.eye(3), .0066, gem, 10, 7) for i in range(9, 29, 3)]
    if s.sash:
        # it lies on the body: at every height we know how wide the body is there
        A = np.linspace(0, TAU, 73); sa, ca = np.sin(A), np.cos(A); g = (1 + sa) / 2; pf = .020 if plate else 0; hh = np.cumsum([0] + [np.linalg.norm(trunk[i + 1][0] - trunk[i][0]) for i in range(len(trunk) - 1)]); top_ = lerp(float(hh[7]), float(hh[8]), .72); bot_ = float(hh[1]) + .040; yy = top_ + (bot_ - top_) * g
        I_ = lambda k: np.stack([np.interp(yy, hh, [np.asarray(r_[k], float)[j] for r_ in trunk]) for j in range(3)], 1) if k < 3 else np.interp(yy, hh, [r_[k] for r_ in trunk]); C_, X_, Z_, rx, rz = (I_(k) for k in range(5)); bust = np.exp(-((yy - float(hh[5]) - .03) / .07) ** 2) * np.maximum(0, ca); e_ = .009 + pf * np.maximum(0, ca) + .012 * bust
        nn = nrm(X_ * (sa / rx)[:, None] + Z_ * (ca / rz)[:, None] + Up * (np.maximum(0, .22 - g) * 3 / cw)[:, None]); Q = C_ + X_ * (sa * rx)[:, None] + Z_ * (ca * rz)[:, None] + nn * e_[:, None]; tn = nrm(np.gradient(Q, axis=0)); W = np.cross(tn, nn); b.ribbon(Q, W, .035, .005, silk); [b.tube(Q + W * k * .032 + nn * .0045, .0036, b.mat(GOLDC, line=0, shade=.3), 6) for k in (-1, 1)]
        w = np.asarray(p.get('wind', (.12, 0, -.1)), float); gr = p.get('gravity', 1.)
        for side in ((-1, 1) if s.scarf else (-1,)):
            a = ch + TT @ V(side * s.sw * .52, to * .17, -cd * .80); P = [a]; n = 13; bk = -Z
            for i in range(1, n):
                u = i / (n - 1); d = TT @ V(side * .25, -.3, -1) * (1 - u) ** 2 + V(0, -gr, 0) + w * 1.5 + V(math.sin(t * 3.4 - u * 5 + side), 0, 0) * .24 * u; q_ = P[-1] + uni(d) * s.sashlen / (n - 1)
                for c0, c1, wx, wz in ((ch, hip, cw * 1.10, cd * 1.25), (hip, hip - V(0, .75, 0), pw * 1.35, pd * 1.50)):   # silk slides over a body, it never goes through
                    ax = c1 - c0; v = cl((q_ - c0) @ ax / (ax @ ax)); 
                    if 0 < v < 1 or c0 is ch: l = q_ - (c0 + ax * v); lx, lz = l @ bx / wx, l @ bz / wz; m_ = math.hypot(lx, lz); m_ < 1 and (q_ := q_ + (l @ bz * bz + l @ bx * bx) * (1 / max(m_, .05) - 1) if m_ > .15 else q_ + bk * wz)
                P.append(q_)
            P = crv(P, 4); W_ = np.interp(np.linspace(0, 1, len(P)), [0, .2, 1], [.034, .058, .078]); top = b.ribbon(P, [X + Z * .25 * math.sin(i * .2 + t * 3) for i in range(len(P))], W_, .0045, silk, lambda u, xs: .010 * u * np.sin(xs * 5 + t * 2)); b.ribbon(P[-4:] + nrm(P[-1] - P[-2]) * .004, [X + Z * .25 * math.sin(i * .2 + t * 3) for i in range(len(P) - 4, len(P))], W_[-4:] + .003, .008, hem, lambda u, xs: .010 * np.sin(xs * 5 + t * 2))
    # legs, dhoti, feet
    if s.legs:
        b.loft([(hip + hu * .045, hx, hz, lerp(pw, ww, .5) * 1.035 + .003, lerp(pd, wd, .5) * 1.035 + .003), (hip - hu * .012, hx, hz, pw * 1.09, pd * 1.10), (hip - hu * .020 - V(0, .025, 0), nrm(hx + bx), nrm(hz + bz), pw * 1.14, pd * 1.16), (hip - V(0, .08, 0), bx, bz, pw * 1.15, pd * 1.18), (hip - V(0, .135, 0), bx, bz, pw * 1.02, pd * 1.02), (hip - V(0, .175, 0), bx, bz, pw * .70, pd * .70)], cloth, 44); full = s.pants; panel = b.mat(mix(s.wear, '#fff6e0', .10), shade=.26, line=.8)
        for sd, k in (('L', 1), ('R', -1)):
            a, kn, fo = J['th' + sd], J['kn' + sd], J['fo' + sd]; P, R = limb3(s, J, 'th' + sd, 'kn' + sd, 'fo' + sd, s.rl); b.capsule(P, R, skin, 16); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); L /= L[-1]; n = max(6, int(np.searchsorted(L, full * .97))); Pp = P[:n + 1]; u = np.linspace(0, 1, len(Pp)); fl = s.flare; Rp = np.interp(u, [0, .25, .55, 1], [s.rl[0] * 1.16, s.rl[0] * 1.22, s.rl[1] * 1.22, s.rl[2] * lerp(1.5, fl, .62) * (1.12 if full > .8 else 1.25)]); D = nrm(np.gradient(Pp, axis=0)); rows = []
            for i in range(len(Pp)): x_ = nrm(bx - D[i] * (bx @ D[i])); rows.append((Pp[i], x_, np.cross(x_, D[i]), Rp[i], Rp[i] * .94))
            bump = lambda v, h, k=k: (.010 + .040 * v) * np.sin(h * 11 + k); b.loft(rows, cloth, 77, bump); fold = b.mat(mix(s.wear, '#2a0f28', .20), line=0, shade=.1); [b.tube(np.array([r_[0] + (r_[1] * math.sin(a_) * r_[3] + r_[2] * math.cos(a_) * r_[4]) * (1 + bump(j / (len(rows) - 1), a_)) * 1.004 for j, r_ in enumerate(rows)][int(len(rows) * f0):]), np.linspace(.0012, .0032, len(rows) - int(len(rows) * f0)), fold, 6) for i_ in range(11) for a_, f0 in (((-math.pi / 2 - k + i_ * TAU) / 11, .12 + .30 * ((i_ * 7) % 5) / 5),)]; c, x_, z_, rx, rz = rows[-1]; h = np.linspace(0, TAU, 78); bb = (1 + bump(1., h))[:, None] * 1.015; b.tube(c + (np.outer(np.sin(h) * rx, x_) + np.outer(np.cos(h) * rz, z_)) * bb, .0085, hem, 8)
            fw = nrm(fo - kn); toe = np.asarray(p['toe' + sd], float) if p.get('toe' + sd) is not None else B @ V(k * .16, 0, 1); toe = nrm(toe - fw * 0); up_ = nrm(V(0, 1, 0) - toe * toe[1]); sx = np.cross(up_, toe); fr = np.stack([sx, up_, toe], 1); L_ = s.foot; b.ball(fo + toe * L_ * .42 - up_ * .020, fr, (L_ * .40, L_ * .30, L_ * .98), skin); [b.ball(fo + toe * L_ * (1.28 - .07 * abs(i - 1)) + sx * k * (.026 - .0135 * i) - up_ * .030, fr, V(.0085, .009, .013) * (1.25 if i == 4 else 1), skin, 10, 7) for i in range(5)]; b.ring(lerp(fo, kn, .10), nrm(np.cross(fw, V(0, 0, 1))), nrm(np.cross(fw, np.cross(fw, V(0, 0, 1)))), s.rl[-1] * 1.22, s.rl[-1] * 1.22, .0078, gold, 24)
        if full > .8: lg = nrm(nrm(J['knL'] - J['thL']) + nrm(J['knR'] - J['thR']) - T[:, 1] * .15 + V(0, -.35 * max(0, B[1, 1]), 0)); fz = nrm(bz - lg * (bz @ lg)); kz = max((J['knL'] - hip) @ fz, (J['knR'] - hip) @ fz, 0); P = crv([hip + hz * (pd * 1.02 + .004) + hu * .02, hip + fz * (pd * 1.40 + .012) + lg * .10, hip + fz * max(pd * 1.55, kz * .62 + s.rl[0] * 1.22 + .030) + lg * .25, hip + fz * (kz + s.rl[1] * 1.28 + .030) + lg * .42], 7); b.ribbon(P, [bx] * len(P), np.linspace(.030, .064, len(P)), .004, panel, lambda u, xs: .009 * np.cos(xs * 9.4)); [b.tube(P + bx * np.linspace(.030, .064, len(P))[:, None] * x_ + bz * .0052, .0016, fold, 6) for x_ in (-.335, .335)]; b.ribbon(P[-3:] - V(0, .004, 0), [bx] * 3, .066, .007, hem, lambda u, xs: .009 * np.cos(xs * 9.4))
    # what hands do
    pr = p.get('prop3'); ax = {}
    if pr and pr['kind'] == 'bow': w = lambda sd: H[sd][-1] + nrm(H[sd][-1] - H[sd][-4]) * .030; h_, o_ = w(pr['far']), w(pr['near']); f_ = bow3(b, h_, o_, pr['k'], pr['nocked'], b.mat('#a8622a', shade=.34), gold, b.mat('#fff6e0', line=0, shade=.1), b.mat('#e8432e', line=.6), b.mat('#dfe6f2', line=.7, shade=.3)); u_ = nrm(V(0, 1, 0) - f_ * f_[1]); ax = {pr['far']: u_, pr['near']: u_}
    for sd in 'LR': hand3(b, J, sd, H[sd], skin, p.get('grip' + sd, 'relax') or 'relax', ax.get(sd))
    if getattr(s, 'quiver', None) and p.get('quiver', 1):
        q = lambda x, y, z: ch + TT @ V(x * cw, y * to, -cd - z); a, c = q(.35, -.45, .055), q(-1.0, .56, .050); d = nrm(c - a); m = b.mat('#8a4a24', shade=.36); b.capsule([a, lerp(a, c, .5), c], [.037, .045, .050], m, 18); [b.tube([lerp(a, c, k_) - d * .008, lerp(a, c, k_) + d * .008], lerp(.037, .050, k_) + .004, gold, 18) for k_ in (.10, .5, .93)]; x_ = nrm(np.cross(d, Z)); z_ = np.cross(d, x_); st = b.mat('#a8702e', line=.5); fe = [b.mat('#e8432e', line=.6), b.mat('#fff0d0', line=.6)]
        for i in range(5): c_ = c + d * .03 + (x_ * math.cos(i * 1.257) + z_ * math.sin(i * 1.257)) * .026; e_ = c_ + d * (.12 + .02 * (i % 2)); b.tube([c_, e_], .0042, st, 7); b.ribbon([e_ - d * .058, e_ - d * .02, e_ + d * .004], [x_ + z_ * .3] * 3, [.012, .016, .003], .003, fe[i % 2])
    for sd in 'LR': J['H3' + sd] = H[sd]
    return b, J
LAMP = None
def draw(s, pen, cam, p, t=0.):
    """The same call as the drawn draw()."""
    p = dict(p); v = cam.p - np.asarray(p['hip'], float); p.setdefault('camyaw', math.atan2(v[0], v[2])); s.__dict__['_p'] = p; b, J = build(s, p, t); c = pen.c; tm = c.getTotalMatrix(); zoom = math.sqrt(abs(tm.getScaleX() * tm.getScaleY() - tm.getSkewX() * tm.getSkewY())) or 1.; SS = float(np.clip(zoom, .15, 1.6)) * 2.
    J['S'] = cam(J['chest'])[2]; S = J['S']; J['lw'] = cl(s.lw * S, 2.2, 13); J['camyaw'] = p['camyaw']
    for sd in 'LR': J['P' + sd] = cam.many(J['H3' + sd])[:, :2]
    V_ = np.vstack(b.V); Q = cam.many(V_); ok = Q[:, 3] > .08
    if not ok.any(): return J
    inv = skia.Matrix(); vis = skia.Rect.Make(c.getDeviceClipBounds())
    if tm.invert(inv): vis = inv.mapRect(vis)
    pad = J['lw'] * 1.5 + 3; x0, y0 = Q[ok, 0].min() - pad, Q[ok, 1].min() - pad; x1, y1 = Q[ok, 0].max() + pad, Q[ok, 1].max() + pad; x0, y0, x1, y1 = max(x0, vis.left()), max(y0, vis.top()), min(x1, vis.right()), min(y1, vis.bottom())
    halo = getattr(s, 'halo', None)
    if halo and p.get('halo', 1): h = cam(J['head']); r = s.head * h[2]; a = p.get('halo', 1); glow(c, h, r * 3.4, halo, .55 * a); c.drawCircle(float(h[0]), float(h[1]), float(r * 1.75), paint(halo, .30 * a)); c.drawCircle(float(h[0]), float(h[1]), float(r * 1.75), paint(lite(halo, .5), .85 * a, stroke=max(2, r * .05)))
    if x1 - x0 < 2 or y1 - y0 < 2: return J
    w, h = int(math.ceil((x1 - x0) * SS)), int(math.ceil((y1 - y0) * SS)); P3 = np.stack([(Q[:, 0] - x0) * SS, (Q[:, 1] - y0) * SS, Q[:, 3]], 1); Z = np.full((h, w), 1e9); I = np.zeros((h, w), np.int32); NB = np.zeros((h, w, 3), np.float32); UB = np.full((h, w, 2), -9., np.float32)
    _raster(P3, np.vstack(b.N).astype(np.float32), np.vstack(b.U).astype(np.float32), np.vstack(b.T).astype(np.int64), np.concatenate(b.M), Z, I, NB, UB); Zf = Z.astype(np.float32); A = I > 0
    G = np.array([0] + [m['group'] for m in b.mats], np.int32)[I]; px = S * SS
    for ax in (0, 1): NB = _soften(NB, Zf, G, int(cl(px * .026, 1, 26)), .045, ax)
    NB /= np.linalg.norm(NB, axis=2, keepdims=True) + 1e-9; lx, ly = pen.L if hasattr(pen, 'L') else (.6, -.8); L = uni(cam.r * lx * .95 - cam.u * ly * .95 - cam.f * .62).astype(np.float32); nl = NB @ L; facing = -(NB @ cam.f.astype(np.float32)); nl = np.where(facing < -.15, -nl, nl)
    # flat colour, one soft step into shade, a breath of light on top
    col = np.array([[0, 0, 0]] + [RGB(m['col']) for m in b.mats], np.float32); dk = np.array([[0, 0, 0]] + [RGB(mix(m['col'], '#2a0f28', m['shade'])) for m in b.mats], np.float32); hi = np.array([[0, 0, 0]] + [RGB(lite(m['col'], .10 + .16 * m['gloss'])) for m in b.mats], np.float32); st = lambda x, a, c_: np.clip((x - a) / (c_ - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (c_ - a), 0, 1))
    k1 = st(nl, -.02, .16)[..., None]; k2 = (st(nl, .45, 1.05) * .75)[..., None]; im = dk[I] * (1 - k1) + (col[I] * (1 - k2) + hi[I] * k2) * k1; gl = np.array([0] + [m['gloss'] for m in b.mats], np.float32)[I]; sp = (st(nl, .90, .94) * gl * .55)[..., None]; im = im * (1 - sp) + 255 * sp
    for i, m in enumerate(b.mats):
        if m['tex'] is None: continue
        q = I == i + 1
        if not q.any(): continue
        tx = m['tex']; sz = tx.shape[0]; u = UB[q]; g = _look(tx, u[:, 0] * sz - .5, u[:, 1] * sz - .5); a = g[:, 3:] / 255; sh = .84 + .16 * k1[q]; im[q] = im[q] * (1 - a) + np.stack([g[:, 2], g[:, 1], g[:, 0]], 1) * sh * a
    # lines: round the person, and where one thing stands before another
    lnw = max(1., J['lw'] * SS * .52); li = np.array([0] + [m['line'] for m in b.mats], np.float32); E = np.zeros((h, w), np.uint8); Lm = li[I]; lc = np.zeros((h, w, 3), np.float32); LC = np.array([[0, 0, 0]] + [RGB(mix(m['col'], '#2a0f18', .62)) for m in b.mats], np.float32)
    for dy, dx in ((0, 1), (1, 0), (1, 1), (1, -1)):
        a = (slice(0, h - dy), slice(max(0, -dx), w - max(0, dx))); c_ = (slice(dy, h), slice(max(0, dx), w - max(0, -dx))); da = Zf[a] - Zf[c_]; Ia, Ic = I[a], I[c_]; Ga, Gc = G[a], G[c_]; same = (Ga == Gc) & (Ga > 0); e = np.where(same, np.abs(da) > .030, (Ia != Ic)); near_a = da < 0; k_ = np.where(near_a, Lm[a], Lm[c_]) * e; far_l = np.minimum(np.where(Ia > 0, Lm[a], 1), np.where(Ic > 0, Lm[c_], 1)); k_ = np.minimum(k_, far_l + .45)
        val = (k_ * 200).astype(np.uint8); E[a] = np.maximum(E[a], val); q = val > 0; cc = np.where(near_a[..., None], LC[Ia], LC[Ic]); t_ = lc[a]; t_[q] = cc[q]
    k = int(round(lnw)); K = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * (k // 2) + 1,) * 2); Ed = cv2.dilate(E, K); lcd = cv2.dilate(lc, K); La = (Ed.astype(np.float32) / 200)[..., None] * .80; La = np.clip(La, 0, .85)
    al = np.maximum(A.astype(np.float32)[..., None], La); im = np.where(A[..., None], im, lcd); im = im * (1 - La) + lcd * La; out = np.concatenate([im * al, al * 255], 2)
    out = cv2.resize(out.astype(np.float32), (max(1, int(round(w / 2))), max(1, int(round(h / 2)))), interpolation=cv2.INTER_AREA); arr = np.ascontiguousarray(np.clip(out, 0, 255).astype(np.uint8)); img = skia.Image.fromarray(arr, skia.kRGBA_8888_ColorType, skia.kPremul_AlphaType if hasattr(skia, 'kPremul_AlphaType') else None) if False else skia.Image.MakeRasterData(skia.ImageInfo.Make(arr.shape[1], arr.shape[0], skia.kRGBA_8888_ColorType, skia.kPremul_AlphaType), skia.Data.MakeWithCopy(arr.tobytes()), arr.shape[1] * 4)
    c.drawImageRect(img, skia.Rect.MakeXYWH(float(x0), float(y0), float(w / SS), float(h / SS)), skia.SamplingOptions(skia.FilterMode.kLinear), None)
    hs = p.get('held') or []; hs = [hs] if isinstance(hs, dict) else hs
    if not p.get('prop3'): J['hold'] = {k for h_ in hs for k in h_['hands']}; [h_['draw'](J) for h_ in hs]
    return J
CAN = lambda s: isinstance(s, Hero) or type(s) is Epic
def on():
    """From now on everybody this engine knows is drawn as a solid. It goes through studio's own draw(), so the checks see the solids too."""
    import studio; old = studio._draw
    if getattr(old, 'solid', False): return
    def d(s, pen, cam, p, t=0.): return draw(s, pen, cam, p, t) if CAN(s) and s.legs and not isinstance(s, (Vanara, Lady)) and not getattr(s, 'manyheads', 0) and not getattr(s, 'arms4', None) else old(s, pen, cam, p, t)
    d.solid = True; studio._draw = d
