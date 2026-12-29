"""
People for Ithihasa: a public-domain human body (MakeHuman, CC0) shaped into any character, with a full skeleton,
face expressions and clothes that follow the body. Everything is built in code, so any story can have any cast.
"""
import bpy, gzip, json, math, os, sys
import numpy as np
from mathutils import Matrix, Vector, Quaternion

DATA = os.environ.get('EPIC_HUMAN', os.path.expanduser('~/epic-data/mpfb2/src/mpfb/data'))
S = 0.1  # decimetres -> metres
_cache = {}

def _toB(a):  # y up, facing +z  ->  z up, facing -y
    a = np.asarray(a, float); return np.stack([a[..., 0], -a[..., 2], a[..., 1]], -1) * S

def base():
    if 'base' in _cache: return _cache['base']
    vs, fs, grp, g = [], [], [], ''
    for l in open(f'{DATA}/3dobjs/base.obj'):
        if l.startswith('v '): vs.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('g '): g = l.split()[1]
        elif l.startswith('f '): fs.append([int(p.split('/')[0]) - 1 for p in l.split()[1:]]); grp.append(g)
    vg = json.load(open(f'{DATA}/mesh_metadata/basemesh_vertex_groups.json'))
    cube = {k: np.concatenate([np.arange(a, b + 1) for a, b in v]) for k, v in vg.items()}
    _cache['base'] = (np.array(vs), fs, np.array(grp), cube); return _cache['base']

def target(name):
    """One shape change as a full (n,3) offset array."""
    if name in _cache: return _cache[name]
    d = np.zeros_like(base()[0])
    with gzip.open(f'{DATA}/targets/{name}.target.gz', 'rt') as f:
        for l in f:
            p = l.split()
            if len(p) == 4 and p[0][0] != '#': d[int(p[0])] = [float(x) for x in p[1:]]
    _cache[name] = d; return d

def both(name, k): return {f'{name.replace("*", s)}': k for s in 'lr'}

EXPR = ['eye-left-closure', 'eye-right-closure', 'eye-left-opened-up', 'eye-right-opened-up', 'eye-left-slit', 'eye-right-slit', 'eyebrows-left-down', 'eyebrows-right-down', 'eyebrows-left-up', 'eyebrows-right-up',
        'eyebrows-left-inner-up', 'eyebrows-right-inner-up', 'mouth-open', 'mouth-corner-puller', 'mouth-compression', 'mouth-part-later', 'mouth-depression', 'mouth-parling', 'nose-left-dilatation', 'nose-right-dilatation']

def rig_def():
    if 'rig' not in _cache:
        d = json.load(open(f'{DATA}/rigs/standard/rig.default.json')); w = json.load(open(f'{DATA}/rigs/standard/weights.default.json'))['weights']
        _cache['rig'] = (d.get('bones', d), w)
    return _cache['rig']

