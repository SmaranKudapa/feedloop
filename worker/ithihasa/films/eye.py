"""Sample scene for the wide picture: "What Do You See?" (Mahabharata, Adi Parva: Drona tests his students). Every shot has its own way of looking, and all of them
look at ONE real place: the tree, the bough, the bird and every person keep their spot (metres) from the first shot to the last. Copy that habit.
    FILM=wide SAY=folder python3 studio.py films/eye.py sheet out.jpg 24 4"""
from studio import *
import music as mu; from text import put as _put, font, CREAM; from scene import Body, put, uni, crv, once

# ---- the place, once and for all
TREE = V(6.7, 0, -.7); BIRD = V(4.5, 3.15, .30)          # the big tree; the bird stands on its bough, which reaches towards the archers
MARK = V(1.0, 0, 0)                                      # whose turn it is stands here
LINE = {'yudhishthira': -3.5, 'bhim': -2.4, 'duryodhana': -1.3, 'ashwatthama': -.2, 'arjuna': MARK[0]}   # x of everybody in the row
LIGHT = (.6, -.8); FIX = {}
def grove(c, cam, t, mood='day', bird=True, **k):
    forest(c, cam, t, mood, .9, 3, clear=[(TREE[0], TREE[2], 4.2), (3.5, .2, 2.6)]); perchtree(c, cam, TREE, BIRD, t, 7., mood, 4); bird and woodbird(c, cam, BIRD, t=t, **k)
def aim(pen, x, z=0., pull=1., t=0., low=0., **k):
    """Drawing the bow at the bird, from where he really stands."""
    d = BIRD + V(0, .22, 0) - V(x, 1.15, z); return archer(pen, x, z, math.atan2(d[0], d[2]), pull, up=math.atan2(d[1], math.hypot(d[0], d[2])) - low, t=t, **{'look': (.1, -.25), **k})

def birdhead(b, h, s, R):
    cream, gold, ink, wh = b.mat('#f4e4c8'), b.mat('#e8b84a', gloss=.4), b.mat('#1a0a14', shade=0., line=0), b.mat('#fff8e8', line=.6); A = R * s; q = lambda x, y, z: h + A @ V(x, y, z)
    b.capsule([q(0, -.24, 0), q(0, -.02, 0)], .115 * s, b.mat('#f0dcb4'), 28); b.ball(h + A @ V(-.01, .05, 0), R, V(.19, .16, .165) * s, cream, 34, 20); b.tube([q(-.14, .03, 0), q(-.24, .015, 0), q(-.36, -.05, 0)], np.array([.075, .055, .006]) * s, gold, 20)
    for k in (-1, 1): E_ = R @ rotY(k * .72); b.ball(q(-.115, .085, k * .098), E_, V(.040, .066, .066) * s, wh); b.ball(q(-.146, .085, k * .118), E_, V(.022, .038, .038) * s, ink); b.ball(q(-.164, .100, k * .118), E_, V(.010, .012, .012) * s, wh)
