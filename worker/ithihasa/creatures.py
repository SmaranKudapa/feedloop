"""Animals and spirits, and how anyone walks: feet are placed by distance travelled, never by time, so nothing ever slides."""
from places import *
from epic import *
def walk(x0, z0, yaw, s, L=.44, h=.75, leg=.70, w=.055, lift=.10, arms=.24, sh=1.13, reach_=.46, **k):
    """A pose s metres along a straight walk. The standing foot stays exactly where it landed; the other swings to its next spot."""
    f, r = rotY(yaw) @ V(0, 0, 1), rotY(yaw) @ V(1, 0, 0); n = math.floor(s / L); u = s / L - n; o = V(x0, 0, z0); st = o + f * (n + .5) * L; e = ease(u, .06, .94); sw = o + f * lerp((n - .5) * L, (n + 1.5) * L, e); d = L * .5 * abs(1 - 2 * u); hip = min(h, .05 + math.sqrt(leg ** 2 - d ** 2)) ; P = o + f * s; hy = V(P[0], hip, P[2]); up = V(0, .05 + lift * math.sin(math.pi * u) ** .8, 0); dn = V(0, .05 + .045 * ease(u, .72, 1.), 0); ev = n % 2 == 0; a = -math.cos(math.pi * u) * (1 if ev else -1) * arms  # each arm swings with the leg of the other side
    arm_ = lambda g, v: hy + V(0, sh - h, 0) + r * g * (.26 - .05 * max(0, v / max(arms, .01))) + f * (v + .03) + V(0, -reach_ * .93 + .11 * max(0, v / max(arms, .01)) ** 1.6 * min(1.5, arms / .24) + .02 * max(0, -v / max(arms, .01)), 0); sg = 1 if ev else -1; hy = hy + r * .016 * sg * math.sin(math.pi * u)  # the front arm bends and comes a little inward; the weight goes over the standing foot
    q = dict(hip=hy, yaw=yaw, head=(yaw, 0, 0), lean=(-.022 * sg * math.sin(math.pi * u), .05), twist=-.18 * a / max(arms, .01), handL=arm_(1, a), handR=arm_(-1, -a), gripL='relax', gripR='relax'); A, B = st + dn, sw + up; q['footL'], q['footR'] = (A + r * w, B - r * w) if ev else (B + r * w, A - r * w); return {**q, **k}
