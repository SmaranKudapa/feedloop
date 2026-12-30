"""This is the tale of a boy who was poisoned, tied up and thrown in a river: young Bhim (Mahabharata, Adi Parva, Sambhava Parva 128-129)."""
import sys, os, json, copy; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from creatures import *; from props import item; import text as T_
from scene import Body, put, crv
KID = DURY; UP = ('dir', 0, -1, .28); RIM = ('dir', 0, -1, .55)
def onhand(J, sd, who, r): return J['P' + sd][-1] + V(0, -who.hand * J['S'] * .55 - r * .75)
def steps(a, b, k, lift=.09):
    """From one stance to another in two real steps: one foot, then the other."""
    u, v = ease(k, 0, .52), ease(k, .46, 1); q = {}
    for f, e in (('footL', u), ('footR', v)): q[f] = lerp(np.asarray(a[f], float), np.asarray(b[f], float), e) + V(0, lift * math.sin(math.pi * e), 0)
    return q
def pivot(a, w=.17, ss=1.25):
    """Feet for someone spinning on the spot: each foot stands still, then hops round to catch up."""
    q = {}
    for f, o, k in (('footL', 0., 1), ('footR', .5, -1)): v = a / ss + o; n = math.floor(v); u = ease((v - n) / .45); an = ss * (n + u - o); q[f] = rotY(an) @ V(k * w, 0, .02) + V(0, .05 + .06 * math.sin(math.pi * u), 0)
    return q
def gada(pen, J, sd, ang, k=1.): item(pen, J, sd, 'gada', ang, k)
def shake(t, a, f=14): return V(noise1(t * f, 1), noise1(t * f, 2), 0) * a
def tint(who, col, k): b = copy.copy(who); b.skin = mix(who.skin, col, k); return b
def stand(x=0., z=0., yaw=0., h=.75, w=.10, bob=0., **k): r = rotY(yaw); return {**dict(hip=V(x, h - bob, z), yaw=yaw, footL=V(x, .05, z) + r @ V(w, 0, .02), footR=V(x, .05, z) + r @ V(-w, 0, .02), head=(yaw, 0, 0)), **k}
def kstand(x=0., z=0., yaw=0., **k): return stand(x, z, yaw, **{**dict(h=.77, w=.082), **k})
def nag(x, z, t, yaw=0., n=0, s=1, h=.78, y=0., **k):
    b = .03 * math.sin(t * 2 + n); w = .05 * math.sin(t * 1.6 + n); return {**dict(hip=V(x + b, y + h, z), yaw=yaw, head=(yaw, 0, 0), tail=[V(x + b * .5, y + h * .55, z), V(x - .07 * s, y + .14, z + .05), V(x + .20 * s, y + .10, z + .22), V(x + .50 * s + w, y + .12, z + .06), V(x + .44 * s + w, y + .26, z - .18)]), **k}
def rope(pen, cam, J, who):
    """Green creepers round his arms and chest: real rings that go behind his back."""
    b = Body(); m, dk, lf = b.mat('#6fae3e', shade=.32), b.mat('#4a7f30', shade=.2), b.mat('#8fce4a', shade=.25); T = J['TT']; at = lambda q, y, w, o=0.: J['chest'] + T @ V(math.sin(q) * ((who.sw + .062) * w + o), y + .03 * math.sin(q * 2.2 + y * 20), math.cos(q) * ((.215 if math.cos(q) > 0 else .165) + o))
    for y, w in ((.11, 1.02), (-.06, 1.08), (-.22, 1.10)):
        Q = np.linspace(0, TAU, 41); b.tube([at(q, y, w) for q in Q], .021, m, 9); b.tube([at(q, y + .020 * math.sin(q * 9), w, .010) for q in Q], .010, dk, 6)
        for q in (-1.1, .9, 2.6): p = at(q, y, w, .02); d = uni(T @ V(math.sin(q), .5, math.cos(q))); b.ribbon(crv([p, p + d * .045 + T[:, 1] * .02, p + d * .09], 4), [np.cross(d, T[:, 1])] * 9, np.array([.003, .013, .021, .025, .025, .021, .015, .008, .001]), .003, lf)
    put(pen.c, cam, b, J['lw'], pen)
TIED = dict(handL=('rel', .04, -.90, .30), handR=('rel', -.04, -.90, .30), elbowL=(.6, 0, -.3), elbowR=(-.6, 0, -.3), gripL='relax', gripR='relax', frontL=1, frontR=1)
# ------------------------------------------------------------------ 1. thrown in
def sink(c, t, d):
    k = ease(t, .5, d); y = keys(t, (0, 1.15), (.40, .22), (.8, .08), (d, -.30), e=lambda x: 1 - (1 - x) ** 2); a = keys(t, (0, 2.6), (.5, 1.45), (d, .55)); cam = Cam(V(.12 * math.sin(t), -.1 + .4 * k, 2.05 + 1.1 * ein(t, 1.6, d, 2)) + shake(t, .07 * (1 - cl(t / .6))), (0, .16 - .38 * ein(t, 1.6, d, 2), 0), 1.3, .10 - .16 * k); deep(c, t, k * .8); fishes(c, cam, t, 8); weed_sides(c, cam, t); pen = Soft(c, shade='#0e1a5a', k=.30); q = np.random.default_rng(5)
    B = [(q.uniform(-1, 1, 3), q.uniform(.015, .07), q.uniform(.6, 1.3), q.uniform()) for _ in range(60)]
    def foam(front):
        for b, r, s, o in B:
            tt = t - .10 - .25 * o
            if tt > 0 and (b[2] > 0) == front: p = cam(V(b[0] * (.35 + .3 * tt), .5 + b[1] * .7 - .6 * math.exp(-3 * tt) + tt * 1.15 * s + y * .3, b[2] * .4)); bubble(c, p, r * float(p[2]), cl(2.2 - tt * .8))
    ey = ease(t, d - 2.0, d - 1.1); ey > 0 and [eyeslit(c, (540 + k * 265, 1350 + 14 * math.sin(t * 1.3)), 92, ey, -.4 * math.sin(t), '#ffd86a', .85) for k in (-1, 1)]
    foam(False); R_ = rotZ(a) @ rotX(.15); hip = V(.10 * math.sin(t * .9), y, 0) - R_ @ V(0, .34, 0); w = .12 * math.sin(t * 2.2); f = blend({**MOOD['worry'], 'lid': 1.25, 'mo': .25}, 'asleep', ease(t, 1.9, 2.7))
    J = BHIM.draw(pen, cam, dict(hip=hip, tilt=R_, yaw=.15, head=(.15 + .25 * math.sin(t * 1.2) * (t < 2), 0, -a + .14 * math.sin(t * 1.3)), face=f, footL=('rel', .14 + w, -.90, .15), footR=('rel', -.14, -.86, -.1 - w), hairwind=(.12 * math.sin(t * 2), .05), hairlift=.8, **TIED), t); rope(pen, cam, J, BHIM); foam(True)
    h = cam(J['head'] + V(.05, .05, .2)); [bubble(c, (h[0] + 26 * math.sin(i * 3 + t * 4), h[1] - ((t * .9 + i * .23) % 1.4) * 520), 11 + 9 * (i % 3)) for i in range(6) if t > .6]; t < .5 and splash(c, (560, 170), 360, .30 + t * 1.4, 3); T_.title(c, ['The Boy They Threw', 'in the River'], ease(t, .15, .5) * (1 - ease(t, d - .7, d - .25)), 270)
def weed_sides(c, cam, t): [weed(c, cam, (k * (.62 + .13 * i), -2.1, .35 - .1 * i), 1.75 - .25 * i, ('#0f4a5a', '#13606a')[i % 2], t + i + k, 3, .055, i) for k in (-1, 1) for i in range(4)]
# ------------------------------------------------------------------ 2a. the strongest boy in the kingdom, out for a walk
def stroll(c, t, d):
    v = 1.0; L = .50; s_ = .25 + v * t; x0 = -v * d / 2 - .1; yaw = 1.18; f = rotY(yaw) @ V(0, 0, 1); W0 = walk(x0, .15 - f[2] * (.25 + v * d / 2), yaw, s_, L=L, lift=.11, w=.075); x, _, z = W0['hip']; bb = W0['hip'][1] - .72; cam = Cam(V(x + .42 - .3 * t / d, .98, 3.05) + shake(t, .010, 9), (x + .10, 1.20, 0), 1.25, .02); bank(c, cam, t + 2); pen = Soft(c, (.6, -.8)); n = math.floor(s_ / L); u = (s_ / L - n) * L / v; pl = V(x0, 0, .15 - f[2] * (.25 + v * d / 2)) + f * (n + .5) * L
    shadow(c, cam, x + .1, z, .55); E = V(x + .13, 1.33 + bb * .8, z - .06); elephant(c, cam, E, .92, 1, 0, t, 'real', dangle=True, trunk=.55 + .45 * math.sin(t * 2.6), head=.02 * math.sin(t * 3)); hr, hl = V(x - .235, 1.625 + bb * .8, z + .10), V(x + .255, 1.625 + bb * .8, z - .02)
    BHIM.draw(pen, cam, {**W0, 'yaw': .42, 'toeL': .75, 'toeR': .75, 'twist': 0, 'lean': (0, .03), 'head': (.62, .05, .03 * math.sin(s_ / L * math.pi)), 'look': (.1, .1), 'face': blend('happy', 'laugh', .5 + .5 * math.sin(t * 2.2)) if t > .5 else 'happy', 'handR': hr, 'handL': hl, 'elbowR': (-1, -.2, .2), 'elbowL': (1, -.2, .2), 'held': held(lambda J: None, R=('dir', 0, -1, .55), L=('dir', 0, -1, .55)), 'wind': (-.5, .05, 0), }, t); dust(c, cam(pl), .16 * float(cam(pl)[2]), u / .38)
    T_.name(c, 'Bhim', ease(t, .3, .6) * (1 - ease(t, d - .45, d - .15)))
