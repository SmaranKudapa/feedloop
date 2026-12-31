"""One world in true depth. Everything in a picture (ground, trees, houses, people, what they hold) is a real shape in space and is tested against one shared depth map, point by point:
whoever stands behind a tree is hidden by it, whoever stands on the ground throws a shadow on it, and nothing can be painted in the wrong order, whatever order the film draws in.

    b = Body(); m = b.mat('#c8703a'); b.ball(V(0,1,0), np.eye(3), .3, m); put(c, cam, b)      draw your own thing

A picture starts afresh when a place is drawn (forest(), palace(), …) or when the camera changes. Things of a place are built once per film and stay where they are."""
import math
import numpy as np, skia, cv2
from numba import njit
from core import *
uni = lambda v: np.asarray(v, float) / (np.linalg.norm(v) + 1e-9)
SS = 2          # points per pixel, each way
NOW = dict(layer=None, layers={}, cam=None, hands=[], keep=[], survey=False, blind=False, meet=None, met=None, feel=None, ghost=0, holds=None, pin=None, roll=0., nth=-1, then=None, note=None, track=None, everyone=())
def skip():
    """Nothing is drawn: the film is only being surveyed, or measured."""
    return NOW['survey'] or NOW['blind']
CAMS = {}       # where every shot of the film looks from, per place: nothing tall is ever put in the way of any of them, so nothing has to vanish
KEEP = {}       # what was built once
SUN = uni(V(-.42, .86, .40))
# ---------------------------------------------------------------- which triangle is nearest in each point
@njit(cache=True, fastmath=True)
def _raster(P, N, U, T, M, Z, I, NB, UB, ox, oy):
    h, w = Z.shape
    for q in range(T.shape[0]):
        a, b, c = T[q, 0], T[q, 1], T[q, 2]; x0, y0, z0 = P[a, 0] - ox, P[a, 1] - oy, P[a, 2]; x1, y1, z1 = P[b, 0] - ox, P[b, 1] - oy, P[b, 2]; x2, y2, z2 = P[c, 0] - ox, P[c, 1] - oy, P[c, 2]
        if z0 < .05 or z1 < .05 or z2 < .05: continue
        mx, Mx, my, My = min(x0, x1, x2), max(x0, x1, x2), min(y0, y1, y2), max(y0, y1, y2)
        if Mx < 0 or My < 0 or mx > w or my > h: continue
        ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(ar) < 1e-6: continue
        lx = max(0, int(math.floor(mx))); hx = min(w - 1, int(math.ceil(Mx))); ly = max(0, int(math.floor(my))); hy = min(h - 1, int(math.ceil(My))); i0, i1, i2 = 1 / z0, 1 / z1, 1 / z2; d1x, d1y = (y2 - y0) / ar, -(x2 - x0) / ar; d2x, d2y = -(y1 - y0) / ar, (x1 - x0) / ar
        for y in range(ly, hy + 1):
            py = y + .5 - y0; e1 = py * d1y - x0 * d1x; e2 = py * d2y - x0 * d2x
            for x in range(lx, hx + 1):
                px = x + .5; w1 = px * d1x + e1; w2 = px * d2x + e2; w0 = 1 - w1 - w2
                if w0 < -1e-5 or w1 < -1e-5 or w2 < -1e-5: continue
                z = 1 / (w0 * i0 + w1 * i1 + w2 * i2)
                if z < Z[y, x]:
                    Z[y, x] = z; I[y, x] = M[q]; k0, k1, k2 = w0 * i0 * z, w1 * i1 * z, w2 * i2 * z
                    for j in range(3): NB[y, x, j] = N[a, j] * k0 + N[b, j] * k1 + N[c, j] * k2
                    if U.shape[0] > 1:
                        for j in range(2): UB[y, x, j] = U[a, j] * k0 + U[b, j] * k1 + U[c, j] * k2
