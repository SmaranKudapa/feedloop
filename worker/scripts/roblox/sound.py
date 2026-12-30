"""The sounds and the light music of the skits, all made here (no samples), and the owner's own reactions as Nooby (nooby_*)."""
import json, os
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
T = lambda d: np.arange(int(SR * d)) / SR


def fl(x, k, f): return sosfilt(butter(2, np.array(f) / (SR / 2), k, output='sos'), x)


class Kit:
    def __init__(self, dur, seed=1):
        self.D, self.N, self.rng = dur, int(SR * dur), np.random.default_rng(seed)
        self.fx, self.mu, self.v = np.zeros(self.N), np.zeros(self.N), np.zeros(self.N)

    def nz(self, d): return self.rng.normal(size=int(SR * d))

    def add(self, x, t, g=1, to=None):
        o = self.fx if to is None else to; i = int(t * SR)
        if i < 0: x, i = x[-i:], 0
        n = min(len(x), self.N - i)
        if n > 0: o[i:i + n] += x[:n] * g


def pluck(m, d=.4, br=8):
    t = T(d); f = 440 * 2 ** ((m - 69) / 12); return sum(np.sin(2 * np.pi * f * k * t) / k ** 1.4 * np.exp(-t * (br + 2 * k)) for k in range(1, 7))


def slide(a, z, d, shape=1, vib=0):
    t = T(d); u = t / d; f = a * (z / a) ** (u ** shape) * (1 + vib * np.sin(2 * np.pi * 9 * t)); p = np.cumsum(f) / SR
    return (np.sin(2 * np.pi * p) + .25 * np.sin(4 * np.pi * p)) * np.minimum(1, t * 60) * np.minimum(1, (d - t) * 40)


def boing(f=170, d=.9):
    t = T(d); p = np.cumsum(f * (1 + .45 * np.exp(-t * 3) * np.sin(2 * np.pi * 11 * t))) / SR
    return (np.sin(2 * np.pi * p) + .5 * np.sin(4 * np.pi * p) + .3 * np.sin(6 * np.pi * p)) * np.exp(-t * 4.5)


