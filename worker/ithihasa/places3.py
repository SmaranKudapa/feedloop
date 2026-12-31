"""Every other place as real shapes: hermitage, hall, battlefield, mountains, ocean, beach, cities, cave, river camp, the serpents' kingdom. Same names and arguments as worlds.py and places.py."""
import scene
from scene import *
from nature3 import *
from nature3 import P_, _one, _spots, _t
import worlds, places, props
from worlds import MOODS, shade, polar
from epic import INKC, GOLDL, GOLDC
X_, Y_, Z_ = V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)
turn = lambda a: np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
def bunch(L):
    """Many Bodies as one, each put somewhere: [(body, place, turn, size)]."""
    o = Body(); o.mats = []; Vs, Ns, Ts, Ms, Us = [], [], [], [], []; n = 0; seen = {}
    for b, p, a, k in L:
        X, N, U, T, M, _ = b.pack(); R = turn(a); Us.append(U)
        if id(b.mats) not in seen: seen[id(b.mats)] = len(o.mats); o.mats += b.mats
        Vs.append(X @ R.T * k + np.asarray(p, float)); Ns.append(N @ R.T); Ts.append(np.asarray(T, np.int64) + n); Ms.append(M + seen[id(b.mats)]); n += len(X)
    if Vs: o.ready = (np.vstack(Vs), np.vstack(Ns).astype(np.float32), np.vstack(Us) if any(m['tex'] is not None for m in o.mats) else np.zeros((n, 2), np.float32) - 9, np.vstack(Ts), np.concatenate(Ms), None)
    return o
def unseen(cam, p, room=.05):
    """Is this point hidden behind something solid? For light, sparks and drops, which are painted."""
    L = scene.NOW['layer']
    if skip() or L is None: return False
    q = np.asarray(cam(p), float); a, b, e, c_, d, f = L.m; x, y = int((a * q[0] + b * q[1] + e) * SS), int((c_ * q[0] + d * q[1] + f) * SS); return not (0 <= x < L.w and 0 <= y < L.h) or L.Z[y, x] < q[3] - room
# ------------------------------------------------ mountains, huts, trees with fruit
def peaks3(mood='day', seed=0, z=-95, h=34, n=6, snow=True, room=None):
    def make():
        b = Body(); N = round(TAU * -z / 26); q = np.random.default_rng(seed); a = mix(MOODS[mood][2], '#5a6ab8', .55); ms = [b.mat(mix(a, '#ffffff', .12 * k), dk=mix(mix(a, '#ffffff', .12 * k), '#1a1a4a', .30), hi=lite(a, .16), cast=False, fog=.6) for k in (0, 1)]; w_ = b.mat('#fdfeff', dk='#b0c6e6', hi='#ffffff', cast=False, fog=.4)
        for i in range(N):
            an = math.pi + (i - (n - 1) / 2) * TAU / N + q.uniform(-.06, .06); H_ = h * q.uniform(.65, 1.1); w = H_ * .85; m = polar(an, -z + i % 2 * 8); k = 30; A = np.linspace(0, TAU, k, endpoint=False); f = 1 + .22 * np.sin(A * 3 + q.uniform(0, 6)) + .13 * np.sin(A * 7 + q.uniform(0, 6)); lean = V(q.uniform(-.1, .1), 0, q.uniform(-.1, .1)) * H_; R = []
            prof = lambda v: (1 - v) ** 1.15 * w
            for v in (-.05, .12, .28, .42, .56, .68, .79, .89, .96, .995): g = 1 + (f - 1) * (1 - v * .5) + .07 * np.sin(A * 11 + v * 23 + i); R.append(m + lean * v * v + np.stack([np.sin(A) * prof(max(v, 0)) * g, np.full(k, v * H_), np.cos(A) * prof(max(v, 0)) * g], 1))
            b.grid(np.array(R), ms[i % 2])
            if snow:
                lo = .60 + .07 * np.sin(A * 5 + i) + .06 * np.sin(A * 9 + i * 2); S = []
                for u in np.linspace(0, .99, 7): v = lo + (1.0 - lo) * u; r = (1 - np.minimum(v, .9985)) ** 1.15 * w * (1 + (f - 1) * (1 - v * .5) + .07 * np.sin(A * 11 + v * 23 + i)) + .022 * H_; S.append(m + lean * (v * v)[:, None] + np.stack([np.sin(A) * r, v * H_ + .006 * H_, np.cos(A) * r], 1))
                b.grid(np.array(S), w_)
        return b
    return once(('peaks', mood, seed, z, h, n, snow), make)
def hut3(b, p, w, mood='day'):
    """Clay wall, thatch in layers, a doorway that looks to the middle of the clearing."""
    p = np.asarray(p, float); wall, th = shade(mood, '#d89a62'), shade(mood, '#c8923a'); a = math.atan2(-p[0], -p[2]); R = turn(a); at = lambda x, y, z: p + R @ (V(x, y, z) * w); m, t1, t2, dk, dot = b.mat(wall, shade=.26), b.mat(th, shade=.34), b.mat(mix(th, '#8a5a1a', .28), shade=.34), b.mat(shade(mood, '#4a2418'), flat=True), b.mat('#fff0d0', shade=.1); r = .40; b.lathe(at(0, 0, 0), [(r * 1.04 * w, -.02 * w), (r * w, .06 * w), (r * .97 * w, .52 * w)], m, 28)
    d = [V(x, y) for x, y in ((-.12, .01), (-.125, .24), (-.09, .33), (0, .375), (.09, .33), (.125, .24), (.12, .01))]; b.slab([at(x, y, math.sqrt(max(0, (r * 1.035) ** 2 - x * x)) + .004) for x, y in d], dk); fr = crv([at(x * 1.12, y * 1.03, math.sqrt(max(0, (r * 1.05) ** 2 - x * x))) for x, y in d], 3); b.tube(fr, .014 * w, b.mat(mix(wall, '#6a3a1a', .5)), 7); [b.ball(at(math.sin(u) * r * .99, .42, math.cos(u) * r * .99), np.eye(3), .013 * w, dot, 6, 5) for u in np.linspace(0, TAU, 26, endpoint=False)]
    for i, (r0, y0, r1, y1) in enumerate(((.64, .38, .36, .66), (.44, .60, .22, .82), (.27, .77, .03, 1.02))): b.lathe(at(0, 0, 0), [(r0 * .90 * w, (y0 - .005) * w), (r0 * w, y0 * w), (lerp(r0, r1, .5) * 1.03 * w, lerp(y0, y1, .5) * w), (r1 * w, y1 * w)], (t1, t2)[i % 2], 40, bump=lambda v, h: .022 * np.sin(h * 20) * (1 - v))
    b.ball(at(0, 1.02, 0), np.eye(3), .045 * w, t2, 10, 7); a_ = np.arange(20); C = np.vstack([[p + V(math.sin(u), 0, math.cos(u)) * .60 * w + V(0, .4 * w, 0) for u in a_ / 20 * TAU], [p + V(0, w, 0)], [p]]); b.shadow(C, np.concatenate([np.stack([a_, (a_ + 1) % 20, np.full(20, 20)], 1), np.stack([a_, (a_ + 1) % 20, np.full(20, 21)], 1)]))
def fruittree3(b, p, h, seed=0, col='#1f8a6a', hi='#3fb87a', fruit=None, trunk='#8a4a2e'):
    p = np.asarray(p, float); q = np.random.default_rng(seed); m, l1, l2 = b.mat(trunk, shade=.30), leafmat(b, col, hi), leafmat(b, mix(col, '#0a2a2a', .14), hi); trunk_(b, p, V(.03, .02) * h, h * .75, h * .045, m, seed, 12)
    for i, (x, z, y, r) in enumerate(((-.20, .06, .62, .19), (.21, .08, .64, .19), (.02, -.2, .66, .18), (.0, .15, .74, .20), (0, 0, .86, .21))):
        c_ = p + V(x, y, z) * h; b.puff(c_, r * h, (l2, l1)[i > 2], seed * 7 + i, 36, 20, sway=.03, dark=1); b.tube(crv([p + V(0, h * .4, 0), p + V(x * .4, y * .78, z * .4) * h, c_], 4), np.linspace(.026, .012, 9) * h, m, 7)
        if fruit: f = b.mat(fruit, shade=.25, gloss=.6); [b.ball(c_ + uni(V(math.sin(a), q.uniform(-.7, .3), math.cos(a))) * r * h * .97, np.eye(3), .022 * h, f, 9, 7) for a in q.uniform(0, TAU, 6)]
