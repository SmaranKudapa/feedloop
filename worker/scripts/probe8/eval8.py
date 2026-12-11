#!/usr/bin/env python3
"""TEMPORARY probe 8: Whisper clarity + how much each clone sounds like the old narrator (all 7 clips averaged).
Usage: eval8.py <id> <refs dir> <out dir>"""
import glob, json, os, sys
import numpy as np, librosa
from faster_whisper import WhisperModel
from rapidfuzz import fuzz
from resemblyzer import VoiceEncoder, preprocess_wav
HERE = os.path.dirname(os.path.abspath(__file__)); k, refs, out = sys.argv[1:4]
items = json.load(open(f'{HERE}/items.json'))
enc = VoiceEncoder('cpu')
nar = np.mean([enc.embed_utterance(preprocess_wav(f)) for f in glob.glob(f'{refs}/*.wav')], 0); nar /= np.linalg.norm(nar)
wm = WhisperModel('small', device='cpu', compute_type='int8'); sc, sim = [], []
for i, t in enumerate(items):
    f = f'{out}/{i}.wav'; heard = ' '.join(s.text.strip() for s in wm.transcribe(librosa.load(f, sr=16000)[0], language='en', beam_size=5)[0])
    sc.append(fuzz.ratio(t.lower(), heard.lower())); sim.append(float(enc.embed_utterance(preprocess_wav(f)) @ nar))
    print(f'[{k}] {sc[-1]:3.0f} sim {sim[-1]:.2f} HEARD: {heard}')
print(f'RESULT {k}: whisper {np.mean(sc):.1f}  like-the-narrator {np.mean(sim):.3f}')
