"""People as real solids, painted flat. The same skeleton, poses and colours as the drawn people, but every limb, cloth and jewel is a true shape in space:
what is in front is decided point by point, so nothing can lie in the wrong order. The face is the drawn face, laid on the head.
SOLID=1 in the environment (or solid.on()) draws everybody this way; the film itself does not change."""
import math, os, copy
import numpy as np, skia, cv2
import scene, anatomy, touch
from scene import *
from cast import *
from epic import NagaE, GOLDD, INKC
from props import flame

# ---------------------------------------------------------------- one painted person
class Flat:
    """What the drawn face needs to be drawn on a sheet of its own."""
def facesheet(s, p, t, HR, R=230, size=560, nose=False):
    sf = skia.Surface(size, size); c = sf.getCanvas(); c.clear(0); pen = Soft(c, (.6, -.8)); o = size / 2; F = lambda a, b: V(o + a * R, o - b * R); f = p.get('face', 'calm'); f = MOOD[f] if isinstance(f, str) else f
    G = dict(F=F, r=R, f=f, sy=0., yw=0., pt=0., lw=2.6, t=t, back=False, p={**p, 'camyaw': 0.}, x=V(1, 0), u=V(0, -1)); G['skull'] = s.skull(F, 0, max(0, f['mo']) * .17, s.headw * 1.06, s.headh, f); s.blush(c, G); had = s.__dict__.get('nose_'); nose or s.__dict__.__setitem__('nose_', lambda *a: None)
    try: s.face_(pen, G)
    finally: nose or (s.__dict__.pop('nose_') if had is None else s.__dict__.__setitem__('nose_', had))
    return sf.makeImageSnapshot().toarray().astype(np.float32)  # b g r a
def extra_face(s, p, HR):
    """The painted face of a soldier in a crowd: one per expression, shared by all his moments."""
    F = s.__dict__.setdefault('faces_', {}); f = p.get('face', 'calm'); f = f if isinstance(f, str) else 'angry'
    if f not in F: F[f] = facesheet(s, p, 0., HR)[::2, ::2]
    return F[f]
def chestsheet(s, R=700, size=420):
    if 'chest3' in s.__dict__: return s.__dict__['chest3']
    sf = skia.Surface(size, size); c = sf.getCanvas(); c.clear(0); o = size / 2; q = lambda x, y: V(o + x * R, o - y * R); dk = mix(s.skin, '#2a0f18', .55); w, h = s.chest[0], s.torso
    for k in (-1, 1): c.drawPath(smooth([q(k * .06 * w, -.10 * h), q(k * .42 * w, -.155 * h), q(k * .86 * w, -.08 * h)], False), paint(dk, .60, stroke=4.6)); c.drawPath(smooth([q(k * .10 * w, .17 * h), q(k * .5 * w, .20 * h), q(k * .85 * w, .17 * h)], False), paint(dk, .30, stroke=3.6)); [c.drawPath(smooth([q(k * .1 * w, y * h), q(k * .36 * w, (y + .012) * h)], False), paint(dk, .28, stroke=3.4)) for y in (-.28, -.38)]
    c.drawPath(smooth([q(0, -.12 * h), q(0, -.3 * h), q(0, -.42 * h)], False), paint(dk, .40, stroke=3.6)); c.drawPath(oval(q(0, -.50 * h), 4, 6), paint(dk, .8)); s.__dict__['chest3'] = a = sf.makeImageSnapshot().toarray().astype(np.float32); return a
def crown3(s, b, F, X, U, Z, r, gold, gem, t=0.):
    k = s.crown; HR = np.stack([X, U, Z], 1); col = getattr(s, 'crowncol', None)
    if getattr(s, 'moon', False): A = np.linspace(-1.9, 1.9, 21); b.tube([F(.36 + .24 * math.sin(a), 1.30 + .24 * math.cos(a) * -1, .30) for a in A], np.maximum(.004, .075 * np.cos(A * .80)) * r, b.mat('#fff8dc', gloss=.6, shade=.1), 10)
    if k in (None, 'crest'): return
    if k == 'silver' or col: gold = b.mat(col or '#d8d8dc')
    loft = lambda Y, m=gold, n=40, bump=None: b.loft([(F(0, y, -.02), X, Z, w * r, w * 1.05 * r) for y, w in Y], m, n, bump)
    if k == 'turban':
        m, d = b.mat(col or s.wear, shade=.30), b.mat(mix(col or s.wear, '#1a0a14', .35), line=0); b.loft([(F(0, y, -.04), X, Z, w * r, w * 1.04 * r) for y, w in ((.44, .90), (.52, 1.03), (.80, 1.14), (1.08, 1.02), (1.30, .74), (1.42, .40), (1.46, .06))], m, 40); [b.tube(crv([F(-1.05 * math.cos(a) , .55 + .10 * k_, 1.05 * math.sin(a) - .04) * 1. for a in (0.,)] + [F(math.sin(a) * w, y, math.cos(a) * w * 1.04 - .04) for a, y, w in ((-1.0, .72 + .10 * k_, 1.13), (-.4, .86 + .11 * k_, 1.14 - .03 * k_), (.3, 1.02 + .10 * k_, 1.07 - .06 * k_), (.9, 1.18 + .06 * k_, .92 - .10 * k_))], 5), .014 * r, d, 6) for k_ in range(3)]; b.ball(F(0, .92, 1.10), np.stack([X, U, Z], 1), V(.12, .15, .06) * r, gold); b.ball(F(0, .92, 1.15), np.stack([X, U, Z], 1), V(.06, .08, .05) * r, gem); b.ribbon(crv([F(0, 1.0, 1.08), F(-.05, 1.45, 1.08), F(.06, 1.78, .92)], 5), [X] * 11, np.interp(np.linspace(0, 1, 11), [0, .5, 1], [.03, .12, .02]) * r, .004, b.mat('#f4ead0')); return
    if k == 'helmet': m = b.mat(col or '#c8a04a', shade=.36, gloss=.8); b.loft([(F(0, y, -.03), X, Z, w * r, w * 1.05 * r) for y, w in ((.40, .95), (.46, 1.0), (.80, .98), (1.08, .78), (1.26, .46), (1.34, .16), (1.72, .015))], m, 40); b.ring(F(0, .54, -.03), X, Z, .995 * r, 1.045 * r, .055 * r, b.mat(lite(col or '#c8a04a', .3), gloss=.8, shade=.3)); [b.box(F(k_ * .92, .05, .10), V(.03, .30, .22) * r, m, np.stack([X, U, Z], 1)) for k_ in (-1, 1)]; return
    if k in ('band', 'sun', 'peacock', 'tiara'): loft([(.57, .90), (.58, .955), (.68, .975), (.78, .955), (.79, .88)])
    if k in ('band', 'peacock', 'tiara'): b.ball(F(0, .68, .99), HR, V(.07, .07, .05) * r, gem)
    if k == 'tiara': b.ribbon(crv([F(0, .74, .98), F(0, 1.0, .93), F(0, 1.24, .80)], 5), [X] * 11, np.interp(np.linspace(0, 1, 11), [0, .35, 1], [.30, .18, .02]) * r, .006, gold); b.ball(F(0, .92, 1.0), HR, V(.07, .08, .05) * r, gem)
    if k == 'peacock':
        a = getattr(s, 'feather', -.35) + .06 * math.sin(t * 1.8); d = U * math.cos(a) + X * math.sin(a) - Z * .25; q0 = F(.12, .78, .60); e = q0 + nrm(d) * r * getattr(s, 'featherlen', 1.5); b.tube([q0, lerp(q0, e, .5), e], .018 * r, b.mat('#6a8a3a'), 7); fx = nrm(np.cross(nrm(d), Z)); fz = np.cross(fx, nrm(d)); fz = fz * (1 if fz @ Z > 0 else -1); fa = np.stack([fx, nrm(d), fz], 1); [b.ball(e + nrm(d) * r * oo, fa, V(a_, a_ * 1.28, .035 + .016 * j) * r, b.mat(cc, line=1. if j == 0 else 0), 20, 9) for j, (a_, cc, oo) in enumerate(((.33, '#3f9a5a', 0), (.24, '#e8b84a', -.02), (.17, '#1f9ab0', -.04), (.10, '#1a2a7a', -.06)))]; fr = b.mat('#4a9a5a', line=.3); [b.ribbon([lerp(q0, e, v), lerp(q0, e, v) + (nrm(d) * .28 + fa[:, 0] * g * .14) * r, lerp(q0, e, v) + (nrm(d) * .5 + fa[:, 0] * g * .34) * r], [fa[:, 0]] * 3, np.array([.03, .035, .006]) * r, .002, fr) for v in np.linspace(.2, .85, 6) for g in (-1, 1)]
    if k == 'sun':
        for i in range(17):
            a = -2.2 + 4.4 * i / 16; h = (.62 if i % 2 == 0 else .42) * (1 - .30 * abs(a) / 2.2); q = lambda y, e, w: F(math.sin(a) * w, y, math.cos(a) * w * 1.05 - .02) + X * r * e * math.cos(a) - Z * r * e * math.sin(a)
            b.grid([[q(.74, -.13, .95), q(.74, 0, .985), q(.74, .13, .95), q(.74, 0, .915)], [q(.74 + h * .5, -.09, 1.0), q(.74 + h * .5, 0, 1.03), q(.74 + h * .5, .09, 1.0), q(.74 + h * .5, 0, .97)], [q(.74 + h, -.006, 1.04), q(.74 + h, 0, 1.045), q(.74 + h, .006, 1.04), q(.74 + h, 0, 1.035)]], gold)
        b.ball(F(0, .70, .99), HR, V(.10, .10, .06) * r, gem)
    if k in ('tall', 'silver'):
        hh = s.crownh; Y = [(.52, .90), (.53, .965), (.74, .985), (.76, .93)]
        for i in range(5): u = i / 5; w = lerp(.86, .20, u); y = .76 + 1.02 * hh * u; Y += [(y + .03 * hh, w), (y + .17 * hh, w * .93), (y + .19 * hh, w * .96)]
        loft(Y + [(.76 + 1.06 * hh, .06)]); b.ball(F(0, .80 + 1.10 * hh, -.02), HR, V(.085, .085, .085) * r, gold); b.ball(F(0, .64, 1.0), HR, V(.08, .08, .05) * r, gem)
        if hh < .8: [b.tube(crv([F(k_ * .90, .62, -.02), F(k_ * 1.07, .68, -.02), F(k_ * 1.19, .86, -.02), F(k_ * 1.15, 1.06, -.02)], 5), np.interp(np.linspace(0, 1, 16), [0, .5, 1], [.12, .10, .02]) * r, gold, 10) for k_ in (-1, 1)]
        else: [b.ball(F(math.sin(a) * .98, .64, math.cos(a) * 1.02), HR, V(.05, .05, .05) * r, gem) for a in (-1.2, -.6, .6, 1.2)]
