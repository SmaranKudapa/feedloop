"""Cartoon people. The skeleton is figure.Person's; the drawing is flat colour, one bold line, one hard shadow, rubbery limbs, big faces.
Joints never show: an arm's line is left out where it grows from the body. Hands really hold: palm, then the thing, then the fingers over it."""
from figure import *
LINE = '#2a1220'
def rib(P, R, a=True, b=True): return ribbon(P, R, a, b)
def bez(a, b, c, n=16): u = np.linspace(0, 1, n)[:, None]; return a * (1 - u) ** 2 + 2 * b * u * (1 - u) + c * u * u
def uni(v): return v / (np.linalg.norm(v) + 1e-6)
def perp(v): return V(-v[1], v[0])
class Pen:
    """Fill + hard shadow + bold line."""
    def __init__(s, c, light=(-.5, -.86), shade='#4a1a5a', k=.26, line=LINE): s.c, s.L, s.sh, s.k, s.line = c, uni(V(*light)), shade, k, line
    def shape(s, path, col, lw, size=0, inner=None, skip=None, shade=True, line=True):
        c = s.c
        if line and lw:
            c.save(); skip is not None and c.clipPath(skip, skia.ClipOp.kDifference, True); c.drawPath(path, paint(s.line, stroke=lw * 2)); c.restore()
        c.drawPath(path, paint(col))
        if inner or (shade and size):
            c.save(); c.clipPath(path, True); inner and inner(c)
            if shade and size: m = skia.Path(path); d = s.L * size; m.offset(float(d[0]), float(d[1])); r = skia.Op(path, m, skia.PathOp.kDifference_PathOp); r and c.drawPath(r, paint(s.sh, s.k))
            c.restore()
    def stroke(s, P, w, col=None, closed=False, a=1.): s.c.drawPath(P if isinstance(P, skia.Path) else smooth(P, closed), paint(col or s.line, a, stroke=w))
    def dot(s, p, r, col, a=1.): s.c.drawCircle(float(p[0]), float(p[1]), float(max(r, .1)), paint(col, a))
def held(fn, **hands):
    """held(draw, R=(x, y, z)): draw(J) paints the thing; each hand's fingers close over it, reaching towards the given place (or ('dir', x, y) on screen)."""
    return dict(draw=fn, hands=hands)