# ------------------------------------------------------------------ 2. Bhim, his cousin, and the tree
def treeshake(c, t, d):
    t += 1.45; d += 1.45
    s0, s1 = 2.75, 3.65; fl = 3.35; sh = keys(t, (0, 0), (s0 - .1, 0), (s0 + .05, 1), (s1, 1), (s1 + .15, 0)); up = ease(t, .9, 1.45); dn = ease(t, 2.55, 2.95); wob = .05 * sh * math.sin(t * 36)
    cam = Cam(lerp(lerp(V(.60, 1.24, 1.55), V(-.30, 2.62, 2.0), up), V(.0, 1.55, 3.95), dn) + shake(t, .035 * sh, 18), lerp(lerp(V(.58, 1.20, 0), V(-.30, 2.68, 0), up), V(.0, 1.42, 0), dn), 1.3, -.05 * up * (1 - dn)); bank(c, cam, t); pen = Soft(c, (.6, -.8)); S = float(cam((0, 1, 0))[2]); lw = .0125 * S; q = np.random.default_rng(3)
    b = Body(); bark, l1, l2 = b.mat('#9a5230', shade=.32), b.mat('#2a9a68', toon='leaf', hi='#52c47e', dk='#1c7552'), b.mat('#238a5c', toon='leaf', hi='#46b472', dk='#186648'); sw = lambda y: wob * .5 * y
    b.tube(crv([(.02, -.10, -.1), (.02 + sw(.3), .35, -.1), (.02 + sw(.8), .9, -.1), (-.02 + sw(1.75), 1.75, -.12), (.05 + sw(3.2), 3.3, -.15)], 6), np.interp(np.linspace(0, 1, 25), [0, .10, .22, .6, 1], [.27, .17, .135, .115, .09]), bark, 16); b.tube(crv([(0 + sw(1.4), 1.36, -.1), (-.35 + sw(2), 1.55, 0), (-.95 + sw(2.6), 1.60, 0)], 7), np.linspace(.095, .045, 15), bark, 11)
    [b.tube(crv([(.02, .30, -.1), (.02 + math.sin(o) * .24, .10, -.1 + math.cos(o) * .24), (.02 + math.sin(o) * .48, -.06, -.1 + math.cos(o) * .48)], 4), np.linspace(.11, .03, 9), bark, 8) for o in np.arange(5) / 5 * TAU]
    for i, (x, y, z, r) in enumerate(((-1.25, 3.80, -.75, .74), (1.20, 3.62, -.25, .78), (.75, 3.85, .45, .62), (-.10, 3.65, -1.0, .75), (-.55, 4.30, -.45, .85), (.7, 4.2, -.25, .85))): e = V(x + wob * 2.4, y, z); b.puff(e, r, (l2, l1)[i > 3 or i == 0], i + 3, 40, 22, flat=.85, dark=1); b.tube(crv([(.03 + sw(2.4), 2.5, -.13), lerp(V(.04, 2.9, -.14), e, .5), e], 4), np.linspace(.07, .035, 9), bark, 8); b.puff(lerp(V(.04, 2.9, -.14), e, .52) + V(0, .10, 0), .27, l1, i + 20, 26, 15, flat=.75)
    [b.puff(V(x + wob * 2.2, y, z), r, l, 31 + i, 34, 20, flat=.8) for i, (x, y, z, r, l) in enumerate(((.10, 3.42, .02, .44, l1), (.52, 3.42, -.02, .40, l2), (-.22, 3.62, -.12, .36, l2)))]
    put(c, cam, b, lw * .5, pen, t=t)
    for i in range(11):
        x, y = q.uniform(-1.1, 1.2), q.uniform(2.85, 3.15); g = max(0, t - (s0 + .15 + i * .08)); yy = y - 4.5 * g * g
        if yy < .06: g1 = g - math.sqrt((y - .06) / 4.5); yy = .06 + max(0, .9 * g1 - 4.5 * g1 * g1); x += .35 * min(g1, .3) * (1 if i % 2 else -1)
        p = cam((x + (wob * 2 if g == 0 else 0), yy, (-.45 if x < .3 else .05) + .18 * (i % 3) + .35 * min(g, .6))); fruit(pen, p, .058 * float(p[2]))
    if t < fl:
        g = t < s0 - .05; bite = .5 + .5 * math.sin(t * 9); hR = V(-.62, 2.68 + .05 * bite, .30); f = {**MOOD['smug'], 'mo': .30 * bite} if g else MOOD['shock']; KID.draw(pen, cam, dict(hip=V(-.42 + wob * 2, 2.36 + abs(wob), .02), yaw=.1, lean=(.06, 0), head=(.10 + .5 * ease(t, 2.35, 2.6), 0, .05 + wob * 3), face=f, handR=hR if g else V(-.86, 3.02 + wob, .1), handL=V(-.05, 2.72, .06) if g else V(-.02, 3.0 - wob, .1), gripR='open', gripL='open', footL=V(-.33 + wob * 2, 1.65, .06), footR=V(-.51 + wob * 2, 1.67, .06), held=held(lambda J: fruit(pen, onhand(J, 'R', KID, .050 * S), .050 * S), R=UP, L=('dir', 1, .1)) if g else None, wind=(-.1, 0, -.1)), t)
    else:
        u = t - fl; y0 = 2.36; yg = .17; y = max(yg, y0 - 4.9 * u * u); tl = math.sqrt((y0 - yg) / 4.9); land = u - tl; a = min(1, u / tl) * 1.50; X = -.30; Z = .55; hop = .10 * max(0, math.sin(land * 11)) * math.exp(-5 * max(0, land)) if land > 0 else 0; up_ = ease(land, .45, .8); shadow(c, cam, X - .3, Z, .5)
        KID.draw(pen, cam, dict(hip=V(X, y + hop, Z), tilt=rotZ(a), yaw=.25, lean=(-.30 * up_, 0), head=(.35 * up_, 0, -a + .25 + .5 * up_), face='shock' if land < .35 else blend('sick', {**MOOD['angry'], 'px': .4}, ease(land, .6, .85)), handL=('rel', .75, .35, .35) if land < .1 else ('rel', .5, .1, .5), handR=('rel', -.8, .1, .3) if land < .1 else ('rel', -.42, -.62, .5), gripL='open', gripR='open', footL=('rel', .25, -.80 + .1 * math.sin(t * 9) * (land < .5), .45 * (1 - up_)), footR=('rel', -.10, -.95, .1), wind=(.2, .6 if land < 0 else 0, 0), hairlift=.5 * (land < 0), crowntilt=.0 if land < 0 else .10), t); land > 0 and dust(c, cam((X - .3, .04, Z)), .34 * S, land / .5)
        if land > .22: g = land - .22; q = cam((X - .62, max(.42, 1.6 - 4.9 * g * g) if g < .5 else .42, Z + .1)); q = V(q[0] + max(0, g - .49) * 260, q[1] + max(0, g - .49) ** 2 * 1500 - max(0, g - .49) * 420); g < 1.0 and fruit(pen, q, .050 * S)
    bx = .40; e = .04 * sh * math.sin(t * 36); shadow(c, cam, bx, .3); go = 1.
    if False: BHIM.draw(pen, cam, stand(bx, .3, .0, head=(.05, -.05, .06 * math.sin(t * 5)), face='happy' if t > .55 else {**MOOD['laugh'], 'mo': .6}, handR=V(.17, 1.44, .32), wristR=.30 * math.sin(t * 13), gripR='open', handL=V(.84, .80, .12), gripL='fist', bob=.012 * math.sin(t * 7)), t)
    else: BHIM.draw(pen, cam, stand(bx, -.02, -1.30 * go, bob=.03 * sh * abs(math.sin(t * 18)), w=.15, lean=(0, .10 * go), head=(-.65 + .7 * ease(t, d - .75, d - .5), 0, .05), face=blend('happy', {**MOOD['roar'], 'mo': .7}, go) if t < s1 else 'laugh', handR=V(.135 + e, 1.22, -.17), handL=V(.135 + e, .98, -.03), frontL=1, held=held(lambda J: None, R=('dir', -1, -.1), L=('dir', -1, -.1))), t)
    T_.name(c, 'Duryodhana', ease(t, 1.65, 1.9) * (1 - ease(t, 2.5, 2.75)))
# ------------------------------------------------------------------ 3. the poison
def tray(pen, p, s, gl, lw):
    plate(pen, p[:2], s * .235, lw=lw)
    for x, y in ((-.11, -.05), (.11, -.05), (0, -.06), (-.056, -.145), (.056, -.145)): laddu(pen, (p[0] + x * s, p[1] + y * s), s * .060, gl)