class Human:
    def __init__(self, name, sex='male', muscle=1.0, weight=0.0, race=(0.34, 0.33, 0.33), age='young', shape=None, sculpt=None, height=1.8, head=1.1):
        V, F, G, cube = base(); v = V.copy(); self.name = name; self.cube = cube
        for r, k in zip(('caucasian', 'asian', 'african'), race): v += k * target(f'macrodetails/{r}-{sex}-{age}')
        mus = 'maxmuscle' if muscle >= 0 else 'minmuscle'; wei = 'maxweight' if weight >= 0 else 'minweight'; am, aw = abs(muscle), abs(weight)
        for m, km in ((mus, am), ('averagemuscle', 1 - am)):
            for w, kw in ((wei, aw), ('averageweight', 1 - aw)):
                if km * kw > 0:
                    v += km * kw * target(f'macrodetails/universal-{sex}-{age}-{m}-{w}'); v += km * kw * target(f'macrodetails/proportions/{sex}-{age}-{m}-{w}-idealproportions')
        for n, k in (shape or {}).items(): v += k * target(n)
        self.unit = {}
        race0 = ('caucasian', 'asian', 'african')
        for e in EXPR: self.unit[e] = sum(k * target(f'expression/units/{r}/{e}') for r, k in zip(race0, race))
        v = _toB(v); self.unit = {k: _toB(d) for k, d in self.unit.items()}
        if sculpt: v = sculpt(self, v)
        # a slightly bigger head reads better on a phone; grown about the neck, blended so there is no seam
        c = v[cube['joint-head']].mean(0); z0 = c[2]; hk = np.clip((v[:, 2] - (z0 - 0.02)) / 0.06, 0, 1); hk = hk * hk * (3 - 2 * hk); near = np.linalg.norm(v[:, :2] - c[:2], axis=1) < 0.22; hk = hk * near
        v = v + (v - c) * ((head - 1) * hk)[:, None]; self.unit = {k: d * (1 + (head - 1) * hk)[:, None] for k, d in self.unit.items()}
        body = cube['body']; lo, hi = v[body, 2].min(), v[body, 2].max(); k = height / (hi - lo); v = (v - [0, 0, lo]) * k; self.unit = {n: d * k for n, d in self.unit.items()}
        self.v, self.k = v, k; self.wide = 0.; self._rig()

    def lips(self, v=None):
        """Where the lips meet at the front, found from the vertices that move when the lips change shape."""
        d = np.linalg.norm(target('mouth/mouth-lowerlip-height-incr'), axis=1); e = np.linalg.norm(target('mouth/mouth-upperlip-height-incr'), axis=1); v = self.v if v is None else v; b = self.cube['body']; m = np.zeros(len(d), bool); m[b] = True
        lo = v[m & (d > d.max() * .6)].mean(0); up = v[m & (e > e.max() * .6)].mean(0); c = (lo + up) / 2; q = v[b]; q = q[(np.abs(q[:, 0]) < .006) & (np.abs(q[:, 2] - c[2]) < .01)]; return np.array([0, q[:, 1].min(), c[2]])

    def joint(self, n): return self.v[self.cube[n]].mean(0)

    def _rig(self):
        B, W = rig_def(); arm = bpy.data.armatures.new(self.name); ob = self.arm = bpy.data.objects.new(self.name, arm); bpy.context.scene.collection.objects.link(ob)
        bpy.context.view_layer.objects.active = ob; bpy.ops.object.mode_set(mode='EDIT')
        def pt(e):
            if e['strategy'] == 'CUBE': return self.joint(e['cube_name'])
            if e['strategy'] == 'VERTEX': return self.v[e['vertex_index']]
            return self.v[e['vertex_indices']].mean(0)
        for n, b in B.items():
            e = arm.edit_bones.new(n); e.head, e.tail = Vector(pt(b['head'])), Vector(pt(b['tail'])); e.roll = b['roll']
            if (e.tail - e.head).length < 1e-4: e.tail = e.head + Vector((0, 0, 0.01))
        for n, b in B.items():
            if b['parent']: arm.edit_bones[n].parent = arm.edit_bones[b['parent']]
        bpy.ops.object.mode_set(mode='OBJECT')
        self.rest = {b.name: b.matrix_local.copy() for b in arm.bones}; self.parent = {b.name: b.parent.name if b.parent else None for b in arm.bones}
        order = []; [order.append(n) or None for n in self._walk()]; self.order = order
        self.W = {n: np.array(w, float) for n, w in W.items() if len(w)}
        # one dense weight table: skinning by hand for anything that isn't an armature mesh (cloth, jewellery)
        for p in ob.pose.bones: p.rotation_mode = 'QUATERNION'

    def _walk(self):
        kids = {}
        for n, p in self.parent.items(): kids.setdefault(p, []).append(n)
        st = list(kids[None])
        while st:
            n = st.pop(0); yield n; st = kids.get(n, []) + st

    def part(self, name, groups, mat, grow=0.0, keep=None, smooth=2, shapes=False, edit=None, solid=0.0):
        """A mesh made of some of the body's own faces (skin, eyes, or a garment grown off the body); it bends with the skeleton."""
        V, F, G, cube = base(); sel = [i for i, g in enumerate(G) if any(g == x or (x.endswith('*') and g.startswith(x[:-1])) for x in groups)]
        faces = [F[i] for i in sel]
        if keep is not None: ok = keep(self.v); faces = [f for f in faces if all(ok[i] for i in f)]
        used = sorted({i for f in faces for i in f}); idx = {a: b for b, a in enumerate(used)}; co = self.v[used].copy()
        me = bpy.data.meshes.new(f'{self.name}-{name}'); me.from_pydata(co.tolist(), [], [[idx[i] for i in f] for f in faces]); me.update()
        if grow or edit:
            no = np.zeros(len(co) * 3); me.vertices.foreach_get('normal', no); no = no.reshape(-1, 3); co = co + no * grow
            if edit: co = edit(co, no, np.array(used))
            me.vertices.foreach_set('co', co.ravel()); me.update()
        ob = bpy.data.objects.new(me.name, me); bpy.context.scene.collection.objects.link(ob); me.materials.append(mat); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        inv = np.full(len(self.v), -1); inv[used] = np.arange(len(used))
        for n, w in self.W.items():
            i = inv[w[:, 0].astype(int)]; m = i >= 0
            if m.any():
                vg = ob.vertex_groups.new(name=n)
                for a, b in zip(i[m], w[m, 1]): vg.add([int(a)], float(b), 'REPLACE')
        if shapes:
            ob.shape_key_add(name='Basis')
            for e, d in self.unit.items():
                dd = d[used]
                if np.abs(dd).max() < 1e-6: continue
                sk = ob.shape_key_add(name=e); sk.data.foreach_set('co', (co + dd).ravel())
        ob.parent = self.arm; m = ob.modifiers.new('arm', 'ARMATURE'); m.object = self.arm; m.use_deform_preserve_volume = True
        if solid: s = ob.modifiers.new('solid', 'SOLIDIFY'); s.thickness = solid; s.offset = 1
        if smooth: s = ob.modifiers.new('sub', 'SUBSURF'); s.levels = s.render_levels = smooth
        setattr(self, 'ob_' + name, ob); ob['src'] = used; return ob

    # ---- posing: every bone is given a direction in the world; what isn't named follows its parent
    def pose(self, rots, root=(0, 0, 0), heading=None, only=None):
        """rots: {bone: 3x3 world rotation applied on top of the bone's rest orientation}. root: where the hips joint goes (world)."""
        world = {}; P = self.arm.pose.bones; self.world = world
        for n in self.order:
            p = self.parent[n]; R0 = self.rest[n].to_3x3()
            if n in rots: w = rots[n] @ R0
            elif p: w = world[p] @ (self.rest[p].to_3x3().inverted() @ R0)
            else: w = (heading or Matrix.Identity(3)) @ R0
            world[n] = w
            loc = (world[p] @ (self.rest[p].to_3x3().inverted() @ R0)).inverted() @ w if p else R0.inverted() @ w
            P[n].rotation_quaternion = loc.to_quaternion(); P[n].location = (0, 0, 0)
        # root bone placed so that the hips land where asked
        r = self.order[0]; h = self.rest[r].translation; self.arm.location = Vector(root) - h

    def head_of(self, bone):  # world position of a joint for the pose just set
        chain = []; n = bone
        while n: chain.append(n); n = self.parent[n]
        chain.reverse(); r = chain[0]; pos = self.arm.location + self.rest[r].translation
        for a, b in zip(chain, chain[1:]): pos = pos + self.world[a] @ (self.rest[a].to_3x3().inverted() @ (self.rest[b].translation - self.rest[a].translation))
        return pos

    def mat_of(self, bone): return Matrix.Translation(self.head_of(bone)) @ (self.world[bone] @ self.rest[bone].to_3x3().inverted()).to_4x4() @ Matrix.Translation(-self.rest[bone].translation)

    def face(self, **k):
        for o in self.arm.children:
            if o.data and getattr(o.data, 'shape_keys', None):
                for kb in o.data.shape_keys.key_blocks:
                    if kb.name != 'Basis': kb.slider_max = 2; kb.value = max(0, k.get(kb.name, 0.0) + (self.wide if 'opened' in kb.name else 0) * (1 - min(1, k.get('eye-left-closure', 0))))

