"""Sample scene for the wide picture: "The Eye of the Bird" (Mahabharata, Adi Parva: Drona tests his students). Almost no words: every shot has its own way of looking.
    FILM=wide python3 studio.py films/eye.py sheet out.jpg 24 6"""
from studio import *
import music as mu

BIRD = V(.35, 4.05, -3.2)                       # where the wooden bird sits
PRINCES = ['yudhishthira', 'bhim', 'duryodhana', 'ashwatthama', 'arjuna']
LIGHT = (.6, -.8)

def woodbird(c, cam, p, s=.34, d=-1, t=0., head=(0., 0.), spin=0., eye=1.):
    """Drona's target: a small painted vulture of wood on the branch. head: how far the head has flown off."""
    q = cam(p); S = float(q[2]) * s; o = q[:2]; pen = Soft(c, LIGHT); at = lambda x, y: o + V(x * d * S, -y * S); lw = max(1.2, S * .012)
    [pen.stroke([at(x, .02), at(x + .02, .24)], S * .035, '#8a5a1e') for x in (-.05, .07)]
    pen.shape(smooth([at(-.62, .30), at(-.40, .26), at(-.10, .16), at(.20, .24), at(.30, .48), at(.20, .70), at(-.02, .66), at(-.34, .46)]), '#c8703a', lw, S * .05)
    pen.shape(smooth([at(-.70, .22), at(-.34, .46), at(-.02, .58), at(.10, .44), at(-.08, .28), at(-.40, .24)]), '#2f8f86', lw, S * .04)
    [pen.stroke([at(-.5 + i * .13, .29 + i * .035), at(-.38 + i * .13, .40 + i * .03)], S * .014, '#ffe0a0') for i in range(4)]
    h = at(.24 + head[0], .84 + head[1]); r = rotZ(spin)[:2, :2]; hh = lambda x, y: h + r @ V(x * d * S, -y * S)
    pen.shape(smooth([hh(-.12, -.22), hh(.10, -.24), hh(.09, .02), hh(-.09, .02)]), '#f0dcb4', lw, S * .02); pen.shape(smooth([hh(.12, .10), hh(.34, .04), hh(.36, -.07), hh(.14, -.04)]), '#e8b84a', lw, S * .02)
    pen.shape(smooth([hh(-.17, .02), hh(-.08, .19), hh(.10, .18), hh(.18, .04), hh(.08, -.10), hh(-.10, -.10)]), '#f4e4c8', lw, S * .03)
    e = hh(.07, .05); pen.shape(oval(e, S * .058, S * .058), '#fff8e8', lw); pen.dot(e, S * .034 * eye, '#1a0a14'); c.drawCircle(float(e[0] - S * .012), float(e[1] - S * .012), S * .010, paint('#ffffff')); return e

def branch(c, cam, t, leaves=True, a=1.):
    """The branch the bird sits on, reaching in from the big tree on the right."""
    b = [cam(BIRD + V(*q))[:2] for q in ((3.2, -.5, -.1), (1.9, -.22, -.05), (.8, -.10, 0), (-.1, -.03, 0), (-1.0, .10, 0))]; S = float(cam(BIRD)[2]); pen = Soft(c, LIGHT); pen.shape(rib(curve(b, 8), np.linspace(.20, .035, 33) * S), '#8a5232', max(1.5, S * .008), S * .05)
    if leaves:
        for i, (x, y, r) in enumerate(((2.6, .5, .75), (1.7, .75, .6), (-1.15, .28, .34), (3.3, -.2, .7), (2.3, 1.2, .8))): q = cam(BIRD + V(x + .02 * math.sin(t * 1.3 + i), y, -.3)); puff(c, float(q[0]), float(q[1]), r * S, '#2a9a68', '#5cc478', max(1.5, S * .006), i + 4, False)