def woodbird(c, cam, p, s=.36, t=0., head=None, spin=0.):
    """Drona's target, carved of wood, looking at the archers (towards -x). head: where the head is (metres) once it has been shot off."""
    p = np.asarray(p, float); b = Body(); q = lambda x, y, z: p + V(x, y, z) * s; red, teal, leg, ln = b.mat('#c8703a'), b.mat('#2f8f86'), b.mat('#8a5a1e'), b.mat('#ffe0a0', line=0, shade=.1)
    [(b.tube([q(.05, -.02, k * .09), q(.07, .24, k * .08)], .020 * s, leg, 8), [b.capsule([q(.05, -.02, k * .09), q(.05 - .11 * math.cos(a), -.03, k * .09 + .09 * math.sin(a))], .014 * s, leg, 7) for a in (-.6, 0, .6)]) for k in (-1, 1)]; rw = np.array([[x, y, r, r2] for x, y, r, r2 in ((-.29, .50, .02, .02), (-.26, .49, .12, .14), (-.13, .43, .22, .24), (.04, .40, .24, .24), (.20, .37, .18, .17), (.38, .33, .11, .08), (.62, .29, .10, .035), (.66, .28, .02, .01))]); rw = np.stack([np.interp(np.linspace(0, 7, 43), np.arange(8), rw[:, j]) for j in range(4)], 1); rw = np.stack([np.convolve(np.pad(rw[:, j], 3, mode='edge'), np.ones(7) / 7, 'valid') for j in range(4)], 1); rw[0, 2:] *= .3; [b.tube(crv([q(-.27 + .03 * i, .47 - .09 * i, z - .05), q(-.30 + .035 * i, .43 - .09 * i, z), q(-.27 + .03 * i, .47 - .09 * i, z + .05)], 4), .008 * s, ln, 5) for i, zz in enumerate(((-.05, .05), (-.10, 0, .10), (-.05, .05))) for z in zz]; b.loft([(q(x, y, 0), V(0, 0, 1), uni(V(.35, 1, 0)), r * s, r2 * s) for x, y, r, r2 in rw], red, 28)
    for k in (-1, 1): b.loft([(q(x, y, k * (.215 - .16 * max(0, x) ** 1.3)), uni(V(.3, 1, 0)), V(0, 0, 1), r * s, .035 * s) for x, y, r in ((-.16, .46, .02), (-.08, .46, .13), (.08, .43, .16), (.30, .37, .11), (.58, .31, .05), (.70, .29, .01))], teal, 18); [b.tube([q(.02 + i * .13, .36 - i * .01, k * (.262 - .03 * i)), q(.06 + i * .13, .44 - i * .025, k * (.262 - .03 * i))], .008 * s, ln, 5) for i in range(4)]
    birdhead(b, q(-.24, .84, 0) if head is None else np.asarray(head, float), s, rotZ(.34 - spin)); put(c, cam, b, cl(float(cam(p)[2]) * s * .012, 1.2, 7), Soft(c, LIGHT))
def dart(c, cam, tip, u, L=.62, k=.55):
    """An arrow in the air, flying along u."""
    b = Body(); u = uni(u); tip = np.asarray(tip, float); a = tip - u * L; w = uni(np.cross(u, V(0, 1, .01))); v = np.cross(w, u); b.tube([a, tip], .0065, b.mat('#a8702e', line=.7), 9); b.tube([tip - u * .01, tip + u * .02, tip + u * .085], [.008, .024, .001], b.mat('#dfe6f2', shade=.3), 12); f = b.mat('#e8432e', line=.6); [b.ribbon([a + u * x for x in (0, .05, .11)], [d] * 3, [.030, .028, .008], .0015, f) for d in (w, v)]; put(c, cam, b, cl(float(cam(tip - u * L * .5)[2]) * .004, 1., 5), Soft(c, LIGHT))
def waiting(x, t, i, z=0., **k): return {**alive({**stand(x, z, .9), 'head': (1.1, -.32, 0)}, t, i), **k}

# ---------------------------------------------------------------- 0. the place, the music and the name of the story: nobody speaks yet
def opening(c, t, d):
    """Down out of the trees and along the row: the boys with their bows, the teacher at the end of it, looking up at what we don't know yet."""
    cam = move(t, (0, (-4.9, 1.62, 1.75), (-1.0, 1.62, -.35), 1.02, -.015), (d, (.55, 1.50, 3.05), (1.95, 1.74, -.1), 1.12, 0), e=lambda u: u * (1.5 - .5 * u)); grove(c, cam, t); pen = Soft(c, LIGHT); up = lambda i: ease(t, 1.0 + i * .16, 1.5 + i * .16); X = LINE; z = lambda i: .10 * (i % 2)
    L = [('yudhishthira', {**alive(stand(X['yudhishthira'], z(0), 1.1), t, 2), 'face': 'calm', 'head': (1.2, -.2 * up(0), 0)}), ('bhim', {**alive(stand(X['bhim'], z(1), .5), t, 1), 'handL': lerp(V(-2.12, 1.05, .42), V(-2.31, 1.25, .30), .5 - .5 * math.cos(t * 3.2)), 'handR': V(-2.58, .92, .34), 'gripR': 'open', 'held': held(lambda J: laddu(pen, cam(J['H3L'][-1] + V(0, .05, .02)), .045 * cam(J['H3L'][-1])[2]), L='hold'), 'face': 'happy', 'head': (lerp(-.5, .9, up(1)), -.25 * up(1), 0)}), ('duryodhana', {**alive(stand(X['duryodhana'], z(2), .6), t, 3), 'handL': V(-1.04, .84, .02), 'handR': V(-1.52, .84, .20), 'gripL': 'fist', 'gripR': 'fist', 'face': 'smug', 'head': (lerp(-.4, .9, up(2)), -.22 * up(2), 0)}),
         ('ashwatthama', {**alive(stand(X['ashwatthama'], z(3), .9), t, 4), 'face': 'awe', 'head': (1.1, -.25 * up(3), 0)}), ('arjuna', {**alive(stand(X['arjuna'], z(4), .95), t, 5), 'face': 'calm', 'head': (1.1, -.32, 0), 'wind': (.25, .1, 0)}), ('drona', {**alive(stand(2.5, .5, -.75), t, 6), 'handR': V(2.30, 1.02, .90), 'handL': V(2.46, .98, .92), 'head': (lerp(-1.1, -.2, ease(t, 2.4, 3.2)), -.05, 0), 'face': 'calm'})]
    together(pen, c, cam, L, t); motes(c, cam, t, 40, (5, 2, 3), V(-.5, 1.8, 1), '#fff4c0', 5, .014, .8); episode(c, 'Mahabharata', 1, ['What Do You See?'], ease(t, .4, 1.0) * (1 - ease(t, d - .7, d - .2)), t)
