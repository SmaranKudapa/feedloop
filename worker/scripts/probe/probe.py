#!/usr/bin/env python3
"""TEMPORARY pronunciation probe (branch voice-pronounce only, never merged).
Says every name in the cloned Storyteller voice three ways (as now / respelled with hyphens / respelled joined) and
in Kokoro with Hindi phonemes (a known-good baseline), then scores each clip with Whisper:
  hi = how close a Hindi transcription comes to the name's Devanagari (100 = exact)
  en = whether an English transcription still finds the usual English spelling
Also: the Chalisa verse in Kokoro vs the cloned voice (Chatterbox Multilingual, Hindi), and the reference video.
"""
import json, os, sys, time, unicodedata
import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from respell import speakable  # noqa: E402

OUT = sys.argv[1]
os.makedirs(f'{OUT}/clips', exist_ok=True)
items = json.load(open(f'{HERE}/items.json', encoding='utf-8'))
nm = json.load(open(f'{HERE}/names.json', encoding='utf-8'))
NAMES, SAY = nm['names'], nm['say']
REF = os.path.join(os.path.dirname(os.path.dirname(HERE)), 'assets/voices/storyteller.wav')
VERSE = 'महाबीर बिक्रम बजरंगी। कुमति निवार सुमति के संगी॥'
CARRIER = 'This is the story of {}.'

from rapidfuzz import fuzz  # noqa: E402
from faster_whisper import WhisperModel  # noqa: E402

t0 = time.time()
from chatterbox.tts_turbo import ChatterboxTurboTTS  # noqa: E402
turbo = ChatterboxTurboTTS.from_pretrained(device='cpu')
turbo.prepare_conditionals(REF)
from kokoro_onnx import Kokoro  # noqa: E402
KDIR = os.path.expanduser('~/.cache/feedloop/kokoro')
kok = Kokoro(f'{KDIR}/kokoro-v1.0.fp16.onnx', f'{KDIR}/voices-v1.0.bin')
print(f'tts loaded {time.time() - t0:.0f}s', flush=True)


def save(name, audio, sr):
    p = f'{OUT}/clips/{name}.wav'
    sf.write(p, np.asarray(audio, dtype=np.float32), sr)
    return p


clips = []  # (item index, variant, text said, path)
for i, it in enumerate(items):
    for var in ('raw', 'hyphen', 'joined'):
        said = it['en'] if var == 'raw' else speakable(it['en'], NAMES, SAY, joined=(var == 'joined'))
        wav = turbo.generate(CARRIER.format(said))
        clips.append((i, var, said, save(f'{i:02d}_{var}', wav.squeeze(0).cpu().numpy(), turbo.sr)))
    # Kokoro hm_omega with the names in Hindi phonemes (what the built-in voice does): known-good pronunciation
    ph = kok.tokenizer.phonemize('This is the story of', 'en-us') + ' ' + kok.tokenizer.phonemize(it['hi'], 'hi') + '.'
    a, sr = kok.create(ph, voice='hm_omega', speed=0.95, lang='en-us', is_phonemes=True)
    clips.append((i, 'kokoro_hi', it['hi'], save(f'{i:02d}_kokoro', a, sr)))
    print(f'{i + 1}/{len(items)} {it["en"]}: {speakable(it["en"], NAMES, SAY)}', flush=True)
print(f'clips done {time.time() - t0:.0f}s', flush=True)

# verse: Kokoro (now) vs the cloned voice in Hindi
verse = {}
a, sr = kok.create(VERSE, voice='hm_omega', speed=0.85, lang='hi')
verse['kokoro'] = save('verse_kokoro', a, sr)
try:
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS
    mtl = ChatterboxMultilingualTTS.from_pretrained(device='cpu')
    mtl.prepare_conditionals(REF, exaggeration=0.55)
    for cfg in (0.3, 0.5):
        t1 = time.time()
        w = mtl.generate(VERSE, language_id='hi', exaggeration=0.55, cfg_weight=cfg)
        verse[f'clone_cfg{cfg}'] = save(f'verse_clone_cfg{cfg}', w.squeeze(0).cpu().numpy(), mtl.sr)
        print(f'verse clone cfg {cfg}: {time.time() - t1:.0f}s', flush=True)
    # the respelled names, but read by the multilingual model in Hindi (a possible future path)
except Exception as e:  # noqa: BLE001
    print('multilingual failed:', repr(e)[:400], flush=True)

wm = WhisperModel('medium', device='cpu', compute_type='int8', cpu_threads=4)
print(f'whisper loaded {time.time() - t0:.0f}s', flush=True)


def tr(path, lang):
    segs, _ = wm.transcribe(path, language=lang, beam_size=5, vad_filter=False, condition_on_previous_text=False)
    return ' '.join(s.text.strip() for s in segs)


def norm(s):
    return unicodedata.normalize('NFC', s).replace('।', ' ').replace('॥', ' ').strip()


rows = []
for i, var, said, path in clips:
    it = items[i]
    h, e = tr(path, 'hi'), tr(path, 'en')
    rows.append({'item': it['en'], 'target': it['hi'], 'variant': var, 'said': said, 'hi_text': h, 'en_text': e,
                 'hi': round(fuzz.partial_ratio(norm(it['hi']), norm(h))), 'en': round(fuzz.partial_ratio(it['en'].lower(), e.lower()))})
    print(json.dumps(rows[-1], ensure_ascii=False), flush=True)
vres = {}
for k, p in verse.items():
    h = tr(p, 'hi')
    vres[k] = {'text': h, 'score': round(fuzz.ratio(norm(VERSE).replace(' ', ''), norm(h).replace(' ', '')))}
    print('verse', k, vres[k], flush=True)

ref = {}
if os.path.exists(f'{OUT}/reference.m4a') or os.path.exists(f'{OUT}/reference.wav'):
    rp = f'{OUT}/reference.wav'
    os.system(f'ffmpeg -loglevel error -y -i {OUT}/reference.m4a -ac 1 -ar 16000 {rp}')
    for lang in ('en', 'hi'):
        segs, _ = wm.transcribe(rp, language=lang, beam_size=5, word_timestamps=False)
        ref[lang] = [[round(s.start, 1), s.text.strip()] for s in segs]
    print('reference', json.dumps(ref, ensure_ascii=False)[:3000], flush=True)

summary = {}
for var in ('raw', 'hyphen', 'joined', 'kokoro_hi'):
    r = [x for x in rows if x['variant'] == var]
    summary[var] = {'hi': round(sum(x['hi'] for x in r) / len(r), 1), 'en': round(sum(x['en'] for x in r) / len(r), 1)}
print('SUMMARY', json.dumps(summary), flush=True)
json.dump({'summary': summary, 'rows': rows, 'verse': vres, 'reference': ref}, open(f'{OUT}/results.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(f'done {time.time() - t0:.0f}s')