def poison(c, t, d):
    push = back(t, 1.95, 2.35); cam = Cam((0, 1.24, 1.40 - .10 * ease(t, 0, d)), (0, 1.19, 0), 1.3, -.04 + .04 * push); bank(c, cam, t + 5); dk_ = ease(t, .35, 1.2) * (1 - .75 * ease(t, 1.95, 2.2)); c.drawPaint(paint('#1c5a3a', .55 * dk_, mode='Multiply')); sg = .75 + .30 * ease(t, .3, 1.7); hs_ = [(a * 330 * sg + 540, 760 - b * 400 * sg + 6 * math.sin(t * 2)) for a, b in ((-.50, -2.4), (-1.0, -1.3), (-1.42, -.1), (-1.30, .85), (-.8, 1.45), (0, 1.65), (.8, 1.45), (1.30, .85), (1.42, -.1), (1.0, -1.3), (.50, -2.4))]; c.drawPath(smooth(hs_), paint('#0a2a1e', .72 * dk_, blur=10)); [eyeslit(c, (540 + k * 165 * sg, 760 - 470 * sg), 62 * sg, dk_, 0, '#a8ff5a', dk_) for k in (-1, 1)]; pen = Soft(c, (.6, -.8)); hb = V(0, .94 + .008 * math.sin(t * 3), .32) + V(0, .05, .10) * push; look = keys(t, (0, 0), (1.35, 0), (1.45, -1), (1.65, -1), (1.72, 1), (1.88, 1), (1.98, 0)); vial = t < 1.40; hR = V(-.27, 1.19, .32); gl = ease(t, .55, 1.15)
    def things(J): p = cam(hb); tray(pen, p, float(p[2]), gl, J['lw'])
    def bottle(J):
        h = J['PR'][-1] + V(.055, .0) * J['S']; r = J['S'] * .040; ro = math.radians(112 * ease(t, .05, .35) - 60 * ease(t, 1.2, 1.4)); q = J['H3R'][-1] + V(.055, 0, .02); ax = np.stack([V(math.cos(ro), -math.sin(ro), 0), V(math.sin(ro), math.cos(ro), 0), V(0, 0, 1)], 1); b = Body(); gl_ = b.mat('#8ae03a', shade=.28, gloss=1.); k = .040; b.lathe(q - ax[:, 1] * 1.25 * k, [(.7 * k, 0), (1.1 * k, .35 * k), (1.28 * k, 1.25 * k), (.95 * k, 2.0 * k), (.44 * k, 2.55 * k), (.38 * k, 4.0 * k), (.48 * k, 4.05 * k)], gl_, 22, ax); t < .2 and b.lathe(q + ax[:, 1] * 2.75 * k, [(.42 * k, 0), (.46 * k, .7 * k)], b.mat('#8a4a2a'), 14, ax); [b.ball(q + ax @ V(x * .42, 0, 1.12) * k, ax, V(.2, .24, .1) * k, b.mat(LINE, flat=True), 8, 6) for x in (-1, 1)]; put(c, cam, b, J['lw'] * .8, pen)
        for i in range(4):
            u = (t - .35 - i * .24) / .26
            if 0 < u < 1: p = cam(hb); x, y = h[0] + r * 2.6, h[1] + r * 1.3; q = V(x + (p[0] - x) * u, y + (p[1] - J['S'] * .2 - y) * u * u); pen.shape(smooth([q + V(0, -r * .75), q + V(r * .32, r * .1), q + V(0, r * .42), q + V(-r * .32, r * .1)]), '#8ae03a', J['lw'] * .8, 0)
    f = blend('sly', {**MOOD['laugh'], 'lid': .9, 'bh': .5, 'low': .5}, ease(t, 1.95, 2.15)); hs = [held(things, **({'L': RIM} if vial else {'L': RIM, 'R': RIM}))] + ([held(bottle, R=('dir', 1, .1, .40))] if vial else [])
    J = KID.draw(pen, cam, kstand(head=(.14 * look, 0, .07 * math.sin(t * 1.5)), look=(.55 * look, -.25 * (t < 1.3)), face=f, handL=hb + V(.215, -.012, 0), handR=hR if vial else lerp(hR, hb + V(-.215, -.012, 0), ease(t, 1.40, 1.62)), elbowL=(1, -.5, -.1), elbowR=(-1, -.4, -.1), gripR='relax', held=hs), t)
    if t > 2.1: k = (t - 2.1) / .45; q = cam(J['head'] + V(.028, -.072, .13))[:2]; k < 1 and star(c, q, 36 * math.sin(math.pi * k), '#ffffff', 4, .22, t * 2, 3)
# ------------------------------------------------------------------ 4. he could never say no to food
def feast(c, t, d):
    drop = t - 2.75; cam = Cam(V(.05 + .20 * ease(drop, 0, .5), 1.14, 2.15 + .3 * ease(t, 0, 2) + .55 * ease(drop, 0, .5)) + shake(t, .05 * (drop > .45) * math.exp(-6 * max(0, drop - .45))), (.05 + .20 * ease(drop, 0, .5), 1.06 - .10 * ease(drop, 0, .5), 0), 1.25); bank(c, cam, t + 9); pen = Soft(c, (.6, -.8)); n = int(cl(t, 0, 2.3) * 7); kx = -.58; hop = .12 * max(0, math.sin((drop - .5) * 16)) * (0 < drop - .5 < .2)
    shadow(c, cam, kx, -.4, .2); KID.draw(pen, cam, kstand(kx, -.4, .35, bob=-hop, head=(.45, -.05 * (n > 8), -.05), face=blend('sly', {**MOOD['shock'], 'mo': 1.}, ease(t, .5, 1.1)) if drop < .6 else blend('shock', 'sly', ease(drop, .7, .9)), handL=V(-.30, 1.27, -.14) if drop < .6 else V(-.50 + .02 * math.sin(t * 14), 1.02, -.12), handR=V(-.90, 1.12 + .16 * ease(t, .5, .9), -.2) if drop < .6 else V(-.60 - .02 * math.sin(t * 14), 1.03, -.12), gripL='open' if drop < .6 else 'flat', gripR='open' if drop < .6 else 'flat'), t)
    for i in range(n): y = .03 + i * .058; q = cam((.76 + .018 * math.sin(i * 1.3) * (1 + i * .12) + .012 * math.sin(t * 6 + i * .3) * i / 10 + .05 * max(0, drop - .45) * i / 6 * (drop < .9), y, -.42)); g = t * 7 - i; plate(pen, (q[0], q[1] - (1 - back(g / 1.2)) * 90 if g < 1.2 else q[1]), .20 * float(q[2]), ('#ffc428', '#ef6a48', '#2fb0b8')[i % 3], .2, .0125 * float(q[2]))
    ch = math.sin(t * 26); go = drop < 0; a = ein(drop, .05, .5, 2) * 1.52; gk = ease(t, 2.25, 2.6); who = tint(BHIM, '#7a9a4a', .32 * gk); fc = {**MOOD['laugh'], 'mo': .55 + .45 * ch, 'lid': .9, 'low': .4, 'cheek': 1.} if t < 2.25 else blend('happy', {**MOOD['sick'], 'lid': .9}, ease(t, 2.3, 2.5)) if go else 'sick' if drop < .45 else 'asleep'; shadow(c, cam, .05 + .35 * a / 1.5, .25, .30 + .15 * a)
    pL, pR = (V(s * (.09 + .17 * (.5 + .5 * math.cos(t * 13 + o))), 1.09 + .11 * math.sin(t * 13 + o), .50) for s, o in ((1, 0), (-1, math.pi))); eat = t < 2.2
    if go:
        lad = lambda J: [laddu(pen, onhand(J, sd, BHIM, .050 * J['S']), .050 * J['S']) for sd, o in (('L', 0), ('R', math.pi)) if math.sin(t * 13 + o + .8) < .75]
        pz = stand(.02, .25, .05, head=(.05, .03 * ch * eat, 0 if t < 2.3 else .10 * math.sin(t * 9)), face=fc, squash=1 + .03 * ch * eat, handL=pL if eat else V(.11, .90, .42), handR=pR if eat else V(-.09, .90, .42), gripL='flat', gripR='flat', held=held(lad, L=UP, R=UP) if eat else None, underL=not eat, underR=not eat)
    else: pz = dict(hip=V(.02 + .10 * a, .75 - .56 * ein(drop, .05, .5, 2), .25), tilt=rotZ(-a), yaw=.05, head=(.05, 0, a), face=fc, squash=1 - .05 * math.exp(-10 * max(0, drop - .5)) * (drop > .5), handL=('rel', .25, -.92, .1), handR=('rel', -.25, -.92, .1), gripL='open', gripR='open', footL=('rel', .16, -.96, .1), footR=('rel', -.16, -.96, .1), hairlift=.25)
    if eat and t > .5:
        for o, al in ((2.1, .55), (4.2, .55)): lay = skia.Paint(); lay.setAlphaf(al); c.saveLayer(None, lay); gl_, gr_ = (V(s_ * (.12 + .20 * (.5 + .5 * math.cos(t * 13 + p_ + o))), 1.13 + .20 * math.sin(t * 13 + p_ + o), .44) for s_, p_ in ((1, 0), (-1, math.pi))); who.draw(pen, cam, {**pz, 'handL': gl_, 'handR': gr_, 'held': None, 'gripL': 'relax', 'gripR': 'relax'}, t); c.restore()
    J = who.draw(pen, cam, pz, t); drop > .48 and dust(c, cam((.45, .03, .4)), .34 * J['S'], (drop - .48) / .5, 4)
    if eat:
        m = cam(J['head'] + V(0, -.08, .14))
        for i in range(6): u = (t * 2.4 + i / 6) % 1; s = -1 if i % 2 else 1; q = lerp(V(m[0] + s * (460 + 60 * (i % 3)), m[1] + 330), m[:2], u); q[1] -= 520 * u * (1 - u); (laddu if i % 3 else fruit)(pen, q, 27 * (1 - .4 * u))
        g = np.random.default_rng(int(t * 12)); [flat(c, oval((m[0] + g.uniform(-190, 190), m[1] + g.uniform(-90, 150)), 7, 6), ('#ffc428', '#ef7a2a')[i % 2], 2) for i in range(9)]
    if go and t > 2.3: h = cam(J['head'] + V(0, .10, .2)); 0 and [(pen.stroke([(h[0] - 120 + i * 120 + 18 * math.sin(v * 7 + t * 6), h[1] - 230 - v * 110) for v in np.linspace(0, 1, 6)], 20), pen.stroke([(h[0] - 120 + i * 120 + 18 * math.sin(v * 7 + t * 6), h[1] - 230 - v * 110) for v in np.linspace(0, 1, 6)], 11, '#9ae04a')) for i in range(3)]
