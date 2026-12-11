#!/usr/bin/env python3
"""TEMPORARY probe 7: the Storyteller voice saying Sanskrit names with their own sounds while English stays English.
Steps (each run as its own command; IndicF5 runs from its own venv):
  prep  - cut storyteller.wav to <= 12 s at a sentence end and transcribe it (IndicF5 needs a short ref + transcript)
  turbo - today's voice: Chatterbox Turbo, names respelled in English letters (PR #58/#61)
  mtl   - Chatterbox Multilingual cloned from Storyteller, Hindi mode, the whole line in Devanagari
  f5    - IndicF5 cloned from Storyteller, the whole line in Devanagari            (run with the IndicF5 python)
  vc    - the f5 lines passed through Chatterbox voice conversion into storyteller.wav
  eval  - Whisper (are the English words clear) + speaker similarity to storyteller.wav for every mode"""
import glob, json, os, subprocess, sys, time
import numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE))
step, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
ITEMS = json.load(open(f'{HERE}/items.json'))
REF = os.path.join(HERE, '../../assets/voices/storyteller.wav')
NS = json.load(open(f'{out}/names.json', encoding='utf-8')) if os.path.exists(f'{out}/names.json') else {'names': {}, 'say': {}}
def save(mode, i, a, sr):
    os.makedirs(f'{out}/{mode}', exist_ok=True); sf.write(f'{out}/{mode}/{i}.wav', np.asarray(a, dtype=np.float32), sr)
def deva(t):
    from indic_english import to_devanagari
    return to_devanagari(t, NS['names'])

if step == 'prep':
    from faster_whisper import WhisperModel
    import librosa
    y, sr = librosa.load(REF, sr=24000)
    segs = list(WhisperModel('small', device='cpu', compute_type='int8').transcribe(librosa.load(REF, sr=16000)[0], language='en', word_timestamps=True)[0])
    print([(round(s.start, 1), round(s.end, 1), s.text) for s in segs])
    words = [w for s in segs for w in s.words]
    end, text = 0, []
    for w in words:   # longest run of whole words ending on a sentence mark, at most 12 s
        if w.end > 12: break
        text.append(w.word.strip())
        if w.word.strip()[-1:] in '.!?,' and w.end > 6: end = w.end; cut = list(text)
    if not end: end, cut = min(12, words[-1].end), text
    sf.write(f'{out}/ref_st.wav', y[:int((end + 0.15) * 24000)], 24000)
    en = ' '.join(cut); json.dump({'en': en, 'deva': deva(en)}, open(f'{out}/ref_st.json', 'w', encoding='utf-8'), ensure_ascii=False)
    print('REF', round(end, 1), 's:', en, '|', deva(en))
elif step == 'turbo':
    from respell import speakable
    from chatterbox.tts_turbo import ChatterboxTurboTTS
    m = ChatterboxTurboTTS.from_pretrained(device='cpu'); m.prepare_conditionals(REF)
    for i, t in enumerate(ITEMS):
        s = speakable(t, NS['names'], NS['say'], True); print('turbo:', s)
        save('turbo', i, m.generate(s).squeeze(0).numpy(), m.sr)
elif step == 'mtl':
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS
    m = ChatterboxMultilingualTTS.from_pretrained(device='cpu'); m.prepare_conditionals(REF, exaggeration=0.55)
    for i, t in enumerate(ITEMS):
        t0 = time.time(); d = deva(t); print('mtl:', d)
        save('mtl', i, m.generate(d, language_id='hi', exaggeration=0.55, cfg_weight=0.5).squeeze(0).numpy(), m.sr)
        print(f'  {time.time() - t0:.0f}s')
elif step == 'f5':
    from tts_clone import IndicF5
    r = json.load(open(f'{out}/ref_st.json', encoding='utf-8'))
    f5 = IndicF5(f'{out}/ref_st.wav', r['deva'])
    for i, t in enumerate(ITEMS):
        t0 = time.time(); d = deva(t); a = f5.say(d, float(os.environ.get('F5_SPEED', '0.9')))
        save('f5', i, a, 24000); print(f'f5: {d}  {len(a) / 24000:.1f}s in {time.time() - t0:.0f}s')
elif step == 'vc':
    from chatterbox.vc import ChatterboxVC
    m = ChatterboxVC.from_pretrained('cpu'); m.set_target_voice(REF)
    for f in sorted(glob.glob(f'{out}/f5/*.wav')):
        i = os.path.basename(f)[:-4]; save('vc', i, m.generate(f).squeeze(0).numpy(), m.sr)
elif step == 'eval':
    from faster_whisper import WhisperModel
    from rapidfuzz import fuzz
    from resemblyzer import VoiceEncoder, preprocess_wav
    enc = VoiceEncoder('cpu'); target = enc.embed_utterance(preprocess_wav(REF))
    wm = WhisperModel('small', device='cpu', compute_type='int8')
    for mode in ['turbo', 'mtl', 'f5', 'vc']:
        fs = sorted(glob.glob(f'{out}/{mode}/*.wav'))
        if not fs: continue
        sc, sim, parts = [], [], []
        for f in fs:
            i = int(os.path.basename(f)[:-4]); import librosa; heard = ' '.join(s.text.strip() for s in wm.transcribe(librosa.load(f, sr=16000)[0], language='en', beam_size=5)[0])
            sc.append(fuzz.ratio(ITEMS[i].lower(), heard.lower())); sim.append(float(enc.embed_utterance(preprocess_wav(f)) @ target))
            print(f'[{mode}] {sc[-1]:3.0f} sim {sim[-1]:.2f} HEARD: {heard}')
            a, sr = sf.read(f, dtype='float32'); parts += [a if sr == 24000 else np.interp(np.linspace(0, len(a) - 1, int(len(a) * 24000 / sr)), np.arange(len(a)), a), np.zeros(int(0.5 * 24000), np.float32)]
        sf.write(f'{out}/{mode}.wav', np.concatenate(parts).astype(np.float32), 24000)
        print(f'MODE {mode}: whisper {np.mean(sc):.1f}  same-voice {np.mean(sim):.3f}')
