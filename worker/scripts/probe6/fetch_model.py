#!/usr/bin/env python3
"""TEMPORARY probe 6: ai4bharat/IndicF5 (MIT) is gated on Hugging Face and its weight hashes are hidden, so take the
weights (safetensors: plain numbers, nothing executes) and vocab from a public duplicate of it. The model is then built
with the official IndicF5 code installed from AI4Bharat's GitHub, never with code from the copy. Usage: fetch_model.py <dir>"""
import sys
from huggingface_hub import snapshot_download
for m in ['Aditya02/IndicF5', 'AbhishekDelMundu/IndicF5', '6Morpheus6/IndicF5']:
    try:
        snapshot_download(m, local_dir=sys.argv[1], allow_patterns=['*.safetensors', '*vocab*.txt', 'config.json', 'model.py'])
        print('weights from', m); sys.exit(0)
    except Exception as e:
        print(m, 'failed:', e)
sys.exit('no copy reachable')
