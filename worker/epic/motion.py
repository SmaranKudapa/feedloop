"""Real human movement (CMU motion capture, free to use) put on our people, and hand-set poses to mix with it."""
import math, os
import numpy as np
import bpy
from mathutils import Matrix, Vector, Quaternion
MOCAP = os.environ.get('EPIC_MOCAP', os.path.expanduser('~/epic-data/mocap'))
C = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)  # their y-up to our z-up
MAP = {'Hips': 'root', 'LowerBack': 'spine05', 'Spine': 'spine03', 'Spine1': 'spine01', 'Neck': 'neck01', 'Neck1': 'neck03', 'Head': 'head', 'LeftShoulder': 'clavicle.L', 'LeftArm': 'upperarm01.L', 'LeftForeArm': 'lowerarm01.L', 'LeftHand': 'wrist.L', 'RightShoulder': 'clavicle.R', 'RightArm': 'upperarm01.R', 'RightForeArm': 'lowerarm01.R', 'RightHand': 'wrist.R', 'LeftUpLeg': 'upperleg01.L', 'LeftLeg': 'lowerleg01.L', 'LeftFoot': 'foot.L', 'RightUpLeg': 'upperleg01.R', 'RightLeg': 'lowerleg01.R', 'RightFoot': 'foot.R'}
LIMB = {'LeftArm': 'LeftForeArm', 'LeftForeArm': 'LeftHand', 'RightArm': 'RightForeArm', 'RightForeArm': 'RightHand', 'LeftUpLeg': 'LeftLeg', 'LeftLeg': 'LeftFoot', 'RightUpLeg': 'RightLeg', 'RightLeg': 'RightFoot'}
END = {'upperarm01': 'lowerarm01', 'lowerarm01': 'wrist', 'upperleg01': 'lowerleg01', 'lowerleg01': 'foot'}
def _axis(a, deg):
    r = np.radians(deg); c, s = np.cos(r), np.sin(r); o, z = np.ones_like(c), np.zeros_like(c)
    M = {'X': [[o, z, z], [z, c, -s], [z, s, c]], 'Y': [[c, z, s], [z, o, z], [-s, z, c]], 'Z': [[c, -s, z], [s, c, z], [z, z, o]]}[a]; return np.moveaxis(np.array(M), -1, 0)

