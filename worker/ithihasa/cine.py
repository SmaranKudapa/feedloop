"""Film language on top of the kit: cameras that travel, and pictures inside pictures. Made for the wide picture, works in the tall one too.
A `draw` below is a function without arguments that paints with c; `box` is (x, y, w, h) in pixels."""
from places import *
# ------------------------------------------------ cameras
def move(t, *K, e=ease):
    """A camera that travels: move(t, (0, pos, at, lens[, roll]), (2.5, pos, at, lens[, roll]), ...). Eased from one to the next."""
    g = lambda i, z: keys(t, *[(k[0], (np.asarray(k[i], float) if i < 3 else k[i]) if len(k) > i else z) for k in K], e=e); return Cam(g(1, 0), g(2, 0), g(3, 1.2), g(4, 0.))
def orbit(at, r, a, h=0., lens=1.2, roll=0.):
    """Round a point: a = angle (0 = in front, 1.57 = from the right), h = how much higher than the point we are."""
    at = np.asarray(at, float); return Cam(at + V(math.sin(a) * r, h, math.cos(a) * r), at, lens, roll)
def dollyzoom(at, r0, r1, k, lens=1.2, h=0., a=0.):
    """The world stretches behind somebody who stays the same size: shock, dread, a calling."""
    r = lerp(r0, r1, k); return orbit(at, r, a, h, lens * r / r0)
def above(x, z, h, tilt=.55, lens=1.1, roll=0.):
    """Looking down on people from h metres. tilt: how far in front we stand, as a share of h (.45 steep, 1 gentle); figures are painted, so never straight down."""
    return Cam((x, h, z + h * max(.42, tilt)), (x, .3, z), lens, roll)
def below(x, z, d=1.5, y=.18, look=1.5, lens=.72, a=0., roll=0.):
    """From the ground up at somebody at (x, z): giants, gods, a hero deciding."""
    return Cam((x + math.sin(a) * d, y, z + math.cos(a) * d), (x, look, z), lens, roll)
def behind(p, toward, back=1.1, side=.38, up=.12, lens=1.15):
    """Over somebody's shoulder: p = the head we look past, toward = what they look at."""
    p, q = np.asarray(p, float), np.asarray(toward, float); f = q - p; f[1] = 0; f = f / (np.linalg.norm(f) + 1e-9); r = np.cross(f, V(0, 1, 0)); return Cam(p - f * back + r * side + V(0, up, 0), q, lens)
def stage(cam, pan=7.):
    """Not needed any more: forest, ashram, battlefield, himalaya, sea and shore go all the way round. Draw the place and the people with the SAME camera, always."""
    return cam
def together(pen, c, cam, L, t, y=0., shade_=True):
    """Everybody in the right order: whoever stands farther from us is drawn first. L: [(who, pose), ...]; each gets a shadow on the ground (y)."""
    from cast import WHO
    for i, (w, p) in sorted(enumerate(L), key=lambda q: -float((np.asarray(q[1][1]['hip'], float) - cam.p) @ cam.f)): shade_ and shadow(c, cam, p['hip'][0], p['hip'][2], y=y); (WHO[w] if isinstance(w, str) else w).draw(pen, cam, p, t + i)
# ------------------------------------------------ pictures in the picture
def clipped(c, path, draw, at=(0., 0.), k=1.):
    """draw() only inside path, moved so that the middle of its picture sits at `at` (pixels) and scaled by k."""
    c.save(); c.clipPath(path, True); c.translate(float(at[0]), float(at[1])); c.scale(k, k); c.translate(-W / 2, -H / 2); draw(); c.restore()
