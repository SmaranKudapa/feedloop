"""Painted places, flat and bold: hard-edged colour, thin lines, layers standing at real distances so every camera move slides them apart."""
from toon import *
L2 = '#1a2030'
def flat(c, path, col, lw=0, line=LINE, a=1.): lw and c.drawPath(path, paint(mix(col, line, .62), a, stroke=max(1.2, lw * .8))); c.drawPath(path, paint(col, a))
def horizon(cam): return float(cam(cam.p + V(cam.f[0], 0, cam.f[2]) * 500)[1])
def bands(c, q, cols, r0, dr): c.drawPaint(paint(cols[-1])); [c.drawCircle(float(q[0]), float(q[1]), float(r0 + dr * i), paint(cols[i])) for i in range(len(cols) - 2, -1, -1)]
def puff(c, x, y, r, col, hi, lw=0, seed=0, flatb=True, line=LINE):
    """A scalloped shape: cloud or treetop."""
    q = np.random.default_rng(seed); n = 9; ps = [oval((x, y), r * .85, r * .52)] + [oval((x + math.cos(a) * r * .72, y + math.sin(a) * r * .42), r * q.uniform(.26, .40), r * q.uniform(.24, .36)) for a in np.linspace(0, TAU, n, endpoint=False)]; u = union(*ps)
    if flatb: b = skia.Path(); b.addRect(skia.Rect.MakeLTRB(x - r * 2, y - r * 2, x + r * 2, y + r * .22)); u = skia.Op(u, b, skia.PathOp.kIntersect_PathOp)
    flat(c, u, col, lw, line); m = skia.Path(u); m.offset(-r * .10, -r * .14); i = skia.Op(u, m, skia.PathOp.kIntersect_PathOp); i and c.drawPath(i, paint(hi)); return u
def ray(c, p, r, n, col, a, spin=0., w=.5): [c.drawPath(poly([p[:2], p[:2] + V(math.cos(o), math.sin(o)) * r, p[:2] + V(math.cos(o + TAU / n * w), math.sin(o + TAU / n * w)) * r]), paint(col, a)) for o in (i / n * TAU + spin for i in range(n))]
def tree(c, cam, p, h, t, seed=0, col='#1f8a6a', hi='#3fb87a', fruit=None, trunk='#8a4a2e'):
    q = np.random.default_rng(seed); p = cam(p); s = float(p[2]) * h; b = p[:2]; lw = max(1.5, s * .006); sw = s * .012 * math.sin(t * 1.1 + seed); flat(c, rib(curve([b + V(0, s * .02), b + V(s * .03, -s * .3), b + V(sw, -s * .62)], 6), np.interp(np.linspace(0, 1, 13), [0, .2, 1], [s * .075, s * .045, s * .035])), trunk, lw)
    for x, y, r in ((-.20, -.62, .22), (.22, -.64, .22), (0, -.82, .27)): puff(c, float(b[0] + x * s + sw), float(b[1] + y * s), s * r, col, hi, lw, seed * 7 + int(r * 100 + x * 10), False)
    if fruit: [flat(c, oval((b[0] + q.uniform(-.34, .34) * s + sw, b[1] - s * q.uniform(.56, .94)), s * .018, s * .018), fruit, lw * .6) for _ in range(12)]
def tent(c, cam, p, w, a, b, t):
    p = cam(p); s = float(p[2]) * w; x, y = map(float, p[:2]); h = s * .95; lw = max(1.5, s * .008); top = (x, y - h * 1.3); n = 6; L = [(x - s / 2 + s * i / n, y - h * .55) for i in range(n + 1)]
    for i in range(n): flat(c, poly([(x - s * .45 + s * .9 * i / n, y), (x - s * .45 + s * .9 * (i + 1) / n, y), L[i + 1], L[i]]), (a, b)[i % 2], lw)
    for i in range(n): q = skia.Path(); q.moveTo(*L[i]); q.quadTo(x + (L[i][0] - x) * .35, y - h * .74, *top); q.quadTo(x + (L[i + 1][0] - x) * .35, y - h * .74, *L[i + 1]); q.close(); flat(c, q, (b, a)[i % 2], lw)
    for i in range(n): flat(c, oval(((L[i][0] + L[i + 1][0]) / 2, L[i][1]), s / n / 2, h * .065), (b, a)[i % 2], lw)
    flat(c, poly([(x - s * .1, y), (x, y - h * .48), (x + s * .1, y)]), '#4a1a30', lw); f = [(x + u * s * .26, top[1] - h * .27 + math.sin(t * 5 - u * 5) * s * .02 * u) for u in np.linspace(0, 1, 7)]; c.drawLine(x, top[1], x, top[1] - h * .3, paint(LINE, stroke=lw * 2.4)); flat(c, poly(f + [(q[0], q[1] + s * .1 * (1 - i / 7)) for i, q in list(enumerate(f))[::-1]]), '#e8322a', lw)
