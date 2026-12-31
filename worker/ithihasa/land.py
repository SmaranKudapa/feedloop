"""Settings worth looking at. A place here is never an object on an empty plain: it has something close to the lens, a middle where the story plays, a far distance,
air between them, weather, light with a direction, and life that goes on by itself. Everything is solid (scene.py) and goes all the way back to the horizon.

    start(c, cam, t, mood, ground, bodies)      begins a picture: sky, painted ground, everything that stands
    ganges  falls  heights  greathall  warfield  whole places, ready to use
Build your own from the same parts: land3 (hills with real height), Turf (what the ground looks like), clouds, mist, shafts, flock, scatter."""
__all__ = ['fbm', 'Turf', 'land3', 'clouds', 'mist', 'cloudlets', 'layerpaint', 'shafts', 'flock', 'start', 'scatter', 'blades', 'rock3', 'pine3', 'shikhara', 'pavilion', 'boat3', 'cascade', 'mirrored', 'ganges', 'falls', 'heights', 'greathall', 'warfield', 'trooper', 'fighter', 'apart', 'legion', 'rows', 'wrap', 'wreck', 'smokes']
import scene
from scene import *
from nature3 import *
from nature3 import P_, _one, _t
from places3 import *
from beasts3 import bird, deer
import touch
from places import motes
from places3 import bunch, turn, flame_, banner_, folk, unseen, hut3, pillar_, X_, Y_, Z_
import worlds, places
from numba import njit, prange
from worlds import MOODS, shade, polar

# ---------------------------------------------------------------- noise, the same in the paint and in the hills
@njit(cache=True, fastmath=True)
def _h(i, j): n = math.sin(i * 127.1 + j * 311.7) * 43758.5453; return n - math.floor(n)
@njit(cache=True, fastmath=True)
def _vn(x, y):
    i, j = math.floor(x), math.floor(y); u, v = x - i, y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v)
    return (_h(i, j) * (1 - u) + _h(i + 1, j) * u) * (1 - v) + (_h(i, j + 1) * (1 - u) + _h(i + 1, j + 1) * u) * v
@njit(cache=True, fastmath=True)
def _fbm(x, y): return .55 * _vn(x, y) + .28 * _vn(x * 2.07 + 5.2, y * 2.07 + 1.3) + .17 * _vn(x * 4.3 + 9.1, y * 4.3 + 7.7)
@njit(cache=True)
def _many(X, Y):
    o = np.empty(X.shape[0])
    for i in range(X.shape[0]): o[i] = _fbm(X[i], Y[i])
    return o
def fbm(x, y): x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)); return _many(x.ravel().copy(), y.ravel().copy()).reshape(x.shape)

@njit(cache=True, fastmath=True, parallel=True)
def _turf(im, I, lo, hi_, UB, K1, pal, stroke, road, PT, rw, cam, fog, f0, f1, fk, t, off, big, shadowk, sh, rut):
    """Paints the ground, point by point: patches in crisp flat colours, a road, strokes of grass or ruts, the shadows of clouds that drift."""
    h, w = I.shape; n = pal.shape[0]
    for y in prange(h):
        for x in range(w):
            i = I[y, x]
            if i < lo or i > hi_: continue
            X0, Z0 = UB[y, x, 0], UB[y, x, 1]; X, Z = X0 + off, Z0; d = math.sqrt((X0 - cam[0]) ** 2 + (Z0 - cam[2]) ** 2 + cam[1] ** 2)
            v = .5 + 1.5 * (_fbm(X * big, Z * big) - .5) + .30 * (_vn(X * .5, Z * .5) - .5) * min(1., 30. / d) + .12 * (_vn(X * 2.6, Z * 2.6) - .5) * min(1., 9. / d); v = min(.999, max(0., v)) * (n - 1); q = int(v); f = v - q; e = .035 + .0025 * d; f = min(1., max(0., (f - .5) / e + .5))
            r = pal[q, 0] * (1 - f) + pal[q + 1, 0] * f; g = pal[q, 1] * (1 - f) + pal[q + 1, 1] * f; b = pal[q, 2] * (1 - f) + pal[q + 1, 2] * f
            onroad = 0.
            if PT.shape[0] > 1:
                m = 1e9
                for k in range(PT.shape[0] - 1):
                    ax, az, bx, bz = PT[k, 0], PT[k, 1], PT[k + 1, 0], PT[k + 1, 1]; vx, vz = bx - ax, bz - az; u = min(1., max(0., ((X - ax) * vx + (Z - az) * vz) / (vx * vx + vz * vz + 1e-9))); m = min(m, math.hypot(X - ax - vx * u, Z - az - vz * u))
                m += (.5 - _vn(X * .9, Z * .9)) * rw * .7; a = min(1., max(0., (rw - m) / (.05 + .006 * d))); onroad = a; r, g, b = r + (road[0] - r) * a, g + (road[1] - g) * a, b + (road[2] - b) * a
            if d < 34:
                s = _vn(X * (15. if rut < .5 else .7), Z * (6. if rut < .5 else 8.)); a = min(1., max(0., (s - .70) / .06)) * (1 - d / 34) * .45 * (1 - .8 * onroad); r, g, b = r + (stroke[0] - r) * a, g + (stroke[1] - g) * a, b + (stroke[2] - b) * a
            if shadowk > 0: a = min(1., max(0., (_fbm(X * .022 + t * .012, Z * .022 + 3.) - .52) / .03)) * shadowk; r, g, b = r + (sh[0] - r) * a, g + (sh[1] - g) * a, b + (sh[2] - b) * a
            a = (1 - K1[y, x]) * .42; r, g, b = r + (sh[0] - r) * a, g + (sh[1] - g) * a, b + (sh[2] - b) * a
            k = min(1., max(0., (d - f0) / (f1 - f0))); k = k * (2 - k) * fk; im[y, x, 0] = r + (fog[0] - r) * k; im[y, x, 1] = g + (fog[1] - g) * k; im[y, x, 2] = b + (fog[2] - b) * k
class Turf:
    """What the ground looks like. cols: three to five flat colours that meet in patches. road: [(x, z), ...] and its width. ruts: long marks along x instead of grass."""
    def __init__(s, cols, stroke=None, road=None, wide=1.3, roadcol='#d8b078', big=.055, clouds=.30, dark='#1a3a4a', ruts=False): s.pal = np.array([RGB(c) for c in cols], np.float64); s.stroke = RGB(stroke or mix(cols[0], '#0a2a2a', .3)).astype(np.float64); s.PT = np.asarray(road, np.float64) if road is not None else np.zeros((1, 2)); s.w, s.road, s.big, s.clouds, s.dark, s.ruts = wide, RGB(roadcol).astype(np.float64), big, clouds, RGB(dark).astype(np.float64), float(ruts)
    def paint(s, cam, fog, t, off): F = (RGB(fog[0]).astype(np.float64), float(fog[1]), float(fog[2]), float(fog[3])) if fog else (np.zeros(3), 1e6, 2e6, 0.); return lambda im, I, UB, K1: _turf(im, I, 1, 1, UB, K1, s.pal, s.stroke, s.road, s.PT, s.w, cam.p, *F, t, off, s.big, s.clouds, s.dark, s.ruts)
def land3(key, height=None, r=1500., n=150, k=132):
    """The ground as one skin, fine near the middle and coarse far away. height(x, z): metres (arrays); leave it 0 where the story plays."""
    def make():
        R = np.concatenate([[0.], np.geomspace(.8, r, n - 1)]); A = np.linspace(0, TAU, k, endpoint=False); X, Z = R[:, None] * np.sin(A), R[:, None] * np.cos(A); Y_h = np.zeros_like(X) if height is None else height(X, Z); G = np.stack([X, Y_h, Z], -1); e = .02 * R[:, None] + .1
        if height is None: N = np.broadcast_to(Y_, G.shape)
        else: N = nrm(np.stack([-(height(X + e, Z) - height(X - e, Z)) / (2 * e), np.ones_like(X), -(height(X, Z + e) - height(X, Z - e)) / (2 * e)], -1))
        b = Body(); m = b.mat('#88aa66', cast=False); b.grid(G, m, N=N, caps=False, uv=lambda P: P[:, [0, 2]]); return b
    return once(('land', key), make)

# ---------------------------------------------------------------- sky, air, light
def clouds(c, cam, t, mood='day', seed=0, n=7, h=(4, 20), size=1., drift=.35, r=230.):
    """Towers of cloud standing round the horizon: a shaded body, a lit side towards the sun, a flat foot."""
    if skip(): return
    cols = MOODS[mood][0]; q = np.random.default_rng(seed + 40); L = []
    for i in range(n): L.append(((i + q.uniform(-.3, .3)) / n * TAU + t * .0016 * drift, r * q.uniform(.75, 1.1), q.uniform(*h), q.uniform(1.7, 4.2) * size, i))
    sunx = float(cam(cam.p + V(6., 0, -120))[0]) if cam.dir(V(.05, 0, -1))[2] < 0 else W / 2
    for a, R, y, z, i in sorted(L, key=lambda g: -g[1]):
        p = cam(cam.p * V(1, 0, 1) + polar(a, R, y))
        if p[3] < 30 or not -W * .5 < p[0] < W * 1.5: continue
        S = float(p[2]) * z; w = np.random.default_rng(seed * 31 + i); B = [((j - 6) * 4.6 + w.uniform(-1, 1), 0., w.uniform(3.6, 5.6)) for j in range(13)] + [((j - 4) * 4.4 + w.uniform(-1, 1), 5.5 + w.uniform(-1, 1), w.uniform(4.4, 6.4)) for j in range(9)] + [((j - 2) * 4.2 + w.uniform(-1.5, 1.5), 12 + w.uniform(-1.5, 1.5) - abs(j - 2) * 1.2, w.uniform(4.2, 6.2)) for j in range(5)] + [(w.uniform(-2, 2), 17., w.uniform(3.5, 5))]; far = cl((R / r - .7) / .5); k_ = dict(dusk=.42, fire=.50, storm=.25, night=.62).get(mood, 0.); lo, md, hi = mix(cols[4], cols[2], .30 + .3 * far), mix(mix(cols[2], cols[1], .35), cols[3], k_), mix(lite(cols[0], .55), cols[2], k_); d = -1 if sunx < p[0] else 1
        c.save(); c.clipRect(skia.Rect.MakeLTRB(-W, -H, W * 2, float(p[1] + 2.2 * S))); c.translate(float(p[0]), float(p[1]))
        for col, sx, sy, kk in ((lo, 0, 0, 1.), (md, d * 1.0, -1.2, .92), (hi, d * 2.0, -2.5, .74)): [c.drawCircle(float((x + sx) * S), float((-y_ + sy) * S), float(g * kk * S), paint(col)) for x, y_, g in B]
        c.restore()
