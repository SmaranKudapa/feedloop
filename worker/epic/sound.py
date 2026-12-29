"""Music and sound for a scene, made in code (nothing borrowed): drone, strings, flute, drums, wind, water. python3 sound.py voicedir out.wav"""
import json, sys, os
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly
SR = 48000; T = 27.1; N = int(T * SR) + SR * 2; rng = np.random.default_rng(1); mixb = np.zeros((N, 2)); fxb = np.zeros((N, 2))
def f(n): return 440 * 2 ** ((n - 69) / 12)
def put(b, x, t, g=1., pan=0.):
    i = int(t * SR); x = x[:max(0, N - i)]; b[i:i + len(x), 0] += x * g * np.cos((pan + 1) * np.pi / 4) * 1.2; b[i:i + len(x), 1] += x * g * np.sin((pan + 1) * np.pi / 4) * 1.2
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)
def lp(x, h, o=2): return sosfilt(butter(o, h, 'low', fs=SR, output='sos'), x)
def env(n, a, r, s=1.): t = np.arange(n) / SR; d = n / SR; return np.clip(t / a, 0, 1) * np.clip((d - t) / r, 0, 1) ** 1.5 * s
def strings(n, d, bright=1800, a=.25, r=.6):
    t = np.arange(int((d + r) * SR)) / SR; x = 0
    for k in range(6): det = 2 ** ((k - 2.5) * .035 / 12 * 1.6); vib = .0035 * np.sin(2 * np.pi * (5 + .25 * k) * t + k) * np.clip(t * 2, 0, 1); ph = np.cumsum(f(n) * det * (1 + vib)) / SR + rng.random(); x = x + 2 * (ph % 1) - 1
    return lp(x / 6, bright) * env(len(t), a, r)
def pluck(n, d=3.5, b=.5):
    L = int(SR / f(n)); buf = lp(rng.uniform(-1, 1, L), 5000); out = np.empty(int(d * SR)); k = len(out) // L + 1; y = []
    for _ in range(k): y.append(buf.copy()); buf = .4985 * (buf + np.roll(buf, 1)) * (1 - .002 / b)
    y = np.concatenate(y)[:len(out)]; j = np.sin(np.arange(len(out)) / SR * 2 * np.pi * f(n) * 3.003) * .12 * np.exp(-np.arange(len(out)) / SR * 1.2); return (y + j) * np.clip((len(out) - np.arange(len(out))) / SR / .4, 0, 1)
def flute(notes, t0, g):
    tot = sum(d for _, d in notes); t = np.arange(int((tot + .5) * SR)) / SR; fr = np.empty(len(t)); i = 0
    for n, d in notes: j = i + int(d * SR); fr[i:j] = f(n); i = j
    fr[i:] = f(notes[-1][0]); k = np.ones(int(.05 * SR)) / int(.05 * SR); fr = np.convolve(np.pad(fr, len(k), 'edge'), k, 'same')[len(k):-len(k)]; vib = 1 + .006 * np.sin(2 * np.pi * 5.3 * t) * np.clip(t - .3, 0, 1); ph = 2 * np.pi * np.cumsum(fr * vib) / SR; br = bp(rng.normal(size=len(t)), 1800, 6000) * .05; am = np.ones(len(t)); i = 0
    for n, d in notes: j = i + int(d * SR); q = np.arange(j - i) / SR; am[i:j] = .72 + .28 * np.clip(q / .12, 0, 1); i = j
    put(mixb, (np.sin(ph) + .28 * np.sin(2 * ph + .3) + .08 * np.sin(3 * ph) + br) * am * env(len(t), .12, .7), t0, g, .15)
