"""The channel's library: every person, place, thing and scene that a finished film drew, under a name. A later film calls it and gets the very same code, so it looks
exactly the same, always. Nothing that is in here is ever drawn a second time.

    from library import get
    GANGA = get('ganga')                     a person: GANGA.draw(pen, cam, pose, t)
    hall = get('hall of hastinapura')        a place or a thing: called the way the film that made it calls it (library/index.json says how: "use")
    get('scene river_vow')(c, t, d)          a whole shot of an earlier film again, for a look back: frame by frame the same

What a film adds, it lists once at the top level of film.py (plain values only):

    LIBRARY = {'ganga': dict(kind='person', code='GANGA', at='river:1.2', about='white and pale blue silk, silver jewels, long loose hair', use="GANGA.draw(pen, cam, pose, t)")}

kind: person, place or thing. code: the name of the constant or function in film.py. at: the moment (shot:seconds) that shows it best. Its shots are added by themselves.
    python3 library.py folder       draws everything again and compares it with its saved picture: run it before changing the kit."""
import ast, importlib, json, os, re, sys
def where():
    f = getattr(sys.modules.get('film'), '__file__', '') or ''
    for d in (os.environ.get('LIBRARY', ''), os.path.join(os.path.dirname(os.path.abspath(f)), 'library') if f else '', os.path.join(os.getcwd(), 'library')):
        if d and os.path.exists(os.path.join(d, 'index.json')): return d
    return ''
def index(d=None):
    d = d or where(); return json.load(open(os.path.join(d, 'index.json'))) if d else {}
def key(s): return re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9_ ]+', ' ', str(s).lower())).strip()
def get(name):
    d = where(); I = index(d); q = I.get(key(name))
    if q is None: raise KeyError(f'"{name}" is not in the library. It has: {", ".join(k for k in I if not k.startswith("scene "))[:1500] or "nothing yet"}')
    d in sys.path or sys.path.append(d); x = getattr(importlib.import_module(q['module']), q['code'])
    if not callable(x) or not hasattr(x, '__code__'): return x
    import functools, numpy as np, scene
    if q['module'] not in _PINS: f = os.path.join(d, q['module'] + '.cams.json'); _PINS[q['module']] = {k: [(np.array(a[:3]), np.array(a[3:])) for a in v] for k, v in json.load(open(f)).items()} if os.path.exists(f) else {}
    @functools.wraps(x)
    def same(*a, **k):
        was, scene.NOW['pin'] = scene.NOW['pin'], _PINS[q['module']]
        try: return x(*a, **k)
        finally: scene.NOW['pin'] = was
    return same
_PINS = {}
def plain(n):
    """Plain values, written as {...} or as dict(...)."""
    if isinstance(n, ast.Call) and getattr(n.func, 'id', '') == 'dict' and not n.args: return {k.arg: plain(k.value) for k in n.keywords}
    if isinstance(n, ast.Dict): return {plain(k): plain(v) for k, v in zip(n.keys, n.values)}
    return ast.literal_eval(n)
def declared(path):
    """The LIBRARY of a film.py, read without running it."""
    for n in ast.parse(open(path).read()).body:
        if isinstance(n, ast.Assign) and any(isinstance(t, ast.Name) and t.id == 'LIBRARY' for t in n.targets): return {key(k): v for k, v in plain(n.value).items()}
    return {}
def used(path): return {key(n.args[0].value) for n in ast.walk(ast.parse(open(path).read())) if isinstance(n, ast.Call) and getattr(n.func, 'id', getattr(n.func, 'attr', '')) == 'get' and n.args and isinstance(n.args[0], ast.Constant) and isinstance(n.args[0].value, str)}
def absent(path):
    """NOT_HERE = {'ganga': 'only spoken of'}: what the script names but the film does not show."""
    for n in ast.parse(open(path).read()).body:
        if isinstance(n, ast.Assign) and any(isinstance(t, ast.Name) and t.id == 'NOT_HERE' for t in n.targets): return {key(k) for k in plain(n.value)}
    return set()
