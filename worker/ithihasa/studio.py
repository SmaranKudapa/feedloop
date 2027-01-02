"""One import for a whole film (from studio import *), and the machine that runs it.
    python3 studio.py film.py shots  outdir              one contact sheet per shot
    python3 studio.py film.py look   out.jpg t1 t2 ...   big stills at film times (or shot:seconds, e.g. duel:1.2)
    python3 studio.py film.py check  report.json         measures the film: feet, hands, faces, stillness, timing
    python3 studio.py film.py frames dir part parts      the real frames
    python3 studio.py film.py speed                      how long the real frames will take, and which shots are slow
    python3 studio.py film.py score  out.wav
SAY=folder with say.json and the narration."""
import sys, os, json, copy, importlib.util, time as _time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import anatomy
from creatures import *; from cast import *; from props import *; from worlds import *; from beasts import *; from cine import *
import creatures as _K, beasts as _B, toon as _T, text as _X
from hits import *
from text import title, name, note, where, episode, cover
FPS = 24; UP = ('dir', 0, -1, .28)
# ------------------------------------------------ poses people keep needing (moved here from the Bhim film)
def stand(x=0., z=0., yaw=0., h=.75, w=.10, bob=0., y=0., **k):
    """Someone standing at (x, z). Children: h=.56."""
    r = rotY(yaw); return {**dict(hip=V(x, y + h - bob, z), yaw=yaw, footL=V(x, y + .05, z) + r @ V(w, 0, .02), footR=V(x, y + .05, z) + r @ V(-w, 0, .02), head=(yaw, 0, 0)), **k}
def alive(p, t, i=0., k=1.):
    """Life for somebody who waits or watches: weight from leg to leg, breath, small looks. Wrap any standing or sitting pose: alive(stand(...), t, i) with another i for each person. k: how restless."""
    w = math.sin(t * 1.15 + i * 2.1); b = math.sin(t * 2.3 + i * 1.3); n = noise1(t * .7 + i * 9.7, i); r = rotY(p.get('yaw', 0.)); q = dict(p); q['hip'] = np.asarray(p['hip'], float) + r @ V(.030 * w * k, -.010 + .008 * b, 0); l = p.get('lean', (0, 0)); q['lean'] = (l[0] - .045 * w * k, l[1] + .018 * b); h = p.get('head', (p.get('yaw', 0.), 0, 0)); q['head'] = (h[0] + .16 * n * k, h[1] + .035 * b, h[2] + .04 * w * k); q.setdefault('look', (.35 * n, 0))
    for sd, s in (('L', 1), ('R', -1)): 'hand' + sd in p or q.update({'hand' + sd: ('rel', s * (.16 + .05 * w * s), -.93 + .03 * b, .16 + .06 * n)})
    return q
def gesture(t, a, b, t0, t1, arc=.10, over=.07, back_=.06, bow=(0, 1, 0)):
    """A hand from a to b the way people move: a small pull back first, quickly there in a curve (arc metres towards bow), a little too far, then it settles. Give the two hands different times."""
    a, b = np.asarray(a, float), np.asarray(b, float); u = (t - t0) / max(.05, t1 - t0)
    if u <= 0: return a.copy()
    d = b - a; k = -back_ * math.sin(math.pi * cl(u / .22)) if u < .22 else ease(u, .16, .80) + over * math.sin(math.pi * cl((u - .72) / .75)) * math.exp(-2.2 * max(0, u - .72)); k = k if u >= .22 else k + ease(u, .16, .80)
    return a + d * k + uni3(bow) * arc * math.sin(math.pi * cl(ease(u, .10, .85)))
uni3 = lambda v: np.asarray(v, float) / (np.linalg.norm(v) + 1e-9)
def steps(a, b, k, lift=.09):
    """From one stance to another in two real steps. a, b: dicts with footL, footR; k 0..1."""
    u, v = ease(k, 0, .52), ease(k, .46, 1); q = {}
    for f_, e in (('footL', u), ('footR', v)): q[f_] = lerp(np.asarray(a[f_], float), np.asarray(b[f_], float), e) + V(0, lift * math.sin(math.pi * e), 0)
    return q
def pivot(a, w=.17, ss=1.25, x=0., z=0.):
    """Feet for someone spinning on the spot, a = the angle turned: each foot stands still, then hops round to catch up."""
    q = {}
    for f_, o, k in (('footL', 0., 1), ('footR', .5, -1)): v = a / ss + o; n = math.floor(v); u = ease((v - n) / .45); an = ss * (n + u - o); q[f_] = V(x, 0, z) + rotY(an) @ V(k * w, 0, .02) + V(0, .05 + .06 * math.sin(math.pi * u), 0)
    return q
def kneel(x=0., z=0., yaw=0., y=0., **k):
    """Down on one knee."""
    r = rotY(yaw); return {**dict(hip=V(x, y + .46, z), yaw=yaw, footL=V(x, y + .05, z) + r @ V(.12, 0, .34), footR=V(x, y + .08, z) + r @ V(-.10, 0, -.34), kneeL=(.2, .3, 1), kneeR=(-.15, -.6, 1), head=(yaw, .1, 0)), **k}
def sit(x=0., z=0., yaw=0., y=0., **k):
    """Cross-legged on the ground (hands on the knees). On a throne: sit(..., y=seat) with your own feet."""
    r = rotY(yaw); o = V(x, y, z); return {**dict(hip=o + V(0, .14, 0), yaw=yaw, footL=o + r @ V(-.16, .06, .26), footR=o + r @ V(.16, .06, .30), kneeL=(1.2, .1, .3), kneeR=(-1.2, .1, .3), head=(yaw, 0, 0), handL=o + r @ V(.33, .30, .26), handR=o + r @ V(-.33, .30, .26), gripL='flat', gripR='flat'), **k}
def namaste(p, k=1., where=0., bow=.5):
    """Palms joined, fingers up, thumbs to the chest, elbows out: the only right way to greet, pray, thank or beg in these films. Wrap any pose: namaste(stand(...), ease(t, .3, .9)).
    k 0..1 brings the hands together (and apart again). where: 0 at the heart (a greeting), 1 at the brow (a teacher, an elder, a god), 2 above the head (before God, in awe). bow 0..1 how deep the head and back bend."""
    e = ease(k); l = p.get('lean', (0, 0)); h = p.get('head', (p.get('yaw', 0.), 0, 0)); return {**p, 'namaste': (k, where), 'lean': (l[0], l[1] + .22 * bow * e), 'head': (h[0], h[1] + .42 * bow * e, h[2] if len(h) > 2 else 0), 'gripL': 'flat' if e > .3 else p.get('gripL', 'relax'), 'gripR': 'flat' if e > .3 else p.get('gripR', 'relax')}