@njit(cache=True, fastmath=True)
def _decal(P, T, Z, S, ox, oy):
    """Marks the points where these triangles lie ON what is already there: a shadow on the ground."""
    h, w = Z.shape
    for q in range(T.shape[0]):
        a, b, c = T[q, 0], T[q, 1], T[q, 2]; x0, y0, z0 = P[a, 0] - ox, P[a, 1] - oy, P[a, 2]; x1, y1, z1 = P[b, 0] - ox, P[b, 1] - oy, P[b, 2]; x2, y2, z2 = P[c, 0] - ox, P[c, 1] - oy, P[c, 2]
        if z0 < .05 or z1 < .05 or z2 < .05: continue
        mx, Mx, my, My = min(x0, x1, x2), max(x0, x1, x2), min(y0, y1, y2), max(y0, y1, y2)
        if Mx < 0 or My < 0 or mx > w or my > h: continue
        ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(ar) < 1e-6: continue
        lx = max(0, int(math.floor(mx))); hx = min(w - 1, int(math.ceil(Mx))); ly = max(0, int(math.floor(my))); hy = min(h - 1, int(math.ceil(My))); i0, i1, i2 = 1 / z0, 1 / z1, 1 / z2
        for y in range(ly, hy + 1):
            for x in range(lx, hx + 1):
                if S[y, x]: continue
                px, py = x + .5, y + .5; w1 = ((px - x0) * (y2 - y0) - (x2 - x0) * (py - y0)) / ar; w2 = ((x1 - x0) * (py - y0) - (px - x0) * (y1 - y0)) / ar; w0 = 1 - w1 - w2
                if w0 < -1e-4 or w1 < -1e-4 or w2 < -1e-4: continue
                z = 1 / (w0 * i0 + w1 * i1 + w2 * i2)
                if abs(z - Z[y, x]) < .012 + .012 * z: S[y, x] = 1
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
@njit(cache=True, fastmath=True)
def _shade(I, Z, NB, col, dk, hi, P, L, F, fog, f0, f1, fk, out, K1):
    """Flat colour, one step into shade, one into light. P per colour: shade from, to, light from, to, how much light, gloss, flat."""
    h, w = I.shape
    for y in range(h):
        for x in range(w):
            i = I[y, x]
            if i == 0: continue
            if P[i, 6] > .5: k1 = 1.; k2 = 0.; sp = 0.
            else:
                a, b, c = NB[y, x, 0], NB[y, x, 1], NB[y, x, 2]; n = math.sqrt(a * a + b * b + c * c) + 1e-9; nl = (a * L[0] + b * L[1] + c * L[2]) / n
                if (a * F[0] + b * F[1] + c * F[2]) / n > .15: nl = -nl
                u = min(1., max(0., (nl - P[i, 0]) / (P[i, 1] - P[i, 0]))); k1 = u * u * (3 - 2 * u); u = min(1., max(0., (nl - P[i, 2]) / (P[i, 3] - P[i, 2]))); k2 = u * u * (3 - 2 * u) * P[i, 4]; u = min(1., max(0., (nl - .90) / .04)); sp = u * u * (3 - 2 * u) * P[i, 5] * .55
            g = min(1., max(0., (Z[y, x] - f0) / (f1 - f0))); g = g * (2 - g) * fk * P[i, 7]; K1[y, x] = k1
            for j in range(3): v = dk[i, j] * (1 - k1) + (col[i, j] * (1 - k2) + hi[i, j] * k2) * k1; v = v * (1 - sp) + 255 * sp; out[y, x, j] = v * (1 - g) + fog[j] * g
@njit(cache=True, fastmath=True)
def _edges(I, G, Z, li, LC, E, lc):
    """Marks every point where one thing stands before another, with the line strength and colour of the nearer one."""
    h, w = I.shape
    for y in range(h):
        for x in range(w):
            i = I[y, x]
            for q in range(4):
                yy = y + (q > 0); xx = x + (1 if q in (0, 2) else -1 if q == 3 else 0)
                if yy >= h or xx >= w or xx < 0: continue
                j = I[yy, xx]
                if i == j and (i == 0 or G[y, x] == 0): continue
                da = Z[y, x] - Z[yy, xx]; n = i if da < 0 else j
                if n == 0: continue
                if G[y, x] == G[yy, xx] and G[y, x] > 0:
                    if abs(da) <= .030: continue
                elif i == j: continue
                k = min(li[n], min(li[i] if i > 0 else 1., li[j] if j > 0 else 1.) + .45); v = int(k * 200)
                if v > E[y, x]: E[y, x] = v
                if v > 0:
                    for c in range(3): lc[y, x, c] = LC[n, c]

# ---------------------------------------------------------------- shapes
RGB = lambda h: np.array([int(h.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)], np.float32)
nrm = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)
def crv(P, n=6):
    P = np.asarray(P, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); u = np.linspace(0, 1, n, endpoint=False)[None, :, None]; a, b, c, d = Q[:-3, None], Q[1:-2, None], Q[2:-1, None], Q[3:, None]
    return np.vstack([(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u ** 2 + (3 * b - a - 3 * c + d) * u ** 3)).reshape(-1, P.shape[1]), P[-1:]])