# ------------------------------------------------------------------ 5. the city
def reveal(c, t, d):
    k = ease(t, 0, d * .55); k2 = ease(t, d * .5, d); cam = Cam(V(1.4 - 1.4 * k, 10.5 - 6.0 * k - 1.2 * k2, 7 + 1.0 * k - 13 * k2), V(0, 13 - 2.4 * k + 1.0 * k2, -40), 1.45 - .25 * k2, .08 * (1 - k)); nagaloka(c, cam, t, eye=1.25 * back(t, d * .40, d * .52, 1.2) if t > d * .40 else 0., look=.5 * math.sin(t * 1.1)); garden(c, cam, t); fishes(c, cam, t, 12, 4, (9, 5, 6), (0, 8, -16)); motes(c, cam, t, 40, (6, 5, 8), (0, 6, -6)); bubbles(c, cam, t, 24, (4, 5, 6), (0, 6, -3), size=.10); pen = Soft(c, shade='#0e1a5a', k=.30)
    for i, (x, y, z, n) in enumerate(((-3.4, 6.2, -10, 1), (3.8, 8.4, -12, 3), (-3.0, 11.0, -15, 0))): s = 1 if i % 2 else -1; snake(pen, cam, [V(x + s * (-t * 1.3 + j * .55), y + .35 * math.sin(j * .75 - t * 3 + i), z) for j in range(9)][::-1], NAGAS[n].scale, NAGAS[n].belly_, .24, 0, t, mood='calm')
    sx = 15 - t * 4.2; big = [V(sx + j * 1.9, 5.4 + 1.5 * math.sin((sx + j * 1.9) * .42), -13 + 1.2 * math.cos((sx + j * 1.9) * .5)) for j in range(12)][::-1]; snake(pen, cam, big, '#0f7f86', '#bff8e0', .95, 0, t, mood='calm'); [glow(c, cam(V(sx + j * .95, 5.4 + 1.5 * math.sin((sx + j * .95) * .42) + .25, -12.2)), 34, '#8affe0', .8) for j in range(1, 20)]
    q = cam.p + cam.f * 3.9 + cam.u * (1.7 - 1.95 * ease(t, .1, d)) + cam.r * (.10 * math.sin(t)); a = .45 + .2 * math.sin(t * 1.1); R_ = rotZ(a); p = cam(q); glow(c, p, 330, '#fff2b0', .45); J = BHIM.draw(pen, cam, dict(hip=q - R_ @ V(0, .34, 0), tilt=R_, yaw=.25, head=(.2, 0, -a + .1), face='asleep', footL=('rel', .16, -.92, .12), footR=('rel', -.12, -.88, -.05), hairlift=.8, **TIED), t); rope(pen, cam, J, BHIM); T_.name(c, 'Nagaloka', ease(t, 3.3, 3.7) * (1 - ease(t, d - .6, d - .25)), 260)
# ------------------------------------------------------------------ 6. bitten
BX = [(-1, -.30), (1, -.25), (-1, .42), (1, .46), (-.80, -1), (.75, -1), (-.60, 1), (.72, 1)]
def bite(c, t, d):
    cam = Cam(V(0, 1.22, 2.55 - .30 * ease(t, 0, d)) + shake(t, .025 * (1.3 < t < 2.2)), (0, 1.14, 0), 1.2, .03 * math.sin(t)); nagaloka(c, cam, t + 4); garden(c, cam, t); pen = Soft(c, shade='#0e1a5a', k=.28)
    for i, (x, z, n) in enumerate(((-.95, -1.0, 0), (.95, -1.05, 2), (0, -1.7, 3))): NAGAS[n].draw(pen, cam, nag(x, z, t, -.35 * x, i, 1 if x < 0 else -1, h=.92 if i < 2 else 1.50, face='angry', flare=1. + .4 * math.sin(t * 5), handL=V(x + .42, 1.58 + .1 * math.sin(t * 6 + i) + .58 * (i > 1), z + .25), handR=V(x - .42, 1.58 + .1 * math.cos(t * 6 + i) + .58 * (i > 1), z + .25), gripL='claw', gripR='claw'), t)
    a = .30 + .04 * math.sin(t * 2); j = .02 * math.sin(t * 40) * (1.3 < t < 2.3); R_ = rotZ(a); hip = V(.12 + j, .80 + .04 * math.sin(t * 1.4), .1); J = BHIM.draw(pen, cam, dict(hip=hip, tilt=R_, yaw=0, head=(.05, 0, -a - .08), face='asleep' if t < 1.2 else {**MOOD['asleep'], 'mc': -.6}, footL=('rel', .18, -.92, .1), footR=('rel', -.18, -.92, .05), hairlift=.4, **TIED), t); rope(pen, cam, J, BHIM)
    tg = [J['elR'], J['elL'], J['shR'] + V(-.03, .05, 0), J['shL'] + V(.03, .05, 0), J['foR'], J['foL'], J['head'] + R_ @ V(-.15, .06, -.05), J['head'] + R_ @ V(.15, .04, -.05)]; col = ['#ef5a3a', '#22b090', '#f0b428', '#3a86e8', '#e84a6a', '#7ac03a', '#2fb0b8', '#ff8a3a']
    for i, ((bx, by), g) in enumerate(zip(BX, tg)):
        k = ein(t, .2 + i * .12, .85 + i * .12, 2); s = V(bx * 1.15, 1.14 + by * 1.5, .5); g = g + V(0, 0, .12); hd = lerp(lerp(s, g, .30) + V(0, .06 * math.sin(t * 5 + i), 0), g, k); n = np.cross(g - s, V(0, 0, 1)); n /= np.linalg.norm(n); P = [lerp(s, hd, u) + n * .11 * math.sin(u * 7 + t * (3 if k < 1 else 9) + i) * (1 - u) for u in np.linspace(0, 1, 7)]; snake(pen, cam, P, col[i], '#ffe9a8', .042, 1 - .75 * (k > .99), t); 0 < t - (.85 + i * .12) < .3 and burst(c, cam(g), 90, (t - .85 - i * .12) / .3, '#fff0a0', 9, i, 4)
    u = t - 2.35
    if u > -.7: g = J['chest'] + J['TT'] @ V(.02, .0, .22); s = V(1.0, 2.4, .8); k = ein(u, -.7, 0, 2) - .30 * back(u, 0, .35) * (u > 0); hd = lerp(s, g, max(0, k)); P = [lerp(s, hd, v) + V(.10 * math.sin(v * 6 + t * 4) * (1 - v), 0, 0) for v in np.linspace(0, 1, 7)]; snake(pen, cam, P, '#ffd23a', '#fff6d0', .058, 1. if u < 0 else .55 + .4 * math.sin(t * 40), t, mood='angry' if u < 0 else 'x'); q = cam(g); burst(c, q, 170, u / .4, '#ffffff', 11, 1, 5); 0 < u < 1.5 and [flat(c, poly([(x, y), (x + 20 * math.cos(o), y + 20 * math.sin(o)), (x + 62 * math.cos(o + 1.4), y + 62 * math.sin(o + 1.4))]), '#fffdf4', 5) for s_ in (-1, 1) for x, y, o in ((q[0] + s_ * 230 * u, q[1] - 520 * u + 1000 * u * u, t * 12 * s_),)]
