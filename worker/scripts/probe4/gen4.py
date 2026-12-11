#!/usr/bin/env python3
"""TEMPORARY probe 4: Sanskrit sounds in the cloned Storyteller voice. Each item said 3 times by Chatterbox Turbo
(English only, respelled names) or Chatterbox Multilingual (language en or hi, names in Devanagari or respelled)."""
import json, os, sys, time
import soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__))
shard, n, out = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
os.makedirs(out, exist_ok=True)
REF = os.path.join(HERE, '..', '..', 'assets', 'voices', 'storyteller.wav')
items = json.load(open(f'{HERE}/items.json', encoding='utf-8'))
jobs = [(i, k) for i in range(len(items)) for k in range(3)][shard::n]
turbo = mtl = None
t0 = time.time()
for i, k in jobs:
    it = items[i]
    if it['model'] == 'turbo':
        if turbo is None:
            from chatterbox.tts_turbo import ChatterboxTurboTTS
            turbo = ChatterboxTurboTTS.from_pretrained(device='cpu'); turbo.prepare_conditionals(REF)
        w, sr = turbo.generate(it['text']), turbo.sr
    else:
        if mtl is None:
            from chatterbox.mtl_tts import ChatterboxMultilingualTTS
            mtl = ChatterboxMultilingualTTS.from_pretrained(device='cpu'); mtl.prepare_conditionals(REF, exaggeration=0.55)
        w, sr = mtl.generate(it['text'], language_id=it['lang'], exaggeration=0.55, cfg_weight=0.4), mtl.sr
    sf.write(f'{out}/{i:02d}_{k}.wav', w.squeeze(0).cpu().numpy(), sr)
    print(f'{it["id"]} take {k}: {time.time() - t0:.0f}s', flush=True)
print(f'shard {shard}: {len(jobs)} clips in {time.time() - t0:.0f}s')
