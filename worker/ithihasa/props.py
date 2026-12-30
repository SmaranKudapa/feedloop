"""Things people hold and ride. item(pen, J, 'R', 'gada', angle) draws a weapon through that hand; pass it to held() so the fingers close over it:
    held(lambda J: item(pen, J, 'R', 'sword', .3), R=GRIP('sword', .3))
angle: 0 = straight up, + = leaning to screen right. bow(): the string is really pulled to the other hand."""
from toon import *
from epic import GOLDL, GOLDC, GOLDD
STEEL, WOOD = '#c8d4e0', '#8a5a2e'
def GRIP(kind='sword', ang=0.): return ('dir', math.cos(ang), math.sin(ang), .5)
def item(pen, J, sd, kind, ang=0., k=1., t=0.):
    """kinds: gada sword spear trishul axe vajra chakra conch lotus flute bow arrow noose shield staff book mala kamandalu damaru veena diya"""
    h = J['P' + sd][-1]; S = J['S'] * k; d = V(math.sin(ang), -math.cos(ang)); n = perp(d); lw = max(1.4, S * .0045); at = lambda a, b: h + d * a * S + n * b * S; c = pen.c; bar = lambda a, b, r0, r1, col: pen.shape(rib([at(a, 0), at((a + b) / 2, 0), at(b, 0)], np.array([r0, (r0 + r1) / 2, r1]) * S), col, lw, S * .006)
    if kind == 'gada':
        bar(-.16, .46, .019, .024, GOLDC); m = at(.62, 0); pen.shape(oval(m, S * .150, S * .165, ang), GOLDC, lw, S * .05, lambda c: [c.drawPath(oval(m, S * .150 * v, S * .165, ang), paint(GOLDD, .8, stroke=S * .008)) for v in (.35, .72)] + [c.drawPath(oval(m, S * .15, S * .05, ang), paint(GOLDD, .8, stroke=S * .010))]); pen.shape(poly([at(.77, -.03), at(.90, 0), at(.77, .03)]), GOLDC, lw); pen.shape(oval(at(-.17, 0), S * .032, S * .032), GOLDC, lw)
    elif kind == 'sword': pen.shape(smooth([at(.04, -.026), at(.30, -.030), at(.58, -.020), at(.72, .012), at(.56, .034), at(.30, .026), at(.04, .024)], True, .5), STEEL, lw, S * .015, lambda c: c.drawPath(smooth([at(.06, 0), at(.35, -.004), at(.64, .008)], False), paint('#ffffff', .8, stroke=S * .008))); pen.shape(rib([at(.035, -.075), at(.05, 0), at(.035, .075)], np.full(3, .014 * S)), GOLDC, lw); bar(-.09, .03, .015, .015, '#7a2a1e'); pen.shape(oval(at(-.10, 0), S * .024, S * .024), GOLDC, lw)
    elif kind == 'spear': bar(-.75, .85, .012, .012, WOOD); pen.shape(smooth([at(.84, -.012), at(.92, -.045), at(1.12, 0), at(.92, .045), at(.84, .012)], True, .35), STEEL, lw, S * .02); pen.shape(oval(at(.84, 0), S * .022, S * .016, ang), GOLDC, lw); [pen.stroke([at(.80, 0), at(.70, k * .05 + .01 * math.sin(t * 5))], S * .012, '#d8281e') for k in (-1, 1)]
    elif kind == 'staff': bar(-.75, .75, .014, .016, WOOD)
    elif kind == 'trishul':
        bar(-.80, .78, .012, .012, GOLDC); pen.shape(poly([at(.74, -.016), at(1.0, -.026), at(1.12, 0), at(1.0, .026), at(.74, .016)]), STEEL, lw, S * .015); [pen.shape(rib(curve([at(.78, 0), at(.80, q * .10), at(.92, q * .125), at(1.05, q * .105)], 6), np.interp(np.linspace(0, 1, 19), [0, .8, 1], [.014, .016, .003]) * S), STEEL, lw, S * .01) for q in (-1, 1)]
    elif kind == 'axe': bar(-.30, .45, .014, .016, WOOD); pen.shape(smooth([at(.24, .012), at(.18, .16), at(.32, .20), at(.46, .16), at(.42, .012)], True, .5), STEEL, lw, S * .03)
    elif kind == 'vajra':
        bar(-.10, .10, .020, .020, GOLDC); [pen.shape(smooth([at(q * .08, -.02), at(q * .16, -.075), at(q * .26, -.045), at(q * .33, 0), at(q * .26, .045), at(q * .16, .075), at(q * .08, .02)]), '#fff0b0', lw, S * .02) for q in (-1, 1)]; [glow(c, at(q * .22, 0), S * .30, '#bfe4ff', .7 + .2 * math.sin(t * 20 + q)) for q in (-1, 1)]
    elif kind == 'chakra':
        m = at(.16, 0); glow(c, m, S * .36, '#ffd86a', .8); pen.shape(poly([m + V(math.cos(a), math.sin(a)) * S * (.155 if i % 2 else .125) for i in range(48) for a in (i / 48 * TAU + t * 9,)]), GOLDC, lw, S * .02); c.drawPath(oval(m, S * .092, S * .092), paint('#fff6d0', .85)); [c.drawLine(*map(float, m), *map(float, m + V(math.cos(a), math.sin(a)) * S * .12), paint(GOLDD, stroke=S * .010)) for a in (i / 8 * TAU + t * 9 for i in range(8))]; pen.dot(m, S * .025, GOLDC)
    elif kind == 'conch': S *= .72; pen.shape(smooth([at(-.04, -.02), at(.02, -.065), at(.12, -.070), at(.20, -.02), at(.24, .01), at(.18, .045), at(.08, .060), at(-.02, .035)]), '#fff6ea', lw, S * .025, lambda c: [c.drawPath(smooth([at(.04 * i, -.07), at(.04 * i + .03, 0), at(.04 * i, .06)], False), paint('#d8a890', .8, stroke=S * .005)) for i in range(1, 5)])
    elif kind == 'lotus':
        bar(-.12, .06, .008, .008, '#4a8a3a'); m = at(.06, 0); [pen.shape(smooth([m, m + (d * math.cos(a - .28) + n * math.sin(a - .28)) * S * .085, m + (d * math.cos(a) + n * math.sin(a)) * S * .14, m + (d * math.cos(a + .28) + n * math.sin(a + .28)) * S * .085]), mix('#ff8fb0', '#fff0f0', j * .16), lw, S * .01) for j, a in enumerate((-1.2, 1.2, -.62, .62, 0))]
    elif kind == 'flute': bar(-.34, .34, .013, .013, '#d8a04a'); [pen.dot(at(-.02 + i * .05, -.003), S * .005, '#4a2a10') for i in range(6)]; [pen.dot(at(q, 0), S * .016, '#d8281e') for q in (-.30, .30)]
    elif kind == 'noose': pen.stroke([at(0, 0), at(.10, .03), at(.22, .12), at(.36, .06), at(.36, -.08), at(.22, -.11), at(.12, -.02)], S * .018, '#c8a05a')
    elif kind == 'shield': m = h + n * 0; pen.shape(oval(m, S * .24, S * .25), '#8a2a1e', lw * 1.4, S * .05, lambda c: (c.drawPath(oval(m, S * .225, S * .235), paint(GOLDC, stroke=S * .028)), [pen.dot(m + V(math.cos(a), math.sin(a)) * S * .13, S * .020, GOLDC) for a in (i / 6 * TAU for i in range(6))])); pen.shape(oval(m, S * .06, S * .06), GOLDC, lw, S * .02)
    elif kind == 'book': pen.shape(poly([at(-.02, -.10), at(.12, -.10), at(.12, .10), at(-.02, .10)]), '#e8d0a0', lw, S * .01, lambda c: [c.drawLine(*map(float, at(.01 + i * .03, -.08)), *map(float, at(.01 + i * .03, .08)), paint('#6a4a2a', .8, stroke=S * .005)) for i in range(4)])
    elif kind == 'mala': [pen.dot(h + V(math.sin(a) * .05, .07 - math.cos(a) * .075) * S, S * .010, '#7a3a1e') for a in np.linspace(0, TAU, 20)]
    elif kind == 'kamandalu': m = h + V(0, S * .11); pen.shape(oval(m, S * .075, S * .065), '#b8743a', lw, S * .02); pen.shape(rib([m + V(-.03, -.06) * S, m + V(.03, -.06) * S], [S * .012] * 2), '#d8944a', lw); pen.stroke([m + V(-.04, -.05) * S, h, m + V(.04, -.05) * S], S * .012, '#8a5226')
    elif kind == 'damaru': [pen.shape(poly([at(0, -.012), at(q * .09, -.07), at(q * .09, .07), at(0, .012)]), '#b8432e', lw, S * .01) for q in (-1, 1)]
    elif kind == 'veena': bar(-.45, .55, .018, .014, '#a8622a'); [pen.shape(oval(at(q, .06), S * r, S * r), '#c8843a', lw, S * .04) for q, r in ((-.42, .13), (.42, .10))]
    elif kind == 'diya': m = h + V(0, -S * .02); pen.shape(smooth([m + V(-.07, -.01) * S, m + V(0, -.02) * S, m + V(.07, -.01) * S, m + V(.03, .035) * S, m + V(-.03, .035) * S]), '#c8743a', lw); flame(c, m + V(0, -.02) * S, S * .07, t)
    elif kind == 'arrow': arrow(pen, at(-.2, 0), at(.55, 0), S)
    elif kind == 'bow': bow(pen, J, sd, None, ang, k)