_fib = lambda n: np.stack([np.sqrt(1 - (1 - 2 * (np.arange(n) + .5) / n) ** 2) * np.cos(np.arange(n) * 2.399963), 1 - 2 * (np.arange(n) + .5) / n, np.sqrt(1 - (1 - 2 * (np.arange(n) + .5) / n) ** 2) * np.sin(np.arange(n) * 2.399963)], 1)
class Body:
    """Shapes and their colours. Every maker takes a colour made with mat()."""
    def __init__(s): s.V, s.N, s.U, s.T, s.M, s.n, s.mats, s.C, s.W, s.ready = [], [], [], [], [], 0, [], [], [], None
    def mat(s, col, group=0, line=1., tex=None, shade=.26, gloss=0., flat=False, toon=None, dk=None, hi=None, fog=1., cast=True):
        """group: parts with the same number (not 0) melt together. line: outline. flat: no light on it. toon='leaf': crisp steps. cast: throws a shadow."""
        s.mats.append(dict(col=col, group=group, line=line, tex=tex, gloss=gloss, flat=flat, dk=dk or mix(col, '#2a0f28', shade), hi=hi or lite(col, .10 + .16 * gloss), st=(-.06, .02, .40, .48, 1.) if toon else (-.02, .16, .45, 1.05, .75), fog=fog, cast=cast)); return len(s.mats)
    def raw(s, V_, N, T, m, uv=None, sway=0.):
        """points, normals, triangles."""
        V_ = np.asarray(V_, float); s.V.append(V_); s.N.append(np.asarray(N, float)); s.U.append(np.zeros((len(V_), 2)) - 9 if uv is None else uv); s.T.append(np.asarray(T) + s.n); s.M.append(np.full(len(T), m, np.int32)); s.W.append(np.broadcast_to(np.asarray(sway, float), (len(V_),))); s.n += len(V_)
    def grid(s, R, m, closed=True, caps=True, uv=None, N=None, sway=0.):
        """R: rings (n, k, 3)."""
        R = np.asarray(R, float); n, k = R.shape[:2]
        if N is None:
            du = np.roll(R, -1, 1) - np.roll(R, 1, 1) if closed else np.gradient(R, axis=1); dv = np.gradient(R, axis=0); N = np.cross(du, dv); c = R.mean(1, keepdims=True)
            if closed: N = N * np.sign(np.sum(N * (R - c), axis=(1, 2), keepdims=True) + 1e-12)
            N = nrm(N)
        i = np.arange(n - 1)[:, None] * k; j = np.arange(k if closed else k - 1)[None]; j2 = (j + 1) % k; q = np.stack([i + j, i + j2, i + k + j2, i + k + j], -1).reshape(-1, 4); s.raw(R.reshape(-1, 3), N.reshape(-1, 3), np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]), m, None if uv is None else uv(R.reshape(-1, 3)), sway)
        if closed and caps:
            for e, sg in ((0, -1), (n - 1, 1)): d = R[min(n - 1, e + 1)].mean(0) - R[max(0, e - 1)].mean(0); a = np.arange(k); s.raw(np.vstack([R[e], R[e].mean(0)]), np.tile(nrm(d * sg), (k + 1, 1)), np.stack([a, (a + 1) % k, np.full(k, k)], 1), m, None, sway if np.ndim(sway) == 0 else 0.)
    def tube(s, P, R, m, n=14, up=None, flat=1., sway=0.):
        P = np.asarray(P, float); R = np.broadcast_to(np.asarray(R, float), (len(P),)); T = nrm(np.gradient(P, axis=0)); a = np.asarray(up if up is not None else (V(0, 1, 0) if abs(T[0][1]) < .8 else V(1, 0, 0)), float); A = np.zeros_like(P)
        for i in range(len(P)): a = a - T[i] * (a @ T[i]); a = a / (np.linalg.norm(a) + 1e-9); A[i] = a
        B = np.cross(T, A); h = np.linspace(0, TAU, n, endpoint=False)[None, :, None]; s.grid(P[:, None] + R[:, None, None] * (np.cos(h) * A[:, None] * flat + np.sin(h) * B[:, None]), m, sway=sway)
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
    def lathe(s, p, prof, m, n=32, ax=None, bump=None):
        """Turned on a wheel: prof [(radius, height), …] from the foot p up (domes, pots, pillars, wheels). ax: 3x3, its y is the axis."""
        A = np.eye(3) if ax is None else np.asarray(ax, float); p = np.asarray(p, float); s.loft([(p + A[:, 1] * y, A[:, 0], A[:, 2], max(r, 1e-4), max(r, 1e-4)) for r, y in prof], m, n, bump)
    def box(s, p, half, m, ax=None):
        """A box round its middle p; half: half sizes."""
        A = np.eye(3) if ax is None else np.asarray(ax, float); h = np.asarray(half, float); p = np.asarray(p, float)
        for i in range(3):
            j, k = (i + 1) % 3, (i + 2) % 3
            for g in (-1, 1): q = np.array([p + A[:, i] * h[i] * g + A[:, j] * h[j] * a + A[:, k] * h[k] * b for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]); s.raw(q, np.tile(A[:, i] * g, (4, 1)), [[0, 1, 2], [0, 2, 3]], m)
    def slab(s, P, m, n=None, sway=0.):
        """A flat outline (points in order, in space), both sides visible."""
        P = np.asarray(P, float); c = P.mean(0); k = len(P); nn = nrm(sum(np.cross(P[i] - c, P[(i + 1) % k] - c) for i in range(k))) if n is None else np.asarray(n, float); a = np.arange(k); s.raw(np.vstack([P, c]), np.tile(nn, (k + 1, 1)), np.stack([a, (a + 1) % k, np.full(k, k)], 1), m, None, sway if np.ndim(sway) == 0 else np.append(sway, np.mean(sway)))
    def ribbon(s, P, W, w, th, m, wave=None):
        P = np.asarray(P, float); T = nrm(np.gradient(P, axis=0)); w = np.broadcast_to(np.asarray(w, float), (len(P),)); A = np.asarray(W, float); A = nrm(A - T * (A * T).sum(1, keepdims=True)); B = np.cross(T, A); xs = np.linspace(-1, 1, 9); f = np.zeros((len(P), 9)) if wave is None else np.array([wave(i / (len(P) - 1), xs) for i in range(len(P))])
        top = P[:, None] + A[:, None] * (w[:, None] * xs)[..., None] + B[:, None] * (f + th)[..., None]; bot = top - B[:, None] * 2 * th; s.grid(np.concatenate([top, bot[:, ::-1]], 1), m)
        return top
    def ring(s, c, x, z, rx, rz, r, m, n=36): h = np.linspace(0, TAU, n + 1); s.tube(np.asarray(c) + np.outer(np.sin(h) * rx, x) + np.outer(np.cos(h) * rz, z), r, m, 10)
    def puff(s, p, r, m, seed=0, n=40, k=22, lobes=15, flat=1., sway=0., dark=0.):
        """A head of leaves, a bush, a cloud: many balls grown into one."""
        q = np.random.default_rng(seed); C = _fib(lobes) * q.uniform(.50, .68, (lobes, 1)); R = q.uniform(.44, .56, lobes); b = np.linspace(.02, math.pi - .02, k)[:, None]; h = np.linspace(0, TAU, n, endpoint=False)[None] + q.uniform(0, 1); D = np.stack([np.sin(b) * np.cos(h), np.cos(b) * np.ones_like(h), np.sin(b) * np.sin(h)], -1); g = D @ C.T; e = g * g - (C * C).sum(1) + R * R; t = np.where(e > 0, g + np.sqrt(np.maximum(e, 0)), 0); j = t.argmax(-1); t = t.max(-1); X = D * t[..., None]; nn = nrm(D * .62 + nrm(X - C[j]) * .55); F = np.array([1, flat, 1.]); Y = np.asarray(p, float) + X * r * F; s.grid(Y, m, N=nrm(nn / F), caps=False, sway=sway)
        if dark:  # its shadow, in fewer points
            i, j = np.linspace(0, k - 1, 11).astype(int), np.linspace(0, n - 1, 20).astype(int); a, d = np.arange(10)[:, None] * 20, np.arange(20)[None]; e = (d + 1) % 20; q_ = np.stack([a + d, a + e, a + 20 + e, a + 20 + d], -1).reshape(-1, 4); s.shadow(Y[i][:, j].reshape(-1, 3), np.concatenate([q_[:, [0, 1, 2]], q_[:, [0, 2, 3]]]))
    def shadow(s, P, T): s.C.append((np.asarray(P, float), np.asarray(T)))
    def pack(s):
        if s.ready is None: s.ready = (np.vstack(s.V), np.vstack(s.N).astype(np.float32), np.vstack(s.U).astype(np.float32), np.vstack(s.T).astype(np.int64), np.concatenate(s.M), np.concatenate(s.W) if any(np.any(w) for w in s.W) else None)
        return s.ready
    def table(s):
        if 'tab' not in s.__dict__ or s.tab[0] != len(s.mats):
            f = lambda k: np.array([[0, 0, 0]] + [RGB(m[k]) for m in s.mats], np.float32); s.tab = (len(s.mats), f('col'), f('dk'), f('hi'), np.array([[0] * 8] + [[*m['st'], m['gloss'], float(m['flat']), m['fog']] for m in s.mats], np.float32))
        return s.tab[1:]