def panels(c, draws, t=9., weights=None, slant=.10, gap=14, col='#fff4d8', start=0., step=.12, vertical=False, k=1., zoom=None):
    """Several pictures side by side, cut by slanted lines, sliding in one after another (start, step: seconds).
    draws: one per panel, each staged for the middle of its own camera. zoom=(i, 0..1): panel i grows until it fills the frame."""
    n = len(draws); w = np.asarray(weights or [1] * n, float); L, B = (H, W) if vertical else (W, H); e = np.concatenate([[0], np.cumsum(w / w.sum())]) * L; s = slant * B; e[0] -= s + 40; e[-1] += s + 40
    if zoom: i, z = zoom; z = ease(z); a, b = e[i], e[i + 1]; e = np.array([lerp(x, x - (L + 2 * s + 80), z) if j <= i else lerp(x, x + (L + 2 * s + 80), z) for j, x in enumerate(e)]); e[i], e[i + 1] = lerp(a, -s - 40, z), lerp(b, L + s + 40, z)
    order = [j for j in range(n) if not zoom or j != zoom[0]] + ([zoom[0]] if zoom else [])
    (not zoom or zoom[1] < 1) and c.drawPaint(paint(col))
    for i in order:
        u = eout(t - start - i * step, 0, .38); off = (1 - u) * (B + 80) * (-1 if i % 2 else 1); a, b = e[i] + gap / 2, e[i + 1] - gap / 2; Q = [(a + s / 2, off), (b + s / 2, off), (b - s / 2, B + off), (a - s / 2, B + off)]; Q = [(y, x) for x, y in Q] if vertical else Q
        if u <= 0 or b < -s or a > L + s: continue
        m = (max(a, -s) + min(b, L + s)) / 2; clipped(c, poly(Q), draws[i], (W / 2 + off, m) if vertical else (m, H / 2 + off), k)
def inset(c, box, draw, k=1., col='#e8b84a', edge=8, a=1., look=(0., 0.)):
    """A framed picture inside the picture (a memory, a far place, a reaction). k: how big its own picture is drawn; look moves it (pixels)."""
    if a <= 0: return
    x, y, w, h = box; r = skia.Path(); r.addRoundRect(skia.Rect.MakeXYWH(x, y, w, h), 18, 18); p = skia.Paint(); p.setAlphaf(float(a)); c.saveLayer(None, p); c.drawPath(r, paint('#1a0a14', .55, blur=18)); clipped(c, r, draw, (x + w / 2 + look[0], y + h / 2 + look[1]), k); c.drawPath(r, paint(col, stroke=edge)); c.restore()
def through(c, path, draw, col='#0a0610', a=1.):
    """draw() seen only through a hole (a keyhole, a ring, a cave mouth, between leaves); the rest is col."""
    clipped(c, path, draw, (W / 2, H / 2)); q = skia.Path(); q.addRect(skia.Rect.MakeLTRB(-200, -200, W + 200, H + 200)); q = skia.Op(q, path, skia.PathOp.kDifference_PathOp); q and c.drawPath(q, paint(col, a))
def iris(c, p, r, col='#0a0610'):
    """Everything dark but a circle: closing in on one thing, or opening a scene."""
    q = skia.Path(); q.addRect(skia.Rect.MakeLTRB(-50, -50, W + 50, H + 50)); q = skia.Op(q, oval(p, max(.5, r), max(.5, r)), skia.PathOp.kDifference_PathOp); q and c.drawPath(q, paint(col))
def eyes(c, open_, col='#140810'):
    """Seen through somebody's eyelids: 0 shut, 1 wide open."""
    o = cl(open_)
    if o >= 1: return
    h = H * .62 * o; [c.drawPath(poly([(-50, H / 2 + k * (H + 60))] + [(x, H / 2 + k * h * math.sqrt(max(0, 1 - ((x - W / 2) / (W * .62)) ** 2))) for x in np.linspace(-50, W + 50, 40)] + [(W + 50, H / 2 + k * (H + 60))]), paint(col, blur=10)) for k in (-1, 1)]
