#!/usr/bin/env python3
"""
Scores a film (render/katha): one steady South Indian drum groove from the first beat to the last, a melody in the drum's own
rhythm, extra weight on the hits, and a smooth urumi groan for the big moments.  usage: score.py plan.json sounds_dir out.wav

The owner's rules, built in: the beat never changes, stops or adds a fill; scenes only add or remove players; every stroke and
note sits on one grid (thirds of a beat); the groan is smooth. The groove is his urumi reference, transcribed stroke by stroke.
"""
import json, os, subprocess, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

plan = json.load(open(sys.argv[1])); SND = sys.argv[2]; OUT = sys.argv[3]
sr = 48000; B = plan['beatFrames'] / 30; END = plan['beats']; LAST = int(END) - 2; DUR = END * B; N = int(DUR * sr); TR = 1 / 3
L = np.zeros((N, 2)); V = np.zeros((N, 2)); FX = np.zeros((N, 2)); rg = np.random.default_rng(plan.get('seed', 3))
flt = lambda x, f, k, o=2: sosfilt(butter(o, np.array(f) / (sr / 2), k, output='sos'), x)
T = lambda d: np.arange(int(d * sr)) / sr
nz = lambda d: rg.standard_normal(int(d * sr))
mid = lambda m: 440 * 2 ** ((m - 69) / 12)

def put(x, b, g=1., pan=0., send=0., bus=None):
    i = int(b * B * sr); n = min(len(x), N - i)
    if n <= 0: return
    s = np.stack([x[:n] * np.sqrt((1 - pan) / 2), x[:n] * np.sqrt((1 + pan) / 2)], 1) * g * 1.41
    (L if bus is None else bus)[i:i + n] += s; V[i:i + n] += s * send

# ---- real drums (VCSL, CC0), lined up by their true attack so different players land at the same instant
def load(name):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(SND, name), '-f', 'f32le', '-ac', '1', '-ar', str(sr), '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(b, np.float32).astype(float); o = int(np.argmax(np.abs(x) > np.abs(x).max() * .08)); x = x[max(0, o - 40):]
    return x / np.abs(x).max()
def rs(x, semi, bend=0, bt=.03):  # another pitch, with the skin's own drop after the stroke
    n = len(x); p = np.cumsum(2 ** (semi / 12) * (1 + bend * np.exp(-np.arange(int(n * 1.6)) / sr / bt))); return np.interp(p[p < n - 1], np.arange(n), x)
def fade(x, d):
    y = x[:int(d * sr)].copy() if len(x) > d * sr else x.copy(); k = min(len(y), int(.04 * sr)); y[-k:] *= np.linspace(1, 0, k); return y
def mixs(*l):
    o = np.zeros(max(map(len, l)))
    for x in l: o[:len(x)] += x
    return o / np.abs(o).max()
def on(x):
    k = int(.002 * sr); e = np.convolve(np.abs(x[:int(.12 * sr)]), np.ones(k) / k, 'same'); return x[max(0, int(np.argmax(e > .5 * e.max())) - int(.003 * sr)):]
