"""Pictures of a skit without Studio, and what can be measured in them. The look is close to the real one (same parts, camera and colours), not the same."""
import ctypes, hashlib, json, math, os, re, subprocess, tempfile
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import skit

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = f'{HERE}/montserrat.ttf'
W, H = 520, 400


class Tex(ctypes.Structure):
    _fields_ = [('w', ctypes.c_int), ('h', ctypes.c_int), ('p', ctypes.c_void_p)]


def lib():
    src = f'{HERE}/look.c'
    so = os.path.join(tempfile.gettempdir(), 'skit-look-' + hashlib.sha1(open(src, 'rb').read()).hexdigest()[:12] + '.so')
    if not os.path.exists(so):
        subprocess.run(['gcc', '-O3', '-ffast-math', '-shared', '-fPIC', '-o', so + '.tmp', src, '-lm'], check=True); os.replace(so + '.tmp', so)
    return ctypes.CDLL(so)


# ---- shapes: triangles (k, 3, 3), normals (k, 3), uv (k, 3, 2), all in a box of size 1
def block():
    v, n, uv = [], [], []
    for ax, s in ((2, -1), (2, 1), (0, 1), (0, -1), (1, 1), (1, -1)):
        q = []
        for a, b in ((-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5)):
            p = [0, 0, 0]; o = [i for i in range(3) if i != ax]; p[ax] = s * .5; p[o[0]] = a; p[o[1]] = b; q.append(p)
        N = [0, 0, 0]; N[ax] = s; t = [(.5 - p[0], .5 - p[1]) for p in q]  # the front (-z) is read with +x on its left
        for i in ((0, 1, 2), (0, 2, 3)):
            v.append([q[k] for k in i]); n.append(N); uv.append([t[k] for k in i])
    return np.array(v, 'f4'), np.array(n, 'f4'), np.array(uv, 'f4')


def turned(prof, seg=18, axis=0):
    """A turned shape: prof = [(along, radius)], along the axis."""
    v = []
    for (a, r0), (b, r1) in zip(prof, prof[1:]):
        for i in range(seg):
            t, u = 2 * math.pi * i / seg, 2 * math.pi * (i + 1) / seg
            p = [(a, r0 * math.cos(t), r0 * math.sin(t)), (a, r0 * math.cos(u), r0 * math.sin(u)), (b, r1 * math.cos(u), r1 * math.sin(u)), (b, r1 * math.cos(t), r1 * math.sin(t))]
            for k in ((0, 1, 2), (0, 2, 3)):
                v.append([p[j] for j in k])
    v = np.array(v, 'f4')
    if axis == 1:
        v = v[:, :, [1, 0, 2]]
    n = np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0]); L = np.linalg.norm(n, axis=1); v, n = v[L > 1e-7], (n / np.maximum(L, 1e-9)[:, None])[L > 1e-7]
    c = v.mean(1); mid = c.copy(); flip = (n * mid).sum(1) < 0; n[flip] *= -1
    return v, n, np.zeros((len(v), 3, 2), 'f4')


BALL = turned([(-.5 * math.cos(a), .5 * math.sin(a)) for a in np.linspace(0, math.pi, 10)])
SHAPES = {'Block': block(), 'Sphere': BALL, 'Cylinder': turned([(-.5, 0), (-.5, .5), (.5, .5), (.5, 0)]),
          'HeadN': turned([(-.5, 0), (-.5, .5), (-.35, .6), (.35, .6), (.5, .5), (.5, 0)], axis=1), 'HeadD': block(),
          'Bucket': turned([(-.42, .34), (.48, .26), (.5, 0)], axis=1), 'Cap': turned([(-.12, .56), (.12, .54), (.3, .4), (.36, 0)], axis=1)}


def fit(sh, s, c):  # a copy scaled and moved inside its box
    v, n, uv = SHAPES[sh]
    return v * np.array(s, 'f4') + np.array(c, 'f4'), n, uv


