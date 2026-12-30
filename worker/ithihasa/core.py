"""Drawing kit for Ithihasa's 2D films: a real camera over painted shapes. Everything is placed in space (metres; x right, y up, z towards us) and painted flat."""
import math, os, numpy as np, skia
WIDE = os.environ.get('FILM') == 'wide'  # episodes are wide, Shorts are tall
W, H = (1920, 1080) if WIDE else (1080, 1920); TAU = math.tau
def V(*a): return np.array(a, float)
def lerp(a, b, k): return a + (b - a) * k
def cl(x, a=0., b=1.): return a if x < a else b if x > b else x
def ease(x, a=0., b=1.): x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x)
def eout(x, a=0., b=1., p=3): return 1 - (1 - cl((x - a) / (b - a))) ** p
def ein(x, a=0., b=1., p=3): return cl((x - a) / (b - a)) ** p
def back(x, a=0., b=1., s=1.9): x = cl((x - a) / (b - a)) - 1; return x * x * ((s + 1) * x + s) + 1
def spring(x, f=3., d=5.): return 1 - math.exp(-d * x) * math.cos(TAU * f * x) if x > 0 else 0.
def keys(t, *kv, e=ease):
    """keys(t, (0, a), (1, b), ...): eased between values (numbers or vectors)."""
    if t <= kv[0][0]: return kv[0][1]
    for (a, x), (b, y) in zip(kv, kv[1:]):
        if t <= b: return x + (y - x) * e((t - a) / (b - a))
    return kv[-1][1]
def noise1(t, s=0.):
    i = math.floor(t); f = t - i; h = lambda n: (math.sin((n + s * 57.3) * 127.1) * 43758.5453) % 1 * 2 - 1; f = f * f * (3 - 2 * f); return h(i) * (1 - f) + h(i + 1) * f
def rotY(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rotX(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def rotZ(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
# ---- colour
def rgb(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float)
def hx(c): return '#%02x%02x%02x' % tuple(int(cl(x, 0, 255)) for x in c)
def mix(a, b, k): return hx(rgb(a) * (1 - k) + rgb(b) * k)
def C(h, a=1.): r = rgb(h); return skia.Color(int(r[0]), int(r[1]), int(r[2]), int(cl(a) * 255))
def dark(c, k=.45, to='#2a1040'): return mix(c, to, k)
def lite(c, k=.4, to='#fff2c8'): return mix(c, to, k)
def paint(col=None, a=1., blur=0, stroke=0, shader=None, mode=None, cap=True):
    p = skia.Paint(AntiAlias=True)
    if col: p.setColor(C(col, a))
    elif a < 1: p.setAlphaf(a)
    if shader: p.setShader(shader); p.setAlphaf(a)
    if stroke: p.setStyle(skia.Paint.kStroke_Style); p.setStrokeWidth(stroke); p.setStrokeJoin(skia.Paint.kRound_Join); p.setStrokeCap(skia.Paint.kRound_Cap if cap else skia.Paint.kButt_Cap)
    if blur: p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur))
    if mode: p.setBlendMode(getattr(skia.BlendMode, 'k' + mode))
    return p
def lin(p0, p1, *stops):
    cs = [s[1] if len(s) > 1 else s for s in stops]; return skia.GradientShader.MakeLinear([skia.Point(float(p0[0]), float(p0[1])), skia.Point(float(p1[0]), float(p1[1]))], [C(s[1], s[2] if len(s) > 2 else 1) for s in stops], [float(s[0]) for s in stops])
def rad(c, r, *stops): return skia.GradientShader.MakeRadial(skia.Point(float(c[0]), float(c[1])), float(max(r, .01)), [C(s[1], s[2] if len(s) > 2 else 1) for s in stops], [float(s[0]) for s in stops])
# ---- paths
def smooth(pts, closed=True, k=.5):
    """A soft curve through points."""
    k = min(k, .56)
    P = [np.asarray(p, float)[:2] for p in pts]; n = len(P); p = skia.Path(); p.moveTo(*P[0])
    for i in range(n if closed else n - 1):
        a, b, c, d = (P[(i + j) % n] for j in (-1, 0, 1, 2)) if closed else (P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, n - 1)]); q = b + (c - a) * k / 3; r = c - (d - b) * k / 3; p.cubicTo(*q, *r, *c)
    if closed: p.close()
    return p
def poly(pts, closed=True): p = skia.Path(); p.moveTo(*pts[0][:2]); [p.lineTo(*q[:2]) for q in pts[1:]]; closed and p.close(); return p
def oval(c, rx, ry, rot=0): p = skia.Path(); p.addOval(skia.Rect.MakeLTRB(-rx, -ry, rx, ry)); m = skia.Matrix(); m.setRotate(math.degrees(rot)); m.postTranslate(float(c[0]), float(c[1])); p.transform(m); return p
def union(*ps):
    r = ps[0]
    for p in ps[1:]: r = skia.Op(r, p, skia.PathOp.kUnion_PathOp) or r
    return r
def curve(P, n=18):
    """Dense points along a soft curve through P (any dimension)."""
    P = [np.asarray(p, float) for p in P]; out = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for j in range(n): t = j / n; out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(P[-1]); return np.array(out)
