#!/usr/bin/env python3
"""TEMPORARY probe 5: the cloned reference in Chatterbox Turbo (today's engine), names respelled as today. Timed."""
import json, os, sys, time
import soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); ref, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
sys.path.insert(0, os.path.join(HERE, '..'))
from respell import speakable
N = json.load(open(f'{HERE}/names.json')); items = json.load(open(f'{HERE}/items.json', encoding='utf-8'))
t0 = time.time()
from chatterbox.tts_turbo import ChatterboxTurboTTS
m = ChatterboxTurboTTS.from_pretrained(device='cpu'); m.prepare_conditionals(ref)
times = {'load': round(time.time() - t0, 1), 'items': {}}
for it in items:
    if 'cb' not in it: continue
    t = time.time(); w = m.generate(speakable(it['cb'], N['NAMES'], N['SAY'])).squeeze(0).cpu().numpy(); g = time.time() - t
    sf.write(f'{out}/cb-{it["id"]}.wav', w, m.sr); times['items'][it['id']] = {'gen': round(g, 2), 'audio': round(len(w) / m.sr, 2)}
    print(it['id'], times['items'][it['id']], flush=True)
json.dump(times, open(f'{out}/cb-times.json', 'w'), indent=1)
