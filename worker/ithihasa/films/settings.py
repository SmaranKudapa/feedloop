"""The places of Ithihasa: a journey without a word through five settings (land.py), to show what a place on this channel can be. Every shot travels, has something close to the lens,
somebody who belongs there, and a far distance.
    FILM=wide python3 studio.py films/settings.py sheet out.jpg 24 4"""
from studio import *
from land import *; from action import quake
from scene import Body, put, crv; import scene
import music as mu
LIBRARY = {}; FIX = {}
def says(c, text, t, d): note(c, text, ease(t, .6, 1.1) * (1 - ease(t, d - 1.0, d - .5)))
def dissolve(c, k, draw):
    """The next light over the one before: morning into day, evening into night."""
    if k <= 0: return
    if scene.skip(): return draw()
    p = skia.Paint(); p.setAlphaf(float(cl(k))); s = skia.Surface(W, H); g = s.getCanvas(); L = {q: scene.NOW[q] for q in ('layer', 'layers', 'cam', 'hands')}; scene.NOW.update(layer=None, layers={}, cam=None, hands=[]); draw(g); scene.NOW.update(L); im = s.makeImageSnapshot(); scene.NOW['keep'].append(im); c.drawImage(im, 0, 0, skia.SamplingOptions(skia.FilterMode.kLinear), p)
# ---------------------------------------------------------------- 0. between the lamps on the river, up to the city; a man greets the sun
RIVER = V(.9, -.62, -5.6)
def river(c, t, d):
    cam = move(t, (0, (-5.2, .38, 2.2), (.4, 1.7, -14), .84, -.03), (d * .5, (-2.0, .85, -1.6), (1.4, 2.6, -16), .86, 0), (d, (.05, .95, -3.65), (1.5, 1.9, -12), .90, .02), e=lambda u: u * u * (3 - 2 * u)); ganges(c, cam, t, 'dawn'); pen = Soft(c, (.3, -.9))
    WHO['karna'].draw(pen, cam, namaste({**stand(RIVER[0], RIVER[2], math.pi, y=RIVER[1]), 'through': True}, ease(t, .5, 1.6), 1., .25), t)
    q = cam(RIVER + V(0, .64, 0)); [c.drawPath(oval(q[:2], (.35 + .5 * ((t * .35 + i / 3) % 1)) * q[2], (.35 + .5 * ((t * .35 + i / 3) % 1)) * q[2] * .24), paint('#fff4e0', .55 * (1 - (t * .35 + i / 3) % 1), stroke=2.5)) for i in range(3)]; says(c, 'Hastinapur, on the Ganga', t, d)
# ---------------------------------------------------------------- 1. through the leaves into the glen
def glen(c, t, d):
    cam = move(t, (0, (4.6, .75, 6.6), (.6, 1.7, -8), .92, .05), (d, (.2, 1.75, 1.7), (-.4, 3.0, -13), .80, -.02), e=lambda u: 1 - (1 - u) ** 1.7); falls(c, cam, t, 'day'); pen = Soft(c, (.5, -.85))
    together(pen, c, cam, [('rama', {**alive(sit(-1.55, -1.5, math.pi - .25), t, 1), 'head': (math.pi - .9, 0, 0), 'face': 'kind'}), ('sita', {**alive(sit(-2.35, -1.6, math.pi + .15), t, 2), 'handR': V(-2.46, .80 + .03 * math.sin(t * 2), -1.98), 'gripR': 'point', 'head': (math.pi + .1, -.12, 0), 'face': 'happy'})], t)
    L = Body(); m = L.mat('#0f4a3e', shade=.2, cast=False); m2 = L.mat('#1a6a4c', shade=.2, cast=False)
    for i in range(9): s_ = -1 if i % 2 else 1; r = cam.p + cam.f * (.75 + .05 * i) + cam.r * s_ * (.62 + .10 * (i % 3) + .16 * t) + cam.u * (.44 - .10 * i); e = r - cam.r * s_ * (.34 + .05 * (i % 2)) - cam.u * (.10 + .03 * math.sin(t * 1.4 + i)); L.ribbon(crv([r, lerp(r, e, .5) + cam.u * .05, e], 4), [cam.u] * 9, np.interp(np.linspace(0, 1, 9), [0, .4, 1], [.012, .055, .002]), .002, (m, m2)[i % 2])
    t < d * .55 and soft(c, lambda: put(c, cam, L, 0., t=t, throw=False), 7); says(c, 'The forest of Dandaka', t, d)