S = lambda *n: [load(k + '.flac') for k in n]
FL, FS, FM = S('frame_low_1', 'frame_low_2'), S('frame_high_1', 'frame_high_2'), S('frame_mute_1', 'frame_mute_2')
RL, D1, D2, D3, D5 = S('rope_1', 'rope_2'), S('darbuka1_1', 'darbuka1_2'), S('darbuka2_1', 'darbuka2_2'), S('darbuka3_1', 'darbuka3_2'), S('darbuka4_1', 'darbuka4_2')
BD, FC, HB, SB, CL, GO, TM = S('bass_1', 'bass_2'), S('cymbal'), S('bell_1', 'bell_2'), S('ankle_1', 'ankle_2'), S(*[f'clap_{k}' for k in range(1, 7)]), S('gong_1', 'gong_2'), S('tom_1', 'tom_2')
KIT = {
    'D': [fade(mixs(rs(a, 3.5, .10), .55 * rs(b, -1), .35 * rs(c, 5)), .7) for a in FL for b in FS for c in D3],  # parai, open
    'k': [fade(mixs(rs(a, 7), .7 * rs(b, 4)), .16) for a in FM for b in D5],                                       # parai, thin stick
    'T': [fade(mixs(rs(a, 3, .22, .05), .8 * rs(b, -6, .16, .05)), .75) for a in RL for b in D1],                  # thavil, bass side
    'n': [fade(mixs(rs(a, -3), .4 * rs(b, 3)), .22) for a in D2 for b in D5],                                      # thavil, ringing side
    't': [fade(rs(a, 1), .13) for a in D3], 'm': [fade(rs(a, -4.5, .12, .06), .8) for a in D1],                    # closed slap; mridangam
    'c': [fade(mixs(rs(a, 5), .5 * rs(b, 2)), .3) for a in TM for b in D3],                                        # chenda
}
for k in KIT: KIT[k] = [(lambda y: y * np.minimum(1, np.arange(len(y)) / (.0008 * sr)))(on(x)) for x in KIT[k]]
BD, SB, FC, CL, HB = ([on(x) for x in q] for q in (BD, SB, FC, CL, HB))
def hit(k, b, g=1., n=1, pan=0., wid=.3, snd=.12):
    for i in range(n):
        x = KIT[k][rg.integers(len(KIT[k]))]; x = rs(x, rg.normal(0, .28 if n > 1 else .1))
        put(x, b + i * .0006 / B, g * rg.uniform(.9, 1.06) / n ** .6, np.clip(pan + (rg.uniform(-wid, wid) if n > 1 else 0), -.9, .9), snd)
bell = lambda b, g=.3, p=0: put(fade(rs(HB[rg.integers(2)], p), 1.8), b, g, .25, .5)
jalra = lambda b, g, op: put(fade(rs(FC[0], -1), 1.0 if op else .09), b, g * .8, .45, .12)
ankle = lambda b, g=1.: put(fade(rs(SB[rg.integers(2)], 2), .3), b, .15 * g, rg.uniform(-.4, .4), .1)
gong = lambda b, g=.5: put(fade(rs(GO[0], -2), 4), b, g, 0, .35)
sub = lambda b, g=.6, d=1.3: put(fade(rs(BD[0], 1, .2, .08), d), b, g, 0, .18)
def claps(b, g):
    for i in range(3): put(CL[rg.integers(6)], b, g * .5, (-.6, 0, .6)[i], .16)
def boom(d): t = T(d); return np.tanh(2 * np.sin(2 * np.pi * (31 * t + 9 * (1 - np.exp(-t * 7)))) * np.exp(-t * 1.7)) + flt(nz(d), 240, 'low') * np.exp(-t * 2.4) * 1.6
def thunder(d): t = T(d); r = np.interp(t, np.linspace(0, d, 40), rg.random(40)); return flt(nz(d), [60, 1400], 'band') * np.exp(-t * 1.9) * (.3 + r) + flt(nz(d), 2500, 'high') * np.exp(-t * 24) * .6

# ---- the urumi: a round, singing skin tone that slides. few soft overtones, no scrape, no grit, slow edges
def sing(f, seed=0):
    ph = 2 * np.pi * np.cumsum(f) / sr; out = 0; q = np.random.default_rng(seed).uniform(0, 2 * np.pi, 9)
    for h in range(1, 9):
        fh = f * h; out = out + (1 / h ** 1.15) * (1 + 1.5 * np.exp(-((fh - 480) / 230) ** 2)) / (1 + (fh / 950) ** 4) * np.sin(h * ph + q[h])
    return (out + .10 * flt(rg.standard_normal(len(f)), [180, 620], 'band')) / 2.6
def urumi(d, a, z):
    n = int(d * sr); k = np.arange(n) / n; f = 1.25 * (a + (z - a) * np.sin(np.pi * k) ** 2)
    return sing(f) * np.sin(np.pi * np.minimum(1, k / .36) / 2) ** 2 * np.cos(np.pi / 2 * np.clip((k - .45) / .55, 0, 1)) ** 2 * .95