def mist(c, cam, t, mood='dawn', z=(-14, -26, -40), h=2.2, a=.5, col=None, seed=0, wide=60., y=0.):
    """Banks of mist lying between one distance and the next: each hides what stands behind it, not what stands before it."""
    if skip(): return
    col = col or lite(MOODS[mood][0][2], .25); L = scene.NOW['layer']
    for i, zz in enumerate(z):
        a0, b0 = cam((cam.p[0] - wide, y, zz)), cam((cam.p[0] + wide, y, zz))
        if cam((cam.p[0], y, zz))[3] < 2: continue
        n = 40; X = np.linspace(cam.p[0] - wide, cam.p[0] + wide, n); T_ = h * (.55 + .45 * np.sin(X * .11 + i * 2 + t * .10) * np.sin(X * .043 - t * .06 + i)); p1 = cam.many(np.stack([X, y + T_, np.full(n, zz)], 1)); p0 = cam.many(np.stack([X, np.full(n, y - .3), np.full(n, zz)], 1)); d = float(cam((cam.p[0], y, zz))[3]); layerpaint(c, cam, d, lambda g: (g.drawPath(smooth([q[:2] for q in p1] + [q[:2] for q in p0[::-1]], True, .3), paint(col, a, blur=float(max(6., p1[n // 2][2] * h * .22))))))
def layerpaint(c, cam, d, draw):
    """Painted light, smoke or mist at distance d metres: solid things nearer than that stay in front of it."""
    L = scene.NOW['layer']
    if skip(): return
    if L is None: return draw(c)
    Z = L.Z[::SS, ::SS]; m = (Z < d).astype(np.uint8) * 255
    if not m.any(): return draw(c)
    m = cv2.blur(m, (3, 3)); h, w = m.shape; o = np.zeros((h, w, 4), np.uint8); o[..., 3] = m; dt = skia.Data.MakeWithCopy(np.ascontiguousarray(o).tobytes()); g = skia.Image.MakeRasterData(skia.ImageInfo.Make(w, h, skia.kRGBA_8888_ColorType, skia.kPremul_AlphaType), dt, w * 4); scene.NOW['keep'] += [dt, g]
    c.saveLayer(None, None); draw(c); c.save(); c.resetMatrix(); p = skia.Paint(); p.setBlendMode(skia.BlendMode.kDstOut); c.drawImage(g, 0, 0, skia.SamplingOptions(), p); c.restore(); c.restore()
def cloudlets(c, cam, L, col, a=.94, steps=5, dark='#4a2028', light='#fff0d0'):
    """Dust, smoke or spray as ONE cloud: L is a list of (place, radius in metres). Everything of about the same distance grows together: a dark foot, a body, a lit top. It hides what is behind it."""
    if skip() or not L: return
    P = np.array([p for p, _ in L], float); R = np.array([r for _, r in L], float); s = cam.many(P); ok = (s[:, 3] > .45) & (R > .004); s, R = s[ok], R[ok]
    if not len(R): return
    ed = np.unique(np.quantile(s[:, 3], np.linspace(0, 1, steps + 1))); ed[-1] += .01; T3 = (mix(col, dark, .30), .10, 0., 1.), (col, -.16, -.06, 1.), (mix(col, light, .20), -.34, -.12, .74)
    for lo, hi in reversed(list(zip(ed[:-1], ed[1:]))) if len(ed) > 1 else [(0, 1e9)]:
        m = (s[:, 3] >= lo) & (s[:, 3] < hi)
        if not m.any(): continue
        Q, q = s[m], R[m] * s[m][:, 2]; d = float(np.median(Q[:, 3])); fg = scene.NOW['layer'].fog if scene.NOW['layer'] else None; k = cl((d - fg[1]) / (fg[2] - fg[1])) * fg[3] * .7 if fg else 0.
        def go(g):
            pt = skia.Paint(); pt.setAlphaf(a); g.saveLayer(None, pt)
            for j, (cc, dy, dx, z) in enumerate(T3): pp = paint(mix(cc, fg[0], k) if fg else cc); [g.drawCircle(float(x + dx * r), float(y + dy * r), float(max(.6, r * z)), pp) for i, ((x, y, _, _), r) in enumerate(zip(Q, q)) if j < 2 or i % 3 == 0]
            g.restore()
        layerpaint(c, cam, d, go)
def shafts(c, cam, t, p, d=9., n=5, col='#fff2c0', a=.20, ln=11., spread=5., lean=(.55, 1., .1), seed=0, wide=.55):
    """Light falling in beams (through leaves, a window, a gap in the clouds) at distance d, round the ground point p."""
    if skip(): return
    q = np.random.default_rng(seed); u = uni(V(*lean)); p = np.asarray(p, float)
    def go(g):
        for i in range(n):
            f = p + V((i / max(1, n - 1) - .5) * spread + q.uniform(-.3, .3), 0, q.uniform(-.5, .5)); w = wide * q.uniform(.5, 1.3); A, B = cam(f), cam(f + u * ln); k = a * (.65 + .35 * math.sin(t * .8 + i * 2.1))
            if A[3] < .5 or B[3] < .5: continue
            g.drawPath(poly([A[:2] - V(w * A[2], 0), A[:2] + V(w * A[2], 0), B[:2] + V(w * .6 * B[2], 0), B[:2] - V(w * .6 * B[2], 0)]), paint(shader=lin(B[:2], A[:2], (0, col, k), (.7, col, k * .55), (1, col, 0)), blur=float(max(2, w * A[2] * .10)), mode='Screen'))
    layerpaint(c, cam, d, go)
def flock(c, cam, t, at=(0, 14, -45), n=14, r=12., size=1., col='#2a1c34', speed=.35, seed=0, line=False):
    """Birds far off, wheeling (or, with line=True, crossing in a V)."""
    if skip(): return
    q = np.random.default_rng(seed)
    for i in range(n):
        if line: s_ = (-1) ** i; p = V(*at) + V((t * speed * 9) - (i // 2) * 1.5, .4 * math.sin(t + i) - (i // 2) * .12, s_ * (i // 2) * 1.3)
        else: a = t * speed * q.uniform(.7, 1.3) + q.uniform(0, TAU); R = r * q.uniform(.35, 1); p = V(*at) + V(math.cos(a) * R, q.uniform(-.3, .3) * r + math.sin(a * 2) * .6, math.sin(a) * R * .6)
        s = cam(p)
        if s[3] < 2 or unseen(cam, p, .3): continue
        w = size * float(s[2]) * .75; f = math.sin(t * q.uniform(6, 9) + i * 1.7); x, y = float(s[0]), float(s[1]); g = skia.Path(); g.moveTo(x - w, y - f * w * .55); g.quadTo(x - w * .45, y - w * .42 - f * w * .2, x, y); g.quadTo(x + w * .45, y - w * .42 - f * w * .2, x + w, y - f * w * .55); g.quadTo(x + w * .4, y - w * .12 - f * w * .1, x, y + w * .17); g.quadTo(x - w * .4, y - w * .12 - f * w * .1, x - w, y - f * w * .55); c.drawPath(g, paint(col))
def start(c, cam, t, mood, turf, bodies=(), ground=None, height=None, sun=None, fog=None, cloud=7, cseed=0, off=0., csize=1., cheight=(4, 20), skysun=(6., 22., -120), rays=True, sky=True, shadows=True):
    """Begins a picture: the sky with its clouds, the painted ground, then everything that stands on it, with shadows that follow the ground."""
    if skip(): return
    if sky: P_(worlds.sky)(c, cam, t, mood, sun=skysun, clouds=0, rays=rays); cloud and clouds(c, cam, t, mood, cseed, cloud, cheight, csize)
    fog = fog or fogof(mood); g = ground or land3('flat')
    if NOW['feel'] is not None: world(c, cam, [b for b in bodies if b is not None], fog); return
    L = layer(c, cam, True); L.fog, L.sun, L.floor, L.solid, L.height = fog, uni(np.asarray(sun if sun is not None else sunof(mood), float)), 0., True, height
    put(c, cam, g, 0., t=t, throw=False, over=turf.paint(cam, fog, t, off)); B = [b for b in bodies if b is not None]
    for b in B if shadows else ():
        X, N, U, T, M, Wv = b.pack(); C = b.C or [(X, T[np.array([True] + [m['cast'] for m in b.mats])[M]])]; cast(c, cam, L, C, .26, mix(MOODS[mood][3], '#0c1a30', .55))
    for b in B: put(c, cam, b, getattr(b, 'lw', 0.), t=t, throw=False)
def scatter(key, make, spots, kinds=4, size=(.8, 1.2), seed=0):
    """Many of one thing: make(body, i) builds kind i at the origin, spots are (x, z) or (x, y, z)."""
    def f(): q = np.random.default_rng(seed); K = [Body() for _ in range(kinds)]; [make(b, i) for i, b in enumerate(K)]; return bunch([(K[i % kinds], p if len(p) == 3 else (p[0], 0, p[1]), q.uniform(0, TAU), q.uniform(*size)) for i, p in enumerate(spots)])
    return once(('scatter', key, len(spots), seed), f)
def blades(b, i=0, h=.34, col='#4a9a4a', hi='#9ad05a', flower=None, n=13):
    """One clump of tall grass, wide at the foot."""
    q = np.random.default_rng(i + 5); ms = b.mat(col, shade=.22, cast=False), b.mat(mix(col, hi, .5), shade=.15, cast=False); f = b.mat(flower, shade=.12, cast=False) if flower else 0
    for j in range(n):
        a = q.uniform(0, TAU); d = V(math.sin(a), 0, math.cos(a)); L = h * q.uniform(.6, 1.15); P = np.array([d * .03 + V(0, -.02, 0), d * L * .16 + V(0, L * .5, 0), d * L * .52 + V(0, L * .93, 0)]); s = np.cross(d, Y_); w = np.array([.020, .017, .001]) * (h / .34) ** .7; b.raw(np.vstack([P - s * w[:, None], P + s * w[:, None]]), np.tile(uni(V(0, .7, .3) + d * .5), (6, 1)), [[0, 3, 4], [0, 4, 1], [1, 4, 5], [1, 5, 2]], ms[j % 2])
        if flower and j % 4 == 0: [b.ball(P[-1] + V(math.cos(u) * .022, .006, math.sin(u) * .022), np.eye(3), .017, f, 6, 4) for u in np.linspace(0, TAU, 5, endpoint=False)]
def rock3(b, i=0, col='#8a8a96', moss=None, r=.5):
    q = np.random.default_rng(i + 60); m = b.mat(col, shade=.34); D = _dirs(); f = np.ones(len(D)); 
    for _ in range(9): n = uni(q.normal(size=3)); d = q.uniform(.62, .92); f = np.minimum(f, d / np.maximum(D @ n, 1e-3))
    X = D * np.minimum(f, 1.05)[:, None] * V(1, .74, .9) * r + V(0, r * .30, 0); b.grid(X.reshape(14, 22, 3), m, caps=False)
    if moss: ms = b.mat(moss, shade=.24, cast=False); k = 6; Q = X.reshape(14, 22, 3)[:k].copy(); Q[:, :] = Q + V(0, .012, 0) + nrm(Q - V(0, r * .3, 0)) * .012; b.grid(Q, ms, caps=False)
def _ledge(x, z):
    r = np.hypot(x * .55, np.where(z < 0, z * 1.15, z * .5)); return -np.clip((r - 6.6) / 2.2, 0, 1) ** 1.5 * 6 - np.clip((r - 8.4) / 20, 0, 1) * 60 + .35 * (fbm(x * .3 + 2, z * .3) - .5) * np.clip((r - 3) / 3, 0, 1) + np.clip((z - 3) / 9, 0, 1) * 3.0
def _dirs(): u = np.linspace(.02, math.pi - .02, 14)[:, None]; h = np.linspace(0, TAU, 22, endpoint=False)[None]; return np.stack([np.sin(u) * np.cos(h), np.cos(u) * np.ones_like(h), np.sin(u) * np.sin(h)], -1).reshape(-1, 3)

# ---------------------------------------------------------------- the field of Kurukshetra
SIDE = dict(good=('#f0e6cc', '#2f6fb0', '#e8b84a', '#d8e4f0'), evil=('#7a1f26', '#3a2430', '#c8843a', '#8a7a78'))   # cloth, sash, metal, shield
BUSY = dict(run=8, strike=8, stand=8, aim=4)   # how many moments of it are drawn
def fighter(side='good', i=0, ph=0, act='run'):
    """One soldier up close: a real person of the cast (own face, skin, beard, clothes, build), with a weapon in his fist and a shield on his arm, in one moment of what he does. i: who (12 of each side). Facing +z."""
    def make():
        import solid; from cast import soldier; from studio import stand, archer; from figure import MOOD
        s = once(('fighter', side, i), lambda: soldier(i * 3 + 1, 'good')); s.extra_ = True; q = np.random.default_rng(i * 17 + (side == 'evil') * 5); sd = SIDE[side]; s.wear, s.sash = (sd[0], mix(sd[0], sd[1], .45), sd[1], mix(sd[0], '#8a5a34', .4))[i % 4], sd[1]; s.armor = (sd[2], mix(sd[2], '#5a4a4a', .35), None)[i % 3]; s.scarf = False; s.sashlen = .34
        n = BUSY[act]; u = ph / n * TAU; kd = ('spear', 'sword', 'spear', 'axe', 'sword', 'gada')[i % 6]; face = ('roar', 'angry', 'effort', 'calm', 'angry', 'roar')[(i + (ph // 4 if act != 'run' else 0)) % 6]; face = face if face in MOOD else 'angry'; w1, w2, w3 = math.sin(u), math.cos(u), math.sin(u * 2); k = q.uniform(.8, 1.2)
        if act == 'run':
            F_ = lambda v, x: V(x, .06 + .34 * max(0, -math.cos(v)) ** 1.2, .46 * math.sin(v)); up = i % 3 == 0; p = dict(hip=V(.018 * w1, .76 + .045 * abs(w1), 0), yaw=0., lean=(.05 * w1, .22 + .05 * (i % 3)), twist=.26 * w1 * k, head=(.10 * math.sin(i * 1.7) - .05 * w1, -.12, .04 * w1), footL=F_(u, .09), footR=F_(u + math.pi, -.09), handL=V(.30, 1.04 + .05 * w3, .30 - .14 * w1 * k), handR=V(-.34, (1.52 if up else .92) + .06 * w2, .06 + (.10 if up else .30) * w1 * k)); d = uni(V(-.05, .10 if up else .42 + .12 * w1, 1.))
        elif act == 'strike':
            a = ease(ph / n, .0, .35) - ease(ph / n, .42, .62) * 1.6 + ease(ph / n, .75, 1.) * .6; p = {**stand(0, 0, .25, .70), 'footL': V(.14, .05, .26), 'footR': V(-.14, .05, -.26), 'lean': (.06 * w1, .10 - .28 * a), 'twist': -.55 * a * k, 'head': (.12, -.05, 0), 'handL': V(.28, 1.10 + .06 * w1, .34), 'handR': V(-.34 + .10 * (a < 0), 1.18 + .42 * max(a, 0) - .10 * (a < 0), .10 - .20 * a + .30 * max(0, -a))}; d = uni(V(.0, .35 + .9 * max(a, 0), 1 - 1.1 * max(a, 0)))
        elif act == 'aim': p = archer(None, 0, 0, .001, pull=(.25, .75, 1., 1.)[ph], up=.22 + .05 * (i % 4))
        else:
            g = i % 4; p = {**stand(0, 0, .12 * w1 * (g == 1), .75), 'footL': V(.12, .05, .06), 'footR': V(-.12, .05, -.04), 'hip': V(.030 * w1, .745 + .006 * w3, 0), 'lean': (-.05 * w1, .02 + .02 * w3 + .10 * (g == 2) * max(0, w1)), 'twist': .16 * w1 * (g != 0), 'head': (((.0, .5, .15, -.4)[g]) * w1, .10 * (g == 2) * w2, .05 * w1), 'handL': V(.27, .98 + .02 * w3 + .14 * (g == 3) * max(0, w2), .27), 'handR': V(-.33, 1.02 + (.16 * max(0, w1) if g == 2 else .02 * w1), .20)}; d = uni(V(.05 * w1, 1., .08 + .10 * (g == 1) * w2)); kd = 'spear' if kd != 'sword' else kd
        p.update(face=face, gripL='fist', gripR='fist', still=True); act == 'aim' and p.pop('held', None); b, J = solid.build(s, p, i + ph * .3)
        if act == 'aim': return b
        H = J['H3R']; h = H[-1] + nrm(H[-1] - H[-4]) * .03; d = touch.hold(J['solid'], h, d, solid.along(kd, 1.), 'R'); solid.item3(b, solid.above(J, h, d, kd, 1.), d, kd, 1., 0., J['TT'][:, 2]); H = J['H3L']; solid.item3(b, H[-1] + nrm(H[-1] - H[-4]) * .03 + V(.02, 0, .02), Y_, 'shield', 1.15, 0., uni(V(.25, 0, 1.)))
        return b
    def small():   # hundreds of these are kept: only what is needed
        b = make(); X, N, U, T, M, _ = b.pack(); o = Body(); o.mats = b.mats; o.ready = (X.astype(np.float32), N, U, T.astype(np.int32), M, None); return o
    return once(('fighter', side, i, ph, act), small)
def trooper(side='good', kind=0, ph=0, mood='dusk', near=True, act='run', who=0):
    """A soldier farther away, in one of eight moments of his run (or act='stand'/'aim'/'strike'), facing +z. kind: 0 spear, 1 sword, 2 bow, 3 standard; who: one of five faces and dresses."""
    def make():
        b = Body(); cl_, sa, me, shd = (shade(mood, k) for k in SIDE[side]); cl_ = mix(cl_, (sa, '#8a5a34', me, cl_, '#c89a5a')[who], (.45, .30, .30, 0, .35)[who]); sk = shade(mood, ('#a87048', '#8f5c3a', '#b98558', '#7a4a30', '#a06a44')[who]); w, s, a, d, sh, k_ = b.mat(cl_, shade=.32), b.mat(sk, shade=.32), b.mat(me, shade=.40, gloss=.5), b.mat(shade(mood, '#5a3420'), shade=.3), b.mat(sa, shade=.32), b.mat('#1a0f12', shade=.1); n = 9 if near else 6
        u = ph / 8 * TAU; run = act == 'run'; w_ = 0. if run else math.sin(u); bob = .05 * abs(math.sin(u)) if run else 0.; ln = .16 + .05 * (who % 3) if run else (.10 + .14 * w_ if act == 'strike' else .03 * w_); hip = V(.03 * w_, .80 + bob, 0); ch = hip + V(-.035 * w_, .50 * math.cos(ln), .50 * math.sin(ln)); hd = ch + V(.02 * w_, .29, .05)
        for i, x in ((0, -.10), (1, .10)):
            v = u + math.pi * i
            if run: f = V(x, .07 + .34 * max(0, -math.cos(v)) ** 1.2, .46 * math.sin(v)); kn = (hip + V(x, 0, 0) + f) / 2 + V(0, .06, .15 + .10 * max(0, -math.cos(v)))
            else: f = V(x * 1.7, .06, (.22 if i else -.22) * (act != 'stand')); kn = (hip + V(x, 0, 0) + f) / 2 + V(0, .0, .07)
            b.capsule(crv([hip + V(x, -.02, 0), kn, f], 3), np.linspace(.088, .046, 7), s, n); b.ball(f + V(0, -.02, .06), np.eye(3), V(.045, .035, .10), d, 7, 5)
        b.loft([(lerp(hip + V(0, -.30, -.05 * run), hip + V(0, .06, 0), v), X_, Z_, rx, rx * .8) for v, rx in ((0, .235), (.5, .20), (1, .165))], w, n * 2, lambda v, h: .05 * np.sin(h * 7) * (1 - v)); b.loft([(lerp(hip, ch, v) + V(0, .02, 0), X_, Z_, rx, rz) for v, rx, rz in ((0, .165, .125), (.45, .185, .135), (.85, .215, .135), (1., .16, .11), (1.1, .07, .07))], a, n * 2); b.tube([lerp(hip, ch, .95) + V(-.17, 0, .08), lerp(hip, ch, .5) + V(0, 0, .15), lerp(hip, ch, .05) + V(.16, 0, .06)], .035, sh, 5)
        b.ball(hd, np.eye(3), V(.100, .125, .110), s, 10, 8); hr_ = b.mat('#1c120e' if who != 4 else '#6a5a50', shade=.2)
        if who in (1, 4): b.lathe(hd + V(0, .025, 0), [(.118, -.01), (.142, .03), (.140, .075), (.10, .12), (.03, .145), (.002, .15)], sh if who == 1 else w, n + 3)   # a turban
        elif who == 3: b.lathe(hd + V(0, .015, -.012), [(.112, -.09), (.124, -.02), (.116, .05), (.08, .105), (.02, .128), (.002, .13)], hr_, n + 3); b.ball(hd + V(0, .15, -.03), np.eye(3), .045, hr_, 7, 5); b.ring(hd + V(0, .045, 0), X_, Z_, .118, .124, .010, a, 14)
        else: b.lathe(hd + V(0, .02, 0), [(.128, -.01), (.130, .03), (.105, .10), (.05, .15), (.018, .19), (.012, .27)], a, n + 3); b.ball(hd + V(0, .30, 0), np.eye(3), .030, sh, 6, 5)
        if near:   # a face: nose, eyes with brows, a beard or a moustache, a mouth that shouts
            wh_ = b.mat('#f4ead8', shade=.1); b.tube([hd + V(0, .012, .100), hd + V(0, -.030, .126)], [.010, .019], s, 6); [(b.ball(hd + V(x, .002, .098), np.eye(3), V(.021, .013, .012), wh_, 7, 5), b.ball(hd + V(x, .001, .108), np.eye(3), V(.010, .011, .006), k_, 6, 4), b.tube([hd + V(x * .45, .020, .108), hd + V(x * 1.0, .029, .106), hd + V(x * 1.6, .022, .094)], .0065, hr_, 4)) for x in (-.038, .038)]
            who in (0, 1, 4) and b.tube(crv([hd + V(-.058, -.056, .096), hd + V(0, -.046, .118), hd + V(.058, -.056, .096)], 2), .013, hr_, 5); who in (2, 4) and b.ball(hd + V(0, -.092, .044), np.eye(3), V(.074, .058, .068), hr_, 9, 6); b.ball(hd + V(0, -.070, .100), np.eye(3), V(.026, .008 + .012 * (act != 'stand'), .014), b.mat('#5a1a16', shade=.1), 7, 5)
        if near: [b.ball(ch + V(x, -.02, 0), np.eye(3), V(.085, .07, .085), a, 8, 6) for x in (-.21, .21)]
        S_ = lambda x: ch + V(x, -.03, 0); sw = math.sin(u) * .20 * run; arm = lambda x, el, ha: (b.capsule(crv([S_(x), el, ha], 3), np.linspace(.055, .036, 7), s, n - 1), b.ball(ha, np.eye(3), .045, s, 6, 5))
        if kind == 2: L, R = ch + V(.12, .02, .55), ch + V(-.10, .02, .06); arm(.21, ch + V(.24, -.06, .28), L); arm(-.21, ch + V(-.36, .0, -.05), R); P = crv([L + V(0, .62, -.16), L + V(0, .34, .03), L, L + V(0, -.34, .03), L + V(0, -.62, -.16)], 4); b.tube(P, .018, d, 5); b.tube([P[0], R, P[-1]], .005, k_, 3)
        else:
            up = act == 'strike'; H_ = ch + (V(-.30, .34 - .20 * max(0, -w_), .10 + .22 * max(0, -w_)) if up else V(-.31, -.12 + sw * .3 + .03 * w_, .20 + sw)); arm(-.21, ch + (V(-.42, .10, -.08) if up else V(-.33, -.26, -.06 + sw * .5)), H_); G = ch + V(.17, -.16, .34 - sw * .4); arm(.21, ch + V(.33, -.24, .10), G); r_ = .30; ax = np.stack([X_, Z_, -Y_], 1); b.lathe(G + V(0, 0, .03), [(r_, 0), (r_ * .92, .05), (r_ * .4, .10), (.01, .12)], b.mat(shade(mood, SIDE[side][3]), shade=.35, gloss=.3), 14, ax); b.ring(G + V(0, 0, .035), X_, Y_, r_, r_, .022, a, 14); b.ball(G + V(0, 0, .14), np.eye(3), .055, a, 7, 5)
            if kind == 1: e = uni(V(.05, .9, .25) if up else V(0, .55, .85)); b.ribbon([H_ + e * v for v in (.05, .5, .72, .82)], [Z_ - e * e[2]] * 4, [.030, .034, .026, .002], .008, b.mat(shade(mood, '#dfe6ee'), shade=.35, gloss=.8)); b.tube([H_ + V(-.08, 0, 0) + e * .04, H_ + V(.08, 0, 0) + e * .04], .016, a, 5)
            elif kind == 3: b.tube([H_ - Y_ * .6, H_ + Y_ * 2.5], .022, d, 5); fl = b.mat(shade(mood, SIDE[side][1]), shade=.25); b.grid(np.array([[H_ + V(.02 + v * .06 * math.sin(u + v * 4), 2.48 - y * (1 - .35 * v), -v * 1.05) for y in (0, .32, .62)] for v in np.linspace(0, 1, 6)]), fl, closed=False)
            else: e = uni(V(0, .35, .94) if run else (V(.04, .2, .98) if up else Y_)); b.tube([H_ - e * .8, H_ + e * 1.35], .018, d, 5); b.tube([H_ + e * 1.33, H_ + e * 1.42, H_ + e * 1.68], [.016, .046, .002], b.mat(shade(mood, '#dfe6ee'), shade=.35, gloss=.8), 6)
        return b
    return once(('trooper', side, kind, ph, mood, near, act, who), make)
def between_(get, u, n):
    """The moment u (0..1) of a movement that was built in n steps, blended, so that nobody jerks from pose to pose."""
    v = u * n; i = int(v) % n; f = v - int(v); a, b = get(i), get((i + 1) % n); x, y = a.pack(), b.pack()
    if len(x[0]) != len(y[0]) or len(x[3]) != len(y[3]): return a if f < .5 else b
    o = Body(); o.mats = a.mats; o.ready = (x[0] + (y[0] - x[0]) * f, nrm(x[1] + (y[1] - x[1]) * f).astype(np.float32), x[2], x[3], x[4], None); return o
def apart(P, r=.82, n=6):
    """Nobody in a crowd stands inside anybody else: whoever is too close steps aside."""
    P = P.copy(); O = P[:, [0, 2]]
    if len(O) > 900 or len(O) < 2: return P
    for _ in range(n):
        D = O[:, None] - O[None]; m = np.hypot(D[..., 0], D[..., 1]) + np.eye(len(O)) * 9; w = np.maximum(0, r - m)
        if w.max() <= 1e-3: break
        O = O + (D / m[..., None] * w[..., None]).sum(1) * .5
    P[:, [0, 2]] = O; return P
def legion(c, cam, P, side, t, mood='dusk', yaw=0., act='run', seed=0, near=15., rate=1.5, lw=1.0, far=75., faces=9.5):
    """An army: P (n, 2 or 3) places in metres. Every one of them is somebody: his own face, build, weapon, step, speed and temper; no two move alike. Whoever is nearer than `faces` metres is a whole
    person of the cast (fighter), the others are simpler (trooper). Runs on the spot (move the places yourself: 3.4 m/s fits the step). act: run, stand, strike, aim, mix. They leave room for the people of the scene."""
    if skip() or not len(P) or scene.NOW.get('track') is not None: return
    P = np.asarray(P, float); P = P if P.shape[1] == 3 else np.stack([P[:, 0], 0 * P[:, 0], P[:, 1]], 1); q = np.random.default_rng(seed); n = len(P); fz = q.uniform(0, 1, n); kd = q.choice(4, n, p=(.42, .33, .21, .04)); sz = q.uniform(.93, 1.09, n); sp = q.uniform(.84, 1.20, n); wh = q.integers(0, 12, n); tw = q.uniform(-1, 1, n); ph2 = q.uniform(0, TAU, n)
    P = P + np.stack([.24 * np.sin(t * .9 * sp + ph2), 0 * ph2, .24 * np.sin(t * .7 * sp + ph2 * 2.3)], 1) * (act == 'run'); fx, fz_ = math.sin(yaw), math.cos(yaw); P = P + np.outer(.55 * np.sin(t * .55 * sp + ph2 * 1.7), V(fx, 0, fz_)) * (act == 'run')   # some push ahead, some fall back
    P = apart(P); D = P - cam.p; z = D @ cam.f; lim = (W / 2 + 120) / cam.k; ok = (z > -.5) & (z < far) & (np.abs(D @ cam.r) < np.maximum(z, 0) * lim + 2.5); cap = np.linalg.norm(D, axis=1)
    for h in scene.NOW.get('everyone') or (): ok &= np.hypot(P[:, 0] - h.c[0], P[:, 2] - h.c[2]) > .95
    G = dict(full=[], near=[], far=[]); full = set(np.nonzero(ok & (cap < faces) & (cap > .7))[0][np.argsort(cap[ok & (cap < faces) & (cap > .7)])][:26].tolist())
    for i in np.nonzero(ok)[0]:
        a = act if act != 'mix' else ('strike', 'aim', 'stand', 'strike')[i % 4]; r = dict(run=rate, strike=.62, stand=.24, aim=.35)[a] * sp[i]; u = (fz[i] + t * r) % 1; y = yaw + (.16 if a == 'run' else .24) * tw[i] + .07 * math.sin(t * .8 * sp[i] + ph2[i])
        if i in full: G['full'].append((between_(lambda j: fighter(side, int(wh[i]), j, a), u, BUSY[a]), P[i], y, float(sz[i])))
        else: nr = cap[i] < near; a_ = a if a != 'stand' or i % 5 else 'aim'; G['near' if nr else 'far'].append((between_(lambda j: trooper(side, int(kd[i]), j, mood, True, a_, int(wh[i]) % 5), u, 8) if nr else trooper(side, int(kd[i]), int(u * 8) % 8, mood, False, a_, int(wh[i]) % 5), P[i], y, float(sz[i])))
    G['far'] and put(c, cam, bunch(G['far']), 0., t=t, throw=False); G['near'] and put(c, cam, bunch(G['near']), lw, t=t); G['full'] and put(c, cam, bunch(G['full']), lw * 1.5, t=t)
def rows(x0, x1, z0, z1, dx=1.15, dz=1.5, jit=.28, seed=0):
    """Places of soldiers standing in ranks over a rectangle."""
    q = np.random.default_rng(seed); X, Z = np.meshgrid(np.arange(x0, x1, dx), np.arange(z0, z1, dz)); X = X + (np.arange(X.shape[0])[:, None] % 2) * dx / 2; return np.stack([X.ravel() + q.uniform(-jit, jit, X.size), Z.ravel() + q.uniform(-jit, jit, X.size)], 1)
def wrap(x, s, L): return (np.asarray(x, float) - s + L / 2) % L - L / 2
def wreck(b, i, mood='dusk'):
    """What a battle leaves lying: arrows in the ground, a spear, a shield, a broken wheel."""
    q = np.random.default_rng(i); wd, st, rd, gd = b.mat(shade(mood, '#7a4a2a'), shade=.3), b.mat(shade(mood, '#c8d0dc'), shade=.35, gloss=.5), b.mat(shade(mood, ('#c8321e', '#e8e0c8')[i % 2]), shade=.25), b.mat(shade(mood, '#c8983a'), shade=.35)
    if i % 6 < 3:
        for j in range(3 + i % 3): p = V(q.uniform(-.4, .4), 0, q.uniform(-.4, .4)); u = uni(V(q.uniform(-.5, .5), 1, q.uniform(-.5, .5))); L = q.uniform(.5, .75); b.tube([p - u * .05, p + u * L], .011, wd, 5); [b.slab([p + u * L, p + u * (L - .16), p + u * (L - .20) + a * .05, p + u * (L - .04) + a * .05], rd) for a in (X_, Z_)]
    elif i % 6 == 3: p = V(0, 0, 0); u = uni(V(.5, 1, .2)); b.tube([p, p + u * 1.7], .02, wd, 6); b.grid(np.array([[p + u * (1.6 - y) + V(v * .7, -.10 * v, .08 * math.sin(v * 5)) for y in (0, .25, .5)] for v in np.linspace(0, 1, 5)]), rd, closed=False)
    elif i % 6 == 4: b.lathe(V(0, .05, 0), [(.36, 0), (.32, .06), (.14, .12), (.01, .14)], rd, 18, rotX(.3)); b.ring(V(0, .06, 0), X_, rotX(.3) @ Z_, .36, .36, .025, gd, 18)
    else: A = rotX(1.1); c_ = V(0, .30, 0); b.ring(c_, A @ X_, A @ Z_, .48, .48, .045, wd, 24); [b.tube([c_, c_ + (A @ X_ * math.cos(a) + A @ Z_ * math.sin(a)) * .46], .022, wd, 5) for a in np.arange(7) / 8 * TAU]
def smokes(c, cam, t, L, col='#3a2434', mood='dusk', seed=0, rise=6., lean=2.4):
    """Pillars of dark smoke at places L, each made of solid balls that swell as they climb."""
    if skip(): return
    for j, (x, z, k) in enumerate(L):
        B = []
        for i in range(34): u = ((t * .055 + i / 34 + j * .31) % 1); B.append((V(x + lean * k * u ** 1.5 * 2 + .55 * k * math.sin(i * 2 + u * 5), .3 + rise * k * u, z + .4 * k * math.cos(i * 3.)), k * (.35 + 1.25 * u) * min(1, (1 - u) * 3.5)))
        cloudlets(c, cam, B, col, .96, 1, '#1a0a18', MOODS[mood][0][2])
WAR = dict(dusk=(['#7a4a3e', '#96604a', '#b27a54', '#c89058'], '#4a2a34'), fire=(['#5a2a28', '#7a3a2c', '#9a4e30', '#b8683a'], '#3a1420'), storm=(['#4a4a50', '#5e5a58', '#746a60', '#8a7c6c'], '#2a2c38'), gold=(['#a8743e', '#c08a48', '#d4a258', '#e6ba6c'], '#6a3a2a'), dawn=(['#8a5e5a', '#a87868', '#c49478', '#dcb08a'], '#4a3050'))
def warfield(c, cam, t, mood='dusk', s=0., seed=0, smoke=True, crows=True, flags=True, junk=1., clear=2.2, far=True):
    """Kurukshetra as one endless plain. s: metres that we (and whoever rides near the origin) have already driven along +x: the field rolls past, we stay near the middle.
    Armies come on top with legion(rows(...)); here is what stands: torn ground, arrows in the earth, standards, camps, smoke, crows."""
    scene.NOW['roll'] = s  # the ground rolls under whoever rides: the check counts it as their way
    if skip(): return
    cols, dk = WAR.get(mood, WAR['dusk']); T_ = Turf(cols, stroke=mix(cols[0], dk, .5), big=.075, clouds=.34, dark=dk, ruts=True); q = np.random.default_rng(seed + 2); H_ = lambda x, z: np.clip((np.hypot(x, z) - 85) / 200, 0, 1) ** 1.2 * 46 * fbm(x * .012 + 4, z * .012); fog = (mix(MOODS[mood][0][2], MOODS[mood][0][3], .55), 14., 120., .80); G = land3('war', H_); L_ = 90.; items = []
    n = int(120 * junk); X, Z = wrap(q.uniform(0, L_, n), s, L_), q.uniform(-26, 26, n); K = [once(('wreck', i, mood), lambda i=i: (lambda b: (wreck(b, i, mood), b)[1])(Body())) for i in range(12)]; items = [(K[i % 12], V(X[i], 0, Z[i]), i * 1.7, 1.) for i in range(n) if abs(Z[i]) > clear and np.linalg.norm(V(X[i], 0, Z[i]) - cam.p * V(1, 0, 1)) > 1.3]
    start(c, cam, t, mood, T_, [bunch(items)] if items else [], G, None, fog=fog, cloud=9, cseed=seed + 3, off=s, csize=1.25, cheight=(-4, 14))
    if far:
        b = Body(); fl = [b.mat(shade(mood, k), shade=.2) for k in ('#c8321e', '#e8a82e', '#2f6fb0', '#efe4c8')]; po = b.mat(shade(mood, '#4a2818'))
        for i in range(26): x, z = float(wrap(i * 7.3, s, 190.)), (-1) ** i * (30 + (i * 13) % 26); flags and cam(V(x, 3, z))[3] > 2 and banner_(b, (x, 0, z), 6.2 + i % 3, t + i, fl[i % 4], po, 1.35)
        b.V and put(c, cam, b, 0., t=t, throw=False)
        if smoke: smokes(c, cam, t, [(float(wrap(x, s, 260.)), z, k) for x, z, k in ((20, -62, 2.6), (75, -48, 1.9), (130, -70, 3.0), (185, -55, 2.2), (40, 58, 2.4), (150, 66, 2.8))], mix(MOODS[mood][3], '#1a1020', .4), mood)
    crows and flock(c, cam, t, (6, 15, -38), 18, 16, 1.1, '#1a0f1c', .30, seed)

# ================================================================ whole places
def _kinds(key, make, n): return [once((key, i), lambda i=i: (lambda b: (make(b, i), b)[1])(Body())) for i in range(n)]
def shikhara(b, p, h, w, wall, gold, dark, seed=0, bands=9):
    """A temple tower: a square foot with a doorway, ribs that rise and lean together, a ribbed cushion stone, a gold pot and a flag."""
    p = np.asarray(p, float); m, g, k = wall, gold, dark; n = 16; u = lambda a: 1 + .09 * (np.abs(((a / (TAU / 4) + .5) % 1) - .5) < .16); A = np.linspace(0, TAU, 48, endpoint=False); sq = 1 / np.maximum(np.abs(np.cos(A)), np.abs(np.sin(A))) ** .82
    prof = lambda v: (1 - .12 * v - v ** 3.2 * .62); R = []
    for v in np.linspace(0, 1, bands * 2 + 1): r = w * .5 * prof(v) * (1 + (.030 if int(round(v * bands * 2)) % 2 else 0)); R.append(p + np.stack([np.cos(A) * sq * u(A) * r, np.full(48, h * (.24 + .60 * v)), np.sin(A) * sq * u(A) * r], 1))
    b.grid(np.array(R), m); b.box(p + V(0, h * .12, 0), V(w * .54, h * .12, w * .54), m); b.box(p + V(0, h * .245, 0), V(w * .60, h * .012, w * .60), g); b.box(p + V(0, h * .02, 0), V(w * .66, h * .02, w * .66), m)
    for d in (V(0, 0, 1), V(1, 0, 0), V(0, 0, -1), V(-1, 0, 0)): s_ = np.cross(Y_, d); O = [p + d * w * .545 + s_ * x * w + V(0, y * h, 0) for x, y in ((-.13, .035), (-.13, .13), (-.08, .175), (0, .20), (.08, .175), (.13, .13), (.13, .035))]; b.slab(O, k, d); b.tube(O, w * .018, g, 6)
    b.lathe(p + V(0, h * .84, 0), [(w * .12, 0), (w * .19, h * .012), (w * .20, h * .03), (w * .12, h * .045)], m, 28, bump=lambda v, a: .10 * np.cos(a * 14)); b.lathe(p + V(0, h * .885, 0), [(w * .03, 0), (w * .085, h * .018), (w * .085, h * .035), (w * .03, h * .055), (w * .045, h * .062), (w * .004, h * .10)], g, 18)
def pavilion(b, p, w, h, wall, roof, gold, n=4, floors=1):
    """An open hall on carved pillars with a curved, layered roof (wood and copper, as the old palaces were)."""
    p = np.asarray(p, float)
    for f in range(floors):
        y, k = f * h * .92, 1 - .20 * f; W_ = w * k; b.box(p + V(0, y + h * .03, 0), V(W_ * .56, h * .03, W_ * .44), wall)
        for x in np.linspace(-.5, .5, n):
            for z in (-.38, .38): q = p + V(x * W_, y + h * .06, z * W_); b.lathe(q, [(.050 * h, 0), (.050 * h, h * .04), (.034 * h, h * .07), (.030 * h, h * .40), (.052 * h, h * .46), (.030 * h, h * .50)], wall, 10)
        b.box(p + V(0, y + h * .60, 0), V(W_ * .56, h * .035, W_ * .44), gold); E = [(-.66, .60), (-.50, .655), (-.30, .76), (0, .92), (.30, .76), (.50, .655), (.66, .60)]
        for z0, z1 in ((-.52, .52),): C = crv([V(z * W_ * .86, y + v * h, 0) for z, v in E], 4); b.grid(np.array([[p + V(x * W_ * .68, c_[1], c_[0]) for c_ in C] for x in np.linspace(-1, 1, 5)]), roof, closed=False); [b.tube([p + V(s_ * W_ * .68, c_[1] + .01, c_[0]) for c_ in C], .020 * h, gold, 6) for s_ in (-1, 1)]; [b.slab([p + V(s_ * W_ * .66, c_[1], c_[0]) for c_ in C], wall, V(s_, 0, 0)) for s_ in (-1, 1)]; [b.lathe(p + V(x * W_, y + h * .92, 0), [(.03 * h, 0), (.042 * h, .03 * h), (.012 * h, .07 * h), (.002 * h, .13 * h)], gold, 10) for x in np.linspace(-.6, .6, 5)]
def boat3(b, i, mood='gold', sail=None):
    w, d, c1 = b.mat(shade(mood, ('#8a4a2a', '#7a3a2e', '#a8622e')[i % 3]), shade=.32), b.mat(shade(mood, '#5a2e1e'), shade=.3), b.mat(shade(mood, ('#e8a82e', '#c8321e', '#2f8a7a', '#efe4c8')[i % 4]), shade=.25); X = np.linspace(-1, 1, 13); R = np.array([[V(x * 2.1, .10 + .42 * abs(x) ** 2.6 + .30 * (1 - math.cos(a)) * .9, math.sin(a) * .52 * (1 - abs(x) ** 2.8)) for a in np.linspace(-1.5, 1.5, 11)] for x in X]); b.grid(R, w, closed=False); [b.tube(R[:, j], .035, d, 6) for j in (0, -1)]; b.grid(R[1:-1] * V(1, 0, .9) + V(0, .32, 0), d, closed=False)
    if i % 2 == 0: H = np.array([[V(x, .55 + .75 * math.sin(a), math.cos(a) * .50) for a in np.linspace(.15, math.pi - .15, 9)] for x in np.linspace(-.8, .5, 6)]); b.grid(H, c1, closed=False)
    if sail: s_ = b.mat(sail, shade=.2); b.tube([V(.3, .3, 0), V(.3, 3.4, 0)], .035, d, 6); b.grid(np.array([[V(.3 + .55 * math.sin(math.pi * u) * v, 1.0 + 2.2 * u, (v - .5) * 2.2 * (1 - .35 * u)) for v in np.linspace(0, 1, 7)] for u in np.linspace(0, 1, 6)]), s_, closed=False)
def ganges(c, cam, t, mood='gold', seed=0, people=46, boats=9, lamps=26, y=0.):
    """A royal city on the great river: broad steps down to the water, temples and halls piled up the bank, boats, bathers, banners, lamps on the stream.
    The river is at y = 0 and runs along x; the bank begins at z = -13 and climbs to z = -60. Stand on the water (y about 1.5 to 8) and look towards -z."""
    if skip(): return
    sand, st1, st2 = (shade(mood, k) for k in ('#d8a86a', '#d89a68', '#c0805a'))
    def make():
        b = Body(); a, e, g, dk = b.mat(st1, shade=.30, cast=False), b.mat(st2, shade=.30, cast=False), b.mat(shade(mood, '#f0b83a'), shade=.38, gloss=.5), b.mat(dict(night='#ffd06a', dusk='#ffc45a').get(mood, shade(mood, '#4a1e2a')), flat=True, fog=.25); N = 15
        for i in range(N): b.box(V(0, i * .30 + .0, -13.2 - i * .62 - 30), V(150, .15, 30.31), (a, e)[i % 2])
        b.box(V(0, 4.2, -52), V(150, .3, 29), a); q = np.random.default_rng(seed + 3); ws = [b.mat(shade(mood, k), shade=.32) for k in ('#f0c890', '#d8785a', '#f4dcb4', '#c86a5a', '#e8a86a')]; rf = [b.mat(shade(mood, k), shade=.34) for k in ('#a8403a', '#2f8a86', '#8a3a4a')]
        for x in np.arange(-96, 97, 12.): b.box(V(x, 1.9, -16.6), V(1.5, 2.1, 3.0), ws[int(abs(x)) % 5]); b.box(V(x, 4.05, -16.6), V(1.75, .12, 3.2), g); b.lathe(V(x, 4.1, -15.2), [(1.1, 0), (1.15, .25), (.9, .9), (.4, 1.35), (.05, 1.9)], rf[int(abs(x)) % 3], 16)
        k = 0
        for r, (z, n, h0) in enumerate(((-27, 19, 5.5), (-36, 17, 9.), (-48, 14, 14.), (-62, 11, 19.))):
            for i in range(n):
                x = (i - (n - 1) / 2) * 190 / n + q.uniform(-1.5, 1.5) + r * 2.3; big = 1.45 if abs(x) < 16 and r > 1 else 1.; h = h0 * q.uniform(.75, 1.2) * big; y0 = 4.4 + r * 1.2; b.box(V(x, y0 - 3.5, z), V(5.2, 3.6, 3.6), ws[k % 5]); [b.box(V(x + s_, y0 - 1.4, z + 3.65), V(.42, .85, .05), dk) for s_ in (-3.2, -1.1, 1.1, 3.2)]
                if (i + r) % 3: shikhara(b, V(x, y0, z), h * 1.12, h * .33, ws[(k * 2) % 5], g, dk, k)
                else: pavilion(b, V(x, y0, z), 7.5, h * .42, ws[(k + 2) % 5], rf[k % 3], g, 5, 2)
                k += 1
        return b
    T_ = Turf([shade(mood, k) for k in ('#8a9a4a', '#a8b05a', '#c8c06a')], clouds=.2, dark='#5a3a5a'); hh = lambda x, z: np.where(z < -68, np.clip((-z - 68) / 120, 0, 1) * 40 * fbm(x * .012 + 2, z * .012), 0) + np.where(z > -30, -6., 4.) + np.clip((np.hypot(x, z) - 150) / 120, 0, 1) * (10 + 26 * fbm(x * .010 + 6, z * .010)); start(c, cam, t, mood, T_, [once(('ganges', mood, seed), make)], land3(('gangesland',), hh), hh, fog=(mix(MOODS[mood][0][2], MOODS[mood][0][1], .3), 26., 170., .74), cloud=8, cseed=seed + 1, csize=1.2, cheight=(4, 26), shadows=False)
    q = np.random.default_rng(seed + 8); b = Body(); fl = [b.mat(shade(mood, k), shade=.2) for k in ('#c8321e', '#f0a82e', '#efe4c8', '#2f7a8a')]; po = b.mat(shade(mood, '#5a2e1e')); [banner_(b, V(x, 4.2, -17.8), 5.2, t + i, fl[i % 4], po, 1.2) for i, x in enumerate(np.arange(-66, 67, 12.) + 6)]; put(c, cam, b, 0., t=t, throw=False)
    F = []
    for i in range(people): x = q.uniform(-34, 34); s_ = int(q.integers(0, 13)); F.append((folk(i % 24, mood, 1. if i % 7 == 0 else 0.), V(x + .5 * math.sin(t * .25 + i) * (i % 3 == 0), .15 + s_ * .30, -13.5 - s_ * .62 + .3), q.uniform(-1.4, 1.4) + (math.pi if i % 4 == 0 else 0), q.uniform(.95, 1.1)))
    put(c, cam, bunch(F), .8, t=t, throw=False)
    B = _kinds(('boat', mood), lambda b, i: boat3(b, i, mood, '#f4dcb4' if i == 3 else '#d8543a' if i == 5 else None), 6); BB = [(B[i % 6], V((q.uniform(-30, 30) + t * (.5 + .3 * (i % 3)) * (-1) ** i), .05 + .04 * math.sin(t * 1.4 + i), -11.5 + q.uniform(0, 1) * 13 - (i % 2) * 1.5), (0 if i % 2 == 0 else math.pi) + .12 * math.sin(t * .5 + i), 1.) for i in range(boats)]; BB = [g for g in BB if np.linalg.norm(g[1] - cam.p) > 4.5]; put(c, cam, bunch(BB), 1.2, t=t, throw=False); put(c, cam, bunch([(folk((i * 5) % 24, mood), g[1] + V(-1.2, .30, 0), g[2] + 1.57, .95) for i, g in enumerate(BB)]), .8, t=t, throw=False)
    cols = dict(gold=('#f0b868', '#7a5a7a'), dawn=('#f0b0a0', '#6a5a9a'), dusk=('#c86a6a', '#3a2460'), day=('#5ac8c8', '#1a7a9a'), night=('#3a5aa4', '#0c1a48')).get(mood, ('#5ac8c8', '#1a7a9a')); mirrored(c, cam, t, *cols); 
    if lamps:
        L_ = [(V(q.uniform(-14, 14) + t * .22, .06, q.uniform(-10.5, 1)), i) for i in range(lamps)]; b = Body(); lf, fm = b.mat('#3a7a4a', cast=False), b.mat('#f0a848', cast=False)
        for p, i in L_: p[0] = (p[0] + 14) % 28 - 14; b.lathe(p, [(.02, 0), (.13, .02), (.15, .05)], lf, 10); b.lathe(p + V(0, .03, 0), [(.03, 0), (.07, .03), (.075, .05)], fm, 10); flame_(b, cam, p + V(0, .09, 0), .055, t + i)
        put(c, cam, b, 0., t=t, throw=False); [glow(c, cam(p), float(cam(p)[2]) * .55, '#ffb84a', .55) for p, i in L_ if cam(p)[3] > .4 and not unseen(cam, p + V(0, .1, 0), .2)]
    mist(c, cam, t, mood, (-24, -40), 3.0, .34, y=.4); flock(c, cam, t, (4, 17, -30), 16, 14, .9, mix(MOODS[mood][3], '#2a1420', .5), .22, seed); flock(c, cam, t, (-24, 25, -50), 9, 1, 1.2, '#fff6e4', .30, seed, True)
@njit(cache=True, fastmath=True, parallel=True)
def _wv(A, B, C_, D):
    o = np.empty(A.shape, np.float32)
    for y in prange(A.shape[0]):
        for x in range(A.shape[1]): o[y, x] = .62 * _vn(A[y, x], B[y, x]) + .38 * _vn(C_[y, x], D[y, x])
    return o
def mirrored(c, cam, t, top, deep, y=0., a=.62, wob=1., marks=True):
    """Turns everything drawn so far into its own reflection in still, rippling water at height y (the plane below the horizon in front of us)."""
    L = scene.NOW['layer']
    if skip() or L is None: return
    hz = P_(places.horizon)(cam) if hasattr(places, 'horizon') else float(cam(cam.p + V(cam.f[0], 0, cam.f[2]) * 500)[1]); m = c.getTotalMatrix(); sx = m.getScaleX(); w, h = L.w // SS, L.h // SS; im = c.getSurface().toarray(colorType=skia.kRGBA_8888_ColorType)[:h, :w, :3].astype(np.float32); Z = L.Z[::SS, ::SS]
    Yp, Xp = np.mgrid[0:h, 0:w].astype(np.float32); x_, y_ = Xp / sx, Yp / sx; dx, dy = (x_ - W / 2) / cam.k, (H / 2 - y_) / cam.k; D = cam.f[None, None] + dx[..., None] * cam.r + dy[..., None] * cam.u; dn = D[..., 1]; z = np.where(dn < -1e-4, (y - cam.p[1]) / np.minimum(dn, -1e-4), 1e9); X, Zw = cam.p[0] + D[..., 0] * z, cam.p[2] + D[..., 2] * z; wet = (z < Z - .02) & (dn < -1e-4)
    if not wet.any(): return
    rx = np.sin(X * 1.1 + Zw * 2.9 + t * 1.5) + .6 * np.sin(X * 2.3 - Zw * 5.1 - t * 2.1); rf_ = _wv(X * .9 + t * .10, Zw * 5.2 + t * .55, X * .35, Zw * 1.7 - t * .3); u = D.copy(); u[..., 1] = -dn; u[..., 0] += .018 * rx * wob; u[..., 1] *= 1 + .16 * rx * wob; f = u @ cam.f; sxp = (W / 2 + (u @ cam.r) / np.maximum(f, .05) * cam.k) * sx; syp = (H / 2 - (u @ cam.u) / np.maximum(f, .05) * cam.k) * sx
    # far things are at infinity for this mirror; near ones slide a little, which reads as depth of water
    R = cv2.remap(im, np.clip(sxp, 0, w - 1).astype(np.float32), np.clip(syp, 0, h - 1).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); fr = np.clip(1 - (-dn / (np.linalg.norm(D, axis=-1))) * 1.5, .15, 1)[..., None]; base = RGB(deep) * (1 - fr) + RGB(top) * fr; o = base * (1 - a * fr) + R * a * fr; g = (rf_ > .665) & (z < 70) & marks; o = np.where(g[..., None], o * .62 + RGB(lite(top, .5)) * .38, o); dkb = (rf_ < .30) & (z < 70) & marks; o = np.where(dkb[..., None], o * .86 + RGB(deep) * .14, o)
    al = cv2.blur(wet.astype(np.float32), (2, 2)); out = np.dstack([o * al[..., None], al * 255]); out = np.ascontiguousarray(np.clip(out, 0, 255).astype(np.uint8)); dt = skia.Data.MakeWithCopy(out.tobytes()); g_ = skia.Image.MakeRasterData(skia.ImageInfo.Make(w, h, skia.kRGBA_8888_ColorType, skia.kPremul_AlphaType), dt, w * 4); scene.NOW['keep'] += [dt, g_]; c.save(); c.resetMatrix(); c.drawImage(g_, 0, 0); c.restore(); full = np.repeat(np.repeat(np.where(wet, z, 1e9), SS, 0), SS, 1)[:L.h, :L.w].astype(np.float32); L.Z[:full.shape[0], :full.shape[1]] = np.minimum(L.Z[:full.shape[0], :full.shape[1]], full)

def pine3(b, p, h, mood='dawn', i=0, snow=.5):
    """A deodar of the high mountains: tiers of drooping branches, snow on top of them."""
    p = np.asarray(p, float); q = np.random.default_rng(i + 90); m, l1, l2, w = b.mat(shade(mood, '#5a3a34'), shade=.3), b.mat(shade(mood, '#1f5a5a'), shade=.34, toon='leaf'), b.mat(shade(mood, '#2a7066'), shade=.34, toon='leaf'), b.mat('#f4f6ff', dk='#b8c4e4'); b.tube([p - V(0, .2, 0), p + V(0, h, 0)], [h * .035, h * .008], m, 7); n = 6
    for j in range(n):
        v = j / n; y, r = h * (.16 + .76 * v), h * .24 * (1 - v * .82); A = np.linspace(0, TAU, 22, endpoint=False) + q.uniform(0, 1); d = 1 + .20 * np.cos(A * 7 + j); b.grid(np.array([p + np.stack([np.sin(A) * r * d * k, np.full(22, y + yy * h), np.cos(A) * r * d * k], 1) for k, yy in ((1., -.050), (.72, .015), (.30, .105), (.02, .17))]), (l1, l2)[j % 2], caps=False)
        if snow and j % 2 == (i % 2): b.grid(np.array([p + np.stack([np.sin(A) * r * d * k, np.full(22, y + yy * h + .012 * h), np.cos(A) * r * d * k], 1) for k, yy in ((.80, .000), (.62, .034), (.30, .108), (.02, .175))]), w, caps=False)
    b.shadow(np.array([p + V(-h * .2, h * .1, 0), p + V(h * .2, h * .1, 0), p + V(0, h, 0)]), np.array([[0, 1, 2]]))
def cascade(c, cam, t, top, foot, w=2.4, col='#d8f4f8', seed=0, spray=True):
    """A waterfall from top (its lip) to foot (metres): sheets that fall in strands, white water and spray where it lands."""
    if skip(): return
    top, foot = np.asarray(top, float), np.asarray(foot, float); b = Body(); ms = [b.mat(k, flat=True, cast=False, fog=.6) for k in (mix(col, '#3a8ab0', .42), col, '#ffffff')]; s_ = uni(np.cross(foot - top + V(0, 0, .001), V(0, 0, 1))) if abs((foot - top)[0]) > 9 else X_; f = uni(cam.p - (top + foot) / 2); q = np.random.default_rng(seed); at = lambda v, x: top + V((foot - top)[0] * v ** .6, (foot - top)[1] * v ** 1.35, (foot - top)[2] * v ** .55) + s_ * x * w * (.42 + .16 * v)
    V_ = np.linspace(0, 1, 26); b.grid(np.array([[at(v, x) + f * (.06 * math.sin(x * 9 + v * 11 - t * 13)) for x in np.linspace(-1, 1, 15)] for v in V_]), ms[0], closed=False)
    for i in range(34):
        x = q.uniform(-.96, .96); L = q.uniform(.10, .30); u = (t * q.uniform(.55, .85) + q.uniform()) % 1.25 - .15; vs = np.clip(np.linspace(u, u + L, 7), 0, 1)
        if vs[-1] - vs[0] < .02: continue
        b.ribbon([at(v, x) + f * .12 for v in vs], [s_] * 7, w * q.uniform(.012, .045) * np.array([.1, .7, 1, 1, .9, .6, .05]), .004, ms[1 + i % 2])
    put(c, cam, b, 0., t=t, throw=False)
    if spray: L = []; [L.append((foot + V(q.uniform(-1, 1) * w * .8 + .2 * math.sin(t * 2 + i), .10 + (((t * .7 + i * .137) % 1)) * w * .42, q.uniform(-.2, .8) * w * .5), w * .24 * q.uniform(.4, 1) * (1 - ((t * .7 + i * .137) % 1) * .6))) for i in range(46)]; cloudlets(c, cam, L, '#eafafa', .80, 3, '#8ac8d8', '#ffffff')
def falls(c, cam, t, mood='day', seed=0, deer_=True, y=0.):
    """A hidden glen: cliffs grown over with trees, three waterfalls into a clear pool, great roots, lotus, light falling through the leaves.
    The pool lies round (0, 0, -9), 8 m wide; people stand on the near bank (z > -2). Look towards -z."""
    if skip(): return
    hh = lambda x, z: _glen(x, z); q = np.random.default_rng(seed + 1)
    def make():
        b = Body(); q = np.random.default_rng(seed + 4); rk = [b.mat(shade(mood, k), shade=.36) for k in ('#6a7088', '#7a7a8c', '#5a6a80')]; ms = b.mat(shade(mood, '#4a9a56'), shade=.24)
        def cliff(x0, x1, z, h, n, j0):
            for i in range(n):
                x = lerp(x0, x1, (i + .5) / n) + q.uniform(-.3, .3); w = abs(x1 - x0) / n * .74; hh_ = h * q.uniform(.82, 1.12); k = 9; A = np.linspace(0, TAU, k, endpoint=False) + q.uniform(0, 1); rr = w * q.uniform(.85, 1.2, k); R = []
                for v in (0, .22, .24, .5, .52, .78, .80, 1.): g = 1.08 - .16 * v + .07 * math.sin(v * 17 + i); R.append(np.stack([x + np.cos(A) * rr * g, np.full(k, hh_ * v - .4), z + np.sin(A) * rr * g * .8 + q.uniform(-.05, .05, k)], 1))
                b.grid(np.array(R), rk[(i + j0) % 3]); b.puff(V(x, hh_ - .25, z + .2), w * 1.05, ms, i + j0 * 9, 22, 12, 9, .34); i % 2 and b.puff(V(x + w * .5, hh_ * .52, z + w * .7), w * .36, ms, i + 40, 14, 9, 7, .6)
        cliff(-15, -2.6, -16.5, 9.5, 6, 0); cliff(2.8, 16, -16.5, 8.4, 6, 1); cliff(-3.4, 3.4, -18.6, 6.6, 3, 2); cliff(-19, -9, -11.5, 6.2, 4, 0); cliff(9.5, 19, -11, 5.2, 4, 1); cliff(-26, 26, -24, 14.5, 11, 2)
        for i in range(24): a = i / 24 * TAU + q.uniform(-.1, .1); p = V(math.cos(a) * 7.9, -.12, -8.6 + math.sin(a) * 5.6); rock3(_At(b, p, q.uniform(.7, 1.25)), i, shade(mood, ('#7a8090', '#8a8a96', '#6a7488')[i % 3]), shade(mood, '#5aa65a') if i % 2 else None)
        for i, (x, z, h) in enumerate(((-11, -14.5, 10), (11.5, -14.5, 9.5), (-17, -6, 11), (17.5, -5.5, 10.5), (-6.5, -20, 9), (7, -20.5, 9), (-22, -18, 12), (22, -18, 12))): big3(b, (x, 5.4 if z < -13 else 0., z), h, mood, i)
        return b
    G = Turf([shade(mood, k) for k in ('#2f7a4e', '#46925a', '#66ac5a', '#8cc45e')], clouds=.34, dark='#123a44', big=.10); q = np.random.default_rng(3); sp = [(x, z) for x, z in np.stack([q.uniform(-13, 13, 330), q.uniform(-4, 9, 330)], 1) if (x / 8.6) ** 2 + ((z + 8.6) / 6.4) ** 2 > 1]
    start(c, cam, t, mood, G, [once(('falls', mood, seed), make), scatter('fgrass', lambda b, i: blades(b, i, .42, shade(mood, '#2f8a4e'), shade(mood, '#8ed05a'), (None, '#ffd8e8', None, '#fff0a8')[i % 4]), sp, 8, (.7, 1.5), 2)], land3(('falls',), hh, 260., 120, 120), hh, fog=(mix(MOODS[mood][0][2], '#ffffff', .25), 13., 60., .62), cloud=6, cseed=seed)
    cascade(c, cam, t, (0, 6.4, -17.2), (0, .05, -12.6), 3.6, seed=1); cascade(c, cam, t + 3, (-7.6, 9.0, -15.4), (-5.8, .05, -11.9), 1.5, seed=2); cascade(c, cam, t + 5, (7.8, 8.0, -15.4), (6.2, .05, -11.7), 1.2, seed=3); mirrored(c, cam, t, mix('#6ad8c8', MOODS[mood][0][3], .2), '#0f5a6a', y=-.02, a=.55)
    b = Body(); lf = b.mat(shade(mood, '#3a9a5a'), cast=False); [(lambda a, r, k: b.lathe(V(math.cos(a) * 6.6 * r, .0, -8.6 + math.sin(a) * 4.6 * r), [(.02, 0), (.34 * k, .01), (.36 * k, .03)], lf, 14))(i * 2.4, .55 + .45 * ((i * .37) % 1), .7 + .5 * ((i * .61) % 1)) for i in range(26)]; put(c, cam, b, 0., t=t, throw=False); [lotus(c, cam, V(math.cos(a) * 6.2, .03, -8.6 + math.sin(a) * 4.2), .22, t, i) for i, a in enumerate((.5, 1.1, 1.9, 2.6, 5.9, 4.1))]
    deer_ and [deer(c, cam, p, .95, d, 0., t + i, gait=0.) for i, (p, d) in enumerate((((-5.6, 0, -1.6), 1), ((-7.2, 0, -.6), -1), ((6.6, 0, -1.2), -1)))]
    shafts(c, cam, t, (0, 0, -9), 12, 6, '#fff6c8', .26, 13, 13, (.42, 1, .15), 2, .62); mist(c, cam, t, mood, (-13.5,), 1.6, .35); motes(c, cam, t, 60, (7, 3, 6), V(0, 2, -4), '#fff6b0', 4, .020, .9); flock(c, cam, t, (0, 9, -13), 9, 6, .55, '#fff8ea', .5, 3)
def _glen(x, z): return np.where((x / 7.6) ** 2 + ((z + 8.6) / 5.4) ** 2 < 1, -.9, 0.) + np.clip((-z - 13.5) / 3., 0, 1) * 5.4 + np.clip((np.abs(x) - 12) / 9, 0, 1) ** 1.3 * 5
class _At:
    """Builds into a body as if p were the origin, k times as big."""
    def __init__(s, b, p, k=1.): s.b, s.p, s.k = b, np.asarray(p, float), k
    def mat(s, *a, **q): return s.b.mat(*a, **q)
    def grid(s, R, m, **q): s.b.grid(np.asarray(R) * s.k + s.p, m, **q)
def heights(c, cam, t, mood='dawn', seed=0, shrine=True, eagle=True, y=0.):
    """Up in the Himalaya, above the clouds: a snowy ledge with deodars and a small temple, walls of ice behind, a sea of clouds below, wind that carries snow.
    The ledge is flat round the origin (6 m); it drops away towards -z. Look towards -z."""
    if skip(): return
    hh = lambda x, z: _ledge(x, z)
    def make():
        b = Body(); q = np.random.default_rng(seed + 2); [pine3(b, (x, float(_ledge(np.array([x]), np.array([z]))[0]) - .1, z), h, mood, i) for i, (x, z, h) in enumerate(((-7.5, -4, 7.5), (-12, 0, 9), (-13, -5, 8), (-8.8, -7.5, 6.5), (11, -1, 8.5), (14.5, -5, 9), (17, 2, 8), (-17, -9, 9), (10.5, 4, 7), (21, -9, 10), (-22, -2, 10)))]
        [rock3(_At(b, (x, float(_ledge(np.array([x]), np.array([z]))[0]) - .1, z), k), i, shade(mood, ('#7a7a9a', '#6a6a8e')[i % 2]), '#f6f8ff') for i, (x, z, k) in enumerate(((-4.4, -4.6, 2.2), (4.8, -5.2, 2.8), (-2.6, -6.2, 1.5), (7.2, -3.8, 1.6), (-9, -2, 1.8), (3.0, -6.4, 1.2), (-5.4, 1.8, 1.1)))]
        if shrine: g = b.mat(shade(mood, '#f0b83a'), shade=.38, gloss=.5); shikhara(b, V(6.0, -.05, -2.6), 6.4, 1.9, b.mat(shade(mood, '#c88a7a'), shade=.34), g, b.mat(shade(mood, '#4a1e2a'), flat=True), 3, 8); [b.box(V(6.0, -.02 - i * .10, -.4 + i * .34), V(1.0 + i * .1, .10, .20), b.mat(shade(mood, '#a89aa8'), shade=.3)) for i in range(3)]
        return b
    G = Turf(['#b8c4e6', '#dfe6f8', '#f4f7ff', '#ffffff'], stroke='#a8b8e0', clouds=.22, dark='#6a70b0', big=.16); start(c, cam, t, mood, G, [once(('heights', mood, seed, shrine), make), peaks3(mood, seed, -120, 62, 7), peaks3(mood, seed + 5, -210, 120, 6)], land3(('heights',), hh, 60., 90, 110), hh, fog=(mix(MOODS[mood][0][2], '#ffffff', .15), 30., 260., .70), cloud=0, rays=True)
    q = np.random.default_rng(seed + 6); L = []
    for i in range(170): a = i * 2.399963; r = 26 + 150 * ((i * .618) % 1) ** 1.3; p = V(math.sin(a) * r + t * 1.0, -15 + 2.4 * math.sin(i * 1.7) + 1.0 * math.sin(t * .3 + i), -abs(math.cos(a)) * r - 14); L.append((p, 5.5 + 8 * ((i * .37) % 1)))
    cloudlets(c, cam, L, mix(MOODS[mood][0][1], '#ffffff', .35), 1., 7, MOODS[mood][0][4], '#ffffff')
    if eagle: w_ = t * .30; bird(c, cam, V(-6 + 9 * math.sin(w_), 5.2 + .8 * math.sin(t * .7), -13 + 5 * math.cos(w_)), 2.2, 1, t, .6, turn=-w_ , roll=.35 * math.cos(w_), glide=.6)
    for i in range(130): v = q.uniform(1.2, 3.); p = V((q.uniform(-7, 7) + t * v + 7) % 14 - 7, (q.uniform(0, 5) - t * .5) % 5, q.uniform(-7, 5)); s = cam(p); s[3] > .6 and not unseen(cam, p, .1) and c.drawCircle(float(s[0]), float(s[1]), float(max(1.2, s[2] * .013)), paint('#ffffff', .85))
def greathall(c, cam, t, mood='gold', seed=0, court=30, throne=True):
    """The assembly hall at Hastinapur: forests of carved pillars, a floor polished like water (Duryodhana took it for one), silk in the draught, a hundred lamps, light in long beams.
    The aisle runs along z from 9 to the throne at z = -21; pillars at x = +-3.6 and +-7.4, walls at +-11.5. Stand inside, look towards -z."""
    if skip(): return
    rd, gd = shade(mood, '#a83244'), shade(mood, '#f0b83a')
    def make():
        b = Body(); w, w2, g, dk, p1, p2, ce = b.mat(shade(mood, '#8a2438'), shade=.34, cast=False), b.mat(shade(mood, '#b84a48'), shade=.34, cast=False), b.mat(gd, shade=.40, gloss=.6), b.mat(shade(mood, '#3a1026'), flat=True, cast=False), b.mat(shade(mood, '#d8784a'), shade=.36, gloss=.3), b.mat(shade(mood, '#e8a05a'), shade=.36, gloss=.3), b.mat(shade(mood, '#5a1a30'), shade=.3, cast=False); Hh = 9.4
        for s_ in (-1, 1):
            for z in np.arange(-22, 11, 3.3):
                o = V(s_ * 11.5, 0, z); b.box(o + V(0, Hh / 2, 1.2), V(.35, Hh / 2, .55), w); O = [o + V(-s_ * .1, y, x) for x, y in ((-1.1, .9), (-1.1, 4.3), (-.75, 5.3), (0, 5.95), (.75, 5.3), (1.1, 4.3), (1.1, .9))]; b.tube(crv(O, 3), .11, g, 7); b.box(o + V(0, .42, -.45), V(.35, .45, 1.2), w2); b.box(o + V(0, 7.8, -.45), V(.35, 1.7, 1.2), w); [b.tube([o + V(-s_ * .05, y0, x), o + V(-s_ * .05, y1, x)], .035, g, 5) for x, y0, y1 in ((-.55, .9, 5.5), (0, .9, 5.9), (.55, .9, 5.5))]; [b.tube([o + V(-s_ * .05, y, -1.05), o + V(-s_ * .05, y, 1.05)], .035, g, 5) for y in (2.1, 3.3, 4.5)]
            b.box(V(s_ * 11.3, 6.75, -6), V(.2, .10, 17), g); b.box(V(s_ * 11.3, 9.0, -6), V(.3, .18, 17), g)
        for z in np.arange(-19.6, 9, 3.5):
            for x, r in ((3.6, .34), (7.4, .30)):
                for s_ in (-1, 1):
                    p = V(s_ * x, 0, z); m = p1 if x < 5 else p2; b.lathe(p, [(r, .5), (r * .94, 3.2), (r * .84, 6.6)], m, 24, bump=lambda v, a: .05 * np.cos(a * 12)); [b.lathe(p + V(0, y, 0), [(r * k * .82, -h), (r * k, -h * .6), (r * k, h * .6), (r * k * .82, h)], g, 24) for y, k, h in ((.10, 1.75, .12), (.34, 1.45, .10), (.52, 1.18, .06), (2.2, 1.12, .05), (2.45, 1.12, .05), (6.0, 1.12, .06), (6.6, 1.35, .10), (6.86, 1.8, .10))]; b.lathe(p + V(0, 2.2, 0), [(r * 1.0, 0), (r * 1.10, .12), (r * 1.0, .24)], w2, 24)
                    for d in ((1, 0), (-1, 0), (0, 1), (0, -1)): D = V(d[0], 0, d[1]); b.tube(crv([p + D * r * .8 + V(0, 6.2, 0), p + D * .62 + V(0, 6.45, 0), p + D * .88 + V(0, 6.95, 0), p + D * 1.35 + V(0, 7.10, 0)], 4), np.linspace(.12, .07, 13), m, 8); b.ball(p + D * 1.35 + V(0, 7.02, 0), np.eye(3), .11, g, 8, 6)
            b.box(V(0, 7.35, z), V(11.4, .24, .24), p2); b.box(V(0, 7.12, z), V(11.4, .05, .28), g)
        for x in (-7.4, -3.6, 3.6, 7.4): b.box(V(x, 7.8, -6), V(.22, .22, 17), p1); b.box(V(x, 7.55, -6), V(.27, .04, 17), g)
        b.raw([V(-12, Hh, -24), V(12, Hh, -24), V(12, Hh, 11), V(-12, Hh, 11)], np.tile(-Y_, (4, 1)), [[0, 1, 2], [0, 2, 3]], ce); b.box(V(0, Hh / 2, -24), V(12, Hh / 2, .3), w); R_ = 3.1; [b.tube(crv([V(math.cos(a) * R_ * k, 4.3 + math.sin(a) * R_ * k, -23.55) for a in np.linspace(0, math.pi, 25)], 2), .10, g, 7) for k in (1., 1.12)]; sun = b.mat('#ffcf5a', flat=True, cast=False, fog=.2); b.slab([V(math.cos(a) * 2.5, 4.3 + math.sin(a) * 2.5, -23.6) for a in np.linspace(0, TAU, 40, endpoint=False)], sun, Z_); [b.slab([V(math.cos(a - .05) * 2.62, 4.3 + math.sin(a - .05) * 2.62, -23.58), V(math.cos(a) * 3.0, 4.3 + math.sin(a) * 3.0, -23.58), V(math.cos(a + .05) * 2.62, 4.3 + math.sin(a + .05) * 2.62, -23.58)], g, Z_) for a in np.arange(28) / 28 * TAU]
        [b.box(V(0, .12 + i * .20, -20.6 - i * .5), V(3.4 - i * .5, .12, 2.6 - i * .5), (w2, g)[i % 2]) for i in range(4)]; throne and throne3(b, (0, .82, -22.0), 1.45, mood); return b
    G = Turf([shade(mood, k) for k in ('#6a1c34', '#7a2438', '#8a2c3e')], stroke=shade(mood, '#6a1c34'), clouds=0, dark='#2a0a20', big=.3); start(c, cam, t, mood, G, [once(('greathall', mood, seed, throne), make)], None, None, sun=V(-.55, .8, .25), fog=(shade(mood, '#d87a4a'), 14., 60., .50), cloud=0, shadows=False)
    if court: put(c, cam, bunch([(folk(i % 24, mood), V((-1) ** i * (2.45 + .22 * (i % 3)), 0, -17 + (i // 2) * 1.35), -(-1) ** i * (math.pi / 2 + .5) + .1 * math.sin(t + i), 1 + .05 * math.sin(i * 7)) for i in range(court)]), 1., t=t, throw=False)
    b = Body(); sk = [b.mat(shade(mood, k), shade=.26, cast=False) for k in ('#e8542e', '#f0a83a', '#c82a5a')]
    for i, z in enumerate(np.arange(-17.8, 9, 3.5)):
        for s_ in (-1, 1): b.grid(np.array([[V(s_ * lerp(3.7, 7.3, u), 7.0 - (1.25 + .10 * math.sin(t * .9 + i)) * math.sin(math.pi * u) - v * (.55 + .5 * math.sin(math.pi * u)), z + .14 * math.sin(t * 1.3 + u * 5 + i) * v) for v in np.linspace(0, 1, 5)] for u in np.linspace(0, 1, 13)]), sk[(i + (s_ > 0)) % 3], closed=False)
    put(c, cam, b, 0., t=t, throw=False); b = Body(); g, L_ = b.mat(gd, shade=.38, gloss=.6, cast=False), []
    for i, z in enumerate(np.arange(-17.8, 8, 3.5)):
        for x in (-1.9, 1.9): p = V(x + .03 * math.sin(t * .8 + i), 4.3 + .3 * (i % 2), z); b.tube([p + V(0, .5, 0), V(x, 7.3, z)], .014, g, 5); b.lathe(p, [(.02, -.12), (.20, -.05), (.26, .04), (.22, .05)], g, 16); [b.tube([p + V(math.cos(a) * .23, .04, math.sin(a) * .23), p + V(0, .5, 0)], .008, g, 4) for a in (0, 2.1, 4.2)]; [L_.append(p + V(math.cos(a) * .17, .07, math.sin(a) * .17)) for a in (.5, 2.1, 3.7, 5.3)]
    [flame_(b, cam, p, .075, t + i) for i, p in enumerate(L_)]; put(c, cam, b, 0., t=t, throw=False); [glow(c, cam(p), float(cam(p)[2]) * .9, '#ffc45a', .20) for p in L_[::4] if cam(p)[3] > .6 and not unseen(cam, p, .3)]
    mirrored(c, cam, t * .15, shade(mood, '#c8503e'), shade(mood, '#5a1830'), y=.03, a=.62, wob=.16, marks=False); b = Body(); r_, e_ = b.mat(shade(mood, '#d02a34'), flat=True, cast=False, fog=.4), b.mat(gd, flat=True, cast=False, fog=.4); [b.raw([V(x0, .045 + dy, -18.0), V(x1, .045 + dy, -18.0), V(x1, .045 + dy, 9), V(x0, .045 + dy, 9)], np.tile(Y_, (4, 1)), [[0, 1, 2], [0, 2, 3]], m) for x0, x1, m, dy in ((-1.3, 1.3, r_, 0), (-1.22, -1.08, e_, .004), (1.08, 1.22, e_, .004))]; put(c, cam, b, 0., t=t, throw=False)
    shafts(c, cam, t, (1.5, 0, -8), 8, 7, '#ffe0a0', .30, 11, 20, (-.95, .75, .0), 5, .6) if False else [shafts(c, cam, t + i, (3.0, 0, z), float(cam((3, 1, z))[3]) + 3, 1, '#ffe0a0', .34, 12, .1, (-.95, .72, .02), i, .75) for i, z in enumerate(np.arange(-16, 6, 3.3)) if cam((3, 1, z))[3] > 1]; motes(c, cam, t, 60, (4, 3, 7), V(0, 3, -5), '#ffe8a8', 4, .014, .8)