# ---------------------------------------------------------------- the picture being made
class Layer:
    def __init__(s, key, w, h): s.key, s.w, s.h, s.Z, s.fog, s.sun, s.floor, s.solid, s.height = key, w, h, np.full((h, w), 1e9, np.float32), None, SUN, 0., False, None
# ---------------------------------------------------------------- everybody in the picture, known before anybody is drawn (touch.py)
def _where(c, cam): t = c.getTotalMatrix(); return tuple(np.round(np.concatenate([cam.p, cam.f, [cam.k / 1e3]]), 4)), round(t.getScaleX(), 3), round(t.getTranslateX()), round(t.getTranslateY())
def meet(cam, c, solid): NOW['meet'] is not None and not NOW['ghost'] and NOW['meet'].append((_where(c, cam), solid))
def crowd(cam, c):
    """The others who stand in the same picture as the figure that is drawn now (it is the next one in line), or None."""
    if NOW['met'] is None or NOW['ghost']: return None
    w = _where(c, cam); i = NOW['turn'] = NOW['turn'] + 1; return [q for k, (v, q) in enumerate(NOW['met']) if v == w and k != i]
def feel(c, cam, b):
    """Measuring: notes the shape instead of drawing it."""
    if NOW['ghost'] or not b.V: return
    if NOW.get('track') is not None and (b.n > 9000 or getattr(b, 'info', None) and b.info.get('person') is not None): return
    import sys; i = getattr(b, 'info', None) or {}; n = i.get('name'); f = sys._getframe(2)
    while not n and f: n = f.f_code.co_name if f.f_code.co_name not in ('put', 'f', 'g', '<lambda>', 'draw', 'solid_') else None; f = f.f_back
    X = np.concatenate(b.V)
    if NOW.get('track') is not None: NOW['track'].append((n or 'something', (X.min(0) + X.max(0)) / 2, float(np.ptp(X, axis=0).max()) / 2)); return
    T = np.concatenate(b.T); NOW['feel'].append(dict(at=_where(c, cam), name=n or 'something', X=X, T=T, person=i.get('person'), solid=i.get('solid') or (NOW['holds'] or (None,))[0], hands=i.get('hands') or (NOW['holds'] or (0, None))[1]))