def fly(p, d=1, pitch=1.15, t=0., reach_=1., **k):
    """Flying flat out to screen right (d=1) or left: body stretched, one fist ahead. p: the chest's place."""
    R = rotZ(-pitch * d); y = .95 * d; w = math.sin(t * 5) * .03; hip = np.asarray(p, float) - R @ V(0, .34, 0); f = R @ V(0, 1, 0); return {**dict(hip=hip, yaw=y, tilt=R, head=(y * .9, -.1, 0), handR=np.asarray(p, float) + f * .72 * reach_ + V(0, .02 + w, .18), handL=hip + R @ V(.05, .05, 0) + V(0, -.12, -.12), gripR='fist', gripL='fist', footL=hip - f * .74 + V(0, .05 + w, .05), footR=hip - f * .66 + V(0, -.10 - w, -.05), wind=(-1.1 * d, .1, 0), hairwind=(-.7 * d, .1)), **k}
def archer(pen, x=0., z=0., yaw=1.2, pull=1., up=0., k=.85, bowhand=None, y=0., h=.75, nocked=True, fire=False, t=0., **q):
    """Drawing a bow at something in the direction yaw, the way archers stand: side on to the target, feet and shoulders in one line with it, looking over the front shoulder; the front arm straight,
    the string hand at the jaw, its elbow straight behind the arrow at shoulder height. pull 0..1 opens the chest and draws; up tilts the aim. The bow is in the hand that keeps the chest towards us.
    Release: pull=0 and nocked=False (the string hand has flown back past the ear)."""
    far = bowhand or ('R' if math.sin(yaw) < 0 else 'L'); near = 'L' if far == 'R' else 'R'; s_ = 1 if far == 'L' else -1; gone = not nocked and pull <= 0; w = 1. if gone else cl(pull, 0, 1.15)
    hipy = yaw - s_ * 1.33; turn = s_ * lerp(.62, .0, w) ; f = rotY(yaw) @ V(0, math.sin(up), math.cos(up)); B = rotY(hipy + turn); lean = -s_ * up * .55; C = V(x, y + h, z) + rotY(hipy) @ rotZ(-lean) @ V(0, .33, 0); H_ = C + V(0, .275, 0) - rotY(yaw) @ V(0, 0, .02)
    front = C + B @ rotZ(-lean) @ V(s_ * .215, .05, .0); jaw = H_ + V(0, -.108, 0) + f * .045 + B @ V(0, 0, .055); a = front + f * lerp(.40, .515, w); a = jaw + f * max(.2, (a - jaw) @ f)  # bow hand, arrow and jaw in one line
    a = a - uni(V(0, 1, 0) - f * f[1]) * .062  # the arrow lies on top of the bow hand, so the hand is that much below the line of the arrow
    b = lerp(a - f * .17, jaw, w) if not gone else jaw - f * .10 + V(0, .03, 0) + B @ V(0, 0, .03); back_ = B.T @ (-f + V(0, lerp(-.75, .22, ease(w, .15, .8)), 0)); front_ = B.T @ (V(0, -1, 0) - rotY(yaw) @ V(0, 0, .1))
    return {**stand(x, z, hipy, h, y=y, w=.17), 'twist': turn, 'lean': (lean, 0), 'hand' + far: a, 'hand' + near: b, 'elbow' + near: tuple(back_), 'elbow' + far: tuple(front_), 'gripL': 'fist', 'gripR': 'fist', 'head': (yaw, -.05 - up * .5, 0), 'prop3': dict(kind='bow', far=far, near=near, k=k, nocked=nocked, fire=fire), 'held': held(lambda J: bow(pen, J, far, near, k=k, nocked=nocked, fire=fire, t=t), **{far: ('dir', math.copysign(1, math.sin(yaw) or 1) * .2, .1, .5), near: ('dir', -math.copysign(1, math.sin(yaw) or 1) * .5, .3, .4)}), **q}
def onhand(J, sd, who, r):
    """Where a round thing of radius r (pixels) sits on an upturned palm."""
    return J['P' + sd][-1] + V(0, -who.hand * J['S'] * .55 - r * .75)
def shake(t, a, f_=14): return V(noise1(t * f_, 1), noise1(t * f_, 2), 0) * a
def tint(who, col, k): b = copy.copy(who); b.__dict__['skin'] = mix(who.skin, col, k); return b
def seen(c, a, draw):
    """Draws something see-through (a 0..1): visions, memories, fading away."""
    p = skia.Paint(); p.setAlphaf(float(cl(a))); c.saveLayer(None, p); import scene; scene.ghost(draw) if a < .97 else draw(); c.restore()
def scaled(c, cam, p, k, draw):
    """Draws draw() k times bigger, growing from the ground point p (giants: Hanuman growing, Kumbhakarna)."""
    q = cam(p); c.save(); c.translate(float(q[0]), float(q[1])); c.scale(float(k), float(k)); c.translate(-float(q[0]), -float(q[1])); draw(); c.restore()
def fade(c, k, col='#0a0610'): k > 0 and c.drawPaint(paint(col, cl(k)))
def flash(c, k, col='#fffbe8'): k > 0 and c.drawPaint(paint(col, cl(k)))
# ------------------------------------------------ measuring: every figure and every animal reports where it is
# ------------------------------------------------ whoever speaks moves their mouth, by themselves
TALK = dict(film=None, t=0.)
def called(s, p):
    """Every name this figure answers to: its key in WHO, its own name, and what the pose calls it ('is': 'ganga')."""
    k = {str(p.get('is', '')).lower()} | ({k for k, w in WHO.items() if w is s} or {k for k, w in WHO.items() if w.skin == s.skin and w.wear == s.wear and w.hair == s.hair}); return {k_ for k_ in k if k_}
def speaking(t):
    """The character's line that is being said now: (number, who, how far the mouth is open 0..1), or None."""
    F = TALK['film']
    if F is None: return None
    for i, (a, e, _) in enumerate(F.said):
        w = F.L[i].get('who')
        if w and w != 'narrator' and a - .02 <= t <= e + .05: return i, w, F.loud(i, t - a)
def lips(s, p):
    q = speaking(TALK['t'])
    if not q or p.get('mute') or q[1] not in called(s, p): return p
    f = p.get('face', 'calm'); f = MOOD[f] if isinstance(f, str) else f; return {**p, 'face': {**f, 'mo': max(f['mo'] * .30, q[2] * .85)}}
def nrm_(v): return v / (np.linalg.norm(v) + 1e-9)
REC = dict(on=False, people=[], movers=[], place=None)
_name = lambda s: getattr(s, 'info', None) and s.info.get('name') or next((k for k, w in WHO.items() if w is s or w.skin == s.skin and w.wear == s.wear), 'someone')
_draw = _T.Toon.draw
def _spy(s, pen, cam, p, t=0.):
    J = _draw(s, pen, cam, p, t)
    if REC['on']:
        h = cam(J['head']); sc = pen.c.getTotalMatrix(); z = sc.getScaleX(); tr = (sc.getTranslateX(), sc.getTranslateY()); q = lambda P: (float(P[0]) * z + tr[0], float(P[1]) * z + tr[1])
        REC['people'].append(dict(names=called(s, p), body3=anatomy.faults(s.size_(), J, p) if s.legs and 'wantL' in J else [], cam=cam, place=REC['place'], canvas=(round(sc.getScaleX(), 3), round(sc.getTranslateX()), round(sc.getTranslateY())), far=float((np.asarray(p['hip'], float) - cam.p) @ cam.f), who=_name(s), legs=s.legs, aim=dict(J.get('aim') or {}), J={k: np.array(J[k]) for k in ('hip', 'chest', 'head', 'haL', 'haR', 'foL', 'foR', 'elL', 'elR')}, p=p, head=(*q(h), float(s.head * h[2] * z)), body=(q(cam(J['chest'])), q(cam(J['hip'])), float(max(s.chest) * h[2] * z)), size=float(z)))
    return J