def wood(c, cam, t, mood='day', birds=True):
    """The practice ground: forest, the big tree with its branch, the bird."""
    g = stage(cam); forest(c, g, t, mood, .8, 3); b = cam((3.9, 0, -3.4)); S = float(b[2]); pen = Soft(c, LIGHT)
    top = [cam(q)[:2] for q in ((3.9, -.05, -3.4), (3.75, 1.4, -3.4), (3.7, 3.4, -3.4), (3.9, 5.6, -3.4))]; pen.shape(rib(curve(top, 8), np.interp(np.linspace(0, 1, 25), [0, .15, 1], [.62, .36, .28]) * S), '#7a4a30', max(1.5, S * .01), S * .1)
    branch(c, cam, t)
    for i, (x, y, r) in enumerate(((3.4, 5.6, 1.5), (4.9, 5.0, 1.5), (4.1, 6.6, 1.7))): q = cam((x, y, -3.6)); puff(c, float(q[0]), float(q[1]), r * float(q[2]), '#1f8a5e', '#4fbf74', max(1.5, S * .008), i + 9, False)
    if birds: woodbird(c, cam, BIRD, t=t)

def aim(pen, x, z=0., yaw=1.0, pull=1., t=0., up=.42, **k): return archer(pen, x, z, yaw, pull, up=up, t=t, **{**dict(look=(.1, -.25)), **k})

# ---------------------------------------------------------------- 1. from the bird's eye to the whole forest
def perch(c, t, d):
    k = ease(t, .6, d - .5); B = V(.05, 3.25, 2.3); cam = Cam(lerp(B + V(-.22, .20, .62), V(1.30, 4.0, 4.30), k), lerp(B + V(-.02, .25, 0), V(.42, 1.05, -.1), k), 1.25, .12 * (1 - k)); pen = Soft(c, LIGHT)
    forest(c, cam, t, 'day', .9, 3)
    for i, w in enumerate(PRINCES): x = -1.35 + i * .62; z = .1 + .22 * (i % 2); shadow(c, cam, x, z); WHO[w].draw(pen, cam, {**alive({**stand(x, z, .1), 'head': (.12, -.62, 0)}, t, i), 'face': ('awe', 'happy', 'smug', 'calm', 'calm')[i]}, t + i)
    shadow(c, cam, -2.35, .5); WHO['drona'].draw(pen, cam, {**alive({**stand(-2.35, .5, .5), 'handL': V(-1.98, 1.42 + .02 * math.sin(t * 2), .74), 'head': (.5, -.5, 0)}, t, 7), 'gripL': 'point'}, t)
    S = float(cam(B)[2]); b = [cam(B + V(*q))[:2] for q in ((2.6, -.42, .1), (1.2, -.18, 0), (.1, -.03, 0), (-.9, .06, 0))]; pen.shape(rib(curve(b, 8), np.linspace(.13, .03, 25) * S), '#8a5232', max(1.5, S * .006), S * .03); [puff(c, *map(float, cam(B + V(x, y, .1))[:2]), r * S, '#2a9a68', '#5cc478', max(1.5, S * .005), i + 4, False) for i, (x, y, r) in enumerate(((1.75, .42, .55), (-.95, .20, .20), (2.3, -.1, .5)))]; woodbird(c, cam, B, t=t)
    title(c, ['The Eye', 'of the Bird'], ease(t, 1.6, 2.1) * (1 - ease(t, d - .5, d - .1)))
# ---------------------------------------------------------------- 2. the teacher, from the ground
def teacher(c, t, d):
    cam = move(t, (0, (.75, .42, 1.35), (.05, 1.22, 0), .95, -.10), (d, (.30, .36, 1.15), (.08, 1.30, 0), .95, -.04)); sky(c, stage(cam), t, 'day', clouds=8); pen = Soft(c, LIGHT); u = ease(t, .35, .75)
    for i in range(9): x = -4.6 + i * 1.15; q = cam((x, 3.4 + .5 * math.sin(i * 2), -2.6)); puff(c, float(q[0]), float(q[1]), 1.0 * float(q[2]), '#2a9a68', '#5cc478', 3, i, False)
    up = V(.40, 1.50, .22); WHO['drona'].draw(pen, cam, {**stand(0, 0, .35), 'handL': lerp(V(.30, .80, .15), up, back(t, .35, .8)), 'gripL': 'point' if u > .5 else 'relax', 'handR': V(-.26, .92, .20), 'gripR': 'fist', 'head': (.5 * u + .1, -.35 * u, 0), 'look': (.2, -.2 * u), 'face': blend('calm', 'sly', u), 'wind': (.3, .1, 0)}, t); name(c, 'Drona', ease(t, .5, .8) * (1 - ease(t, d - .4, d - .1)))
