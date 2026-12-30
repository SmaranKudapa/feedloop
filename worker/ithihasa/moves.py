"""The body tested in motion: 24 different actions, written the way a director writes them (where hands and feet go, no hints for elbows), and thousands of random poses.
    python3 moves.py out.jpg        pictures of every action (SOLID=1: as solids) and what is wrong with them
    python3 moves.py - 4000         only the numbers, with 4000 random poses"""
import os, sys, math
from studio import *
import anatomy
S = math.sin; P = math.pi
def st(x=0., z=0., yaw=0., h=.75, **k): return stand(x, z, yaw, h, **k)
def two(a, b, u): return lerp(np.asarray(a, float), np.asarray(b, float), u)
def path(u, *K): return keys(u, *[(i / (len(K) - 1), np.asarray(k, float)) for i, k in enumerate(K)])
MOVES = {
    'walk': lambda u: walk(-.4, 0, .9, .9 * u), 'run': lambda u: walk(-.9, 0, 1.3, 1.8 * u, L=.9, lift=.22, arms=.4), 'jump': lambda u: {**st(0, 0, .5, .75 - .22 * S(P * cl(u * 2.5)) * (u < .4) + .0, y=.45 * max(0, S(P * cl((u - .4) / .5)))), 'handL': V(.35, .8 + .8 * ease(u, .3, .5), .3), 'handR': V(-.35, .8 + .8 * ease(u, .3, .5), .3)},
    'mace overhead': lambda u: {**st(0, 0, .3), 'twist': .4 * S(P * u * 2), 'lean': (0, -.2 + .6 * ease(u, .4, .7)), **(lambda h: {'handR': h, 'handL': h + V(.05, -.10, .04)})(path(u, (-.25, 1.1, .3), (-.2, 1.65, -.1), (.05, 1.6, .3), (.15, .75, .5)))},
    'sword slash': lambda u: {**st(0, 0, .4), 'twist': lerp(-.6, .6, ease(u, .3, .7)), 'handR': path(u, (-.5, 1.2, -.1), (-.45, 1.55, -.05), (.1, 1.2, .5), (.4, .85, .3))}, 'punch': lambda u: {**st(0, 0, 1.0), 'twist': lerp(-.4, .6, S(P * u)), 'handR': two((-.05, 1.12, .28), (.55, 1.25, .25), S(P * u)), 'handL': V(.25, 1.18, .15)},
    'throw a spear': lambda u: {**st(0, 0, 1.2), 'twist': lerp(-.7, .5, ease(u, .3, .7)), 'handR': path(u, (-.3, 1.3, .15), (-.42, 1.45, .10), (.2, 1.6, .2), (.55, 1.2, .1)), 'handL': two((.45, 1.3, .1), (.1, .95, .3), ease(u, .4, .8))}, 'push': lambda u: {**st(-.2, 0, 1.45), 'lean': (0, .45), 'handL': V(.35 + .05 * S(6 * u), 1.05, -.1), 'handR': V(.35 + .05 * S(6 * u), 1.05, .15), 'footR': V(-.6, .05, .1)},
    'pull a rope': lambda u: {**st(0, 0, 1.4, .68), 'lean': (0, -.35), 'handL': V(.42 - .2 * u, 1.0, .02), 'handR': V(.22 - .2 * u, .98, .06), 'footL': V(.35, .05, 0)}, 'lift overhead': lambda u: {**st(0, 0, .2, .75 - .25 * (1 - u)), 'lean': (0, .7 * (1 - ease(u, .1, .6))), 'handL': two((.2, .35, .4), (.22, 1.62, .1), u), 'handR': two((-.2, .35, .4), (-.22, 1.62, .1), u)},
    'climb': lambda u: {**st(0, .3, P, .8), 'handL': V(.15, 1.3 + .25 * S(P * 2 * u), 0), 'handR': V(-.15, 1.3 - .25 * S(P * 2 * u), 0), 'footL': V(.12, .3 - .15 * S(P * 2 * u), .1), 'footR': V(-.12, .3 + .15 * S(P * 2 * u), .1)}, 'bow to feet': lambda u: {**st(0, 0, 1.1, .75 - .05 * u), 'lean': (0, 1.7 * u), 'handL': two((.2, .8, .1), (.45, .1, .1), u), 'handR': two((-.1, .8, .3), (.45, .1, .3), u)},
    'namaste': lambda u: {**st(0, 0, .4), 'handL': two((.3, .75, .1), (.10, 1.10, .24), ease(u, 0, .6)), 'handR': two((-.2, .75, .2), (.07, 1.10, .26), ease(u, 0, .6)), 'gripL': 'flat', 'gripR': 'flat'}, 'wave': lambda u: {**st(0, 0, .3), 'handR': V(-.42 + .10 * S(u * 12), 1.55, .1), 'gripR': 'open'},
    'scratch head': lambda u: {**st(0, 0, -.4), 'handR': V(-.10, 1.42 + .03 * S(u * 25), .02), 'gripR': 'claw'}, 'hands on hips': lambda u: {**st(0, 0, .5 * S(u * 6)), 'handL': V(.17, .82, .03), 'handR': V(-.17, .82, .03)},
    'arms crossed': lambda u: {**st(0, 0, .2), 'handL': two((.3, .8, .2), (-.10, 1.02, .20), ease(u, 0, .5)), 'handR': two((-.3, .8, .2), (.12, .98, .24), ease(u, 0, .5))}, 'eat': lambda u: {**st(0, 0, .5), 'handR': two((.0, .95, .35), (.07, 1.28, .16), .5 - .5 * math.cos(P * 2 * u))},
    'flute': lambda u: {**st(0, 0, .2), 'head': (.35, .05, -.1), 'handL': V(-.14, 1.25, .18), 'handR': V(-.30, 1.24, .12)}, 'look behind': lambda u: {**st(0, 0, .3), 'head': (.3 + 2.8 * u, 0, 0)}, 'kick': lambda u: {**st(0, 0, 1.3), 'lean': (0, -.3 * S(P * u)), 'footR': two((-.1, .05, .1), (.6, .8, .1), S(P * u)), 'footL': V(0, .05, -.1)},
    'fly': lambda u: {**fly((0, 1., 0), 1), 'handR': V(.55, 1.25, .1)} , 'sit down': lambda u: {**st(0, 0, .6, lerp(.75, .38, ease(u, 0, .8))), 'lean': (0, .5 * S(P * u)), 'footL': V(.35, .05, .2), 'footR': V(.15, .05, .4)}, 'dance': lambda u: {**st(0, 0, .5 * S(u * 6), .70 + .04 * S(u * 12)), 'lean': (.25 * S(u * 6), 0), 'handL': V(.38, 1.2 + .3 * S(u * 6), .1), 'handR': V(-.38, 1.2 - .3 * S(u * 6), .1), 'footL': V(.22, .05 + .15 * max(0, S(u * 12)), .1)},
}
def measure(size, fn, n=90):
    """Every fault, and how far an elbow or a knee leaps between two pictures beyond what the hands and feet do (0 = perfectly smooth)."""
    F, last, pop = {}, None, 0.
    for i in range(n + 1):
        p = dict(fn(i / n)); J = anatomy.solve(size, p)
        for k, v in anatomy.faults(size, J, p): F[k] = max(F.get(k, 0), v)
        if last is not None:
            for m, ends in (('elL', ('shL', 'haL')), ('elR', ('shR', 'haR')), ('knL', ('thL', 'foL')), ('knR', ('thR', 'foR'))): pop = max(pop, float(np.linalg.norm(J[m] - last[m]) - 2.2 * max(np.linalg.norm(J[e] - last[e]) for e in ends)))
        last = J
    return F, pop
