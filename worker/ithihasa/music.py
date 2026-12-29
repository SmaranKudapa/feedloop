"""Music by mood, and more noises. bed(m, t0, t1, 'battle') lays a full arrangement (drone, chords, rhythm, tune) between two moments; stack hits and noises on top.
moods: heroic battle tense playful wonder sad devotional mystery"""
from sound import *
# ------------------------------------------------ instruments
def tanpura(n, d):
    t = tt(d); x = 0
    for k in range(1, 14): x = x + np.sin(TAU * f(n) * k * t + .6 * np.sin(TAU * .5 * t + k)) / k ** .8 * np.exp(-t * (.25 + .05 * k)) * (1 + .5 * np.sin(TAU * (.7 + .13 * k) * t + k))
    return x / 4 * env(len(t), .02, .5)
def sitar(n, d=1.6, bend=0.):
    t = tt(d); fr = f(n) * 2 ** (bend * np.exp(-t * 9) / 12); ph = TAU * np.cumsum(fr) / SR; x = sum(np.sin(ph * k + .8 * np.sin(ph * .5)) / k ** 1.05 * np.exp(-t * (1.6 + .45 * k)) for k in range(1, 12)); return np.tanh(1.6 * x) * .5 * np.clip(t / .003, 0, 1) * env(len(t), .003, .15)
def tabla(k='na'):
    if k == 'ge': t = tt(.55); return np.sin(TAU * np.cumsum(78 * (1 + .55 * np.exp(-t * 7))) / SR) * np.exp(-t * 7) * 1.1
    fr, q = dict(na=(415, 16), tin=(330, 9), ti=(520, 40))[k]; t = tt(.4); return (np.sin(TAU * fr * t) + .6 * np.sin(TAU * fr * 2.02 * t) * np.exp(-t * 12) + .3 * np.sin(TAU * fr * 3.01 * t) * np.exp(-t * 25)) * np.exp(-t * q) * .7 + .25 * bp(noise(.4)[:len(t)], 2000, 8000) * np.exp(-t * 120)
def dhol(a=1.): return a * (drum(74, .5, .5, 1.6) + .0)
def horn(n, d, br=1400): x = strings(n, d, br, .08, .35) + .5 * strings(n - 12, d, br * .7, .1, .35); return np.tanh(x * 1.6) * .7
def choir(n, d):
    t = tt(d + .8); x = 0
    for k in range(5): v = np.cumsum(f(n) * 2 ** ((k - 2) * .07 / 12) * (1 + .006 * np.sin(TAU * (4.6 + .3 * k) * t + k))) / SR; x = x + 2 * (v % 1) - 1
    return (bp(x, 450, 900) * 1.4 + bp(x, 1000, 1400) * .6 + bp(x, 2500, 3200) * .15) / 3 * env(len(t), .5, .8)
