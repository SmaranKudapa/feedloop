"""The boy they threw in the river: young Bhim, the poison and the serpents (Mahabharata, Adi Parva, Sambhava Parva 128-129)."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from cast import *; from places import *
KID = Boy(**{**{k: v for k, v in DURYO.__dict__.items() if not k.startswith('_')}, 'head': .215, 'torso': .43, 'th': .27, 'sh': .27, 'ua': .22, 'fa': .21, 'sw': .185, 'length': 1.7, 'hairlen': .9, 'stache': 0, 'jaw': .95, 'sash_len': .75, 'eye': 1.02})
def ink_(c, where): return Ink(c, **{'bank': dict(light=(.45, -.85), shade='#5a1a5a', rim='#ffe6a0', rimk=.85), 'deep': dict(light=(-.25, -.97), shade='#1a2070', rim='#b0fff4', rimk=.8, shk=.5), 'naga': dict(light=(-.4, -.9), shade='#3a1470', rim='#ffc0dc', rimk=.8)}[where])
def shake(t, a, f=14): return V(noise1(t * f, 1), noise1(t * f, 2), 0) * a
def rope(ink, cam, J, who, k=1.):
    """Cords of creeper round the arms and body."""
    if k <= 0: return
    for y, w in ((.10, 1.0), (-.08, .98), (-.26, .92)):
        a = np.linspace(-1.75, 1.75, 17); P = [J['chest'] + J['TT'] @ V(math.sin(q) * (who.sw + .115) * w, y + .025 * math.sin(q * 2.2 + y * 20), math.cos(q) * .25) for q in a]; S = cam.many(P); ink.fill(ribbon(S[:, :2], np.full(17, .026) * S[:, 2]), '#5a9a4a', S[8, 2] * .05); [ink.c.drawLine(float(S[i, 0] - S[i, 2] * .012), float(S[i, 1] - S[i, 2] * .02), float(S[i, 0] + S[i, 2] * .012), float(S[i, 1] + S[i, 2] * .02), paint('#2a5a3a', .8, stroke=S[i, 2] * .008)) for i in range(1, 17)]
def stand(x=0., z=0., yaw=0., h=.55, bob=0., w=.16, **k): r = rotY(yaw); return {**dict(hip=V(x, h - bob, z), yaw=yaw, footL=V(x, .03, z) + r @ V(w, 0, .02), footR=V(x, .03, z) + r @ V(-w, 0, .02), head=(yaw, 0, 0)), **k}
def shadow(c, cam, x, z, r=.34, y=0., a=.3, col='#3a1452'): p = cam((x, y, z)); c.drawPath(oval(p[:2], r * p[2], r * p[2] * .22), paint(col, a, blur=p[2] * .03))
def tailpose(x, z, t, s=1, y=0., n=0): w = .06 * math.sin(t * 1.6 + n); return [V(x, y + .42, z), V(x - .06 * s, y + .14, z + .05), V(x + .28 * s, y + .10, z + .24), V(x + .62 * s + w, y + .13, z + .08), V(x + .5 * s + w, y + .22, z - .22), V(x + .1 * s + w * 2, y + .14, z - .4)]
def nag(x, z, t, yaw=0., n=0, y=0., h=.78, s=1, **k): b = .03 * math.sin(t * 2 + n); return {**dict(hip=V(x + b, y + h + b * .5, z), yaw=yaw, head=(yaw, 0, 0), tail=tailpose(x, z, t, s, y, n)), **k}
def fruit(c, p, r, col='#ffb02a'): c.drawCircle(float(p[0]), float(p[1]), float(r), paint(shader=rad((p[0] - r * .4, p[1] - r * .4), r * 1.7, (0, '#fff0a0'), (.4, col), (1, '#c8402a')))); c.drawPath(smooth([(p[0], p[1] - r), (p[0] + r * .5, p[1] - r * 1.6), (p[0] + r * .9, p[1] - r * 1.2)]), paint('#4aa84a'))

# ------------------------------------------------------------------ 1. thrown in
def sink(c, t, d):
    k = ease(t, .5, d); y = keys(t, (0, .95), (.42, .25), (.8, .05), (d, -.35), e=lambda x: 1 - (1 - x) ** 2); a = keys(t, (0, 2.5), (.5, 1.5), (d, .55)); deep(c, t + 2, k * .75); cam = Cam(V(.15 * math.sin(t), -.1 + .5 * k, 2.05 + 1.0 * ein(t, 1.2, d, 2)) + shake(t, .06 * (1 - cl(t / .7))), (0, .15 - .45 * ein(t, 1.4, d, 2), 0), 1.3, .10 - .16 * k); motes(c, cam, t, 40, (2, 3, 2)); ink = ink_(c, 'deep')
    q = np.random.default_rng(5)
    def foam(front):
        for i in range(70):
            b = q.uniform(-1, 1, 3); r = q.uniform(.012, .06); s = q.uniform(.6, 1.3); tt = t - .12 - .25 * q.uniform(); ok = (b[2] > 0) == front
            if tt > 0 and ok: p = cam(V(b[0] * (.35 + .3 * tt), .5 + b[1] * .8 - .6 * math.exp(-3 * tt) + tt * 1.15 * s + y * .3, b[2] * .4)); bubble(c, p, r * p[2], cl(2.2 - tt * .8))
    foam(False); T = rotZ(a) @ rotX(.25); hip = V(.12 * math.sin(t * .9), y - .1, 0) - T @ V(0, .2, 0); w = .1 * math.sin(t * 2)
    f = blend('sick', 'asleep', ease(t, 1.3, 2.2)); J = BHIM.draw(ink, cam, dict(hip=hip, tilt=T, yaw=.15, head=(.12, -.05, -a + .15 * math.sin(t * 1.3)), face=f, handL=('rel', .10, -.88, .30), handR=('rel', -.10, -.88, .30), elbowL=(.6, 0, -.3), elbowR=(-.6, 0, -.3), gripL='relax', gripR='relax', footL=('rel', .12 + w, -.93, .12), footR=('rel', -.10, -.88, -.18 - w), wind=(.1, 1.1, .2), gravity=-.2, hairwind=(.15 * math.sin(t * 2), .1), hairlift=.75), t); rope(ink, cam, J, BHIM); foam(True)
    h = cam(J['head'] + V(.05, .05, .2)); [bubble(c, (h[0] + 26 * math.sin(i * 3 + t * 4), h[1] - ((t * .9 + i * .23) % 1.4) * 520, 0), 9 + 8 * (i % 3), .9) for i in range(6) if t > .6]
    s0 = 1 - t / .3; s0 > 0 and c.drawPaint(paint('#e8fffa', .45 * s0))
# ------------------------------------------------------------------ 2. why: the tree
def treeshake(c, t, d):
    sh = keys(t, (0, 0), (1.55, 0), (1.7, 1), (2.7, 1), (2.9, .0)); fall = t - 2.35; pan = ease(t, 1.0, 1.7); cam = Cam(V(.1 + .1 * pan, 2.0 - .95 * pan, 2.35 + .85 * pan) + shake(t, .035 * sh, 18), (-.25 + .5 * pan, 1.98 - .98 * pan, 0), 1.3); bank(c, cam, t); ink = ink_(c, 'bank'); wob = .05 * sh * math.sin(t * 34)
    B = [cam(q) for q in ((.28, 0, -.1), (.22 + wob * .3, .8, -.1), (.12 + wob, 1.6, -.15), (.2 + wob * 1.5, 2.7, -.2))]; b = np.array(B); ink.fill(ribbon(curve(b[:, :2], 8), np.interp(np.linspace(0, 1, 25), [0, .15, .6, 1], [.27, .18, .14, .1]) * b[1, 2]), '#8a4a4a', b[1, 2] * .3); br = np.array([cam(q) for q in ((.12 + wob, 1.5, -.1), (-.25 + wob * 2, 1.62, 0), (-.85 + wob * 3, 1.72, 0))]); ink.fill(ribbon(curve(br[:, :2], 8), np.linspace(.09, .045, 17) * br[1, 2]), '#8a4a4a', br[1, 2] * .15)
    q = np.random.default_rng(3)
    for i in range(26): x, y, r = q.uniform(-1.3, 1.5), q.uniform(2.55, 3.5), q.uniform(.32, .5); p = cam((x + wob * 2 * q.uniform(.6, 1.4), y, -.3 + .2 * q.uniform())); r *= p[2]; c.drawCircle(float(p[0]), float(p[1]), float(r), paint(shader=rad((p[0] + r * .4, p[1] - r * .5), r * 1.7, (0, '#ff9a6a'), (.45, '#d8385a'), (1, '#7a1f5a'))))
    for i in range(12):
        x, y = q.uniform(-1.1, 1.2), q.uniform(2.3, 2.75); t0 = 1.75 + i * .09; g = max(0, t - t0); yy = y - 4.5 * g * g; bounce = 0
        if yy < .06: g1 = g - math.sqrt((y - .06) / 4.5); yy = .06 + max(0, .9 * g1 - 4.5 * g1 * g1); x += .35 * min(g1, .3) * (1 if i % 2 else -1)
        p = cam((x + (wob * 2 if g == 0 else 0), yy, .1 + .25 * (i % 3))); fruit(c, p, .062 * p[2])
    # the cousin on his branch, then not on his branch
    if fall < 0: J = KID.draw(ink, cam, dict(hip=V(-.42 + wob * 2, 1.78 + abs(wob), 0), yaw=-.15, lean=(-.05, -.12), head=(.1 + .1 * math.sin(t), .0, .06 + wob * 3), face=blend('smug', 'shock', ease(t, 1.62, 1.85)), handR=V(-.62, 2.22, .24) if t < 1.6 else V(-.95, 2.65 + wob, .1), handL=V(-.12, 1.76, .1) if t < 1.6 else V(.05, 2.6 - wob, .1), gripR='hold' if t < 1.6 else 'open', gripL='flat' if t < 1.6 else 'open', footL=V(-.28, 1.42, .3), footR=V(-.5, 1.38, .32), kneeL=(0, .6, 1), kneeR=(0, .6, 1), wind=(-.1, 0, -.1)), t); t < 1.6 and fruit(c, cam(J['haR'] + V(0, .06, .05)), .06 * cam(J['haR'])[2])
    else:
        y = max(.26, 1.78 - 4.9 * fall * fall); land = max(0, fall - .557); a = -min(1, fall / .5) * 2.75; sq = 1 - .3 * math.exp(-9 * land) * math.cos(22 * land) if land > 0 else 1.06; Z = .55; T = rotZ(a); hip = V(-.5, y + .42, Z); w = math.sin(t * 9) * (.12 if land > .1 else .3); shadow(c, cam, -.45, Z)
        KID.draw(ink, cam, dict(hip=hip, tilt=T, squash=sq, head=(.2, 0, -a - .35 if land == 0 else 2.6), face='shock' if land < .25 else 'sick', handL=('rel', .7, -.2, .3), handR=('rel', -.75, .1, .3), gripL='open', gripR='open', footL=V(-.62 + w, y + .95, Z + .1), footR=V(-.32 - w, y + .9, Z + .05), kneeL=(.3, 0, 1), kneeR=(-.3, 0, 1), wind=(0, .4, 0), hairlift=0), t); land > 0 and land < .4 and [c.drawCircle(float(cam((-.45 + s * (.2 + land * 1.6), .06 + .1 * i * land, Z))[0]), float(cam((0, .06 + .12 * i * land, Z))[1]), 34 * (1 - land * 2) + 6, paint('#ffd8a0', .7 * (1 - land * 2.5))) for s in (-1, 1) for i in range(4)]
    bx = 1.02; e = sh * .05 * math.sin(t * 34); shadow(c, cam, bx, .25); J = BHIM.draw(ink, cam, stand(bx, .3, -.75, bob=.05 * sh, lean=(.0, .18 + .1 * sh), head=(-.55 + .5 * ease(t, 2.95, 3.2), 0, .05), face='happy' if t < 1.55 else blend('angry', 'laugh', ease(t, 2.3, 2.7)) if t < 3.3 else 'laugh', handR=V(.5 + e, .86, .12), handL=V(.52 + e, .62, .28), gripL='open', gripR='open', wind=(.2, 0, 0)), t)
# ------------------------------------------------------------------ 3. the poison
def poison(c, t, d):
    push = back(t, 1.9, 2.35); cam = Cam((0, 1.12, 1.42 - .10 * ease(t, 0, d)), (0, 1.02, 0), 1.3, -.03); bank(c, cam, t + 5); ink = ink_(c, 'bank'); eye = keys(t, (0, 0), (1.35, 0), (1.45, -.5), (1.65, -.5), (1.72, .5), (1.9, .5), (2., 0)); drip = cl(t, .25, 1.25)
    f = blend('sly', dict(MOOD['laugh'], bh=.7), ease(t, 1.95, 2.15)); f = {**f}; hb = V(0, .76 + .012 * math.sin(t * 3), .30) + V(.02, .10, .22) * push
    J = KID.draw(ink, cam, stand(0, 0, 0, h=.57, head=(eye, -.16 + .16 * ease(t, 1.3, 1.5), .10 * math.sin(t * 1.5)), face=f, shrugL=(0, .03, 0), shrugR=(0, .03, 0), handL=hb + V(.17, -.03, 0), handR=V(-.20, 1.08, .30) if t < 1.3 else lerp(V(-.20, 1.08, .30), hb + V(-.19, -.03, 0), ease(t, 1.3, 1.6)), gripL='hold', gripR='hold', elbowL=(1, -.4, -.2), elbowR=(-1, -.3, -.2)), t)
    p = cam(hb); s = p[2]; gl = ease(t, .5, 1.1) * (1 - .55 * ease(t, 1.9, 2.3)); plate(ink, p[:2], s * .25)
    for x, y in ((-.11, -.05), (.11, -.05), (0, -.06), (-.055, -.13), (.055, -.13)): laddu(c, (p[0] + x * s, p[1] + y * s), s * .056, gl)
    if t < 1.55:
        h = cam(J['haR'] + V(.02, .03, .05)); r = h[2] * .045; c.save(); c.translate(float(h[0]), float(h[1])); c.rotate(118 * ease(t, .0, .3) - 60 * ease(t, 1.2, 1.4)); ink.fill(smooth([(-r * .35, -r * 2.4), (r * .35, -r * 2.4), (r * .4, -r * 1.2), (r * 1.2, 0), (r * .9, r * 1.2), (-r * .9, r * 1.2), (-r * 1.2, 0), (-r * .4, -r * 1.2)]), '#6adf3a', r * 2); c.restore(); glow(c, h, r * 5, '#8aff5a', .6)
        for i in range(4): u = (t - .3 - i * .25) / .28; x, y0, y1 = h[0] + r * 2.2, h[1] + r * 1.2, p[1] - s * .18; 0 < u < 1 and (c.drawPath(oval((x + (p[0] - x) * u, y0 + (y1 - y0) * u * u), s * .012, s * .02), paint('#9aff4a')), glow(c, (x + (p[0] - x) * u, y0 + (y1 - y0) * u * u), s * .06, '#8aff5a', .8))
    if t > 2.1: k = (t - 2.1) / .5; q = cam(J['head'] + V(.045, -.115, .22)); k < 1 and [c.drawPath(poly([(q[0] + math.cos(a) * 60 * m * k, q[1] + math.sin(a) * 60 * m * k) for a, m in ((o, 1), (o + .12, .3), (o + math.pi / 2, 1), (o + math.pi / 2 + .12, .3), (o + math.pi, 1), (o + math.pi + .12, .3), (o + 1.5 * math.pi, 1), (o + 1.5 * math.pi + .12, .3))]), paint('#fffbe0', 1 - k)) for o in (.0,)]
# ------------------------------------------------------------------ 4. he could never say no to food
def feast(c, t, d):
    drop = t - 2.75; cam = Cam(V(0, 1.0, 2.05 + .3 * ease(t, 0, 2)) + shake(t, .03 * (drop > .45) * math.exp(-6 * max(0, drop - .45))), (0, .92, 0), 1.25); bank(c, cam, t + 9); ink = ink_(c, 'bank'); n = int(cl(t, 0, 2.35) * 7) ; r = .23
    kid = lambda: KID.draw(ink, cam, stand(-.62, -.5, .45, h=.57, head=(.55, -.05 * (n > 8), -.05), face=blend('happy', 'shock', ease(t, .6, 1.2)) if drop < .5 else blend('shock', 'sly', ease(drop, .6, .9)), handL=V(-.35, 1.0, -.2) if drop < .5 else V(-.5, .92, -.18), handR=V(-.9, .8 + .12 * ease(t, .8, 1.1), -.25) if drop < .5 else V(-.6, .95, -.18), gripL='open' if drop < .5 else 'relax', gripR='open'), t); kid()
    for i in range(n): y = .02 + i * .062; w = .02 * math.sin(i * 1.3) * (1 + i * .12) + .012 * math.sin(t * 6 + i * .3) * i / 10; q = cam((.72 + w, y, .15)); g = t * 7 - i; plate(ink, (q[0], q[1] - (1 - back(g / 1.2)) * 90 if g < 1.2 else q[1]), r * q[2] * (.95 if i % 2 else 1), ('#ffc848', '#e8763a', '#3aa8c0')[i % 3], .2)
    ch = math.sin(t * 26); go = drop < 0; a = ein(drop, .05, .5, 2) * 1.5; T = rotZ(-a) if drop > 0 else np.eye(3); hipy = .55 - .33 * ein(drop, .05, .5, 2); fy = .03 + .1 * ein(drop, .2, .5); L = V(-.12 + .1 * math.sin(t * 13), 1.12 + .1 * math.cos(t * 13), .36); Rr = V(-.08 - .1 * math.sin(t * 13 + 3), 1.12 + .1 * math.cos(t * 13 + 3), .36)
    fc = {**MOOD['laugh'], 'mo': .55 + .45 * ch, 'lid': .5, 'cheek': 1.} if t < 2.25 else blend('happy', 'sick', ease(t, 2.3, 2.55)) if go else 'sick' if drop < .5 else 'asleep'; shadow(c, cam, .05, .2)
    if go: pz = stand(.02, .2, .1, head=(.05, -.05 + .04 * ch * (t < 2.25), .0 if t < 2.3 else .12 * math.sin(t * 9)), face=fc, squash=1 + .02 * ch * (t < 2.25), handL=L + V(.26, 0, .1) if t < 2.2 else V(.2, .72, .42), handR=Rr + V(-.1, 0, .1) if t < 2.2 else V(-.12, .72, .42), gripL='hold' if t < 2.2 else 'flat', gripR='hold' if t < 2.2 else 'flat')
    else: pz = dict(hip=V(.02 + .2 * a / 1.5, hipy, .2), tilt=T, yaw=.1, head=(.05, 0, a), face=fc, handL=('rel', .25, -.9, .1), handR=('rel', -.25, -.9, .1), footL=V(.12 - .1 * a, fy, .2), footR=V(-.16 - .1 * a, fy + .1 * a, .2))
    J = BHIM.draw(ink, cam, pz, t)
    if t < 2.2:
        m = cam(J['head'] + V(0, -.09, .25))
        for i in range(9): u = (t * 2.6 + i / 9) % 1; s = -1 if i % 2 else 1; a0 = V(m[0] + s * (420 + 60 * (i % 3)), m[1] + 330); q = lerp(a0, m[:2], u); q[1] -= 420 * u * (1 - u); laddu(c, q, 30 * (1 - .35 * u), .0) if i % 3 else fruit(c, q, 30 * (1 - .3 * u))
        g = np.random.default_rng(int(t * 24)); [c.drawCircle(float(m[0] + g.uniform(-150, 150)), float(m[1] + g.uniform(-60, 120)), float(g.uniform(3, 9)), paint(('#ffc848', '#ff8a3a')[i % 2])) for i in range(12)]
    if go and t > 2.3: h = cam(J['head'] + V(0, .1, .2)); [c.drawPath(smooth([(h[0] - 110 + i * 110 + 16 * math.sin(v * 7 + t * 6), h[1] - 210 - v * 110) for v in np.linspace(0, 1, 6)], False), paint('#9aff5a', .8, stroke=10)) for i in range(3)]
# ------------------------------------------------------------------ 5. the city
def reveal(c, t, d):
    k = ease(t, 0, d); cam = Cam((1.2 - 1.2 * k, 9.8 - 5.6 * k, 5 + 5.0 * k), (0, 11.5 - 3.6 * k, -34), 1.62 - .3 * k, .07 * (1 - k)); nagaloka(c, cam, t); garden(c, cam, t); motes(c, cam, t, 70, (7, 5, 8), (0, 5, -4)); bubbles(c, cam, t, 50, (5, 6, 6), (0, 5, -2), size=.07); ink = ink_(c, 'naga')
    for i, (x, y, z, col) in enumerate(((-4.2, 6.6, -9, '#e0523a'), (4.6, 8.2, -11, '#3ac0a0'), (-2.6, 10.6, -14, '#f0b030'))): P = [V(x + (1 if i % 2 else -1) * (-t * 1.2 + j * .55), y + .35 * math.sin(j * .75 - t * 3 + i), z) for j in range(9)][::-1]; snake(ink, cam, P, col, '#ffe6b0', .2, 0, t)
    y = 11.5 - 6.2 * ease(t, -.6, d); T = rotZ(.5 + .15 * math.sin(t)) @ rotX(.3); p = cam((0, y, 2.6)); glow(c, p, 260, '#fff0b0', .5); J = BHIM.draw(ink, cam, dict(hip=V(0, y, 2.6), tilt=T, yaw=.3, head=(.2, 0, -.4), face='asleep', handL=('rel', .1, -.88, .3), handR=('rel', -.1, -.88, .3), footL=('rel', .12, -.93, .12), footR=('rel', -.1, -.88, -.18), wind=(.1, 1.1, .2), gravity=-.2, hairlift=.8), t); rope(ink, cam, J, BHIM)
# ------------------------------------------------------------------ 6. bitten
BX = [(-1, -.35), (1, -.3), (-1, .35), (1, .4), (-.75, -1), (.7, -1), (-.55, 1), (.6, 1)]
def bite(c, t, d):
    cam = Cam(V(0, 1.3, 2.5 - .35 * ease(t, 0, d)) + shake(t, .02 * (1.5 < t < 2.3)), (0, 1.12, 0), 1.25, .03 * math.sin(t)); nagaloka(c, cam, t + 4); garden(c, cam, t); ink = ink_(c, 'naga')
    for i, (x, z, n) in enumerate(((-1.0, -1.1, 0), (1.0, -1.2, 2), (0, -1.5, 1))): NAGAS[n].draw(ink, cam, nag(x, z, t, -.4 * x, i, h=1.05, face='angry', flare=1 + math.sin(t * 5), handL=V(x + .4, 1.75 + .1 * math.sin(t * 6 + i), z + .35), handR=V(x - .4, 1.75 + .1 * math.cos(t * 6 + i), z + .35), gripL='claw', gripR='claw', s=1 if x < 0 else -1), t)
    T = rotZ(.35 + .04 * math.sin(t * 2)) @ rotX(-.12); j = .02 * math.sin(t * 40) * (1.4 < t < 2.4); hip = V(.12 + j, .82 + .04 * math.sin(t * 1.4), .1); J = BHIM.draw(ink, cam, dict(hip=hip, tilt=T, yaw=0, head=(.05, 0, -.42), face='asleep', handL=('rel', .1, -.88, .3), handR=('rel', -.1, -.88, .3), elbowL=(.6, 0, -.3), elbowR=(-.6, 0, -.3), footL=('rel', .14, -.93, .1), footR=('rel', -.14, -.93, .02), wind=(.3, .5, .1), gravity=.2, hairlift=.45), t); rope(ink, cam, J, BHIM)
    tg = [J['elR'], J['elL'], J['knR'], J['knL'], J['foR'], J['foL'], J['shR'] + V(0, .06, 0), J['shL'] + V(0, .06, 0)]; col = ['#e0523a', '#12a08a', '#f0a81e', '#3a7ae0', '#c83a8a', '#5ab03a', '#8a50d8', '#e8783a']
    for i, ((bx, by), g) in enumerate(zip(BX, tg)):
        k = ein(t, .25 + i * .13, 1.0 + i * .13, 2); s = V(bx * 1.35, 1.12 + by * 1.55, .55); g = g + V(0, 0, .12); hd = lerp(s * .72 + g * .28 + V(0, .1 * math.sin(t * 5 + i), 0), g, k); n = np.cross(g - s, V(0, 0, 1)); n /= np.linalg.norm(n); P = [lerp(s, hd, u) + n * .13 * math.sin(u * 7 + t * (3 if k < 1 else 9) + i) * (1 - u) for u in np.linspace(0, 1, 7)]; snake(ink, cam, P, col[i], '#ffe6b0', .05, 1 - k if k < .99 else .12, t); k > .99 and glow(c, cam(g), 120, '#b06aff', .55 + .25 * math.sin(t * 12 + i))
    # the one that tries his chest
    u = t - 2.35
    if u > -.7: g = J['chest'] + J['TT'] @ V(-.02, .03, .27); s = V(1.0, 2.6, .9); k = ein(u, -.7, 0, 2) - .38 * back(u, 0, .35) * (u > 0); hd = lerp(s, g, max(0, k)); P = [lerp(s, hd, v) + V(.12 * math.sin(v * 6 + t * 4) * (1 - v), 0, 0) for v in np.linspace(0, 1, 7)]; snake(ink, cam, P, '#ffcf2a', '#c8562a', .062, 1 if u < .0 else .5 + .4 * math.sin(t * 40), t); q = cam(g); burst(c, q, 150, u / .4, '#fffbe0', 10)
    if 0 < (t - 2.35) < 1.5: [c.drawPath(poly([(x, y), (x + 13 * math.cos(o), y + 13 * math.sin(o)), (x + 42 * math.cos(o + 1.4), y + 42 * math.sin(o + 1.4))]), paint('#fffdf0')) for s in (-1, 1) for x, y, o in ((q[0] + s * 190 * u, q[1] - 420 * u + 900 * u * u, t * 12 * s),)]
# ------------------------------------------------------------------ 7. the venom undoes the poison; he wakes
def wake(c, t, d):
    op = 1.75; b = t - op; z = 1.15 - .12 * ease(t, 0, op) + .9 * back(b, .0, .35) * (b > 0); cam = Cam(V(0, 1.35, z) + shake(t, .05 * (b > 0) * math.exp(-3 * max(0, b)) + .008 * ease(t, .8, op)), (0, 1.32 - .12 * (b > 0) * ease(b, 0, .3), 0), 1.25); nagaloka(c, cam, t + 8); ink = ink_(c, 'naga'); hip = V(0, .55, 0) + V(0, .1, 0); f = {**MOOD['asleep']} if b < 0 else blend(MOOD['shock'], 'roar', ease(b, .15, .35))
    if b < 0: arms = dict(handL=('rel', .1, -.88, .3), handR=('rel', -.1, -.88, .3), elbowL=(.6, 0, -.3), elbowR=(-.6, 0, -.3))
    else: k = back(b, .12, .4); arms = dict(handL=lerp(V(.32, .75, .3), V(.62, 1.5, .1), k), handR=lerp(V(-.32, .75, .3), V(-.62, 1.5, .1), k), gripL='fist', gripR='fist')
    q = cam((0, 1.2, -.2)); b > 0 and glow(c, q, 1100, '#ffd86a', .8 * math.exp(-1.2 * b) + .25); J = BHIM.draw(ink, cam, dict(hip=hip, yaw=0, head=(0, .10 * (1 - ease(b, 0, .2)), .22 * (1 - ease(b, 0, .1)) + .05), face=f, footL=V(.2, .15, .1), footR=V(-.2, .15, .1), wind=(.4, .5, -.2), hairlift=.35 + .4 * ease(b, 0, .3), **arms), t)
    # green poison and violet venom meet in his veins and turn to gold
    m = ease(t, .55, 1.35); H_ = J['head']
    if b < .1:
        for s, col in ((-1, '#8aff4a'), (1, '#c05aff')):
            for i in range(5): a = [V(s * .30, -.02 + i * .075 - .15, .16), V(s * .20, .02 + i * .05 - .1, .23), V(s * .10, .0 + i * .045 - .09, .25), V(s * .015, .02 + i * .03 - .06, .26)]; n = 2 + int(19 * cl(t / .7)); S = cam.many(curve([H_ + q for q in a], 7)[:n]); cc = mix(col, '#ffe06a', m); len(S) > 1 and (c.drawPath(poly(S, False), paint(cc, .45, stroke=20, blur=10, mode='Screen')), c.drawPath(poly(S, False), paint(lite(cc, .4), .85, stroke=5)))
        glow(c, cam(H_ + V(0, 0, .2)), 520 * m + 60, '#ffe48a', .75 * m)
    if b < 0: rope(ink, cam, J, BHIM)
    elif b < 1: g = np.random.default_rng(4); [ink.fill(ribbon(curve([p0, p0 + V(math.cos(o), math.sin(o)) * 34, p0 + V(math.cos(o + .7), math.sin(o + .7)) * 74], 4), np.full(9, 11.)), '#5a9a4a', 20) for i in range(16) for a, v, o in ((g.uniform(0, TAU), g.uniform(700, 1700), g.uniform(0, 6) + t * 9),) for p0 in (V(540 + math.cos(a) * (120 + v * b), 1150 + math.sin(a) * (80 + v * b) + 900 * b * b),)]; burst(c, cam(J['chest']), 420, b / .55, '#ffe9a0', 22)
# ------------------------------------------------------------------ 8. the fight
def fight(c, t, d):
    a = t * 9.5; cam = Cam(V(.5 * math.sin(t * .8), 1.0, 2.95) + shake(t, .035, 11), (0, 1.22, 0), 1.15, .06 * math.sin(t * 2)); nagaloka(c, cam, t + 12); garden(c, cam, t); motes(c, cam, t, 30); ink = ink_(c, 'naga'); hx_ = V(.04 * math.cos(a), 1.72, .04 * math.sin(a))
    P = [hx_ + V(math.cos(a - u * 1.1) * 1.25 * u, .10 + .10 * math.sin(u * 5 + a) + u * (.22 + .30 * math.sin(a - u * 1.1)), -math.sin(a - u * 1.1) * 1.25 * u) for u in np.linspace(0, 1, 8)]; far = P[-1][2] < 0
    def lasso(): snake(ink, cam, P, '#f0a81e', '#fff0b0', .10, .9, t); [c.drawPath(smooth([cam(hx_ + V(math.cos(a - o - u) * R_, .1 + .22 + .30 * math.sin(a - o - u), -math.sin(a - o - u) * R_))[:2] for u in np.linspace(.15, 1.1, 8)], False), paint('#ffffff', .28, stroke=7)) for o, R_ in ((.5, 1.2), (.7, 1.0))]
    def flying(k, side, n, lift): x = side * (.75 + 3.4 * k); y = 1.0 + lift * k - 1.2 * k * k; o = k * 9 * side; T = rotZ(o); hip = V(x, y, -.25 + .9 * k); NAGAS[n].draw(ink, cam, dict(hip=hip, tilt=T, yaw=0, head=(0, 0, -o), face='shock', handL=('rel', .8, .5, .2), handR=('rel', -.8, .5, .2), gripL='open', gripR='open', tail=[hip + T @ V(*q) for q in ((0, -.3, 0), (.15, -.6, 0), (-.1, -.9, 0), (.25, -1.2, 0))]), t)
    if far: lasso()
    for i, (side, n, t0) in enumerate(((1, 0, .35), (-1, 2, .7), (1, 4, 1.05), (-1, 3, 1.4), (1, 5, 1.75))):
        k = (t - t0) / .62; x = side * (.95 + .9 * (1 - ease(t, t0 - .5, t0 - .05)))
        if k < 0 and t > t0 - .5: NAGAS[n].draw(ink, cam, nag(x, -.45, t, -side * .9, i, face='angry', handL=V(x - side * .45, 1.3, -.1), handR=V(x - side * .4, 1.1, .0), gripL='claw', gripR='claw', s=side), t)
        elif 0 <= k < 1: flying(k, side, n, 1.5); burst(c, cam((side * .8, 1.25, 0)), 260, k * 1.6, '#fff0a0', 12, i)
    shadow(c, cam, 0, 0); s = math.sin(a); J = BHIM.draw(ink, cam, stand(0, 0, .25 * s, bob=.05, w=.24, lean=(.06 * s, .05), head=(.35 * math.cos(a), .1, -.08 * s), face=blend('laugh', 'roar', .5 + .5 * s), handR=hx_ + V(-.03, -.02, .05), handL=hx_ + V(.05, -.08, .05), gripL='fist', gripR='fist', wind=(.8 * math.cos(a), .3, .5)), t)
    if not far: lasso()
def knot(c, t, d):
    cam = Cam((.12, 1.05, 2.15 - .2 * ease(t, 0, d)), (.12, .95, 0), 1.3); nagaloka(c, cam, t + 16); garden(c, cam, t); ink = ink_(c, 'naga'); tw = cl(t, 0, d); look = ease(t, .35, .6)
    o = .02 * math.sin(t * 5); K = V(.52, .86 + o, .3); tail = [V(-.1, .42, 0), V(-.05, .14, .1), V(.3, .12, .3), V(.55, .4, .3), K + V(.0, -.1, 0), K + V(-.17, .1, .06), K + V(.02, .22, -.02), K + V(.19, .08, .02), K + V(.02, -.05, .10), K + V(-.16, .0, .0), K + V(-.02, .13, .12), K + V(.12, .34, .06), K + V(.05, .52 + .05 * math.sin(t * 20), .0)]
    NAGAS[1].draw(ink, cam, dict(hip=V(-.12, .78, 0), yaw=.25, head=(.15 + .5 * look, .0 - .2 * look, .12 * look), face=blend('shock', 'worry', ease(t, .7, 1.0)), handR=V(-.3, .9 + .1 * look, .3), handL=V(.3, .95, .32), gripL='point', gripR='open', tail=tail), t)
    x = keys(t, (0, 2.), (.75, 2.), (1.05, .78), e=lambda x: x); q = V(.0, 0, -.6);
    for i in range(3): p = cam((-.15 + .24 * math.cos(t * 5 + i * 2.1), 1.72 + .05 * math.sin(t * 5 + i * 2.1), .24 * math.sin(t * 5 + i * 2.1))); s = 20; c.drawPath(poly([(p[0] + math.cos(j * math.pi / 5 + t * 3) * s * (1 if j % 2 else .45), p[1] + math.sin(j * math.pi / 5 + t * 3) * s * (1 if j % 2 else .45)) for j in range(10)]), paint('#ffe06a'))
# ------------------------------------------------------------------ 9. family
def peer(c, t, d):
    hug = t - 3.2; cam = Cam((0 - .05 * hug * (hug > 0), 1.18, 2.0 + .35 * ease(hug, 0, .4)), (0, 1.12, 0), 1.3); nagaloka(c, cam, t + 20); garden(c, cam, t); motes(c, cam, t, 50, (2, 2, 2), (0, 1, 0)); ink = ink_(c, 'naga'); come = eout(t, .15, .75); rec = ease(t, 2.1, 2.45)
    if hug < 0:
        ax = .95 - .78 * come + .06 * rec; f = blend({**MOOD['calm'], 'lid': .55, 'bh': -.1, 'ba': .3}, 'awe', rec); J = ARYAKA.draw(ink, cam, dict(hip=V(ax + .1, .80 + .02 * math.sin(t * 2), -.05), yaw=-.95, lean=(0, .34 - .25 * rec), head=(-1.0 + .12 * math.sin(t * 5) * (1 - rec), .05, .10 * math.sin(t * 2.2) * (1 - rec)), face=f, handR=V(ax - .02, .92 + .35 * rec, .42), handL=V(ax + .3, .8 + .5 * rec, .3), gripR='open', gripL='open', tail=tailpose(ax + .15, -.1, t, 1)), t)
        BHIM.draw(ink, cam, stand(-.36 - .03 * come, 0, .95, lean=(0, -.12 * come), head=(1.0, .03, 0), face=blend('angry', 'worry', ease(t, .6, .95)) if t < 2.5 else blend('worry', 'calm', ease(t, 2.5, 2.8)), handL=V(-.12, 1.02, .16) if t < 2.3 else V(-.2, .78, .2), handR=V(-.32, 1.0, .36) if t < 2.3 else V(-.45, .72, .3), gripL='fist', gripR='fist'), t)
    else:
        k = back(hug, 0, .28); y = .27 * k; rock = .06 * math.sin(hug * 7) * k; J = ARYAKA.draw(ink, cam, dict(hip=V(.16 + rock, .80, -.2), yaw=-.35, head=(-.3, .05, .22 + rock), face='laugh' if hug < .9 else 'kind', handR=V(-.33, .70 + y, .30), handL=V(.30, .66 + y, .32), elbowR=(-1, -1, .4), tail=[V(.2, .42, -.2), V(.35, .12, .0), V(.1, .10, .35), V(-.4, .14, .3), V(-.55, .3, -.05)]), t); sq = 1 - .10 * math.exp(-3 * hug) * math.cos(16 * hug)
        BHIM.draw(ink, cam, dict(hip=V(-.10 + rock, .53 + y, .10), yaw=.2, squash=sq, head=(.1, 0, -.12 - rock), face=blend('shock', 'happy', ease(hug, .5, .85)), handL=V(.32, .98 + y, .22) if hug < .5 else V(.30, .72 + y, .2), handR=V(-.52, .95 + y, .2) if hug < .5 else V(-.40, .62 + y, .2), gripR='open', gripL='flat', footL=V(.02 + rock * 2, .06 + y, .2), footR=V(-.24 + rock * 2.5, .04 + y, .2)), t)
        for sd in ('L', 'R'): ARYAKA.arm(ink, cam, J, sd, dict(gripL='flat', gripR='flat', camyaw=0, yaw=0)) if sd == 'R' else None
        for i in range(8): u = (hug * .7 + i / 8) % 1; glow(c, (540 + math.sin(i * 2.4) * 420, 1050 - u * 900), 34, ('#ffd86a', '#ff9ac0')[i % 2], .9 * math.sin(math.pi * u))
# ------------------------------------------------------------------ 10. eight jars
DR = [(.55, 1.55), (1.75, 2.45), (2.6, 3.15), (3.25, 3.7), (3.78, 4.18), (4.25, 4.6), (4.66, 4.96), (5.02, 5.32)]
def jars(c, t, d):
    n = sum(t > b for _, b in DR); cur = next(((i, (t - a) / (b - a)) for i, (a, b) in enumerate(DR) if a <= t <= b), None); pw = cl((n + (cur[1] if cur else 0)) / 8); burp = t - 6.2; cam = Cam(V(0, 1.28, 2.75 - .5 * ease(t, 1.5, 5.3)) + shake(t, .012 * pw * (burp < 0)), (0, 1.1 + .05 * pw, 0), 1.25); nagaloka(c, cam, t + 26); garden(c, cam, t); ink = ink_(c, 'naga'); mo = pw ** .8
    for who, x, z, s, i in ((VASUKI, 0, -1.5, 1, 0), (NAGAS[0], -1.05, -1.0, 1, 1), (NAGAS[4], 1.1, -1.05, -1, 2), (NAGAS[1], -.72, -.5, 1, 3), (ARYAKA, .8, -.45, -1, 4)):
        proud = who is ARYAKA; f = blend('calm' if not proud else 'happy', {**MOOD['shock'], 'mo': .35 + .95 * mo}, mo) if not proud or mo < .5 else blend('happy', {**MOOD['shock'], 'mo': 1.1}, ease(mo, .5, .9)); y = .95 if who is VASUKI else 0; up = ease(mo, .7, 1.) * (i in (1, 2)); who.draw(ink, cam, nag(x, z, t, -.35 * x, i, y=y * .45, h=.85 if i else .95, s=-s if x > 0 else s, face=f, head=(-.35 * x, -.02, .05 * math.sin(t * 1.4 + i)), handL=V(x + .3, .9 + y * .45 + .75 * up, z + .3), handR=V(x - .3, .9 + y * .45 + .75 * up, z + .3), gripL='open' if up else 'relax', gripR='open' if up else 'relax'), t)
    p0 = cam((0, 1.0, 0)); glow(c, p0, 300 + 620 * pw, '#ffe27a', .15 + .6 * pw); shadow(c, cam, 0, .3)
    done = [((-.58, .10, .62), 1.35), ((-.84, .10, .5), -1.5), ((.62, .10, .62), 1.5), ((-.72, .27, .55), .2), ((.86, .10, .5), 0.), ((.73, .28, .55), -1.4), ((-.42, .10, .8), 2.9), ((.46, .10, .82), 1.2)]
    for i in range(n):
        u = cl((t - DR[i][1]) / .4); (x, y, z), ro = done[i]; a = V(.2, 1.2, .4); q = lerp(a, V(x, y, z), u) + V(0, .5 * u * (1 - u) * 2, 0); p = cam(q); pot(ink, p, .115 * p[2], g=.1, rot=ro + (1 - u) * 8, liquid='#3a4a8a')
    fat = 1 + .0 * pw; bur = 0 < burp < .5
    if cur: i, u = cur; tip = ease(u, .12, .45) * (1 - ease(u, .9, 1)); J = BHIM.draw(ink, cam, stand(0, .3, 0, lean=(0, -.16 * tip), head=(0, .42 * tip, 0), face={**MOOD['happy'], 'lid': .9 * tip, 'mo': .5 * tip}, handL=V(.17, 1.05 + .16 * tip, .62), handR=V(-.17, 1.05 + .16 * tip, .62), gripL='hold', gripR='hold', wind=(.3 * pw, .4 * pw, 0), hairlift=.5 * pw), t); p = cam(V(0, 1.02 + .26 * tip, .68)); pot(ink, p, .15 * p[2], rot=0 if tip < .02 else 0, g=1); q = cam(J['neck'] + V(0, .02, .2)); tip > .5 and (glow(c, (q[0], q[1] + 60 + 90 * math.sin(t * 22)), 90, '#7afff0', .8))
    elif burp > -.12:
        k = ease(burp, 0, .14) * (1 - ease(burp, .5, .75)); J = BHIM.draw(ink, cam, stand(0, .3, 0, lean=(0, -.12 + .22 * k), squash=1 + .06 * math.sin(burp * 40) * bur, head=(0, .02, 0), face=blend('smug', {**MOOD['shock'], 'mo': 1.1, 'lid': .5}, k), handL=V(.2, .74, .56), handR=V(-.2, .74, .56), gripL='flat', gripR='flat', wind=(.3, .4, 0), hairlift=.4 * k), t); burp > .05 and [bubble(c, (h[0] + (i - 1) * 60 * g, h[1] - 60 - g * 700 - i * 40), (40 + 190 * back(burp, .05, .6)) * (1 if i == 1 else .4), 1.) for h in (cam(J['head'] + V(0, -.05, .25)),) for g in (max(0, burp - .5),) for i in (0, 2, 1)]
    else: u = ease(t, 0, .4); J = BHIM.draw(ink, cam, stand(0, .3, 0, head=(.1 * math.sin(t * 5), .0, 0), face='happy' if n < 8 else 'smug', handL=V(.17, 1.0, .6) if n < 8 else V(.2, .74, .56), handR=V(-.17, 1.0, .6) if n < 8 else V(-.2, .74, .56), gripL='hold', gripR='hold', wind=(.3 * pw, .4 * pw, 0), hairlift=.4 * pw), t); n < 8 and (lambda p: pot(ink, p, .15 * p[2]))(cam(V(0, 1.02, .68)))
    for _, b in DR: burst(c, cam((0, 1.1, .3)), 300, (t - b) / .4, '#ffe48a', 14)
# ------------------------------------------------------------------ 11. home
def home(c, t, d):
    up = t - 1.35; land = t - 2.25; by = keys(t, (1.35, -.6), (1.8, 2.5), (2.25, .55), e=lambda x: x) if t < 1.8 else 2.5 - (2.5 - .55) * cl((t - 1.8) / .45) ** 2; pan = ease(t, 1.35, 1.7) * (1 - ease(t, 1.95, 2.25)); cam = Cam(V(0, 1.0 + .35 * pan, 2.45) + shake(t, .02 * ease(t, .6, 1.3) * (t < 1.4) + .10 * (land > 0) * math.exp(-5 * max(0, land))), (0, 1.02 + 1.0 * pan, 0), 1.25); bank(c, cam, t + 14); ink = ink_(c, 'bank'); w = cam((.38, 0, -9.6))
    g = ease(t, .35, 1.3) * (1 - ease(t, 2.2, 2.8)); g > 0 and (glow(c, w, 520 * g, '#fff0a0', .9 * g), [c.drawPath(oval(w[:2], 200 * u + 20, 22 * u + 3), paint('#fffbe0', (1 - u) * g, stroke=6)) for i in range(3) for u in ((t * 1.4 + i / 3) % 1,)]); splash(c, w, 330, up / 1.1, 2)
    def bh():
        if land < 0: z = lerp(-9.4, -.75, cl((t - 1.35) / .9) ** 1.3); x = lerp(.4, .52, cl((t - 1.35) / .9)); y = by + 1.6 * max(0, 1 - (t - 1.35) / .5) * 0; p = cam((x, y + .5, z)); glow(c, p, 330, '#ffe27a', .8); [c.drawPath(poly([(p[0] - 30 + i * 20, p[1] + 40), (p[0] - 26 + i * 20, p[1] + 500), (p[0] - 22 + i * 20, p[1] + 40)]), paint('#d8fbff', .6)) for i in range(4)]; BHIM.draw(ink, cam, dict(hip=V(x, y, z), yaw=0, head=(0, .05, 0), face='roar', handL=V(x + .3, y + 1.0, z + .1), handR=V(x - .35, y + .2, z + .1), gripL='fist', gripR='fist', footL=('rel', .2, -.95, 0), footR=('rel', -.2, -.7, .3), wind=(.1, -.9, 0), hairlift=.0), t)
        else: k = math.exp(-6 * land) * math.cos(12 * land); shadow(c, cam, .52, -.75); BHIM.draw(ink, cam, stand(.52, -.75, -.3, bob=.2 * k, w=.22, lean=(0, .2 * k), head=(-.55 * ease(land, .3, .5), .0, 0), face='smug', handL=V(.86, .76, -.62), handR=V(.2, .76, -.62), gripL='fist', gripR='fist', elbowL=(1, .2, -.4), elbowR=(-1, .2, -.4), wind=(.5, .1, 0)), t)
    if t > 1.35: bh()
    sc = land > .0; tr = .012 * math.sin(t * 50) * (land > .35); x = -.42; J = KID.draw(ink, cam, stand(x + tr, .1, .25, h=.57 - .12 * (land > 0) * math.exp(-8 * max(0, land)), head=(.12 + .06 * math.sin(t * 2) + .65 * ease(land, .35, .5), .0, .05), face=({**MOOD['smug'], 'mo': .25 + .25 * math.sin(t * 16)} if t < 1.35 else blend('smug', 'worry', ease(t, 1.35, 1.6)) if not sc else blend('worry', 'shock', ease(land, .3, .45))), handR=V(x - .16, 1.10 + .03 * math.sin(t * 16), .46) if land < .45 else V(x - .3, .98, .4), handL=V(x + .3, .72, .25) if land < .45 else V(x + .22, 1.02, .4), gripR='hold' if land < .45 else 'open', gripL='flat' if land < .45 else 'open', wind=(-.3 if up > 0 else .1, .2, .3)), t); q = cam(J['haR'] + V(.0, .07, .06)); land < .45 and laddu(c, q, .062 * q[2])
    if land >= .45: v = land - .45; y = max(.06, 1.12 - 4.9 * v * v); q = cam((x - .16 + .3 * max(0, v - .45), y, .55)); laddu(c, q, .062 * q[2])
    if 0 < land < .6: [c.drawCircle(float(cam((.52 + s * (.25 + land * 1.5), .06, -.7))[0]), float(cam((0, .06 + .14 * i * land, -.7))[1]), 46 * (1 - land) + 6, paint('#ffd8a0', .8 * (1 - land / .6))) for s in (-1, 1) for i in range(4)]
def hero(c, t, d):
    k = ease(t, 0, d); cam = Cam((.3 - .3 * k, .45, 2.0 - .25 * k), (0, .98, 0), 1.2, -.04 + .04 * k); bank(c, cam, t + 20, sun=True); ink = ink_(c, 'bank'); s = cam((0, 1.2, -3)); glow(c, s, 900, '#ffe27a', .7); [c.drawPath(poly([s[:2], s[:2] + V(math.cos(a - .05), math.sin(a - .05)) * 1900, s[:2] + V(math.cos(a + .05), math.sin(a + .05)) * 1900]), paint('#fff0b0', .16, mode='Screen')) for a in (i / 14 * TAU + t * .12 for i in range(14))]
    # the cousin tiptoes away behind him
    x = -.75 - .55 * ease(t, .5, d); st = math.sin(t * 9); KID.draw(ink, cam, dict(hip=V(x, .56 + .03 * abs(st), -1.1), yaw=-1.1, lean=(0, .12), head=(-1.1 + 1.5 * ease(t, 1.2, 1.4) * (1 - ease(t, 1.9, 2.1)), 0, 0), face='worry', footL=V(x + .16 * st, .03 + .12 * max(0, math.cos(t * 9)), -1.0), footR=V(x - .16 * st, .03 + .12 * max(0, -math.cos(t * 9)), -1.2), handL=V(x - .3, 1.05, -.85), handR=V(x - .25, 1.05, -1.2), gripL='relax', gripR='relax'), t)
    bitek = t - 1.7; e = ease(t, 1.1, 1.6) * (1 - ease(t, 2.1, 2.5)); J = BHIM.draw(ink, cam, stand(0, 0, .12, w=.21, head=(.1 - .1 * k, .06, .04), face=blend('smug', {**MOOD['laugh'], 'mo': 1.1}, e) if t < 1.75 else {**MOOD['happy'], 'mo': .28 + .28 * math.sin(t * 20), 'cheek': 1.} if t < d - 1.1 else blend('happy', 'laugh', ease(t, d - 1.1, d - .8)), handL=V(.36, .78, .16), gripL='fist', elbowL=(1, .2, -.5), handR=lerp(V(-.38, 1.22, .32), V(-.10, 1.08, .42), e), gripR='hold' if t < 2.1 else 'fist', wind=(.9, .25 + .1 * math.sin(t * 3), 0), hairwind=(.25 + .06 * math.sin(t * 5), .05)), t); q = cam(J['haR'] + V(0, .08, .05)); t < 1.8 and laddu(c, q, .075 * q[2]); motes(c, cam, t, 40, (1.6, 1.6, 1.2), (0, 1, 0), up=.4); 0 < bitek < .4 and burst(c, cam(J['head'] + V(-.03, -.1, .25)), 110, bitek / .4, '#ffc848', 9)
    t > d - .5 and c.drawPaint(paint('#fff0c0', .0 + .0 * t))
# ------------------------------------------------------------------ the running order: length, picture, spoken lines (which, when)
SHOTS = [(4.3, sink, [(0, .35)]), (4.3, treeshake, [(1, .1)]), (3.0, poison, []), (4.1, feast, []), (4.0, reveal, [(2, .3)]), (4.4, bite, [(3, .2)]), (3.2, wake, [(4, .1)]), (3.0, fight, []), (1.7, knot, []), (5.2, peer, [(5, .1)]), (7.4, jars, [(6, .1), (7, 5.0)]), (3.7, home, [(8, .1)]), (4.8, hero, [(9, .3)])]
START = np.cumsum([0] + [s[0] for s in SHOTS]); T = float(START[-1]); FPS = 24
def frame(c, t):
    i = min(int(np.searchsorted(START, t + 1e-6, 'right')) - 1, len(SHOTS) - 1); c.save(); SHOTS[i][1](c, t - START[i], SHOTS[i][0]); c.restore()
if __name__ == '__main__':
    a = sys.argv
    if a[1] == 'sheet':  # film.py sheet out.jpg t0 t1 count
        t0, t1, n = float(a[3]), float(a[4]), int(a[5]); cols = int(a[6]) if len(a) > 6 else 6; w = 1800 // cols; h = w * 16 // 9; S = skia.Surface(w * cols, h * -(-n // cols)); cc = S.getCanvas()
        for i in range(n): s = skia.Surface(W, H); frame(s.getCanvas(), t0 + (t1 - t0) * i / max(1, n - 1)); cc.drawImageRect(s.makeImageSnapshot(), skia.Rect.MakeXYWH(i % cols * w, i // cols * h, w - 3, h - 3), skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear))
        S.makeImageSnapshot().save(a[2], skia.kJPEG, 88)
    else:  # film.py frames dir part parts
        part, parts = int(a[3]), int(a[4]); os.makedirs(a[2], exist_ok=True); s = skia.Surface(W, H)
        for i in range(part, int(T * FPS), parts): s.getCanvas().clear(0); frame(s.getCanvas(), i / FPS); s.makeImageSnapshot().save(f'{a[2]}/f{i:05d}.jpg', skia.kJPEG, 97)