def bars(c, k, h=.115, col='#0a0610'):
    """The picture narrows to a ribbon (0..1): stillness before a duel, a face-off. Keep captions out of it."""
    if k > 0: y = H * h * ease(k); c.drawRect(skia.Rect.MakeLTRB(-20, -20, W + 20, y), paint(col)); c.drawRect(skia.Rect.MakeLTRB(-20, H - y, W + 20, H + 20), paint(col))
# ------------------------------------------------ how a layer looks
def _layer(c, draw, **k):
    p = skia.Paint(); [getattr(p, 'set' + n)(v) for n, v in k.items()]; c.saveLayer(None, p); draw(); c.restore()
def soft(c, draw, r):
    """draw() out of focus, r pixels: pull focus from one person to another by easing r on each."""
    draw() if r < .6 else _layer(c, draw, ImageFilter=skia.ImageFilters.Blur(float(r), float(r), skia.TileMode.kClamp))
def silhouette(c, draw, col='#1a0a24', a=1.):
    """draw() as one flat shape: shadow puppets, an army against the sun, a story told on a curtain."""
    r = rgb(col) / 255; _layer(c, draw, Alphaf=float(a), ColorFilter=skia.ColorFilters.Matrix([0, 0, 0, 0, r[0], 0, 0, 0, 0, r[1], 0, 0, 0, 0, r[2], 0, 0, 0, 1, 0]))
def tone(c, draw, col='#e8b84a', k=1., bright=1.):
    """draw() in shades of one colour (k 0..1): a memory, a dream, a painted scroll."""
    r = rgb(col) / 255 * 1.25 * bright; m = [[(r[i] * q * k + (i == j) * (1 - k)) for j, q in enumerate((.30, .59, .11))] + [0, 0] for i in range(3)]; _layer(c, draw, ColorFilter=skia.ColorFilters.Matrix([*m[0], *m[1], *m[2], 0, 0, 0, 1, 0]))
def mirror(c, y, draw, a=.45, col='#1a6a8a', t=0., n=14, wob=7.):
    """What stands above line y (pixels), seen upside down in the water below it. Call after the water is drawn."""
    c.save(); c.clipRect(skia.Rect.MakeLTRB(0, float(y), W, H)); p = skia.Paint(); p.setAlphaf(float(a)); h = (H - y) / n; pic = skia.PictureRecorder(); q = pic.beginRecording(skia.Rect.MakeWH(W, H)); draw(q); pic = pic.finishRecordingAsPicture()
    for i in range(n): c.save(); c.clipRect(skia.Rect.MakeLTRB(0, float(y + i * h), W, float(y + (i + 1) * h + .5))); c.saveLayer(None, p); c.translate(wob * (i + 1) / n * math.sin(t * 3 + i * 1.1), 2 * float(y)); c.scale(1, -1); c.drawPicture(pic); c.restore(); c.restore()
    c.drawRect(skia.Rect.MakeLTRB(0, float(y), W, H), paint(col, .18)); c.restore()
def trail(draw_at, t, n=5, gap=.045):
    """Speed: draw_at(time, alpha) for a few moments before now, faintest first; then draw the real one yourself."""
    for i in range(n, 0, -1): t - i * gap > 0 and draw_at(t - i * gap, .42 * (1 - i / (n + 1)))
def into(c, p, k, far=60.):
    """Falls into a point of the picture: call c.save(), into(...), draw, c.restore(). k 0..1 = from the whole picture to `far` times closer."""
    z = far ** ease(k); q = np.asarray(p, float)[:2]; m = lerp(q, V(W / 2, H / 2), ease(cl(k * 2.2))); c.translate(*map(float, m)); c.scale(z, z); c.translate(*map(float, -q))
