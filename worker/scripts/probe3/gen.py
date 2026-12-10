#!/usr/bin/env python3
"""TEMPORARY probe 3: each candidate spelling said 3 times in the cloned Storyteller voice (shard i of n)."""
import json, os, sys, time
import soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__))
shard, n, out = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
os.makedirs(out, exist_ok=True)
REF = os.path.join(HERE, '..', '..', 'assets', 'voices', 'storyteller.wav')
jobs = [(i, j, k, c) for i, it in enumerate(json.load(open(f'{HERE}/cands.json'))) for j, c in enumerate(it['c']) for k in range(3)]
mine = jobs[shard::n]
from chatterbox.tts_turbo import ChatterboxTurboTTS
m = ChatterboxTurboTTS.from_pretrained(device='cpu'); m.prepare_conditionals(REF)
t0 = time.time()
for i, j, k, c in mine:
    w = m.generate(f'This is the story of {c}.')
    sf.write(f'{out}/{i:02d}_{j}_{k}.wav', w.squeeze(0).cpu().numpy(), m.sr)
print(f'shard {shard}: {len(mine)} clips in {time.time() - t0:.0f}s')