# ------------------------------------------------------------------ 7. inside him: venom meets poison
def veins(c, t, d):
    """Deep in the blood: the green poison spreads; the violet venom hunts it down; both burn away to gold."""
    hit = .62 * d; g = t - hit; P0 = V(540 + 30 * math.sin(t), 860); c.drawPaint(paint(shader=rad(P0, 1300, (0, '#ff9a5a'), (.25, '#d8402e'), (.6, '#8a1626'), (1, '#3a0816'))))
    for i in range(9): r = 1700 * .74 ** ((i - (t * 1.6) % 1)); c.drawPath(oval(P0, r * .62, r), paint('#4a0a18', .28, stroke=max(3, r * .05), blur=max(1, r * .02))); c.drawPath(oval(P0 + V(-r * .02, -r * .02), r * .60, r * .97), paint('#ffb080', .16, stroke=max(1.5, r * .012), blur=max(1, r * .006)))
    for i in range(16):
        u = (t * .5 + i / 16) % 1; s = .15 + u * u * 1.7; q = P0 + V(math.sin(i * 2.4) * 720 * u, math.cos(i * 2.4) * 950 * u); a = i + t * .9; pt = oval(q, 88 * s, 58 * s, a); c.drawPath(pt, paint(shader=rad(q - V(26, 26) * s, 130 * s, (0, '#ff8468'), (.5, '#d8332a'), (1, '#7a0f1c')))); c.drawPath(oval(q, 44 * s, 24 * s, a), paint('#7a0f1c', .55, blur=6 * s + 1))
    def river(col, hi, side, seed):
        for j in range(5):
            n = 26; k = ease(t, -.1 + j * .04, hit); m = max(2, int(n * k)); u = np.linspace(0, 1, n)[:m]; a = u * 7.5 + j * 1.25 + t * 3.5 + seed; rr = (640 - 560 * u) * (1 + .12 * np.sin(u * 9 + j + t * 4)); x = P0[0] + side * np.cos(a) * rr * .62; y = P0[1] + np.sin(a) * rr; p = smooth(list(zip(x, y)), False); fd = 1 - ease(g, 0, .25); c.drawPath(p, paint(col, .55 * fd, stroke=54 - j * 6, blur=20, mode='Screen')); c.drawPath(p, paint(hi, .95 * fd, stroke=11 - j, blur=2)); c.drawPath(p, paint('#ffffff', .7 * fd, stroke=3))
    river('#5ae83a', '#c8ff8a', 1, 0); t > .25 and river('#9a3aff', '#e0b0ff', -1, 2.2)
    if g > 0:
        glow(c, P0, 1500 * eout(g, 0, .45), '#ffd35c', 1.); glow(c, P0, 700 * eout(g, 0, .3), '#fff6d8', 1.); ray(c, P0, 2200, 18, '#fff0a0', .35 * math.exp(-1.6 * g), g * .5); q = np.random.default_rng(3)
        for i in range(60): a, v, z = q.uniform(0, TAU), q.uniform(180, 900), q.uniform(.5, 1.5); e = P0 + V(math.cos(a), math.sin(a) * 1.4) * v * eout(g, 0, .9); glow(c, e, 26 * z, '#ffe890', .9 * (1 - .5 * g)); c.drawCircle(float(e[0]), float(e[1]), 4 * z, paint('#fffbe6'))
    else: glow(c, P0, 260 + 260 * ease(t, 0, hit), '#fff0b0', .5 * ease(t, .2, hit))
def wake(c, t, d):
    op = .42; b = t - op; cam = Cam(V(0, 1.38, .92 + 1.25 * back(b, .16, .5) * (b > .16)) + shake(t, .06 * (b > .2) * math.exp(-3 * max(0, b - .2))), (0, 1.40 - .24 * ease(b, .16, .4), 0), 1.25); nagaloka(c, cam, t + 8); pen = Soft(c, shade='#0e1a5a', k=.24); go = b > .20; k = back(b, .20, .45); q = cam((0, 1.15, -.2)); go and (glow(c, q, 1200, '#ffd35c', .75 * math.exp(-1.0 * b) + .2), ray(c, q, 2200, 14, '#fff0a0', .30 * math.exp(-1.2 * (b - .2)), t))
    go and burst(c, q, 620, (b - .2) / .5, '#fff0a0', 16, 5, 7)
    f = {**MOOD['asleep']} if b < 0 else {**MOOD['shock'], 'lid': 1.35, 'iris': .4, 'mo': .0} if not go else 'roar'; arms = TIED if not go else dict(handL=lerp(V(.25, .85, .3), V(.52, 1.60, .1), k), handR=lerp(V(-.25, .85, .3), V(-.52, 1.60, .1), k), gripL='fist', gripR='fist'); J = BHIM.draw(pen, cam, dict(hip=V(0, .80, 0), yaw=0, squash=1., head=(0, 0, .12 * (b < 0)), face=f, footL=V(.18, .10, .1), footR=V(-.18, .10, .1), hairlift=.25 + .5 * ease(b, .2, .4), **arms), t)
    if not go: rope(pen, cam, J, BHIM)
    elif b < 1.3:
        g = np.random.default_rng(4); u = b - .2; B = Body(); m = B.mat('#6fae3e', shade=.3)
        for i in range(14): a_, v, o, z_ = g.uniform(0, TAU), g.uniform(1.6, 3.6), g.uniform(0, 6) + t * 9, g.uniform(-1, 1); p0 = V(math.cos(a_) * (.3 + v * u), 1.15 + math.sin(a_) * (.25 + v * u) - 2.2 * u * u, .25 + z_ * v * u * .4); e = V(math.cos(o), math.sin(o), .3 * z_); B.capsule(crv([p0 - e * .07, p0 + V(-e[1], e[0], 0) * .025, p0 + e * .07], 4), .019, m, 8)
        put(c, cam, B, 4., pen, t=t)
# ------------------------------------------------------------------ 8. the fight
def fight(c, t, d):
    a = t * 8.6 + .4; cam = Cam(V(.35 * math.sin(t * .8), 1.28, 2.95) + shake(t, .03, 11), (0, 1.16, 0), 1.15, .05 * math.sin(t * 2)); nagaloka(c, cam, t + 12); garden(c, cam, t); pen = Soft(c, shade='#0e1a5a', k=.28); D = rotY(a) @ V(0, 0, 1); hx_ = V(0, 1.08, 0) + D * .46; back_ = rotY(a - .55) @ V(0, 0, 1)
    P = [hx_ + D * (-.05) + V(0, -.02, 0)] + [hx_ + lerp(D, back_, u) * 1.15 * u + V(0, .34 * u * u + .05 * math.sin(u * 7 + t * 14) * u, 0) for u in np.linspace(0, 1, 8)]; far = D[2] < -.05
    def lasso(): [c.drawPath(smooth([cam(V(0, 1.08 + h, 0) + rotY(a - o - u) @ V(0, 0, 1) * r)[:2] for u in np.linspace(.1, .9, 8)], False), paint('#ffffff', .5, stroke=9)) for o, r, h in ((.65, 1.30, .30), (.80, 1.0, .16))]; snake(pen, cam, P, '#f0b428', '#fff4c0', .066, .9, t, mood='x')
    def flying(k, side, n): x = side * (.80 + 2.6 * k); y = .95 + 1.5 * k - 1.2 * k * k; o = -k * 9 * side; R_ = rotZ(o); hip = V(x, y, -.2 + .7 * k); NAGAS[n].draw(pen, cam, dict(hip=hip, tilt=R_, yaw=0, head=(0, 0, -o), face={**MOOD['shock'], 'mo': 1.}, flare=1.3, handL=('rel', .75, .5, .2), handR=('rel', -.8, .5, .2), gripL='open', gripR='open', tail=[hip + R_ @ V(*q) for q in ((0, -.28, 0), (.10, -.55, 0), (-.08, -.80, 0), (.18, -1.0, 0))]), t)
    for i, (side, n, t0) in enumerate(((1, 0, .35), (-1, 2, .75), (1, 4, 1.15), (-1, 1, 1.55), (1, 5, 1.95), (-1, 3, 2.35))):
        k = (t - t0) / .62; x = side * (1.0 + .8 * (1 - ease(t, t0 - .5, t0 - .05)))
        if k < 0 and t > t0 - .5: NAGAS[n].draw(pen, cam, nag(x, -.4, t, -side * .8, i, side, face='angry', flare=1.2, tail=slither(x, -.4, side), handL=V(x - side * .42, 1.32, -.1), handR=V(x - side * .40, 1.12, .0), gripL='claw', gripR='claw'), t)
        elif 0 <= k < 1: flying(k, side, n); burst(c, cam((side * .88, 1.30, 0)), 170, k * 1.6, '#fff0a0', 11, i, 6)
    far and lasso(); shadow(c, cam, 0, 0); r_ = rotY(a); hold = held(lambda J: lasso(), R=('dir', .1, -1, .75), L=('dir', .1, -1, .75)); BHIM.draw(pen, cam, stand(0, 0, a, bob=.02, w=.17, **pivot(a), lean=(0, -.12), head=(a, 0, 0), face={**MOOD['laugh'], 'lid': .95, 'low': .4, 'mo': .9, 'ba': .4}, handR=hx_ + r_ @ V(-.05, 0, -.02), handL=hx_ + r_ @ V(.05, 0, -.02), elbowL=(1, -.4, 0), elbowR=(-1, -.4, 0), gripL='fist', gripR='fist', held=None if far else hold, hairwind=(-.25 * math.cos(a), .1)), t); dust(c, cam((0, .03, .1)), 120, (t * 3) % 1, 2)
