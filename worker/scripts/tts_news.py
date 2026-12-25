#!/usr/bin/env python3
"""
Moo News narration (free, on the runner): Kokoro TTS, one WAV per line, so the engine can place every line, hold a
silence before it, or cut one off mid-word.

  python3 tts_news.py job.json out_dir

job.json = { "model", "voices", "voice": "am_puck", "lines": [ { "text": "...", "speed": 1.1 }, ... ] }
Writes out_dir/line-<n>.wav (24 kHz mono, silence trimmed) and prints { "lines": [ { "dur", "words": [[word, t0, t1]] } ] }.
Word times are estimated from word length and punctuation (the model has no timing output).
"""
import json, sys
import numpy as np
import soundfile as sf


def main():
    from kokoro_onnx import Kokoro
    job, out = json.load(open(sys.argv[1], encoding='utf-8')), sys.argv[2]
    k = Kokoro(job['model'], job['voices'])
    res = []
    for n, line in enumerate(job['lines']):
        text = line['text'].strip()
        if not text:
            res.append({'dur': 0, 'words': []})
            continue
        a, sr = k.create(text, voice=job.get('voice', 'am_puck'), speed=float(line.get('speed', 1.08)), lang='en-us')
        a = np.asarray(a, dtype=np.float32)
        idx = np.where(np.abs(a) > 0.01)[0]
        a = a[max(0, idx[0] - 300):idx[-1] + 900]
        dur, words = len(a) / sr, text.split()
        w = [len(x.strip('.,!?;:"')) + 2 + (2.5 if x[-1] in ',.!?;:' else 0) for x in words]
        c, times = 0.0, []
        for x, q in zip(words, w):
            times.append([x, round(dur * c / sum(w), 3), round(dur * (c + q) / sum(w), 3)])
            c += q
        sf.write(f'{out}/line-{n}.wav', a, sr)
        res.append({'dur': round(dur, 3), 'words': times})
    print(json.dumps({'lines': res}))


if __name__ == '__main__':
    main()