DUCK = []
def swell(b, d, a, z, g, top=.34, fall=.18):  # its pitch moves with what we see, and everything else makes room
    n = int(d * B * sr); k = np.arange(n) / n; c = np.clip(k / top, 0, 1); c = c ** 3 * (6 * c * c - 15 * c + 10); u = np.clip((k - top) / (1 - top), 0, 1)
    f = 1.25 * (a + (z - a) * c) * (1 - fall * u * u * (3 - 2 * u)); at = np.minimum(1, np.arange(n) / sr / .045)
    e = np.sin(np.pi / 2 * at) ** 2 * (np.cos(np.pi / 2 * np.clip((k - .62) / .38, 0, 1)) ** 2 if top < .9 else np.minimum(1, (1 - k) * 30)) * (.62 + .38 * c)
    put(sing(f, 1) * e, b, g, -.25, .3, FX); put(sing(f * 1.0025, 2) * e, b, g * .7, .3, .3, FX); DUCK.append((b, d, min(.5, g * .6)))

# ---- two nadaswarams, sliding between notes
NN = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']; REED = {}; HOME = 62
def reed(m):
    if m not in REED: REED[m] = load(f'reed/{NN[m % 12]}{m // 12 - 1}.mp3')
    return REED[m]
def nada(notes, det=0.):
    tot = int((sum(n[0] for n in notes) * B + .25) * sr); o = np.zeros(tot); a = 0; prev = None
    for beats, s, wave in notes:
        d = beats * B; n = int((d + .07) * sr); u = np.arange(n) / sr; v = np.zeros(n)
        if prev is not None: v += np.clip(prev - s, -3, 3) * np.exp(-u * 32)
        if wave: v += .42 * np.sin(2 * np.pi * 5.4 * u) * np.minimum(1, u * 4)
        src = reed(HOME + s); p = np.cumsum(2 ** ((v + det) / 12)) + int(.05 * sr); x = np.interp(np.minimum(p, len(src) - 2), np.arange(len(src)), src)
        x *= np.minimum(1, u * 70) * np.minimum(1, (u[-1] - u) * 22) * (.85 + .3 * np.exp(-u * 12)); i = int(a * sr); w = min(n, tot - i); o[i:i + w] += x[:w]; a += d; prev = s
    return o