class Clip:
    """One recording. at(human, time) gives the bone turns; travel is taken out so the scene decides where he goes."""
    def __init__(s, name, a=None, b=None):
        names, par, off, ch, st = [], [], [], [], []; L = open(f'{MOCAP}/{name}.bvh').read().split('\n'); i = 0
        while 'MOTION' not in L[i]:
            p = L[i].split(); i += 1
            if not p: continue
            if p[0] in ('ROOT', 'JOINT'): names.append(p[1]); par.append(st[-1] if st else -1); st.append(len(names) - 1); off.append(None); ch.append(None)
            elif p[0] == 'End': st.append(None)
            elif p[0] == 'OFFSET' and st[-1] is not None: off[st[-1]] = [float(x) for x in p[1:]]
            elif p[0] == 'CHANNELS': ch[st[-1]] = p[2:]
            elif p[0] == '}': st.pop()
        n = int(L[i + 1].split()[1]); s.dt = float(L[i + 2].split()[2]); D = np.array([[float(x) for x in l.split()] for l in L[i + 3:i + 3 + n]]); s.fps = 1 / s.dt; D = D[int((a or 0) * s.fps):int(b * s.fps) if b else None]; s.n = len(D); s.names = names
        k = 0; G = []; s.off = np.array(off)
        for j, c in enumerate(ch):
            if len(c) == 6: s.pos = D[:, k:k + 3] @ C.T; k += 3; c = c[3:]
            R = np.tile(np.eye(3), (s.n, 1, 1))
            for x in c: R = R @ _axis(x[0], D[:, k]); k += 1
            G.append(R if par[j] < 0 else G[par[j]] @ R)
        s.G = {nm: C @ g @ C.T for nm, g in zip(names, G)}; s.leg = np.linalg.norm(s.off[names.index('LeftLeg')]) + np.linalg.norm(s.off[names.index('LeftFoot')]); s.dur = s.n * s.dt
        f = s.G['Hips'][:, :, 1] * -1; s.head = np.arctan2(f[:, 0], -f[:, 1])
    def _fix(s, h):
        k = ('fix', h.name)
        if k in s.__dict__.setdefault('c', {}): return s.c[k]
        A = {}
        for a, b in LIMB.items():
            d = C @ s.off[s.names.index(b)]; m = MAP[a]; e = m.split('.'); t = h.rest[END[e[0]] + '.' + e[1]].translation - h.rest[m].translation; A[a] = t.rotation_difference(Vector(d)).to_matrix()
        s.c[k] = A; return A
    def at(s, h, t, loop=None):
        """t seconds; loop=(start,end) repeats a stretch. Returns ({bone: turn}, hips offset in metres from the clip's start, facing removed)."""
        if loop: a, b = loop; t = a + (t - a) % (b - a)
        x = min(max(t / s.dt, 0), s.n - 1.001); i = int(x); k = x - i; A = s._fix(h); out = {}; H = Matrix.Rotation(-s.h0(i), 3, 'Z')
        for a, b in MAP.items():
            q = Matrix(s.G[a][i]).to_quaternion().slerp(Matrix(s.G[a][i + 1]).to_quaternion(), k).to_matrix(); out[b] = H @ q @ (A[a] if a in A else Matrix.Identity(3))
        sc = s.scale(h); p = (s.pos[i] * (1 - k) + s.pos[i + 1] * k) * sc; return out, p
    def scale(s, h): return ((h.rest['foot.L'].translation - h.rest['lowerleg01.L'].translation).length + (h.rest['lowerleg01.L'].translation - h.rest['upperleg01.L'].translation).length) / s.leg
    def h0(s, i): return float(s.head[max(0, i - 30):i + 30].mean()) if False else float(np.unwrap(s.head)[0])

def aim(h, dirs, body=None):
    """A hand-set pose. body: turn of the whole torso. dirs: {bone: direction it should point, in the body's own frame (x = his left, y = back, z = up)}; bones not named stay as built."""
    body = body or Matrix.Identity(3); out = {'root': body}
    tip = {'upperarm01': 'lowerarm01', 'lowerarm01': 'wrist', 'upperleg01': 'lowerleg01', 'lowerleg01': 'foot', 'wrist': 'finger3-1', 'foot': 'toe2-1', 'neck01': 'head'}
    for n, d in dirs.items():
        if isinstance(d, Matrix): out[n] = body @ d; continue
        e = n.split('.'); b = tip.get(e[0]); b = b and (b + '.' + e[1] if len(e) > 1 else b); r = (h.rest[b].translation - h.rest[n].translation) if b in h.rest else h.arm.data.bones[n].vector; r = r.normalized(); out[n] = body @ r.rotation_difference(Vector(d).normalized()).to_matrix()
    return out
def sym(d):  # 'arm*' for both sides, mirrored
    o = {}
    for k, v in d.items():
        if k.endswith('*'): b = k[:-1]; o[b + '.L'] = v; o[b + '.R'] = (-v[0], v[1], v[2])
        else: o[k] = v
    return o
def full(h, r):
    """Fill in every bone, so two poses can be mixed even when they name different ones."""
    w = {}
    for n in h.order: p = h.parent[n]; w[n] = r[n] if n in r else w[p] if p else Matrix.Identity(3)
    return w
def blend(h, a, b, k):
    if k <= 0: return a
    if k >= 1: return b
    A, B = full(h, a), full(h, b); return {n: A[n].to_quaternion().slerp(B[n].to_quaternion(), k).to_matrix() for n in h.order}
def add(r, h, bone, rot):
    """An extra turn (world axes) of a bone and all that hangs from it."""
    w = full(h, r); kids = set([bone])
    for n in h.order:
        if h.parent[n] in kids: kids.add(n)
    return {n: (rot @ m if n in kids else m) for n, m in w.items()}
def ease(x, a=0., b=1.): x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x)