def hair3(s, b, F, X, U, Z, r, m, t):
    k = getattr(s, 'hairdo', 'long') or 'long'; hl = s.hairlen * {'boy': .62, 'tuft': .55, 'short': .3}.get(k, 1.); fem = isinstance(s, Lady); cr = .90 if s.crown and s.crown != 'tiara' else 1.; top = [(1.12, -.06, .10, .10), (1.08, -.07, .42, .46), (.98, -.08, .66, .70), (.82, -.09, .85, .84), (.62, -.16, .93, .86), (.15, -.32, .97, .72)] if s.crown in (None, 'tiara', 'band', 'peacock') else [(1.12 * cr, -.10, .10, .10), (1.08 * cr, -.12, .40 * cr, .44 * cr), (.98 * cr, -.14, .64 * cr, .66 * cr), (.80, -.17, .84 * cr, .80 * cr), (.52, -.22, .935 * lerp(1, cr, .8), .80 * cr), (.15, -.32, .97, .72)]
    dg = s.__dict__.get('drag_'); dg = None if dg is None else np.array([dg @ X, dg @ U, dg @ Z]); low = [(lerp(.0, -1.86 * hl, u), lerp(-.36, -.52, u), w, d) for u, w, d in ((.1, .99, .66), (.4, 1.0, .60), (.7, .97, .52), (.9, .80, .40), (1., .45, .22))]; b.loft([(F(math.sin(t * 1.7 - y) * .02 * (y < 0) + (0 if dg is None else dg[0] * min(1.9, max(0, -y))), y, min(z, z + (0 if dg is None else dg[2] * min(1.9, max(0, -y))))), X, Z, w * r, d * r) for y, z, w, d in top + low], m, 44, lambda u, h: .034 * ease(u, .35, .8) * np.sin(h * 13))
    if k == 'bun' and not getattr(s, 'veil', False): b.ball(F(0, .30, -1.12), np.stack([X, U, Z], 1), V(.40, .40, .32) * r, m, 24, 16); [b.ball(F(.44 * math.sin(a), .30 + .44 * math.cos(a), -1.02), np.eye(3), .055 * r, b.mat('#fff4e0', line=.5), 8, 6) for a in np.linspace(0, TAU, 12, endpoint=False)]
    if k == 'braid':
        P = crv([F(.30, -.55, -.85), F(.80, -1.0, -.35), F(.86, -1.55, .15), F(.80 + .04 * math.sin(t * 1.2), -2.3, .22), F(.78 + .07 * math.sin(t * 1.2), -3.0, .20)], 6); [b.ball(P[i], np.stack([X, U, Z], 1) @ rotZ((.5, -.5)[i % 2]), V(.17, .13, .13) * r * (1.1 - .016 * i), m, 14, 9) for i in range(0, len(P), 1) if i % 2 == 0]; b.ring(P[-1], X, Z, .11 * r, .11 * r, .035 * r, b.mat(GOLDC, gloss=1.), 16); b.puff(P[-1] - U * .14 * r, .13 * r, m, 3, 14, 9, 7)
    if k == 'jata' or getattr(s, 'moon', False):
        [b.capsule(crv([F(math.sin(a) * .70, .72, math.cos(a) * .62 - .2), F(math.sin(a + .5) * .46, 1.12, math.cos(a + .5) * .42 - .18), F(math.sin(a + 1.2) * .22, 1.40, math.cos(a + 1.2) * .20 - .18)], 5), .19 * r, m, 10) for a in np.linspace(0, TAU, 8, endpoint=False)]; b.ball(F(0, 1.52, -.18), np.stack([X, U, Z], 1), V(.36, .34, .36) * r, m, 20, 13); be = b.mat('#7a3a1e', line=.5); [b.ball(F(.40 * math.sin(a), 1.24, .40 * math.cos(a) - .18), np.eye(3), .058 * r, be, 9, 7) for a in np.linspace(0, TAU, 16, endpoint=False)]
    if s.knot or k == 'topknot': b.ball(F(0, 1.22, -.30), np.stack([X, U, Z], 1), V(.36, .32, .36) * r, m)
def beard3(s, b, F, X, U, Z, r, m, mo, t):
    L = s.beard; pt_ = getattr(s, 'beardkind', '') == 'pointed'; o = mo * .20; w = .05 * math.sin(t * 1.7); short = L < 1.2; Y = np.array([-.20, -.45, -.70, -.95]) if not short else np.array([-.30, -.5, -.7, -.95]); rows = []
    # a shell of hair round the jaw, open where the mouth is, then falling to a point
    A = np.linspace(-1.62, 1.62, 27)
    def edge(a, y, e): wd = .80 * s.headw / .8 * math.sqrt(max(.05, 1 - (max(0, -y) * .55) ** 2)); return F(math.sin(a) * (wd + e), y, math.cos(a) * (.90 - .10 * max(0, -y - .4) + e) + .04)
    out = []
    for u in np.linspace(0, 1, 8):
        row = []
        for a in A: hi = lerp(-.70 - o, .0, ease(abs(a), .42, 1.25)); y = lerp(hi, -1.02 - o, u); row.append(edge(a, y, .035 + .07 * math.sin(u * math.pi * .7)))
        out.append(row)
    out = np.array(out); inn = out - (out - np.asarray(F(0, -.4, 0))) * .10; b.grid(np.concatenate([out, inn[:, ::-1]], 1), m)
    T_ = ((0, .62, .50), (.2, .60, .46), (.45, .48, .36), (.7, .30 if pt_ else .40, .24), (.9, .12 if pt_ else .28, .11), (1., .02 if pt_ else .10, .02))
    P = [np.asarray(F(w * u, lerp(-.86, -L, u) - o, lerp(.44, .74, u ** .7)), float) for u, _, _ in T_]; X_, Z_ = [X] * len(P), [Z] * len(P); g = ease(1 - float(U[1]), .35, 1.1)
    if g > 0:  # the head is tipped far over or hangs: hair is soft, it falls towards the ground in a curve, past one side of the face
        us = np.linspace(0, 1, 13); P = np.stack([np.interp(us, [q[0] for q in T_], [q[k] for q in P]) for k in range(3)], 1); T_ = [(u, *(np.interp(u, [q[0] for q in T_], [q[k] for q in T_]) for k in (1, 2))) for u in us]; up_ = max(0., -float(U[1])); C = np.asarray(F(0, 0, 0), float); Q = [P[0]]
        for i in range(1, len(P)):
            d = P[i] - P[i - 1]; l = float(np.linalg.norm(d)); k = g * ease(us[i], .0, .55); d = nrm(lerp(d / l, nrm(V(0, -1, 0) + (X * .55 + Z * .75) * up_ * (1 - us[i])), k)) * l; q = Q[-1] + d; e = q - C; n = math.sqrt((e @ X / (1.0 * r)) ** 2 + (e @ U / (1.12 * r)) ** 2 + (e @ Z / (1.10 * r)) ** 2)
            Q.append(C + e / n if n < 1 else q)
        P = np.array(Q); D = nrm(np.gradient(P, axis=0)); X_ = [nrm(X - d * (X @ d)) for d in D]; Z_ = [np.cross(x, d) * (1 if np.cross(x, d) @ Z >= 0 or up_ > .3 else -1) for x, d in zip(X_, D)]
    b.loft([(q, x_, z_, r * wd * s.headw / .8, r * dp) for q, x_, z_, (u, wd, dp) in zip(P, X_, Z_, T_)], m, 30, lambda u, h: .035 * u * np.sin(h * 9))
def hand3(b, J, sd, H, m, grip, axis=None):
    """A hand with a palm, four fingers and a thumb. axis: what it is closed around."""
    P = H[-1]; d = nrm(H[-1] - H[-4]); k = 1 if sd == 'L' else -1; X, U, F = J['TT'].T; nm, nd = J.get('namaste') or (0., None)
    if nm > .3 and axis is None: d = nrm(lerp(d, nd, ease(nm, .3, .95))); grip = 'joined' if nm > .6 else grip
    if axis is not None: a = nrm(axis - d * (axis @ d))
    else:  # the thumb: in front when the arm hangs, on top when it reaches out, towards the head when it is raised; with joined palms it lies against the chest
        y = float(d @ U); a = F * max(0., -y) + U * (1 - y * y) * .9 - X * k * max(0., y)
        if nm > .3: a = lerp(a, -F, ease(nm, .3, .95))
        a = a - d * (a @ d); a = nrm(a) if np.linalg.norm(a) > .05 else nrm(np.cross(d, X))
    wr = J.get('wrist' + sd)
    if wr is not None and axis is None and nm < .05 and grip in ('relax', 'open', 'cup', 'claw'):  # a wrist is loose: the hand hangs a little and comes after the arm
        d = nrm(d + (V(0, -1, 0) - d * -d[1]) * (.34 if grip == 'relax' else .10) + wr); a = a - d * (a @ d); a = nrm(a) if np.linalg.norm(a) > .05 else nrm(np.cross(d, X))
    pm = -np.cross(a, d) * k  # the palm looks this way: a left hand held up with the thumb towards the head shows its palm in front
    if axis is not None and grip == 'fist':
        g = P + d * .014; b.ball(g, np.stack([d, a, pm], 1), (.037, .041, .025), m)
        for i in range(4): c = g + a * (.029 - .0185 * i) + d * .024; b.capsule(crv([c - pm * .016, c + d * .017 - pm * .010, c + d * .020 + pm * .010, c + d * .004 + pm * .024, c - d * .014 + pm * .021], 4), .0104, m, 10)
        b.capsule(crv([g + a * .026 - d * .016 + pm * .006, g + a * .040 + pm * .018 + d * .004, g + a * .030 + pm * .033 + d * .016], 4), .0112, m, 10); return
    curl = {'fist': 1., 'relax': .45, 'open': .06, 'flat': .03, 'joined': .0, 'cup': .30, 'point': .06}.get(grip, .35); g = P + d * .030; b.ball(g, np.stack([d, a, pm], 1), (.046, .037, .019), m)
    for i in range(4):
        L = (.068, .076, .070, .056)[i]; cu = curl if not (grip == 'point' and i > 0) else 1.; c = g + d * .034 + a * (.026 - .0175 * i); q = [c]; an = .15 * cu; sp = (.10 - .066 * i) * (1 - cu)
        if grip == 'joined': an, sp, L = .070, (.030 - .020 * i), L * 1.15  # straight, side by side
        for sg in (.42, .32, .26): an += cu * 1.35 + (.04 if grip != 'joined' else 0); q.append(q[-1] + (d * math.cos(an) + pm * math.sin(an) + a * sp) * L * sg)
        b.capsule(crv(q, 4), np.linspace(.0108, .0088, 13), m, 10)
    if grip == 'joined': q = g + a * .028 - d * .020; b.capsule(crv([q, q + a * .012 + d * .024 + pm * .004, q + a * .010 + d * .056 + pm * .005], 4), .0112, m, 10); return
    q = g + a * .030 - d * .018; b.capsule(crv([q, q + a * .022 * (1 - .4 * curl) + d * .022 + pm * .010, q + a * .026 * (1 - .8 * curl) + d * .048 + pm * (.012 + .016 * curl)], 4), .0115, m, 10)
def limb3(s, J, a, b_, c, R):
    q = J[b_] + (J[b_] - (J[a] + J[c]) / 2) * .10; P = crv([lerp(J[a], q, k) for k in (0, .5, .86)] + [lerp(q, J[c], k) for k in (.14, .5, 1)], 5); return P, np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(R)), R)
REST = .062   # how high above the middle of the bow hand the arrow lies: on the top finger
def bow3(b, h, o, k, nocked, wood, gold, white, red, steel, fire=False):
    f = nrm(h - o); u = nrm(V(0, 1, 0) - f * f[1]); pull = np.linalg.norm(h - o) / k; b_ = .05 + .10 * min(1, pull / .6); Tp = [h + u * q * k * (.62 - .10 * min(1, pull)) - f * k * (b_ + .06) for q in (1, -1)]
    P = crv([Tp[0] - f * k * .05, Tp[0] - u * k * .04 + f * k * .02, h + u * k * .30 + f * k * .015, h, h - u * k * .30 + f * k * .015, Tp[1] + u * k * .04 + f * k * .02, Tp[1] - f * k * .05], 7); R = np.interp(np.linspace(0, 1, len(P)), [0, .15, .5, .85, 1], [.006, .016, .020, .016, .006]) * k; b.capsule(P, R, wood)
    [b.tube(P[i - 1:i + 2], R[i] * 1.22, gold) for i in (6, 13, len(P) - 14, len(P) - 7)]; nk = o + f * k * .02; [b.tube([a, lerp(a, nk, .5), nk], .0026, white, 6) for a in Tp]
    if nocked:  # the arrow lies on top of the bow hand, beside the wood
        rest = h + u * REST + np.cross(f, u) * (.020 * k + .006); fa = nrm(rest - nk); f, h = fa, rest; tip = h + f * k * .16; b.tube([nk, lerp(nk, tip, .5), tip], .0055, wood, 8); b.tube([tip - f * .006, tip + f * .012, tip + f * .066], [.006, .020, .0008], steel, 10); w = np.cross(f, u)
        for a in (u, w): b.ribbon([nk + f * q for q in (.015, .045, .080)], [a] * 3, [.018, .018, .010], .0015, red)
    return f