# ---------------------------------------------------------------- 1. from the bird out to the whole place: the camera travels, nothing else does
def perch(c, t, d):
    cam = move(t, (.5, BIRD + V(-.55, .32, 1.15), BIRD + V(-.10, .22, 0), 1.25, .05), (d - .9, (1.35, 1.85, 5.6), (1.50, 1.60, 0), 1.42, 0)); pen = Soft(c, LIGHT); grove(c, cam, t)
    L = [(w, waiting(x, t, i, .10 * (i % 2), face=('awe', 'happy', 'smug', 'calm', 'calm')[i])) for i, (w, x) in enumerate(LINE.items())] + [('drona', {**alive({**stand(2.5, .5, -.55), 'handL': V(2.86, 1.42, .40), 'head': (-1.0, 0, 0)}, t, 7), 'gripL': 'point'})]; together(pen, c, cam, L, t)
# ---------------------------------------------------------------- 2. the teacher, from the ground: he, the tree and the bird in one picture
def teacher(c, t, d):
    cam = move(t, (0, (1.45, .80, 2.35), (3.05, 1.70, 0), 1.18, .04), (d * .45, (1.75, 1.02, 2.0), (2.95, 1.52, 0), 1.25, .0), (d * .62, (2.05, 1.34, 1.75), (2.42, 1.32, .55), 1.9, 0), (d, (2.08, 1.34, 1.68), (2.42, 1.33, .55), 1.95, 0)); pen = Soft(c, LIGHT); grove(c, cam, t); u = back(t, .35, .8); a = ease(t, d * .40, d * .52); up = V(2.69, 1.47, .43)
    together(pen, c, cam, [('drona', {**alive(stand(2.35, .2, .55), t, 1), 'handL': lerp(V(2.62, .85, .40), up, u), 'gripL': 'point' if u > .5 else 'relax', 'handR': lerp(V(2.05, .92, .40), V(1.98, 1.12, .52), a), 'gripR': 'open' if a > .5 else 'fist', 'head': (lerp(.9, -.35, a), -.30 * (1 - a) * u, 0), 'face': blend('calm', 'sly', a), 'wind': (.3, .1, 0)})], t); name(c, 'Drona', ease(t, .5, .8) * (1 - ease(t, 2.0, 2.4)))
# ---------------------------------------------------------------- 3. one travelling shot along the row of archers
def lineup(c, t, d):
    x = lerp(-3.4, 1.4, ease(t, 0, d)); cam = Cam((x - .55, 1.26, 2.15), (x + .25, 1.22, 0), 1.22, .015); grove(c, cam, t); pen = Soft(c, LIGHT)
    together(pen, c, cam, [(w, aim(pen, X, 0, back(cl((t - .1 - i * .30) / .45), 0, 1, 1.2), t, face='smug' if i == 1 else 'angry')) for i, (w, X) in enumerate(LINE.items())], t); [fern(c, cam, (X, 0, 1.25), .5, t + i, '#1f6a44') for i, X in enumerate((-4.2, -2.0, .4, 2.6))]