def ribbon(P, R, capa=True, capb=True):
    """The outline of a thick line whose width changes along it."""
    P = np.asarray(P, float)[:, :2]; R = np.asarray(R, float); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-6; N = np.stack([-T[:, 1], T[:, 0]], 1); L = P + N * R[:, None]; Q = P - N * R[:, None]; pts = list(L)
    if capb: a0 = math.atan2(N[-1][1], N[-1][0]); pts += [P[-1] + R[-1] * V(math.cos(a0 - a), math.sin(a0 - a)) for a in np.linspace(0, math.pi, 9)[1:-1]]
    pts += list(Q[::-1])
    if capa: a0 = math.atan2(-N[0][1], -N[0][0]); pts += [P[0] + R[0] * V(math.cos(a0 - a), math.sin(a0 - a)) for a in np.linspace(0, math.pi, 9)[1:-1]]
    p = poly(pts); p.setFillType(skia.PathFillType.kWinding); return skia.Simplify(p) or p

class Cam:
    """Where we look from. lens: how much we see (1 = natural, smaller = wider and more dramatic)."""
    def __init__(s, pos, at, lens=1.35, roll=0.): s.p = np.asarray(pos, float); f = np.asarray(at, float) - s.p; f /= np.linalg.norm(f); r = np.cross(f, V(0, 1, 0)); r /= np.linalg.norm(r) + 1e-9; u = np.cross(r, f); c, q = math.cos(roll), math.sin(roll); s.r, s.u, s.f = r * c + u * q, u * c - r * q, f; s.k = H / 2 * lens
    def __call__(s, p):
        """-> screen x, y, pixels per metre there, distance"""
        d = np.asarray(p, float) - s.p; z = max(d @ s.f, .05); return np.array([W / 2 + (d @ s.r) * s.k / z, H / 2 - (d @ s.u) * s.k / z, s.k / z, z])
    def many(s, P): d = np.asarray(P, float) - s.p; z = np.maximum(d @ s.f, .05); return np.stack([W / 2 + (d @ s.r) * s.k / z, H / 2 - (d @ s.u) * s.k / z, s.k / z, z], 1)
    def poly(s, P, near=.12):
        """A flat shape in space (points in metres) as we see it, cut off where it passes behind us: floors, carpets, pools, shadows. None if nothing of it is in front."""
        D = np.asarray(P, float) - s.p; z = D @ s.f; out = []; n = len(D)
        for i in range(n):
            a, b, za, zb = D[i], D[(i + 1) % n], z[i], z[(i + 1) % n]
            if za >= near: out.append(a)
            if (za >= near) != (zb >= near): k = (near - za) / (zb - za); out.append(a + (b - a) * k)
        if len(out) < 3: return None
        o = np.array(out); zz = np.maximum(o @ s.f, near); return poly(list(np.stack([W / 2 + (o @ s.r) * s.k / zz, H / 2 - (o @ s.u) * s.k / zz], 1)))
    def dir(s, v): v = np.asarray(v, float); return V(v @ s.r, -(v @ s.u), -(v @ s.f))  # screen x, screen y (down), towards us

class Ink:
    """How shapes are painted: a base, a soft-edged shadow side, a coloured edge light, a thin line in the shape's own darker colour. Never black."""
    def __init__(s, c, light=(-.55, -.8), shade='#3a1452', shk=.42, rim='#ffe2a0', rimk=.75, line=1.):
        s.c = c; s.L = V(*light) / math.hypot(*light); s.shade, s.shk, s.rim, s.rimk, s.line = shade, shk, rim, rimk, line
    def fill(s, path, col, size=60, line=True, shk=None, rim=True, soft=.09, depth=.34, grad=None, inner=None):
        c = s.c; k = s.shk if shk is None else shk; c.save(); c.clipPath(path, True); sh = mix(col, s.shade, k); c.drawPath(path, paint(sh)); m = skia.Path(path); d = s.L * size * depth; m.offset(float(d[0]), float(d[1])); b = path.getBounds()
        sd = lin((b.centerX() - s.L[0] * b.height() * -.5, b.top()), (b.centerX(), b.bottom()), (0, lite(col, .16)), (.55, col), (1, mix(col, s.shade, .14))) if grad is None else grad; c.drawPath(m, paint(shader=sd, blur=max(.8, size * soft)))
        if inner: inner(c)
        if rim and s.rimk: e = skia.Path(path); d = s.L * -max(2.2, size * .055); e.offset(float(d[0]), float(d[1])); r = skia.Op(path, e, skia.PathOp.kDifference_PathOp); r and c.drawPath(r, paint(s.rim, s.rimk, blur=max(.7, size * .012)))
        c.restore()
        if line and s.line: c.drawPath(path, paint(mix(col, '#2a0f3a', .66), .85, stroke=max(1.6, min(4.6, size * .034)) * s.line))
    def stroke(s, path, col, w, a=1.): s.c.drawPath(path, paint(col, a, stroke=w))
def glow(c, p, r, col, a=.6): c.drawCircle(float(p[0]), float(p[1]), float(r), paint(shader=rad(p, r, (0, col, a), (.4, col, a * .38), (1, col, 0)), mode='Screen'))

# ---------------------------------------------------------------- everything exists twice: painted, and (SOLID=1) as a real shape
SOLIDS = {}
def dual(space, *skip):
    """Every function of this module looks first whether a solid of the same name was registered. The painted one stays reachable as f.painted."""
    import functools, types
    for n, f in list(space.items()):
        if not isinstance(f, types.FunctionType) or n.startswith('_') or n in skip or f.__module__ != space['__name__'] or hasattr(f, 'painted'): continue
        def w(*a, _f=f, _n=n, **k): g = SOLIDS.get(_n); return g(*a, **k) if g else _f(*a, **k)
        functools.update_wrapper(w, f); w.painted = f; space[n] = w