def anypose(r):
    a = r.uniform(-3, 3); R = anatomy._ry(a); q = lambda k: R @ V(k * r.uniform(-.25, .55), r.uniform(.3, 1.7), r.uniform(-.25, .5)); return {**st(0, 0, a), 'lean': (r.uniform(-.3, .3), r.uniform(-.3, .8)), 'twist': r.uniform(-.6, .6), 'handL': q(1), 'handR': q(-1), 'footL': R @ V(r.uniform(.0, .3), r.uniform(.05, .4), r.uniform(-.3, .4)), 'footR': R @ V(-r.uniform(.0, .3), .05, r.uniform(-.3, .4))}
if __name__ == '__main__':
    who = WHO['bhim']; size = who.size_(); bad = 0
    for k, fn in MOVES.items():
        F, pop = measure(size, fn); F and (bad := bad + 1); print(f'{k:15s} pop {pop * 100:4.1f} cm  ', {a: round(b, 3) for a, b in F.items()} or 'ok')
    n = int(sys.argv[2]) if len(sys.argv) > 2 else 600; r = np.random.default_rng(4); C = {}
    for _ in range(n):
        p = anypose(r); J = anatomy.solve(size, p)
        for k, v in anatomy.faults(size, J, p): k = k.replace('handL', 'hand').replace('handR', 'hand').replace('armL', 'arm').replace('armR', 'arm').replace('kneeL', 'knee').replace('kneeR', 'knee').replace('shoulderL', 'shoulder').replace('shoulderR', 'shoulder'); C.setdefault(k, []).append(v)
    print(n, 'random poses:', {k: (f'{len(v) / n * 100:.1f}%', round(float(np.mean(v)), 3)) for k, v in C.items()})
    if sys.argv[1] != '-':
        if os.environ.get('SOLID', '1') != '0': import solid; solid.on()
        names = list(MOVES); cw, chh = 300, 330; s = skia.Surface(cw * 8, chh * 6); c = s.getCanvas(); cast = ['bhim', 'arjuna', 'rama', 'duryodhana', 'drona', 'krishna']
        for i, k in enumerate(names):
            for j, u in enumerate((.35, .8)):
                q = i * 2 + j; c.save(); c.translate(q % 8 * cw, q // 8 * chh); c.clipRect(skia.Rect.MakeWH(cw - 2, chh - 2)); c.drawPaint(paint('#5f9a94')); c.translate(cw / 2 - W / 2, chh / 2 - H / 2); cam = Cam((.5, 1.2, 3.6), (0, .88, 0), 1.0 * (1080 / H) * .98); WHO[cast[i % 6]].draw(Soft(c, (.6, -.8)), cam, MOVES[k](u), 1.); c.restore(); j or c.drawString(k, q % 8 * cw + 10, q // 8 * chh + 26, skia.Font(None, 22), paint('#ffffff'))
        s.makeImageSnapshot().save(sys.argv[1], skia.kJPEG, 92)
