#!/usr/bin/env python3
"""
Moo News narration (free, on the runner): Qwen3-TTS (Apache 2.0), the preset voice "Aiden", picked by the owner on Dec 29 2026.
Every line is acted: "tone" says how to say it ("quiet, slow, like bad news").

  python3 tts_moo.py job.json out_dir

job.json = { "voice": "Aiden", "lines": [ { "text", "tone", "speed": 1.08, "cut": false, "sounds": {"lead": "led"}, "seed": 3 } ] }   (seed: which reading; left out = the line's number)
Writes out_dir/line-<n>.wav (24 kHz mono) and prints { "lines": [ { "dur", "cutAt", "words": [[word, t0, t1]] } ] }.

- The model improvises, so every line is heard back (faster-whisper): words missing, added or mumbled, far too long, or a pause in a wrong place,
  and it is spoken again (up to TRIES), and the best take is kept.
- The same listening gives the time of every word (captions, acts "on a word", cut-offs).
- Pauses inside a line are kept between GAP and LONGEST, and a dragging line is sped up a little: actors who feel a lot also slow down a lot.
"""
import difflib, json, os, re, subprocess, sys
import numpy as np
import soundfile as sf

SR, TRIES, GOOD = 24000, 4, 0.93
GAP, LONGEST = 0.26, 0.42          # seconds of silence after a sentence inside a line; the longest one anywhere
REAL = 0.09                        # a silence shorter than this is part of a word, not a pause
SLOWEST, MAX_TEMPO = 3.9, 1.15     # syllables a second (pauses not counted) below which a line drags; the most it is sped up
RMS = 0.09
norm = lambda s: re.sub(r'[^a-z0-9]', '', s.lower())
syllables = lambda s: sum(max(1, len(re.findall(r'[aeiouy]+', w.lower())) - (1 if re.search(r'[^aeiouyl]e$', w.lower()) else 0)) if re.search('[a-z]', w.lower()) else 2 * len(w) for w in re.findall(r"[A-Za-z']+|\d+", s))


def level(a, f=240):
    n = len(a) // f
    return np.sqrt((a[:n * f].reshape(n, f) ** 2).mean(1)) if n else np.zeros(0)