FACES = {
    'calm': {}, 'resolve': {'eyebrows-left-down': .8, 'eyebrows-right-down': .8, 'eye-left-slit': .15, 'eye-right-slit': .15, 'mouth-compression': .4},
    'smile': {'mouth-corner-puller': .9, 'eye-left-slit': .2, 'eye-right-slit': .2, 'eyebrows-left-up': .2, 'eyebrows-right-up': .2},
    'roar': {'mouth-open': 1.0, 'eyebrows-left-down': 1, 'eyebrows-right-down': 1, 'nose-left-dilatation': 1, 'nose-right-dilatation': 1, 'eye-left-opened-up': .3, 'eye-right-opened-up': .3},
    'awe': {'eyebrows-left-up': .8, 'eyebrows-right-up': .8, 'eye-left-opened-up': .6, 'eye-right-opened-up': .6, 'mouth-part-later': .5, 'mouth-open': .15},
    'sorrow': {'eyebrows-left-inner-up': 1, 'eyebrows-right-inner-up': 1, 'mouth-depression': .7, 'eye-left-slit': .3, 'eye-right-slit': .3},
}
def blink(f, k): return {**f, 'eye-left-closure': max(f.get('eye-left-closure', 0), k), 'eye-right-closure': max(f.get('eye-right-closure', 0), k)}
