"""Puts the picture of a channel on the television of tvset.py: glass, scan lines, static, the typed number, and the light it throws into the room."""
import json, os
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
import ink as K
W, H = 720, 1280
def read(p):
    import OpenEXR
    c = OpenEXR.File(p).parts[0].channels; x = (c['RGB'] if 'RGB' in c else c['RGBA']).pixels[...,:3].astype(np.float32); return cv2.resize(x, (W,H), interpolation=cv2.INTER_CUBIC) if x.shape[1] != W else x
def snow(f, w, h, a=1.0):
    """What a real television shows between stations."""
    g = np.random.default_rng(f*31); s = max(2, int(w/210)); n = cv2.resize(g.random((h//s+1, w//(s*2)+1)).astype(np.float32), (w,h), interpolation=cv2.INTER_NEAREST); y = np.arange(h)[:,None]/h; bar = .75+.35*np.sin((y*2.3+f*.21)*6.283); return np.clip(np.repeat((n**1.3*bar)[...,None], 3, 2)*np.array([.88,.95,1.05], np.float32), 0, 1).astype(np.float32)
class Screen:
    def __init__(s, src): s.src = src; s.c = {}; p = f'{src}/screen.json'; s.at = json.load(open(p)) if os.path.exists(p) else {}
    def room(s, k):
        if k not in s.c:
            if len(s.c) > 6: s.c.pop(next(iter(s.c)))
            s.c[k] = (read(f'{s.src}/{k}-A.exr'), read(f'{s.src}/{k}-B.exr'))
        return s.c[k]
    def show(s, x, rm, f, eye):
        k, typed, noise, _ = rm
        if k not in s.at or not os.path.exists(f'{s.src}/{k}-B.exr'): return x       # a quick look, without the room
        (x0,y0),(x1,y1) = s.at[k]['box']; w = x1-x0; sc = min(1, w/W); u = min(1, max(0, (y1-y0-380)/900)); cy = eye+(H/2-eye)*sc**4 if sc < 1 else H/2; M = np.float32([[sc,0,(x0+x1)/2-W/2*sc],[0,sc,(y0+y1)/2-cy*sc]])
        p = snow(f, W, H) if noise else cv2.warpAffine(x.astype(np.float32), M, (W,H), flags=cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE)
        if typed:
            im = Image.new('L', (W,H), 0); F = ImageFont.truetype(K.FONT['bangers'], int(.20*w)); ImageDraw.Draw(im).text((x1-.07*w, y0+.07*w), typed, font=F, fill=255, anchor='rt'); g = np.asarray(im).astype(np.float32)/255; e = cv2.dilate(g, np.ones((7,7))); p = p*(1-e[...,None]*.85); p = np.clip(p+cv2.GaussianBlur(g, (0,0), 9)[...,None]*np.array([.05,.55,.12], np.float32), 0, 1); p = p*(1-g[...,None])+np.array([.45,1,.50], np.float32)*g[...,None]
        tv = 1-u; ln = 1-.16*tv*(.5+.5*np.cos(np.arange(H)[:,None,None]*2.1)); m = np.zeros((H,W), np.uint8); cv2.fillPoly(m, [np.round(np.array(s.at[k]['edge'])*16).astype(np.int32)], 255, cv2.LINE_AA, 4); m = (m/255.).astype(np.float32); soft = cv2.GaussianBlur(m, (0,0), 9*tv+.1); m = (m*np.clip(soft*2-.9, 0, 1)**(.6*tv) if tv > .02 else m)[...,None]
        A, B = s.room(k); q = p[max(0,int(y0)):max(1,int(min(H,y1))), max(0,int(x0)):max(1,int(min(W,x1)))]; c = (q**2.2).mean((0,1))*2.4+.04; r = A+B*c*(1+.03*np.sin(f*2.3)); r = np.clip(1-np.exp(-r*1.7), 0, 1)**(1/2.2); glow = cv2.GaussianBlur(cv2.resize(p*m, (W//8,H//8), interpolation=cv2.INTER_AREA), (0,0), 7); glow = cv2.resize(glow, (W,H))*.20*tv
        p = p*ln; o = r*(1-m*.72)+glow*(1-m); return 1-(1-o)*(1-p*m) if tv > .02 else p*m+o*(1-m)