def drum(fr=62, d=1.1, snap=.35, drop=2.2): t = np.arange(int(d * SR)) / SR; ph = 2 * np.pi * np.cumsum(fr * (1 + drop * np.exp(-t * 32))) / SR; return np.tanh(1.7 * np.sin(ph) * np.exp(-t * 4.6 / d)) + snap * bp(rng.normal(size=len(t)), 300, 4500) * np.exp(-t * 48)
def tak(): t = np.arange(int(.16 * SR)) / SR; return (np.sin(2 * np.pi * 410 * t) * np.exp(-t * 42) + .6 * bp(rng.normal(size=len(t)), 1200, 7000) * np.exp(-t * 70))
def bell(n, d=4): t = np.arange(int(d * SR)) / SR; return sum(a * np.sin(2 * np.pi * f(n) * m * t) * np.exp(-t * q) for m, a, q in ((1, 1, 1), (2.01, .6, 1.5), (3.02, .35, 2.4), (4.6, .2, 4))) * np.clip(t / .002, 0, 1)
D = 50  # home note
for i in range(16): t = .02 + i * 1.72; [put(mixb, pluck(D + k - 0, 4), t + j * .36, .085, p) for j, (k, p) in enumerate(((7, -.4), (12, .3), (12, -.2), (0, .1)))]
for t, d, ch, g in ((.0, 4.6, (0, 7, 14), .045), (4.5, 4.4, (-3, 4, 12, 16), .055), (8.8, 2.4, (-5, 2, 7, 14), .07)): [put(mixb, strings(D + n, d, 1300, .9, 1.), t, g, (-.6 + .4 * i)) for i, n in enumerate(ch)]
flute([(74, .9), (76, .35), (78, 1.25), (81, .9), (78, .4), (76, .9)], 1.0, .075); flute([(71, .7), (74, .5), (76, .8), (78, 1.4)], 5.8, .075)
HIT = 12.12; bt = 60 / 148
for i in range(int((HIT - 8.9) / (bt / 2))): t = 9.0 + i * bt / 2; k = (t - 9) / 3.1; put(mixb, drum(72, .5, .5) if i % 4 in (0, 3) else tak() * .8, t, .16 + .34 * k, (-.3, .3)[i % 2])
put(mixb, drum(40, 3.4, .5, 3), HIT, 1.0); put(mixb, drum(55, 2., .7), HIT, .7); put(mixb, bell(86) * .5, HIT, .10)
prog = [(0, 7, 12, 16), (-3, 4, 9, 12), (-7, 0, 5, 9), (-5, 2, 7, 11)]; bar = bt * 4; gull = (17.95, 19.75)
for b in range(int((26.0 - HIT) / bar) + 1):
    t = HIT + b * bar; quiet = gull[0] <= t < gull[1] - .2; ch = prog[b % 4]; big = 1.25 if t > 20 else 1
    if not quiet:
        for i, n in enumerate(ch): put(mixb, strings(D + n, bar * .96, 2300, .06, .35), t, .062 * big, -.6 + .4 * i); put(mixb, strings(D + n + 12, bar * .96, 3000, .08, .3), t, .026 * big, .6 - .4 * i)
        for e in range(8): put(mixb, strings(D + 12 + ch[(0, 2, 1, 2, 3, 2, 1, 2)[e]], bt * .36, 3600, .012, .09), t + e * bt / 2, .038 * big, (-.5, .5)[e % 2])
        for e, k in enumerate((1, 0, .45, .7, 1, 0, .6, .5)):
            if k: put(mixb, drum(56 if e in (0, 4) else 84, .8 if e in (0, 4) else .4, .4), t + e * bt / 2, .42 * k * big, (0, .25, -.25, .3)[e % 4])
            put(mixb, tak(), t + e * bt / 2, .07 * big, .4)
mel = [(74, bt * 1.5), (76, bt * .5), (78, bt * 2), (81, bt * 2), (83, bt), (81, bt), (78, bt * 2), (76, bt * 2)]; tt = HIT + bar * .02
for rep in (0,):
    for n, d in mel:
        if tt < gull[0]: put(mixb, strings(n, d * .95, 3300, .05, .25), tt, .085); put(mixb, strings(n - 12, d * .95, 2200, .05, .25), tt, .07, -.3)
        tt += d