def slither(x, z, d=1, amp=.13, y=0., h=.78, n=6, gap=.24): return [V(x + .02 * d, y + h * .55, z), V(x + .07 * d, y + .15, z + .03)] + [V(x + d * (.24 + i * gap), y + .105, z + amp * math.sin((x + d * (.24 + i * gap)) * 6.2) * min(1, .5 + i * .3)) for i in range(n)]
# ------------------------------------------------ elephants: of flesh, of light, of water
def elephant(c, cam, p, size, d=1, s=0., t=0., kind='real', dangle=False, trunk=0., rear=0., a=1., head=0.):
    """p: the ground under it; size: height at the shoulder (m); s: metres walked (its feet lock too); d: which way it faces; trunk: 0 down .. 1 raised."""
    q = cam(p); S = float(q[2]) * size; bob = 0 if dangle else .015 * math.sin(s / .45 * TAU); R_ = -rear * d; cr, sr = math.cos(R_), math.sin(R_); px, py = -.42, .42
    def P(x, y): y += bob * (y > .3); x, y = px + (x - px) * math.cos(rear) - (y - py) * math.sin(rear), py + (x - px) * math.sin(rear) + (y - py) * math.cos(rear); return V(q[0] + d * x * S, q[1] - y * S)
    st = 1.05
    def leg(hx, o, w=.105):
        if dangle: f = (hx + .05 * math.sin(t * 5 + o * 6), .06 + .03 * math.sin(t * 6 + o * 9)); k = (hx + .03, .28)
        else:
            u = (s / size / st + o) % 1; f = (hx + st * .6 * (.5 - u / .6), 0.) if u < .6 else (hx + st * .6 * (-.5 + ease((u - .6) / .4)), .13 * math.sin(math.pi * (u - .6) / .4)); k = (lerp(hx, f[0], .5) + .04, .26 + f[1] * .6)
        return rib(curve([P(hx, .56), P(*k), P(f[0], f[1] + .02)], 6), np.interp(np.linspace(0, 1, 13), [0, .5, 1], [w * 1.25, w * .92, w * .98]) * S, True, True)
    tr = 1 * trunk; w1 = .03 * math.sin(t * 2.6); T_ = [P(.80, .74 + head), lerp(P(.97, .52 + head), P(1.04, .82 + head), tr), lerp(P(1.0 + w1, .28 + head), P(1.17 + w1, 1.06 + head), tr), lerp(P(1.10 + w1 * 2, .10 + head), P(1.10 + w1 * 2, 1.30 + head), tr), lerp(P(1.22 + w1 * 2, .13 + head), P(1.28 + w1 * 2, 1.36 + head), tr)]
    body = smooth([P(-.74, .62), P(-.68, .86), P(-.36, 1.0), P(.05, .99), P(.34, .96), P(.40, .60), P(.26, .40), P(-.2, .36), P(-.58, .42)]); hd = smooth([P(.30, .92 + head), P(.44, 1.10 + head), P(.62, 1.14 + head), P(.78, 1.02 + head), P(.87, .80 + head), P(.84, .60 + head), P(.66, .52 + head), P(.42, .56 + head)]); tk = rib(curve(T_, 7), np.interp(np.linspace(0, 1, 29), [0, .4, 1], [.135, .085, .042]) * S); fl = .05 * math.sin(t * 3.2); ear = smooth([P(.50, 1.0 + head), P(.30, 1.02 + head), P(.10 - fl, .90 + head), P(.08 - fl, .66 + head), P(.24 - fl * .6, .46 + head), P(.40, .52 + head), P(.50, .70 + head)]); tail = rib(curve([P(-.72, .78), P(-.84, .60), P(-.82 + .05 * math.sin(t * 4), .34)], 5), np.linspace(.028, .014, 11) * S); tusk = lambda o: rib(curve([P(.74 + o, .62 + head), P(.90 + o, .50 + head), P(1.04 + o, .56 + head)], 5), np.linspace(.034, .008, 11) * S)
    L_ = [leg(-.50, .0), leg(-.38, .5), leg(.12, .25), leg(.24, .75)]
    if kind == 'real':
        pen = Soft(c, (.5, -.8)); lw = max(1.2, S * .006); g, g2 = '#8d8590', '#6f6874'
        for i in (1, 3): pen.shape(L_[i], g2, lw, S * .02)
        pen.shape(tail, g2, lw); pen.shape(tusk(-.03), '#e8dcc0', lw); pen.shape(union(body, L_[0], L_[2]), g, lw, S * .04)
        cl_ = smooth([P(-.44, 1.02), P(-.10, 1.03), P(.22, 1.0), P(.22, .56), P(.0, .50), P(-.22, .50), P(-.46, .56)], True, .35); cl_ = skia.Op(cl_, body, skia.PathOp.kIntersect_PathOp) or cl_; pen.shape(cl_, '#b8283a', lw, S * .02, lambda c: ([c.drawPath(smooth([P(-.5, y), P(-.1, y - .05), P(.26, y)], False), paint(GOLDC, stroke=S * .022)) for y in (.62, .93)], [c.drawCircle(*map(float, P(-.32 + i * .16, .77 - .02 * (i % 2))), float(S * .030), paint(GOLDC)) for i in range(4)]))
        pen.shape(union(hd, tk), g, lw, S * .035, lambda c: [c.drawLine(*map(float, lerp(T_[1], T_[2], v) + V(-.1, 0) * S), *map(float, lerp(T_[1], T_[2], v) + V(.1, .02) * S), paint('#5a5360', .5, stroke=lw)) for v in (0, .25, .5, .75)]); pen.shape(tusk(0), '#fbf3dc', lw); pen.shape(ear, '#857d89', lw, S * .03); c.drawPath(smooth([P(.42, .92 + head), P(.24, .88 + head), P(.20 - fl, .70 + head), P(.30, .58 + head)]), paint('#c88a90', .35)); pen.shape(smooth([P(.52, 1.13 + head), P(.66, 1.13 + head), P(.76, .92 + head), P(.70, .84 + head), P(.60, .96 + head)]), GOLDC, lw, S * .01); pen.dot(P(.66, 1.0 + head), S * .028, '#c8283c'); e = P(.70, .80 + head); pen.shape(oval(e, S * .026, S * .021), '#fbf5ea', lw); pen.dot(e, S * .015, '#2a1712'); pen.stroke([P(.64, .84 + head), P(.70, .86 + head), P(.76, .82 + head)], lw * 1.6)
    else:
        col, hi, dp = ('#ffb52e', '#fff3b8', '#ff7a1a') if kind == 'light' else ('#3fc0dc', '#e4fffb', '#1478a8'); al = a; mode = 'Screen' if kind == 'light' else None; whole = union(*L_, tail, body, hd, tk); b = whole.getBounds()
        if kind == 'light': c.drawPath(whole, paint(col, .30 * al, blur=S * .05, mode='Screen'))
        c.drawPath(whole, paint(shader=lin((b.left(), b.top()), (b.left(), b.bottom()), (0, hi, (.75 if kind == 'light' else .96) * al), (.35, col, (.60 if kind == 'light' else .92) * al), (1, dp, (.10 if kind == 'light' else .95) * al)), mode=mode)); [c.drawPath(pt, paint(hi, .85 * al, stroke=max(1.5, S * .010), mode=mode)) for pt in (whole, ear)]; c.drawPath(ear, paint(hi, .22 * al, mode=mode)); c.drawPath(tusk(0), paint('#ffffff', .9 * al, mode=mode)); e = P(.70, .80 + head); c.drawCircle(float(e[0]), float(e[1]), float(S * .022), paint('#ffffff', al)); glow(c, e, S * .09, hi, .9 * al)
        for i in range(14): v = (i * .618 + t * .5) % 1; z = P(-.7 + 1.5 * ((i * .37) % 1), .3 + .75 * v); c.drawCircle(float(z[0]), float(z[1]), float(S * .010 * (1.5 - v)), paint('#ffffff', .8 * al * math.sin(math.pi * v)))
    return P
