#!/usr/bin/env python3
"""
The voices of the comic channels (free, on the runner): Qwen3-TTS VoiceDesign (Apache 2.0). Every character is a DESCRIPTION of a
voice, every line has its own acting note, so a bored printer sounds like a bored printer.

  python3 voice.py job.json out_dir

job.json = { "cast": { "printer": "Male, very low, gravelly, bored..." }, "lines": [ { "id", "who", "text", "tone", "speed": 1 } ] }
Writes out_dir/<id>.wav (24 kHz mono) and out_dir/voice.json { id: { dur, words: [[word, t0, t1]], match, like, heard } }.

The model makes up a new throat every time it is asked. So a character speaks ALL their lines in one go, like an actor in a booth, and the
recording is cut into lines where the words say so (faster-whisper hears it back): one throat, and the acting builds from line to line.
A few takes are made; the one with the right words, a real pause between the lines and the most life in it is kept.
"""
import json, os, re, sys
import numpy as np
import soundfile as sf
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from tts_moo import SR, broken, fit, pauses, soft, syllables, tempo, trim  # noqa: E402

TRIES, RMS = 4, 0.09


def throat(how):
    """The pitches (Hz) this description can have: a man who is excited must not come out as a child."""
    h = how.lower()
    if re.search(r'child|\bkid|imp\b|squeak|tiny|falsetto|\bhigh\b', h):
        return 150, 420
    if re.search(r'\b(woman|female|girl|lady)\b', h):
        return 140, 330
    return (55, 200) if re.search(r'deep|\blow\b|gravel', h) else (70, 310)


def pitch(a):
    out = []
    for i in range(0, len(a) - 1200, 480):
        x = a[i:i + 1200] - a[i:i + 1200].mean()
        if np.sqrt((x ** 2).mean()) < 0.02 * np.abs(a).max():
            continue
        c = np.correlate(x, x, 'full')[1199:]
        lo, hi = SR // 420, SR // 55
        k = lo + int(np.argmax(c[lo:hi]))
        if c[k] > 0.45 * c[0]:
            out.append(SR / k)
    return (float(np.median(out)), float(np.std(np.log2(np.array(out) / np.median(out))) * 12)) if len(out) > 4 else (0.0, 0.0)