def bank(c, cam, t, sun=(3., 7., -90)):
    """The pleasure camp on the Ganga: a low sun, teal hills, striped tents."""
    hz = horizon(cam); s = cam(sun); k = s[2] / 14; bands(c, s, ['#fffbe0', '#ffe98a', '#ffd35c', '#ffbf4c', '#ffa845', '#fb8f42', '#ee7440'], 130 * k, 190 * k); ray(c, s, 3000, 14, '#fff2b0', .13, t * .05)
    for i in range(9 if WIDE else 5): p = cam((-62 + i * 30 - 60 * WIDE + t * .8, 25 + 12 * math.sin(i * 2.2), -110)); puff(c, float(p[0]), float(p[1]), (13 + 4 * (i % 3)) * p[2], '#ffdf9a', '#fff6d8', 0, i)
    for z, col, k, h in ((-80, '#5fb8a4', 0, 6), (-62, '#2f9490', 3, 4)): P = [cam((x, h + 3.5 * math.sin(x * .13 + k) + 1.6 * math.sin(x * .31 + k), z)) for x in range(*((-140, 141, 4) if WIDE else (-60, 61, 4)))]; c.drawPath(poly([p[:2] for p in P] + [(W + 900, hz + 5), (-900, hz + 5)]), paint(col))
    y1 = float(cam((0, 0, -9))[1]); c.drawRect(skia.Rect.MakeLTRB(-200, hz - 1, W + 200, y1 + 60), paint('#2bb0ba')); sx = float(s[0]); c.drawPath(poly([(sx - 60, hz), (sx + 60, hz), (sx + 190, y1 + 40), (sx - 190, y1 + 40)]), paint('#ffe9a0', .55))
    for i in range(80 if WIDE else 40): z = -70 + (i / (80 if WIDE else 40)) ** .6 * 60; p = cam((((i * 37) % 60 - 30) * (-z / (16 if WIDE else 34)) + math.sin(t * .8 + i) * .5, 0, z)); w = float(p[2]) * (.5 + (i % 5) * .25); c.drawRoundRect(skia.Rect.MakeXYWH(float(p[0]) - w / 2, float(p[1]), w, max(2, float(p[2]) * .045)), 4, 4, paint(('#d8fff4', '#0f8494')[i % 2], .75))
    edge = [(-300, y1 + 26), (200, y1 - 6), (640, y1 + 12), (W + 300, y1 - 12)]; c.drawPath(smooth([(x, y - 9) for x, y in edge] + [(W + 300, H + 1500), (-300, H + 1500)], True, .4), paint('#fff4c8')); c.drawPath(smooth(edge + [(W + 300, H + 1500), (-300, H + 1500)], True, .4), paint('#f0bd5e'))
    for z, col, a in ((-6.2, '#8cc05a', .35), (-3.4, '#7ab04e', .9), (-1.3, '#5f9c48', 2.1)): P = [cam((x, 0, z + .28 * math.sin(x * 1.3 + a))) for x in np.linspace(*((-30, 30, 101) if WIDE else (-9, 9, 31)))]; c.drawPath(poly([p[:2] for p in P] + [(W + 900, H + 1500), (-900, H + 1500)]), paint(col))
    for x, z, w, a, b in (((-14.5, -8.4, 2.8, '#2f8f86', '#ffe9a8'), (-9.4, -7.8, 2.4, '#8a4aa0', '#fff0c0'), (10.2, -7.9, 2.7, '#e8432e', '#fff0c0'), (15.4, -8.4, 2.5, '#e8a82e', '#fff6d8')) if WIDE else ()) + ((-3.7, -7.0, 2.6, '#e8432e', '#fff0c0'), (4.0, -7.4, 3., '#2f6fb0', '#ffe9a8')): tent(c, cam, (x, 0, z), w, a, b, t)
    [tree(c, cam, (x, 0, z), h, t, i, fruit=f) for i, (x, z, h, f) in enumerate((((-12.2, -8.8, 5.4, None), (-17.5, -8.9, 6.2, '#ffb52a'), (12.6, -8.8, 5.8, None), (18., -8.9, 6, None)) if WIDE else ()) + ((-6.4, -8.2, 6, None), (6.9, -8.4, 5.6, '#ffb52a'), (-1.9, -8.6, 4.0, None)))]
    for i in range(120 if WIDE else 60):
        p = cam(((((i * 53) % 90) / 10 - 4.5) * (2.4 if WIDE else 1), 0, -6.5 + ((i * 29) % 66) / 10)); g = float(p[2]) * .05
        if p[3] > .7: x, y = map(float, p[:2]); b = math.sin(t * 2 + i) * g * .25; [c.drawLine(x + k * g * .35, y, x + k * g * .9 + b, y - g * (1.5 - abs(k) * .4), paint('#3f7d3c', stroke=max(2, g * .22))) for k in (-1, 0, 1)]; i % 6 == 0 and (c.drawCircle(x + b, y - g * 1.7, g * .42, paint('#fff6dc')), c.drawCircle(x + b, y - g * 1.7, g * .17, paint('#ffb52a')))