HORN = [((.62, .12, 0), (.34, .2, .2)), ((.78, .3, 0), (.2, .34, .16))]


def label(text):
    """The TextLabel of a board, drawn the way Roblox does (size and colour tags)."""
    w, h, size, col, s = text.split(' ', 4)
    w, h, size = int(w), int(h), int(size)
    k = min(1, 512 / max(w, h)); im = Image.new('RGBA', (max(4, int(w * k)), max(4, int(h * k))), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    rows, wide = [], False
    for row in s.replace('\\n', '\n').replace('<br/>', '\n').split('\n'):
        run, st = [], [(size, '#' + col)]
        for tok in re.split(r'(<[^>]+>)', row):
            if tok.startswith('<font'):
                a = re.search(r'size=["\'](\d+)', tok); b = re.search(r'color=["\'](#[0-9a-fA-F]{6})', tok); c = re.search(r'rgb\((\d+),\s*(\d+),\s*(\d+)', tok)
                st.append((min(100, int(a.group(1))) if a else st[-1][0], b.group(1) if b else '#%02x%02x%02x' % tuple(map(int, c.groups())) if c else st[-1][1]))
            elif tok == '</font>':
                st = st[:-1] or st
            elif tok and not tok.startswith('<'):
                run.append((tok, *st[-1]))
        rows.append(run)
    f = lambda z: ImageFont.truetype(FONT, max(3, int(z * k * .92)))
    hs = [max([z for _, z, _ in q] or [size]) * k * 1.15 for q in rows]; y = (im.height - sum(hs)) / 2
    for q, hh in zip(rows, hs):
        L = sum(d.textlength(t, font=f(z)) for t, z, _ in q); x = (im.width - L) / 2; wide |= L > im.width * 1.01
        for t, z, c in q:
            d.text((x, y + hh / 2), t, font=f(z), fill=c, anchor='lm'); x += d.textlength(t, font=f(z))
        y += hh
    return np.array(im), wide or sum(hs) > im.height * 1.1


def faces():
    n = Image.new('RGBA', (256, 256), (0, 0, 0, 0)); d = ImageDraw.Draw(n)
    for x in (92, 164): d.ellipse((x - 11, 70, x + 11, 118), fill='black')
    d.arc((64, 90, 192, 200), 25, 155, fill='black', width=11)
    k = Image.new('RGBA', (256, 256), (0, 0, 0, 0)); d = ImageDraw.Draw(k); d.pieslice((78, 120, 178, 205), 15, 165, fill='white')
    b = Image.new('RGBA', (256, 128), (0, 0, 0, 0))
    return np.array(n), np.array(k)


class Painter:
    def __init__(self):
        self.lib = lib(); self.tex, self.keys, self.wide = [], {}, {}
        for name, a in zip(('faceN', 'faceD'), faces()): self.add(name, a)

    def add(self, key, a):
        self.keys[key] = len(self.tex); self.tex.append(np.ascontiguousarray(a)); return self.keys[key]

    def draw(self, fr, w=W, h=H, ss=2):
        P, N, U, T, C, I = [], [], [], [], [], []; names = ['', 'ground']
        def put(sh, m, col, al, em, i, tex=-1, only=None):
            v, n, uv = sh; k = len(v); R, p = m; P.append(v @ R.T + p); N.append(n @ R.T); U.append(uv); t = np.full(k, -1, 'i4')
            if only is not None: t[only] = tex
            elif tex != -1: t[:] = tex
            T.append(t); C.append(np.tile(np.array([*col, al, em], 'f4'), (k, 1))); I.append(np.full(k, i, 'i4'))
        put((SHAPES['Block'][0] * np.array([900, .1, 900], 'f4'), *SHAPES['Block'][1:]), (np.eye(3, dtype='f4'), np.array([0, -.05, 0], 'f4')), (.29, .59, .29), 1, 0, 1)
        for name, sh, size, col, tr, neon, face, m, text in fr['parts']:
            names.append(name); i = len(names) - 1; c = [int(col[k:k + 2], 16) / 255 for k in (0, 2, 4)]; R = np.array(m[3:], 'f4').reshape(3, 3); p = np.array(m[:3], 'f4'); s = np.array(size, 'f4')
            mt = (R, p); sc = lambda q, k=s: (q[0] * k, (q[1] / k) / np.maximum(np.linalg.norm(q[1] / k, axis=1, keepdims=True), 1e-9), q[2])
            al, em = 1 - tr, 1.0 if neon else 0
            if sh in ('Bucket', 'Cap'):
                if sh == 'Bucket':
                    put(sc(SHAPES['Bucket'], s * np.array([.8, 1, 1.15], 'f4')), mt, (.42, .46, .52), 1, 0, i)
                    for y, r0 in ((-.34, .335), (.02, .305), (.4, .275)): put(sc(turned([(y - .035, r0 + .02), (y + .035, r0 + .015)], axis=1), s * np.array([.8, 1, 1.15], 'f4')), mt, (.25, .62, .9), 1, 0, i)
                    for sx in (-1, 1):
                        for (a, b, z), q in HORN: put(sc(fit('Sphere', q, (sx * a * .72, b, z)), s), mt, (.25, .62, .9), 1, 0, i)
                    for sx in (-1, 1):
                        for d in (-1, 1): put(sc(fit('Block', (.07, .03, .02), (sx * .13 + d * .028, -.2, -.36 - .0)), s * np.array([1, 1.3, 1.15], 'f4')), mt, (.05, .05, .06), 1, 0, i)
                else:
                    put(sc(SHAPES['Cap'], np.array([1.24 * s[0], 1.6, 1.24 * s[0]], 'f4')), mt, (.24, .16, .14), 1, 0, i); put(sc(turned([(-.2, .57), (-.1, .57)], axis=1), np.array([1.25 * s[0], 1.6, 1.25 * s[0]], 'f4')), mt, (.85, .15, .16), 1, 0, i); put(sc(fit('Sphere', (1, .1, .8), (0, -.06, -.62)), np.array([1.05 * s[0], 1.6, 1.0 * s[0]], 'f4')), mt, (.24, .16, .14), 1, 0, i)
                continue
            if sh in ('HeadN', 'HeadD'):
                q = np.array([s[0] * .52, s[1], s[2] * 1.04], 'f4') * (np.array([1, 1.18, 1], 'f4') if sh == 'HeadN' else np.array([1.08, 1.1, 1.05], 'f4'))
                put(sc(SHAPES[sh], q), mt, c, 1, 0, i)
                if face != '-' and float(face) < .5 or sh == 'HeadD':
                    v, n, uv = SHAPES['Block']; put((v[:2] * np.array([s[0] * .52, s[1] * 1.1, 0], 'f4') + np.array([0, 0, -(s[2] * (.632 if sh == 'HeadN' else .56))], 'f4'), n[:2], uv[:2]), mt, c, 1, 0, i, self.keys['faceN' if sh == 'HeadN' else 'faceD'])
                continue
            if text:
                key = text
                if key not in self.keys:
                    a, wide = label(text); self.add(key, a); self.wide[key] = wide
                put(sc(SHAPES['Block']), mt, c, al, em, i, self.keys[key], slice(0, 2))
            else:
                put(sc(SHAPES.get(sh, SHAPES['Block'])), mt, c, al, em, i, -2 if name == 'Platform' else -1)
        Wd, Hd = w * ss, h * ss; out = np.zeros((Hd, Wd, 3), 'f4'); ids = np.zeros((Hd, Wd), 'i4'); cam = np.array(fr['cam'][:3], 'f4'); R = np.array(fr['cam'][3:], 'f4')
        A = [np.ascontiguousarray(np.concatenate(x)) for x in (P, N, U, T, C, I)]; A[0], A[1], A[2], A[4] = (x.astype('f4') for x in (A[0], A[1], A[2], A[4]))
        tx = (Tex * len(self.tex))(*[Tex(t.shape[1], t.shape[0], t.ctypes.data) for t in self.tex]); p = lambda a: a.ctypes.data_as(ctypes.c_void_p)
        self.lib.render(Wd, Hd, p(cam), p(R), ctypes.c_float(fr['fov']), len(A[0]), p(A[0]), p(A[1]), p(A[2]), p(A[3]), p(A[4]), p(A[5]), tx, p(out), p(ids))
        im = out.reshape(h, ss, w, ss, 3).mean((1, 3)); return Image.fromarray((np.clip(im, 0, 1) * 255).astype('u1')), ids[::ss, ::ss], names


def screen(fr, p, w=W, h=H):
    R = np.array(fr['cam'][3:]).reshape(3, 3); d = R.T @ (np.array(p) - np.array(fr['cam'][:3])); f = h / 2 / math.tan(math.radians(fr['fov'] / 2)); z = -d[2]
    return (w / 2 + d[0] / z * f, h / 2 - d[1] / z * f, z) if z > .1 else (-1e4, -1e4, z)


def measure(film, frames, data, paint):
    """What the eye would catch at once, measured on the whole skit."""
    notes = []; dur = film['dur']; at = lambda t: min(frames, key=lambda f: abs(f['t'] - t)); part = lambda f, n: next((p for p in f['parts'] if p[0] == n), None)
    beat = lambda t: next((b['id'] for b in film['beats'] if b['from'] <= t < b['to']), '?')
    # the camera never jumps: whips are fast, but they travel
    last = {}
    for a, b in zip(frames, frames[1:]):
        if b['t'] - a['t'] < .05:
            pa, pb = np.array(a['cam'][:3]), np.array(b['cam'][:3]); la, lb = -np.array(a['cam'][3:])[[2, 5, 8]], -np.array(b['cam'][3:])[[2, 5, 8]]
            if np.linalg.norm(pa - pb) > 9 or np.degrees(np.arccos(np.clip(la @ lb, -1, 1))) > 38: notes.append(f'at {b["t"]:.2f} s (beat {beat(b["t"])}) the picture jumps: the camera has to travel there, at least .3 s (a whip), unless this cut is meant')
            for who in ('Nooby', 'Diggy'):
                x, y = part(a, f'Torso.{who}'), part(b, f'Torso.{who}')
                v = np.array(y[7][:3]) - np.array(x[7][:3]) if x and y else np.zeros(3); fast, last[who] = np.linalg.norm(v - last.get(who, v * 0)), v  # a jump, not a fast flight
                if x and y and fast > 3.2: notes.append(f'at {b["t"]:.2f} s (beat {beat(b["t"])}) {who} jumps from one place to another')
    # whoever speaks is seen
    for l in film['lines']:
        who = 'Nooby' if l['who'] == 'n' else 'Diggy'; seen = []
        for q in (.25, .5, .75):
            f = at(l['from'] + (l['to'] - l['from']) * q); hd = part(f, f'Head.{who}')
            if not hd: seen.append(0); continue
            x, y, z = screen(f, hd[7][:3]); seen.append(1 if 15 < x < W - 15 and 10 < y < H - 5 and z < 34 else 0)
        if not any(seen) and not l.get('off'): notes.append(f'line {l["id"]} ("{l["text"][:40]}"): {who} is not in the picture while he says it (or far too small). Show him, or say "off": true for the line when that is the joke')
    # feet on the ground, text that fits
    for who in ('Nooby', 'Diggy'):
        low = [f['t'] for f in frames if (p := part(f, f'Left_Leg.{who}')) and -40 < p[7][1] - p[2][1] / 2 < .55 and p[7][4 + 3] > .9]
        if len(low) > 4: notes.append(f'{who} sinks into the ground at {low[0]:.2f} s (beat {beat(low[0])})')
    for k, bad in paint.wide.items():
        if bad: notes.append(f'the words "{re.sub("<[^>]+>", "", k.split(" ", 4)[4])[:50]}" don\'t fit their board: smaller letters or a bigger board')
    # nothing stands still for long
    prev, still = None, 0
    for f in frames[::3]:
        key = np.concatenate([np.array(p[7][:3]) for p in f['parts'] if p[0].split('.')[-1] in ('Nooby', 'Diggy')] + [np.array(f['cam'][:3])]); still = still + 1 if prev is not None and len(prev) == len(key) and np.abs(prev - key).max() < .02 else 0; prev = key
        if still == 12: notes.append(f'nothing moves around {f["t"]:.1f} s (beat {beat(f["t"])})')
    cards = sorted(data.get('cards', []))
    for a, b in zip(cards, cards[1:]):
        if b[0] < a[1] - .01: notes.append(f'two code cards at once at {b[0]:.2f} s')
    for c in cards:
        if len(c[2]) > 46: notes.append(f'the code card "{c[2]}" is too long to read (max 46 characters)')
        if c[1] - c[0] < 1.2: notes.append(f'the code card "{c[2]}" is gone before anybody can read it (at least 1.2 s)')
    known = json.load(open(f'{HERE}/sounds.json')) if os.path.exists(f'{HERE}/sounds.json') else None
    if known:
        for s in {s[1] for s in data.get('sfx', [])} - set(known): notes.append(f'there is no sound "{s}"')
    return notes


def look(film, out, at=None, beats=None, per=6):
    os.makedirs(out, exist_ok=True); rep = {'error': None, 'notes': [], 'sheets': [], 'data': {}}
    bad = skit.banned(film)
    if bad: rep['error'] = '; '.join(bad[:5])
    else:
        n = int(film['dur'] * 30); frames, data, err = skit.run(film, [i / 30 for i in range(n)]); rep['error'], rep['data'] = err, data
        if frames:
            p = Painter(); pick = []
            for b in film['beats']:
                if beats and b['id'] not in beats: continue
                a, z = b['from'], min(b['to'], film['dur']); marks = sorted({round(a + (z - a) * (i + .5) / per, 2) for i in range(per)}); pick += [(b['id'], t) for t in marks]
            if at: pick = [('', t) for t in at]
            cells = []; F = ImageFont.truetype(FONT, 17)
            for name, t in pick:
                f = min(frames, key=lambda x: abs(x['t'] - t)); im, ids, names = p.draw(f); d = ImageDraw.Draw(im); say = next((l for l in film['lines'] if l['from'] <= t < l['to']), None); cap = f'{name} {t:.2f}'
                d.rectangle((0, 0, 10 + d.textlength(cap, font=F), 24), fill='black'); d.text((5, 3), cap, font=F, fill='white')
                if say: d.rectangle((0, H - 25, W, H), fill='black'); d.text((W / 2, H - 13), say['text'][:62], font=F, fill='#ffe246' if say['who'] == 'n' else '#8ec1ff', anchor='mm')
                cells.append(im)
            for s in range(0, len(cells), 18):
                c = cells[s:s + 18]; cols = 3 if len(c) <= 6 else 6 if per == 6 or len(c) > 12 else 4; S = Image.new('RGB', (cols * W // 2 * 1 + 0, -(-len(c) // cols) * H // 2)) if cols == 6 else Image.new('RGB', (cols * W, -(-len(c) // cols) * H))
                for i, im in enumerate(c):
                    im2 = im.resize((W // 2, H // 2), Image.LANCZOS) if cols == 6 else im; S.paste(im2, (i % cols * im2.width, i // cols * im2.height))
                f = f'{out}/sheet-{len(rep["sheets"])}.jpg'; S.save(f, quality=88); rep['sheets'].append(f)
            rep['notes'] = measure(film, frames, data, p)
    json.dump(rep, open(f'{out}/report.json', 'w'))
    print(json.dumps({k: rep[k] for k in ('error', 'notes', 'sheets')}))
