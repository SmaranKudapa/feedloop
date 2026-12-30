"""What a human body can and cannot do. Plain numpy, nothing about looks: any figure with a hip, a spine, two arms and two legs can use it (copy the file).
You say where the hands and feet are; this finds elbows, knees and shoulders the way a body would, so nothing goes through anything and no joint bends too far.

    J = solve(size, pose)      size: dict(torso, head, ua, fa, th, sh, sw, hw, chest=(halfwidth, halfdepth), waist=…, hip=…, nk=1.16)
                               pose: hip, yaw, lean=(side, forward), twist, tilt, squash, head=(yaw, pitch, roll), handL/R, footL/R (metres, or ('rel', x, y, z) in limb lengths), elbowL/R, kneeL/R (hints)
    faults(size, J, pose)      what is still wrong (a hand asked to be out of reach, a limb inside the body): [(what, metres or radians)]

How it decides. When a shoulder and a hand are fixed, one freedom is left: the elbow can swing round the line between them (the swivel angle). We look at 72 places on that circle and weigh:
the hint or the natural hang (down, out, a little back), how far the shoulder would have to turn, and whether the arm would run through the head, the neck, the trunk or the other arm.
The answer is a weighted mean of the good places, not simply the best one, so it changes smoothly when the pose does: no elbow ever pops. Knees work the same way.
Limits are average ranges of healthy adults: elbow 0 to 145 degrees, shoulder 50 back and about 35 across, neck 80 to a side, trunk 45 turning, 35 sideways, knee 0 to 150, hip 30 back and 45 out."""
import math
import numpy as np
V = lambda *a: np.array(a, float)
N_ = 72; _A = np.linspace(-math.pi, math.pi, N_, endpoint=False); _C, _S = np.cos(_A), np.sin(_A)
def _ry(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def _rx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def _rz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def _u(v): return v / (np.linalg.norm(v) + 1e-9)
def _ease(x, a, b): x = min(1., max(0., (x - a) / (b - a))); return x * x * (3 - 2 * x)
_sq = lambda v: np.maximum(0, v) ** 2
def soft(x, lo, hi, k=.12):
    """Keeps x between lo and hi, slowing down before the end instead of hitting it."""
    if x > hi - k: return hi - k + k * math.tanh((x - hi + k) / k)
    if x < lo + k: return lo + k - k * math.tanh((lo + k - x) / k)
    return x
def _gap(a, b, c, d):
    """Shortest distance between the stretches a[i]-b[i] and the one stretch c-d (sampled finely enough for limbs)."""
    w = np.linspace(0, 1, 7)[:, None]; Q = c + (d - c) * w; e = b - a; L = (e * e).sum(-1) + 1e-9; r = np.full(len(a), 9.)
    for q in Q: u = np.clip(((q - a) * e).sum(-1) / L, 0, 1)[:, None]; r = np.minimum(r, np.linalg.norm(a + e * u - q, axis=-1))
    return r
def _swing(a, h, l1, l2, pole, cost):
    """The middle joint of a two-part limb from a to h. cost(E, D) gives the price of 72 places."""
    d = h - a; n = np.linalg.norm(d); u = d / (n + 1e-9); x = (l1 * l1 - l2 * l2 + n * n) / (2 * n); r = math.sqrt(max(0, l1 * l1 - x * x)); p = pole - u * (pole @ u); q = np.linalg.norm(p); p = p / q if q > 1e-4 else _u(np.cross(u, V(.3, .2, 1.)))
    s = np.cross(u, p); E = a + u * x + (p * _C[:, None] + s * _S[:, None]) * r; c = cost(E, min(1., q * 3) * min(1., r / .06)); w = np.exp(-(c - c.min()) / .035); o = math.atan2((w * _S).sum(), (w * _C).sum()); return a + u * x + (p * math.cos(o) + s * math.sin(o)) * r
def _clampreach(a, h, l1, l2, fold):
    lo = math.sqrt(l1 * l1 + l2 * l2 - 2 * l1 * l2 * math.cos(math.radians(180 - fold))); d = h - a; n = np.linalg.norm(d); u = d / n if n > 1e-6 else V(0, -1, 0); return a + u * min(max(n, lo), (l1 + l2) * .999)

class _Trunk:
    """Head, neck and trunk as simple solids, to keep limbs out of."""
    def __init__(s, z, J):
        TT = J['TT']; s.TT = TT; s.ch, s.hip = J['chest'], J['hip']; hr = z['head']; s.c0 = J['neck'] + (J['head'] - J['neck']) * z.get('nk', .95) / .95; s.balls = [(s.c0, hr * .98), (s.c0 - TT @ V(0, 0, hr * .40), hr * .90), (J['neck'] + (s.c0 - J['neck']) * .25, .058)]; s.hr = hr
        T = J['T']; to = z['torso']; cw, cd = z['chest']; ww, wd = z['waist']; pw, pd = z['hip']; s.slabs = [(s.ch + TT @ V(0, to * .06, 0), TT, cw * .92, cd), (s.ch - TT @ V(0, to * .10, 0), TT, cw * .92, cd), ((s.ch + s.hip) / 2, T, ww, wd), (s.hip + T @ V(0, .02, 0), T, pw, pd)]
    def out(s, h, pad=.012, limb=False):
        """A hand may touch a face, a chest or a belly; it does not enter them. limb: a forearm, which is thicker and stays clear of the hair too."""
        for c, r in s.balls[:2 if limb else 1]:
            d = h - c; m = np.linalg.norm(d); R = r + .040 if limb else r * .86
            if m < R: h = c + (d / m if m > 1e-6 else s.TT @ V(0, 0, 1)) * R
        for c, B, w, dp in s.slabs:
            l = (h - c) @ B; k = math.exp(-(l[1] / .085) ** 2); g = math.hypot(l[0] / (w + pad), l[2] / (dp + pad))
            if g < 1: f = 1 / max(g, .15); m = 1 + (f - 1) * k; h = c + B @ V(l[0] * m, l[1], l[2] * m)
        return h
    def price(s, a, b, rad):
        c = np.zeros(len(a))
        for p, r in s.balls: c += 90 * _sq(r + rad - _gap(a, b, p, p + 1e-6))
        for p, B, w, dp in s.slabs:
            for v in (.35, .7, 1.): l = (a + (b - a) * v - p) @ B; g = np.sqrt((l[:, 0] / (w + rad * .55)) ** 2 + (l[:, 2] / (dp + rad * .55)) ** 2); c += .9 * _sq(1.03 - g) * np.exp(-(l[:, 1] / .085) ** 2)
        return c

def arm(z, tr, a, h, k, pole, hinted, other=None, crowd=None):
    """Shoulder a, wanted hand h, side k (1 left, -1 right) -> shoulder, elbow, hand."""
    l1, l2 = z['ua'], z['fa']; TT = tr.TT; d = (h - a) / (l1 + l2) @ TT; e = _ease(float(d[1]), -.35, .95)
    a = a + TT @ V(-k * .018 * e, .052 * e, .022 * _ease(float(d[2]), .5, 1.) - .012 * _ease(-float(d[2]), .3, .9))  # collarbone and shoulder blade do a third of every raise
    h = _clampreach(a, tr.out(np.asarray(h, float)), l1, l2, 144)
    def cost(E, sure):
        D = (E - a) / l1 @ TT; c = (1 - _C) * (.55 if hinted else .34) * sure + 1.6 * _sq(-D[:, 2] - .74) + 2.5 * _sq(-D[:, 0] * k - .55); hh = np.broadcast_to(h, E.shape); aa = np.broadcast_to(a, E.shape)
        c += tr.price(E, E + (hh - E) * .80, .036) + tr.price(aa + (E - aa) * .35, E, .040)
        if crowd: c += crowd.price(E, h)
        if not hinted: c += .30 * _sq(D[:, 1] - max(.05, float(d[1]) + .25))          # an elbow does not float above the hand for no reason
        if other is not None:                                                         # two forearms do not run through each other
            for p, q in other: c += 60 * _sq(.062 - _gap(E, E + (hh - E) * .80, p, q))
        return c
    if crowd: h = _clampreach(a, crowd.out(h), l1, l2, 144)  # a hand lies on another person, it does not go into them
    pole = np.asarray(pole, float); e = _swing(a, h, l1, l2, pole, cost)
    for _ in range(3):   # asked for a place it can only reach through the head or the body: the hand goes round
        m = 0.
        for v in (.35, .6, .85):
            q = e + (h - e) * v; g = tr.out(q, .034, True) - q; n = np.linalg.norm(g)
            if n > .002: h = h + g / max(v, .5) * .9; m = max(m, n)
        if m < .004: break
        h = _clampreach(a, h, l1, l2, 144); e = _swing(a, h, l1, l2, pole, cost)
    return a, e, h
def leg(z, J, a, f, k, pole, hinted, other=None):
    """Hip joint a, foot f -> knee, foot. Knees go forward, over the toes, and past each other."""
    l1, l2 = z['th'], z['sh']; B = J['B']; f = _clampreach(a, np.asarray(f, float), l1, l2, 150)
    def cost(E, sure):
        D = (E - a) / l1 @ B; c = (1 - _C) * .6 * sure + 2. * _sq(-D[:, 2] - .55) + 1.5 * _sq(D[:, 0] * k - .72) + 1.5 * _sq(-D[:, 0] * k - .42)
        if other is not None: ff = np.broadcast_to(f, E.shape); aa = np.broadcast_to(a, E.shape); c += 40 * _sq(.105 - _gap(aa + (E - aa) * .55, E, *other[0])) + 40 * _sq(.085 - _gap(E, E + (ff - E) * .85, *other[1]))
        return c
    return _swing(a, f, l1, l2, np.asarray(pole, float), cost), f

def _namaste(z, J, nm, q):
    """Palms joined. nm: how far (0..1), or (how far, where): 0 at the heart, 1 at the brow, 2 above the head; anything between moves the joined hands along.
    -> how far, where the two wrists meet, which way the fingers point."""
    k, w = nm if isinstance(nm, (tuple, list)) else (nm, 0.); k = _ease(float(k), 0., 1.); TT = J['TT']; H = J['head']; r = z['head']; U = TT[:, 1]; F = TT[:, 2]
    P = [J['chest'] - U * z['torso'] * .20 * q + F * (z['chest'][1] + .088), H + U * r * .34 + F * (r + .062), H + U * r * 1.75 + F * .05]; D = [U * .96 + F * .28, U * .99 + F * .06, U]
    i = int(min(max(w, 0.), 1.999)); f = _ease(w - i, 0., 1.); d = D[i] + (D[i + 1] - D[i]) * f; o = F * .10 * math.sin(math.pi * f); return k, P[i] + (P[i + 1] - P[i]) * f + o, _u(d)
def solve(z, p):
    J = {}; hip = np.asarray(p['hip'], float); free = p.get('anybody'); R = _ry(p.get('yaw', 0.)); B = p.get('tilt', np.eye(3)) @ R; lx, lz = p.get('lean', (0, 0)); tw = p.get('twist', 0.); q = p.get('squash', 1.); to = z['torso']
    if not free: lx, lz, tw = soft(lx, -.62, .62), soft(lz, -.52, 1.75), soft(tw, -.80, .80)
    T = B @ _rx(lz) @ _rz(-lx); TT = T @ _rx(lz * .5) @ _rz(-lx * .5) @ _ry(tw); J.update(B=B, T=T, TT=TT, hip=hip); J['chest'] = hip + T @ V(0, to * .72 * q, 0); J['neck'] = J['chest'] + TT @ V(0, to * .28 * q, 0); J['head'] = J['neck'] + TT @ V(0, z['head'] * .95, 0) * q + np.asarray(p.get('nod', (0, 0, 0)), float)
    if p.get('head') is not None and not free:   # the neck: 80 degrees to a side; if more is asked the shoulders come along (up to 35 degrees), then it stops
        y = tuple(p['head']); f = TT @ V(0, 0, 1)
        if f[1] ** 2 < .5: cy = math.atan2(f[0], f[2]); d = (y[0] - cy + math.pi) % (2 * math.pi) - math.pi; p['head'] = (cy + soft(d, -1.42, 1.42, .2),) + ((soft(y[1], -1.05, 1.0),) + y[2:] if len(y) > 1 else ())
    tr = _Trunk(z, J); done = []; nm = p.get('namaste'); nk_, nw, nd = _namaste(z, J, nm, q) if nm else (0., None, None); J['namaste'] = (nk_, nd)
    for sd, k in (('L', 1), ('R', -1)):
        a = J['chest'] + TT @ V(k * z['sw'], to * .12 * q, 0) + np.asarray(p.get('shrug' + sd, (0, 0, 0)), float); h = p.get('hand' + sd); L = z['ua'] + z['fa']
        h = a + V(k * .12, -L * .93, .06) if h is None else a + TT @ np.asarray(h[1:], float) * L if isinstance(h[0], str) else np.asarray(h, float); hint = p.get('elbow' + sd)
        if nk_: h = h + (nw + TT @ V(k * .02, 0, 0) - h) * nk_ + TT @ V(k * .10, 0, .05) * math.sin(math.pi * nk_); hint = (k * .95, -.55, -.05) if hint is None or nk_ > .5 else hint
        J['want' + sd] = h
        a, e, h = arm(z, tr, a, h, k, TT @ np.asarray(hint if hint is not None else (k * .6, -.5, -.6), float), hint is not None, done, p.get('crowd')); J['sh' + sd], J['el' + sd], J['ha' + sd] = a, e, h; done = [(e, e + (h - e) * .80)]
    if nk_ > .55:  # the palms truly meet, exactly in the middle
        m = (J['haL'] + J['haR']) / 2; f = _ease(nk_, .55, .95); o = m - J['chest']; m = m - TT[:, 0] * (o @ TT[:, 0]) * f
        for sd, k in (('L', 1), ('R', -1)): J['ha' + sd] = J['ha' + sd] + (m + TT[:, 0] * k * .0135 - J['ha' + sd]) * f
    prev = None
    for sd, k in (('L', 1), ('R', -1)):
        a = hip + B @ V(k * z['hw'], -.02, 0); f = p.get('foot' + sd); L = z['th'] + z['sh']; f = a + V(k * .04, -L * .985, 0) if f is None else a + B @ np.asarray(f[1:], float) * L if isinstance(f[0], str) else np.asarray(f, float); hint = p.get('knee' + sd)
        e, f = leg(z, J, a, f, k, B @ np.asarray(hint if hint is not None else (k * .35, 0, 1), float), hint is not None, prev); J['th' + sd], J['kn' + sd], J['fo' + sd] = a, e, f; prev = [(a + (e - a) * .55, e), (e, e + (f - e) * .85)]
    return J

def faults(z, J, p):
    out = []; tr = _Trunk(z, J); TT = J['TT']; one = lambda v: np.asarray(v, float)[None]
    for sd, k in (('L', 1), ('R', -1)):
        a, e, h = J['sh' + sd], J['el' + sd], J['ha' + sd]; w = float(np.linalg.norm(J['want' + sd] - a) - (z['ua'] + z['fa'])); w > .05 and out.append((f'hand{sd} out of reach', w)); D = (e - a) / z['ua'] @ TT
        for c, r in tr.balls[:1]: g = min(float(_gap(one(e), one(e + (h - e) * .80), c, c + 1e-6)[0]), float(_gap(one(a + (e - a) * .35), one(e), c, c + 1e-6)[0])); g < r + .008 and out.append((f'arm{sd} through head', r + .008 - g))
        for c, B, w_, dp in tr.slabs:
            for v in (.4, .7, 1.):
                l = (e + (h - e) * v * .8 - c) @ B; g = math.hypot(l[0] / w_, l[2] / dp); abs(l[1]) < .05 and g < .86 and out.append((f'forearm{sd} through body', (1 - g) * dp))
        D[2] < -.92 and out.append((f'shoulder{sd} turned too far back', float(-D[2] - .92) * z['ua'])); kn = (J['kn' + sd] - J['th' + sd]) / z['th'] @ J['B']; fo = (J['fo' + sd] - J['th' + sd]) @ J['B']; hk = J['kn' + sd] - J['th' + sd]; ks = J['fo' + sd] - J['kn' + sd]; bend = float(np.cross(hk, ks) @ J['B'][:, 0]); 
        ax = np.cross(hk, ks); mid = (J['th' + sd] + J['fo' + sd]) / 2; kd = J['kn' + sd] - mid; n = np.linalg.norm(kd - _u(fo @ J['B'].T) * (kd @ _u(fo @ J['B'].T))); n > .03 and (kd @ J['B'][:, 2]) < -.03 and abs(float(np.dot(_u(kd), J['B'][:, 1]))) < .8 and out.append((f'knee{sd} bends backwards', float(-(kd @ J['B'][:, 2]))))
    g = float(_gap(one(J['elL']), one(J['elL'] + (J['haL'] - J['elL']) * .8), J['elR'], J['elR'] + (J['haR'] - J['elR']) * .8)[0]); g < .035 and out.append(('forearms through each other', .035 - g)); return out
