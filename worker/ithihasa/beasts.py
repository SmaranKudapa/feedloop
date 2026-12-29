"""Birds, horses, deer, chariots and the monsters. All face screen right with d=1, left with d=-1. s = metres travelled, so hooves never slide."""
from creatures import *
def _fr(cam, p, size, d, roll=0.):
    q = cam(p); S = float(q[2]) * size; cr, sr = math.cos(roll), math.sin(roll); return q, S, lambda x, y: V(q[0] + d * (x * cr - y * sr) * S, q[1] - (x * sr + y * cr) * S)
def bird(c, cam, p, size=1., d=1, t=0., flap=1., col='#7a4f33', wing='#5a3826', tip='#e8c890', beak='#e8b84a', crown=False, roll=0., glide=0., open_=0., head='#f4e4c8', claws=0.):
    """A great bird (Jatayu, Garuda, an eagle), side view, wings beating. size: body length in metres; its wings span about 3x that. claws 0..1 reaches the feet forward."""
    q, S, P = _fr(cam, p, size, d, roll); pen = Soft(c, (-.4 * d, -.8)); lw = max(1.3, S * .006); a = math.sin(t * 7 * flap) * (1 - glide) + .35 * glide; bob = -.05 * a; B = lambda x, y: P(x, y + bob)
    def wng(o, k, dk):
        e = B(-.02 + o, .10); w = [B(-.02 + o, .12), B(-.20 + o, .12 + .55 * a * k), B(-.42 + o, .12 + 1.25 * a * k + .16)]; n = 9; fe = []
        for i in range(n): u = i / (n - 1); r = curve(w, 8)[int(u * 16)]; l = S * (.55 + .30 * math.sin(math.pi * min(1, u * 1.1))) ; ang = -1.5 + 1.0 * u - .35 * a * u; dr = V(-d * math.cos(ang + 1.2) - d * .25, math.sin(1.2 - ang * .2) * (1 if a > -.4 else .6)); dr = uni(dr + V(-d * .5 * u, -.5 * a * u)); fe.append((r, r + dr * l))
        for i, (r, f) in enumerate(fe): pen.shape(rib(curve([r, lerp(r, f, .5), f], 4), np.interp(np.linspace(0, 1, 9), [0, .6, 1], [.05, .075, .02]) * S), mix(wing, '#1a0a14', dk + .08 * (i % 2)), lw, S * .01, lambda c, r=r, f=f: c.drawPath(oval(f, S * .09, S * .09), paint(tip, .55)))
        W2 = curve(w, 8); pen.shape(rib(W2, np.interp(np.linspace(0, 1, len(W2)), [0, .5, 1], [.13, .10, .035]) * S), mix(col, '#1a0a14', dk), lw, S * .03)
    wng(.07, .82, .30); [pen.shape(rib([B(-.44, .0), B(-.95, .02 + .10 * k + .03 * math.sin(t * 5))], [S * .05, S * .075]), mix(wing, tip, .15 * (k + 1)), lw) for k in (-1, 0, 1)]
    for k in (0, .07): f = V(.12 + .30 * claws + k, -.26 - .16 * claws); pen.shape(rib(curve([B(.02 + k, -.12), B(.05 + k, -.22), B(*f)], 4), np.linspace(.045, .022, 9) * S), beak, lw); [pen.shape(rib(curve([B(*f), B(*(f + V(.05 + .03 * j, .01 - .02 * j))), B(*(f + V(.07 + .03 * j, -.05 - .01 * j)))], 4), np.linspace(.016, .005, 9) * S), beak, 1) for j in (-1, 0, 1)]
    pen.shape(smooth([B(-.50, .02), B(-.22, .17), B(.14, .19), B(.36, .12), B(.34, -.04), B(.10, -.17), B(-.22, -.13)]), col, lw, S * .05, lambda c: [c.drawPath(smooth([B(x - .05, y), B(x, y - .035), B(x + .05, y)], False), paint(tip, .5, stroke=S * .008)) for x in (-.15, 0, .15) for y in (.02, -.06)]); pen.shape(rib(curve([B(.26, .08), B(.42, .18), B(.52, .30)], 5), np.linspace(.12, .085, 11) * S), mix(col, head, .5), lw, S * .02); h = B(.55, .33); pen.shape(oval(h, S * .115, S * .10), head, lw, S * .03)
    o = .05 * open_; pen.shape(smooth([B(.62, .38), B(.74, .37 + o * .3), B(.83, .28 + o * .2), B(.80, .24 + o * .2), B(.74, .295 + o * .3), B(.63, .30)], True, .4), beak, lw, S * .01); pen.shape(smooth([B(.62, .30 - o * .4), B(.75, .285 - o * 1.3), B(.63, .265 - o * .6)], True, .4), mix(beak, '#8a4a1a', .3), lw); e = B(.585, .355); pen.shape(oval(e, S * .024, S * .021), '#fff3c0', lw); pen.dot(e + V(d * .004, 0) * S, S * .012, INKC); pen.stroke([B(.54, .40), B(.62, .385)], S * .014, mix(col, '#1a0a14', .5))
    if crown: pen.shape(poly([B(.47, .40), B(.46, .52), B(.52, .47), B(.56, .58), B(.60, .46), B(.65, .49), B(.62, .40)]), GOLDC, lw); pen.dot(B(.555, .44), S * .018, '#c8283c')
    wng(-.03, 1., 0.); return P
