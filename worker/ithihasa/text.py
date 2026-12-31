"""On-screen text, the same as Guru Tales (src/render/story/overlay.ts): Cinzel captions with a gold pill on the spoken word, an italic title, name cards."""
import os, re
from core import *
CREAM, GOLD, INK = '#f6e7c4', '#e8b84a', '#1d130c'; _d = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fonts'); FACES = {k: skia.Typeface.MakeFromFile(os.path.join(_d, f)) for k, f in (('title', 'Cinzel-600.ttf'), ('italic', 'CormorantGaramond-Italic-600.ttf'), ('big', 'Almendra-Bold.ttf'), ('digits', 'Bevan-Regular.ttf'))}
def font(k, s): f = skia.Font(FACES[k], s); f.setEdging(skia.Font.Edging.kAntiAlias); f.setSubpixel(True); return f
def put(c, s, x, y, f, col, a=1., blur=0, sp=0., mid=False):
    ws = [f.measureText(q) + sp for q in s] if sp else [f.measureText(s)]; x -= (sum(ws) - sp) / 2 if mid else 0
    for q, w in (zip(s, ws) if sp else ((s, ws[0]),)): blur and [c.drawString(q, x, y + 3, f, paint('#120a06', .8 * a, blur=b)) for b in (blur * .5, blur * .22)]; c.drawString(q, x, y, f, paint(col, a)); x += w
def rule(c, y, w, a): [c.drawLine(W / 2 + k * 14, y, W / 2 + k * w, y, paint(GOLD, .8 * a, stroke=3)) for k in (-1, 1)]; p = skia.Path(); p.moveTo(W / 2, y - 7); p.lineTo(W / 2 + 7, y); p.lineTo(W / 2, y + 7); p.lineTo(W / 2 - 7, y); p.close(); c.drawPath(p, paint(GOLD, a))
def phrases(ws):
    out, cur, n = [], [], 0
    for w in ws:
        l = len(w[0]) + 1
        if cur and (n + l > 24 or len(cur) >= 5): out.append(cur); cur, n = [], 0
        cur.append(w); n += l
        if re.search(r'[.!?;:,—]$', w[0]) and len(cur) >= 2: out.append(cur); cur, n = [], 0
    if cur: out.append(cur)
    return out
CAPTION_Y = 965 if WIDE else 1600
def caption(c, words, t, y=CAPTION_Y):
    """words: (text, start, end) in film time."""
    ph = phrases(words); i = next((i for i, p in enumerate(ph) if t < p[-1][2] + .15), len(ph) - 1); p = ph[i]
    if t < p[0][1] - .35: return
    a = cl((t - (p[0][1] - .35)) / .2) * (cl((p[-1][2] + .6 - t) / .2) if i == len(ph) - 1 else 1)
    if a <= 0: return
    s = 46 if WIDE else 54; f = font('title', s); tot = lambda: sum(f.measureText(w[0]) for w in p) + 18 * (len(p) - 1)
    while tot() > (1300 if WIDE else 880) and s > 30: s -= 2; f = font('title', s)
    x = W / 2 - tot() / 2
    on = max((i for i, w in enumerate(p) if t >= w[1] - .03), default=-1)
    for i, w in enumerate(p):
        ww = f.measureText(w[0])
        if i == on and t < w[2] + .12: c.drawRoundRect(skia.Rect.MakeXYWH(x - 12, y - s * .58, ww + 24, s * 1.12), s * .42, s * .42, paint(GOLD, .97 * a)); put(c, w[0], x, y + s * .33, f, INK, a)
        else: put(c, w[0], x, y + s * .33, f, CREAM, a, 14)
        x += ww + 18
def title(c, lines, a, y=190 if WIDE else 300, s=92):
    if a <= 0: return
    [put(c, l, W / 2, y + i * s * 1.0, font('italic', s), CREAM, a, 22, mid=True) for i, l in enumerate(lines)]; rule(c, y + (len(lines) - 1) * s + max(40, s * .38), 200, a)
def proper(s):
    """'ARJUNA' or 'arjuna' -> 'Arjuna'; what is already written the ordinary way stays."""
    small = {'of', 'the', 'and', 'in', 'a', 'to', 'who', "king's", 'his', 'her'}
    if s != s.upper() and s != s.lower(): return s
    return ' '.join(w if i and w in small else w[:1].upper() + w[1:] for i, w in enumerate(s.lower().split(' ')))
def name(c, s, a, y=150 if WIDE else 330):
    """Who this is, at the top: 'Arjuna', written like a name (never in capitals)."""
    if a > 0: put(c, proper(s), W / 2, y + 6, font('italic', 104 if WIDE else 100), CREAM, a, 20, 0, True); rule(c, y + 46, 130, a)