# ---------------------------------------------------------------- 4. past the teacher's shoulder
def ask(c, t, d):
    D = V(-.15, 0, 1.30); cam = behind(D + V(0, 1.42, 0), MARK + V(.1, 1.30, 0), 1.0 - .12 * t / d, .62, .06, 1.55); grove(c, cam, t); pen = Soft(c, LIGHT); shadow(c, cam, MARK[0], 0)
    WHO['yudhishthira'].draw(pen, cam, aim(pen, MARK[0], 0, 1., t, face=blend('calm', 'worry', ease(t, .9, 1.4)), head=(keys(t, (.8, 1.2), (1.2, -.55)), keys(t, (.8, -.3), (1.2, .05)), 0)), t); shadow(c, cam, D[0], D[2]); soft(c, lambda: WHO['drona'].draw(pen, cam, {**alive(stand(D[0], D[2], 2.4), t, 3, 1.4), 'handL': V(D[0] + .22 + .07 * math.sin(t * 4), 1.02 + .06 * math.sin(t * 4 + 1), .98), 'gripL': 'open', 'head': (2.3 + .05 * math.sin(t * 5), 0, .05 * math.sin(t * 4))}, t), 5)
# ---------------------------------------------------------------- 5. through his eyes: everything at once
CROWD = [('bhim', 3.1, -1.75, 'laugh', 1), ('ashwatthama', 4.3, -2.15, 'happy', 1), ('duryodhana', 4.6, 2.0, 'sly', 0), ('drona', 3.4, 1.75, 'angry', 0)]
def sees(c, t, d):
    k = .04 * math.sin(t * 1.3); cam = Cam(MARK + V(.05, 1.38, 0), (4.4, 1.98 + k, -.05 + 2 * k), .66); grove(c, cam, t); pen = Soft(c, LIGHT); L = []
    for i, (w, x, z, f, h) in enumerate(CROWD): p = alive(stand(x, z, -1.45), t, i); L.append((w, {**p, **({'handR': V(x - .12, 1.55, z - .30 + .10 * math.sin(t * 9 + i)), 'gripR': 'open'} if h else {}), 'face': f}))
    together(pen, c, cam, L, t); marks = [cam(BIRD + V(0, .42, 0)), cam((5.6, 2.2, -.4))] + [cam((x, 1.86, z)) for _, x, z, _, _ in CROWD]
    for i, m in enumerate(marks): a = back(t, .5 + i * .38, .75 + i * .38); a > .02 and star(c, (m[0], m[1] - 30 - 8 * math.sin(t * 6 + i)), 30 * a, '#ffe06a', 4, .35)
    eyes(c, eout(t, 0, .5) if t < d - .3 else 1 - ein(t, d - .3, d))
# ---------------------------------------------------------------- 6. step aside
def aside(c, t, d):
    cam = move(t, (0, (1.35, 1.36, 2.3), (1.35, 1.14, 0), 1.45), (d, (.95, 1.36, 2.5), (.95, 1.14, 0), 1.45)); grove(c, cam, t); pen = Soft(c, LIGHT); g = max(0, t - .7); D = alive(stand(2.1, .15, -.9), t, 3)
    W0 = walk(MARK[0], 0, -1.45, 0.); A0 = stand(MARK[0], 0, .9); k = ease(t, .55, 1.15); g = max(0, t - 1.1)  # he turns in two real steps, then walks off
    Y = {**walk(MARK[0], 0, -1.45, 1.0 * g), 'face': 'sick', 'head': (-1.2, .30, 0)} if g > 0 else {**W0, **steps(A0, W0, k), 'hip': lerp(A0['hip'], W0['hip'], k), 'yaw': lerp(.9, -1.45, k), 'handL': lerp(np.asarray(A0['hip']) + V(.20, -.02, .22), W0['handL'], k), 'handR': lerp(np.asarray(A0['hip']) + V(-.22, -.02, -.02), W0['handR'], k), 'head': (lerp(.9, -1.2, k), .1 + .2 * k, 0), 'face': 'sick'} if k > 0 else {**alive(stand(MARK[0], 0, .9), t, 1), 'head': (.9, .1, 0), 'face': blend('happy', 'sick', ease(t, .2, .6))}; 
    together(pen, c, cam, [('yudhishthira', Y), ('drona', {**D, 'handR': lerp(V(1.85, .85, .35), V(1.58, 1.10, .35), back(t, .15, .5)), 'gripR': 'point', 'head': (-1.0, 0, 0), 'face': 'calm'})], t)