def play(k, t, name, g=1, a=None, real=None):
    """One sound by name. `a` is its pitch or its length, whatever fits it (sounds.json)."""
    r, add, nz = k.rng, k.add, k.nz
    bonk = lambda f: (np.sin(2 * np.pi * f * T(.35)) + .6 * np.sin(2 * np.pi * f * 2.7 * T(.35)) * np.exp(-T(.35) * 25)) * np.exp(-T(.35) * 17) + fl(nz(.35), 'lowpass', 1500) * np.exp(-T(.35) * 70)
    pop = lambda: np.sin(2 * np.pi * (350 * T(.09) + 5200 * T(.09) ** 2)) * np.exp(-T(.09) * 30)

    def whsh(d, lo, hi):
        x = nz(d); n = len(x); o = np.zeros(n)
        for i in range(16):
            f = lo * (hi / lo) ** (i / 16); o += fl(x, 'bandpass', [f * .7, f * 1.3]) * np.exp(-((np.arange(n) / n * 16 - i)) ** 2)
        return o * np.sin(np.pi * np.arange(n) / n) * 1.6

    def rumble(d, f, gg):
        x = T(d); add(np.sin(2 * np.pi * np.cumsum(f * (1 + .3 * np.sin(2 * np.pi * 6.5 * x))) / SR) * np.sin(np.pi * np.clip(x / d, 0, 1)) ** .4, t, gg)
        m = max(3, int(d * 6)); [add(slide(f * 2, f * 3.2, .08), t + i * d / m, gg * .6) for i in range(m)]
    if name == 'bonk': add(bonk(a or 520), t, .6 * g)
    elif name == 'thud': add(bonk(a or 190), t, .7 * g)
    elif name == 'boom': x = T(1.4); add(np.sin(2 * np.pi * (40 * x + 70 / 12 * (1 - np.exp(-12 * x)))) * np.exp(-x * 4) + fl(nz(1.4), 'lowpass', 900) * np.exp(-x * 11) * 1.6, t, .95 * g)
    elif name == 'boing': add(boing(a or 190), t, .38 * g)
    elif name == 'pop': add(pop(), t, .6 * g)
    elif name == 'pops': [add(pop(), t + r.random() * (a or .24), .22 * g) for _ in range(26)]
    elif name == 'whip': add(whsh(.4, 500, 3000), t, .55 * g)
    elif name == 'whoosh': add(whsh(.32, 600, 2500), t, .55 * g)
    elif name == 'rise': add(slide(320, 1300, a or .35, .8), t, .22 * g)
    elif name == 'fall': add(slide(1500, 260, a or .28), t, .22 * g)
    elif name == 'stretch': add(slide(220, 1300, a or .3, .7), t, .22 * g)
    elif name == 'gulp': add(slide(420, 130, .16), t, .32 * g); add(pop(), t + .13, .32 * g)
    elif name == 'rumble': rumble(a or 1.2, 90 if g > 1 else 180, .15 * g)
    elif name == 'coins':
        n = int(28 * (a or 1.2))
        for i in range(n): f = r.uniform(2100, 3300); x = T(.4); add((np.sin(2 * np.pi * f * x) + .5 * np.sin(2 * np.pi * f * 2.7 * x)) * np.exp(-x * 14), t + i * (a or 1.2) / n, .07 * g)
    elif name == 'ding': add(pluck(88, .7, 5), t, .22 * g); add(pluck(95, .7, 5), t + .08, .2 * g)
    elif name == 'sparkle': [add(pluck(m, 1.1, 3), t + i * .05, .14 * g) for i, m in enumerate((96, 100, 103, 108))]
    elif name == 'plonk': add(pluck(52, .6, 5), t, .35 * g)
    elif name == 'click': add(bonk(900), t, .35 * g)
    elif name == 'tick': add(bonk(1500), t, .16 * g)
    elif name == 'stamp': add(bonk(330), t, .6 * g); add(bonk(160), t, .5 * g)
    elif name == 'crumple': [add(fl(nz(.05), 'bandpass', [1800, 7000]) * np.exp(-T(.05) * 70), t + r.random() * .3, .5 * g) for _ in range(14)]
    elif name == 'typing': [add(fl(nz(.03), 'bandpass', [1500, 6500]) * np.exp(-T(.03) * 150), t + i * .055 + r.random() * .02, .5 * g) for i in range(int((a or .9) / .055))]
    elif name == 'sneaky': [add(pluck(m, .4, 7), t + i * .25, .24 * g) for i, m in enumerate((44, 47, 50))]
    elif name == 'sad': [add(pluck(m, .7, 4), t + i * .27, .26 * g) for i, m in enumerate((55, 54, 53, 48))]
    elif name == 'win': [add(pluck(m, .5, 6), t + i * .09, .2 * g) for i, m in enumerate((72, 76, 79, 84))]
    elif name == 'wrong': [add(np.sign(slide(150, 146, .16)) * .5 + slide(150, 146, .16), t + i * .2, .16 * g) for i in range(2)]
    elif name == 'creak': add(fl(nz(a or .55), 'bandpass', [250, 900]) * np.abs(np.sin(2 * np.pi * 7 * T(a or .55))), t, .4 * g)
    elif name == 'crash': add(fl(nz(1.1), 'highpass', 2500) * np.exp(-T(1.1) * 5), t, .35 * g); [add(bonk(f), t + i * .05, .3 * g) for i, f in enumerate((300, 420, 260, 510))]
    elif name == 'zap': x = T(.35); add(np.sign(np.sin(2 * np.pi * (1800 * x - 2200 * x * x))) * np.exp(-x * 9) * .5 + fl(nz(.35), 'highpass', 4000) * np.exp(-x * 14), t, .28 * g)
    elif name == 'steps': [add(bonk(700 + 200 * (i % 2)), t + i * .09, .14 * g) for i in range(int((a or .7) / .09))]
    elif name == 'alarm': [add(slide(620, 940, .22), t + i * .25, .16 * g) for i in range(int((a or 1) / .25))]
    elif name.startswith('nooby_') and real and name[6:] in real:
        x = real[name[6:]][:int((a or 1.5) * SR)].copy(); n = min(len(x), 4800); x[-n:] *= np.linspace(1, 0, n)
        if name.endswith('scream'): x *= np.linspace(1, .25, len(x)) ** 2
        add(x, t, g, k.v)
    else: return False
    return True


