"""The soundtracks of Ithihasa: composed pieces, each in a raga that carries its feeling, played by real recorded instruments (music/: all public domain,
CC0: Versilian Community Sample Library, VSCO 2 Community Edition, Sonic Pi's tabla). A piece can have any length: its parts loop and change from round to round, and the last bar rings out.
    bed(m, t0, t1, 'war')           lay a piece between two moments of a film (names: TRACKS)
    python3 tracks.py <folder> [name ...]   writes every piece as a sound file, to listen to
A melody is written in sargam: S r R g G m M P d D n N (small = the flat one, M = the sharp fourth), ' an octave up, , one down, then how many beats, then an ornament:
~ a slow shake, / a slide up into it, ^ a quick grace note from above. "-" is silence. Example: "S R G P2 D/ P2~ -"."""
import json, math, os, re, sys
from sound import *
HOME = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'music')
IDX = json.load(open(os.path.join(HOME, 'index.json'))); FS = 44100 / SR; _raw, _long = {}, {}
SW = dict(S=0, r=1, R=2, g=3, G=4, m=5, M=6, P=7, d=8, D=9, n=10, N=11); R_ = np.random.default_rng(7)
def raw(i):
    if i not in _raw: _raw[i] = sf.read(os.path.join(HOME, f'{i}.ogg'), dtype='float32')[0]
    return _raw[i]