def reeds(notes, b, g, snd=.35): put(nada(notes), b, g, -.22, snd); put(nada(notes, .09), b, g * .8, .28, snd)
def drone(b0, b1, g):
    src = reed(HOME - 12); n = int((b1 - b0) * B * sr); lo = src[int(.4 * sr):int(1.6 * sr)]; w = int(.2 * sr); x = np.zeros(n + len(lo)); e = np.ones(len(lo)); e[:w] = np.linspace(0, 1, w); e[-w:] = np.linspace(1, 0, w)
    for i in range(0, n, len(lo) - w): x[i:i + len(lo)] += lo * e
    x = x[:n]; k = min(n // 2, int(.1 * sr)); x[:k] *= np.linspace(0, 1, k); x[-k:] *= np.linspace(1, 0, k); put(x, b0, g, .1, .25)
def pluck(m, d): t = T(d); f = mid(m); return sum(np.sin(2 * np.pi * f * h * (1 + .00025 * h * h) * t + h) * np.exp(-t * (1.6 + h * .55)) / h ** .85 for h in range(1, 12)) * np.minimum(1, t * 900)
def tanpura(d):
    x = np.zeros(int(d * sr)); t = T(2.6)
    for i in range(int(d / .4)):
        p = pluck([45, 50, 50, 38][i % 4], 2.6) * (1 + .3 * np.sin(2 * np.pi * 3 * t)); a = int(i * .4 * sr); n = min(len(p), len(x) - a); x[a:a + n] += p[:n]
    return x
def conch(d, m=50):
    t = T(d); f = mid(m) * (1 + .03 * np.minimum(1, t * 2.5) - .03) * (1 + .004 * np.sin(2 * np.pi * 5 * t) * np.minimum(1, t)); ph = 2 * np.pi * np.cumsum(f) / sr
    return (sum(np.sin(h * ph) * g for h, g in ((1, 1), (2, .75), (3, .5), (4, .28), (5, .16), (6, .08))) * .4) * np.minimum(1, t * 3.5) * np.minimum(1, (d - t) * 3)

GRID = []; Q = []
def G(b): r = round(b * 3) / 3; assert abs(r - b) < .01, f'{b} is off the grid'; GRID.append(r); return r

# ---- THE groove. one bar, the same from the first beat to the last
GROOVES = {
    # the owner's urumi reference: groan on one, then dum .. da da-DUM .DUM over a shaker on every beat
    'urumi': dict(par='D.k .o. o.D .Dk', tha='T.. .T. n.T .Tn', mri='M.. .m. m.M .M.', che='C.c .c. c.C .Cc', weight=[(0, 0, 1, .6), (2, 2, .9, .4), (3, 1, 1, .5)], tune=[4, 2, 2, 2, 2]),
    # street kuthu: dan-da-nak-ka, twice a bar
    'kuthu': dict(par='D.k Dkk D.k Dkk', tha='T.. T.n T.. T.n', mri='M.d m.d M.d m.d', che='C.c c.c C.c c.c', weight=[(0, 0, 1, .5), (1, 0, .5, .4), (2, 0, 1, .5), (3, 0, .5, .4)], tune=[2, 1, 3, 2, 1, 3]),
}
GV = GROOVES[plan.get('groove', 'urumi')]; CELL = {k: GV[k].replace(' ', '') for k in ('par', 'tha', 'mri', 'che')}
LV = {1: dict(mri=.95, par=.3), 2: dict(mri=.85, par=.7, tha=.35), 3: dict(par=1.0, tha=.95), 4: dict(par=1.12, tha=1.08, che=.8)}
SEC = sorted((max(1, int(round(a))), int(l)) for a, l in plan['levels']); SEC[0] = (1, SEC[0][1])
lev = lambda b: 0 if b > LAST - 1 else [l for a, l in SEC if a <= b + 1e-6][-1]
SILENT = [(a, z) for a, z in plan.get('silences', [])]; hush = lambda b: any(a - 1e-6 <= b < z - 1e-6 for a, z in SILENT)
for b in range(1, LAST):
    l = lev(b); q = (b - 1) % 4; second = ((b - 1) // 4) % 2; G(b)
    for who, g in LV[l].items():
        for i, ch in enumerate(CELL[who][3 * q:3 * q + 3]):
            if ch != '.' and not hush(b + i / 3): Q.append((b + i / 3, who, {'o': 'D', 'd': 'm', 'M': 'm', 'C': 'c', 'N': 'n', 'K': 'k'}.get(ch, ch), (1.0 if ch.isupper() else .56) * g))
    a = (0, .5, .75, .95, 1.1)[l]; jalra(b, .26 * a, q % 2); ankle(b, 2.6 * a); hit('k', b, .2 * a, n=2)  # the shaker never stops and never changes
    if l >= 2:
        claps(b, (.0, .0, .1, .18, .28)[l])
        for bq, th, w, d in GV['weight']:
            if q == bq and not hush(b + th * TR): sub(G(b + th * TR), (.0, .0, .3, .5, .6)[l] * w, d)
    if q == 0 and not any(abs(s['at'] - b) < .01 for s in plan['swells']): put(urumi(1.25 * B, 62, 128), b, (.0, .2, .32, .46, .54)[l], -.08, .1)
    if second and l >= 2 and not hush(b):  # second bar of every pair: the fast ringing roll
        for r in range(6):
            x = q * 6 + r
            if 2 <= x < 21 and not hush(b + r / 6): hit('n' if x % 3 else 't', b + r / 6, (.0, .0, .13, .22, .27)[l] * (1.25 if x % 6 == 0 else 1), pan=.32, snd=.1)
last = {}
for b, who, ch, v in sorted(Q, key=lambda e: (e[1], e[0], -e[3])):
    if who in last and b - last[who] < .155: continue
    last[who] = b; n, pan, lv = {'par': (3, -.12, .95), 'tha': (1, .28, .8), 'mri': (1, .05, .7), 'che': (2, -.35, .5)}[who]
    hit(ch, b, v * lv, n=n, pan=pan, snd=.3 if who == 'mri' else .12)

# ---- hits: extra weight on the same beats, never between them
def stop(b, g, big=True):
    hit('D', G(b), 1.1 * g, n=4, snd=.28); hit('T', b, .95 * g, snd=.25)
    if big: sub(b, .8 * g, 2.0); put(boom(1.5), b, .3 * g, 0, .25)
for b in plan['hits']: stop(b, 1.25); gong(b, .34); put(thunder(.9), b, .18, .1, .3)
for s in plan['swells']:
    rise = s['kind'] in ('grow', 'tension'); d = float(s.get('beats') or 1.9); lo, hi = float(s.get('from', 60)), float(s.get('to', 170)); G(s['at'])
    if s['kind'] == 'grow': stop(s['at'], .5)
    swell(s['at'], d - (.15 if s['kind'] != 'tension' else 0), lo, hi, float(s.get('gain', .7)), {'grow': .34, 'rise': .55, 'fall': .8, 'tension': .95}[s['kind']], 0 if s['kind'] == 'tension' else .18 if rise else .12)

# ---- the tune, in the raga that fits the story, one phrase a bar, exactly on the drum's own strokes
RAGAS = dict(mayamalavagowla=(0, 1, 4, 5, 7, 8, 11), kalyani=(0, 2, 4, 6, 7, 9, 11), kharaharapriya=(0, 2, 3, 5, 7, 9, 10), shubhapantuvarali=(0, 1, 3, 6, 7, 8, 11), mohanam=(0, 2, 4, 4, 7, 9, 9), hamsadhwani=(0, 2, 4, 4, 7, 11, 11), chakravakam=(0, 1, 4, 5, 7, 9, 10))
R = RAGAS[plan.get('raga', 'mayamalavagowla')]; note = lambda d: R[d % 7] + 12 * (d // 7)
PH = dict(a=(0, 2, 3, 4, 3), b=(4, 3, 2, 3, 0), c=(7, 6, 7, 9, 7), d=(6, 7, 6, 4, 3), e=(4, 3, 2, 1, 0), f=(9, 10, 11, 10, 9), g=(0, 0, 1, 2, 0), h=(11, 10, 9, 10, 7))
FORM = 'aa gg ab db ae ab cf cd fh ce ab gg dfhc gg ab cf ab ae ab cf hf ce'.replace(' ', ''); bars = max(1, (LAST - 1) // 4); FORM = (FORM * 4)[:max(1, bars - 2)] + 'fe'; tune = [x * TR for x in GV['tune']]
for i, p in enumerate(FORM[:bars]):
    b = 1 + 4 * i; l = max(lev(b), lev(min(b + 2, LAST - 1))); ns = [note(x) for x in PH[p]]; ns = ns + [ns[-1]] * (len(tune) - len(ns)); pos = b
    for d, m in zip(tune, ns):
        if not hush(pos): G(pos); put(pluck(HOME - 12 + m, 1.7), pos, .1 if l > 2 else .2, .1, .5); put(pluck(HOME + m, 1.1), pos, .03 if l > 2 else .055, -.2, .6)
        pos += d
    if l > 2 and not any(b < z and b + 4 > a for a, z in SILENT): reeds([(d, m, j in (0, len(tune) - 1)) for j, (d, m) in enumerate(zip(tune, ns))], b, .2 if l == 3 else .25)
for (a, l), z in zip(SEC, [s[0] for s in SEC[1:]] + [LAST]):
    if l == 4 and z > a: drone(a, z, .05)
bell(1, .35, -5)
for b in plan.get('bells', []): bell(b, .32, 0)
for b in plan.get('conches', []): put(conch(1.8), b, .2, -.15, .9)
edges = [a for a, _ in SEC] + [LAST + 2]; soft = [(.8, .7, .6, .45, .35)[l] for _, l in SEC] + [.9]
put(flt(tanpura(DUR), 4000, 'low') * np.interp(T(DUR) / B, edges, soft), 0, .075, 0, .3)
stop(LAST, 1.2); gong(LAST, .5); bell(LAST, .5, -5); reeds([(1.4, 12, 1)], LAST, .17, .8)

# ---- room, balance, master
q = T(1.4); ir = np.stack([rg.standard_normal(len(q)) * np.exp(-q * 4.8) for _ in 'ab'], 1); ir /= np.sqrt((ir ** 2).sum(0))
W = np.stack([flt(fftconvolve(V[:, i], ir[:, i])[:N], 150, 'high') for i in (0, 1)], 1); dk = np.ones(N)
for b, d, a in DUCK:
    i0, i1 = int(b * B * sr), min(N, int((b + d) * B * sr)); n = i1 - i0
    if n > 0: dk[i0:i1] = np.minimum(dk[i0:i1], 1 - a * np.minimum(1, np.linspace(0, d * B * 20, n)) * np.minimum(1, np.linspace(d * B * 8, 0, n)))
X = L * dk[:, None] + FX + W * .6; X = np.stack([flt(X[:, i], 32, 'high') + .25 * flt(X[:, i], 2500, 'high') for i in (0, 1)], 1)
ride = np.interp(T(DUR) / B, *zip(*[p for (a, l), z in zip(SEC, [s[0] for s in SEC[1:]] + [LAST + 2]) for p in ((a, (1, 1.5, 1.3, 1.12, 1.15)[l]), (z - .05, (1, 1.5, 1.3, 1.12, 1.15)[l]))]))
M = np.tanh(X * ride[:, None] * .95); g = np.ones(N)
for a, z in SILENT: g[int((a + .0) * B * sr):max(0, int(z * B * sr) - 100)] *= .05
k = int(.9 * sr); g[-k:] *= np.linspace(1, 0, k); M *= np.convolve(g, np.ones(160) / 160, 'same')[:, None]; M *= .7 / np.abs(M).max()
wavfile.write(OUT, sr, (M * 32767).astype(np.int16))

# ---- how it came out, measured: the engine reports this and the reviewer reads it
grid = np.array([b for b, *_ in Q] + GRID); m = M.mean(1); hop = 240; F = np.abs(np.lib.stride_tricks.sliding_window_view(m, 960)[::hop] * np.hanning(960)); E = np.log1p(200 * np.abs(np.fft.rfft(np.lib.stride_tricks.sliding_window_view(m, 960)[::hop] * np.hanning(960), axis=1))); fx = np.maximum(0, E[2:] - E[:-2]).sum(1); fx = np.maximum(0, fx - np.convolve(fx, np.ones(41) / 41, 'same')); t = (np.arange(len(fx)) + 1) * hop / sr + .01
pk = np.array([i for i in range(10, len(fx) - 10) if fx[i] == fx[i - 10:i + 11].max() and fx[i] > np.percentile(fx[fx > 0], 88)]); Tt = t[pk]; gr = B / 3; p = np.angle(np.exp(2j * np.pi * Tt / gr).mean()) * gr / 2 / np.pi; dev = (Tt - p + gr / 2) % gr - gr / 2
C = [np.interp(k * 2 * B + B + p + np.arange(48) / 48 * 2 * B, t, fx) for k in range(int(LAST // 2) - 1)]; same = float(np.mean([np.corrcoef(C[i], C[i + 1])[0, 1] for i in range(len(C) - 1)]))
print(json.dumps(dict(seconds=DUR, strokes=len(grid), off_grid=int((np.abs(grid * 3 - np.round(grid * 3)) > 1e-6).sum()), on_beat=float((np.abs(dev) < .012).mean()), steady=same)))