# ------------------------------------------------ told on something
def scroll(c, draw, k=1., t=0., col='#f0d8a0', wood='#8a3a24', box=None):
    """An old painted scroll that unrolls (k 0..1) with draw() on it in warm tones: how things came to be, an old tale inside the tale."""
    x, y, w, h = box or (W * .07, H * .10, W * .86, H * .74); m = x + w / 2; hw = w / 2 * ease(k); r = skia.Path(); r.addRect(skia.Rect.MakeLTRB(m - hw, y, m + hw, y + h)); c.drawRect(skia.Rect.MakeLTRB(m - hw + 12, y + 20, m + hw + 12, y + h + 22), paint('#1a0a14', .35, blur=16)); c.drawPath(r, paint(col)); i = skia.Path(); i.addRect(skia.Rect.MakeLTRB(m - hw, y + 26, m + hw, y + h - 26))
    clipped(c, i, lambda: tone(c, draw, col, .62, .86), (W / 2, y + h / 2)); c.save(); c.clipPath(r, True); [c.drawRect(skia.Rect.MakeLTRB(m - hw, v - 3, m + hw, v + 3), paint('#a8481e')) for v in (y + 26, y + h - 26)]; c.drawRect(skia.Rect.MakeLTRB(x, y, x + w, y + h), paint(shader=rad((m, y + h / 2), w * .62, (0, '#fff0c0', 0), (.7, '#8a4a1a', 0), (1, '#5a2a10', .45)))); c.restore()
    for s in (-1, 1):
        X = m + s * hw; c.drawRoundRect(skia.Rect.MakeLTRB(X - 26, y - 26, X + 26, y + h + 26), 14, 14, paint(shader=lin((X - 26, 0), (X + 26, 0), (0, lite(wood, .3)), (.4, wood), (1, dark(wood, .5))))); [c.drawPath(oval((X, v), 20, 20), paint('#e8b84a')) for v in (y - 36, y + h + 36)]
def route(c, pts, k, col='#c8321e', w=9., t=0.):
    """A dotted journey growing along points on a map (pixels), k 0..1; returns where its head is."""
    P = curve(pts, 24); d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P[:, :2], axis=0), axis=1))]); L = d[-1] * cl(k); at = lambda s: V(np.interp(s, d, P[:, 0]), np.interp(s, d, P[:, 1])); s = 0.
    while s < L: c.drawLine(*map(float, at(s)), *map(float, at(min(L, s + w * 2.4))), paint(col, stroke=w)); s += w * 4.6
    e = at(L); c.drawPath(oval(e, w * (1.5 + .25 * math.sin(t * 7)), w * (1.5 + .25 * math.sin(t * 7))), paint(col)); return e
# ------------------------------------------------ from one shot into the next (put the first half at the end of a shot, the second at the start of the next)
def brush(c, k, col='#8a1a2e', seed=0, d=1):
    """A sweep of paint across the frame: k 0..1 covers it, 1..2 clears it again (same colour in both shots)."""
    if k <= 0 or k >= 2: return
    q = np.random.default_rng(seed); n = 9; h = H / n
    for i in range(n): o = q.uniform(0, .28); f = lambda v: (W + 700) * cl((v - o * (1 if v < 1 else 1)) / .72) - 350; a = f(k) if k < 1 else W + 350; b = -350 if k < 1 else f(k - 1); x0, x1 = (b, a) if d > 0 else (W - a, W - b); x1 > x0 and c.drawRoundRect(skia.Rect.MakeLTRB(x0, i * h - 8, x1, (i + 1) * h + 8), h * .6, h * .6, paint(col))
def whip(c, k, draw, d=1):
    """A whip pan: the picture smears sideways. k 0..1 at the end of a shot (leaving), -1..0 at the start of the next (arriving)."""
    s = abs(k); x = -d * W * 1.1 * (ein(s, 0, 1, 3) if k > 0 else -ein(s, 0, 1, 3)); b = 120 * s * s; c.save(); c.translate(x, 0); draw() if b < 1 else _layer(c, draw, ImageFilter=skia.ImageFilters.Blur(float(b), .01, skia.TileMode.kMirror)); c.restore()