def sample(i, key, k=0): at, n, off = IDX[i][key][k % len(IDX[i][key])]; return raw(i)[at:at + n], off
def longer(i, key, k, need):
    """A held note that lasts as long as it has to: its middle is gone through again, faded over so that nobody hears it."""
    a, off = sample(i, key, k)
    if len(a) >= need: return a, off
    c = (i, key, k, int(need // SR) + 1)
    if c not in _long:
        lo, hi = int(len(a) * .30), int(len(a) * .80); f = int((hi - lo) * .35); mid = a[lo:hi]; w = np.linspace(0, 1, f); out = a[:hi].copy()
        while len(out) < need + SR: out = np.concatenate([out[:-f], out[-f:] * np.sqrt(1 - w) + mid[:f] * np.sqrt(w), mid[f:]])
        _long[c] = np.concatenate([out[:-f], out[-f:] * np.sqrt(1 - w) + a[lo:lo + f] * np.sqrt(w), a[lo + f:]]) if False else out
    return _long[c], off
HELD = ('cello', 'viola', 'violins', 'violin', 'bass', 'oboe', 'horn', 'trombone', 'wood_flute')
def note(i, n, d, bend=None, a=.02, r=.18, vib=0., k=0):
    """One note of a recorded instrument. bend(t): how far the pitch is from n, in half tones."""
    keys = [int(x) for x in IDX[i]]; key = str(min(keys, key=lambda x: abs(x - n))); L = int((d + r) * SR); t = np.arange(L) / SR; b = np.zeros(L) if bend is None else bend(t)
    if vib: b = b + vib * np.sin(TAU * (5.1 + .3 * R_.uniform(-1, 1)) * t + R_.uniform(0, 6)) * np.clip((t - .25) / .4, 0, 1)
    x, off = sample(i, key, k); step = FS * 2 ** ((n - int(key) - off + b) / 12); ph = np.concatenate([[0], np.cumsum(step)[:-1]])
    if i in HELD: x, _ = longer(i, key, k, int(ph[-1]) + 2)
    y = np.interp(ph, np.arange(len(x)), x, right=0.); e = np.clip(t / max(a, 1e-3), 0, 1); return y * e * np.clip((d + r - t) / r, 0, 1) ** 1.3
TOK = re.compile(r"([SrRgGmMPdDnN\-])([',]*)([\d.]*)([~/^]*)")
def parse(s): return [(None if q[1] == '-' else SW[q[1]] + 12 * (q[2].count("'") - q[2].count(',')), float(q[3] or 1), q[4]) for q in map(TOK.fullmatch, s.replace('|', ' ').split())]
def sitar_(y, n):
    """The buzzing bridge and the strings underneath that ring along."""
    z = np.tanh(y * 3.2) * .55 + y * .5; z = z + .35 * bp(np.tanh(y * 9) * np.abs(y), 1800, 7500); L = int(SR / f(n)); e = np.zeros(len(z) + SR); e[:len(z)] = z
    for g, q in ((.24, 7), (.16, 12), (.12, 19)): k = int(L * 12 * 2 ** (-(q % 12) / 12)) + 1; e[k:] += g * lp(e[:-k], 3200)
    return e
class Piece:
    def __init__(s, T): s.T = T; s.n = int((T + 5) * SR); s.b = np.zeros((s.n, 2)); s.dry = np.zeros((s.n, 2))
    def put(s, x, t, g=1., pan=0., dry=False):
        i = int(max(0, t) * SR); x = x[:max(0, s.n - i)]; b = s.dry if dry else s.b; b[i:i + len(x), 0] += x * g * np.cos((pan + 1) * np.pi / 4) * 1.2; b[i:i + len(x), 1] += x * g * np.sin((pan + 1) * np.pi / 4) * 1.2
def tune(P, i, s, b, sa, t0=0., g=.2, pan=0., oct=0, legato=1.0, rest=0., vib=.10, a=.03, r=.22, once=False, sitar=False, double=None, swell=0., glide=.085, until=None):
    """A melody. Played notes run into each other: each one starts at the pitch of the one before and slides, the way a voice or a bamboo flute does."""
    N_ = parse(s); t, prev, end = t0, None, min(P.T, until or 1e9); k = turn = 0; held = i in HELD; len_ = (sum(d for _, d, _ in N_) + rest) * b; long = len_ > 12
    while t < end - .05:
        # a long scene: the tune first as it is, then with its shadow an octave away, then it is silent for a round and only the others play
        if long and turn % 3 == 2: t += len_; turn += 1; prev = None; continue
        shade = double if double is not None else (12 if oct <= 0 else -12) if long and turn % 3 == 1 else None; turn += 1
        for n, d, o in N_:
            if t >= end - .05: break
            if n is not None:
                m = sa + 12 * oct + n; dur = min(d * b * legato, end - t + .05)
                if until is None and end - t < BAR[0] * 1.02 and t > t0 + b and prev is not None:  # the last bar: the tune comes home to Sa and stays there, so a piece ends instead of stopping
                    m = min((sa + 12 * o_ for o_ in range(-2, 4)), key=lambda x: abs(x - prev)); dur = end - t + .9; o = ''; d = 1e6
                q = prev if prev is not None and held else None; from_ = (q - m) if q is not None and abs(q - m) <= 7 else 0.; w = glide * (2.6 if '/' in o else 1.); from_ = -2. if '/' in o and not from_ else from_
                def bend(u, from_=from_, w=w, o=o, d_=dur): x = from_ * np.exp(-(u / w) ** 1.6 * 2.2); x = x + (2.0 * np.exp(-(u / .055) ** 2) if '^' in o else 0); return x + (.55 * np.sin(TAU * min(5.5, 3. / max(.3, d_) + 3.) * u) * np.clip((u - .12) / .25, 0, 1) if '~' in o else 0)
                y = note(i, m, dur, bend, a, r if held else max(r, 1.0), vib if held and dur > .35 else 0., k); y = sitar_(y, m) if sitar else y; vel = 1 + .12 * R_.uniform(-1, 1) + (.12 if abs((t - t0) / b % 4) < .1 else 0)
                if swell: u = np.linspace(0, 1, len(y)); y = y * (1 - swell + swell * np.sin(np.pi * u) ** .7 * 1.3)
                P.put(y, t + R_.uniform(0, .008), g * vel, pan)
                if shade is not None: P.put(note(i, m + shade, dur, bend, a, r, vib, k + 1), t + .012, g * .5, -pan)
                prev = m
            else: prev = None
            t += d * b; k += 1
        t += rest * b; prev = None if rest else prev
        if once: break
BOL = dict(dha=(('ghe3', 1.), ('na', .8)), dhin=(('ghe5', .9), ('tun1', .8)), ge=(('ghe2', 1.),), na=(('na', .9),), ta=(('na_o', .9),), tin=(('tun2', .8),), ti=(('te1', .7),), te=(('te2', .7),), ke=(('ke1', .8),), re=(('re', .8),), kat=(('tas1', .8),), dhe=(('dhec', .9),))
PITCH = dict(frame=40.15, frame_soft=39.75, frame_mute=40.15, frame_small=57.15, big=34.86, tom=44.63, log_hi=51.1, log_lo=44.74, temple_bell=84.85, gong=49.2, gong_soft=49.2, dar_mid=77.7, dar_high=49.66); KEY = [50]
def tuned(p, k=1., to=(0, 7)):
    """Drums and bells are tuned to the singer: to Sa or Pa, whichever is nearest. Returns how much faster the recording has to run."""
    q = p + 12 * np.log2(k); return k * 2 ** (min((((KEY[0] + n - q + 6) % 12) - 6 for n in to), key=abs) / 12)
def tabla_(P, s, b, sub=.5, t0=0., g=.3, pan=.1, low=1., until=None, build=0.):
    """A rhythm in its spoken syllables: 'dha . ti na ge na dhin na', one per `sub` beats. low < 1: a bigger, deeper drum (mridangam, dholak)."""
    Q = s.replace('|', ' ').split(); t, k, end = t0, 0, min(P.T, until or 1e9); hi, lo = tuned(63.2, low, (0,)), tuned(41.9, low)
    while t < end - .02:
        q = Q[k % len(Q)]; lv = 1 - build + build * (t - t0) / max(.1, end - t0)
        for nm, v in BOL.get(q.lower(), ()): x, _ = sample('tabla', nm); w = lo if nm[0] == 'g' else hi; y = np.interp(np.arange(0, len(x) / (FS * w)) * FS * w, np.arange(len(x)), x, right=0.); P.put(y, t + R_.uniform(-.004, .006) + .004, g * v * lv * (1.25 if q[0].isupper() else 1.) * R_.uniform(.85, 1.08), pan + (.12 if nm[0] == 'g' else -.12))
        t += sub * b; k += 1
    if until is None and Q[0].lower() == 'dha':
        for nm, v in BOL['dha']: x, _ = sample('tabla', nm); w = lo if nm[0] == 'g' else hi; P.put(np.interp(np.arange(0, len(x) / (FS * w)) * FS * w, np.arange(len(x)), x, right=0.), end, g * v, pan)
def beat_(P, i, s, b, sub=.5, t0=0., g=.3, pan=0., tune_=1., until=None, build=0., ring=None):
    """Any other drum or bell: 'X . x .' one sign per `sub` beats; X strong, x soft, o softer."""
    tune_ = tuned(PITCH[i], tune_) if i in PITCH else tune_; Q = s.replace('|', '').replace(' ', ''); t, k, end = t0, 0, min(P.T, until or 1e9)
    while t < end - .02:
        q = Q[k % len(Q)]; lv = 1 - build + build * (t - t0) / max(.1, end - t0)
        if q in 'Xxo': x, _ = sample('perc', i, k); y = np.interp(np.arange(0, len(x) / (FS * tune_)) * FS * tune_, np.arange(len(x)), x, right=0.); y = y[:int(ring * SR)] * np.linspace(1, 0, min(len(y), int(ring * SR))) if ring else y; P.put(y, max(0, t + R_.uniform(-.004, .006)), g * dict(X=1., x=.6, o=.34)[q] * lv * R_.uniform(.88, 1.08), pan)
        t += sub * b; k += 1
    if until is None and Q[0] == 'X' and i in ('big', 'frame', 'tom'): one(P, i, end, g * .8, pan, tune_ if i not in PITCH else 1.)
def chords(P, i, C, b, sa, bars=4, t0=0., g=.1, oct=0, a=.25, r=.5, until=None, build=0., spread=.6):
    """Held notes under everything. C: 'S P S\\'' per bar, separated by |."""
    L = [[n for n, _, _ in parse(c)] for c in C.split('|')]; t, k, end = t0, 0, min(P.T, until or 1e9)
    while t < end - .1:
        d = min(bars * b, end - t); lv = 1 - build + build * (t - t0) / max(.1, end - t0)
        for j, n in enumerate(L[k % len(L)]): P.put(note(i, sa + 12 * oct + n, d * .98, None, a, r, .06, j), t, g * lv, spread * (2 * j / max(1, len(L[k % len(L)]) - 1) - 1))
        t += bars * b; k += 1
def run(P, i, s, b, sa, sub=.25, t0=0., g=.1, pan=0., oct=0, until=None, build=0., sitar=False, wide=.35):
    """Quick broken notes that flow: water, light, hooves."""
    L = [n for n, _, _ in parse(s)]; t, k, end = t0, 0, min(P.T, until or 1e9)
    while t < end - .02:
        n = L[k % len(L)]; lv = 1 - build + build * (t - t0) / max(.1, end - t0)
        if n is not None: y = note(i, sa + 12 * oct + n, 1.1 if i not in ('celli_short', 'bassoon') else sub * b * 1.6, None, .002, .7 if i not in ('celli_short', 'bassoon') else .1, 0, k); P.put(sitar_(y, sa + n) if sitar else y, t + R_.uniform(0, .007), g * lv * (1.2 if k % 4 == 0 else .85) * R_.uniform(.85, 1.1), pan + wide * np.sin(k * .8))
        t += sub * b; k += 1
def drone(P, sa, g=.05, pa=7, beat=1.05, bright=1.):
    """The tanpura: four strings, plucked slowly one after the other, always there."""
    t, k = 0., 0
    while t < P.T - .2:
        n = sa + (pa - 12, 0, 0, -12)[k % 4]; d = min(4.6, P.T - t + 1.2); u = tt(d); x = 0
        for h in range(1, int(16 * bright)): x = x + np.sin(TAU * f(n) * h * u * (1 + .00012 * h) + .5 * h) / h ** .72 * np.exp(-u * (.42 + .035 * h)) * (.55 + .45 * np.sin(np.pi * np.clip(u * (1.1 + .16 * h) - .05 * h, 0, 3)) ** 2)
        P.put(x / 4 * np.clip(u / .02, 0, 1) * np.clip((d - u) / .8, 0, 1), t, g * (1., .8, .8, 1.1)[k % 4], (-.35, .15, .35, 0)[k % 4]); t += beat * (1., .92, .92, 1.25)[k % 4]; k += 1
def conch(P, t, n, d=3., g=.2):
    u = tt(d); fr = f(n) * (1 - .10 * np.exp(-u * 3.2) - .05 * np.clip((u - d + .5) / .5, 0, 1)) * (1 + .007 * np.sin(TAU * 4.6 * u) * np.clip(u - .5, 0, 1)); ph = TAU * np.cumsum(fr) / SR; x = np.tanh(1.9 * (np.sin(ph) + .5 * np.sin(2 * ph + .4) + .32 * np.sin(3 * ph) + .14 * np.sin(4 * ph))) + .10 * bp(noise(d)[:len(u)], 500, 2600); e = np.clip(u / .22, 0, 1) ** 1.5 * np.clip((d - u) / .7, 0, 1); P.put(lp(x, 3000) * e, t, g, -.1); P.put(note('trombone', n, d - .3, None, .25, .5, .05), t + .05, g * .5, .15)
def one(P, i, t, g=.3, pan=0., tune_=1., d=None): tune_ = tuned(PITCH[i], tune_) if i in PITCH else tune_; x, _ = sample('perc', i); x = x[:int(d * 44100)] * np.linspace(1, 0, min(len(x), int(d * 44100))) if d else x; P.put(np.interp(np.arange(0, len(x) / (FS * tune_)) * FS * tune_, np.arange(len(x)), x, right=0.), t, g, pan)
def aah(P, C, b, sa, bars=4, t0=0., g=.06, build=0., men=False):
    """Voices far away, without words."""
    L = [[n for n, _, _ in parse(c)] for c in C.split('|')]; t, k = t0, 0
    while t < P.T - .1:
        d = min(bars * b, P.T - t); lv = 1 - build + build * (t - t0) / max(.1, P.T - t0)
        for j, n in enumerate(L[k % len(L)]):
            u = tt(d + .9); x = 0; q = sa + n - (12 if men else 0)
            for v in range(6): ph = np.cumsum(f(q) * 2 ** ((v - 2.5) * .06 / 12) * (1 + .005 * np.sin(TAU * (4.7 + .27 * v) * u + v * 1.7))) / SR + v * .37; x = x + 2 * (ph % 1) - 1
            fm = ((520, 700, 1.), (950, 1180, .75), (2500, 2950, .22)) if men else ((640, 860, 1.), (1080, 1320, .7), (2700, 3200, .20)); y = sum(w * bp(x, lo, hi) for lo, hi, w in fm) / 5; P.put(lp(y, 4200) * env(len(u), min(.7, d / 3), .9), t, g * lv, (-.5, .5, 0, .3)[j % 4])
        t += bars * b; k += 1

# ================================================================ the pieces
# The tune of the channel: S R G P, D P. It is in the introduction, the victory and the lesson, so people come to know it.
THEME = "S R G P | D2/ P2 | G P D S' | P4~ | G P D S' | R'2^ S' D | P G R G | S4~"
def introduction(P, b, sa):
    """The curtain opens. Bhupali, the raga of calm greatness: conch, temple bell, war drums and the tune of the channel."""
    drone(P, sa, .07); conch(P, .1, sa + 7, 3.2, .26); one(P, 'temple_bell', .2, .30, .4); one(P, 'gong', 2.9, .34); aah(P, "S P S'|S P S'", b, sa, 4, 0., .07, .3); run(P, 'zither', "S R G P D S' R' G' P' G' R' S' D P G R", b, sa, .125, 2.2, .10, oct=0, until=3.4)
    t = 5 * b; [beat_(P, 'big', "X..x..x.X..x.xx.", b, .5, t, .62), beat_(P, 'frame', "x.x.X.x.x.x.X.xx", b, .5, t, .38, .25, .85), beat_(P, 'frame_small', "..x...x...x.x.xx", b, .5, t, .26, -.3)]
    tune(P, 'horn', THEME, b, sa, t, .30, -.15, 0, vib=.03, a=.06); tune(P, 'violins', THEME, b, sa, t, .20, .3, 1, a=.05, double=-12); chords(P, 'cello', "S P|D, m|G P|S P|G D|m D|G, P|S P", b, sa, 4, t, .16); run(P, 'celli_short', "S S P S S S P S", b, sa, .5, t, .20, -.2, -1); beat_(P, 'cymbal', "X...............................", b, .5, t, .20)
def village(P, b, sa):
    """Morning in a village. Pahadi, a hill tune: bamboo flute, a strummed lute, hand drum, finger bells."""
    drone(P, sa, .05); tabla_(P, "Dha . ti na . na ti . ge . ti na . na ge .", b, .25, 2 * b, .34, .1, .92); beat_(P, 'manjira', "x...o...x...o.o.", b, .25, 2 * b, .10, .4, 1.1); run(P, 'strum', "S G P G S G P D S m D m S G P G", b, sa, .5, 0., .22, -.35, 0, wide=.1)
    tune(P, 'wood_flute', "P,.5 D,.5 S R G^ | S2 D,2 | P,.5 D,.5 S G P | G4~ | G.5 P.5 D S'2/ | D P G2~ | R.5 G.5 R S D, | S4~", b, sa, 4 * b, .27, .1, 1); chords(P, 'viola', "S G|S G|m D|S G", b, sa, 4, 8 * b, .06, 0)
def playful(P, b, sa):
    """Boys and mischief. Hamsadhwani, quick and bright: plucked strings, a cheeky bassoon, frame drum."""
    run(P, 'celli_short', "S - P, - S - G P, S - P, - R N, P, -", b, sa, .5, 0., .30, -.2, 0); tabla_(P, "ta . ti ta ge ti ta ti ta ge . ta ti ta ge ti", b, .25, 0., .30, .2, 1.12); beat_(P, 'frame_mute', "X..x..x.X..x.x..", b, .25, 4 * b, .30, -.2, 1.15); beat_(P, 'shaker', "x.o.x.o.", b, .25, 4 * b, .10, .5)
    tune(P, 'bassoon', "P,.5 S.5 R.5 G.5 P.5 - .5".replace('- .5', '-.5') + " G.5 -.5 | R.5 G.5 R.5 N,.5 S -1 | P.5 N.5 P.5 G.5 R.5 G.5 P.5 -.5 | G.5 R.5 N,.5 R.5 S -1", b, sa, 4 * b, .42, -.1, 0, rest=8, a=.004); tune(P, 'wood_flute', "S'.5 N.5 P.5 N.5 S' R'^ | S'.5 N.5 P.5 G.5 P2 | G.5 P.5 N.5 S'.5 R'.5 S'.5 N.5 P.5 | G.5 R.5 S.5 R.5 S -1", b, sa, 12 * b, .26, .25, 1, rest=8, a=.01, r=.08); run(P, 'zither', "S G P N S' N P G", b, sa, .5, 20 * b, .10, .4)
def love(P, b, sa):
    """Two people see each other. Yaman, the raga of the early evening: a bowed voice and a flute that answer each other, harp, soft tabla in six."""
    drone(P, sa, .045); run(P, 'harp', "S G P N P G | S M D N D M | N, R P D P R | S G P S' P G", b, sa, .5, 0., .17, -.2, 0); tabla_(P, "Dha . dhin . na . ta . tin . na .", b, .25, 6 * b, .20, .2, .95); chords(P, 'viola', "S G P|S M D|N, R P|S G P", b, sa, 3, 6 * b, .055, 0)
    tune(P, 'violin', "N,1 R G | M2/ D | P3~ | G R S | N, R G | M P/ D | N2~ D.5 P.5 | P3 | - - - | - - - | - - - | - - - ", b, sa, 6 * b, .22, -.1, 1, vib=.16, glide=.14); tune(P, 'wood_flute', "- - - | - - - | - - - | - - - | - - - | - - - | - - - | - - - | N.5 D.5 P M | G2~ R | G M.5 G.5 R | S3~", b, sa, 6 * b, .26, .3, 1, glide=.12); beat_(P, 'temple_bell', "x.......................", b, .5, 6 * b, .05, .5, 1.5)
def grief(P, b, sa):
    """Someone is gone. Shivaranjani, the raga of loss: one bowed voice alone over the drone, a low cello."""
    drone(P, sa, .06); tune(P, 'violin', "S R g3~ R.5 S.5 -2 | D,2/ S3~ -3 | R g P2/ g.5 R.5 g3~ | R S D,2 S3~ - | P D S'3/~ D.5 P.5 -2 | g P/ g.5 R.5 S3~ -2", b, sa, 2 * b, .30, 0., 1, vib=.20, glide=.20, a=.09, r=.5, swell=.35); tune(P, 'cello', "S8 | D,8 | P,8 | S8", b, sa, 4 * b, .16, -.3, 0, a=.5, r=1.2, swell=.5); chords(P, 'viola', "S g|D, S|P, R|S g", b, sa, 8, 20 * b, .05, 0, .9, 1.4); aah(P, "S g|S D|R P|S g", b, sa, 8, 26 * b, .028); one(P, 'temple_bell', 1.2, .10, .3, .8)
def hope(P, b, sa):
    """The first light after a long night. Desh, the raga of rain: harp drops, a flute that climbs, strings that grow."""
    drone(P, sa, .04); run(P, 'harp', "S P S' R' G' R' S' P | S m D S' R' S' D m | S P N R' G' R' N P | S P S' G' R' S' P S", b, sa, .5, 0., .15, .1, 0); tune(P, 'wood_flute', "S R m P | N2/ S'2~ | n D P m | G R2~ - | R m P N | S' R'/ N S' | n D P m.5 G.5 | R2 S2~", b, sa, 8 * b, .26, .1, 1, glide=.11); tune(P, 'violins', "S4 | R2 m2 | P4 | N2 S'2", b, sa, 16 * b, .13, -.35, 0, a=.3, r=.6); chords(P, 'cello', "S P|m D|P, N|S P", b, sa, 4, 8 * b, .13, 0, .3, .6, build=.6); tabla_(P, "ge . . na . . ge . . na . ti ge . na .", b, .25, 24 * b, .22, .15, .9, build=.6)
def despair(P, b, sa):
    """No way out. Todi, bare and heavy: a low cello, long silences, one deep drum like a slow heart."""
    drone(P, sa - 2, .05, 6, 1.6); sa -= 2; tune(P, 'cello', "S2 r g3~ -2 | r S N,3~ -3 | d,2/ N, S4~ - | g M/ g.5 r.5 S3~ -2 | r2 S4~ -2", b, sa, 2 * b, .30, 0., 0, vib=.12, glide=.22, a=.15, r=.8, swell=.4); beat_(P, 'big', "x.o.............", b, .5, b, .40, 0, .72); chords(P, 'bass', "S|S|d,|S", b, sa, 8, 0., .20, 0, .8, 1.5); aah(P, "S r|S g|N, d,|S r", b, sa, 8, 12 * b, .035, men=True); one(P, 'gong_soft', 14 * b, .16, 0, .8)
def war(P, b, sa):
    """Two armies. Bhairav, dark and proud: conches, war drums, low brass, strings that gallop."""
    conch(P, .0, sa + 7, 2.4, .20); conch(P, 1.1, sa + 12, 2.4, .20); t = 6 * b; beat_(P, 'big', "X..X..X.X..X.XX.", b, .5, t, .70); beat_(P, 'tom', "x.xxx.xxx.xxxxxx", b, .5, t, .34, .3, .8); beat_(P, 'frame', "X.x.XxX.X.x.XxXx", b, .5, t, .42, -.3); tabla_(P, "ti ke te ti ke te ti ke", b, .25, t, .16, .45, .85); run(P, 'celli_short', "S S r S G S r S S S G S m G r S", b, sa, .25, t, .26, -.25, -1); run(P, 'celli_short', "S r G m P m G r", b, sa, .5, t + 32 * b, .18, .35, 0)
    tune(P, 'trombone', "S4 | r2 S2 | G2 r2 | S4 | P4 | d2 P2 | m2 G2 | r2 S2~", b, sa, t, .30, .1, -1, vib=.03, a=.03); tune(P, 'horn', "- - - - | - - - - | P d N2/ | S'4~ | S' N d P | m G r2 | G m P2 | S'4~", b, sa, t, .26, -.1, 0, vib=.04); tune(P, 'violins', "S'4 | N2 d2 | P4 | d2 N2", b, sa, t + 32 * b, .16, .4, 0, a=.05, double=-12); aah(P, "S P|r d|G P|S P", b, sa, 4, t + 16 * b, .05, men=True); beat_(P, 'cymbal', "X" + "." * 31, b, .5, t, .22)
def duel(P, b, sa):
    """One against one. Seven beats, so nobody can rest: tabla, a hard plucked string, short bows. Charukeshi."""
    tabla_(P, "Dha . ti ta ge ti ta Dhin . na ti Ta ge na", b, .5, 0., .38, .1, 1.); run(P, 'zither', "S - S n, S - d, S - G m G R S", b, sa, .5, 0., .34, -.2, -1, sitar=True); run(P, 'celli_short', "S S S S S S S n, n, n, d, d, d, d,", b, sa, .5, 14 * b, .24, .2, 0); beat_(P, 'frame', "X.....X...X...", b, .5, 7 * b, .46, 0, .9); tune(P, 'violin', "S'2 n d P m G | m1.5/ P.5 d3~ -2 | G m P d n S' R' | S'4~ n.5 d.5 P -", b, sa, 14 * b, .24, .25, 0, rest=0, vib=.10, a=.02); beat_(P, 'dar_snap', "..x..x...x.x.x", b, .5, 14 * b, .20, .5); one(P, 'cresc', max(0, 12 * b - 2.), .18)
def tension(P, b, sa):
    """The loaded dice. Puriya Dhanashree, a raga that never settles: ticking wood, plucked low strings, breath held."""
    drone(P, sa, .04, 6, 1.3); beat_(P, 'log_hi', "x..o..x.o..x....", b, .5, 0., .24, .45, 1.3); beat_(P, 'log_lo', "X.......x.......", b, .5, 0., .30, -.4); run(P, 'celli_short', "S - - r - - S - N, - - S - - - -", b, sa, .5, 4 * b, .28, -.1, -1); chords(P, 'viola', "S r|S M|r M|S d", b, sa, 8, 8 * b, .07, 0, 1.2, 1., build=.7); tune(P, 'zither', "N, r G M/ P2 - - | M d P M G r - - | N r'^ N d P2 - - | M G r2 S2 - -", b, sa, 8 * b, .30, .2, 0, sitar=True); tune(P, 'violins', "S'8 | r'8 | N8 | S'8", b, sa, 24 * b, .055, .3, 1, a=1.2, r=1.); beat_(P, 'big', "x.o.............", b, .5, 8 * b, .30, 0, .8, build=.6)
def demon(P, b, sa):
    """The ten-headed king walks in. Lalit, both fourths side by side: low brass, gongs, a rattle drum, men's voices."""
    sa -= 2; beat_(P, 'gong', "X" + "." * 31, b, .5, 0., .40, 0, .75); beat_(P, 'big', "X...x...X..x.x..", b, .5, 0., .62, 0, .8); beat_(P, 'dar_high', "xxxxxx..........", b, .125, 6 * b, .12, .5, .8); tune(P, 'trombone', "S3 r | G2 r S | m M/ m G | r2 S2~ | S3 r | G m M2/ | d2 M m | G r S2~", b, sa, 4 * b, .38, 0., -1, vib=.03, a=.05); chords(P, 'bass', "S|r|S|N,", b, sa, 4, 0., .24, 0, .2, .5); aah(P, "S r|S G|m M|S r", b, sa, 4, 8 * b, .075, men=True); run(P, 'celli_short', "S - S S r - S -", b, sa, .5, 20 * b, .28, .2, -1); tune(P, 'oboe', "S'2 r'.5 S'.5 N | M.5 m.5 G2~ - | - - - - | - - - -", b, sa, 20 * b, .12, .35, 0, glide=.15)
def wonder(P, b, sa):
    """The gods, the heavens, a miracle. Kalyan: bells, harp, voices, a flute from very far up."""
    drone(P, sa, .045); run(P, 'harp', "S P S' G' M' P' M' G' | S R' G' P' N' P' G' R' | S M D S' R' G' R' S' | N, P R' G' P' G' R' N", b, sa, .5, 0., .17, 0, 0, wide=.5); aah(P, "S G P|S G N|R M D|S R P", b, sa, 4, 0., .060, .3); chords(P, 'violins', "S' G'|N R'|M' D|S' P", b, sa, 4, 8 * b, .06, 0, 1., 1.); tune(P, 'wood_flute', "G' M'/ P'3~ -3 | N' D' P' M' G'3~ - | R' G' M' P'/ D'2 N'2 | N'4~ -4", b, sa, 8 * b, .20, .2, 0, glide=.14, r=.6); one(P, 'marktree', 3 * b, .16, .3); beat_(P, 'temple_bell', "x...............", b, .5, 4 * b, .12, -.4, 1.25); tune(P, 'cello', "S8 | R8 | S8 | P,8", b, sa, 8 * b, .12, -.2, 0, a=.8, r=1.)
def devotion(P, b, sa):
    """A song to Hanuman. A bhajan in Kafi: hand drum, finger cymbals, clapping time, lute and a reed that sings the verse."""
    drone(P, sa, .05); tabla_(P, "Dha ge na ti na ke Dhin na", b, .5, 0., .36, .1, .94); beat_(P, 'manjira', "x.x.x.x.", b, .5, 4 * b, .15, .4); beat_(P, 'dar_snap', "..x...x.", b, .5, 8 * b, .14, -.4, .9); run(P, 'strum', "S P g P S P m P S P g P R P S P", b, sa, .5, 0., .15, -.3)
    V = "S R g m | P2 P n.5 P.5 | m P g R | S4~ | S R g m | P D n D | P m g.5 m.5 R | S4~"; W = "P P n N | S'2 S'2~ | n S' R' g'/ | R' S'2~ - | n.5 S'.5 n D P | m P D.5 P.5 m | g R g m.5 g.5 | R2 S2~"; tune(P, 'oboe', V + ' | ' + W, b, sa, 8 * b, .24, .05, 0, glide=.10); tune(P, 'wood_flute', V + ' | ' + W, b, sa, 8 * b, .16, .3, 1); chords(P, 'cello', "S P|S P|m D|S P|S P|m D|P, R|S P", b, sa, 4, 8 * b, .10); aah(P, "S P|S P|m D|S P", b, sa, 4, 40 * b, .045)
def wedding(P, b, sa):
    """A wedding, a birth, a festival. Two shehnais over their drone, kettle drums in six."""
    chords(P, 'oboe', "S|S", b, sa, 6, 0., .055, 0, .1, .1); beat_(P, 'frame', "X.xx.xX.x.xx", b, .5, 0., .44, -.2, 1.05); beat_(P, 'big', "X.....X..x..", b, .5, 0., .46); tabla_(P, "Dha . ti dha ti na Ta . ti dha ti na", b, .5, 0., .30, .3, 1.05); beat_(P, 'manjira', "x..x..x..x..", b, .5, 0., .15, .5); beat_(P, 'sleigh', "x.....", b, .5, 6 * b, .10, -.5)
    M_ = "S.5 R.5 m P2 D.5 P.5 m | S'2/ n D P2~ | m P D n.5 D.5 P m | G2 R G.5 R.5 S2~ | m P N S'2 R'.5 S'.5 | R' G'.5 R'.5 S' N S'2~ | n D P m P.5 m.5 G | R2 G.5 R.5 S3~"; tune(P, 'oboe', M_, b, sa, 6 * b, .30, -.15, 0, glide=.07, a=.02, r=.06, double=.08); tune(P, 'oboe', M_, b, sa, 6 * b, .15, .3, 1, glide=.07, a=.02, r=.06); beat_(P, 'cymbal', "X" + "." * 23, b, .5, 6 * b, .12)
def court(P, b, sa):
    """The palace. Darbari, the raga of kings, slow and wide: sitar, strings, a deep drum."""
    drone(P, sa, .06); tune(P, 'zither', "S R/ g3~ R S - | d, n, S2~ -4 | R g~ m R2~ S -2 | n, S R2~ d,2~ n, P, | P,4~ -4", b, sa, 2 * b, .40, .1, 0, sitar=True, glide=.2); chords(P, 'cello', "S P|n, m|d, g|P, R", b, sa, 8, 8 * b, .13, 0, .5, .8); chords(P, 'viola', "S g|n, R|d, S|n, R", b, sa, 8, 8 * b, .07, 0, .6, .8); beat_(P, 'big', "X.......x.......", b, .5, 8 * b, .36, 0, .85); tabla_(P, "Dha . . dhin . . na . ta . ti na . . ge .", b, .5, 16 * b, .24, .2, .9); beat_(P, 'temple_bell', "x...............................", b, .5, 0., .12, -.4)
def exile(P, b, sa):
    """Walking away from home. Vrindavani Sarang, the raga of the midday road: flute, a lute that walks, a frame drum like footsteps."""
    drone(P, sa, .04); beat_(P, 'frame_soft', "x..o..x..o..x.o.", b, .5, 0., .36, 0, .95); run(P, 'strum', "S P S' P n, m n P S P S' P R m P m", b, sa, .5, 0., .16, -.3); tune(P, 'wood_flute', "R m P2~ | n P m R | S2 n,/ S | R4~ | m P N S'/ | R'2 S'.5 n.5 P | m R m.5 P.5 R | S3~ -", b, sa, 8 * b, .26, .15, 1, glide=.12); tune(P, 'violins', "S4 | n,4 | S4 | R4 | m4 | P4 | R4 | S4", b, sa, 40 * b, .12, -.3, 0, a=.4, r=.7); chords(P, 'cello', "S|n,|S|R|m|P,|R|S", b, sa, 4, 8 * b, .13, 0, .3, .6); beat_(P, 'shaker', "o.x.", b, .5, 24 * b, .08, .5)
def river(P, b, sa):
    """Ganga. Megh, the raga of water: running harp, the sea in a drum, one long bowed line."""
    drone(P, sa, .035); one(P, 'ocean', 0., .16, .2); one(P, 'ocean', 9., .14, -.3); one(P, 'ocean', 19., .14, .3); one(P, 'ocean', 28., .14, 0); run(P, 'harp', "S P S' R' m' R' S' P n, P n R' m' R' n P m, m S' R' P' R' S' m P, R P n R' n P R", b, sa, .25, 0., .13, 0, 0, wide=.6); tune(P, 'violin', "S4/ | R2 m2/ | P4~ | n2 P2 | m R/ m2 | P2 n S'/ | R'3~ S'.5 n.5 | P4~", b, sa, 8 * b, .24, -.1, 0, vib=.15, glide=.18, a=.10, r=.4); chords(P, 'viola', "S P|n, m|S R|P, R", b, sa, 8, 8 * b, .06, 0, .8, 1.); aah(P, "S P R'|n, m P", b, sa, 8, 16 * b, .035)
def night(P, b, sa):
    """The forest at night. Malkauns, the raga of midnight: a low flute, crickets, wood far away, something that watches."""
    drone(P, sa, .05, 5, 1.4); u = tt(P.T); cr = sum(np.sin(TAU * q * u) * np.clip(np.sin(TAU * w * u) - .2, 0, 1) * (np.sin(TAU * v * u + k) > .1) for k, (q, w, v) in enumerate(((4300, 27, .55), (4750, 31, .41), (3900, 24, .33)))); P.put(cr * env(len(u), 1., 1.), 0., .010, .5); P.put(np.roll(cr, SR // 3), 0., .007, -.6)
    tune(P, 'wood_flute', "S/ g2~ m.5 g.5 S2 -2 | n, d,/ n, S3~ -2 | g m d2/~ m g -2 | m.5 g.5 S3~ -4", b, sa, 3 * b, .32, .1, 0, glide=.20, a=.08, r=.5, vib=.16); beat_(P, 'log_lo', "x......o....o...", b, .5, 8 * b, .24, -.5, .8); beat_(P, 'log_hi', ".........x.o....", b, .5, 8 * b, .13, .6, .9); chords(P, 'bass', "S|n,|d,|S", b, sa, 8, 8 * b, .16, 0, 1., 1.2); tune(P, 'violins', "S'8 | n8 | d8 | S'8", b, sa, 16 * b, .04, -.2, 0, a=1.5, r=1.4)
def comedy(P, b, sa):
    """Bhima is hungry. A fat bassoon that struts, pots and pans, a sitar that slips on the last note."""
    run(P, 'bassoon', "S - P, - S - P, - m, - S - P, - N, -", b, sa, .5, 0., .40, -.2, 0); beat_(P, 'log_hi', "..x...x...x.x.x.", b, .5, 0., .26, .3, 1.15); beat_(P, 'log_lo', "x...x...x...x...", b, .5, 0., .28, -.3, 1.1); tabla_(P, "ge . ti . ta . ti ge ge . ti . ta ti ta .", b, .5, 4 * b, .28, .15, 1.1); tune(P, 'bassoon', "S.5 R.5 G.5 R.5 S P, | m.5 G.5 R.5 G.5 S -1 | S.5 R.5 G.5 m.5 P D | P.5 M.5 P -2 | D.5 P.5 m.5 G.5 m.5 G.5 R.5 S.5 | R G.5 R.5 S -1", b, sa, 4 * b, .40, .1, 1, rest=4, a=.004); tune(P, 'zither', "- - - - | - - S'.5/ P.5/ S/ | - - - - | - - G.5/ R.5/ S,/", b, sa, 4 * b, .34, .4, 0, sitar=True, glide=.16); beat_(P, 'manjira', "...............x", b, .5, 4 * b, .16, .5)
def vow(P, b, sa):
    """A promise that costs a whole life. Asavari: slow drums, men's voices, brass, and one conch at the end."""
    drone(P, sa, .05); beat_(P, 'big', "X.......X...x...", b, .5, 0., .56, 0, .8); one(P, 'timp_roll', max(0, P.T - 4.6), .26); chords(P, 'cello', "S P|d, m|g, g|P, R", b, sa, 4, 0., .16, 0, .3, .5, build=.4); aah(P, "S P S'|S m d|g n S'|R P n", b, sa, 4, 8 * b, .060, .5, men=True); tune(P, 'horn', "S2 R m | P3~ - | d2 P m.5 P.5 | g2 R2 | S2 R m | P d/ S'2~ | n d P2 | S4~", b, sa, 8 * b, .32, 0., 0, vib=.04, a=.07, r=.4); tune(P, 'violins', "S'4 | d4 | n4 | P4", b, sa, 24 * b, .13, .3, 0, a=.3, r=.6, double=-12); conch(P, max(0, P.T - 2.4), sa + 7, 2.8, .16)
def rage(P, b, sa):
    """Draupadi asks her question. Adana, fire that is still held in: trembling strings, a bowed cry, drums that come closer."""
    run(P, 'celli_short', "S S S S S S R S g g g g m m R S", b, sa, .25, 0., .28, -.2, -1, build=.4); beat_(P, 'big', "X......xX...x.xx", b, .5, 4 * b, .60, 0, .9, build=.5); beat_(P, 'frame', "..x..x....x..xxx", b, .5, 12 * b, .42, .3, build=.4); tune(P, 'violin', "S' n.5 S'.5 R'2~/ | S'.5 n.5 d.5 n.5 P2~ | m.5 P.5 n/ S'2~ | g'^ m'.5 R'.5 S'2~ | n S' R' S'.5 n.5 | d/ n P2~ | g m R S | S4~", b, sa, 8 * b, .28, .1, 0, vib=.18, glide=.12, a=.03); chords(P, 'viola', "S P|g n|m d|S P", b, sa, 4, 8 * b, .10, 0, .08, .3); tune(P, 'trombone', "S4 | n,4 | d,2 n,2 | S4", b, sa, 24 * b, .22, -.1, 0, a=.05); aah(P, "S P|n m|d g|S P", b, sa, 4, 24 * b, .045)
def victory(P, b, sa):
    """They won. The tune of the channel, dancing: dhol, brass, shehnai, cheering cymbals."""
    beat_(P, 'big', "X..x..X.X..x..X.", b, .5, 0., .60); beat_(P, 'frame', "x.xX.xx.x.xX.xxx", b, .5, 0., .44, -.25, 1.1); tabla_(P, "Dha ti ti ta ge na ti na Ta ti ti ta ge na dha na", b, .25, 0., .28, .3, .95); beat_(P, 'manjira', "x.xx", b, .5, 0., .14, .5); conch(P, 0., sa + 7, 2., .18); t = 8 * b; tune(P, 'horn', THEME, b, sa, t, .30, -.1, 0, vib=.03, a=.03); tune(P, 'oboe', THEME, b, sa, t, .16, .25, 1, a=.02, r=.1); tune(P, 'violins', THEME, b, sa, t + 32 * b, .20, .3, 1, a=.03, double=-12); chords(P, 'trombone', "S P|m D|G P|S P", b, sa, 4, t, .13, -1, .04, .2); run(P, 'celli_short', "S P S' P S P S' P m D S' D m D S' D", b, sa, .5, t, .22, .1, -1); beat_(P, 'cymbal', "X" + "." * 31, b, .5, t, .22)
def lesson(P, b, sa):
    """What it all meant. The tune of the channel again, slowly and alone: sitar, then a flute, warm strings, one bell."""
    drone(P, sa, .055); tune(P, 'zither', THEME, b, sa, 2 * b, .36, -.1, 0, sitar=True, glide=.16); tune(P, 'wood_flute', "- - - - | - - S'2/ | - - - - | D P2~ - | - - - - | - - S' D/ | P G R G | S4~", b, sa, 2 * b, .24, .25, 1, glide=.14, r=.5); chords(P, 'violins', "S P|D, m|G P|S P|G D|m D|G, P|S P", b, sa, 4, 10 * b, .07, 0, .9, 1.); chords(P, 'cello', "S|m,|G,|S|G,|m,|P,|S", b, sa, 4, 2 * b, .14, 0, .5, .8); beat_(P, 'temple_bell', "x...............................", b, .5, 2 * b, .10, .4, 1.25); run(P, 'harp', "S P S' G' S' P", b, sa, .5, 18 * b, .08, .2, wide=.4)
def cliffhanger(P, b, sa):
    """Something is about to happen, and then the picture cuts. It climbs until the last second and breaks off."""
    T = P.T; chords(P, 'bass', "S", b, sa, 64, 0., .24, 0, .6, .05, until=T - .1); [P.put(note('violins', sa + 12 + n, T - t0 - .12, lambda u, k=k: k * (u / T) ** 2, .5, .04, .05), t0, .10, q) for t0, n, k, q in ((0., 0, 1., -.4), (T * .3, 7, 1., .4), (T * .55, 12, 2., 0.))]; t, d = .4, .9
    while t < T - .15: one(P, 'big', t, .30 + .4 * t / T, 0, .9, .8); one(P, 'frame_mute', t + d * .5, .14 + .3 * t / T, .3); t += d; d = max(.11, d * .90)
    run(P, 'celli_short', "S S r S S S r S", b, sa, .25, T * .4, .26, -.2, -1, until=T - .1, build=.8); aah(P, "S r M", b, sa, 64, T * .45, .06, .9); x, _ = sample('perc', 'cresc'); P.put(np.interp(np.arange(0, len(x) / FS) * FS, np.arange(len(x)), x), max(0, T - len(x) / 44100), .30); k = int((T - .06) * SR); [B.__setitem__(slice(k, None), 0) for B in (P.b, P.dry)]
def lullaby(P, b, sa):
    """A mother and her child. A cradle song in three: flute, harp, almost nothing else."""
    drone(P, sa, .035); run(P, 'harp', "S P G' | S P G' | m, m D | S P G' | S P G' | P, P R' | G, P G' | S P S'", b, sa, 1., 0., .20, -.15, 0, wide=.2); tune(P, 'wood_flute', "G2 P | G2~ - | m D P.5 m.5 | G3~ | P2 S'/ | D.5 P.5 G2~ | R G.5 m.5 R | S3~", b, sa, 6 * b, .24, .1, 1, glide=.13, vib=.14); tune(P, 'violins', "S3 | S3 | m3 | S3 | S3 | R3 | G3 | S3", b, sa, 30 * b, .08, -.3, 0, a=.5, r=.8); beat_(P, 'temple_bell', "x.....", b, 1., 6 * b, .06, .5, 1.6)
def practice(P, b, sa):
    """Boys who learn, somebody who trains. Hamsadhwani with a drummer who counts out loud on the skins: tabla, sitar, bows."""
    tabla_(P, "Ta . ke ti na ti Dha . ti re ke ta Dhin na ge na Dha ti ti dha ti ti Dha ge na ti na ke Dhin . na .", b, .25, 0., .40, .1, 1.); run(P, 'zither', "S - G P - N P G R - P N - R' N P", b, sa, .5, 4 * b, .32, -.2, 0, sitar=True); run(P, 'celli_short', "S - S - S - P, N,", b, sa, .5, 12 * b, .26, .2, 0); beat_(P, 'frame', "X...x..xX...x.x.", b, .5, 12 * b, .40, 0, .95); tune(P, 'violins', "S' N P G | P2 N2 | R' S' N P | G R S2", b, sa, 20 * b, .16, .3, 0, a=.03, r=.1); beat_(P, 'shaker', "x.o.", b, .5, 12 * b, .10, .5)
TRACKS = dict(  # name: (piece, beats a minute, sa, when to use it)
    introduction=(introduction, 92, 50, 'the title, the start of a series'), village=(village, 96, 52, 'home, childhood, everyday life'), playful=(playful, 126, 50, 'games, tricks, monkeys'), practice=(practice, 116, 50, 'training, school, clever work'),
    love=(love, 74, 52, 'falling in love, tenderness'), lullaby=(lullaby, 84, 53, 'a mother and a child, sleep'), wedding=(wedding, 118, 50, 'weddings, births, festivals'), devotion=(devotion, 100, 50, 'prayer, Hanuman, the Chalisa'),
    court=(court, 66, 48, 'a palace, a king decides'), river=(river, 72, 50, 'Ganga, the sea, rain'), wonder=(wonder, 72, 50, 'gods, heaven, miracles'), night=(night, 62, 50, 'a dark forest, secrets'), exile=(exile, 80, 50, 'a journey, leaving home'),
    hope=(hope, 78, 52, 'light after darkness, help arrives'), grief=(grief, 58, 52, 'death, goodbye'), despair=(despair, 54, 50, 'no way out, guilt'), tension=(tension, 84, 50, 'the dice, a trap, a secret'), demon=(demon, 76, 50, 'Ravana, a monster, evil comes in'),
    vow=(vow, 66, 50, 'an oath, a sacrifice, fate'), rage=(rage, 104, 50, 'anger, injustice, revenge'), duel=(duel, 208, 50, 'one against one, a chase'), war=(war, 138, 50, 'armies, a great battle'), victory=(victory, 124, 50, 'triumph, the hero returns'), comedy=(comedy, 112, 48, 'jokes, eating, failing'),
    lesson=(lesson, 70, 50, 'the moral, the last picture'), cliffhanger=(cliffhanger, 120, 50, 'the last 8 to 15 seconds before a cut'))
OLD = dict(heroic='victory', battle='war', tense='tension', sad='grief', devotional='devotion', mystery='night')
BEATS = dict(love=3, duel=7, wedding=6, lullaby=3); BAR = [2.]
def bar(name): name = OLD.get(name, name); return BEATS.get(name, 4) * 60 / TRACKS[name][1]
def make(name, T, key=0, seed=7):
    """A piece of T seconds, stereo, with its room; it rings out for a few seconds more."""
    global R_; R_ = np.random.default_rng(seed); fn, bpm, sa, _ = TRACKS[OLD.get(name, name)]; P = Piece(T); BAR[0] = bar(name); KEY[0] = sa + key - (2 if fn in (despair, demon) else 0); fn(P, 60 / bpm, sa + key); x = P.b + P.dry
    if fn is not cliffhanger: k = int(T * SR); e = np.ones(len(x)); e[k:] = np.exp(-np.arange(len(x) - k) / SR * 1.5); x = x * e[:, None]
    x = verb(sosfilt(butter(2, 32, 'high', fs=SR, output='sos'), x, axis=0), 2.6 if fn not in (cliffhanger, duel, practice, playful, comedy) else 1.4, .30 if fn is not cliffhanger else .0); loud = np.sqrt((x[:int(T * SR)] ** 2).mean()) + 1e-9; x = x / loud * .115; p = np.abs(x).max(); return np.tanh(x / max(1., p / .95) * 1.02)
_made = {}; SA = 50; SHORT = 7.
def bed(m, t0, t1, name='introduction', key=0, g=1., lead=True, drums=True, build=0., seed=7):
    """Lays a piece between two moments. It ends on the last full bar before t1, its tune comes home, and it rings into what follows. Every piece of a film has the
    same Sa, so one can follow another. Two pieces that touch are handed over: the new one comes in quietly under the last notes of the old one."""
    name = OLD.get(name, name); last = name == 'cliffhanger'; T = t1 - t0 if last else max(1, math.floor((t1 - t0 + .35) / bar(name))) * bar(name); cues = m.__dict__.setdefault('cues', []); strict = not os.environ.get('MUSIC_LENIENT')
    if strict and T < SHORT and not last: raise ValueError(f"mu.bed({t0:.1f}, {t1:.1f}, '{name}') has room for only {T:.1f} s of full bars. A piece needs at least {SHORT:.0f} s to say something: let the one before go on, or use mu.air (wind, birds) and noises alone here")
    for a, e, n in cues:
        if strict and min(t0 + T, e) - max(t0, a) > .6: raise ValueError(f"the pieces '{n}' ({a:.1f} to {e:.1f}) and '{name}' ({t0:.1f} to {t0 + T:.1f}) play at the same time: end one before the other begins")
    touch_ = any(-.6 <= t0 - e < 1.5 for _, e, _ in cues); cues.append((t0, t0 + T, name)); sa = TRACKS[name][2]; c = (name, round(T, 2), key, seed); x = _made[c] if c in _made else _made.setdefault(c, make(name, T, key + SA - sa, seed))
    n = int(T * SR); u = np.clip(np.arange(len(x)) / n, 0, 1); a = 2.2 if touch_ else .04 if t0 < .5 else .7; e = (1 - build + build * u) * np.clip(np.arange(len(x)) / (a * SR), 0, 1) ** .8 * g * .85; i = int(max(0, t0) * SR); k = min(len(x), m.n - i); m.m[i:i + k] += (x * e[:, None])[:k]
def bird(kind, q):
    """One call of one bird."""
    if kind == 0: n = q.integers(2, 5); L = [(q.uniform(3300, 3900), q.uniform(4300, 5000), .09, .06)] * n                       # two or three short whistles up
    elif kind == 1: n = q.integers(5, 10); f0 = q.uniform(4600, 5600); L = [(f0 * 1.05, f0 * .92, .035, .035)] * n               # a quick trill
    elif kind == 2: f0 = q.uniform(1050, 1250); L = [(f0, f0 * 1.02, .16, .10), (f0 * 1.18, f0 * 1.45, .30, .5)]                 # the koel: ku-OOO
    else: f0 = q.uniform(520, 600); L = [(f0, f0 * .94, .20, .12), (f0 * 1.02, f0 * .96, .34, .14), (f0 * .98, f0 * .92, .22, .1)]  # a dove far away
    out = []
    for a, b_, d, r in L: t = tt(d); u = t / d; ph = TAU * np.cumsum(a * (b_ / a) ** u * (1 + .004 * np.sin(TAU * 38 * t))) / SR; out += [(np.sin(ph) + .12 * np.sin(2 * ph)) * np.sin(np.pi * u) ** .8, np.zeros(int(r * SR))]
    return np.concatenate(out)
def air(m, t0, t1, kind='forest', g=1., seed=3):
    """The sound of a place, with no music: forest, village, night, river, palace, mountain, battlefield, rain, fire. It may run under everything, and it is all there is when the music is silent."""
    q = np.random.default_rng(seed); d = t1 - t0; n = int(d * SR); t = np.arange(n) / SR; gust = lambda s, lo, hi: bp(q.normal(size=n), lo, hi) * (.45 + .55 * np.clip(.5 + .5 * np.sin(TAU * .083 * t + s) + .4 * np.sin(TAU * .19 * t + 2 * s), 0, 1.4)); x = np.zeros((n, 2)); put = lambda y, at, gg, pan: (lambda i, y: x.__setitem__(slice(i, i + len(y)), x[i:i + len(y)] + y[:, None] * gg * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)])))(int(at * SR), y[:max(0, n - int(at * SR))])
    W_ = dict(forest=(.030, 220, 900), village=(.018, 200, 800), night=(.016, 150, 600), river=(.05, 350, 3200), palace=(.010, 90, 420), mountain=(.07, 160, 1100), battlefield=(.055, 130, 800), rain=(.07, 1500, 9000), fire=(.03, 80, 500))[kind]; [put(gust(s, *W_[1:]), 0, W_[0], p) for s, p in ((0., -.6), (2.1, .6))]
    if kind in ('forest', 'village'):
        put(gust(4., 2500, 7000), 0, .006, .1); at = q.uniform(.2, 1.)
        while at < d - .6: k = q.choice(4, p=(.40, .26, .14, .20)); put(bird(k, q), at, (.030, .018, .020, .030)[k] * q.uniform(.4, 1.1), q.uniform(-.9, .9)); at += q.exponential(1.5 if kind == 'forest' else 2.4) + .35
    if kind == 'night': cr = sum(np.sin(TAU * f_ * t) * np.clip(np.sin(TAU * w * t) - .2, 0, 1) * (np.sin(TAU * v * t + k) > .1) for k, (f_, w, v) in enumerate(((4300, 27, .55), (4750, 31, .41), (3900, 24, .33)))); put(cr, 0, .012, .5); put(np.roll(cr, SR // 3), 0, .009, -.6); [put(bird(3, q), a, .02, q.uniform(-.8, .8)) for a in np.arange(2., d - 1.5, 6.5)]
    if kind == 'fire': import music; put(music.crackle(d)[:n], 0, .10, 0)
    e = np.clip(t / min(1.2, d / 3), 0, 1) * np.clip((d - t) / min(1.5, d / 3), 0, 1); i = int(max(0, t0) * SR); x = verb(x, 1.8, .35) * e[:, None] * g; k = min(n, m.n - i); m.air_ = m.__dict__.get('air_', np.zeros((m.n, 2))); m.air_[i:i + k] += x[:k]
def well_put(m):
    """Is the music laid out with sense? Called before the mix."""
    c = sorted(m.__dict__.get('cues', [])); most = 1 + int(m.T / 16)
    if len(c) > most and not os.environ.get('MUSIC_LENIENT'): raise ValueError(f"{len(c)} pieces of music in {m.T:.0f} s ({', '.join(n for _, _, n in c)}): at most {most}. Fewer, longer pieces, and stretches with only mu.air and noises between them")
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for n in sys.argv[2:] or TRACKS: T = 14. if n == 'cliffhanger' else 38.; x = make(n, T); x = x[:int((T + (0 if n == 'cliffhanger' else 3)) * SR)]; x[-int(.4 * SR):] *= np.linspace(1, 0, int(.4 * SR))[:, None]; sf.write(f'{out}/{n}.wav', x, SR); print(n, f'{len(x) / SR:.0f}s', f'peak {np.abs(x).max():.2f}', flush=True)