MEL = {'bounce': [84, 0, 0, 81, 0, 0, 79, 0, 81, 0, 0, 77, 0, 0, 0, 0, 82, 0, 0, 79, 0, 0, 77, 0, 76, 0, 0, 79, 0, 0, 84, 0], 'stroll': [81, 0, 84, 0, 0, 79, 0, 0, 77, 0, 81, 0, 0, 0, 0, 0, 79, 0, 82, 0, 0, 77, 0, 0, 76, 0, 79, 0, 0, 0, 72, 0], 'tiptoe': [77, 0, 0, 0, 76, 0, 77, 0, 72, 0, 0, 0, 0, 0, 0, 0, 74, 0, 0, 0, 72, 0, 74, 0, 70, 0, 0, 72, 0, 0, 0, 0]}


def music(k, quiet=(), tune='bounce', bpm=104):
    """Soft plucks, a warm pad and a brushed beat. quiet = [(from, to, level)]."""
    q = 60 / bpm; ch = [(41, (65, 69, 72, 76)), (38, (65, 69, 72, 77)), (43, (65, 70, 74, 77)), (36, (64, 70, 72, 76))]; mel = MEL.get(tune, MEL['bounce'])
    def lvl(t):
        for a, b, x in quiet:
            if a <= t < b: return x
        return 1
    def pad(m, d): t = T(d); f = 440 * 2 ** ((m - 69) / 12); return sum(np.sin(2 * np.pi * f * r * t + r) / (1 + i * 1.6) for i, r in enumerate((1, 1.003, 2))) / 2 * np.minimum(1, t / .3) * np.minimum(1, (d - t) / .25)
    bar = 0
    while bar * 4 * q < k.D:
        t0 = bar * 4 * q; root, c = ch[bar % 4]
        for m in c: k.add(pad(m, 4 * q), t0, .030, k.mu)
        for i in range(8):
            t = t0 + i * q / 2
            if t > k.D - .6: continue
            if i in (0, 3, 4): k.add(pluck(root, .5, 5), t, .13, k.mu)
            if i % 2: k.add(pluck(c[(i // 2) % 4], .35, 8), t, .05, k.mu); k.add(fl(k.nz(.05), 'highpass', 7000) * np.exp(-T(.05) * 80), t, .03, k.mu)
            if i in (2, 6): k.add(fl(k.nz(.12), 'bandpass', [900, 5000]) * np.exp(-T(.12) * 38), t, .045, k.mu)
            m = mel[(bar % 4) * 8 + i]
            if m: k.add(pluck(m, .7, 5), t, .055, k.mu)
        bar += 1
    t = np.arange(k.N) / SR; g = np.ones(k.N)
    for a, b, x in quiet: g[(t >= a) & (t < b)] = x
    s = np.ones(1440) / 1440; k.mu *= np.convolve(np.pad(g, 720, 'edge'), s, 'same')[720:720 + k.N] * np.clip((k.D - t) / .8, 0, 1)


def mix(k):
    e = np.convolve(np.abs(k.v), np.ones(4800) / 4800, 'same'); duck = 1 - .56 * np.clip(e * 10, 0, 1)
    return np.tanh((k.fx * .78 * duck + k.mu * duck + k.v * 1.15) * 1.05), k.fx * .78 * duck + k.mu * duck
