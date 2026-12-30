"""Places for the three epics, painted like places.py: flat bold colour, light from one side, layers at real distances so camera moves slide them apart.
Each: world(c, cam, t, mood='day', ...). The ground is y=0; people stand around z=0; everything big is far behind (z negative).
moods: dawn day gold dusk night storm fire"""
from places import *
from props import flame, fire, lightning
MOODS = {  # sky rings from the sun outwards, sun, far hills, near hills, light on ground
    'dawn': (['#fff8e0', '#ffe0a8', '#ffc08a', '#f89a88', '#d87a9a', '#9a68a8', '#6a5aa0'], '#fff6d8', '#a878a8', '#7a5a98', 0),
    'day': (['#fffef0', '#dff8f0', '#b0ecec', '#80d8e4', '#58c0dc', '#3aa4d0', '#2a88c0'], '#fffbe0', '#7ac0b8', '#3f9a94', 0),
    'gold': (['#fffbe0', '#ffe98a', '#ffd35c', '#ffbf4c', '#ffa845', '#fb8f42', '#ee7440'], '#fff6c8', '#e0a060', '#b87a4a', 0),
    'dusk': (['#fff0c0', '#ffb86a', '#f8864a', '#dc5a4e', '#a8406a', '#6a3272', '#3a2560'], '#ffe0a0', '#7a3a68', '#4a2858', .25),
    'night': (['#f4f8ff', '#a8c4f0', '#5a80c8', '#3a5aa4', '#28408a', '#1a2c6c', '#101c4c'], '#f8fbff', '#28407a', '#182a5a', .5),
    'storm': (['#c8d8dc', '#8aa4b0', '#64808e', '#4a6474', '#364c5e', '#26384a', '#182636'], '#dce8ec', '#3a4c5c', '#26343f', .4),
    'fire': (['#fff4b0', '#ffc04a', '#ff8a2a', '#e0501e', '#a82a1e', '#661424', '#2e0a20'], '#fff0b0', '#6a1a28', '#3a0e20', .3)}
def shade(mood, col): k = MOODS[mood][4]; return mix(col, dict(dusk='#4a1f58', night='#14235a', storm='#1f3040', fire='#4a1020').get(mood, '#ffffff'), k) if k else col
# ---- the places go all the way round: look from any side, circle, stand anywhere near the middle; everything keeps its spot on the ground
def heading(cam): return math.atan2(float(cam.f[0]), float(cam.f[2]))
def around(cam, n=60, wide=1.45): return np.linspace(heading(cam) - wide, heading(cam) + wide, n)
def polar(a, r, y=0.): return V(math.sin(a) * r, y, math.cos(a) * r)
def in_the_way(cam, x, z, room=2.4):
    """Something tall at (x, z) between us and the middle of the stage, or right in front of the lens."""
    d = V(x - cam.p[0], z - cam.p[2]); f = V(cam.f[0], cam.f[2]); f = f / (np.linalg.norm(f) + 1e-9); a = d @ f; b = abs(d @ V(-f[1], f[0])); return a < 1.2 or (a < math.hypot(cam.p[0], cam.p[2]) + 1.5 and b < room)
def floor(c, cam, col, P): q = cam.poly(P); q and c.drawPath(q, paint(col))
def disc(r, seed=0, wob=.08, y=0., n=72, x=0., z=0.): return [V(x, 0, z) + polar(a, r * (1 + wob * math.sin(a * 3 + seed) + wob * .6 * math.sin(a * 7 + seed * 2.3)), y) for a in np.linspace(0, TAU, n, endpoint=False)]
def sky(c, cam, t, mood='day', sun=(6., 22., -120), rays=True, clouds=6, stars=True, seed=0):
    """The sky alone (also the whole background of a flying shot)."""
    cols, sc, _, _, k = MOODS[mood]; D = np.asarray(sun, float); far = float(np.linalg.norm(D)); u = D / far; q3 = cam.dir(u); fr = -q3[2]; an = math.acos(cl(fr, -1, 1)); m = V(q3[0], q3[1]); m = m / (np.linalg.norm(m) + 1e-9); s = V(W / 2, H / 2) + m * cam.k * (math.tan(an) if an < 1.2 else math.tan(1.2) + (an - 1.2) * 7); s = V(s[0], s[1], cam.k / far, far); z = max(30., cam.k / far); r = z * (5.5 if mood != 'night' else 4.); bands(c, s, cols, r * 1.1, r * 1.65); q = np.random.default_rng(seed + 5)
    if mood == 'night' and stars:
        for i in range(260): p = cam(polar(q.uniform(0, TAU), 190, 0) + V(0, 4 + 170 * q.uniform() ** 1.5, 0)); a = .35 + .5 * abs(math.sin(t * 1.3 + i)); p[3] > 20 and c.drawCircle(float(p[0]), float(p[1]), 1.2 + 2.2 * q.uniform(), paint('#f4f8ff', a))
    rays and fr > -.2 and mood not in ('storm', 'night') and ray(c, s, 9000, 14, sc, .11, t * .04); glow(c, s, r * 2.0, sc, .7); mood != 'storm' and c.drawCircle(float(s[0]), float(s[1]), float(r * .72), paint(sc))
    hi, lo = (lite(cols[1], .35), mix(cols[3], cols[2], .4)) if mood != 'storm' else ('#6a7f8c', '#3f5260')
    for i in range(clouds * 3): p = cam(polar((i + q.uniform(-.35, .35)) / max(1, clouds * 3) * TAU + t * .004 * (1 + i % 3), 135, 14 + q.uniform(0, 44))); p[3] > 25 and puff(c, float(p[0]), float(p[1]), float((7 + 6 * q.uniform()) * p[2]), lo, hi, 0, i + seed)
def cloudsea(c, cam, t, mood='day', y=-6, speed=0., n=26, seed=2):
    """Clouds to fly over: they stream past at speed (m/s)."""
    n = n * 2 if WIDE else n; cols = MOODS[mood][0]; q = np.random.default_rng(seed); L = []
    for i in range(n): x, z = q.uniform(-42, 42) * (1.9 if WIDE else 1), -(((q.uniform(0, 90) - speed * t) % 90) + 4); L.append((z, x, q.uniform(2.5, 6), i))
    for z, x, r, i in sorted(L): p = cam((x, y + r * .15, z)); (p[3] > 3.5) and puff(c, float(p[0]), float(p[1]), float(r * p[2]), mix(cols[2], cols[4], .35), lite(cols[1], .4), 0, i, False)
