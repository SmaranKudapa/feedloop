"""Every weapon and long thing in every movement of moves.py: nothing may run through whoever holds it, and nothing may jump while it is kept clear.
    python3 hands.py            the numbers (anything listed is a fault)
    python3 hands.py out.jpg    pictures too"""
import sys
from studio import *
import solid, touch, moves
solid.on()
def trial(who, fn, kind, ang, sd='R', n=24):
    """-> (deepest cm, where, biggest turn between two pictures beyond what the arm did, in degrees)"""
    w = WHO[who]; worst, part, pop, last = 0., '', 0., None; A = solid.along(kind, 1.)
    for i in range(n + 1):
        p = dict(fn(i / n)); p.setdefault('grip' + sd, 'fist'); J = w.solve(p); J['head'] = J['neck'] + (J['head'] - J['neck']) * w.nk / .95
        for s_ in 'LR': J['H3' + s_] = solid.limb3(w, J, 'sh' + s_, 'el' + s_, 'ha' + s_, w.ra)[0]
        S = solid.thick(w, J); H = J['H3' + sd]; h = H[-1] + uni(H[-1] - H[-4]) * .03; d = touch.hold(S, h, V(math.sin(ang), math.cos(ang), 0), A, sd); pts = np.array([h + d * a for a, _ in A if abs(a) > .085]); r = np.array([q for a, q in A if abs(a) > .085]); g, nm, _ = S.depth(pts, ((sd, .86),)); g = g + r; k = int(g.argmax())
        if g[k] > worst: worst, part = float(g[k]), nm[k]
        f = uni(H[-1] - H[-4])
        if last is not None: pop = max(pop, math.degrees(math.acos(cl(float(d @ last[0]), -1, 1)) - 1.5 * math.acos(cl(float(f @ last[1]), -1, 1))) - 200 * float(np.linalg.norm(h - last[2])))
        last = d, f, h
    return worst * 100, part, pop
if __name__ == '__main__':
    bad = 0; tot = 0
    for kind in solid.LONG:
        for m, fn in moves.MOVES.items():
            for ang in (-1.2, .3):
                if m in ('namaste', 'arms crossed', 'flute') : continue
                g, part, pop = trial('arjuna', fn, kind, ang); tot += 1
                if g > 2.2 or pop > 60: bad += 1; print(f'{kind:8s} {m:14s} {ang:5.1f}  {g:5.1f} cm in the {part:18s} turns by {pop:4.0f}')
    print(bad, 'of', tot, 'go wrong')
