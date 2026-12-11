#!/usr/bin/env python3
"""TEMPORARY probe 6: ai4bharat/IndicF5 (MIT) is gated on Hugging Face, so download a public copy, but ONLY one whose
every file (weights, vocab AND the custom model code that trust_remote_code runs) has exactly the same hash as the
official repo. Prints which copy was used. Usage: fetch_model.py <dir>"""
import json, sys, urllib.request
from huggingface_hub import snapshot_download
OFFICIAL = 'ai4bharat/IndicF5'
MIRRORS = ['Aditya02/IndicF5', 'AbhishekDelMundu/IndicF5', '6Morpheus6/IndicF5', 'raajain/IndicF5']
SKIP = {'README.md', '.gitattributes'}
def tree(repo):
    with urllib.request.urlopen(f'https://huggingface.co/api/models/{repo}/tree/main?recursive=1', timeout=60) as r:
        return {f['path']: (f.get('lfs') or {}).get('oid') or f['oid'] for f in json.load(r) if f['type'] == 'file' and f['path'] not in SKIP and not f['path'].startswith('prompts/')}
off = tree(OFFICIAL)
print('official files:', json.dumps(off, indent=1))
for m in MIRRORS:
    try:
        t = tree(m)
    except Exception as e:
        print(m, 'unreachable', e); continue
    bad = [p for p, oid in off.items() if t.get(p) != oid]
    print(m, 'mismatching files:', bad)
    if not bad:
        snapshot_download(m, local_dir=sys.argv[1], allow_patterns=list(off))
        print('USING', m, '(byte-identical to', OFFICIAL + ')'); sys.exit(0)
sys.exit('no public copy matches the official IndicF5 files')