def soft(a, s=0.008):
    """No clicks: the clip starts and ends at zero."""
    n = min(int(s * SR), len(a) // 2)
    if n:
        a, r = a.copy(), np.linspace(0, 1, n, dtype=np.float32)
        a[:n] *= r
        a[-n:] *= r[::-1]
    return a


def trim(a):
    """Leaves room before and after: "He", "She" and "This" start with breath, and last sounds fade out slowly."""
    l = level(a)
    on = np.where(l > 0.012 * max(1e-6, l.max()))[0] if len(l) else []
    return soft(a[max(0, on[0] * 240 - 960):min(len(a), (on[-1] + 1) * 240 + 2400)]) if len(on) else a


def fit(text, heard):
    """Times of our words from the words that were heard, matched letter by letter (they never split words the same way)."""
    H, at = '', []
    for w, a, b in heard:
        n = norm(w)
        for i in range(len(n)):
            at.append((a + (b - a) * i / len(n), a + (b - a) * (i + 1) / len(n)))
        H += n
    words = text.split()
    T = ''.join(norm(w) for w in words)
    m = difflib.SequenceMatcher(None, T, H, autojunk=False)
    where = [None] * len(T)
    for i, j, n in m.get_matching_blocks():
        for k in range(n):
            where[i + k] = at[j + k]
    out, p = [], 0
    for w in words:
        n = len(norm(w))
        hit = [x for x in where[p:p + n] if x]
        p += n
        out.append([w, hit[0][0], hit[-1][1]] if hit else [w, None, None])
    end = heard[-1][2] if heard else 0
    for i, w in enumerate(out):  # a word that wasn't recognised sits between its neighbours
        if w[1] is None:
            a = out[i - 1][2] if i else 0
            nxt = next((x[1] for x in out[i + 1:] if x[1] is not None), end)
            w[1], w[2] = a, max(a, nxt)
    for i in range(1, len(out)):
        out[i][1] = max(out[i][1], out[i - 1][1])
        out[i][2] = max(out[i][2], out[i][1])
    return out, m.ratio()


def quiet(a, under, least):
    """Stretches of silence as (from, to) in samples, not counting the very start and end."""
    l = level(a)
    q = l < under * max(1e-6, l.max())
    runs, i = [], 0
    while i < len(q):
        j = i
        while j < len(q) and q[j]:
            j += 1
        if j > i and i > 0 and j < len(q) and (j - i) * 240 >= least * SR:
            runs.append((i * 240, j * 240))
        i = max(j, i + 1)
    return runs


def join(x, y, s=0.012):
    """Puts two pieces together so the joint can't be heard: both fade to zero where they meet (the length stays exact)."""
    n = min(int(s * SR), len(x), len(y))
    if n:
        r = np.linspace(1, 0, n, dtype=np.float32)
        x, y = x.copy(), y.copy()
        x[-n:] *= r
        y[:n] *= r[::-1]
    return np.concatenate([x, y])


def pauses(a, words):
    """
    Shortens long silences and leaves a real one after a full stop inside the line. Never touches a word: the tiny silences inside
    words ("ra-cc-oon", before a t, k or p) are part of them. Until Dec 29 2026 those were widened near a full stop, which cut the
    words up (owner: "the narrator's voice has cuts in it in the words"). So a stop gets one pause: the longest one between its two words.
    """
    runs = quiet(a, 0.02, REAL)
    change = {c: LONGEST for c in runs if (c[1] - c[0]) / SR > LONGEST + 0.02}
    for k, w in enumerate(words[:-1]):
        if re.search(r'[.!?]["\')]*$', w[0]):
            v = words[k + 1]
            lo, hi = w[1] + (w[2] - w[1]) * 0.6, max(w[2] + 0.1, v[1] + (v[2] - v[1]) * 0.2)
            near = [c for c in runs if c[0] / SR <= hi and c[1] / SR >= lo]
            c = max(near, key=lambda c: c[1] - c[0]) if near else None
            if c and (c[1] - c[0]) / SR < GAP - 0.02:
                change[c] = GAP
    parts, last, moved = [], 0, []
    for (x, y), want in sorted(change.items()):
        mid, d = (x + y) // 2, int((want - (y - x) / SR) * SR)
        if d < 0:
            parts.append(a[last:mid + d // 2])
            last = mid + d // 2 - d
        else:
            parts += [a[last:mid], np.zeros(d, np.float32)]
            last = mid
        moved.append((mid / SR, d / SR))
    out = a[:0]
    for i, p in enumerate(parts + [a[last:]]):
        out = join(out, p) if i else p
    shift = lambda t: t + sum(d for m, d in moved if m <= t)
    return out, [[w, shift(x), shift(y)] for w, x, y in words]


def broken(a, words):
    """Pauses where nobody would pause: inside a word, or between two words with no comma or full stop ("This is ... a true story").
    The model does this now and then; such a take is only used if there is no better one."""
    at = [(w[1] + (w[2] - w[1]) * 0.6, max(w[2] + 0.1, v[1] + (v[2] - v[1]) * 0.2)) for w, v in zip(words, words[1:]) if re.search(r'[.,!?;:\-]["\')]*$', w[0])]
    return [(p / SR, q / SR) for p, q in quiet(a, 0.02, 0.15) if not any(p / SR <= hi and q / SR >= lo for lo, hi in at)]


def tempo(a, k, out):
    if abs(k - 1) < 0.015:
        return a
    x, y = f'{out}/t-in.wav', f'{out}/t-out.wav'
    sf.write(x, a, SR)
    run = lambda f: subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', x, '-af', f, '-ar', str(SR), y]).returncode
    if run(f'rubberband=tempo={k:.4f}:pitchq=quality') and run(f'atempo={k:.4f}'):  # atempo repeats and drops tiny pieces, which can be heard in a voice
        raise SystemExit('ffmpeg could not change the speed of a line')
    b, _ = sf.read(y, dtype='float32')
    os.remove(x); os.remove(y)
    return b


def main():
    import torch
    from qwen_tts import Qwen3TTSModel
    from faster_whisper import WhisperModel
    job, out = json.load(open(sys.argv[1], encoding='utf-8')), sys.argv[2]
    m = Qwen3TTSModel.from_pretrained('Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice', device_map='cpu', dtype=torch.float32)
    ear = WhisperModel('small.en', device='cpu', compute_type='int8')
    res = []
    for n, item in enumerate(job['lines']):
        text = item['text'].strip()
        if not text:
            res.append({'dur': 0, 'words': []})
            continue
        like = {a.lower(): b for a, b in (item.get('sounds') or {}).items()}
        say = ' '.join(w.replace(c, like[c.lower()]) if (c := re.sub(r"^\W+|\W+$", '', w)) and c.lower() in like else w for w in text.split())
        if item.get('cut'):
            say = re.sub(r'[\W_]*$', '.', say)
        best, syl = None, syllables(text)
        for k in range(TRIES):
            torch.manual_seed(1000 * k + item.get('seed', n))
            w, sr = m.generate_custom_voice(text=say, language='English', speaker=job.get('voice', 'Aiden'), instruct=f"A natural, realistic storyteller telling a friend a true story, quick pace. Say it {item.get('tone') or 'plain, matter-of-fact'}.")
            a = trim(np.asarray(w[0], np.float32).squeeze())
            if len(a) < SR * 0.2:
                continue
            s16 = np.interp(np.arange(0, len(a) / sr, 1 / 16000), np.arange(len(a)) / sr, a).astype(np.float32)
            seg = list(ear.transcribe(s16, word_timestamps=True, initial_prompt=text, condition_on_previous_text=False)[0])
            heard = [(x.word.strip(), float(x.start), float(x.end)) for q in seg for x in q.words]
            words, same = fit(text, heard)
            long = len(a) / sr / (syl / 4.6 + 0.35 * len(re.findall(r'[.,!?]', text)))
            score = same - max(0, long - 1.35) * 0.4 - max(0, 0.6 - long) * 0.5 - 0.08 * len(broken(a, words))
            if best is None or score > best[0]:
                best = (score, a, words, same, k, ' '.join(h[0] for h in heard))
            if score >= GOOD:
                break
        if best is None:
            raise SystemExit(f'the narrator said nothing for: {text}')
        score, a, words, same, k, heard = best
        if same < 0.7:
            raise SystemExit(f'the narrator could not say "{text}" (heard "{heard}")')
        if job.get('keep_raw'):  # only for trying things out
            sf.write(f'{out}/raw-{n}.wav', a, SR)
        a = a / max(1e-6, np.sqrt((a[np.abs(a) > 0.02 * np.abs(a).max()] ** 2).mean())) * RMS
        a, words = pauses(a, words)
        words[-1][2] = max(words[-1][1] + 0.08, min(words[-1][2], len(a) / SR))
        talk = sum(y - x for _, x, y in words)
        f = min(MAX_TEMPO, max(1.0, SLOWEST / max(0.5, syl / max(0.2, talk)))) if syl >= 4 else 1.0
        f = min(MAX_TEMPO, max(0.95, f * float(item.get('speed', 1.08)) / 1.08))
        a = np.clip(tempo(a, f, out), -0.98, 0.98)
        words = [[w, round(x / f, 3), round(min(y / f, len(a) / SR), 3)] for w, x, y in words]
        cut = round(words[-1][1] + (words[-1][2] - words[-1][1]) * 0.62, 3) if item.get('cut') else None  # late enough that the word is still recognisable
        sf.write(f'{out}/line-{n}.wav', a, SR)
        res.append({'dur': round(len(a) / SR, 3), 'cutAt': cut, 'words': words, 'match': round(same, 3), 'takes': k + 1, 'tempo': round(f, 3), 'heard': heard})
        print(f'line {n}: {k + 1} takes, match {same:.2f}, x{f:.2f}', file=sys.stderr, flush=True)
    print(json.dumps({'lines': res}))


if __name__ == '__main__':
    main()
