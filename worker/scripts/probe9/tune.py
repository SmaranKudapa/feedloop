#!/usr/bin/env python3
"""TEMPORARY probe 9 (branch voice-names-tune only): pick, for every name, the English spelling with which the
Storyteller voice (Chatterbox Turbo) says it closest to its Sanskrit sounds AND most consistently.
For each name: candidate spellings (today's, the respelling rule, the plain English spelling, and variants: hard g as
"gh", "aa"/"ah", "ee"/"i", "ay"/"e", a spoken final a for names written with one, no hyphens), each said 3 times at
temperature 0.8 and 3 times at 0.6 inside "And then <name> smiled." A phoneme recognizer (wav2vec2 espeak) writes what
it hears as IPA, scored against the name's Hindi IPA (espeak-ng hi; plus a final a when the English name ends in one).
Usage: tune.py <shard> <of> <names.json from dump_names.ts> <out dir>"""
import json, os, re, sys, time, unicodedata
import numpy as np, torch
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE))
from respell import respell
shard, of, nfile, out = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3], sys.argv[4]; os.makedirs(out, exist_ok=True)
SAY = json.load(open(nfile, encoding='utf-8'))['say']
todo = json.load(open(f'{HERE}/names.json', encoding='utf-8'))[shard::of]
EXTRA = {  # hand-written tries for names the owner flagged
    'bhagirath': ['Bhagheerath', 'Bhaghirath', 'Bhagheerat', 'Bhaagheerath', 'Bhageerut'],
    'vibhishan': ['Vibheeshan', 'Vibhishan', 'Vibbeeshan', 'Vibheeshahn', 'Vibeeshan'],
    'shiva': ['Shiva', 'Sheeva', 'Sheevah', 'Shivah', 'Sheevaa'],
    'hanuman': ['Hanuman', 'Hanoomaan', 'Hanumaan', 'Hanoomahn', 'Hunnoomaan'],
    'dharma': ['Dharma', 'Dhaarma', 'Dharmah', 'Dhahrmah', 'Dharrma'],
    'karma': ['Karma', 'Kaarma', 'Karmah', 'Kahrmah'],
    'mahadev': ['Mahadev', 'Mahaadev', 'Mahaadehv', 'Mahaadeyv', 'Mahaadeiv'],
    'kamadev': ['Kamadev', 'Kaamdev', 'Kaamadev', 'Kaamdehv', 'Kaamdeyv'],
    'dev': ['Dev', 'Dehv', 'Deyv', 'Daiv'], 'deva': ['Deva', 'Dehva', 'Deyva', 'Devah'],
}


def cands(en, dev):
    out = []
    def add(s):
        s = s.replace('-', '').replace(' ', '')
        s = s[:1].upper() + s[1:]
        if s and s not in out: out.append(s)
    for s in [SAY.get(en, ''), respell(dev), en] + EXTRA.get(en, []):
        add(s)
    for s in list(out[:3]):
        add(re.sub(r'g(?=[eiy])', 'gh', s)); add(s.replace('aa', 'ah')); add(re.sub(r'ee(?=[^aeiou])', 'i', s))
        add(s.replace('ayv', 'ev').replace('ay', 'e'))
        if en.endswith('a') and not re.search(r'[aeiouh]$', s): add(s + 'a'); add(s + 'ah')
    return out[:12]


from phonemizer import phonemize
from transformers import AutoProcessor, AutoModelForCTC
from rapidfuzz import fuzz
from chatterbox.tts_turbo import ChatterboxTurboTTS
PM = 'facebook/wav2vec2-lv-60-espeak-cv-ft'; proc = AutoProcessor.from_pretrained(PM); pm = AutoModelForCTC.from_pretrained(PM).eval()
tts = ChatterboxTurboTTS.from_pretrained(device='cpu'); tts.prepare_conditionals(os.path.join(HERE, '../../assets/voices/storyteller.wav'))
torch.set_num_threads(os.cpu_count() or 4)


def simp(s):
    s = unicodedata.normalize('NFD', s)
    s = re.sub(r'[ˈˌːˑ‿̪̃͡\s.,]', '', s)
    for a, b in [('ʰ', 'h'), ('ɦ', 'h'), ('ɐ', 'ə'), ('ʌ', 'ə'), ('ɑ', 'a'), ('ɪ', 'i'), ('ʊ', 'u'), ('ʋ', 'v'), ('w', 'v'), ('ɾ', 'r'), ('ɹ', 'r'),
                 ('ʈ', 't'), ('ɖ', 'd'), ('ɳ', 'n'), ('ʂ', 'ʃ'), ('tʃ', 'c'), ('dʒ', 'j'), ('ɛ', 'e'), ('ɔ', 'o'), ('ɡ', 'g'), ('ŋ', 'n'), ('eɪ', 'e'), ('oʊ', 'o')]:
        s = s.replace(a, b)
    return s


def heard(a, sr):
    x = np.interp(np.linspace(0, len(a) - 1, int(len(a) * 16000 / sr)), np.arange(len(a)), a).astype(np.float32)
    with torch.no_grad():
        return proc.batch_decode(pm(proc(x, sampling_rate=16000, return_tensors='pt').input_values).logits.argmax(-1))[0]


res = []
for en, dev in todo:
    t0 = time.time()
    target = simp(phonemize(dev, language='hi', backend='espeak', strip=True))
    if en.endswith('a') and not target.endswith(('a', 'ə')): target += 'ə'   # Shiva, Nala, Vamana: say the final a
    rows = []
    for c in cands(en, dev):
        sc = {}
        for temp in (0.8, 0.6):
            sc[temp] = []
            for take in range(3):
                torch.manual_seed(take)
                a = tts.generate(f'And then {c} smiled.', temperature=temp).squeeze(0).numpy()
                h = simp(heard(a, tts.sr)); sc[temp].append((fuzz.partial_ratio(target, h), h))
        all_ = [s for t in sc.values() for s, _ in t]
        rows.append({'spell': c, 'mean': round(float(np.mean(all_)), 1), 'std': round(float(np.std(all_)), 1),
                     't08': round(float(np.mean([s for s, _ in sc[0.8]])), 1), 't06': round(float(np.mean([s for s, _ in sc[0.6]])), 1),
                     'std08': round(float(np.std([s for s, _ in sc[0.8]])), 1), 'std06': round(float(np.std([s for s, _ in sc[0.6]])), 1),
                     'heard': [h for t in sc.values() for _, h in t][:2]})
    rows.sort(key=lambda r: -(r['mean'] - 0.5 * r['std']))
    res.append({'name': en, 'dev': dev, 'target': target, 'today': SAY.get(en, ''), 'rows': rows})
    print(f"{en:16s} target {target:14s} best {rows[0]['spell']:14s} {rows[0]['mean']}±{rows[0]['std']}  | today {SAY.get(en, '-')}: " +
          next((f"{r['mean']}±{r['std']}" for r in rows if r['spell'] == (SAY.get(en, '') or '#').replace('-', '')[:1].upper() + (SAY.get(en, '') or '#').replace('-', '')[1:]), '-') + f"  ({time.time() - t0:.0f}s)", flush=True)
    json.dump(res, open(f'{out}/shard{shard}.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