# ---------------------------------------------------------------- 3. one long travelling shot along the line of archers
def lineup(c, t, d):
    k = ease(t, 0, d); x = lerp(-3.1, 2.5, k); cam = Cam((x - .30, 1.22, 1.62), (x + .22, 1.17, 0), 1.22, .02); forest(c, cam, t, 'day', 1., 3); pen = Soft(c, LIGHT)
    for i, w in enumerate(PRINCES):
        X = -3. + i * 1.45; u = cl((t - .15 - i * .30) / .45); p = aim(pen, X, 0, 1.05, back(u, 0, 1, 1.2), t, face='angry' if i != 1 else 'smug'); shadow(c, cam, X, 0); WHO[w].draw(pen, cam, p, t + i)
    for i in range(5): X = -4 + i * 2.6; q = cam((X, .0, 1.15)); fern(c, cam, (X, 0, 1.1), .7, t + i, '#1f6a44')          # leaves rushing past close to us
# ---------------------------------------------------------------- 4. past the teacher's shoulder
def ask(c, t, d):
    cam = behind((-.95, 1.42, 1.05), (.55, 1.30, 0), 1.0 - .14 * t / d, .66, .06, 1.75); wood(c, cam, t); pen = Soft(c, LIGHT); shadow(c, cam, .55, 0); WHO['yudhishthira'].draw(pen, cam, aim(pen, .55, 0, .9, 1., t, face=blend('calm', 'worry', ease(t, 1.1, 1.6)), head=(keys(t, (1.0, .8), (1.4, -.75)), keys(t, (1.0, -.2), (1.4, .05)), 0)), t)
    soft(c, lambda: WHO['drona'].draw(pen, cam, {**alive(stand(-.95, 1.05, 2.3), t, 3, 1.4), 'handL': V(-.75 + .07 * math.sin(t * 4), 1.0 + .06 * math.sin(t * 4 + 1), .72), 'gripL': 'open', 'head': (2.2 + .05 * math.sin(t * 5), .0, .06 * math.sin(t * 4))}, t), 5)
# ---------------------------------------------------------------- 5. what he sees: everything
def sees(c, t, d):
    cam = Cam((-.1 + .10 * math.sin(t * 1.4), 1.30, 2.7), (.30, 1.95, -3.), 1.0, .03 * math.sin(t)); wood(c, cam, t); pen = Soft(c, LIGHT)
    for i, (w, x, f, h) in enumerate((('bhim', -1.55, 'laugh', 1), ('duryodhana', -.75, 'sly', 0), ('ashwatthama', 1.05, 'happy', 1), ('drona', 1.8, 'angry', 0))):
        a = ease(t, .25 + i * .33, .5 + i * .33); p = alive(stand(x, -.5, .1), t, i); w_ = math.sin(t * 9 + i) * .10; shadow(c, cam, x, -.5); WHO[w].draw(pen, cam, {**p, **({'handR': V(x - .36 + w_, 1.50, -.35), 'gripR': 'open'} if h else {}), 'face': f}, t + i); s = cam((x, 1.80, -.5)); star(c, (s[0], s[1] - 40 - 14 * math.sin(t * 6)), 34 * a, '#ffe06a', 4, .35)
    for i in range(3): bird(c, cam, (-3 + (t * 1.6 + i * 1.7) % 7, 3.6 + .4 * i, -5), .5, 1, t + i, col='#f4f0e8', wing='#d8d0c0', head='#ffffff')
    eyes(c, eout(t, 0, .5) if t < d - .3 else 1 - ein(t, d - .3, d))