def arrow(pen, a, b, S, col='#d8a04a'):
    """From nock a to tip b (screen points)."""
    a, b = np.asarray(a, float)[:2], np.asarray(b, float)[:2]; d = uni(b - a); n = perp(d); pen.stroke([a, b], S * .012, col); pen.shape(poly([b - d * S * .01 - n * S * .024, b + d * S * .075, b - d * S * .01 + n * S * .024]), STEEL, 1.4); [pen.shape(poly([a + d * S * .10, a + d * S * .07 + n * q * S * .028, a - d * S * .01 + n * q * S * .028, a + d * S * .02]), ('#e8432e', '#fff0d0')[q > 0], 1.) for q in (-1, 1)]
def bow(pen, J, sd, draw=None, ang=0., k=1., nocked=True, col='#a8622a', fire=False, t=0.):
    """The bow stands in hand sd. draw='R' pulls the string to that hand, with an arrow pointing where the bow aims; draw=None leaves it at rest."""
    h = J['P' + sd][-1]; S = J['S'] * k; o = J['P' + draw][-1] if draw else None; f = uni(h - o) if draw else V(math.cos(ang), math.sin(ang)); u = perp(f); pull = np.linalg.norm(h - o) / S if draw else 0; b = .05 + .10 * min(1, pull / .6); T = [h + u * q * S * (.62 - .10 * min(1, pull)) - f * S * (b + .06) for q in (-1, 1)]
    P = curve([T[0] - f * S * .05, T[0] + u * S * .04 + f * S * .02, h - u * S * .30 + f * S * .015, h, h + u * S * .30 + f * S * .015, T[1] - u * S * .04 + f * S * .02, T[1] - f * S * .05], 6); pen.shape(rib(P, np.interp(np.linspace(0, 1, len(P)), [0, .15, .5, .85, 1], [.006, .016, .022, .016, .006]) * S), col, max(1.4, S * .004), S * .01); [pen.stroke([P[i] - perp(uni(P[i + 1] - P[i - 1])) * S * .02, P[i] + perp(uni(P[i + 1] - P[i - 1])) * S * .02], S * .014, GOLDC) for i in (5, 11, len(P) - 12, len(P) - 6)]
    nk = o + f * S * .03 if draw else (T[0] + T[1]) / 2; pen.stroke(poly([T[0], nk, T[1]], False), max(1.5, S * .005), '#fff6e0')
    if draw and nocked: tip = h + f * S * .16; arrow(pen, nk, tip, S); fire and (glow(pen.c, tip, S * .5, '#ff9a2a', .9), flame(pen.c, tip, S * .16, t, -math.atan2(f[0], -f[1])))
    return f
