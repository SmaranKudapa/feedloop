"""The open air as real shapes: ground, hills, trees, grass, huts, mountains, water. Same names and arguments as in worlds.py; films do not change.
Everything stands where it stands for the whole film. sky() stays painted: it is infinitely far away."""
import scene
from scene import *
from core import SOLIDS
import worlds, places
from worlds import MOODS, shade, polar, heading
P_ = lambda f: getattr(f, 'painted', f)
def fogof(mood, a=9., b=95., k=.62): return (MOODS[mood][0][2], a, b, k)
def sunof(mood): return {'dawn': V(-.75, .50, .35), 'gold': V(-.70, .55, .40), 'dusk': V(-.78, .46, .36), 'fire': V(-.6, .55, .4)}.get(mood, V(-.42, .86, .40))
def ground3(cols, seed=0, y=0.):
    """Rings of colour that share their edges, out to the horizon."""
    def make():
        b = Body(); R = (1400, 46, 24, 13, 6.6); n = 96; A = np.linspace(0, TAU, n, endpoint=False); e = lambda i: np.stack([np.sin(A), 0 * A, np.cos(A)], 1) * (R[i] * (1 + (0 if i == 0 else .10) * (np.sin(A * 3 + seed + i * 2 - 2) + .6 * np.sin(A * 7 + (seed + i * 2 - 2) * 2.3))))[:, None] + V(0, y, 0)
        for i, c in enumerate(cols):
            m = b.mat(c, flat=True, cast=False, fog=.9 if i == 0 else .5); o = e(i); q = e(i + 1) if i + 1 < len(cols) else np.tile(V(0, y, 0), (n, 1)); T = np.arange(n); T2 = (T + 1) % n
            if i == 0:  # the far plain in steps, so distance fades it evenly
                K = [o + (q - o) * (1 - k) for k in (1., .5, .22, .08, 0.)]
            else: K = [o, q]
            for u, v in zip(K[:-1], K[1:]): b.raw(np.vstack([u, v]), np.tile(V(0, 1, 0), (2 * n, 1)), np.concatenate([np.stack([T, T2, T2 + n], 1), np.stack([T, T2 + n, T + n], 1)]), m)
        return b
    return once(('ground', tuple(cols), seed, y), make)
def hills3(mood, seed=0, far=-85, near=-60, h=(9, 6)):
    def make():
        b = Body(); _, _, a, c, _ = MOODS[mood]; A = np.linspace(0, TAU, 241)
        for z, col, k, hh in ((far, a, seed, h[0]), (near, c, seed + 3, h[1])):
            w = lambda q: np.sin(np.round(9) * q + k) * .30 + .22 * np.sin(22 * q + k * 2); top = hh * (.55 + w(A)); P = np.stack([np.stack([np.sin(A) * -z, top, np.cos(A) * -z], 1), np.stack([np.sin(A) * -z * .94, top * .45, np.cos(A) * -z * .94], 1), np.stack([np.sin(A) * -z * .86, 0 * A - .3, np.cos(A) * -z * .86], 1)]); b.grid(P, b.mat(col, flat=True, cast=False, fog=.25), closed=False)
        return b
    return once(('hills', mood, seed, far, near, h), make)
def trunk_(b, p, ln, h, r, m, seed, n=12):
    """A trunk that stands: wide at the foot, roots running into the ground."""
    p = np.asarray(p, float); q = np.random.default_rng(seed); P = crv([p + V(0, -.15, 0), p + V(ln[0] * .05, h * .10, ln[1] * .05), p + V(ln[0] * .3, h * .36, ln[1] * .3), p + V(ln[0], h * .76, ln[1]), p + V(ln[0] * 1.2, h, ln[1] * 1.2)], 5); u = np.linspace(0, 1, len(P)); b.tube(P, np.interp(u, [0, .10, .25, .5, 1], [1.45, 1.12, .82, .60, .12]) * r, m, n)
    for i in range(6): a = i * TAU / 6 + q.uniform(-.3, .3); d = V(math.sin(a), 0, math.cos(a)); L = r * q.uniform(2., 2.9); b.tube(crv([p + V(0, r * 1.5, 0) + d * r * .6, p + V(0, r * .55, 0) + d * r * 1.25, p + V(0, r * .10, 0) + d * L * .8, p + V(0, -r * .25, 0) + d * L * 1.1], 4), np.linspace(.42, .10, 13) * r, m, 7)
    return P