# ---------------------------------------------------------------- 2. up over the edge: one who sits above the clouds
def summit(c, t, d):
    cam = move(t, (0, (-.62, .78, -1.25), (-.02, .92, -2.6), 1.10, .04), (d * .45, (-1.7, 1.15, 1.6), (.3, 1.7, -7), .92, 0), (d, (-3.4, 4.4, 9.0), (.8, 3.2, -14), .82, -.03), e=lambda u: u * u * (3 - 2 * u)); heights(c, cam, t, 'dawn'); pen = Soft(c, (.4, -.9)); p = sit(-.1, -2.6, .15)
    if not scene.skip(): b = Body(); s_, w = b.mat('#8a84a8', shade=.3), b.mat('#f4c878', shade=.24); b.lathe(V(-.1, -.02, -2.6), [(.74, 0), (.70, .08), (.62, .10)], s_, 22); put(c, cam, b, 1.6, t=t)
    p = {k: (v + V(0, .09, 0) if k in ('hip', 'footL', 'footR', 'handL', 'handR') else v) for k, v in p.items()}; WHO['shiva'].draw(pen, cam, {**p, 'face': 'asleep', 'head': (.12 + .05 * math.sin(t * .5), .03 + .03 * math.sin(t * 1.5), 0), 'hip': p['hip'] + V(.012 * math.sin(t * .7), .014 * math.sin(t * 1.5), 0), 'lean': (.02 * math.sin(t * .7), .035 * math.sin(t * 1.5)), 'wind': (.7, .1, 0), 'hairwind': (.35, .05)}, t); says(c, 'Kailash', t, d)
# ---------------------------------------------------------------- 3. down the hall
def hall(c, t, d):
    u = ease(t, 0, d); cam = Cam((lerp(1.9, -.55, u) + .5 * math.sin(u * 3.1), lerp(.55, 2.10, u), lerp(8.2, -19.1, u)), (lerp(-.6, .02, u), lerp(2.6, 2.22, u), lerp(-10, -23, u)), lerp(.80, 1.12, u), .05 * math.cos(u * 3.1)); greathall(c, cam, t, 'gold'); pen = Soft(c, (-.5, -.85)); y = 1.72
    if not scene.skip(): b = Body(); s_, g_ = b.mat('#b02a34', shade=.3), b.mat('#f0b83a', shade=.38, gloss=.5); b.box(V(0, 1.10, -20.98), V(.42, .07, .24), s_); b.box(V(0, .98, -20.98), V(.46, .06, .28), g_); put(c, cam, b, 1.4, t=t)
    WHO['duryodhana'].draw(pen, cam, {**sit(0, -21.55, 0, y=y - .14), 'footL': V(.18, 1.22, -21.02), 'footR': V(-.18, 1.22, -21.02), 'kneeL': (.2, .2, 1), 'kneeR': (-.2, .2, 1), 'handL': V(.27, 1.98, -21.16), 'handR': V(-.27, 1.98, -21.16), 'gripL': 'fist', 'gripR': 'fist', 'head': (-.1, .06, -.12), 'face': 'smug', 'lean': (.06, 0), 'through': True}, t); says(c, 'The hall of the Kauravas', t, d)
