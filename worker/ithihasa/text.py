"""On-screen text, the same as Guru Tales (src/render/story/overlay.ts): Cinzel captions with a gold pill on the spoken word, an italic title, name cards."""
import os, re
from core import *
CREAM, GOLD, INK = '#f6e7c4', '#e8b84a', '#1d130c'; _d = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fonts'); FACES = {k: skia.Typeface.MakeFromFile(os.path.join(_d, f)) for k, f in (('title', 'Cinzel-600.ttf'), ('italic', 'CormorantGaramond-Italic-600.ttf'))}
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
def name(c, s, a, y=150 if WIDE else 330):
    if a > 0: put(c, s.upper(), W / 2, y, font('title', 60), CREAM, a, 18, 10, True); rule(c, y + 38, 130, a)
def note(c, s, a, right=False):
    """A small quiet line in a lower corner: a jump in time ('Years later'), or an honest 'Our own picture'."""
    f = font('italic', 40 if WIDE else 44); w = f.measureText(s); put(c, s, (W - 70 - w / 2) if right else 70 + w / 2, CAPTION_Y + (75 if WIDE else 150), f, CREAM, .92 * a, 9, 0, True)
def episode(c, series, n, lines, a, t=0., y=None):
    """The title card of a weekly episode, over its wordless opening: the series and the number, and under them the title in big letters. lines: one or two short lines; a: 0..1 fades it; t lets it breathe."""
    if a <= 0: return
    s = min(190. if len(lines) == 1 else 150., min(190. * (W - 260) / max(1., font('italic', 190).measureText(l)) for l in lines)); y = y or H * (.27 if len(lines) == 1 else .22); k = 1.03 - .03 * ease(t, 0, 1.4) + .010 * t
    c.save(); c.translate(W / 2, H * .24); c.scale(k, k); c.translate(-W / 2, -H * .24); c.drawOval(skia.Rect.MakeLTRB(W * .10, -H * .10, W * .90, y + (len(lines) - 1) * s + H * .10), paint('#0c1a24', .30 * a, blur=110)); put(c, f'{series.upper()}   \u00b7   EPISODE {n}', W / 2, y - s * .98, font('title', 54), '#ffdf8a', a, 18, 10, True); title(c, lines, a, y=y, s=s); c.restore()