# ---------------------------------------------------------------- 6. the others: three pictures at once, three wrong answers
def others(c, t, d):
    def who(w, yaw, face, thought, dt):
        cam = Cam((.0, 1.40, 1.02 - .05 * t), (.02, 1.36, 0), 1.10); forest(c, cam, t, ('day', 'gold', 'dusk')[dt], .8, dt); pen = Soft(c, LIGHT); no = ease(t, 2.35 + dt * .18, 2.6 + dt * .18)
        WHO[w].draw(pen, cam, {**aim(pen, 0, 0, yaw, 1 - .8 * no, t, .42 - 1.35 * no, face=blend(face, 'sick', no)), 'head': (yaw * .6 - .3 * no, -.28 + .48 * no, .08 * no)}, t + dt); a = back(t, .55 + dt * .22, .9 + dt * .22) * (1 - no); a > .02 and thought(cam, a)
    def bubble_(cam, a, inside): q = cam((.0, 1.86, 0)); r = 128 * a; [c.drawPath(oval((q[0] - 60 + i * 26, q[1] + 150 - i * 34), 9 + i * 5, 9 + i * 5), paint('#fffaf0', a)) for i in range(2)]; puff(c, float(q[0]), float(q[1] + 20), r * 1.25, '#fffaf0', '#ffffff', 0, 4, False); inside(q + V(0, 20, 0, 0), r)
    fruits = lambda cam, a: bubble_(cam, a, lambda q, r: [fruit(Soft(c), (q[0] + (i - 1) * r * .52, q[1] + (10 if i % 2 else -8) + 6 * math.sin(t * 6 + i)), r * .27) for i in range(3)])
    crown_ = lambda cam, a: bubble_(cam, a, lambda q, r: (c.save(), c.translate(float(q[0]), float(q[1])), c.scale(r / 150, r / 150), flat(c, poly([(-70, 45), (-84, -40), (-38, 5), (0, -70), (38, 5), (84, -40), (70, 45)]), '#e8b84a', 5), [c.drawCircle(x, 24, 9, paint('#c8283c')) for x in (-38, 0, 38)], c.restore()))
    tree_ = lambda cam, a: bubble_(cam, a, lambda q, r: (flat(c, rib([(q[0], q[1] + r * .55), (q[0], q[1])], [r * .10, r * .07]), '#8a5232', 3), puff(c, float(q[0]), float(q[1] - r * .16), r * .55, '#2a9a68', '#5cc478', 3, 2, False)))
    panels(c, [lambda: who('bhim', .75, 'happy', fruits, 0), lambda: who('duryodhana', .75, 'smug', crown_, 1), lambda: who('ashwatthama', .75, 'calm', tree_, 2)], t, start=-.22)
# ---------------------------------------------------------------- 7. round the one who is ready
def ready(c, t, d):
    k = ease(t, 0, d); a = lerp(-.55, .95, k); cam = orbit((.05, 1.26, 0), lerp(2.15, .98, k), a, .04, 1.15, .03); q = ease(t, 1.0, d - .4); pen = Soft(c, LIGHT)
    tone(c, lambda: (forest(c, stage(cam), t * (1 - .7 * q), 'gold', .9, 3)), '#5a6ab8', q * .92, lerp(1., .55, q)); shadow(c, cam, 0, 0); WHO['arjuna'].draw(pen, cam, aim(pen, 0, 0, 1.15, back(t, .2, .9, 1.2), t, face='calm', hairwind=(.25, .05), wind=(.4, .1, 0)), t); motes(c, cam, t, 34, (1.6, 1.4, 1.2), (0, 1.2, 0), '#fff0a8', 3, .010, q); name(c, 'Arjuna', ease(t, .5, .8) * (1 - ease(t, d - .7, d - .3)))
# ---------------------------------------------------------------- 8. what he sees: everything falls away until one eye is left
def focus(c, t, d):
    dark_ = '#120a24'; a = [ease(t, x, x + .45) for x in (.35, .95, 1.55, 2.05)]; k = ease(t, .2, d); cam = Cam((-.4, 1.35, 3.1), lerp(V(.45, 2.3, -3.), BIRD + V(0, .25, 0), ease(t, .1, 1.6)), .92 + .9 * ease(t, .1, 1.8)); c.save(); e0 = cam(BIRD + V(-.105, .302, 0))
    if t > .5: into(c, e0, cl((t - .5) / (d - .5)) ** 1.25, 34)
    if a[0] < 1: forest(c, cam, t, 'day', .8, 3)
    c.drawPaint(paint(dark_, a[0])); glow(c, cam(BIRD + V(0, .3, 0)), 1500, '#3a5ab8', .55 * a[0] * (1 - a[3] * .6))
    if a[2] < 1: seen(c, 1 - a[2], lambda: branch(c, cam, t, a[1] < .5))
    woodbird(c, cam, BIRD, t=t); q = V(*cam(BIRD + V(-.105, .302, 0))[:2])
    if a[3] > 0: o = skia.Path(); o.addRect(skia.Rect.MakeLTRB(-3000, -3000, 5000, 4000)); r = lerp(420, 30, a[3]); o = skia.Op(o, oval(q, r, r), skia.PathOp.kDifference_PathOp); c.drawPath(o, paint(dark_, a[3]))
    c.restore(); b = max(0, math.sin(t * 7.2)) ** 6; ray(c, (W / 2, H / 2), 1600, 24, '#a8c4ff', .05 * a[1] + .10 * b * a[1], t * .1)