def hills(c, cam, mood='day', seed=0, far=-85, near=-60, h=(9, 6)):
    _, _, a, b, _ = MOODS[mood]; A = around(cam, 90)
    for z, col, k, hh in ((far, a, seed, h[0]), (near, b, seed + 3, h[1])):
        P = np.array([polar(q, -z, hh * (.55 + .30 * math.sin(q * 9 + k) + .22 * math.sin(q * 22 + k * 2))) for q in A]); B = np.array([polar(q, -z, -.6) for q in A]); c.drawPath(poly([p[:2] for p in cam.many(P)] + [p[:2] for p in cam.many(B)[::-1]]), paint(col))
def peaks(c, cam, mood='day', seed=0, z=-95, h=34, n=6, snow=True):
    """Himalaya."""
    N = round(TAU * -z / 26); q = np.random.default_rng(seed); a = mix(MOODS[mood][2], '#5a6ab8', .55)
    for i in range(N):
        an = math.pi + (i - (n - 1) / 2) * TAU / N + q.uniform(-.06, .06); H_ = h * q.uniform(.65, 1.1); w = H_ * .85; R_ = -z - i % 2 * 8; m = polar(an, R_); sd = V(-math.cos(an), 0, math.sin(an))
        if cam(m)[3] < 12: continue
        at = lambda u, v: cam(m + sd * (u * w) + V(0, v * H_, 0))[:2]; col = mix(a, '#ffffff', .12 * (i % 2)); top = at(0, 1); c.drawPath(poly([at(-1, 0), at(-.45, .52), at(-.30, .60), top, at(.22, .70), at(.42, .50), at(1, 0)]), paint(col)); c.drawPath(poly([top, at(.22, .70), at(.42, .50), at(1, 0), at(.18, 0), at(.06, .45)]), paint(mix(col, '#1a1a4a', .22)))
        snow and (c.drawPath(poly([top, at(.17, .78), at(.10, .72), at(.02, .80), at(-.06, .70), at(-.13, .78), at(-.18, .74)]), paint('#ffffff', .95)), c.drawPath(poly([top, at(.17, .78), at(.10, .72), at(.04, .78)]), paint('#b8cce8', .9)))
def ground(c, cam, cols, seed=0, x=90 if WIDE else 30):
    """Rolling bands of earth or grass, far to near."""
    floor(c, cam, cols[0], disc(900, 0, 0)); [floor(c, cam, col, disc(R, seed + i * 2, .10)) for i, (col, R) in enumerate(zip(cols[1:], (46, 24, 13, 6.6)))]
def tufts(c, cam, t, n=60, col='#3f7d3c', flower='#fff6dc', seed=0, wide=5.):
    q = np.random.default_rng(seed)
    for i in range(n * 4):
        p = cam(polar(q.uniform(0, TAU), 1.3 + 11 * q.uniform() ** .6)); g = float(p[2]) * .055
        if p[3] > 1.0 and -60 < p[0] < W + 60: x, y = map(float, p[:2]); b = math.sin(t * 2 + i) * g * .25; [c.drawLine(x + k * g * .35, y, x + k * g * .9 + b, y - g * (1.5 - abs(k) * .4), paint(col, stroke=max(2, g * .22))) for k in (-1, 0, 1)]; flower and i % 6 == 0 and (c.drawCircle(x + b, y - g * 1.7, g * .42, paint(flower)), c.drawCircle(x + b, y - g * 1.7, g * .17, paint('#ffb52a')))
def bigtree(c, cam, p, h, t, mood='day', seed=0, col='#2a8a5a', hi='#5cc478', trunk='#8a5232', roots=True):
    """An old banyan-like tree."""
    q = np.random.default_rng(seed); b = cam(p); s = float(b[2]) * h; b = b[:2]; lw = max(1.4, s * .004); col, hi, trunk = (shade(mood, k) for k in (col, hi, trunk)); sw = s * .008 * math.sin(t * .9 + seed); at = lambda x, y: b + V(x * s + sw * y, -y * s)
    roots_(c, cam, p, .15 * h, trunk, lw, seed); flat(c, union(rib(curve([at(-.02, .0), at(.03, .22), at(-.02, .50), at(.04, .66)], 6), np.interp(np.linspace(0, 1, 19), [0, .15, 1], [.085, .050, .030]) * s, False, True), rib(curve([at(0, .34), at(.16, .50), at(.30, .60)], 6), np.linspace(.030, .014, 13) * s), rib(curve([at(0, .38), at(-.17, .54), at(-.32, .60)], 6), np.linspace(.030, .014, 13) * s)), trunk, lw); [c.drawPath(smooth([at(o, .02), at(o + .012, .2), at(o * .6, .42)], False), paint(mix(trunk, '#1a0a14', .4), .6, stroke=lw * 2)) for o in (-.03, .01, .04)]
    if roots: [c.drawPath(smooth([at(o, .62), at(o + .01 * math.sin(t + i), .4), at(o + .015 * math.sin(t + i), .22 + .05 * (i % 3))], False), paint(mix(trunk, hi, .2), .8, stroke=lw * 2)) for i, o in enumerate((-.30, -.22, .20, .28, .36))]
    for i, (x, y, r) in enumerate(((-.36, .64, .20), (.38, .64, .20), (-.16, .70, .22), (.18, .72, .23), (-.30, .84, .19), (.30, .85, .20), (0, .92, .25))): e = at(x, y); puff(c, float(e[0]), float(e[1]), s * r, mix(col, '#0a2a2a', .16 * (i < 2)), hi, lw, seed * 9 + i, False)