class Toon(Person):
    X = dict(lw=.0125, neckr=.075, nk=1.12, belly=0., nose='bulb', brow=.09, eyes=(.30, .37), gap=.40, ey=.10, hair='#2a1430', hand=.085, ra=(.075, .07, .06), rl=(.10, .085, .07), foot=.13, gold='#ffc428', pants=.62, flare=1.25, collar=True, cape=None, hat=None, stache=0, beard=0, freckle=False, bangles=True, chin=0., headw=1., headh=1., lash=False, hairs='mop')
    def __init__(s, **k): super().__init__(**{**s.X, **k})
    # ---- pieces
    def limbpath(s, a, b, c, R, z): q = b + (b - (a + c) / 2) * .30; P = bez(a, q, c); u = np.linspace(0, 1, len(P)); return P, np.interp(u, np.linspace(0, 1, len(R)), R) * z
    def spine(s, cam, J, p):
        v = p.get('yaw', 0) - p['camyaw']; cv, sv = abs(math.cos(v)), math.sin(v); T = J['T']; TT = J['TT']; w = lambda q: math.hypot(q[0] * math.cos(v), q[1] * math.sin(v)); q = 1 / math.sqrt(max(.5, p.get('squash', 1.)))
        N = cam(J['neck'])[:2]; Ct = cam(J['chest'])[:2]; H_ = cam(J['hip'])[:2]; f = cam.dir(J['B'] @ V(0, 0, 1))[:2]; B = lerp(H_, Ct, .42) + f * s.belly * .5 * J['S']; L = cam(J['hip'] - T @ V(0, .07, 0))[:2]; return N, Ct, B, H_, L, w(s.chest) * q, w(s.waist) * q, w(s.hip) * q, sv, cv
    def body(s, pen, cam, J, p, t):
        S = J['S']; N, Ct, B, H_, L, wc, ww, wh, sv, cv = s.spine(cam, J, p); n1 = perp(uni(N - Ct)); n2 = perp(uni(Ct - B)); n3 = perp(uni(B - H_)); r = s.neckr * S; top = lerp(Ct, N, .62); side = lambda k: [N + n1 * k * r, lerp(Ct, N, .72) + n1 * k * r * 1.1, top + n1 * k * wc * S * .82, Ct + n2 * k * wc * S, B + n2 * k * ww * S, H_ + n3 * k * wh * S, L + n3 * k * wh * S * .7]
        P = side(1) + side(-1)[::-1]; path = smooth(P); hd = cam(J['head'])[:2]; nk = rib([lerp(Ct, N, .5), N, lerp(N, hd, .45)], [r * 1.05, r, r]); path = union(path, nk); J['bodypath'] = path; pen.shape(path, s.skin, J['lw'], S * .055); s.chestbits(pen, cam, J, p, t, n2, wc, sv)
    def chestbits(s, pen, cam, J, p, t, n, wc, sv):
        S = J['S']
        if abs(p.get('yaw', 0) - p['camyaw']) > 1.6: return
        pt = lambda x, y, z=1.: cam(J['chest'] + J['TT'] @ V(x * s.chest[0], y * s.torso, z * s.chest[1]))[:2]
        if s.collar: q = [pt(-.62, .20, .6), pt(-.36, .02), pt(0, -.05, 1.08), pt(.36, .02), pt(.62, .20, .6)]; c = curve(q, 6); pen.stroke(poly(c, False), S * .040 + J['lw'] * 1.6); pen.stroke(poly(c, False), S * .040, s.gold); m = pt(0, -.075, 1.1); pen.dot(m, S * .036 + J['lw'] * .8, pen.line); pen.dot(m, S * .036, '#e8283c')
        if s.belly > .02: pen.stroke([pt(-.06, -.46), pt(0, -.50, 1.1), pt(.06, -.46)], J['lw'] * 1.1)
    def leg(s, pen, cam, J, sd, p):
        S = J['S']; a, b, c = (cam(J[n + sd])[:2] for n in ('th', 'kn', 'fo')); P, R = s.limbpath(a, b, c, s.rl, S); v = p.get('yaw', 0) - p['camyaw'] + p.get('toe' + sd, 0) + (.45 if sd == 'L' else -.45) * (abs(math.sin(p.get('yaw', 0) - p['camyaw'])) < .6); roll = p.get('footroll' + sd, J['roll']); x = V(math.cos(roll), math.sin(roll)); y = perp(x); f = s.foot * S; sx = math.sin(v); c0 = c + y * f * .08 + x * f * .62 * sx; rx = f * (.62 + .42 * abs(sx)); foot = smooth([c0 - x * rx, c0 - x * rx * .7 - y * f * .48, c0 - y * f * .56, c0 + x * rx * .7 - y * f * .48, c0 + x * rx, c0 + x * rx * .8 + y * f * .30, c0 + y * f * .36, c0 - x * rx * .8 + y * f * .30]); pen.shape(union(rib(P, R), foot), s.skin, J['lw'], S * .03)
        tx = c0 + x * rx * (.62 * np.sign(sx) if abs(sx) > .3 else 0); [pen.stroke([tx + x * f * k + y * f * .30, tx + x * f * k + y * f * .08], J['lw'] * .9) for k in ((-.14, .14) if abs(sx) > .3 else (-.24, 0, .24))]
        if s.bangles and s.pants < .95: q = P[-4]; n = perp(uni(P[-3] - P[-5])); s.ring(pen, q, n, R[-4], J)
    def ring(s, pen, q, n, r, J, w=.36): d = perp(n); a, b = q - n * r * 1.12, q + n * r * 1.12; pen.shape(smooth([a - d * r * w, q - d * r * w * 1.25, b - d * r * w, b + d * r * w, q + d * r * w * .9, a + d * r * w], True, .4), s.gold, J['lw'] * .85, r * .25)
    def cloth(s, pen, cam, J, p, t):
        S = J['S']; N, Ct, B, H_, L, wc, ww, wh, sv, cv = s.spine(cam, J, p); up = uni(B - L); n = perp(up); parts = [smooth([H_ + n * wh * S * 1.0, H_ + up * S * .01, H_ - n * wh * S * 1.0, L - n * wh * S * 1.12, L - up * S * .05, L + n * wh * S * 1.12])]; ends = []
        for sd in 'LR':
            a, b, c = (cam(J[k + sd])[:2] for k in ('th', 'kn', 'fo')); P, R = s.limbpath(a, b, c, s.rl, S); m = max(3, int(len(P) * s.pants)); u = np.linspace(0, 1, m); Q = P[:m]; w = np.interp(u, [0, 1], [wh * S * .60 + S * .02, R[m - 1] * s.flare + S * .02]); tb = rib(Q, w, True, False); parts.append(tb); d = uni(Q[-1] - Q[-2]); ends.append((Q[-1], perp(d), w[-1], d, tb, float(cam(J['kn' + sd])[3])))
        path = union(*parts); cut = H_ + up * S * .012; path = skia.Op(path, poly([cut + n * S * 2, cut - n * S * 2, cut - n * S * 2 + up * S * 2, cut + n * S * 2 + up * S * 2]), skia.PathOp.kDifference_PathOp) or path
        def inner(c):
            for e, m, w, d, tb, _ in sorted(ends, key=lambda q: -q[5]): c.save(); c.clipPath(tb, True); c.drawPaint(paint(s.wear)); c.drawPath(poly([e - m * w * 1.3 - d * S * .035, e + m * w * 1.3 - d * S * .035, e + m * w * 1.3 + d * S * .05, e - m * w * 1.3 + d * S * .05]), paint(s.hem)); [c.drawLine(*map(float, e + m * w * k - d * S * .05), *map(float, e + m * w * k * .45 - d * S * .17), paint(pen.line, .55, stroke=J['lw'] * .9)) for k in (-.35, .4)]; c.restore()
        pen.shape(path, s.wear, J['lw'], S * .05, inner)
        a, b = H_ - n * wh * S * 1.1, H_ + n * wh * S * 1.1; h = S * .036; q = H_ + V(sv * wh * S * .55, 0); pen.shape(smooth([a + up * (h * 1.6), H_ + up * h * .75, b + up * h * 1.6, b - up * h * .5, H_ - up * h * 1.35, a - up * h * .5], True, .5), s.gold, J['lw'], S * .018)
        if cv > .25 or True: pen.dot(q - up * h * .3, h * 1.15 + J['lw'], pen.line); pen.dot(q - up * h * .3, h * 1.15, '#e8283c'); pen.dot(q - up * h * .3 - V(h * .35, h * .35), h * .3, '#ffd0c0')
    def arm(s, pen, cam, J, sd, p, front=True):
        S = J['S']; a, b, c = (cam(J[n + sd])[:2] for n in ('sh', 'el', 'ha')); P, R = s.limbpath(a, b, c, s.ra, S); path = rib(P, R); skip = None
        if front and J.get('bodypath'): skip = skia.Op(oval(a, R[0] * 1.55, R[0] * 1.55), J['bodypath'], skia.PathOp.kIntersect_PathOp)
        J['P' + sd] = P; hold = sd in J['hold']; pen.shape(path, s.skin, J['lw'], S * .028, None, skip); s.hand_(pen, J, sd, p, P, hold)
        if s.bangles: i = int(len(P) * .78); s.ring(pen, P[i], perp(uni(P[i + 1] - P[i - 1])), R[i], J); i = int(len(P) * .30); s.armlet and s.ring(pen, P[i], perp(uni(P[i + 1] - P[i - 1])), R[i], J, .22)
    armlet = True
    def hand_(s, pen, J, sd, p, P, hold):
        h = P[-1]; d = uni(P[-1] - P[-4]); z = s.hand * J['S']; g = p.get('grip' + sd, 'relax'); a = p.get('wrist' + sd, 0.); d = V(d[0] * math.cos(a) - d[1] * math.sin(a), d[0] * math.sin(a) + d[1] * math.cos(a)); n = perp(d) * (1 if (sd == 'L') == (abs((p.get('yaw', 0) - p['camyaw'] + math.pi) % TAU - math.pi) < 1.6) else -1) * p.get('flip' + sd, 1); c = h + d * z * .45; lw = J['lw']; at = lambda x, y: c + d * z * x + n * z * y; fing = lambda a0, y, l, w=.27, bend=0: rib(curve([at(.25, y), at(.25 + l * .55 * math.cos(a0), y + l * .55 * math.sin(a0)), at(.25 + l * math.cos(a0 + bend), y + l * math.sin(a0 + bend))], 5), np.full(11, w * z)); palm = smooth([at(-.75, -.42), at(.05, -.72), at(.62, -.50), at(.72, 0), at(.62, .50), at(.05, .72), at(-.75, .42)]); col = s.skin
        if hold: pen.shape(palm, col, lw, z * .3); return
        if g == 'fist' or g == 'hold':
            k = smooth([at(-.7, -.45), at(-.1, -.86), at(.7, -.80), at(1.0, -.2), at(.98, .35), at(.55, .78), at(-.2, .74), at(-.75, .42)]); pen.shape(k, col, lw, z * .3); [pen.stroke([at(.98, y), at(.52, y + .03)], lw * 1.1) for y in (-.38, .0, .36)]; pen.shape(rib(curve([at(-.25, -.62), at(.10, -.50), at(.30, -.12)], 5), np.full(11, .24 * z)), col, lw * .9, 0)
        elif g == 'point': pen.shape(fing(0, -.35, 1.35, .26), col, lw, 0); k = smooth([at(-.7, -.4), at(0, -.72), at(.62, -.55), at(.8, .0), at(.7, .55), at(.1, .75), at(-.7, .42)]); pen.shape(k, col, lw, z * .3); [pen.stroke([at(.78, y), at(.36, y)], lw) for y in (.0, .34)]
        else:
            sp, l, bn = dict(open=(.40, 1.02, 0), flat=(.10, .95, 0), relax=(.16, .78, .45), claw=(.36, .95, .9)).get(g, (.16, .78, .45)); fs = [fing(sp * k, y, l * q, .27, bn * (1 if k >= 0 else .4)) for k, y, q in ((-1, -.42, .92), (0, 0, 1.05), (1, .42, .92))]; th = rib(curve([at(-.15, -.45), at(.12, -.95 - .15 * (g == 'open')), at(.42, -1.22 if g == 'open' else -1.0)], 5), np.full(11, .25 * z)); pen.shape(union(palm, th, *fs), col, lw, z * .3)
            if g != 'open' and g != 'claw': [pen.stroke([at(.62, y), at(.95, y + .05 * bn)], lw * .9) for y in (-.21, .21)]
    def fingers(s, pen, cam, J, sd, spec):
        """Three fingers closing over the held thing."""
        h = J['P' + sd][-1]; z = s.hand * J['S']; ln = spec[3] if isinstance(spec[0], str) and len(spec) > 3 else .95; w = V(float(spec[1]), float(spec[2])) if isinstance(spec[0], str) else cam(spec)[:2] - h; w = uni(w); n = perp(w); d = uni(h - J['P' + sd][-4]); c = h + d * z * .35
        for y in (-.46, 0, .46): q = c + n * z * y; pen.shape(rib(curve([q - w * z * .30, q + w * z * ln * .35, q + w * z * ln], 5), np.full(11, .265 * z)), s.skin, J['lw'], z * .12, shade=False)
    # ---- head
    def frame(s, cam, J, p):
        yw, pt, rl = (*p.get('head', (0, 0, 0)), 0, 0)[:3]; yw -= p['camyaw']; h = cam(J['head']); r = s.head * h[2]; u = V(math.sin(rl), -math.cos(rl)); x = V(math.cos(rl), math.sin(rl)); st = p.get('stretch', 1.); return h[:2], r, x / math.sqrt(st), u * st, yw, pt
    def head_(s, pen, cam, J, p, t):
        c0, r, x, u, yw, pt = s.frame(cam, J, p); F = lambda a, b: c0 + x * a * r + u * b * r; f = p.get('face', 'calm'); f = MOOD[f] if isinstance(f, str) else f; yw = (yw + math.pi) % TAU - math.pi; back = abs(yw) > 1.75; yw = cl(yw, -1.05, 1.05); sy = math.sin(yw); lw = J['lw']; G = dict(F=F, r=r, f=f, sy=sy, yw=yw, pt=pt, lw=lw, t=t, back=back, p=p, x=x, u=u); s.behind(pen, G)
        jaw = max(0, f['mo']) * .22 + s.chin; W_, H2 = s.headw, s.headh; pen.shape(s.skull(F, sy, jaw, W_, H2, f), s.skin, lw, r * .16, lambda c: s.blush(c, G)); 
        for k in (1, -1):
            ex = k * W_ * math.cos(yw) * .98 - sy * .30
            if s.ears and (k * sy <= .35): q = F(ex + (k * .06), -.02); pen.shape(smooth([q + u * r * .22, q + x * k * r * .22 + u * r * .12, q + x * k * r * .16 - u * r * .16, q - u * r * .24, q - x * k * r * .12]), s.skin, lw, 0); pen.stroke([q + x * k * r * .10 + u * r * .08, q + x * k * r * .02 - u * r * .02, q + x * k * r * .07 - u * r * .1], lw * .8); e = q - u * r * .30; pen.dot(e, r * .10 + lw, pen.line); pen.dot(e, r * .10, s.gold)
        if not back: s.face_(pen, G)
        s.above(pen, G)
    def skull(s, F, sy, jaw, W_, H2, f): b = sy * .10; return smooth([F(0, 1.0 * H2), F(.62 * W_, .84 * H2), F(.93 * W_ + b * .3, .30), F(.98 * W_ + b, -.22), F(.74 * W_ + b * 1.4, -.70 - jaw * .8), F(b * 2, -.92 - jaw), F(-.74 * W_ + b * 1.4, -.70 - jaw * .8), F(-.98 * W_ + b, -.22), F(-.93 * W_ + b * .3, .30), F(-.62 * W_, .84 * H2)])
    def blush(s, c, G):
        if G['back']: return
        F, r, sy, f = G['F'], G['r'], G['sy'], G['f']; [c.drawPath(oval(F(k * .62 + sy * .55, -.24), r * .17, r * .11), paint('#ff4a3a', .22 + .25 * f['cheek'])) for k in (1, -1) if k * sy < .7]
    def face_(s, pen, G):
        F, r, f, sy, yw, lw, t, p, x, u = (G[k] for k in ('F', 'r', 'f', 'sy', 'yw', 'lw', 't', 'p', 'x', 'u')); py = -G['pt'] * .8; ew, eh = s.eyes; pop = max(1., f['lid']) ; L = max(0., min(1., f['lid'])); blink = (t * .37 + s.head * 13) % 1.; L *= 0 if (blink > .965 and f['lid'] > .3) else 1; look = p.get('look', (0, 0)); on = lambda lon, lat: F(math.sin(lon + yw) * .93 * s.headw, lat + py); c = pen.c; E = []
        for k in ((1, -1) if sy <= 0 else (-1, 1)):  # far eye first
            lon = k * s.gap; sq = max(.62, math.cos(lon + yw) ** .6); q = on(lon, s.ey); a, b = ew * r * sq * pop, eh * r * pop; E.append((k, q, a, b)); eye = oval(q, a, b, math.atan2(x[1], x[0]))
            if L < .06: pen.stroke([q - x * a * .9 + u * b * .06, q - u * b * .26, q + x * a * .9 + u * b * .06], lw * 1.7); continue
            c.drawPath(eye, paint(pen.line, stroke=lw * 1.7)); c.drawPath(eye, paint('#fffdf4')); c.save(); c.clipPath(eye, True); ir = .44 * eh * r * (.55 + .45 * f['iris']); g = q + x * (sy * .30 + f['px'] + look[0]) * a * .8 + u * (f['py'] + look[1] - .06) * b - x * k * a * .16 * (1 - abs(sy)); pen.dot(g, ir * 1.0, s.iris); pen.dot(g, ir * .72, '#160a14'); pen.dot(g + V(-.34, -.40) * ir, ir * .36, '#ffffff')
            ba = f['ba'] * .55 * k; top = 1 - 2 * (1 - L); lid = [q - x * a * 1.4 + u * b * 2, q + x * a * 1.4 + u * b * 2, q + x * a * 1.4 + u * b * (top + ba * 1.0 + .02), q - x * a * 1.4 + u * b * (top - ba * 1.0 + .02)]
            if L < .98 or f['ba'] > .3: c.drawPath(poly(lid), paint(mix(s.skin, '#5a1a4a', .22))); c.drawLine(*map(float, lid[2]), *map(float, lid[3]), paint(pen.line, stroke=lw * 1.8))
            if f['low'] > .05: m = -1 + f['low'] * 1.1; lo = [q - x * a * 1.3 - u * b * 1.5, q + x * a * 1.3 - u * b * 1.5, q + x * a * 1.3 + u * b * (m - .25), q + u * b * (m + .12), q - x * a * 1.3 + u * b * (m - .25)]; c.drawPath(smooth(lo, True, .4), paint(s.skin)); c.drawPath(smooth(lo[2:], False), paint(pen.line, stroke=lw * 1.4))
            c.restore()
        s.mouth(pen, G, on)
        s.nose_(pen, G, on)
        for k, q, a, b in E: up = b * (.98 + .55 * f['bh']) + r * .10; i = q - x * k * a * .85 + u * (up - f['ba'] * r * .17); o = q + x * k * a * 1.05 + u * (up + f['ba'] * r * .12 - r * .03); m = (i + o) / 2 + u * r * (.07 + .05 * f['bh']); w = s.brow * r; pen.c.drawPath(rib(curve([i, m, o], 6), np.interp(np.linspace(0, 1, 13), [0, .3, 1], [w * 1.0, w * 1.15, w * .45])), paint(s.browcol or s.hair))
    browcol = None
    def nose_(s, pen, G, on):
        r, sy, lw, x, u = G['r'], G['sy'], G['lw'], G['x'], G['u']; q = on(0, -.16) + x * sy * r * .16
        if s.nose == 'long': e = q + x * r * ((.62 * sy) if abs(sy) > .2 else .06) - u * r * (.20 + .22 * (1 - abs(sy))); a = on(0, .10); n = perp(uni(e - a)); pen.shape(smooth([a + n * r * .07, e + n * r * .11, e + uni(e - a) * r * .10, e - n * r * .11, a - n * r * .07]), s.skin, lw, r * .05); a2 = lerp(a, q, .1); pen.c.drawPath(oval(a2, r * .10, r * .09), paint(s.skin))
        else: pen.shape(oval(q, r * .155, r * .13), s.nosecol or mix(s.skin, '#c8402a', .22), lw * .9, r * .06); pen.dot(q - x * r * .05 + u * r * .05, r * .032, '#ffffff', .7)
    nosecol = None
    def mouth(s, pen, G, on):
        r, f, sy, lw, x, u = (G[k] for k in ('r', 'f', 'sy', 'lw', 'x', 'u')); m = on(0, -.50) + x * sy * r * .10; w = .40 * f['mw'] * r * s.mouthw * (1 - .22 * abs(sy)); cu = f['mc'] * r * .17; mo = max(0, f['mo']); a, b = m - x * w + u * cu, m + x * w + u * cu
        if mo < .07: pen.stroke([a, m - u * cu * .55, b], lw * 1.9); [pen.stroke([q - x * k * r * .03 + u * r * .06, q + x * k * r * .045, q + x * k * r * .0 - u * r * .06], lw * 1.2) for q, k in ((a, -1), (b, 1)) if f['mc'] > .5]; return
        h = mo * r * .62; top = m - u * (cu * .35 - r * .02); bot = m - u * (h + cu * .2); path = smooth([a, lerp(a, top, .5) - u * cu * .18, top, lerp(b, top, .5) - u * cu * .18, b, lerp(b, bot, .62) + x * w * .16 - u * h * .10, bot, lerp(a, bot, .62) - x * w * .16 - u * h * .10], True, .5)
        def inner(c): c.drawPath(oval(bot + u * h * .05, w * .72, h * .46), paint('#ff6a6a')); c.drawPath(poly([a + u * r, b + u * r, b - u * h * .06 - u * r * .03, m - u * (cu * .35 + min(h * .34, r * .17)), a - u * h * .06 - u * r * .03]), paint('#fffaf0')) if f['teeth'] else None; s.teethline(c, m, a, b, u, x, h, cu, r, lw)
        pen.shape(path, '#7a1028', lw * 1.1, 0, inner)
    mouthw = 1.
    def teethline(s, c, *a): pass
    def behind(s, pen, G): pass
    def above(s, pen, G): pass
    def extra(s, pen, cam, J, p, t, when): pass
    # ---- all together
    def draw(s, pen, cam, p, t=0.):
        p = dict(p); v = cam.p - np.asarray(p['hip'], float); p.setdefault('camyaw', math.atan2(v[0], v[2])); J = s.solve(p); J['head'] = J['neck'] + (J['head'] - J['neck']) * s.nk / .95; J['S'] = cam(J['chest'])[2]; J['lw'] = cl(s.lw * J['S'], 2.2, 13); g = uni(cam(J['neck'])[:2] - cam(J['hip'])[:2]); J['roll'] = math.atan2(g[0], -g[1]) if 'tilt' in p else 0.; hs = p.get('held') or []; hs = [hs] if isinstance(hs, dict) else hs; J['hold'] = {k for h in hs for k in h['hands']}; z = lambda *n: float(np.mean([cam(J[i])[3] for i in n])); tz = z('chest', 'hip')
        # what lies behind what, by real distance: the farther shoulder's upper arm goes behind the chest, a forearm by its own depth, the nearer arm over the farther one, a held thing with the hand that holds it
        for sd in 'LR': P, _ = s.limbpath(*(cam(J[n + sd])[:2] for n in ('sh', 'el', 'ha')), s.ra, J['S']); J['P' + sd] = P
        lay = {}; zc = z('chest')
        for sd in 'LR':
            f = p.get('front' + sd, 0); lo = z('el' + sd, 'ha' + sd) > tz + .02; up = z('sh' + sd) > zc + .065 and z('el' + sd) > zc - .09 if s.split else lo; lay[sd] = ('f', 'f') if f > 0 else ('b', 'b') if f < 0 else ('b' if up or lo else 'f', 'b' if lo else 'f')
        deep = sorted('LR', key=lambda sd: -z('sh' + sd, 'el' + sd, 'ha' + sd)); drawn, todo = set(), list(hs)
        def things():
            for h in [h for h in todo if set(h['hands']) <= drawn]: todo.remove(h); h['draw'](J); [s.fingers(pen, cam, J, sd, spec) for sd, spec in h['hands'].items()]
        def arm(sd, part, front): s.arm(pen, cam, J, sd, p, front, **({'part': part} if part else {})); part != 'upper' and (drawn.add(sd), things())
        s.extra(pen, cam, J, p, t, 'back'); [arm(sd, None if lay[sd][1] == 'b' else 'upper', False) for sd in deep if lay[sd][0] == 'b']
        if s.legs: [s.leg(pen, cam, J, sd, p) for sd in sorted('LR', key=lambda q: -z('kn' + q, 'fo' + q))]
        s.trunk(pen, cam, J, p, t); s.extra(pen, cam, J, p, t, 'body'); fr = [sd for sd in deep if lay[sd][1] == 'f']; low = [sd for sd in fr if p.get('under' + sd)]; go = lambda sd: arm(sd, 'lower' if lay[sd][0] == 'b' else None, True); [go(sd) for sd in low]; s.head_(pen, cam, J, p, t); s.extra(pen, cam, J, p, t, 'head'); [go(sd) for sd in fr if sd not in low]; drawn |= set('LR'); things()
        s.extra(pen, cam, J, p, t, 'front'); return J
    split = False
    def trunk(s, pen, cam, J, p, t): s.body(pen, cam, J, p, t); s.cloth(pen, cam, J, p, t)

