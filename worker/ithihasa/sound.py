"""Instruments and noises made in code (nothing borrowed), and the final mix. A film's score calls these."""
import json, os, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly
SR = 48000; rng = np.random.default_rng(1); TAU = 2 * np.pi
def f(n): return 440 * 2 ** ((n - 69) / 12)
def tt(d): return np.arange(int(d * SR)) / SR
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)
def lp(x, h, o=2): return sosfilt(butter(o, h, 'low', fs=SR, output='sos'), x)
def env(n, a, r): t = np.arange(n) / SR; d = n / SR; return np.clip(t / a, 0, 1) * np.clip((d - t) / r, 0, 1) ** 1.5
def noise(d): return rng.normal(size=int(d * SR))
class Mix:
    def __init__(s, T): s.T = T; s.n = int(T * SR) + 3 * SR; s.m = np.zeros((s.n, 2)); s.x = np.zeros((s.n, 2))
    def put(s, b, x, t, g=1., pan=0.):
        i = int(max(0, t) * SR); x = x[:max(0, s.n - i)]; b[i:i + len(x), 0] += x * g * np.cos((pan + 1) * np.pi / 4) * 1.2; b[i:i + len(x), 1] += x * g * np.sin((pan + 1) * np.pi / 4) * 1.2
    def music(s, x, t, g=1., pan=0.): s.put(s.m, x, t, g, pan)
    def fx(s, x, t, g=1., pan=0.): s.put(s.x, x, t, g, pan)
def strings(n, d, bright=1800, a=.25, r=.6):
    t = tt(d + r); x = 0
    for k in range(6): vib = .0035 * np.sin(TAU * (5 + .25 * k) * t + k) * np.clip(t * 2, 0, 1); ph = np.cumsum(f(n) * 2 ** ((k - 2.5) * .056 / 12) * (1 + vib)) / SR + rng.random(); x = x + 2 * (ph % 1) - 1
    return lp(x / 6, bright) * env(len(t), a, r)
