"""Materials, clothes, jewellery, crowns, hair and flowing things (sashes, tails, locks). All fitted to the body they are for."""
import bpy, bmesh, math
import numpy as np
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree

TAU = math.tau
_m = {}
def hexc(h): h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]; return tuple(((x + .055) / 1.055) ** 2.4 if x > .04045 else x / 12.92 for x in c)

def mat(name, color='#ffffff', rough=.5, metal=0., sss=0., sheen=0., emit=0., rim=None, rimk=.6, mottled=0., bump=0., scale=8., color2=None, spec=.5, attr=None, bump2=0.):
    """One node material. rim: a coloured edge light painted in (keeps people apart from the background). color2 + mottled: hand-painted variation. attr: a painted colour layer on the mesh."""
    if name in _m: return _m[name]
    m = _m[name] = bpy.data.materials.new(name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']; I = b.inputs
    I['Roughness'].default_value = rough; I['Metallic'].default_value = metal; I['Specular IOR Level'].default_value = spec
    if sss: I['Subsurface Weight'].default_value = sss; I['Subsurface Radius'].default_value = (1, .35, .15); I['Subsurface Scale'].default_value = .02
    if sheen: I['Sheen Weight'].default_value = sheen; I['Sheen Roughness'].default_value = .4
    col = N.new('ShaderNodeRGB').outputs[0]; col.default_value = (*hexc(color), 1)
    if attr: a = N.new('ShaderNodeAttribute'); a.attribute_name = attr; mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(a.outputs['Alpha'], mx.inputs['Factor']); L.new(col, mx.inputs[6]); L.new(a.outputs['Color'], mx.inputs[7]); col = mx.outputs[2]
    if mottled:
        tc = N.new('ShaderNodeTexCoord'); n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 4; L.new(tc.outputs['Object'], n.inputs['Vector'])
        r = N.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = .35; r.inputs['From Max'].default_value = .68; r.inputs['To Max'].default_value = mottled; L.new(n.outputs['Fac'], r.inputs['Value'])
        mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(r.outputs[0], mx.inputs['Factor']); L.new(col, mx.inputs[6]); mx.inputs[7].default_value = (*hexc(color2 or color), 1); col = mx.outputs[2]
        if bump: bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .02; L.new(n.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs[0], I['Normal'])
    L.new(col, I['Base Color'])
    if rim:
        lw = N.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = .35; p = N.new('ShaderNodeMath'); p.operation = 'POWER'; p.inputs[1].default_value = 3; L.new(lw.outputs['Facing'], p.inputs[0]); q = N.new('ShaderNodeMath'); q.operation = 'MULTIPLY'; q.inputs[1].default_value = rimk; L.new(p.outputs[0], q.inputs[0])
        I['Emission Color'].default_value = (*hexc(rim), 1); L.new(q.outputs[0], I['Emission Strength'])
    elif emit: L.new(col, I['Emission Color']); I['Emission Strength'].default_value = emit
    return m

GOLD = lambda: mat('gold', '#ffb52e', .26, 1, mottled=.5, color2='#ff8a1c', scale=30, rim='#ffcf70', rimk=.35)
def gem(c): return mat('gem' + c, c, .08, 0, emit=.5, spec=1)

def mesh(name, verts, faces, m, smooth=True, sub=0, solid=0):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.update(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(m)
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    if solid: s = o.modifiers.new('so', 'SOLIDIFY'); s.thickness = solid
    if sub: s = o.modifiers.new('su', 'SUBSURF'); s.levels = s.render_levels = sub
    return o

def lathe(name, prof, m, seg=40, flute=0, n=0, squash=1.0):
    """A turned shape from (radius, height) points; flute carves n petals into it."""
    v = []; f = []
    for r, z in prof:
        for i in range(seg): a = TAU * i / seg; k = r * (1 + flute * abs(math.sin(a * n / 2))); v.append((k * math.cos(a) * squash, k * math.sin(a), z))
    for j in range(len(prof) - 1):
        for i in range(seg): a, b = j * seg + i, j * seg + (i + 1) % seg; f.append((a, b, b + seg, a + seg))
    return mesh(name, v, f, m)

def tube(name, pts, rad, m, seg=10, closed=False):
    """A round tube through points; rad is a number or one per point."""
    P = np.array(pts, float); n = len(P); R = np.full(n, rad) if np.isscalar(rad) else np.array(rad); v, f = tube_geo(P, R, seg, closed); return mesh(name, v, f, m)
def tube_geo(P, R, seg, closed=False):
    n = len(P); T = np.gradient(P, axis=0) if not closed else np.roll(P, -1, 0) - np.roll(P, 1, 0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9
    u = np.cross(T[0], [0, 0, 1.0]); u = u if np.linalg.norm(u) > .1 else np.cross(T[0], [1.0, 0, 0]); v = []
    for i in range(n): u = u - T[i] * (u @ T[i]); u /= np.linalg.norm(u) + 1e-9; w = np.cross(T[i], u); a = np.arange(seg) * TAU / seg; v.append(P[i] + R[i] * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * w))
    f = [(i * seg + j, i * seg + (j + 1) % seg, ((i + 1) % n) * seg + (j + 1) % seg, ((i + 1) % n) * seg + j) for i in range(n if closed else n - 1) for j in range(seg)]
    return np.concatenate(v), f
def orb(r, m, loc=(0, 0, 0), sq=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=20, ring_count=12, location=loc); o = bpy.context.object; o.scale = sq; o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o
def join(obs, name):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in obs]; bpy.context.view_layer.objects.active = obs[0]
    for o in obs:
        bpy.context.view_layer.objects.active = o
        for md in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); o = bpy.context.object; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); o.name = name; return o