# ------------------------------------------------ noises
def shankh(d=2.2, n=57): t = tt(d); fr = f(n) * (1 - .06 * np.exp(-t * 4)) * (1 + .008 * np.sin(TAU * 5 * t)); ph = TAU * np.cumsum(fr) / SR; return np.tanh(2.2 * (np.sin(ph) + .55 * np.sin(2 * ph) + .35 * np.sin(3 * ph))) * env(len(t), .18, .6) * .7 + .06 * bp(noise(d)[:len(t)], 600, 3000) * env(len(t), .1, .5)
def clang(p=1900, d=.9): t = tt(d); return sum(a * np.sin(TAU * p * m * t) * np.exp(-t * q) for m, a, q in ((1, 1, 7), (1.53, .7, 9), (2.37, .6, 12), (3.1, .4, 16), (4.2, .3, 22))) * .5 + .8 * bp(noise(d)[:len(t)], 2500, 11000) * np.exp(-t * 60)
def twang(p=190): t = tt(.45); return np.sin(TAU * np.cumsum(p * (1 + .5 * np.exp(-t * 30))) / SR) * np.exp(-t * 11) + .5 * bp(noise(.45)[:len(t)], 900, 5000) * np.exp(-t * 70)
def whizz(d=.35): t = tt(d); return bp(noise(d)[:len(t)], 2200, 7000) * np.sin(np.pi * t / d) ** 2 + .3 * slide(2600, 1500, d)[:len(t)]
def thud(a=1.): return a * (drum(52, .8, .9, 1.4) + .4 * np.pad(crunch(.2), (0, int(.8 * SR) - len(crunch(.2)))))
def thunder(d=3.): t = tt(d); x = lp(noise(d), 180, 3); x = x / np.abs(x).max(); return x * np.exp(-t * 1.3) * (.6 + .4 * np.sin(TAU * 3.1 * t) * np.sin(TAU * 1.7 * t)) * 1.3 + bp(noise(d)[:len(t)], 800, 6000) * np.exp(-t * 14) * .8
def wind(d, lo=250, hi=900): t = tt(d); return bp(noise(d)[:len(t)], lo, hi) * (.6 + .4 * np.sin(TAU * .4 * t + 1) * np.sin(TAU * .17 * t)) * env(len(t), min(.5, d / 3), min(.6, d / 3))
def crackle(d): t = tt(d); x = lp(noise(d)[:len(t)], 300) * .5; [x.__setitem__(slice(i, i + 300), x[i:i + 300] + rng.normal(size=len(x[i:i + 300])) * np.exp(-np.arange(len(x[i:i + 300])) / 50) * rng.uniform(.3, 1.5)) for i in rng.integers(0, len(x), int(d * 26))]; return bp(x, 120, 7000) * env(len(t), .1, .3)
def waves(d): t = tt(d); return bp(noise(d)[:len(t)], 200, 2600) * (.35 + .65 * np.sin(np.pi * t / 3.2) ** 2) * env(len(t), .4, .6) * .8
def cheer(d=2.): t = tt(d); return sum(bp(noise(d)[:len(t)], a, a * 1.35) * (.7 + .3 * np.sin(TAU * q * t + q)) for a, q in ((480, 3.1), (820, 4.3), (1300, 5.2), (2300, 2.7))) * env(len(t), .35, .7) * .7
def roar(d=1.3, p=75): t = tt(d); ph = np.cumsum(p * (1 + .35 * np.sin(np.pi * t / d)) * (1 + .12 * noise(d)[:len(t)] * .2 + .08 * np.sin(TAU * 23 * t))) / SR; x = 2 * (ph % 1) - 1 + .5 * noise(d)[:len(t)]; return np.tanh(2 * (bp(x, 180, 700) + .7 * bp(x, 900, 1800) + .8 * lp(x, 160))) * env(len(t), .08, .4)
def flap(): return whoosh(.32, 140, 900, .4)
def heartbeat(): x = drum(48, .5, .1, .8); y = np.zeros(int(.75 * SR)); y[:len(x)] += x; i = int(.22 * SR); y[i:i + len(x)] += x[:len(y) - i] * .7; return y
def footstep(a=1.): return a * (lp(crunch(.12), 1800) + .5 * drum(80, .12, .2, .6)[:int(.12 * SR)])
def hoof(): return wood(48) * .5 + crunch(.06).sum() * 0 + np.pad(crunch(.07), (0, int(.5 * SR) - int(.07 * SR))) * .5
def shimmer(d=1.6, up=True): x = np.zeros(int((d + 1.4) * SR)); ns = [74, 78, 81, 86, 90, 93, 98, 102]; ns = ns if up else ns[::-1]; [x.__setitem__(slice(i, i + len(b)), x[i:i + len(b)] + b[:len(x) - i] * .3) for k, n in enumerate(ns) for i, b in ((int(k * d / 8 * SR), bell(n, 1.4)),)]; return x
def riser(d=1.5): t = tt(d); return whoosh(d, 200, 4000, .85)[:len(t)] * .8 + strings(50, d, 2500, d * .9, .02)[:len(t)] * np.linspace(0, 1, len(t)) * .6
def hit(big=1.): """The blow at the top of a scene: drum, low brass, crash."""; x = np.zeros(int(2.6 * SR)); [x.__setitem__(slice(0, len(b)), x[:len(b)] + b[:len(x)] * g) for b, g in ((drum(38, 2.4, .8, 3), 1.), (horn(38, .9), .5), (bp(noise(1.8), 3000, 11000) * np.exp(-tt(1.8) * 3.2), .25))]; return x * big
# ------------------------------------------------ arrangements
MOOD_ = dict(  # beat length, scale (semitones), chords (bass, notes) per bar, drums
    heroic=dict(b=.40, sc=(0, 2, 4, 5, 7, 9, 10, 12), ch=((0, 7, 12, 16), (-2, 5, 10, 14), (-7, 5, 9, 12), (0, 7, 12, 16)), lead='horn', dr='march'),
    battle=dict(b=.36, sc=(0, 1, 4, 5, 7, 8, 10, 12), ch=((0, 7, 12, 15), (1, 8, 13, 17), (-2, 5, 10, 13), (0, 7, 12, 16)), lead='strings', dr='war'),
    tense=dict(b=.52, sc=(0, 1, 3, 5, 6, 8, 10, 12), ch=((0, 6, 12, 15), (1, 7, 13, 16), (0, 6, 12, 15), (-1, 6, 11, 14)), lead='none', dr='pulse'),
    playful=dict(b=.32, sc=(0, 2, 4, 7, 9, 12, 14, 16), ch=((0, 7, 12, 16), (5, 9, 12, 17), (0, 7, 12, 16), (-5, 7, 11, 14)), lead='pizz', dr='tabla'),
    wonder=dict(b=.50, sc=(0, 2, 4, 6, 7, 9, 11, 12), ch=((0, 7, 12, 16, 19), (2, 9, 14, 18), (-5, 7, 11, 14), (0, 7, 11, 16)), lead='flute', dr='none'),
    sad=dict(b=.60, sc=(0, 2, 3, 5, 7, 8, 10, 12), ch=((0, 7, 12, 15), (-4, 8, 12, 15), (3, 7, 10, 15), (-2, 5, 10, 14)), lead='flute', dr='none'),
    devotional=dict(b=.46, sc=(0, 2, 4, 6, 7, 9, 11, 12), ch=((0, 7, 12, 16), (0, 7, 14, 18), (-5, 7, 11, 14), (0, 7, 12, 16)), lead='flute', dr='tabla'),
    mystery=dict(b=.56, sc=(0, 1, 4, 5, 7, 8, 11, 12), ch=((0, 7, 12), (0, 8, 13), (0, 7, 11), (0, 7, 12)), lead='sitar', dr='soft'))
