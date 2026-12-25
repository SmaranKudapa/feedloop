#!/usr/bin/env python3
"""
Moo News narration (free, on the runner): Kokoro TTS, one WAV per line, so the engine can place every line, hold a
silence before it, or cut one off in the middle of a word.

  python3 tts_news.py job.json out_dir

job.json = { "model", "voices", "voice": "am_puck", "lines": [ { "text", "speed": 1.0, "cut": false, "sounds": {"lead": "led"} } ] }
Writes out_dir/line-<n>.wav (24 kHz mono) and prints { "lines": [ { "dur", "cutAt", "words": [[word, t0, t1]] } ] }.

- Pronunciation: misaki reads each word in its sentence ("he lives here" / "nine lives", "a tear" / "tear it up"), with
  the pronunciations Kokoro was trained on. "sounds" respells a word it still gets wrong; the screen keeps the real one.
- Word times are exact: the model works out how long every sound lasts, and we read that out of it.
- Kokoro leaves about 0.1 s after a full stop, which runs sentences together, so every pause is topped up (GAPS).
- A line that comes out faster than MAX_RATE is spoken again, slower.
"""
import json, os, re, sys
import numpy as np
import soundfile as sf

SR = 24000
GAPS = {'.': 0.36, '!': 0.36, '?': 0.4, '…': 0.45, ':': 0.2, ';': 0.2, '—': 0.2}  # least silence after each mark, in seconds; commas and words keep the model's own flow
MAX_RATE = 7.2   # syllables a second, pauses not counted
VOWELS = set('AIOQWYaiuæɑɒɔəɛɜɪʊʌᵻᵊɐ')
DURATIONS = '/encoder/Clip_output_0'  # how many frames each sound lasts, inside the Kokoro v1.0 export


def load(job, out):
    import onnx, onnxruntime
    from kokoro_onnx import Kokoro
    timed = os.path.join(out, 'timed.onnx')
    m = onnx.load(job['model'])
    kind = next((v.type.tensor_type.elem_type for v in m.graph.value_info if v.name == DURATIONS), onnx.TensorProto.FLOAT)
    if not any(DURATIONS in n.output for n in m.graph.node):
        raise SystemExit('this Kokoro model has no durations inside')
    m.graph.output.append(onnx.helper.make_tensor_value_info(DURATIONS, kind, None))
    onnx.save(m, timed)
    try:
        return Kokoro.from_session(onnxruntime.InferenceSession(timed, providers=['CPUExecutionProvider']), job['voices'])
    finally:
        os.remove(timed)


def reader():
    from misaki import en, espeak
    return en.G2P(trf=False, british=False, fallback=espeak.EspeakFallback(british=False))


def sounds_of(g2p, text, respell):
    """[(word as written, its sounds, the mark after it)]"""
    words = text.split()
    say = []
    for w in words:
        core = re.sub(r"^\W+|\W+$", '', w)
        say.append(w.replace(core, respell[core.lower()]) if core and core.lower() in respell else w)
    _, tokens = g2p(' '.join(say))
    # misaki's tokens split and join words its own way: walk both along the characters
    out, ends, at = [], [], 0
    for w in say:
        at += len(w) + 1
        ends.append(at - 1)
    ph, pos, i = [''] * len(words), 0, 0
    for t in tokens:
        while i < len(words) - 1 and pos >= ends[i]:
            i += 1
        p = t.phonemes or ''
        if not (set(p) & VOWELS) and not any(c.isalnum() for c in t.text):
            p = ''  # punctuation: added below, once
        ph[i] += ('' if not ph[i] or not p or not getattr(t, '_', None) or not t._.prespace else ' ') + p
        pos += len(t.text) + len(t.whitespace or '')
    for w, p in zip(words, ph):
        mark = re.search(r'[.!?…,;:—-]["\')\]]*$', w)
        mark = mark.group(0)[0] if mark else ''
        out.append((w, p.strip(), '—' if mark == '-' else mark))
    return out


def speak(k, voice, words, speed):
    s, spans = '', []
    for _, p, mark in words:
        a = len(s)
        s += p
        spans.append((a, len(s)))
        s += mark + ' '
    s = s.rstrip()
    keep = [i for i, c in enumerate(s) if c in k.tokenizer.vocab]   # sounds the model doesn't know are skipped
    tokens = [k.tokenizer.vocab[s[i]] for i in keep]
    if len(tokens) > 505:
        raise SystemExit(f'line too long to speak: {s}')
    out = k.sess.run(None, {k._tokens_input: np.array([[0, *tokens, 0]], dtype=k._input_dtypes[k._tokens_input]), 'style': k._style_for(k.voices[voice], len(tokens)).astype(np.float32), 'speed': np.array([speed], dtype=np.float32)})
    a, frames = np.asarray(out[0], np.float32).ravel(), np.asarray(out[1]).ravel()
    edge = np.concatenate([[0], np.cumsum(frames)]) * (len(a) / frames.sum())
    start = {i: edge[n + 1] for n, i in enumerate(keep)}
    stop = {i: edge[n + 2] for n, i in enumerate(keep)}
    where = []
    for x, y in spans:
        idx = [i for i in range(x, y) if i in start]
        where.append([start[idx[0]], stop[idx[-1]]] if idx else [where[-1][1] if where else 0.0] * 2)
    return a, where, s, spans, start


