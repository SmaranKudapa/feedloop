"""Painted places. Each one is layers standing at real distances, so any camera move slides them past each other."""
from core import *
R = np.random.default_rng(7)
def sky(c, *stops, y0=0, y1=H): c.drawPaint(paint(shader=lin((0, y0), (0, y1), *stops)))
def soft_poly(c, pts, col, a, blur): c.drawPath(poly(pts), paint(col, a, blur=blur))
def tower(c, x, y, s, w, h, col, light, t=0, seed=0, win='#ffe08a', top='#ffc848'):
    """A stepped temple tower with an onion dome. x, y = foot on screen; s = pixels per metre."""
    w, h = w * s, h * s; n = 3 + seed % 2; body = h * .62; yy = y; g = lin((x - w / 2, 0), (x + w / 2, 0), (0, light), (.35, col), (1, dark(col, .4)))
    for i in range(n):
        ww = w * (1 - .17 * i); hh = body / n; c.drawPath(poly([(x - ww / 2, yy), (x - ww * .47, yy - hh), (x + ww * .47, yy - hh), (x + ww / 2, yy)]), paint(shader=g)); c.drawRoundRect(skia.Rect.MakeLTRB(x - ww * .55, yy - hh - h * .012, x + ww * .55, yy - hh + h * .014), h * .012, h * .012, paint(top)); m = 3 - (i > 1) - (i > 2)
        for j in range(m):
            wx = x + (j - (m - 1) / 2) * ww * .3; wy = yy - hh * .12; a = .75 + .25 * math.sin(t * 2 + j * 2 + i + seed); r = ww * .075; p = skia.Path(); p.moveTo(wx - r, wy); p.lineTo(wx - r, wy - hh * .42); p.quadTo(wx - r, wy - hh * .62, wx, wy - hh * .74); p.quadTo(wx + r, wy - hh * .62, wx + r, wy - hh * .42); p.lineTo(wx + r, wy); p.close(); c.drawPath(p, paint(win, a)); glow(c, (wx, wy - hh * .35), r * 4.5, win, .32 * a)
        yy -= hh
    r = w * (1 - .17 * n) * .56; d = [(x - r * .8, yy), (x - r * 1.12, yy - r * .75), (x - r * .72, yy - r * 1.55), (x - r * .12, yy - r * 2.25), (x, yy - r * 2.75), (x + r * .12, yy - r * 2.25), (x + r * .72, yy - r * 1.55), (x + r * 1.12, yy - r * .75), (x + r * .8, yy)]; q = smooth(d, True); c.drawPath(q, paint(shader=rad((x - r * .4, yy - r * 1.3), r * 2.1, (0, lite(light, .4)), (.4, light), (1, dark(col, .35))))); [c.drawPath(smooth([(x + k * r * .5, yy - 2), (x + k * r * .72, yy - r * .8), (x + k * r * .1, yy - r * 2.2)], False), paint(top, .55, stroke=max(1, r * .045))) for k in (-1, 0, 1)]
    c.drawLine(x, yy - r * 2.6, x, yy - r * 3.3, paint(top, stroke=max(1.5, r * .09))); c.drawCircle(x, yy - r * 3.0, r * .13, paint(top))
def rays(c, t, col='#d8fff4', a=.2, x=540, spread=1., n=7, y0=-200, ln=2300):
    for i in range(n): q = (i / (n - 1) - .5) * spread + .05 * math.sin(t * .5 + i * 2.1); w = .035 + .03 * math.sin(i * 5.3) ** 2; k = a * (.55 + .45 * math.sin(t * .9 + i * 1.7)); p = [(x + 60 * (i - n / 2), y0), (x + 60 * (i - n / 2) + 50, y0), (x + math.sin(q + w) * ln, y0 + math.cos(q + w) * ln), (x + math.sin(q - w) * ln, y0 + math.cos(q - w) * ln)]; c.drawPath(poly(p), paint(shader=lin((0, y0), (0, y0 + ln), (0, col, k), (.9, col, 0)), blur=18, mode='Screen'))
