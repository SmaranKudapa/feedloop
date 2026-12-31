"""Fights and battles. What makes a blow feel strong is never the blow alone: a breath before it, a camera that already moves, one or two frames of pure graphic, then dust, sparks and a shaking ground.

  time      ramp(t, (0, 1), (1.2, .15), (2., 1))        fast, slow, fast: gives the story's time for the film's time
  camera    flight(u, places, looks)   chase(path, t, back, side, up)   quake(cam, t, k)   swoop = cine.move with short legs
  frames    impact(c, draw, p, kind)   blur(c, draw, dx, dy)   zoom(c, draw, p, k)   ripple(c, draw, p, r, k)
  matter    sparks  debris  dustring  trail3  streaks  boom   (all have a place in metres; k runs 0..1 from the blow to its end)
Impact frames: 1 to 3 film frames, at most two in one second and never strobing (some viewers get seizures from flicker faster than three flashes a second)."""
__all__ = ['flight', 'ramp', 'quake', 'chase', 'impact', 'blur', 'zoom', 'ripple', 'sparks', 'debris', 'dustring', 'trail3', 'streaks', 'volley', 'boom', 'strikes']
from land import *
from places3 import X_, Y_, Z_, unseen
import scene
from scene import *
perp = lambda v: V(-v[1], v[0]) / (math.hypot(v[0], v[1]) + 1e-9)

# ---------------------------------------------------------------- time and camera
def ramp(t, *K):
    """Story time at film time t, when it runs at speed v from each moment on: ramp(t, (0, 1.), (1.2, .12), (2.4, 1.6)). Changes speed within .12 s."""
    T_ = np.linspace(0, max(t, 1e-6), max(2, int(t * 240))); v = np.interp(T_, [x for a, _ in K for x in (a, a + .12)], [x for i, (_, b) in enumerate(K) for x in (K[i - 1][1] if i else b, b)]); return float(((v[1:] + v[:-1]) / 2 * np.diff(T_)).sum())
def quake(cam, t, k, f_=17., roll=.02):
    """The same camera, shaken: k is how many metres (.02 a gallop, .08 a blow close by)."""
    a = lambda i: noise1(t * f_, i) * k; return Cam(cam.p + cam.r * a(1) + cam.u * a(2), cam.p + cam.f * 5 + cam.r * a(3) * 2.2 + cam.u * a(4) * 2.2, cam.k / (H / 2), math.asin(cl(float(cam.r[1]), -1, 1)) * 1. + noise1(t * f_, 5) * roll * min(1, k * 14))
def flight(u, P, A, lens=.86, roll=0., soft=.25):
    """A camera on one unbroken curve through the places P, looking along the places A. u 0..1 over the whole flight; it never stops at a place, as cine.move does. lens, roll: a number or one per place. soft: how gently it starts and ends (0: already flying at the cut)."""
    u = cl(u); u = u * (1 - soft) + (u * u * (3 - 2 * u)) * soft; n = len(P); X, Y = crv(P, 16), crv(A, 16); i = u * (len(X) - 1); j = min(int(i), len(X) - 2); f = i - j; g = lambda v: float(np.interp(u, np.linspace(0, 1, n), v)) if np.ndim(v) else v; return Cam(lerp(X[j], X[j + 1], f), lerp(Y[j], Y[j + 1], f), g(lens), g(roll))
def chase(P, t, back=1.6, side=.4, up=.3, lens=.85, ahead=.12, roll=0.):
    """Flies behind (back > 0) or in front of (back < 0) something that moves along P(t)."""
    p, q = np.asarray(P(t), float), np.asarray(P(t + ahead), float); f = uni(q - p); r = uni(np.cross(f, Y_)); return Cam(p - f * back + r * side + V(0, up, 0), p + f * 1.5 * (1 if back > 0 else 0), lens, roll)

def strikes(t, *at, n=3, fps=24):
    """Which frame of an impact this is (0, 1, 2) when a blow falls at one of these moments, else None:  i = strikes(t, hit); draw(c) if i is None else impact(c, draw, p, 0, i)
    The kind stays the same for all its frames, only the torn lines move (seed): turning black and white over from frame to frame is a flicker that can hurt people."""
    return next((i for a in at for i in (round((t - a) * fps),) if 0 <= i < n), None)

# ---------------------------------------------------------------- whole pictures, changed
def shot_(c, draw, k=1.):
    """What draw(canvas) paints, as numbers (h, w, 3), and the way back onto the picture."""
    s = skia.Surface(W, H); g = s.getCanvas(); L = {q: scene.NOW[q] for q in ('layer', 'layers', 'cam', 'hands')}; scene.NOW.update(layer=None, layers={}, cam=None, hands=[]); g.clear(skia.ColorBLACK); draw(g); scene.NOW.update(L); return np.ascontiguousarray(s.toarray(colorType=skia.kRGBA_8888_ColorType)[..., :3]).astype(np.float32)