# ---------------------------------------------------------------- 9. fingers open
def loose(c, t, d):
    cam = move(t, (0, (.62, 1.38, .98), (.16, 1.30, .05), 1.5, .08), (.55, (.55, 1.38, .92), (.16, 1.30, .05), 1.6, .08), (d, (.80, 1.36, 1.15), (.2, 1.29, 0), 1.35, 0), e=eout); r = t > .55; pen = Soft(c, LIGHT); tone(c, lambda: forest(c, stage(cam), 0, 'gold', .9, 3), '#5a6ab8', 1 - ease(t, .6, 1.), .55 + .45 * ease(t, .6, 1.)); r and speedlines(c, (W * .40, H * .5), .55 * (1 - ease(t, .6, 1.1)), 46, '#fff6d8', t, 520)
    WHO['arjuna'].draw(pen, cam, aim(pen, 0, 0, 1.15, 0. if r else 1. + .02 * math.sin(t * 30), t, nocked=not r, face='calm' if not r else blend('calm', 'awe', ease(t, .7, 1.1)), hairwind=(-.5 if r else .1, .1)), t); flash(c, .7 * (1 - ease(t, .55, .72)) if r else 0)
# ---------------------------------------------------------------- 10. riding with the arrow
def flight(c, t, d):
    z = lerp(1.5, -20., t / d); cam = Cam((.35 * math.sin(t * 2.2), 1.55 + 1.1 * t / d, z), (.12 * math.sin(t * 3), 1.75 + 1.4 * t / d, z - 5), .80, .30 * math.sin(t * 2.4)); sky(c, cam, t, 'day', clouds=3); hills(c, cam); ground(c, cam, ['#2f7a52', '#3f8e52', '#57a052', '#6eb054', '#84bc5a']); q = np.random.default_rng(4); L = sorted([(-34 + i * .85, (q.uniform(1.5, 7)) * (-1) ** i, q.uniform(.12, .26), i) for i in range(44)])
    for zz, x, r, i in L:
        if z - zz < .7: continue
        a, b = cam((x, 0, zz)), cam((x * 1.02, 8, zz)); S = float(a[2]); col = mix(('#6a4430', '#7a4e34', '#5a3c34')[i % 3], '#b0ecec', .5 * cl((z - zz) / 30)); flat(c, rib([a[:2], (a[:2] + b[:2]) / 2, b[:2]], [r * 1.5 * S, r * S, r * .8 * float(b[2])]), col, max(1.2, S * .012)); p = cam((x * .9, 4.6 + .5 * (i % 3), zz)); puff(c, float(p[0]), float(p[1]), 1.5 * float(p[2]), mix('#2a9a68', '#b0ecec', .45 * cl((z - zz) / 30)), '#5cc478', 0, i, False)
    speedlines(c, (W / 2, H * .46), .40, 40, '#ffffff', t, 640); s = math.sin(t * 26) * .02; A, B = cam((cam.p[0] + .16 + s, cam.p[1] - .15, z - .42)), cam((cam.p[0] + .02, cam.p[1] - .01, z - 1.5)); arrow(Soft(c, LIGHT), A[:2], B[:2], float(A[2]) * .55)
# ---------------------------------------------------------------- 11. the hit, held for a heartbeat
def hit_(c, t, d):
    h = .16; u = max(0, t - h - .20); cam = Cam(BIRD + V(-.35, .30, 1.15) + shake(t, .05 * (1 - ease(t, h, h + .5)) * (t > h)), BIRD + V(-.02, .30, 0), 1.2, -.06); sky(c, cam, t, 'gold', clouds=4); branch(c, cam, t); g = V(1.6 * u, 1.1 * u - 2.6 * u * u); woodbird(c, cam, BIRD, t=t, head=g if u > 0 else (0, 0), spin=9 * u); e = cam(BIRD + V(-.12, .30, 0)); D = V(-1, .55); D = D / np.linalg.norm(D); tip = V(*e[:2]) + V(-46, 6) if t > h else V(*e[:2]) + D * lerp(900, 40, t / h); v = V(1, -.42)
    fl = V(900 * u, -500 * u); arrow(Soft(c, LIGHT), tip - v * 330 + fl, tip + V(60, -20) + fl, float(e[2]) * .5); burst(c, e, 330, cl((t - h) / .45), '#fff6d8', 14); q = np.random.default_rng(3)
    if u > 0:
        for i in range(26): o = q.uniform(-2.6, .6); vv = q.uniform(250, 900); p = V(*e[:2]) + V(math.cos(o), math.sin(o)) * vv * u + V(0, 900 * u * u); flat(c, poly([p, p + rotZ(o + u * 9)[:2, :2] @ V(26, 6), p + rotZ(o + u * 9)[:2, :2] @ V(4, 15)]), ('#c8703a', '#f0dcb4', '#e8b84a')[i % 3])
    flash(c, .85 * (1 - ease(t, h, h + .16)) if t > h else 0)