def bubbles(c, cam, t, n=40, box=(3, 5, 3), at=(0, 0, 0), up=.8, size=.03, seed=1, a=.8):
    q = np.random.default_rng(seed); P = q.uniform(-1, 1, (n, 3)); sp = q.uniform(.5, 1.4, n); r = q.uniform(.3, 1.2, n) ** 2
    for i in range(n): y = ((P[i, 1] + 1) / 2 + t * up * sp[i] / (2 * box[1])) % 1 * 2 - 1; p = cam(V(*at) + V(P[i, 0] * box[0] + .08 * math.sin(t * 3 + i), y * box[1], P[i, 2] * box[2])); (p[3] > .5) and bubble(c, p, size * r[i] * p[2], a * min(1, 1.6 - abs(y) * 1.5))
def bubble(c, p, r, a=.8):
    if r < .8 or a <= 0: return
    p = (float(p[0]), float(p[1])); c.drawCircle(*p, r, paint(shader=rad((p[0] + r * .2, p[1] + r * .25), r * 1.2, (0, '#bff8ff', .05 * a), (.7, '#bff8ff', .22 * a), (1, '#ffffff', .75 * a)))); c.drawCircle(p[0] - r * .35, p[1] - r * .4, r * .2, paint('#ffffff', .9 * a))
def motes(c, cam, t, n=60, box=(4, 4, 4), at=(0, 0, 0), col='#ffe9a0', seed=3, size=.012, a=.9, up=.1):
    q = np.random.default_rng(seed); P = q.uniform(-1, 1, (n, 3)); ph = q.uniform(0, TAU, n)
    for i in range(n): p = cam(V(*at) + V(P[i, 0] * box[0] + .15 * math.sin(t * .7 + ph[i]), ((P[i, 1] + 1) / 2 + t * up / box[1] * .5) % 1 * 2 * box[1] - box[1], P[i, 2] * box[2])); k = a * (.5 + .5 * math.sin(t * 2.2 + ph[i])); (p[3] > .6) and k > .05 and glow(c, p, size * p[2] * 3.2, col, k)
def weed(c, cam, p, h, col, t, n=5, w=.05, seed=0):
    """Swaying water plants, glowing at the tips."""
    q = np.random.default_rng(seed); b = np.asarray(p, float)
    for i in range(n): x0 = (i - n / 2) * w * 2.4 + q.uniform(-.03, .03); hh = h * q.uniform(.55, 1.1); P = [b + V(x0 + .25 * u * u * math.sin(t * 1.2 + i * .7 + u * 2.5) * h * .6 + (i - n / 2) * .05 * u, hh * u, .05 * i) for u in np.linspace(0, 1, 6)]; S = cam.many(curve(P, 5)); k = np.linspace(0, 1, len(S)); c.drawPath(ribbon(S[:, :2], w * (1.05 - k) * (1 + .3 * np.sin(k * 14)) * S[:, 2] + 1), paint(shader=lin(S[0, :2], S[-1, :2], (0, dark(col, .55)), (1, lite(col, .2))))); glow(c, S[-1], w * 2.6 * S[-1, 2], lite(col, .3), .7)
def coral(c, cam, p, h, col, seed=0):
    q = np.random.default_rng(seed); p = cam(p); s = p[2] * h; b = p[:2]
    def br(a, an, ln, w, d):
        e = a + V(math.sin(an), -math.cos(an)) * ln; m = (a + e) / 2 + V(math.cos(an), math.sin(an)) * ln * q.uniform(-.12, .12); c.drawPath(ribbon(curve([a, m, e], 5), np.linspace(w, w * .72, 11)), paint(mix(col, '#2a1050', .1 * d))); c.drawCircle(float(e[0] - w * .15), float(e[1] - w * .15), float(w * .42), paint(lite(col, .55), .8))
        if d: [br(e, an + k * q.uniform(.3, .6), ln * q.uniform(.6, .8), w * .72, d - 1) for k in (-1, 1)]
    br(b, 0, s * .36, s * .075, 3)
def deep(c, t, k=0.):
    """Open water. k: 0 just under the surface, 1 far down where the city's light begins."""
    top = [('#5fe8d8', '#1b9fc8', '#1c4fa0', '#1a1f66'), ('#1d6fb0', '#2a3a9c', '#3a2088', '#6a1c80')]; a = [mix(x, y, k) for x, y in zip(*top)]; sky(c, (0, a[0]), (.3, a[1]), (.68, a[2]), (1, a[3])); rays(c, t, a=.34 * (1 - k * .75))