def knot(c, t, d):
    cam = Cam((.12, 1.16, 2.15 - .15 * ease(t, 0, d)), (.12, 1.02, 0), 1.25); nagaloka(c, cam, t + 16); garden(c, cam, t); pen = Soft(c, shade='#0e1a5a', k=.28); look = ease(t, .45, .7); K = V(.40, .84 + .015 * math.sin(t * 5), .3); hl = K + V(-.20, .02, .14)
    tail = [V(-.12, .36, 0), V(-.08, .13, .1), V(.22, .10, .28), V(.48, .30, .3), K + V(.03, -.12, 0), K + V(-.17, .05, .10), K + V(-.03, .20, .0), K + V(.17, .10, -.05), K + V(.06, -.06, .0), K + V(-.10, .0, .12), K + V(.02, .13, .14), K + V(.16, .28, .06), K + V(.12, .46 + .04 * math.sin(t * 18), .0)]
    NAGAS[1].draw(pen, cam, dict(hip=V(-.16, .82, 0), yaw=.2, head=(.1 + .55 * look, 0, .10 * look), look=(.5 * look, -.45 * look), face=blend('shock', {**MOOD['worry'], 'lid': 1.1}, ease(t, .8, 1.05)), flare=1.2 - 1.1 * look, handR=V(.10, 1.10, .40), handL=hl, gripR='point', frontL=1, frontR=1, tail=tail, held=held(lambda J: None, L=('dir', 1, .1))), t); 0 and [star(c, cam((-.16 + .30 * math.cos(t * 5 + i * 2.1), 1.76 + .04 * math.sin(t * 5 + i * 2.1), .2))[:2], 30, '#ffe04a', 5, .45, t * 3, 5) for i in range(3)]
# ------------------------------------------------------------------ 9. family
HUG = 3.4
def peer(c, t, d):
    hug = t - HUG; k = ease(hug, 0, .45); cam = Cam((.04 - .02 * k, 1.28 + .04 * k, 1.95 - .30 * ease(hug, .2, d - HUG)), (.04 - .02 * k, 1.20 + .05 * k, 0), 1.25); nagaloka(c, cam, t + 20); garden(c, cam, t); motes(c, cam, t, 30, (2, 2, 2), (0, 1, 0)); pen = Soft(c, shade='#0e1a5a', k=.24); come = eout(t, .15, .9); rec = ease(t, HUG - 1.2, HUG - .8); rk = .025 * math.sin(max(0, hug - .4) * 3.2) * ease(hug, .4, .8)
    # the old naga comes close, looks, knows him, and opens his arms; the boy steps into them
    ax = lerp(1.0 - .54 * come + .02 * rec, .19, k) + rk; f = blend(blend({**MOOD['calm'], 'lid': .55, 'ba': .25, 'bh': -.1}, {**MOOD['awe'], 'bh': .9, 'mo': .25}, rec), {**MOOD['asleep'], 'mc': .85, 'cheek': .8, 'ba': -.5, 'bh': .25}, ease(hug, .15, .5)); wide = ease(t, HUG - .45, HUG - .1)
    aR = lerp(lerp(V(ax - .12, 1.10 + .16 * rec, .38), V(ax - .30, 1.34, .30), wide), V(-.08, 1.16, -.14), k); aL = lerp(lerp(V(ax + .30, 1.02 + .22 * rec, .32), V(ax + .02, 1.36, .50), wide), V(-.150 + rk, 1.13, .215), k); A = {**nag(ax + .06, -.02, t, lerp(-.85, -1.20, k), 2, 1, h=.84), **dict(lean=(0, .16 * (1 - rec) + .10 * k), head=(lerp(-1.0, -.95, k), .10 * k, lerp(.06 * math.sin(t * 2.2) * (1 - rec), -.24, k) + rk), look=(-.3 * (1 - k), -.3 * (1 - k)), face=f, tail=slither(ax - rk + .06, -.04, 1), flare=.3 + .8 * rec, handR=aR, handL=aL, elbowL=(.5, -.6, .3), gripR='open' if hug < .3 else 'flat', gripL='open' if hug < .3 else 'flat', frontR=-1)}; J = ARYAKA.draw(pen, cam, A, t)
    bx = lerp(-.44, -.115, k) + rk; FT = steps(stand(-.44, .06, .85), stand(-.115, .06, 1.15), cl(hug / .55)); fb = blend(blend('angry', 'worry', ease(t, .7, 1.1)), blend('worry', 'awe', .5), ease(t, HUG - .9, HUG - .5)) if hug < 0 else blend(blend('worry', 'awe', .5), {**MOOD['asleep'], 'mc': .95, 'cheek': 1., 'bh': .2, 'ba': -.35}, ease(hug, .3, .75)); gd = 1 - ease(t, HUG - 1.0, HUG - .7)
    bR = lerp(lerp(V(bx + .02, .82, .26), V(bx + .10, 1.16, .42), gd), V(ax + .065, 1.03, .20), k); bL = lerp(lerp(V(bx + .24, .82, .10), V(bx + .34, 1.16, .20), gd), V(.06, 1.0, -.16), k); th = ease(t, HUG - 1.05, HUG - .45) * (1 - ease(hug, .1, .5))
    if th > 0:
        A0, B0 = cam(J['chest'] + V(-.10, .04, .14))[:2], cam(V(bx + .10, 1.10, .16))[:2]; u = np.linspace(0, 1, 30)[:max(2, int(30 * th))]; tp = [lerp(A0, B0, v) + V(0, 60 * math.sin(math.pi * v) * math.sin(t * 3 + v * 6)) for v in u]; [c.drawPath(poly(tp, False), paint(cc, al, stroke=w_, blur=b_, mode='Screen')) for cc, al, w_, b_ in (('#ffb52e', .7, 34, 14), ('#fff3b8', 1., 7, 1.5))]; [glow(c, tp[int((t * 1.3 + i / 6) % 1 * (len(tp) - 1))], 40, '#fff3b8', 1.) for i in range(6)]
    hug > 0 and glow(c, cam((.03, 1.15, 0)), 620, '#ffd35c', .55 * ease(hug, 0, .5))
    BHIM.draw(pen, cam, stand(bx, .06, lerp(.85, 1.15, k), **FT, lean=(0, -.10 * come * (1 - k) + .07 * k), head=(lerp(.95, .62, k), .06 * k, lerp(-.02, .26, k) + rk), look=(.25 * (1 - k), .2 * (1 - k)), face=fb, handR=bR, handL=bL, elbowR=(-.6, -.6, .2), gripL='fist' if gd > .5 else 'relax', gripR='fist' if gd > .5 else 'flat' if hug > .2 else 'relax', frontL=-1, frontR=1), t)
    if hug > .12: ARYAKA.arm(pen, cam, J, 'L', {**A, 'camyaw': 0}); tr = cam(J['head'] + V(-.075, -.045 - .10 * ((hug * .55) % 1), .12)); hug > .7 and pen.shape(oval(tr[:2], 5, 8), '#cfeeff', 1.4)
    T_.name(c, 'Aryaka', ease(t, .8, 1.1) * (1 - ease(t, HUG - 1.3, HUG - 1.0)), 260)
