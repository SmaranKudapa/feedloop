"""The war sample: "The Serpent Arrow" (Mahabharata, Karna Parva, the seventeenth day). Karna shoots the arrow he has kept for Arjuna, a serpent comes with it,
and Krishna presses the chariot into the earth, so that it takes the crown and not the head. Every shot has one idea of its own; the camera is never outside the fight.
    FILM=wide SAY=folder python3 studio.py films/karna.py sheet out.jpg 24 4

THE PLACE: both chariots race along +x. We ride with them, the field rolls past (s = metres driven). Arjuna's chariot runs at z = 0, Karna's at z = -7.
Karna's side has the sun behind it (he is the Sun's son), Arjuna's side the dark of the sky: so nobody ever wonders who is who."""
from studio import *
from land import *; from action import *
from scene import Body, put, crv, uni; X_, Y_ = V(1, 0, 0), V(0, 1, 0)
import scene, worlds; skip, P_ = scene.skip, lambda f: getattr(f, 'painted', f)
import music as mu

SPEED = 10.; AZ, KZ = 0., -7.; FLOOR = .72; MOOD_ = 'fire'
A_AT, K_AT = V(-.34, 0, AZ), V(-.34, 0, KZ); A_HEAD, K_HEAD = V(-.34, FLOOR + 1.36, AZ), V(-.34, FLOOR + 1.36, KZ)
BARE = copy.copy(WHO['arjuna']); BARE.crown = None                       # Arjuna once the crown is gone
SHALYA = person(dict(name='Shalya', skin='#a8744c', face=dict(eyes='almond', brows='bold', mustache='thick'), hair=dict(style='long', color='#8a8078'), crown=dict(type='mukut'), outfit=dict(lower='#4a3a5a', sash='#8a7aa8', armor='#a8a0a8'), jewelry=dict(necklace='collar', earrings=True, armbands=True)))
LIGHTK, LIGHTA = (-.3, -.9), (.7, -.7); LIBRARY = {}
FRONT = V(0, 0, 1)
def armies(c, cam, t, s, who='both', act='run', near=16., mood=MOOD_):
    """The two hosts on both sides of the race, running the same way or fighting."""
    for side, z0, z1, sd in (('evil', -30, -14.5, 1), ('good', 7.5, 24, 2)):
        if who in ('both', side): P = rows(-46, 46, z0, z1, 1.45, 1.9, seed=sd); P[:, 0] = wrap(P[:, 0], s - t * 3.4, 92.); legion(c, cam, P, side, t, mood, math.pi / 2, act, sd, near)