def hut(c, cam, p, w, t, mood='day', smoke=True): _one(('hut', _t(p), w, mood), lambda b: hut3(b, p, w, mood), c, cam, t)
def tree(c, cam, p, h, t, seed=0, col='#1f8a6a', hi='#3fb87a', fruit=None, trunk='#8a4a2e'): _one(('tree', _t(p), h, seed, col, fruit), lambda b: fruittree3(b, p, h, seed, col, hi, fruit, trunk), c, cam, t)
def ashram(c, cam, t, mood='day', seed=0):
    T_ = [(-34, -30, 12), (-23, -27, 11), (31, -29, 12), (21, -25, 11), (-15.5, -17, 9), (15.5, -15, 8.6), (-9, -24, 11), (10, -22, 12), (-5.6, -13, 8.5), (6.8, -11.5, 8), (-17, 3, 9), (18, 5, 9.5), (-12, 17, 10), (3, 21, 11), (15, 18, 9)]; U_ = [(-10.5, -14, 3.), (11, -13, 3.), (-2.7, -8.5, 2.9), (3.5, -10, 3.), (-13, 9, 3.), (12, 11, 3.)]; keep = _spots(('ashram', seed), cam, [(x, z) for x, z, _ in T_ + U_], 3.)
    if skip(): return
    def make():
        b = Body()
        for i in keep: x, z, h = (T_ + U_)[i]; hut3(b, (x, 0, z), h, mood) if i >= len(T_) else big3(b, (x, 0, z), h, mood, i)
        return b
    place(c, cam, t, mood, [ground3([shade(mood, k) for k in ('#4a9a5a', '#62aa58', '#7cb85a', '#98c462', '#b8c874')], seed), hills3(mood, seed), once(('ashram', mood, seed, tuple(keep)), make), tufts3(50, shade(mood, '#4a8a3c'), '#fff6dc', seed)], seed=seed)
# ------------------------------------------------ fire, banners, people in the background
def flame_(b, cam, p, r, t, k=1.):
    """A flame at p (metres), r tall-ish: it always faces us, as fire does, and stands at its own depth."""
    p = np.asarray(p, float); f = uni(cam.p - p); w = .16 * math.sin(t * 13) + .1 * math.sin(t * 21); up = Y_
    for i, (s, col) in enumerate(((1., '#e8431a'), (.72, '#ff9a1e'), (.42, '#fff0a0'))): m = b.mat(col, flat=True, cast=False, fog=.2, line=0.); w = .16 * math.sin(t * 13 + s * 4) + .1 * math.sin(t * 21); Q = crv([(-.52 * s, .35), (-.40 * s, 1.1 * s), (w, 2.3 * s * k), (.40 * s, 1.1 * s), (.52 * s, .35), (0, -.10), (-.52 * s, .35)], 4); b.slab([p + (cam.r * x + up * y) * r + f * .02 * (i + 1) * r for x, y in Q[:-1]], m, f)
def fire(c, cam, p, h, t, n=7, w=1., seed=0, a=1.):
    if skip(): return
    q = np.random.default_rng(seed); p = np.asarray(p, float); o = cam(p); S = float(o[2])
    if o[3] < .3: return
    b = Body(); [flame_(b, cam, p + V((i / max(1, n - 1) - .5) * w, 0, q.uniform(-.25, .25) * w), max(.05, h * (1 - 1.1 * abs(((i / max(1, n - 1) - .5) * w) / max(w, .1))) * (.75 + .25 * math.sin(t * 7 + i * 2))) * .42 * min(1, a * 1.4), t + i) for i in range(n)]; glow(c, o[:2] + V(0, -h * S * .4), h * S * 1.6, '#ff8a2a', .5 * a); put(c, cam, b, t=t, throw=False)
    for i in range(n * 3):
        u = (t * .55 + q.uniform()) % 1; g = p + V(q.uniform(-.6, .6) * w + .15 * math.sin(t * 3 + i), u * h * 1.9, q.uniform(-.3, .3) * w); s = cam(g); s[3] > .3 and not unseen(cam, g) and c.drawCircle(float(s[0]), float(s[1]), float(max(1, S * .012 * (1.2 - u))), paint('#ffd86a', a * (1 - u)))
def banner_(b, p, h, t, col, pole, k=1.):
    p = np.asarray(p, float); b.tube([p, p + V(0, h * 1.03, 0)], .045 * k, pole, 7); U = np.linspace(0, 1, 9); R = np.array([[p + V(u * 1.9 * k, h - v * .9 * k * (1 - .25 * u) + .10 * math.sin(t * 5 - u * 5) * u * k, .16 * math.sin(t * 4.4 - u * 6 + v) * u * k) for v in (0, .33, .66, 1)] for u in U]); b.grid(R, col, closed=False)
def banner(c, cam, p, h, t, col='#c8321e', mood='day'):
    if skip(): return
    b = Body(); banner_(b, p, h, t, b.mat(shade(mood, col), shade=.2), b.mat(shade(mood, '#5a3018'))); put(c, cam, b, 1.2, t=t)
def folk(i=0, mood='gold', arms=0.):
    """Someone in the background: a whole small person, simply made, so the eye stays on the actors."""
    def make():
        b = Body(); q = np.random.default_rng(i + 3); wr = shade(mood, ['#c84a2e', '#2f7a8a', '#d89a2e', '#6a3a7a', '#3a8a5a', '#b03050'][q.integers(6)]); sk = shade(mood, ['#a8703f', '#c08b5f', '#8a5a3a'][q.integers(3)]); hat = ['#17100e', wr, '#e8b84a'][q.integers(3)]; w, s, h, a, e, g = b.mat(wr, shade=.3), b.mat(sk, shade=.26), b.mat(shade(mood, hat), shade=.3), b.mat(lite(wr, .35), shade=.2), b.mat('#1a0f0c', flat=True), b.mat(GOLDC, shade=.3)
        b.loft([(V(0, y, 0), X_, Z_, rx, rz) for y, rx, rz in ((.02, .19, .15), (.35, .185, .15), (.75, .17, .13), (.98, .145, .11), (1.02, .13, .10))], w, 20, lambda v, h_: .05 * np.sin(h_ * 9) * (1 - v)); b.loft([(V(0, y, 0), X_, Z_, rx, rz) for y, rx, rz in ((.94, .135, .10), (1.10, .14, .105), (1.30, .19, .11), (1.39, .17, .09), (1.44, .06, .055), (1.52, .05, .05))], s, 18); b.ring(V(0, .99, 0), X_, Z_, .145, .115, .014, g, 20)
        b.tube(crv([V(-.17, 1.38, .03), V(-.05, 1.25, .115), V(.10, 1.08, .10), V(.15, .98, .02)], 4), .032, a, 8); b.ball(V(0, 1.60, 0), np.eye(3), V(.093, .118, .102), s, 16, 11); b.ball(V(0, 1.665, -.012), np.eye(3), V(.108, .098, .112), h, 16, 9); hat == '#17100e' and b.ball(V(0, 1.77, -.02), np.eye(3), .038, h, 9, 7); [b.ball(V(k * .037, 1.605, .092), np.eye(3), V(.012, .016, .01), e, 7, 5) for k in (-1, 1)]; b.ball(V(0, 1.585, .104), np.eye(3), V(.013, .022, .016), s, 7, 5); i % 2 and b.tube([V(-.035, 1.548, .090), V(0, 1.558, .100), V(.035, 1.548, .090)], [.004, .011, .004], e, 6)
        for k in (-1, 1): S_ = V(k * .185, 1.345, 0); hands = lerp(V(k * .035, 1.08, .17), V(k * .30, 1.88, .05), arms); el = lerp(V(k * .25, 1.09, .03), V(k * .34, 1.56, .05), arms); b.capsule(crv([S_, el, hands], 4), np.linspace(.048, .030, 9), s, 9); b.ball(hands, np.eye(3), .040, s, 8, 6); [b.ball(V(k * .08, .02, .10), np.eye(3), V(.045, .025, .09), s, 9, 5)]
        return b
    return once(('folk', i, mood, round(arms, 1)), make)
def courtier(c, cam, p, t, i=0, mood='gold'):
    if skip(): return
    p = np.asarray(p, float); put(c, cam, bunch([(folk(i % 24, mood), p, math.atan2(-p[0], -p[2] + 2), 1 + .06 * math.sin(i * 7))]), 1., t=t)
def crowd(c, cam, t, n=12, z=-6, wide=7., mood='day', cheer=0., seed=0):
    if skip(): return
    q = np.random.default_rng(seed); L = []
    for i in range(n): zz, x = z - (i % 3) * .9, (i + .5) / n * 2 * wide - wide + q.uniform(-.2, .2); L.append((folk((i + seed) % 24, mood, cl(cheer) * (.85 + .15 * math.sin(t * 9 + i))), V(x, .08 * abs(math.sin(t * 7 + i)) * cheer, zz), math.atan2(-x, -zz), 1 + .05 * math.sin(i * 5 + seed)))
    put(c, cam, bunch(L), 1., t=t)
# ------------------------------------------------ the great hall
def pillar_(b, p, h, r, col, gold):
    p = np.asarray(p, float); m = b.mat(col, shade=.34, gloss=.3); g = gold; b.lathe(p, [(r * 1.0, .0), (r * .98, h * .3), (r * .92, h * .6), (r * .86, h)], m, 24, bump=lambda v, a: .025 * np.cos(a * 12)); [b.lathe(p + V(0, h * y, 0), [(r * w * .9, -d * h), (r * w, -d * h * .7), (r * w, d * h * .7), (r * w * .9, d * h)], g, 26) for y, w, d in ((.02, 1.42, .022), (.062, 1.2, .016), (.347, 1.06, .012), (.687, 1.02, .012), (.915, 1.14, .016), (.972, 1.45, .028))]