def roots_(c, cam, p, w, col, lw, seed=0, sh=.22):
    """The foot of a trunk: a shadow on the ground and roots that spread into it, so a tree stands instead of hanging. w: trunk width in metres."""
    p = np.asarray(p, float); b = cam(p); S = float(b[2]); o = b[:2]; fl = max(.12, min(.5, abs(cam.p[1] - p[1]) / max(b[3], .1))); up = cam(p + V(0, max(.3, w * 1.6), 0))[:2] - o; up = up / (np.linalg.norm(up) + 1e-6); sd = V(-up[1], up[0]); gr = V(cam.r[0], -cam.r[1]); at = lambda x, y: o + (sd * x + up * y) * w * S  # the foot leans with its trunk when we look up or down at it
    c.drawPath(oval(o + gr * w * S * .4, w * S * 2.1, w * S * 2.1 * fl, math.atan2(gr[1], gr[0])), paint('#10281e', sh)); ps = []
    for k in np.linspace(-1, 1, 5): ps.append(rib(curve([at(k * .25, 1.5), at(k * .62, .45), at(k * 1.55, -(1 - abs(k)) * .55 * fl - .05)], 5), np.linspace(.34, .05, 11) * w * S))
    ps.append(poly([at(-.5, 1.6), at(.5, 1.6), at(.95, -.05), at(0, -.16 * fl), at(-.95, -.05)])); flat(c, union(*ps), col, lw)
def tall(c, cam, p, h, t, i=0, mood='day', far=0., r=.30, crown=1.):
    """One forest tree at p (on the ground), h metres high; far 0..1 fades it into the air."""
    p = np.asarray(p, float); q = np.random.default_rng(i + 31); fog = MOODS[mood][0][2]; col = mix(shade(mood, ('#6a4430', '#7a4e34', '#5a3c34')[i % 3]), fog, .62 * far); lf = mix(shade(mood, ('#1f7a52', '#2f9058', '#3f9e4e')[i % 3]), fog, .5 * far); hi = lite(lf, .22); b = cam(p); S = float(b[2]); lw = max(1.1, S * .010); ln = q.uniform(-.25, .25); at = lambda x, y: cam(p + cam.r * x + V(0, y, 0))[:2]
    roots_(c, cam, p, r * 1.5, col, lw, i, .22 * (1 - far)); T_ = [at(0, .02), at(ln * .3, h * .33), at(ln, h * .74), at(ln * 1.2, h * .98)]; flat(c, rib(curve(T_, 6), np.interp(np.linspace(0, 1, 19), [0, .15, 1], [r * .75, r * .52, r * .34]) * S, False, True), col, lw); sw = .05 * math.sin(t * .9 + i)
    [puff(c, *map(float, at(ln + (x + sw * (y > .95)) * crown, h * y)), rr * h * .27 * S * crown, lf, hi, 0, i * 3 + k, False) for k, (x, y, rr) in enumerate(((-1.15, .88, .95), (1.2, .92, 1.0), (0, 1.08, 1.15)))]
def perchtree(c, cam, p, tip, t, h=7., mood='day', seed=0):
    """A big tree at p with one long bough reaching to the point tip (metres), for whoever sits or hangs there. The bough grows out of the trunk."""
    p, tip = np.asarray(p, float), np.asarray(tip, float); b = cam(p); S = float(b[2]); col, lf, hi = shade(mood, '#7a4a30'), shade(mood, '#1f8a5e'), shade(mood, '#4fbf74'); lw = max(1.4, S * .010); d = tip - p; j = p + V(d[0] * .04, tip[1] * .74, d[2] * .04); at = lambda q: cam(q)[:2]; sc = lambda q: float(cam(q)[2])
    puffs = [(p + V(x, y, z), r) for x, y, z, r in ((-.9, h * .86, -.3, 1.55), (1.0, h * .84, -.3, 1.6), (0, h * 1.02, -.4, 1.8))]; roots_(c, cam, p, .62, col, lw, seed)
    [puff(c, *map(float, at(q)), r * sc(q), mix(lf, '#0a2a2a', .15), hi, lw, seed + i, False) for i, (q, r) in enumerate(puffs[:2])]
    T_ = [p + V(0, .02, 0), p + V(-.05, h * .3, 0), p + V(.03, h * .62, 0), p + V(0, h * .92, 0)]; Q = curve(T_, 6); trunk = rib([at(q) for q in Q], [r * sc(q) for q, r in zip(Q, np.interp(np.linspace(0, 1, 19), [0, .14, 1], [.44, .31, .20]))], False, True); e = tip + (tip - j) / np.linalg.norm(tip - j) * .75; B = curve([p + V(d[0] * .0, tip[1] * .60, 0), j + d * V(.14, 0, .14), lerp(j, tip, .55) + V(0, .10, 0), tip + V(0, -.05, 0), e + V(0, .10, 0)], 7)
    limb = rib([at(q) for q in B], [r * sc(q) for q, r in zip(B, np.interp(np.linspace(0, 1, len(B)), [0, .2, .8, 1], [.24, .15, .065, .02]))]); flat(c, union(trunk, limb), col, lw); [puff(c, *map(float, at(q)), r * sc(q), lf, hi, lw, seed + i + 5, False) for i, (q, r) in enumerate(((puffs[2][0], puffs[2][1]), (e + V(0, .08, 0), .24), (lerp(j, tip, .42) + V(0, .30, -.1), .34)))]
def forest(c, cam, t, mood='day', dense=1., seed=0, path=True, clear=(), backdrop=True):
    """Deep in the woods, all round us: a clearing of about 6 metres in the middle, trees at every distance. clear: [(x, z, r)] spots without trees."""
    if backdrop: sky(c, cam, t, mood, clouds=0); hills(c, cam, mood, seed); ground(c, cam, [shade(mood, k) for k in ('#2f7a52', '#3f8e52', '#57a052', '#6eb054', '#84bc5a')], seed)
    q = np.random.default_rng(seed + 11); n = int(74 * dense); L = []
    for i in range(n): r = 6.6 + 30 * (i / n) ** 1.25; p = polar((i * 2.399963 + q.uniform(-.25, .25)) % TAU, r); L.append((p, i, r))
    L = [(float((p - cam.p) @ cam.f), p, i, r) for p, i, r in L if not any(math.hypot(p[0] - x, p[2] - z) < rr for x, z, rr in clear)]
    for d, p, i, r in sorted(L, key=lambda k: -k[0]):
        if d < 2.2 or in_the_way(cam, p[0], p[2]): continue
        u = float(cam(p)[0]); S = float(cam(p)[2])
        if u < -4 * S or u > W + 4 * S: continue
        tall(c, cam, p, 6.4 + (i * 37 % 10) * .16, t, i, mood, cl((d - 6) / 30)); d < 15 and i % 2 == 0 and fern(c, cam, p + V(.7, 0, .5), 1.0, t + i, shade(mood, '#2f8a4e'))
    tufts(c, cam, t, 46, shade(mood, '#2f6f3a'), None if mood in ('night', 'storm') else '#fff0c8', seed)
