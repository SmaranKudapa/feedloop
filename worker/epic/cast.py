"""The people of the stories. One look per person, the same in every video."""
import math, bpy
import numpy as np
from mathutils import Matrix, Vector
import human as H, wardrobe as W
from wardrobe import mat, GOLD, Flow, trail, TAU

def bump3(v, c, r, d):  # push the skin near c by d, softly, inside radii r
    q = (((v - c) / np.array(r)) ** 2).sum(1); return v + np.exp(-q * 1.6)[:, None] * np.array(d)

def paint(ob, h, spots, lips=None):
    """Colour painted on the skin: (centre, radii, colour, strength). Kept in one layer the skin material reads."""
    me = ob.data; co = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); a = me.color_attributes.new('paint', 'FLOAT_COLOR', 'POINT'); C = np.zeros((len(co), 4))
    for c, r, col, k in spots:
        w = np.clip(np.exp(-(((co - c) / np.array(r)) ** 2).sum(1) * 1.5) * 1.25, 0, 1) * k; al = C[:, 3]; na = w + al * (1 - w); C[:, :3] = np.where(na[:, None] > 1e-4, (np.array(W.hexc(col)) * w[:, None] + C[:, :3] * (al * (1 - w))[:, None]) / np.maximum(na, 1e-4)[:, None], C[:, :3]); C[:, 3] = na
    if lips:
        used = np.array(ob['src']); w = np.zeros(len(h.v))
        for n in ('mouth-lowerlip-volume-incr', 'mouth-upperlip-volume-incr'): d = np.linalg.norm(H.target('mouth/' + n), axis=1); w = np.maximum(w, d / d.max())
        w = np.clip((w[used] - .12) / .3, 0, 1)[:, None] * .92; C[:, :3] = C[:, :3] * (1 - w) + np.array(W.hexc(lips)) * w; C[:, 3] = np.maximum(C[:, 3], w[:, 0])
    a.data.foreach_set('color', C.ravel())