# ---------------------------------------------------------------- 7. three pictures at once, three wrong answers
def others(c, t, d):
    def who(w, face, thought, i):
        X = MARK[0]; cam = Cam((X + .02, 1.40, 1.06 - .012 * t), (X + .04, 1.36, 0), 1.10); grove(c, cam, t, ('day', 'gold', 'dusk')[i]); pen = Soft(c, LIGHT); no = ease(t, d - 1.55 + i * .25, d - 1.2 + i * .25); p = aim(pen, X, 0, 1 - .8 * no, t, 1.25 * no, face=blend(face, 'sick', no)); p['head'] = (.85 - .6 * no, -.28 + .46 * no, .08 * no); WHO[w].draw(pen, cam, p, t + i); a = back(t, (.7, d * .40, d * .46)[i], (1.05, d * .40 + .35, d * .46 + .35)[i]) * (1 - no); a > .02 and thought(cam, a)
    def bubble_(cam, a, inside): q = cam(MARK + V(0, 1.86, 0)); r = 128 * a; [c.drawPath(oval((q[0] - 60 + i * 26, q[1] + 150 - i * 34), 9 + i * 5, 9 + i * 5), paint('#fffaf0', a)) for i in range(2)]; puff(c, float(q[0]), float(q[1] + 20), r * 1.25, '#fffaf0', '#ffffff', 0, 4, False); inside(q[:2] + V(0, 20), r)
    fruits = lambda cam, a: bubble_(cam, a, lambda q, r: [fruit(Soft(c), (q[0] + (i - 1) * r * .52, q[1] + (10 if i % 2 else -8) + 6 * math.sin(t * 6 + i)), r * .27) for i in range(3)])
    crown_ = lambda cam, a: bubble_(cam, a, lambda q, r: (c.save(), c.translate(float(q[0]), float(q[1])), c.scale(r / 150, r / 150), flat(c, poly([(-70, 45), (-84, -40), (-38, 5), (0, -70), (38, 5), (84, -40), (70, 45)]), '#e8b84a', 5), [c.drawCircle(x, 24, 9, paint('#c8283c')) for x in (-38, 0, 38)], c.restore()))
    tree_ = lambda cam, a: bubble_(cam, a, lambda q, r: (flat(c, rib([(q[0], q[1] + r * .55), (q[0], q[1])], [r * .10, r * .07]), '#8a5232', 3), puff(c, float(q[0]), float(q[1] - r * .16), r * .55, '#2a9a68', '#5cc478', 3, 2, False)))
    panels(c, [lambda: who('bhim', 'happy', fruits, 0), lambda: who('duryodhana', 'smug', crown_, 1), lambda: who('ashwatthama', 'calm', tree_, 2)], t, start=-.22)
# ---------------------------------------------------------------- 8. all the way round the one who is ready; the world dims, he stands still
def ready(c, t, d):
    k = ease(t, 0, d); q = ease(t, 1.2, d - .3); cam = orbit(MARK + V(.05, 1.26, 0), lerp(2.3, 1.25, k), lerp(-1.0, .75, k), .05, 1.15); pen = Soft(c, LIGHT)
    tone(c, lambda: grove(c, cam, t * (1 - .8 * q), 'gold'), '#5a6ab8', q * .92, lerp(1., .55, q)); shadow(c, cam, MARK[0], 0); WHO['arjuna'].draw(pen, cam, aim(pen, MARK[0], 0, back(t, .2, .9, 1.2), t, face='calm', hairwind=(.2, .05), wind=(.4, .1, 0)), t); motes(c, cam, t, 34, (1.6, 1.4, 1.2), MARK + V(0, 1.2, 0), '#fff0a8', 3, .010, q); name(c, 'Arjuna', ease(t, .4, .7) * (1 - ease(t, d - .7, d - .3)))
# ---------------------------------------------------------------- 9. through his eyes: the world falls away until only the head is left
def focus(c, t, d):
    ink = '#120a24'; A = [ease(t, x, x + .5) for x in (.7, 1.6, d * .54)]; cam = Cam(MARK + V(.05, 1.38, 0), lerp(V(4.4, 1.98, 0), BIRD + V(0, .22, 0), ease(t, .1, 1.3)), .66 + .5 * ease(t, .1, 1.4)); hd = BIRD + V(-.24, .84, 0) * .36; e0 = cam(hd); c.save(); z = cl((t - .9) / (d - .9)) ** .62; into(c, e0, z * .82, 26) if z > 0 else None
    if A[0] < 1: grove(c, cam, t, 'gold', False)
    c.drawPaint(paint(ink, A[0])); glow(c, cam(BIRD + V(0, .2, 0)), 900, '#3a5ab8', .55 * A[0] * (1 - A[2] * .5)); A[1] < 1 and seen(c, 1 - A[1], lambda: perchtree(c, cam, TREE, BIRD, t, 7., 'night', 4)); woodbird(c, cam, BIRD, t=t)
    if A[2] > 0: o = skia.Path(); o.addRect(skia.Rect.MakeLTRB(-4000, -4000, 6000, 5000)); r = lerp(300, .30 * .36 * float(e0[2]), A[2]); o = skia.Op(o, oval(e0[:2], r, r), skia.PathOp.kDifference_PathOp); c.drawPath(o, paint(ink, A[2]))
    c.restore(); b = max(0, math.sin(t * 7.2)) ** 6; ray(c, (W / 2, H / 2), 1700, 24, '#a8c4ff', .05 * A[0] + .09 * b * A[1], t * .1)