def fern(c, cam, p, h, t, col): b = cam(p); s = float(b[2]) * h; [c.drawPath(smooth([b[:2], b[:2] + V(math.sin(a) * s * .35, -s * .42), b[:2] + V(math.sin(a) * s * .8 + s * .02 * math.sin(t * 1.5), -s * (.50 - abs(a) * .22))], False), paint(col if i % 2 else lite(col, .15), stroke=max(2, s * .05))) for i, a in enumerate(np.linspace(-1.3, 1.3, 7))]
def hut(c, cam, p, w, t, mood='day', smoke=True):
    """A hermit's hut of clay and thatch."""
    b = cam(p); s = float(b[2]) * w; at = lambda x, y: b[:2] + V(x * s, -y * s); lw = max(1.4, s * .006); wall, th = shade(mood, '#d89a62'), shade(mood, '#c8923a'); flat(c, poly([at(-.42, 0), at(-.40, .48), at(.40, .48), at(.42, 0)]), wall, lw); flat(c, smooth([at(-.11, 0), at(-.12, .28), at(0, .38), at(.12, .28), at(.11, 0)], True, .5), shade(mood, '#4a2418'), lw); [c.drawCircle(*map(float, at(x, .40)), s * .012, paint('#fff0d0')) for x in np.linspace(-.36, .36, 11)]; flat(c, smooth([at(-.62, .36), at(-.30, .74), at(0, 1.02), at(.30, .74), at(.62, .36), at(0, .47)], True, .3), th, lw); [c.drawLine(*map(float, at(x * .12, .95 - abs(x) * .03)), *map(float, at(x, .42)), paint(mix(th, '#4a2a10', .5), .6, stroke=lw)) for x in np.linspace(-.55, .55, 12)]
    if smoke: [c.drawCircle(*map(float, at(.1 + .12 * math.sin(u * 4 + t * .5), 1.0 + u * .7)), s * (.03 + .07 * u), paint('#f4f0e8', .35 * (1 - u))) for u in (((t * .16 + i / 6) % 1) for i in range(6))]
def ashram(c, cam, t, mood='day', seed=0):
    """A hermitage in a clearing: huts and old banyans on every side of it."""
    sky(c, cam, t, mood); hills(c, cam, mood, seed); ground(c, cam, [shade(mood, k) for k in ('#4a9a5a', '#62aa58', '#7cb85a', '#98c462', '#b8c874')], seed)
    T_ = [(-34, -30, 12), (-23, -27, 11), (31, -29, 12), (21, -25, 11), (-15.5, -17, 9), (15.5, -15, 8.6), (-9, -24, 11), (10, -22, 12), (-5.6, -13, 8.5), (6.8, -11.5, 8), (-17, 3, 9), (18, 5, 9.5), (-12, 17, 10), (3, 21, 11), (15, 18, 9)]; U_ = [(-10.5, -14, 3.), (11, -13, 3.), (-2.7, -8.5, 2.9), (3.5, -10, 3.), (-13, 9, 3.), (12, 11, 3.)]
    L = [(float((V(x, 0, z) - cam.p) @ cam.f), 0, x, z, h, i) for i, (x, z, h) in enumerate(T_)] + [(float((V(x, 0, z) - cam.p) @ cam.f), 1, x, z, h, i) for i, (x, z, h) in enumerate(U_)]
    for d, k, x, z, h, i in sorted(L, reverse=True):
        if d > 2.5 and not in_the_way(cam, x, z, 3.): hut(c, cam, (x, 0, z), h, t + i, mood) if k else bigtree(c, cam, (x, 0, z), h, t, mood, i)
    tufts(c, cam, t, 50, shade(mood, '#4a8a3c'), seed=seed)
def pillar(c, x0, y0, y1, w, col, lw=2, band=GOLD if False else '#e8b84a'):
    """x centre, floor y, top y (screen)."""
    h = y0 - y1; c.drawPath(poly([(x0 - w * .5, y0), (x0 - w * .42, y1), (x0 + w * .42, y1), (x0 + w * .5, y0)]), paint(shader=lin((x0 - w * .5, 0), (x0 + w * .5, 0), (0, lite(col, .30)), (.45, col), (1, mix(col, '#1a0a24', .45))))); [c.drawRect(skia.Rect.MakeLTRB(x0 - w * ww, y0 - h * a, x0 + w * ww, y0 - h * b), paint(shader=lin((x0 - w * ww, 0), (x0 + w * ww, 0), (0, '#ffe9a8'), (.4, band), (1, '#8a6020')))) for a, b, ww in ((.04, 0, .72), (.075, .05, .60), (.36, .335, .52), (.70, .675, .50), (.93, .90, .56), (1.0, .945, .74))]; [c.drawPath(oval((x0 - w * .08, y0 - h * v), w * .17, w * .22), paint(lite(col, .35), .5)) for v in (.52,)]