def show_(c, a, x=0, y=0):
    o = np.dstack([np.clip(a, 0, 255).astype(np.uint8), np.full(a.shape[:2], 255, np.uint8)]); o = np.ascontiguousarray(o); dt = skia.Data.MakeWithCopy(o.tobytes()); g = skia.Image.MakeRasterData(skia.ImageInfo.Make(o.shape[1], o.shape[0], skia.kRGBA_8888_ColorType, skia.kOpaque_AlphaType), dt, o.shape[1] * 4); scene.NOW['keep'] += [dt, g]; c.drawImage(g, x, y, skia.SamplingOptions(skia.FilterMode.kLinear))
def impact(c, draw, p=None, kind=0, seed=0, ink='#12060f', paper='#fff6e0', accent='#e8321e', cut=.46):
    """One frame of pure force: the picture in two colours, torn by lines that burst from p (pixels).
    kind 0: black on paper, 1: the reverse, 2: paper on the accent colour. draw(canvas) paints the picture. Use it for 1 to 3 frames at the moment of contact."""
    scene.NOW['blow'] = True
    if skip() or scene.NOW.get('track') is not None or scene.NOW.get('feel') is not None: return draw(c)
    a = shot_(c, draw); g = cv2.GaussianBlur(a @ np.array([.30, .56, .14], np.float32), (0, 0), 2.2); lo, hi = np.percentile(g, 6), np.percentile(g, 94); g = (g - lo) / (hi - lo + 1); e = cv2.GaussianBlur(np.abs(cv2.Laplacian(cv2.GaussianBlur(a.mean(2), (0, 0), 1.6), cv2.CV_32F, ksize=3)), (0, 0), .9); m = np.clip((g - cut) / .03 + .5, 0, 1) * (1 - np.clip((e - 9) / 8, 0, 1)); I_, P_c = {0: (ink, paper), 1: (paper, ink), 2: (paper, accent)}[kind]; m = m if kind != 1 else m
    show_(c, RGB(I_) * (1 - m[..., None]) + RGB(P_c) * m[..., None]); p = V(W / 2, H / 2) if p is None else np.asarray(p, float)[:2]; q = np.random.default_rng(seed + kind * 7)
    for i in range(46): o = q.uniform(0, TAU); d = V(math.cos(o), math.sin(o)); l = q.uniform(.24, .62) * H * (1 + .5 * abs(d[0])); w = q.uniform(5, 30); e_ = p + d * 2600; n = perp(d); c.drawPath(poly([p + d * l, e_ + n * w * 3, e_ - n * w * 3]), paint((I_, P_c, accent if kind != 2 else ink)[q.choice(3, p=(.52, .34, .14))]))
def blur(c, draw, dx, dy, k=1.):
    """The whole picture smeared along (dx, dy) pixels: a whip of the camera, something rushing by."""
    n = int(math.hypot(dx, dy) * k)
    if n < 4 or skip(): return draw(c)
    a = shot_(c, draw); n = min(n, 420) | 1; K = np.zeros((n, n), np.float32); m = n // 2; u = V(dx, dy) / math.hypot(dx, dy); cv2.line(K, (int(m - u[0] * m), int(m - u[1] * m)), (int(m + u[0] * m), int(m + u[1] * m)), 1.); show_(c, cv2.filter2D(a, -1, K / K.sum(), borderType=cv2.BORDER_REFLECT))
def zoom(c, draw, p, k, keep=.22):
    """Everything streams away from p (pixels), only the middle stays sharp. k .03 .. .25"""
    if k < .006 or skip(): return draw(c)
    a = shot_(c, draw); p = np.asarray(p, float); o = a
    for i in range(6): z = 1 + k / 2 ** (i + 1); o = (o + cv2.warpAffine(o, np.float32([[z, 0, p[0] * (1 - z)], [0, z, p[1] * (1 - z)]]), (W, H), borderMode=cv2.BORDER_REFLECT)) / 2
    Y, X = np.mgrid[0:H, 0:W].astype(np.float32); d = np.hypot(X - p[0], Y - p[1]) / H; m = np.clip((d - keep) / .35, 0, 1)[..., None]; show_(c, a * (1 - m) + o * m)
