#!/usr/bin/env python3
"""TEMPORARY probe 8 (IndicF5's python): the test lines in a voice cloned from refs/<id>.wav.
Usage: synth8.py <id> <refs dir> <names.json> <out dir>"""
import json, os, sys, time
import numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE))
from tts_clone import IndicF5
from indic_english import to_devanagari
k, refs, names, out = sys.argv[1:5]; os.makedirs(out, exist_ok=True)
names = json.load(open(names, encoding='utf-8'))['names']
en = open(f'{refs}/{k}.txt').read().strip().rstrip('.') + '.'
ref_deva = to_devanagari(en, names); print('REF', k, '|', en, '|', ref_deva)
f5 = IndicF5(f'{refs}/{k}.wav', ref_deva); parts = []
for i, t in enumerate(json.load(open(f'{HERE}/items.json'))):
    t0 = time.time(); a = f5.say(to_devanagari(t, names), float(os.environ.get('F5_SPEED', '0.85')))
    sf.write(f'{out}/{i}.wav', a, 24000); parts += [a, np.zeros(12000, np.float32)]
    print(f'{i}: {len(a) / 24000:.1f}s in {time.time() - t0:.0f}s')
sf.write(f'{out}/all.wav', np.concatenate(parts), 24000)
