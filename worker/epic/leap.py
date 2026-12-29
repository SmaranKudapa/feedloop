"""Test scene: Hanuman ji's leap to Lanka (Valmiki Ramayana, end of Kishkindha Kanda, start of Sundara Kanda)."""
import sys, os, math, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import bpy
import numpy as np
from mathutils import Matrix, Vector, noise
bpy.ops.wm.read_factory_settings(use_empty=True)
import human as H, wardrobe as W, cast, motion as M, world as O
from wardrobe import mat, TAU
FPS = 24; R = Matrix.Rotation; ease = M.ease; S = bpy.context.scene
SHOTS = [('stand', 5.0), ('face', 4.2), ('run', 2.3), ('leap', 2.2), ('fly', 6.4), ('skim', 7.0)]
T0 = {}; acc = 0
for n, d in SHOTS: T0[n] = acc; acc += d
TOTAL = acc; SEA = -46.0
sun = O.sky('dawn', 14, 8); O.light((-.7, -.5, .6), 1.1, '#8fb4ff', 1.0); O.light((.9, .15, .25), 1.5, '#ff9d5c', .8)
h = cast.hanuman(); run = M.Clip('09_01'); face_fwd = R(math.pi, 3, 'Z')
sea = O.Sea()
# ---------------------------------------------------------------- the mountain
def ground(X, Y):
    n = np.array([noise.fractal(Vector((x * .11, y * .11, 1.)), 1, 2, 5) for x, y in zip(X.ravel(), Y.ravel())]).reshape(X.shape); edge = 6.0 + 1.6 * np.sin(X * .33 + .6) * (np.abs(X) > 2.2) + n * 2.2 * np.clip(np.abs(X) / 3 - .5, 0, 1); d = Y - edge; path = np.clip((np.abs(X) - 1.4) / 3, 0, 1)
    top = path * (n * 1.1 + .25 + np.clip((np.abs(X + 0) - 5) * .33, 0, 9)) + n * .06; drop = -np.clip(d, 0, 99) ** 1.05 * 9 - np.clip(d, 0, 3) * n * 5; return np.maximum(top + drop, -60)
S_ = 34; land = [O.cliff(ground, S_, 330)]; tr = np.random.default_rng(8); gz = lambda x, y: float(ground(np.array([[x]]), np.array([[y]]))[0, 0])
for i in range(20):
    x = tr.choice([-1, 1]) * (4.6 + tr.random() * 16); y = -2 - tr.random() * 27; land.append(O.tree((x, y, gz(x, y) - .1), 2.6 + 2.6 * tr.random(), i, *(('#3f9a34', '#a8d040') if i % 4 else ('#e8541e', '#ffb52e'))))
def tufts(n, seed, cols, hgt, flower=None):
    g = np.random.default_rng(seed); V = []; F = []; k = 0
    for _ in range(n):
        x = g.choice([-1, 1]) * (1.0 + abs(g.normal()) * 3.4); y = -g.random() * 27 + 5.2; z = gz(x, y)
        if z < -.5: continue
        for _b in range(7 if not flower else 1):
            a = g.random() * TAU; l = hgt * (.5 + .8 * g.random()); b = Vector((x + g.normal() * .07, y + g.normal() * .07, z - .03)); w = .012; sd = Vector((math.cos(a), math.sin(a), 0)); tip = b + Vector((g.normal() * .1, g.normal() * .1, l))
            if flower: V += [tuple(tip + Vector((.016 * math.cos(q), .016 * math.sin(q), .01 * (j % 2)))) for j, q in enumerate(np.linspace(0, TAU, 9)[:-1])]; F.append(tuple(range(k, k + 8))); k += 8
            else: V += [tuple(b - sd * w), tuple(b + sd * w), tuple(b.lerp(tip, .55) + sd * w * .7 + Vector((0, 0, .02))), tuple(tip)]; F += [(k, k + 1, k + 2), (k, k + 2, k + 3)]; k += 4
    return W.mesh('tuft', V, F, cols, smooth=False)
