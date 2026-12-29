"""Places: painted skies, a living sea, clouds, cliffs, a golden city. Made in code, drawn by Blender."""
import bpy, math
import numpy as np
from mathutils import Matrix, Vector, noise
from wardrobe import mat, mesh, hexc, lathe, tube, orb, join, TAU, GOLD
import wardrobe as W

class N:  # short-hand for shader nodes
    def __init__(s, t): s.n, s.l = t.nodes, t.links
    def add(s, typ, **k):
        x = s.n.new(typ)
        for a, v in k.items(): setattr(x, a, v)
        return x
    def m(s, op, *v, clamp=False):
        x = s.n.new('ShaderNodeMath'); x.operation = op; x.use_clamp = clamp
        for i, a in enumerate(v): s.put(a, x.inputs[i])
        return x.outputs[0]
    def put(s, a, i):
        if isinstance(a, (int, float, tuple, list)): i.default_value = a if isinstance(a, (int, float)) or len(a) != 3 or len(i.default_value) == 3 else (*a, 1)
        else: s.l.new(a, i)
    def mix(s, f, a, b, typ='MIX'):
        x = s.n.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = typ; s.put(f, x.inputs['Factor']); s.put(a, x.inputs[6]); s.put(b, x.inputs[7]); return x.outputs[2]
    def ramp(s, f, stops):
        r = s.n.new('ShaderNodeValToRGB'); s.put(f, r.inputs[0]); e = r.color_ramp.elements; e[0].position, e[0].color = stops[0][0], (*hexc(stops[0][1]), 1); e[1].position, e[1].color = stops[-1][0], (*hexc(stops[-1][1]), 1)
        for p, c in stops[1:-1]: q = e.new(p); q.color = (*hexc(c), 1)
        return r.outputs[0]

SKIES = {
    'dawn': dict(ramp=[(0, '#ff9a4a'), (.03, '#ffb45c'), (.09, '#ff8f6e'), (.2, '#f0797f'), (.36, '#5d8fc9'), (.62, '#2466b4'), (1, '#123a80')], glow='#ffd98a', cloud='#ffd9a8', cloud2='#e8788a', sun=(1, .74, .42), power=5.2, fill=.85),
    'day': dict(ramp=[(0, '#d9f3ff'), (.08, '#a6e2ff'), (.3, '#4fb4f5'), (.65, '#1f7fdc'), (1, '#1258b0')], glow='#fff3c8', cloud='#ffffff', cloud2='#a8cbee', sun=(1, .93, .78), power=5, fill=1.0),
    'gold': dict(ramp=[(0, '#ffd46a'), (.05, '#ffbe55'), (.16, '#ffa04c'), (.32, '#8fc0c0'), (.6, '#2f8fc4'), (1, '#1560a0')], glow='#fff0b0', cloud='#fff0c4', cloud2='#f0a070', sun=(1, .82, .5), power=5.6, fill=.95),
}
def sky(kind, az, el):
    """az: where the sun is (degrees, 0 = +y, clockwise); el: how high."""
    k = SKIES[kind]; s = bpy.context.scene; w = s.world = bpy.data.worlds.new('sky'); w.use_nodes = True; n = N(w.node_tree); a, e = math.radians(az), math.radians(el); d = Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))
    g = n.add('ShaderNodeNewGeometry').outputs['Incoming']; neg = n.add('ShaderNodeVectorMath', operation='SCALE'); n.l.new(g, neg.inputs[0]); neg.inputs['Scale'].default_value = -1; v = neg.outputs[0]; z = n.add('ShaderNodeSeparateXYZ'); n.l.new(v, z.inputs[0])
    col = n.ramp(n.m('MAXIMUM', z.outputs[2], 0), k['ramp']); dt = n.add('ShaderNodeVectorMath', operation='DOT_PRODUCT'); n.l.new(v, dt.inputs[0]); dt.inputs[1].default_value = d; c = n.m('MAXIMUM', dt.outputs['Value'], 0)
    for p, q in ((6, .4), (60, .7), (900, 3)): col = n.mix(n.m('MULTIPLY', n.m('POWER', c, p), q), col, hexc(k['glow']), 'ADD')
    # high painted cloud streaks
    zz = n.m('ADD', n.m('MAXIMUM', z.outputs[2], 0), .12); xy = n.add('ShaderNodeCombineXYZ'); n.l.new(n.m('DIVIDE', z.outputs[0], zz), xy.inputs[0]); n.l.new(n.m('MULTIPLY', n.m('DIVIDE', z.outputs[1], zz), 2.3), xy.inputs[1]); no = n.add('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = .55; no.inputs['Detail'].default_value = 7; no.inputs['Distortion'].default_value = .7; n.l.new(xy.outputs[0], no.inputs['Vector'])
    f = n.m('MULTIPLY', n.m('SUBTRACT', no.outputs['Fac'], .52, clamp=True), 4, clamp=True); f = n.m('MULTIPLY', f, n.m('MULTIPLY', n.m('MAXIMUM', z.outputs[2], 0), 6, clamp=True)); col = n.mix(n.m('MULTIPLY', f, .75), col, n.mix(n.m('MULTIPLY', no.outputs['Fac'], 1.1), hexc(k['cloud2']), hexc(k['cloud'])))
    bg = w.node_tree.nodes['Background']; n.l.new(col, bg.inputs[0]); bg.inputs[1].default_value = k['fill']
    L = bpy.data.lights.new('sun', 'SUN'); L.energy = k['power']; L.color = k['sun']; L.angle = .03; o = bpy.data.objects.new('sun', L); s.collection.objects.link(o); o.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); s['sun'] = tuple(d); return d