def palace(c, cam, t, mood='gold', wall='#a83a3e', col='#d8893a', floor='#7a2a3a', throne=True, court=0, seed=0):
    """A great hall: rows of pillars, arches open to the sky, polished floor, hanging lamps. court: how many courtiers stand along the sides."""
    sky(c, cam, t, mood, clouds=3); hills(c, cam, mood, seed, h=(6, 4)); hz = horizon(cam); wall, col, floor = shade(mood, wall), shade(mood, col), shade(mood, floor); y = lambda z, h=0, x=0: cam((x, h, z))
    a, b = y(-15, 0, -14), y(-15, 11, 14); s = float(a[2]); q = skia.Path(); q.addRect(skia.Rect.MakeLTRB(-2000, float(b[1]) - 3000, W + 2000, float(a[1])))
    for i in range(*((-9, 10) if WIDE else (-3, 4))): m = cam((i * 3.7, 0, -15)); x, y0 = float(m[0]), float(m[1]); o = skia.Path(); w = 1.35 * s; h = 4.6 * s; o.moveTo(x - w, y0 - .8 * s); o.lineTo(x - w, y0 - h * .72); o.cubicTo(x - w, y0 - h * .95, x - w * .3, y0 - h, x, y0 - h * 1.16); o.cubicTo(x + w * .3, y0 - h, x + w, y0 - h * .95, x + w, y0 - h * .72); o.lineTo(x + w, y0 - .8 * s); o.close(); q = skia.Op(q, o, skia.PathOp.kDifference_PathOp); c.drawPath(o, paint('#e8b84a', stroke=s * .12))
    c.drawPath(q, paint(shader=lin((0, float(a[1]) - 9 * s), (0, float(a[1])), (0, mix(wall, '#1a0a24', .5)), (1, wall)))); [c.drawRect(skia.Rect.MakeLTRB(-2000, float(a[1]) - v * s, W + 2000, float(a[1]) - (v - .16) * s), paint('#e8b84a', .9)) for v in (6.4, 7.0)]; [c.drawPath(oval((float(cam((i * 1.3, 0, -15))[0]), float(a[1]) - 6.66 * s), s * .2, s * .13), paint(lite(col, .3), .9)) for i in range(*((-26, 27) if WIDE else (-9, 10)))]
    fl = float(a[1]); c.drawRect(skia.Rect.MakeLTRB(-2000, fl, W + 2000, H + 3000), paint(shader=lin((0, fl), (0, fl + 1300), (0, lite(floor, .28)), (.35, floor), (1, mix(floor, '#1a0a24', .45)))))
    for z in (-13, -10, -7.4, -5.2, -3.4, -1.9, -.6, .6): p0, p1 = y(z, 0, -40), y(z, 0, 40); p0[3] > .6 and c.drawLine(float(p0[0]), float(p0[1]), float(p1[0]), float(p1[1]), paint('#ffd890', .22, stroke=max(1, float(p0[2]) * .012)))
    for i in range(*((-22, 23) if WIDE else (-6, 7))): p0, p1 = cam((i * 1.25, 0, -15)), cam((i * 1.25, 0, min(.9, cam.p[2] - .8))); c.drawLine(*map(float, p0[:2]), *map(float, p1[:2]), paint('#ffd890', .18, stroke=2))
    e = [cam((x, .01, z))[:2] for x, z in ((-1.0, -15), (1.0, -15), (1.35, min(1, cam.p[2] - .9)), (-1.35, min(1, cam.p[2] - .9)))]; c.drawPath(poly(e), paint(shade(mood, '#c02a34'), .9)); [c.drawLine(*map(float, e[i]), *map(float, e[j]), paint('#e8b84a', .9, stroke=5)) for i, j in ((0, 3), (1, 2))]
    if throne: thron(c, cam, (0, 0, -12), 1.5, mood)
    L = [(z, sd) for z in (-13.5, -10.5, -7.6, -4.9) for sd in (-1, 1)]
    if WIDE:  # the hall goes on to both sides
        for z in (-13.5, -10.5, -7.6):
            for x in (-18.9, -13.9, -8.9, 8.9, 13.9, 18.9): p = cam((x, 0, z)); u = cam((x, 9.5, z)); pillar(c, float(p[0]), float(p[1]), float(u[1]), float(p[2]) * .78, mix(col, wall, .25 + cl((-z - 5) / 14) * .4))
    for z, sd in L:
        p = cam((sd * 3.9, 0, z)); u = cam((sd * 3.9, 9.5, z)); pillar(c, float(p[0]), float(p[1]), float(u[1]), float(p[2]) * .78, mix(col, wall, cl((-z - 5) / 14) * .35))
        g = cam((sd * 2.5, 4.6 + .05 * math.sin(t + z), z)); r = float(g[2]) * .17; c.drawLine(float(g[0]), float(g[1]) - r, float(g[0]), float(g[1]) - r * 40, paint('#8a6020', stroke=max(1, r * .12))); flat(c, smooth([(g[0] - r, g[1] - r * .4), (g[0], g[1] + r * .9), (g[0] + r, g[1] - r * .4)]), '#e8b84a', r * .06); flame(c, g[:2] + V(0, -r * .5), r * .45, t + z)
    [glow(c, cam((sd * 2.5, 4.6, z)), float(cam((sd * 2.5, 4.6, z))[2]) * 1.4, '#ffc45a', .30) for z, sd in L]
    for i in range(court): z = -10.5 + (i // 2) * 1.05; courtier(c, cam, ((-1) ** i * (2.75 + .16 * (i % 3)), 0, z), t, i, mood)
def thron(c, cam, p, k=1.5, mood='gold'):
    b = cam(p); s = float(b[2]) * k; at = lambda x, y: b[:2] + V(x * s, -y * s); lw = max(1.4, s * .008); G_ = shade(mood, '#e8b84a'); [flat(c, poly([at(-w, h0), at(-w, h1), at(w, h1), at(w, h0)]), mix(G_, '#7a2a1a', o), lw) for w, h0, h1, o in ((1.5, 0, .14, .5), (1.2, .14, .28, .35))]; flat(c, smooth([at(-.62, .28), at(-.70, 1.5), at(-.45, 1.95), at(0, 2.35), at(.45, 1.95), at(.70, 1.5), at(.62, .28)], True, .5), G_, lw); flat(c, smooth([at(-.46, .4), at(-.52, 1.45), at(-.30, 1.78), at(0, 2.0), at(.30, 1.78), at(.52, 1.45), at(.46, .4)], True, .5), shade(mood, '#b02a34'), lw); flat(c, poly([at(-.72, .28), at(-.72, .72), at(.72, .72), at(.72, .28)]), mix(G_, '#8a4a1a', .2), lw); c.drawCircle(*map(float, at(0, 2.18)), s * .07, paint('#c8283c'))
def courtier(c, cam, p, t, i=0, mood='gold'):
    """Someone in the background: a simple standing figure, no face detail, so the eye stays on the actors."""
    b = cam(p); s = float(b[2]); at = lambda x, y: b[:2] + V(x * s, -(y + .008 * math.sin(t * 1.6 + i) * (y > .8)) * s); q = np.random.default_rng(i + 3); wr = shade(mood, ['#c84a2e', '#2f7a8a', '#d89a2e', '#6a3a7a', '#3a8a5a', '#b03050'][q.integers(6)]); sk = shade(mood, ['#a8703f', '#c08b5f', '#8a5a3a'][q.integers(3)]); lw = max(1, s * .006); flat(c, smooth([at(-.20, .02), at(-.18, .7), at(-.15, 1.0), at(.15, 1.0), at(.18, .7), at(.20, .02)], True, .4), wr, lw); flat(c, smooth([at(-.15, .95), at(-.22, 1.36), at(-.07, 1.45), at(.07, 1.45), at(.22, 1.36), at(.15, .95)]), sk, lw); c.drawPath(poly([at(-.18, 1.36), at(-.10, 1.42), at(.16, 1.0), at(.08, .97)]), paint(lite(wr, .35))); [flat(c, rib(curve([at(k * .20, 1.35), at(k * .24, 1.12), at(k * .02, 1.05)], 4), np.full(9, s * .034)), sk, lw) for k in (-1, 1)]; flat(c, oval(at(0, 1.58), s * .095, s * .125), sk, lw); flat(c, smooth([at(-.11, 1.58), at(-.12, 1.70), at(0, 1.80), at(.12, 1.70), at(.11, 1.58), at(0, 1.68)]), ['#17100e', wr, '#e8b84a'][q.integers(3)], lw)
def crowd(c, cam, t, n=12, z=-6, wide=7., mood='day', cheer=0., seed=0):
    """People watching, in rows. cheer 0..1 throws their arms up."""
    q = np.random.default_rng(seed); L = sorted([(z - (i % 3) * .9, (i + .5) / n * 2 * wide - wide + q.uniform(-.2, .2), i) for i in range(n)])
    for zz, x, i in L:
        hop = .08 * abs(math.sin(t * 7 + i)) * cheer; courtier(c, cam, (x, hop, zz), t, i + seed, mood)
        if cheer > .1: b = cam((x, hop, zz)); s = float(b[2]); [flat(c, rib(curve([b[:2] + V(k * .20, -1.36) * s, b[:2] + V(k * .33, -1.58 + .1 * (1 - cheer)) * s, b[:2] + V(k * (.27 + .05 * math.sin(t * 9 + i)), -1.86) * s], 4), np.full(9, s * .034)), '#a8703f', max(1, s * .006)) for k in (-1, 1)]
def battlefield(c, cam, t, mood='dusk', armies=True, seed=0, dustk=1., banners=8):
    """Kurukshetra, or the plain before Lanka: two dark armies on the horizon, spears, banners, drifting dust."""
    sky(c, cam, t, mood, clouds=7, seed=seed); hills(c, cam, mood, seed, h=(5, 3)); ground(c, cam, [shade(mood, k) for k in ('#a86a44', '#b8784a', '#c48a54', '#d09a60', '#dcaa6c')], seed); q = np.random.default_rng(seed + 9)
    if armies:
        for r, R_ in enumerate((34, 29, 25)):
            col = mix(shade(mood, '#4a2434'), MOODS[mood][0][3], .42 - .14 * r); N = int(TAU * R_ / 1.25); M_ = max(6, round(TAU * R_ / 6.4))
            for i in range(N):
                j1, j2 = q.uniform(-.3, .3), i; p = cam(polar((i + j1) / N * TAU + .15 * math.sin(t * 1.4 + i) / R_, R_)); s = float(p[2]); b = p[:2]; u = .05 * math.sin(t * 2.2 + i * 1.7)
                if p[3] < 3 or not -80 < b[0] < W + 80: continue
                c.drawPath(smooth([b + V(-.32, 0) * s, b + V(-.30, -1.3 - u) * s, b + V(-.13, -1.45 - u) * s, b + V(0, -1.85 - u) * s, b + V(.13, -1.45 - u) * s, b + V(.30, -1.3 - u) * s, b + V(.32, 0) * s]), paint(col)); i % 2 == 0 and c.drawLine(*map(float, b + V(.35, -.2) * s), *map(float, b + V(.42 + .04 * math.sin(t + i), -3.0) * s), paint(col, stroke=max(1.5, s * .06)))
            for i in range(M_ if banners else 0): g = polar((i + r * .3) / M_ * TAU, R_ - .3); cam(g)[3] > 3 and banner(c, cam, g, 5.6, t + i, ('#c8321e', '#e8a82e', '#2f6fb0', '#e8e0c8')[(i + r) % 4], mood)
    for i in range(int(12 * dustk)): u = (t * .06 + q.uniform()) % 1; p = cam(polar(q.uniform(0, TAU) + u * .3, q.uniform(8, 24), .6 + 1.8 * q.uniform())); p[3] > 4 and c.drawCircle(float(p[0]), float(p[1]), float(p[2] * q.uniform(1.4, 3.)), paint(MOODS[mood][0][2], .16 * math.sin(math.pi * u), blur=float(p[2]) * .5))
def banner(c, cam, p, h, t, col='#c8321e', mood='day'): b = cam(p); s = float(b[2]); a = b[:2]; T_ = a + V(0, -h * s); c.drawLine(*map(float, a), *map(float, T_), paint(shade(mood, '#5a3018'), stroke=max(1.5, s * .08))); f = [T_ + V(u * 1.9, .12 * math.sin(t * 5 - u * 5) * u) * s for u in np.linspace(0, 1, 7)]; flat(c, poly(f + [f[-1] * .5 + f[3] * .5 + V(0, .45) * s] + [q + V(0, .9 * (1 - .15 * i / 6)) * s for i, q in list(enumerate(f))[::-1]]), shade(mood, col), max(1, s * .02))
def sea(c, cam, t, mood='day', waves=1., y=0., x=130 if WIDE else 60, front=None):
    """Open ocean from the horizon to the camera; y = its level. Something coming out of the water at depth z: draw sea(), the thing, then sea(front=z) for the water before it."""
    a, b = {'day': ('#3fc0c8', '#0f6a94'), 'dawn': ('#d890a0', '#5a4a90'), 'gold': ('#f0a858', '#a85a4a'), 'dusk': ('#b8506a', '#34205a'), 'night': ('#3a5aa4', '#0c1a48'), 'storm': ('#4a6a78', '#14283a'), 'fire': ('#d84a22', '#3a0e24')}[mood]; f = V(cam.f[0], 0, cam.f[2]); f = f / (np.linalg.norm(f) + 1e-9); g = V(-f[2], 0, f[0]); o = V(cam.p[0], 0, cam.p[2])
    if front is None:
        floor(c, cam, a, [p + V(0, y, 0) for p in disc(1500, 0, 0)]); s_ = cam.poly([V(0, y, 0) + o + polar(math.atan2(6, -120) + k, r) for k, r in ((-.008, 1400), (.008, 1400), (.16, 14), (-.16, 14))]); s_ and c.drawPath(s_, paint(MOODS[mood][1], .20, blur=26))
    for i, dd in enumerate((94, 64, 46, 34, 25, 19, 14.5, 11, 8.4, 6.4, 4.9)):
        k = i / 10; A = waves * (.10 + .16 * (1 - k) + .12); m = o + f * dd
        if front is not None and m[2] <= front: continue
        w_ = dd * 1.25 + 6; U = np.linspace(-w_, w_, 170); X = m[0] + g[0] * U; Z = m[2] + g[2] * U; Y = y + A * (np.sin(X * (1.1 - .5 * (1 - k)) + Z * .7 + t * 1.5 + i * 1.9) + .4 * np.sin(X * 2.3 + Z * 1.1 - t * 2 + i)); P = cam.many(np.stack([X, Y, Z], 1)); dn = V(-cam.u[1] * 0 + cam.r[1], 1.) ; dn = dn / np.linalg.norm(dn) * 4000; pts = [p[:2] for p in P]; c.drawPath(poly(pts + [pts[-1] + dn, pts[0] + dn]), paint(mix(a, b, .15 + k * .85))); c.drawPath(poly(pts, False), paint('#ffffff', .22 + .30 * k, stroke=max(1.5, float(P[85][2]) * .035 * waves)))
def shore(c, cam, t, mood='day', waves=1.):
    """A beach looking out over the ocean; dry sand from z=-3 to the camera."""
    sky(c, cam, t, mood); sea(c, cam, t, mood, waves, -.12); w = .5 * math.sin(t * .9); col = shade(mood, '#f4d08a')
    for o, cc, a in ((-.5, '#ffffff', .85), (-.15, mix(col, '#8a5a3a', .35), 1.), (.35, col, 1.)):
        E = [V(q, -.05, -3 + o + (w if o < 0 else w * .5) * .5 + .35 * math.sin(q * .8 + 1)) for q in np.linspace(-70, 70, 200)]; g = cam.poly(E + [V(300, -.05, 60), V(300, -.05, 400), V(-300, -.05, 400), V(-300, -.05, 60)]); g and c.drawPath(g, paint(cc, a))
    for i in range(60): q = np.random.default_rng(i); p = cam((q.uniform(-9, 9), -.05, q.uniform(-2.2, 7))); p[3] > .9 and c.drawPath(oval(p[:2], float(p[2]) * .035, float(p[2]) * .015), paint(mix(col, '#8a4a2a', .4), .5))
def city(c, cam, t, mood='night', z=-46, base=0., gold=True, lights=True, seed=0, k=1.):
    """A great city on its hill: domes, towers, flags. gold=True is Lanka; False is Ayodhya or Hastinapur in cream and coral. k: scale."""
    q = np.random.default_rng(seed + 21); P1 = [('#e8a82e', '#ffd86a'), ('#d8882a', '#ffc24a'), ('#f0bc4a', '#ffe9a0')] if gold else [('#f0dcb4', '#fff4d8'), ('#e8a88a', '#ffd4b8'), ('#e0c49a', '#fff0d0')]; L = []
    for r in range(4): n = 11 - r * 2; [L.append((z - r * 2.5, (i - (n - 1) / 2) * 5.2 * k + q.uniform(-.8, .8), (5 + r * 4.6 + q.uniform(0, 3.5) + (4 if i == n // 2 and r == 3 else 0)) * k, i + r * 20)) for i in range(n)]
    hl = [cam((x, base + (11 * math.exp(-(x / (24 * k)) ** 2) - 1.0) * k, z - 11)) for x in np.linspace(-60 * k, 60 * k, 50)]; c.drawPath(poly([p[:2] for p in hl] + [cam((60 * k, base - 1, z))[:2], cam((-60 * k, base - 1, z))[:2]]), paint(shade(mood, '#7a5a4a')))
    for zz, x, h, i in sorted(L):
        a, b = P1[i % 3]; k_ = MOODS[mood][4] * (.35 if gold else .8); a, b = mix(a, '#3a1a5a', k_), mix(b, '#4a2a6a', k_ * .7); p = cam((x, base, zz)); s = float(p[2]); w = s * (1.7 + .5 * (i % 3)) * k; X, Y = float(p[0]), float(p[1]); T_ = Y - h * s; lw = max(1, s * .03)
        if p[3] < 2: continue
        c.drawRect(skia.Rect.MakeLTRB(X - w, T_, X + w, Y + s), paint(shader=lin((X - w, 0), (X + w, 0), (0, b), (.45, a), (1, mix(a, '#2a1030', .35))))); [c.drawRect(skia.Rect.MakeLTRB(X - w * 1.12, T_ + v * h * s, X + w * 1.12, T_ + v * h * s + s * .3 * k), paint(b)) for v in (0, .34, .68)]; r = w * .96; sp = r * (2.5 if i % 3 else 3.3); prof = ((1., 0), (1.02, .10), (.93, .34), (.74, .60), (.48, .82), (.26, .95), (.20, 1.0)); cc = mix(a, '#c8321e', .5) if i % 4 == 1 else b; tw = poly([(X - r * u, T_ - sp * v) for u, v in prof] + [(X + r * u, T_ - sp * v) for u, v in prof[::-1]]); flat(c, tw, cc, lw); c.save(); c.clipPath(tw, True); [c.drawRect(skia.Rect.MakeLTRB(X - r * 1.1, T_ - sp * v, X + r * 1.1, T_ - sp * (v - .035)), paint(mix(cc, '#5a2010', .4), .7)) for v in np.linspace(.12, .92, 7)]; c.drawPath(poly([(X - r * .30, T_), (X - r * .10, T_ - sp), (X + r * .10, T_ - sp), (X + r * .30, T_)]), paint(lite(cc, .35), .7)); c.drawPath(poly([(X + r * .55, T_), (X + r * .15, T_ - sp), (X + r * 2, T_ - sp), (X + r * 2, T_)]), paint('#2a1030', .22)); c.restore(); flat(c, oval((X, T_ - sp - r * .06), r * .34, r * .12), b, lw); flat(c, oval((X, T_ - sp - r * .26), r * .16, r * .18), '#ffe08a', lw); c.drawLine(X, T_ - sp - r * .4, X, T_ - sp - r * 1.1, paint('#e8b84a', stroke=lw * 2)); i % 3 == 0 and c.drawPath(poly([(X, T_ - sp - r * 1.1), (X + r * (.8 + .1 * math.sin(t * 4 + i)), T_ - sp - r * .88), (X, T_ - sp - r * .66)]), paint('#d8321e'))
        for j in range(3): [((c.drawPath(oval((X + o * w, T_ + (j + .5) * h * s / 3), w * .11, w * .19), paint('#fff0a8' if lights and q.uniform() < .8 else '#5a3040')))) for o in (-.5, 0, .5)]
    if lights: glow(c, cam((0, base + 8 * k, z - 4)), float(cam((0, 0, z))[2]) * 26 * k, '#ffb84a', .32)
def lanka(c, cam, t, mood='night', burning=0., seed=0):
    """The golden island city across the water. burning 0..1 sets it alight."""
    sky(c, cam, t, 'fire' if burning > .6 else mood); city(c, cam, t, mood, seed=seed)
    if burning: q = np.random.default_rng(seed + 3); [fire(c, cam, (q.uniform(-22, 22), q.uniform(3, 15), -47 + i * .2), 6 * burning * q.uniform(.6, 1.2), t + i, 5, 3.4, i, min(1, burning * 1.3)) for i in range(11)]
    sea(c, cam, t, 'fire' if burning > .6 else mood, .8)
def himalaya(c, cam, t, mood='day', seed=0, snowfall=True):
    """High cold mountains, a snow field to stand on."""
    sky(c, cam, t, mood, clouds=4); peaks(c, cam, mood, seed, -110, 48); peaks(c, cam, mood, seed + 4, -70, 24, 7); ground(c, cam, [shade(mood, k) for k in ('#a8c4e0', '#bcd4ea', '#d0e2f2', '#e2eef8', '#f2f8fc')], seed)
    if snowfall: motes(c, cam, t, 70, (4, 4, 4), (0, 1.5, -1), '#ffffff', seed, .010, .8, -.5)
def cave(c, cam, t, col='#4a3a5a', lit='#ffb45a', seed=0):
    """Inside a mountain: rings of rock around a far light."""
    m = cam((0, 1.8, -26)); q = np.random.default_rng(seed); c.drawPaint(paint(lit)); glow(c, m, 900, '#fff6d0', .9)
    for i, z in enumerate((-24, -17, -12, -8, -5, -2.6)): p = cam((0, 1.9, z)); s = float(p[2]); r = 2.7 + .32 * i; o = skia.Path(); o.addRect(skia.Rect.MakeLTRB(-3000, -3000, W + 3000, H + 4000)); h = smooth([(p[0] + math.cos(a) * s * r * (1.75 if WIDE else 1) * q.uniform(.88, 1.12), p[1] + min(math.sin(a) * s * r * q.uniform(.95, 1.25), s * 1.9)) for a in np.linspace(0, TAU, 17)[:-1]]); c.drawPath(skia.Op(o, h, skia.PathOp.kDifference_PathOp) or o, paint(mix(lit, col, .35 + .13 * i) if i < 5 else mix(col, '#0a0614', .3)))
    g = float(cam((0, 0, -2.2))[1]); c.drawPath(poly([(-1500, H + 3000), *[cam((x, 0, -6 + .3 * math.sin(x * 2)))[:2] for x in np.linspace(*((-30, 30, 90) if WIDE else (-9, 9, 30)))], (W + 1500, H + 3000)]), paint(mix(col, lit, .16)))
def rain(c, t, n=90, a=.35, slant=.18, seed=0):
    q = np.random.default_rng(seed)
    for i in range(n): x, y, l = q.uniform(-200, W + 200), (q.uniform(0, H) + t * q.uniform(2400, 3400)) % (H + 300) - 150, q.uniform(60, 130); c.drawLine(x, y, x - l * slant, y + l, paint('#e0f0f8', a * q.uniform(.4, 1), stroke=q.uniform(2, 4)))
def petals(c, t, n=40, cols=('#ff8fa8', '#ffd35c', '#fff0e0'), a=1., seed=0):
    """Flowers falling from heaven."""
    q = np.random.default_rng(seed)
    for i in range(n): v = q.uniform(150, 330); y = (q.uniform(0, H) + t * v) % (H + 100) - 50; x = q.uniform(-60, W + 60) + 50 * math.sin(t * 1.6 + i); r = q.uniform(9, 19); c.drawPath(oval((x, y), r, r * (.35 + .3 * abs(math.sin(t * 3 + i))), t * 2 + i), paint(cols[i % len(cols)], a))
def speedlines(c, p, a=.5, n=40, col='#ffffff', t=0., inner=420):
    """Lines rushing out from (or to) a point: speed, impact, resolve."""
    q = np.random.default_rng(int(t * 12))
    for i in range(n): o = q.uniform(0, TAU); d = V(math.cos(o), math.sin(o)); l = inner * q.uniform(1., 1.7); w = q.uniform(3, 13); m = perp(d); e = np.asarray(p, float)[:2] + d * 2300; c.drawPath(poly([np.asarray(p, float)[:2] + d * l, e + m * w, e - m * w]), paint(col, a * q.uniform(.4, 1)))
dual(globals())