tt = 20.3
for n, d in ((74, .8), (78, .8), (81, 1.6), (83, .8), (86, 2.6)): put(mixb, strings(n, d * .97, 3600, .09, .5), tt, .085, .1); put(mixb, strings(n - 12, d * .97, 2400, .09, .5), tt, .085, -.2); tt += d
put(mixb, bell(74), 26.0, .13); put(mixb, drum(42, 3, .3, 2.5), 26.0, .8); [put(mixb, strings(D + n, 1.0, 2600, .02, 1.2), 26.0, .07, p) for n, p in ((0, -.5), (7, .5), (12, -.2), (16, .3), (24, 0))]
# world sounds
def wind(t0, t1, lo, hi, g, rate=.5): n = int((t1 - t0) * SR); x = bp(rng.normal(size=n), lo, hi); m = .6 + .4 * np.interp(np.arange(n), np.linspace(0, n, max(3, int((t1 - t0) * rate * 4))), rng.random(max(3, int((t1 - t0) * rate * 4)))); [put(fxb, x * m * env(n, .35, .35), t0, g, p) for p in (-.5, .5)]
wind(0, 9.4, 180, 700, .16); wind(0, 5.2, 60, 320, .20, .25); wind(HIT, 27, 250, 1500, .13, 1.); wind(19.9, 27, 80, 900, .2, .6)
for i in range(7): t = 9.22 + i * .325; put(fxb, drum(95, .16, 1.2, 1), t, .22, (-.15, .15)[i % 2])
n = int(1.3 * SR); q = np.arange(n) / SR; put(fxb, sum(bp(rng.normal(size=n), c, c * 1.9) * np.exp(-((q - .12 - i * .1) / .13) ** 2) for i, c in enumerate((300, 600, 1100, 1900))), HIT - .1, .5)
for i in range(26): put(fxb, drum(140 + 200 * rng.random(), .12, 2., 1), HIT + .1 + 1.0 * rng.random() ** 1.5, .10 * rng.random(), rng.uniform(-.8, .8))
def squawk(t, d=.22, p=1000, g=.1, fall=.75): m = int(d * SR); x = np.arange(m) / m; fr = p * (1 + .5 * np.sin(np.pi * x)) * (1 - (1 - fall) * x); ph = 2 * np.pi * np.cumsum(fr) / SR; y = np.sign(np.sin(ph)) * .4 + np.sin(ph) + .5 * np.sin(2 * ph) + .25 * np.sin(3 * ph + 2 * np.sin(2 * np.pi * 70 * x * d)); put(fxb, bp(y, 700, 5000) * np.sin(np.pi * x) ** .6, t, g, .35)
squawk(15.0); squawk(15.28, .18, 1080); squawk(17.3, .16, 1200, .1); squawk(17.5, .16, 1250, .11); squawk(17.7, .18, 1300, .12); squawk(18.35, .85, 1150, .11, .32)
t = 14.9
while t < 18.2: m = int(.1 * SR); put(fxb, bp(rng.normal(size=m), 250, 1200) * np.hanning(m), t, .13, .35); t += .38 if t < 16.9 else .19
def verb(x, d=1.9, g=.22): m = int(d * SR); ir = rng.normal(size=(m, 2)) * np.exp(-np.arange(m) / SR * 3.6 / d * 1.9)[:, None]; ir[:int(.02 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum(0)); return x + g * np.stack([fftconvolve(x[:, i], ir[:, i])[:len(x)] for i in (0, 1)], 1)
mixb = verb(mixb, 2.2, .3); fxb = verb(fxb, 1.2, .12); vo = np.zeros((N, 2)); duck = np.ones(N)
if len(sys.argv) > 1 and os.path.exists(f'{sys.argv[1]}/say.json'):
    j = json.load(open(f'{sys.argv[1]}/say.json')); w, sr = sf.read(f"{sys.argv[1]}/{j['wav']}"); w = w.mean(1) if w.ndim > 1 else w; w = resample_poly(w, SR, sr) if sr != SR else w; free = 0
    for l in j['lines']:
        c = w[int(max(0, l['start'] - .04) * SR):int((l['start'] + l['dur'] + .12) * SR)].copy(); k = int(.03 * SR); c[:k] *= np.linspace(0, 1, k); c[-k:] *= np.linspace(1, 0, k); at = max(l['at'], free); free = at + len(c) / SR + .1; c *= .16 / (np.sqrt((c[np.abs(c) > .01] ** 2).mean()) + 1e-9); put(vo, c, at, 1 / 1.2 * 1.18); a, b = int((at - .15) * SR), int((at + len(c) / SR + .2) * SR); duck[a:b] = .42; print('line', round(at, 2), '->', round(at + len(c) / SR, 2), l['text'])
k = int(.22 * SR); duck = np.convolve(np.pad(duck, k, 'edge'), np.ones(k) / k, 'same')[k:-k]
mus = np.tanh(mixb / np.percentile(np.abs(mixb), 99) * .85) * .5; x = mus * duck[:, None] + fxb * .62 * (.4 + .6 * duck)[:, None] + vo; x = np.tanh(x * 1.05); x = x[:int(T * SR)]; e = int(.5 * SR); x[-e:] *= np.linspace(1, 0, e)[:, None]; sf.write(sys.argv[2] if len(sys.argv) > 2 else '/tmp/score.wav', x, SR); print('peak', np.abs(x).max().round(2))