def head3(s, b, p, t, hd, J, gold, gem, hair, r=None):
    """Skull, face, ears, hair, crown and beard of anybody: people, monkeys, bears, nagas."""
    hy, pt, rl = (*p.get('head', (0, 0, 0)), 0, 0)[:3]; HR = rotY(hy) @ rotX(pt) @ rotZ(-rl); r = r or s.head; hX, hU, hZ = HR.T; F = lambda a, b_, c=0.: hd + (hX * a + hU * b_ + hZ * c) * r; f = p.get('face', 'calm'); f = MOOD[f] if isinstance(f, str) else f; mo = max(0, f['mo']); jaw = mo * .17; beast = isinstance(s, Vanara)
    sheet = extra_face(s, p, HR) if getattr(s, 'extra_', False) else facesheet(s, p, t, HR, nose=beast); RS = 230 / 560; uvf = lambda V_: np.where((((V_ - hd) @ hZ) > .10 * r)[:, None], np.stack([.5 + ((V_ - hd) @ hX) / r * RS, .5 - ((V_ - hd) @ hU) / r * RS], 1), -9.); face = b.mat(s.skin, group=2, tex=sheet, shade=.26); hw = s.headw; rows = []
    for y in np.linspace(-1., 1., 26): e = ease(-y, .10, 1.); w = max(0, 1 - abs(y) ** 2.7) ** .5; rows.append((F(0, y * s.headh - jaw * e, .08 * e), hX, hZ, (w * hw * (1.02 - .20 * e)) * r + .001, (max(0, 1 - abs(y) ** 2.9) ** .5 * (.90 - .12 * e)) * r + .001))
    b.loft(rows, face, 48, uv=uvf); nz = b.mat(mix(s.skin, '#b0502a', .07), group=2, shade=.24, line=.55)
    if beast:
        bear = s.kind == 'bear'; fur, dkf = b.mat(s.fur, shade=.32), b.mat(mix(s.fur, '#1a0a10', .45), shade=.2); b.ball(F(0, -.50 - jaw * .5, .62), HR, V(.50, .40 + jaw * .5, .42 if bear else .36) * r, face, 30, 18, uv=uvf)
        if bear: b.ball(F(0, -.24, 1.0), HR, V(.17, .11, .10) * r, b.mat('#1a1014', gloss=1.)); [(b.ball(F(k * .72, .84, -.10), HR, V(.28, .28, .16) * r, fur), b.ball(F(k * .72, .82, .02), HR, V(.16, .16, .08) * r, dkf)) for k in (-1, 1)]
        else: [(b.ball(F(k * hw * 1.12, .02, -.02), HR @ rotY(-k * .5), V(.26, .30, .09) * r, fur), b.ball(F(k * hw * 1.12, .02, .05), HR @ rotY(-k * .5), V(.17, .20, .06) * r, nz)) for k in (-1, 1)]; [b.ball(F(k * hw * 1.14, -.36, .06), HR, V(.10, .10, .10) * r, gold, 12, 8) for k in (-1, 1)]
        # fur all round the face: a cap behind it and a fringe of tufts
        b.loft([(F(0, y, z), hX, hZ, w * r, d * r) for y, z, w, d in ((-1.05, -.30, .30, .20), (-.85, -.28, .72, .50), (-.4, -.26, .95, .66), (.1, -.22, 1.0, .74), (.5, -.20, .94, .74), (.82, -.16, .72, .62), (1.02, -.12, .40, .38), (1.10, -.10, .08, .08))], fur, 40)
        for ring_, (z0, L, n) in enumerate(((.30, .30, 22), (.05, .38, 24), (-.25, .36, 20))):
            for i in range(n):
                a = -2.55 + 5.1 * (i + .5 * (ring_ % 2)) / (n - 1); d = V(math.sin(a), math.cos(a))
                if s.crown and d[1] > .42: continue
                q0 = F(d[0] * hw * 1.0, d[1] * .92 - .05, z0); q1 = F(d[0] * (hw * 1.0 + L), d[1] * (.92 + L * .9) - .05 + .015 * math.sin(t * 2 + i), z0 - .22); b.tube([q0 + (q0 - q1) * .3, lerp(q0, q1, .45), q1], np.array([.15, .12, .006]) * r, fur, 7)
    else: b.capsule([F(0, .14, .80), F(0, .02, .875), F(0, -.12, .955), F(0, -.215, .985)], np.array([.060, .078, .112, .128]) * r * (.86 if isinstance(s, Lady) else 1), nz, 14); [b.ball(F(k * .095, -.225, .87), HR, V(.085, .078, .10) * r * (.86 if isinstance(s, Lady) else 1), nz, 12, 8) for k in (-1, 1)]
    if s.ears and not beast: [b.ball(F(k * hw * 1.03, -.08, -.04), HR @ rotY(-k * .25), V(.06, .21, .125) * r, nz) for k in (-1, 1)]; [b.ball(F(k * hw * 1.10, -.42, -.02), HR, V(.11, .11, .11) * r, gold) for k in (-1, 1)]
    if not beast: hair3(s, b, F, hX, hU, hZ, r, hair, t)
    crown3(s, b, F, hX, hU, hZ, r, gold, gem, t)
    if s.beard: beard3(s, b, F, hX, hU, hZ, r, b.mat(s.browc or s.hair, shade=.20), mo, t)
    if getattr(s, 'veil', False):
        vm, bd = b.mat(mix(s.wear, '#fff0d8', .12), shade=.28), b.mat(s.border, shade=.3); w = .03 * math.sin(t * 1.7); out = []
        for y, x, zf, zb in ((1.20, .05, .02, -.20), (1.17, .55, .46, -.74), (.95, .98, .62, -1.08), (.45, 1.16, .52, -1.22), (-.2, 1.20, .36, -1.25), (-1.0, 1.26, .10, -1.18), (-1.8, 1.36, -.10, -1.02), (-2.6, 1.42 + w, -.30, -1.05)): A = np.linspace(-math.pi / 2, math.pi / 2, 25); out.append([F(math.sin(a) * x, y, zf + (zb - zf) * math.cos(a) ** .8) for a in A])
        out = np.array(out); inn = out - nrm(out - F(0, 0, -.2)) * .012; b.grid(np.concatenate([out, inn[:, ::-1]], 1), vm); E = np.vstack([out[::-1, 0], out[1:, -1]]); b.tube(crv(E, 4), .045 * r, bd, 8)
