"""People drawn in 2D from a skeleton in space: any pose, any angle. Bones never stretch (two-bone reach); faces turn; cloth and hair trail."""
from core import *

FACE = dict(lid=1., low=0., bh=0., ba=0., bo=0., mo=0., mw=1., mc=.25, teeth=1., tongue=0., px=0., py=0., iris=1., cheek=0., puff=0., tear=0.)
def face(**k): return {**FACE, **k}
MOOD = {
    'calm': face(), 'happy': face(lid=.9, low=.25, bh=.25, mc=.8, mw=1.15, cheek=.6), 'laugh': face(lid=.12, low=.5, bh=.5, mo=.8, mc=.9, mw=1.35, cheek=.8), 'sly': face(lid=.55, low=.25, ba=.55, bh=-.1, mc=.7, mw=1.2),
    'angry': face(lid=.72, low=.2, ba=1., bh=-.35, mc=-.6, mw=1.05), 'roar': face(lid=.95, low=.1, ba=1., bh=-.2, mo=1.1, mc=-.15, mw=1.3), 'shock': face(lid=1.32, bh=.95, mo=.75, mw=.62, mc=0, iris=.62), 'awe': face(lid=1.2, bh=.7, mo=.35, mw=.7, mc=.1, iris=.85),
    'asleep': face(lid=.0, bh=.05, mc=.05, mw=.7), 'sick': face(lid=.42, ba=-.6, bh=.1, mc=-.55, mw=.85), 'worry': face(lid=1.05, ba=-.8, bh=.4, mc=-.5, mw=.8), 'kind': face(lid=.7, low=.3, ba=-.35, bh=.2, mc=.7, cheek=.4), 'smug': face(lid=.5, low=.1, bh=.35, ba=.1, mc=.65, mw=.9),
}
def blend(a, b, k): a = MOOD[a] if isinstance(a, str) else a; b = MOOD[b] if isinstance(b, str) else b; return {n: a[n] + (b[n] - a[n]) * k for n in FACE}
def reach(a, b, l1, l2, pole):
    """Where the elbow (or knee) goes, and where the hand really ends up."""
    d = b - a; n = np.linalg.norm(d); m = l1 + l2; u = d / (n + 1e-9)
    if n > m * .999: b = a + u * m * .999; n = m * .999
    n = max(n, abs(l1 - l2) + 1e-3); x = (l1 * l1 - l2 * l2 + n * n) / (2 * n); h = math.sqrt(max(0, l1 * l1 - x * x)); p = np.asarray(pole, float); p = p - u * (p @ u); p /= np.linalg.norm(p) + 1e-9; return a + u * x + p * h, a + u * n

