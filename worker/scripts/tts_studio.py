#!/usr/bin/env python3
"""
One Million Studios skits: every line in its character's CLONED voice. Chatterbox Turbo (MIT, Resemble AI,
https://github.com/resemble-ai/chatterbox), zero-shot from a short recording of each voice (no training):
assets/voices/diggy.wav and nooby.wav, both the owner's own voice from his NAS Group short (Nooby is his voice with a
filter; he said it is fine to clone, Dec 26 2026).

  python3 tts_studio.py job.json out_dir

job.json = { "refs": { "diggy": ".../diggy.wav", "noob": ".../nooby.wav" }, "lines": [ { "who", "text", "speak" } ], "temperature": 0.8 }
Writes out_dir/line-<i>.wav (24 kHz mono) and prints { "lines": [ { "dur", "words": [ { "w", "s", "e" } ] } ] }.
Word times are estimated from each word's length inside the spoken part of the line.
"""
import json, re, sys, time
import numpy as np
import soundfile as sf

SR = 24000
PAUSE = {',': 1, '.': 2, '!': 2, '?': 2, ';': 1, ':': 1}

def resample(a, sr):
    if sr == SR:
        return a.astype(np.float32)
    n = int(round(len(a) * SR / sr))
    return np.interp(np.linspace(0, len(a) - 1, n), np.arange(len(a)), a).astype(np.float32)

def trim(a, thr=0.012):
    idx = np.where(np.abs(a) > thr * (np.abs(a).max() or 1))[0]
    if not len(idx):
        return a
    s, e = max(0, idx[0] - int(0.03 * SR)), min(len(a), idx[-1] + int(0.06 * SR))
    return a[s:e]

def main():
    job, out = json.load(open(sys.argv[1])), sys.argv[2]
    t_load = time.time()
    from chatterbox.tts_turbo import ChatterboxTurboTTS
    model = ChatterboxTurboTTS.from_pretrained(device='cpu')
    print(f'loaded in {time.time() - t_load:.0f}s', file=sys.stderr, flush=True)
    conds, current = {}, None
    res = []
    for i, l in enumerate(job['lines']):
        t0 = time.time()
        who = l['who'] if l['who'] in job['refs'] else 'diggy'
        if current != who:
            if who not in conds:
                model.prepare_conditionals(job['refs'][who])
                conds[who] = model.conds
            model.conds = conds[who]
            current = who
        wav = model.generate(l['speak'], temperature=float(job.get('temperature', 0.8)))
        audio = trim(resample(wav.squeeze(0).cpu().numpy(), model.sr))
        sf.write(f'{out}/line-{i}.wav', audio, SR)
        words = l['text'].split()
        weights = [max(1, len(re.sub(r'[^\w]', '', w))) + sum(PAUSE.get(ch, 0) * 3 for ch in w if ch in PAUSE) for w in words]
        env = np.abs(audio); idx = np.where(env > 0.02 * (env.max() or 1))[0]
        s0, s1 = (idx[0] / SR, idx[-1] / SR) if len(idx) else (0.0, len(audio) / SR)
        tot, acc, wt = float(sum(weights)) or 1.0, 0.0, []
        for w, g in zip(words, weights):
            a = s0 + (s1 - s0) * acc / tot; acc += g; wt.append({'w': w, 's': round(a, 3), 'e': round(s0 + (s1 - s0) * acc / tot, 3)})
        res.append({'dur': round(len(audio) / SR, 3), 'words': wt})
        print(f'line {i + 1}/{len(job["lines"])} ({who}): {len(audio) / SR:.1f}s in {time.time() - t0:.0f}s', file=sys.stderr, flush=True)
    print(json.dumps({'lines': res}))

if __name__ == '__main__':
    main()
