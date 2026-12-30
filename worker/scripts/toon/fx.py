"""Draws the comic layer over the rendered frames: sky, ink, colour, drawn words, captions, static between channels and each channel's name card."""
import os, sys, json, math
import numpy as np, cv2
import ink as K
import screen
from timeline import room
import tvset as TV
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
    """The channel's card, in that channel's own lettering: CHANNEL 64 over the kind of show. look = documentary | sale | court | news | cartoon | horror | tape."""
    k = json.dumps(ch, sort_keys=True)
    if k in _ident: return _ident[k]
    S = 2; no, name, look = f"CHANNEL {ch['no']}", ch['name'].upper(), ch.get('look', 'tape'); P = {'documentary': ('serif', '#123a22', '#fff3cf', '#ffd35a'), 'sale': ('lucky', '#e8231c', '#ffffff', '#ffe23c'), 'court': ('serif', '#3a1c0e', '#fff1d2', '#f2c75c'), 'news': ('bangers', '#0d49b8', '#ffffff', '#ffe04a'), 'cartoon': ('lucky', '#ffffff', '#ff5a1f', '#1470cf'), 'horror': ('bangers', '#0b0b10', '#ffffff', '#ff3a30'), 'tape': ('mono', '#10131f', '#d8ffe0', '#7dff8a')}
    font, bg, fg, hot = P.get(look, P['tape']); F = lambda s: ImageFont.truetype(K.FONT.get(font, K.FONT['bangers']), int(s*S)); fit = lambda t, z, w: next(q for q in (F(z-i) for i in range(0, z-12)) if q.getlength(t) <= w*S)
    big = fit(no, 104, 560); sm = fit(name, 58, 560); w = int(max(big.getlength(no), sm.getlength(name))+60*S); hb, hs = big.size, sm.size; h = int(hb*1.02+hs*1.25+22*S); m = 14*S; im = Image.new('RGBA', (w+2*m, h+2*m), (0,0,0,0)); d = ImageDraw.Draw(im); rgb = lambda c: tuple(int(c[i:i+2], 16) for i in (1,3,5))+(255,); r = 0 if look in ('news','tape') else 18*S; dk = (12,8,30,255)
    d.rounded_rectangle([m-1*S,m+2*S,m+w+9*S,m+h+10*S], r, fill=dk); d.rounded_rectangle([m-6*S,m-6*S,m+w+6*S,m+h+6*S], r and r+4*S, fill=dk); d.rounded_rectangle([m,m,m+w,m+h], r, fill=rgb(bg))
    if look in ('documentary','court','sale'): d.rounded_rectangle([m+6*S,m+6*S,m+w-6*S,m+h-6*S], 13*S, outline=rgb(hot), width=2*S)
    y1 = m+int(hb*.60)+4*S; y2 = m+h-int(hs*.66)-8*S; d.text((m+w/2, y1), no, font=big, fill=rgb(hot), anchor='mm', stroke_width=3*S, stroke_fill=dk)
    if look == 'news': d.rectangle([m, y2-int(hs*.62), m+w, m+h], fill=rgb('#e3261b'))
    d.text((m+w/2, y2), name, font=sm, fill=rgb(fg), anchor='mm', stroke_width=2*S, stroke_fill=dk)
    _ident[k] = np.asarray(im.resize((im.width//S, im.height//S), Image.LANCZOS)).astype(np.float32)/255; return _ident[k]
BIG, SMALL = 3.2, .50      # the card fills the top for that many seconds, then goes to the corner and stays there
def card(x, ch, u):
    """u = seconds since we are inside this channel."""
    if u < 0: return x
    l = ident(ch); h, w = l.shape[:2]; k = int(u*24); g = min(1, max(0, (u-BIG)/.35)); g = g*g*(3-2*g); sc = ([1.35,.94,1.04][k] if k < 3 else 1)*(1-g)+SMALL*g; return paste(x, l, 360*(1-g)+(18+w*SMALL/2)*g, 186*(1-g)+(96+h*SMALL/2)*g, sc)
def finder(x, f, t):
    """What a camera sees in its own viewfinder: corners, a red dot, the time."""
    im = Image.new('RGBA', (W,H), (0,0,0,0)); d = ImageDraw.Draw(im); c = (255,255,255,235); a, b, q, z = 34, 338, 90, 7; B = 960
    for px, sx in ((a,1),(W-a,-1)):
        for py, sy in ((b,1),(B,-1)): d.line([px,py,px+sx*q,py], fill=(12,8,30,255), width=z+6); d.line([px,py,px,py+sy*q], fill=(12,8,30,255), width=z+6); d.line([px,py,px+sx*q,py], fill=c, width=z); d.line([px,py,px,py+sy*q], fill=c, width=z)
    if (f//9)%2 == 0: d.ellipse([58,360,92,394], fill=(255,40,40,255), outline=(12,8,30,255), width=4)
    F = ImageFont.truetype(K.FONT['bangers'], 46); d.text((104,377), 'REC', font=F, fill=c, anchor='lm', stroke_width=4, stroke_fill=(12,8,30,255)); d.text((W-58,377), f'00:{int(t)%60:02d}:{f%24:02d}', font=F, fill=c, anchor='rm', stroke_width=4, stroke_fill=(12,8,30,255)); d.line([345,640,375,640], fill=c, width=3); d.line([360,625,360,655], fill=c, width=3)
    l = np.asarray(im).astype(np.float32)/255; return x*(1-l[...,3:])+l[...,:3]*l[...,3:]
_ban = {}
def banner(x, top, text, u, left):
    """The strip under the news: a red tab and the headline."""
    k = (top, text)
    if k not in _ban:
        im = Image.new('RGBA', (W,150), (0,0,0,0)); d = ImageDraw.Draw(im); f1 = ImageFont.truetype(K.FONT['bangers'], 40); z = 62
        while ImageFont.truetype(K.FONT['bangers'], z).getlength(text) > W-60: z -= 2
        d.rectangle([0,48,W,140], fill=(12,8,30,255)); d.rectangle([0,55,W,133], fill=(250,250,255,255)); w = f1.getlength(top); d.rectangle([0,0,w+52,58], fill=(12,8,30,255)); d.rectangle([0,6,w+45,55], fill=(228,30,26,255)); d.text((22,31), top, font=f1, fill=(255,255,255,255), anchor='lm'); d.text((W/2,95), text, font=ImageFont.truetype(K.FONT['bangers'], z), fill=(12,20,60,255), anchor='mm'); _ban[k] = np.asarray(im).astype(np.float32)/255
    g = 1-(1-min(1, u/.22))**3; return paste(x, _ban[k], W/2-(1-g)*W, 866)
def paste(x, l, cx, cy, sc=1.0, alpha=1.0):
    if abs(sc-1) > 1e-3: l = cv2.resize(l, None, fx=sc, fy=sc, interpolation=cv2.INTER_AREA if sc < 1 else cv2.INTER_LINEAR)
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
    def __init__(s, ep, tl, fx, src): s.ep, s.tl, s.src = ep, tl, src; s.fx = [e for e in fx if e['k'] not in ('sfx','music')]; s.caps = captions(tl); s.ch = {c['no']: c for c in ep['channels']}; s.byid = {q['id']: q for q in ep['shots']}; s.F = lambda t: int(round(1+t*24)); s.set = screen.Screen(f'{os.path.dirname(src)}/room')
    def file(s, f):
        a = max(s.F(q['t0']) for q in s.tl['shots'] if s.F(q['t0']) <= f)
        for q in [f]+[f-i for i in range(1,6) if f-i >= a]+[f+i for i in range(1,6)]+[f-i for i in range(6,25) if f-i >= a]:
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
        for v in mine:
            if v['k'] == 'finder' and v['t'] <= t < v['b']: x = finder(x, f, t)
            if v['k'] == 'banner' and v['t'] <= t < v['b']: x = banner(x, v['top'], v['text'], t-v['t'], v['b']-t)
        j = max(j for j in range(i+1) if j == 0 or s.tl['shots'][j]['flip']); a = s.F(s.tl['shots'][j]['t0'])+(TV.HOLD+TV.ZOOM if j == 0 else TV.IN)-6; rm = room(s.tl, f)
        x = card(x, ch, (f-a)/24)
        vg = 1-.22*np.clip((np.hypot((np.arange(W)[None]-360)/460, (np.arange(H)[:,None]-640)/800)-.8)/.7, 0, 1)[...,None]; x = np.clip(x*vg, 0, 1)
        if rm: x = s.set.show(x, rm, f, ch.get('eye', 600))
        return (np.clip(x, 0, 1)*255).astype(np.uint8)