land += [tufts(1500, 1, mat('grass', '#5fa82a', .7, mottled=.8, color2='#c6d83c', scale=.8), .2), tufts(420, 2, mat('fl1', '#ff3d2a', .6, emit=.15), .24, 1), tufts(420, 3, mat('fl2', '#ffd22e', .6, emit=.15), .22, 1)]
lk = O.lanka((40, 1500, SEA + 16), 1.45)
rng = np.random.default_rng(5); clouds = []
for i in range(17): a = (rng.random() - .5) * 2.2; d = 700 + rng.random() * 1500; a = a if abs(a - .03) > .24 else a + .5; clouds.append(('far', O.cloud('dawn', (d * math.sin(a), d * math.cos(a), 40 + rng.random() * 190), 70 + rng.random() * 110, i)))
near = [O.cloud('dawn', (0, 0, 0), 9 + rng.random() * 13, i + 3) for i in range(13)]; npos = [((1 if i % 2 else -1) * (20 + rng.random() * 34), rng.random() * 420, -13 + rng.random() * 34) for i in range(13)]
# rocks and dust that burst from the edge when he jumps
rk = []; rm = mat('chip', '#a8623a', .9, mottled=.7, color2='#6d3a34', scale=6)
for i in range(46):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=.05 + .13 * rng.random() ** 2); o = bpy.context.object; co = [v.co * (1 + .5 * noise.noise(v.co * 14 + Vector((i, 0, 0)))) for v in o.data.vertices]
    for v, c in zip(o.data.vertices, co): v.co = c
    o.data.materials.append(rm); a = rng.random() * TAU; rk.append((o, Vector((math.cos(a) * .7, math.sin(a) * .5, .1)), Vector((math.cos(a) * (1 + 3 * rng.random()), 1.2 + math.sin(a) * 2.5 + rng.random() * 2, 2 + 5 * rng.random())), rng.random(3) * 9))
dust = [(O.cloud('dawn', (0, 0, 0), .1, i), rng.random() * TAU, .6 + rng.random()) for i in range(12)]
# ---------------------------------------------------------------- a seagull with more confidence than speed
def gull():
    w = mat('gull', '#fffdf6', .6, sheen=.4); g = mat('gullw', '#aebccb', .6); y = mat('beak', '#ff9a1a', .4); k = mat('gk', '#0c0a0a', .1, spec=1); E = mat('gw', '#ffffff', .1, spec=1)
    body = [W.orb(.13, w, (0, 0, 0), (.85, 1.75, .85)), W.orb(.095, w, (0, -.24, .09)), W.lathe('bk', [(.032, 0), (.026, .05), (.012, .1), (0, .115)], y, 12)]; body[2].location = (0, -.32, .08); body[2].rotation_euler = (math.radians(98), 0, 0); t = W.mesh('tl', [(-.03, .2, .02), (.03, .2, .02), (.1, .42, .03), (0, .45, .03), (-.1, .42, .03)], [(0, 1, 2, 3, 4)], g, solid=.01); b = W.join(body + [t], 'gull')
    eyes = W.join([W.orb(.037, E, (sx * .058, -.295, .125)) for sx in (-1, 1)] + [W.orb(.021, k, (sx * .080, -.318, .127), (.7, 1, 1)) for sx in (-1, 1)], 'geyes'); wings = []
    for s in (-1, 1): wings.append(W.mesh('wing', [(0, 0, 0)] * 27, [(i * 3 + j, i * 3 + j + 1, i * 3 + j + 4, i * 3 + j + 3) for i in range(8) for j in range(2)], w, sub=1, solid=.018)); wings[-1].data.materials.append(g); [setattr(p, 'material_index', 1) for p in wings[-1].data.polygons if p.index // 2 >= 6]
    return b, eyes, wings
gb, ge, gw = gull()
def gull_set(m, flap, spread=1.):
    gb.matrix_world = ge.matrix_world = m
    for s, o in zip((-1, 1), gw):
        v = []; p = Vector((s * .07, -.02, .05)); 
        for i in range(9): a = math.sin(flap - i * .16) * .85 * (.5 + i * .09) + .12; ch = .15 * (1 - (i / 8) ** 2.5) + .02; back = .012 * i ** 1.5; v += [tuple(p + Vector((0, back - ch * .5, 0))), tuple(p + Vector((0, back + ch * .2, .015))), tuple(p + Vector((0, back + ch, 0)))]; p = p + Vector((s * math.cos(a), 0, math.sin(a))) * .078 * spread
        o.data.vertices.foreach_set('co', np.array(v).ravel()); o.data.update(); o.matrix_world = m
# ---------------------------------------------------------------- camera
cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); S.collection.objects.link(co); S.camera = co; cam.clip_end = 6000; cam.clip_start = .05
def look(p, t, lens, roll=0, shake=0., tt=0., dof=None):
    p = Vector(p); q = Vector([noise.noise(Vector((tt * 9, i * 7.7, 0))) for i in range(3)]) * shake; co.location = p + q; co.rotation_euler = ((Vector(t) - p).to_track_quat('-Z', 'Y').to_matrix() @ R(roll, 3, 'Z')).to_euler(); cam.lens = lens; cam.sensor_fit = 'VERTICAL'; cam.sensor_height = 36; cam.dof.use_dof = bool(dof)
    if dof: cam.dof.focus_distance = dof[0]; cam.dof.aperture_fstop = dof[1]