def quiet_run(a, lo, hi):
    """The longest near-silence between two samples: (start, length)."""
    f = 120
    seg = a[lo:hi]
    n = len(seg) // f
    if n < 1:
        return hi, 0
    lvl = np.sqrt((seg[:n * f].reshape(n, f) ** 2).mean(1))
    q = lvl < 0.012 * max(1e-6, np.abs(a).max())* 1.5
    best = (0, 0)
    i = 0
    while i < n:
        j = i
        while j < n and q[j]:
            j += 1
        if j - i > best[1]:
            best = (i, j - i)
        i = max(j, i + 1)
    if not best[1]:
        return lo + int(np.argmin(lvl)) * f, 0
    return lo + best[0] * f, best[1] * f


def line(k, g2p, voice, item):
    words = sounds_of(g2p, item['text'].strip(), {a.lower(): b for a, b in (item.get('sounds') or {}).items()})
    speed = float(item.get('speed', 1.08))
    syll = sum(sum(c in VOWELS for c in p) for _, p, _ in words)
    for _ in range(3):
        a, where, s, spans, start = speak(k, voice, words, speed)
        last = np.where(np.abs(a) > 0.01 * np.abs(a).max())[0][-1]
        talk = sum(min(y, last) - x for x, y in where) / SR
        if syll < 3 or syll / max(0.1, talk) <= MAX_RATE:
            break
        speed = max(0.7, speed * MAX_RATE / (syll / talk) * 0.98)
    # a real gap after every sentence and comma
    for n in range(len(words) - 2, -1, -1):
        want = GAPS.get(words[n][2], 0)
        if not want:
            continue
        lo, hi = int(where[n][1] - 0.06 * SR), int(where[n + 1][0] + 0.06 * SR)
        at, have = quiet_run(a, max(0, lo), min(len(a), hi))
        more = int(want * SR) - have
        if more <= 0:
            continue
        cut = at + have // 2
        if not have:  # no silence there at all: soften the edges we make
            r = min(120, cut, len(a) - cut)
            a = a.copy(); a[cut - r:cut] *= np.linspace(1, 0, r); a[cut:cut + r] *= np.linspace(0, 1, r)
        a = np.concatenate([a[:cut], np.zeros(more, np.float32), a[cut:]])
        for m in range(n + 1, len(words)):
            where[m] = [where[m][0] + more, where[m][1] + more]
        where[n][1] = min(where[n][1], cut)
    head = max(0, int(where[0][0] - 0.03 * SR))
    loud = np.where(np.abs(a) > 0.01 * np.abs(a).max())[0]
    tail = min(len(a), max(int(loud[-1]) + 1200, 1))
    a = a[head:tail]
    times = [[w, round(max(0, x - head) / SR, 3), round(min(tail - head, y - head) / SR, 3)] for (w, _, _), (x, y) in zip(words, where)]
    # cut off in the middle of a word: everything up to its last consonant, so the word is still recognisable
    cut_at = None
    if item.get('cut'):
        x, y = spans[-1]
        last = max((i for i in range(x, y) if i in start), default=None)
        t0, t1 = times[-1][1], times[-1][2]
        shift = where[-1][0] - (start[min(i for i in range(x, y) if i in start)]) if last is not None else 0
        c = (start[last] + shift - head) / SR if last is not None and s[last] not in VOWELS else t0 + (t1 - t0) * 0.75
        cut_at = round(min(t1, max(t0 + (t1 - t0) * 0.6, c + 0.03)), 3)
    return a, {'dur': round(len(a) / SR, 3), 'cutAt': cut_at, 'words': times, 'sounds': s, 'speed': round(speed, 3)}


def main():
    job, out = json.load(open(sys.argv[1], encoding='utf-8')), sys.argv[2]
    k, g2p, res = load(job, out), reader(), []
    for n, item in enumerate(job['lines']):
        if not item['text'].strip():
            res.append({'dur': 0, 'words': []})
            continue
        a, r = line(k, g2p, job.get('voice', 'am_puck'), item)
        sf.write(f'{out}/line-{n}.wav', a, SR)
        res.append(r)
    print(json.dumps({'lines': res}))


if __name__ == '__main__':
    main()
