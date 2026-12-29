"""Music and noises for the Bhim film, cut to the same running order as the picture. python3 films/bhim_score.py voicedir out.wav"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__)); sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
import bhim as film; from sound import *; import numpy as np
S = {s[1].__name__: float(film.START[i]) for i, s in enumerate(film.SHOTS)}; M = Mix(film.T); m, x = M.music, M.fx; D = 50; r = np.random.default_rng(4)
def chord(t, d, ns, g, br=1500, a=.4, rel=.8): [m(strings(n, d, br, a, rel), t, g, -.6 + 1.2 * i / max(1, len(ns) - 1)) for i, n in enumerate(ns)]
def bubbles(t0, t1, g=.05, k=9): [x(bubble(r.uniform(280, 900)), t, g * r.uniform(.4, 1), r.uniform(-.6, .6)) for t in np.sort(r.uniform(t0, t1, int((t1 - t0) * k)))]
# 1 thrown in
t = S['sink']; x(splash(), t, .75); chord(t + .1, 4.2, (38, 50, 57, 62, 65), .05, 900, .8); m(flute([(74, .7), (77, .4), (76, .5), (74, .4), (72, .5), (69, 1.2)]), t + .6, .06); bubbles(t + .3, t + 4.6); m(drum(40, 3, .1), t, .6)
# 2-4 the camp: plucked, cheeky
bt = .3; q = S['treeshake']
def cheeky(t0, t1, g=.10):
    bass = (38, 45, 38, 45, 43, 50, 45, 40); top = (62, 66, 69, 66, 67, 71, 69, 64); i = 0
    while t0 + i * bt < t1: t = t0 + i * bt; m(pizz(bass[i // 2 % 8] + 12), t, g * 1.3, -.3) if i % 2 == 0 else (m(pizz(top[i // 2 % 8]), t, g * .8, .3), m(pizz(top[i // 2 % 8] + 5), t, g * .6, .4)); m(tak(330 if i % 4 else 250), t, .035, .1); i += 1
cheeky(q, q + 2.6); m(flute([(78, .15), (79, .15), (81, .3), (78, .3), (76, .15), (74, .45)]), q + .1, .045); m(flute([(69, .3), (70, .3), (69, .3), (65, .5)]), q + 1.5, .05); x(whoosh(.5, 400, 2500), q + 1.2, .22); [x(crunch(.10), q + 1.75 + i * .35, .14, -.4) for i in range(3)]
[x(crunch(.09), q + 2.75 + i * .085, .22 * min(1, .4 + i * .08), (-.2, .2)[i % 2]) for i in range(11)]; x(rumble(1.0), q + 2.7, .4); x(slide(1300, 330, .5), q + 3.35, .11); x(drum(55, .7, .7), q + 3.83, .8); x(slide(190, 420, .3, .15), q + 3.86, .13); [x(wood(76 - i * 2), q + 3.1 + i * .13, .07, .3) for i in range(8)]; [m(wood(n), q + 4.1 + i * .22, .12 + .03 * i) for i, n in enumerate((62, 57, 50))]
p = S['poison']; chord(p, 1.9, (38, 44, 50, 56), .055, 800, .3, .3); [x(bubble(700 + 120 * i), p + .55 + i * .25, .16) for i in range(4)]; [m(pizz(n), p + .15 + i * .22, .10) for i, n in enumerate((50, 51, 50, 51, 53, 51))]; x(slide(500, 900, .08), p + 1.42, .07, -.4); x(slide(500, 900, .08), p + 1.70, .07, .4); x(bell(86, 1.2), p + 2.1, .11); x(bell(93, 1.2), p + 2.16, .07); chord(p + 2.0, .8, (50, 54, 57, 62), .06, 2400, .03, .3)
e = S['feast']; bt = .15; cheeky(e, e + 2.25, .10); [x(crunch(), e + i * .121, .16, (-.2, .2)[i % 2]) for i in range(19)]; [x(wood(74 + i % 5) * .6 + 0, e + .14 * i + .1, .10, .5) for i in range(16)]; x(slide(170, 120, .6, .1), e + 2.32, .16); x(slide(700, 180, .5), e + 2.75, .10); x(drum(44, 1.1, .8), e + 3.22, .95); x(crunch(.2), e + 3.26, .2, .4); m(drum(38, 2.2, .1), e + 3.3, .5); m(strings(38, .8, 600, .05, .5), e + 3.3, .1)
# 5 the city: wonder
c = S['reveal']; chord(c, 2.9, (38, 50, 57, 62, 66, 69), .06, 2600, .7, .6); chord(c + 3.0, 2.6, (43, 50, 59, 62, 67, 71), .065, 2900, .4, .8); [m(pluck(n, 2.5), c + .1 + i * .18, .075, -.6 + i * .04) for i, n in enumerate((62, 66, 69, 74, 78, 81, 86, 81, 78, 74, 78, 81, 86, 90, 93, 98, 95, 93, 91, 86, 83, 79, 83, 86, 91, 95, 98))]; [m(bell(n, 3), c + .5 + i * .8, .05, (-.4, .4)[i % 2]) for i, n in enumerate((86, 90, 93, 98, 95, 91))]; m(flute([(81, .8), (83, .3), (86, 1.3), (85, .3), (81, .9), (83, .5), (86, 1.4)]), c + .3, .055); bubbles(c, c + 6, .04); x(rumble(2.5), c, .16)
# 6 snakes
b = S['bite']; chord(b, 2.1, (38, 44, 50, 53), .05, 1100, .2, .3); [m(strings(n, .09, 2500, .01, .06), b + i * .15, .07, (-.4, .4)[i % 2]) for i, n in enumerate([62, 63] * 8)]; [m(drum(70, .4, .4), b + i * .3, .2 + .03 * i) for i in range(8)]
[(x(whoosh(.3, 900, 5000), b + .6 + i * .13, .22, (-.6, .6)[i % 2]), x(crunch(.07), b + 1.0 + i * .13, .5, (-.6, .6)[i % 2])) for i in range(8)]; x(whoosh(.5, 700, 5000), b + 1.75, .3); x(bell(98, 1.8), b + 2.36, .28); x(bell(103.5, 1.2), b + 2.38, .16); [x(wood(96 - i * 3), b + 2.75 + i * .12, .07) for i in range(4)]; m(wood(55), b + 3.2, .12); m(wood(49), b + 3.45, .14)
# 7 inside him, then awake
v = S['veins']; H = v + 2.3 * .62; [m(drum(58, .5, .2), v + i * .36, .42) for i in range(4)]; [m(drum(52, .4, .1), v + .13 + i * .36, .3) for i in range(4)]; [x(bubble(330 + 90 * (i % 4)), v + .1 + i * .085, .13, (-.6, .6)[i % 2]) for i in range(15)]; m(strings(50, 1.2, 1500, 1.0, .05), v + .1, .09); m(strings(51, 1.2, 1700, 1.0, .05), v + .1, .07); x(drum(45, 1.2, .8), H, .9); [x(bell(74 + k, 1.6), H + .05 + i * .07, .09, r.uniform(-.5, .5)) for i, k in enumerate((0, 4, 7, 12, 16, 19, 24, 28))]
w = S['wake']; O = w + .62; x(bell(98, .6), w + .42, .16); m(pizz(86), w + .42, .12); m(drum(40, 2.6, .6, 3), O, 1.); x(whoosh(.5, 200, 3000, .3), O - .08, .6); [x(crunch(.05), O + .02 + i * .03, .5, r.uniform(-.6, .6)) for i in range(7)]; chord(O, 1.1, (38, 50, 57, 62, 66, 74), .085, 3300, .02, .3)
# 8 the fight: quick, bright
F = S['fight']; bt2 = .195; pr = [(0, 7, 12, 16), (-3, 4, 9, 12), (-7, 0, 5, 9), (-5, 2, 7, 11)]
def run(t0, t1, g=1., st=0):
    i = 0
    while t0 + i * bt2 < t1 - .02:
        t = t0 + i * bt2; ch = pr[(i // 8 + st) % 4]; m(strings(D + 12 + ch[(0, 2, 1, 2, 3, 2, 1, 2)[i % 8]], bt2 * .7, 3600, .012, .08), t, .05 * g, (-.4, .4)[i % 2]); m(pluck(D + 24 + ch[(0, 1, 2, 3, 2, 1, 2, 3)[i % 8]], .5), t, .05 * g, .3)
        if i % 8 == 0: [m(strings(D + n, bt2 * 7.6, 2300, .04, .3), t, .055 * g, -.5 + .33 * j) for j, n in enumerate(ch)]; m(strings(D - 12 + ch[0], bt2 * 7.4, 900, .03, .2), t, .09 * g)
        k = (1, 0, .4, .7, 1, 0, .6, .5)[i % 8]; k and m(drum(56 if i % 4 == 0 else 86, .6, .4), t, .4 * k * g); m(tak(), t, .05 * g, .4); i += 1
run(F, F + 3.2); m(strings(74, .7, 3300, .04, .2), F, .08); m(strings(78, .35, 3300, .04, .2), F + .78, .08); m(strings(81, 1.1, 3300, .04, .3), F + 1.17, .08); m(strings(86, .6, 3300, .04, .3), F + 2.34, .08)
[x(whoosh(.34, 400, 2600), F + i * .365, .30, (-.5, .5)[i % 2]) for i in range(9)]; [(x(drum(95, .4, 1.2), F + q, .6, s), x(slide(500, 1500, .5), F + q + .05, .07, s)) for q, s in ((.35, .4), (.75, -.4), (1.15, .4), (1.55, -.4), (1.95, .4), (2.35, -.4))]
k = S['knot']; x(slide(240, 620, .35, .2), k + .05, .12); [m(pizz(n), k + .55 + i * .24, .14) for i, n in enumerate((57, 56, 55, 50))]; [x(wood(98 + (i % 2) * 3), k + .1 + i * .16, .035, .3) for i in range(9)]
# 9 family: warm
g = S['peer']; [m(pizz(n), g + .15 + i * .3, .09) for i, n in enumerate((50, 53, 52, 50))]; x(slide(300, 500, .12), g + 2.4, .05); chord(g + 2.42, 1.0, (50, 54, 57, 61), .04, 1500, .4, .4); G = g + 3.5; chord(G, 1.8, (38, 50, 57, 62, 66, 69), .07, 2300, .06, .5); m(flute([(78, .4), (81, .4), (83, .25), (81, .25), (78, .7)]), G + .05, .07); x(slide(260, 520, .22, .1), G, .11); [m(pluck(n, 2), G + i * .1, .08) for i, n in enumerate((62, 66, 69, 74, 78, 81))]
# 10 eight jars: each one a step higher
j = S['jars']; ns = (50, 52, 54, 55, 57, 59, 61, 62)
for i, (a, z) in enumerate(film.DR):
    nx = film.DR[i + 1][0] if i < 7 else 5.4; [x(bubble(260 + 35 * i + 60 * q), j + a + (z - a) * (.25 + .2 * q), .34) for q in range(4)]; chord(j + a, max(.2, z - a), (ns[i], ns[i] + 7, ns[i] + 12, ns[i] + 16), .035 + .005 * i, 1300 + 250 * i, .04, .12); m(drum(60, .5, .4), j + a, .3 + .06 * i); m(wood(ns[i] + 24), j + z, .14); x(wood(84 - i), j + z + .36, .12, (-.5, .5)[i % 2]); x(bell(74 + ns[i] - 50, 1.2), j + z, .07)
m(tak(300), j + 5.6, .1); x(burp(), j + 6.2, .75); x(slide(300, 900, .5, .05), j + 6.65, .06); x(rumble(.8), j + 6.2, .3)
# 11 home
h = S['home']; bt = .3; cheeky(h, h + 1.2, .09); [x(crunch(.1), h + .1 + i * .39, .12, -.3) for i in range(3)]; x(rumble(1.2), h + .3, .8); [m(drum(66, .4, .3), h + .6 + i * .125, .08 + .06 * i) for i in range(6)]; U = h + 1.35; x(splash(1.8), U, .95); x(whoosh(.9, 300, 3500, .4), U, .4); m(strings(86, .8, 3500, .3, .1), U, .08); m(strings(74, .8, 3000, .3, .1), U, .08); L = h + 2.25; m(drum(38, 2.4, .8, 3), L, 1.); x(crunch(.3), L, .3); chord(L, .5, (38, 50, 57, 62), .08, 2600, .01, .3); x(slide(900, 700, .1), h + 2.68, .08, -.4); x(slide(500, 1100, .22), h + 2.80, .08); x(tak(260), h + 3.08, .3, .3); m(wood(74), h + 3.1, .12); m(wood(78), h + 3.25, .12)
# 12 the lesson, and a last bite
z = S['hero']; run(z, z + 3.6, .8, 0); chord(z, 3.2, (50, 57, 62, 66, 69), .05, 2400, .1, .3); m(strings(74, .75, 3300, .05, .2), z, .07); m(strings(78, .75, 3300, .05, .2), z + .78, .07); m(strings(81, 1.4, 3300, .05, .2), z + 1.56, .08); x(crunch(.2), z + 1.75, .55); [x(crunch(.1), z + 1.95 + i * .22, .12) for i in range(5)]; [x(pizz(74 + (i % 2)), z + .5 + i * .175, .04, -.6) for i in range(12)]; E = z + 3.68; m(drum(40, 2.2, .5, 2.5), E, 1.); chord(E, .8, (38, 50, 57, 62, 66, 74, 78), .085, 3400, .02, .8); m(bell(86), E, .12); m(bell(93), E + .02, .07)
at = {i: S[s[1].__name__] + o for s in film.SHOTS for i, o in s[2]}
finish(M, sys.argv[1] if len(sys.argv) > 1 else '', at, sys.argv[2] if len(sys.argv) > 2 else '/tmp/score.wav')