def light(dir_to, power, color, soft=.4):
    L = bpy.data.lights.new('l', 'SUN'); L.energy = power; L.color = hexc(color); L.angle = soft; o = bpy.data.objects.new('l', L); bpy.context.scene.collection.objects.link(o); o.rotation_euler = (-Vector(dir_to)).to_track_quat('-Z', 'Y').to_euler(); return o

class Sea:
    """Rolling waves, turquoise where the light comes through the crests, foam where they break. Fine near the camera, coarse far off."""
    def __init__(s, deep='#04506e', mid='#0a93a8', crest='#5fe6cf', near=1.5, far=2600, rings=230, seg=300, amp=1.0, seed=2):
        r = near * (far / near) ** np.linspace(0, 1, rings); a = np.linspace(0, TAU, seg, endpoint=False); s.x = np.outer(r, np.cos(a)).ravel(); s.y = np.outer(r, np.sin(a)).ravel(); s.r = np.repeat(r, seg); n = seg
        i = np.arange(rings - 1)[:, None] * n; j = np.arange(n); f = np.stack([i + j, i + (j + 1) % n, i + n + (j + 1) % n, i + n + j], -1).reshape(-1, 4); f = [tuple(q) for q in f] + [tuple(range(n - 1, -1, -1))]
        m = bpy.data.materials.new('sea'); m.use_nodes = True; k = N(m.node_tree); b = m.node_tree.nodes['Principled BSDF']; A = k.add('ShaderNodeAttribute', attribute_name='wave'); q = k.add('ShaderNodeSeparateXYZ'); k.l.new(A.outputs['Vector'], q.inputs[0])
        geo = k.add('ShaderNodeNewGeometry'); s.map = k.add('ShaderNodeMapping'); k.l.new(geo.outputs['Position'], s.map.inputs[0]); n1 = k.add('ShaderNodeTexNoise', noise_dimensions='4D'); n1.inputs['Scale'].default_value = 1.1; n1.inputs['Detail'].default_value = 5; k.l.new(s.map.outputs[0], n1.inputs['Vector']); n2 = k.add('ShaderNodeTexNoise', noise_dimensions='4D'); n2.inputs['Scale'].default_value = .16; n2.inputs['Detail'].default_value = 5; k.l.new(s.map.outputs[0], n2.inputs['Vector']); s.ns = (n1, n2)
        c = k.ramp(q.outputs[0], [(0, deep), (.45, mid), (.82, crest), (1, '#c8fff0')]); fo = k.m('MULTIPLY', k.m('SUBTRACT', k.m('ADD', q.outputs[1], k.m('MULTIPLY', n1.outputs['Fac'], .9)), .95, clamp=True), 4, clamp=True); c = k.mix(fo, c, hexc('#fffaf0')); k.l.new(c, b.inputs['Base Color']); k.l.new(k.m('ADD', .07, k.m('MULTIPLY', fo, .6)), b.inputs['Roughness']); b.inputs['IOR'].default_value = 1.33; k.l.new(c, b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = .16
        bp = k.add('ShaderNodeBump'); bp.inputs['Distance'].default_value = .35; bp.inputs['Strength'].default_value = .55; k.l.new(k.m('ADD', n1.outputs['Fac'], k.m('MULTIPLY', n2.outputs['Fac'], 3)), bp.inputs['Height']); k.l.new(bp.outputs[0], b.inputs['Normal'])
        s.o = mesh('sea', np.zeros((len(s.x), 3)), f, m); s.at = s.o.data.attributes.new('wave', 'FLOAT_VECTOR', 'POINT'); rng = np.random.default_rng(seed); s.w = []
        for i in range(15): L = 95 * .74 ** i; th = rng.normal() * .7 + .5; s.w.append((L, th, amp * .0145 * L * (1.15 if i < 5 else .9), rng.random() * TAU))
        s.dents = []
    def height(s, x, y, t, r=None):
        z = np.zeros_like(x, float); dx = np.zeros_like(z); dy = np.zeros_like(z); J = np.zeros_like(z)
        for L, th, A, ph in s.w:
            k = TAU / L; w = math.sqrt(9.8 * k); c, si = math.cos(th), math.sin(th); fd = 1 if r is None else np.clip(1.6 - r * .012 * 14 / L * .5, 0, 1); p = k * (x * c + y * si) - w * t + ph; q = A * fd; z += q * np.sin(p); g = q * np.cos(p); dx += g * c; dy += g * si; J += q * k * np.sin(p)
        return z, dx, dy, J
    def update(s, t, center=(0, 0), wake=None):
        x, y = s.x + center[0], s.y + center[1]; z, dx, dy, J = s.height(x, y, t, s.r); f = np.clip((J - .32) * 1.7, 0, 1)
        if wake: dz, df = wake(x, y, t); z = z + dz; f = np.clip(f + df, 0, 1.5)
        v = np.stack([x + dx, y + dy, z - s.r ** 2 / 9.0e6 * .3], 1); s.o.data.vertices.foreach_set('co', v.ravel()); h = np.clip(.42 + z / 4.6 + J * .22, 0, 1); s.at.data.foreach_set('vector', np.stack([h, f, h * 0], 1).ravel().astype(np.float32)); s.o.data.update(); [q.inputs['W'].__setattr__('default_value', t * v_) for q, v_ in zip(s.ns, (.55, .2))]

def cloud_mat(kind):
    k = SKIES[kind]; nm = 'cloud' + kind
    if nm in W._m: return W._m[nm]
    m = W._m[nm] = bpy.data.materials.new(nm); m.use_nodes = True; n = N(m.node_tree); b = m.node_tree.nodes['Principled BSDF']; g = n.add('ShaderNodeNewGeometry'); z = n.add('ShaderNodeSeparateXYZ'); n.l.new(g.outputs['Normal'], z.inputs[0]); c = n.mix(n.m('ADD', n.m('MULTIPLY', z.outputs[2], .5), .5, clamp=True), hexc(k['cloud2']), hexc(k['cloud'])); n.l.new(c, b.inputs['Base Color']); b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0; n.l.new(c, b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = .38
    lw = n.add('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = .5; al = n.m('SUBTRACT', 1, n.m('POWER', lw.outputs['Facing'], 3.2)); n.l.new(al, b.inputs['Alpha']); return m
_cl = {}
def cloud(kind, loc, size, seed=0, flat=.55):
    """A soft heaped cloud."""
    key = seed % 5
    if key not in _cl:
        rng = np.random.default_rng(key + 11); mb = bpy.data.metaballs.new('c'); mb.resolution = .045; mb.render_resolution = .045; mb.threshold = .12; o = bpy.data.objects.new('c', mb); bpy.context.scene.collection.objects.link(o)
        for i in range(34): u = rng.normal(0, .55); e = mb.elements.new(); r = (.62 * math.exp(-u * u * .8) + .18) * (.6 + .6 * rng.random()); e.co = (u * 1.25, rng.normal(0, .3), max(0, rng.random() * .7 * math.exp(-u * u * 1.4))); e.radius = r
        dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o); co = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); no = np.zeros(len(co) * 3); me.vertices.foreach_get('normal', no); no = no.reshape(-1, 3)
        d = np.array([noise.fractal(Vector(p) * 2.6, .9, 2.1, 4) for p in co]); co += no * (d * .13)[:, None]; co[:, 2] = np.where(co[:, 2] < -.12, -.12 + (co[:, 2] + .12) * .3, co[:, 2]); me.vertices.foreach_set('co', co.ravel()); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); _cl[key] = me
    me = _cl[key]; me.materials.clear(); me.materials.append(cloud_mat(kind)); o = bpy.data.objects.new('cloud', me); bpy.context.scene.collection.objects.link(o); o.location = loc; o.scale = (size, size * .8, size * flat); o.rotation_euler = (0, 0, seed * 1.7); return o