def faults(path, need=()):
    """What would break the continuity: [(what, text)]."""
    out = []; I = index()
    try: D = declared(path)
    except Exception as e: return [('library', f'LIBRARY must hold plain values only ({e})')]
    U, A = used(path), absent(path); src = open(path).read()
    for k in need: k = key(k); k in I and k not in U and k not in A and out.append((k, f'"{k}" ({I[k]["about"][:120]}) is in the library from "{I[k]["film"]}", but the film does not use it: get({k!r}) draws exactly the same one; delete your own version (only when it is not shown at all: NOT_HERE = {{{k!r}: \'why\'}})'))
    for k, v in D.items():
        if k in I: out.append((k, f'"{k}" is already in the library from "{I[k]["film"]}": use get({k!r}) instead of drawing it again, and take it out of LIBRARY'))
        elif not isinstance(v, dict) or v.get('kind') not in ('person', 'place', 'thing') or not v.get('code') or not v.get('about') or ':' not in str(v.get('at', '')): out.append((k, f'LIBRARY[{k!r}] needs kind (person, place, thing), code, at (shot:seconds) and about'))
        elif not re.search(rf'^(def {re.escape(v["code"])}\b|.*\b{re.escape(v["code"])}\s*(,[^=]*)?=)', src, re.M): out.append((k, f'LIBRARY[{k!r}]: film.py has no {v["code"]} at its top level'))
    return out
def small(film, t, px=640):
    import numpy as np, studio
    from PIL import Image
    s = studio.skia.Surface(studio.W, studio.H); film.frame(s.getCanvas(), t, False); a = np.asarray(s.makeImageSnapshot().toarray())[:, :, :3][:, :, ::-1]; im = Image.fromarray(np.ascontiguousarray(a)); im.thumbnail((px, px)); return im
def save(film, path, out, plan=None):
    """After the last frame: a picture of everything new, and a list of it."""
    os.makedirs(out, exist_ok=True); I = {}; see = {s['name']: s.get('see', '') for s in (plan or {}).get('shots', [])}; pic = lambda k: re.sub(r'[^a-z0-9]+', '-', k)[:60] + '.jpg'
    for k, v in declared(path).items(): small(film, film.time(v['at'])).save(os.path.join(out, pic(k)), quality=86); I[k] = {**{x: str(v.get(x, '')) for x in ('kind', 'code', 'at', 'about', 'use')}, 'pic': pic(k)}
    for i, n in enumerate(film.names): k = f'scene {key(n)}'; at = f'{n}:{film.shots[i][0] * .5:.2f}'; small(film, film.time(at), 380).save(os.path.join(out, pic(k)), quality=76); I[k] = dict(kind='scene', code=n, at=at, about=see.get(n, '')[:260], use=f'(c, t, {film.shots[i][0]})', pic=pic(k), seconds=film.shots[i][0])
    import scene; json.dump({repr(n): [[round(float(x), 3) for x in (*p, *f)] for p, f in v] for n, v in scene.CAMS.items()}, open(os.path.join(out, 'cams.json'), 'w'))
    json.dump(I, open(os.path.join(out, 'new.json'), 'w'), indent=1, ensure_ascii=False); return I
def compare(d):
    import numpy as np, studio, solid
    from PIL import Image
    solid.on(); I = index(d); os.environ['LIBRARY'] = d; sys.path.append(d); bad = 0; F = {}
    for k, q in I.items():
        if bool(q.get('wide')) != studio.WIDE: continue
        f = F.get(q['module']) or F.setdefault(q['module'], studio.Film(os.path.join(d, q['module'] + '.py'))); a = np.asarray(small(f, f.time(q['at']), 380 if q['kind'] == 'scene' else 640)).astype(float); b = np.asarray(Image.open(os.path.join(d, q['pic'])).convert('RGB')).astype(float); n = 12; cut = lambda x: x[:x.shape[0] // n * n, :x.shape[1] // n * n].reshape(x.shape[0] // n, n, x.shape[1] // n, n, 3).mean((1, 3)); e = float(np.abs(cut(a) - cut(b)).max()) if a.shape == b.shape else 99.; e > 22 and print(f'CHANGED {k}: {e:.0f}'); bad += e > 22  # the most different little square
    print(len(I), 'things,', bad, 'look different now'); return bad
if __name__ == '__main__': sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.exit(1 if compare(os.path.abspath(sys.argv[1])) else 0)