def deep(c, t, k=0., cam=None):
    """Open water in flat rings of colour, light from above, fish and weed at the edges. k: how far down."""
    a = ['#8ff0dc', '#4fd6d0', '#27b4c4', '#178fb0', '#126c98', '#10507e', '#0e3a64']; b = ['#2f9fb0', '#1c809e', '#146488', '#104c70', '#0d3a5a', '#0b2c48', '#091f38']; bands(c, (560, -260), [mix(x, y, k) for x, y in zip(a, b)], 420, 330)
    for i in range(6): o = -.42 + i * .17 + .03 * math.sin(t * .6 + i * 2); w = .035 + .02 * (i % 2); c.drawPath(poly([(560 + 700 * o, -100), (600 + 700 * o, -100), (560 + math.sin(o * 1.35 + w) * 2300, 2100), (560 + math.sin(o * 1.35 - w) * 2300, 2100)]), paint('#eafff4', .10 * (1 - .6 * k)))
def fishes(c, cam, t, n=9, seed=2, box=(3, 2.4, 2), at=(0, 0, -3), cols=('#ffb52a', '#ff6a3a', '#ffe07a')):
    q = np.random.default_rng(seed)
    for i in range(n): d = 1 if i % 2 else -1; x = ((q.uniform(-1, 1) + d * t * .16 * q.uniform(.7, 1.3) + 1) % 2 - 1) * box[0]; p = cam(V(*at) + V(x, q.uniform(-1, 1) * box[1] + .08 * math.sin(t * 2 + i), q.uniform(-1, 1) * box[2])); r = float(p[2]) * q.uniform(.07, .14); (p[3] > .8) and fish(c, p[:2], r, d, t + i, cols[i % 3])
def fish(c, p, r, d, t, col): w = math.sin(t * 9) * r * .22; x, y = map(float, p); lw = max(1.2, r * .07); flat(c, smooth([(x - d * r * .7, y), (x - d * r * 1.45, y - r * .5 + w), (x - d * r * 1.25, y + w), (x - d * r * 1.45, y + r * .5 + w)], True, .4), col, lw); flat(c, smooth([(x + d * r, y), (x, y - r * .55), (x - d * r * .85, y), (x, y + r * .5)]), col, lw); c.drawCircle(x + d * r * .55, y - r * .1, r * .17, paint('#fffdf4')); c.drawCircle(x + d * r * .60, y - r * .1, r * .09, paint(LINE))
def bubble(c, p, r, a=.9):
    if r < 1 or a <= 0: return
    x, y = float(p[0]), float(p[1]); c.drawCircle(x, y, r, paint('#d8fff8', .22 * a)); c.drawCircle(x, y, r, paint('#f2fffc', a, stroke=max(1.6, r * .11))); c.drawPath(smooth([(x - r * .55, y - r * .1), (x - r * .45, y - r * .45), (x - r * .1, y - r * .58)], False), paint('#ffffff', a, stroke=max(1.5, r * .16)))