# ------------------------------------------------------------------ 10. eight jars
DR = [(.55, 1.55), (1.75, 2.45), (2.6, 3.15), (3.25, 3.7), (3.78, 4.18), (4.25, 4.6), (4.66, 4.96), (5.02, 5.32)]; BURP = 6.2
def jars(c, t, d):
    n = sum(t > b for _, b in DR); cur = next(((i, (t - a) / (b - a)) for i, (a, b) in enumerate(DR) if a <= t <= b), None); pw = cl((n + (cur[1] if cur else 0)) / 8); bp_ = t - BURP; zz = max(0, bp_ - .75); cam = Cam(V(0, 1.32, 2.50 - .42 * ease(t, 1.5, 5.3)) + shake(t, .012 * pw * (bp_ < 0) + .04 * (0 < bp_ < .5)), (0, 1.20, 0), 1.2); nagaloka(c, cam, t + 26); garden(c, cam, t); n > 1 and herd(c, cam, t, min(9, n + 1), z=-3.4, a=.75 + .05 * n); pen = Soft(c, shade='#0e1a5a', k=.24); mo = pw ** .8; bur = 0 < bp_ < .55
    for who, x, z, s, i, h in ((VASUKI, 0, -2.1, 1, 0, 1.95), (NAGAS[0], -.72, -1.5, 1, 1, 1.42), (NAGAS[4], .76, -1.55, -1, 2, 1.42), (NAGAS[1], -1.0, -.55, -1, 3, .82), (ARYAKA, 1.04, -.55, 1, 4, .82)):
        f = blend('calm' if who is not ARYAKA else 'happy', {**MOOD['shock'], 'mo': .15 + .85 * mo, 'lid': 1 + .3 * mo}, mo); up = ease(mo, .7, 1.) * (i in (1, 2)); bl = .35 * bur * math.sin(bp_ * 40); who.draw(pen, cam, nag(x, z, t, -.35 * x, i, s, h=h, lean=(.12 * (x > 0) * bur - .12 * (x < 0) * bur, -.25 * bur), face=f, flare=.3 + .9 * mo, head=(-.35 * x, 0, .05 * math.sin(t * 1.4 + i) + bl * .3), handL=V(x + .32, h + .0 + .78 * up, z + .25), handR=V(x - .32, h + .0 + .78 * up, z + .25), gripL='open' if up or mo > .5 else 'relax', gripR='open' if up or mo > .5 else 'relax'), t)
    p0 = cam((0, 1.1, 0)); pw > .1 and (glow(c, p0, 260 + 560 * pw, '#ffe27a', .15 + .5 * pw), ray(c, p0, 340 + 700 * pw, 12, '#fff0a0', .22 * pw, t * .8)); shadow(c, cam, 0, .3)
    for i, (_, b) in enumerate(DR): k_ = (t - b) / .75; d_ = 1 if i % 2 else -1; 0 < k_ < 1 and elephant(c, cam, (d_ * (.15 + 2.6 * k_), .05 + .25 * math.sin(math.pi * k_), .0), .62 + .07 * i, d_, 2.6 * k_, t, 'light', trunk=.9, rear=.35 * (1 - k_), a=1.2 * (1 - k_ ** 2))
    done = [((-.52, .09, .60), 1.45), ((-.74, .09, .45), -1.5), ((.54, .09, .60), 1.5), ((-.64, .25, .50), .15), ((.76, .09, .45), 0.), ((.65, .26, .50), -1.4), ((-.36, .09, .78), 2.9), ((.36, .09, .80), 1.3)]
    for i in range(n): u = cl((t - DR[i][1]) / .4); (x, y, z), ro = done[i]; q = lerp(V(.25, 1.3, .4), V(x * 1.1, y, z), u) + V(0, 2 * u * (1 - u), 0); p = cam(q); pot(pen, p, .105 * float(p[2]), ro + (1 - u) * 8, False)
    big = .02 * pw
    if bp_ > -.12:
        k = ease(bp_, 0, .12) * (1 - ease(bp_, .5, .72)); BHIM.draw(pen, cam, stand(0, .3, 0, lean=(0, -.14 + .24 * k), squash=1 + .015 * math.sin(bp_ * 40) * bur, head=(0, 0, .16 * ease(zz, 0, .4) * (1 if zz else 0)), face=blend('smug', {**MOOD['shock'], 'mo': 1.25, 'mw': 1.0, 'lid': .5}, k) if not zz else blend('smug', {**MOOD['asleep'], 'mc': .8}, ease(zz, 0, .25)), handL=V(.11, .92, .48), handR=V(-.11, .92, .48), gripL='flat', gripR='flat', underL=1, underR=1, hairlift=.5 * k), t); h = cam(V(0, 1.27, .50)); g = max(0, bp_ - .45); bp_ > .04 and [bubble(c, (h[0] + (i - 1) * 260 * min(1, bp_ * 2), h[1] - 40 - g * 760 - i * 40), (30 + 190 * back(bp_, .04, .5)) * (1 if i == 1 else .4)) for i in (0, 2, 1)]
    else:
        i, u = cur or (n, 0); tip = ease(u, .10, .32) * (1 - ease(u, .88, 1)); more = n < 8; pc = lerp(V(.26, 1.04, .60), V(.20, 1.40, .46), tip); rot = -2.05 * tip; r_ = .105; hs = held(lambda J: (lambda p: pot(pen, p, r_ * float(p[2]), rot, True))(cam(pc)), R=pc) if more else None
        gul = .008 * math.sin(t * 24) * tip; J = BHIM.draw(pen, cam, stand(0, .3, .75, w=.15, lean=(0, -.20 * tip), squash=1 + gul, head=(.85, 0, -.30 * tip), face={**MOOD['happy'], 'lid': 1 - tip, 'mo': .55 * tip} if more else 'smug', handR=pc + V(-.085, -.05 - .02 * tip, .10) if more else V(.05, .92, .52), handL=pc + V(.09, -.02, -.10) if more else V(.24, .92, .40), gripR='flat', gripL='flat', held=hs, hairlift=.45 * pw), t)
        tip > .6 and [pen.shape(oval(cam((.055 + .01 * math.sin(t * 30 + j), 1.24 - ((t * 3 + j / 3) % 1) * .14, .50))[:2], 7, 10), '#8afff0', 1.5, 0) for j in range(3)]
    zz > .25 and [T_.put(c, 'z', 690 + i * 60 + 12 * math.sin(t * 3 + i), 640 - i * 95 - 40 * zz, T_.font('italic', 90 + 26 * i), '#fff6dc', cl((zz - .25 - i * .15) / .15), 12) for i in range(3)]
# ------------------------------------------------------------------ 11. home
def home(c, t, d):
    T0, TJ, TL = 1.25, 2.35, 3.05; up = t - T0; ld = t - TL; ZW, SZ = -9.6, 4.2; rise = back(up, 0, .7, 1.1) if up > 0 else 0; ex = -1.55; ey = lerp(-5.4, -1.35, rise) + .10 * math.sin(t * 5) - 5.5 * ease(t, TJ + .15, TL + .5); pan = ease(t, T0, T0 + .45) * (1 - ease(t, TL - .30, TL)); cam = Cam(V(0, 1.18 + .5 * pan, 2.35) + shake(t, .02 * ease(t, .5, T0) * (t < T0 + .4) + .10 * (ld > 0) * math.exp(-5 * max(0, ld))), (0, 1.10 + .85 * pan, 0), 1.2); bank(c, cam, t + 14); pen = Soft(c, (.6, -.8)); w = cam((ex + 1.2, 0, ZW)); g = ease(t, .30, T0) * (1 - ease(t, TL, TL + .6)); g > 0 and (glow(c, w, 420 * g, '#fff6c0', .8 * g), [c.drawPath(oval(w[:2], 210 * u + 20, 26 * u + 3), paint('#fffdf0', (1 - u) * g, stroke=9)) for i in range(3) for u in ((t * 1.4 + i / 3) % 1,)])
    hd_ = None
    if up > 0:
        c.save(); c.clipRect(skia.Rect.MakeLTRB(-50, -4000, W + 50, float(w[1]) + 14)); hf = elephant(c, cam, (ex, ey, ZW), SZ, 1, 0, t, 'water', dangle=True, trunk=ease(up, .25, .7), rear=.42 * rise, a=1 - ease(t, TL, TL + .4)); c.restore(); hd_ = hf(.58, 1.13); splash(c, w, 330, up / 1.1, 2); splash(c, w, 260, (t - TJ - .1) / .9, 5); [c.drawPath(oval((w[0] + 260 * math.sin(i * 2.1 + t), w[1] + 8), 90 + 30 * math.sin(t * 6 + i), 12), paint('#eafffb', .8 * (1 - ease(t, TL, TL + .5)))) for i in range(5)]
    kx = -.40; cap = ld - .55; bx = .42; lk = V(kx - .13, 1.17, .36); hb = V(.10, 1.14, .02); lp_ = lerp(lk + V(0, .08, .02), hb + V(0, .11, .02), cl(cap / .28)) + V(0, .34 * cl(cap / .28) * (1 - cl(cap / .28)) * 2, 0)
    def bh():
        if ld < 0:
            z = float(cam(V(0, 1, ZW))[3]); sp = float(cam(V(0, 1, ZW))[2]); o = cam(V(0, 1, ZW)); R0 = V((hd_[0] - o[0]) / sp, 1 - (hd_[1] - o[1]) / sp + .60, ZW + .1); u = cl((t - TJ) / (TL - TJ)); q = lerp(R0, V(bx, .75, -.35), u ** 1.15) + V(0, 2.2 * u * (1 - u) * 1.6, 0); p = cam(q + V(0, .4, 0)); glow(c, p, 190 + 200 * u, '#ffe27a', .6); ride = u <= 0; BHIM.draw(pen, cam, dict(hip=q, yaw=.35 if ride else 0, lean=(0, .08), head=(.2 if ride else 0, 0, 0), face='laugh' if ride else 'roar', handL=q + V(.30, .82 if not ride else .52, .1), handR=q + V(-.36, .80 if ride else .15, .1), gripL='open' if ride else 'fist', gripR='fist', footL=q + V(.13, -.68, .02) if ride else ('rel', .2, -.95, 0), footR=q + V(-.13, -.68, .02) if ride else ('rel', -.2, -.7, .3), wind=(-.5, .3, 0)), t)
        else: k = math.exp(-6 * ld) * math.cos(12 * ld); gr = ease(cap, -.05, .18); shadow(c, cam, bx, -.35); BHIM.draw(pen, cam, stand(bx, -.35, -.25, bob=.24 * k, w=.19, lean=(0, .12 * k), head=(-.55 * ease(ld, .3, .5), 0, 0), face='smug' if cap < .28 else 'laugh', handL=V(bx + .30, .80, -.22), gripL='fist', handR=lerp(V(bx - .30, .80, -.22), hb, gr), gripR='fist' if gr < .5 else 'open', elbowL=(1, .2, -.4), elbowR=(-1, .2, -.4), held=held(lambda J: laddu(pen, onhand(J, 'R', BHIM, .050 * J['S']), .050 * J['S']), R=UP) if cap > .28 else None), t)
    if up > .12: bh()
    has = cap < 0; tr = .012 * math.sin(t * 50) * (ld > .3); ch = .5 + .5 * math.sin(t * 16); KID.draw(pen, cam, (lambda p: {**p, 'hip': p['hip'] + V(tr, 0, 0)})(kstand(kx, .1, .2, bob=.08 * (ld > 0) * math.exp(-8 * max(0, ld)) * math.cos(20 * ld), head=(.10 + .06 * math.sin(t * 2) + .65 * ease(ld, .3, .45), 0, .05), face={**MOOD['smug'], 'mo': .35 * ch} if t < T0 else blend('smug', 'worry', ease(t, T0, T0 + .25)) if ld < 0 else blend('worry', {**MOOD['shock'], 'mo': 1.1}, ease(ld, .25, .4)), handR=lk + V(0, .02 * ch, 0) if ld < .55 else V(kx - .34, 1.30, .3), handL=V(kx + .27, .86, .22) if ld < .4 else V(kx + .27, 1.22, .35), gripR='open', gripL='relax' if ld < .4 else 'open', held=held(lambda J: laddu(pen, onhand(J, 'R', KID, .050 * J['S']), .050 * J['S']), R=UP) if has else None, crowntilt=.12 * math.sin(ld * 30) * math.exp(-4 * ld) if ld > 0 else 0, wind=(-.5 if up > 0 else .1, .2, -.1))), t); 0 < cap < .28 and laddu(pen, cam(lp_), .05 * float(cam(lp_)[2])); 0 < ld < .5 and dust(c, cam((bx, .03, -.2)), 210, ld / .5)
