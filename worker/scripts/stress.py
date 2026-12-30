"""Which words of a spoken line carry the weight? The script marks them with *stars*; tts_clone.py says a line again when the voice leaned on others."""
import re
import numpy as np
SMALL = set('a an the and but or of to in on at by is are was were be been am i you he she it we they me him her them my your his its our their this that not no do did does have has had will would can could for from with as so if'.split())


def unmark(text):
    """'It *was* Bhima.' -> ('It was Bhima.', {1})"""
    out, on = [], set()
    for i, w in enumerate(text.split()):
        if re.search(r'\*[^*]+\*', w):
            on.add(i)
        out.append(w.replace('*', ''))
    return ' '.join(out), on


def weight(a, sr, words):
    """How much every word stands out from the line around it: loudness, height and length of its strongest syllable. words: [[word, from, to]] in seconds."""
    from scipy.signal import resample_poly
    n = int(.03 * sr); h = int(.01 * sr); F = np.array([a[i:i + n] for i in range(0, max(1, len(a) - n), h)]); e = 10 * np.log10((F ** 2).mean(1) + 1e-9); f0 = np.full(len(F), np.nan)
    w = np.hanning(n); lo, hi = int(sr / 420), int(sr / 65)
    N2 = int(.045 * sr)
    for i in range(len(F)):
        x = a[i * h:i * h + N2]
        if len(x) < N2 or e[i] < e.max() - 32:
            continue
        x = x - x.mean(); s = np.fft.rfft(x, 2 * N2); r = np.fft.irfft(s * np.conj(s))[:hi + 1]; k = lo + int(np.argmax(r[lo:hi]))
        if r[k] > .35 * r[0]:
            f0[i] = 12 * np.log2(sr / k)
    med = np.nanmedian(f0) if np.isfinite(f0).any() else 0.; out = []; T = len(F) * h / sr
    for t, u, v in words:
        i, j = int(u * sr / h), max(int(u * sr / h) + 2, int(v * sr / h)); E = e[i:j]; P = f0[i:j]; syl = max(1, len(re.findall(r'[aeiouy]+', re.sub(r'e$', '', t.lower()))))
        out.append([float(np.percentile(E, 90)) if len(E) else -60., float(np.nanpercentile(P, 90) - med) if np.isfinite(P).any() else -3., (v - u) / syl])
    X = np.array(out); X[:, 0] += 2.5 * np.array([(u + v) / 2 / max(.1, T) for _, u, v in words])  # everybody gets a little quieter towards the end
    Z = (X - X.mean(0)) / (X.std(0) + 1e-6); return Z @ np.array([.4, .4, .2])


def leaning(a, sr, words, on):
    """0..1: how well the weight sits. The marked words should stand above the others; without marks small words (the, it, of) should not stand out."""
    if len(words) < 3:
        return 1.
    z = weight(a, sr, words); key = lambda t: re.sub(r'[^a-z]', '', t.lower()); sent, k = [], 0
    for t, _, _ in words:
        sent.append(k); k += bool(re.search(r'[.!?…]["\')]*$', t))
    if on:  # every marked word against the unmarked ones of its own sentence; "Shoot!" or "Ha!" has nobody to stand against
        got = [np.mean([z[i] > z[j] - .1 for j in range(len(z)) if sent[j] == sent[i] and j not in on]) for i in on if any(sent[j] == sent[i] and j not in on for j in range(len(z)))]; return float(np.mean(got)) if got else 1.
    small = [z[i] for i, (t, _, _) in enumerate(words) if key(t) in SMALL]; big = [z[i] for i, (t, _, _) in enumerate(words) if key(t) not in SMALL]
    return float(np.mean([s < max(big) and s < np.mean(big) + .5 for s in small])) if small and big else 1.
