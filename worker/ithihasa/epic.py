"""The Ithihasa cast, in the manner of the owner's Guru Tales figures: real proportions, oval faces, almond eyes, gold and silk, soft side light and no heavy outline.
Drawn on toon.py's rig, so every pose, turn and grip works the same way."""
from toon import *
INKC = '#2a1712'; GOLDL, GOLDC, GOLDD = '#ffe9a8', '#e8b84a', '#9a7428'
class Soft(Pen):
    """Light from one side, soft roundness, a hairline in the shape's own darker colour."""
    def __init__(s, c, light=(-.6, -.8), shade='#2a1238', k=.30, line=INKC): super().__init__(c, light, shade, k, line)
    def shape(s, path, col, lw, size=0, inner=None, skip=None, shade=True, line=True):
        c = s.c; b = path.getBounds(); sg = 1 if s.L[0] < 0 else -1; x0, x1 = (b.left(), b.right()) if sg > 0 else (b.right(), b.left()); y0, y1 = b.top(), b.bottom()
        if col == '#ffc428' or col == GOLDC: g = lin((x0, y0), (x1, y1), (0, GOLDL), (.35, GOLDC), (.75, '#c8943a'), (1, GOLDD))
        else: g = lin((x0, y0 + (y1 - y0) * .35), (x1, y0 + (y1 - y0) * .65), (0, lite(col, .20, '#ffe8c8')), (.42, col), (1, mix(col, s.sh, .34)))
        if line and lw: c.save(); skip is not None and c.clipPath(skip, skia.ClipOp.kDifference, True); c.drawPath(path, paint(mix(col, '#1a0a14', .62), .8, stroke=max(1.4, min(lw, 3.2)))); c.restore()
        c.drawPath(path, paint(shader=g))
        if inner or (shade and size):
            c.save(); c.clipPath(path, True); inner and inner(c)
            if shade and size: m = skia.Path(path); d = s.L * size * 1.3; m.offset(float(d[0]), float(d[1])); r = skia.Op(path, m, skia.PathOp.kDifference_PathOp); r and c.drawPath(r, paint(s.sh, s.k * .8, blur=max(1, size * .45)))
            c.restore()