def reins(c, cam, hands, z, t):
    if skip(): return
    b = Body(); m = b.mat('#7a2a1e', shade=.2)
    for i in range(4): e = V(3.05, 1.62, z + (i - 1.5) * .62); h = hands[i // 2]; b.tube(crv([h, lerp(h, e, .5) - V(0, .12 + .04 * math.sin(t * 9 + i), 0), e], 5), .010, m, 5)
    put(c, cam, b, 0., t=t)
def bump(t, i=0.): return .022 * math.sin(t * 17 + i) + .014 * math.sin(t * 29 + i * 2)
def ride(c, cam, pen, t, s, z, who, pose, side='good', sink=0., dust=True, driver=None, drv={}):
    """One war chariot at full gallop with its archer and its driver. pose: made by archer()/stand() with y=y0(t, z)."""
    y = bump(t, z) - sink; k = dict(horses=4, hcol='#f6f0e4', flag='#e8862a', col='#d8a03a') if side == 'good' else dict(horses=4, hcol='#d8a868', flag='#7a1f26', col='#a83a2a'); chariot(c, cam, 0, z, 1, s, t, y=y, pole=1 if side == 'good' else -1, **k); H_ = (V(.92, FLOOR + 1.02, z + .20), V(.92, FLOOR + 1.02, z - .20)); q = {**stand(.34, z, 1.45, .70, y=y + FLOOR, w=.13), 'lean': (0, .16), 'handL': H_[1] + V(0, y, 0), 'handR': H_[0] + V(0, y, 0), 'gripL': 'fist', 'gripR': 'fist', 'head': (1.45, 0, 0), 'face': 'calm', 'ride': True, 'wind': (-.9, .15, 0), 'hairwind': (-.6, .1), **drv}
    reins(c, cam, [np.asarray(q['handR'], float), np.asarray(q['handL'], float)], z, t); together(pen, c, cam, [(driver or ('krishna' if side == 'good' else SHALYA), q), (who, {'ride': True, 'wind': (-1., .2, 0), 'hairwind': (-.7, .1), **pose})], t)
    dust and [trail3(c, cam, lambda i, n, w=w: V(-.3 - SPEED * (n - i), .10, z + w), t, 6, .62, .27, '#d0905a', '#6a3428', .024, .50, i_) for i_, w in enumerate((-.6, .6))]
def bowman(pen, t, z, aim, pull, face='angry', y=None, sink=0., x=-.34, **k):
    """The archer on the car, drawing at a place in metres."""
    y = bump(t, z) + FLOOR - sink if y is None else y; d = np.asarray(aim, float) - V(x, y + 1.25, z); return archer(pen, x, z, math.atan2(d[0], d[2]), pull, up=math.atan2(d[1], math.hypot(d[0], d[2])), y=y, t=t, face=face, **k)
def arrow_(c, cam, tip, u, L=.95, col='#c8321e', t=0., k=1.6):
    if skip(): return
    b = Body(); u = uni(np.asarray(u, float)); tip = np.asarray(tip, float); a = tip - u * L; w = uni(np.cross(u, V(.01, 1, .01))); v = np.cross(w, u); b.tube([a, tip], .0085 * k, b.mat('#8a5a2a'), 10); b.tube([tip - u * .03, tip + u * .03, tip + u * .15], [.010 * k, .030 * k, .001], b.mat('#e8eef8', shade=.35, gloss=.9), 14); f = b.mat(col); [b.ribbon([a + u * x for x in (0, .09, .22)], [d] * 3, [.045 * k, .042 * k, .008], .002, f) for d in (w, v)]; put(c, cam, b, cl(float(cam(tip - u * .3)[2]) * .005, 1.2, 6), t=t)

# ---------------------------------------------------------------- 0. two armies run into each other; we fall out of the sky between them
def field(c, t, d):
    cam = flight((t / d) ** 1.25, [(-34, 21, 30), (-19, 12, 19), (-8, 4.6, 9), (-1.5, 1.7, 3.2), (3.0, 1.15, -1.5)], [(2, 2, -10), (6, 1.5, -10), (9, 1.6, -9), (9, 1.7, -8), (12, 1.9, -8)], .86, [-.16, -.10, .10, .12, 0], .1); cam = quake(cam, t, .03 * ease(t, d * .6, d)); warfield(c, cam, t, MOOD_, 0, junk=.6, clear=0)
    g = 3.4 * t; P = rows(-44, 50, -36, -13, 1.35, 1.8, seed=1); P[:, 1] += g * .75; legion(c, cam, P, 'evil', t, MOOD_, 0., seed=1, near=15); Q = rows(-44, 50, 10, 30, 1.35, 1.8, seed=2); Q[:, 1] -= g * .75; Q = Q[np.hypot(Q[:, 0] - cam.p[0], Q[:, 1] - cam.p[2]) > 1.6]; legion(c, cam, Q, 'good', t, MOOD_, math.pi, seed=2, near=15)
    if not skip():
        for i, (x, z) in enumerate(((-7, -17), (12, -19), (27, -16))): elephant(c, cam, (x, 0, z + g * .7), 3.0, 1, g * .7, t + i, turn=-math.pi / 2)
    volley(c, cam, t - 1.0, (4, 1.5, -26), (4, 0, 16), 110, (24, 0, 6), 2.4, 11, 1.4, 3); where(c, ['Kurukshetra', 'the seventeenth day'], ease(t, .5, .9) * (1 - ease(t, d - .9, d - .5)))
# ---------------------------------------------------------------- 1. where they meet
def clash(c, t, d):
    hit = .92; u = ramp(t, (0, 1.), (hit, .22), (hit + .45, 1.)); g = 3.6 * (u - hit)
    def draw(c):
        cam = quake(Cam((.15 + .2 * t, .92, 2.15 - .25 * t), (.0, 1.30, -.6), .92, .07), t, .02 + .06 * math.exp(-max(0, t - hit) * 5) * (t > hit)); warfield(c, cam, u, MOOD_, 0, clear=3, crows=False)
        for sd, side, yaw in ((-1, 'evil', math.pi / 2), (1, 'good', -math.pi / 2)): P = np.array([(sd * (.62 + r * 1.5 + .3 * ((i * 7) % 3)) + sd * max(-3.4, -g if g < 0 else -min(g * .25, .10)) * 1., -.1 - i * 1.25 - .25 * (r % 2)) for r in range(9) for i in range(9)]); legion(c, cam, P[:12] if False else P, side, u, MOOD_, yaw, 'run' if g < 0 else 'strike', 3 + sd, 14.)
        k = (t - hit) / .7; sparks(c, cam, (.0, 1.35, -.1), k, 54, 1.7, seed=2); dustring(c, cam, (0, 0, -1.4), k, 2.0, .30, col='#d8905a', t=t); debris(c, cam, (0, 0, .4), k, 14, 1.3, 1.1, '#7a3a2c', .05, 4, t)
    i = strikes(t, hit); draw(c) if i is None else impact(c, draw, (W * .5, H * .42), 0, i)
# ---------------------------------------------------------------- 2. along a chariot, from the wheel up to the man
def wheel(c, t, d):
    s = 20 + SPEED * t; k = ease(t, .55, d); cam = move(t, (0, (-1.05, .42, 1.75), (.35, .52, 0), .78, .10), (.7, (-.55, .46, 1.75), (.8, .62, 0), .78, .06), (d, (1.35, 1.75, 2.15), (-.12, 1.88, 0), 1.02, -.03)); cam = quake(cam, t, .022); pen = Soft(c, LIGHTA)
    def draw(c): pen.c = c; warfield(c, cam, t, MOOD_, s, clear=3); armies(c, cam, t, s, 'evil'); ride(c, cam, pen, t, s, AZ, 'arjuna', bowman(pen, t, AZ, K_HEAD, back(t, 1.2, 1.8)), 'good'); streaks(c, cam, (-1, 0, 0), t, 40, 30)
    blur(c, draw, 60 * (1 - ease(t, 0, .22)), 0)
# ---------------------------------------------------------------- 3. Karna, with the sun behind him
def karna_in(c, t, d):
    s = 60 + SPEED * t; cam = quake(orbit(K_AT + V(.10, 1.90, 0), lerp(2.45, 1.12, ease(t, 0, 1.9)) - .04 * t, lerp(.75, -.10, ease(t, 0, d)), lerp(-.55, -.02, ease(t, 0, 1.2)), 1.04, .05 - .05 * t / d), t, .016); pen = Soft(c, LIGHTK); warfield(c, cam, t, MOOD_, s, clear=3, seed=1); armies(c, cam, t, s, 'evil', near=12.)
    ride(c, cam, pen, t, s, KZ, 'karna', {**stand(-.34, KZ, .25, y=FLOOR + bump(t, KZ), w=.16), 'handR': lerp(V(-.72, 1.70, KZ + .30), V(-.70, 2.25, KZ + .34), back(t, .25, .6)), 'gripR': 'fist', 'handL': V(.02, 1.62, KZ + .34), 'head': (.12, -.06, 0), 'face': blend('smug', 'angry', ease(t, .2, .6)), 'held': held(lambda J: bow(pen, J, 'L', k=.85), L=GRIP('bow'))}, 'evil'); streaks(c, cam, (-1, 0, 0), t, 40, 28, at=(0, 1.6, KZ)); name(c, 'Karna', ease(t, .3, .55) * (1 - ease(t, d - .6, d - .3)))
# ---------------------------------------------------------------- 4. Arjuna and Krishna, with the dark behind them
def arjuna_in(c, t, d):
    s = 95 + SPEED * t; up = back(t, 2.0, 2.45); cam = quake(orbit(A_AT + V(.12, 1.93, 0), lerp(2.0, 1.10, ease(t, 0, 1.8)) - .03 * t, math.pi + lerp(-.75, .16, ease(t, 0, d * .8)), lerp(.35, -.05, ease(t, 0, 1.6)), 1.04, -.05), t, .016); pen = Soft(c, LIGHTA); warfield(c, cam, t, MOOD_, s, clear=3, seed=2); armies(c, cam, t, s, 'good', near=12.); y = bump(t, 0)
    P = {**stand(-.34, 0, math.pi - .1, y=FLOOR + y, w=.16), 'handR': lerp(V(-.10, 1.66 + y, -.22), V(.16, 2.02 + y, -.30), up), 'gripR': 'fist', 'handL': lerp(V(-.80, 1.62 + y, -.26), V(-.86, 1.98 + y, -.34), up), 'head': (math.pi + .05, -.04, 0), 'face': blend('calm', 'angry', ease(t, .2, .7)), 'held': held(lambda J: bow(pen, J, 'L', k=.85), L=GRIP('bow'))}
    ride(c, cam, pen, t, s, AZ, 'arjuna', P, 'good', drv={'face': 'sly', 'head': (1.9 + .9 * ease(t, .8, 1.3), 0, 0)}); streaks(c, cam, (-1, 0, 0), t, 40, 28, at=(0, 1.6, 0)); name(c, 'Arjuna', ease(t, .3, .55) * (1 - ease(t, d - .6, d - .3)))
# ---------------------------------------------------------------- 5. the race: the camera is thrown from one to the other
SHOTS_AT = (.55, 1.25, 1.95, 2.65)
def race(c, t, d):
    s = 130 + SPEED * t; cam = quake(flight(t / d, [(5.8, 2.2, 1.3), (-.6, 3.0, 2.3), (-3.9, 1.5, .4), (-3.0, 1.9, -3.5), (.6, 4.3, -6.2), (3.2, 2.6, -10.2)], [(-1.4, 1.35, -3.4), (0, 1.5, -3.8), (.8, 1.6, -4.2), (1.8, 1.7, -3.5), (.5, 1.2, -3.0), (-.6, 1.5, -2.6)], [.84, .84, .82, .68, .78, .84], [.06, -.08, -.06, .12, .06, -.04], .1), t, .025); pen = Soft(c, LIGHTA)
    def draw(c):
        pen.c = c; warfield(c, cam, t, MOOD_, s, clear=3, seed=3); armies(c, cam, t, s, 'both'); hits = []
        for z, who, side, o, aim in ((KZ, 'karna', 'evil', .0, A_HEAD), (AZ, 'arjuna', 'good', .0, K_HEAD)):
            nx = min([a for a in SHOTS_AT if a + o >= t] or [9.]); ls = max([a for a in SHOTS_AT if a + o < t] or [-9.]); q = t - ls; pull = eout(q, .12, .52) if q < 3 else 1.; ride(c, cam, pen, t, s, z, who, bowman(pen, t, z, aim, pull if q > .1 else 0., nocked=q > .1), side)
        for j, a in enumerate(SHOTS_AT):
            q = (t - a) / .17; mid = V(-.34 + .5 * math.sin(j * 2.3), 2.0 + .25 * math.sin(j * 1.7), (AZ + KZ) / 2 + (-1) ** j * .7)
            if 0 < q < 1: [arrow_(c, cam, lerp(h + V(0, -.05, sg * 1.75), mid, q), uni(mid - h), t=t, col=k) for h, sg, k in ((A_HEAD, -1, '#2f6fb0'), (K_HEAD, 1, '#c8321e'))]
            boom(c, cam, mid, (t - a - .17) / .30, .9, seed=j); sparks(c, cam, mid, (t - a - .17) / .55, 46, 2.1, seed=j)
        streaks(c, cam, (-1, 0, 0), t, 60, 34, (10, 4, 8), (0, 1.6, -4))
    draw(c)
# ---------------------------------------------------------------- 6. we ride on an arrow, tip to tip
def tip(c, t, d):
    hit = 1.62; s = 175 + SPEED * .5 * t; u = ramp(t, (0, 1.), (.62, .055), (hit, .055)) / (.62 + .06 + (hit - .68) * .055 + .02); Z_a = lambda v: lerp(-.9, -3.40, v); Z_k = lambda v: lerp(-6.1, -3.64, v); y = 2.06; za, zk = Z_a(min(1, u)), Z_k(min(1, u)); slow = ease(t, .60, .85); cam = Cam(lerp(V(.20, y + .13, za + 1.22), V(.95, y + .10, -3.46), slow), lerp(V(-.02, y, za - 1.2), V(0, y, -3.52), slow), lerp(.80, 1.10, slow), lerp(.0, .10, slow)); cam = quake(cam, t, .010 * (1 - slow) + .05 * (t > hit)); pen = Soft(c, LIGHTK)
    def draw(c):
        pen.c = c; warfield(c, cam, t * (1 - slow * .9), MOOD_, s, clear=3, seed=4, crows=False); armies(c, cam, t * .5, s, 'evil', near=14.); ride(c, cam, pen, .5 + t * .1, s, KZ, 'karna', bowman(pen, .5, KZ, A_HEAD, 0., nocked=False), 'evil')
        if t < hit: arrow_(c, cam, (0, y, za), (0, 0, -1), 1.05, '#2f6fb0', t); arrow_(c, cam, (0, y, zk), (0, 0, 1), 1.05, '#c8321e', t)
        else:
            q = np.random.default_rng(3); k = (t - hit) / .8; boom(c, cam, (0, y, -3.52), k * 1.3, .8); sparks(c, cam, (0, y, -3.52), k, 90, 1.9, seed=8, size=1.4); b = Body(); m = b.mat('#8a5a2a')
            for i in range(26): v = uni(q.normal(size=3)); p = V(0, y, -3.52) + v * eout(k, 0, 1.2) * q.uniform(.4, 1.7); w = rotX(k * 9 + i) @ rotZ(i) @ V(0, .07, 0); b.tube([p - w, p + w], .012, m, 5)
            put(c, cam, b, 1.4, t=t)
        streaks(c, cam, (0, 0, 1), t, int(54 * (1 - slow)), 40, (3, 2.5, 9), (0, y, za - 3), ln=2.4)
    i = strikes(t, hit); p = (W * .5, H * .5); impact(c, draw, p, 1, 3 + i) if i is not None else zoom(c, draw, p, .16 * (1 - slow))
# ---------------------------------------------------------------- 7. the sky goes dark with arrows
def storm(c, t, d):
    s = 200 + SPEED * t; cam = quake(flight(t / d, [(-2.6, .75, 2.9), (-1.9, 1.5, 2.2), (-1.15, 1.95, 1.35)], [(.1, 2.9, -6), (.2, 3.9, -6), (.5, 4.3, -6)], [.80, .80, .76], [-.08, 0, .10], .2), t, .02); pen = Soft(c, LIGHTA); warfield(c, cam, t, MOOD_, s, clear=3, seed=5); armies(c, cam, t, s, 'evil', near=10.); sh = back(t, .55, 1.0)
    ride(c, cam, pen, t, s, AZ, 'arjuna', bowman(pen, t, AZ, V(-.4, 7.5, -9), eout((t * 3.2) % 1, 0, .7), sink=0.), 'good', drv={'head': (2.2, -.35, 0), 'face': 'worry'}); volley(c, cam, t + .35, (0, 2.0, -34), (0, 0, 1.5), 430, (20, 0, 8), 1.5, 9, 2.4, 5, size=1.7); volley(c, cam, t - .3, (-.3, 2.6, -1), (0, 9, -16), 40, (.3, .3, .1), .9, 1.5, 2.0, 6, size=1.4); [sparks(c, cam, V(-1.6 + 3.2 * ((i * .37) % 1), 3.4 + 1.6 * ((i * .61) % 1), -2.4 - 2 * ((i * .23) % 1)), (t - .55 - i * .16) / .4, 22, 1.0, seed=i) for i in range(14)]
# ---------------------------------------------------------------- 8. the arrow he has kept: the world stops
def serpentine(pen, cam, tip_, u, t, grow=1., L=1.15, r=.050, mouth=.3, reach=.30, turns=3.2, thick=.026):
    """The serpent wound round the arrow, its head ahead of the point."""
    u = uni(np.asarray(u, float)); w = uni(np.cross(u, V(.02, 1, .01))); v = np.cross(w, u); K = np.linspace(0, 1, 34); K = K[K <= max(.12, grow)]; a = K * turns * TAU + t * 5; P = [np.asarray(tip_, float) - u * L * (1 - k) + (w * math.cos(q) + v * math.sin(q)) * r * (1.15 - .4 * k) * min(1, k * 6 + .3) for k, q in zip(K, a)]
    if grow > .98: e = P[-1]; P += [np.asarray(tip_, float) + u * reach * k + V(0, 1, 0) * .28 * reach * k * k + v * .05 * math.sin(math.pi * k + 1.2) + w * .02 * math.sin(t * 9 + k * 4) for k in (.45, .8, 1.)]
    snake(pen, cam, P, '#2f8a5a', '#c8f08a', thick, mouth, t, mood='angry')
def serpent(c, t, d):
    k = ease(t, 0, d); cam = move(t, (0, (.55, 1.98, KZ + 1.75), (-.22, 2.02, KZ), 1.12, 0), (d * .5, (.30, 2.06, KZ + 1.45), (-.24, 2.03, KZ + .2), 1.16, .03), (d, (-.98, 2.14, KZ + 1.75), (-.26, 2.10, KZ + .42), 1.22, -.05)); pen = Soft(c, LIGHTK); q = ease(t, .3, 1.3); slow = .22; tt_ = 20 + t * slow; s = 240 + SPEED * slow * t
    tone(c, lambda: (warfield(c, cam, tt_, MOOD_, s, clear=3, seed=6, crows=False), armies(c, cam, tt_, s, 'evil', near=10.)), '#1a4a4a', .82 * q, lerp(1., .40, q)); p = bowman(pen, tt_, KZ, A_HEAD, lerp(.35, 1.05, ease(t, .5, 2.6)), face=blend('angry', 'smug', ease(t, 1.2, 1.8)), wind=(-.35, .1, 0), hairwind=(-.3, .1)); ride(c, cam, pen, tt_, s, KZ, 'karna', p, 'evil', dust=False)
    y = p['hip'][1]; near_ = np.asarray(p['handL'], float), np.asarray(p['handR'], float); a, b_ = sorted(near_, key=lambda h: h[2]); u = uni(b_ - a); tp = b_ + u * .30 + V(0, .062, 0); grow = ease(t, .8, 2.7); e = cam(tp); glow(c, e, float(e[2]) * .9 * grow, '#8affa0', .55 * grow); serpentine(pen, cam, tp, u, t, grow, .80, .034, .15 + .5 * ease(t, 2.9, 3.6), .20, 2.6); motes(c, cam, t, 40, (.9, .8, .9), V(-.2, 1.9, KZ + .5), '#b0ffb0', 4, .008, q, .5); bars(c, ease(t, 0, .8) * .9)
# ---------------------------------------------------------------- 9. it comes
def flies(c, t, d):
    u = t / d; z = lerp(KZ + 1.2, -1.6, u ** 1.15); y = 2.12 + .03 * math.sin(t * 9); tp = V(-.1, y, z); s = 262 + SPEED * .4 * t; cam = quake(Cam(tp + V(lerp(1.15, .42, ease(u)), .20 - .12 * u, lerp(1.35, 1.12, u)), tp + V(.0, .02, -.25), .92, lerp(-.14, .16, u)), t, .012); pen = Soft(c, LIGHTK)
    def draw(c):
        pen.c = c; warfield(c, cam, t * .6, MOOD_, s, clear=3, seed=6, crows=False); armies(c, cam, t * .5, s, 'evil', near=10.); ride(c, cam, pen, .5 + t * .3, s, KZ, 'karna', bowman(pen, .5, KZ, A_HEAD, 0., nocked=False, face='roar'), 'evil', dust=False); trail3(c, cam, lambda i, n: V(-.1, y, lerp(KZ + 1.2, -1.6, (i / d) ** 1.15) - .95), t, 3, .45, .15, '#5ad88a', '#0a4a4a', .014, .10, 5); e = cam(tp); glow(c, e, float(e[2]) * 1.0, '#8affa0', .6); arrow_(c, cam, tp, (0, 0, 1), 1.3, '#1f8a5a', t, 2.4); serpentine(pen, cam, tp, (0, 0, 1), t * 2, 1., 1.2, .13, .45 + .55 * ease(u, .3, .8), .52, 2.2, lerp(.045, .085, ease(u))); streaks(c, cam, (0, 0, -1), t, 60, 34, (3, 2.4, 8), (0, y, z - 2), '#c8ffd8', ln=2.6)
    zoom(c, draw, cam(tp + V(0, 0, .2)), .10 + .08 * u, .34)
# ---------------------------------------------------------------- 10. Krishna's foot
def press(c, t, d):
    hit = 1.56; s = 270 + SPEED * .8 * min(t, hit); k = t - hit; sink = .62 * eout(k, 0, .20) if k > 0 else 0.
    cam = move(t, (0, (1.95, 2.0, -1.55), (.40, 2.0, 0), 1.25, .04), (1.32, (1.62, 2.02, -1.15), (.40, 2.02, 0), 1.38, .06), (1.48, (.9, 1.0, -2.9), (.4, 1.15, 0), .86, -.06), (d, (.5, 1.25, -3.2), (.4, 1.05, 0), .86, -.03)); cam = quake(cam, t, .015 + .13 * math.exp(-max(0, k) * 4.5) * (k > 0)); pen = Soft(c, LIGHTA); up = math.sin(math.pi * cl((t - 1.20) / .36)) * .34
    def draw(c):
        pen.c = c; warfield(c, cam, t, MOOD_, s, clear=3, seed=7); armies(c, cam, t, s, 'good', near=11.); y = bump(t, 0) + FLOOR - sink; ride(c, cam, pen, t if k < 0 else hit + k * .3, s, AZ, 'arjuna', {**bowman(pen, t, AZ, K_HEAD, 1., face='shock' if t > 1.0 else 'angry', sink=sink)}, 'good', sink=sink, dust=k < 0, drv={'face': 'roar' if .1 < t < 1.4 else 'angry', 'head': (lerp(2.6, 1.5, ease(t, 1.15, 1.35)), .1 * (k > 0), 0), 'footR': V(.50, y + .05 + up, .12), 'lean': (0, .16 + .25 * (k > 0))});
        if k > 0 and not skip():
            b = Body(); m = b.mat('#2a0f14', flat=True, cast=False); q_ = np.random.default_rng(6)
            for i in range(11): a = i / 11 * TAU + q_.uniform(-.2, .2); L = 3.6 * eout(k, 0, .22) * q_.uniform(.6, 1.2); P = np.array([V(.6, .012, 0) + V(math.cos(a + .25 * math.sin(v * 9 + i)), 0, math.sin(a + .25 * math.sin(v * 9 + i))) * (.9 + L * v) for v in np.linspace(0, 1, 7)]); P = crv(P, 4); b.ribbon(P, [np.cross(uni(V(math.cos(a), 0, math.sin(a))), Y_)] * len(P), np.linspace(.075, .004, len(P)) * (1 + .5 * np.sin(np.arange(len(P)) * 1.9)), .003, m)
            put(c, cam, b, 0., t=t, throw=False)
        q = k / .95; dustring(c, cam, (.6, 0, 0), q, 3.0, .42, 26, '#d8905a', t=t); debris(c, cam, (.5, 0, 0), q, 34, 2.6, 2.3, '#7a3a2c', .11, 2, t); sparks(c, cam, (0, .4, -.6), k / .5, 30, 1.4, seed=5)
    i = strikes(t, hit); draw(c) if i is None else impact(c, draw, cam((.5, .5, 0)), 1, 5 + i)
# ---------------------------------------------------------------- 11. a hand's breadth
def crown3d(c, cam, p, R, k, t, seed=1):
    """The crown: whole while k <= 0, then it bursts into its pieces."""
    if skip(): return
    b = Body(); g, j = b.mat('#f0b83a', shade=.38, gloss=.8), b.mat('#c8283c', gloss=1.); q = np.random.default_rng(seed); p = np.asarray(p, float); n = 9
    for i in range(n): a = i / n * TAU; o = R @ V(math.sin(a) * .115, 0, math.cos(a) * .115); v = o * 6 + q.normal(size=3) * .35 + V(0, .35, .75); e = eout(k, 0, 1.6, 2) if k > 0 else 0.; c_ = p + o + v * e * .9 - V(0, .5 * e * e, 0); S = R @ rotY(a) @ rotX(e * q.uniform(3, 9)) @ rotZ(e * q.uniform(2, 7)); b.tube([c_ + S @ V(0, -.05, 0), c_ + S @ V(0, .06, 0), c_ + S @ V(0, .19 if i % 3 == 0 else .13, 0)], [.045, .038, .004], g, 7, up=S @ X_, flat=.45); b.ball(c_ + S @ V(0, .03, .022), S, .018, j, 8, 6)
    put(c, cam, b, 2.2, t=t)
def dazed(t, u, k=0.):
    """Arjuna in the sunken chariot, seeing it come: his pose at time t (without what he holds)."""
    y = FLOOR - .62; return {**stand(-.34, 0, math.pi + .55, .66 - .10 * ease(t, .1, 1.1), y=y, w=.2), 'lean': (.10 * ease(t, .2, 1.2), .10 + .16 * ease(t, .1, 1.1) - .10 * ease(t, 1.5, 3.)), 'head': (math.pi + .62, .26 * ease(t, .2, 1.) - .05, 0), 'face': 'shock', 'squash': 1 - .03 * ease(u, 0, .8), 'handL': V(-.71, y + .90 + .05 * math.sin(u * 5), .16), 'handR': V(-.22, y + .98, -.42), 'gripL': 'fist', 'is': 'arjuna', 'wind': (.1, .5, .8), 'hairwind': (.2, .5 + .8 * cl(k)), 'hairlift': cl(k) * .6}
def crown(c, t, d):
    hit = 1.25; u = ramp(t, (0, .55), (.35, .10), (hit + .5, .12), (2.3, 1.)); uh = ramp(hit, (0, .55), (.35, .10), (hit + .5, .12), (2.3, 1.)); k = (u - uh) * 3.2; sink = .62; y = FLOOR - sink; HD = V(-.34, y + 1.36, 0)
    top, RC = crown_of('arjuna', dazed(hit, uh)); at = once('the crown is hit', lambda: touches('arjuna', dazed(hit, uh), top + V(0, 0, -1.6), top + V(0, 0, 1)))['p']; tp = at + V(0, 0, (u - uh) * 5.2)  # its point is on the gold exactly when it hits
    cam = quake(Cam(HD + V(-1.12, .10 - .10 * t / d, lerp(-.62, -.20, t / d)), HD + V(0, .07, .10), 1.12, -.05), t, .004 + .05 * math.exp(-max(0, t - hit) * 6) * (t > hit)); pen = Soft(c, LIGHTA)
    def draw(c):
        pen.c = c; q = ease(t, .1, .5) * (1 - ease(t, 2.4, 2.8)); s = 280; tone(c, lambda: (warfield(c, cam, 30 + u, MOOD_, s, clear=3, seed=7, crows=False), armies(c, cam, 30 + u, s, 'both', 'mix', near=9.)), '#1a3a5a', .7 * q, lerp(1., .5, q)); who = 'arjuna' if t < hit else BARE; P = {**dazed(t, u, k), 'held': held(lambda J: bow(pen, J, 'L', k=.85, nocked=False), L=GRIP('bow'))}
        ride(c, cam, pen, 30 + u, s, 0, who, P, 'good', sink=sink, dust=False, drv={'lean': (0, .5), 'face': 'angry', 'head': (1.5, .3, 0)}); t > hit and crown3d(c, cam, top + V(0, -.02, max(0, k) * .1), rotX(cl(k) * .8) @ RC, k, t); e = cam(tp); glow(c, e, float(e[2]) * .5, '#8affa0', .6); trail3(c, cam, lambda i, n: tp - V(0, 0, .8 + (n - i) * 1.6), t, 2, .8, .055, '#5ad88a', '#0a4a4a', .03, .03, 6); arrow_(c, cam, tp, (0, 0, 1), .95, '#1f8a5a', t); serpentine(pen, cam, tp, (0, 0, 1), t, 1., .85, .05, 1., .28); sparks(c, cam, at, (t - hit) / 1.3, 50, 1.0, (0, .3, 1), '#ffd86a', 4, .4)
    i = strikes(t, hit); draw(c) if i is None else impact(c, draw, cam(at), 1, 9 + i)
# ---------------------------------------------------------------- 12. he rises without it
def rise(c, t, d):
    s = 281; sink = .62; y = FLOOR - sink; k = ease(t, .3, 1.5); HD = V(-.34, y + 1.36, 0); cam = move(t, (0, HD + V(-.95, -.30, -1.35), HD + V(0, -.12, 0), 1.05, .05), (d, HD + V(-.70, -.02, -.86), HD + V(.0, .0, 0), 1.20, 0)); cam = quake(cam, t, .004); pen = Soft(c, LIGHTA); warfield(c, cam, 33 + t, MOOD_, s, clear=3, seed=7); armies(c, cam, 33 + t, s, 'good', 'mix', near=10.); up = back(t, 2.45, 2.9); dn = {**alive(stand(-.34, 0, math.pi + .35, y=y, w=.17), t, 1), 'face': blend('worry', 'angry', k), 'handR': V(-.02, y + .86, -.24), 'gripR': 'fist', 'handL': lerp(V(-.70, y + .84, -.16), V(-.86, y + 1.22, -.34), up), 'held': held(lambda J: bow(pen, J, 'L', k=.85), L=GRIP('bow')), 'is': 'arjuna', 'wind': (-.5, .2, 0), 'hairwind': (-.8, .25), 'hairlift': .15}; dn['head'] = (math.pi + .55, lerp(.55, -.06, k), 0)
    ride(c, cam, pen, 33 + t, s, 0, BARE, dn, 'good', sink=sink, dust=False, drv={'face': 'smug', 'head': (2.3, 0, 0)}); motes(c, cam, t, 60, (1.6, 1.2, 1.4), HD, '#ffb05a', 8, .012, .9, .5); [sparks(c, cam, HD + V(.5 * math.sin(i * 3), -.2, -.3), ((t * .7 + i * .3) % 1), 0, .7, (0, 1, 0), '#ff9a4a', i, -.4, .5) for i in range(0)]
# ---------------------------------------------------------------- 13. two black figures before the sun; the arrows meet; cut
def last(c, t, d):
    hit = 1.98; k = t - hit; go = 1.50; sc = 1.; cam = quake(Cam((0, 1.0, 8.2 - .6 * ease(t, 0, hit)), (0, 1.95, 0), 1.10), t, .10 * math.exp(-max(0, k) * 2.2) * (k > 0)); pen = Soft(c, LIGHTK); ink = '#1a0612'; GY = float(cam((0, .02, 0))[1])
    def draw(c):
        pen.c = c; P_(worlds.sky)(c, cam, t * .5, 'fire', sun=(0, 13, -120), clouds=0); q = cam((0, 3.4, -60)); c.drawCircle(W / 2, H * .46, H * .40 * (1 + .012 * math.sin(t * 5)), paint('#fff0b0')); c.drawPath(poly([(-50, GY)] + [(x, GY + 9 * math.sin(x * .012) + 5 * math.sin(x * .05)) for x in range(-50, W + 60, 30)] + [(W + 50, H + 50), (-50, H + 50)]), paint(ink))
        for sd in (-1, 1):
            X = sd * 3.7; rel = t > go; pull = 0. if rel else eout(t, .1, 1.3)
            def man(): b = c; (BARE if sd < 0 else WHO['karna']).draw(pen, cam, archer(pen, X, 0, -sd * 1.57, pull, y=.62, t=t, nocked=not rel, face='angry', wind=(sd * 1.1, .2, 0), hairwind=(sd * .8, .15), ride=True), t)
            silhouette(c, lambda: (chariot(c, cam, X + sd * .15, 0, -sd, 0, t, horse_=False), man()), ink)
            if rel and k < 0: a = (t - go) / (hit - go); x = lerp(sd * 3.0, sd * .10, a); p = cam((x, 2.02, 0)); e = cam((x + sd * .9, 2.02, 0)); c.drawLine(float(p[0]), float(p[1]), float(e[0]), float(e[1]), paint(ink, stroke=7)); c.drawPath(poly([(p[0] - sd * 26, p[1]), (p[0], p[1] - 11), (p[0], p[1] + 11)]), paint(ink)); [c.drawLine(float(e[0]), float(e[1]), float(e[0] + sd * 28), float(e[1] + z_ * 15), paint(ink, stroke=5)) for z_ in (-1, 0, 1)]
        if k > 0: m = cam((0, 2.02, 0)); (c.save(), c.clipRect(skia.Rect.MakeLTRB(0, 0, W, GY)), ray(c, m, 2600, 18, '#fff6d0', .55 * (1 - cl(k * .7)), k * .2), c.restore()); boom(c, cam, (0, 2.02, 0), k / 1.5, 2.4); sparks(c, cam, (0, 2.02, 0), k / 1.4, 110, 5.0, seed=3, size=2.4)
    i = strikes(t, hit); m = cam((0, 2.02, 0)); impact(c, draw, m, 0, 12 + i) if i is not None else ripple(c, draw, m, 1500 * eout(k, 0, 1.1, 2), 60 * (1 - cl(k / 1.1))) if 0 < k < 1.1 else draw(c); bars(c, 1. * ease(t, 0, .5))

SHOTS = [(4.8, field, [(0, 1.1)]), (2.0, clash), (2.6, wheel), (3.6, karna_in, [(1, .55)]), (3.6, arjuna_in, [(2, .45)]), (3.8, race), (2.6, tip), (2.6, storm), (4.8, serpent, [(3, 1.3)]), (2.4, flies), (2.9, press, [(4, .05)]), (3.2, crown), (4.4, rise, [(5, 1.55)]), (3.2, last)]
FIX = {}
def score(m, S, L):
    """One long war piece, then the world holds its breath (a heart, the wind, a serpent), and the second piece begins where he lifts his head. Everything else is wood, iron, hooves and earth."""
    T = sum(q[0] for q in SHOTS); f = m.fx; C = S['clash'] + .92; X = S['tip'] + 1.62; P_h = S['press'] + 1.56; CR = S['crown'] + 1.25; E = S['last'] + 1.98
    mu.air(m, 0, S['serpent'], 'battlefield', .9); mu.bed(m, .2, S['serpent'] + .2, 'war'); mu.bed(m, CR + .2, E, 'duel', g=1.05, build=.3)
    f(mu.shankh(2.8, 57), .05, .42); f(mu.shankh(2.4, 52), 1.0, .30, -.5); f(mu.cheer(4.5), .6, .22); f(mu.rumble(5.), .6, .55); f(mu.trumpet(), 2.6, .20, .4); [f(mu.whizz(.5), 2.9 + i * .16, .16, (-.6, .5, 0)[i % 3]) for i in range(9)]
    f(mu.riser(1.0), C - 1.0, .22); f(mu.hit(), C, 1.); [f(mu.clang(1500 + 260 * (i * 7 % 5), .7), C + .03 + i * .07, .30 / (1 + i * .3), (-1) ** i * .4) for i in range(6)]; f(mu.thud(), C + .02, .8); f(mu.roar(1.2, 82), C - .5, .16)
    race = [(S['wheel'], S['serpent'], .145), (S['press'], P_h, .145)]
    for a, b, st in race:
        n = int((b - a) / st)
        for i in range(n): f(mu.hoof(), a + i * st + .03 * ((i * 7) % 3), .20 if i % 3 else .30, (-.3, .25, 0)[i % 3])
        f(mu.rumble(b - a), a, .34)
    f(mu.whoosh(.5), S['wheel'], .5); f(mu.whoosh(.6, 200, 1800), S['karna_in'], .4); f(mu.whoosh(.6, 200, 1800), S['arjuna_in'], .4)
    for a in (.55, 1.25, 1.95, 2.65): f(mu.twang(170), S['race'] + a, .55, -.3); f(mu.twang(210), S['race'] + a, .55, .3); f(mu.clang(2300, .6), S['race'] + a + .17, .40); f(mu.wood(58), S['race'] + a + .17, .35)
    f(mu.whoosh(.9, 500, 5000, .4), S['tip'], .7); f(mu.wind(1.1, 900, 2600), S['tip'] + .6, .12); f(mu.hit(), X, 1.); f(mu.clang(2700, 1.4), X, .7); f(mu.wood(44), X, .8)
    [f(mu.whizz(.45), S['storm'] + .15 + i * .085, .20, math.sin(i * 2.1) * .8) for i in range(26)]; [f(mu.wood(50 + i % 5 * 3), S['storm'] + .5 + i * .16, .22, math.sin(i) * .6) for i in range(13)]
    f(mu.hit(), S['serpent'] - .02, .35); mu.air(m, S['serpent'], S['rise'] + .5, 'mountain', .55); [f(mu.heartbeat(), S['serpent'] + .3 + i * .92, .50 + .06 * i) for i in range(5)]; hiss = lambda d_: mu.bp(mu.noise(d_), 3200, 9000) * np.sin(np.pi * np.linspace(0, 1, int(d_ * mu.SR))) ** 1.5; f(hiss(1.5), S['serpent'] + 2.5, .16, -.3); f(hiss(1.0), S['serpent'] + 3.7, .24, -.2); f(mu.slide(90, 60, 3.2, .02), S['serpent'] + 1.0, .30)
    f(mu.twang(120), S['flies'] - .05, 1.); f(mu.thud(), S['flies'] - .03, .6); f(mu.whoosh(2.3, 300, 4200, .8), S['flies'], .9); f(hiss(2.2), S['flies'], .40); f(mu.roar(1.8, 58), S['flies'] + .5, .26)
    f(mu.whoosh(.3), P_h - .3, .5); f(mu.hit(), P_h, 1.); f(mu.thud(1.), P_h + .02, 1.); f(mu.rumble(1.8), P_h, .9); [f(mu.crunch(.16), P_h + .10 + i * .07, .30 / (1 + i * .15), (-1) ** i * .5) for i in range(12)]
    f(mu.wind(3.0, 200, 700), S['crown'], .10); f(hiss(1.3), S['crown'] + .1, .22, -.6); f(mu.whoosh(.8, 700, 5200, .5), CR - .45, .7); f(mu.bell(84, 3), CR, .42); f(mu.clang(2900, 1.8), CR, .55); [f(mu.bell(88 + (i * 5) % 11, 1.4), CR + .12 + i * .11, .10, math.sin(i * 2) * .7) for i in range(9)]; f(mu.thud(.7), CR, .5)
    [f(mu.heartbeat(), S['rise'] + .1 + i * .9, .32) for i in range(2)]; f(mu.whoosh(.3), S['rise'] + 2.45, .35); f(mu.riser(1.45), S['last'] + .03, .22); [f(mu.twang(p), S['last'] + 1.50, .9, x) for p, x in ((170, -.5), (210, .5))]; f(mu.whoosh(.6, 600, 5000, .9), S['last'] + 1.50, .6); f(mu.hit(), E, 1.); f(mu.thunder(2.), E, .8); f(mu.clang(2400, 2.), E, .5)