def quad(c, cam, p, size, d, s, t, col, mane, gait=1., rear=0., horns=None, spots=None, bridle=True, neck=1., thin=1., glowk=0.):
    """A four-legged runner: horse(), deer()."""
    q, S, _ = _fr(cam, p, size, d); pen = Soft(c, (-.4 * d, -.8)); lw = max(1.2, S * .006); st = 1.55 * gait + .35; u0 = (s / size / st) % 1; bob = .045 * gait * math.sin(u0 * TAU * 2); px, py = -.40, .55
    def P(x, y): y += bob * (y > .35); x, y = px + (x - px) * math.cos(rear) - (y - py) * math.sin(rear), py + (x - px) * math.sin(rear) + (y - py) * math.cos(rear); return V(q[0] + d * x * S, q[1] - y * S)
    def leg(hx, o, dk, fr):
        u = (u0 + o) % 1; du = .5
        if u < du: f = V(hx + st * du * (.5 - u / du), 0.)
        else: v = (u - du) / (1 - du); f = V(hx + st * du * (-.5 + ease(v)), (.12 + .22 * gait) * math.sin(math.pi * v))
        if rear > .1 and fr: f = V(hx + .34, .46 + .06 * math.sin(t * 8 + o * 6)); 
        l = .62; hp = V(hx, .62); dd = f - hp; n = np.linalg.norm(dd); 
        if n > .66: f = hp + dd / n * .66 if f[1] > .01 else f
        k = lerp(hp, f, .5) + V((.10 if fr else -.10) * (.3 + f[1] * 2), .03); pts = [P(*hp), P(*lerp(hp, k, .6)), P(*k), P(*lerp(k, f, .7)), P(*(f + V(0, .05)))]; pen.shape(rib(curve(pts, 5), np.interp(np.linspace(0, 1, 21), [0, .25, .55, .85, 1], [.135, .100, .050, .034, .042]) * S * thin), mix(col, '#1a0a14', dk), lw, S * .012, skip=body0 if dk == 0 else None); e = P(*f); pen.shape(poly([e + V(-d * .045, -.055 * 1) * S, e + V(d * .035, -.055) * S, e + V(d * .06, 0) * S, e + V(-d * .055, 0) * S]), '#3a2620', lw)
    body0 = smooth([P(-.62, .72), P(-.50, .96), P(-.34, .985), P(-.08, .915), P(.20, .95), P(.44, .90), P(.54, .66), P(.36, .45), P(-.02, .43), P(-.32, .50), P(-.50, .54)])
    G_ = (0, .12, .55, .67) if gait > .6 else (0, .5, .25, .75)
    leg(-.42, G_[1], .28, False); leg(.36, G_[3], .28, True); tl = [P(-.58, .80), P(-.78, .82 + .10 * gait), P(-1.02, .66 + .16 * gait + .05 * math.sin(t * 6)), P(-1.18, .40 + .30 * gait + .06 * math.sin(t * 6 + 1))]
    if horns is None: pen.shape(lockpath(tl, S * .085, S * .02), mane, lw, S * .02)
    else: pen.shape(smooth([P(-.56, .82), P(-.70, .88), P(-.66, .72)]), '#fff6e8', lw)
    ny = neck; hx, hy = .84 + .05 * math.sin(u0 * TAU * 2), 1.13 + .12 * (ny - 1) * 3; bd = body0; nk = rib(curve([P(.34, .74), P(.56, .98), P(hx - .10, hy + .02)], 6), np.linspace(.200, .105, 13) * S * (1 if thin == 1 else .72)); hd = smooth([P(hx - .20, hy + .10), P(hx - .06, hy + .12), P(hx + .16, hy - .04), P(hx + .26, hy - .16), P(hx + .20, hy - .23), P(hx + .04, hy - .17), P(hx - .14, hy - .08)])
    ears = lambda o: smooth([P(hx - .14 + o, hy + .08), P(hx - .17 + o, hy + .25 * (1.2 if horns else 1)), P(hx - .05 + o, hy + .09)]); pen.shape(ears(.05), mix(col, '#1a0a14', .25), lw)
    pen.shape(union(bd, nk, hd), col, lw, S * .05, (lambda c: [c.drawPath(oval(P(-.45 + .95 * ((i * .37) % 1), .56 + .30 * ((i * .61) % 1)), S * .022, S * .018), paint(spots)) for i in range(26)]) if spots else None); pen.shape(ears(0), col, lw)
    leg(-.44, G_[0], 0, False); leg(.34, G_[2], 0, True)
    if horns: [pen.shape(rib(curve([P(hx - .10 + o, hy + .10), P(hx - .20 + o, hy + .38), P(hx - .05 + o, hy + .62)], 6), np.linspace(.022, .008, 13) * S), horns, lw) for o in (.06, 0)]; [pen.shape(rib([P(hx - .17, hy + y), P(hx + .02, hy + y + .12)], [S * .014, S * .005]), horns, lw) for y in (.26, .42)]
    else:
        ms = [lockpath([r, r + V(-d * (.10 + .10 * gait), .02 + w) * S, r + V(-d * (.20 + .16 * gait), .12 + w * 1.6) * S], S * .060, S * .006) for i in range(8) for u in (i / 7,) for w in (.05 * math.sin(t * 9 - i * .8),) for r in (lerp(P(hx - .08, hy + .13), P(.26, .96), u),)]; pen.shape(union(*ms), mane, lw, S * .02)
    e = P(hx + .015, hy + .02); pen.shape(oval(e, S * .022, S * .019), '#1a0c0a', lw); pen.dot(e + V(-.006, -.006) * S, S * .006, '#ffffff'); pen.dot(P(hx + .215, hy - .165), S * .011, '#2a1410')
    if bridle: [pen.stroke([P(*a) for a in L_], S * .018, GOLDC) for L_ in (((hx - .07, hy + .11), (hx - .03, hy - .10)), ((hx + .10, hy + .02), (hx + .10, hy - .19)), ((hx - .04, hy - .02), (hx + .11, hy - .08)))]; pen.shape(smooth([P(hx - .10, hy + .13), P(hx - .12, hy + .34 + .02 * math.sin(t * 6)), P(hx + .0, hy + .28), P(hx - .02, hy + .12)]), '#d8281e', lw); q2 = [P(.42, .86), P(.52, .66), P(.40, .50)]; pen.stroke(q2, S * .035, '#b8283a'); pen.stroke(q2, S * .012, GOLDC)
    return P
