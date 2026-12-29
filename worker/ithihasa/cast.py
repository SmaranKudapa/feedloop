"""The cast. Colours and costumes grow out of the owner's first designs (red dhoti and gold band for Bhim, sunburst crown and wine red for Duryodhan); shapes and faces are new."""
from core import *
from figure import *

def lock(P, w0, w1=0.): return ribbon(curve(P, 7), np.interp(np.linspace(0, 1, 7 * (len(P) - 1) + 1), [0, .3, 1], [w0, w0 * 1.05, w1]))
class Boy(Person):
    """Long loose hair, a gold band (Bhim) or a sunburst crown (Duryodhan)."""
    def hair_back(s, ink, flat, r, t, p, sy, cy, J, cam):
        w = p.get('hairwind', (0, 0)); lift = p.get('hairlift', 0.); wx, wy = w; k = s.hairlen; sway = lambda i: .05 * math.sin(t * 2.1 + i) ; b = -sy * .28
        for i, (x, l) in enumerate(((-.82, .95), (-.5, 1.15), (.5, 1.15), (.82, .95), (0, 1.25))): x += b * .6; l *= k; a = (x * 1.05 + sway(i) * .5, .1); m = (x * 1.22 + sway(i) + wx * .5, -.5 * l * (1 - lift) + lift * .35 + wy * .3); e = (x * 1.12 + sway(i + .6) * 2 + wx * 1.25, -1.05 * l * (1 - lift) + lift * 1.15 + wy); ink.fill(lock([flat(*a), flat(*m), flat(*e)], r * .42, r * .05), s.hair, r * .9, shk=.3, rimk=None) if False else ink.fill(lock([flat(*a), flat(*m), flat(*e)], r * .42, r * .05), s.hair, r * .9, shk=.3)
        ink.fill(smooth([flat(-1.02 + b, .05), flat(-.86 + b, .8), flat(b * .8, 1.16), flat(.86 + b, .8), flat(1.02 + b, .05), flat(.7 + b, -.45), flat(-.7 + b, -.45)]), s.hair, r * 1.2, shk=.3, line=False)
    def hair_front(s, ink, at, flat, r, t, p, sy, cy, J, cam):
        A = lambda lo, la, k=1.05: at(lo, la, k)[0]; c = ink.c; hl = lite(s.hair, .28, '#7a4a9a')
        if cy < -.2: ink.fill(smooth([flat(*q) for q in ((-1.0, -.55), (-1.03, .3), (-.76, .86), (0, 1.12), (.76, .86), (1.03, .3), (1.0, -.55), (.4, -1.15), (-.4, -1.15))]), s.hair, r * 1.4, shk=.3); [c.drawPath(smooth([flat(x, .75), flat(x * 1.25, 0), flat(x * 1.1, -.8)], False), paint(hl, .5, stroke=r * .03)) for x in (-.5, -.15, .2, .55)]; s.top(ink, at, flat, r, t, p, sy, cy, True); return
        edge = [flat(-1.0, .02) if sy > -.5 else flat(-.95, .4), flat(-.98, .45), flat(-.72, .88), flat(0, 1.14), flat(.72, .88), flat(.98, .45), flat(1.0, .02) if sy < .5 else flat(.95, .4)]; line = [A(l, a) for l, a in ((1.3, .12), (1.02, .5), (.62, .52), (.36, .66), (.04, .56), (-.3, .68), (-.62, .5), (-1.02, .5), (-1.3, .12))]; line = [q for q, l in zip(line, (1.3, 1.02, .62, .36, .04, -.3, -.62, -1.02, -1.3)) if abs(l + p.get('head', (0,))[0] - p.get('camyaw', 0)) < 1.5]
        cap = smooth(edge + line, True, .8); ink.fill(cap, s.hair, r * .9, shk=.3); [c.drawPath(smooth([flat(x + sy * .1, 1.0 - abs(x) * .28), A(x * 1.5 - sy * .4, .72)], False), paint(hl, .55, stroke=r * .028)) for x in (-.55, -.2, .18, .5)]
        s.top(ink, at, flat, r, t, p, sy, cy, False)
    def top(s, ink, at, flat, r, t, p, sy, cy, behind):
        band = curve([flat(-1.03, .36), flat(-.5 + sy * .2, .56 - .06 * (1 if not behind else -1)), flat(sy * .3, .60 - .1 * (0 if behind else 1) + .06), flat(.5 + sy * .2, .56 - .06), flat(1.03, .36)], 6)
        if s.crown == 'sun':
            up = [flat(x, .62 + .1 * (1 - abs(x))) for x in np.linspace(-.92, .92, 9)]; n = 11
            for i in list(range(0, n, 2)) + list(range(1, n, 2)): a = -1.15 + 2.3 * i / (n - 1); l = (1.95 if i % 2 == 0 else 1.62) * (1 + .12 * math.cos(a)); q = [flat(math.sin(a - .13) * .95, .28 + math.cos(a - .13) * .78), flat(math.sin(a) * l * .84, .28 + math.cos(a) * l * .92 - .12), flat(math.sin(a + .13) * .95, .28 + math.cos(a + .13) * .78)]; ink.fill(poly(q), s.gold, r * .4)
            ink.fill(ribbon(band, np.full(len(band), r * .17)), s.gold, r * .35); [ink.c.drawCircle(*map(float, band[i]), float(r * .075), paint(g)) for i, g in ((4, '#1fae7a'), (12, '#d8203c'), (20, '#1fae7a'))]
        else:
            ink.fill(ribbon(band, np.full(len(band), r * .115)), s.gold, r * .25); q = band[len(band) // 2 + int(3 * sy)]
            if not behind: ink.fill(oval(q, r * .15, r * .17), s.gold, r * .25); ink.c.drawCircle(*map(float, q), float(r * .085), paint('#d8203c')); ink.c.drawCircle(float(q[0] - r * .025), float(q[1] - r * .03), float(r * .025), paint('#ffc0b0'))
        if s.knot: k = flat(-sy * .25, 1.28 + .03 * math.sin(t * 3)); ink.fill(oval(k, r * .33, r * .27), s.hair, r * .5, shk=.3); ink.fill(ribbon(curve([flat(-sy * .22 - .2, 1.1), flat(-sy * .22, 1.06), flat(-sy * .22 + .2, 1.1)], 4), np.full(9, r * .055)), s.gold, r * .15, rim=False)
    def extra(s, ink, cam, J, p, t, when):
        if not s.sash: return
        w = np.asarray(p.get('wind', (.3, 0, -.2)), float); TT = J['TT']; g = p.get('gravity', 1.)
        if when in ('back', 'front') and (when == 'back') == (math.cos(p.get('yaw', 0) - p['camyaw']) > 0 if 'camyaw' in p else True):
            for k in (1, -1): a = J['chest'] + TT @ V(k * s.sw * .8, s.torso * .2, -s.chest[1] * .9); P = [a]; n = 9; L = .62; d = TT @ V(k * .3, -.1, -1)
            # one long tail of cloth from the left shoulder
            a = J['chest'] + TT @ V(s.sw * .78, s.torso * .22, -s.chest[1] * .7); P = [a]; d = TT @ V(.35, .1, -.9); L = s.sash_len
            for i in range(1, 12): q = i / 11; f = d * (1 - q) ** 2 + V(0, -.75 * g, 0) + w * 1.3; f = f + V(math.sin(t * 4 - q * 6), .5 * math.cos(t * 3.3 - q * 5), .3 * math.sin(t * 3 - q * 4)) * .38 * q; f /= np.linalg.norm(f) + 1e-9; P.append(P[-1] + f * L / 11)
            Q = cam.many(P); ink.fill(ribbon(Q[:, :2], np.linspace(.055, .115, 12) * Q[:, 2] * (1 + .12 * np.sin(np.linspace(0, 7, 12) - t * 4)), False, False), s.sash, Q[5, 2] * .2); T = Q[-1, :2] - Q[-2, :2]; T /= np.linalg.norm(T) + 1e-6; N = V(-T[1], T[0]); r = .12 * Q[-1, 2]; e = Q[-1, :2]; ink.fill(poly([e + N * r, e - N * r, e - N * r + T * r * .4, e + N * r + T * r * .4]), s.hem, r)
        if when == 'body' and s._front > -.05:
            pt = s._pt; P = curve([pt(.9, .24, .4), pt(.45, .06, 1.05), pt(-.05, -.2, 1.15), pt(-.62, -.42, .9), pt(-.98, -.72, .3)], 6); S = cam(J['chest'])[2]; ink.fill(ribbon(P, np.linspace(.05, .068, len(P)) * S, False, False), s.sash, S * .12); [ink.c.drawPath(smooth(P + V(0, k * S * .022), False), paint(mix(s.sash, '#7a2a1a', .45), .55, stroke=S * .008)) for k in (-1, .6)]

BHIM = Boy(head=.225, torso=.50, chest=(.255, .175), waist=(.235, .175), hip=(.20, .15), sw=.245, hw=.105, ua=.235, fa=.225, th=.27, sh=.27, ra=(.085, .078, .064, .075, .05), rl=(.125, .105, .074, .082, .055), hand=.08, foot=.19, neck=.09, jaw=1.22, skin='#c57a44', wear='#d2351f', sash='#ffa726', hem='#ffcf4d', length=1.0, wide=1.35, hairlen=.82, crown='band', knot=True, sash_len=.75, brow=1.35, nose=1.05, eye=1.0)
DURYO = Boy(head=.205, torso=.47, chest=(.195, .125), waist=(.145, .105), hip=(.15, .11), sw=.2, hw=.085, ua=.25, fa=.235, th=.32, sh=.32, ra=(.06, .052, .044, .05, .034), rl=(.092, .075, .055, .058, .038), hand=.062, jaw=.82, skin='#d39a68', wear='#7d1f4a', sash='#e8543a', hem='#ffc848', length=1.72, wide=1.6, hairlen=1.1, crown='sun', knot=False, chestplate='#ffbf3a', sash_len=1.0, stache=.62, brow=1.05, nose=1.15, eye=.94, iris='#3a5a2a')

class Naga(Person):
    """Half person, half serpent: a cobra's hood behind the head, a long coiling tail. tail: points in space, given by the scene."""
    def hood_(s, ink, flat, r, t, p, sy):
        b = 1 + .05 * math.sin(t * 2.4) + p.get('flare', 0) * .25; x = -sy * .35; q = [(x + a * b, y) for a, y in ((-.55, -1.25), (-1.45, -.35), (-1.75, .65), (-1.2, 1.6), (0, 1.95), (1.2, 1.6), (1.75, .65), (1.45, -.35), (.55, -1.25))]; h = smooth([flat(*a) for a in q], True, 1.)
        def inner(c):
            c.drawPath(smooth([flat(x + (a - x) * .72, y * .78 + .05) for a, y in q], True, 1.), paint(s.belly, .85)); [c.drawPath(smooth([flat(x + k * .28 * b, -.9), flat(x + k * .62 * b, .3), flat(x + k * .34 * b, 1.35)], False), paint(s.scale, .5, stroke=r * .06)) for k in (1, -1)]
            for k in (1, -1): e = flat(x + k * 1.12 * b, .72); c.drawCircle(*map(float, e), float(r * .27), paint(s.gold)); c.drawCircle(*map(float, e), float(r * .17), paint(s.scale)); c.drawCircle(*map(float, e), float(r * .07), paint('#fff2c0'))
        ink.fill(h, s.scale, r * 2.4, inner=inner)
    def hair_back(s, ink, flat, r, t, p, sy, cy, J, cam):
        if s.hairdo == 'long': [ink.fill(lock([flat(x, .2), flat(x * 1.25, -.6), flat(x * 1.1 + .05 * math.sin(t * 2 + x * 3), -1.35)], r * .4, r * .05), s.hair, r * .8, shk=.3) for x in (-.7, .7, 0)]
    def hair_front(s, ink, at, flat, r, t, p, sy, cy, J, cam):
        A = lambda lo, la, k=1.05: at(lo, la, k)[0]; e = [flat(*q) for q in ((-.96, .1), (-.95, .5), (-.7, .9), (0, 1.12), (.7, .9), (.95, .5), (.96, .1))]; ln = [A(l, a) for l, a in ((1.15, .4), (.55, .72), (0, .52), (-.55, .72), (-1.15, .4)) if abs(l + p.get('head', (0,))[0] - p.get('camyaw', 0)) < 1.5]; ink.fill(smooth(e + ln, True, .7), s.hair, r * .9, shk=.3)
        if s.crown: # a small serpent rearing from a gold band; the king's is tall
            k = s.crown; b = curve([flat(-1.0, .42), flat(sy * .3, .62), flat(1.0, .42)], 8); ink.fill(ribbon(b, np.full(len(b), r * .13)), s.gold, r * .3)
            for i, (x, h) in enumerate(((-.62, .55), (.62, .55), (-.32, .8), (.32, .8), (0, 1.1))): q = [flat(x - .17 + sy * .2, .66), flat(x * 1.1 - .13 + sy * .2, .7 + h * k * .6), flat(x * 1.18 + sy * .2, .74 + h * k), flat(x * 1.1 + .13 + sy * .2, .7 + h * k * .6), flat(x + .17 + sy * .2, .66)]; ink.fill(smooth(q, True, .7), s.gold, r * .4); g = flat(x * 1.08 + sy * .2, .72 + h * k * .5); ink.c.drawCircle(*map(float, g), float(r * .07), paint(['#d8203c', '#1fc7a0'][i % 2]))
        else: q = at(0, .62, 1.06)[0]; ink.fill(oval(q, r * .12, r * .15), s.gold, r * .25); ink.c.drawCircle(*map(float, q), float(r * .06), paint('#1fc7a0'))
    def beard_(s, ink, at, flat, r, t, f, sy):
        o = .12 * max(0, f['mo']); w = .06 * math.sin(t * 2); ink.fill(smooth([flat(-.88 + sy * .1, .0), flat(-.8 + sy * .2, -.62), flat(-.5 + sy * .35, -1.15 - o), flat(sy * .45 + w, -s.beard - o), flat(.5 + sy * .35, -1.15 - o), flat(.8 + sy * .2, -.62), flat(.88 + sy * .1, .0), flat(.52 + sy * .3, -.36), flat(sy * .34, -.40), flat(-.52 + sy * .3, -.36)], True, .8), s.hair, r * 1.1, shk=.25); [ink.c.drawPath(smooth([flat(x + sy * .35, -.75), flat(x * .7 + sy * .4 + w * .5, -s.beard * .8)], False), paint(mix(s.hair, '#5a3a7a', .4), .5, stroke=r * .03)) for x in (-.4, -.1, .25)]
    def garment(s, *a): pass
    def extra(s, ink, cam, J, p, t, when):
        if when != 'tail': return
        P = p.get('tail'); hip = J['hip']
        if P is None: P = [hip + V(0, -.25, 0), hip + V(.1, -.6, .1), hip + V(.5, -.72, .1), hip + V(.9, -.6, -.1)]
        s.tail_(ink, cam, [hip + J['T'] @ V(0, .05, 0)] + [np.asarray(q, float) for q in P], t)
    def tail_(s, ink, cam, P, t, w0=.17):
        Q = curve(P, 12); n = len(Q); u = np.linspace(0, 1, n); S = cam.many(Q); R = w0 * np.interp(u, [0, .12, .5, 1], [1, 1.02, .72, .06]) * S[:, 2]; i0 = 0; order = []
        for a in range(0, n - 1, 6): b = min(n, a + 8); order.append((S[a:b, 3].mean(), a, b))
        far = S[:, 3].max() - S[:, 3].min() > .5
        def piece(a, b):
            q = ribbon(S[a:b, :2], R[a:b], a == 0, b == n)
            def inner(c):
                T = np.gradient(S[:, :2], axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-6; N = np.stack([-T[:, 1], T[:, 0]], 1); sg = np.where(N[:, 1:2] > 0, 1, -1); N = N * sg; bl = [S[i, :2] + N[i] * R[i] * 1.1 for i in range(a, b)] + [S[i, :2] + N[i] * R[i] * .28 for i in range(b - 1, a - 1, -1)]; c.drawPath(poly(bl), paint(s.belly, .9))
                for i in range(a, b, 3): c.drawPath(poly([S[i, :2] + N[i] * R[i] * .28, S[i, :2] + N[i] * R[i] * 1.1 + T[i] * R[i] * .15], False), paint(mix(s.belly, '#5a2a4a', .4), .6, stroke=max(1, R[i] * .06)))
                for i in range(a + 1, b, 4): e = S[i, :2] - N[i] * R[i] * .34; c.drawPath(smooth([e - T[i] * R[i] * .34, e - N[i] * R[i] * .26, e + T[i] * R[i] * .34, e + N[i] * R[i] * .26]), paint(lite(s.scale, .35), .75))
            def side(c, inner=inner):
                inner(c); T = np.gradient(S[:, :2], axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-6; N = np.stack([-T[:, 1], T[:, 0]], 1)
                for sg, col, al, f0 in ((1, '#3a1452', .34, .35), (-1, '#fff0b8', .30, .62)): e = N * np.where((N * V(.55, .8)).sum(1) > 0, 1, -1)[:, None] * sg; c.drawPath(poly([S[i, :2] + e[i] * R[i] * 1.1 for i in range(a, b)] + [S[i, :2] + e[i] * R[i] * f0 for i in range(b - 1, a - 1, -1)]), paint(col, al, blur=max(1, R[a] * .08)))
            g = lin((0, 0), (0, 1), (0, s.scale), (1, s.scale)); ink.fill(q, s.scale, float(R[a:b].mean()) * 2, inner=side, line=False, depth=0, rim=False, grad=g)
            for sg in (1, -1):
                T = np.gradient(S[:, :2], axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-6; N = np.stack([-T[:, 1], T[:, 0]], 1); ink.c.drawPath(poly([S[i, :2] + sg * N[i] * R[i] for i in range(a, b)], False), paint(mix(s.scale, '#2a0f3a', .6), .85, stroke=max(1.4, R[a] * .045), cap=False))
        for _, a, b in sorted(order, key=lambda q: -q[0]): piece(a, b)

NAGA = dict(legs=False, tail=True, hood=True, head=.195, torso=.5, chest=(.2, .125), waist=(.14, .1), hip=(.15, .12), sw=.205, ua=.27, fa=.26, hairdo='long', fangs=True, bands=True, nose=.9, jaw=.86, iris='#c98a1a', ears=True)
def naga(scale='#12908a', belly='#ffd98a', skin='#7fc0a0', hair='#1a2a4a', **k): return Naga(**{**NAGA, 'scale': scale, 'belly': belly, 'skin': skin, 'hair': hair, **k})
NAGAS = [naga(), naga('#e0523a', '#ffd6a0', '#e8a080', '#4a1428', stache=.8), naga('#2f6fd0', '#c8f0ff', '#8fb8e8', '#14204a'), naga('#e0a01e', '#fff0b8', '#dcb070', '#5a2a10', stache=1.), naga('#b83a78', '#ffd0d8', '#dc94a8', '#3a1034'), naga('#3a9a3a', '#f0f0a0', '#a4c878', '#1c3a1c')]
ARYAKA = naga('#2a7f86', '#ffe6b0', '#9cc8b0', '#f4eee0', beard=1.95, crown=.55, brow=1.5, eye=.95, hairdo='long', head=.215, fangs=False, stache=1.1)
VASUKI = naga('#d8901a', '#fff0b0', '#e0b478', '#2a1408', crown=1.05, head=.22, torso=.6, chest=(.26, .16), waist=(.18, .13), sw=.27, ra=(.085, .075, .062, .07, .046), hand=.075, stache=1.3, chestplate='#ffc23a')

def snake(ink, cam, P, col, belly, w=.045, mouth=0., t=0., eye=True):
    """An ordinary snake through points; the head is at the last one."""
    Q = curve(P, 9); S = cam.many(Q); u = np.linspace(0, 1, len(Q)); R = w * np.interp(u, [0, .35, .88, .95, 1], [.12, .95, .8, 1.25, .7]) * S[:, 2]; ink.fill(ribbon(S[:, :2], R), col, float(R.mean()) * 2.2); c = ink.c
    for i in range(3, len(Q) - 5, 5): c.drawCircle(float(S[i, 0]), float(S[i, 1]), float(R[i] * .42), paint(belly, .85))
    h, b = S[-1], S[-5]; d = h[:2] - b[:2]; d /= np.linalg.norm(d) + 1e-6; n = V(-d[1], d[0]); n = n if n[1] < 0 else -n; r = w * 1.35 * h[2]; e = h[:2] - d * r * .5 + n * r * .42
    if mouth > .05: m = h[:2] - d * r * .2; a = mouth * .8; f = lambda v, g: V(v[0] * math.cos(g) - v[1] * math.sin(g), v[0] * math.sin(g) + v[1] * math.cos(g)); s_ = 1 if n @ f(d, .1) > n @ d else -1; up, lo = f(d, a * s_), f(d, -a * s_); c.drawPath(poly([m, m + up * r * 1.9, m + lo * r * 1.7]), paint('#6a1430')); ink.fill(ribbon([m - d * r * .3, m + up * r, m + up * r * 2.], [r * .7, r * .55, r * .25]), col, r); ink.fill(ribbon([m - d * r * .3, m + lo * r, m + lo * r * 1.7], [r * .5, r * .36, r * .18]), col, r); c.drawPath(poly([m + up * r * 1.6 - n * r * .1, m + up * r * 1.3 - n * r * .75, m + up * r * 1.2 - n * r * .1]), paint('#fffaf0')); e = m + up * r * .7 + n * r * .3
    if eye: c.drawCircle(*map(float, e), float(r * .32), paint('#fff6c0')); c.drawCircle(float(e[0] + d[0] * r * .1), float(e[1] + d[1] * r * .1), float(r * .17), paint('#2a0c1e'))