def tighten(a, words, most=0.26, floor=0.11):
    """Comedy is quick: breaths and near silences longer than `most` seconds are cut down to it, also before the first and after the last word."""
    n = SR // 50
    lv = np.array([np.sqrt((a[i:i + n] ** 2).mean()) for i in range(0, len(a) - n, n)])
    low, keep, i = lv < floor * np.percentile(lv, 90), np.ones(len(a), bool), 0
    while i < len(low):
        j = i
        while j < len(low) and low[j]:
            j += 1
        if j > i:
            want = int((0.04 if i == 0 else 0.10 if j == len(low) else most) / 0.02)
            if j - i > want:
                x, y = (i, j - want) if i == 0 else (i + want, len(low) + 2) if j == len(low) else (i + want // 2, j - want + want // 2)
                keep[x * n:y * n] = False
        i = max(j, i + 1)
    at = np.concatenate([[0], np.cumsum(keep)]) / SR
    to = lambda t: float(at[min(len(a), max(0, int(t * SR)))])
    b, cuts, f = a[keep].copy(), np.where(np.diff(np.where(keep)[0]) > 1)[0] + 1, 120
    for c in cuts:   # no clicks where it was joined
        x, y = max(0, c - f), min(len(b), c + f)
        b[x:c] *= np.linspace(1, 0, c - x)
        b[c:y] *= np.linspace(0, 1, y - c)
    return b, [[w, to(u), max(to(u) + 0.06, to(v))] for w, u, v in words]


def split(a, words, counts):
    """Cuts one performance into its lines: at the quietest spot between the last word of a line and the first of the next."""
    out, k, last = [], 0, 0
    for n, c in enumerate(counts):
        w = words[k:k + c]
        k += c
        if n < len(counts) - 1:
            x, y = max(0, int((w[-1][2] - 0.06) * SR)), int((words[k][1] + 0.06) * SR)
            l = [np.sqrt((a[i:i + 240] ** 2).mean()) for i in range(x, max(x + 1, y - 240), 120)]
            q = np.array(l)
            low = np.where(q <= q.min() * 1.5 + 1e-5)[0]
            end = x + int(low[len(low) // 2]) * 120
        else:
            end = len(a)
        out.append((a[last:end], [[t, u - last / SR, v - last / SR] for t, u, v in w], (words[k][1] - w[-1][2]) if n < len(counts) - 1 else 1))
        last = end
    return out


def main():
    import torch
    from qwen_tts import Qwen3TTSModel
    from faster_whisper import WhisperModel
    job, out = json.load(open(sys.argv[1], encoding='utf-8')), sys.argv[2]
    os.makedirs(out, exist_ok=True)
    m = Qwen3TTSModel.from_pretrained('Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign', device_map='cpu', dtype=torch.float32)
    ear = WhisperModel('small.en', device='cpu', compute_type='int8')
    kept = f'{out}/voice.json'   # reuse.py may have left the recordings that are still right
    res = json.load(open(kept)) if os.path.exists(kept) else {}
    for who in dict.fromkeys(l['who'] for l in job['lines']):
        lines = [l for l in job['lines'] if l['who'] == who]
        end = lambda t: t if t[-1:] in '.!?' else t + '.'
        texts = [end(l['text'].strip()) for l in lines]
        text, say = ' '.join(texts), ' '.join(end((l.get('say') or l['text']).strip()) for l in lines)
        how = ' '.join(f"{'Line %d' % (i + 1) if len(lines) > 1 else 'This line'} is {l.get('tone') or 'natural'}." for i, l in enumerate(lines))
        best = None
        for k in range(TRIES):
            torch.manual_seed(7919 * (k + 1) + sum(map(ord, who)))
            w, sr = m.generate_voice_design(text=say, language='English', instruct=f"{job['cast'][who]} An actor performing in a comedy, completely serious.{' Separate lines, with a clear pause after each one.' if len(lines) > 1 else ''} {how}")
            a = trim(np.asarray(w[0], np.float32).squeeze())
            if len(a) < SR * 0.15:
                continue
            s16 = np.interp(np.arange(0, len(a) / sr, 1 / 16000), np.arange(len(a)) / sr, a).astype(np.float32)
            seg = list(ear.transcribe(s16, word_timestamps=True, initial_prompt=text, condition_on_previous_text=False)[0])
            heard = [(x.word.strip(), float(x.start), float(x.end)) for q in seg for x in q.words]
            words, same = fit(text, heard)
            parts = split(a, words, [len(t.split()) for t in texts])
            t = pitch(a)
            long = len(a) / sr / (syllables(text) / 4.0 + 0.5 * len(lines))
            gap = min(p[2] for p in parts)
            score = same * 2 + min(5, t[1]) * 0.04 - max(0, long - 1.8) * 0.4 - max(0, 0.55 - long) * 0.6 - max(0, 0.18 - gap) - 0.05 * len(broken(a, words))
            lo, hi = throat(job['cast'][who])
            wrong = max(0, t[0] / hi - 1, lo / t[0] - 1) if t[0] else 0
            score -= min(1.5, wrong * 3)
            if best is None or score > best[0]:
                best = (score, parts, same, ' '.join(h[0] for h in heard), t, k, wrong)
            if k and best[2] > 0.95 and best[6] < 0.05:   # two good takes to choose from are enough
                break
        if best is None:
            raise SystemExit(f'nothing was said for: {text}')
        _, parts, same, heard, t, k, _ = best
        for l, (a, words, _) in zip(lines, parts):
            lv = np.sqrt((a[: len(a) // 240 * 240].reshape(-1, 240) ** 2).mean(1))
            on = np.where(lv > 0.015 * lv.max())[0]
            x, y = max(0, on[0] * 240 - 720), min(len(a), (on[-1] + 1) * 240 + 1900)
            a, words = soft(a[x:y]), [[w, max(0.0, u - x / SR), max(0.0, v - x / SR)] for w, u, v in words]
            a = a / max(1e-6, np.sqrt((a[np.abs(a) > 0.02 * np.abs(a).max()] ** 2).mean())) * RMS
            a, words = pauses(a, words)
            a, words = tighten(a, words)
            f = float(l.get('speed', 1))
            a = np.clip(tempo(a, f, out), -0.98, 0.98)
            words = [[w, round(u / f, 3), round(min(max(v, u + 0.08) / f, len(a) / SR), 3)] for w, u, v in words]
            sf.write(f"{out}/{l['id']}.wav", a, SR)
            res[l['id']] = {'dur': round(len(a) / SR, 3), 'words': words, 'match': round(same, 3), 'pitch': [round(q, 1) for q in t], 'heard': heard, 'take': k}
        print(who, 'take', k, round(same, 2), t, [round(res[l['id']]['dur'], 2) for l in lines], file=sys.stderr, flush=True)
        json.dump(res, open(f'{out}/voice.json', 'w'), indent=1)


if __name__ == '__main__':
    main()