# ---------------------------------------------------------------- 10. fingers open
def loose(c, t, d):
    g = .95; P = MARK; cam = move(t, (0, P + V(.62, 1.40, 1.02), P + V(.16, 1.31, .05), 1.5, .05), (g, P + V(.55, 1.40, .95), P + V(.16, 1.31, .05), 1.6, .05), (d, P + V(.75, 1.37, 1.25), P + V(.2, 1.29, 0), 1.35, 0), e=eout); r = t > g; q = 1 - ease(t, g, g + .4); pen = Soft(c, LIGHT); tone(c, lambda: grove(c, cam, 0, 'gold'), '#5a6ab8', q, 1 - .45 * q); r and speedlines(c, (W * .42, H * .5), .5 * (1 - ease(t, g, g + .5)), 46, '#fff6d8', t, 520)
    shadow(c, cam, P[0], 0); WHO['arjuna'].draw(pen, cam, aim(pen, P[0], 0, 0. if r else 1. + .02 * math.sin(t * 30), t, nocked=not r, face='calm' if not r else blend('calm', 'awe', ease(t, g + .1, g + .5)), hairwind=(-.5 if r else .1, .1)), t); flash(c, .6 * (1 - ease(t, g, g + .17)) if r else 0)
# ---------------------------------------------------------------- 11. riding with the arrow, from his bow to the bird
def flight(c, t, d):
    A, B = MARK + V(.5, 1.38, .05), BIRD + V(-.40, .30, 0); u = uni(B - A); s = lerp(-.1, 1., (t / d) ** 1.2); tip = lerp(A, B, s); cam = Cam(tip - u * .95 + V(0, .13, .17), tip + u * 1.5, .78, .05 * math.sin(t * 9)); grove(c, cam, t * .3, 'gold'); speedlines(c, cam(tip + u * 6), .38, 40, '#ffffff', t, 560); dart(c, cam, tip + V(0, math.sin(t * 60), math.cos(t * 60)) * .004, u)
# ---------------------------------------------------------------- 12. the hit, held for a heartbeat
def hit_(c, t, d):
    h = .16; u = max(0, t - h - .20); hd = BIRD + V(-.24, .84, 0) * .36; cam = Cam(BIRD + V(-.35, .28, 1.35) + shake(t, .04 * (1 - ease(t, h, h + .5)) * (t > h)), BIRD + V(-.02, .22, 0), 1.2, -.03); g = hd + V(1.25 * u, 1.3 * u - 4.9 * u * u, .2 * u); grove(c, cam, t, 'gold', head=g if u > 0 else None, spin=10 * u); v = uni(BIRD + V(0, .22, 0) - V(MARK[0], 1.15, 0)); e = cam(hd); tip = hd + v * ((t - h) * 16 if t < h else .10 + 9 * u)
    dart(c, cam, tip, v); burst(c, e, 330, cl((t - h) / .45), '#fff6d8', 14); q = np.random.default_rng(3)
    if u > 0:
        for i in range(26): m = hd + V(q.uniform(-.4, 1.6), q.uniform(-.2, 1.5), q.uniform(-.8, .8)) * u - V(0, 4.9, 0) * u * u; k = cam(m); o = q.uniform(0, TAU) + u * 9; flat(c, poly([k[:2] + rotZ(o)[:2, :2] @ V(*w) for w in ((-13, 0), (13, 6), (-6, 11))]), ('#c8703a', '#f0dcb4', '#e8b84a')[i % 3])
    flash(c, .85 * (1 - ease(t, h, h + .16)) if t > h else 0)