def sideheads3(s, b, p, t, J, gold, gem, hair):
    """The other heads of the ten-headed king, in one row along his shoulders; they turn with him."""
    q = copy.copy(s); q.__dict__.update(manyheads=0, crownh=.5); f = p.get('face', 'calm'); moods = ('angry', 'sly', 'smug', 'roar', 'angry', 'calm'); hy, pt = p.get('head', (0, 0))[0], (p.get('head', (0, 0)) + (0,))[1]; X, Up, Z = J['TT'].T; dk = b.mat(mix(s.skin, '#2a0f18', .14), group=1, shade=.3)
    for i in sorted(((i // 2 + 1) * (1 if i % 2 else -1) for i in range(s.manyheads)), key=abs):
        r = s.head * (1 - .055 * abs(i)); hd = J['head'] + X * s.head * 1.42 * i * (1 - .035 * abs(i)) - Up * .010 * abs(i) - Z * .035 * abs(i); b.capsule(crv([J['chest'] + Up * s.torso * .16 + X * s.head * .30 * i, lerp(J['neck'], hd, .55) - Up * .05, hd], 5), r * .40, dk, 12); f_ = f if isinstance(f, dict) or f in ('roar', 'shock') else moods[abs(i) % 6]; head3(q, b, {**p, 'head': (hy + .10 * i + .06 * math.sin(t * 1.3 + i), pt, 0), 'face': f_}, t + i, hd, J, gold, gem, hair, r)
def upperarms3(s, b, p, t, J, skin, gold, gem):
    """The second pair of arms, from just behind the first, with what they hold."""
    z = s.size_(); tr = anatomy._Trunk(z, J)
    for sd, k in (('L', 1), ('R', -1)):
        a = J['sh' + sd] + J['TT'] @ V(-k * .02, .01, -.05); h = p.get('up' + sd); h = np.asarray(h, float) if h is not None else a + J['TT'] @ V(k * .34, .20 + .012 * math.sin(t * 1.4 + k), .02); a, e, h = anatomy.arm(z, tr, a, h, k, J['TT'] @ V(k * .7, -.7, -.2), True); J2 = {'sh' + sd: a, 'el' + sd: e, 'ha' + sd: h}; P, R = limb3(s, J2, 'sh' + sd, 'el' + sd, 'ha' + sd, s.ra); b.capsule(P, R, skin, 16); w = (s.arms4 or {}).get(sd); an = p.get('upang' + sd, 0.); ax = V(math.sin(an), math.cos(an), 0)
        for fr, e_ in ((.25, 1.12), (.90, 1.18)): i = int(fr * (len(P) - 1)); d = nrm(P[i + 1] - P[i - 1]); u = nrm(np.cross(d, V(.2, 1, .1))); rr = float(np.interp(fr, np.linspace(0, 1, len(s.ra)), s.ra)) * e_; b.ring(P[i], u, np.cross(d, u), rr, rr, .010, gold, 24)
        hand3(b, J, sd, P, skin, 'fist' if w else 'open', ax if w else None); w and item3(b, P[-1] + nrm(P[-1] - P[-4]) * .03, ax, w, 1., t, J['TT'][:, 2])
def tail3(s, b, p, t, J):
    b0 = J['hip'] + J['B'] @ V(0, .02, -s.hip[1]); T = p.get('tailpts')
    if T is None: r = J['B'] @ nrm(V(.80, 0, -.60)); w = math.sin(t * 1.9); T = [b0 + r * .16 - V(0, .10, 0), b0 + r * .42 - V(0, .06 - .02 * w, 0), b0 + r * (.58 + .02 * w) + V(0, .26, 0), b0 + r * (.50 + .05 * w) + V(0, .60, 0), b0 + r * (.62 + .08 * w) + V(0, .86, 0), b0 + r * (.80 + .08 * w) + V(0, .84 + .03 * w, 0)]
    Q = crv([b0] + [np.asarray(q, float) for q in T], 9); u = np.linspace(0, 1, len(Q)); R = np.interp(u, [0, .7, .92, 1], [.034, .028, .046, .012]); n = int(len(Q) * .82); b.capsule(Q[:n + 2], R[:n + 2], b.mat(s.fur, shade=.32), 12); b.capsule(Q[n:], R[n:] * 1.08, b.mat(mix(s.fur, '#3a1408', .45), shade=.3), 12)
def neckserpent3(s, b, p, t, J):
    q = lambda x, y, z=1.1: J['chest'] + J['TT'] @ V(x * s.chest[0], y * s.torso, z * s.chest[1] + .015); m = b.mat('#4a7a4a', shade=.34); P = crv([q(.55, .28, -.6), q(.60, .30, .1), q(.40, .12), q(0, .02, 1.25), q(-.46, .10), q(-.70, .24, .7), q(-.92, .38, .7)], 6); b.capsule(P, np.interp(np.linspace(0, 1, len(P)), [0, .2, 1], [.008, .019, .020]), m, 10); d = nrm(P[-1] - P[-4]); fr = np.stack([J['TT'][:, 0], np.cross(J['TT'][:, 0], d) * -1, d], 1); b.ball(P[-1] + d * .02, fr, V(.040, .014, .038), m); [b.ball(P[-1] + d * .04 + J['TT'][:, 0] * k * .014 + V(0, .012, 0), np.eye(3), .006, b.mat('#ffd86a', gloss=1.), 8, 6) for k in (-1, 1)]
def serpent3(s, b, p, t, J, gold, gem):
    """From the waist down a serpent; behind the head a cobra's hood."""
    P = p.get('tail') or [J['hip'] + V(0, -.3, 0), J['hip'] + V(.1, -.62, .1), J['hip'] + V(.5, -.7, .1), J['hip'] + V(.9, -.55, 0)]; Q = crv([J['hip'] - J['T'] @ V(0, .01, 0), J['hip'] - J['T'] @ V(0, .06, 0)] + [np.asarray(q, float) for q in P], 12); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]); u = L / L[-1]; R = s.tube * np.interp(u, *s.tubeprof(.3)) * (.78 + .22 * np.clip(u / .12, 0, 1)); sk, bl, sp = b.mat(s.scale, shade=.34, gloss=.25), b.mat(s.belly_, shade=.24), b.mat(s.spot, shade=.2, line=.4); b.capsule(Q, R, sk, 26)
    T = nrm(np.gradient(Q, axis=0)); front = J['T'][:, 2]; k = np.clip((u - .22) / .25, 0, 1)[:, None]; D = front * (1 - k) + V(0, -1, 0) * k; D = nrm(D - T * (D * T).sum(1, keepdims=True)); S_ = np.cross(T, D); a = np.linspace(-1.02, 1.02, 13); n = int(len(Q) * .93); rr = (R * 1.018)[:n, None, None]; G = Q[:n, None] + rr * (np.cos(a)[None, :, None] * D[:n, None] + np.sin(a)[None, :, None] * S_[:n, None]); b.grid(G, bl, closed=False, N=nrm(G - Q[:n, None])); ln = b.mat(mix(s.belly_, '#7a3a2a', .45), line=0, shade=.1); [b.tube(G[i] + nrm(G[i] - Q[i]) * .001, .0030, ln, 5) for i in range(5, n - 4, 4)]
    for i in range(8, n - 6, 8):
        for v in (0, 1.25, -1.25): d = -D[i] * math.cos(v) + S_[i] * math.sin(v); b.ball(Q[i] + d * R[i] * .985, np.stack([np.cross(T[i], d), d, T[i]], 1), V(R[i] * .22, .006, R[i] * .34), sp, 4 if v == 0 else 6, 5)
    hu = J['T'][:, 1]; hx, hz = J['T'][:, 0], J['T'][:, 2]; pw, pd = s.hip; b.loft([(J['hip'] + hu * .045, hx, hz, pw * 1.02, pd * 1.02), (J['hip'], hx, hz, pw * 1.12, pd * 1.14), (J['hip'] - hu * .07, hx, hz, max(pw * 1.16, s.tube * 1.14), max(pd * 1.20, s.tube * 1.14)), (J['hip'] - hu * .13, hx, hz, max(pw * 1.2, s.tube * 1.20), max(pd * 1.24, s.tube * 1.20))], b.mat(s.wear, shade=.28), 60, lambda v, h: .05 * v * np.sin(h * 14)); b.ring(J['hip'] - hu * .13, hx, hz, max(pw * 1.21, s.tube * 1.21), max(pd * 1.25, s.tube * 1.21), .008, b.mat('#f2c04a', shade=.3), 60)
    hy, pt, rl = (*p.get('head', (0, 0, 0)), 0, 0)[:3]; HR = rotY(hy) @ rotX(pt * .5) @ rotZ(-rl); r = s.head; hd = J['head']; F = lambda a, b_, c=0.: hd + HR @ V(a, b_, c) * r; o = .86 + .22 * p.get('flare', .5) + .02 * math.sin(t * 2.2); ys = np.linspace(-2.05, 1.86, 24); w = np.interp(ys, [-2.1, -1.35, -.25, .85, 1.62, 1.90], [.50, 1.35, 1.95, 1.80, 1.10, .10]) * o; w = np.convolve(np.pad(w, 2, mode='edge'), np.ones(5) / 5, 'valid'); xs = np.linspace(-1, 1, 21); zf = lambda x, y: -1.04 + .40 * x * x + .10 * y * (y > 0); th = .07
    out = np.array([[F(x * w_, y, zf(x, y)) for x in xs] for y, w_ in zip(ys, w)]); bk = np.array([[F(x * w_ * 1.03, y * 1.02, zf(x, y) - th * 2 * (1 - x ** 4)) for x in xs] for y, w_ in zip(ys, w)]); b.grid(np.concatenate([bk, (bk * .5 + out * .5)[:, ::-1]], 1), sk); q = slice(2, -2); inn = np.array([[F(x * w_ * .80, y * .90, zf(x * .8, y) + .05) for x in xs] for y, w_ in zip(ys, w)]); b.grid(inn, bl, closed=False); [b.tube(inn[i] + HR[:, 2] * .004, .0032, ln, 5) for i in range(2, 22, 2)]
    for k in (-1, 1): e = F(k * 1.22 * o, .55, zf(.65, .5) + .10); [b.ball(e + HR[:, 2] * .004 * j, HR, V(q_, q_, .02) * r, m_, 18, 7) for j, (q_, m_) in enumerate(((.25, sp), (.16, gold), (.08, b.mat(INKC, line=0))))]
    [b.tube(crv([F(-w_ * o, y + .34, zf(.8, y) - .20), F(-w_ * .5 * o, y + .04, zf(.4, y) - .24), F(0, y - .16, zf(0, y) - .25), F(w_ * .5 * o, y + .04, zf(.4, y) - .24), F(w_ * o, y + .34, zf(.8, y) - .20)], 5), .055 * r, m_, 7) for w_, y, m_ in ((1.15, .72, sp), (1.25, .28, bl), (1.10, -.16, sp), (.85, -.60, bl))]
    if s.heads > 1:
        for i in range(s.heads):
            a = (i - 2) * .52 + .05 * math.sin(t * 1.7 + i); e = F(math.sin(a) * 2.7, .55 + math.cos(a) * 2.3 + .06 * math.sin(t * 2 + i), .25); N_ = crv([F(math.sin(a) * .7, -.2, -.8), F(math.sin(a) * 1.9, .35 + math.cos(a) * 1.35, -.85), F(math.sin(a) * 2.55, .5 + math.cos(a) * 2.15, -.45), e], 7); b.capsule(N_, np.linspace(.46, .30, len(N_)) * r, sk, 14); ax = HR @ rotX(.25); b.ball(e + ax[:, 2] * .25 * r, ax, V(.46, .30, .66) * r, sk, 20, 14); b.ball(e + ax @ V(0, -.13, .30) * r, ax, V(.38, .18, .58) * r, bl, 18, 12)
            for k in (-1, 1): b.ball(e + ax @ V(k * .30, .14, .52) * r, ax, V(.10, .10, .10) * r, b.mat('#ffe06a', gloss=1.), 12, 8); b.ball(e + ax @ V(k * .345, .15, .585) * r, ax, V(.03, .08, .05) * r, b.mat(INKC, line=0), 8, 6)
def sari3(s, b, p, t, J, trunk, H, skin, gold, gem):
    """Blouse with sleeves, the long pleated skirt with its border, and the free end over the left shoulder."""
    ch, hip, nk = J['chest'], J['hip'], J['neck']; X, Up, Z = J['TT'].T; hx, hu, hz = J['T'].T; to = s.torso; cw, cd = s.chest; pw, pd = s.hip; bl, bd, cl_ = b.mat(s.blouse, group=5, shade=.30), b.mat(s.border, shade=.32, gloss=.5), b.mat(s.wear, group=6, shade=.26); out = []
    hh = np.cumsum([0] + [np.linalg.norm(trunk[i + 1][0] - trunk[i][0]) for i in range(len(trunk) - 1)]); at = lambda y, k: np.interp(y, hh, [r_[k] for r_ in trunk]); at3 = lambda y, k: np.array([np.interp(y, hh, [np.asarray(r_[k], float)[j] for r_ in trunk]) for j in range(3)]); y0 = float(hh[5]) + .035 * (to / .46); A = np.linspace(0, TAU, 49)
    for u in np.linspace(0, 1, 9):
        row = []
        for a in A: fr = math.cos(a); top = y0 + to * (.215 - (.20 * math.exp(-(math.sin(a) / .50) ** 2) if fr > 0 else .05 * math.exp(-(math.sin(a) / .5) ** 2))); y = lerp(y0 - to * .27, top, u); c = at3(y, 0); g = math.exp(-((y - y0 + .005) / .055) ** 2) * max(0, fr); row.append(c + at3(y, 1) * math.sin(a) * (at(y, 3) * (1 + .02 * g) + .006) + at3(y, 2) * math.cos(a) * (at(y, 4) + .006 + .034 * g))
        out.append(row)
    out = np.array(out); b.grid(out, bl, closed=False); [b.tube(out[i], .0065, bd, 7) for i in (0, -1)]; [b.ball(ch + X * k * cw * .44 + Z * cd * .60 - Up * .012, J['TT'], (cw * .43, to * .125, cd * .62), bl, 22, 14) for k in (-1, 1)]
    for sd in 'LR': P = H[sd]; n = max(3, int(len(P) * .46)); R = np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(s.ra)), s.ra); b.capsule(P[:n], R[:n] * 1.13, bl, 16); d = nrm(P[n - 1] - P[n - 2]); a = nrm(np.cross(d, V(.2, 1, .1))); b.ring(P[n - 1] + d * R[n] * .9, a, np.cross(d, a), R[n] * 1.0, R[n] * 1.0, .0075, bd, 22); [b.ring(lerp(P[int(k * (len(P) - 1))], P[int(k * (len(P) - 1)) + 1], .5), *(lambda e: (e, np.cross(d2, e)))(nrm(np.cross(d2, V(.2, 1, .1)))), .036, .036, .0062, gold, 20) for k in (.80, .85, .90) for d2 in (nrm(P[int(k * (len(P) - 1)) + 1] - P[int(k * (len(P) - 1)) - 1]),)]
    # skirt: round both legs, wherever they are
    B = J['B']; bx, _, bz = B.T; mk, mf = (J['knL'] + J['knR']) / 2, (J['foL'] + J['foR']) / 2; C = crv([hip + hu * .04, hip - V(0, .07, 0), lerp(hip, mk, .62), mk, lerp(mk, mf, .55), mf + V(0, .015, 0)], 5); n = len(C); u = np.linspace(0, 1, n); D = nrm(np.gradient(C, axis=0)); rows = []; sp = lambda a, c, e: max(abs((J[a + 'L'] - J[a + 'R']) @ e) / 2, .0) + c
    wx = np.interp(u, [0, .2, .6, 1], [pw * 1.03, pw * 1.17, sp('kn', s.rl[2] * 1.7, bx), sp('fo', .115, bx)]); 
    for i in range(n): e1 = nrm(bx - D[i] * (bx @ D[i])); e2 = np.cross(e1, D[i]); wz = np.interp(u[i], [0, .2, .6, 1], [pd * 1.03, pd * 1.20, sp('kn', s.rl[2] * 1.7, e2), sp('fo', .125, e2)]); rows.append((C[i], e1, e2, wx[i], wz))
    sway = .02 * math.sin(t * 2.1); bump = lambda v, h: (.004 + .050 * v) * np.sin(h * 15) * (.55 + .45 * np.cos(h)) + sway * v * np.sin(h); b.loft(rows, cl_, 90, bump); fold = b.mat(mix(s.wear, '#1a0a14', .28), line=0, shade=.1)
    [b.tube(np.array([r_[0] + (r_[1] * math.sin(a_) * r_[3] + r_[2] * math.cos(a_) * r_[4]) * (1 + bump(j / (n - 1), np.array([a_]))[0]) * 1.004 for j, r_ in enumerate(rows)][int(n * f0):]), np.linspace(.0010, .0030, n - int(n * f0)), fold, 6) for i in range(15) for a_, f0 in (((-math.pi / 2 + i * TAU) / 15, .06 + .3 * ((i * 7) % 5) / 5),)]
    h = np.linspace(0, TAU, 91)
    for v, r_ in ((n - 1, .017), (n - 3, .0045)): c, x_, z_, rx, rz = rows[v]; b.tube(c + (np.outer(np.sin(h) * rx, x_) + np.outer(np.cos(h) * rz, z_)) * (1 + bump(v / (n - 1), h))[:, None] * 1.012, r_, bd, 8)
    # pallu: from the right hip up across the chest, over the left shoulder, down the back
    A = np.linspace(-math.pi * .10, math.pi, 44); g = np.linspace(0, 1, 44); yb, yt = float(hh[1]) + .05, lerp(float(hh[7]), float(hh[8]), .80); a_ = lerp(-1.75, 1.35, 1) ; Q, Nn = [], []
    for k in g:
        a = lerp(-1.75, 1.22, k); y = lerp(yb, yt, ease(k) * .35 + k * .65); c = at3(y, 0); gx = math.exp(-((y - y0 + .005) / .06) ** 2) * max(0, math.cos(a)); q = c + at3(y, 1) * math.sin(a) * (at(y, 3) + .014) + at3(y, 2) * math.cos(a) * (at(y, 4) + .016 + .046 * gx); Q.append(q); Nn.append(nrm(at3(y, 1) * math.sin(a) / at(y, 3) + at3(y, 2) * math.cos(a) / at(y, 4) + Up * .6 * ease(k, .8, 1)))
    w = np.asarray(p.get('wind', (.1, 0, 0)), float); q = Q[-1] + Up * .012 - Z * .05; Q += [q, q - Z * .045 - Up * .03]; Nn += [Up, nrm(Up - Z)]; m0 = len(Q); q = Q[-1]
    for i in range(12): v = i / 11; q = q + nrm(V(0, -1, 0) + w * .9 * v - Z * .30 * (1 - v) + X * .05) * .058; Q.append(q); Nn.append(-Z)
    Q, Nn = np.array(Q), np.array(Nn); tn = nrm(np.gradient(Q, axis=0)); W_ = np.cross(tn, Nn); wd = np.interp(np.linspace(0, 1, len(Q)), [0, .35, .72, .80, 1], [.080, .072, .046, .060, .095]); b.ribbon(Q, W_, wd, .0045, b.mat(s.wear, shade=.26), lambda v, xs: .006 * np.sin(xs * 7)); [b.tube(Q + nrm(W_) * (wd * k * .97)[:, None] + Nn * .004, .0052, bd, 6) for k in (-1, 1)]; b.ribbon(Q[-3:], W_[-3:], wd[-3:] * 1.02, .008, bd, lambda v, xs: .006 * np.sin(xs * 7))