def rock_mat(top='#5fa02c', side='#a8623a', side2='#6d3a34'):
    m = bpy.data.materials.new('rock'); m.use_nodes = True; n = N(m.node_tree); b = m.node_tree.nodes['Principled BSDF']; g = n.add('ShaderNodeNewGeometry'); z = n.add('ShaderNodeSeparateXYZ'); n.l.new(g.outputs['Normal'], z.inputs[0]); no = n.add('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = .5; no.inputs['Detail'].default_value = 8; n.l.new(g.outputs['Position'], no.inputs['Vector']); st = n.add('ShaderNodeMapping'); st.inputs['Scale'].default_value = (.12, .12, 1.7); n.l.new(g.outputs['Position'], st.inputs[0]); n2 = n.add('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 1.2; n2.inputs['Detail'].default_value = 6; n.l.new(st.outputs[0], n2.inputs['Vector'])
    s = n.ramp(n2.outputs['Fac'], [(.3, side2), (.5, side), (.66, '#d99a5c')]); t = n.ramp(no.outputs['Fac'], [(.35, '#3b7a22'), (.52, top), (.68, '#b8c23a')]); k = n.m('MULTIPLY', n.m('SUBTRACT', n.m('ADD', z.outputs[2], n.m('MULTIPLY', no.outputs['Fac'], .35)), .93, clamp=True), 9, clamp=True); n.l.new(n.mix(k, s, t), b.inputs['Base Color']); b.inputs['Roughness'].default_value = .85; bp = n.add('ShaderNodeBump'); bp.inputs['Strength'].default_value = .7; bp.inputs['Distance'].default_value = .25; n.l.new(n.m('ADD', no.outputs['Fac'], n2.outputs['Fac']), bp.inputs['Height']); n.l.new(bp.outputs[0], b.inputs['Normal']); return m

def cliff(prof, size=60, res=220, m=None, name='cliff', seed=0.):
    """Ground from a height function prof(x, y) (arrays), roughened."""
    a = np.linspace(-size, size, res); X, Y = np.meshgrid(a, a, indexing='ij'); Z = prof(X, Y); P = np.stack([X, Y, Z], -1).reshape(-1, 3); f = [(i * res + j, (i + 1) * res + j, (i + 1) * res + j + 1, i * res + j + 1) for i in range(res - 1) for j in range(res - 1)]; return mesh(name, P, f, m or rock_mat())

def tree(loc, h=3., seed=0, leaf='#3f9a34', leaf2='#a8d040'):
    rng = np.random.default_rng(seed); lm = mat('leaf' + leaf, leaf, .7, mottled=.8, color2=leaf2, scale=2.5, sheen=.3); tr = mat('trunk', '#6b3d22', .9, mottled=.6, color2='#3e2214', scale=9); b = rng.normal(0, .25, 2); obs = [tube('tr', [(0, 0, -.3), (b[0] * .3, b[1] * .3, h * .35), (b[0], b[1], h * .7)], [h * .06, h * .045, h * .025], tr, 9)]
    for i in range(9): a = rng.random() * TAU; r = rng.random() * h * .27; bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=h * (.17 + .1 * rng.random()), location=(b[0] + r * math.cos(a), b[1] + r * math.sin(a), h * (.68 + .26 * rng.random()))); o = bpy.context.object; o.scale.z = .75; co = np.zeros(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3); co *= 1 + .28 * np.array([noise.noise(Vector(p) * 5 / h * 2 + Vector((i, 0, 0))) for p in co])[:, None]; o.data.vertices.foreach_set('co', co.ravel()); o.data.materials.append(lm); bpy.ops.object.shade_smooth(); obs.append(o)
    o = join(obs, 'tree'); o.location = loc; return o