def bubbles(c, cam, t, n=30, box=(3, 5, 3), at=(0, 0, 0), up=.8, size=.045, seed=1, a=.85):
    q = np.random.default_rng(seed); P = q.uniform(-1, 1, (n, 3)); sp = q.uniform(.5, 1.4, n); r = q.uniform(.3, 1.2, n) ** 2
    for i in range(n): y = ((P[i, 1] + 1) / 2 + t * up * sp[i] / (2 * box[1])) % 1 * 2 - 1; p = cam(V(*at) + V(P[i, 0] * box[0] + .08 * math.sin(t * 3 + i), y * box[1], P[i, 2] * box[2])); (p[3] > .5) and bubble(c, p, size * r[i] * float(p[2]), a * min(1, 1.6 - abs(y) * 1.5))
def coil(c, x, y, s, w, h, col, bel, t=0, seed=0, face=True):
    """A tower that is a coiled serpent, windows glowing between its scales, its head keeping watch on top."""
    w, h = w * s, h * s; n = 5 + seed % 2; hh = h * .74 / n; lw = max(1.4, w * .012); yy = y
    for i in range(n):
        ww = w * (1 - .60 * i / n); o = ww * .05 * (1 if (i + seed) % 2 else -1); b = skia.Path(); b.addRoundRect(skia.Rect.MakeLTRB(x - ww / 2 + o, yy - hh * 1.12, x + ww / 2 + o, yy), hh * .55, hh * .55); flat(c, b, col, lw, L2); c.save(); c.clipPath(b, True); c.drawPath(oval((x + o, yy + hh * .16), ww * .62, hh * .42), paint(bel)); c.drawRect(skia.Rect.MakeLTRB(x + ww * .26 + o, yy - hh * 2, x + ww, yy), paint(L2, .16)); c.restore(); m = max(1, 4 - i * 3 // n - (i > 2))
        for j in range(m): wx = x + o + (j - (m - 1) / 2) * ww * .22; r = hh * .15; q = skia.Path(); q.moveTo(wx - r, yy - hh * .34); q.lineTo(wx - r, yy - hh * .66); q.quadTo(wx, yy - hh * 1.06, wx + r, yy - hh * .66); q.lineTo(wx + r, yy - hh * .34); q.close(); flat(c, q, mix('#ffe06a', '#fff6c8', .5 + .5 * math.sin(t * 2.3 + i * 2 + j + seed)), lw * .8, L2)
        yy -= hh * 1.0
    if face:
        r = w * .19; q = lambda a, b: (x + a * r, yy - (b + 1.1) * r); flat(c, smooth([q(-.5, -1.4), q(-1.3, -.4), q(-1.35, .7), q(-.7, 1.45), q(0, 1.6), q(.7, 1.45), q(1.35, .7), q(1.3, -.4), q(.5, -1.4)]), col, lw, L2); c.drawPath(smooth([q(-.35, -1.3), q(-.9, -.3), q(-.95, .6), q(0, 1.1), q(.95, .6), q(.9, -.3), q(.35, -1.3)]), paint(bel)); flat(c, smooth([q(-.55, .75), q(-.72, .1), q(-.45, -.45), q(0, -.62), q(.45, -.45), q(.72, .1), q(.55, .75), q(0, .95)]), col, lw, L2); [c.drawPath(oval(q(k * .30, .22), r * .15, r * .19), paint('#ffe06a')) for k in (-1, 1)]; c.drawCircle(*map(float, q(0, 1.95)), r * .24, paint('#fff6c8')); glow(c, q(0, 1.95), r * 1.6, '#ffe06a', .55)
CITY = [(x, z, w, h, s) for x, z, w, h, s in ((-10.5, -36, 6, 21, 0), (11, -35, 6.4, 23, 1), (-16, -31, 5, 15, 1), (16.5, -31, 5, 16, 0), (-6.3, -29, 3.8, 12.5, 2), (6.6, -28, 4., 13.5, 3), (-10.4, -23, 3.4, 9, 1), (10.6, -22, 3.4, 10, 0), (-4.6, -20, 2.4, 6.4, 0), (4.9, -19, 2.4, 6.8, 3))]
CITY_SIDES = [(-45, -40, 6, 17, 1), (-36, -37, 6.4, 22, 0), (46, -40, 6, 18, 0), (37, -37, 6.2, 21, 1), (-27, -34, 5.4, 18, 2), (28, -34, 5.4, 17, 3), (-21.5, -29, 4.4, 12, 3), (22.5, -28.5, 4.4, 13, 2), (-16.5, -23.5, 3.4, 9, 0), (17, -23, 3.4, 8.6, 1), (-11.2, -17.5, 2.4, 6, 3), (11.4, -17, 2.4, 6.4, 2)]  # the same city, seen wide
PAL = [('#ef6a48', '#ffd9a0'), ('#f0b030', '#fff0b8'), ('#2aa890', '#d8f8d0'), ('#f4e2b8', '#fff8e0')]
def gate(c, cam, t, y0, eye=1., look=0.):
    """The palace: a stone cobra as tall as a mountain, a lit doorway under its hood."""
    p = cam((0, y0, -40)); s = float(p[2]); x, y = float(p[0]), float(p[1]); q = lambda a, b: (x + a * s, y - b * s); lw = max(2, s * .10); col, bel = '#18907e', '#ffe2a0'
    flat(c, smooth([q(-3.4, -1), q(-3.6, 8), q(-9.2, 13), q(-10.2, 21), q(-6.5, 27.5), q(0, 29.4), q(6.5, 27.5), q(10.2, 21), q(9.2, 13), q(3.6, 8), q(3.4, -1)]), col, lw, L2); c.drawPath(smooth([q(-2.0, 5), q(-6.8, 13.5), q(-7.6, 20.5), q(0, 26.6), q(7.6, 20.5), q(6.8, 13.5), q(2.0, 5)]), paint(bel)); [c.drawPath(smooth([q(-a, b), q(0, b - 1.1), q(a, b)], False), paint('#d8a050', stroke=lw * .8)) for a, b in ((3.4, 7.6), (4.8, 10), (6.2, 12.4))]
    for k in (-1, 1): [c.drawCircle(*q(k * 5.3, 21), r * s, paint(cc)) for r, cc in ((1.7, '#18907e'), (1.05, '#ffe2a0'), (.55, '#e8432e'))]
    flat(c, smooth([q(-3.3, 23.6), q(-4.1, 19.6), q(-2.7, 16.2), q(0, 14.9), q(2.7, 16.2), q(4.1, 19.6), q(3.3, 23.6), q(0, 24.8)]), col, lw, L2); [(flat(c, oval(q(k * 1.75, 20.4), .95 * s, max(.06, 1.15 * eye) * s), '#fff3a8' if eye > .1 else '#0c4a44', lw * .7, L2), eye > .1 and (c.drawPath(oval(q(k * 1.75 + look * .5, 20.4), .24 * s, .95 * s * eye), paint(L2)), glow(c, q(k * 1.75, 20.4), (3.6 + 3 * max(0, eye - 1)) * s, '#ffe06a', (.55 + .15 * math.sin(t * 2)) * min(1, eye)))) for k in (-1, 1)]; flat(c, poly([q(-.55, 25.8), q(0, 29.0), q(.55, 25.8), q(0, 24.4)]), '#e8432e', lw * .6, L2)
    d = skia.Path(); d.moveTo(*q(-2.2, -.5)); d.lineTo(*q(-2.2, 4.4)); d.quadTo(*q(0, 9.0), *q(2.2, 4.4)); d.lineTo(*q(2.2, -.5)); d.close(); flat(c, d, '#ffe58a', lw, L2); glow(c, q(0, 3), 9 * s, '#ffd35c', .6)
def lotus(c, cam, p, r, t, i=0, col='#ff8f6a'):
    p = cam(p); s = float(p[2]) * r; x, y = float(p[0]), float(p[1]); lw = max(1.2, s * .05)
    if p[3] < .6: return
    glow(c, (x, y - s * .5), s * 3, '#ffe08a', .5 + .12 * math.sin(t * 2.4 + i)); [flat(c, smooth([(x + math.sin(a) * s * .1, y), (x + math.sin(a - .30) * s * .85, y - math.cos(a - .30) * s * .7), (x + math.sin(a) * s * 1.35, y - math.cos(a) * s * 1.15), (x + math.sin(a + .30) * s * .85, y - math.cos(a + .30) * s * .7)], True, .5), mix(col, '#fff0d8', .16 * j), lw, L2) for j, a in enumerate((-1.25, 1.25, -.66, .66, 0))]; c.drawCircle(x, y - s * .30, s * .26, paint('#fff6c0'))
def weed(c, cam, p, h, col, t, n=5, w=.06, seed=0):
    q = np.random.default_rng(seed); b = np.asarray(p, float)
    for i in range(n): x0 = (i - n / 2) * w * 2.6; hh = h * q.uniform(.55, 1.1); S = cam.many(curve([b + V(x0 + .30 * u * u * math.sin(t * 1.3 + i * .7 + u * 2.5) * h * .5, hh * u, .05 * i) for u in np.linspace(0, 1, 6)], 5)); k = np.linspace(0, 1, len(S)); s = float(S[0, 2]); flat(c, rib(S[:, :2], w * (1.1 - k) * (1 + .35 * np.sin(k * 16)) * s + 1), (col, lite(col, .22))[i % 2], max(1.2, s * .008), L2)
def nagaloka(c, cam, t, y0=0., city=True, floor=True, eye=1., look=0.):
    """The serpents' kingdom at the bottom of the river: coiled towers, the cobra palace, lotus lamps."""
    hz = horizon(cam); m = cam((0, 13, -60)); bands(c, m, ['#ffe9a0', '#f8c86a', '#7cc49a', '#2f9f98', '#1a7a88', '#125a74', '#0d4060', '#0a2c4c'], 9 * m[2], 5.2 * m[2]); ray(c, m, 2600, 16, '#fff2b0', .08, t * .04)
    if floor:
        c.drawRect(skia.Rect.MakeLTRB(-50, hz - 1, W + 50, H + 2500), paint('#0f5a68'))
        for z, col in ((-26, '#13707a'), (-13, '#178488'), (-6, '#1c958f'), (-2.6, '#23a596')): P = [cam((x, y0, z + .5 * math.sin(x * .8 + z))) for x in np.linspace(*((-60, 60, 95) if WIDE else (-26, 26, 41)))]; c.drawPath(poly([p[:2] for p in P] + [(W + 900, H + 2500), (-900, H + 2500)]), paint(col))
        for i in range(34): p = cam((((i * 47) % 100) / 9 - 5.5, y0, -11 + ((i * 31) % 100) / 8.2)); s = float(p[2]); p[3] > 4.2 and c.drawPath(oval(p[:2], s * .16, s * .16 * min(.5, abs(cam.p[1] - y0) / p[3])), paint(('#0f7a80', '#7ed8b8')[i % 2], .55))
    if city:
        gate(c, cam, t, y0, eye, look)
        for x, z, w, h, s in CITY + (CITY_SIDES if WIDE else []):
            p = cam((x, y0, z))
            if p[3] > 1: a, b = PAL[(s + int(abs(x))) % 4]; f = cl((-z - 15) / 26) * .42; coil(c, float(p[0]), float(p[1]), float(p[2]), w * 1.25, h, mix(a, '#4fae9c', f), mix(b, '#a8d8b0', f), t, s)
        for i in range(8): x = (-1) ** i * (1.9 + i * .95); z = -30 + i * 2.7; p = cam((x, y0 + 4.6 + 2.2 * math.sin(i * 2.4) + .25 * math.sin(t + i), z)); s = float(p[2]); p[3] > 1 and (glow(c, p, s * 1.2, '#ffe28a', .7), c.drawCircle(float(p[0]), float(p[1]), s * .24, paint('#fff6c8')))
def garden(c, cam, t, y0=0.):
    for i in range(26 if WIDE else 10): s = (-1) ** i; x = s * (2.1 + (i * .77) % 1.5 + (i // 10) * 2.1); z = -5.2 + i % 10 * .55; q = cam((x, y0, z)); (q[3] > 1.3) and ((i % 3 == 0 and lotus(c, cam, (x, y0, z), .24, t, i)) or (i % 3 == 1 and weed(c, cam, (x, y0, z), 1.2 + .4 * (i % 4), ('#3fc48a', '#e8a83a')[i // 3 % 2], t, 4, .06, i)) or (i % 3 == 2 and coral(c, cam, (x, y0, z), .9 + .25 * (i % 2), ('#ef6a48', '#ffb84a')[i // 3 % 2], i)))
def coral(c, cam, p, h, col, seed=0):
    q = np.random.default_rng(seed); p = cam(p); s = float(p[2]) * h; ps = []
    def br(a, an, ln, w, d):
        e = a + V(math.sin(an), -math.cos(an)) * ln; m = (a + e) / 2 + V(math.cos(an), math.sin(an)) * ln * q.uniform(-.12, .12); ps.append(rib(curve([a, m, e], 4), np.linspace(w, w * .8, 9)))
        if d: [br(e, an + k * q.uniform(.35, .6), ln * q.uniform(.6, .8), w * .78, d - 1) for k in (-1, 1)]
    br(p[:2], 0, s * .36, s * .07, 2); flat(c, union(*ps), col, max(1.3, s * .012), L2)
def motes(c, cam, t, n=40, box=(4, 4, 4), at=(0, 0, 0), col='#fff0a8', seed=3, size=.014, a=.9, up=.1):
    q = np.random.default_rng(seed); P = q.uniform(-1, 1, (n, 3)); ph = q.uniform(0, TAU, n)
    for i in range(n): p = cam(V(*at) + V(P[i, 0] * box[0] + .15 * math.sin(t * .7 + ph[i]), ((P[i, 1] + 1) / 2 + t * up / box[1] * .5) % 1 * 2 * box[1] - box[1], P[i, 2] * box[2])); k = a * (.5 + .5 * math.sin(t * 2.2 + ph[i])); (p[3] > .6) and k > .1 and star(c, p[:2], size * float(p[2]) * 1.6 * k, col, 4, .35)
# ---- things and effects
def star(c, p, r, col, n=5, dip=.45, rot=0., lw=0): flat(c, poly([(p[0] + math.cos(rot - math.pi / 2 + j * math.pi / n) * r * (1 if j % 2 == 0 else dip), p[1] + math.sin(rot - math.pi / 2 + j * math.pi / n) * r * (1 if j % 2 == 0 else dip)) for j in range(2 * n)]), col, lw)
def laddu(pen, p, r, poison=0.):
    lw = max(2, r * .10); c = pen.c; p = V(*p[:2]); pen.shape(oval(p, r, r), '#ffae2e', lw, r * .34); [c.drawCircle(float(p[0] + math.cos(i * 2.4) * r * .66 * math.sqrt(i / 9)), float(p[1] + math.sin(i * 2.4) * r * .66 * math.sqrt(i / 9)), r * .10, paint('#ffe08a' if i % 2 else '#d86a1e')) for i in range(1, 10)]
    if poison > .05: q = skia.Path(); flat(c, smooth([p + V(-r * .95, -r * .25), p + V(-r * .5, -r * .92), p + V(0, -r * 1.06), p + V(r * .5, -r * .92), p + V(r * .95, -r * .25), p + V(r * .62, r * (-.1 + .5 * poison)), p + V(r * .32, -r * .22), p + V(r * .02, r * (-.1 + .75 * poison)), p + V(-r * .32, -r * .2), p + V(-r * .62, r * (-.1 + .4 * poison))]), '#8ae03a', lw * .8); c.drawCircle(float(p[0] - r * .3), float(p[1] - r * .62), r * .12, paint('#f0ffc0'))
def fruit(pen, p, r): pen.shape(oval(p, r, r * .95), '#ffb52a', max(2, r * .11), r * .3); pen.shape(smooth([(p[0], p[1] - r * .9), (p[0] + r * .6, p[1] - r * 1.6), (p[0] + r * 1.0, p[1] - r * 1.1)]), '#4fae4a', max(1.5, r * .08))
def plate(pen, p, r, col='#ffc428', tilt=.24, lw=None): lw = lw or max(2.2, r * .035); pen.shape(smooth([(p[0] - r, p[1]), (p[0] - r * .7, p[1] - r * tilt * .8), (p[0], p[1] - r * tilt), (p[0] + r * .7, p[1] - r * tilt * .8), (p[0] + r, p[1]), (p[0] + r * .6, p[1] + r * tilt * 1.05), (p[0], p[1] + r * tilt * 1.35), (p[0] - r * .6, p[1] + r * tilt * 1.05)], True, .5), col, lw, r * .07); flat(pen.c, oval((p[0], p[1] - r * .01), r * .80, r * tilt * .70), mix(col, '#8a3a1a', .28), lw * .6)
def pot(pen, p, r, rot=0., full=True, col='#f0a81e'):
    """A jar of rasa, the drink that gives strength."""
    c = pen.c; lw = max(2.5, r * .065); c.save(); c.translate(float(p[0]), float(p[1])); c.rotate(math.degrees(rot)); full and glow(c, (0, -r * .9), r * 2.0, '#8afff0', .5)
    def inner(c): c.drawPath(poly([(-r * 2, -r * .02), (r * 2, -r * .02), (r * 2, r * .34), (-r * 2, r * .34)]), paint('#e8432e')); [c.drawPath(poly([(x * r, r * .04), ((x + .14) * r, r * .16), (x * r, r * .28), ((x - .14) * r, r * .16)]), paint('#ffe9a8')) for x in np.arange(-.9, .95, .30)]
    pen.shape(smooth([(-r * .40, -r * .86), (-r * .98, -r * .28), (-r * .84, r * .50), (-r * .38, r * .86), (r * .38, r * .86), (r * .84, r * .50), (r * .98, -r * .28), (r * .40, -r * .86)]), col, lw, r * .16, inner); pen.shape(oval((0, -r * .90), r * .58, r * .19), lite(col, .25), lw, 0); flat(c, oval((0, -r * .91), r * .42, r * .11), '#5af0e0' if full else '#5a2a1e', lw * .5); c.restore()
def splash(c, p, r, k, seed=0, n=30):
    if not 0 < k < 1: return
    q = np.random.default_rng(seed); g = math.sin(math.pi * min(1, k * 1.12)); ps = []
    for i in range(9): a = (i / 8 - .5) * 2.3; h = r * (1.2 + .8 * math.sin(i * 7.7)) * g; w = r * .22; b = V(p[0] + math.sin(a) * r * (.4 + .7 * k), p[1]); e = b + V(math.sin(a) * h * .6, -h); ps.append(smooth([b + V(-w, r * .1), b * .4 + e * .6 + V(-w * .4, 0), e, b * .4 + e * .6 + V(w * .4, 0), b + V(w, r * .1)]))
    u = union(*ps); flat(c, u, '#58d0dc', r * .018); m = skia.Path(u); m.offset(-r * .05, -r * .02); i = skia.Op(u, m, skia.PathOp.kIntersect_PathOp); i and c.drawPath(i, paint('#c8fff4'))
    for i in range(n if k > .15 else 0): a = q.uniform(-1.25, 1.25); v = r * q.uniform(1.4, 4.2); x = p[0] + math.sin(a) * v * k * .9; y = p[1] - math.cos(a) * v * k * 1.25 + 3.0 * r * k * k; flat(c, oval((x, y), r * .05 * q.uniform(.5, 1.4), r * .06 * q.uniform(.5, 1.4)), '#c8fff4', r * .012)
def burst(c, p, r, k, col='#fff0a0', n=12, seed=0, line=0):
    """A cartoon hit: a spiky flash, then flying lines."""
    if not 0 < k < 1: return
    q = np.random.default_rng(seed); k < .6 and (glow(c, p, r * (1.1 + 1.6 * k), '#ffb04a', .9 * (1 - k / .6)), glow(c, p, r * (.6 + .8 * k), '#fffbe0', 1 - k / .6))
    for i in range(n): a = i / n * TAU + q.uniform(-.12, .12); l0, l1 = r * (.45 + 1.2 * eout(k)), r * (.7 + 1.5 * eout(k)); d = V(math.cos(a), math.sin(a)); w = r * .028 * (1 - k); m = perp(d); c.drawPath(poly([p[:2] + d * l0 + m * w, p[:2] + d * l1, p[:2] + d * l0 - m * w]), paint(col, 1 - k * .5))
def dust(c, p, r, k, n=4):
    if not 0 < k < 1: return
    for s in (-1, 1):
        for i in range(n): x = float(p[0] + s * r * (.5 + 1.5 * eout(k) * (1 - i * .16))); y = float(p[1] - r * .25 * i * k); flat(c, oval((x, y), r * .30 * (1 - k * .8), r * .26 * (1 - k * .8)), '#f4e2c0', 0, LINE, .55 * (1 - k))
def shadow(c, cam, x, z, r=.30, y=0., a=.28, col='#1a2a30'): p = cam((x, y, z)); c.drawPath(oval(p[:2], r * p[2], r * p[2] * .20), paint(col, a))
dual(globals())