def lockpath(P, w0, w1=0.): Q = curve(P, 7); return rib(Q, np.interp(np.linspace(0, 1, len(Q)), [0, .35, 1], [w0 * .8, w0, w1]))
class Bhim(Toon):
    """A barrel with a big heart: jaw wider than his skull, forearms like clubs, hair that won't lie down, a gap in his grin."""
    def behind(s, pen, G):
        F, r, sy, t, p, lw = (G[k] for k in ('F', 'r', 'sy', 't', 'p', 'lw')); wx, wy = p.get('hairwind', (0, 0)); lf = p.get('hairlift', 0.); b = -sy * .30; ps = []
        for i, (x, y, l) in enumerate(((-.95, .10, .62), (.95, .10, .62), (-.62, -.25, .60), (.62, -.25, .60))): sw = .05 * math.sin(t * 2.4 + i * 1.3); e = (x * 1.42 + b + sw + wx, (y - l) * (1 - lf) + (y + l * 1.1) * lf + wy); ps.append(lockpath([F(x * .6 + b, y + .3), F(x * 1.18 + b, y - l * .25 * (1 - lf) + lf * .3), F(*e)], r * .34, r * .04))
        ps.append(smooth([F(-1.04 + b, .2), F(-.8 + b, .9), F(b, 1.18), F(.8 + b, .9), F(1.04 + b, .2), F(.8 + b, -.35), F(-.8 + b, -.35)])); pen.shape(union(*ps), s.hair, lw, 0)
        k = F(-sy * .25, 1.02); u, x = G['u'], G['x']; q = k + u * r * .42 + x * r * .05 * math.sin(t * 3.2); pen.shape(union(oval(q, r * .30, r * .27), lockpath([q, q + x * r * .22 + u * r * .30, q + x * r * .46 + u * r * .26], r * .13, r * .02), lockpath([q, q - x * r * .18 + u * r * .30, q - x * r * .40 + u * r * .34], r * .12, r * .02)), s.hair, lw, 0); s.ring(pen, k + u * r * .16, x, r * .17, dict(lw=lw), .45)
    def above(s, pen, G):
        F, r, sy, lw = (G[k] for k in ('F', 'r', 'sy', 'lw')); top = [F(-1.0 - sy * .05, .18), F(-.82, .82), F(0, 1.12), F(.82, .82), F(1.0 - sy * .05, .18)]
        if G['back']: pen.shape(smooth([F(-1.0, .3), F(-.8, .85), F(0, 1.1), F(.8, .85), F(1.0, .3), F(.95, -.4), F(.4, -.7), F(-.4, -.7), F(-.95, -.4)]), s.hair, lw, 0)
        else: m = sy * .55; z = [F(.90, .42), F(.66 + m * .4, .62), F(.42 + m * .6, .48), F(.16 + m * .8, .68), F(-.10 + m * .8, .50), F(-.38 + m * .6, .66), F(-.62 + m * .4, .50), F(-.88, .44)]; pen.shape(smooth(top + z, True, .55), s.hair, lw, 0); pen.stroke([F(-.55 + m * .3, .92), F(-.30 + m * .4, .98), F(-.05 + m * .4, .97)], lw * 1.6, lite(s.hair, .35, '#c07aff'))
        b = curve([F(-1.03, .34), F(sy * .35, .60 if not G['back'] else .3), F(1.03, .34)], 9); pen.stroke(poly(b, False), r * .19 + lw * 2); pen.stroke(poly(b, False), r * .19, s.gold); q = F(sy * .70, .58 - .04 * abs(sy))
        if not G['back']: pen.dot(q, r * .155 + lw, pen.line); pen.dot(q, r * .155, '#e8283c'); pen.dot(q + V(-.05, -.05) * r, r * .045, '#ffe0d8')
    def teethline(s, c, m, a, b, u, x, h, cu, r, lw): h > r * .2 and c.drawPath(poly([m - x * r * .055 + u * r * .2, m + x * r * .055 + u * r * .2, m + x * r * .05 - u * r * .4 * min(1, h / r), m - x * r * .05 - u * r * .4 * min(1, h / r)]), paint('#7a1028'))