def feet3(s, b, p, J, skin, gold):
    for sd, k in (('L', 1), ('R', -1)): fo, kn, B = J['fo' + sd], J['kn' + sd], J['B']; toe = nrm(np.asarray(p['toe' + sd], float)) if p.get('toe' + sd) is not None else nrm(B @ V(k * .16, 0, 1)); up_ = nrm(V(0, 1, 0) - toe * toe[1]); sx = np.cross(up_, toe); fr = np.stack([sx, up_, toe], 1); L_ = s.foot; b.ball(fo + toe * L_ * .42 - up_ * .020, fr, (L_ * .40, L_ * .30, L_ * .98), skin); [b.ball(fo + toe * L_ * (1.28 - .07 * abs(i - 1)) + sx * k * (.024 - .012 * i) - up_ * .030, fr, V(.0078, .008, .012) * (1.25 if i == 4 else 1), skin, 10, 7) for i in range(5)]; b.capsule([lerp(kn, fo, .55), fo], [s.rl[3], s.rl[-1]], skin, 14); b.ring(lerp(fo, kn, .10), V(1, 0, 0), V(0, 0, 1), s.rl[-1] * 1.22, s.rl[-1] * 1.22, .0072, gold, 22)
STEEL, WOOD = '#c8d4e0', '#8a5a2e'
def item3(b, h, d, kind, k=1., t=0., face=None):
    """What a hand holds, as a real thing: h the middle of the fist, d the way it points, face: which way its flat side looks."""
    d = nrm(np.asarray(d, float)); f = np.asarray(face if face is not None else V(0, 0, 1), float); f = f - d * (f @ d); f = nrm(f) if np.linalg.norm(f) > .1 else nrm(np.cross(d, V(1, .2, .1))); n = np.cross(d, f); at = lambda a, b_=0., c=0.: h + (d * a + n * b_ + f * c) * k; AX = np.stack([n, d, f], 1); g, st, wd = b.mat(GOLDC, shade=.36, gloss=1.), b.mat(STEEL, shade=.34, gloss=.8), b.mat(WOOD, shade=.32); gd = b.mat(GOLDD, line=0, shade=.2)
    bar = lambda a, c, r0, r1, m: b.capsule([at(a), at((a + c) / 2), at(c)], np.array([r0, (r0 + r1) / 2, r1]) * k, m, 14); blade = lambda P, m=st, th=.008: b.ribbon([at(a, c0) for a, c0, _ in P], [n] * len(P), np.array([w for *_, w in P]) * k, th * k, m)
    if kind == 'gada': bar(-.16, .46, .019, .024, g); b.loft([(at(.62 + .165 * y), n, f, .150 * k * math.sqrt(max(.0004, 1 - y * y)), .150 * k * math.sqrt(max(.0004, 1 - y * y))) for y in np.linspace(-1, 1, 19)], g, 40, lambda v, a: .045 * np.abs(np.sin(a * 4))); b.lathe(at(.76), [(.035 * k, 0), (.020 * k, .05 * k), (.002 * k, .14 * k)], g, 16, AX); b.ball(at(-.18), AX, .034 * k, g); b.ring(at(.62), n, f, .152 * k, .152 * k, .008 * k, gd, 40)
    elif kind == 'sword': blade([(a, .010 * math.sin(a * 4), w) for a, w in ((.05, .026), (.2, .028), (.4, .027), (.58, .024), (.68, .014), (.74, .001))]); b.tube([at(.07, 0, .009), at(.35, .010, .009), at(.62, .006, .008)], .003 * k, b.mat('#ffffff', line=0, shade=0.), 5); b.capsule([at(.04, -.075), at(.05), at(.04, .075)], .014 * k, g, 10); bar(-.09, .03, .015, .015, b.mat('#7a2a1e')); b.ball(at(-.105), AX, .024 * k, g)
    elif kind in ('spear', 'staff'):
        bar(-.75, .85 if kind == 'spear' else .75, .012, .013, wd)
        if kind == 'spear': blade([(.85, 0, .012), (.92, 0, .044), (1.0, 0, .030), (1.12, 0, .001)]); b.ball(at(.85), AX, .022 * k, g); [b.ribbon([at(.82), at(.76, q * .03), at(.68, q * .05 + .01 * math.sin(t * 5))], [f] * 3, .014 * k, .002, b.mat('#d8281e')) for q in (-1, 1)]
    elif kind == 'trishul': bar(-.80, .78, .012, .012, g); blade([(.76, 0, .014), (.95, 0, .024), (1.04, 0, .020), (1.14, 0, .001)]); [b.capsule(crv([at(.80), at(.81, q * .10), at(.93, q * .125), at(1.07, q * .105)], 6), np.interp(np.linspace(0, 1, 19), [0, .8, 1], [.014, .016, .003]) * k, st, 10) for q in (-1, 1)]; b.ball(at(.79), AX, .026 * k, g)
    elif kind == 'axe': bar(-.30, .45, .014, .016, wd); b.grid([[at(.33 + v * (.045 + .11 * u), .012 + .16 * u - .03 * abs(v) ** 2 * u, z * (.012 * (1 - u) + .001)) for v, z in ((-1, 0), (-.5, 1), (0, 1), (.5, 1), (1, 0), (.5, -1), (0, -1), (-.5, -1))] for u in np.linspace(0, 1, 6)], st)
    elif kind == 'vajra': bar(-.10, .10, .020, .020, g); m = b.mat('#fff0b0', gloss=1.); [b.capsule(crv([at(q * .09), at(q * .15, .055 * math.cos(a), .055 * math.sin(a)), at(q * .24, .045 * math.cos(a), .045 * math.sin(a)), at(q * .33)], 5), .010 * k, m, 8) for q in (-1, 1) for a in (0, TAU / 4, TAU / 2, TAU * .75)]
    elif kind == 'chakra': c = at(.16); b.ring(c, n, d, .118 * k, .118 * k, .020 * k, g, 40); a0 = t * 9; [b.tube([c, c + (n * math.cos(a) + d * math.sin(a)) * .11 * k], .006 * k, gd, 6) for a in a0 + np.arange(8) * TAU / 8]; [b.tube([c + (n * math.cos(a) + d * math.sin(a)) * .13 * k, c + (n * math.cos(a + .10) + d * math.sin(a + .10)) * .165 * k], np.array([.016, .001]) * k, g, 6) for a in a0 + np.arange(24) * TAU / 24]; b.ball(c, AX, .028 * k, g)
    elif kind == 'conch': k *= .8; m = b.mat('#fff6ea', shade=.2, gloss=.5); b.loft([(at(a), n, f, w * k, w * .85 * k) for a, w in ((-.05, .008), (0, .034), (.05, .058), (.10, .068), (.14, .062), (.155, .050), (.18, .046), (.195, .030), (.215, .026), (.24, .003))], m, 26); [b.ring(at(a), n, f, w * k, w * .86 * k, .003 * k, b.mat('#d8a890', line=0), 26) for a, w in ((.02, .046), (.08, .067), (.14, .063), (.18, .047))]
    elif kind == 'lotus':
        b.tube([at(-.14), at(0, .006), at(.06)], .008 * k, b.mat('#4a8a3a'), 8); c = at(.07)
        for j, (m_, tilt, L) in enumerate(((6, .25, .12), (8, .75, .13), (9, 1.25, .12))): pm = b.mat(mix('#fff0f0', '#ff8fb0', .25 + .3 * j), shade=.18); [b.ribbon(crv([c, c + (o * math.sin(tilt) * .5 + d * math.cos(tilt) * .5) * L * k, c + (o * math.sin(tilt) * .85 + d * (math.cos(tilt) + .12)) * L * k], 4), [np.cross(d, o)] * 9, np.interp(np.linspace(0, 1, 9), [0, .55, 1], [.012, .036, .002]) * k, .002, pm) for a in (np.arange(m_) + .5 * (j % 2)) * TAU / m_ for o in (n * math.cos(a) + f * math.sin(a),)]
        b.ball(c + d * .02 * k, AX, .022 * k, g)
    elif kind == 'flute': bar(-.34, .34, .013, .013, b.mat('#d8a04a', shade=.32)); [b.ball(at(-.02 + i * .05, 0, .012), np.eye(3), .0045 * k, b.mat('#4a2a10', line=0), 8, 6) for i in range(6)]; [b.ring(at(q), n, f, .013 * k, .013 * k, .005 * k, b.mat('#d8281e'), 16) for q in (-.30, -.27, .27, .30)]
    elif kind == 'noose': b.tube(crv([at(-.05), at(.05, .02), at(.12, .03), at(.22, .12), at(.36, .06), at(.36, -.08), at(.22, -.11), at(.12, -.02)], 6), .010 * k, b.mat('#c8a05a'), 9)
    elif kind == 'shield': c = h + f * .05; b.loft([(c + f * z * k, n, d, w * k, w * 1.04 * k) for w, z in ((.245, -.03), (.25, -.015), (.235, .01), (.15, .05), (.06, .068), (.055, .09), (.01, .105))], b.mat('#8a2a1e', shade=.34), 44); b.ring(c - f * .015 * k, n, d, .25 * k, .26 * k, .014 * k, g, 44); b.ball(c + f * .085 * k, AX, .055 * k, g); [b.ball(c + (n * math.cos(a) + d * math.sin(a)) * .15 * k + f * .052 * k, np.eye(3), .018 * k, g, 10, 7) for a in np.arange(6) * TAU / 6]
    elif kind == 'book': b.box(at(.06), V(.10, .08, .014) * k, b.mat('#e8d0a0'), AX); [b.box(at(.06, 0, q * .017), V(.105, .085, .004) * k, b.mat('#8a3a24'), AX) for q in (-1, 1)]
    elif kind == 'mala': [b.ball(h + (n * math.sin(a) * .045 + V(0, -.07 + math.cos(a) * .075, 0)) * k, np.eye(3), .0095 * k, b.mat('#7a3a1e'), 8, 6) for a in np.linspace(0, TAU, 20)]
    elif kind == 'kamandalu': c = h - V(0, .13, 0) * k; m = b.mat('#b8743a', shade=.34, gloss=.4); b.lathe(c - V(0, .06, 0) * k, [(r_ * k, y * k) for r_, y in ((.03, 0), (.066, .02), (.076, .055), (.060, .095), (.028, .115), (.030, .125), (.040, .132))], m, 26); b.tube(crv([c + V(-.04, .06, 0) * k, c + V(-.045, .10, 0) * k, h, c + V(.045, .10, 0) * k, c + V(.04, .06, 0) * k], 5), .006 * k, b.mat('#8a5226'), 8); b.capsule([c + n * .06 * k, c + n * .10 * k + V(0, .05, 0) * k], .011 * k, m, 8)
    elif kind == 'damaru': m = b.mat('#b8432e', shade=.34); b.lathe(at(-.09), [(.07 * k, 0), (.066 * k, .015 * k), (.014 * k, .09 * k), (.066 * k, .165 * k), (.07 * k, .18 * k)], m, 26, AX); [b.ball(at(q * .09), AX, V(.068, .004, .068) * k, b.mat('#fff0d8')) for q in (-1, 1)]
    elif kind == 'veena': m = b.mat('#a8622a', shade=.34); bar(-.45, .55, .018, .014, m); [b.ball(at(q, .06), AX, r_ * k, b.mat('#c8843a', shade=.34, gloss=.4), 24, 16) for q, r_ in ((-.42, .13), (.42, .10))]; [b.tube([at(-.4, .004 * i, .018), at(.5, .004 * i, .018)], .0012 * k, b.mat('#fff6e0', line=0), 4) for i in (-1, 0, 1)]
    elif kind == 'diya': c = h + V(0, .045, 0) * k; b.lathe(c - V(0, .03, 0) * k, [(.02 * k, 0), (.05 * k, .012 * k), (.066 * k, .035 * k), (.058 * k, .034 * k), (.01 * k, .022 * k)], b.mat('#c8743a', shade=.32), 24); fl = b.mat('#ffc04a', flat=True, line=0); b.loft([(c + V(.004 * math.sin(t * 9 + y * 30), y, 0) * k, V(1, 0, 0), V(0, 0, 1), w * k, w * k) for y, w in ((.0, .006), (.02, .018), (.04, .016), (.065, .007), (.085, .001))], fl, 14)
    elif kind in ('arrow',): a, e = at(-.2), at(.55); b.tube([a, e], .0062 * k, b.mat('#d8a04a'), 8); b.tube([e - d * .006, e + d * .015, e + d * .07], np.array([.007, .022, .001]) * k, st, 10); [b.ribbon([a + d * q for q in (.0, .04, .09)], [w] * 3, np.array([.026, .026, .008]) * k, .0015, b.mat('#e8432e', line=.6)) for w in (n, f)]
    elif kind == 'bow': bow3(b, h, h - n * .001 - f * .19 * k, k, False, b.mat('#a8622a', shade=.34), g, b.mat('#fff6e0', line=0, shade=.1), st, st)
    else: bar(-.2, .2, .012, .012, wd)