# ---------------------------------------------------------------- 13. what comes down on Bhim, who came to look at the fruit
def looksup(t, g, B):
    """Bhim, who came to look at the fruit: his pose at time t; g is when it lands on him."""
    bo = ease(t, g, g + .07) * (1 - ease(t, g + .1, g + .5)); return {**alive(stand(B[0], B[2], -.35, .75 - .06 * bo), t, 2), 'head': (-.4, -.45 + .85 * bo + .55 * ease(t, g + .5, g + .8), .12 * bo), 'face': 'happy' if t < g else blend('shock', 'laugh', ease(t, g + .8, g + 1.1)), 'handR': lerp(V(B[0] - .28, .8, 1.0), V(B[0] - .20, 1.52, .86), ease(t, g + .15, g + .4)), 'gripR': 'open'}
def bonk(c, t, d):
    B = V(5.15, 0, .75); g = .75; ball = Body(); birdhead(ball, V(0, 0, 0), .36, rotY(1.25) @ rotZ(9 * g)); HD, _ = crown_of('bhim', looksup(g, g, B)); at = once('the bird lands on bhim', lambda: touches('bhim', looksup(g, g, B), HD + V(0, .9, 0), HD - V(0, .6, 0), shape=ball))['p']; cam = Cam((4.95, 1.30, 3.1), (4.95, 1.28, 0), 1.35) ; grove(c, cam, t, 'gold', head=(0, -9, 0)); pen = Soft(c, LIGHT); u = t - g; hd = tossed(t, at, g, at + V(0, 2.8, 0), V(B[0] + .62, .07, B[2] + .55), .22)
    together(pen, c, cam, [('bhim', looksup(t, g, B))], t)
    b = Body(); birdhead(b, hd, .36, rotY(1.25) @ rotZ(9 * t if hd[1] > .08 else .5)); put(c, cam, b, 2.4, pen); u > 0 and [star(c, cam(V(B[0] + .24 * math.cos(t * 7 + i * 2.1), 1.74 + .04 * math.sin(t * 5 + i), B[2] + .24 * math.sin(t * 7 + i * 2.1)))[:2], 17, '#ffe06a', 4, .35) for i in range(3) if u < 1.1]
# ---------------------------------------------------------------- 14. the teacher's arms
def proud(c, t, d):
    X = MARK[0]; cam = move(t, (0, (X - .15, 1.34, 1.75), (X - .15, 1.24, 0), 1.2), (d, (X - .35, 1.36, 2.5), (X - .45, 1.14, 0), 1.25)); grove(c, cam, t, 'gold', head=(0, -9, 0)); pen = Soft(c, LIGHT); k = ease(t, .1, .7)
    clap = lambda x, z: {'handR': V(x + .10, 1.12 + .05 * math.sin(t * 16), z + .38), 'handL': V(x + .20, 1.16 - .05 * math.sin(t * 16), z + .36), 'gripL': 'flat', 'gripR': 'flat'}
    together(pen, c, cam, [('yudhishthira', {**alive(stand(-1.0, -1.0, .5), t, 1), 'face': 'happy', **clap(-1.0, -1.0)}), ('ashwatthama', {**alive(stand(-1.75, -1.1, .5), t, 5), 'face': 'happy', **clap(-1.75, -1.1)}), ('arjuna', namaste({**stand(X + .36, .02, -.42), 'lean': (0, .04 * k), 'head': (-.62, .08 * k, 0), 'face': blend('calm', 'happy', k)}, cl((t - .5) / .8), 0, .6)),
        ('drona', {**stand(X - .34, .02, .85), 'lean': (0, .06 * k), 'head': (.9, .10 + .03 * math.sin(t * 2), 0), 'face': blend('calm', 'happy', k), 'handL': lerp(V(X - .05, .9, .3), V(X + .15, 1.145, .02), back(t, .15, .8, 1.1)), 'gripL': 'flat', 'handR': V(X - .52, .92, .2)})], t); petals(c, t, 26)