class Dress:
    """Things fixed to one bone. Built in the body's rest pose, moved with the bone every frame."""
    def __init__(s, h): s.h = h; s.items = []; s.flow = []; body = h.cube['body']; s.bv = h.v[body]; V, F, G, _ = __import__('human').base(); s.tree = BVHTree.FromPolygons([tuple(x) for x in h.v], [f for f, g in zip(F, G) if g == 'body'])
    def on(s, bone, *obs): s.items += [(bone, o) for o in obs]; return obs[0]
    def out(s, p, off): q, n, _, _ = s.tree.find_nearest(Vector(p)); return np.array(q + n * off)
    def around(s, a, d, r=.4, n=36, off=.0, up=None):
        """Points round the body at a, in the plane across d: rays from outside inwards, so it always fits."""
        a, d = Vector(a), Vector(d).normalized(); u = d.cross(up or Vector((0, 1, 0))).normalized(); w = d.cross(u); out = []
        for i in range(n):
            q = u * math.cos(TAU * i / n) + w * math.sin(TAU * i / n); hit = s.tree.ray_cast(a, q, r); p = hit[0] if hit[0] else a + q * .05
            # from the inside: the last surface within reach
            out.append(np.array(p + q * off))
        P = np.array(out); return (P + np.roll(P, 1, 0) + np.roll(P, -1, 0)) / 3
    def band(s, bone, t, width, m, off=.006, thick=.006, gems=None, rows=1):
        """A cuff round a limb, t of the way along the bone."""
        ab = s.h.arm.data.bones[bone]; a, b = ab.head_local, ab.tail_local; d = (b - a).normalized(); c = a.lerp(b, t); obs = []; loops = [s.around(c + d * k, d, .25, off=off + e) for k, e in ((-width / 2, 0), (-width / 2, thick), (-width / 4, thick * 1.5), (width / 4, thick * 1.5), (width / 2, thick), (width / 2, 0))]
        n = len(loops[0]); v = np.concatenate(loops); f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(loops) - 1) for i in range(n)]; obs.append(mesh('band', v, f, m))
        for k in (-width / 2, width / 2): obs.append(tube('rim', s.around(c + d * k, d, .25, off=off + thick), .0045, m, 8, True))
        if gems: P = s.around(c, d, .25, n=12, off=off + thick * 1.6); [obs.append(orb(.0085, gem(gems[i % len(gems)]), p)) for i, p in enumerate(P)]
        return s.on(bone, join(obs, 'band'))
    def necklace(s, drop, spread, m, bead=.008, n=44, gems=None, pend=0, bone='spine01', off=.006, zc=None):
        """Beads from behind the neck over the collarbones to the chest, lying on the skin."""
        nk = s.h.arm.data.bones['neck01'].head_local; obs = []; z0 = nk.z + .005
        for i in range(n):
            a = TAU * i / n; fr = (1 + math.cos(a)) / 2; x = spread * math.sin(a); z = z0 - drop * fr ** 1.6; y = nk.y + (.09 if fr < .5 else -.35 * min(1, (fr - .5) * 4))
            hit = s.tree.ray_cast(Vector((x, -.6, z)), Vector((0, 1, 0)))[0] if fr >= .32 else None; p = np.array(hit) + [0, -off - bead * .6, 0] if hit else s.out((x, nk.y + .1, z0 + .03 - .1 * fr), off + bead * .6)
            big = gems and i % 4 == 0; obs.append(orb(bead * (1.35 if big else 1), gem(gems[(i // 4) % len(gems)]) if big else m, p))
            if i == 0 and pend: obs += [orb(pend, m, p + [0, -.002, -pend], (1, .45, 1.15)), orb(pend * .55, gem((gems or ['#d4142a'])[0]), p + [0, -pend * .4, -pend], (1, .5, 1.1))]
        return s.on(bone, join(obs, 'necklace'))
    def crown(s, m, tall=.2, gems=('#e01030', '#10a050', '#2060ff'), style='mukut'):
        hd = s.h.arm.data.bones['head']; top = s.bv[:, 2].max(); z = top - .074; near = s.bv[np.abs(s.bv[:, 2] - z) < .012]; c = near.mean(0); rx = np.abs(near[:, 0] - c[0]).max() + .006; ry = np.abs(near[:, 1] - c[1]).max() + .006; c[1] = (near[:, 1].max() + near[:, 1].min()) / 2; obs = []
        k = tall / .2; prof = [(1.0, 0), (1.07, .004), (1.09, .02), (1.05, .036), (1.0, .042), (1.0, .06), (1.08, .072), (1.02, .085), (.84, .1 * k), (.9, .112 * k), (.86, .135 * k), (.62, .165 * k), (.5, .172 * k), (.62, .182 * k), (.6, .205 * k), (.4, .235 * k), (.3, .24 * k), (.38, .25 * k), (.34, .27 * k), (.16, .3 * k), (.12, .305 * k), (.17, .32 * k), (.12, .345 * k), (.0, .385 * k)]
        o = lathe('crown', [(r, h) for r, h in prof], m, 48, .05, 16); o.scale = (rx, ry, 1); obs.append(o)
        for i in range(16):  # a ring of petals and stones
            a = TAU * i / 16; e = np.array([math.sin(a), -math.cos(a), 0]); p = np.array([rx * 1.08, ry * 1.08, 0]) * e; obs.append(orb(.0085, gem(gems[i % 3]), p + [0, 0, .021], (1, 1, 1.2)))
            big = 1.9 if i == 0 else 1.25 if i in (1, 15) else 1; pet = lathe('petal', [(0, 0), (.011, .006), (.0135, .018), (.009, .034), (0, .05)], m, 12); pet.scale = (big, .45 * big, big); pet.rotation_euler = (0, 0, a); pet.location = p + [0, 0, .04]; obs.append(pet)
            if i == 0: obs.append(orb(.012, gem(gems[0]), p + [0, -.008, .075], (1, .6, 1.4)))
        o = join(obs, 'crown'); o.location = c; o.rotation_euler = (-.1, 0, 0); bpy.context.view_layer.objects.active = o; bpy.ops.object.transform_apply(location=True, rotation=True); s.hat = (c, rx, ry, z); return s.on('head', o)
    def earrings(s, m, r=.016):
        for sd in 'lr':
            ears = s.h.v[s.h.cube['body']]; side = 1 if sd == 'l' else -1; hz = s.h.arm.data.bones['head'].head_local.z; e = ears[(ears[:, 2] > hz) & (np.abs(ears[:, 0]) > np.abs(ears[ears[:, 2] > hz][:, 0]).max() * .93)]; p = e[e[:, 2].argmin()]
            q = np.array([p[0] + side * .002, p[1] - .002, p[2] - .012]); obs = [tube('ring', [q + r * np.array([0, math.cos(a), math.sin(a)]) for a in np.linspace(0, TAU, 25)[:-1]], .0035, m, 8, True), orb(.008, gem('#e01030'), q + [0, 0, -r]), orb(.006, m, q + [0, 0, -r - .011])]; s.on('head', join(obs, 'ear'))
    def update(s, t, st):
        for b, o in s.items: o.matrix_world = s.h.mat_of(b)
        for f in s.flow: f(t, st)

class Flow:
    """A ribbon, tail or lock of hair that trails behind what it hangs from. No simulation: its shape comes from where its root was a
    moment ago plus wind, so any frame can be drawn on any machine and they always match."""
    def __init__(s, name, m, n=36, cols=7, kind='ribbon', rad=None, m2=None, edge=.16):
        s.n, s.cols, s.kind, s.rad = n, cols, kind, rad
        if kind == 'ribbon': v = [(0, 0, 0)] * (n * cols); f = [(i * cols + j, i * cols + j + 1, (i + 1) * cols + j + 1, (i + 1) * cols + j) for i in range(n - 1) for j in range(cols - 1)]
        else: v, f = tube_geo(np.stack([np.linspace(0, 1, n), np.zeros(n), np.zeros(n)], 1), np.ones(n), cols)
        s.o = mesh(name, v, f, m, sub=1, solid=.003 if kind == 'ribbon' else 0)
        if m2 and kind == 'ribbon': s.o.data.materials.append(m2); [setattr(p, 'material_index', 1) for i, p in enumerate(s.o.data.polygons) if i % (cols - 1) in (0, cols - 2) or i // (cols - 1) >= n - 3]
    def set(s, P, side=None, width=.1, wave=None):
        if s.kind == 'ribbon':
            T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9; sd = np.broadcast_to(np.array(side, float), P.shape); sd = sd - T * (sd * T).sum(1)[:, None]; sd = sd / (np.linalg.norm(sd, axis=1)[:, None] + 1e-9); nr = np.cross(T, sd); w = np.broadcast_to(width, len(P)); j = np.linspace(-.5, .5, s.cols)
            fold = .16 * np.cos(j * TAU * 1.5)[None, :] * w[:, None]
            v = P[:, None] + sd[:, None] * (j[None, :, None] * w[:, None, None]) + nr[:, None] * fold[..., None]; v = v.reshape(-1, 3)
        else: v, _ = tube_geo(P, s.rad if s.rad is not None else np.full(s.n, width), s.cols)
        s.o.data.vertices.foreach_set('co', v.ravel()); s.o.data.update()

def trail(root, dirs, length, n, wind=(0, 0, 0), t=0., amp=.1, freq=1.2, waves=1.4, seed=0., droop=1., stiff=.0, start=None):
    """Points of something hanging from root: leaves along dirs, bends to the wind and down, with waves running along it."""
    s = np.linspace(0, 1, n); d0 = np.array(dirs, float); d0 /= np.linalg.norm(d0) + 1e-9; w = np.array(wind, float) + np.array([0, 0, -droop]); P = [np.array(root, float)]; h = length / (n - 1); wn = w / (np.linalg.norm(w) + 1e-9)
    side = np.cross(wn, [0, 0, 1.0]); side = side / np.linalg.norm(side) if np.linalg.norm(side) > .05 else np.array([1.0, 0, 0]); up = np.cross(side, wn)
    for i in range(1, n):
        k = min(1, s[i] * 3.2 / (1 + stiff)); d = d0 * (1 - k) + wn * k; ph = TAU * (waves * s[i] - freq * t) + seed; a = amp * 9 * min(1, s[i] * 2.2); d = d + side * a * .55 * math.sin(ph) + up * a * math.sin(ph * .83 + 1.3 + seed); d /= np.linalg.norm(d) + 1e-9; P.append(P[-1] + d * h)
    return np.array(P)
