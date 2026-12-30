"""Loose things as real shapes: sweets, fruit, plates, jars, arrows. The films give them a place on the screen, cam(p) or somebody's hand; both have a depth, and that is where the thing is put."""
import scene
from scene import *
from nature3 import P_
from beasts3 import dart3
from props import STEEL
import places, props
def spot(p):
    """A place on the screen back into the world: (place in metres, pixels per metre), or None when nothing tells how far away it is."""
    L, cam = scene.NOW['layer'], scene.NOW.get('cam'); p = np.asarray(p, float)
    if cam is None: return None
    if len(p) > 3: z, k = p[3], p[2]
    else:
        H_ = scene.NOW.get('hands') or []; b = min(H_, key=lambda h: math.hypot(h[0] - p[0], h[1] - p[1]), default=None)
        if b is None or math.hypot(b[0] - p[0], b[1] - p[1]) > .45 * b[2]: return None
        z, k = b[3], b[2]
    return cam.p + cam.f * z + (cam.r * (p[0] - W / 2) - cam.u * (p[1] - H / 2)) * z / cam.k, k
def solid_(paint_, build):
    def f(pen, p, r, *a, **k):
        if skip(): return
        q = spot(p)
        if q is None: return P_(paint_)(pen, p, r, *a, **k)
        b = Body(); cam = scene.NOW['cam']; build(b, q[0], r / q[1], cam, *a, **k); put(pen.c, cam, b, max(1.5, r * .05), pen)
    return f
def _laddu(b, p, r, cam, poison=0.):
    m, d, l = b.mat('#ffae2e', group=1, shade=.3), b.mat('#d86a1e', shade=.2, line=.4), b.mat('#ffe08a', shade=.15, line=.4); b.ball(p, np.eye(3), r, m, 18, 13); [b.ball(p + v * r * .96, np.eye(3), r * .10, (d, l)[i % 2], 7, 5) for i, v in enumerate(scene._fib(46))]
    if poison > .05: g = b.mat('#8ae03a', shade=.25, gloss=.8); b.loft([(p + V(0, y * r, 0), V(1, 0, 0), V(0, 0, 1), x * r, x * r) for y, x in ((1.10, .10), (.92, .56), (.62, .86), (.30, 1.04), (.24, .98))], g, 26, lambda v, h: 0 * h); [b.capsule([p + V(math.sin(a) * 1.02, .34, math.cos(a) * 1.02) * r, p + V(math.sin(a) * 1.06, .28 - .8 * poison * (.6 + .4 * math.sin(a * 5)), math.cos(a) * 1.06) * r], .13 * r, g, 7) for a in np.arange(7) / 7 * TAU]
def _fruit(b, p, r, cam): b.ball(p, np.eye(3), V(1, .95, 1) * r, b.mat('#ffb52a', shade=.3, gloss=.8), 18, 13); s = b.mat('#7a4a26'); b.tube([p + V(0, .85, 0) * r, p + V(.05, 1.25, 0) * r], .07 * r, s, 6); g = b.mat('#4fae4a', shade=.25); b.ribbon(crv([p + V(.03, 1.1, 0) * r, p + V(.5, 1.5, .1) * r, p + V(1.0, 1.2, .15) * r], 5), [V(0, .2, 1)] * 11, np.array([.03, .12, .19, .24, .26, .25, .22, .18, .12, .06, .01]) * r, .01 * r, g)
def _plate(b, p, r, cam, col='#ffc428', tilt=.24, lw=None): m, i = b.mat(col, shade=.34, gloss=.6), b.mat(mix(col, '#8a3a1a', .28), shade=.2); b.lathe(p, [(.35 * r, -.13 * r), (.62 * r, -.11 * r), (1.0 * r, .03 * r), (.98 * r, .06 * r), (.80 * r, .02 * r)], m, 36); b.slab([p + V(math.sin(a) * .82 * r, .022 * r, math.cos(a) * .82 * r) for a in np.arange(36) / 36 * TAU], i, V(0, 1, 0))
def _pot(b, p, r, cam, rot=0., full=True, col='#f0a81e'):
    ax = np.stack([cam.r * math.cos(rot) - cam.u * math.sin(rot), np.array([0, 1, 0.]) * math.cos(rot) + cam.r * math.sin(rot), np.cross(cam.r * math.cos(rot) - cam.u * math.sin(rot), np.array([0, 1, 0.]) * math.cos(rot) + cam.r * math.sin(rot))], 1); q = p - ax[:, 1] * .86 * r; m, e, l, w, y = b.mat(col, shade=.34, gloss=.6), b.mat('#e8432e', shade=.3), b.mat(lite(col, .25), shade=.3, gloss=.6), b.mat('#5af0e0' if full else '#5a2a1e', flat=True), b.mat('#ffe9a8', shade=.15); b.lathe(q, [(.38 * r, 0), (.62 * r, .10 * r), (.86 * r, .36 * r), (.98 * r, .80 * r), (.95 * r, 1.14 * r), (.80 * r, 1.42 * r), (.52 * r, 1.62 * r), (.42 * r, 1.72 * r)], m, 34, ax); b.lathe(q, [(.965 * r, .84 * r), (1.0 * r, .88 * r), (.985 * r, 1.12 * r), (.95 * r, 1.16 * r)], e, 34, ax); [b.ball(q + ax @ V(math.sin(a) * .99, 1.0, math.cos(a) * .99) * r, ax, V(.075, .09, .05) * r, y, 7, 5) for a in np.arange(16) / 16 * TAU]; b.lathe(q, [(.42 * r, 1.68 * r), (.58 * r, 1.74 * r), (.58 * r, 1.82 * r), (.44 * r, 1.84 * r)], l, 30, ax); b.slab([q + ax @ V(math.sin(a) * .47, 1.81, math.cos(a) * .47) * r for a in np.arange(24) / 24 * TAU], w)
def pot(pen, p, r, rot=0., full=True, col='#f0a81e'): full and not skip() and glow(pen.c, (float(p[0]), float(p[1]) - r * .9), r * 2., '#8afff0', .4); _P(pen, p, r, rot, full, col)
_P = solid_(places.pot, _pot); laddu, fruit, plate = solid_(places.laddu, _laddu), solid_(places.fruit, _fruit), solid_(places.plate, _plate)
def arrow(pen, a, b, S, col='#d8a04a'):
    """From nock a to tip b: places on the screen, best given as cam(p)."""
    if skip(): return
    A = spot(a); B = spot(b) if len(np.atleast_1d(b)) > 3 or A is None else None
    if A is None and B is None: return P_(props.arrow)(pen, a, b, S, col)
    cam = scene.NOW['cam']; at = lambda p, o: (cam.p + cam.f * o + (cam.r * (p[0] - W / 2) - cam.u * (p[1] - H / 2)) * o / cam.k); z = lambda q: float((q[0] - cam.p) @ cam.f); A, B = A or (at(a, z(B)),), B or (at(b, z(A)),); o = Body(); dart3(o, A[0], B[0], .0085, o.mat(col, shade=.3), o.mat(STEEL, shade=.35, gloss=.8), o.mat('#e8432e', shade=.2), o.mat('#fff0d0', shade=.2)); put(pen.c, cam, o, max(1.2, S * .004), pen)
NAMES = ('laddu', 'fruit', 'plate', 'pot', 'arrow')