def horse(c, cam, p, size=1.25, d=1, s=0., t=0., col='#f4ead8', mane='#e8d0a8', gait=1., rear=0.): return quad(c, cam, p, size, d, s, t, col, mane, gait, rear)
def deer(c, cam, p, size=.95, d=1, s=0., t=0., col='#d8a04a', gait=.8, golden=False, rear=0.):
    """golden=True: Maricha, the deer no one could look away from."""
    golden and glow(c, cam(V(*p) + V(0, .6, 0)), float(cam(p)[2]) * 1.5, '#ffe08a', .6); return quad(c, cam, p, size, d, s, t, '#f0b838' if golden else col, '#fff6e8', gait, rear, horns='#e8c890' if not golden else '#bfe8ff', spots='#fffbe8', bridle=False, thin=.72, neck=1.1)
def chariot(c, cam, x, z, d=1, s=0., t=0., horses=2, col='#c8903a', flag='#d8321e', gait=1., size=1.25, hcol='#f4ead8', horse_=True):
    """Horses, harness, car and wheels (which turn exactly as far as they roll). Returns the place where riders stand: draw them after chariot(), then call chariot_front()."""
    if horse_: [horse(c, cam, (x + d * (2.35 + .12 * i), 0, z - .42 * i), size, d, s + i * .3, t + i, hcol if i % 2 == 0 else mix(hcol, '#8a6a4a', .22), gait=gait) for i in range(horses - 1, -1, -1)]
    P = lambda a, b, zz=0: cam((x + d * a, b, z + zz))[:2]; S = float(cam((x, 0, z))[2]); pen = Soft(c, (-.4 * d, -.8)); lw = max(1.4, S * .006); pen.shape(rib([P(.55, .60), P(1.6, .82), P(2.7, .98)], [S * .035, S * .03, S * .025]), '#8a5226', lw); wheel(pen, P(-.05, .46, -.55), S * .44, s / .46 * d, lw, .25); pl = P(-.62, .80); a, b = P(-.55, .7, -.4), P(-.62, 3.3, -.4); pen.shape(rib([a, b], [S * .022, S * .016]), '#8a5226', lw); f = [b + V(-d * u * .85, .05 * math.sin(t * 7 - u * 6) * u + .04) * S for u in np.linspace(0, 1, 7)]; pen.shape(poly(f + [q + V(0, .42 * (1 - .4 * i / 6)) * S for i, q in list(enumerate(f))[::-1]]), flag, lw); return V(x - d * .05, .72, z)