LONG = ('gada', 'sword', 'spear', 'staff', 'trishul', 'axe', 'flute', 'arrow', 'conch', 'vajra'); _ALONG = {}
def along(kind, k):
    """How thick a thing is at every place along itself: [(along, thickness)], measured on the thing."""
    if (kind, k) not in _ALONG:
        b = Body(); item3(b, V(0, 0, 0), V(0, 1, 0), kind, k); X = np.concatenate(b.V); T = np.concatenate(b.T); X, _ = touch.surface(X, T, .03); a = np.round(X[:, 1] / .04) * .04; r = np.hypot(X[:, 0], X[:, 2]); _ALONG[kind, k] = [(q, min(.16 * k, float(r[a == q].max()), .06 if kind == 'axe' else 9.)) for q in np.unique(a)]
    return _ALONG[kind, k]
def above(J, h, d, kind, k):
    """A long thing never sticks into the ground: it slides up through the fist until its end is over it."""
    if kind not in LONG or 'foL' not in J: return h
    A = [a for a, _ in along(kind, k)]; lo = min(A) if d[1] > 0 else max(A); y = float(h[1] + d[1] * lo); f = min(float(J['foL'][1]), float(J['foR'][1])) - .045
    return h + d * min(.45, (f - y) / max(.15, abs(d[1]))) * (1 if d[1] > 0 else -1) if -.6 < y - f < 0 else h
def item(pen, J, sd, kind, ang=0., k=1., t=0., dir=None, free=False):
    """angle 0 = straight up, + = leaning to +x in the world (screen right when the camera looks from the front); or dir=(x, y, z).
    A long thing turns round the fist by itself until it clears the arm, head, trunk and legs of whoever holds it (free=True: it stays exactly as asked)."""
    if 'H3' + sd not in J or (skip() and not J.get('aiming')): return
    H = J['H3' + sd]; d = nrm(np.asarray(dir, float) if dir is not None else V(math.sin(ang), math.cos(ang), 0)); h = H[-1] + nrm(H[-1] - H[-4]) * .030
    if kind in LONG and not free and 'solid' in J and not J.get('both'): d = touch.hold(J['solid'], h, d, along(kind, k), sd)
    if J.get('aiming'): J['aim'][sd] = d; return
    if skip() or 'cam' not in J: return
    b = Body(); item3(b, h if free else above(J, h, d, kind, k), d, kind, k, t, J['TT'][:, 2]); b.info = dict(name=NAMES3.get(kind, kind), solid=J.get('solid'), hands=[h]); put(pen.c, J['cam'], b, J['lw'], pen, t=t)
NAMES3 = dict(gada='mace', vajra='thunderbolt', chakra='discus', mala='beads', kamandalu='water pot', damaru='drum')
def bow(pen, J, sd, draw=None, ang=0., k=1., nocked=True, col='#a8622a', fire=False, t=0.):
    if skip() or 'cam' not in J: return
    b = Body(); w = lambda s_: J['H3' + s_][-1] + nrm(J['H3' + s_][-1] - J['H3' + s_][-4]) * .030; h = w(sd); f = V(math.cos(ang), -math.sin(ang), 0); o = w(draw) if draw else h - f * .19 * k; f = bow3(b, h, o, k, nocked and bool(draw), b.mat(col, shade=.34), b.mat(GOLDC, shade=.36, gloss=1.), b.mat('#fff6e0', line=0, shade=.1), b.mat('#e8432e', line=.6), b.mat('#dfe6f2', line=.7, shade=.3)); b.info = dict(name='bow', solid=J.get('solid'), hands=[h] + ([o] if draw else [])); put(pen.c, J['cam'], b, J['lw'], pen, t=t)
    if fire: q = J['cam'](h + f * .2); S = q[2] * k; glow(pen.c, q[:2], S * .5, '#ff9a2a', .9); flame(pen.c, q[:2], S * .16, t)
    return f