CITY = [(x, z, w, h, s) for x, z, w, h, s in ((0, -34, 9, 22, 1), (-10, -36, 6, 14, 0), (10.5, -35, 6.4, 15, 0), (-5.6, -30, 4, 10.5, 2), (6, -29, 4.2, 11, 3), (-15.5, -30, 5, 10, 1), (16, -30, 5, 11, 2), (-9.6, -24, 3.6, 7.4, 1), (10, -23, 3.4, 8, 0), (-3.4, -22, 2.6, 5, 2), (3.6, -21, 2.6, 5.4, 1), (-6.6, -17, 2.4, 4.6, 3), (7, -16.5, 2.4, 5, 0))]
PAL = [('#d8559a', '#ffb0c0'), ('#2f8fd0', '#a0f0f0'), ('#8a50d0', '#d8b0ff'), ('#e8883a', '#ffe0a0')]
def nagaloka(c, cam, t, y0=0., city=True, floor=True):
    """The serpents' kingdom at the bottom of the river: temple towers lit from inside, pearl lamps, coral and glowing plants."""
    hz = cam(cam.p + V(cam.f[0], 0, cam.f[2]) * 500)[1]; sky(c, (0, '#0d2a78'), (.35, '#2a3fae'), (.7, '#8a3aa8'), (1, '#ff8a80'), y0=hz - 1500, y1=hz + 60); rays(c, t, a=.17, spread=1.3)
    if floor:
        p0 = cam((0, y0, cam.p[2] - 1.1 if cam.f[2] < 0 else cam.p[2] + 1.1)); c.drawRect(skia.Rect.MakeLTRB(-50, hz - 2, W + 50, H + 2000), paint(shader=lin((0, hz), (0, max(hz + 400, H)), (0, '#e87aa0'), (.12, '#a04ab0'), (.5, '#4a34a0'), (1, '#1f2272'))))
        for i in range(12): z = -26 + i * 2.3; p = cam((0, y0, z)); p[3] > .8 and c.drawPath(oval((p[0], p[1]), p[2] * (3 + i * .1), p[2] * (3 + i * .1) * abs(p[1] - hz) / (p[2] * abs(cam.p[1] - y0) + 1e-3) * abs(cam.p[1] - y0) / p[3]), paint('#ffd9a0', .10, stroke=max(1.5, p[2] * .03)))
    if city:
        m = cam((0, 9, -40)); glow(c, m, m[2] * 24, '#ff9ac0', .75); glow(c, m, m[2] * 11, '#ffe6a0', .7)
        for x, z, w, h, s in CITY:
            p = cam((x, y0, z)); f = cl((-z - 14) / 24); a, b = PAL[(s + int(abs(x))) % 4]; h_ = mix('#7a48b8', '#c468b0', .5)
            if p[3] > 1: tower(c, float(p[0]), float(p[1]), float(p[2]), w * 1.15, h * 1.75, mix(a, h_, f * .62), mix(b, '#ff9ac0', f * .5), t, s)
        for i in range(8): x = (-1) ** i * (1.6 + i * .9); z = -30 + i * 2.2; p = cam((x, y0 + 5 + 2.4 * math.sin(i * 2.4) + .25 * math.sin(t + i), z)); p[3] > 1 and (glow(c, p, p[2] * 1.3, '#ffe9a8', .8), c.drawCircle(float(p[0]), float(p[1]), float(p[2] * .2), paint('#fffbe6')))
