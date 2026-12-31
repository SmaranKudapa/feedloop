"""What hits what, exactly where it is. Never guess the height of a head or a crown: ask for it.

    from hits import *
    at = touches('arjuna', pose, (x, y, z0), (x, y, z1))          the first point of him (skin, hair, crown, armour) that an arrow flying from a to b meets: at['p']; at['u'] how far along (0..1)
    at = touches('bhim', pose, above, below, shape=ball)          the same for a thing with a body of its own: shape is a Body built round (0, 0, 0); at['p'] is where its middle is when they touch
    C, R = crown_of('arjuna', pose)                               the middle of the crown (without a crown: the top of the hair) and which way the head is turned
    P = tossed(t, at['p'], hit, start=above, to=ground)           falls so that it arrives at that point at the moment `hit`, bounces off it, lands at `to`

pose: the pose of that person AT THE MOMENT of the hit (write it as a function of t and call it with hit). Work it out once: once('name', lambda: touches(...))."""
__all__ = ['once', 'touches', 'crown_of', 'tossed', 'skin_of']
import math
import numpy as np, skia
from core import *
import scene, touch
from scene import once
def _who(w):
    from cast import WHO
    return WHO[w] if isinstance(w, str) else w
def _frozen(f):
    """Works it out while the film may be only being measured: nothing of that is changed."""
    keep = {k: scene.NOW[k] for k in ('blind', 'survey', 'met', 'meet', 'feel')}; scene.NOW.update(blind=False, survey=False, met=None, meet=None, feel=None)
    try: return f()
    finally: scene.NOW.update(keep)
def skin_of(who, pose):
    """The real surface of somebody in a pose: (points, triangles), with hair, crown, clothes."""
    import solid; p = {k: v for k, v in pose.items() if k not in ('held', 'prop3', 'crowd')}; b, _ = _frozen(lambda: solid.build(_who(who), p, 0.)); X, _, _, T, _, _ = b.pack(); return X, T
def crown_of(who, pose):
    s = _who(who); J = s.solve(dict(pose)); h = J['neck'] + (J['head'] - J['neck']) * s.nk / .95; hy, pt, rl = (*pose.get('head', (0, 0, 0)), 0, 0)[:3]; R = rotY(hy) @ rotX(pt) @ rotZ(-rl); k = 1.20 if s.crown not in (None, 'tiara', 'band') else 1.02; return h + R @ V(0, s.head * k, 0), R
def touches(who, pose, a, b, r=.004, shape=None, steps=140):
    """See above. Returns dict(p, u, n): place, how far along, the way out of the surface; None if it flies past."""
    from scipy.spatial import cKDTree
    X, T = skin_of(who, pose); X, _ = touch.surface(X, T, .012, 90000); K = cKDTree(X); a, b = np.asarray(a, float), np.asarray(b, float); Y = np.zeros((1, 3))
    if shape is not None: q = shape.pack(); Y, _ = touch.surface(q[0], q[3], .015, 5000)
    d = lambda u: float(K.query(Y + a + (b - a) * u)[0].min()); r = max(r, .009) if shape is None else r + .004; lo = None
    for u in np.linspace(0, 1, steps):
        if d(u) <= r:
            if lo is not None:
                hi = u
                for _ in range(14): m = (lo + hi) / 2; lo, hi = (lo, m) if d(m) <= r else (m, hi)
                u = hi
            p = a + (b - a) * u; i = K.query(Y + p); j = int(i[0].argmin()); n = p - X[i[1][j]]; return dict(p=p, u=float(u), n=uni_(n) if np.linalg.norm(n) > 1e-5 else uni_(a - b), on=X[i[1][j]])
        lo = u
    return None
uni_ = lambda v: np.asarray(v, float) / (np.linalg.norm(v) + 1e-9)
def tossed(t, at, hit, start, to, hop=.45, g=9.8):
    """Where it is at time t: it falls from start, is exactly at `at` when t = hit, hops up `hop` metres and comes down on `to` (where it lies still)."""
    at, start, to = (np.asarray(q, float) for q in (at, start, to)); u = t - hit
    if u <= 0:
        fall = max(.05, math.sqrt(max(0., 2 * (start[1] - at[1])) / g)); k = 1 + u / fall
        if k <= 0: return start.copy()
        p = start + (at - start) * k; p[1] = start[1] - .5 * g * (k * fall) ** 2 if start[1] > at[1] else p[1]; return p
    v = math.sqrt(2 * g * hop); T_ = (v + math.sqrt(max(0, v * v + 2 * g * (at[1] - to[1])))) / g; k = min(1., u / T_); p = at + (to - at) * k; w = k * T_; p[1] = at[1] + v * w - .5 * g * w * w if k < 1 else to[1]; return p