def build(s, p, t):
    J = s.solve(p); 'nth_' in p and drag(s, J, p['nth_']); J['head'] = J['neck'] + (J['head'] - J['neck']) * s.nk / .95; b = Body(); T, TT, B = J['T'], J['TT'], J['B']; X, Up, Z = TT.T; hx, hu, hz = T.T; bx, _, bz = B.T; hip, ch, nk = J['hip'], J['chest'], J['neck']; to = s.torso; cw, cd = s.chest; ww, wd = s.waist; pw, pd = s.hip
    skin = b.mat(s.skin, group=1, shade=.30); gold = b.mat(GOLDC, shade=.36, gloss=1.); gem = b.mat(s.gem, line=.7, gloss=1.); hair = b.mat(s.hair, shade=.40); cloth = b.mat(s.wear, group=3, shade=.26); silk = b.mat(s.sash, shade=.32) if s.sash else 0; hem = b.mat('#f2c04a', shade=.3)
    chm = b.mat(s.skin, group=1, tex=chestsheet(s), shade=.30); uvc = lambda V_: np.where((((V_ - ch) @ Z) > cd * .15)[:, None], np.stack([.5 + ((V_ - ch) @ X) * 700 / 420, .5 - ((V_ - ch) @ Up) * 700 / 420], 1), -9.)
    # trunk
    N = 40; m1, m2 = lerp(hip, ch, .30), lerp(hip, ch, .62); trunk = [(hip - hu * .045, hx, hz, pw * .74, pd * .74), (hip + hu * .03, hx, hz, lerp(pw, ww, .5), lerp(pd, wd, .5)), (m1, hx, hz, ww * 1.0, wd * 1.0), (lerp(hip, ch, .48), nrm(lerp(hx, X, .4)), nrm(lerp(hz, Z, .4)), ww * 1.05, wd * 1.03), (m2 + Up * .01, nrm(lerp(hx, X, .6)), nrm(lerp(hz, Z, .6)), lerp(ww, cw, .62), lerp(wd, cd, .60)), (ch - Up * .035, X, Z, cw * .99, cd * 1.03), (ch + Up * .02, X, Z, cw * 1.03, cd * 1.02), (ch + Up * .065, X, Z, cw * .98, cd * .86), (lerp(ch + Up * .065, nk, .62), X, Z, cw * .66, cd * .62), (nk - Up * .004, X, Z, s.neckr * 1.32, s.neckr * 1.16), (nk + Up * .03, X, Z, s.neckr * 1.02, s.neckr * 1.02), (J['head'] - Up * .04, X, Z, s.neckr * .98, s.neckr * .98)]; b.loft(trunk, chm, 44, uv=uvc)
    [b.ball(ch + X * k * cw * .44 + Z * cd * .50 - Up * .006, TT, (cw * .47, to * .115, cd * .46), chm, uv=uvc) for k in (-1, 1)]
    H = {}; F_ = {}
    for sd, k in (('L', 1), ('R', -1)):
        P, R = limb3(s, J, 'sh' + sd, 'el' + sd, 'ha' + sd, s.ra); H[sd] = P; b.capsule(P, R, skin, 18); b.ball(lerp(J['sh' + sd], ch, .10) + V(0, .002, 0), TT, V(1.10, 1.08, 1.06) * s.ra[0] * (1.10 if isinstance(s, Lady) else 1), b.mat(s.blouse, group=5, shade=.30) if isinstance(s, Lady) else skin)
        if s.armlet:
            for fr, e in ((.25, 1.12), (.90, 1.18)):
                i = int(fr * (len(P) - 1)); d = nrm(P[i + 1] - P[i - 1]); a = nrm(np.cross(d, V(.2, 1, .1))); c = np.cross(d, a); rr = float(np.interp(i / (len(P) - 1), np.linspace(0, 1, len(s.ra)), s.ra)) * e; b.ring(P[i], a, c, rr, rr, .0105 * (1 if fr < .5 else .85), gold, 26); o = X * k; o = nrm(o - d * (o @ d) + Z * .3); b.ball(P[i] + o * (rr + .007), np.eye(3), .0088, gem, 10, 7)
    head3(s, b, p, t, J['head'] + (rotY(p.get('head', (0, 0))[0]) @ V(0, 0, .42) * s.head if getattr(s, 'faces', 1) == 4 else 0), J, gold, gem, hair)
    if getattr(s, 'faces', 1) == 4:  # the creator looks to all four sides
        q = copy.copy(s); q.hairdo = 'short'; hy, pt = p.get('head', (0, 0))[0], (p.get('head', (0, 0)) + (0,))[1]
        for k in (1, -1, 2): head3(q, b, {**p, 'head': (hy + k * math.pi / 2, pt * .3, 0)}, t + k, J['head'] + rotY(hy + k * math.pi / 2) @ V(0, 0, .42) * s.head, J, gold, gem, hair, s.head * .90)
    if getattr(s, 'manyheads', 0): sideheads3(s, b, p, t, J, gold, gem, hair)
    if getattr(s, 'arms4', None): upperarms3(s, b, p, t, J, skin, gold, gem)
    if isinstance(s, NagaE): serpent3(s, b, p, t, J, gold, gem)
    if getattr(s, 'tail2', False): tail3(s, b, p, t, J)
    if getattr(s, 'snake_', False): neckserpent3(s, b, p, t, J)
    lady = isinstance(s, Lady)
    # belt, necklace, breastplate, silk
    b.ring(hip + hu * .035, hx, hz, lerp(pw, ww, .5) + .013, lerp(pd, wd, .5) + .013, .0165, gold); b.ball(hip + hu * .035 + hz * (lerp(pd, wd, .5) + .024), T, (.015, .015, .008), gem)
    q = lambda x, y, z: ch + X * x * cw + Up * y * to + Z * z * cd; plate = bool(s.armor); e = .10 if plate else 0
    if plate:
        A = np.linspace(-1.05, 1.05, 27); out = []
        for u in np.linspace(0, 1, 14):
            row = []
            for h in A: x = h / 1.05; top = .115 - .08 * (1 - x * x); bot = -.42 + .24 * x * x; y = lerp(bot, top, u); g = ease(y, -.45, -.10); row.append(ch + Up * y * to + X * math.sin(h) * (lerp(ww * 1.05, cw * 1.04, g) + .008) + Z * math.cos(h) * (lerp(wd * 1.05, cd * 1.06, g) + .020))
            out.append(row)
        out = np.array(out); inn = out - nrm(out - ch - Up * -.05) * .014; pm_ = b.mat(s.armor, shade=.34, gloss=.6); b.grid(np.concatenate([out, inn[:, ::-1]], 1), pm_)
        for yy in (3, 6, 9): b.tube(out[yy] + nrm(out[yy] - ch) * .001, .0030, b.mat('#c08a2c', line=0), 6)
        b.tube(np.vstack([out[-1]]), .006, gold, 8); s.sash or b.ball(out[7][13] + Z * .004, TT, (.016, .016, .007), gem)
    nec = crv([q(x, y, z) for x, y, z in ((-.40, .37, -.35), (-.42, .29, .30), (-.24, .14, .98 + e), (0, .075, 1.12 + e), (.24, .14, .98 + e), (.42, .29, .30), (.40, .37, -.35))], 6); b.tube(nec, .0080, gold, 10); [b.ball(nec[i] - Up * .013 + Z * .004, np.eye(3), .0066, gem, 10, 7) for i in range(9, 29, 3)]
    if s.sash and not lady:
        # it lies on the body: at every height we know how wide the body is there
        A = np.linspace(0, TAU, 73); sa, ca = np.sin(A), np.cos(A); g = (1 + sa) / 2; pf = .020 if plate else 0; hh = np.cumsum([0] + [np.linalg.norm(trunk[i + 1][0] - trunk[i][0]) for i in range(len(trunk) - 1)]); top_ = lerp(float(hh[7]), float(hh[8]), .72); bot_ = float(hh[1]) + .040; yy = top_ + (bot_ - top_) * g
        I_ = lambda k: np.stack([np.interp(yy, hh, [np.asarray(r_[k], float)[j] for r_ in trunk]) for j in range(3)], 1) if k < 3 else np.interp(yy, hh, [r_[k] for r_ in trunk]); C_, X_, Z_, rx, rz = (I_(k) for k in range(5)); bust = np.exp(-((yy - float(hh[5]) - .03) / .07) ** 2) * np.maximum(0, ca); e_ = .009 + pf * np.maximum(0, ca) + .012 * bust
        nn = nrm(X_ * (sa / rx)[:, None] + Z_ * (ca / rz)[:, None] + Up * (np.maximum(0, .22 - g) * 3 / cw)[:, None]); Q = C_ + X_ * (sa * rx)[:, None] + Z_ * (ca * rz)[:, None] + nn * e_[:, None]; tn = nrm(np.gradient(Q, axis=0)); W = np.cross(tn, nn); b.ribbon(Q, W, .035, .005, silk); [b.tube(Q + W * k * .032 + nn * .0045, .0036, b.mat(GOLDC, line=0, shade=.3), 6) for k in (-1, 1)]
        w = np.asarray(p.get('wind', (.12, 0, -.1)), float) + (0 if s.__dict__.get('drag_') is None else s.drag_ * 1.6); gr = p.get('gravity', 1.)
        for side in ((-1, 1) if s.scarf else (-1,)):
            a = ch + TT @ V(side * s.sw * .52, to * .17, -cd * .80); P = [a]; n = 13; bk = -Z
            for i in range(1, n):
                u = i / (n - 1); d = TT @ V(side * .25, -.3, -1) * (1 - u) ** 2 + V(0, -gr, 0) + w * 1.5 + V(math.sin(t * 3.4 - u * 5 + side), 0, 0) * .24 * u; q_ = P[-1] + uni(d) * s.sashlen / (n - 1)
                for c0, c1, wx, wz in ((ch, hip, cw * 1.10, cd * 1.25), (hip, hip - V(0, .75, 0), pw * 1.35, pd * 1.50)):   # silk slides over a body, it never goes through
                    ax = c1 - c0; v = cl((q_ - c0) @ ax / (ax @ ax)); 
                    if 0 < v < 1 or c0 is ch: l = q_ - (c0 + ax * v); lx, lz = l @ bx / wx, l @ bz / wz; m_ = math.hypot(lx, lz); m_ < 1 and (q_ := q_ + (l @ bz * bz + l @ bx * bx) * (1 / max(m_, .05) - 1) if m_ > .15 else q_ + bk * wz)
                P.append(q_)
            P = crv(P, 4); W_ = np.interp(np.linspace(0, 1, len(P)), [0, .2, 1], [.034, .058, .078]); top = b.ribbon(P, [X + Z * .25 * math.sin(i * .2 + t * 3) for i in range(len(P))], W_, .0045, silk, lambda u, xs: .010 * u * np.sin(xs * 5 + t * 2)); b.ribbon(P[-4:] + nrm(P[-1] - P[-2]) * .004, [X + Z * .25 * math.sin(i * .2 + t * 3) for i in range(len(P) - 4, len(P))], W_[-4:] + .003, .008, hem, lambda u, xs: .010 * np.sin(xs * 5 + t * 2))
    if lady: sari3(s, b, p, t, J, trunk, H, skin, gold, gem)
    # legs, dhoti, feet
    if s.legs and lady: feet3(s, b, p, J, skin, gold)
    elif s.legs:
        dn = nrm(lerp(V(0, 1, 0), hu, ease(1 - float(hu[1]), .3, .9)) + 1e-9)  # the seat of the cloth stays on the body, also when he hangs head down
        b.loft([(hip + hu * .045, hx, hz, lerp(pw, ww, .5) * 1.06 + .004, lerp(pd, wd, .5) * 1.06 + .004), (hip - hu * .012, hx, hz, pw * 1.09, pd * 1.10), (hip - hu * .020 - dn * .025, nrm(hx + bx), nrm(hz + bz), pw * 1.14, pd * 1.16), (hip - dn * .08, bx, bz, pw * 1.15, pd * 1.18), (hip - dn * .135, bx, bz, pw * 1.02, pd * 1.02), (hip - dn * .175, bx, bz, pw * .70, pd * .70)], cloth, 44); full = s.pants; panel = b.mat(mix(s.wear, '#fff6e0', .10), shade=.26, line=.8)
        for sd, k in (('L', 1), ('R', -1)):
            a, kn, fo = J['th' + sd], J['kn' + sd], J['fo' + sd]; P, R = limb3(s, J, 'th' + sd, 'kn' + sd, 'fo' + sd, s.rl); b.capsule(P, R * np.interp(np.linspace(0, 1, len(P)), [0, .25, s.pants * .8, min(1, s.pants * .95 + .001)], [.74, .84, .94, 1.]), skin, 16); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); L /= L[-1]; n = max(6, int(np.searchsorted(L, full * .97))) if not getattr(s, 'extra_', False) else max(6, round((len(P) - 1) * full * .97)); Pp = P[:n + 1]; u = np.linspace(0, 1, len(Pp)); fl = s.flare; Rp = np.interp(u, [0, .25, .55, 1], [s.rl[0] * 1.16, s.rl[0] * 1.22, s.rl[1] * 1.22, s.rl[2] * lerp(1.5, fl, .62) * (1.12 if full > .8 else 1.25)]); D = nrm(np.gradient(Pp, axis=0)); rows = []
            for i in range(len(Pp)): x_ = nrm(bx - D[i] * (bx @ D[i])); rows.append((Pp[i], x_, np.cross(x_, D[i]), Rp[i], Rp[i] * .94))
            bump = lambda v, h, k=k: (.010 + .040 * v) * np.sin(h * 11 + k); b.loft(rows, cloth, 77, bump); fold = b.mat(mix(s.wear, '#2a0f28', .20), line=0, shade=.1); [b.tube(np.array([r_[0] + (r_[1] * math.sin(a_) * r_[3] + r_[2] * math.cos(a_) * r_[4]) * (1 + bump(j / (len(rows) - 1), a_)) * 1.004 for j, r_ in enumerate(rows)][int(len(rows) * f0):]), np.linspace(.0012, .0032, len(rows) - int(len(rows) * f0)), fold, 6) for i_ in range(11) for a_, f0 in (((-math.pi / 2 - k + i_ * TAU) / 11, .12 + .30 * ((i_ * 7) % 5) / 5),)]; c, x_, z_, rx, rz = rows[-1]; h = np.linspace(0, TAU, 78); bb = (1 + bump(1., h))[:, None] * 1.015; b.tube(c + (np.outer(np.sin(h) * rx, x_) + np.outer(np.cos(h) * rz, z_)) * bb, .0085, hem, 8)
            fw = nrm(fo - kn); toe = np.asarray(p['toe' + sd], float) if p.get('toe' + sd) is not None else B @ V(k * .16, 0, 1); toe = nrm(toe - fw * 0); up_ = nrm(V(0, 1, 0) - toe * toe[1]); sx = np.cross(up_, toe); fr = np.stack([sx, up_, toe], 1); L_ = s.foot; b.ball(fo + toe * L_ * .42 - up_ * .020, fr, (L_ * .40, L_ * .30, L_ * .98), skin); [b.ball(fo + toe * L_ * (1.28 - .07 * abs(i - 1)) + sx * k * (.026 - .0135 * i) - up_ * .030, fr, V(.0085, .009, .013) * (1.25 if i == 4 else 1), skin, 10, 7) for i in range(5)]; b.ring(lerp(fo, kn, .10), nrm(np.cross(fw, V(0, 0, 1))), nrm(np.cross(fw, np.cross(fw, V(0, 0, 1)))), s.rl[-1] * 1.22, s.rl[-1] * 1.22, .0078, gold, 24)
        if full > .8: lg = nrm(nrm(J['knL'] - J['thL']) + nrm(J['knR'] - J['thR']) - T[:, 1] * .15 + V(0, -.35 * max(0, B[1, 1]), 0)); fz = nrm(bz - lg * (bz @ lg)); kz = max((J['knL'] - hip) @ fz, (J['knR'] - hip) @ fz, 0); P = crv([hip + hz * (pd * 1.02 + .004) + hu * .02, hip + fz * (pd * 1.40 + .012) + lg * .10, hip + fz * max(pd * 1.55, kz * .62 + s.rl[0] * 1.22 + .030) + lg * .25, hip + fz * (kz + s.rl[1] * 1.28 + .030) + lg * .42], 7); b.ribbon(P, [bx] * len(P), np.linspace(.030, .064, len(P)), .004, panel, lambda u, xs: .009 * np.cos(xs * 9.4)); [b.tube(P + bx * np.linspace(.030, .064, len(P))[:, None] * x_ + bz * .0052, .0016, fold, 6) for x_ in (-.335, .335)]; b.ribbon(P[-3:] - V(0, .004, 0), [bx] * 3, .066, .007, hem, lambda u, xs: .009 * np.cos(xs * 9.4))
    # what hands do
    for sd in 'LR': J['H3' + sd] = H[sd]
    J['solid'] = thick(s, J)
    if 'cam_' in p: J['cam'] = p['cam_']; J['S'] = J['cam'](J['chest'])[2]; [J.__setitem__('P' + sd, J['cam'].many(H[sd])[:, :2]) for sd in 'LR']; aims(s, J, p)
    pr = p.get('prop3'); ax = {}
    if pr and pr['kind'] == 'bow': w = lambda sd: H[sd][-1] + nrm(H[sd][-1] - H[sd][-4]) * .030; h_, o_ = w(pr['far']), w(pr['near']); f_ = bow3(b, h_, o_, pr['k'], pr['nocked'], b.mat('#a8622a', shade=.34), gold, b.mat('#fff6e0', line=0, shade=.1), b.mat('#e8432e', line=.6), b.mat('#dfe6f2', line=.7, shade=.3)); u_ = nrm(V(0, 1, 0) - f_ * f_[1]); ax = {pr['far']: u_, pr['near']: u_}
    hs = p.get('held') or []; hs = [hs] if isinstance(hs, dict) else hs
    for h_ in hs if not pr else ():
        for sd, w_ in h_['hands'].items():
            if isinstance(w_, tuple) and w_ and w_[0] == 'dir': ax[sd] = nrm(V(w_[2], w_[1], 0) + 1e-6)
            else: ax[sd] = V(0, 1, 0)
            if sd in J.get('aim', {}): ax[sd] = J['aim'][sd]
    for sd in 'LR': hand3(b, J, sd, H[sd], skin, 'fist' if sd in ax else p.get('grip' + sd, 'relax') or 'relax', ax.get(sd))
    if getattr(s, 'quiver', None) and p.get('quiver', 1):
        q = lambda x, y, z: ch + TT @ V(x * cw, y * to, -cd - z); a, c = q(.35, -.45, .055), q(-1.0, .56, .050); d = nrm(c - a); m = b.mat('#8a4a24', shade=.36); b.capsule([a, lerp(a, c, .5), c], [.037, .045, .050], m, 18); [b.tube([lerp(a, c, k_) - d * .008, lerp(a, c, k_) + d * .008], lerp(.037, .050, k_) + .004, gold, 18) for k_ in (.10, .5, .93)]; x_ = nrm(np.cross(d, Z)); z_ = np.cross(d, x_); st = b.mat('#a8702e', line=.5); fe = [b.mat('#e8432e', line=.6), b.mat('#fff0d0', line=.6)]
        for i in range(5): c_ = c + d * .03 + (x_ * math.cos(i * 1.257) + z_ * math.sin(i * 1.257)) * .026; e_ = c_ + d * (.12 + .02 * (i % 2)); b.tube([c_, e_], .0042, st, 7); b.ribbon([e_ - d * .058, e_ - d * .02, e_ + d * .004], [x_ + z_ * .3] * 3, [.012, .016, .003], .003, fe[i % 2])
    for sd in 'LR': J['H3' + sd] = H[sd]
    return b, J