class Dury(Toon):
    """All crown, very little boy: long face, long nose, heavy eyelids, noodle arms, a cape he keeps tripping on."""
    def extra(s, pen, cam, J, p, t, when):
        if when != 'back': return
        S = J['S']; w = np.asarray(p.get('wind', (.15, 0, -.1)), float); a = J['neck'] - J['TT'] @ V(0, .03, 0); g = p.get('gravity', 1.); P = [a]; n = 9
        for i in range(1, n): q = i / (n - 1); f = J['TT'] @ V(0, -.4, -1) * (1 - q) ** 2 + V(0, -1 * g, 0) + w * 1.4 + V(math.sin(t * 4 - q * 5), 0, 0) * .22 * q; P.append(P[-1] + uni(f) * s.capelen / (n - 1))
        Q = cam.many(P)[:, :2]; W_ = np.interp(np.linspace(0, 1, n), [0, .15, 1], [.10, .19, .33]) * S; R = rib(curve(Q, 4), np.interp(np.linspace(0, 1, 4 * (n - 1) + 1), np.linspace(0, 1, n), W_), True, False); d = uni(Q[-1] - Q[-2]); e = Q[-1]; m = perp(d); pen.shape(R, s.cape, J['lw'], S * .05, lambda c: (c.drawPath(poly([e - m * S - d * S * .05, e + m * S - d * S * .05, e + m * S + d * S * .1, e - m * S + d * S * .1]), paint(s.hem)), [c.drawPath(smooth([lerp(Q[2], Q[1], .3) + m * k * W_[2] * .5, Q[5] + m * k * W_[5] * .6, e + m * k * W_[-1] * .6], False), paint(pen.line, .4, stroke=J['lw'])) for k in (-1, .1, 1)]))
    def behind(s, pen, G):
        F, r, sy, t, p, lw = (G[k] for k in ('F', 'r', 'sy', 't', 'p', 'lw')); lf = p.get('hairlift', 0.); wx, wy = p.get('hairwind', (0, 0)); b = -sy * .28; ps = [smooth([F(-.98 + b, .3), F(-.6 + b, 1.0), F(.6 + b, 1.0), F(.98 + b, .3), F(.86 + b, -.5), F(-.86 + b, -.5)])]
        for k in (-1, 1): y = -.95 * (1 - lf) + .9 * lf; ps.append(lockpath([F(k * .62 + b, .1), F(k * .98 + b + wx * .4, y * .7), F(k * 1.12 + b + wx, y - .10 + wy), F(k * 1.52 + b + wx, y + .12 + wy)], r * .30, r * .05))
        pen.shape(union(*ps), s.hair, lw, 0); up = []
        n = 9; [up.append((i, -1.18 + 2.36 * i / (n - 1))) for i in range(n)]; tilt = p.get('crowntilt', 0.)
        for i, a in sorted(up, key=lambda q: q[0] % 2): l = 1.95 if i % 2 == 0 else 1.48; a += tilt; q = [F(math.sin(a - .17) * .92 - sy * .1, .32 + math.cos(a - .17) * .74), F(math.sin(a) * l * .98 - sy * .1, .38 + math.cos(a) * l * .86), F(math.sin(a + .17) * .92 - sy * .1, .32 + math.cos(a + .17) * .74)]; pen.shape(smooth(q, True, .12), s.gold if i % 2 == 0 else '#ff9a2a', lw, r * .10)
    def above(s, pen, G):
        F, r, sy, lw = (G[k] for k in ('F', 'r', 'sy', 'lw')); m = sy * .5
        if G['back']: pen.shape(smooth([F(-.9, .3), F(-.6, 1.0), F(.6, 1.0), F(.9, .3), F(.8, -.6), F(-.8, -.6)]), s.hair, lw, 0)
        else: pen.shape(smooth([F(-.90, .28), F(-.66, .98), F(0, 1.10), F(.66, .98), F(.90, .28), F(.72 + m * .3, .56), F(m, .74), F(-.72 + m * .3, .56)], True, .5), s.hair, lw, 0)
        b = curve([F(-.93, .50), F(sy * .3, .74), F(.93, .50)], 9); pen.stroke(poly(b, False), r * .27 + lw * 2); pen.stroke(poly(b, False), r * .27, s.gold); [(pen.dot(b[i], r * .085 + lw * .7, pen.line), pen.dot(b[i], r * .085, g)) for i, g in ((4, '#12b8a0'), (9, '#e8283c'), (14, '#12b8a0'))]