def begin(): NOW.update(nth=-1, roll=0., layer=None, layers={}, cam=None, hands=[], keep=[])  # keep: skia does not hold on to pixels that a recorded picture (a reflection) draws later
def ghost(draw):
    """Draws something we can see through: it leaves nothing in the depth map, so it never hides what comes after it."""
    L = NOW['layer']; Z = L.Z.copy() if L is not None and not skip() else None; NOW['ghost'] += 1
    try: draw()
    finally: NOW['ghost'] -= 1
    if Z is not None: L.Z[:] = Z
def _key(c, cam, m, sz): return (tuple(np.round(np.concatenate([cam.p, cam.f, cam.u, [cam.k]]), 5)), tuple(round(float(x), 3) for x in m), sz)
def layer(c, cam, fresh=False):
    t = c.getTotalMatrix(); m = (t.getScaleX(), t.getSkewX(), t.getTranslateX(), t.getSkewY(), t.getScaleY(), t.getTranslateY()); z = c.getBaseLayerSize(); sz = (int(z.width()), int(z.height())); k = _key(c, cam, m, sz); G = NOW['layers']; L = G.get(k)
    if fresh or L is None:
        L = Layer(k, sz[0] * SS, sz[1] * SS); L.m = m; G.pop(k, None); G[k] = L
        while len(G) > 4: G.pop(next(iter(G)))  # a picture in a picture has its own depth, and we can come back to the first one
    if NOW['layer'] is not L: NOW['layer'] = L; NOW['hands'] = []
    NOW['cam'] = cam
    return L
def _project(cam, L, X):
    D = X - cam.p; z = D @ cam.f; zz = np.maximum(z, 1e-4); x = W / 2 + (D @ cam.r) * cam.k / zz; y = H / 2 - (D @ cam.u) * cam.k / zz; a, b, e, c_, d, f = L.m; return np.stack([(a * x + b * y + e) * SS, (c_ * x + d * y + f) * SS, z], 1)
def _clip(cam, X, N, U, T, M, near=.08):
    """Cuts triangles that pass behind the lens."""
    z = (X - cam.p) @ cam.f; a = z[T] >= near; n = a.sum(1); keep = n == 3; cut = np.nonzero((n > 0) & (n < 3))[0]
    if not len(cut): return X, N, U, T[keep], M[keep]
    XX, NN, UU, TT_, MM = [], [], [], [], []; b = len(X)
    for q in cut:
        i = T[q]; o = []
        for j in range(3):
            p, r = i[j], i[(j + 1) % 3]; zp, zr = z[p], z[r]
            if zp >= near: o.append((X[p], N[p], U[p] if len(U) > 1 else U[0]))
            if (zp >= near) != (zr >= near): k = (near - zp) / (zr - zp); o.append((X[p] + (X[r] - X[p]) * k, N[p] + (N[r] - N[p]) * k, U[p] + (U[r] - U[p]) * k if len(U) > 1 else U[0]))
        for j in range(1, len(o) - 1): TT_.append([b, b + j, b + j + 1]); MM.append(M[q])
        for x, y, u in o: XX.append(x); NN.append(y); UU.append(u)
        b += len(o)
    return np.vstack([X, XX]), np.vstack([N, np.array(NN, np.float32)]), np.vstack([U, np.array(UU, np.float32)]) if len(U) > 1 else U, np.vstack([T[keep], np.array(TT_, np.int64)]), np.concatenate([M[keep], np.array(MM, np.int32)])