# ---------------------------------------------------------------- 12. the teacher's arms, and what falls on Bhim
def proud(c, t, d):
    cam = move(t, (0, (.0, 1.34, 1.55), (.02, 1.24, 0), 1.2), (1.3, (.28, 1.36, 2.3), (.42, 1.10, 0), 1.45), (d, (.34, 1.36, 2.4), (.38, 1.10, 0), 1.45)); wood(c, cam, t, 'gold', False); pen = Soft(c, LIGHT); k = ease(t, .1, .7); g = 1.55; f = max(0, t - g + .55); y = max(1.66, 5.2 - 6. * f * f * 2.0) if t < g + .02 else 1.66; b = max(0, t - g); by = max(.06, 1.66 + 1.5 * b - 4.9 * b * b); bx = 1.66 + .45 * b
    for i, (w, x) in enumerate((('yudhishthira', -1.15), ('duryodhana', -1.85))): shadow(c, cam, x, -1.2); WHO[w].draw(pen, cam, {**alive(stand(x, -1.2, .4), t, i), 'face': ('happy', 'sick')[i], **({'handR': V(x + .10, 1.12 + .05 * math.sin(t * 16), -.82), 'handL': V(x + .20, 1.16 - .05 * math.sin(t * 16), -.84), 'gripL': 'flat', 'gripR': 'flat'} if i == 0 else {'handL': V(x + .16, .98, -.88), 'handR': V(x - .02, 1.0, -.88), 'frontL': 1, 'frontR': 1})}, t + i)
    bo = ease(t, g, g + .08) * (1 - ease(t, g + .1, g + .5)); shadow(c, cam, 1.6, -.6); WHO['bhim'].draw(pen, cam, {**stand(1.6, -.6, -.35, .75 - .05 * bo), 'head': (-.45 + .5 * ease(t, g + .3, g + .6), -.15 + .45 * bo, .15 * bo), 'face': 'happy' if t < g else blend('shock', 'laugh', ease(t, g + .7, g + 1.0)), 'handR': V(1.36, 1.0 + .5 * ease(t, g + .25, g + .5), -.32), 'gripR': 'open'}, t)
    shadow(c, cam, -.34, 0); shadow(c, cam, .30, 0); WHO['arjuna'].draw(pen, cam, {**stand(.30, 0, -.85), 'lean': (0, .10 * k), 'head': (-.8, .22 * k, 0), 'face': blend('calm', 'happy', k), 'handR': V(.10, .98, .30), 'handL': V(.18, 1.02, .30), 'gripR': 'flat', 'gripL': 'flat'}, t)
    WHO['drona'].draw(pen, cam, {**stand(-.34, 0, .85), 'lean': (0, .06 * k), 'head': (.9, .10, 0), 'face': blend('calm', 'happy', k), 'handL': lerp(V(-.05, .9, .3), V(.20, 1.42, .16), back(t, .15, .8, 1.1)), 'gripL': 'flat', 'elbowL': (.5, .2, 1), 'handR': V(-.52, .92, .2)}, t)
    woodbird(c, cam, V(bx if t > g else 1.62, y - .06 if t < g else by, -.45), .30, -1, t, (99, 99), 0); t > g and [star(c, V(*cam((1.6 + .24 * math.cos(t * 7 + i * 2.1), 1.72 + .05 * math.sin(t * 7 + i * 2.1), -.55))[:2]), 15, '#ffe06a', 4, .35) for i in range(3) if t < g + 1.0]; petals(c, t, 26)