LAMP = None
def thick(s, J):
    """This figure as thick shapes, for touch.py."""
    f = lambda sd: ((('upper arm', 'forearm'), *limb3(s, J, 'sh' + sd, 'el' + sd, 'ha' + sd, s.ra)), (('thigh', 'shin'), *(limb3(s, J, 'th' + sd, 'kn' + sd, 'fo' + sd, s.rl) if s.legs and 'th' + sd in J else (None, None))))
    import studio; q = touch.Solid(s.size_(), J, studio._name(s), f); q.free = bool((s.__dict__.get('_p') or {}).get('through')); return q
def aims(s, J, p):
    """Which way each held thing really points once it has been turned clear of the body: the fingers close round that."""
    hs = p.get('held') or []; hs = [hs] if isinstance(hs, dict) else hs; J['aim'] = {}
    if p.get('prop3') or not hs or not p.get('solid', True): return
    import studio; old = {k: scene.NOW[k] for k in ('blind', 'met', 'meet', 'feel')}; rec = studio.REC['on']; studio.REC['on'] = False; scene.NOW.update(blind=True, met=None, meet=None); J['aiming'] = True; J.setdefault('S', 1.); [J.setdefault('P' + sd, np.zeros((len(J['H3' + sd]), 2))) for sd in 'LR']
    try: [h_['draw']({**J, 'both': len(h_['hands']) > 1}) for h_ in hs]
    except Exception: J['aim'].clear()
    scene.NOW.update(old); studio.REC['on'] = rec; J.pop('aiming')
LAG = .11  # seconds
def loosen(s, p, t):
    """Nobody is a doll whose arms move while the rest stands still. The chest breathes, the trunk turns and leans along with what the hands do, arms that nothing was said about hang bent and sway.
    Hands and feet stay exactly where the film puts them. 'still': True in a pose switches it off (asleep, dead, a statue, frozen in fear)."""
    if p.get('still') or p.get('prop3') or p.get('face') == 'asleep' or p.get('anybody'): return p
    p = dict(p); i = (sum(map(ord, str(p.get('is') or getattr(s, 'info', {}).get('name', '') or s.wear))) % 97) * .37; b = math.sin(t * 1.9 + i); w = math.sin(t * .83 + i * 1.7); R = rotY(p.get('yaw', 0.)); nm = p.get('namaste'); nm = nm[0] if isinstance(nm, (tuple, list)) else nm or 0.; k = 1 - cl(float(nm)); hip = np.asarray(p['hip'], float); q = {}
    if s.legs and p.get('tilt') is None:
        for sd, g in (('L', 1), ('R', -1)):
            h = p.get('hand' + sd)
            if h is None: h = p['hand' + sd] = ('rel', g * (.20 + .02 * w * g), -.90 + .012 * b, .20 + .035 * w * g)
            q[sd] = V(0, 0, 0) if isinstance(h[0], str) else R.T @ (np.asarray(h, float) - hip)
        f = lambda sd: float(np.clip(q[sd][2] - .18, -.25, .40)); up = lambda sd: float(np.clip((q[sd][1] - .42) / .7, 0, 1)); l = p.get('lean', (0, 0)); p['lean'] = (l[0] - .075 * (up('L') - up('R')) * k + .010 * w, l[1] + .12 * (f('L') + f('R')) / 2 * k - .030 * (up('L') + up('R')) / 2 * k + .008 * b); p['twist'] = p.get('twist', 0.) + float(np.clip(.38 * (f('R') - f('L')), -.17, .17)) * k
    p['squash'] = p.get('squash', 1.) * (1 + .0055 * b)
    for sd in 'LR': p['shrug' + sd] = np.asarray(p.get('shrug' + sd, (0, -.028, 0)), float) + V(0, .0045 * b, 0)
    return p
def drag(s, J, i):
    """What hangs on a body comes after it: how the hands, the hair and the silk trail, from where they were a moment ago."""
    then = scene.NOW.get('then'); s.__dict__['drag_'] = None
    if not then or i >= len(then): return
    A = then[i]
    if A['s'] is not s or np.linalg.norm(A['hip'] - J['hip']) > .9: return
    v = (J['chest'] - A['chest']) / LAG; n = np.linalg.norm(v); s.__dict__['drag_'] = -v * min(1., 1.6 / (n + 1e-6)) * .16
    for sd in 'LR': u = ((J['ha' + sd] - J['chest']) - (A['ha' + sd] - A['chest'])) / LAG; n = float(np.linalg.norm(u)); J['wrist' + sd] = -u * min(1., 2.2 / (n + 1e-6)) * .30
def draw(s, pen, cam, p, t=0.):
    """The same call as the drawn draw()."""
    import studio; p = loosen(s, dict(p), studio.TALK['t']); v = cam.p - np.asarray(p['hip'], float); p.setdefault('camyaw', math.atan2(v[0], v[2])); s.__dict__['_p'] = p; me = scene.crowd(cam, pen.c)
    if me is not None: p['crowd'] = p.get('solid', True) and touch.Crowd(me) or None
    if skip() or scene.NOW.get('track') is not None:  # only where everybody is
        J = s.solve(p); J['head'] = J['neck'] + (J['head'] - J['neck']) * s.nk / .95; J['S'] = cam(J['chest'])[2]; J['lw'] = 2.; J['camyaw'] = p['camyaw']
        for sd in 'LR': J['H3' + sd] = limb3(s, J, 'sh' + sd, 'el' + sd, 'ha' + sd, s.ra)[0]; J['P' + sd] = cam.many(J['H3' + sd])[:, :2]
        J['solid'] = thick(s, J); scene.meet(cam, pen.c, J['solid'])
        if scene.NOW.get('track') is not None: return J
        if scene.NOW.get('note') is not None: scene.NOW['note'].append(dict(s=s, hip=J['hip'], chest=J['chest'], haL=J['haL'], haR=J['haR']))
        import studio; studio.REC['on'] and aims(s, J, p)  # being measured: does a weapon flip sides?
        return J
    scene.NOW['nth'] = scene.NOW.get('nth', -1) + 1; p['nth_'] = scene.NOW['nth']
    p['cam_'] = cam; b, J = build(s, p, t); s.__dict__['drag_'] = None; c = pen.c
    J['cam'] = cam; J['S'] = cam(J['chest'])[2]; S = J['S']; J['lw'] = cl(s.lw * S, 2.2, 13); J['camyaw'] = p['camyaw']
    for sd in 'LR': J['P' + sd] = cam.many(J['H3' + sd])[:, :2]
    halo = getattr(s, 'halo', None)
    if halo and p.get('halo', 1): h = cam(J['head']); r = s.head * h[2]; a = p.get('halo', 1); glow(c, h, r * 3.4, halo, .55 * a); c.drawCircle(float(h[0]), float(h[1]), float(r * 1.75), paint(halo, .30 * a)); c.drawCircle(float(h[0]), float(h[1]), float(r * 1.75), paint(lite(halo, .5), .85 * a, stroke=max(2, r * .05)))
    b.info = dict(person=J['solid'])
    put(c, cam, b, J['lw'], pen, throw=p.get('shadow', 1), soft=S * .026); scene.NOW['hands'] += [cam(J['H3' + sd][-1]) for sd in 'LR']
    hs = p.get('held') or []; hs = [hs] if isinstance(hs, dict) else hs
    if not p.get('prop3'): J['hold'] = {k for h_ in hs for k in h_['hands']}; met, scene.NOW['met'] = scene.NOW['met'], None; scene.NOW['holds'] = (J['solid'], [J['H3' + sd][-1] + nrm(J['H3' + sd][-1] - J['H3' + sd][-4]) * .03 for sd in J['hold']]); [h_['draw']({**J, 'both': len(h_['hands']) > 1}) for h_ in hs]; scene.NOW.update(met=met, holds=None)
    return J
CAN = lambda s: isinstance(s, Epic)
def on():
    """From now on everybody this engine knows is drawn as a solid. It goes through studio's own draw(), so the checks see the solids too."""
    import studio; old = studio._draw
    if getattr(old, 'solid', False): return
    def d(s, pen, cam, p, t=0.): p = studio.lips(s, p); return draw(s, pen, cam, p, t) if CAN(s) else old(s, pen, cam, p, t)
    for k in (Epic, *Epic.__subclasses__()):  # painting a limb again on top of somebody: real depth has already put it there
        for m_ in ('arm', 'leg', 'fingers'): m_ in k.__dict__ and setattr(k, m_, lambda *a, **q: None)
    d.solid = True; studio._draw = d; import nature3, places3, beasts3, props3; nature3.register(vars(nature3)); places3.register(vars(places3)); nature3.register(vars(beasts3)); nature3.register(vars(props3)); SOLIDS.update(item=item, bow=bow)