def leafmat(b, col, hi, fog=1.): return b.mat(col, toon='leaf', dk=mix(col, '#0a2a2a', .20), hi=hi, fog=fog)
def tall3(b, p, h, i=0, mood='day', r=.30, crown=1., lod=1.):
    q = np.random.default_rng(i + 31); col = shade(mood, ('#6a4430', '#7a4e34', '#5a3c34')[i % 3]); lf = shade(mood, ('#1f7a52', '#2f9058', '#3f9e4e')[i % 3]); m, lm = b.mat(col, shade=.30), leafmat(b, lf, lite(lf, .22)); p = np.asarray(p, float); a = q.uniform(0, TAU); ln = V(math.cos(a), math.sin(a)) * .25; trunk_(b, p, ln, h * .98, r * .78, m, i, 12 if lod > .7 else 8); n, k = (40, 22) if lod > .7 else (24, 13)
    b.shadow(np.array([p + V(-r * .6, 0, r * .3), p + V(r * .6, 0, -r * .3), p + V(ln[0] + r * .35, h * .8, ln[1] - r * .2), p + V(ln[0] - r * .35, h * .8, ln[1] + r * .2)]), np.array([[0, 1, 2], [0, 2, 3]]))
    [b.puff(p + V(ln[0] + math.sin(o) * .42 * crown, h * .775, ln[1] + math.cos(o) * .42 * crown), h * .095 * crown, lm, i + 71 + j, 18, 11, 9, .75, sway=.03) for j, o in enumerate(np.arange(3) / 3 * TAU + a)]  # leaves where trunk and branches go in
    for j, (x, z, y, rr) in enumerate(((-1.0, .45, .88, .95), (1.05, .35, .92, 1.0), (.1, -.95, .90, .95), (0, 0, 1.08, 1.15))): a2 = a + j * .4; c_ = p + V(ln[0] + (x * math.cos(a2) - z * math.sin(a2)) * crown, h * y, ln[1] + (x * math.sin(a2) + z * math.cos(a2)) * crown); R = rr * h * .27 * crown; b.puff(c_, R, lm, i * 3 + j, n, k, flat=.86, sway=.05, dark=1); b.tube(crv([p + V(ln[0] * .55, h * (.50 + .03 * j), ln[1] * .55), lerp(p + V(ln[0], h * .66, ln[1]), c_, .35), c_], 4), np.linspace(.36, .12, 9) * r, m, 7)
def fern3(b, p, h, col, i=0):
    ms = (b.mat(col, shade=.18, cast=False), b.mat(lite(col, .15), shade=.18, cast=False)); q = np.random.default_rng(i)
    for j in range(9): a = j * TAU / 9 + q.uniform(-.2, .2); d = V(math.sin(a), 0, math.cos(a)); L = h * q.uniform(.75, 1.05); P = crv([p, p + d * L * .28 + V(0, L * .40, 0), p + d * L * .62 + V(0, L * .52, 0), p + d * L * .95 + V(0, L * .30, 0)], 4); b.ribbon(P, [np.cross(d, V(0, 1, 0))] * len(P), np.interp(np.linspace(0, 1, len(P)), [0, .35, 1], [.012, .055, .006]) * h, .003, ms[j % 2])
def tufts3(n=60, col='#3f7d3c', flower='#fff6dc', seed=0):
    def make():
        b = Body(); q = np.random.default_rng(seed); m = b.mat(col, shade=.10, cast=False); f = b.mat(flower, shade=.1, cast=False) if flower else 0; y = b.mat('#ffb52a', shade=.1, cast=False)
        for i in range(n * 4):
            p = polar(q.uniform(0, TAU), 1.3 + 11 * q.uniform() ** .6); g = .055 * q.uniform(.8, 1.3); a = q.uniform(0, TAU)
            for k in range(4): d = V(math.sin(a + k * 1.6), 0, math.cos(a + k * 1.6)); s_ = V(d[2], 0, -d[0]) * g * .13; e = p + d * g * .8 + V(0, g * 1.45, 0); b.raw([p + d * g * .2 - s_, p + d * g * .2 + s_, e], np.tile(V(0, .8, .6), (3, 1)), [[0, 1, 2]], m, sway=[0, 0, .012])
            if flower and i % 6 == 0: c_ = p + V(0, g * 1.8, 0); b.tube([p, p + V(0, g, 0), c_], g * .06, m, 5); [b.ball(c_ + V(math.cos(u), .1, math.sin(u)) * g * .30, np.eye(3), g * .22, f, 7, 5) for u in np.linspace(0, TAU, 5, endpoint=False)]; b.ball(c_ + V(0, g * .08, 0), np.eye(3), g * .19, y, 7, 5)
        return b
    return once(('tufts', n, col, flower, seed), make)