# ---------------------------------------------------------------- 13. one archer against the sun, and his reflection
def last(c, t, d):
    cam = move(t, (0, (.25, .62, 2.7), (.1, .80, 0), 1.2), (d, (.0, .70, 4.0), (.0, .85, 0), 1.2)); y = float(cam((0, 0, .25))[1])
    def up_(q): sky(q, cam, t, 'dusk', sun=(1.2, 10., -120)); hills(q, cam, 'dusk', 2); silhouette(q, lambda: (q.drawRect(skia.Rect.MakeLTRB(-20, float(cam((0, 0, 0))[1]) - 4, W + 20, y + 3), paint('#1a0a24')), WHO['arjuna'].draw(Soft(q), cam, archer(Soft(q), 0, 0, 1.2, ease(t, .3, 1.6), .25, face='calm', hairwind=(.3 + .08 * math.sin(t * 2), .1), wind=(.6, .15, 0), t=t), t), [fern(q, cam, (x, 0, .1), .5 + .1 * (i % 3), t + i, '#1a0a24') for i, x in enumerate((-4.6, -3.4, -2.2, 2.4, 3.3, 4.5))]), '#1a0a24')
    up_(c); c.drawRect(skia.Rect.MakeLTRB(0, y, W, H), paint(shader=lin((0, y), (0, H), (0, '#a8406a'), (1, '#3a2560')))); mirror(c, y, up_, .62, '#6a3272', t); fade(c, ease(t, d - .5, d))

SHOTS = [(4.0, perch), (2.5, teacher), (3.8, lineup), (2.5, ask), (2.9, sees), (3.5, others), (3.6, ready), (3.8, focus), (1.5, loose), (1.5, flight), (1.4, hit_), (3.9, proud), (3.4, last)]

def score(m, S, L):
    T = S['last'] + 3.4; mu.bed(m, 0, S['teacher'], 'wonder', drums=False); mu.bed(m, S['teacher'], S['sees'], 'heroic', build=.6); mu.bed(m, S['sees'], S['ready'], 'playful'); mu.bed(m, S['ready'], S['focus'] + 1.2, 'mystery', lead=True); mu.bed(m, S['proud'], S['last'], 'heroic', g=.8); mu.bed(m, S['last'], T, 'devotional', drums=False)
    m.fx(mu.shimmer(), .1, .3); [m.fx(mu.flap(), .3 + i * .5, .12) for i in range(3)]; mu.sting(m, 1.6, 'reveal'); m.fx(mu.whoosh(.35), S['teacher'] + .3, .3); [m.fx(mu.strings(38 + i, .5, 900, .05, .1), S['lineup'] + .15 + i * .30, .10) for i in range(5)]; [m.fx(mu.wood(60 + 3 * i), S['lineup'] + .55 + i * .30, .22) for i in range(5)]
    [m.fx(mu.bell(84 + i * 2, 1), S['sees'] + .4 + i * .33, .10) for i in range(4)]; [m.fx(mu.whoosh(.3), S['others'] + i * .12, .35) for i in range(3)]; [mu.sting(m, S['others'] + .7 + i * .22, 'comic', 50 + i * 2) for i in range(1)]; [m.fx(mu.slide(420, 210, .35), S['others'] + 2.4 + i * .18, .14) for i in range(3)]
    [m.fx(mu.heartbeat(), S['focus'] + i * .87, .55 + .08 * i) for i in range(4)]; m.fx(mu.wind(3.2, 200, 700), S['focus'], .10); m.fx(mu.riser(1.2), S['focus'] + 2.6, .25); m.fx(mu.twang(), S['loose'] + .55, 1.); m.fx(mu.whizz(.5), S['loose'] + .6, .6); m.fx(mu.whoosh(1.4, 400, 3500, .7), S['flight'], .7); [m.fx(mu.whoosh(.18), S['flight'] + .2 * i, .25, (-1) ** i * .7) for i in range(7)]
    m.fx(mu.hit(), S['hit_'] + .16, .9); m.fx(mu.wood(48), S['hit_'] + .16, .8); [m.fx(mu.wood(70 + 2 * i), S['hit_'] + .5 + .13 * i, .12) for i in range(4)]; m.fx(mu.thud(.6), S['proud'] + 1.55, .8); mu.sting(m, S['proud'] + 1.62, 'comic'); m.fx(mu.cheer(1.4), S['proud'] + 2.4, .18); m.fx(mu.shankh(2.2), S['last'] + .4, .22)