class Cobra(Toon):
    """Serpent people: one long body from neck to tail tip, a hood that opens with their temper, two very human arms."""
    collared = True
    def tubetop(s, J): return [J['neck'] + J['TT'] @ V(0, .06, 0), J['chest'], J['hip']]
    def tubeprof(s, h): return [0, h, h * 1.9, .62, .9, 1], [.72, 1.12, 1.0, .74, .36, .05]
    def trunk(s, pen, cam, J, p, t):
        P = p.get('tail') or [J['hip'] + V(0, -.3, 0), J['hip'] + V(.1, -.62, .1), J['hip'] + V(.5, -.7, .1), J['hip'] + V(.9, -.55, 0)]; Q = curve(s.tubetop(J) + [np.asarray(q, float) for q in P], 12); n = len(Q); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]); u = L / L[-1]; h = .42 / L[-1] * s.torso / .5; S = cam.many(Q); R = s.tube * np.interp(u, *s.tubeprof(h)) * S[:, 2]; T = np.gradient(S[:, :2], axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-6; N = np.stack([-T[:, 1], T[:, 0]], 1); f = cam.dir(J['B'] @ V(0, 0, 1))[:2]; bk = cl(-math.cos(p.get('yaw', 0) - p['camyaw']) * 2.2); k0 = np.sign(N[6] @ f) if abs(N[6] @ f) > .15 else 0; lw = J['lw']; c = pen.c
        mid = np.interp(u, [0, h * 1.6, h * 2.6], [k0 * .45, k0 * .45, -.55 if (N[:, 1] * R).sum() < 0 else .55]); bw = np.interp(u, [0, h * 1.6, h * 2.6, 1], [.58, .56, .42, .42])
        mid = np.where(u < h * 2.6, mid * (1 + bk), mid * (1 + .75 * bk)); bw = bw * (1 - bk) * (bk < .75)  # from behind we see its back, never its belly
        SD = N * (-1 if ((N @ pen.L) * R).sum() > 0 else 1)
        def seg(a, b):
            c.drawPath(rib(S[a:b, :2], R[a:b] + lw, a == 0, b == n), paint(pen.line)); path = rib(S[a:b, :2], R[a:b], a == 0, b == n); c.drawPath(path, paint(s.skin)); c.save(); c.clipPath(path, True); C0 = S[:, :2] + N * (mid * R)[:, None]; e1, e2 = C0 + N * (bw * R)[:, None], C0 - N * (bw * R)[:, None]; a2, b2 = max(0, a - 1), min(n, b + 1); c.drawPath(poly(list(e1[a2:b2]) + list(e2[a2:b2][::-1])), paint(s.belly_)); bk < .75 and [c.drawLine(*map(float, e1[i]), *map(float, e2[i] + T[i] * R[i] * .12), paint(mix(s.belly_, '#7a3a2a', .45), stroke=lw * .8)) for i in range(a, b) if i % 4 == 2]
            for i in range(a, b):
                if i % 9 == 4 and u[i] > h * 2.2 and R[i] > R[0] * .25: q = S[i, :2] - N[i] * R[i] * np.sign(mid[i]) * .52; z = R[i] * .26; c.drawPath(poly([q - T[i] * z * 1.3, q - N[i] * z, q + T[i] * z * 1.3, q + N[i] * z]), paint(s.spot))
            sd = SD; c.drawPath(poly([S[i, :2] + sd[i] * R[i] * 1.2 for i in range(a2, b2)] + [S[i, :2] + sd[i] * R[i] * .55 for i in range(b2 - 1, a2 - 1, -1)]), paint(pen.sh, pen.k)); c.restore()
        cross = any(np.linalg.norm(S[i, :2] - S[j, :2]) < R[i] + R[j] for i in range(12, n, 3) for j in range(i + 22, n, 3) if L[j] - L[i] > (R[i] + R[j]) / S[i, 2] * 1.7)
        if not cross: seg(0, n)
        m = 10; blocks = sorted([(S[a:min(n, a + m), 3].mean(), a, min(n, a + m)) for a in range(12, n - 1, m - 2)], key=lambda q: -q[0])
        # first all the line, in depth order, joined block to block so no seam crosses the body
        for _, a, b in blocks if cross else (): seg(max(0, a - 1), b)
        for _, a, b in blocks if cross else ():
            if False: q = rib(S[a - 2:a + 3, :2], R[a - 2:a + 3], False, False); near = [w for w in blocks if w[1] != a and w[0] < S[a, 3] - .05 and np.min(np.linalg.norm(S[w[1]:w[2], :2] - S[a, :2], axis=1)) < R[a] * 1.7 and abs(w[1] - a) > m]; not near and s.patch(pen, S, N, T, R, mid, bw, a, lw)
        J['bodypath'] = rib(S[:26, :2], R[:26])
        if cross: seg(0, 27)
        if not s.collared: return
        i = int(np.searchsorted(u, h * .95)); q = S[max(3, i // 3), :2]; e = N[max(3, i // 3)]; w = R[max(3, i // 3)]; d = T[max(3, i // 3)]; col = curve([q - e * w * 1.02 - d * w * .3, q + d * w * .5, q + e * w * 1.02 - d * w * .3], 6); pen.stroke(poly(col, False), w * .42 + lw * 2); pen.stroke(poly(col, False), w * .42, s.gold); pen.dot(q + d * w * .55, w * .22 + lw, pen.line); pen.dot(q + d * w * .55, w * .22, '#e8283c')
    def patch(s, pen, S, N, T, R, mid, bw, i, lw):
        """Hides the little end-line where two blocks of body meet."""
        a, b = max(0, i - 2), min(len(S), i + 3); c = pen.c; path = rib(S[a:b, :2], R[a:b], False, False); c.drawPath(path, paint(s.skin)); C0 = S[:, :2] + N * (mid * R)[:, None]; e1, e2 = C0 + N * (bw * R)[:, None], C0 - N * (bw * R)[:, None]; c.save(); c.clipPath(path, True); c.drawPath(poly(list(e1[a:b]) + list(e2[a:b][::-1])), paint(s.belly_)); sd = np.where((N @ pen.L) > 0, -1, 1)[:, None] * N; c.drawPath(poly([S[j, :2] + sd[j] * R[j] * 1.2 for j in range(a, b)] + [S[j, :2] + sd[j] * R[j] * .55 for j in range(b - 1, a - 1, -1)]), paint(pen.sh, pen.k)); c.restore()
    ears = False
    def behind(s, pen, G):
        F, r, sy, t, p, lw = (G[k] for k in ('F', 'r', 'sy', 't', 'p', 'lw')); o = .82 + .30 * p.get('flare', .5) + .02 * math.sin(t * 2.5); x0 = -sy * .30; q = [(x0 + a * o, y) for a, y in ((-.50, -1.75), (-1.25, -1.05), (-1.72, -.05), (-1.45, .85), (-.75, 1.32), (0, 1.42), (.75, 1.32), (1.45, .85), (1.72, -.05), (1.25, -1.05), (.50, -1.75))]
        def inner(c):
            c.drawPath(smooth([F(x0 + (a - x0) * .74, y * .80 - .06) for a, y in q]), paint(s.belly_)); [c.drawPath(smooth([F(x0 + a * .74 * k * o, y) for a, y in ((-1.3, z), (0, z - .16), (1.3, z))], False), paint(mix(s.belly_, '#7a3a2a', .4), stroke=lw)) for z, k in ((-.75, .72), (-1.05, .6), (-1.35, .5))]
            for k in (-1, 1): e = F(x0 + k * 1.22 * o, .22); c.drawCircle(*map(float, e), float(r * .27), paint(s.spot)); c.drawCircle(*map(float, e), float(r * .14), paint(s.belly_)); c.drawCircle(*map(float, e), float(r * .07), paint(pen.line))
        pen.shape(smooth([F(*w) for w in q]), s.skin, lw, r * .22, inner)
    def skull(s, F, sy, jaw, W_, H2, f): b = sy * .34; return smooth([F(0, .78), F(.58, .74), F(.86 + b * .2, .30), F(.92 + b * .9, -.24), F(.66 + b * 1.5, -.66 - jaw), F(b * 1.8, -.80 - jaw * 1.1), F(-.66 + b * 1.5, -.66 - jaw), F(-.92 + b * .9, -.24), F(-.86 + b * .2, .30), F(-.58, .74)])
    def nose_(s, pen, G, on): r, sy, lw, x, u = G['r'], G['sy'], G['lw'], G['x'], G['u']; q = on(0, -.20) + x * sy * r * .30; [pen.c.drawPath(oval(q + x * k * r * .11, r * .045, r * .07, k * .3), paint(pen.line)) for k in (1, -1)]
    def teethline(s, c, m, a, b, u, x, h, cu, r, lw): c.drawPath(poly([a + u * r, b + u * r, b - u * r * .04, m - u * (cu * .35 + r * .02), a - u * r * .04]), paint('#7a1028')); [c.drawPath(poly([m + x * k * r * .30 + u * r * .12, m + x * k * r * .14 + u * r * .12, m + x * k * r * .22 - u * r * .20 * min(1.2, h / r * 2.4)]), paint('#fffaf0')) for k in (1, -1)]
    def above(s, pen, G):
        F, r, sy, lw, f, t, x, u = (G[k] for k in ('F', 'r', 'sy', 'lw', 'f', 't', 'x', 'u')); m = sy * .4
        if not G['back'] and f['mo'] < .3 and not s.beard and (t * .5 + s.head * 31) % 1 > .80: q = F(sy * .42, -.52); a = .10 * math.sin(t * 40); e = q - u * r * .52 + x * r * a; [pen.stroke([q, lerp(q, e, .6), e + x * k * r * .16 - u * r * .10], lw * 1.5, '#ff3a4a') for k in (1, -1)]
        if s.stache and not G['back']: q = F(sy * .62, -.36); [pen.shape(lockpath([q + x * k * r * .02, q + x * k * r * .40 - u * r * .10, q + x * k * r * (.72 + .2 * s.stache) + u * r * (.05 + .28 * s.stache)], r * .15 * s.stache ** .5, r * .02), s.hair, lw, 0) for k in (1, -1)]
        if s.beard and not G['back']:
            o = max(0, f['mo']) * .32; w = .10 * math.sin(t * 2.1); pen.shape(smooth([F(-.80 + m, -.38), F(-.86 + m, -.95 - o), F(-.42 + m * 1.3, -1.45 - o), F(m * 1.4 + w, -s.beard - o), F(.42 + m * 1.3, -1.45 - o), F(.86 + m, -.95 - o), F(.80 + m, -.38), F(.46 + m * 1.3, -.70 - o), F(m * 1.5, -.80 - o), F(-.46 + m * 1.3, -.70 - o)], True, .55), s.hair, lw, r * .12); [pen.stroke([F(k * .3 + m * 1.3, -1.0 - o), F(k * .16 + m * 1.4 + w * .6, -s.beard * .82 - o)], lw * .8, mix(s.hair, '#5a4a7a', .5)) for k in (-1, 0, 1)]; q = F(sy * .70, -.34); [pen.shape(lockpath([q, q + x * k * r * .42 + u * r * .02, q + x * k * r * .86 - u * r * .28], r * .20, r * .03), s.hair, lw, r * .05) for k in (1, -1)]
        if s.hat:
            k = s.hat; b = curve([F(-.80, .52), F(m * .6, .70), F(.80, .52)], 8)
            for i, (a, h) in enumerate(((-.60, .55), (.60, .55), (-.30, .82), (.30, .82), (0, 1.10))): pen.shape(smooth([F(a - .20, .60), F(a * 1.12 - .13, .72 + h * k * .55), F(a * 1.2, .74 + h * k), F(a * 1.12 + .13, .72 + h * k * .55), F(a + .20, .60)], True, .5), s.gold, lw, r * .06); g = F(a * 1.1, .74 + h * k * .45); pen.dot(g, r * .075 + lw * .6, pen.line); pen.dot(g, r * .075, ('#e8283c', '#12b8a0')[i % 2])
            pen.stroke(poly(b, False), r * .20 + lw * 2); pen.stroke(poly(b, False), r * .20, s.gold)

BHIM = Bhim(head=.235, headw=1.10, headh=.98, torso=.44, chest=(.235, .19), waist=(.255, .215), hip=(.20, .175), belly=.05, sw=.215, hw=.10, ua=.215, fa=.215, th=.18, sh=.18, ra=(.075, .070, .105, .088), rl=(.10, .082, .066), hand=.105, foot=.135, neckr=.095, nk=1.06, skin='#d8803c', wear='#e8322a', hem='#ffc428', pants=.70, flare=1.55, brow=.115, eyes=(.255, .32), gap=.36, ey=.08, iris='#7a3a14', mouthw=1.15, chin=.05)
DURY = Dury(head=.185, headw=.84, headh=1.12, torso=.40, chest=(.135, .10), waist=(.105, .09), hip=(.125, .11), sw=.125, hw=.065, ua=.25, fa=.245, th=.25, sh=.25, ra=(.045, .038, .036, .038), rl=(.07, .055, .042), hand=.068, foot=.105, neckr=.042, nk=1.24, skin='#eab07a', wear='#6a1f6e', hem='#ffc428', pants=.94, flare=2.3, brow=.075, eyes=(.27, .33), gap=.42, ey=.12, iris='#2a8a5a', nose='long', mouthw=1.0, chin=.20, cape='#f0a01e', capelen=.72, hair='#241236')
SN = dict(legs=False, ears=False, head=.205, torso=.50, chest=(.14, .13), waist=(.14, .13), hip=(.14, .13), sw=.135, ua=.25, fa=.24, ra=(.050, .043, .040, .042), hand=.078, tube=.150, nk=1.25, eyes=(.29, .34), gap=.47, ey=.18, brow=.08, mouthw=1.45, iris='#e8a01e', armlet=True)
def cobra(skin='#22b090', belly='#ffe9a8', spot='#0f6a72', hair='#0f3a4a', **k): return Cobra(**{**SN, 'skin': skin, 'belly_': belly, 'spot': spot, 'hair': hair, **k})
NAGAS = [cobra(), cobra('#f2683a', '#ffe6b0', '#a82a3a', '#5a1420', stache=1.1), cobra('#3a86e8', '#d8f4ff', '#1c3a9a', '#142a6a'), cobra('#f0b428', '#fff4c0', '#c8641e', '#6a3010', stache=.8), cobra('#e84a6a', '#ffdcd0', '#8a1a4a', '#4a0f30'), cobra('#7ac03a', '#f4f8b8', '#2a7a3a', '#1c4a20')]
ARYAKA = cobra('#3a9a9a', '#ffeec0', '#1c5a6a', '#fbf4e4', beard=2.25, hat=.42, head=.225, brow=.17, eyes=(.27, .31), tube=.155, iris='#8a5a1e')
VASUKI = cobra('#f0a01e', '#fff2b8', '#c84a1e', '#6a2410', hat=.95, stache=1.5, head=.24, tube=.19, ra=(.065, .056, .052, .055), hand=.095, sw=.17, torso=.58)

def snake(pen, cam, P, col, belly='#ffe9a8', w=.045, mouth=0., t=0., lw=None, mood='angry'):
    """An ordinary (cartoon) snake along points; its head is at the last one."""
    Q = curve(P, 9); S = cam.many(Q); u = np.linspace(0, 1, len(Q)); R = w * np.interp(u, [0, .3, .85, 1], [.12, .95, .85, .75]) * S[:, 2]; lw = lw or cl(.0125 * float(S[-1, 2]), 2.2, 13); path = rib(S[:, :2], R); T = np.gradient(S[:, :2], axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-6; N = np.stack([-T[:, 1], T[:, 0]], 1); N *= 1 if (N[:, 1] * R).sum() > 0 else -1; c = pen.c
    def inner(c): c.drawPath(poly([S[i, :2] + N[i] * R[i] * 1.2 for i in range(len(S))] + [S[i, :2] + N[i] * R[i] * .35 for i in range(len(S) - 1, -1, -1)]), paint(belly)); [c.drawPath(oval(S[i, :2] - N[i] * R[i] * .25, R[i] * .5, R[i] * .30, math.atan2(T[i, 1], T[i, 0])), paint(mix(col, '#3a1030', .38))) for i in range(4, len(S) - 6, 6)]
    pen.shape(path, col, lw, 0, inner); h = S[-1, :2]; d = uni(S[-1, :2] - S[-5, :2]); n = perp(d); n = n if n[1] < 0 else -n; r = w * 1.75 * S[-1, 2]; rot = lambda v, g: V(v[0] * math.cos(g) - v[1] * math.sin(g), v[0] * math.sin(g) + v[1] * math.cos(g)); sg = 1 if rot(d, .3) @ n > 0 else -1; a = mouth * .75
    if mouth > .06: e = h + d * r * .1; up, lo = rot(d, a * sg), rot(d, -a * sg * .8); pen.shape(smooth([e - d * r * .3, e + up * r * 1.25, e + d * r * .5, e + lo * r * 1.15]), '#7a1028', lw); pen.stroke([e, e + d * r * 1.0, e + d * r * 1.35 + n * r * .15], lw * 1.3, '#ff4a5a'); pen.shape(smooth([h - d * r * .7 - n * r * .3, h - d * r * .1 - n * r * .45, e + lo * r * 1.2, e + lo * r * .5 + n * r * .1, h - d * r * .3]), col, lw, 0)
    else: up = d
    q = h; pen.shape(smooth([q - d * r * .85 + n * r * .45, q - d * r * .1 + n * r * .80, q + up * r * .75 + n * r * .45, q + up * r * 1.35 + n * r * .02, q + up * r * .7 - n * r * (.12 if mouth > .06 else .42), q - d * r * .6 - n * r * (.1 if mouth > .06 else .5)]), col, lw, r * .15)
    if mouth > .06: [pen.shape(poly([q + up * r * k + n * r * -.02, q + up * r * (k - .2) + n * r * .0, q + up * r * (k - .1) - n * r * .42]), '#fffdf4', lw * .5) for k in (1.12, .75)]
    e = q + up * r * .15 + n * r * .62; e = q + up * r * .25 + n * r * .40; pen.dot(e, r * .20 + 1, pen.line); pen.dot(e, r * .20, '#f0c040'); pen.stroke([e + n * r * .13, e - n * r * .13], r * .08, '#160a14'); pen.stroke([e - up * r * .30 + n * r * .24, e + up * r * .32 + n * r * .16], r * .07)
snake_ = snake
def snake(*a, **k): f = SOLIDS.get('snake'); return (f or snake_)(*a, **k)
snake.__doc__, snake.painted = snake_.__doc__, snake_