def ripple(c, draw, p, r, k=26., w=110.):
    """The air itself bends: a ring of pressure of radius r (pixels) round p."""
    if skip() or k < 1: return draw(c)
    a = shot_(c, draw); Y, X = np.mgrid[0:H, 0:W].astype(np.float32); dx, dy = X - float(p[0]), Y - float(p[1]); d = np.hypot(dx, dy) + 1e-3; f = np.exp(-((d - r) / w) ** 2) * k; o = cv2.remap(a, (X - dx / d * f).astype(np.float32), (Y - dy / d * f).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT); show_(c, o + np.exp(-((d - r) / (w * .35)) ** 2)[..., None] * 46)

# ---------------------------------------------------------------- things that fly
def sparks(c, cam, p, k, n=40, r=1.6, dir=None, col='#ffe08a', seed=0, g=2.2, size=1.):
    """White-hot streaks from a blow at p. k 0..1. dir: mostly this way."""
    if skip() or not 0 < k < 1: return
    q = np.random.default_rng(seed); p = np.asarray(p, float); f = lambda v, u: p + v * eout(u, 0, 1, 2.2) * r - V(0, g * u * u * .5, 0); s0 = cam(p); glow(c, s0, float(s0[2]) * r * 1.1 * (1 - k), col, .7 * (1 - k))
    for i in range(n):
        v = uni(q.normal(size=3) + (0 if dir is None else np.asarray(dir, float) * 1.5)) * q.uniform(.35, 1.2); A, B = cam(f(v, k)), cam(f(v, max(0, k - .10 - .08 * (1 - k))))
        if A[3] < .2 or B[3] < .2 or unseen(cam, f(v, k), .05): continue
        w = max(1.2, float(A[2]) * .012 * size * (1.15 - k)); c.drawPath(poly([B[:2], A[:2] + perp(A[:2] - B[:2] + .001) * w, A[:2] + uni(A[:2] - B[:2] + .001) * w * 2, A[:2] - perp(A[:2] - B[:2] + .001) * w]), paint(mix('#ffffff', col, cl(k * 1.6)), cl(1.5 - 1.5 * k)))
def debris(c, cam, p, k, n=16, r=2.4, h=1.9, col='#7a4a3e', size=.12, seed=0, t=0.):
    """Earth thrown up: solid lumps on real arcs. k 0..1 from the blow until the last one lies."""
    if skip() or not 0 < k < 1.02: return
    q = np.random.default_rng(seed); b = Body(); ms = [b.mat(mix(col, k_, .22), shade=.32) for k_ in ('#2a1420', '#ffd8a0')]; p = np.asarray(p, float)
    for i in range(n): a, R, hh, s, T_ = q.uniform(0, TAU), r * q.uniform(.3, 1), h * q.uniform(.4, 1.1), size * q.uniform(.4, 1.3), q.uniform(.55, 1.); u = min(1, k / T_); X = p + V(math.cos(a) * R * u, 4 * hh * u * (1 - u) + s * .3, math.sin(a) * R * u); w = u * q.uniform(4, 11); b.box(X, V(s, s * .7, s * .85) * .6 * (1 if k < .9 else (1.02 - k) / .12), ms[i % 2], rotX(w) @ rotZ(w * .7 + i))
    put(c, cam, b, 1.2, t=t)
def dustring(c, cam, p, k, r=3., h=.5, n=22, col='#d8a878', seed=0, t=0., squash=1.):
    """A ring of dust running outwards over the ground, solid, round everybody's feet."""
    if skip() or not 0 < k < 1: return
    q = np.random.default_rng(seed); p = np.asarray(p, float); R = r * eout(k, 0, 1, 2.6); s = h * min(1, k * 6) * (1 - ein(k, .35, 1, 1.6)); L = []
    for i in range(n * 5): a = (i + q.uniform(-.5, .5)) / (n * 5) * TAU; z = s * q.uniform(.35, .9); L.append((p + V(math.cos(a) * R * q.uniform(.74, 1.06), z * .4 + q.uniform(0, .7) * s, math.sin(a) * R * squash * q.uniform(.74, 1.06)), z))
    cloudlets(c, cam, L, col, .94, 7)
def trail3(c, cam, P, t, n=3, life=.7, size=.22, col='#d8a878', dark='#4a2028', every=.03, rise=.5, seed=0):
    """What something leaves behind as it moves along P(t) (metres): dust behind wheels, smoke behind a burning arrow. Solid puffs that swell, rise and vanish."""
    if skip(): return
    i0 = int(t / every); L = []
    for i in range(max(0, i0 - int(life / every) - 1), i0 + 1):
        u = (t - i * every) / life
        if not 0 < u < 1: continue
        q = np.random.default_rng(seed * 1000 + i); [L.append((np.asarray(P(i * every, t), float) + q.normal(size=3) * size * (.35 + .5 * u) + V(0, rise * u, 0), size * q.uniform(.5, 1.) * (.4 + 1.3 * u) * min(1, (1 - u) * 2.2))) for _ in range(n)]
    cloudlets(c, cam, L, col, .92, 5, dark)