class Epic(Toon):
    Y = dict(lw=.0045, head=.128, headw=.80, headh=1.0, nk=1.16, torso=.46, chest=(.165, .115), waist=(.118, .095), hip=(.135, .11), belly=.0, sw=.205, hw=.072, ua=.275, fa=.255, th=.365, sh=.355, ra=(.062, .066, .050, .054, .034), rl=(.086, .080, .054, .062, .036), hand=.054, foot=.098, neckr=.052, pants=.94, flare=2.15, hair='#17100e', gold=GOLDC, sash=None, armor=None, stache=None, beard=0, crown=None, eyekind='almond', browc=None, brow=.062, knot=False, lips='#8a3a34', iris='#4a2812', tail_=None, gem='#c8283c', hairlen=1.0, old=False, armlet=True)
    def __init__(s, **k): super().__init__(**{**s.Y, **k}); s.cape = None
    def solve(s, p): p.setdefault('shrugL', V(0, -.028, 0)); p.setdefault('shrugR', V(0, -.028, 0)); return super().solve(p)
    def limbpath(s, a, b, c, R, z): q = b + (b - (a + c) / 2) * .14; m = [lerp(a, q, k) for k in (0, .5, .86)] + [lerp(q, c, k) for k in (.14, .5, 1)]; P = curve(m, 4); u = np.linspace(0, 1, len(P)); return P, np.interp(u, np.linspace(0, 1, len(R)), R) * z
    # ---- body
    def body(s, pen, cam, J, p, t):
        S = J['S']; N, Ct, B, H_, L, wc, ww, wh, sv, cv = s.spine(cam, J, p); n1 = perp(uni(N - Ct)); n2 = perp(uni(Ct - B)); n3 = perp(uni(B - H_)); r = s.neckr * S; f = cam.dir(J['TT'] @ V(0, 0, 1))[:2] * S; sh = [cam(J['sh' + k])[:2] for k in 'LR']; tw = max(wc * S * .9, abs((sh[0] - sh[1]) @ n1) / 2 * .98); md = (sh[0] + sh[1]) / 2; pr = abs(sv)
        side = lambda k: [N + n1 * k * r * .95, lerp(Ct, N, .80) + n1 * k * (r * 1.25 + tw * .18), md + n1 * k * tw + V(0, 0), Ct + n2 * k * (wc * S * (1.04 - .07 * pr)) - uni(Ct - B) * S * (.02 + .025 * pr) + f * .008 * pr, lerp(Ct, B, .55) + n2 * k * lerp(wc, ww, .72) * S, B - uni(B - H_) * S * .01 + n2 * k * ww * S, H_ + n3 * k * wh * S, L + n3 * k * wh * S * .8]
        a, b = side(1), side(-1); path = smooth(a + b[::-1], True, .5); hd = cam(J['head'])[:2]; path = union(path, rib([lerp(Ct, N, .5), N, lerp(N, hd, .55)], [r * 1.05, r, r * .92])); J['bodypath'] = path; front = abs((p.get('yaw', 0) - p['camyaw'] + math.pi) % TAU - math.pi) < 1.75; dk = mix(s.skin, '#2a0f18', .55); pt = lambda x, y, z=1.: cam(J['chest'] + J['TT'] @ V(x * s.chest[0], y * s.torso, z * s.chest[1]))[:2]; lp = lambda x, y, z=1.: cam(J['hip'] + J['T'] @ V(x * s.waist[0], y * s.torso, z * s.waist[1]))[:2]
        def inner(c):
            c.drawPath(smooth([N + n1 * r * 1.2, N + uni(Ct - N) * S * .035, N - n1 * r * 1.2, N - n1 * r * 1.2 + uni(N - Ct) * S * .12, N + n1 * r * 1.2 + uni(N - Ct) * S * .12]), paint('#2a0f18', .30, blur=S * .008))
            if not front: c.drawPath(smooth([pt(0, .22, -1), pt(0, -.1, -1), lp(0, .3, -1)], False), paint(dk, .5, stroke=S * .006, blur=1)); [c.drawPath(smooth([pt(k * .25, .05, -1), pt(k * .62, -.03, -.9), pt(k * .7, -.16, -.8)], False), paint(dk, .4, stroke=S * .006, blur=1)) for k in (-1, 1)]; return
            for k in (-1, 1): c.drawPath(smooth([pt(k * .06, -.10, 1.05), pt(k * .42, -.155, 1.), pt(k * .82, -.08, .7)], False), paint(dk, .55, stroke=S * .0065)); c.drawPath(smooth([pt(k * .10, .17, .8), pt(k * .5, .20, .6), pt(k * .85, .17, .3)], False), paint(dk, .28, stroke=S * .005))
            c.drawPath(smooth([pt(0, -.12, 1.05), pt(0, -.3, 1.05), lp(0, .34, 1.05)], False), paint(dk, .38, stroke=S * .005)); c.drawPath(oval(lp(0, .25, 1.08), S * .006, S * .009), paint(dk, .8)); [c.drawPath(smooth([lp(k * .1, y, 1.05), lp(k * .4, y + .012, 1.)], False), paint(dk, .24, stroke=S * .005)) for k in (-1, 1) for y in (.36, .46)]
        pen.shape(path, s.skin, J['lw'], S * .035, inner)
        if s.armor and front:
            q = smooth([pt(-.80, .12, .75), pt(-.35, .05, 1.1), pt(0, .03, 1.15), pt(.35, .05, 1.1), pt(.80, .12, .75), pt(.78, -.18, .85), pt(.45, -.36, 1.1), pt(0, -.42, 1.15), pt(-.45, -.36, 1.1), pt(-.78, -.18, .85)], True, .5); q = skia.Op(q, path, skia.PathOp.kIntersect_PathOp) or q; pen.shape(q, s.armor, J['lw'] * 1.4, S * .02, lambda c: [c.drawPath(smooth([pt(-.78, y, .8), pt(0, y - .11, 1.15), pt(.78, y, .8)], False), paint(GOLDD, .6, stroke=S * .005)) for y in (-.02, -.12, -.22)]); m = pt(0, -.12, 1.2); pen.c.save(); pen.c.clipPath(q, True); pen.dot(m, S * .015, s.gem); pen.dot(m - V(1, 1) * S * .004, S * .004, '#ffd0c8'); pen.c.restore()
        if front: pen.c.save(); pen.c.clipPath(path, True); s.necklace_(pen, pt, S); pen.c.restore()
        if s.sash:
            # one real loop of silk round the body: over the right shoulder, down across the chest, round the left hip and up the back. We draw what faces us, so it is right from every side
            T3, TT, n = J['T'], J['TT'], 72; A = np.linspace(0, TAU, n, endpoint=False); L3, vis, out_ = [], [], []
            for a_ in A:
                x_, z_ = math.sin(a_), math.cos(a_); g = (1 + x_) / 2; up_ = J['chest'] + TT @ V(x_ * s.chest[0] * 1.0, s.torso * .28, z_ * s.chest[1] * 1.10); lo_ = J['hip'] + T3 @ V(x_ * s.waist[0] * 1.12, s.torso * .02, z_ * s.waist[1] * 1.22); L3.append(lerp(up_, lo_, g)); nn = lerp(TT, T3, g) @ V(x_ / s.chest[0], 0, z_ / s.chest[1]); fc = cam.dir(nn / np.linalg.norm(nn)); vis.append(float(fc[2]) > -.42); out_.append(fc[:2] * max(0., .22 - float(fc[2])) * S * .17)  # where it turns away from us it runs off the edge of the body
            w = S * .034; cl_ = skia.Op(path, rib([H_ + n3 * S, H_ - n3 * S], [S * .02] * 2), skia.PathOp.kDifference_PathOp) or path; Q3 = cam.many(L3)[:, :2] + np.array(out_); runs = []
            if any(vis) and not all(vis):
                st = next(q for q in range(n) if vis[q] and not vis[q - 1]); cur = []
                for q in range(n):
                    if vis[(st + q) % n]: cur.append((st + q) % n)
                    elif cur: runs.append(cur); cur = []
                cur and runs.append(cur)
            for q in runs:
                if len(q) < 4: continue
                P = curve(Q3[q][::3] if len(q) > 12 else Q3[q], 5); rb = rib(P, np.full(len(P), w), False, False); T2 = np.gradient(P, axis=0); T2 = T2 / (np.linalg.norm(T2, axis=1)[:, None] + 1e-6); N2 = np.stack([-T2[:, 1], T2[:, 0]], 1) * (1 if P[-1][0] >= P[0][0] else -1)
                pen.c.save(); pen.c.clipPath(cl_, True); pen.shape(rb, s.sash, J['lw'], S * .02, lambda c, P=P, N2=N2: [c.drawPath(poly(list(P + N2 * w * o), False), paint(cc, al, stroke=S * ww_)) for o, cc, al, ww_ in ((-.86, GOLDL, .9, .006), (.86, GOLDC, .9, .006), (-.25, '#2a0f18', .22, .004), (.3, '#2a0f18', .22, .004))]); pen.c.restore()
    def necklace_(s, pen, pt, S):
        q = curve([pt(-.34, .315, .10), pt(-.30, .19, .72), pt(0, .075, 1.1), pt(.30, .19, .72), pt(.34, .315, .10)], 6); pen.stroke(poly(q, False), S * .021, GOLDD); pen.stroke(poly(q, False), S * .016, GOLDC); pen.stroke(poly(q - V(0, S * .003), False), S * .005, GOLDL); [pen.dot(q[i] + V(0, S * .014), S * .0062, s.gem) for i in range(5, 21, 3)]; m = q[len(q) // 2] + V(0, S * .020); pen.shape(poly([m + V(-.016, 0) * S, m + V(.016, 0) * S, m + V(0, .034) * S]), GOLDC, 1.4)
    def cloth(s, pen, cam, J, p, t):
        S = J['S']; N, Ct, B, H_, L, wc, ww, wh, sv, cv = s.spine(cam, J, p); up = uni(B - L); n = perp(up); parts = [smooth([H_ + n * wh * S * 1.0 + up * S * .05, H_ + up * S * .04, H_ - n * wh * S * 1.0 + up * S * .05, L - n * wh * S * 1.10, L - up * S * .05, L + n * wh * S * 1.10])]; T_ = []; dk = mix(s.wear, '#1a0a14', .5)
        for sd in 'LR':
            a, b, c = (cam(J[k + sd])[:2] for k in ('th', 'kn', 'fo')); P, R = s.limbpath(a, b, c, s.rl, S); m = max(5, int(len(P) * s.pants)); Q = P[:m]; u = np.linspace(0, 1, m); w = np.interp(u, [0, .15, 1], [wh * S * .55, wh * S * .66, R[m - 1] * s.flare + S * .012]); d = uni(Q[-1] - Q[-3]); tb = rib(Q, w, True, False); T_.append((float(cam(J['kn' + sd])[3]), tb, Q, w, d)); parts.append(tb)
        T_.sort(key=lambda q: -q[0]); cut = H_ + up * S * .045; box = poly([cut + n * S * 2, cut - n * S * 2, cut - n * S * 2 + up * S * 2, cut + n * S * 2 + up * S * 2])
        def leg_(q):
            _, tb, Q, w, d = q
            def inner(c):
                e = Q[-1]; m = perp(d); [c.drawPath(smooth([Q[int(len(Q) * a0)] + perp(uni(Q[1] - Q[0])) * w[2] * k * .5, lerp(Q[len(Q) // 2], e, .3) + m * w[-1] * k * .55, e + m * w[-1] * k * .8], False), paint(dk, .55, stroke=max(1.4, S * .0045))) for k, a0 in ((-.75, .1), (-.2, .25), (.35, .12), (.8, .2))]; c.drawPath(poly([e - m * S * .4 - d * S * .018, e + m * S * .4 - d * S * .018, e + m * S * .4 + d * S * .05, e - m * S * .4 + d * S * .05]), paint(shader=lin(e - m * w[-1], e + m * w[-1], (0, GOLDL), (.4, GOLDC), (1, GOLDD))))
            pen.shape(skia.Op(tb, box, skia.PathOp.kDifference_PathOp) or tb, s.wear, J['lw'], S * .02, inner)
        A_, B_ = (T_[k][2][int((len(T_[k][2]) - 1) * (.50 if s.pants > .8 else .42))] for k in (0, 1))  # the cloth hangs from thigh to thigh: no gap between legs that stand apart
        pen.shape(smooth([H_ - n * wh * S * .8, A_, lerp(A_, B_, .5) - up * S * .035, B_, H_ + n * wh * S * .8] if (A_ - B_) @ n < 0 else [H_ - n * wh * S * .8, B_, lerp(A_, B_, .5) - up * S * .035, A_, H_ + n * wh * S * .8], True, .35), mix(s.wear, '#1a0a14', .16), J['lw'], 0)
        leg_(T_[0]); pel = skia.Op(parts[0], box, skia.PathOp.kDifference_PathOp) or parts[0]; pen.shape(pel, s.wear, 0, 0); leg_(T_[1]); pen.shape(pel, s.wear, 0, 0) if cv > .75 and abs(T_[0][0] - T_[1][0]) < .04 else None
        kn, ft = [cam(J[k])[:2] for k in ('knL', 'knR')], [cam(J[k])[:2] for k in ('foL', 'foR')]; gap = abs((ft[0] - ft[1]) @ n) / S
        if cv > .5 and gap < .34 and abs((p.get('yaw', 0) - p['camyaw'] + math.pi) % TAU - math.pi) < 1.3:
            f = V(sv * wh * S * .6, 0); a = H_ + f; e = lerp(a, lerp(kn[0], kn[1], .5) + f * .4, .86) if s.pants < .8 else lerp(a, lerp(ft[0], ft[1], .5) + f * .3, .80); d = uni(e - a); m = perp(d); w0, w1 = S * .030, S * .066; sw = m * math.sin(t * 2.2) * S * .008; q = poly([a + m * w0, e + m * w1 + sw, e - m * w1 + sw, a - m * w0]); pen.shape(q, mix(s.wear, '#1a0a14', .10), J['lw'], S * .012, lambda c: ([c.drawPath(poly([a + m * w0 * k, e + m * w1 * k + sw], False), paint(dk, .5, stroke=S * .0045)) for k in (-.55, -.1, .35, .72)],))
        h = S * .017; a, b = H_ - n * wh * S * 1.05 + up * S * .045, H_ + n * wh * S * 1.05 + up * S * .045; q = H_ + up * S * .030 + V(sv * wh * S * .6, 0); mid = H_ + up * S * .030; pen.shape(smooth([a + up * h, mid + up * h * .7, b + up * h, b - up * h, mid - up * h * 1.3, a - up * h], True, .5), GOLDC, J['lw'], S * .01)
        if abs((p.get('yaw', 0) - p['camyaw'] + math.pi) % TAU - math.pi) > 1.75: return  # the buckle is at the front
        pen.shape(poly([q + V(-.014, .012) * S, q + V(.014, .012) * S, q + V(0, .048) * S]), GOLDC, 1.4); pen.dot(q, h * .95, s.gem); pen.dot(q - V(h, h) * .3, h * .25, '#ffd0c8')
    def leg(s, pen, cam, J, sd, p):
        S = J['S']; a, b, c = (cam(J[n + sd])[:2] for n in ('th', 'kn', 'fo')); P, R = s.limbpath(a, b, c, s.rl, S); v0 = p.get('yaw', 0) - p['camyaw']; v = v0 + p.get('toe' + sd, 0) + (.55 if sd == 'L' else -.55) * (abs(math.sin(v0)) < .5); roll = p.get('footroll' + sd, J['roll']); x = V(math.cos(roll), math.sin(roll)); y = perp(x); f = s.foot * S; sx = math.sin(v); c0 = c + y * f * .10; d = 1 if sx >= 0 else -1; L_ = f * (.55 + 1.15 * abs(sx)); foot = smooth([c0 - x * d * f * .42 - y * f * .20, c0 + x * d * f * .10 - y * f * .42, c0 + x * d * L_ * .62 - y * f * .20, c0 + x * d * L_ + y * f * .06, c0 + x * d * L_ * .95 + y * f * .24, c0 + x * d * L_ * .3 + y * f * .27, c0 - x * d * f * .40 + y * f * .26, c0 - x * d * f * .50 + y * f * .04]); pen.shape(union(rib(P, R), foot), s.skin, J['lw'], S * .022)
        if s.bangles: D = J['fo' + sd] - J['kn' + sd]; s.cuff(pen, lerp(P[-2], P[-1], .1), uni(P[-1] - P[-3]), R[-2], float(np.clip(cam.dir(D / (np.linalg.norm(D) + 1e-9))[2], -1, 1)), J, .22)
    # ---- arms: drawn bone by bone, the farther one first, each with what is worn on it, so nothing on the upper arm can lie over the forearm
    def cuff(s, pen, q, d, r, dz, J, w=.24):
        """A gold band round a limb at q. d: which way the limb runs on screen; dz: how much it points at us (-1..1). The band bends round the limb like a real ring."""
        n = perp(d); f = math.sqrt(max(0, 1 - dz * dz)); u = np.linspace(0, math.pi, 13); A = np.array([q + n * math.cos(a) * r * 1.09 - d * math.copysign(1, dz) * math.sin(a) * r * max(.12, abs(dz)) for a in u]); h = r * w * max(.62, f); pen.shape(rib(A, np.full(13, h)), GOLDC, J['lw'], r * .12); pen.dot(A[6], h * .78, s.gem)
    def upperwear(s, pen, cam, J, sd, p, P, R, d, dz):
        if s.bangles and s.armlet: i = int(len(P) * .56); s.cuff(pen, P[i], d, R[i], dz, J, .22)
    def lowerwear(s, pen, cam, J, sd, p, P, R, d, dz):
        if s.bangles: i = int(len(P) * .74); s.cuff(pen, P[i], d, R[i], dz, J, .24)
    split = True
    def arm(s, pen, cam, J, sd, p, front=True, part=None):
        S = J['S']; W3 = [J[n + sd] for n in ('sh', 'el', 'ha')]; Q = [cam(w) for w in W3]; a, b, c = (q[:2] for q in Q); P, R = s.limbpath(a, b, c, s.ra, S); J['P' + sd] = P; m = len(P) // 2; hold = sd in J['hold']; skip = None
        if front and J.get('bodypath'): skip = skia.Op(oval(a, R[0] * 1.55, R[0] * 1.55), J['bodypath'], skia.PathOp.kIntersect_PathOp)
        D = [W3[1] - W3[0], W3[2] - W3[1]]; D = [x / (np.linalg.norm(x) + 1e-9) for x in D]; dz = [float(np.clip(cam.dir(x)[2], -1, 1)) for x in D]; axis = [uni(P[m - 2] - P[1]) if np.linalg.norm(P[m - 2] - P[1]) > 1 else V(0, 1), uni(P[-2] - P[m + 2]) if np.linalg.norm(P[-2] - P[m + 2]) > 1 else V(0, 1)]; straight = not part and axis[0] @ axis[1] > .55 and min(np.linalg.norm(b - a), np.linalg.norm(c - b)) > .55 * s.ua * S; joint = oval(P[m], R[m] * 1.02, R[m] * 1.02)
        def upper(sk): (straight or pen.shape(rib(P[:m + 1], R[:m + 1]), s.skin, J['lw'], S * .028, None, sk)); s.upperwear(pen, cam, J, sd, p, P[:m + 1], R[:m + 1], axis[0], dz[0])
        def lower(sk): (straight or pen.shape(rib(P[m:], R[m:]), s.skin, J['lw'], S * .028, None, sk)); s.lowerwear(pen, cam, J, sd, p, P[m:], R[m:], axis[1], dz[1]); s.hand_(pen, J, sd, p, P, hold)
        if part: (upper(skip) if part == 'upper' else lower(joint)); return
        if straight: pen.shape(rib(P, R), s.skin, J['lw'], S * .028, None, skip); upper(None); lower(None); return
        if (Q[0][3] + Q[1][3]) >= (Q[1][3] + Q[2][3]) - .02: upper(skip); lower(joint)
        else: lower(None); upper(union(skip, joint) if skip else joint)
    def ring(s, pen, q, n, r, J, w=.24): w = min(w, .26); d = perp(n); a, b = q - n * r * 1.10, q + n * r * 1.10; pen.shape(smooth([a - d * r * w, q - d * r * w * 1.3, b - d * r * w, b + d * r * w, q + d * r * w * .8, a + d * r * w], True, .4), GOLDC, J['lw'], r * .2); pen.dot(q, r * w * .62, s.gem)
    def hand_(s, pen, J, sd, p, P, hold):
        h = P[-1]; d = uni(P[-1] - P[-4]); z = s.hand * J['S']; g = p.get('grip' + sd, 'relax'); a = p.get('wrist' + sd, 0.); d = V(d[0] * math.cos(a) - d[1] * math.sin(a), d[0] * math.sin(a) + d[1] * math.cos(a)); n = perp(d) * (1 if (sd == 'L') == (abs((p.get('yaw', 0) - p['camyaw'] + math.pi) % TAU - math.pi) < 1.6) else -1) * p.get('flip' + sd, 1); c = h + d * z * .55; lw = J['lw']; at = lambda x, y: c + d * z * x + n * z * y; col = s.skin; dk = mix(col, '#2a0f18', .55)
        def fing(a0, y, l, w=.17, bend=0): q = V(.45, y); e1 = q + V(math.cos(a0), math.sin(a0)) * l * .5; e2 = e1 + V(math.cos(a0 + bend), math.sin(a0 + bend)) * l * .5; return rib(curve([at(*q), at(*e1), at(*e2)], 5), np.interp(np.linspace(0, 1, 11), [0, 1], [w * z, w * z * .78]))
        palm = smooth([at(-.85, -.40), at(-.2, -.55), at(.48, -.54), at(.62, 0), at(.48, .54), at(-.2, .50), at(-.85, .38)])
        if hold: pen.shape(palm, col, lw, z * .25); return
        if g in ('fist', 'hold'):
            k = smooth([at(-.85, -.40), at(-.2, -.62), at(.45, -.62), at(.78, -.30), at(.80, .28), at(.48, .58), at(-.2, .54), at(-.85, .38)]); pen.shape(k, col, lw, z * .25); [pen.stroke([at(.80, y), at(.40, y + .02)], lw * 1.2, dk, a=.8) for y in (-.30, .0, .29)]; pen.shape(rib(curve([at(-.35, -.52), at(.12, -.42), at(.34, -.02)], 5), np.linspace(.20, .16, 11) * z), col, lw, 0)
        else:
            sp, l, bn = dict(open=(.20, 1.0, .0), flat=(.05, .95, .05), relax=(.07, .85, .45), claw=(.18, .95, .95), point=(.0, 1.0, 0)).get(g, (.07, .85, .45)); ys = (-.40, -.135, .135, .40); ls = (.90, 1.02, .96, .76); fs = [fing(sp * (i - 1.5), y, l * q * (1 if g != 'point' or i == 0 else .35), .165, bn) for i, (y, q) in enumerate(zip(ys, ls))]; th = rib(curve([at(-.35, -.42), at(.05, -.78 - .12 * (g == 'open')), at(.40, -1.02 if g == 'open' else -.80)], 5), np.linspace(.21, .15, 11) * z); [pen.shape(q, col, lw, 0) for q in fs]; pen.shape(th, col, lw, 0); pen.shape(palm, col, 0, z * .2)
            if g in ('open', 'flat') and p.get('palm' + sd, g == 'open'): pen.c.drawPath(smooth([at(-.45, -.30), at(.1, -.40), at(.42, -.36), at(.48, .36), at(.05, .36), at(-.45, .26)]), paint(lite(col, .45, '#ffd8c0'), .55, blur=max(.8, z * .08))); [pen.stroke(q, max(1, z * .035), dk, a=.55) for q in ([at(.30, -.40), at(.12, -.05), at(-.35, .02)], [at(.36, .34), at(.20, .10), at(.24, -.18)])]
    def fingers(s, pen, cam, J, sd, spec):
        h = J['P' + sd][-1]; z = s.hand * J['S']; ln = spec[3] if isinstance(spec[0], str) and len(spec) > 3 else .95; w = V(float(spec[1]), float(spec[2])) if isinstance(spec[0], str) else cam(spec)[:2] - h; w = uni(w); n = perp(w); d = uni(h - J['P' + sd][-4]); c = h + d * z * .45; ln *= 1.25
        for y, k in ((-.48, .86), (-.16, 1.), (.16, .97), (.48, .82)): q = c + n * z * y; pen.shape(rib(curve([q - w * z * .35, q + w * z * ln * .35 * k, q + w * z * ln * k], 5), np.linspace(.185, .150, 11) * z), s.skin, J['lw'] * 1.2, z * .10)
    # ---- head
    def skull(s, F, sy, jaw, W_, H2, f): b = sy * .13; w = W_; return smooth([F(0 - b * .5, 1.0), F(w * .62 - b * .5, .84), F(w * .97 - b * .2, .36), F(w * .98 + b * .15, -.08), F(w * .84 + b * .5, -.50 - jaw * .4), F(w * .50 + b * 1.0, -.84 - jaw), F(b * 1.5, -1.0 - jaw), F(-w * .50 + b * 1.0, -.84 - jaw), F(-w * .84 + b * .5, -.50 - jaw * .4), F(-w * .98 + b * .15, -.08), F(-w * .97 - b * .2, .36), F(-w * .62 - b * .5, .84)])
    def headinfo(s, cam, J, p, t):
        c0, r, x, u, yw, pt = s.frame(cam, J, p); F = lambda a, b: c0 + x * a * r + u * b * r; f = p.get('face', 'calm'); f = MOOD[f] if isinstance(f, str) else f; yw = (yw + math.pi) % TAU - math.pi; back = abs(yw) > 1.9; yw = cl(yw, -1.12, 1.12); sy = math.sin(yw); lw = J['lw']; return dict(F=F, r=r, f=f, sy=sy, yw=yw, pt=pt, lw=lw, t=t, back=back, p=p, x=x, u=u)
    def head_(s, pen, cam, J, p, t):
        G = s.headinfo(cam, J, p, t); F, r, f, sy, yw, lw, back, x, u = (G[k] for k in ('F', 'r', 'f', 'sy', 'yw', 'lw', 'back', 'x', 'u')); jaw = max(0, f['mo']) * .17
        def ear(k): q = F(k * s.headw * math.cos(yw) * 1.02 - sy * .34, -.10); pen.shape(oval(q, r * .115 * (1 + .5 * abs(sy)), r * .23, math.atan2(x[1], x[0]) + k * .12), mix(s.skin, '#2a0f18', .10), lw, r * .05); pen.stroke([q + u * r * .12, q + x * k * r * .04, q - u * r * .08], lw * 1.2, mix(s.skin, '#2a0f18', .5)); e = q - u * r * .36; pen.shape(oval(e, r * .115, r * .115), GOLDC, lw, r * .05); pen.dot(e, r * .045, s.gem)
        [ear(k) for k in (1, -1) if k * sy > -.05 and k * sy < .5 and abs(sy) < .3]; prof = not back and abs(sy) > .22
        G['skull'] = s.skull(F, sy, jaw, s.headw, s.headh, f); pen.shape(G['skull'], s.skin, lw, r * .12, lambda c: s.blush(c, G)); [ear(k) for k in (1, -1) if abs(sy) >= .3 and k * sy < 0]
        if not back: s.face_(pen, G)
        s.above(pen, G)
    def blush(s, c, G):
        if G['back']: return
        F, r, sy, f = G['F'], G['r'], G['sy'], G['f']; [c.drawPath(oval(F(k * .46 + sy * .5, -.30), r * .20, r * .13), paint('#d8402a', .10 + .10 * f['cheek'], blur=r * .06)) for k in (1, -1) if k * sy < .7]; [c.drawPath(oval(F(k * .32 + sy * .62, .02), r * .27, r * .15), paint('#2a0f18', .16, blur=r * .05)) for k in (1, -1)]
    def face_(s, pen, G):
        F, r, f, sy, yw, lw, t, p, x, u = (G[k] for k in ('F', 'r', 'f', 'sy', 'yw', 'lw', 't', 'p', 'x', 'u')); py = -G['pt'] * .7; c = pen.c; dk = mix(s.skin, '#1a0a10', .72); on = lambda lon, lat: F(math.sin(lon + yw) * .80 * s.headw / .8, lat + py); c.save(); c.clipPath(G['skull'], True); look = p.get('look', (0, 0)); blink = (t * .33 + s.head * 131 + len(s.skin) + ord(s.skin[2]) * .13) % 1. > .965 and f['lid'] > .3; L = 0. if blink else f['lid']; rot = math.atan2(x[1], x[0]); B = []
        for k in ((1, -1) if sy <= 0 else (-1, 1)):
            q = on(k * .43, -.01); sq = max(.42, math.cos(k * .43 + yw) ** .8); a = r * .235 * sq; ang = -k * (.10 + .10 * max(0, f['ba'])) ; ex = x * math.cos(ang) + u * -math.sin(ang) * -1 * 0 + x * 0; e_ = lambda dx, dy: q + x * dx * k + u * (dy + dx / max(a, 1) * r * (.022 + .035 * max(0, f['ba']) - .03 * max(0, -f['ba']))); B.append((k, sq))
            if L < .06: pen.stroke([e_(-a, 0), e_(-a * .2, -r * .055), e_(a * .6, -r * .035), e_(a * 1.1, r * .01)], lw * 2.4 + r * .012, INKC); pen.stroke([e_(-a * .8, r * .07), e_(0, r * .05), e_(a * .9, r * .075)], lw, dk, a=.35); continue
            hi = r * .20 * min(1.35, L) * (1 - .22 * max(0, f['ba'])); lo = r * .115 * (1 - .75 * f['low']) * (1 + .5 * max(0, L - 1)); E = skia.Path(); E.moveTo(*map(float, e_(-a, -r * .02))); E.cubicTo(*map(float, e_(-a * .55, hi * .95)), *map(float, e_(a * .45, hi * 1.05)), *map(float, e_(a, r * .015))); E.cubicTo(*map(float, e_(a * .5, -lo)), *map(float, e_(-a * .5, -lo)), *map(float, e_(-a, -r * .02))); E.close()
            c.drawPath(E, paint('#fbf5ea')); c.save(); c.clipPath(E, True); ir = r * .118 * (.75 + .25 * f['iris']); g = q + x * (sy * .28 + f['px'] + look[0]) * a * .75 + u * ((f['py'] + look[1]) * r * .08 + (hi * .75 - lo * .75) * .28); pen.dot(g, ir, mix(s.iris, '#0a0406', .35)); pen.dot(g, ir * .82, s.iris); (pen.c.drawPath(oval(g, ir * .20, ir * .95), paint('#0d0806')) if s.slit else pen.dot(g, ir * .45, '#0d0806')); pen.dot(g + V(-.38, -.40) * ir, ir * .27, '#ffffff', .95); c.drawPath(smooth([e_(-a * 1.1, hi), e_(0, hi * .92), e_(a * 1.1, hi), e_(a * 1.1, hi * 1.6), e_(-a * 1.1, hi * 1.6)]), paint('#2a0f18', .35, blur=r * .03)); c.restore()
            pen.c.drawPath(rib(curve([e_(-a * 1.03, -r * .02), e_(-a * .5, hi * .66), e_(a * .35, hi * .76), e_(a * 1.02, r * .02), e_(a * 1.30, r * .05)], 5), np.interp(np.linspace(0, 1, 21), [0, .5, .85, 1], [.008, .024, .026, .004]) * r + .5), paint(INKC)); pen.stroke([e_(-a * .8, -lo * .55), e_(0, -lo * .78), e_(a * .85, -lo * .42)], max(1, r * .012), dk, a=.7); pen.stroke([e_(-a * .75, hi * .95 + r * .015), e_(a * .1, hi * 1.08 + r * .03), e_(a * .95, hi * .55 + r * .05)], max(1, r * .013), dk, a=.45)
            if s.old: pen.stroke([e_(-a * .7, -lo - r * .07), e_(0, -lo - r * .10), e_(a * .8, -lo - r * .05)], max(1, r * .012), dk, a=.4)
        for k, sq in B:
            up = .25 + .13 * f['bh']; m = lambda lon, lat: on(k * lon, lat); i = m(.15, up - .085 * f['ba'] - .01); md = m(.45, up + .055 + .02 * f['bh']); o = m(.86, up - .02 + .055 * f['ba']); w = s.brow * r; c.drawPath(rib(curve([i, md, o], 6), np.interp(np.linspace(0, 1, 13), [0, .25, 1], [w * .75, w, w * .22])), paint(s.browc or s.hair)); f['ba'] > .6 and pen.stroke([m(.05, up - .16), m(.07, up - .02)], max(1, r * .016), dk, a=.5)
        c.restore(); s.nose_(pen, G, on); c.save(); c.clipPath(G['skull'], True); s.mouth(pen, G, on); c.restore()  # eyes and mouth stay on the face when it turns away
        if s.stache:
            c.save(); m_ = skia.Path(G['skull']); m_.offset(float(x[0] * sy * r * .07), 0); c.clipPath(union(G['skull'], m_), True)
            q = on(0, -.475) + x * sy * r * .10; w = r * .40 * s.stache * (1 - .18 * abs(sy)); cu = r * (.02 + .05 * f['mc'])
            for k in (1, -1): kk = 1 - .35 * max(0, k * sy); pen.shape(lockpath([q + x * k * r * .01 + u * r * .02, q + x * k * w * .5 * kk + u * r * .045, q + x * k * w * .98 * kk - u * r * .02 + u * cu, q + x * k * w * 1.18 * kk + u * r * .10, q + x * k * w * 1.08 * kk + u * r * .19][:5 if s.curl else 3]), s.hair, 0, 0) if False else c.drawPath(lockpath([q + x * k * r * .01 + u * r * .02, q + x * k * w * .5 * kk + u * r * .045, q + x * k * w * .98 * kk - u * r * .03 + u * cu] + ([q + x * k * w * 1.20 * kk + u * r * .08, q + x * k * w * 1.06 * kk + u * r * .18] if s.curl else []), r * .062, r * .012), paint(s.hair))
            c.restore()
    curl = False; slit = False
    def nose_(s, pen, G, on):
        r, sy, x, u = G['r'], G['sy'], G['x'], G['u']; dk = mix(s.skin, '#1a0a10', .62); q = on(0, -.34)
        if abs(sy) > .30:
            d = 1 if sy > 0 else -1; k = (abs(sy) - .30) / .6; a = on(0, .14); tip = q + x * d * r * (.13 + .13 * k) + u * r * .04; pen.c.drawPath(smooth([a, lerp(a, tip, .55) + x * d * r * .015, tip, tip - u * r * .07 - x * d * r * .03, q - u * r * .03 - x * d * r * .02, q - x * d * r * .14, a - x * d * r * .10], True, .5), paint(shader=lin(a - x * d * r * .1, tip, (0, s.skin, 0), (.45, s.skin), (1, lite(s.skin, .12))))); pen.stroke([a, lerp(a, tip, .55) + x * d * r * .015, tip, tip - u * r * .07 - x * d * r * .03, q - u * r * .03 - x * d * r * .02], max(1.2, r * .020), dk, a=.75); pen.stroke([q - x * d * r * .11 + u * r * .05, q - x * d * r * .145, q - x * d * r * .08 - u * r * .025], max(1, r * .017), dk, a=.6)
        else: s_ = 1 if pen.L[0] < 0 else -1; pen.stroke([on(.03 * s_, .06), q + x * s_ * r * .085 + u * r * .06, q + x * s_ * r * .105 - u * r * .01], max(1.1, r * .016), dk, a=.55); pen.stroke([q - x * r * .115, q - x * r * .05 - u * r * .035, q - u * r * .015, q + x * r * .05 - u * r * .035, q + x * r * .115], max(1.2, r * .022), dk, a=.8); pen.dot(q + u * r * .05 - x * s_ * r * .02, r * .035, '#ffe8d0', .25)
    def mouth(s, pen, G, on):
        r, f, sy, lw, x, u = (G[k] for k in ('r', 'f', 'sy', 'lw', 'x', 'u')); m = on(0, -.62) + x * sy * r * .07; w = r * .27 * f['mw'] ** .8 * (1 - .25 * abs(sy)); cu = f['mc'] * r * .085; mo = max(0, f['mo']); a, b = m - x * w + u * cu, m + x * w + u * cu; dk = mix(s.lips, '#1a0a10', .45); c = pen.c
        if mo < .07: c.drawPath(smooth([a, m + u * (r * .035 - cu * .3), b, m - u * (r * .075 + cu * .55)], True, .5), paint(s.lips, .42)); pen.stroke([a, lerp(a, m, .5) - u * cu * .38 + u * r * .008, m - u * cu * .5, lerp(b, m, .5) - u * cu * .38 + u * r * .008, b], max(1.4, r * .026), dk)
        else:
            h = min(1.5, mo) * r * .36; top = m + u * (r * .03 - cu * .25); bot = m - u * (h + cu * .1); P = smooth([a, lerp(a, top, .55) + u * r * .015, top, lerp(b, top, .55) + u * r * .015, b, lerp(b, bot, .65) + x * w * .15 - u * h * .06, bot, lerp(a, bot, .65) - x * w * .15 - u * h * .06], True, .5); c.drawPath(P, paint(s.lips, stroke=r * .055)); c.drawPath(P, paint('#4a1018')); c.save(); c.clipPath(P, True); c.drawPath(oval(bot + u * h * .02, w * .62, h * .36), paint('#c8504a')); c.drawPath(smooth([a + u * r * .1, top + u * r * .1, b + u * r * .1, b - u * r * .02, top - u * min(r * .085, h * .3), a - u * r * .02], True, .5), paint('#fbf5ea')); c.restore()
        if f['mc'] > .5 or mo > .5: [pen.stroke([on(k * .30, -.36) + x * sy * r * .06, q + x * k * r * .085 + u * r * .02, q + x * k * r * .07 - u * r * .06], max(1, r * .014), mix(s.skin, '#1a0a10', .6), a=.45) for q, k in ((a, -1), (b, 1)) if k * sy < .75]
    # ---- hair and crowns
    def behind(s, pen, G):
        F, r, sy, t, p, lw = (G[k] for k in ('F', 'r', 'sy', 't', 'p', 'lw')); wx, wy = p.get('hairwind', (0, 0)); lf = p.get('hairlift', 0.); b = -sy * .32; L_ = s.hairlen; ps = []
        for i, (x, l) in enumerate(((-.86, 1.75), (-.52, 1.95), (0, 2.0), (.52, 1.95), (.86, 1.75))): l *= L_; sw = .06 * math.sin(t * 1.9 + i * .8); y1 = .3 * (1 - lf) + .75 * lf; ps.append(lockpath([F(x * .8 + b, .55), F(x * 1.10 + b + wx * .2 + sw * .3, lerp(-l * .28, .95 + .15 * i % .3, lf)), F(x * 1.18 + b + wx * .7 + sw, lerp(-l * .66, 1.35, lf) + wy * .6), F(x * 1.02 + b + wx * 1.2 + sw * 1.6, lerp(-l, 1.30 + l * .35, lf) + wy)], r * .40, r * .07))
        ps.append(smooth([F(-.88 + b, .1), F(-.82 + b, .85), F(b * .7, 1.16), F(.82 + b, .85), F(.88 + b, .1), F(.72 + b, -.5), F(-.72 + b, -.5)])); pen.shape(union(*ps), s.hair, lw, r * .1)
        if s.knot: k = F(-sy * .30, 1.27); x, u = G['x'], G['u']; pen.shape(oval(k, r * .27, r * .23), s.hair, lw, r * .06); s.ring(pen, k - u * r * .20, x, r * .15, dict(lw=lw), .24)
        if s.crown == 'sun': s.sunrays(pen, G)
    def sunrays(s, pen, G):
        F, r, sy, lw = (G[k] for k in ('F', 'r', 'sy', 'lw')); tl = G['p'].get('crowntilt', 0.); n = 11
        for i in list(range(1, n, 2)) + list(range(0, n, 2)): a = -1.22 + 2.44 * i / (n - 1) + tl; l = 1.62 if i % 2 == 0 else 1.28; o = F(-sy * .1, .74); q = lambda a_, l_: F(-sy * .1 + math.sin(a_) * l_ * .86, .74 + math.cos(a_) * l_ * .78); pen.shape(poly([q(a - .085, .55), q(a, l), q(a + .085, .55)]), GOLDC, lw, 0)
        pen.shape(smooth([F(-.74 - sy * .1, .72), F(-.60 - sy * .1, 1.16), F(-sy * .1, 1.34), F(.60 - sy * .1, 1.16), F(.74 - sy * .1, .72)], True, .55), GOLDC, lw, r * .08)
    def above(s, pen, G):
        F, r, sy, lw, c = (*(G[k] for k in ('F', 'r', 'sy', 'lw')), pen.c); m = sy * .50; w = s.headw
        if G['back']: pen.shape(smooth([F(-.86, .45), F(-.6, .98), F(0, 1.14), F(.6, .98), F(.86, .45), F(.92, -.5), F(.80, -1.25 * s.hairlen), F(0, -1.5 * s.hairlen), F(-.80, -1.25 * s.hairlen), F(-.92, -.5)]), s.hair, lw, r * .1, lambda c: [c.drawPath(smooth([F(x * .7, .8), F(x, -.3), F(x * .9, -1.2)], False), paint(lite(s.hair, .3), .35, stroke=r * .02)) for x in (-.55, -.2, .2, .55)])
        else: near = -1 if sy > 0 else 1; side = lambda k: F(k * w * 1.0 - (sy * .12), -.02 if k == near and abs(sy) > .3 else .14); pen.shape(smooth([side(-1), F(-w * 1.02 - sy * .1, .55), F(-w * .72 - sy * .1, .98), F(-sy * .1, 1.13), F(w * .72 - sy * .1, .98), F(w * 1.02 - sy * .1, .55), side(1), F(w * .86 + m * .15, .38), F(w * .52 + m * .5, .56), F(m * .85, .62), F(-w * .52 + m * .5, .56), F(-w * .86 + m * .15, .38)], True, .5), s.hair, lw, 0)
        s.crown_(pen, G)
        if s.beard and not G['back']: s.beard_(pen, G)
    def band_(s, pen, G, y0, y1, col=GOLDC, wd=.86):
        F, r, sy, lw = (G[k] for k in ('F', 'r', 'sy', 'lw')); bk = .07 if not G['back'] else -.05; o = -sy * .06; top = curve([F(-wd + o, y1), F(o + sy * .25, y1 + bk), F(wd + o, y1)], 7); bot = curve([F(-wd * .98 + o, y0), F(o + sy * .25, y0 + bk), F(wd * .98 + o, y0)], 7); pen.shape(poly(list(top) + list(bot[::-1])), col, lw, r * .05); md = (top + bot) / 2; [pen.dot(md[i], r * .028, mix(col, '#3a2008', .45)) for i in range(1, 14, 2)]; [pen.stroke(poly(q, False), r * .022, lite(col, .55)) for q in (top, bot)]; not G['back'] and (pen.dot(F(sy * .62, (y0 + y1) / 2 + bk * .9), r * .085, s.gem), pen.dot(F(sy * .62 - .025, (y0 + y1) / 2 + bk + .025), r * .024, '#ffd8d0'))
    def crown_(s, pen, G):
        F, r, sy, lw = (G[k] for k in ('F', 'r', 'sy', 'lw'))
        if s.crown in ('band', 'sun'): s.band_(pen, G, .58, .80)
        elif s.crown in ('tall', 'silver'):
            col = GOLDC if s.crown == 'tall' else '#d8d8dc'; o = -sy * .14; hh = s.crownh
            for k in (-1, 1): pen.shape(smooth([F(k * .70 + o, .70), F(k * 1.02 + o, .82), F(k * 1.12 + o, 1.16), F(k * .92 + o, .98), F(k * .66 + o, .92)], True, .5), col, lw, r * .04)
            ty = [(.80, .74), (.70, .74 + .30 * hh), (.50, .74 + .56 * hh), (.30, .74 + .84 * hh), (.14, .74 + 1.05 * hh)]; pen.shape(poly([F(-a + o, b) for a, b in ty] + [F(o, .74 + 1.24 * hh)] + [F(a + o, b) for a, b in ty[::-1]]), col, lw, r * .08); [pen.stroke([F(-a + o, b), F(o, b - .05), F(a + o, b)], r * .035, mix(col, '#3a2008', .45)) for a, b in ty[1:4]]; [pen.stroke(poly([F(o + a * (j / 3) - .05, b + .03), F(o + a * (j / 3), b + .14), F(o + a * (j / 3) + .05, b + .03)], False), r * .022, lite(col, .5)) for a, b in ty[:3] for j in (-2, -1, 0, 1, 2)]; pen.shape(oval(F(o, .74 + 1.28 * hh), r * .075, r * .075), col, lw, 0); s.band_(pen, G, .58, .80, col)
        elif s.crown == 'crest':
            s.band_(pen, G, .60, .74); o = sy * .55; pen.shape(smooth([F(o - .06, .72), F(o - .17, .98), F(o - .13, 1.20), F(o, 1.30), F(o + .13, 1.20), F(o + .17, .98), F(o + .06, .72)], True, .55), GOLDC, lw, r * .04); [pen.dot(F(o + k * .055, 1.12), r * .022, INKC) for k in (-1, 1)]
    crownh = 1.
    def beard_(s, pen, G):
        F, r, sy, f, t = (G[k] for k in ('F', 'r', 'sy', 'f', 't')); m = sy * .5; o = max(0, f['mo']) * .20; w = .07 * math.sin(t * 1.7); L_ = s.beard; bc = s.hair; my = -.62 - f['mo'] * .30
        P = [F(-.78 + m * .3, .02), F(-.80 + m * .4, -.62), F(-.52 + m * .8, -1.25 - o), F(-.20 + m * 1.1 + w * .6, -L_ * .82 - o), F(m * 1.2 + w, -L_ - o), F(.20 + m * 1.1 + w * .6, -L_ * .82 - o), F(.52 + m * .8, -1.25 - o), F(.80 + m * .4, -.62), F(.78 + m * .3, .02), F(.60 + m * .7, -.36), F(.30 + m * 1.1, -.46), F(.26 + m * 1.2, -.74 - o * 1.4), F(m * 1.3, -.82 - o * 1.6), F(-.26 + m * 1.2, -.74 - o * 1.4), F(-.30 + m * 1.1, -.46), F(-.60 + m * .7, -.36)]; pen.shape(smooth(P, True, .55), bc, G['lw'], r * .1, lambda c: [c.drawPath(smooth([F(k * .55 + m * .7, -.7), F(k * .32 + m, -1.3 - o), F(k * .10 + m * 1.2 + w, -L_ * .92 - o)], False), paint(mix(bc, '#5a5a78', .5), .5, stroke=r * .02)) for k in (-1, -.5, 0, .5, 1)]); q = F(sy * .66, -.46); x, u = G['x'], G['u']; [pen.shape(lockpath([q + u * r * .03, q + x * k * r * .24 + u * r * .03, q + x * k * r * .46 - u * r * .16], r * .085, r * .015), bc, G['lw'], 0) for k in (1, -1)]
    # ---- a length of silk behind the shoulders
    def extra(s, pen, cam, J, p, t, when):
        if when == 'back': s.behind(pen, s.headinfo(cam, J, p, t))
        if when != ('body' if away(p) else 'back') or not s.sash: return
        S = J['S']; w = np.asarray(p.get('wind', (.12, 0, -.1)), float); g = p.get('gravity', 1.); LR = 1
        for side in ((-1, 1) if s.scarf else (-1,)):
            a = J['chest'] + J['TT'] @ V(side * s.sw * .66, s.torso * .09, -.07); P = [a]; n = 10
            for i in range(1, n): q = i / (n - 1); f = J['TT'] @ V(side * .25, -.3, -1) * (1 - q) ** 2 + V(0, -1 * g, 0) + w * 1.5 + V(math.sin(t * 3.4 - q * 5 + side), 0, 0) * .24 * q; P.append(P[-1] + uni(f) * s.sashlen / (n - 1))
            Q = cam.many(P)[:, :2]; W_ = np.interp(np.linspace(0, 1, n), [0, .2, 1], [.030, .048, .062]) * S * (1 + .10 * np.sin(np.linspace(0, 6, n) - t * 3)); Q2 = curve(Q, 4); R = rib(Q2, np.interp(np.linspace(0, 1, len(Q2)), np.linspace(0, 1, n), W_), True, False); d = uni(Q[-1] - Q[-2]); e = Q[-1]; m = perp(d); pen.shape(R, mix(s.sash, '#2a0f18', .12), J['lw'], S * .02, lambda c: (c.drawPath(smooth([q_ + perp(uni(Q[-1] - Q[0])) * w_ * .2 for q_, w_ in zip(Q, W_)], False), paint('#2a0f18', .22, stroke=S * .006)), c.drawPath(poly([e - m * S - d * S * .022, e + m * S - d * S * .022, e + m * S + d * S * .05, e - m * S + d * S * .05]), paint(GOLDC))))
    scarf = False; sashlen = .62
def away(p, lim=1.75):
    """True when we look at the person's back: then what is worn on the back lies over the body, not behind it."""
    return abs((p.get('yaw', 0) - p['camyaw'] + math.pi) % TAU - math.pi) > lim
class NagaE(Epic, Cobra):
    """A naga as the old temples carve them: a man to the waist, a serpent below, a cobra's hood spread behind the head."""
    collared = False; slit = True; heads = 1; glowc = '#8affe0'
    def scales_(s, c, at, S, n, m, t, a=.55):
        """Little rows of scales and living lights. at(u, v): u along 0..1, v across -1..1."""
        for i in range(n):
            for j in range(m): v = -1 + 2 * (j + .5 * (i % 2) + .25) / m; q = at((i + .5) / n, v); w = S * .016; c.drawPath(smooth([q + V(-w, 0), q + V(0, w * .9), q + V(w, 0)], False), paint(mix(s.skin, s.spot, .75), a, stroke=S * .0045))
    def body(s, pen, cam, J, p, t):
        Epic.body(s, pen, cam, J, p, t); S = J['S']; c = pen.c
        if abs((p.get('yaw', 0) - p['camyaw'] + math.pi) % TAU - math.pi) > 1.7: return
        lp = lambda x, y, z=1.: cam(J['hip'] + J['T'] @ V(x * s.waist[0], y * s.torso, z * s.waist[1]))[:2]; pt = lambda x, y, z=1.: cam(J['chest'] + J['TT'] @ V(x * s.chest[0], y * s.torso, z * s.chest[1]))[:2]; c.save(); c.clipPath(J['bodypath'], True)
        for k in (-1, 1): s.scales_(c, lambda u, v, k=k: lp(k * (.62 + .22 * v), .12 + .38 * u, .8), S, 6, 3, t)
        for i, (x, y) in enumerate(((0, .02), (.34, .08), (-.34, .08), (.62, .15), (-.62, .15))): q = pt(x, y - .16, 1.); g = .55 + .45 * math.sin(t * 2.4 + i); s.armor or (glow(c, q, S * .035, s.glowc, .7 * g), c.drawPath(poly([q + V(0, -.011) * S, q + V(.007, 0) * S, q + V(0, .011) * S, q + V(-.007, 0) * S]), paint(lite(s.glowc, .5), .9)))
        c.restore()
    def upperwear(s, pen, cam, J, sd, p, P, R, d, dz): n = perp(d); s.scales_(pen.c, lambda u, v: P[int(3 + u * 4)] + n * v * J['S'] * .030, J['S'], 4, 2, t=0, a=.5); Epic.upperwear(s, pen, cam, J, sd, p, P, R, d, dz)
    def lowerwear(s, pen, cam, J, sd, p, P, R, d, dz): n = perp(d); s.scales_(pen.c, lambda u, v: P[int(1 + u * 5)] + n * v * J['S'] * .024, J['S'], 4, 2, t=0, a=.5); Epic.lowerwear(s, pen, cam, J, sd, p, P, R, d, dz)
    def blush(s, c, G):
        if G['back']: return
        F, r, sy, t = G['F'], G['r'], G['sy'], G['t']; [c.drawPath(oval(F(k * .32 + sy * .62, .02), r * .30, r * .17), paint(mix(s.spot, '#0a0a20', .3), .42, blur=r * .05)) for k in (1, -1)]
        for k in (1, -1):
            if k * sy < .7: [c.drawPath(smooth([F(k * (.50 + .12 * i) + sy * .5 - .05, -.22 - .13 * i + .02 * j), F(k * (.50 + .12 * i) + sy * .5, -.27 - .13 * i), F(k * (.50 + .12 * i) + sy * .5 + .05, -.22 - .13 * i)], False), paint(s.spot, .6, stroke=r * .025)) for i in range(3) for j in (0,)]
        for i, (x, y) in enumerate(((0, .44), (.16, .38), (-.16, .38))): q = F(x + sy * .75, y); g = .6 + .4 * math.sin(t * 2.4 + i); glow(c, q, r * .16, s.glowc, .8 * g); c.drawCircle(float(q[0]), float(q[1]), float(r * .035), paint(lite(s.glowc, .6)))
    def tubetop(s, J): return [J['hip'] + J['T'] @ V(0, .035, 0), J['hip'] + J['T'] @ V(0, .0, 0)]
    def tubeprof(s, h): return [0, .10, .22, .62, .9, 1], [.92, 1.04, 1.0, .72, .34, .05]
    def trunk(s, pen, cam, J, p, t):
        sk = s.skin; s.__dict__['skin'] = s.scale; Cobra.trunk(s, pen, cam, J, p, t); s.__dict__['skin'] = sk; Epic.body(s, pen, cam, J, p, t); S = J['S']; N, Ct, B, H_, L, wc, ww, wh, sv, cv = s.spine(cam, J, p); up = uni(B - L); n = perp(up); q0 = H_ + up * S * .03
        path = smooth([q0 + n * wh * S * 1.06 + up * S * .012, q0 - n * wh * S * 1.06 + up * S * .012, H_ - n * wh * S * 1.12 - up * S * .06, H_ - n * wh * S * .45 - up * S * .13, H_ - up * S * .085, H_ + n * wh * S * .45 - up * S * .13, H_ + n * wh * S * 1.12 - up * S * .06], True, .5); pen.shape(path, s.wear, J['lw'], S * .02, lambda c: [c.drawPath(smooth([q0 + n * wh * S * k * .8, H_ + n * wh * S * k - up * S * .10], False), paint('#1a0a14', .3, stroke=S * .005)) for k in (-.8, -.4, 0, .4, .8)]); h = S * .017; pen.shape(smooth([q0 - n * wh * S * 1.08 + up * h * 1.3, q0 + up * h * .7, q0 + n * wh * S * 1.08 + up * h * 1.3, q0 + n * wh * S * 1.08 - up * h * .8, q0 - up * h * 1.3, q0 - n * wh * S * 1.08 - up * h * .8], True, .5), GOLDC, J['lw'], S * .01); away(p) or pen.dot(q0 + V(sv * wh * S * .6, 0), h, s.gem)
    def behind(s, pen, G):
        # the hood is a sheet of skin behind the head: seen from behind it covers the head, seen from the side it is narrow
        if G['back']: Epic.behind(s, pen, G)
        else: s.canopy(pen, G); Epic.behind(s, pen, G)
    def above(s, pen, G):
        Epic.above(s, pen, G)
        if G['back']: s.canopy(pen, G)
    def canopy(s, pen, G):
        F, r, sy, t, p, lw, bk = (G[k] for k in ('F', 'r', 'sy', 't', 'p', 'lw', 'back')); sy = math.sin(p.get('head', (0,))[0] - p['camyaw']) if bk else sy; o = (.86 + .22 * p.get('flare', .5) + .02 * math.sin(t * 2.2)) * (1 - .42 * abs(sy) ** 3); x0 = -sy * (.45 + .35 * abs(sy)); q = [(x0 + a * o, y) for a, y in ((-.55, -2.1), (-1.35, -1.35), (-1.95, -.25), (-1.80, .85), (-1.10, 1.62), (0, 1.90), (1.10, 1.62), (1.80, .85), (1.95, -.25), (1.35, -1.35), (.55, -2.1))]
        if s.heads > 1:  # a canopy of serpent heads
            for i in (0, 4, 1, 3, 2)[:s.heads]:
                a = (i - 2) * .52 + .05 * math.sin(t * 1.7 + i); e = F(x0 + math.sin(a) * 2.75, .55 + math.cos(a) * 2.35 + .06 * math.sin(t * 2 + i)); nk = curve([F(x0 + math.sin(a) * .7, .1), F(x0 + math.sin(a) * 1.9, .35 + math.cos(a) * 1.35), e], 7); pen.shape(rib(nk, np.linspace(.50, .30, 15) * r), mix(s.scale, '#3a1408', .12), lw, r * .08); ux = uni(nk[-1] - nk[-4]); vx = perp(ux); H_ = lambda m, n: e + ux * m * r + vx * n * r; pen.shape(smooth([H_(-.55, .22), H_(-.25, .62), H_(.25, .66), H_(.62, .34), H_(.78, 0), H_(.62, -.34), H_(.25, -.66), H_(-.25, -.62), H_(-.55, -.22)]), s.scale, lw, r * .10, lambda c: bk or c.drawPath(smooth([H_(-.55, .12), H_(0, .40), H_(.45, .20), H_(.55, 0), H_(.45, -.20), H_(0, -.40), H_(-.55, -.12)]), paint(s.belly_, .9))); bk or [(glow(pen.c, H_(.30, k * .24), r * .22, s.glowc, .7), pen.shape(oval(H_(.30, k * .24), r * .075, r * .075), '#fff0a0', lw)) for k in (-1, 1)]; pen.shape(poly([H_(.62, .13), H_(.98, 0), H_(.62, -.13)]), GOLDC, lw); pen.dot(H_(.70, 0), r * .05, s.gem)
        def inner(c):
            if bk:  # the back of a hood: scales, and the cobra's mark
                [c.drawPath(smooth([F(x0 + x_ * o - .09, y_ + .05), F(x0 + x_ * o, y_ - .06), F(x0 + x_ * o + .09, y_ + .05)], False), paint(mix(s.scale, '#1a0a14', .4), .55, stroke=r * .025)) for j in range(13) for i in range(-6, 7) for x_, y_ in ((i * .28 + .14 * (j % 2), 1.6 - j * .27),)]
                [c.drawPath(smooth([F(x0 - ww_ * o, y_ + .42), F(x0 - ww_ * .5 * o, y_ + .06), F(x0, y_ - .16), F(x0 + ww_ * .5 * o, y_ + .06), F(x0 + ww_ * o, y_ + .42)], False), paint(cc, stroke=r * .17)) for ww_, y_, cc in ((1.15, .72, s.spot), (1.25, .28, mix(s.belly_, s.scale, .35)), (1.10, -.16, s.spot), (.85, -.60, mix(s.belly_, s.scale, .35)))]; return
            c.drawPath(smooth([F(x0 + (a - x0) * .76, y * .84 - .05) for a, y in q]), paint(shader=lin(F(0, 1.7), F(0, -2), (0, lite(s.belly_, .1)), (1, mix(s.belly_, '#5a2a1a', .35))))); [c.drawPath(smooth([F(x0 - 1.5 * o, y), F(x0, y - .20), F(x0 + 1.5 * o, y)], False), paint(mix(s.belly_, '#5a2a1a', .5), .6, stroke=r * .022)) for y in (1.1, .8, .5, .2, -.1, -.4, -.7, -1.0, -1.3, -1.6)]
            [c.drawPath(smooth([F(x0 + (a - x0) * .88 + .05 * math.cos(i), y * .92), F(x0 + (a - x0) * .93, y * .96)], False), paint(s.spot, .7, stroke=r * .09)) for i, (a, y) in enumerate(q)]
            for k in (-1, 1): e = F(x0 + k * 1.28 * o, .55); c.drawCircle(*map(float, e), float(r * .24), paint(s.spot)); c.drawCircle(*map(float, e), float(r * .15), paint(GOLDC)); c.drawCircle(*map(float, e), float(r * .07), paint(INKC))
        pen.shape(smooth([F(*w) for w in q]), s.scale, lw, r * .18, inner)
    def teethline(s, *a): pass
B_ = dict(skin='#a8703f', wear='#b8331f', sash='#eaa62e', crown='band', knot=True, pants=.60, flare=1.75, hair='#17100e')
BHIM = Epic(**{**B_, 'head': .135, 'torso': .47, 'chest': (.190, .130), 'waist': (.142, .110), 'hip': (.150, .125), 'sw': .222, 'hw': .080, 'ua': .270, 'fa': .250, 'th': .355, 'sh': .345, 'ra': (.076, .082, .062, .067, .043), 'rl': (.100, .094, .064, .074, .044), 'hand': .062, 'foot': .108, 'neckr': .064, 'brow': .072, 'hairlen': .72, 'headw': .83})
DURY = Epic(skin='#bd8354', wear='#5f1f38', sash='#dfa23a', armor=GOLDC, crown='sun', stache=.80, hairlen=.95, iris='#3a3a1a', brow=.060); DURY.curl = True; DURY.scarf = True
def nagae(scale, belly, spot, skin, wear, **k): return NagaE(**{**dict(legs=False, tube=.135, scale=scale, belly_=belly, spot=spot, skin=skin, wear=wear, crown='crest', hairlen=.95, ears=True), **k})
def jewel(scale, belly, spot, skin, wear, glowc, **k): n = nagae(scale, belly, spot, skin, wear, **k); n.glowc = glowc; return n
NAGAS = [jewel('#0fa07c', '#d8ffd8', '#06544e', '#3fc49c', '#e8a82e', '#c8ffb0', iris='#ffd23a', lips='#0f6a5a', hair='#06302e'), jewel('#e2542a', '#ffe0a0', '#8a1a1e', '#f0784a', '#7a1a3a', '#ffe06a', stache=.95, iris='#ffe23a', lips='#a02a1a', hair='#3a0c12'), jewel('#2a5fd8', '#c8ecff', '#122a84', '#5a90f0', '#e8d8a0', '#8af0ff', iris='#7affea', lips='#1f3a9a', hair='#0a1440'), jewel('#e0a01e', '#fff4c0', '#8a4a10', '#f4c04a', '#9a2a2a', '#fff6b0', stache=.9, iris='#2ae0b0', lips='#a85a1a', hair='#3a1c0a'), jewel('#c22a4a', '#ffd0c0', '#5a0a2a', '#e25468', '#1f5a8a', '#ffb0a0', iris='#ffe06a', lips='#7a1030', hair='#2a0818'), jewel('#6aaa2a', '#f4ffb8', '#2a5a14', '#9ad04a', '#c8561e', '#f0ff8a', iris='#ff9a2a', lips='#3a6a1a', hair='#16300c')]
NAGAS[1].curl = True
ARYAKA = jewel('#1f8fa0', '#e8fff0', '#0c4a62', '#62b8c0', '#f0e6cc', '#b0fff4', hair='#f6f4ee', browc='#f6f4ee', beard=2.35, crown='silver', old=True, sash='#d8b04a', hairlen=1.05, head=.132, iris='#ffd86a', lips='#2a6a78')
VASUKI = jewel('#f0a01e', '#fff6c8', '#a8401a', '#ffc85a', '#8a1f2a', '#fffbd0', crown='tall', stache=1.05, armor=GOLDC, sw=.235, chest=(.185, .125), waist=(.135, .105), hip=(.150, .12), tube=.155, ra=(.070, .075, .057, .062, .040), neckr=.060, crownh=1.15, iris='#ff4a2a', lips='#a8501a', hair='#3a1208')
VASUKI.curl = True; VASUKI.heads = 5
WARRIOR = Epic(**{**BHIM.__dict__, 'stache': 1.05, 'knot': False, 'hairlen': 1.0, 'sw': .245, 'chest': (.205, .14), 'ra': (.084, .090, .068, .072, .046), 'head': .122})