class Person:
    """look: sizes and colours. Methods draw() a pose. See cast.py."""
    D = dict(head=.2, neck=.07, chest=(.21, .13), waist=(.17, .115), hip=(.17, .12), torso=.5, ua=.27, fa=.25, th=.36, sh=.36, ra=(.068, .062, .05, .056, .038), rl=(.1, .085, .062, .066, .042), hand=.062, foot=.17, sw=.205, hw=.095,
             skin='#c4804e', hair='#241022', jaw=1., cheekf=1., eye=1., nose=1., brow=1., lips='#a8433a', iris='#5a2a12', wear='#c43a24', wear2='#e8862a', hem='#ffc848', length=.95, wide=1.45, sash=None, chestplate=None, ears=True, gold='#ffc23a', crown=None, beard=None, stache=None, hairdo='boy', legs=True, tail=None, hood=None, bands=True, necklace=True, tilak=None, bag=1.)
    def __init__(s, **k): s.__dict__.update({**s.D, **k})
    def solve(s, p):
        """p: hip (place), yaw (which way the body faces; 0 = towards us, + = to screen right), lean (x, z tilt of the spine), twist, head=(yaw, pitch, roll) relative to the world view, hands/feet as places."""
        J = {}; hip = np.asarray(p['hip'], float); R = rotY(p.get('yaw', 0)) ; tilt = p.get('tilt', np.eye(3)); B = tilt @ R; lx, lz = p.get('lean', (0, 0)); q = p.get('squash', 1.); T = B @ rotX(lz) @ rotZ(-lx); J['B'], J['T'] = B, T
        J['hip'] = hip; J['chest'] = hip + T @ V(0, s.torso * .72 * q, 0); TT = T @ rotX(lz * .5) @ rotZ(-lx * .5) @ rotY(p.get('twist', 0)); J['TT'] = TT; J['neck'] = J['chest'] + TT @ V(0, s.torso * .28 * q, 0); J['head'] = J['neck'] + TT @ V(0, s.head * .95, 0) * q + np.asarray(p.get('nod', (0, 0, 0)), float)
        for sd, k in (('L', 1), ('R', -1)):
            a = J['chest'] + TT @ V(k * s.sw, s.torso * .12 * q, 0) + np.asarray(p.get('shrug' + sd, (0, 0, 0)), float); h = p.get('hand' + sd); h = a + TT @ np.asarray(h[1:], float) * (s.ua + s.fa) if h is not None and isinstance(h[0], str) else a + V(k * .12, -(s.ua + s.fa) * .93, .06) if h is None else np.asarray(h, float); e, h = reach(a, h, s.ua, s.fa, TT @ np.asarray(p.get('elbow' + sd, (k * .6, -.5, -.6)), float)); J['sh' + sd], J['el' + sd], J['ha' + sd] = a, e, h
            a = hip + B @ V(k * s.hw, -.02, 0); f = p.get('foot' + sd); f = a + B @ np.asarray(f[1:], float) * (s.th + s.sh) if f is not None and isinstance(f[0], str) else a + V(k * .04, -(s.th + s.sh) * .985, 0) if f is None else np.asarray(f, float); e, f = reach(a, f, s.th, s.sh, B @ np.asarray(p.get('knee' + sd, (k * .35, 0, 1)), float)); J['th' + sd], J['kn' + sd], J['fo' + sd] = a, e, f
        return J
    # ------------------------------------------------ parts
    def limb(s, ink, cam, pts, radii, col, end=None, soft=.35):
        Q = cam.many(pts); a, b, c = Q[0][:2], Q[1][:2], Q[2][:2]; P = curve([a, lerp(a, b, .55), b + (lerp(a, c, .5) - b) * .06, lerp(b, c, .45), c], 8); S = np.interp(np.linspace(0, 1, len(P)), [0, .5, 1], Q[:, 2]); R = np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(radii)), radii) * S; return P, R, S
    def arm(s, ink, cam, J, sd, p, cloth=None):
        P, R, S = s.limb(ink, cam, [J['sh' + sd], J['el' + sd], J['ha' + sd]], s.ra, s.skin); path = ribbon(P, R); sz = R.mean() * 2.4; hand = lambda: s.hand_(ink, cam, J, sd, p, S[-1])
        ink.fill(path, s.skin, sz)
        if s.bands:
            for f, w in ((.27, .3), (.90, .34)): s.band(ink, P, R, f, w)
        hand()
    def band(s, ink, P, R, f, w, col=None):
        i = int(f * (len(P) - 1)); i = max(1, min(len(P) - 2, i)); t = P[i + 1] - P[i - 1]; t /= np.linalg.norm(t) + 1e-6; n = V(-t[1], t[0]); r = R[i] * 1.1; h = R[i] * w; q = [P[i] + n * r - t * h, P[i] + n * r + t * h, P[i] + t * h * 1.35, P[i] - n * r + t * h, P[i] - n * r - t * h, P[i] - t * h * .65]; ink.fill(poly([q[0], q[1], q[2], q[3], q[4], q[5]]), col or s.gold, r * 1.6); ink.c.drawCircle(*map(float, P[i] + t * h * .35), float(r * .2), paint('#d8203c'))
    def hand_(s, ink, cam, J, sd, p, S):
        w = cam(J['ha' + sd]); e = cam(J['el' + sd]); d = w[:2] - e[:2]; base = math.atan2(d[1], d[0]); kind = p.get('grip' + sd, 'relax'); a = base + p.get('wrist' + sd, 0.); r = s.hand * S; k = 1 if sd == 'L' else -1; k *= p.get('flip' + sd, 1); u, v = V(math.cos(a), math.sin(a)), V(-math.sin(a), math.cos(a)) * k; c0 = w[:2] + u * r * .75; col = s.skin; ln = mix(col, '#2a0f3a', .62)
        fing = lambda f, sp, ln_, cu: [c0 + u * r * .35 + v * r * .62 * f, c0 + u * r * (.35 + ln_ * .55) + v * r * (.62 * f + sp * f * .5), c0 + u * r * (.35 + ln_ * (1 - cu)) + v * r * (.62 * f + sp * f + cu * .5)]
        if kind == 'fist':
            ink.fill(smooth([c0 + u * r * x + v * r * y for x, y in ((-.8, -.62), (.1, -.92), (.85, -.72), (1.0, 0), (.85, .74), (.1, .9), (-.8, .62))]), col, r * 2); 
            for f in (-.36, .04, .42): ink.stroke(smooth([c0 + u * r * .98 + v * r * f, c0 + u * r * .42 + v * r * f], False), ln, max(1.4, r * .085), .7)
            ink.fill(ribbon(curve([c0 + v * r * -.72 + u * r * -.1, c0 + v * r * -.5 + u * r * .5, c0 + v * r * .12 + u * r * .5], 5), np.full(11, r * .24)), col, r * .8, rim=False); return
        L, cu, sp = {'relax': (1.0, .28, .12), 'open': (1.35, .0, .55), 'flat': (1.35, .0, .08), 'claw': (1.2, .3, .7), 'hold': (.95, .55, .1), 'point': (1.0, .6, .1)}[kind]
        fs = [(-.95, .93), (-.32, 1.08), (.32, 1.02), (.95, .82)]
        for i, (f, m) in enumerate(fs): l, q = (1.45, 0) if kind == 'point' and i == 0 else (L * m, cu); ink.fill(ribbon(curve(fing(f, sp, l, q), 6), np.linspace(r * .25, r * .2, 13)), col, r * .7, rim=False)
        ink.fill(smooth([c0 + u * r * x + v * r * y for x, y in ((-.85, -.55), (-.1, -.86), (.55, -.78), (.62, 0), (.55, .8), (-.1, .84), (-.85, .55))]), col, r * 2, line=False); th = [c0 + v * r * -.62 - u * r * .35, c0 + v * r * (-1.05 - sp * .35) + u * r * .2, c0 + v * r * (-.95 - sp * .7) + u * r * .8]; ink.fill(ribbon(curve(th, 6), np.linspace(r * .3, r * .22, 13)), col, r * .8, rim=False)
    def leg(s, ink, cam, J, sd, p):
        P, R, S = s.limb(ink, cam, [J['th' + sd], J['kn' + sd], J['fo' + sd]], s.rl, s.skin); f = cam(J['fo' + sd]); toe = J['fo' + sd] + (J['B'] @ np.asarray(p.get('toe' + sd, (.12 if sd == 'L' else -.12, -.25, 1)), float)) * s.foot * .8; t = cam(toe)[:2]; h = f[:2]; r = s.foot * f[2]; d = t - h; n = np.linalg.norm(d); d = d / (n + 1e-6); n0 = n; up = P[-4] - P[-1]; up /= np.linalg.norm(up) + 1e-6; n = max(n, r * .42); d = d - up * (d @ up) * .5; d /= np.linalg.norm(d) + 1e-6; sole = h - up * r * .3
        ink.fill(ribbon(P, R), s.skin, R.mean() * 2.4); sx = V(-up[1], up[0]); side = abs(d @ sx) * n0 / r
        if side < .34:  # seen from the front (or behind): a short round foot
            q = h - up * r * .12 + sx * r * .08 * np.sign(d @ sx); ink.fill(smooth([q + up * r * .2 - sx * r * .17, q + up * r * .24, q + up * r * .2 + sx * r * .17, q + sx * r * .26 - up * r * .1, q + sx * r * .16 - up * r * .22, q - up * r * .24, q - sx * r * .16 - up * r * .22, q - sx * r * .26 - up * r * .1]), s.skin, r * .5); [ink.stroke(poly([q + sx * r * x - up * r * .2, q + sx * r * x - up * r * .1], False), mix(s.skin, '#2a0f3a', .6), max(1.2, r * .02), .6) for x in (-.12, -.02, .08)]; s.bands and s.band(ink, P, R, .93, .32); return P, R
        foot = smooth([h + up * r * .16 - d * r * .22, h + up * r * .12 + d * r * .2, h + d * n * .6 - up * r * .02, h + d * (n + r * .05) - up * r * .06, h + d * (n + r * .16) - up * r * .19, h + d * (n - r * .02) - up * r * .31, h + d * n * .4 - up * r * .3, sole - d * r * .22, h - d * r * .36 - up * r * .16, h - d * r * .32 + up * r * .02]); ink.fill(foot, s.skin, r * .5)
        for q in (.25, .5, .75): z = h + d * (n + r * (.10 - .06 * abs(q - .5))) - up * r * (.08 + .17 * q); ink.stroke(poly([z, z - d * r * .13], False), mix(s.skin, '#2a0f3a', .6), max(1.2, r * .02), .6)
        if s.bands: s.band(ink, P, R, .93, .32)
        return P, R
    def garment(s, ink, cam, J, p, t):
        """A pleated dhoti: hips and both legs as one soft shape with a gold hem that lags behind."""
        B = J['B']; hp = cam(J['hip'] + B @ V(0, .02, 0)); S = hp[2]; items = []; L = s.length
        for sd in 'LR':
            P, R, _ = s.limb(ink, cam, [J['th' + sd], J['kn' + sd], J['fo' + sd]], s.rl, s.skin); n = max(4, int(len(P) * min(1, L * .5))); P, R = P[:n + 1], R[:n + 1].copy(); m = len(P); w = np.linspace(1.05, s.wide, m); wob = 1 + .06 * np.sin(np.linspace(0, 4, m) + t * 5 + (sd == 'L')) * np.linspace(0, 1, m); R = s.rl[0] * hp[2] * w * wob * .92; items.append((sd, P, R, cam(J['kn' + sd])[3]))
        items.sort(key=lambda q: -q[3]); w, h = s.hip; r = J['B'] @ V(1, 0, 0); fx = cam.dir(r)[:2]; half = max(.62, math.hypot(*fx)); up = cam.dir(J['T'] @ V(0, 1, 0))[:2]; up = up / (np.linalg.norm(up) + 1e-6); sx = V(-up[1], up[0]); c = hp[:2]; belt = c + up * S * s.torso * .13
        pelvis = smooth([c + sx * S * w * 1.02 * half + up * S * .09, c + sx * S * w * 1.12 * half - up * S * .06, c - up * S * .13, c - sx * S * w * 1.12 * half - up * S * .06, c - sx * S * w * 1.02 * half + up * S * .09, c + up * S * .11])
        for i, (sd, P, R, _) in enumerate(items):
            q = ribbon(P, R, True, False); col = s.wear if i else mix(s.wear, '#3a1452', .2)
            def folds(c_, P=P, R=R, col=col):
                T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-6; N = np.stack([-T[:, 1], T[:, 0]], 1)
                for f in (-.6, -.2, .25, .65): c_.drawPath(poly([P[j] + N[j] * R[j] * f * (.5 + .5 * j / len(P)) for j in range(1, len(P))], False), paint(mix(col, '#3a1452', .4), .5, stroke=max(1.5, R[0] * .05)))
            ink.fill(q, col, R[0] * 2, inner=folds); T = P[-1] - P[-3]; T /= np.linalg.norm(T) + 1e-6; N = V(-T[1], T[0]); a, b = P[-1] + N * R[-1] * 1.03, P[-1] - N * R[-1] * 1.03; hm = R[0] * .3; ink.fill(poly([a, a - T * hm, P[-1] - T * hm * .6, b - T * hm, b, P[-1] + T * hm * .45]), s.hem, hm * 2)
        ink.fill(pelvis, s.wear, S * .3, line=False)
        return belt, sx, up, half, S
    def torso_(s, ink, cam, J, p, t):
        B, TT = J['B'], J['TT']; rows = [(J['hip'] + J['T'] @ V(0, .02, 0), s.hip, B), (lerp(J['hip'], J['chest'], .42), s.waist, J['T']), (J['chest'] + TT @ V(0, -.02, 0), s.chest, TT), (J['chest'] + TT @ V(0, s.torso * .17, 0), (s.chest[0] * .93, s.chest[1] * .9), TT), (J['neck'] + TT @ V(0, -.015, 0), (s.neck * 1.45, s.neck), TT)]; L, Rr = [], []; mid = [cam(q[0]) for q in rows]
        for i, (c, (w, d), M) in enumerate(rows):
            m = mid[i]; x = cam.dir(M @ V(1, 0, 0)); z = cam.dir(M @ V(0, 0, 1)); e = math.sqrt((w * math.hypot(x[0], x[1])) ** 2 + (d * math.hypot(z[0], z[1])) ** 2) * m[2]; a = mid[max(0, i - 1)][:2]; b = mid[min(4, i + 1)][:2]; T = b - a; T /= np.linalg.norm(T) + 1e-6; n = V(-T[1], T[0]); L.append(m[:2] + n * e); Rr.append(m[:2] - n * e)
        path = smooth(L + Rr[::-1], True, .9); S = mid[2][2]; fz = cam.dir(TT @ V(0, 0, 1)); front = fz[2]; ln = mix(s.skin, '#3a1452', .5); pt = lambda x, y, z=1.: cam(J['chest'] + TT @ V(x * s.chest[0], y * s.torso, z * s.chest[1]))[:2]
        def inner(c):
            if front > .1:
                a = min(1, front * 1.6)
                if not s.chestplate:
                    for k in (1, -1): c.drawPath(smooth([pt(k * .06, -.035), pt(k * .45, -.075), pt(k * .82, .0)], False), paint(ln, .5 * a, stroke=S * .009))
                    c.drawPath(smooth([pt(0, .1), pt(0, -.02), pt(0, -.3)], False), paint(ln, .3 * a, stroke=S * .007)); q = cam(lerp(J['hip'], J['chest'], .3) + J['T'] @ V(0, 0, s.waist[1]))[:2]; c.drawOval(skia.Rect.MakeXYWH(float(q[0] - S * .008), float(q[1] - S * .012), float(S * .016), float(S * .024)), paint(ln, .7 * a))
                else:
                    g = s.chestplate; q = smooth([pt(-.95, .16), pt(-.4, .2), pt(0, .12), pt(.4, .2), pt(.95, .16), pt(.86, -.18), pt(.4, -.42), pt(0, -.5), pt(-.4, -.42), pt(-.86, -.18)]); c.drawPath(q, paint(shader=lin(pt(-1, .2), pt(1, -.5), (0, lite(g, .4)), (.5, g), (1, dark(g, .4)))));  c.drawPath(q, paint(dark(g, .55), 1, stroke=S * .01)); [c.drawPath(smooth([pt(-.75, y), pt(0, y - .09), pt(.75, y)], False), paint(dark(g, .4), .7, stroke=S * .007)) for y in (-.05, -.18)]; o = pt(0, -.03); c.drawCircle(*map(float, o), float(S * .032), paint('#d8203c')); c.drawCircle(float(o[0] - S * .01), float(o[1] - S * .01), float(S * .01), paint('#ffb0a0'))
        ink.fill(path, s.skin, S * .34, inner=inner); s._pt, s._front = pt, front
    def ornaments(s, ink, cam, J, p, t):
        c = ink.c; S = cam(J['chest'])[2]; pt, fr = s._pt, s._front
        if s.necklace and fr > -.1:
            P = curve([pt(-.42, .25, .5), pt(-.33, .1), pt(0, .02, 1.12), pt(.33, .1), pt(.42, .25, .5)], 7); c.drawPath(smooth(P, False), paint(dark(s.gold, .5), 1, stroke=S * .026)); c.drawPath(smooth(P, False), paint(s.gold, 1, stroke=S * .018))
            for i in range(3, len(P) - 3, 3): c.drawCircle(*map(float, P[i]), float(S * .012), paint(['#d8203c', '#1fae7a'][i % 2]))
            q = P[len(P) // 2]; ink.fill(oval(q + V(0, S * .022), S * .026, S * .032), s.gold, S * .05); c.drawCircle(float(q[0]), float(q[1] + S * .022), float(S * .013), paint('#d8203c'))
    # ------------------------------------------------ the head: features sit on a ball and turn with it
    def head_(s, ink, cam, J, p, t, part):
        c = ink.c; h = cam(J['head']); r = s.head * h[2]; yaw, pitch, roll = p.get('head', (0, 0, 0)); f = p.get('face', MOOD['calm']); f = MOOD[f] if isinstance(f, str) else f; ca, sa = math.cos(roll), math.sin(roll); o = h[:2]; view = p.get('camyaw', 0.); y0 = yaw - view
        def at(lon, lat, k=1.):  # a point on the head: lon to his left (+ = screen right when facing us), lat up
            a = lon + y0; la = lat; x = math.sin(a) * math.cos(la) * k; y = math.sin(la) * k; z = math.cos(a) * math.cos(la) * k; y, z = y * math.cos(pitch) - z * math.sin(pitch), y * math.sin(pitch) + z * math.cos(pitch); x *= r; y *= r; return o + V(x * ca + y * sa, -(y * ca - x * sa)), z
        flat = lambda x, y: o + V((x * ca + y * sa) * r, -(y * ca - x * sa) * r); sy = math.sin(y0); cy = math.cos(y0); dn = -math.sin(pitch) * .3; ln = mix(s.skin, '#2a0f3a', .62)
        if part == 'back':
            if s.hood: s.hood_(ink, flat, r, t, p, sy)
            if s.hairdo != 'none': s.hair_back(ink, flat, r, t, p, sy, cy, J, cam)
            return
        jx = sy * .3; J_ = s.jaw; front = cy > -.25
        skull = [(-.93, .22), (-.72, .74), (0, 1.0), (.72, .74), (.93, .22), (.9 + max(0, sy) * .05, -.18), (.66 * J_ + jx * .8 + .02, -.62), (.3 * J_ + jx * 1.25, -.93 + dn * .5 - .13 * max(0, f['mo'])), (-.3 * J_ + jx * 1.25, -.93 + dn * .5 - .13 * max(0, f['mo'])), (-.66 * J_ + jx * .8 - .02, -.62), (-.9 + min(0, sy) * .05, -.18)]
        if s.ears:
            for k in (1, -1):
                q, z = at(k * 1.45, -.06, 1.02)
                if z < .55 or abs(sy) > .2 and k * sy < 0: e = oval(q, r * .15 * (1 if k * sy <= 0 else .5), r * .24, roll); ink.fill(e, s.skin, r * .35, rim=False); g = q + V(0, r * .3); ink.fill(oval(g, r * .085, r * .1), s.gold, r * .2, rim=False)
        hp = smooth([flat(*q) for q in skull], True, .95); warm = lambda c_: [(lambda q, z: z > .1 and c_.drawCircle(float(q[0]), float(q[1]), float(r * .3), paint('#ff5a3a', (.16 + .22 * f['cheek']) * min(1, z * 1.4), blur=r * .11)))(*at(k * .72, -.28)) for k in (1, -1)]
        ink.fill(hp, s.skin, r * 1.5, inner=warm, depth=.3)
        if front:
            if s.beard: s.beard_(ink, at, flat, r, t, f, sy)
            s.features(ink, at, flat, r, f, sy, cy, ln, t, roll)
        s.hair_front(ink, at, flat, r, t, p, sy, cy, J, cam)
    def features(s, ink, at, flat, r, f, sy, cy, ln, t, roll):
        c = ink.c; E = s.eye
        for k in (1, -1):
            q, z = at(k * .42, .06); fx = cl(.35 + z * .8, .0, 1.05)
            if z < .12: continue
            w, h = r * .215 * E * fx, r * .235 * E; op = cl(f['lid'], 0, 1.4); u = V(math.cos(-roll), math.sin(-roll)) * 1.; u = V(math.cos(roll), -math.sin(roll)); u = V(math.cos(roll), math.sin(roll)) * V(1, -1) if False else V(math.cos(roll), math.sin(roll)); v = V(-u[1], u[0]); T = lambda x, y: q + u * x * w + v * y * h; dk = '#2a0c1e'
            if op > .1:
                top = -min(1.15, op * .95); bot = .82 - .75 * f['low']; ey = smooth([T(-1.05, .12), T(-.62, top * .82), T(.05, top), T(.7, top * .8), T(1.08, -.02), T(.68, bot * .8), T(0, bot), T(-.68, bot * .82)]); c.save(); c.clipPath(ey, True); c.drawPath(ey, paint('#fffaf0')); c.drawPath(smooth([T(-1.2, top * 1.1), T(1.2, top * 1.1), T(1.2, top + .55), T(-1.2, top + .55)]), paint('#8a6a9a', .35, blur=r * .02))
                ix = T(f['px'] * .5 + sy * .34, f['py'] * .45 + .02); ir = h * .66 * f['iris']; c.drawOval(skia.Rect.MakeXYWH(float(ix[0] - ir * min(1, fx + .15)), float(ix[1] - ir), float(2 * ir * min(1, fx + .15)), float(2 * ir)), paint(shader=lin((ix[0], ix[1] - ir), (ix[0], ix[1] + ir), (0, dark(s.iris, .6)), (.55, s.iris), (1, lite(s.iris, .55, '#ffb040'))))); c.drawCircle(float(ix[0]), float(ix[1]), float(ir * .52), paint('#1a0612')); c.drawCircle(float(ix[0] - ir * .34), float(ix[1] - ir * .38), float(ir * .27), paint('#ffffff')); c.drawCircle(float(ix[0] + ir * .34), float(ix[1] + ir * .4), float(ir * .13), paint('#ffffff', .8)); c.restore()
                c.drawPath(smooth([T(-1.12, .16), T(-.64, top * .86), T(.05, top * 1.03), T(.72, top * .84), T(1.2, -.12)], False), paint(dk, 1, stroke=r * .062)); s.__dict__.get('lashes') and (sy * k > -.5) and c.drawPath(smooth([T(k * 1.0, -.05), T(k * 1.42, -.32)], False), paint(dk, 1, stroke=r * .045)); c.drawPath(smooth([T(-.6, bot * .86), T(0, bot), T(.62, bot * .84)], False), paint(ln, .7, stroke=r * .022))
            else: c.drawPath(smooth([T(-1.05, .1), T(-.4, .42), T(.4, .42), T(1.08, .08)], False), paint(dk, 1, stroke=r * .06)); [c.drawPath(poly([T(x, .38 - abs(x) * .2), T(x * 1.25, .72 - abs(x) * .2)], False), paint(dk, 1, stroke=r * .03)) for x in (-.7, 0, .7)]
            bh = -1.45 - .5 * f['bh']; ba = f['ba'] * .42; I = lambda x: x * k  # inner end is towards the nose
            b = [T(I(-1.0), bh + ba), T(I(-.2), bh - .28 - .1 * f['bo']), T(I(1.15), bh + .18 - ba * .9)]; Bc = curve(b, 6); c.drawPath(ribbon(Bc, np.interp(np.linspace(0, 1, len(Bc)), [0, .35, 1], [.075, .085, .018]) * r * s.brow), paint(s.hair if s.hair != '#241022' else '#2a0f1e'))
        tip, z = at(0, -.2, 1.16 + .05 * s.nose); b1, _ = at(0, .06, 1.0); sd = 1 if sy > .12 else -1 if sy < -.12 else 0; n = r * .1 * s.nose
        if abs(sy) > .12: e, _ = at(-sd * .2, -.3, 1.02); c.drawPath(smooth([lerp(b1, tip, .35), tip + V(0, -n * .3), tip + V(sd * n * .25, n * .35), tip + V(-sd * n * .7, n * .85), e], False), paint(ln, .95, stroke=r * .042))
        else: c.drawPath(smooth([tip + V(-n * 1.05, n * .2), tip + V(-n * .5, n * .8), tip + V(0, n * .55), tip + V(n * .5, n * .8), tip + V(n * 1.05, n * .2)], False), paint(ln, .95, stroke=r * .042))
        c.drawCircle(float(tip[0] - n * .3), float(tip[1] - n * .1), float(n * .45), paint('#ffffff', .22, blur=n * .3))
        m, z = at(0, -.6, 1.0)
        if z > -.05:
            fx = cl(.3 + z, .25, 1); w = r * .36 * f['mw'] * fx; o_ = r * .42 * max(0, f['mo']); cv = r * .13 * f['mc']; u = V(math.cos(roll), math.sin(roll)); v = V(-u[1], u[0]); T = lambda x, y: m + u * x + v * y
            if o_ > r * .03:
                q = smooth([T(-w, -cv), T(-w * .55, -cv * .2 - o_ * .22), T(0, -o_ * .16), T(w * .55, -cv * .2 - o_ * .22), T(w, -cv), T(w * .72, o_ * .62 + cv * .5), T(0, o_ + cv * .5), T(-w * .72, o_ * .62 + cv * .5)]); c.save(); c.clipPath(q, True); c.drawPath(q, paint('#4a0f24')); c.drawPath(oval(T(0, o_ * 1.0 + cv * .4), w * .62, o_ * .5), paint('#e8586a'))
                if s.__dict__.get('fangs'): [c.drawPath(poly([T(k * w * .62, -o_ * .3 - cv * .3), T(k * w * .34, -o_ * .3), T(k * w * .5, o_ * .55)]), paint('#fffaf0')) for k in (1, -1)]
                elif f['teeth']: c.drawPath(smooth([T(-w * .9, -o_ * .5 - cv), T(w * .9, -o_ * .5 - cv), T(w * .7, o_ * .12), T(-w * .7, o_ * .12)]), paint('#fffaf0'))
                c.restore(); c.drawPath(q, paint(mix(s.lips, '#2a0f3a', .45), 1, stroke=r * .04))
            else: c.drawPath(smooth([T(-w, -cv), T(-w * .45, cv * .55), T(w * .45, cv * .55), T(w, -cv)], False), paint(mix(s.lips, '#2a0f3a', .4), 1, stroke=r * .055)); c.drawPath(smooth([T(-w * .35, cv * .5 + r * .1), T(0, cv * .55 + r * .125), T(w * .35, cv * .5 + r * .1)], False), paint(ln, .45, stroke=r * .03))
            if s.stache:
                for k in (1, -1): a, _ = at(k * .05, -.42, 1.04); b, _ = at(k * .36, -.46, 1.02); e, _ = at(k * .62, -.3, 1.02); g, _ = at(k * .6, -.14, 1.02); Q = curve([a, b, e, g], 6); c.drawPath(ribbon(Q, np.interp(np.linspace(0, 1, len(Q)), [0, .3, 1], [.03, .055, .012]) * r * s.stache), paint(s.hair))
        if s.tilak: a, z = at(0, .42); b, _ = at(0, .72); z > .1 and c.drawPath(ribbon(curve([a, lerp(a, b, .5), b], 5), np.linspace(r * .055, r * .02, 11)), paint(s.tilak))
    # hair, crowns, hoods: small overrides live in cast.py
    def hair_back(s, ink, flat, r, t, p, sy, cy, J, cam): pass
    def hair_front(s, ink, at, flat, r, t, p, sy, cy, J, cam): pass
    def hood_(s, ink, flat, r, t, p, sy): pass
    def beard_(s, ink, at, flat, r, t, f, sy): pass
    def extra(s, ink, cam, J, p, t, when): pass
    def draw(s, ink, cam, p, t=0.):
        p = dict(p); v = cam.p - np.asarray(p['hip'], float); p.setdefault('camyaw', math.atan2(v[0], v[2])); J = s.solve(p); c = ink.c; z = lambda *n: float(np.mean([cam(J[i])[3] for i in n])); tz = z('chest', 'hip'); items = []
        s.extra(ink, cam, J, p, t, 'back'); hf = p.get('head', (0, 0, 0)); back = math.cos(hf[0] - p['camyaw']) < -.2
        parts = [(z('head') + .1, lambda: s.head_(ink, cam, J, p, t, 'back'))] if not back else []
        for sd in 'LR':
            d = z('el' + sd, 'ha' + sd); parts.append((d + p.get('front' + sd, 0) * -9, lambda sd=sd: s.arm(ink, cam, J, sd, p)))
            if s.legs: parts.append((tz + .5 + z('kn' + sd, 'fo' + sd) * .01, lambda sd=sd: s.leg(ink, cam, J, sd, p)))
        def body():
            if s.legs: s.garment(ink, cam, J, p, t)
            else: s.extra(ink, cam, J, p, t, 'tail')
            s.neck_(ink, cam, J); s.torso_(ink, cam, J, p, t); s.ornaments(ink, cam, J, p, t); s.belt_(ink, cam, J, p, t); s.extra(ink, cam, J, p, t, 'body')
        parts.append((tz, body)); parts.append((min(z('head'), tz - .01) if not p.get('headback') else tz + .05, lambda: s.head_(ink, cam, J, p, t, 'front')))
        if back: parts.append((z('head') - .3, lambda: s.head_(ink, cam, J, p, t, 'back')))
        for _, f in sorted(parts, key=lambda q: -q[0]): f()
        s.extra(ink, cam, J, p, t, 'front'); return J
    def neck_(s, ink, cam, J): a, b = cam(J['neck'] - J['TT'] @ V(0, .05, 0)), cam(J['head'] - V(0, s.head * .35, 0)); ink.fill(ribbon(curve([a[:2], lerp(a, b, .5)[:2], b[:2]], 4), np.linspace(s.neck * a[2] * 1.15, s.neck * b[2], 9)), mix(s.skin, '#3a1452', .16), s.neck * a[2] * 2, rim=False)
    def belt_(s, ink, cam, J, p, t):
        S = cam(J['hip'])[2]; T = J['T']; pt = lambda x, y, z: cam(J['hip'] + T @ V(x, y, z))[:2]; w, d = s.hip; y0, y1 = s.torso * .09, s.torso * .19; a = np.linspace(-1.45, 1.45, 13); v = p.get('camyaw', 0) - p.get('yaw', 0); up = [pt(math.sin(q + v) * w * 1.07, y1, math.cos(q + v) * d * 1.1) for q in a]; lo = [pt(math.sin(q + v) * w * 1.1, y0, math.cos(q + v) * d * 1.13) for q in a]; ink.fill(poly(up + lo[::-1]), s.gold, S * .06); q = pt(0, (y0 + y1) / 2, d * 1.2)
        if abs((v + math.pi) % TAU - math.pi) < 1.3: ink.fill(oval(q, S * .034, S * .038), s.gold, S * .06); ink.c.drawCircle(*map(float, q), float(S * .017), paint('#d8203c'))