def where(c, s, a, y=150 if WIDE else 330):
    """Where or when we are, at the top in the middle, in CAPITALS: 'KURUKSHETRA', 'THE SEVENTEENTH DAY', 'MANY YEARS EARLIER'. Two lines with a list. Never together with a name."""
    if a <= 0: return
    L = [s] if isinstance(s, str) else list(s); q = 62
    while max(font('title', q).measureText(l.upper()) + 10 * len(l) for l in L) > W * (.80 if WIDE else .88) and q > 30: q -= 2
    [put(c, l.upper(), W / 2, y + i * q * 1.25, font('title', q if i == 0 else q * .8), CREAM if i == 0 else '#ffdf8a', a, 20, 10, True) for i, l in enumerate(L)]; rule(c, y + (len(L) - 1) * q * 1.25 + 40, 190, a)
def note(c, s, a, right=False):
    """Any other caption ('Years later', 'Our own picture'): the same as where(), at the top. Nobody sees a corner."""
    where(c, s, a)
def episode(c, series, n, lines, a, t=0., y=None):
    """The title card of a weekly episode, over its wordless opening: the series and the number, and under them the title in big letters. lines: one or two short lines; a: 0..1 fades it; t lets it breathe."""
    if a <= 0: return
    s = min(190. if len(lines) == 1 else 150., min(190. * (W - 260) / max(1., font('italic', 190).measureText(l)) for l in lines)); y = y or H * (.27 if len(lines) == 1 else .22); k = 1.03 - .03 * ease(t, 0, 1.4) + .010 * t
    c.save(); c.translate(W / 2, H * .24); c.scale(k, k); c.translate(-W / 2, -H * .24); c.drawOval(skia.Rect.MakeLTRB(W * .10, -H * .10, W * .90, y + (len(lines) - 1) * s + H * .10), paint('#0c1a24', .30 * a, blur=110)); put(c, f'{series.upper()}   \u00b7   EPISODE {n}', W / 2, y - s * .98, font('title', 54), '#ffdf8a', a, 18, 10, True); title(c, lines, a, y=y, s=s); c.restore()
def _runs(s, q):
    """Letters in the big face, digits in one where 1 cannot be read as I: [(text, font, width)]."""
    out = []
    for z in re.findall(r'\d+|\D+', s): g = font('digits' if z[0].isdigit() else 'big', q); g.setEmbolden(not z[0].isdigit()); out.append((z, g, g.measureText(z)))
    return out
def cover(c, lines, at='left', key='', tag='', size=None, tilt=-3., col=CREAM, keycol='#ffc62e'):
    """The big lettering of a THUMBNAIL (never used inside a film). lines: one to three lines, one or two words each, four words in all; at: left, right, top, bottom,
    'top left', 'bottom right' ... or centre (the part of the picture that is kept free for it); key: the word in gold, set larger; tag: tiny line above, e.g. 'MAHABHARATA 1'. It sizes itself and stays clear of the corner
    where YouTube puts the length, and of the strip at the bottom of a Short that the app covers."""
    lines = [l.upper() for l in lines]; keyed = lambda l: bool(key) and key.upper() in l; M = 64 if WIDE else 70
    hx, vy = next((q for q in ('left', 'right') if q in at), ''), next((q for q in ('top', 'bottom') if q in at), '')
    bw, bh = ((W * (.54 if hx else .84), H * (.40 if vy else .74)) if WIDE else (W - 2 * M, H * .30))
    f = lambda q, l: _runs(l, q * (1.32 if keyed(l) else 1.)); wide = lambda q: max(sum(z[2] for z in f(q, l)) for l in lines); tall = lambda q: sum(q * (1.12 if keyed(l) else .86) for l in lines)
    s = size or 330.
    while (wide(s) > bw or tall(s) > bh) and s > 40: s -= 4
    h = tall(s); cx = {'left': M + wide(s) / 2, 'right': W - M - wide(s) / 2}.get(hx, W / 2); y = {'top': H * (.06 if WIDE else .10), 'bottom': H * (.93 if WIDE else .76) - h}.get(vy, (H - h) / 2) + (s * .22 if tag else 0)
    c.save(); c.translate(cx, y + h / 2); c.rotate(tilt); c.translate(-cx, -(y + h / 2)); L = []
    for l in lines: q = s * (1.12 if keyed(l) else .86); g = f(s, l); L.append((g, sum(z[2] for z in g), y + q * .84, keyed(l))); y += q
    def lay(p, dx=0., dy=0.):
        for g, w, b, k in L:
            x = cx - w / 2 + dx
            for z, fo, v in g: c.drawString(z, x, b + dy, fo, p(b, k)); x += v
    lay(lambda b, k: paint('#120608', .55, blur=s * .05), s * .035, s * .055); lay(lambda b, k: paint('#1a0a10', 1, stroke=s * .20))
    lay(lambda b, k: paint(shader=lin((0, b - s * .8), (0, b + s * .05), (0, '#fff6b8' if k else '#ffffff'), (.55, keycol if k else col), (1, '#f08a1e' if k else '#e8cf9a'))))
    if tag: g = font('title', max(34., s * .17)); q = tag.upper(); w = sum(g.measureText(z) + 5 for z in q); b = L[0][2] - s * (.98 if L[0][3] else .78) - 6; put(c, q, cx, b, g, '#ffe6a0', 1, 16, 5, True)
    c.restore()