def _blit(c, L, im, x0, y0):
    """im: premultiplied rgba, float, SS points per pixel, whose corner is (x0, y0) in points."""
    h, w = im.shape[:2]; o = np.clip(cv2.resize(im, (max(1, w // SS), max(1, h // SS)), interpolation=cv2.INTER_AREA), 0, 255).astype(np.uint8); o = np.ascontiguousarray(o); dt = skia.Data.MakeWithCopy(o.tobytes()); g = skia.Image.MakeRasterData(skia.ImageInfo.Make(o.shape[1], o.shape[0], skia.kRGBA_8888_ColorType, skia.kPremul_AlphaType), dt, o.shape[1] * 4); NOW['keep'] += [dt, g]; c.save(); c.resetMatrix(); c.drawImage(g, x0 // SS, y0 // SS); c.restore()
def lamp(cam, sun, pen=None):
    """The light stays where it is in the world; a part of it leans towards the lens, so a face is never lost in the dark."""
    lx, ly = pen.L if pen is not None and hasattr(pen, 'L') else (-.5, -.8); return uni(np.asarray(sun) * .62 + uni(cam.r * lx * .95 - cam.u * ly * .95 - cam.f * .62) * .62)
def _light(L): return (RGB(L.fog[0]), float(L.fog[1]), float(L.fog[2]), float(L.fog[3])) if L.fog else (np.zeros(3, np.float32), 1e6, 2e6, 0.)
def cast(c, cam, L, C, a=.24, col='#0c2420', im=None, box=None):
    """The shadow of points and triangles C on the floor. im: into this picture instead of onto the canvas."""
    if not L.solid or not C: return
    s = L.sun; S = None
    for X, T in C:
        h = np.maximum(X[:, 1] - L.floor, 0); Y = X - s * (h / s[1])[:, None]; Y[:, 1] = L.floor + .004
        if L.height is not None:  # hills: the shadow climbs with the ground
            g0 = L.height(X[:, 0], X[:, 2]); Y = X - s * (np.maximum(X[:, 1] - g0, 0) / s[1])[:, None]; Y[:, 1] = L.height(Y[:, 0], Y[:, 2]) + .004
        z = (Y - cam.p) @ cam.f; T = T[(z[T] > .08).all(1)]
        if not len(T): continue
        P = _project(cam, L, Y); ok = z > .08; x0, y0 = (0, 0) if box is None else box; ww, hh = L.w, L.h
        if im is None: x0, x1, y0, y1 = max(0, int(P[ok, 0].min()) // SS * SS), min(L.w, int(P[ok, 0].max() + 2 * SS) // SS * SS), max(0, int(P[ok, 1].min()) // SS * SS), min(L.h, int(P[ok, 1].max() + 2 * SS) // SS * SS); ww, hh = x1 - x0, y1 - y0
        if ww < 2 or hh < 2: continue
        if im is not None: S = np.zeros((L.h, L.w), np.uint8) if S is None else S; _decal(P, T, L.Z, S, 0., 0.)
        else: S = np.zeros((hh, ww), np.uint8); _decal(P, T, L.Z[y0:y0 + hh, x0:x0 + ww], S, float(x0), float(y0)); k = S.astype(np.float32)[..., None] * a; k = cv2.blur(k, (3, 3))[..., None]; S.any() and _blit(c, L, np.concatenate([k * RGB(col), k * 255], 2).astype(np.float32), x0, y0)
    if im is not None and S is not None: k = (S.astype(np.float32) * a)[..., None]; im[..., :3] = im[..., :3] * (1 - k) + RGB(col) * k
def put(c, cam, b, lw=0., pen=None, throw=True, t=0., soft=0., over=None, sway=.0):
    """Draws a Body into the world. lw: outline in pixels (0: none). soft: how far light runs across parts of one group (metres). over(im, I, UB, K1): paints on the surface."""
    if skip(): return
    if NOW['feel'] is not None: return feel(c, cam, b)
    L = layer(c, cam); z_ = math.sqrt(abs(L.m[0] * L.m[4] - L.m[1] * L.m[3])) or 1.; lw, soft = lw * z_, soft * z_; X, N, U, T, M, Wv = b.pack()
    if Wv is not None: X = X + (cam.r * 0 + V(1, 0, .4)) * (Wv * math.sin(t * .9))[:, None] + V(0, 0, 1) * (Wv * .5 * np.sin(t * 1.3 + X[:, 0]))[:, None]
    X_, N_, U_, T_, M_ = _clip(cam, X, N, U, T, M)
    if not len(T_): return
    P = _project(cam, L, X_); us = np.unique(T_) if len(T_) < 60000 else slice(None); q = P[us]; q = q[q[:, 2] > .05]; pad = int(lw * 2 * SS) + 2 * SS; clip = c.getDeviceClipBounds(); x0, y0, x1, y1 = max(clip.left() * SS, int(q[:, 0].min()) - pad), max(clip.top() * SS, int(q[:, 1].min()) - pad), min(clip.right() * SS, int(q[:, 0].max()) + pad), min(clip.bottom() * SS, int(q[:, 1].max()) + pad); x0, y0 = max(0, x0 // SS * SS), max(0, y0 // SS * SS); x1, y1 = min(L.w, -(-x1 // SS) * SS), min(L.h, -(-y1 // SS) * SS); w, h = x1 - x0, y1 - y0
    throw and cast(c, cam, L, b.C or [(X, T[np.array([True] + [m['cast'] for m in b.mats])[M]])])
    if w < 2 or h < 2: return
    Z = L.Z[y0:y1, x0:x1]; Zc = Z + .006; I = np.zeros((h, w), np.int32); NB = np.zeros((h, w, 3), np.float32); tx = any(m['tex'] is not None for m in b.mats) or over; UB = np.full((h, w, 2), -9., np.float32) if tx else np.zeros((1, 1, 2), np.float32)
    _raster(P, N_, U_ if tx else np.zeros((1, 2), np.float32), T_, M_, Zc, I, NB, UB, float(x0), float(y0)); A = I > 0; Zc = np.where(A, Zc, Z); L.Z[y0:y1, x0:x1] = Zc  # of two things in the same place the later one wins
    if not A.any(): return
    G = np.array([0] + [m['group'] for m in b.mats], np.int32)[I]
    if soft > 0 and G.any():
        for ax in (0, 1): NB = _soften(NB, Zc, G, int(cl(soft * SS, 1, 26)), .045, ax)
    col, dk, hi, Pm = b.table(); im = np.zeros((h, w, 3), np.float32); K1 = np.zeros((h, w), np.float32); _shade(I, Zc, NB, col, dk, hi, Pm, lamp(cam, L.sun, pen).astype(np.float32), cam.f.astype(np.float32), *_light(L), im, K1)
    for i, m in enumerate(b.mats):
        if m['tex'] is None: continue
        g_ = I == i + 1
        if g_.any(): z = m['tex'].shape[0]; u = UB[g_]; g = look(m['tex'], u[:, 0] * z - .5, u[:, 1] * z - .5); a = g[:, 3:] / 255; im[g_] = im[g_] * (1 - a) + g[:, [2, 1, 0]] * (.84 + .16 * K1[g_])[:, None] * a
    over and over(im, I, UB, K1); al = A.astype(np.float32)[..., None]
    if lw > 0: im, al = _lines(b, I, G, Zc, A, im, al, lw)
    _blit(c, L, np.concatenate([im * al, al * 255], 2), x0, y0)
def look(tx, x, y):
    """Colours of a painted sheet at points, nothing outside it."""
    n = tx.shape[0]; ok = (x > 0) & (y > 0) & (x < n - 1) & (y < n - 1); g = np.zeros((len(x), 4), np.float32)
    if not ok.any(): return g
    x, y = x[ok], y[ok]; i, j = x.astype(int), y.astype(int); fx, fy = (x - i)[:, None], (y - j)[:, None]; A = [(tx[j + b, i + a], (fx if a else 1 - fx) * (fy if b else 1 - fy)) for a in (0, 1) for b in (0, 1)]; al = sum(c[:, 3:] * w for c, w in A); g[ok] = np.concatenate([sum(c[:, :3] * c[:, 3:] * w for c, w in A) / (al + 1e-6), al], 1); return g
def _lines(b, I, G, Z, A, im, al, lw):
    """Round everything, and where one thing stands before another; never over something nearer."""
    h, w = I.shape; lnw = max(1., lw * SS * .52); li = np.array([0] + [m['line'] for m in b.mats], np.float32); E = np.zeros((h, w), np.uint8); lc = np.zeros((h, w, 3), np.float32); LC = np.array([[0, 0, 0]] + [RGB(mix(m['col'], '#2a0f18', .62)) for m in b.mats], np.float32)
    _edges(I, G, Z.astype(np.float32), li, LC, E, lc)
    k = int(round(lnw)); K = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * (k // 2) + 1,) * 2); Ed = cv2.dilate(E, K); lcd = cv2.dilate(lc, K); La = np.clip((Ed.astype(np.float32) / 200) * .80, 0, .85); zn = cv2.erode(np.where(A, Z, 1e9).astype(np.float32), K); La = np.where(A | (Z > zn - .02), La, 0)[..., None]
    al = np.maximum(al, La); im = np.where(A[..., None], im, lcd); return im * (1 - La) + lcd * La, al
def world(c, cam, bodies, fog=None, sun=None, floor=0., t=0., shade=.20, col='#0c2420'):
    """Starts the picture with a whole place: Bodies (built once) with shadows on its own ground."""
    if skip(): return
    if NOW['feel'] is not None: layer(c, cam, True); [NOW['feel'].append(dict(at=_where(c, cam), name='place', X=np.concatenate(b.V), T=np.concatenate(b.T), solid=None, hands=None, person=None)) for b in bodies if b.V]; return
    L = layer(c, cam, True); L.fog, L.sun, L.floor, L.solid = fog, SUN if sun is None else uni(np.asarray(sun, float)), floor, True; clip = c.getDeviceClipBounds(); x0, y0, x1, y1 = (int(v) * SS for v in (clip.left(), clip.top(), clip.right(), clip.bottom())); w, h = x1 - x0, y1 - y0
    if w < 2 or h < 2: return
    im = np.zeros((h, w, 3), np.float32); K1 = np.zeros((h, w), np.float32); A = np.zeros((h, w), bool); Z = np.ascontiguousarray(L.Z[y0:y1, x0:x1]); NB = np.zeros((h, w, 3), np.float32); UB = np.zeros((1, 1, 2), np.float32); sh = []
    for b in bodies:
        X, N, U, T, M, Wv = b.pack(); 
        if Wv is not None: X = X + V(1, 0, .4) * (Wv * np.sin(t * .9 + X[:, 0] * .3))[:, None]
        X_, N_, U_, T_, M_ = _clip(cam, X, N, U[:1], T, M)
        if not len(T_): continue
        I = np.zeros((h, w), np.int32); _raster(_project(cam, L, X_), N_, np.zeros((1, 2), np.float32), T_, M_, Z, I, NB, UB, float(x0), float(y0)); q = I > 0; col_, dk, hi, Pm = b.table(); _shade(I, Z, NB, col_, dk, hi, Pm, lamp(cam, L.sun).astype(np.float32), cam.f.astype(np.float32), *_light(L), im, K1); A |= q; sh += b.C
    L.Z[y0:y1, x0:x1] = Z
    if sh and shade > 0:
        S = np.zeros((h, w), np.uint8)
        for X, T in sh:
            hh = np.maximum(X[:, 1] - floor, 0); Y = X - L.sun * (hh / L.sun[1])[:, None]; Y[:, 1] = floor + .004; z = (Y - cam.p) @ cam.f; T = T[(z[T] > .08).all(1)]; len(T) and _decal(_project(cam, L, Y), T, Z, S, float(x0), float(y0))
        k = (S.astype(np.float32) * shade)[..., None]; im = im * (1 - k) + RGB(col) * k
    al = A.astype(np.float32)[..., None]; _blit(c, L, np.concatenate([im * al, al * 255], 2), x0, y0)
def once(key, make):
    """Built the first time it is needed, then the same thing for the whole film."""
    if key not in KEEP: KEEP[key] = make()
    return KEEP[key]
def seen_from(name, cam):
    """While the film is being surveyed, notes the camera. Afterwards: every camera of the film that looks at this place.
    A place out of the library keeps the cameras of the film that made it (pin), so the same trees and pillars stand there for ever."""
    if NOW['pin'] is not None: return NOW['pin'].get(repr(name), [])
    NOW['survey'] and CAMS.setdefault(name, []).append((cam.p.copy(), cam.f.copy())); return CAMS.get(name) or [(cam.p, cam.f)]
def known(name, other=()): return NOW['pin'].get(repr(name), []) if NOW['pin'] is not None else CAMS.get(name) or other
def blocks(cams, x, z, room=2.4):
    """Would something tall at (x, z) ever stand in the way? Then it never stands there at all."""
    for p, f in cams:
        d = V(x - p[0], z - p[2]); g = V(f[0], f[2]); g = g / (np.linalg.norm(g) + 1e-9); a = d @ g; b = abs(d @ V(-g[1], g[0]))
        if math.hypot(*d) < 1.3 or (-.3 < a < math.hypot(p[0], p[2]) + 1.5 and b < room * min(1., .35 + a * .3)): return True
    return False