def chariot_front(c, cam, x, z, d=1, s=0., t=0., col='#c8903a'):
    """The near side of the car: in front of the riders' legs."""
    P = lambda a, b, zz=.45: cam((x + d * a, b, z + zz))[:2]; S = float(cam((x, 0, z + .45))[2]); pen = Soft(c, (-.4 * d, -.8)); lw = max(1.4, S * .006); pen.shape(smooth([P(-.68, .62), P(-.72, 1.05), P(-.30, 1.15), P(.25, 1.28), P(.62, 1.52), P(.74, 1.40), P(.62, .95), P(.60, .62)], True, .4), col, lw * 1.2, S * .06, lambda c: [c.drawPath(smooth([P(-.66, y), P(0, y + .06), P(.60, y + .16)], False), paint('#8a2a1e' if i % 2 else GOLDL, stroke=S * .035)) for i, y in enumerate((.70, .80, .93))]); [pen.dot(P(-.45 + i * .24, .86 + i * .025), S * .030, '#c8283c') for i in range(5)]; wheel(pen, P(-.05, .46), S * .46, s / .46 * d, lw)
def wheel(pen, p, r, a, lw, dk=0.):
    c = pen.c; o = skia.Op(oval(p, r, r), oval(p, r * .80, r * .80), skia.PathOp.kDifference_PathOp); [pen.shape(rib([p, p + V(math.cos(a + i / 8 * TAU), math.sin(a + i / 8 * TAU)) * r * .86], [r * .055, r * .045]), mix('#b8742e', '#1a0a14', dk), lw * .8) for i in range(8)]; pen.shape(o, mix('#c8903a', '#1a0a14', dk), lw, r * .08); c.drawPath(oval(p, r * .90, r * .90), paint(GOLDL, .7, stroke=r * .035)); pen.shape(oval(p, r * .17, r * .17), GOLDC, lw, r * .04); pen.dot(p, r * .06, '#c8283c')