def streaks(c, cam, u, t, n=46, speed=26., box=(9, 4, 9), at=(0, 1.5, 0), col='#fff4d8', a=.55, ln=1.6, seed=0, w=.010):
    """Lines of speed hanging in the air of the place itself (metres), rushing past along direction u."""
    if skip(): return
    q = np.random.default_rng(seed); u = uni(np.asarray(u, float)); L = float(np.abs(np.asarray(box) * u).sum()) * 2 + ln
    for i in range(n):
        o = V(*at) + q.uniform(-1, 1, 3) * box; o = o - u * (o - V(*at)) @ u; k = (q.uniform() * L + speed * q.uniform(.7, 1.3) * t) % L - L / 2; A, B = cam(o + u * k), cam(o + u * (k + ln * q.uniform(.5, 1.4)))
        if A[3] < .35 or B[3] < .35 or unseen(cam, o + u * k, .1): continue
        d = perp(uni(B[:2] - A[:2] + 1e-3)); c.drawPath(poly([A[:2], B[:2] + d * float(B[2]) * w, B[:2] - d * float(B[2]) * w]), paint(col, a * q.uniform(.4, 1)))
def volley(c, cam, t, a, b, n=60, spread=(9, 0, 5), T=1.6, arc=7., gap=.5, seed=0, L=.85, fire_=False, every=None, size=1.):
    """A cloud of arrows from round a to round b (metres), solid, each on its own arc; they stay stuck in the ground. every: a new cloud each so many seconds."""
    if skip(): return
    q = np.random.default_rng(seed); B_ = Body(); wd, st, rd = B_.mat('#6a3a22', shade=.2), B_.mat('#e8eef6', shade=.25, gloss=.6), B_.mat('#c8321e', shade=.2); F = []
    for i in range(n):
        s = V(*a) + q.uniform(-1, 1, 3) * spread; e = V(*b) + q.uniform(-1, 1, 3) * spread; e[1] = max(0., e[1]); u = (t - q.uniform(0, gap)) / T; u = u % (every / T) if every else u
        if u < 0: continue
        f = lambda v: lerp(s, e, v) + V(0, 4 * arc * v * (1 - v), 0); v = min(u, 1.); p = f(v); d = uni(f(v) - f(v - .02)); z = float((p - cam.p) @ cam.f)
        if z < .15 or (u > 1 and e[1] > .01): continue
        l = L * size; r = max(.006 * size, z * .0011); B_.tube([p - d * l, p], r, wd, 4); B_.tube([p - d * .02, p + d * .12 * size], [r * 3.2, r * .2], st, 5); x = uni(np.cross(d, V(.1, 1, .2))); [B_.slab([p - d * l, p - d * (l - .16 * size), p - d * (l - .10 * size) + y * .055 * size, p - d * (l + .05) + y * .055 * size], rd) for y in (x, np.cross(x, d))]; fire_ and F.append(p)
    B_.V and put(c, cam, B_, 0., t=t, throw=False); [glow(c, cam(p), float(cam(p)[2]) * .5, '#ff9a2a', .8) for p in F if cam(p)[3] > .3 and not unseen(cam, p, .1)]
def boom(c, cam, p, k, r=3., col='#ffb03a', seed=0):
    """A burst of light at p: a white heart, a ring, a star of flame. k 0..1"""
    if skip() or not 0 < k < 1: return
    s = cam(p); R = float(s[2]) * r; q = np.random.default_rng(seed); o = eout(k, 0, 1, 3); glow(c, s, R * 2.4 * o, col, .95 * (1 - k)); c.drawPath(poly([s[:2] + V(math.cos(a), math.sin(a)) * R * o * (q.uniform(.7, 1.25) if i % 2 else .42) * (1 - .3 * k) for i, a in enumerate(np.linspace(0, TAU, 36, endpoint=False))]), paint(mix(col, '#c8321e', k), cl(1.6 * (1 - k)))); c.drawCircle(float(s[0]), float(s[1]), R * .52 * o * (1 - k), paint('#fffbe8', cl(2 * (1 - k)))); c.drawCircle(float(s[0]), float(s[1]), R * 1.7 * o, paint('#fff0c0', .8 * (1 - k), stroke=max(1., R * .10 * (1 - k))))