_T.Toon.draw = _spy
def _mv(fn, kind, ix, isz=None):
    def g(*a, **k):
        if REC['on']:
            import inspect; b = inspect.signature(fn); b = b.bind(*a, **{x: y for x, y in k.items() if x in b.parameters}); b.apply_defaults(); v = b.arguments; x = v['p'][0] if 'p' in v else v['x']; REC['movers'].append((kind, float(x) + sys.modules['scene'].NOW.get('roll', 0.), float(v['s']), v.get('d', 1)))
        return fn(*a, **k)
    g.__doc__ = fn.__doc__; g.__name__ = fn.__name__; return g
def _pl(fn, front=False):
    """Remembers with which camera a place was drawn, to compare it with the people standing in it."""
    def g(c, cam, *a, **k):
        if REC['on']: REC['place'] = (fn.__name__, cam, front)
        return fn(c, cam, *a, **k)
    g.__doc__ = fn.__doc__; g.__name__ = fn.__name__; g.__wrapped__ = fn; return g
forest, ashram, battlefield, himalaya, shore, sea, ground = (_pl(f_) for f_ in (forest, ashram, battlefield, himalaya, shore, sea, ground)); palace, bank, nagaloka, cave, lanka, city = (_pl(f_, True) for f_ in (palace, bank, nagaloka, cave, lanka, city))
horse, deer, elephant, chariot = _mv(_B.horse, 'horse', 2), _mv(_B.deer, 'deer', 2), _mv(_K.elephant, 'elephant', 2), _mv(_B.chariot, 'chariot', 2)
# ------------------------------------------------ the film
SOLID = os.environ.get('SOLID', '1') != '0'  # everything is a true solid in one depth map, painted flat; 0: the old painted look
class Film:
    def __init__(s, path):
        s.path = path; sys.path.append(os.path.dirname(os.path.abspath(path)))  # chapters may use each other's drawings: from ch1 import ...
        sp = importlib.util.spec_from_file_location('film', path); s.m = importlib.util.module_from_spec(sp); sys.modules['film'] = s.m; sp.loader.exec_module(s.m); s.shots = [(float(q[0]), q[1], list(q[2]) if len(q) > 2 else []) for q in s.m.SHOTS]; s.start = np.cumsum([0] + [q[0] for q in s.shots]); s.T = float(s.start[-1]); s.fix = getattr(s.m, 'FIX', {}); s.names = [q[1].__name__ for q in s.shots]; vo = os.environ.get('SAY', ''); s.vo = vo; f_ = f'{vo}/say.json'; s.L = json.load(open(f_))['lines'] if vo and os.path.exists(f_) else []
        s.at = {i: float(s.start[k]) + o for k, q in enumerate(s.shots) for i, o in q[2]}; s.said = []; free = 0
        for i, l in enumerate(s.L): a = max(s.at.get(i, free), free); free = a + l['dur'] + .24; s.said.append((a, a + l['dur'], [(s.word(w), a + b - l['start'] + .04, a + e - l['start'] + .04) for w, b, e in l.get('words', [])]))
        if SOLID: s.survey()
    def loud(s, i, u):
        """How loud line i is u seconds after it began, 0..1: opens the mouth of whoever says it."""
        if not hasattr(s, 'env'):
            s.env = None; f_ = f"{s.vo}/{json.load(open(f'{s.vo}/say.json')).get('wav', '')}" if s.L else ''
            try:
                import wave
                with wave.open(f_) as w: r, n = w.getframerate(), w.getnchannels(); x = np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(-1, n).mean(1) / 32768
                k = r // 50; m = len(x) // k; v = np.sqrt((x[:m * k].reshape(m, k) ** 2).mean(1)); s.env = np.convolve(v, np.ones(3) / 3, 'same')
            except Exception as e: print('no mouth movement:', e, file=sys.stderr)
        l = s.L[i]
        if s.env is None: return .35 + .35 * math.sin(u * 22) if 0 < u < l['dur'] else 0.
        a, b = int(l['start'] * 50), int((l['start'] + l['dur']) * 50) + 1; q = s.env[a:b]; j = a + u * 50
        return cl((float(np.interp(j, np.arange(len(s.env)), s.env)) / (float(np.percentile(q, 88)) + 1e-6) - .12) * 1.1) if len(q) and a <= j <= b else 0.
    def survey(s):
        """Runs through the film without drawing, only to learn where its cameras stand: then nothing tall is ever put in their way."""
        import scene; scene.NOW['survey'] = True; c = skia.Surface(8, 8).getCanvas()
        for k, (d, fn, _) in enumerate(s.shots):
            for u in np.arange(0, d, .4):
                c.save(); n = c.getSaveCount()
                try: fn(c, float(u), d)
                finally: c.restoreToCount(n); c.restore()
        scene.NOW['survey'] = False
    def word(s, w):
        for a, b in s.fix.items(): w = w.replace(a, b)
        return w
    def index(s, t): return max(0, min(int(np.searchsorted(s.start, t + 1e-6, 'right')) - 1, len(s.shots) - 1))
    def frame(s, c, t, words=True):
        i = s.index(t); TALK.update(film=s, t=t); SC = sys.modules.get('scene'); go = lambda c: (c.save(), s.shots[i][1](c, max(0., float(t - s.start[i])), s.shots[i][0]), c.restore())
        if SC and SOLID and not SC.NOW['survey'] and SC.NOW['track'] is None:   # first find out where everybody is, then draw: nobody's hand goes into somebody else
            was = SC.NOW['blind'], REC['on'], SC.NOW['feel']; SC.begin(); SC.NOW.update(blind=True, feel=None, meet=[], met=None); REC['on'] = False
            try: go(c)
            except Exception: SC.NOW['meet'] = []
            m = SC.NOW['meet']; then = []
            if not was[0] and SC.NOW['feel'] is None and was[2] is None and t - s.start[i] > .02:   # and where they were a moment ago: hands, hair and silk trail behind
                SC.begin(); SC.NOW.update(meet=None, met=None, note=then); t0 = t; t = max(float(s.start[i]), t - .11); TALK['t'] = t
                try: go(c)
                except Exception: then = []
                t = t0; TALK['t'] = t; SC.NOW['note'] = None
            SC.NOW.update(then=then); SC.NOW.update(blind=was[0], feel=was[2], meet=None, met=m if len(m) > 1 else None, everyone=[q for _, q in m], turn=-1); REC['on'] = was[1]
        SC and SC.begin(); go(c); SC and SC.NOW.update(met=None)
        if words: [_X.caption(c, ws, t) for a, _, ws in s.said if ws and ws[0][1] - .3 <= t <= ws[-1][2] + .6 and not any(b > a and w2 and t >= w2[0][1] - .36 for b, _, w2 in s.said)]
    def time(s, x):
        if ':' in str(x): n, q = str(x).split(':'); return float(s.start[s.names.index(n)] + float(q))
        return float(x)
