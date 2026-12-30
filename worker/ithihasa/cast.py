"""Everyone in the Ramayana, the Mahabharata and the Hanuman Chalisa, in the approved look (epic.py). Built from cast.json.
from cast import *;  WHO['rama'].draw(pen, cam, pose, t).  WHO keys: python3 cast.py list.  New people: person(...)."""
import json, os, copy
from epic import *
from props import item

class Hero(Epic):
    """Epic plus: forehead mark, more crowns and hair, halo, quiver, four arms, extra heads, pointed or short beards, fangs, blindfold."""
    tilak = None; halo = None; quiver = False; hairdo = 'long'; fangs = False; blindfold = None; third = False; manyheads = 0; arms4 = None; crowncol = None; beardkind = 'long'; moon = False; snake_ = False; hue = None; feather = .35; featherlen = 1.05
    def draw(s, pen, cam, p, t=0.):
        p = dict(p); s.__dict__['_p'] = p; return super().draw(pen, cam, p, t)
    # behind everything: halo, quiver, upper arms, the other heads
    def extra(s, pen, cam, J, p, t, when):
        if when == 'back':
            h = cam(J['head']); r = s.head * h[2]
            if s.halo and p.get('halo', 1): a = p.get('halo', 1); glow(pen.c, h, r * 3.4, s.halo, .55 * a); pen.c.drawCircle(float(h[0]), float(h[1]), float(r * 1.75), paint(s.halo, .30 * a)); pen.c.drawCircle(float(h[0]), float(h[1]), float(r * 1.75), paint(lite(s.halo, .5), .85 * a, stroke=max(2, r * .05))); [pen.c.drawPath(poly([h[:2] + V(math.cos(o), math.sin(o)) * r * 1.85, h[:2] + V(math.cos(o + .06), math.sin(o + .06)) * r * (2.25 + .1 * (i % 2)), h[:2] + V(math.cos(o + .12), math.sin(o + .12)) * r * 1.85]), paint(s.halo, .5 * a)) for i in range(24) for o in (i / 24 * TAU + t * .08,)]
            if s.quiver and p.get('quiver', 1) and not away(p): s.quiver_(pen, cam, J)
            if s.manyheads and p.get('heads', 1): s.sideheads(pen, cam, J, p, t, p.get('heads', 1))
            if s.arms4 and not away(p): s.upperarms(pen, cam, J, p, t)
        super().extra(pen, cam, J, p, t, when)
        if away(p):  # seen from behind: what is worn on the back lies over it
            if when == 'body' and s.arms4: s.upperarms(pen, cam, J, p, t)
            if when == 'head' and s.quiver and p.get('quiver', 1): s.quiver_(pen, cam, J)
        if when == 'body' and s.snake_: s.neckserpent(pen, cam, J, t)
    def quiver_(s, pen, cam, J):
        S = J['S']; pt = lambda x, y, z=-1.3: cam(J['chest'] + J['TT'] @ V(x * s.chest[0], y * s.torso, z * s.chest[1]))[:2]; a, b = pt(.35, -.45), pt(-1.05, .52); d = uni(b - a); n = perp(d)
        for i in range(5): q = b + n * S * .017 * (i - 2); e = q + d * S * (.13 + .02 * (i % 2)); pen.stroke([q, e], S * .008, '#8a5a2a'); pen.shape(smooth([e - d * S * .06 + n * S * .012, e, e - d * S * .06 - n * S * .012, e - d * S * .085]), ('#e8432e', '#fff0d0')[i % 2], 1.2)
        pen.shape(rib([a, b], [S * .042, S * .055]), '#8a4a24', J['lw'], S * .02, lambda c: [c.drawLine(*map(float, lerp(a, b, k) - n * S * .08), *map(float, lerp(a, b, k) + n * S * .08), paint(GOLDC, stroke=S * .012)) for k in (.12, .5, .93)])
    def sideheads(s, pen, cam, J, p, t, k):
        q = copy.copy(s); q.__dict__.update(manyheads=0, halo=None, quiver=False, sash=None, arms4=None, crownh=.5); n = s.manyheads; f = p.get('face', 'calm'); L = [((i // 2 + 1) * (1 if i % 2 else -1)) for i in range(n)]; moods = ('angry', 'sly', 'smug', 'roar', 'angry', 'calm')
        for i in sorted(L, key=lambda i: -abs(i)):
            z = 1 - .055 * abs(i); q.__dict__['head'] = s.head * z; J2 = dict(J); J2['head'] = J['head'] + cam.r * s.head * 1.40 * (i * (1 - .035 * abs(i))) * k + cam.u * (-.012 * abs(i)) - cam.f * -.05 * abs(i); J2['neck'] = J['neck']; hy = (p.get('head', (0, 0, 0))[0] - p['camyaw'] + math.pi) % TAU - math.pi; p2 = {**p, 'head': (p['camyaw'] + hy * (.3 + .7 * ease(abs(hy), 1.0, 1.9)) + .10 * i * (1 if abs(hy) < 1.9 else 0) + .06 * math.sin(t * 1.3 + i), 0, 0), 'face': f if f in ('roar', 'shock') else moods[abs(i) % 6]}
            a, b = cam(J2['head'])[:2], cam(J['chest'])[:2]; r = q.head * cam(J2['head'])[2]; pen.shape(rib(curve([b + V(i * r * .35, -r * .6), lerp(b, a, .5) + V(i * r * .25, 0), a], 6), np.full(13, r * .42)), mix(s.skin, '#2a0f18', .18), J['lw'], r * .1); Epic.behind(q, pen, q.headinfo(cam, J2, p2, t)); q.head_(pen, cam, J2, p2, t)
    def upperarms(s, pen, cam, J, p, t):
        for sd, k in (('L', 1), ('R', -1)):
            a = J['sh' + sd] + J['TT'] @ V(-k * .02, .01, -.05); h = p.get('up' + sd); h = np.asarray(h, float) if h is not None else a + J['TT'] @ V(k * .34, .20 + .012 * math.sin(t * 1.4 + k), .02); e, h = reach(a, h, s.ua, s.fa, J['TT'] @ V(k * .7, -.7, -.2)); J2 = {**J, 'sh' + sd: a, 'el' + sd: e, 'ha' + sd: h, 'hold': {sd}}; s.arm(pen, cam, J2, sd, {**p, 'grip' + sd: 'fist'}, False); w = s.arms4.get(sd)
            if w: item(pen, J2, sd, w, p.get('upang' + sd, 0.), t=t); s.fingers(pen, cam, J2, sd, ('dir', -k, -.1, .6))
    def neckserpent(s, pen, cam, J, t):
        S = J['S']; pt = lambda x, y, z=1.1: cam(J['chest'] + J['TT'] @ V(x * s.chest[0], y * s.torso, z * s.chest[1]))[:2]; P = curve([pt(.55, .26, -.2), pt(.42, .12), pt(0, .02, 1.2), pt(-.48, .10), pt(-.80, .20, .5), pt(-1.02, .34, .6)], 6); pen.shape(rib(P, np.interp(np.linspace(0, 1, len(P)), [0, .2, 1], [.010, .021, .024]) * S), '#4a7a4a', J['lw'], S * .01); e = P[-1] + V(-.2, -.6) * S * .03; pen.shape(smooth([e + V(x, y) * S for x, y in ((0, -.035), (.040, -.01), (.026, .035), (0, .045), (-.026, .035), (-.040, -.01))]), '#4a7a4a', J['lw'], 0); [pen.dot(e + V(k * .014, .002) * S, S * .005, '#ffd86a') for k in (-1, 1)]
    # the head
    def blush(s, c, G):
        super().blush(c, G)
        if not G['back']: s.mark(c, G)
    def mark(s, c, G):
        F, r, sy = G['F'], G['r'], G['sy']; x = sy * .66; q = lambda a, b: F(a + x, b)
        if s.tilak == 'vaishnava': [c.drawPath(smooth([q(k * .085, .54), q(k * .075, .34), q(0, .20)], False), paint('#fff0c8', stroke=r * .035)) for k in (-1, 1)]; c.drawPath(smooth([q(0, .52), q(0, .27)], False), paint('#d8281e', stroke=r * .038))
        elif s.tilak == 'shaiva': [c.drawPath(smooth([q(-.24, y), q(0, y - .02), q(.24, y)], False), paint('#f4f0e6', .92, stroke=r * .032)) for y in (.30, .38, .46)]; s.third or c.drawPath(oval(q(0, .37), r * .042, r * .05), paint('#c8281e'))
        elif s.tilak in ('dot', 'bindi'): c.drawPath(oval(q(0, .30), r * .058, r * .058), paint('#c8182a'))
        if s.third: c.drawPath(smooth([q(0, .54), q(.085, .40), q(0, .26), q(-.085, .40)]), paint('#fbf5ea')); c.drawPath(smooth([q(0, .54), q(.085, .40), q(0, .26), q(-.085, .40)]), paint(INKC, stroke=r * .025)); c.drawPath(oval(q(0, .40), r * .035, r * .06), paint('#c8381e'))
    def face_(s, pen, G):
        super().face_(pen, G); F, r, sy = G['F'], G['r'], G['sy']
        if s.fangs and max(0, G['f']['mo']) < .3: m = F(sy * .62, -.62 - G['pt'] * .7); [pen.shape(poly([m + G['x'] * k * r * .13 + G['u'] * r * .0, m + G['x'] * k * r * .075 + G['u'] * r * .11, m + G['x'] * k * r * .055 - G['u'] * r * .01]), '#fff8e8', 1) for k in (-1, 1)]
        if s.blindfold: a = curve([F(-.86, .02), F(-.4 + sy * .4, -.04), F(.4 + sy * .4, -.04), F(.86, .02)], 6); pen.shape(rib(a, np.full(len(a), r * .20)), s.blindfold, G['lw'], r * .05, lambda c: [c.drawPath(smooth([F(-.8, y), F(sy * .4, y - .06), F(.8, y)], False), paint(GOLDD, .5, stroke=r * .018)) for y in (.10, -.06)])
    def behind(s, pen, G):
        k0 = s.knot; F, r, sy, lw, x, u, t = (G[k] for k in ('F', 'r', 'sy', 'lw', 'x', 'u', 't')); s.__dict__['knot'] = s.hairdo == 'bun' and s.crown is None
        a0 = abs(sy); G2 = {**G, 'F': lambda a, b: F(a * (1 - .22 * a0) - sy * .34 * a0, b)} if a0 > .3 and not G['back'] else G
        super().behind(pen, G2); s.__dict__['knot'] = k0
        if s.hairdo == 'braid' and .02 < ease(sy, .12, .55) < .98: s.braid(pen, G)
        if s.hairdo == 'jata' or s.moon:
            k = F(-sy * .22, 1.42); pen.shape(smooth([F(-.52 - sy * .15, .85), F(-.40 - sy * .2, 1.35), k + x * r * -.30 + u * r * .28, k + u * r * .42, k + x * r * .30 + u * r * .28, F(.40 - sy * .2, 1.35), F(.52 - sy * .15, .85)]), s.hair, lw, r * .1, lambda c: [c.drawPath(smooth([F(-.5 + o, .85 + o * .1), F(-.05 + o * .4 - sy * .2, 1.25), F(.34 + o * .2 - sy * .2, 1.60)], False), paint(lite(s.hair, .28), .5, stroke=r * .035)) for o in (-.1, .15, .4)])
            [pen.dot(F(a - sy * .18, 1.05 + .03 * math.cos(a * 5)), r * .055, '#7a3a1e') for a in np.linspace(-.42, .42, 8)]
    def above(s, pen, G):
        super().above(pen, G)
        if s.hairdo == 'braid' and not G['back'] and not .02 < ease(G['sy'], .12, .55) < .98: s.braid(pen, G)
    def braid(s, pen, G):
        """Over one shoulder; when she turns that way it passes behind her neck to the other, never across her face."""
        F, r, t = G['F'], G['r'], G['t']; x = lerp(.92, -.78, ease(G['sy'], .12, .55)); [pen.shape(oval(F(x + .10 * math.sin(i * .5 + t * 1.2), -.55 - i * .27), r * (.17 - i * .008), r * .17, (.4, -.4)[i % 2]), s.hair, G['lw'], r * .04) for i in range(7)]; e = F(x + .10 * math.sin(3.5 + t * 1.2), -.55 - 7 * .27); pen.dot(e, r * .09, GOLDC); pen.shape(smooth([e, e + V(-.09, .22) * r, e + V(0, .28) * r, e + V(.09, .22) * r]), s.hair, 1.2)
    def crown_(s, pen, G):
        F, r, sy, lw, t = (G[k] for k in ('F', 'r', 'sy', 'lw', 't')); col = s.crowncol or GOLDC; o = -sy * .12
        if s.crown == 'tiara':
            a = curve([F(-.80, .66), F(sy * .35, .86 if not G['back'] else .5), F(.80, .66)], 8); pen.shape(rib(a, np.full(len(a), r * .055)), col, lw, 0)
            if not G['back']: q = F(sy * .58, .80); x, u = G['x'], G['u']; pen.shape(smooth([q - x * r * .30, q - x * r * .12 + u * r * .16, q + u * r * .36, q + x * r * .12 + u * r * .16, q + x * r * .30, q - u * r * .04]), col, lw, r * .03); pen.dot(q + u * r * .12, r * .06, s.gem); pen.stroke([q, F(sy * .62, .56)], r * .02, GOLDC); pen.dot(F(sy * .64, .52), r * .05, s.gem)
        elif s.crown == 'peacock':
            s.band_(pen, G, .58, .78, col); b = F(sy * .35 + .10, .92); d = uni(G['u'] * 1. + G['x'] * (s.feather + .06 * math.sin(t * 1.8))); e = b + d * r * s.featherlen; n = perp(d); pen.stroke([b, e], r * .03, '#6a8a3a'); [pen.stroke([lerp(b, e, k), lerp(b, e, k) + (d * .5 + n * g) * r * .32], r * .022, '#4a9a5a') for k in np.linspace(.25, .95, 7) for g in (-1, 1)]; [pen.shape(oval(e + d * r * oo, r * a, r * a * 1.25, math.atan2(d[1], d[0]) + 1.57), cc, 1 if a > .25 else 0, 0) for a, cc, oo in ((.33, '#3f9a5a', 0), (.24, '#e8b84a', -.02), (.17, '#1f9ab0', -.04), (.10, '#1a2a7a', -.06))]
        elif s.crown == 'turban':
            pen.shape(smooth([F(-.96 + o, .48), F(-1.06 + o, .92), F(-.55 + o, 1.36), F(.1 + o, 1.46), F(.72 + o, 1.28), F(1.08 + o, .88), F(.94 + o, .48), F(sy * .5, .66)]), col, lw, r * .12, lambda c: [c.drawPath(smooth([F(-1.05 + k * .35, .55), F(-.2 + k * .30, 1.05), F(.7 + k * .25, 1.42)], False), paint(mix(col, '#1a0a14', .4), .6, stroke=r * .03)) for k in range(5)]); q = F(sy * .5, .98); pen.shape(oval(q, r * .11, r * .14), GOLDC, lw, 0); pen.dot(q, r * .06, s.gem); pen.shape(smooth([q + V(0, -r * .1), q + V(-r * .12, -r * .5), q + V(r * .05, -r * .75), q + V(r * .12, -r * .4)]), '#f4ead0', lw, 0)
        elif s.crown == 'helmet':
            pen.shape(smooth([F(-.92 + o, .42), F(-.86 + o, .95), F(-.4 + o, 1.28), F(o, 1.36), F(.4 + o, 1.28), F(.86 + o, .95), F(.92 + o, .42), F(sy * .5, .60)]), col, lw, r * .1); pen.shape(poly([F(-.09 + o, 1.30), F(o, 1.75), F(.09 + o, 1.30)]), col, lw); s.band_(pen, G, .50, .66, lite(col, .3))
        else:
            keep = (s.crown,); super().crown_(pen, G)
        if s.moon and not G['back']: q = F(.30 - sy * .1, 1.30); pen.c.drawPath(skia.Op(oval(q, r * .24, r * .24), oval(q + V(.10, -.08) * r, r * .22, r * .22), skia.PathOp.kDifference_PathOp), paint('#fff8dc')); glow(pen.c, q, r * .7, '#dff0ff', .6)
    def beard_(s, pen, G):
        if s.beardkind == 'long': return super().beard_(pen, G)
        F, r, sy, f = (G[k] for k in ('F', 'r', 'sy', 'f')); m = sy * .5; o = max(0, f['mo']) * .20; L_ = 1.28 if s.beardkind == 'short' else 1.72; bc = s.browc or s.hair
        P = [F(-.80 + m * .3, .05), F(-.78 + m * .4, -.55), F(-.46 + m * .8, -1.02 - o), F(m * 1.2, -L_ - o), F(.46 + m * .8, -1.02 - o), F(.78 + m * .4, -.55), F(.80 + m * .3, .05), F(.62 + m * .7, -.36), F(.32 + m * 1.1, -.50), F(.26 + m * 1.2, -.78 - o * 1.4), F(m * 1.3, -.86 - o * 1.6), F(-.26 + m * 1.2, -.78 - o * 1.4), F(-.32 + m * 1.1, -.50), F(-.62 + m * .7, -.36)]; pen.shape(smooth(P, True, .5), bc, G['lw'], r * .06)
    crownh = 1.

class Lady(Hero):
    """A woman in a sari: blouse, long pleated skirt with a gold border, the free end over the left shoulder."""
    blouse = '#a01f33'; border = GOLDC; veil = False
    def body(s, pen, cam, J, p, t):
        S = J['S']; col = s.skin; Epic.body(s, pen, cam, J, p, t); pt = lambda x, y, z=1.: cam(J['chest'] + J['TT'] @ V(x * s.chest[0], y * s.torso, z * s.chest[1]))[:2]; lp = lambda x, y, z=1.: cam(J['hip'] + J['T'] @ V(x * s.waist[0], y * s.torso, z * s.waist[1]))[:2]; front = abs((p.get('yaw', 0) - p['camyaw'] + math.pi) % TAU - math.pi) < 1.75; k = 1 if front else -1; path = J['bodypath']
        neck = [(-.62, .30), (-.40, .06), (0, -.02), (.40, .06), (.62, .30)] if front else [(-.62, .30), (-.3, .18), (0, .14), (.3, .18), (.62, .30)]
        b = poly([pt(x, y, .8 * k) for x, y in neck] + [pt(1.5, .34, 0), pt(1.4, -.26, 0), pt(0, -.30, 1.1 * k), pt(-1.4, -.26, 0), pt(-1.5, .34, 0)]); b = skia.Op(b, path, skia.PathOp.kIntersect_PathOp) or b; pen.shape(b, s.blouse, J['lw'], S * .025, lambda c: (c.drawPath(smooth([pt(x, y, .8 * k) for x, y in neck], False), paint(s.border, stroke=S * .020)), c.drawPath(smooth([pt(-1.2, -.25, .4 * k), pt(0, -.285, 1.1 * k), pt(1.2, -.25, .4 * k)], False), paint(s.border, stroke=S * .018)), front and [c.drawPath(smooth([pt(q * .15, -.20, 1.1), pt(q * .50, -.235, 1.05), pt(q * .85, -.12, .7)], False), paint('#1a0a14', .22, stroke=S * .010, blur=S * .006)) for q in (-1, 1)]))
        if front: pen.c.save(); pen.c.clipPath(path, True); s.necklace_(pen, pt, S); pen.c.restore()
        P = curve([lp(-.95, .10, .6 * k), pt(-.55, -.34, 1.05 * k), pt(.10, -.08, 1.2 * k), pt(.72, .22, .75 * k), pt(.98, .33, -.1)], 6); w = np.interp(np.linspace(0, 1, len(P)), [0, .5, 1], [.085, .075, .052]) * S; rb = rib(P, w, False, False); d = perp(uni(P[-1] - P[0])); pen.shape(rb, s.wear, J['lw'], S * .02, lambda c: [c.drawPath(smooth(P + d * w[:, None] * o, False), paint(cc, al, stroke=S * ws)) for o, cc, al, ws in ((-.90, s.border, 1, .018), (.90, s.border, 1, .010), (-.35, '#1a0a14', .22, .004), (.10, '#1a0a14', .22, .004), (.5, '#1a0a14', .22, .004))])
    def upperwear(s, pen, cam, J, sd, p, P, R, d, dz):
        n = max(3, int(len(P) * .55)); S = J['S']; e = P[n]; q = perp(d); r = R[n] * 1.16; pen.shape(rib(P[:n + 1], R[:n + 1] * 1.13, True, False), s.blouse, J['lw'], S * .015); u = np.linspace(0, math.pi, 9); pen.stroke(poly([e + q * math.cos(a) * r - d * math.copysign(1, dz) * math.sin(a) * r * abs(dz) for a in u], False), S * .016, s.border)
    def lowerwear(s, pen, cam, J, sd, p, P, R, d, dz): [s.cuff(pen, lerp(P[int(k * (len(P) - 1))], P[min(len(P) - 1, int(k * (len(P) - 1)) + 1)], (k * (len(P) - 1)) % 1), d, R[-3], dz, J, .13) for k in (.62, .72, .82)]
    def cloth(s, pen, cam, J, p, t):
        S = J['S']; N, Ct, B, H_, L, wc, ww, wh, sv, cv = s.spine(cam, J, p); up = uni(B - L); n = perp(up); w = np.asarray(p.get('wind', (.1, 0, 0)), float); wx = float(cam.dir(w)[0]); ft = [cam(J['fo' + k])[:2] for k in 'LR']; kn = [cam(J['kn' + k])[:2] for k in 'LR']; sg = 1 if n[0] > 0 else -1
        a, b = sorted(ft, key=lambda q: q @ n); ka, kb = sorted(kn, key=lambda q: q @ n); bot = max(a[1], b[1]); hem = S * .10; sway = S * (.02 * math.sin(t * 2.1) + .10 * wx); ga, gb = a - n * hem + V(sway, S * .03), b + n * hem + V(sway, S * .03)
        path = smooth([H_ + n * wh * S * .98 + up * S * .05, H_ - n * wh * S * .98 + up * S * .05, H_ - n * wh * S * 1.14 - up * S * .06, lerp(ka, ga, .1) - n * S * .085, ga, lerp(ga, gb, .5) + V(0, S * .025), gb, lerp(kb, gb, .1) + n * S * .085, H_ + n * wh * S * 1.14 - up * S * .06], True, .5); dk = mix(s.wear, '#1a0a14', .5); top = H_ + V(sv * wh * S * .5, 0)
        def inner(c):
            for k in (-.8, -.5, -.22, .02, .22, .5, .82): e = lerp(ga, gb, .5 + k * .5) + V(math.sin(t * 2 + k * 4) * S * .01, S * .05); c.drawPath(smooth([top + n * wh * S * k * .5, lerp(top + n * wh * S * k * .8, e, .5), e], False), paint(dk, .42, stroke=max(1.4, S * .0055)))
            q = [ga + V(0, -S * .005), lerp(ga, gb, .5) + V(0, S * .016), gb + V(0, -S * .005)]; c.drawPath(smooth([ga - n * S * .1] + q + [gb + n * S * .1], False), paint(s.border, stroke=S * .052)); c.drawPath(smooth([v + up * S * .035 for v in q], False), paint(GOLDL, .7, stroke=S * .006))
        pen.shape(path, s.wear, J['lw'], S * .035, inner); h = S * .015; q0 = H_ + up * S * .045; pen.shape(rib(curve([q0 - n * wh * S, q0 - up * h, q0 + n * wh * S], 5), np.full(11, h)), GOLDC, J['lw'], S * .008); abs((p.get('yaw', 0) - p['camyaw'] + math.pi) % TAU - math.pi) < 1.75 and pen.dot(q0 + V(sv * wh * S * .6, h), h * .9, s.gem)
    def behind(s, pen, G):
        super().behind(pen, G)
        if s.veil: F, r, sy, t = G['F'], G['r'], G['sy'], G['t']; o = -sy * .2; pen.shape(smooth([F(-1.02 + o, .3), F(-.80 + o, 1.05), F(o, 1.32), F(.80 + o, 1.05), F(1.02 + o, .3), F(1.20 + o, -1.1), F(1.32 + o + .05 * math.sin(t * 1.7), -2.5), F(-1.32 + o + .05 * math.sin(t * 1.7), -2.5), F(-1.20 + o, -1.1)]), mix(s.wear, '#fff0d8', .12), G['lw'], r * .12)
    def above(s, pen, G):
        super().above(pen, G)
        if s.veil and not G['back']: F, r, sy = G['F'], G['r'], G['sy']; o = -sy * .1; P = curve([F(-1.04 + o, -.5), F(-1.0 + o, .45), F(-.55 + o, 1.12), F(o, 1.28), F(.55 + o, 1.12), F(1.0 + o, .45), F(1.04 + o, -.5)], 6); pen.shape(rib(P, np.full(len(P), r * .15)), mix(s.wear, '#fff0d8', .12), G['lw'], r * .05); pen.stroke(poly(P * 1. , False), r * .035, s.border)

class Vanara(Hero):
    """The forest people: a man's body, a monkey's (or bear's) face and tail. fur: colour of the ruff; muzzle: colour of the snout."""
    fur = '#b8702e'; muzzle = '#f4c08a'; kind = 'monkey'; tail2 = True
    def extra(s, pen, cam, J, p, t, when):
        if s.tail2 and when in ('back', 'body'):
            # the tail is a real thing in space: it grows from the back of the hips, swings out to the left and up. Painted behind the body or over it by its distance
            S = J['S']; b = J['hip'] + J['B'] @ V(0, .02, -s.hip[1]); T = p.get('tailpts')
            if T is None: r = J['B'] @ uni(V(.80, 0, -.60)); w = math.sin(t * 1.9); T = [b + r * .16 - V(0, .10, 0), b + r * .42 - V(0, .06 - .02 * w, 0), b + r * (.58 + .02 * w) + V(0, .26, 0), b + r * (.50 + .05 * w) + V(0, .60, 0), b + r * (.62 + .08 * w) + V(0, .86, 0), b + r * (.80 + .08 * w) + V(0, .84 + .03 * w, 0)]
            if when == ('body' if cam(b)[3] < cam(J['hip'])[3] else 'back'):
              Q = cam.many(curve([b] + [np.asarray(q, float) for q in T], 8)); u = np.linspace(0, 1, len(Q)); R = np.interp(u, [0, .7, .92, 1], [.034, .028, .046, .012]) * Q[:, 2]; pen.shape(rib(Q[:, :2], R), s.fur, J['lw'], S * .015, lambda c: c.drawPath(rib(Q[int(len(Q) * .82):, :2], R[int(len(Q) * .82):] * 1.1), paint(mix(s.fur, '#3a1408', .45))))
        super().extra(pen, cam, J, p, t, when)
    def ruff(s, F, sy, k=1., seed=0, t=0.):
        """A soft furry edge round the face."""
        P = []; n = 22
        for i in range(n): a = -2.45 + 4.9 * i / (n - 1); l = (1.22 if i % 2 else 1.08) * k * (1 + .02 * math.sin(t * 2 + i)); P.append(F(math.sin(a) * l * .98 * s.headw / .8 - sy * .16, math.cos(a) * l * .98 - .06))
        return smooth(P, True, .35)
    def behind(s, pen, G):
        F, r, sy, lw, t = (G[k] for k in ('F', 'r', 'sy', 'lw', 't'))
        if s.kind == 'bear': [pen.shape(oval(F(k * .78 - sy * .2, .86), r * .27, r * .27), s.fur, lw, r * .06, lambda c, k=k: c.drawPath(oval(F(k * .78 - sy * .2, .84), r * .15, r * .15), paint(mix(s.fur, '#1a0a10', .5)))) for k in (-1, 1)]
        pen.shape(s.ruff(F, sy, 1.10, t=t), s.fur, lw, r * .16)
        if s.crown == 'sun': s.sunrays(pen, G)
    def above(s, pen, G):
        F, r, sy, lw = (G[k] for k in ('F', 'r', 'sy', 'lw'))
        if G['back']: pen.shape(s.ruff(F, sy, 1.06), s.fur, lw, r * .16)
        else: m = sy * .5; w = s.headw; pen.shape(smooth([F(-w * 1.10 - sy * .1, -.30), F(-w * 1.18 - sy * .1, .45), F(-w * .78 - sy * .1, 1.0), F(-sy * .1, 1.16), F(w * .78 - sy * .1, 1.0), F(w * 1.18 - sy * .1, .45), F(w * 1.10 - sy * .1, -.30), F(w * .86 + m * .2, .10), F(w * .70 + m * .4, .46), F(w * .30 + m * .8, .56), F(m * .9, .42), F(-w * .30 + m * .8, .56), F(-w * .70 + m * .4, .46), F(-w * .86 + m * .2, .10)], True, .5), s.fur, lw, 0)
        s.crown_(pen, G)
    def blush(s, c, G):
        super().blush(c, G)
        if G['back']: return
        F, r, sy, f = G['F'], G['r'], G['sy'], G['f']; jaw = max(0, f['mo']) * .17; q = F(sy * .72, -.50 - jaw * .5); c.drawPath(oval(q, r * (.50 if s.kind == 'monkey' else .46), r * (.44 + jaw * .5)), paint(shader=rad(q - V(.1, .15) * r, r * .62, (0, lite(s.muzzle, .25)), (.75, s.muzzle), (1, mix(s.muzzle, s.skin, .7)))))
    def nose_(s, pen, G, on):
        r, sy, x, u = G['r'], G['sy'], G['x'], G['u']; q = on(0, -.24) + x * sy * r * .14; dk = mix(s.skin, '#1a0a10', .7)
        if s.kind == 'bear': pen.shape(smooth([q + x * r * .16 + u * r * .06, q + u * r * .09, q - x * r * .16 + u * r * .06, q - u * r * .10]), '#1a1014', 1.5, r * .03); pen.dot(q + V(-.05, -.04) * r, r * .03, '#ffffff', .6); pen.stroke([q - u * r * .10, q - u * r * .24], r * .02, dk); return
        [pen.shape(oval(q + x * k * r * .07 - u * r * .02, r * .035, r * .028, k * .5), mix(s.skin, '#1a0a10', .75), 0, 0) for k in (-1, 1)]; pen.stroke([q - x * r * .15 - u * r * .02, q - x * r * .06 + u * r * .06, q + u * r * .04, q + x * r * .06 + u * r * .06, q + x * r * .15 - u * r * .02], max(1.4, r * .024), dk, a=.8)
    def skull(s, F, sy, jaw, W_, H2, f): b = sy * .16; w = W_; return smooth([F(-b * .5, 1.0), F(w * .66, .84), F(w * 1.0, .30), F(w * .98 + b * .2, -.18), F(w * .82 + b * .7, -.62 - jaw * .5), F(w * .44 + b, -.94 - jaw), F(b * 1.5, -1.02 - jaw), F(-w * .44 + b, -.94 - jaw), F(-w * .82 + b * .7, -.62 - jaw * .5), F(-w * .98 + b * .2, -.18), F(-w * 1.0, .30), F(-w * .66, .84)])

SHAPE = {
    'slim': dict(), 'regular': dict(),
    'broad': {k: BHIM.__dict__[k] for k in ('torso', 'chest', 'waist', 'hip', 'sw', 'hw', 'ua', 'fa', 'th', 'sh', 'ra', 'rl', 'hand', 'foot', 'neckr', 'brow', 'headw')} | dict(head=.128, sw=.235, chest=(.20, .135)),
    'old': dict(old=True, chest=(.155, .110)),
    'female': dict(head=.124, headw=.77, torso=.44, chest=(.142, .108), waist=(.096, .080), hip=(.140, .112), sw=.172, hw=.066, ua=.262, fa=.242, ra=(.050, .052, .042, .044, .028), rl=(.084, .078, .052, .058, .034), hand=.048, foot=.088, neckr=.043, brow=.044, lips='#b0303a', hairlen=1.05),
    'child': dict(head=.128, headw=.88, torso=.34, chest=(.125, .092), waist=(.100, .080), hip=(.108, .088), sw=.150, hw=.060, ua=.195, fa=.180, th=.245, sh=.240, ra=(.044, .046, .038, .040, .027), rl=(.064, .060, .042, .046, .028), hand=.042, foot=.072, neckr=.040, brow=.050, hairlen=.6),
}
CROWN = dict(tall=('tall', 1.), mukut=('tall', .58), wide=('sun', 1.), spiky=('sun', 1.), band=('band', 1.), tiara=('tiara', 1.), peacock=('peacock', 1.), turban=('turban', 1.), helmet=('helmet', 1.))
def person(d):
    """Someone new, from a design like those in cast.json (all fields but skin and outfit may be left out)."""
    b = d.get('build', 'regular'); f = d.get('face', {}); h = d.get('hair') or {}; o = d['outfit']; e = d.get('extras') or {}; cr = d.get('crown') or {}; k = {**SHAPE[b]}; woman = b == 'female' or o.get('length') == 'saree'; beast = d.get('head') in ('vanara', 'bear'); eyes = f.get('eyes', 'almond')
    white = (f.get('beardColor') or h.get('color', '#17100e')); k.update(skin=d['skin'], wear=o['lower'], sash=o.get('sash') or None, armor=GOLDC if o.get('armor') and not woman else None, hair=h.get('color', '#17100e'), pants=.62 if o.get('length') == 'knee' or b == 'child' else .94, flare=1.8 if o.get('length') == 'knee' else 2.15, knot=False)
    if f.get('mustache', 'none') != 'none': k['stache'] = dict(thin=.62, full=1.05, curled=.92).get(f['mustache'], .7)
    if f.get('beard', 'none') != 'none': k['beard'] = 2.2; k['browc'] = white
    if cr.get('type') in CROWN: k['crown'], ch = CROWN[cr['type']]
    else: ch = 1.
    q = (Vanara if beast else Lady if woman else Hero)(**k); q.crownh = ch; q.curl = f.get('mustache') == 'curled'; q.tilak = None if f.get('tilak') == 'none' else f.get('tilak'); q.halo = e.get('halo'); q.quiver = bool(e.get('quiver')); q.hairdo = h.get('style', 'long'); q.fangs = bool(f.get('fangs')); q.third = bool(f.get('thirdEye')); q.manyheads = max(0, e.get('heads', 1) - 1) if e.get('heads', 1) > 3 else 0; q.faces = 4 if e.get('heads', 1) == 3 else 1; q.beardkind = f.get('beard', 'long'); q.crowncol = cr.get('color'); q.moon = cr.get('type') == 'jata_moon'; q.snake_ = bool(e.get('snake')); q.scarf = b != 'child' and not woman and not beast and bool(o.get('sash')) and cr.get('type') in ('tall', 'wide')
    if q.hairdo == 'jata': q.crown = None
    if q.hairdo in ('bun', 'tuft', 'braid', 'jata'): q.hairlen = .55
    if q.hairdo == 'wild': q.hairlen = 1.35
    if q.hairdo == 'short': q.hairlen = .45
    if eyes == 'fierce': q.iris = '#5a1a0a'
    if woman: q.blouse = o.get('topColor', o['lower']); q.border = o.get('border', GOLDC); q.sash = None
    if beast: q.kind = 'bear' if d['head'] == 'bear' else 'monkey'; q.tail2 = q.kind == 'monkey'; q.fur = d.get('fur', mix(d['skin'], '#6a2a0a', .38)); q.muzzle = d.get('muzzle', lite(d['skin'], .55, '#ffe8cc')); q.lips = mix(d['skin'], '#7a1a1a', .5)
    if e.get('arms') == 4: H4 = d.get('hold') or {}; q.arms4 = {'L': H4.get('ur') if H4.get('ur') != 'none' else None, 'R': H4.get('ul') if H4.get('ul') != 'none' else None}
    q.size = d.get('height', 1.); q.hold = d.get('hold') or {}; q.info = d; return q
DESIGNS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cast.json')))
WHO = {k: person(d) for k, d in DESIGNS.items()}
WHO['gandhari'].blindfold = '#f0e4cc'; WHO['kunti'].veil = True; WHO['gandhari'].veil = True
WHO.update(bhim=WARRIOR, young_bhim=BHIM, young_duryodhana=DURY, aryaka=ARYAKA, vasuki=VASUKI, duryodhana=person(dict(skin='#a8724e', build='broad', face=dict(eyes='fierce', mustache='curled'), hair=dict(style='long', color='#120d0a'), crown=dict(type='wide'), outfit=dict(lower='#5a1f2e', sash='#d9a23a', armor='#e8b84a'))), **{f'naga{i}': n for i, n in enumerate(NAGAS)})
def soldier(i=0, side='good'):
    """One of a crowd: every i looks a little different."""
    q = np.random.default_rng(i * 7 + (side == 'evil') * 1000); sk = ['#a8703f', '#c08b5f', '#8a5a3a', '#bd8354'][q.integers(4)] if side != 'evil' else ['#5a6a5a', '#6a5a78', '#7a4a4a', '#4a5a72'][q.integers(4)]
    return person(dict(skin=sk, build=('regular', 'broad')[q.integers(2)], face=dict(mustache=('none', 'thin', 'full', 'curled')[q.integers(4)], eyes='fierce', fangs=side == 'evil'), hair=dict(style=('long', 'short', 'wild')[q.integers(3)], color='#17100e'), crown=dict(type='helmet', color=('#c8a04a', '#a8b0bc', '#b8743a')[q.integers(3)]), outfit=dict(lower=(['#b8331f', '#2f6fb0', '#e0902e', '#3a7a5a'] if side != 'evil' else ['#3a2d3f', '#5a1a2a', '#2a3a3a', '#4b2a5e'])[q.integers(4)], armor='#c8a04a', length='knee')))
def vanara_soldier(i=0):
    q = np.random.default_rng(i * 13); f = ['#a8622a', '#8a5a34', '#c8863a', '#6a4a34', '#d8a05a'][q.integers(5)]
    return person(dict(head='vanara', skin=lite(f, .28, '#ffc890'), fur=f, build=('regular', 'broad', 'slim')[q.integers(3)], face=dict(eyes='round'), outfit=dict(lower=['#b8331f', '#2f6b5b', '#5b6e9e', '#c99a3a'][q.integers(4)], length='knee'), crown=dict(type=('band', 'none')[q.integers(2)])))
if __name__ == '__main__':
    for k, w in WHO.items(): print(f"{k:18s} {getattr(w, 'info', {}).get('name', '')}: {getattr(w, 'info', {}).get('about', '')}")