def seabeast(c, cam, p, size=6., t=0., open_=.6, col='#2f6f7a', bel='#d8f0d0', d=1):
    """Surasa / Simhika: a monstrous head rising from the sea, jaws wide enough to swallow a man. p: the throat."""
    q, S, P = _fr(cam, p, size / 2, d); pen = Soft(c, (-.4 * d, -.8)); lw = max(2, S * .006); o = open_; w = .03 * math.sin(t * 2)
    pen.shape(rib(curve([P(-.9, -1.6), P(-.75, -.8 + w), P(-.35, -.1)], 8), np.linspace(.62, .50, 17) * S), col, lw, S * .1); jw = [P(-.35, -.05), P(.10, -.18 - .50 * o), P(.62, -.20 - .62 * o), P(.92, -.02 - .62 * o), P(.62, -.36 - .66 * o), P(.05, -.46 - .55 * o), P(-.45, -.40)]; pen.shape(smooth(jw), col, lw, S * .06); c.drawPath(smooth([P(-.42, -.02), P(.55, .10 + .30 * o), P(.70, -.10 - .62 * o), P(.1, -.20 - .5 * o)]), paint('#5a0f22')); c.drawPath(smooth([P(-.30, -.06), P(.2, -.10 - .30 * o + w), P(.66, -.02 - .42 * o + w), P(.2, -.22 - .40 * o)]), paint('#e0586a'))
    [pen.shape(poly([P(.06 + i * .13, -.17 - (.50 + .02 * i) * o), P(.10 + i * .13, .02 - (.46 + .02 * i) * o), P(.15 + i * .13, -.18 - (.51 + .02 * i) * o)]), '#fff8e0', lw * .6) for i in range(6)]; [pen.shape(poly([P(.02 + i * .14, .12 + (.06 + .055 * i) * o), P(.08 + i * .14, -.10 + (.04 + .05 * i) * o), P(.13 + i * .14, .13 + (.10 + .055 * i) * o)]), '#fff8e0', lw * .6) for i in range(6)]
    pen.shape(smooth([P(-.62, -.10), P(-.70, .30), P(-.40, .62), P(.05, .56 + .20 * o), P(.50, .36 + .42 * o), P(.90, .26 + .50 * o), P(.98, .12 + .46 * o), P(.60, .14 + .32 * o), P(.10, .10 + .10 * o), P(-.30, .02)]), col, lw, S * .10, lambda c: [c.drawPath(smooth([P(x - .05, y), P(x, y - .035), P(x + .05, y)], False), paint(bel, .4, stroke=S * .008)) for x in (-.5, -.35, -.2, -.05, .1) for y in (.2, .32, .44)]); [pen.shape(poly([P(-.60 + i * .17, .42 + .09 * i * (i < 3)), P(-.74 + i * .17, .74 + .06 * i), P(-.46 + i * .17, .50 + .06 * i)]), '#e8743a', lw) for i in range(4)]
    e = P(-.02, .38 + .10 * o); glow(c, e, S * .28, '#ffe06a', .8); pen.shape(oval(e, S * .085, S * .075), '#ffe86a', lw); c.drawPath(oval(e, S * .018, S * .066), paint(INKC)); pen.stroke([P(-.16, .50 + .10 * o), P(.12, .42 + .14 * o)], S * .035, mix(col, '#0a1a24', .6)); return P
def arrows(c, cam, a, b, k, n=30, spread=(6, 2, 3), t=0., fire_=False, seed=0, arc=5.):
    """A volley from place a to place b; k 0..1 is how far along it is."""
    from props import arrow
    q = np.random.default_rng(seed); pen = Soft(c)
    for i in range(n):
        o = V(*(q.uniform(-1, 1, 3) * V(*spread))); u = k * 1.35 - q.uniform(0, .35); f = lambda u: lerp(np.asarray(a, float), np.asarray(b, float), u) + o + V(0, arc * 4 * u * (1 - u), 0)
        if 0 < u < 1: p, r = cam(f(u)), cam(f(u - .03)); p[3] > .6 and (arrow(pen, p[:2] + uni(r[:2] - p[:2]) * float(p[2]) * .75, p, float(p[2]) * 1.1), fire_ and glow(c, p, float(p[2]) * .4, '#ff9a2a', .9))