def lanka(loc, scale=1., seed=4):
    """Lanka: a mountain island crowned with a city of gold."""
    rng = np.random.default_rng(seed); G = mat('citygold', '#f39a1d', .32, .85, mottled=.6, color2='#ff7e1f', scale=.05, emit=.38); R = mat('cityroof', '#d8362a', .5, emit=.25); obs = []
    def hill(X, Y): r = np.hypot(X, Y * 1.1); a = np.arctan2(Y, X); z = 62 * np.exp(-(r / 112) ** 7) + 46 * np.exp(-(r / 62) ** 6) + 44 * np.exp(-(r / 185) ** 5) - 26 + 9 * np.sin(a * 7 + 1) * np.exp(-(r / 160) ** 2); return z + np.array([noise.fractal(Vector((x * .02, y * .02, 3.)), 1, 2, 4) * 14 for x, y in zip(X.ravel(), Y.ravel())]).reshape(X.shape) * (r < 230)
    g = cliff(hill, 250, 120, name='lanka'); T = Vector(loc)
    def tower(x, y, z, h, w):
        t = lathe('t', [(1.1, -.16), (1.1, .04), (.95, .06), (.9, .3), (1.02, .33), (.8, .36), (.74, .56), (.88, .59), (.62, .62), (.55, .76), (.7, .79), (.6, .84), (.3, .93), (.07, 1.0), (.09, 1.03), (0, 1.16)], G, 14, .1, 8); t.scale = (w, w, h); t.location = (x, y, z); return t
    for i in range(170):
        a = rng.random() * TAU; r = 96 * rng.random() ** .6; x, y = r * math.cos(a), r * math.sin(a); z = float(hill(np.array([[x]]), np.array([[y]]))[0, 0]); k = math.exp(-(r / 46) ** 2); obs.append(tower(x, y, z - 2, (22 + 66 * k) * (.7 + .6 * rng.random()), 4.4 + 6.4 * k))
    obs.append(tower(0, 0, 124, 125, 17)); [(obs.append(lathe('wall', [(rr * .99, zz - 26), (rr, zz + 7), (rr * .97, zz + 7), (rr * .97, zz - 5)], G, 60)), obs.extend([tower(rr * math.cos(q), rr * math.sin(q), zz - 8, 30, 5) for q in np.linspace(0, TAU, 17)[:-1]])) for rr, zz in ((104, 78), (57, 124))]; c = join(obs, 'city'); 
    for o in (g, c): o.scale = (scale,) * 3; o.location = T
    return g, c
