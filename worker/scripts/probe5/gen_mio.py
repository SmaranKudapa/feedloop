#!/usr/bin/env python3
"""TEMPORARY probe 5: the cloned reference in Indic-Mio (Apache 2.0; Indian English + 22 Indian languages). Names go
in Devanagari inside the English line; emotion tags go at the end of a line. The female lines use a female reference.
Timed on this CPU (the worker's runner type)."""
import json, os, sys, time
import soundfile as sf, torch
HERE = os.path.dirname(os.path.abspath(__file__)); prep, out, shard, n = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
os.makedirs(out, exist_ok=True); torch.set_num_threads(os.cpu_count() or 2)
items = [it for it in json.load(open(f'{HERE}/items.json', encoding='utf-8')) if 'mio' in it][shard::n]
t0 = time.time()
from transformers import AutoTokenizer, AutoModelForCausalLM
from miocodec import MioCodec, MioCodecModel
from miocodec.util import load_audio
tok = AutoTokenizer.from_pretrained('SPRINGLab/Indic-Mio', trust_remote_code=True)
lm = AutoModelForCausalLM.from_pretrained('SPRINGLab/Indic-Mio', torch_dtype=torch.float32).eval()
try:  # a codec bundled with a vocoder, or one with its own wave decoder
    codec = MioCodec.from_pretrained('Aratako/MioCodec-25Hz-24kHz').eval()
except ValueError:
    codec = MioCodecModel.from_pretrained('Aratako/MioCodec-25Hz-24kHz').eval()
SR = int(codec.config.sample_rate)
def emb(path): return codec.encode(load_audio(path, sample_rate=SR), return_content=False, return_global=True).global_embedding
voices = {'narrator': emb(f'{prep}/ref.wav'), 'female': emb(f'{prep}/female_ref.wav')}
times = {'load': round(time.time() - t0, 1), 'items': {}}
OFF = 151669
for it in items:
    text = it['mio']; voice = 'female' if it.get('speaker') == 'shabari' else 'narrator'
    t = time.time()
    prompt = tok.apply_chat_template([{'role': 'user', 'content': text}], tokenize=False, add_generation_prompt=True)
    x = tok(prompt, return_tensors='pt')
    with torch.inference_mode():
        y = lm.generate(**x, max_new_tokens=min(1400, 60 + 14 * len(text)), do_sample=True, temperature=0.8, top_p=1.0)
    codes = [v - OFF for v in y[0][x['input_ids'].shape[1]:].tolist() if OFF <= v < OFF + 12800]
    tg = time.time() - t
    with torch.inference_mode():
        w = codec.decode(global_embedding=voices[voice], content_token_indices=torch.tensor(codes, dtype=torch.long)).squeeze().float().cpu().numpy()
    g = time.time() - t
    sf.write(f'{out}/mio-{it["id"]}.wav', w, SR)
    times['items'][it['id']] = {'gen': round(g, 2), 'lm': round(tg, 2), 'tokens': len(codes), 'audio': round(len(w) / SR, 2), 'voice': voice}
    print(it['id'], times['items'][it['id']], flush=True)
json.dump(times, open(f'{out}/mio-times-{shard}.json', 'w'), indent=1)
