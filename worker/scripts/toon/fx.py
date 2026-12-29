"""Draws the comic layer over the rendered frames: sky, ink, colour, drawn words, captions, static between channels and each channel's name card."""
import os, sys, json, math
import numpy as np, cv2
import ink as K
from ink import *
SERIF = next((p for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf','/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf') if os.path.exists(p)), None)
MONO = next((p for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf',) if os.path.exists(p)), SERIF)
if SERIF: K.FONT['serif'] = SERIF; K.FONT['mono'] = MONO
COL = {'yellow': YE, 'red': RE, 'cyan': CY, 'green': GR, 'white': WH}
hx = lambda h: np.array([int(h[i:i+2], 16)/255 for i in (1,3,5)], np.float32)
SKY = {'day': ('grad','#1a8cf2','#c0f2f2'), 'dusk': ('grad','#db291f','#ffc238'), 'night': ('grad','#0a0f33','#24407a'), 'deep': ('grad','#0f4dd9','#8ce0ff'), 'rays_yellow': ('rays','#ffcc1f','#ff850f'), 'rays_red': ('rays','#fa5938','#cc2929'), 'rays_blue': ('rays','#2eb4f5','#1470cf'), 'rays_green': ('rays','#8fd64a','#3fa03c'), 'dark': ('grad','#14182e','#2a2f55')}
def sky(name, f):
    kind, a, b = SKY.get(name or 'dark', SKY['dark']); return rays(f, 360, 560, hx(a), hx(b)) if kind == 'rays' else grad(hx(a), hx(b))
_ident = {}
def ident(ch):
    """The channel's name card, in that channel's own lettering: look = documentary | sale | court | news | cartoon | horror | tape."""
    k = json.dumps(ch, sort_keys=True)
    if k in _ident: return _ident[k]
    S = 2; no, name, look = f"CH {ch['no']}", ch['name'], ch.get('look', 'tape'); P = {'documentary': ('serif', None, '#f6efdc', 40), 'sale': ('lucky', '#e8231c', '#ffe23c', 54), 'court': ('serif', '#3a1c0e', '#f2c75c', 40), 'news': ('bangers', '#0d49b8', '#ffffff', 54), 'cartoon': ('lucky', '#ffffff', '#ff5a1f', 52), 'horror': ('bangers', '#0b0b10', '#e3261b', 58), 'tape': ('mono', '#10131f', '#7dff8a', 38)}
    font, bg, fg, size = P.get(look, P['tape']); F = lambda s: ImageFont.truetype(K.FONT.get(font, K.FONT['bangers']), int(s*S)); big = F(size)
    while big.getlength(name) > 560*S: size -= 2; big = F(size)
    sm = F(size*.62); w = int(max(big.getlength(name), sm.getlength(no))+64*S); h = int(size*2.35*S); im = Image.new('RGBA', (w+20*S, h+20*S), (0,0,0,0)); d = ImageDraw.Draw(im); m = 10*S; rgb = lambda c: tuple(int(c[i:i+2], 16) for i in (1,3,5))+(255,)
    if bg:
        if look == 'sale': pts = []; n = 26; [pts.append((m+w/2+(w/2+m*.9)*(1 if i%2 else .93)*math.cos(math.pi*i/n), m+h/2+(h/2+m*.9)*(1 if i%2 else .84)*math.sin(math.pi*i/n))) for i in range(2*n)]; d.polygon(pts, fill=rgb('#10081e')); d.polygon([(m+w/2+(x-m-w/2)*.965, m+h/2+(y-m-h/2)*.93) for x, y in pts], fill=rgb(bg))
        else: d.rounded_rectangle([m-5*S,m-5*S,m+w+5*S,m+h+5*S], 0 if look in ('news','tape') else 14*S, fill=(12,8,30,255)); d.rounded_rectangle([m,m,m+w,m+h], 0 if look in ('news','tape') else 11*S, fill=rgb(bg)); look == 'court' and d.rounded_rectangle([m+7*S,m+7*S,m+w-7*S,m+h-7*S], 7*S, outline=rgb(fg), width=2*S)
    stroke = 0 if bg else 4*S; d.text((m+w/2, m+h*.27), no, font=sm, fill=rgb(fg), anchor='mm', stroke_width=stroke, stroke_fill=(12,8,30,255)); d.text((m+w/2, m+h*.67), name, font=big, fill=rgb(fg), anchor='mm', stroke_width=stroke, stroke_fill=(12,8,30,255))
    if look == 'documentary': d.line([m+w*.2, m+h*.42, m+w*.8, m+h*.42], fill=rgb(fg), width=2*S)
    if look == 'news': d.rectangle([m, m+h-7*S, m+w, m+h], fill=rgb('#ff3b28'))
    _ident[k] = np.asarray(im.resize((im.width//S, im.height//S), Image.LANCZOS)).astype(np.float32)/255; return _ident[k]
def paste(x, l, cx, cy, sc=1.0, alpha=1.0):
    if sc != 1: l = cv2.resize(l, None, fx=sc, fy=sc)
    h, w = l.shape[:2]; x0, y0 = int(cx-w/2), int(cy-h/2); a0, b0 = max(0,-x0), max(0,-y0); l = l[b0:b0+H-max(0,y0), a0:a0+W-max(0,x0)]; x0, y0 = max(0,x0), max(0,y0); h, w = l.shape[:2]
    if h > 0 and w > 0: a = l[...,3:]*alpha; x[y0:y0+h,x0:x0+w] = x[y0:y0+h,x0:x0+w]*(1-a)+l[...,:3]*a
    return x
def captions(tl):
    """Two to four words at a time, exactly when they are said."""
    out = []
    for id, l in tl['lines'].items():
        cur = []
        for i, (w, a, b) in enumerate(l['words']):
            cur.append((w, a, b)); txt = ' '.join(q[0] for q in cur); nxt = l['words'][i+1][0] if i+1 < len(l['words']) else ''
            if not nxt or w[-1] in '.,!?:;' or len(txt)+1+len(nxt) > 19: out.append([l['t']+cur[0][1], l['t']+cur[-1][2], txt.upper()]); cur = []
    out.sort()
    for i, c in enumerate(out): c[1] = min(out[i+1][0] if i+1 < len(out) else 1e9, c[1]+.35)
    return out
class Layer:
    def __init__(s, ep, tl, fx, src): s.ep, s.tl, s.src = ep, tl, src; s.fx = [e for e in fx if e['k'] not in ('sfx','music')]; s.caps = captions(tl); s.ch = {c['no']: c for c in ep['channels']}; s.byid = {q['id']: q for q in ep['shots']}; s.F = lambda t: int(round(1+t*24))
    def file(s, f):
        a = max(s.F(q['t0']) for q in s.tl['shots'] if s.F(q['t0']) <= f)
        for q in [f]+[f-i for i in range(1,6) if f-i >= a]+[f+i for i in range(1,6)]:
            p = f'{s.src}/{q:04d}.exr'
            if os.path.exists(p): return p
    def frame(s, f, bare=False):
        t = (f-1)/24; i = max(j for j, q in enumerate(s.tl['shots']) if s.F(q['t0']) <= f); q = s.tl['shots'][i]; shot = s.byid[q['id']]; ch = s.ch[q['ch']]; p = s.file(f)
        if not p: return None
        d = load(p); x = grade(d, f, 1); e, z = K.ink(d); zz = pick(d, 'Depth'); zz = zz[...,0] if zz.ndim == 3 else zz; zz = cv2.resize(zz.astype(np.float32), (W,H)); sk = cv2.GaussianBlur((zz > 1000).astype(np.float32), (0,0), 1)[...,None]
        if sk.max() > .01: x = x*(1-sk)+sky(shot.get('sky') or ch.get('sky'), f)*sk
        x = x*(1-e[...,None])+np.array([.03,.015,.09], np.float32)*e[...,None]
        if bare: return x
        for k2, sg in ((i,1),(i+1,-1)):       # whip pans: the blur runs over the cut
            if 0 < k2 < len(s.tl['shots']) and not s.tl['shots'][k2]['flip']:
                wv = s.byid[s.tl['shots'][k2]['id']].get('whip'); o = f-s.F(s.tl['shots'][k2]['t0'])
                if wv and -4 <= o <= 3: g = {-4:.2,-3:.4,-2:.7,-1:1,0:1,1:.7,2:.4,3:.15}[o]; x = smear(x, wv[0]*85*g, wv[1]*85*g)
        mine = [v for v in s.fx if v['shot'] == q['id']]
        for v in mine:
            k, u = f-s.F(v['t']), t-v['t']; cx, cy = v.get('x',360), v.get('y',560)
            if v['k'] == 'focus' and v['t'] <= t < v['b']: g = min(1, (t-v['t'])*6, (v['b']-t)*8); x = radial(x, cx, cy, int(14+44*v['strong']), f//2, (255,250,225) if (f//2)%2 else (190,240,255), .36, v['strong']*g, .008)
            if v['k'] == 'rush' and v['t'] <= t < v['b']: x = vlines(x, 18, f, a=.5, x0=0, x1=150); x = vlines(x, 18, f+999, a=.5, x0=570, x1=W)
        for v in mine:
            k = f-s.F(v['t']); cx, cy = v.get('x',360), v.get('y',560)
            if v['k'] == 'impact' and 0 <= k < v['n']: x = K.impact(e, x, v['kind'] if k else {'bw':'inv'}.get(v['kind'], v['kind']) if v['n'] > 1 else v['kind'], f if k == 0 else 77, cx, cy)
            if v['k'] == 'burst' and 0 <= k < max(2, v['dur']*24): x = starburst(x, cx, cy, v['r']*(1-.06*k), int(cx)+k//2)
            if v['k'] == 'sparks' and 0 <= k < 8: x = sparks(x, cx, cy, -90, 72, v['n'], 120+44*k, int(cx)+k)
        for j, v in enumerate(mine):
            if v['k'] != 'word': continue
            k = f-s.F(v['t']); u = (f-1)/24-v['t']
            if k < 0 or u >= v['dur']: continue
            sh = v['shake']; rs = v['rise']*u; sc = [2.0,.86,1.12,.97][k] if k < 4 and not v['small'] else [.6,1.15,.97][k] if k < 3 else 1
            wd = min(v['w'], 690); half = wd/2+8; px = min(max(v['x'], half), W-half); py = min(max(v['y'], 90), 1190); x = word(x, f"{v['text']}|{v['colour']}|{v['small']}", v['text'], px+sh*math.sin(f*2.9), py-rs+sh*.6*math.cos(f*3.7), wd, COL.get(v['colour'], YE), sc=sc, rot=v['tilt']+(sh*.15*math.sin(f*2.1)), alpha=min(1, (v['dur']-u)*7), jit=.6 if v['small'] else .8, seed=len(v['text'])+j%3, font='lucky' if v['small'] else 'bangers', size=90 if v['small'] else 170)
        for a, b, txt in s.caps:
            if a-.02 <= t < b: ag = f-int(math.ceil((a-.02)*24+1)); x = paste(x, capbox(txt), W/2, 1010, [1.10,1.04,1.0][min(2, max(0, ag))]); break
        c0 = max([w['t0'] for w in s.tl['shots'][:i+1] if w['flip']] or [None], key=lambda v: v or 0)
        first = c0 is None; a = (t-(c0 or 0))-(.9 if first else .20)      # the hook goes first, then the first name card
        if 0 <= a < 1.75: k = int(a*24); x = paste(x, ident(ch), W/2 if ch.get('look') != 'tape' else 200, 150, [1.25,.95,1.03][k] if k < 3 else 1, min(1, (1.75-a)*6))
        for w in s.tl['shots']:
            if w['flip']:
                k = f-s.F(w['t0'])
                if -4 <= k < 0: x = glitch(x, f, (k+5)/4)
                if 0 <= k < 7: x = static(x, f, (1,1,1,.92,.75,.5,.28)[k])
                if 7 <= k < 9: x = glitch(x, f, .35)
        k = f-s.tl['frames']
        if k > -3: x = static(x, f, (.6,.85,1)[max(0, min(2, k+2))]) if s.ep.get('end') == 'static' else x
        vg = 1-.22*np.clip((np.hypot((np.arange(W)[None]-360)/460, (np.arange(H)[:,None]-640)/800)-.8)/.7, 0, 1)[...,None]; return (np.clip(x*vg, 0, 1)*255).astype(np.uint8)