def bed(m, t0, t1, mood='heroic', key=50, g=1., seed=1, lead=True, drums=True, build=0.):
    """build 0..1: starts sparse and grows. The last bar rings out at t1."""
    M_ = MOOD_[mood]; b, sc = M_['b'], M_['sc']; q = np.random.default_rng(seed); put = m.music; i = 0; bar = 4 * b; mel = 4
    if t1 - t0 < .3: return
    put(tanpura(key - 12, t1 - t0 + .8), t0, .055 * g, -.3); put(tanpura(key - 5, t1 - t0 + .6), t0 + b, .035 * g, .3)
    while t0 + i * b < t1 - .06:
        t = t0 + i * b; k = i % 4; ch = M_['ch'][(i // 4) % len(M_['ch'])]; lv = g * (1 - build + build * (t - t0) / max(.1, t1 - t0)); left = t1 - t
        if k == 0: d = min(bar * .96, left); [put(strings(key + n, d, 1500 + 700 * (mood in ('battle', 'heroic', 'wonder')), .05 if mood in ('battle', 'playful') else .3, .35), t, .050 * lv, -.6 + 1.2 * j / max(1, len(ch) - 1)) for j, n in enumerate(ch)]; put(strings(key - 12 + ch[0], d, 700, .06, .25), t, .085 * lv); mood in ('wonder', 'devotional', 'sad') and put(choir(key + 12 + ch[1] % 12, d), t, .05 * lv)
        if mood in ('battle', 'heroic'): [put(strings(key + 12 + ch[(0, 2, 1, 3, 2, 1, 3, 2)[(2 * i + h) % 8] % len(ch)], b * .34, 3400, .012, .07), t + h * b / 2, .042 * lv, (-.4, .4)[h]) for h in (0, 1)]
        if mood in ('playful',): put(pizz(key + (0, 7, 0, 7)[k] + ch[0] % 12), t, .15 * lv, -.3)
        if mood in ('wonder', 'devotional'): [put(pluck(key + 12 + ch[(i * 2 + h) % len(ch)], 1.6), t + h * b / 2, .060 * lv, (-.5, .5)[h]) for h in (0, 1)]
        if mood == 'tense': [put(strings(key + (0, 1)[h] + 12, b * .3, 2300, .01, .06), t + h * b / 2, .035 * lv, (-.4, .4)[h]) for h in (0, 1)]
        if drums:
            dr = M_['dr']
            if dr == 'march': put(drum(54, .9, .4) if k in (0, 2) else drum(88, .5, .5), t, (.42, .22, .36, .26)[k] * lv); k == 3 and put(drum(88, .4, .5), t + b / 2, .2 * lv)
            elif dr == 'war': put(drum(50, .8, .6), t, (.5, .3, .42, .3)[k] * lv); put(dhol(), t + b / 2, .26 * lv, .3); k % 2 and [put(tabla('ti'), t + h * b / 4, .10 * lv, -.4) for h in (1, 3)]
            elif dr == 'pulse': put(heartbeat(), t, .30 * lv) if k % 2 == 0 else None
            elif dr == 'tabla': put(tabla(('ge', 'na', 'tin', 'na')[k]), t, .20 * lv, .2); put(tabla('ti'), t + b / 2, .09 * lv, .35)
            elif dr == 'soft' and k == 0: put(drum(44, 1.6, .1), t, .28 * lv)
        if lead and M_['lead'] != 'none' and i >= 2 and left > b * .8 and q.uniform() < (.8 if k % 2 == 0 else .55):
            mel = int(np.clip(mel + q.integers(-2, 3), 0, 7)); n = key + 12 + sc[mel]; d = b * (1, 2, 1.5)[q.integers(3)]; d = min(d, left)
            L_ = M_['lead']; put({'horn': lambda: horn(n, d), 'strings': lambda: strings(n + 12, d, 3300, .04, .2), 'flute': lambda: flute([(n + 12, d * .5), (n + 12 + (0, 2, -1)[q.integers(3)] * (mood != 'sad'), d * .5)]), 'pizz': lambda: pizz(n + 12), 'sitar': lambda: sitar(n, max(.8, d * 1.4), -1)}[L_](), t, dict(horn=.075, strings=.065, flute=.050, pizz=.11, sitar=.12)[L_] * lv, .1)
        i += 1
    [put(strings(key + n, .7, 1800, .02, .9), t1 - .05, .035 * g, -.5 + j * .3) for j, n in enumerate(M_['ch'][0][:3])]
def sting(m, t, kind='big', key=50):
    """One accent: big (a blow), reveal (rising wonder), comic (two plucked notes and a wood block), dread, resolve."""
    if kind == 'big': m.fx(hit(), t, .9)
    elif kind == 'reveal': m.fx(shimmer(.7), t, .30); [m.music(strings(key + n, 1.4, 2600, .06, .8), t, .06, -.5 + i * .25) for i, n in enumerate((0, 7, 12, 16, 19))]
    elif kind == 'comic': m.fx(pizz(key + 19), t, .30, -.2); m.fx(pizz(key + 12), t + .16, .34, .2); m.fx(wood(key + 24), t + .36, .28)
    elif kind == 'dread': m.fx(rumble(2.), t, .5); [m.music(strings(key - 12 + n, 1.8, 700, .3, .6), t, .11) for n in (0, 1, 6)]
    elif kind == 'resolve': m.fx(bell(key + 36, 3), t, .12); [m.music(strings(key + n, 2., 2200, .2, 1.2), t, .055, -.5 + i * .33) for i, n in enumerate((0, 7, 12, 16))]