# ---------------------------------------------------------------- 15. one archer on the bank, and his reflection
def last(c, t, d):
    cam = move(t, (0, (.25, .62, 2.9), (.1, .80, 0), 1.2), (d, (.0, .72, 4.6), (.0, .85, 0), 1.2)); y = float(cam((0, 0, .30))[1]); far = float(cam((0, 0, -.6))[1])
    def up_(q):
        sky(q, cam, t, 'dusk', sun=(1.2, 10., -120)); hills(q, cam, 'dusk', 2); floor(q, cam, '#5a2450', disc(900, 0, 0)); silhouette(q, lambda: (q.drawRect(skia.Rect.MakeLTRB(-20, far, W + 20, y + 3), paint('#1a0a24')), WHO['arjuna'].draw(Soft(q), cam, archer(Soft(q), 0, 0, 1.2, ease(t, .3, 1.6), .25, face='calm', hairwind=(.3 + .08 * math.sin(t * 2), .1), wind=(.6, .15, 0), t=t), t), [fern(q, cam, (x, 0, .12), .42 + .1 * (i % 3), t + i, '#1a0a24') for i, x in enumerate((-4.6, -3.4, -2.2, 2.4, 3.3, 4.5))]), '#1a0a24')
    up_(c); c.drawRect(skia.Rect.MakeLTRB(0, y, W, H), paint(shader=lin((0, y), (0, H), (0, '#a8406a'), (1, '#3a2560')))); mirror(c, y, up_, .62, '#6a3272', t); fade(c, ease(t, d - .6, d))

# for every later film: what was drawn here gets a name (GUIDE.md, "The library")
LIBRARY = {'drona\'s grove': dict(kind='place', code='grove', at='teacher:4.4', about='a clearing in the forest: one big tree on the right with a long low bough, hills and a pale sky behind', use="grove(c, cam, t, mood='day')"),
           'the wooden bird': dict(kind='thing', code='woodbird', at='focus:4.6', about='a small carved bird, white head, yellow beak, brown body, green wings', use='woodbird(c, cam, place, t=t)')}
# who says what: films/eye_say.json. Lines 1-12 are spoken by the people in the picture, and their mouths move by themselves
SHOTS = [(4.6, opening), (6.1, perch, [(0, .5)]), (5.4, teacher, [(1, .5)]), (3.4, lineup), (3.4, ask, [(2, .3)]), (7.5, sees, [(3, .3)]), (3.0, aside, [(4, .1)]), (9.9, others, [(5, .4), (6, 4.9), (7, 7.6)]), (4.4, ready, [(8, 1.5)]), (8.8, focus, [(9, .6), (10, 2.2), (11, 4.5)]), (2.1, loose, [(12, .1)]), (1.1, flight), (1.4, hit_), (2.3, bonk), (4.4, proud, [(13, .5)]), (6.0, last, [(14, .5)])]

def score(m, S, L):
    T = sum(q[0] for q in SHOTS); B = mu.bed; f = m.fx
    B(m, 0, S['teacher'], 'introduction'); f(mu.shimmer(), .7, .20); mu.air(m, S['perch'], S['focus'] + 1.5, 'forest'); B(m, S['ask'] - .2, S['ready'] - .2, 'practice', g=.9); mu.air(m, S['hit_'] + .5, S['last'] + .5, 'forest'); B(m, S['proud'] + .2, T, 'lesson')  # three pieces, and between them only the forest, his heart and the wind
    f(mu.shimmer(), .1, .3); f(mu.shimmer(), S['perch'] - .6, .25); f(mu.whoosh(.35), S['teacher'] + .3, .3); [f(mu.wood((62, 64, 66, 69, 71)[i]), S['lineup'] + .5 + i * .30, .22) for i in range(5)]
    [f(mu.bell((86, 88, 90, 93, 95, 98)[i], 1), S['sees'] + .55 + i * .38, .10) for i in range(6)]; [f(mu.footstep(), S['aside'] + .8 + i * .44, .25) for i in range(4)]; [f(mu.whoosh(.3), S['others'] + i * .12, .35) for i in range(3)]; [f(mu.slide(420, 210, .35), S['ready'] - 1.5 + i * .25, .14) for i in range(3)]
    [f(mu.heartbeat(), S['focus'] + i * .87, .5 + .06 * i) for i in range(8)]; f(mu.wind(7., 200, 700), S['focus'], .10); f(mu.riser(1.2), S['loose'] - 1.3, .22); f(mu.twang(), S['loose'] + .95, 1.); f(mu.whizz(.5), S['loose'] + 1.0, .6); f(mu.whoosh(1.1, 400, 3500, .7), S['flight'], .7)
    f(mu.hit(), S['hit_'] + .16, .9); f(mu.wood(48), S['hit_'] + .16, .8); [f(mu.wood(70 + 2 * i), S['hit_'] + .5 + .13 * i, .12) for i in range(4)]; f(mu.thud(.6), S['bonk'] + .75, .7); mu.sting(m, S['bonk'] + .82, 'comic'); f(mu.cheer(1.6), S['proud'] + .3, .14)