def pluck(n, d=3., bright=5000, damp=.4985):
    L = max(2, int(SR / f(n))); b = lp(rng.uniform(-1, 1, L * 3), bright)[-L:]; y = []
    for _ in range(int(d * SR) // L + 1): y.append(b.copy()); b = damp * (b + np.roll(b, 1))
    y = np.concatenate(y)[:int(d * SR)]; return y * np.clip((len(y) - np.arange(len(y))) / SR / .2, 0, 1)
def pizz(n): t = tt(.35); return (np.sin(TAU * f(n) * t) + .5 * np.sin(2 * TAU * f(n) * t) * np.exp(-t * 20) + .25 * np.sin(3 * TAU * f(n) * t) * np.exp(-t * 34)) * np.exp(-t * 15) * np.clip(t / .003, 0, 1)
def wood(n): t = tt(.5); return (np.sin(TAU * f(n) * t) * np.exp(-t * 9) + .4 * np.sin(TAU * f(n) * 3.93 * t) * np.exp(-t * 30)) * np.clip(t / .002, 0, 1)
def bell(n, d=3): t = tt(d); return sum(a * np.sin(TAU * f(n) * m * t) * np.exp(-t * q) for m, a, q in ((1, 1, 1.4), (2.01, .6, 2), (3.02, .35, 3), (4.6, .2, 5))) * np.clip(t / .002, 0, 1)
def flute(notes):
    d = sum(q for _, q in notes); t = tt(d + .4); fr = np.empty(len(t)); am = np.ones(len(t)); i = 0
    for n, q in notes: j = i + int(q * SR); fr[i:j] = f(n); u = np.arange(j - i) / SR; am[i:j] = .7 + .3 * np.clip(u / .1, 0, 1); i = j
    fr[i:] = f(notes[-1][0]); k = np.ones(int(.04 * SR)) / int(.04 * SR); fr = np.convolve(np.pad(fr, len(k), 'edge'), k, 'same')[len(k):-len(k)]; ph = TAU * np.cumsum(fr * (1 + .006 * np.sin(TAU * 5.3 * t) * np.clip(t - .25, 0, 1))) / SR; return (np.sin(ph) + .28 * np.sin(2 * ph + .3) + .08 * np.sin(3 * ph) + bp(noise(len(t) / SR + .001)[:len(t)], 1800, 6000) * .05) * am * env(len(t), .06, .4)
def drum(fr=62, d=1.1, snap=.35, drop=2.2): t = tt(d); ph = TAU * np.cumsum(fr * (1 + drop * np.exp(-t * 32))) / SR; return np.tanh(1.7 * np.sin(ph) * np.exp(-t * 4.6 / d)) + snap * bp(noise(d)[:len(t)], 300, 4500) * np.exp(-t * 48)
def tak(p=410): t = tt(.16); return np.sin(TAU * p * t) * np.exp(-t * 42) + .5 * bp(noise(.16)[:len(t)], 1200, 7000) * np.exp(-t * 70)
def slide(f0, f1, d, wob=0, curve=1.): t = tt(d); u = (t / d) ** curve; fr = f0 * (f1 / f0) ** u * (1 + wob * np.sin(TAU * 9 * t)); return np.sin(TAU * np.cumsum(fr) / SR) * np.sin(np.pi * np.clip(t / d, 0, 1)) ** .4
def whoosh(d=.4, lo=300, hi=2500, pk=.5): t = tt(d); return sum(bp(noise(d)[:len(t)], lo * k, lo * k * 1.8) * np.exp(-((t / d - pk - i * .07) / .2) ** 2) for i, k in enumerate(np.geomspace(1, hi / lo, 4)))
def splash(d=1.6): t = tt(d); return (bp(noise(d)[:len(t)], 250, 1800) * np.exp(-t * 4) + .7 * bp(noise(d)[:len(t)], 1800, 9000) * np.exp(-t * 2.6) * np.clip(t / .05, 0, 1)) + .9 * drum(50, d, 0, 2)[:len(t)]
def bubble(p=500): t = tt(.09); return np.sin(TAU * np.cumsum(p * (1 + 1.4 * (t / .09) ** 2)) / SR) * np.sin(np.pi * t / .09) ** .7
def crunch(d=.14): t = tt(d); return bp(noise(d)[:len(t)], 700, 4200) * np.exp(-t * 26) * (.4 + .6 * (np.sin(TAU * 60 * t) > 0))
def rumble(d): x = lp(noise(d), 130, 3); return x / np.abs(x).max() * env(len(x), .3 * d, .15 * d)
def burp(d=.85): t = tt(d); fr = 92 * (1 - .25 * t / d) * (1 + .10 * np.sin(TAU * 13 * t)); ph = np.cumsum(fr) / SR; x = (2 * (ph % 1) - 1) * (.6 + .4 * np.sign(np.sin(TAU * 31 * t))); return (bp(x, 260, 520) * 1.6 + bp(x, 800, 1300) * .8 + lp(x, 200) * .5) * env(len(t), .03, .25)
def trumpet(d=.9, p=330):
    """An elephant calling."""
    t = tt(d); u = t / d; fr = p * (1 + .75 * np.sin(np.pi * np.clip(u * 1.25, 0, 1)) ** .8) * (1 + .02 * np.sin(TAU * 27 * t)); ph = np.cumsum(fr) / SR; x = np.tanh(3 * np.sin(TAU * ph)) + .6 * np.sin(2 * TAU * ph) + .5 * np.sin(3 * TAU * ph + 1.5 * np.sin(TAU * 31 * t)) + .25 * rng.normal(size=len(t)); return bp(x, 420, 3400) * env(len(t), .06, .30)
def verb(x, d, g): m = int(d * SR); ir = rng.normal(size=(m, 2)) * np.exp(-np.arange(m) / SR * 6.8 / d)[:, None]; ir[:int(.02 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum(0)); return x + g * np.stack([fftconvolve(x[:, i], ir[:, i])[:len(x)] for i in (0, 1)], 1)
def finish(M, voicedir, places, out):
    """Mix music, noises and the narrator. places: when each spoken line starts. The music steps back while he speaks."""
    import tracks; tracks.well_put(M)
    mus, fxs = verb(M.m, 1.6, .10), verb(M.x, 1.2, .12); vo = np.zeros((M.n, 2)); duck = np.ones(M.n); ends = []
    j = json.load(open(f'{voicedir}/say.json')) if voicedir and os.path.exists(f'{voicedir}/say.json') else {}
    if j.get('lines'):
        w, sr = sf.read(f"{voicedir}/{j['wav']}"); w = w.mean(1) if w.ndim > 1 else w; w = resample_poly(w, SR, sr) if sr != SR else w; free = 0
        for i, l in enumerate(j['lines']):
            c = w[int(max(0, l['start'] - .04) * SR):int((l['start'] + l['dur'] + .12) * SR)].copy(); k = int(.03 * SR); c[:k] *= np.linspace(0, 1, k); c[-k:] *= np.linspace(1, 0, k); at = max(places[i], free); free = at + len(c) / SR + .08; c *= .16 * {'quiet': .8, 'sad': .88, 'angry': 1.18, 'afraid': 1.06, 'happy': 1.08}.get(l.get('mood'), 1.) / (np.sqrt((c[np.abs(c) > .01] ** 2).mean()) + 1e-9); M.put(vo, c, at, .98); a, b = int((at - .15) * SR), int((at + len(c) / SR + .15) * SR); duck[max(0, a):b] = .42; ends.append(at + len(c) / SR); print(f"{places[i]:6.2f} -> {at:6.2f} .. {ends[-1]:6.2f}  {l['text']}")
    # the music steps back once for a whole talk, slowly, and comes back slowly: it must not pump between two lines
    low = np.where(duck < 1)[0]
    if len(low): gap = np.where((np.diff(low) > 1) & (np.diff(low) < 2.2 * SR))[0]; [duck.__setitem__(slice(low[q], low[q + 1]), .42) for q in gap]
    k = int(.9 * SR); w = np.hanning(k); duck = fftconvolve(np.pad(duck, k, 'edge'), w / w.sum(), 'same')[k:-k]; mus = mus / (np.percentile(np.abs(mus[np.abs(mus).max(1) > 1e-4]), 99.5) if np.abs(mus).max() > 1e-4 else 1.) * .40; mus = np.where(np.abs(mus) > .5, np.sign(mus) * (.5 + .2 * np.tanh((np.abs(mus) - .5) / .2)), mus); fxs = fxs + getattr(M, 'air_', 0.) * 8.; tail = float(os.environ.get('TAIL', 0)); x = np.tanh((mus * duck[:, None] + fxs * .6 * (.45 + .55 * duck)[:, None]) * 1.05) + vo; x = x[:int((M.T + tail) * SR)] / max(1., np.abs(x).max() / .97);  # nothing is ever done to the voice but its loudness
    e = int(max(.35, tail) * SR); x[-e:] *= np.linspace(1, 0, e)[:, None]; sf.write(out, x, SR); return ends