def flame(c, p, r, t=0., rot=0., a=1.):
    """A living flame standing on p, r tall-ish."""
    p = np.asarray(p, float)[:2]; glow(c, p + V(0, -r), r * 3.2, '#ff9a2a', .6 * a)
    for k, col in ((1., '#e8431a'), (.72, '#ff9a1e'), (.42, '#fff0a0')):
        w = .16 * math.sin(t * 13 + k * 4) + .1 * math.sin(t * 21); q = [(-.52 * k, -.35), (-.40 * k, -1.1 * k), (w * r / max(r, 1), -2.3 * k), (.40 * k, -1.1 * k), (.52 * k, -.35), (0, .12)]; cr, sr = math.cos(rot), math.sin(rot); c.drawPath(smooth([p + V(x * cr + y * sr * -1 * -1 * 0 - y * -sr * -1, x * sr + y * cr) * r for x, y in q], True, .5), paint(col, a))
def fire(c, cam, p, h, t, n=7, w=1., seed=0, a=1.):
    """A burning place: p on the ground, h metres tall, w metres wide."""
    q = np.random.default_rng(seed); o = cam(p); S = float(o[2]); glow(c, o[:2] + V(0, -h * S * .4), h * S * 1.6, '#ff8a2a', .5 * a)
    for i in np.argsort(q.uniform(size=n)): x = (i / max(1, n - 1) - .5) * w; hh = h * (1 - 1.1 * abs(x / max(w, .1))) * (.75 + .25 * math.sin(t * 7 + i * 2)); flame(c, o[:2] + V(x * S, 0), max(.05, hh) * S * .42, t + i, 0, a)
    for i in range(n * 3): u = (t * .55 + q.uniform()) % 1; c.drawCircle(float(o[0] + (q.uniform(-.6, .6) * w + .15 * math.sin(t * 3 + i)) * S), float(o[1] - u * h * 1.9 * S), float(max(1, S * .012 * (1.2 - u))), paint('#ffd86a', a * (1 - u)))
def lightning(c, a, b, t, seed=0, w=10., col='#dff0ff', k=1.):
    """A bolt from a to b (screen), flickering."""
    q = np.random.default_rng(seed + int(t * 18)); a, b = np.asarray(a, float)[:2], np.asarray(b, float)[:2]; L_ = np.linalg.norm(b - a); n = perp(uni(b - a)); P = [a] + [lerp(a, b, u) + n * q.uniform(-1, 1) * L_ * .07 for u in np.linspace(.08, .92, 11)] + [b]; [c.drawPath(poly(P, False), paint(cc, al * k, stroke=w * ww, blur=bl, mode='Screen' if bl else None)) for cc, al, ww, bl in (('#5a9aff', .6, 6, 22), (col, .8, 2.4, 6), ('#ffffff', 1, 1, 0))]
    for i in (3, 6, 8): e = P[i] + (uni(b - a) * .5 + n * q.uniform(-1, 1)) * L_ * .14; c.drawPath(poly([P[i], (P[i] + e) / 2 + n * q.uniform(-1, 1) * L_ * .03, e], False), paint(col, .8 * k, stroke=w * .6))
dual(globals())