def arches_(b, A, B, h, wall, gold, bay=3.7, th=.6):
    """A wall from A to B with open arches, thick, with a gold edge round every arch."""
    A, B = np.asarray(A, float), np.asarray(B, float); L = np.linalg.norm(B - A); d = (B - A) / L; n = round(L / bay); w = L / n; nn = np.cross(d, Y_); nn = nn * (1 if nn @ -(A + B) >= 0 else -1); u = np.linspace(-1, 1, 21); r = 1.35; y0 = .8; ya = lambda x: 3.3 + 2.0 * (1 - abs(x) ** 2.4) ** .62 + .35 * (1 - abs(x)) ** 1.6
    for i in range(n):
        o = A + d * (i + .5) * w; P = lambda x, y, z=0.: o + d * x + V(0, y, 0) + nn * z; xs = u * r; arc = [P(x, ya(k)) for x, k in zip(xs, u)]; top = [P(x, h) for x in xs]; b.grid(np.array([arc, top]), wall, closed=False)
        for s in (-1, 1): b.grid(np.array([[P(s * r, 0), P(s * r, h)], [P(s * w / 2, 0), P(s * w / 2, h)]]), wall, closed=False)
        b.grid(np.array([[P(-r, 0), P(-r, y0)], [P(r, 0), P(r, y0)]]), wall, closed=False); rim = [P(-r, y0)] + arc + [P(r, y0)]; b.grid(np.array([rim, [q - nn * th for q in rim]]), wall, closed=False); b.grid(np.array([[P(-r, y0), P(r, y0)], [P(-r, y0, -th), P(r, y0, -th)]]), gold, closed=False); b.tube(np.array(rim) + nn * .03, .075, gold, 8)
    for y, k in ((6.4, .08), (7.0, .08), (.12, .12)): b.box((A + B) / 2 + V(0, y, 0) + nn * .04, (L / 2, k, .07), gold, np.stack([d, Y_, nn], 1))
    [b.ball(A + d * (i + .5) * L / round(L / 1.3) + V(0, 6.7, 0) + nn * .02, np.eye(3), .15, gold, 9, 6) for i in range(round(L / 1.3))]
def throne3(b, p, k=1.5, mood='gold'):
    p = np.asarray(p, float); at = lambda x, y, z=0.: p + V(x, y, z) * k; G_ = shade(mood, '#e8b84a'); g, s1, s2, r, j = b.mat(G_, shade=.36, gloss=.5), b.mat(mix(G_, '#7a2a1a', .5), shade=.3), b.mat(mix(G_, '#7a2a1a', .35), shade=.3), b.mat(shade(mood, '#b02a34'), shade=.3), b.mat('#c8283c', gloss=1.)
    b.box(at(0, .07, .25), V(1.5, .07, .95) * k, s1); b.box(at(0, .21, .15), V(1.2, .07, .75) * k, s2); O = crv([(-.62, .28), (-.70, 1.5), (-.45, 1.95), (0, 2.35), (.45, 1.95), (.70, 1.5), (.62, .28)], 5); b.slab([at(x, y, -.33) for x, y in O], g); b.slab([at(x, y, -.47) for x, y in O], g); b.grid(np.array([[at(x, y, -.33) for x, y in O], [at(x, y, -.47) for x, y in O]]), g, closed=False); b.tube([at(x, y, -.33) for x, y in O], .035 * k, g, 8); I = crv([(-.46, .4), (-.52, 1.45), (-.30, 1.78), (0, 2.0), (.30, 1.78), (.52, 1.45), (.46, .4)], 5); b.slab([at(x, y, -.315) for x, y in I], r)
    b.box(at(0, .44, .0), V(.60, .16, .34) * k, g); b.box(at(0, .63, .02), V(.54, .045, .33) * k, r); [(b.box(at(s * .62, .72, .0), V(.06, .10, .34) * k, g), b.ball(at(s * .62, .84, .34), np.eye(3), .085 * k, g, 12, 9), b.box(at(s * .62, .48, .30), V(.05, .20, .05) * k, g)) for s in (-1, 1)]; b.ball(at(0, 2.18, -.31), np.eye(3), .075 * k, j, 12, 9); [b.ball(at(s * .45, 1.98, -.38), np.eye(3), .06 * k, g, 9, 7) for s in (-1, 1)]