def garden(c, cam, t, y0=0., near=False, seeds=range(9)):
    for i in seeds: s = (-1) ** i; x = s * (1.9 + (i * .77) % 1.6); z = -4.5 + i * .55; col = ('#ff6a8a', '#ffa040', '#c060ff')[i % 3]; q = cam((x, y0, z)); (q[3] > 1.2) and ((i % 2 and coral(c, cam, (x, y0, z), .9 + .3 * (i % 3), col, i)) or (not i % 2 and weed(c, cam, (x, y0, z), 1.3 + .4 * (i % 3), ('#20d0a8', '#5a8aff')[i // 2 % 2], t, 5, .055, i)))
def cloud(c, x, y, r, col, hi, a=1., seed=0):
    q = np.random.default_rng(seed); ps = [oval((x + (i - 2.5) * r * .55, y - r * .28 * math.sin(math.pi * (i + .5) / 6) * q.uniform(.7, 1.6)), r * q.uniform(.36, .55), r * q.uniform(.26, .4)) for i in range(6)]; u = union(*ps); c.save(); c.clipRect(skia.Rect.MakeLTRB(x - r * 3, y - r * 2, x + r * 3, y + r * .12)); c.drawPath(u, paint(shader=lin((0, y - r * .8), (0, y + r * .15), (0, hi), (1, col)), a=a)); c.restore()
def tree(c, cam, p, h, t, seed=0, col='#c23a5a', hi='#ff9a5a'):
    q = np.random.default_rng(seed); p = cam(p); s = p[2] * h; b = p[:2]; sway = 6 * math.sin(t * .8 + seed); c.drawPath(ribbon(curve([b, b + V(s * .04, -s * .3), b + V(-s * .02 + sway, -s * .6)], 6), np.linspace(s * .06, s * .03, 13)), paint('#5a2a4a'))
    for i in range(9): a = i / 9 * TAU; r = s * q.uniform(.17, .24); e = b + V(math.cos(a) * s * .26 + sway, -s * .74 + math.sin(a) * s * .17); c.drawCircle(float(e[0]), float(e[1]), r, paint(shader=rad((e[0] - r * .4, e[1] - r * .5), r * 1.7, (0, hi), (.5, col), (1, dark(col, .4)))))
    for i in range(26): a, d = q.uniform(0, TAU), q.uniform(.0, .33); c.drawCircle(float(b[0] + math.cos(a) * s * d + sway), float(b[1] - s * .76 + math.sin(a) * s * d * .8), s * .016, paint('#ffe08a', .85))
def bank(c, cam, t, night=0., sun=True):
    """The pleasure camp on the river at sundown: tents, flags, red-gold trees, the Ganga behind."""
    hz = cam(cam.p + V(cam.f[0], 0, cam.f[2]) * 500)[1]; sky(c, (0, '#4a3aa8'), (.4, '#d8558a'), (.74, '#ff9a5a'), (1, '#ffe08a'), y0=hz - 1350, y1=hz)
    s = cam((3, 9, -90))
    if sun: glow(c, s, 900, '#ffd070', .8); c.drawCircle(float(s[0]), float(s[1]), 125, paint(shader=rad(s, 125, (0, '#fffbe0'), (1, '#ffe48a'))))
    for i in range(7): p = cam((-60 + i * 21 + t * .5, 34 + 15 * math.sin(i * 2.2), -110)); cloud(c, float(p[0]), float(p[1]), 110 + 40 * (i % 3), '#f0788a', '#ffd8a8', .85, i)
    for z, col, k in ((-80, '#c85a92', 0), (-60, '#9a4090', 3)): P = [cam((x, 5 + 3.5 * math.sin(x * .13 + k) + 2 * math.sin(x * .31 + k), z)) for x in range(-60, 61, 5)]; c.drawPath(poly([p[:2] for p in P] + [(W + 900, hz + 5), (-900, hz + 5)]), paint(shader=lin((0, hz - 300), (0, hz), (0, col), (1, lite(col, .4)))))
    y1 = cam((0, 0, -9))[1]; c.drawRect(skia.Rect.MakeLTRB(-100, hz - 1, W + 100, y1 + 40), paint(shader=lin((0, hz), (0, y1 + 1), (0, '#ffd890'), (.35, '#f08a90'), (1, '#5a58b8'))))
    for i in range(46): z = -70 + (i / 46) ** .6 * 60; p = cam((((i * 37) % 60 - 30) * (-z / 34) + math.sin(t * .8 + i) * .5, 0, z)); w = p[2] * (.5 + (i % 5) * .25); c.drawRoundRect(skia.Rect.MakeXYWH(float(p[0] - w / 2), float(p[1]), w, max(2, p[2] * .035)), 3, 3, paint(('#fff4c0', '#ffb8a0')[i % 2], .35 + .3 * math.sin(t * 3 + i)))
    c.drawPath(smooth([(-300, y1 + 26), (200, y1 - 6), (640, y1 + 12), (W + 300, y1 - 12), (W + 300, H + 1500), (-300, H + 1500)], True, .4), paint(shader=lin((0, y1), (0, max(H, y1 + 500)), (0, '#ffc070'), (.14, '#e88a58'), (.6, '#b04a68'), (1, '#6a2a6a'))))
    for x, z, w, a, b in ((-3.6, -7.2, 2.6, '#d8385a', '#ffcf6a'), (3.9, -7.6, 3., '#3a5ac0', '#ffe0a0')): tent(c, cam, (x, 0, z), w, a, b, t)
    [tree(c, cam, (x, 0, z), h, t, i) for i, (x, z, h) in enumerate(((-6.2, -8.2, 6), (6.6, -8.4, 5.6), (-2, -8.6, 4.2)))]
    for i in range(60): p = cam((((i * 53) % 90) / 10 - 4.5, 0, -6.5 + ((i * 29) % 60) / 10)); p[3] > .7 and c.drawPath(poly([(p[0] - p[2] * .02, p[1]), (p[0] + p[2] * .02 * math.sin(t * 2 + i), p[1] - p[2] * .09), (p[0] + p[2] * .02, p[1])]), paint(('#ffe08a', '#d8586a')[i % 2], .55))
def tent(c, cam, p, w, a, b, t):
    p = cam(p); s = p[2] * w; x, y = p[:2]; h = s * .95; top = (x, y - h * 1.25); n = 6; L = [(x - s / 2 + s * i / n, y - h * .55 + 0) for i in range(n + 1)]
    for i in range(n): c.drawPath(poly([(x - s * .46 + s * .92 * i / n, y), (x - s * .46 + s * .92 * (i + 1) / n, y), L[i + 1], L[i]]), paint(shader=lin((x - s / 2, 0), (x + s / 2, 0), (0, lite((a, b)[i % 2], .2)), (1, dark((a, b)[i % 2], .3))))); q = skia.Path(); q.moveTo(*map(float, L[i])); q.quadTo(x + (L[i][0] - x) * .35, y - h * .72, *map(float, top)); q.quadTo(x + (L[i + 1][0] - x) * .35, y - h * .72, *map(float, L[i + 1])); q.close(); c.drawPath(q, paint((b, a)[i % 2])); c.drawPath(oval(((L[i][0] + L[i + 1][0]) / 2, L[i][1]), s / n / 2, h * .06), paint((b, a)[i % 2]))
    c.drawPath(poly([(x - s * .1, y), (x, y - h * .48), (x + s * .1, y)]), paint('#3a1440')); c.drawLine(float(x), float(top[1]), float(x), float(top[1] - h * .3), paint('#ffe08a', stroke=max(2, s * .012))); f = [(x + u * s * .26, top[1] - h * .29 + math.sin(t * 5 - u * 5) * s * .02 * u) for u in np.linspace(0, 1, 7)]; c.drawPath(poly(f + [(q[0], q[1] + s * .1 * (1 - i / 7)) for i, q in list(enumerate(f))[::-1]]), paint('#ff5a4a'))
# ---- things
def laddu(c, p, r, poison=0., col='#ffa82a'):
    p = V(*p[:2]); c.drawCircle(float(p[0]), float(p[1]), float(r), paint(shader=rad((p[0] - r * .4, p[1] - r * .45), r * 1.7, (0, '#ffe48a'), (.45, col), (1, '#b8451a')))); [c.drawCircle(float(p[0] + math.cos(i * 2.4) * r * .62 * math.sqrt(i / 9)), float(p[1] + math.sin(i * 2.4) * r * .62 * math.sqrt(i / 9)), float(r * .09), paint('#ffd86a' if i % 3 else '#d8602a', .9)) for i in range(1, 10)]
    if poison: glow(c, p, r * 2.4, '#8aff5a', .75 * poison); c.drawPath(smooth([p + V(-r * .8, -r * .5), p + V(0, -r * 1.05), p + V(r * .8, -r * .5), p + V(r * .55, r * .1), p + V(r * .3, -r * .15), p + V(0, r * .35), p + V(-r * .35, -.1 * r), p + V(-r * .6, r * .05)]), paint('#7ae83a', .85 * poison))
def plate(ink, p, r, col='#ffc848', tilt=.24): ink.fill(oval(p, r, r * tilt), col, r * .5); ink.fill(oval((p[0], p[1] - r * .03), r * .8, r * tilt * .72), mix(col, '#c8742a', .5), r * .3, line=False, rim=False)
def pot(ink, p, r, col='#ffb83a', t=0., liquid='#7afff0', rot=0., g=1.):
    """A jar of the strength-giving nectar (rasa)."""
    c = ink.c; c.save(); c.translate(float(p[0]), float(p[1])); c.rotate(math.degrees(rot)); glow(c, (0, -r * .9), r * 2.6, liquid, .5 * g); ink.fill(smooth([(-r * .42, -r * .86), (-r * .98, -r * .32), (-r * .86, r * .44), (-r * .4, r * .82), (r * .4, r * .82), (r * .86, r * .44), (r * .98, -r * .32), (r * .42, -r * .86)]), col, r * 1.2); [ink.fill(oval((x * r, y * r), r * .1, r * .12), cc, r * .1, line=False) for x, y, cc in ((-.6, -.05, '#d8203c'), (-.2, .06, '#1fae7a'), (.2, .06, '#d8203c'), (.6, -.05, '#1fae7a'))]; c.drawPath(smooth([(-r * .94, .26 * r), (0, .44 * r), (.94 * r, .26 * r)], False), paint('#a8481a', .7, stroke=r * .06)); ink.fill(oval((0, -r * .9), r * .56, r * .17), lite(col, .3), r * .3); c.drawPath(oval((0, -r * .91), r * .43, r * .11), paint(liquid)); c.restore()
def splash(c, p, r, k, seed=0, col='#d8fbff', n=46):
    """A crown of water. k 0..1."""
    if not 0 < k < 1: return
    q = np.random.default_rng(seed)
    for i in range(13): a = (i / 12 - .5) * 2.4; h = r * (1.1 + .8 * math.sin(i * 7.7)) * math.sin(math.pi * min(1, k * 1.15)) ; w = r * .16; b = V(p[0] + math.sin(a) * r * (.35 + .75 * k), p[1]); e = b + V(math.sin(a) * h * .55, -h); c.drawPath(smooth([b + V(-w, 0), b * .4 + e * .6 + V(-w * .35, 0), e, b * .4 + e * .6 + V(w * .35, 0), b + V(w, 0)]), paint(shader=lin(b, e, (0, '#5ac8e8', .85), (1, col, .95)), a=1 - ease(k, .7, 1)))
    for i in range(n): a = q.uniform(-1.25, 1.25); v = r * q.uniform(1.4, 4.2); x = p[0] + math.sin(a) * v * k * .9; y = p[1] - math.cos(a) * v * k * 1.25 + 3.0 * r * k * k; c.drawCircle(float(x), float(y), float(r * q.uniform(.015, .06)), paint(col, .95 * (1 - ease(k, .75, 1))))
def burst(c, p, r, k, col='#ffe9a0', n=18, seed=0):
    """Light flying out from a point."""
    if not 0 < k < 1: return
    q = np.random.default_rng(seed); glow(c, p, r * (1 + k), col, 1 - k)
    for i in range(n): a = i / n * TAU + q.uniform(-.1, .1); l0, l1 = r * (.3 + 1.2 * eout(k)), r * (.5 + 1.75 * eout(k)) * q.uniform(.8, 1.2); w = r * .035 * (1 - k); d = V(math.cos(a), math.sin(a)); m = V(-d[1], d[0]); c.drawPath(poly([p[:2] + d * l0, p[:2] + d * (l0 + l1) / 2 + m * w, p[:2] + d * l1, p[:2] + d * (l0 + l1) / 2 - m * w]), paint(col, 1 - k * .6, mode='Screen'))