# ---------------------------------------------------------------- 4. the morning of the war: two armies that do not move yet
def dawnfield(c, t, d):
    cam = move(t, (0, (2.7, .62, 2.9), (-.2, 1.75, -1.5), .92, .04), (d * .38, (3.4, 1.6, 5.6), (0, 2.2, -6), .88, 0), (d, (1.0, 13.5, 26), (0, 1.2, -9), .86, -.02), e=lambda u: u * u * (3 - 2 * u)); warfield(c, cam, t, 'dawn', 0, junk=0., smoke=False, clear=3); pen = Soft(c, (.4, -.9))
    for side, z0, z1, yaw, sd in (('evil', -44, -16, 0., 1), ('good', 11, 24, math.pi, 2)): P = rows(-46, 46, z0, z1, 1.5, 1.9, .10, sd); P = P[np.hypot(P[:, 0] - cam.p[0], P[:, 1] - cam.p[2]) > 2.0]; legion(c, cam, P, side, t, 'dawn', yaw, 'stand', sd, 15.)
    if not scene.skip(): [elephant(c, cam, (x, 0, -19), 3.0, 1, 0., t + i, turn=-math.pi / 2) for i, x in enumerate((-22, -9, 9, 22))]
    chariot(c, cam, 0, 0, 1, 0., t, horses=4, flag='#e8862a', gait=0.); y = .72; together(pen, c, cam, [('arjuna', {**alive(stand(-.36, .02, .35, y=y), t, 1), 'handL': V(-.02, 1.42, .28), 'head': (.5 - .9 * ease(t, .6, 2.), .02, 0), 'face': 'worry', 'held': held(lambda J: bow(pen, J, 'L', k=.85), L=GRIP('bow'))}), ('krishna', {**alive(stand(.34, -.05, .25, y=y), t, 2), 'handR': V(.02, 1.92, .22), 'gripR': 'open', 'head': (-.35, 0, 0), 'face': 'kind'})], t); mist(c, cam, t, 'dawn', (-12, -24, -40), 1.8, .42); says(c, 'Kurukshetra, before the first arrow', t, d)
# ---------------------------------------------------------------- 5. evening falls on the city, and the lamps go out on the water
def evening(c, t, d):
    cam = move(t, (0, (-7.5, 1.0, 1.5), (3, 5.6, -28), .84, .02), (d, (-3.5, 3.4, 7.5), (2, 7.4, -30), .84, 0), e=lambda u: 1 - (1 - u) ** 2); k = ease(t, .8, 3.4); draw = lambda m: lambda g=None: ganges(g or c, cam, t, m, lamps=60, boats=7)
    k < 1 and draw('dusk')(); k > 0 and dissolve(c, k, lambda g=None: draw('night')(g)); title(c, ['Ithihasa'], ease(t, 3.2, 4.2))

SHOTS = [(7.4, river), (6.6, glen), (7.4, summit), (6.6, hall), (8.2, dawnfield), (8.0, evening)]
def score(m, S, L):
    """The opening tune over river and forest; only wind on the mountain; the court; only banners on the field; and the tune's last answer over the evening lamps."""
    T = sum(q[0] for q in SHOTS); f = m.fx; mu.bed(m, .3, S['summit'] + .2, 'introduction'); mu.bed(m, S['hall'] - .9, S['dawnfield'] + .4, 'court'); mu.bed(m, T - 10.4, T, 'lesson')
    mu.air(m, 0, S['glen'], 'river', 1.); mu.air(m, S['glen'], S['summit'], 'forest', 1.); mu.air(m, S['summit'], S['hall'], 'mountain', 1.1); mu.air(m, S['hall'], S['dawnfield'], 'palace', .8); mu.air(m, S['dawnfield'], S['evening'], 'battlefield', .8); mu.air(m, S['evening'], T, 'river', .9)
    [f(mu.bell(74, 3), .6 + i * 2.6, .07, .3) for i in range(3)]; [f(mu.splash(1.), 2.2 + i * 2.4, .07, -.3) for i in range(2)]; f(mu.waves(S['summit'] - S['glen']), S['glen'], .20); f(mu.bell(62, 5), S['summit'] + 1.2, .20); f(mu.bell(62, 5), S['summit'] + 4.6, .14); [f(mu.flap(), S['summit'] + .4 + i * .9, .16, -.3 + .1 * i) for i in range(6)]
    f(mu.whoosh(1.4, 150, 900), S['hall'], .22); f(mu.shankh(3.0, 57), S['dawnfield'] + 3.0, .26, -.4); f(mu.shankh(2.8, 52), S['dawnfield'] + 4.6, .20, .5); [f(mu.flap(), S['dawnfield'] + .5 + i * .8, .14, math.sin(i)) for i in range(9)]; f(mu.trumpet(), S['dawnfield'] + 6.2, .10, .6); f(mu.shimmer(), S['evening'] + 3.1, .22)