# ------------------------------------------------------------------ 12. the lesson
def hero(c, t, d):
    k = ease(t, 0, d); cam = Cam((.25 - .25 * k, .72, 1.95 - .22 * k), (0, 1.16, 0), 1.15, -.05 + .05 * k); bank(c, cam, t + 20, sun=(0, 11, -90)); pen = Soft(c, (.6, -.8)); s = cam((0, 1.3, -3)); ray(c, s, 2200, 14, '#fff6c8', .28, t * .15)
    sp_ = ease(t, .9, 2.2); c.drawPaint(paint(shader=lin((0, 0), (0, H), (0, '#0a1440', .90 * sp_), (.45, '#1c2a6a', .80 * sp_), (.62, '#3a2a5a', .62 * sp_), (1, '#0c1e30', .70 * sp_)))); herd(c, cam, t, 7, z=-7.5, speed=3.0, a=.75 * sp_, seed=4)
    def warrior(): c.save(); c.translate(540, 1500); c.scale(1.72, 1.72); c.translate(-540, -1500 + 60 * (1 - sp_)); WARRIOR.draw(Soft(c, (.3, -.9)), Cam((0, 1.0, 2.35), (0, .98, 0), 1.15), stand(0, 0, .0, w=.17, head=(0, 0, 0), face='calm', handR=V(-.44, .97, .24), handL=V(.32, .82, .12), gripL='fist', elbowL=(1, .2, -.3), elbowR=(-1, -.6, 0), held=held(lambda J: gada(Soft(c), J, 'R', -.06, .74), R=('dir', 1, .1, .5)), wind=(.5, .25, -.2), hairwind=(.18 + .05 * math.sin(t * 3), .05)), t); c.restore()
    sp_ > .01 and (glow(c, (540, 640), 1000, '#ff9a2a', .55 * sp_), spirit(c, warrior, 1. * sp_ * (.92 + .08 * math.sin(t * 7))))
    # the cousin creeps away, one careful step at a time
    sk = .433 * min(t, 1.2) + 1.04 * max(0, t - 2.0); lkb = ease(t, 1.2, 1.4) * (1 - ease(t, 1.9, 2.05)); W1 = walk(-.62, -.75, -1.35, sk, L=.26, h=.765, leg=.72, lift=.13, w=.06, arms=.0); hp = W1['hip']; KID.draw(pen, cam, {**W1, 'lean': (0, .13), 'head': (-1.35 + 1.75 * lkb, 0, 0), 'face': 'worry', 'handL': hp + V(-.30, .40, .16), 'handR': hp + V(-.27, .40, -.10), 'gripL': 'relax', 'gripR': 'relax', 'wind': (.35, .1, -.1)}, t)
    bt = t - 1.75; e = ease(t, 1.15, 1.65) * (1 - ease(t, 2.05, 2.35)); hR = lerp(V(-.36, 1.33, .28), V(-.10, 1.15, .40), e); fin = ease(t, d - 1.25, d - 1.0); f = blend('smug', {**MOOD['laugh'], 'lid': .9, 'mo': 1.1}, e) if t < 1.8 else {**MOOD['happy'], 'mo': .30 + .28 * math.sin(t * 20), 'cheek': 1.} if t < d - 1.25 else blend('happy', {**MOOD['laugh'], 'lid': .95, 'low': .45, 'mo': .75}, fin)
    J = BHIM.draw(pen, cam, stand(0, 0, .10, w=.17, head=(.10 - .1 * k, 0, .04), face=f, handL=V(.31, .80, .10) if fin < .1 else lerp(V(.31, .80, .10), V(.46, 1.56, .1), back(fin)), gripL='fist', elbowL=(1, -.3 * fin + .2, -.3), handR=hR if fin < .1 else lerp(hR, V(-.46, 1.56, .1), back(fin)), elbowR=(-1, -.3, -.1), gripR='fist', held=held(lambda J: laddu(pen, onhand(J, 'R', BHIM, .056 * J['S']), .056 * J['S']), R=UP) if t < 1.8 else None, hairwind=(.12 + .06 * math.sin(t * 5), .03)), t); 0 < bt < .45 and (0); fin > .05 and burst(c, cam((0, 1.2, -.5)), 700, (t - d + 1.25) / .8, '#fff6c8', 18, 4)
# ------------------------------------------------------------------ the running order: length, picture, spoken lines (which, when)
SHOTS = [(5.3, sink, [(0, .2)]), (2.45, stroll, [(1, .1)]), (3.45, treeshake, []), (3.4, poison, []), (4.1, feast, []), (6.3, reveal, [(2, .2)]), (4.4, bite, [(3, .2)]), (2.6, veins, [(4, .05)]), (1.9, wake, []), (3.2, fight, []), (1.8, knot, []), (5.6, peer, [(5, .1)]), (7.7, jars, [(6, .1), (7, 5.0)]), (4.75, home, [(8, .1)]), (5.2, hero, [(9, .3)])]
START = np.cumsum([0] + [s[0] for s in SHOTS]); T = float(START[-1]); FPS = 24; VO = os.environ.get('SAY', '/home/claude/ith/v/say'); CAP = []
FIX = {'Bheem': 'Bhim'}
def lines():
    """Where each spoken line starts, in film time, and its words for the caption."""
    at = {i: float(START[k]) + o for k, s in enumerate(SHOTS) for i, o in s[2]}; f = f'{VO}/say.json'; L = json.load(open(f))['lines'] if os.path.exists(f) else []; free = 0; out = []
    for i, l in enumerate(L): a = max(at[i], free); free = a + l['dur'] + .24; out.append((a, [(re_(w), a + s - l['start'] + .04, a + e - l['start'] + .04) for w, s, e in l.get('words', [])]))
    return at, out
def re_(w):
    for a, b in FIX.items(): w = w.replace(a, b)
    return w
AT, SAID = lines()
def frame(c, t):
    i = min(int(np.searchsorted(START, t + 1e-6, 'right')) - 1, len(SHOTS) - 1); c.save(); SHOTS[i][1](c, t - START[i], SHOTS[i][0]); c.restore()
    for a, ws in SAID: ws and ws[0][1] - .3 <= t <= ws[-1][2] + .6 and not any(b > a and w2 and t >= w2[0][1] - .36 for b, w2 in SAID) and T_.caption(c, ws, t)
if __name__ == '__main__':
    a = sys.argv
    if a[1] == 'sheet':  # film.py sheet out.jpg t0 t1 count [columns]
        t0, t1, n = float(a[3]), float(a[4]), int(a[5]); cols = int(a[6]) if len(a) > 6 else 6; w = 1800 // cols; h = w * 16 // 9; S = skia.Surface(w * cols, h * -(-n // cols)); cc = S.getCanvas()
        for i in range(n): s = skia.Surface(W, H); frame(s.getCanvas(), t0 + (t1 - t0) * i / max(1, n - 1)); cc.drawImageRect(s.makeImageSnapshot(), skia.Rect.MakeXYWH(i % cols * w, i // cols * h, w - 3, h - 3), skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear))
        S.makeImageSnapshot().save(a[2], skia.kJPEG, 88)
    else:  # film.py frames dir part parts
        part, parts = int(a[3]), int(a[4]); os.makedirs(a[2], exist_ok=True); s = skia.Surface(W, H)
        for i in range(part, int(T * FPS), parts): s.getCanvas().clear(0); frame(s.getCanvas(), i / FPS); s.makeImageSnapshot().save(f'{a[2]}/f{i:05d}.jpg', skia.kJPEG, 97)