def eyes(h, iris='#5a2c0c'):
    """Big readable eyes: white, coloured iris with a bright lower half, dark pupil and rim; painted by where each point faces."""
    o = h.part('eyes', ['helper-l-eye', 'helper-r-eye'], mat('eye' + h.name, '#fffaf0', .06, spec=1, attr='paint'), smooth=2); me = o.data; co = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    bpy.context.view_layer.objects.active = o; ap = me.color_attributes.new('paint', 'FLOAT_COLOR', 'POINT')
    m = o.data.materials[0]; N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']; N.remove(next(x for x in N if x.type == 'ATTRIBUTE'))
    # drawn from rest position so it stays sharp at any size
    c = [co[co[:, 0] > 0].mean(0), co[co[:, 0] < 0].mean(0)]; r = np.ptp(co[co[:, 0] > 0][:, 2]) / 2; h.eye = (c, r); at = me.attributes.new('dir', 'FLOAT_VECTOR', 'POINT'); d = np.where(co[:, :1] > 0, co - c[0], co - c[1]) / r; at.data.foreach_set('vector', d.ravel())
    A = N.new('ShaderNodeAttribute'); A.attribute_name = 'dir'; sp = N.new('ShaderNodeSeparateXYZ'); L.new(A.outputs['Vector'], sp.inputs[0])
    def ma(op, *v):
        n = N.new('ShaderNodeMath'); n.operation = op
        for i, x in enumerate(v):
            if isinstance(x, (int, float)): n.inputs[i].default_value = x
            else: L.new(x, n.inputs[i])
        return n.outputs[0]
    rad = ma('SQRT', ma('ADD', ma('MULTIPLY', sp.outputs[0], sp.outputs[0]), ma('MULTIPLY', sp.outputs[2], sp.outputs[2]))); rad = ma('ADD', rad, ma('MULTIPLY', ma('GREATER_THAN', sp.outputs[1], 0), 5))
    rp = N.new('ShaderNodeValToRGB'); L.new(rad, rp.inputs[0]); e = rp.color_ramp.elements; e[0].position, e[0].color = 0, (.003, .002, .002, 1); e[1].position, e[1].color = 1, (.95, .9, .82, 1); ir = W.hexc(iris)
    for p, col in ((.2, (.003, .002, .002)), (.225, ir), (.40, tuple(min(1, x * 2.6 + .03) for x in ir)), (.47, tuple(x * .35 for x in ir)), (.50, (.02, .01, .01)), (.545, (.93, .88, .8))): q = e.new(p); q.color = (*col, 1)
    L.new(rp.outputs[0], b.inputs['Base Color']); L.new(rp.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = .18; return o

def dhoti(h, dress, col, col2, fold=.012):
    """A pleated dhoti to mid-shin with a gold border, a belt and a pleated fall in front."""
    v = h.v; hip = h.arm.data.bones['pelvis.L'].head_local.z; kn = h.arm.data.bones['lowerleg01.L'].head_local.z; an = h.arm.data.bones['foot.L'].head_local.z; top = hip + .07 * h.k * 1.0; bot = an + (kn - an) * .42
    m = mat('dh' + h.name, col, .72, sheen=.5, mottled=.45, color2=col2, scale=5, rim='#ffb060', rimk=.25)
    def edit(co, no, used):
        z = co[:, 2]; k = np.clip((top - z) / (top - bot), 0, 1); side = np.where(co[:, 0] > 0, 1, -1); lx = np.interp(z, [bot, kn, hip], [abs(h.arm.data.bones['foot.L'].head_local.x), abs(h.arm.data.bones['lowerleg01.L'].head_local.x), .0]); cy = np.interp(z, [bot, kn, hip], [.01, .0, .01]); a = np.arctan2(co[:, 1] - cy, co[:, 0] - side * lx)
        g = .008 + .05 * k ** 1.3 + fold * np.sin(a * 13 + z * 16 * side) * (.25 + k) + fold * .5 * np.sin(a * 29 + z * 9) * k; n2 = no.copy(); n2[:, 2] *= .2; return co + n2 * g[:, None]
    o = h.part('dhoti', ['helper-tights'], m, keep=lambda p: (p[:, 2] < top) & (p[:, 2] > bot), edit=edit, smooth=2, solid=.004)
    o.data.materials.append(mat('gb', '#ffc23d', .3, .85, mottled=.6, color2='#d9680a', scale=60)); me = o.data
    for p in me.polygons:
        if min(me.vertices[i].co.z for i in p.vertices) < bot + .028: p.material_index = 1
    G = GOLD(); c = Vector((0, .0, top - .012)); lp = lambda dz, off: dress.around(c + Vector((0, 0, dz)), (0, 0, 1), .5, 44, off); obs = []
    loops = [lp(z, o_) for z, o_ in ((-.028, .016), (-.026, .026), (0, .03), (.026, .026), (.028, .014))]; n = 44; dress.on('spine05', W.mesh('belt', np.concatenate(loops), [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(4) for i in range(n)], G))
    f = min(range(n), key=lambda i: loops[2][i][1]); q = loops[2][f]; bk = W.join([W.orb(.036, G, q + [0, -.004, 0], (1, .4, 1)), W.orb(.018, W.gem('#e01030'), q + [0, -.016, 0], (1, .5, 1))] + [W.orb(.006, W.gem('#1f9c55'), q + [.029 * math.cos(a), -.012, .029 * math.sin(a)]) for a in np.linspace(0, TAU, 9)[:-1]], 'buckle'); dress.on('spine05', bk); h.belt = q
    m2 = mat('fall' + h.name, col2, .7, sheen=.5, mottled=.4, color2=col, scale=4)
    fl = Flow('fall', m2, 26, 13, m2=mat('gb')); 
    def up(t, st, fl=fl, q=q):
        M = h.mat_of('spine05'); r = M @ Vector(q + [0, -.012, -.02]); sd = M.to_3x3() @ Vector((1, 0, 0)); dn = M.to_3x3() @ Vector((0, -.1, -1)); w = st['wind']; P = trail(r, dn, .62 * h.k, 26, np.array(w) * .55, t, .035, 1.0, .9, seed=1, droop=1.2); fl.set(P, sd, np.linspace(.09, .2, 26))
    dress.flow.append(up); return o

def fists(h, k=1.0, sides='LR', spread=0):
    """Closed (1) or open (0) hands: extra finger turns, in each finger's own rest space."""
    out = {}
    for sd in sides:
        a = h.rest[f'finger2-1.{sd}'].translation; b = h.rest[f'finger5-1.{sd}'].translation; ax = (b - a).normalized() * (1 if sd == 'L' else -1); out[sd] = (ax, k)
    h.curl = out
def fingers(h):
    r = {}
    for sd, (ax, k) in getattr(h, 'curl', {}).items():
        base = h.world[f'metacarpal2.{sd}'] @ h.rest[f'metacarpal2.{sd}'].to_3x3().inverted()
        for f in '2345':
            acc = 0
            for j, a in ((1, 1.25), (2, 1.6), (3, 1.0)): acc += a * k; r[f'finger{f}-{j}.{sd}'] = base @ Matrix.Rotation(acc, 3, ax)
        acc = 0
        for j, a in ((2, .7), (3, .8)): acc += a * k; r[f'finger1-{j}.{sd}'] = base @ Matrix.Rotation(acc * .9, 3, ax)
    return r

def hanuman():
    B = H.both; shape = {**B('eyes/*-eye-scale-incr', 1.6), **B('eyes/*-eye-height1-incr', .8), **B('eyes/*-eye-height2-incr', 1.1), **B('eyes/*-eye-height3-incr', .8), 'nose/nose-scale-depth-decr': 1.5, 'nose/nose-scale-vert-decr': .5, 'torso/torso-muscle-pectoral-incr': .9, 'torso/torso-muscle-dorsi-incr': .8, 'torso/torso-vshape-incr': .7, **B('arms/*-upperarm-muscle-incr', .8), **B('arms/*-upperarm-shoulder-muscle-incr', .7), **B('arms/*-lowerarm-muscle-incr', .6), 'nose/nose-scale-horiz-incr': .7, 'nose/nose-flaring-incr': .8, 'nose/nose-hump-decr': .5, 'mouth/mouth-scale-horiz-incr': 1.5, 'mouth/mouth-upperlip-height-incr': .3, 'mouth/mouth-philtrum-volume-incr': 1, 'head/head-round': .5, 'chin/chin-width-incr': .7,
             **B('ears/*-ear-scale-incr', .7), **B('ears/*-ear-wing-incr', .8), 'mouth/mouth-cupidsbow-decr': .8}
    def sculpt(h, v):
        c = h.lips(v)
        v = bump3(v, c + [0, .012, .004], (.05, .085, .04), (0, -.040, -.002)); v = bump3(v, c + [0, -.01, .038], (.026, .03, .02), (0, .004, .0))
        for s in (-1, 1): v = bump3(v, c + [s * .036, .02, .002], (.028, .045, .03), (s * .016, -.012, .002)); v = bump3(v, c + [s * .03, .012, .078], (.024, .03, .009), (0, -.011, -.001)); v = bump3(v, c + [s * .055, .05, .03], (.022, .04, .02), (s * .004, -.006, .002))
        return v
    h = H.Human('hanuman', muscle=1.0, weight=.05, race=(.4, .25, .35), shape=shape, sculpt=sculpt, height=1.85, head=1.16); d = h.dress = W.Dress(h)
    skin = mat('sk-hanuman', '#d65a10', .4, sss=.06, mottled=.45, color2='#f58a1e', scale=7, bump=.06, rim='#ffc070', rimk=.5, attr='paint', sheen=.35); body = h.part('body', ['body', 'helper-tongue', 'helper-upper-teeth', 'helper-lower-teeth'], skin, shapes=True)
    mz = h.lips(); eL = h.v[h.cube['helper-l-eye']].mean(0)
    sp = [(mz + [0, .03, .01], (.062, .09, .05), '#ffc487', 1), (mz + [0, .03, .045], (.034, .09, .05), '#ffc080', .95)] + [((s * eL[0], eL[1], eL[2]), (.036, .06, .03), '#ffc182', .95) for s in (1, -1)] + [(mz + [0, 0, .036], (.018, .03, .009), '#b5532f', .75)]
    for s in (1, -1): 0 and sp.append(((s * (eL[0] + .002), eL[1] - .02, eL[2] + .031), (.034, .05, .0075), '#3a1204', 1))
    # tilak on the brow
    sp += [] and [((0, eL[1] - .03, eL[2] + z), (.0065, .06, .009), '#d3121f', 1) for z in (.034, .044, .054)] + [((s * .0145, eL[1] - .03, eL[2] + z), (.005, .06, .009), '#fff6e0', 1) for s in (1, -1) for z in (.036, .046, .056)]
    for s in (1, -1):  # kohl along the upper lid, a wing at the outer corner
        for k in np.linspace(-1, 1.25, 9): sp.append(((s * (eL[0] + k * .0165), eL[1] - .012, eL[2] + .0125 - .0075 * k * k + (.004 if k > 1 else 0)), (.0042, .03, .0026), '#160804', 1))
    paint(body, h, sp, '#a5331f'); eyes(h, '#8a4210')
    G = GOLD(); hd = 'head'
    dhoti(h, d, '#d81e10', '#ff6a12'); d.crown(G, .15)
    # mane: locks of fur round the face and down the back of the neck
    fur = mat('fur', '#a8430c', .55, sheen=.7, mottled=.8, color2='#ee8a2a', scale=26, rim='#ffb860', rimk=.5); rng = np.random.default_rng(3); c, rx, ry, zc = d.hat; V = []; Fc = []; off = 0; ez = eL[2]
    for lay in range(3):
        for i in range(58):
            a = -math.pi / 2 + (i + .5 * lay) / 58 * TAU; ca, sa = math.cos(a), math.sin(a); front = max(0, -sa)
            if front > .42: continue
            z0 = zc - .004 - lay * .03 - .02 * front; p = np.array([rx * .99 * ca, ry * .99 * sa + c[1], z0]); q = d.out(p, -.004); L = (.07 + .10 * max(0, sa) + .03 * rng.random()) * (1 - .3 * front) + lay * .008; o_ = np.array([ca, sa, 0]); dr = o_ * (.22 + .22 * rng.random()) + [0, .12 - .35 * front, -1.0]; dr /= np.linalg.norm(dr); s_ = np.linspace(0, 1, 8); tw = rng.normal() * .5; P = q + np.outer(s_ * L, dr) + np.outer(s_ ** 2 * L * .5, o_ * .55 + [tw * -sa * .6, tw * ca * .6 + .3, .1]) + np.outer(np.sin(s_ * 4 + tw * 3) * .008, [-sa, ca, 0]); R = (.013 + .006 * rng.random()) * np.sin(np.clip(s_ * .9 + .1, 0, 1) * math.pi) ** .7 * (1 - s_ * .35) + 1e-4; v, f = W.tube_geo(P, R, 6); V.append(v); Fc += [tuple(x + off for x in q_) for q_ in f]; off += len(v)
    d.on(hd, W.mesh('mane', np.concatenate(V), Fc, fur))
    hair = mat('brow', '#3b1405', .7, sheen=.4); mk = lambda P, r, m: d.on(hd, W.tube('mark', [d.out(p, .0) for p in P], r, m, 8)); ex, ey, ez = eL
    for s in (1, -1): mk([(s * (ex + k * .024), ey - .05, ez + .0265 + .0065 * (k + 1) - .0042 * max(0, k - .35) ** 2 * 4) for k in np.linspace(-1, 1.2, 14)], np.sin(np.linspace(.35, math.pi - .05, 14)) ** .6 * .0042, hair)
    wh, rd = mat('tw', '#fff4dc', .7), mat('trd', '#d3121f', .6); zt = lambda k: ez + .034 + .032 * k
    for s in (1, -1): mk([(s * (.0085 + .0025 * k), ey - .06, zt(k)) for k in np.linspace(0, 1, 10)], .0021, wh)
    mk([(0, ey - .06, zt(k)) for k in np.linspace(.0, 1, 10)], np.interp(np.linspace(0, 1, 10), [0, .25, 1], [.0035, .003, .0012]), rd)
    d.earrings(G); d.necklace(.10, .105, G, .0075, gems=['#e01030', '#13a05a'], pend=.022); d.necklace(.205, .13, G, .0095, 52, gems=['#e01030', '#ffd23a', '#1c6bff'], pend=.03); d.necklace(.16, .118, mat('rudra', '#7a2c10', .6, mottled=.8, color2='#3a1206', scale=90), .0085, 60)
    for s in 'LR':
        d.band('upperarm01.' + s, .85, .05, G, gems=['#e01030', '#13a05a']); d.band('lowerarm02.' + s, .62, .055, G, gems=['#ffd23a', '#e01030']); d.band('lowerleg02.' + s, .72, .035, G)
    # tail
    tm = Flow('tail', fur, 60, 12, 'tube', rad=np.interp(np.linspace(0, 1, 60), [0, .1, .8, .86, .93, 1], [.030, .026, .017, .034, .036, .002])); rt = Vector((0, h.v[h.cube['body']][np.abs(h.v[h.cube['body']][:, 2] - h.belt[2] + .05) < .02][:, 1].max() + .0, h.belt[2] - .02))
    def tail(t, st):
        M = h.mat_of('spine05'); R = M.to_3x3(); r = M @ rt; bk = R @ Vector((0, 1, .15)); up = st.get('tail', (0, .4, 1)); L = 1.75 * h.k; s = np.linspace(0, 1, 60); P = [np.array(r)]; w = np.array(st['wind']); sp_ = np.linalg.norm(w); a = R @ Vector(up).normalized()
        for i in range(1, 60):
            k = s[i]; u = Vector(bk).lerp(a, min(1, k * 2.2)); 
            curl = st.get('curl', 1.0) * max(0, k - .45) * 5.2; u = Matrix.Rotation(-curl, 3, R @ Vector((1, 0, 0))) @ u; ph = TAU * (1.1 * k - .55 * t); u = np.array(u) + np.array(R @ Vector((1, 0, 0))) * .5 * min(1, k * 2) * math.sin(ph) + np.array(R @ Vector((0, 0, 1))) * .28 * math.sin(ph * 1.2 + 1) * min(1, k * 2) + w * .5 * min(1, k * 1.5); u /= np.linalg.norm(u); P.append(P[-1] + u * L / 59)
        tm.set(np.array(P))
    d.flow.append(tail)
    # sash over both shoulders, ends streaming behind
    sm = mat('sash', '#ff9d0a', .6, sheen=.6, mottled=.4, color2='#ffcf3a', scale=3, rim='#fff0a0', rimk=.3); sash = [Flow('sash' + s, sm, 40, 9, m2=mat('gb')) for s in 'LR']
    pts = {}
    for s, k in (('L', 1), ('R', -1)):
        a = []
        for u in np.linspace(0, 1, 12): x = k * (.035 + .15 * math.sin(u * math.pi * .5)); yy = -.13 + .25 * u; zz = h.arm.data.bones['neck01'].head_local.z - .10 + .14 * math.sin(u * math.pi * .62); a.append(d.out((x, yy, zz), .016))
        pts[s] = np.array(a)
    def sashf(t, st):
        M = h.mat_of('spine01'); R = M.to_3x3(); w = np.array(st['wind'])
        for i, s in enumerate('LR'):
            A = np.array([M @ Vector(p) for p in pts[s]]); k = 1 if s == 'L' else -1; tr = trail(A[-1], R @ Vector((k * .25, .7, -.7)), 1.15 * h.k, 29, w, t, .085, .9, 1.25, seed=i * 2.1, droop=1.); P = np.concatenate([A, tr[1:]]); wd = np.interp(np.arange(len(P)), [0, 11, 18, 39], [.02, .07, .16, .26]); sash[i].set(P, R @ Vector((k, .15, .2)), wd)
    d.flow.append(sashf)
    # gada
    prof = [(0, 0), (.014, .004), (.014, .5), (.024, .505), (.026, .52), (.016, .53), (.03, .545), (.075, .575), (.098, .63), (.1, .665), (.09, .71), (.06, .75), (.03, .765), (.034, .778), (.012, .8), (0, .82)]; g = W.lathe('gada', prof, G, 48, .1, 12); rings = [W.orb(.011, W.gem('#e01030'), (.104 * math.cos(a), .104 * math.sin(a), .655)) for a in np.linspace(0, TAU, 9)[:-1]] + [W.lathe('gr', [(.017, 0), (.021, .008), (.017, .016)], G, 20) for _ in range(5)]
    for i, r in enumerate(rings[8:]): r.location.z = .02 + i * .11
    h.gada = W.join([g] + rings, 'gada'); h.gada.scale = (1.15,) * 3; fists(h, 1.0); h.wide = .5; return h