def shows(*on):
    for k, obs in GROUPS.items():
        for o in obs: o.hide_render = k not in on
GROUPS = {'land': land, 'lanka': list(lk), 'far': [c for _, c in clouds], 'near': near, 'chips': [r[0] for r in rk], 'dust': [d[0] for d in dust], 'gull': [gb, ge] + gw}
def grip(side, d, sl=.32, k=1.15):
    """The mace in his hand, pointing along d."""
    p = h.head_of('finger3-1.' + side).lerp(h.head_of('metacarpal3.' + side), .15); f = h.head_of('finger2-1.' + side) - h.head_of('finger5-1.' + side); palm = f.cross(h.head_of('finger3-1.' + side) - h.head_of('wrist.' + side)).normalized() * (-1 if side == 'R' else 1); p = p + palm * .022; h.gada.matrix_world = Matrix.Translation(p) @ Vector((0, 0, 1)).rotation_difference(Vector(d).normalized()).to_matrix().to_4x4() @ Matrix.Diagonal((k, k, k, 1)) @ Matrix.Translation((0, 0, -sl))
def put(rots, root, mood, wind, t, tail=(0, .4, 1), curl=1., mace=None):
    h.pose(rots, root); r = {**rots}; r.update(cast.fingers(h)); h.pose(r, root); h.face(**mood); h.dress.update(t, {'wind': wind, 'tail': tail, 'curl': curl}); h.gada.hide_render = mace is None
    if mace: grip(*mace)
def mixf(a, b, k): return {n: a.get(n, 0) * (1 - k) + b.get(n, 0) * k for n in set(a) | set(b)}
HIP = h.rest['root'].translation.z; F = H.FACES
STAND = M.sym({'upperarm01*': (.34, .06, -1), 'lowerarm01*': (.16, -.22, -1), 'upperleg01*': (.16, -.02, -1), 'lowerleg01*': (.07, .05, -1), 'foot*': (.35, -1, -.42)})
def breathe(r, t, k=1.): r = M.add(r, h, 'spine03', R(.018 * k * math.sin(t * 1.9), 3, 'X')); r = M.add(r, h, 'clavicle.L', R(.03 * k * math.sin(t * 1.9 - .4), 3, 'Y')); return M.add(r, h, 'clavicle.R', R(-.03 * k * math.sin(t * 1.9 - .4), 3, 'Y'))
def foot_z(root):  # keep the lower foot exactly on the ground
    return min(h.head_of('toe2-1.' + s).z for s in 'LR')
def _cycle():  # one full stride (both feet) that joins up with itself, found by comparing poses
    F_ = [k for k in M.MAP if k != 'Hips']; n = run.n; best = None
    for a in range(0, n - int(.5 / run.dt)):
        for L in range(int(.5 / run.dt), min(n - a, int(.95 / run.dt))):
            e = sum(np.abs(run.G[k][a] - run.G[k][a + L - 1]).sum() for k in F_)
            if best is None or e < best[0]: best = (e, a, L - 1)
    return best