def herd(c, cam, t, n, z=-3.6, speed=2.6, a=1., seed=0):
    """Elephants of light thundering by. n grows with every jar."""
    q = np.random.default_rng(9 + seed)
    for i in range(n): zz = z - (i % 3) * 1.1; sz = 1.75 + .5 * q.uniform(); sp = speed * q.uniform(.9, 1.15); span = 9 + (i % 3) * 1.6; x = ((t * sp + i * 2.35 + q.uniform(0, .8)) % span) - span / 2; f = min(1, (span / 2 - abs(x)) / 1.2); f > .02 and elephant(c, cam, (x, .0, zz), sz, 1, t * sp + i, t + i, 'light', trunk=.5 + .5 * math.sin(t * 1.7 + i * 2), a=a * f * (.80 - .12 * (i % 3)))
def spirit(c, draw, a, col=(1.12, .70, .16)):
    """Draws a whole figure as golden light."""
    m = []; [m.extend([.42 * k, .62 * k, .22 * k, 0, .10 * k]) for k in col]; m += [0, 0, 0, 1, 0]; p = skia.Paint(); p.setColorFilter(skia.ColorFilters.Matrix(m)); p.setAlphaf(float(a)); p.setBlendMode(skia.BlendMode.kScreen); c.saveLayer(None, p); import scene; scene.ghost(draw); c.restore()
def eyeslit(c, p, r, open_=1., look=0., col='#ffe06a', a=1.):
    """A great serpent's eye opening."""
    if open_ <= .02: return
    x, y = float(p[0]), float(p[1]); glow(c, (x, y), r * 3.2, col, .5 * open_ * a); E = smooth([(x - r, y), (x - r * .45, y - r * .62 * open_), (x + r * .3, y - r * .66 * open_), (x + r, y), (x + r * .3, y + r * .5 * open_), (x - r * .45, y + r * .48 * open_)], True, .55); c.drawPath(E, paint(shader=rad((x, y), r * 1.1, (0, '#fffbe0', a), (.45, col, a), (1, '#c8701a', a)))); c.save(); c.clipPath(E, True); c.drawPath(smooth([(x + look * r * .35, y - r * .8), (x + r * .13 + look * r * .35, y), (x + look * r * .35, y + r * .8), (x - r * .13 + look * r * .35, y)]), paint('#0a1a20', a)); c.restore()
dual(globals())