def thron(c, cam, p, k=1.5, mood='gold'): _one(('throne', _t(p), k, mood), lambda b: throne3(b, p, k, mood), c, cam, 0)
def palace(c, cam, t, mood='gold', wall='#a83a3e', col='#d8893a', floor='#7a2a3a', throne=True, court=0, seed=0):
    P = [(s * 3.9, z) for z in (-13.5, -10.5, -7.6, -4.9) for s in (-1, 1)] + [(s * x, z) for z in (-13.5, -9.6, -5.7, -1.8, 2.1, 6., 9.9) for x in (8.9, 13.9) for s in (-1, 1)]; keep = _spots(('palace', seed), cam, P, 1.7); cams = seen_from(('palace', seed), cam)
    if skip(): return
    wl, cl_, fl = shade(mood, wall), shade(mood, col), shade(mood, floor)
    def make():
        b = Body(); g = b.mat(shade(mood, '#e8b84a'), shade=.36, gloss=.4); w = b.mat(wl, shade=.30, cast=False); x1, z0, z1, h = 18.5, -15., 14.8, 11.
        for A, B in ((V(-x1, 0, z0), V(x1, 0, z0)), (V(-x1, 0, z0), V(-x1, 0, z1)), (V(x1, 0, z0), V(x1, 0, z1)), (V(-x1, 0, z1), V(x1, 0, z1))):
            n = np.cross(B - A, Y_); inn = -np.sign(n @ (A + B)); 
            if all((p - A) @ n * inn > .3 for p, _ in cams): arches_(b, A, B, h, w, g)  # a wall that a camera of this film stands behind is not built
        m = b.mat(fl, flat=True, cast=False, fog=.5); m2 = b.mat(mix(fl, '#ffd890', .13), flat=True, cast=False, fog=.5); s = 1.25
        for i in range(-15, 15):
            for j in range(-12, 12): x, z = i * s, j * s; b.raw([V(x, 0, z), V(x + s, 0, z), V(x + s, 0, z + s), V(x, 0, z + s)], np.tile(Y_, (4, 1)), [[0, 1, 2], [0, 2, 3]], (m, m2)[(i + j) % 2])
        r, e = b.mat(shade(mood, '#c02a34'), flat=True, cast=False, fog=.5), b.mat(shade(mood, '#e8b84a'), flat=True, cast=False, fog=.5); q = lambda x0, x1_, mt, y: b.raw([V(x0, y, -14), V(x1_, y, -14), V(x1_, y, 3.4), V(x0, y, 3.4)], np.tile(Y_, (4, 1)), [[0, 1, 2], [0, 2, 3]], mt); q(-1.25, 1.25, r, .006); q(-1.18, -1.06, e, .010); q(1.06, 1.18, e, .010)
        ce = b.mat(mix(wl, '#1a0a24', .45), flat=True, cast=False, fog=.6); b.raw([V(-x1, h, z0), V(x1, h, z0), V(x1, h, z1), V(-x1, h, z1)], np.tile(-Y_, (4, 1)), [[0, 1, 2], [0, 2, 3]], ce); [b.box(V(0, h - .2, z), (x1, .2, .22), b.mat(mix(cl_, '#3a1a24', .35), cast=False)) for z in np.arange(-13.5, 14, 3.9)]
        [pillar_(b, V(P[i][0], 0, P[i][1]), 10.9, .39, mix(cl_, wl, cl((-P[i][1] - 5) / 14) * .35), g) for i in keep]; throne and throne3(b, (0, 0, -12), 1.5, mood)
        for z, s_ in LAMPS: p = V(s_ * 2.5, 4.6, z); b.tube([p + V(0, .1, 0), V(p[0], h, z)], .012, g, 5); b.lathe(p, [(.01, -.16), (.11, -.11), (.17, .0), (.19, .06), (.15, .07)], g, 18)
        return b
    LAMPS = [(z, s) for z in (-13.5, -10.5, -7.6, -4.9) for s in (-1, 1)]; place(c, cam, t, mood, [hills3(mood, seed, h=(6, 4)), once(('palace', mood, wall, col, floor, throne, seed, tuple(keep), len(cams)), make)], clouds=3, seed=seed, fog=(mix(MOODS[mood][0][2], wl, .4), 9., 70., .45), sun=V(-.35, .9, .30), shade=.24)
    b = Body(); [flame_(b, cam, V(s * 2.5, 4.66, z), .085, t + z) for z, s in LAMPS]; put(c, cam, b, t=t, throw=False); [glow(c, cam((s * 2.5, 4.7, z)), float(cam((s * 2.5, 4.7, z))[2]) * 1.2, '#ffc45a', .26) for z, s in LAMPS if cam((s * 2.5, 4.7, z))[3] > .5 and not unseen(cam, V(s * 2.5, 4.72, z), .3)]
    if court: put(c, cam, bunch([(folk(i % 24, mood), V((-1) ** i * (2.75 + .16 * (i % 3)), 0, -10.5 + (i // 2) * 1.05), -(-1) ** i * math.pi / 2, 1 + .05 * math.sin(i * 7)) for i in range(court)]), 1., t=t)
# ------------------------------------------------ the field of war
def battlefield(c, cam, t, mood='dusk', armies=True, seed=0, dustk=1., banners=8):
    q = np.random.default_rng(seed + 9); S = []
    for r, R_ in enumerate((34, 29.5, 25)): N = int(TAU * R_ / 1.35); S += [(polar((i + q.uniform(-.3, .3)) / N * TAU, R_ + q.uniform(-.5, .5)), i, r) for i in range(N)]
    keep = _spots(('battle', seed), cam, [(p[0], p[2]) for p, _, _ in S], 1.2)
    if skip(): return
    def soldier(k):
        def make():
            b = Body(); cl_ = shade(mood, ('#9a2f2a', '#2f5a8a', '#c88a2e')[k % 3]); w, s, a, d = b.mat(cl_, shade=.3), b.mat(shade(mood, '#a06a40'), shade=.3), b.mat(shade(mood, '#b8a070'), shade=.4, gloss=.6), b.mat(shade(mood, '#5a3420'), shade=.3)
            [b.capsule([V(x, .05, 0), V(x * .9, .55, 0)], [.06, .085], s, 6) for x in (-.10, .10)]; b.loft([(V(0, y, 0), X_, Z_, rx, rx * .75) for y, rx in ((.42, .21), (.8, .17), (.95, .16))], w, 10); b.loft([(V(0, y, 0), X_, Z_, rx, rx * .62) for y, rx in ((.92, .165), (1.2, .20), (1.38, .21), (1.45, .06))], a, 10); b.ball(V(0, 1.58, 0), np.eye(3), V(.10, .125, .11), s, 9, 7); b.ball(V(0, 1.64, 0), np.eye(3), V(.125, .115, .13), a, 9, 6); b.tube([V(0, 1.72, 0), V(0, 1.90, 0)], [.05, .005], a, 6); b.capsule(crv([V(-.21, 1.36, 0), V(-.31, 1.12, .06), V(-.26, 1.0, .22)], 2), .045, s, 6); b.capsule(crv([V(.21, 1.36, 0), V(.33, 1.15, .06), V(.36, 1.25, .24)], 2), .045, s, 6); b.tube([V(.36, .02, .25), V(.36, 2.65, .25)], .022, d, 5); b.tube([V(.36, 2.6, .25), V(.36, 2.78, .25), V(.36, 3.0, .25)], [.02, .055, .003], a, 5); b.lathe(V(-.26, 1.0, .26), [(.30, 0), (.27, .05), (.10, .10), (.01, .12)], (w, a)[k % 2], 14, np.stack([X_, Z_, -Y_], 1)); return b
        return once(('soldier', k, mood), make)
    army = once(('army', mood, seed, tuple(keep)), lambda: bunch([(soldier(S[i][1] % 6), S[i][0], math.atan2(-S[i][0][0], -S[i][0][2]) + .12 * math.sin(i * 3), 1 + .08 * math.sin(i * 5)) for i in keep])) if armies else None
    place(c, cam, t, mood, [ground3([shade(mood, k) for k in ('#a86a44', '#b8784a', '#c48a54', '#d09a60', '#dcaa6c')], seed), hills3(mood, seed, h=(5, 3))] + ([army] if armies and keep else []), clouds=7, seed=seed, fog=(mix(MOODS[mood][0][2], MOODS[mood][0][3], .5), 12., 62., .66))
    if armies and banners:
        b = Body(); ms = [b.mat(shade(mood, k), shade=.2) for k in ('#c8321e', '#e8a82e', '#2f6fb0', '#e8e0c8')]; po = b.mat(shade(mood, '#5a3018'))
        for r, R_ in enumerate((34, 29.5, 25)):
            M_ = max(6, round(TAU * R_ / 6.4))
            for i in range(M_): g = polar((i + r * .3) / M_ * TAU, R_ - .3); cam(g + V(0, 3, 0))[3] > 3 and not blocks(known(('battle', seed), [(cam.p, cam.f)]), g[0], g[2], 1.2) and banner_(b, g, 5.6, t + i, ms[(i + r) % 4], po)
        b.n and put(c, cam, b, t=t, throw=False)
    for i in range(int(12 * dustk)): u = (t * .06 + q.uniform()) % 1; p = cam(polar(q.uniform(0, TAU) + u * .3, q.uniform(8, 24), .6 + 1.8 * q.uniform())); p[3] > 4 and c.drawCircle(float(p[0]), float(p[1]), float(p[2] * q.uniform(1.4, 3.)), paint(MOODS[mood][0][2], .13 * math.sin(math.pi * u), blur=float(p[2]) * .5))
# ------------------------------------------------ water
SEA = {'day': ('#3fc0c8', '#0f6a94'), 'dawn': ('#d890a0', '#5a4a90'), 'gold': ('#f0a858', '#a85a4a'), 'dusk': ('#b8506a', '#34205a'), 'night': ('#3a5aa4', '#0c1a48'), 'storm': ('#4a6a78', '#14283a'), 'fire': ('#d84a22', '#3a0e24')}
def swell(X, Z, t, w=1.): return w * (.16 * np.sin(X * .55 + Z * .35 + t * 1.3) + .10 * np.sin(X * .9 - Z * .8 + t * 1.7 + 1) + .05 * np.sin(X * 2.1 + Z * 1.3 - t * 2.1))
def water_(c, cam, t, a, b_, sun, waves=1., y=0., foam=None, far=1400., glint=.5, inside=None, calm=None):
    """A sheet of water with real waves. foam(X, Z): 0..1, where it breaks white. inside(X, Z): keep only this part. calm(X, Z): 0..1, how much of the swell is left there."""
    if skip(): return
    o = V(cam.p[0], 0, cam.p[2]); h0 = math.atan2(cam.f[0], cam.f[2]); down = abs(cam.f[1]) > .55; A = np.linspace(-math.pi, math.pi, 181) if down else np.linspace(h0 - 1.35, h0 + 1.35, 150); R = np.concatenate([np.geomspace(.6, 90, 74), [160, 400, far]]); X = o[0] + np.outer(R, np.sin(A)); Z = o[2] + np.outer(R, np.cos(A)); k = np.clip(1.2 - R / 70, .0, 1)[:, None]; k = k if calm is None else k * calm(X, Z); Y = y + swell(X, Z, t, waves) * k; e = .05; nx = -(swell(X + e, Z, t, waves) - swell(X - e, Z, t, waves)) / (2 * e) * k; nz = -(swell(X, Z + e, t, waves) - swell(X, Z - e, t, waves)) / (2 * e) * k; N = nrm(np.stack([nx, np.ones_like(nx), nz], -1)); b = Body(); m = b.mat(b_, flat=True, cast=False, line=0.); P = np.stack([X, Y, Z], -1)
    if inside is not None: Y2 = np.where(inside(X, Z), Y, y - 40); P[..., 1] = Y2
    b.grid(P, m, closed=False, N=N, uv=lambda V_: V_[:, [0, 2]].astype(np.float32)); ca, cb, cs = RGB(a), RGB(b_), RGB(sun); cx, cz = cam.p[0], cam.p[2]; sd = math.atan2(6, -120)
    def over(im, I, UB, K1):
        q = I > 0; x, z = UB[q, 0], UB[q, 1]; d = np.hypot(x - cx, z - cz); s = swell(x, z, t, 1.); k = np.clip(1 - np.log(np.maximum(d, 3) / 3) / 4.2, 0, 1); lv = np.floor((k + s * .9 * np.clip(1.3 - d / 60, .1, 1)) * 6) / 6; lv = np.clip(lv, 0, 1)[:, None]; col = ca * (1 - lv) + cb * lv; col = col * (1 - .0) + 0
        r = np.sin(x * 1.9 + np.sin(z * 1.1 + t * .7) * 1.5 + t * .5) + np.sin(z * 2.6 + np.sin(x * 1.3 - t * .6) * 1.5 - t * .4); f = np.clip((np.abs(r) < .034 + d * .0012).astype(np.float32) * np.clip(1.15 - d / 34, 0, 1), 0, 1) * .55 * min(1, .4 + waves); cr = np.clip((s - .21) * 18, 0, 1) * np.clip(1.2 - d / 60, 0, 1) * .8 * min(1, waves); f = np.maximum(f, cr)
        g = np.abs(np.arctan2(x - cx, z - cz) - sd); g = np.minimum(g, TAU - g); gl = ((np.sin(z * 3.1 + x * .6 + t * 2) + np.sin(x * 4.3 - t * 1.4)) > .5 + g * 9) * glint * np.clip(1.4 - g * 7, 0, 1)
        if foam is not None: f = np.maximum(f, foam(x, z))
        col = col * (1 - f[:, None]) + 255 * f[:, None]; col = col * (1 - gl[:, None]) + cs * gl[:, None]; im[q] = col
    put(c, cam, b, t=t, throw=False, over=over)
def sea(c, cam, t, mood='day', waves=1., y=0., x=0, front=None):
    """Things that come out of the water simply stand in it: draw sea(), then the thing. front is not needed any more."""
    if front is None: water_(c, cam, t, *SEA[mood], MOODS[mood][1], waves, y)
def land_(cols, edge, mood, seed=0, slope=(.0, 2.4, .9)):
    """Dry land from z=edge towards us, going down under the water beyond it."""
    def make():
        b = Body(); xs = np.concatenate([np.linspace(-400, -60, 6), np.linspace(-56, 56, 90), np.linspace(60, 400, 6)]); line = lambda o: np.array([[x, 0, edge + o + .35 * math.sin(x * .8 + 1) + .25 * math.sin(x * .31 + seed)] for x in xs]); K = [(slope[1] * -2.4, -slope[2] * 1.6), (-slope[1], -slope[2] * .6), (0., -.10), (.5, 0.)]
        rows = [line(o) + V(0, h, 0) for o, h in K]; m = b.mat(cols[0], flat=True, cast=False, fog=.5); w = b.mat(mix(cols[0], '#7a4a2a', .30), flat=True, cast=False, fog=.5); b.grid(np.array(rows[:3]), w, closed=False); b.grid(np.array(rows[2:]), w, closed=False); prev = rows[-1]
        for i, (cc, d) in enumerate(zip(cols, list(np.cumsum([2.2, 3.0, 4.2, 6.])[:len(cols) - 1]) + [500])): r = line(.5 + d); r = r if d < 400 else r * V(1, 1, 0) + V(0, 0, d); b.grid(np.array([prev, r]), b.mat(cc, flat=True, cast=False, fog=.5), closed=False, N=np.tile(Y_, (2, len(xs), 1))); prev = r
        return b
    return once(('land', tuple(cols), edge, seed), make)
def shore(c, cam, t, mood='day', waves=1.):
    if skip(): return
    col = shade(mood, '#f4d08a'); place(c, cam, t, mood, [land_([col, lite(col, .10), mix(col, '#e8b870', .35)], -3, mood)]); w = .5 * math.sin(t * .9); E = lambda x: -3 + .35 * np.sin(x * .8 + 1) + .25 * np.sin(x * .31)
    water_(c, cam, t, *SEA[mood], MOODS[mood][1], waves, -.16 + .05 * math.sin(t * .9), foam=lambda x, z: (np.clip((z - E(x) + .75 + .25 * np.sin(x * 3 + t * 2)) * 4, 0, 1) + (np.abs(z - E(x) + 2.6 + w * 1.6 + .3 * np.sin(x * 1.7 + t)) < .16) * .7).clip(0, 1) * .92, calm=lambda x, z: np.clip((E(x) - z - .5) / 9, .04, 1))
# ------------------------------------------------ cities, snow, a cave, a camp by the river
def city3(b, mood='night', z=-46, base=0., gold=True, lights=True, seed=0, k=1.):
    q = np.random.default_rng(seed + 21); P1 = [('#e8a82e', '#ffd86a'), ('#d8882a', '#ffc24a'), ('#f0bc4a', '#ffe9a0')] if gold else [('#f0dcb4', '#fff4d8'), ('#e8a88a', '#ffd4b8'), ('#e0c49a', '#fff0d0')]; hm = b.mat(shade(mood, '#7a5a4a'), shade=.3, cast=False); win, dkw, pole, flag = b.mat('#fff0a8', flat=True, cast=False, fog=.1), b.mat('#5a3040', flat=True, cast=False), b.mat('#e8b84a', cast=False), b.mat('#d8321e', shade=.2, cast=False)
    b.loft([(V(0, base + y * k, z - 11), X_, Z_, rx * k, rz * k) for y, rx, rz in ((-3, 62, 22), (0, 52, 18), (4, 38, 13), (8, 22, 8), (10, 6, 3))], hm, 50, lambda v, h: .05 * np.sin(h * 7 + seed) + .03 * np.sin(h * 17))
    for r in range(4):
        n = 11 - r * 2
        for i_ in range(n):
            zz, x, i = z - r * 3.2, (i_ - (n - 1) / 2) * 5.2 * k + q.uniform(-.8, .8), i_ + r * 20; h = (5 + r * 4.6 + q.uniform(0, 3.5) + (4 if i_ == n // 2 and r == 3 else 0)) * k; a, c_ = P1[i % 3]; k_ = MOODS[mood][4] * (.35 if gold else .8); a, c_ = mix(a, '#3a1a5a', k_), mix(c_, '#4a2a6a', k_ * .7); w = (1.7 + .5 * (i % 3)) * k; p = V(x, base - 1, zz); H_ = h + 1; m, g = b.mat(a, shade=.38, cast=False), b.mat(c_, shade=.3, cast=False, gloss=.4); cc = b.mat(mix(a, '#c8321e', .5) if i % 4 == 1 else c_, shade=.36, cast=False, gloss=.5)
            if i % 3 == 2: b.box(p + V(0, H_ / 2, 0), (w, H_ / 2, w * .9), m); [b.box(p + V(0, v * H_, 0), (w * 1.1, .16 * k, w * 1.0), g) for v in (.36, .68, .99)]
            else: b.lathe(p, [(w, 0), (w * .97, H_)], m, 20); [b.lathe(p + V(0, v * H_, 0), [(w * .9, -.2 * k), (w * 1.12, -.12 * k), (w * 1.12, .12 * k), (w * .9, .2 * k)], g, 20) for v in (.36, .68, .99)]
            r_ = w * .96; sp = r_ * (2.5 if i % 3 else 3.3); T_ = p + V(0, H_, 0); b.lathe(T_, [(r_ * u, sp * v) for u, v in ((.9, 0), (1.04, .10), (.96, .32), (.76, .58), (.49, .80), (.26, .94), (.12, 1.05))], cc, 22, bump=lambda v, h: .035 * np.cos(h * 10)); b.lathe(T_ + V(0, sp, 0), [(r_ * .3, 0), (r_ * .34, r_ * .08), (r_ * .1, r_ * .2), (r_ * .18, r_ * .32), (r_ * .04, r_ * .5), (r_ * .02, r_ * 1.1)], pole, 10)
            if i % 3 == 0: t0 = T_ + V(0, sp + r_ * 1.1, 0); b.slab([t0, t0 + V(r_ * .9, -r_ * .22, .1), t0 + V(0, -r_ * .44, 0)], flag)
            for j in range(3):
                for o in ((-.5, 0, .5)): on = lights and q.uniform() < .8; y = (j + .5) * H_ / 3; zf = math.sqrt(max(0, 1 - o * o)) * w * 1.0 if i % 3 != 2 else w * .92; b.ball(p + V(o * w, y, zf + .02), np.eye(3), V(.13, .24, .05) * w, win if on else dkw, 10, 7)
def _city(mood, z, base, gold, lights, seed, k):
    def make(): b = Body(); city3(b, mood, z, base, gold, lights, seed, k); return b
    return once(('city', mood, z, base, gold, lights, seed, k), make)
def city(c, cam, t, mood='night', z=-46, base=0., gold=True, lights=True, seed=0, k=1.):
    if skip(): return
    L = layer(c, cam); L.fog = L.fog or fogof(mood, 40, 220, .35); put(c, cam, _city(mood, z, base, gold, lights, seed, k), t=t, throw=False)
    if lights: glow(c, cam((0, base + 8 * k, z - 4)), float(cam((0, 0, z))[2]) * 26 * k, '#ffb84a', .24)
def lanka(c, cam, t, mood='night', burning=0., seed=0):
    if skip(): return
    m = 'fire' if burning > .6 else mood; P_(worlds.sky)(c, cam, t, m); L = layer(c, cam, True); L.fog, L.sun = fogof(m, 40, 260, .22), sunof(m); city(c, cam, t, mood, seed=seed)
    if burning: q = np.random.default_rng(seed + 3); [fire(c, cam, (q.uniform(-22, 22), q.uniform(3, 15), -42 + i * .2), 6 * burning * q.uniform(.6, 1.2), t + i, 5, 3.4, i, min(1, burning * 1.3)) for i in range(11)]
    sea(c, cam, t, m, .8)
def peaks(c, cam, mood='day', seed=0, z=-95, h=34, n=6, snow=True):
    if skip(): return
    L = layer(c, cam); L.fog = L.fog or fogof(mood, 40, 220, .55); put(c, cam, peaks3(mood, seed, z, h, n, snow), throw=False)
def hills(c, cam, mood='day', seed=0, far=-85, near=-60, h=(9, 6)):
    if skip(): return
    L = layer(c, cam); L.fog = L.fog or fogof(mood); put(c, cam, hills3(mood, seed, far, near, h), throw=False)
def ground(c, cam, cols, seed=0, x=0):
    if skip(): return
    L = layer(c, cam); L.solid, L.floor = True, 0.; put(c, cam, ground3(list(cols), seed), throw=False)
def tufts(c, cam, t, n=60, col='#3f7d3c', flower='#fff6dc', seed=0, wide=5.): skip() or put(c, cam, tufts3(n, col, flower, seed), t=t, throw=False)
def himalaya(c, cam, t, mood='day', seed=0, snowfall=True):
    if skip(): return
    def rocks():
        b = Body(); q = np.random.default_rng(seed + 8); m, s = b.mat(shade(mood, '#7a86b0'), shade=.34), b.mat('#fbfdff', dk='#b8cce8')
        for i in range(22): p = polar(q.uniform(0, TAU), 9 + 22 * q.uniform()); r = q.uniform(.4, 1.5); blocks(known(('himalaya', seed)), p[0], p[2], 1.6) or (b.puff(p, r, m, i, 16, 10, 7, .7, dark=1), b.puff(p + V(0, r * .34, 0), r * .82, s, i, 16, 10, 7, .55))
        return b
    place(c, cam, t, mood, [ground3([shade(mood, k) for k in ('#a8c4e0', '#bcd4ea', '#d0e2f2', '#e2eef8', '#f2f8fc')], seed), peaks3(mood, seed, -110, 48), peaks3(mood, seed + 4, -70, 24, 7), once(('snowrocks', mood, seed), rocks)], clouds=4, seed=seed, fog=fogof(mood, 40, 230, .5), shade=.16, col='#1a3a6a')
    if snowfall: places.motes(c, cam, t, 70, (4, 4, 4), (0, 1.5, -1), '#ffffff', seed, .010, .8, -.5)
def cave(c, cam, t, col='#4a3a5a', lit='#ffb45a', seed=0):
    if skip(): return
    def make():
        b = Body(); q = np.random.default_rng(seed); m = b.mat(mix(col, lit, .10), dk=mix(col, '#0a0614', .42), hi=mix(col, lit, .40), cast=False); fl = b.mat(mix(col, lit, .20), flat=True, cast=False); A = np.linspace(-.56 * math.pi, 1.56 * math.pi, 44); Zs = np.linspace(-27, 15, 46); R = []; ph = q.uniform(0, 6, 4)
        for z in Zs: r = np.interp(z, [-27, -14, -5, 0, 4, 15], [2.6, 3.0, 4.6, 6.4, 7.6, 8.4]); n = 1 + .10 * np.sin(A * 3 + z * .55 + ph[0]) + .07 * np.sin(A * 7 + z * 1.3 + ph[1]) + .05 * np.sin(A * 13 - z * 2.1 + ph[2]); y = 1.6 + np.sin(A) * r * n * .82; R.append(np.stack([np.cos(A) * r * n * 1.35, np.maximum(y, -.2), np.full(44, z)], 1))
        b.grid(np.array(R), m, closed=False); b.raw([V(-14, 0, -27), V(14, 0, -27), V(14, 0, 16), V(-14, 0, 16)], np.tile(Y_, (4, 1)), [[0, 1, 2], [0, 2, 3]], fl); s = b.mat(mix(col, lit, .06), dk=mix(col, '#0a0614', .4), hi=mix(col, lit, .3), cast=False)
        for i in range(34):
            z = q.uniform(-20, 3); r = np.interp(z, [-27, -14, -5, 0, 4], [2.6, 3.0, 4.6, 6.4, 7.6]); a = q.uniform(.25, .75) * math.pi; L = q.uniform(.4, 1.3) * (r / 5); p = V(math.cos(a) * r * 1.32, 1.6 + math.sin(a) * r * .84, z); b.tube([p + V(0, .4, 0), p, p + V(0, -L * .5, 0), p + V(0, -L, 0)], np.array([.26, .20, .09, .005]) * r / 5, s, 9)
            if i % 2: x = (1 if i % 4 == 1 else -1) * r * q.uniform(.95, 1.2); h = q.uniform(.3, 1.); b.tube([V(x, -.1, z), V(x, h * .5, z), V(x, h, z)], np.array([.28, .14, .01]) * r / 5, s, 9)
        return b
    m = cam((0, 1.8, -26)); c.drawPaint(paint(mix(lit, '#fff6d0', .5))); m[3] > 1 and glow(c, m, 900, '#fff6d0', .9); world(c, cam, [once(('cave', col, lit, seed), make)], (lit, 5., 30., .92), V(.12, .55, -.82), t=t, shade=.26); m[3] > 1 and glow(c, m, float(m[2]) * 7, '#fff6d0', .55)
def tent3(b, p, w, a, c_):
    p = np.asarray(p, float); n = 16; A = np.linspace(0, TAU, n * 3, endpoint=False).reshape(n, 3); ma, mb, d, po, fl = b.mat(a, shade=.26), b.mat(c_, shade=.26), b.mat('#4a1a30', flat=True), b.mat('#7a4a26'), b.mat('#e8322a', shade=.2); h = w * .95; ring = lambda r, y, u, k=0.: p + V(math.sin(u) * r * w, y * h, math.cos(u) * r * w)
    for i in range(n):
        u0, u1 = i / n * TAU, (i + 1) / n * TAU; m, o = (ma, mb) if i % 2 else (mb, ma); us = np.linspace(u0, u1, 4); b.grid(np.array([[ring(r, y, u) for u in us] for r, y in ((.46, 0), (.50, .56))]), m, closed=False); b.grid(np.array([[ring(r, y, u) for u in us] for r, y in ((.53, .55), (.36, .74), (.19, .92), (.07, 1.10), (.004, 1.30))]), o, closed=False); b.grid(np.array([[ring(.535, .56, u) for u in us], [ring(.545, .56 - .10 * math.sin(math.pi * (u - u0) / (u1 - u0)) - .02, u) for u in us]]), m, closed=False)
    f = lambda x, y: p + V(x * w, y * h, math.sqrt(max(0, (.462 + .04 * y / .56) ** 2 - x * x)) * w + .015); b.slab([f(-.11, 0), f(-.06, .25), f(0, .47), f(.06, .25), f(.11, 0)], d); b.tube([p + V(0, h * 1.2, 0), p + V(0, h * 1.66, 0)], .012 * w, po, 6); b.slab([p + V(0, h * 1.65, 0), p + V(w * .26, h * 1.58, .1), p + V(0, h * 1.48, 0)], fl, sway=[0, .10, 0]); a_ = np.arange(12); b.shadow([p + V(math.sin(u) * .5 * w, .5 * h, math.cos(u) * .5 * w) for u in a_ / 12 * TAU] + [p + V(0, 1.3 * h, 0), p], np.concatenate([np.stack([a_, (a_ + 1) % 12, np.full(12, 12)], 1), np.stack([a_, (a_ + 1) % 12, np.full(12, 13)], 1)]))
def tent(c, cam, p, w, a, b, t): _one(('tent', _t(p), w, a, b), lambda B: tent3(B, p, w, a, b), c, cam, t)
def bank(c, cam, t, sun=(3., 7., -90)):
    T_ = [(-14.5, -6.4, 2.8, '#2f8f86', '#ffe9a8'), (-9.4, -5.8, 2.4, '#8a4aa0', '#fff0c0'), (10.2, -5.9, 2.7, '#e8432e', '#fff0c0'), (15.4, -6.4, 2.5, '#e8a82e', '#fff6d8'), (-4.4, -5.6, 2.6, '#e8432e', '#fff0c0'), (4.8, -5.9, 3., '#2f6fb0', '#ffe9a8'), (-11, 9, 2.8, '#2f6fb0', '#fff0c0'), (9, 11, 3., '#8a4aa0', '#ffe9a8')]; U_ = [(-12.2, -7.2, 5.4, None), (-17.5, -7.2, 6.2, '#ffb52a'), (12.6, -7.4, 5.8, None), (18., -7.4, 6, None), (-7., -6.9, 6, None), (7.6, -7.2, 5.6, '#ffb52a'), (-16, 6, 6.5, None), (15, 7, 6.2, '#ffb52a'), (3, 16, 7, None)]
    keep = _spots(('bank',), cam, [(q[0], q[1]) for q in T_ + U_], 2.2)
    if skip(): return
    def make():
        b = Body(); 
        for i in keep: q = (T_ + U_)[i]; tent3(b, (q[0], 0, q[1]), *q[2:]) if i < len(T_) else fruittree3(b, (q[0], 0, q[1]), q[2], i, fruit=q[3])
        return b
    def far():
        b = Body(); A = np.linspace(0, TAU, 200)
        for r, col, k, h in ((80, '#5fb8a4', 0, 6), (62, '#2f9490', 3, 4)): b.grid(np.array([[V(math.sin(a) * r, y, math.cos(a) * r) for a in A] for y in (-2,)] + [[V(math.sin(a) * r, h + 3.5 * math.sin(round(.13 * r) * a + k) + 1.6 * math.sin(round(.31 * r) * a + k), math.cos(a) * r) for a in A]]), b.mat(col, flat=True, cast=False, fog=.2), closed=False)
        return b
    P_(worlds.sky)(c, cam, t, 'gold', sun=sun, clouds=5); world(c, cam, [land_(['#f0bd5e', '#8cc05a', '#7ab04e', '#6aa64a'], -8.6, 'gold', 3), once(('far', 1), far), once(('bank', tuple(keep)), make), tufts3(60, '#3f7d3c', '#fff6dc', 5)], ('#ffcf7c', 14., 110., .5), sunof('gold'), t=t)
    water_(c, cam, t, '#5fd0c8', '#1f96a8', '#ffe9a0', .30, -.14, foam=lambda x, z: np.clip((z + 8.6 + .5 - .35 * np.sin(x * .8 + 1) - .25 * np.sin(x * .31 + 3) + .12 * np.sin(x * 3 + t * 2)) * 3, 0, 1) * .8, far=60.)
# ------------------------------------------------ the serpents' kingdom
def cobra_(b, p, k, col, bel, eye='#ffe06a', a=0.):
    """A cobra's hood and head, k metres wide-ish, looking to where a points."""
    p = np.asarray(p, float); R = turn(a); at = lambda x, y, z: p + R @ (V(x, y, z) * k); X, Zz = R @ X_, R @ Z_; m, w, e, dk = b.mat(col, shade=.30, cast=False), b.mat(bel, shade=.2, cast=False), b.mat(eye, flat=True, cast=False, fog=.1), b.mat('#0c4a44', flat=True, cast=False)
    b.loft([(at(0, y, z), X, Zz, rx * k, rz * k) for y, z, rx, rz in ((-.3, -.10, .16, .14), (.0, -.08, .22, .14), (.25, -.08, .46, .12), (.55, -.05, .58, .11), (.82, .0, .48, .12), (1.0, .05, .26, .13), (1.08, .08, .10, .08))], m, 24); b.loft([(at(0, y, z + .055), X, Zz, rx * k, rz * k) for y, z, rx, rz in ((-.3, -.08, .10, .10), (.0, -.04, .14, .10), (.25, -.04, .33, .08), (.55, -.01, .42, .07), (.78, .03, .32, .07), (.88, .06, .10, .05))], w, 20); b.loft([(at(0, .80 + .02 * z_, .08 + z_), X, R @ Y_, rx * k, ry * k) for z_, rx, ry in ((-.06, .10, .08), (.03, .19, .14), (.16, .20, .13), (.30, .14, .10), (.39, .06, .05))], m, 18); [b.ball(at(s * .115, .885, .27), np.eye(3), .038 * k, e, 9, 7) for s in (-1, 1)]; return at
def coil3(b, p, w, h, col, bel, seed=0, fade=0.):
    """A tower that is a coiled serpent, lit windows between its rings, its head keeping watch on top."""
    p = np.asarray(p, float); n = 5 + seed % 2; hh = h * .74 / n; m, g, win = b.mat(col, shade=.32, cast=False), b.mat(bel, shade=.2, cast=False), b.mat('#ffeC9a'.lower(), flat=True, cast=False, fog=.1); a = math.atan2(-p[0], -p[2]); R = turn(a)
    P = []; rr = []
    for i in range(n * 16 + 1): u = i / 16; r = w / 2 * (1 - .60 * min(u, n) / n); an = u * TAU + seed; P.append(p + V(math.sin(an) * r * .52, hh * (.52 + u * .985), math.cos(an) * r * .52)); rr.append(max(hh * .62, r * .52))
    P, rr = np.array(P), np.array(rr); b.loft([(p + V(0, y * h * .74, 0), X_, Z_, w * .30 * (1 - .55 * y), w * .30 * (1 - .55 * y)) for y in (0, .5, 1.)], m, 18); T = nrm(np.gradient(P, axis=0)); H = np.linspace(0, TAU, 12, endpoint=False); O = nrm((P - p) * V(1, 0, 1)); b.grid(np.array([q + np.cos(H)[:, None] * o * r + np.sin(H)[:, None] * Y_ * hh * .60 for q, o, r in zip(P, O, rr * .92)]), m)
    for i in range(n):
        ww = w * (1 - .60 * i / n); k = max(1, 5 - i)
        for j in range(k): an = a + (j - (k - 1) / 2) * .42; d = V(math.sin(an), 0, math.cos(an)); b.ball(p + d * (ww / 2 * (1 - .06)) * 1.0 + V(0, hh * (i + .62), 0), np.stack([V(d[2], 0, -d[0]), Y_, d], 1), V(hh * .13, hh * .26, hh * .16), win, 10, 8)
    return cobra_(b, p + V(0, h * .74 + hh * .3, 0), w * .42, col, bel, a=a)
def gate3(b, y0):
    p = V(0, y0, -40); m, w, r, ln, d = b.mat('#18907e', shade=.32, cast=False), b.mat('#ffe2a0', shade=.18, cast=False), b.mat('#e8432e', shade=.25, cast=False), b.mat('#d8a050', shade=.2, cast=False), b.mat('#ffe58a', flat=True, cast=False, fog=.0); at = lambda x, y, z=0.: p + V(x, y, z)
    b.loft([(at(0, y, z), X_, Z_, rx, rz) for y, z, rx, rz in ((-1, 0, 3.8, 3.4), (4, 0, 3.6, 3.2), (8, -.4, 4.2, 2.6), (12.5, -.6, 8.6, 2.2), (17, -.5, 10.2, 2.1), (21, -.2, 10., 2.2), (25, .2, 7.8, 2.4), (28, .6, 4.2, 2.2), (29.4, .8, 1.2, 1.))], m, 40); b.loft([(at(0, y, z), X_, Z_, rx, rz) for y, z, rx, rz in ((6, 1.9, 1.6, .9), (9, 1.3, 4.0, .9), (13, 1.0, 6.7, .9), (17, 1.0, 7.8, .9), (21, 1.3, 7.4, .9), (24.6, 1.9, 4.8, .8), (26.4, 2.2, 1.4, .6))], w, 34); [b.tube(crv([at(-a, y, 1.6), at(0, y - 1.0, 2.35), at(a, y, 1.6)], 6), .16, ln, 7) for a, y in ((3.4, 8.4), (4.9, 10.6), (6.1, 13.))]
    for k in (-1, 1): [b.ball(at(k * 5.3, 20.6, 1.9 + .22 * i), np.eye(3), V(rr, rr, .5), mt, 18, 12) for i, (rr, mt) in enumerate(((1.5, m), (.95, w), (.5, r)))]
    b.loft([(at(0, 20 + .12 * z, 1 + z), X_, Y_, rx, ry) for z, rx, ry in ((-1, 2.4, 3.2), (.8, 3.9, 4.4), (2.8, 3.9, 4.0), (4.6, 2.9, 2.9), (6., 1.5, 1.6))], m, 28); [b.ball(at(s_ * .55, 19.9, 6.95), np.eye(3), V(.16, .22, .2), b.mat('#0c4a44', flat=True, cast=False), 9, 7) for s_ in (-1, 1)]; b.tube(crv([at(-2.5, 18.9, 4.6), at(-1.3, 18.2, 6.3), at(0, 18.1, 6.9), at(1.3, 18.2, 6.3), at(2.5, 18.9, 4.6)], 5), .13, b.mat('#0c4a44', flat=True, cast=False), 7); b.lathe(at(0, 24.0, 2.2), [(.9, 0), (.8, 1), (.01, 4.)], r, 10); arc = [at(x, y, 3.45) for x, y in ((-2.2, -.5), (-2.2, 4.4), (-1.3, 6.4), (0, 7.4), (1.3, 6.4), (2.2, 4.4), (2.2, -.5))]; b.slab(arc, d); b.tube(crv(arc, 4), .28, ln, 8); return b
def nagaloka(c, cam, t, y0=0., city=True, floor=True, eye=1., look=0.):
    keepC = _spots(('naga', y0), cam, [(q[0], q[1]) for q in places.CITY + places.CITY_SIDES], 3.)
    if skip(): return
    m = cam((0, 13, -60)); places.bands(c, m, ['#ffe9a0', '#f8c86a', '#7cc49a', '#2f9f98', '#1a7a88', '#125a74', '#0d4060', '#0a2c4c'], 9 * m[2], 5.2 * m[2]); m[3] > 0 and places.ray(c, m, 2600, 16, '#fff2b0', .08, t * .04); B = []
    if floor: B.append(ground3(['#0f5a68', '#13707a', '#178488', '#1c958f', '#23a596'], 3, y0))
    if city:
        def make():
            b = Body(); gate3(b, y0)
            for i in keepC: x, z, w, h, s = (places.CITY + places.CITY_SIDES)[i]; a, e = places.PAL[(s + int(abs(x))) % 4]; coil3(b, (x, y0, z), w * 1.25, h, a, e, s)
            return b
        B.append(once(('nagacity', y0, tuple(keepC)), make))
    world(c, cam, B, ('#4fae9c', 10., 62., .52), V(.1, .9, .35), y0, t, .20, '#06303a')
    if city:
        b = Body(); o = max(.04, eye); y_, dk = b.mat('#fff3a8' if eye > .1 else '#0c4a44', flat=True, fog=0., cast=False), b.mat('#0c2a2a', flat=True, fog=0., cast=False); [(b.ball(V(k * 1.75, y0 + 21.9, -34.0), np.eye(3), V(1.5, 1.75 * min(1.3, o), 1.1), y_, 18, 12), eye > .1 and b.ball(V(k * 1.8 + look * .6, y0 + 21.9, -32.98), np.eye(3), V(.32, 1.4 * min(1.3, o), .16), dk, 10, 8)) for k in (-1, 1)]; put(c, cam, b, throw=False); g = cam((0, y0 + 3, -36)); g[3] > 1 and glow(c, g, 9 * float(g[2]), '#ffd35c', .5); [glow(c, q, 3.6 * float(q[2]), '#ffe06a', .5 * min(1, eye)) for k in (-1, 1) for q in (cam((k * 1.75, y0 + 21.9, -33)),) if eye > .1 and q[3] > 1]
        for i in range(8): x = (-1) ** i * (1.9 + i * .95); z = -30 + i * 2.7; g = V(x, y0 + 4.6 + 2.2 * math.sin(i * 2.4) + .25 * math.sin(t + i), z); p = cam(g); s = float(p[2]); p[3] > 1 and not unseen(cam, g) and (glow(c, p, s * 1.2, '#ffe28a', .7), c.drawCircle(float(p[0]), float(p[1]), s * .24, paint('#fff6c8')))
def lotus3(b, p, r, i=0, col='#ff8f6a'):
    p = np.asarray(p, float); ce = b.mat('#fff0a0', shade=.1)
    for j, (n, tilt, L) in enumerate(((8, 1.15, 1.25), (8, .72, 1.12), (5, .32, .95))):
        m = b.mat(mix(col, '#fff0d8', .22 * j), shade=.22)
        for k in range(n): a = (k + .5 * j) / n * TAU + i; d = V(math.sin(a), 0, math.cos(a)); T_ = d * math.sin(tilt) + Y_ * math.cos(tilt); P = crv([p + d * .06 * r, p + d * r * L * .45 * math.sin(tilt * 1.15) + Y_ * r * L * .40 * math.cos(tilt), p + T_ * r * L + Y_ * .10 * r], 5); b.ribbon(P, [np.cross(d, Y_)] * len(P), np.array([.08, .20, .28, .32, .33, .30, .24, .17, .09, .04, .005])[:len(P)] * r, .012 * r, m, lambda u, xs: -.10 * r * xs ** 2 * math.sin(math.pi * u) * -1)
    b.ball(p + V(0, .22 * r, 0), np.eye(3), V(.26, .20, .26) * r, ce, 12, 8)
def lotus(c, cam, p, r, t, i=0, col='#ff8f6a'):
    q = cam(p); q[3] > .6 and (glow(c, q[:2] + V(0, -.4 * r * q[2]), float(q[2]) * r * 2.6, '#ffe08a', .40 + .1 * math.sin(t * 2.4 + i)), _one(('lotus', _t(p), r, i, col), lambda b: lotus3(b, p, r, i, col), c, cam, t, 1.))
def weed(c, cam, p, h, col, t, n=5, w=.06, seed=0):
    if skip() or cam(p)[3] < .4: return
    q = np.random.default_rng(seed); b = Body(); ms = (b.mat(col, shade=.2), b.mat(lite(col, .22), shade=.2)); p = np.asarray(p, float)
    for i in range(n): a = i * 2.4; o = V(math.sin(a), 0, math.cos(a)) * w * 1.8 * math.sqrt(i); hh = h * q.uniform(.55, 1.1); P = crv([p + o + V(.30 * u * u * math.sin(t * 1.3 + i * .7 + u * 2.5) * h * .5, hh * u, .12 * u * math.sin(t + i) * h * .5) for u in np.linspace(0, 1, 6)], 4); k = np.linspace(0, 1, len(P)); b.ribbon(P, [V(math.cos(a), 0, math.sin(a))] * len(P), w * (1.1 - k) * (1 + .35 * np.sin(k * 16)) + .002, .004, ms[i % 2])
    put(c, cam, b, .8, t=t)
def coral3(b, p, h, col, seed=0):
    q = np.random.default_rng(seed); m = b.mat(col, shade=.28)
    def br(a, d, L, w, k):
        e = a + d * L; mid = (a + e) / 2 + V(*q.uniform(-.1, .1, 3)) * L; b.capsule(crv([a, mid, e], 3), np.linspace(w, w * .8, 7), m, 9)
        if k: [br(e, uni(d * .75 + uni(V(math.sin(o), .25, math.cos(o))) * .7), L * q.uniform(.6, .8), w * .78, k - 1) for o in q.uniform(0, TAU) + np.arange(3) / 3 * TAU]
    br(np.asarray(p, float) - V(0, .02, 0), Y_, h * .34, h * .065, 2)
def coral(c, cam, p, h, col, seed=0): _one(('coral', _t(p), h, col, seed), lambda b: coral3(b, p, h, col, seed), c, cam, 0, 1.)
def garden(c, cam, t, y0=0.):
    for i in range(26 if WIDE else 10): s = (-1) ** i; x = s * (2.1 + (i * .77) % 1.5 + (i // 10) * 2.1); z = -5.2 + i % 10 * .55; blocks(seen_from(('naga', y0), cam), x, z, .6) or (i % 3 == 0 and lotus(c, cam, (x, y0, z), .24, t, i)) or (i % 3 == 1 and weed(c, cam, (x, y0, z), 1.2 + .4 * (i % 4), ('#3fc48a', '#e8a83a')[i // 3 % 2], t, 4, .06, i)) or (i % 3 == 2 and coral(c, cam, (x, y0, z), .9 + .25 * (i % 2), ('#ef6a48', '#ffb84a')[i // 3 % 2], i))
def fish3(b, p, r, d, t, col):
    m, e, k = b.mat(col, shade=.25), b.mat('#fffdf4', flat=True), b.mat(INKC, flat=True); w = math.sin(t * 9) * .22; p = np.asarray(p, float); at = lambda x, y, z=0.: p + V(d * x, y, z + w * max(0, -x) * .8) * r; b.loft([(at(x, y), Z_, Y_, rz * r, ry * r) for x, y, ry, rz in ((1., 0, .05, .04), (.8, .01, .26, .16), (.35, .03, .48, .26), (-.1, .03, .46, .24), (-.55, .0, .22, .12), (-.85, 0, .10, .05))], m, 14); [b.slab([at(-.78, .06), at(-1.45, .55), at(-1.2, .0), at(-1.45, -.52), at(-.78, -.06)], m)]; b.slab([at(.3, .46), at(-.05, .85), at(-.4, .30)], m); [(b.ball(at(.58, .10, s * .205), np.eye(3), .13 * r, e, 9, 7), b.ball(at(.63, .10, s * .30), np.eye(3), .07 * r, k, 7, 5)) for s in (-1, 1)]
def fishes(c, cam, t, n=9, seed=2, box=(3, 2.4, 2), at=(0, 0, -3), cols=('#ffb52a', '#ff6a3a', '#ffe07a')):
    if skip(): return
    q = np.random.default_rng(seed); b = Body()
    for i in range(n): d = 1 if i % 2 else -1; x = ((q.uniform(-1, 1) + d * t * .16 * q.uniform(.7, 1.3) + 1) % 2 - 1) * box[0]; p = V(*at) + V(x, q.uniform(-1, 1) * box[1] + .08 * math.sin(t * 2 + i), q.uniform(-1, 1) * box[2]); r = q.uniform(.07, .14); cam(p)[3] > .8 and fish3(b, p, r, d, t + i, cols[i % 3])
    b.n and put(c, cam, b, 1., t=t, throw=False)
def cloudsea(c, cam, t, mood='day', y=-6, speed=0., n=26, seed=2):
    """Clouds to fly over, as big soft bodies: they stream past at speed (m/s)."""
    if skip(): return
    n = n * 2 if WIDE else n; cols = MOODS[mood][0]; q = np.random.default_rng(seed)
    def make(j): b = Body(); m = b.mat(lite(cols[1], .4), dk=mix(cols[2], cols[4], .30), hi='#ffffff', cast=False); b.puff(V(0, 0, 0), 1., m, seed + j, 44, 24, 17, .55); return b
    S = [once(('cloud', mood, seed, j), lambda j=j: make(j)) for j in range(5)]; L = []
    for i in range(n): x, z = q.uniform(-42, 42) * (1.9 if WIDE else 1), -(((q.uniform(0, 90) - speed * t) % 90) + 4); L.append((S[i % 5], V(x, y, z), i, q.uniform(2.5, 6) * 1.25))
    La = layer(c, cam); La.fog = La.fog or fogof(mood, 25, 110, .6); put(c, cam, bunch([l for l in L if cam(l[1])[3] > 2]), throw=False)
NAMES = ('hut', 'tree', 'ashram', 'fire', 'banner', 'courtier', 'crowd', 'thron', 'palace', 'battlefield', 'sea', 'shore', 'city', 'lanka', 'peaks', 'hills', 'ground', 'tufts', 'himalaya', 'cave', 'tent', 'bank', 'nagaloka', 'lotus', 'weed', 'coral', 'garden', 'fishes', 'cloudsea')