def big3(b, p, h, mood='day', seed=0, col='#2a8a5a', hi='#5cc478', trunk='#8a5232', roots=True):
    """An old banyan: thick trunk, arms, hanging roots, a wide crown."""
    p = np.asarray(p, float); col, hi, trunk = (shade(mood, k) for k in (col, hi, trunk)); m, l1, l2 = b.mat(trunk, shade=.32), leafmat(b, col, hi), leafmat(b, mix(col, '#0a2a2a', .16), mix(hi, col, .3)); q = np.random.default_rng(seed); trunk_(b, p, V(.03, 0) * h, h * .68, h * .062, m, seed, 16); a0 = q.uniform(0, TAU)
    for i in range(5):
        a = a0 + i * TAU / 5; d = V(math.cos(a), 0, math.sin(a)); e = p + d * h * .36 + V(0, h * .60, 0); b.tube(crv([p + V(0, h * .34, 0), p + d * h * .16 + V(0, h * .48, 0), e], 5), np.linspace(.030, .012, 11) * h, m, 9); c_ = p + d * h * .36 + V(0, h * (.66 + .03 * (i % 2)), 0); b.puff(c_, h * .205, l2 if i % 2 else l1, seed * 9 + i, 40, 22, flat=.8, sway=.05, dark=1)
        if roots: [b.tube([e + V(o, 0, o * .5), e * V(1, .5, 1) + V(o, 0, o * .5), V(e[0] + o, h * (.18 + .12 * ((i + j) % 3)), e[2] + o * .5)], .010 * h * .5, m, 5, sway=.02) for j, o in enumerate((-.05 * h, .03 * h))]
    for j, (x, z, y, r) in enumerate(((-.16, .1, .80, .22), (.18, .06, .82, .23), (.0, -.18, .82, .22), (0, 0, .93, .25))): c_ = p + V(x, y, z) * h; b.puff(c_, h * r, l1, seed * 9 + 6 + j, 44, 24, flat=.85, sway=.05, dark=1); b.tube(crv([p + V(0, h * .45, 0), p + V(x * .5, y * .75, z * .5) * h, c_], 4), np.linspace(.035, .018, 9) * h, m, 8)
def perch3(b, p, tip, h=7., mood='day', seed=0):
    p, tip = np.asarray(p, float), np.asarray(tip, float); m = b.mat(shade(mood, '#7a4a30'), shade=.32); lf, hi = shade(mood, '#1f8a5e'), shade(mood, '#4fbf74'); l1, l2 = leafmat(b, lf, hi), leafmat(b, mix(lf, '#0a2a2a', .15), hi); d = tip - p; j = p + V(d[0] * .04, tip[1] * .74, d[2] * .04); trunk_(b, p, V(.02, 0), h * .95, .30, m, seed, 18)
    e = tip + uni(tip - j) * .75; B = crv([p + V(0, tip[1] * .60, 0), j + d * V(.14, 0, .14), lerp(j, tip, .55) + V(0, .02, 0), tip + V(0, -.065, 0), e + V(0, .06, 0)], 7); b.tube(B, np.interp(np.linspace(0, 1, len(B)), [0, .2, .8, 1], [.20, .14, .062, .018]), m, 12); b.shadow(np.vstack([B + V(.05, 0, .05), B - V(.05, 0, .05)]), np.array([[i, i + 1, i + 1 + len(B)] for i in range(len(B) - 1)] + [[i, i + 1 + len(B), i + len(B)] for i in range(len(B) - 1)]))
    for i, (x, y, z, r, l) in enumerate(((-.9, h * .86, -.3, 1.5, l2), (1.0, h * .84, -.3, 1.55, l2), (.1, h * .86, 1.0, 1.45, l2), (0, h * 1.02, -.2, 1.8, l1), (0, h * .88, -1.2, 1.4, l2))): c_ = p + V(x, y, z); b.puff(c_, r, l, seed + i, 48, 26, sway=.04, dark=1); b.tube(crv([p + V(0, h * (.50 + .03 * i), 0), p + V(x * .30, h * (.64 + .02 * i), z * .30), p + V(x * .8, h * .78, z * .8), c_], 5), np.linspace(.15, .05, 16), m, 9)
    for c_, r, s_ in ((e + V(.04, .10, 0), .24, 7), (lerp(j, tip, .42) + V(0, .18, -.02), .30, 8)): b.puff(c_, r, l1, seed + s_, 40, 22, sway=.01, dark=1)