def picture(film, t, k=1): s = skia.Surface(W // k, H // k); c = s.getCanvas(); c.scale(1 / k, 1 / k); film.frame(c, t); return s.makeImageSnapshot()
def sheet(film, times, out, cols=6, wide=2000):
    from PIL import Image, ImageDraw, ImageFont
    w = wide // cols; h = w * H // W; im = Image.new('RGB', (w * cols, h * -(-len(times) // cols)), 'white'); d = ImageDraw.Draw(im)
    for i, t in enumerate(times): p = picture(film, t, 2 if w <= W // 2 else 1); a = np.asarray(p.resize(w - 4, h - 4, skia.FilterQuality.kMedium_FilterQuality) if hasattr(skia, 'FilterQuality') else p.toarray())[:, :, :3]; q = Image.fromarray(a[:, :, ::-1] if p.colorType() == skia.kBGRA_8888_ColorType or True else a); q = q if q.size == (w - 4, h - 4) else q.resize((w - 4, h - 4)); im.paste(q, (i % cols * w, i // cols * h)); k = film.index(t); s = f'{film.names[k]} {t - film.start[k]:.2f}s'; d.rectangle((i % cols * w, i // cols * h, i % cols * w + 8 * len(s) + 6, i // cols * h + 16), fill='black'); d.text((i % cols * w + 3, i // cols * h + 2), s, fill='white')
    im.save(out, quality=88)
_F = None
def _one(k): return check_shot(_F, k)
def cuts(film):
    """What jumps between two shots of the same place: somebody or something that stands elsewhere, or that a hand held and holds no more. Only the eye can say if time passed."""
    out = []
    def at(t):
        REC.update(on=True, people=[], movers=[], place=None); L, P = shapes(film, t); pl = REC['place'][0] if REC['place'] else None; REC['on'] = False; big = [q for q in P if q['at'] == P[0]['at']] if P else []
        who = {q['person'].who: np.asarray(q['X']).reshape(-1, 3) for q in big}; own = {q['name']: (np.asarray(q['X']).reshape(-1, 3), [getattr(h, 'who', None) for h in (q['hands'] or []) if getattr(h, 'who', None)]) for q in L if q['person'] is None and q['name'] != 'place' and not any(a in q['name'].lower() for a in AIR)}
        many = {n for n in own if sum(q['name'] == n and q['person'] is None for q in L) > 1}; return pl, who, {n: v for n, v in own.items() if n not in many}
    mid = lambda X: (X.min(0) + X.max(0)) / 2
    for k in range(len(film.shots) - 1):
        try: (pa, wa, ta), (pb, wb, tb) = at(float(film.start[k + 1]) - .05), at(float(film.start[k + 1]) + .05)
        except Exception as e: print('cuts', k, e, file=sys.stderr); REC['on'] = False; continue
        if not pa or pa != pb: continue
        said = [f"{w} stands {d:.1f} m from where they were" for w in wa if w in wb and (d := float(np.linalg.norm((mid(wa[w]) - mid(wb[w]))[[0, 2]]))) > .8]
        for n in ta:
            if n in tb: d = float(np.linalg.norm(mid(ta[n][0]) - mid(tb[n][0]))); d > .4 and not (set(ta[n][1]) & set(tb[n][1])) and said.append(f'{n} is {d:.1f} m from where it was')
            elif ta[n][1] and set(ta[n][1]) & set(wb): said.append(f"{', '.join(sorted(set(ta[n][1])))} held {n} and has nothing of it now")
        if said: out.append(dict(shot=film.names[k + 1], at=0., kind='cut', who='', text=f"after the cut from {film.names[k]}: {'; '.join(said[:4])}. If no time passes between the two shots, everything starts where the last picture left it", times=1, worst=1., must=False))
    return out
def check(film, out):
    """What a viewer would call broken, measured. Each finding: shot, seconds into it, what."""
    global _F; _F = film; import multiprocessing as mp; F = {}; N = {}
    with mp.get_context('fork').Pool(os.cpu_count() or 2) as pool: R = pool.map(_one, range(len(film.shots)), 1)
    for f_, n in R: F.update(f_); [N.__setitem__(k, [N.get(k, [0, 0])[0] + a, N.get(k, [0, 0])[1] + b]) for k, (a, b) in n.items()]
    def add(k, t, kind, who, text, v=1., bad=True): F[(film.names[k], kind, who + str(t))] = dict(shot=film.names[k], at=round(t - film.start[k], 2), kind=kind, who=who, text=text, times=1, worst=float(v), must=bad)
    # words and pictures
    for i, l in enumerate(film.L):
        i in film.at or F.setdefault(('', 'line', str(i)), dict(shot='', at=0, kind='line', who='', text=f'spoken line {i} is not placed in any shot: "{l["text"][:60]}"', times=1, worst=9, must=True))
    for i, (a, e, _) in enumerate(film.said):
        k = film.index(film.at.get(i, a)); d_ = a - film.at.get(i, a); d_ > .35 and add(k, film.at[i], 'late', '', f'line {i} starts {d_:.1f}s late because the line before it is still being spoken: give the earlier shot more time', d_)
        e > film.T - .15 and add(k, film.at.get(i, a), 'late', '', f'line {i} runs {e - film.T:.1f}s past the end of the film', 9)
    L = list(F.values())
    for q in L:  # one odd frame in a fast fall is not a fault; the approved Bhim film sets the bar
        if q['kind'] in ('slides',) and (q['times'] < 3 or q['worst'] < .010): q['must'] = False
        if q['kind'] in ('reach', 'body') and q['times'] < 3: q['must'] = False
        if q['kind'] == 'floats' and q['times'] >= 6: q['must'] = True  # a jump is short; this is somebody left in the air
        q['times'] = int(q['times'])
    if SOLID: L += cuts(film)
    import library
    need_ = os.path.join(library.where() or '.', 'need.json')
    for who, text in library.faults(film.path, json.load(open(need_)) if os.path.exists(need_) else ()): L.append(dict(shot='', at=0, kind='library', who=who, text=text, times=1, worst=9, must=True))
    r = dict(seconds=round(film.T, 2), shots=[dict(name=n, at=round(float(film.start[i]), 2), seconds=film.shots[i][0]) for i, n in enumerate(film.names)], findings=sorted(L, key=lambda q: (not q['must'], q['shot'])), measured={k: round(a / b, 4) if b else 1. for k, (a, b) in N.items()}, spoken=round(sum(e - a for a, e, _ in film.said), 1)); json.dump(r, open(out, 'w'), indent=1, ensure_ascii=False); return r
def shapes(film, t, c=None):
    """Every solid of the picture at t: (things, people), for touch.measure()."""
    import scene; scene.NOW['feel'] = L = []
    try: film.frame(c or skia.Surface(W, H).getCanvas(), t, False)
    finally: scene.NOW['feel'] = None
    P = [q for q in L if q['person'] is not None]; return L, P
SOFT = ('rope', 'vine', 'creeper', 'noose', 'cloth', 'garland', 'leaf', 'petal', 'scarf', 'net', 'snake', 'serpent', 'beads'); AIR = ('water', 'wave', 'splash', 'foam', 'dust', 'smoke', 'fire', 'flame', 'cloud', 'mist', 'bubble', 'glow', 'spark', 'rain', 'light', 'ray', 'shadow', 'grass', 'tuft')
TOUCH_S = 40.
def _touching(film, k, add, nul):
    """Solid things that run through somebody. 'through': True in a figure's pose says that it is meant: a blow that lands, somebody half risen from the water. Soft things may press in, people who hug may too."""
    import touch, scene; d = film.shots[k][0]; seen_ = {}; ts = np.linspace(.06, max(.1, d - .06), int(cl(d * 5, 4, 16)))
    clock = _time.time(); ts = ts[np.argsort([int(bin(i)[:1:-1].ljust(6, '0'), 2) for i in range(len(ts))])[::-1]] if len(ts) > 1 else ts
    for u in ts:
        if _time.time() - clock > TOUCH_S: break  # spread over the shot, so what is left out is left out evenly
        t = float(film.start[k] + u); REC.update(on=True, people=[], movers=[], place=None); L, P = shapes(film, t); REC['on'] = False
        for w in {q['at'] for q in P}:
            who = {id(q['person']): q['person'] for q in P if q['at'] == w}; T = [(q['name'], q['solid'], q['hands'] or [], q['X'], q['T'] if q['name'] != 'place' else q['T'][q['X'][q['T']][:, :, 1].max(1) > .30]) for q in L if q['at'] == w and q['person'] is None and not any(a in q['name'].lower() for a in AIR)]
            for nm, q, part, g, n, own in touch.measure([x for x in T if len(x[4])], list(who.values())):
                if q.free or (part.endswith('shin') and own is not q) or g < (.06 if any(a in nm.lower() for a in SOFT) else .022 if own is q else .035 if nm != 'place' else .05): continue
                seen_.setdefault((nm, q.who, part, own.who if own else ''), []).append((g, t, n))
            for a, pa, b, pb, g, n in touch.between(list(who.values())):
                if a.free or b.free or a.who == b.who or g < (.05 if 'arm' in pa and 'arm' in pb else .035): continue
                seen_.setdefault((f"{a.who}'s {pa}", b.who, pb, ''), []).append((g, t, n))
    for (nm, who, part, own), v in seen_.items():
        g, t, n = max(v, key=lambda q: q[0]); own_ = own == who and own; what = nm if "'s " in nm else 'something of the place' if nm == 'place' else f"{own}'s {nm}" if own else f'the thing drawn by {nm}()'
        add(k, t, 'through', who, f"{what} goes {g * 100:.0f} cm into {'their own' if own_ else who + chr(39) + 's'} {part}. Way out: move it {g * 100 + 2:.0f} cm {touch.way(n)}" + (', or point it another way' if own else '') + " (if it is meant, a blow that lands: 'through': True in the pose of whoever is hit)", g, len(v) > 1 or g > .09)
def _gap(q, L, v=None, reach=.6):
    """How far the nearest other thing or person is from this one (metres), and what it is."""
    from scipy.spatial import cKDTree
    import touch; Y, _ = touch.surface(q['X'], q['T'], .02, 4000)
    if v is not None: s_ = Y @ v; Y = Y[s_ > s_.max() - max(.03, .22 * float(np.ptp(s_)) * float(np.linalg.norm(v)))]  # what hits is its front
    lo, hi = Y.min(0) - reach, Y.max(0) + reach; best = (9., 'anything')
    for o in L:
        if o is q or o['at'] != q['at'] or any(a in o['name'].lower() for a in AIR): continue
        X, T = o['X'], o['T']; k = ((X[T].max(1) >= lo) & (X[T].min(1) <= hi)).all(1)
        if not k.any(): continue
        P, _ = touch.surface(X, T[k], .02, 20000); d = float(cKDTree(P).query(Y)[0].min())
        if d < best[0]: best = (d, o['person'].who if o['person'] is not None else 'the place' if o['name'] == 'place' else o['name'])
    y = float(Y[:, 1].min()); return min(best, (abs(y), 'the ground'), key=lambda v: v[0])
def _apart(L, L0, v, dt):
    """Without what flies along with it (a snake wound round the arrow, a burning tip): that is no target."""
    m = lambda q: (q['X'].min(0) + q['X'].max(0)) / 2; n = {}; old = {}; out = []
    for q in L0: i = n[q['name']] = n.get(q['name'], -1) + 1; old[q['name'], i] = m(q)
    n = {}
    for q in L:
        i = n[q['name']] = n.get(q['name'], -1) + 1; o = old.get((q['name'], i))
        if o is None or q['name'] == 'place' or q['person'] is not None or np.linalg.norm((m(q) - o) / dt - v) > .35 * np.linalg.norm(v): out.append(q)
    return out
HIT_S = 12.  # seconds of looking for one shot
def _hits(film, k, add):
    """Whatever flies and suddenly turns or stops must touch something in that moment. A head that bounces off the air, an arrow that ends a hand above the crown: found here."""
    import scene; dt = 1 / FPS; d = film.shots[k][0]; T = np.arange(.0, max(dt, d - dt / 2), dt); way = {}; blows = []; clock = _time.time()
    for u in T:
        if _time.time() - clock > HIT_S: break  # a check that takes too long is worse than none: nobody waits for it (Dec 31 2026)
        scene.NOW['track'] = R = []; scene.NOW['blow'] = False
        try: shapes(film, float(film.start[k] + u))
        except Exception: pass
        finally: scene.NOW['track'] = None
        scene.NOW['blow'] and blows.append(round(u / dt)); n = [r[0] for r in R]; [way.setdefault((nm, sum(1 for j in range(i) if n[j] == nm)), {}).__setitem__(round(u / dt), (c, s)) for i, (nm, c, s) in enumerate(R)]
    clock = _time.time(); _blows(film, k, add, way, blows[:6], dt); seen_ = set(); turns = []; sp = lambda q: float(np.linalg.norm(q))
    for (nm, i), W_ in way.items():
        if any(a in nm.lower() for a in AIR) or len(W_) < 5: continue
        for j in sorted(W_):
            if not all(j + e in W_ for e in (-3, -2, -1, 1, 2, 3)): continue
            p = [W_[j + e][0] for e in (-2, -1, 0, 1, 2)]; v0, v1 = (p[1] - p[0]) / dt, (p[4] - p[3]) / dt; a, b = float(np.linalg.norm(v0)), float(np.linalg.norm(v1)); dv = float(np.linalg.norm(v1 - v0)); near_ = max(W_[j][1], .02)
            if a < 1.6 or a > 60 or b > 60 or dv < max(1.8, .75 * a) or (float(v0 @ v1) > .5 * a * b and b > .03): continue  # the same way on, only slower: slow motion
            # a real blow is sudden: even flight before it, even flight (or rest) after it. A wing beat, a soft landing, somebody shaking something slow down first
            q0, q1 = (W_[j - 2][0] - W_[j - 3][0]) / dt, (W_[j + 3][0] - W_[j + 2][0]) / dt
            if sp(v0 - q0) > .30 * a + .45 or sp(v1 - q1) > .35 * max(a, b) + 1.1 or W_[j][1] > .9: continue
            turns.append((-dv / a, nm, i, j, v0, a, b))
    for _, nm, i, j, v0, a, b in sorted(turns, key=lambda q: q[:4])[:12]:
        for _ in (0,):
            if _time.time() - clock > HIT_S or len(seen_) >= 5 or any((nm, i, j + e) in seen_ for e in range(-8, 9)): continue
            seen_.add((nm, i, j)); g = (9., ''); L0 = shapes(film, float(film.start[k] + (j - 2) * dt))[0]; L1 = shapes(film, float(film.start[k] + (j - 1) * dt))[0]; free = {(q['name'], len(q['X'])) for q in _apart(L1, L0, v0, dt)}
            for e in (-1, 0, 1):
                t = float(film.start[k] + (j + e) * dt); L, _ = shapes(film, t); S_ = [q for q in L if q['name'] == nm and q['person'] is None]; i < len(S_) and (g := min(g, _gap(S_[i], [q for q in L if q is S_[i] or (q['name'], len(q['X'])) in free or q['person'] is not None], nrm_(v0)), key=lambda v: v[0]))
            if .035 < g[0] < 9: add(k, film.start[k] + j * dt, 'air hit', nm, f"{nm} is flying at {a:.1f} m/s and suddenly {'stops' if b < .4 * a else 'turns'} although it touches nothing: the nearest thing is {g[1]}, {g[0] * 100:.0f} cm away. What hits something has to reach its real surface: take the place from touches() in hits.py, never a guessed height", g[0], .05 < g[0] < .6)
def _blows(film, k, add, way, blows, dt):
    """An impact frame says: now it hits. Then what flies has to be on its target, not a hand's breadth beside it."""
    for j in blows:
        if j - 1 in blows: continue
        fast = [w for w, W_ in way.items() if not any(a in w[0].lower() for a in AIR) and j - 1 in W_ and j - 2 in W_ and W_[j - 1][1] < .9 and float(np.linalg.norm(W_[j - 1][0] - W_[j - 2][0])) / dt > .2]; names = {w[0] for w in fast}; best = (9., '', '')
        L0, L1 = (shapes(film, float(film.start[k] + (j + e) * dt))[0] for e in (-2, -1)) if fast and j > 1 else ([], [])
        for e in (0, -1):
            if not fast or j < 2: continue
            L, _ = shapes(film, float(film.start[k] + (j + e) * dt))
            for nm, i in fast[:6]:
                S_ = [q for q in L if q['name'] == nm and q['person'] is None]
                v = (way[nm, i][j - 1][0] - way[nm, i][j - 2][0]) / dt; free = {(q['name'], len(q['X'])) for q in _apart(L1, L0, v, dt)}
                if i < len(S_): g = _gap(S_[i], [o for o in L if o['name'] == nm or o['person'] is not None or o['name'] not in names and (o['name'], len(o['X'])) in free], nrm_(v)); g[1] != 'the ground' and (best := min(best, (*g, nm), key=lambda v: v[0]))
        if .035 < best[0] < .8: add(k, film.start[k] + j * dt, 'air hit', best[2], f"the impact frame says that something hits, but {best[2]} is still {best[0] * 100:.0f} cm away from {best[1]}. Let it arrive on the real surface in that moment: touches() and crown_of() in hits.py say where that is, never a guessed height", best[0], best[0] > .05)
def check_shot(film, only, step=1 / 6):
    F = {}; N = dict(ground=[0, 0], grips=[0, 0], faces=[0, 0], life=[0, 0], pops=[0, 0]); dt = 1 / FPS; nul = skia.MakeNullCanvas() if hasattr(skia, 'MakeNullCanvas') else skia.Surface(8, 8).getCanvas()
    def add(k, t, kind, who, text, v=1., bad=True): q = F.setdefault((film.names[k], kind, who), dict(shot=film.names[k], at=round(t - film.start[k], 2), kind=kind, who=who, text=text, times=0, worst=0, must=bad)); q['times'] += 1; (v > q['worst']) and q.update(worst=float(v), at=round(t - film.start[k], 2), text=text)
    def shot_at(t):
        SC = sys.modules.get('scene'); SC and SC.NOW.update(blind=True); REC.update(on=True, people=[], movers=[], place=None); film.frame(nul, t, False); REC['on'] = False; SC and SC.NOW.update(blind=False); return REC['people'], REC['movers']
    def key(ps): n = {}; r = {}; [(n.__setitem__(q['who'], n.get(q['who'], -1) + 1), r.__setitem__((q['who'], n[q['who']]), q)) for q in ps]; return r
    if SOLID:
        _touching(film, only, add, nul)
        try: _hits(film, only, add)
        except Exception as e: print('hits', only, e, file=sys.stderr)
    for k, (d, fn, _) in [(only, film.shots[only])]:
        hist = {}; ts = np.arange(.02, max(.05, d - dt - .01), step); cover = {}; heard = {}
        for u in ts:
            t = float(film.start[k] + u); A, Am = shot_at(t); B, Bm = shot_at(t + dt); a, b = key(A), key(B)
            for (kd, x0, s0, dr), (_, x1, s1, _) in zip(Am, Bm):
                N['ground'][1] += 1; e = abs(abs(x1 - x0) - abs(s1 - s0)); ok = e < .012 + .15 * abs(x1 - x0); N['ground'][0] += ok; ok or add(k, t, 'slides', kd, f'the {kd} moves {abs(x1 - x0) * FPS:.1f} m/s but its legs run at {abs(s1 - s0) * FPS:.1f} m/s (s must grow by the metres it moves)', e)
            sp = speaking(t); sp and (heard.setdefault(sp[:2], []).append((t, any(sp[1] in q['names'] for q in A))))
            Q_ = list(a.items())
            for i, (w, q) in enumerate(Q_):  # one place, one camera; the nearer one in front
                pl = q['place']; cm = q['cam']
                if pl and q['size'] > 0:
                    d_ = float(np.linalg.norm(pl[1].p - cm.p)); an_ = float(np.degrees(np.arccos(cl(float(pl[1].f @ cm.f), -1, 1)))); kr = abs(pl[1].k / cm.k - 1); (d_ > .04 or an_ > .8 or kr > .02 or np.linalg.norm(pl[1].u - cm.u) > .03) and add(k, t, 'two cameras', w[0], f'{w[0]} and the {pl[0]} are drawn with different cameras, so people slide over the ground when the camera moves: use the same cam for both', d_ + an_)
                    hd = abs((math.atan2(cm.f[0], -cm.f[2]))); pl[2] and not SOLID and hd > .6 and add(k, t, 'one side', pl[0], f'the {pl[0]} is only painted from the front and the camera looks {math.degrees(hd):.0f} degrees sideways: its edges show', hd)
                for w2, q2 in Q_[i + 1:]:
                    if not SOLID and w2 != w and q2['canvas'] == q['canvas'] and np.allclose(q2['cam'].p, cm.p, atol=.01) and q2['far'] > q['far'] + .30:
                        (cx, cy), (hx_, hy_), bw = q['body']; (dx, dy), (ex, ey), bw2 = q2['body']; ov = min(abs(cx - dx), abs(hx_ - ex)) < (bw + bw2) * .9 and max(cy, dy) < min(hy_ + (hy_ - cy) * 1.4, ey + (ey - dy) * 1.4); ov and add(k, t, 'order', w2[0], f"{w2[0]} stands {q2['far'] - q['far']:.1f} m behind {w[0]} but is drawn over them: draw whoever is farther away first (together() does it)", q2['far'] - q['far'])
                y_ = min(q['J']['foL'][1], q['J']['foR'][1]); (q['legs'] and pl and pl[0] not in ('sea', 'nagaloka') and not q['p'].get('ride') and q['p'].get('tilt') is None and .10 < y_ < 1.2 and abs(float(q['J']['hip'][1] - y_) - .70) < .12) and add(k, t, 'floats', w[0], f'{w[0]} stands in the air, feet {y_ * 100:.0f} cm above the ground (ride=True if something carries them)', y_, False)
            for i, (w, q) in enumerate(a.items()):
                r = b.get(w); who = w[0]; J = q['J']
                for what, v in q['body3']: 'reach' in what or v < .012 or add(k, t, 'body', who, f'{who}: {what} by {v * 100:.0f} cm (a real body cannot do this: move the hand or foot to where it could really be, or turn the body)', v, v > .05)
                for sd in 'LR':
                    if r: e_, h_ = (float(np.linalg.norm((r['J'][x + sd] - r['J']['hip']) - (J[x + sd] - J['hip']))) for x in ('el', 'ha')); e_ > .16 and e_ > 2.2 * h_ and add(k, t, 'elbow', who, f'{who}: an elbow flips over between two frames, because the hand passes through the head or the body: send it round', e_, False)
                for sd in 'LR':
                    h = q['p'].get('hand' + sd)
                    if h is not None and not isinstance(h[0], str): N['grips'][1] += 1; m = float(np.linalg.norm(np.asarray(h, float) - J['ha' + sd])); N['grips'][0] += m < .07; m >= .07 and add(k, t, 'reach', who, f'{who}: the {"left" if sd == "L" else "right"} hand is asked to be {m * 100:.0f} cm further than the arm can reach', m, m > .25)
                    f_ = q['p'].get('foot' + sd)
                    if f_ is not None and not isinstance(f_[0], str): m = float(np.linalg.norm(np.asarray(f_, float) - J['fo' + sd])); m > .09 and add(k, t, 'legs', who, f'{who}: a foot is {m * 100:.0f} cm away from where it is asked to be (hip too high or too far)', m, m > .16)
                    if q['p'].get('grip' + sd) == 'hold' and not q['p'].get('held'): add(k, t, 'empty', who, f'{who}: a hand is closed as if holding something, but holds nothing', 1, False)
                for sd, d0 in q['aim'].items():
                    if r and sd in r['aim']: a_ = math.degrees(math.acos(cl(float(d0 @ r['aim'][sd]), -1, 1))); a_ > 40 and add(k, t, 'flips', who, f"{who}: what the {'left' if sd == 'L' else 'right'} hand holds flips to the other side of the body between two frames ({a_:.0f} degrees), because the angle asked for runs through the body: ask for an angle that points clear of it", a_ / 100, a_ > 70)
                hist.setdefault(w, []).append((u, J, q))
                if r:
                    R = r['J']; hipv = np.linalg.norm(R['hip'] - J['hip']); N['pops'][1] += 1; pop = hipv > .42 or max(np.linalg.norm((R[x] - R['hip']) - (J[x] - J['hip'])) for x in ('haL', 'haR', 'head')) > .60; N['pops'][0] += not pop; pop and add(k, t, 'jumps', who, f'{who} jumps from one pose or place to another between two frames', hipv + .3, False)
                    if q['legs'] and not q['p'].get('ride') and 'footL' in q['p']:
                        gy = min(J['foL'][1], J['foR'][1]); low = [sd for sd in 'LR' if J['fo' + sd][1] < gy + .012 and abs(R['fo' + sd][1] - J['fo' + sd][1]) < .004 and abs(gy - .05) < .06]
                        if low: sl = min(float(np.linalg.norm((R['fo' + sd] - J['fo' + sd])[[0, 2]])) for sd in low); N['ground'][1] += 1; ok = sl < .006; N['ground'][0] += ok; ok or add(k, t, 'slides', who, f'{who}: the standing foot slides {sl * FPS:.2f} m/s over the ground (use walk() or steps())', sl)
                x, y, rr = q['head']
                if rr > 24 and i < len(a):
                    N['faces'][1] += 1; bad = None
                    for w2, q2 in list(a.items())[i + 1:]:
                        x2, y2, r2 = q2['head']; (cx, cy), (hx_, hy_), bw = q2['body']
                        if w2[0] == w[0]: continue
                        if math.hypot(x - x2, y - y2) < (rr + r2) * .72: bad = f"{who}'s face is covered by {w2[0]}'s head"
                        else: v = V(hx_ - cx, hy_ - cy); s_ = cl(((x - cx) * v[0] + (y - cy) * v[1]) / (v @ v + 1e-6)); (math.hypot(x - cx - v[0] * s_, y - cy - v[1] * s_) < bw * .95 + rr * .25) and (bad := f"{who}'s face is covered by {w2[0]}'s body")
                    N['faces'][0] += not bad; cover.setdefault(w, []).append((bool(bad), t, bad, x, y, rr))
        for (i, who), v in heard.items():
            any(x for _, x in v) or v[0][0] > film.said[i][0] + .4 or add(k, v[0][0], 'speaker', who, f"line {i} is said by {who}, but nobody called {who} is in the picture: show them speaking (a person of your own gets 'is': '{who}' in the pose, then the mouth moves by itself); only somebody who is really elsewhere may be heard without being seen", 1, False)
        for w, L_ in cover.items():
            hid = [q for q in L_ if q[0]]; len(hid) > max(2, .30 * len(ts)) and add(k, hid[0][1], 'hidden', w[0], hid[0][2], len(hid)); off = [q for q in L_ if not (-.2 * q[5] < q[3] < W + .2 * q[5]) or q[4] < .2 * q[5]]; low = [q for q in L_ if abs(q[4] - _X.CAPTION_Y) < 60 + q[5] * .8 and 60 < q[3] < W - 60 and any(ws and ws[0][1] - .2 <= q[1] <= ws[-1][2] + .3 for _, _, ws in film.said)]
            len(off) > .6 * len(ts) and add(k, off[0][1], 'cut off', w[0], f"{w[0]}'s head is outside the picture for most of the shot", len(off), False); len(low) > .3 * len(ts) and add(k, low[0][1], 'caption', w[0], f"the caption (y about {_X.CAPTION_Y}) lies over {w[0]}'s face", len(low))
        for w, L_ in hist.items():
            # walking: the arm goes with the leg of the other side
            G_ = [(np.asarray(x[1]['foL']) - x[1]['foR'], np.asarray(x[1]['haL']) - x[1]['haR'], nrm_(np.array([math.sin(x[2]['p'].get('yaw', 0.)), 0, math.cos(x[2]['p'].get('yaw', 0.))]))) for x in L_]; fe, ha = (np.array([float(g[j] @ g[2]) for g in G_]) for j in (0, 1)); mv = float(np.linalg.norm((L_[-1][1]['hip'] - L_[0][1]['hip'])[[0, 2]]))
            if len(G_) >= 6 and mv > .5 and np.ptp(fe) > .3 and np.ptp(ha) > .15 and np.std(ha) > 1e-6 and float(np.corrcoef(fe, ha)[0, 1]) > .5: add(k, L_[0][0], 'gait', w[0], f"{w[0]} walks with the arm and the leg of the same side together: the left arm swings forward with the right foot (walk(...) does it by itself)", 1)
            if d < 1.3 or len(L_) < 6 or L_[0][2]['head'][2] < 26: continue
            m = max(float(np.linalg.norm((x[1][j] - x[1]['hip']) - (L_[0][1][j] - L_[0][1]['hip']))) for x in L_ for j in ('haL', 'haR', 'head', 'foL', 'foR')); m = max(m, max(float(np.linalg.norm(x[1]['hip'] - L_[0][1]['hip'])) for x in L_)); hd = max(float(np.linalg.norm(np.asarray(x[2]['p'].get('head', (0, 0, 0)))[:2] - np.asarray(L_[0][2]['p'].get('head', (0, 0, 0)))[:2])) for x in L_) ; fc = any(x[2]['p'].get('face') != L_[0][2]['p'].get('face') for x in L_); N['life'][1] += 1; ok = m > .03 or (hd > .06 and fc); N['life'][0] += ok; ok or add(k, L_[0][0] + film.start[k], 'stiff', w[0], f'{w[0]} hardly moves in this whole {d:.1f}s shot: give the body something to do (breath, weight, gesture, look)', 1 - m, d >= 1.8 and L_[0][2]['p'].get('face') != 'asleep')
    # the picture itself
    from PIL import Image
    small = lambda t: np.asarray(Image.fromarray(np.asarray(picture(film, t, 4).toarray())[::2, ::2, :3])).astype(float)
    for k, (d, _, _) in [(only, film.shots[only])]:
        for u in np.arange(.1, max(.15, d - .1), .5): t = float(film.start[k] + u); a = small(t); (a.mean() < 7) and u > .4 and add(k, t, 'black', '', 'the picture is black', 2); (a.reshape(-1, 3).std(0).mean() < 5) and .3 < u < d - .3 and add(k, t, 'blank', '', 'the picture is one flat colour', 2); (np.abs(small(min(t + .25, film.T - .01)) - a).mean() < .05) and add(k, t, 'frozen', '', 'nothing at all moves', 2)
    return F, N
def _cost(k):
    """Seconds one frame of shot k takes: one frame to warm up (what stands still is built once), then the middle of three."""
    film = _F; d = film.shots[k][0]; s = skia.Surface(W, H); c = []
    for u in (.05, .2, .5, .8): a = _time.time(); s.getCanvas().clear(0); film.frame(s.getCanvas(), float(film.start[k]) + d * u); s.makeImageSnapshot().encodeToData(skia.kJPEG, 97); c.append(_time.time() - a)
    return sum(c[1:]) / 3
def speed(film):
    """Measured with every core busy, like the real drawing."""
    global _F; _F = film; import multiprocessing as mp; n = os.cpu_count() or 2
    with mp.get_context('fork').Pool(n) as pool: C = pool.map(_cost, range(len(film.shots)), 1)
    M = [c * q[0] * FPS / n / 60 for c, q in zip(C, film.shots)]; return dict(minutes=round(sum(M), 1), shots=[dict(shot=film.names[k], frame=round(C[k], 2), minutes=round(M[k], 1)) for k in sorted(range(len(M)), key=lambda k: -M[k])])
def main(a):
    if SOLID: import solid; solid.on()  # everybody as a true solid, painted flat
    film = Film(a[1]); cmd = a[2]
    if cmd == 'shots':
        os.makedirs(a[3], exist_ok=True); only = a[4].split(',') if len(a) > 4 and a[4] else None
        for i, (d, fn, _) in enumerate(film.shots):
            if only and film.names[i] not in only: continue
            n = max(6, min(15, int(d * 3))); n = (n + 4) // 5 * 5 if n > 6 else 6; sheet(film, [float(film.start[i] + d * (j + .15) / n) for j in range(n)], f'{a[3]}/{i:02d}-{film.names[i]}.jpg', 5 if n > 6 else 6, 1900)
    elif cmd == 'sheet': n = int(a[4]); sheet(film, [film.T * (i + .5) / n for i in range(n)], a[3], int(a[5]) if len(a) > 5 else 8)
    elif cmd == 'look': sheet(film, [film.time(x) for x in a[4:]], a[3], min(3, len(a) - 4), 1500 if len(a) > 5 else 760)
    elif cmd == 'check': r = check(film, a[3]); print(json.dumps(dict(seconds=r['seconds'], measured=r['measured'], findings=len(r['findings']))))
    elif cmd == 'speed': print('SPEED ' + json.dumps(speed(film)))
    elif cmd == 'frames':
        part, parts = int(a[4]), int(a[5]); os.makedirs(a[3], exist_ok=True); s = skia.Surface(W, H)
        a_, b_ = map(int, os.environ.get('SPAN', f'0:{int(film.T * FPS)}').split(':'))  # SPAN=from:to draws only these frames
        for i in range(a_ + part, min(b_, int(film.T * FPS)), parts): s.getCanvas().clear(0); film.frame(s.getCanvas(), i / FPS); s.makeImageSnapshot().save(f'{a[3]}/f{i:05d}.jpg', skia.kJPEG, 97)
    elif cmd == 'score':
        import music; m = music.Mix(film.T); S = {}; [S.setdefault(n, float(film.start[i])) for i, n in enumerate(film.names)]; film.m.score(m, S, [(x, e) for x, e, _ in film.said]); music.finish(m, film.vo, {i: film.at.get(i, 0) for i in range(len(film.L))}, a[3])
    elif cmd == 'still': picture(film, film.time(a[4])).save(a[3], skia.kPNG)
    elif cmd == 'time': print(film.T)
    elif cmd == 'library': import library; library.save(film, a[1], a[3], json.load(open(a[4])) if len(a) > 4 and os.path.exists(a[4]) else None)
if __name__ == '__main__': import studio; studio.main(sys.argv)