CYC = _cycle(); print('stride: %.2f s, mismatch %.1f' % (CYC[2] * run.dt, CYC[0]))
def running(u):
    """Runs for as long as needed: the stride repeats, its last bit melted into the next one's start."""
    a, L = CYC[1] * run.dt, CYC[2] * run.dt; k = int(u // L); q = u - k * L; r, p = run.at(h, a + q); one = (Vector(run.at(h, a + L)[1]) - Vector(run.at(h, a)[1])).xy.length; d = k * one + (Vector(p) - Vector(run.at(h, a)[1])).xy.length; w = .14
    if q > L - w and a - (L - q) >= 0: k2 = ease((q - (L - w)) / w); r2, p2 = run.at(h, a + q - L); r = M.blend(h, r, r2, k2); p = p * (1 - k2) + p2 * k2
    elif q < w and k > 0 and CYC[1] * run.dt < w: k2 = 1 - ease(q / w); r2, p2 = run.at(h, min(a + L + q, run.dur - .02)); r = M.blend(h, r, r2, k2); p[2] = p[2] * (1 - k2) + p2[2] * k2
    return r, p, d
def _run0():  # the lowest his feet ever get in the recording, so the ground can be put exactly there
    lo = 9.
    for q in np.arange(0, run.dur, .04): a, p = run.at(h, q); a = {n: face_fwd @ m for n, m in a.items()}; z = float(p[2] - run.pos[:, 2].min() * run.scale(h)); h.pose(a, Vector((0, 0, z))); lo = min(lo, min(h.head_of('toe2-1.' + s_).z - .022 for s_ in 'LR'), min(h.head_of('foot.' + s_).z - .075 for s_ in 'LR'))
    return lo
RUN0 = _run0()
def fly_body(pitch=0., bank=0., yaw=0.):
    B = Matrix(((-1, 0, 0), (0, 0, 1), (0, 1, 0))).transposed(); B = Matrix(((-1, 0, 0), (0, 0, 1), (0, 1, 0))); return R(yaw, 3, 'Z') @ R(pitch, 3, 'X') @ R(bank, 3, 'Y') @ B
FLY = {'upperarm01.L': (.14, -.22, 1), 'lowerarm01.L': (.02, -.16, 1), 'wrist.L': (0, -.1, 1), 'upperarm01.R': (-.42, .10, -1), 'lowerarm01.R': (-.22, .02, -1), 'upperleg01.R': (-.10, .02, -1), 'lowerleg01.R': (-.05, .12, -1), 'upperleg01.L': (.13, -.42, -1), 'lowerleg01.L': (.08, .5, -1), 'foot.R': (-.1, .1, -1), 'foot.L': (.05, .35, -1)}
def flight(t, pitch=.0, bank=0., look_up=.95, amp=1.):
    b = fly_body(pitch + .03 * math.sin(t * 1.7), bank + .05 * math.sin(t * 1.1)); d = {k: tuple(np.array(v) + .035 * amp * np.array([math.sin(t * 2.3 + i), math.sin(t * 2 + i * 1.7), 0])) for i, (k, v) in enumerate(FLY.items())}; r = M.aim(h, d, b); X = b @ Vector((1, 0, 0)); r = M.add(r, h, 'spine03', R(-.16, 3, X)); r = M.add(r, h, 'spine01', R(-.12, 3, X)); r = M.add(r, h, 'neck01', R(-look_up * .5, 3, X)); return M.add(r, h, 'head', R(-look_up * .5, 3, X)), b

def frame(f):
    t = f / FPS; name = [n for n, _ in SHOTS if t >= T0[n] - 1e-6][-1]; u = t - T0[name]; D = dict(SHOTS)[name]; cen = (0, 40)
    for i, (o, a, k) in enumerate(dust): o.scale = (0, 0, 0)
    wake = None
    if name == 'stand':
        shows('land', 'far'); b = face_fwd; r = M.aim(h, {**STAND, 'upperarm01.R': (-.5, -.05, -1), 'lowerarm01.R': (-.12, -.75, -.55), 'wrist.R': (0, -1, -.3)}, b); r = breathe(r, t); k = ease(u, 1.6, 3.4); r = M.add(r, h, 'head', R(.12 * k, 3, 'X')); y = 3.4; root = Vector((0, y, HIP)); h.pose(r, root); root.z += .03 - foot_z(root) + gz(0, y) ; put(r, root, F['calm'], (.55, -1.0, .15), t, (0, .8, 1), 1., ('R', (-.1, .28, 1), .42))
        k = ease(u, 0, D); look((1.9 - 1.1 * k, -3.2 + 2.2 * k, .55 + .75 * k), (.15, 4.4, 1.75 - .1 * k), 30 + 4 * k)
    elif name == 'face':
        shows('land', 'far'); r = M.aim(h, STAND, face_fwd); r = breathe(r, t, 1.5); k = ease(u, 1.7, 2.7); r = M.add(r, h, 'head', R(.20 * (1 - k) - .06 * k, 3, 'X') if False else R(-.22 * (1 - k) + .05 * k, 3, 'X')); root = Vector((0, 3.4, HIP + gz(0, 3.4) + .02))
        m = mixf({'mouth-corner-puller': .6}, {**F['resolve'], 'mouth-corner-puller': .75, 'mouth-compression': .15}, k); s = max(0, 1 - abs(u - .9) * 9) + max(0, 1 - abs(u - 1.75) * 7); m = H.blink(m, min(1, s)); sm = 1.25 * ease(u, 2.9, 3.7); m = mixf(m, {**F['smile'], 'eyebrows-left-down': .4, 'eyebrows-right-down': .4}, sm * .75); put(r, root, m, (.7, -.8, .12), t, (0, .8, 1)); hd = h.head_of('head') + Vector((0, 0, .07)); k = ease(u, 0, D); look(hd + Vector((-.95 + .45 * k, 1.75 - .45 * k, .03 - .1 * k)), hd + Vector((0, 0, .015)), 62, 0, 0, t, (1.7 - .3 * k, 1.6))
    elif name == 'run':
        shows('land', 'far'); r, p, dist = running(u); r = {n: face_fwd @ m for n, m in r.items()}; y = -15.5 + dist * 1.12; z = float(p[2] - run.pos[:, 2].min() * run.scale(h)); r = M.add(r, h, 'spine03', R(.10, 3, 'X').transposed()); root = Vector((0, y, z - RUN0 + gz(0, y) + .02))
        put(r, root, F['resolve'], (.1, -2.6, .15), t, (0, 1.2, .55), .7, None); look((-3.5, y + 1.5 - .9 * ease(u, 0, D), .5), (.2, y + .25, 1.0), 33, .05, .05, t)
        for i, (o, a_, k) in enumerate(dust): q = (u * 1.7 + i / 12) % 1; o.location = (math.cos(a_) * .35 * k, y - .4 - q * 3.2, .1 + q * .35); o.scale = Vector((.36, .36, .25)) * (q * (1 - q) * 3.2)
        shows('land', 'far', 'dust')
    elif name == 'leap':
        shows('land', 'far', 'dust', 'chips'); J = .62; b0 = face_fwd; cr = M.aim(h, {'upperarm01.L': (.45, .95, -.55), 'lowerarm01.L': (.2, .8, -.6), 'upperarm01.R': (-.45, .95, -.55), 'lowerarm01.R': (-.2, .8, -.6), 'upperleg01.L': (.22, -.95, -.42), 'lowerleg01.L': (.05, .62, -.8), 'upperleg01.R': (-.22, -.95, -.42), 'lowerleg01.R': (-.05, .62, -.8), 'foot.L': (.1, -1, -.3), 'foot.R': (-.1, -1, -.3)}, R(0, 3, 'X') @ b0); cr = M.add(cr, h, 'spine05', R(-.32, 3, 'X')); cr = M.add(cr, h, 'spine03', R(-.25, 3, 'X')); cr = M.add(cr, h, 'neck01', R(.55, 3, 'X')); st = running(2.3)[0]; st = {n: face_fwd @ m for n, m in st.items()}
        fl, _b = flight(t, .85 - .5 * ease(u, .9, 2.2)); r = M.blend(h, st, cr, ease(u, 0, .30)); r = M.blend(h, r, fl, ease(u, J - .06, J + .26)); v = max(0, u - J); y = .55 + 5.2 * v + 3.2 * v * v; z = 8.2 * v - 1.5 * v * v; sq = ease(u, 0, .32) * (1 - ease(u, J - .06, J + .02)); root = Vector((0, y, HIP - .44 * sq + z)); h.pose(r, root)
        if v == 0: root.z += gz(0, .55) + .04 - foot_z(root)
        k = ease(u, J, J + .35); put(r, root, mixf(F['resolve'], F['roar'], ease(u, .3, J) * (1 - ease(u, 1.5, 2.1))), (.1, -1.2 - 2 * k, .2 - 1.6 * k), t, (0, 1, .7), .8, None); rise = ease(v, .15, .75); look((1.9 + .5 * rise, 5.0 + (y - .55) * .9 * rise, .55 + (z - 1.1) * rise if z > 1.1 else .55), (0, y + .15 * v, 1.15 + z), 27 + 4 * rise, 0, .22 * max(0, 1 - v * 1.4) * (v > 0), t)
        for o, p, vel, w in rk: o.location = p + Vector((0, .9, 0)) + vel * v - Vector((0, 0, 4.9 * v * v)); o.rotation_euler = w * v; o.scale = (1, 1, 1) if v > 0 else (0, 0, 0)
        for o, a, k_ in dust: q = min(1, v / 1.5); o.location = (math.cos(a) * 2.6 * k_ * eo(q), .7 + math.sin(a) * 2 * k_ * eo(q), .15 + .8 * q); o.scale = Vector((.62, .62, .45)) * (eo(q) * (1 - q) ** .7 * k_ * 1.5) if v > 0 else (0, 0, 0)
    elif name == 'fly':
        shows('far', 'near', 'gull'); V = 46; y = 300 + V * u; z = 4.; cen = (0, y); lk_ = ease(u, 2.5, 2.9) * (1 - ease(u, 4.3, 4.8)); r, b = flight(t, .02, .10 * math.sin(u * .9)); r = M.add(r, h, 'neck01', R(-.4 * lk_, 3, 'Z')); r = M.add(r, h, 'head', R(-.65 * lk_, 3, 'Z')); boost = ease(u, 4.6, 6.2); hp = Vector((0, y + 5.5 * boost ** 2 * 0, z + .12 * math.sin(u * 1.6)))
        m = mixf(F['resolve'], F['smile'], ease(u, 3.0, 3.4)); m = H.blink(m, max(0, 1 - abs(u - 3.15) * 8)); put(r, hp, m, (.25, -3, .25), t, (0, .5, -1), .55, ('R', (.12, -1, .10), .42))
        k = ease(u, 0, 3); look(hp + Vector((1.9 + 1.0 * k, 4.6 - 1.3 * k, .1 + .35 * k)), hp + Vector((.1 * k, .42 + .62 * k, .42 - .10 * k)), 38 - 8 * k, -.06, .04, t)
        for o, (x, yy, zz) in zip(near, npos): o.location = (-abs(x) - 4, y - 130 + (yy - (V * u * .7)) % 420, z + zz)
        # the gull: arrives, is noticed, tries harder, gives up
        a = ease(u, 1.1, 2.4); g = max(0, u - 4.45); pos = hp + Vector((.95, -3.4 + 5.55 * a - 1.1 * g ** 2 * 1.3 - .4 * g, .22 + .05 * math.sin(u * 7) - 1.2 * max(0, g - .75) ** 2 + .30)); hz = 2.6 + 2.6 * ease(u, 3.2, 4.4); fz = TAU * (2.6 * u + 1.3 * max(0, u - 3.2) ** 1.4) if g < .75 else -.9; mt = Matrix.Translation(pos) @ R(math.pi + .55 * lk_, 4, 'Z') @ R(-9 * max(0, g - .75), 4, 'X') @ Matrix.Scale(.85, 4); gull_set(mt, fz)
    else:
        shows('far', 'near', 'lanka'); V = 62; y = 420 + V * u; up = ease(u, 1.7, 5.4); z = SEA + 3.4 + 24 * up; cen = (0, y); r, b = flight(t, .03 + .5 * ease(u, 1.5, 2.6) * (1 - ease(u, 3.8, 5.4)), .22 * math.sin(u * 1.1) * (1 - up)); hp = Vector((1.4 * math.sin(u * 1.1), y, z)); put(r, hp, F['resolve'], (.1, -3.2, .3), t, (0, .5, -1), .5, ('R', (.1, -1, .10), .42))
        c = Vector((-2.5 + 1.6 * up, -5.6 - .6 * up, 2.6 - 1.9 * up)); look(hp + c, hp + Vector((0, 3.5 + 5 * up, -.7 + 1.55 * up)), 27 + 3 * up, .05 * (1 - up), .06 * (1 - up), t)
        for i, (o, (x, yy, zz)) in enumerate(zip(near, npos)): o.location = Vector((x * 3.6, y + 60 + (yy * 2.2 - V * u * .3) % 900, SEA + 74 + zz * 1.4)) if abs(x) > 26 else Vector((0, -900, 0))
        def wake(X, Y, tt, hp=hp, up=up):
            d = hp.y - Y; q = np.clip(d / 6, 0, 1); w = .7 + .085 * np.clip(d, 0, 400); xx = X - 1.4 * np.sin(1.1 * (u - np.clip(d, 0, 400) / V)); g = np.exp(-(xx / w) ** 2); edge = np.exp(-((np.abs(xx) - w * 1.5) / (w * .4)) ** 2); fade = np.exp(-np.clip(d, 0, 999) / 70) * (d > -1.5) * (1 - up) ** 2; return fade * (-.08 * g + .10 * edge), fade * (.42 * g + .5 * edge)
    sea.update(t, cen, wake); sea.o.location.z = SEA; S['shot'] = name
def eo(x): return 1 - (1 - min(1, max(0, x))) ** 3

def setup(w=1080, hh=1920, spp=20):
    S.render.engine = 'CYCLES'; c = S.cycles; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.use_denoising = True; c.max_bounces = 5; c.diffuse_bounces = 2; c.glossy_bounces = 3; c.transparent_max_bounces = 10; c.transmission_bounces = 2; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 4; S.render.use_persistent_data = False; S.render.resolution_x, S.render.resolution_y = w, hh; S.render.fps = FPS; S.view_settings.view_transform = 'Standard'; S.view_settings.look = 'None'; S.view_settings.exposure = float(os.environ.get('EXPO', '-.1')); S.render.image_settings.file_format = 'PNG'; S.render.image_settings.compression = 20
if __name__ == '__main__':
    import argparse; a = argparse.ArgumentParser(); a.add_argument('--out', default='/tmp/leap'); a.add_argument('--frames', default=''); a.add_argument('--part', default=''); a.add_argument('--size', default='1080x1920'); a.add_argument('--spp', type=int, default=20); a = a.parse_args(); os.makedirs(a.out, exist_ok=True); w, hh = map(int, a.size.split('x')); setup(w, hh, a.spp); N = int(round(TOTAL * FPS))
    fr = [int(x) for x in a.frames.split(',')] if a.frames else list(range(N))
    if a.part: i, n = map(int, a.part.split('/')); fr = fr[i::n]
    print('total', N, 'mine', len(fr), flush=True)
    for f in fr:
        p = f'{a.out}/f{f:05d}.png'
        if os.path.exists(p): continue
        t = time.time(); frame(f); S.render.filepath = p; bpy.ops.render.render(write_still=True); print('frame', f, S['shot'], round(time.time() - t, 1), flush=True)