def _spots(name, cam, pts, room=2.4):
    """Which of these places stay: none that would ever stand between the film's cameras and what they look at."""
    cams = seen_from(name, cam); return once(('spots', name, len(pts), ('pin', id(scene.NOW['pin'])) if scene.NOW['pin'] is not None else len(cams) if name in CAMS else id(cam)), lambda: [i for i, (x, z) in enumerate(pts) if not blocks(cams, x, z, room)])
EXTRA = []
def place(c, cam, t, mood, bodies, sky=True, clouds=6, seed=0, fog=None, sun=None, **k):
    """The whole place at once."""
    if skip(): return
    sky and P_(worlds.sky)(c, cam, t, mood, clouds=clouds, seed=seed); world(c, cam, bodies, fog or fogof(mood), sun if sun is not None else sunof(mood), t=t, **k)
def forest(c, cam, t, mood='day', dense=1., seed=0, path=True, clear=(), backdrop=True):
    name = ('forest', seed, dense, tuple(clear)); n = int(74 * dense); q = np.random.default_rng(seed + 11); pts = []
    for i in range(n): r = 6.6 + 30 * (i / n) ** 1.25; p = polar((i * 2.399963 + q.uniform(-.25, .25)) % TAU, r); pts.append((p[0], p[2]))
    keep = _spots(name, cam, pts)
    if skip(): return
    def trees():
        b = Body()
        for i in keep:
            x, z = pts[i]
            if any(math.hypot(x - a, z - b_) < rr for a, b_, rr in clear): continue
            r = math.hypot(x, z); tall3(b, V(x, 0, z), 6.4 + (i * 37 % 10) * .16, i, mood, lod=1. if r < 17 else .5); r < 17 and i % 2 == 0 and fern3(b, V(x + .9, 0, z + .6), .9, shade(mood, '#2f8a4e'), i)
        return b
    k = ('forest', mood, seed, dense, tuple(clear), tuple(keep)); fl = None if mood in ('night', 'storm') else '#fff0c8'; B = [once(k, trees), tufts3(46, shade(mood, '#2f6f3a'), fl, seed)]
    if not backdrop: [put(c, cam, b, t=t, throw=False) for b in B]; return
    place(c, cam, t, mood, [ground3([shade(mood, k_) for k_ in ('#2f7a52', '#3f8e52', '#57a052', '#6eb054', '#84bc5a')], seed), hills3(mood, seed)] + B, clouds=0, seed=seed)
def _one(key, make, c, cam, t, lw=0.):
    if skip(): return
    def f(): b = Body(); make(b); return b
    b = once(key, f); L = layer(c, cam); L.solid and cast(c, cam, L, b.C, .20); put(c, cam, b, lw, t=t, throw=False)
_t = lambda p: tuple(np.round(np.asarray(p, float), 3))
def tall(c, cam, p, h, t, i=0, mood='day', far=0., r=.30, crown=1.): _one(('tall', _t(p), h, i, mood, r, crown), lambda b: tall3(b, p, h, i, mood, r, crown), c, cam, t)
def bigtree(c, cam, p, h, t, mood='day', seed=0, col='#2a8a5a', hi='#5cc478', trunk='#8a5232', roots=True): _one(('big', _t(p), h, mood, seed, col), lambda b: big3(b, p, h, mood, seed, col, hi, trunk, roots), c, cam, t)
def perchtree(c, cam, p, tip, t, h=7., mood='day', seed=0): _one(('perch', _t(p), _t(tip), h, mood, seed), lambda b: perch3(b, p, tip, h, mood, seed), c, cam, t)
def fern(c, cam, p, h, t, col): _one(('fern', _t(p), h, col), lambda b: fern3(b, np.asarray(p, float), h, col, int(abs(p[0]) * 100) % 97), c, cam, t)
def shadow(c, cam, x, z, r=.30, y=0., a=.28, col='#1a2a30'):
    L = scene.NOW['layer']; (skip() or (L is not None and L.solid and abs(L.floor - y) < .02)) or P_(places.shadow)(c, cam, x, z, r, y, a, col)  # on solid ground everybody throws a real one
def register(space): SOLIDS.update({n: space[n] for n in space.get('NAMES', ())})
NAMES = ('forest', 'tall', 'bigtree', 'perchtree', 'fern', 'shadow')
