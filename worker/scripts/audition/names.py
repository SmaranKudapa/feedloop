"""Names test for narrator 7 (temporary). usage: names.py <mode> <outdir>. modes: lat | dev | say | devref"""
import json, os, re, subprocess, sys, time, unicodedata
import numpy as np, soundfile as sf
mode, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, ROOT + '/scripts')
from respell import speakable
src = open(ROOT + '/src/story/names.ts', encoding='utf-8').read()
def table(n):
    b = src[src.index(f'export const {n}:'):]; b = b[b.index('{') + 1:b.index('\n};')]
    return dict(re.findall(r"(\w+): '([^']*)'", re.sub(r'//.*', '', b)))
NAMES, SAY = table('NAMES'), table('SAY')
NAMES.update(kaliya='कालिया', yashoda='यशोदा', sanjaya='संजय', vyasa='व्यास', himalayas=None); NAMES.pop('himalayas')
CONS = re.compile('[\u0915-\u0939\u093c]$')
def dev(k):
    d = NAMES.get(k)
    return d + 'ा' if d and k.endswith('a') and CONS.search(d) else d
def write(s):
    if mode in ('dev', 'devref'): return re.sub(r'[A-Za-z]+', lambda m: dev(m.group().lower()) or m.group(), s)
    return speakable(s, NAMES, SAY, True) if mode == 'say' else s
S = ["Hanuman flew over the ocean to Lanka to find Sita.", "Ravan had ten heads, and Ram had only one arrow left.", "Lakshman fell, and Vibhishan knew the cure.",
 "Shiva held Ganga in his hair, because Bhagirath had asked him to.", "Krishna told Arjun the Gita on the field of Kurukshetra.", "Dhritarashtra was blind, so Sanjaya told him everything.",
 "Mahadev smiled at Parvati and little Ganesh.", "Yudhishthir, Bhim and Draupadi walked toward the mountains.", "Shabari waited her whole life for Shri Ram.",
 "Dharma is what Karna gave up for his friend Duryodhan.", "Kaliya had poisoned the Yamuna, so Krishna jumped in.", "The king was Hiranyakashipu, and Prahlad was his son."]
LINES = "This is the tale of a boy who danced on a serpent. Krishna was God, born as a cowherd boy in a river village. The village drank from that river. But a giant serpent, Kaliya, had poisoned it. One day, his friends drank the water, and fell lifeless. One look from Krishna, and they woke. But the river was still poison. So, to face Kaliya himself, he jumped in. In Hinduism, even the one who did wrong is given a way back."
REF = '/tmp/ref.wav'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', ROOT + '/../clips/vox_deep.flac', REF], check=True)
from voxcpm import VoxCPM
m = VoxCPM.from_pretrained('openbmb/VoxCPM2', load_denoiser=False, optimize=False, device='cpu'); sr = m.tts_model.sample_rate
kw = dict(reference_wav_path=REF, cfg_value=2.0, inference_timesteps=10)
if mode != 'devref': kw.update(prompt_wav_path=REF, prompt_text=LINES)
clips = []; t0 = time.time()
for i, s in enumerate(S):
    for t in range(2):
        a = np.asarray(m.generate(text=write(s), **kw), np.float32).squeeze(); f = f'{out}/{mode}-{i:02d}-{t}.wav'; sf.write(f, a, sr); clips.append((i, t, f))
        print(f'{time.time()-t0:.0f}s', len(a) / sr, write(s), flush=True)
del m
import torch
from transformers import AutoProcessor, AutoModelForCTC
from rapidfuzz import fuzz
from phonemizer import phonemize
PM = 'facebook/wav2vec2-lv-60-espeak-cv-ft'; proc = AutoProcessor.from_pretrained(PM); pm = AutoModelForCTC.from_pretrained(PM).eval()
def pcm(f): return np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-']), np.float32).copy()
BASIC = [('ʰ','h'),('ɦ','h'),('ɐ','ə'),('ʌ','ə'),('ɑ','a'),('ɪ','i'),('ʊ','u'),('ʋ','v'),('w','v'),('ɾ','r'),('ɹ','r'),('ʈ','t'),('ɖ','d'),('ɳ','n'),('ʂ','ʃ'),('tʃ','c'),('dʒ','j'),('ɛ','e'),('ɔ','o'),('ɡ','g'),('ŋ','n'),('θ','t'),('ð','d')]
def simp(s):
    s = re.sub(r'[ˈˌˑ‿̪̃͡\s.,ː]', '', unicodedata.normalize('NFD', s))
    for a, b in BASIC: s = s.replace(a, b)
    return s
from faster_whisper import WhisperModel
wm = WhisperModel('small.en', device='cpu', compute_type='int8')
try:
    from speechbrain.inference.classifiers import EncoderClassifier
    acc = EncoderClassifier.from_hparams(source='Jzuluaga/accent-id-commonaccent_ecapa', savedir='/tmp/acc')
except Exception as e: print('no accent model', e); acc = None
res = []
for i, t, f in clips:
    a = pcm(f)
    with torch.no_grad(): h = simp(proc.batch_decode(pm(proc(a, sampling_rate=16000, return_tensors='pt').input_values).logits.argmax(-1))[0])
    ks = [w.lower() for w in re.findall(r'[A-Za-z]+', S[i]) if w.lower() in NAMES]
    r = {'i': i, 't': t, 'heard': h, 'names': {k: round(fuzz.partial_ratio(simp(phonemize(dev(k), language='hi', backend='espeak', strip=True)), h)) for k in ks}}
    txt = ' '.join(x.text for x in wm.transcribe(a)[0]).lower(); eng = [w for w in re.findall(r'[a-z]+', S[i].lower()) if w not in NAMES]
    got = re.findall(r'[a-z]+', txt); r['whisper'] = txt; r['english'] = round(100 * sum(w in got for w in eng) / len(eng))
    if acc is not None:
        try: p, s, _, lab = acc.classify_batch(torch.from_numpy(a)[None]); r['accent'] = lab[0]; r['p'] = round(float(s), 2)
        except Exception as e: r['accent'] = str(e)[:40]
    res.append(r); print(json.dumps(r, ensure_ascii=False), flush=True)
allk = [v for r in res for v in r['names'].values()]
json.dump({'mode': mode, 'names': sum(allk) / len(allk), 'english': sum(r['english'] for r in res) / len(res), 'indian': sum(str(r.get('accent')).lower().startswith('ind') for r in res), 'n': len(res), 'res': res}, open(f'{out}/{mode}.json', 'w'), ensure_ascii=False, indent=1)
subprocess.run(f"cd {out} && ls {mode}-*-0.wav | sed 's/^/file /' > l.txt && ffmpeg -v error -y -f concat -i l.txt -c:a libmp3lame -b:a 160k {mode}.mp3 && rm l.txt *.wav", shell=True, check=True)
