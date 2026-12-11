#!/usr/bin/env python3
"""TEMPORARY probe 6 (IndicF5 clone): strip the music from all five of the owner's old narrations (Demucs), transcribe
them (Whisper, word times), and cut the cleanest 7-11.5 s stretches as reference clips (F5-type models want a short,
clean reference plus its exact transcript). Writes refs/ref<N>.wav + ref<N>.txt, the best from different videos first."""
import glob, json, os, subprocess, sys
import numpy as np, soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1]; os.makedirs(f'{out}/refs', exist_ok=True)

def rs(a, sr, to):
    return np.interp(np.linspace(0, len(a) - 1, int(len(a) * to / sr)), np.arange(len(a)), a).astype(np.float32)

srcs = sorted(glob.glob(f'{HERE}/src/*.mp3'))
subprocess.run([sys.executable, '-m', 'demucs', '--two-stems=vocals', '-n', 'htdemucs', '-j', '2', '-o', f'{out}/sep', *srcs], check=True)
from faster_whisper import WhisperModel
wm = WhisperModel('medium', device='cpu', compute_type='int8')
cands, report = [], {}
for src in srcs:
    name = os.path.splitext(os.path.basename(src))[0]
    v, sr = sf.read(f'{out}/sep/htdemucs/{name}/vocals.wav', dtype='float32'); v = v.mean(1) if v.ndim > 1 else v
    nb, _ = sf.read(f'{out}/sep/htdemucs/{name}/no_vocals.wav', dtype='float32'); nb = nb.mean(1) if nb.ndim > 1 else nb
    v24, nb24 = rs(v, sr, 24000), rs(nb, sr, 24000)
    sf.write(f'{out}/vocals-{name}.wav', v24, 24000)
    segs = list(wm.transcribe(rs(v, sr, 16000), language='en', beam_size=5, word_timestamps=True, vad_filter=True)[0])
    report[name] = [{'start': round(s.start, 2), 'end': round(s.end, 2), 'text': s.text.strip(), 'logprob': round(s.avg_logprob, 2)} for s in segs]
    for i in range(len(segs)):
        for j in range(i, len(segs)):
            a, b = segs[i].start, segs[j].end
            if b - a > 11.5: break
            if b - a < 7: continue
            words = [w for s in segs[i:j + 1] for w in (s.words or [])]
            if not words or min(w.probability for w in words) < 0.35: continue   # a word Whisper isn't sure of = a transcript we can't trust
            speech = sum(w.end - w.start for w in words) / (b - a)
            # leftover music in the separated vocals and in the bed under this stretch (lower is cleaner)
            ia, ib = int(a * 24000), int(b * 24000)
            bed = 20 * np.log10(np.sqrt(np.mean(nb24[ia:ib] ** 2)) + 1e-9) - 20 * np.log10(np.sqrt(np.mean(v24[ia:ib] ** 2)) + 1e-9)
            lp = np.mean([s.avg_logprob for s in segs[i:j + 1]])
            score = speech + 0.15 * lp - 0.01 * max(bed + 20, 0) - abs(b - a - 9.5) * 0.01
            text = ' '.join(s.text.strip() for s in segs[i:j + 1])
            cands.append((score, name, a, b, text, round(float(bed), 1)))
cands.sort(key=lambda c: -c[0])
picked, used = [], {}
for c in cands:   # best first, at most 2 per video, no overlaps
    if used.get(c[1], 0) >= 2 or any(p[1] == c[1] and not (c[3] <= p[2] or c[2] >= p[3]) for p in picked): continue
    picked.append(c); used[c[1]] = used.get(c[1], 0) + 1
    if len(picked) == 6: break
# reorder so ref1..ref3 come from three different videos
order = sorted(picked, key=lambda c: (sum(1 for p in picked[:picked.index(c)] if p[1] == c[1]), -c[0]))
for n, (score, name, a, b, text, bed) in enumerate(order, 1):
    v24, _ = sf.read(f'{out}/vocals-{name}.wav', dtype='float32')
    ref = v24[max(0, int((a - 0.1) * 24000)):int((b + 0.25) * 24000)]
    ref = ref / (np.abs(ref).max() or 1) * 0.9
    sf.write(f'{out}/refs/ref{n}.wav', ref, 24000); open(f'{out}/refs/ref{n}.txt', 'w').write(text)
    print(f'ref{n}: {name} {a:.1f}-{b:.1f}s score {score:.3f} bed {bed} dB | {text}')
json.dump({'segments': report, 'refs': [dict(zip(['score', 'video', 'start', 'end', 'text', 'bed_db'], c)) for c in order]}, open(f'{out}/prep.json', 'w'), indent=1)
# one long cleaned file of everything (for later engines that take a long reference)
allv = np.concatenate([sf.read(f, dtype='float32')[0] for f in sorted(glob.glob(f'{out}/vocals-*.wav'))])
sf.write(f'{out}/all-vocals.wav', allv, 24000)
