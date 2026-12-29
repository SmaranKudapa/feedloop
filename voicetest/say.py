"""The raccoon script in several free voices, every line with its own direction. TEMPORARY (branch moo-voice, never merged)."""
import json, os, sys, time
import numpy as np, soundfile as sf
who, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
L = [
 ("This raccoon broke into a liquor store.", "telling a friend something unbelievable, deadpan, amused"),
 ("He only drank from the bottom shelf, because he couldn't reach the others.", "matter-of-fact, a little sorry for him"),
 ("At one o'clock, he was happy.", "warm and cheerful"),
 ("At two, he told a mop he loved it.", "tender and sincere, almost touched"),
 ("At three, he called his ex.", "quiet, slow, heavy with disappointment"),
 ("In the morning, a worker found bottles all over the floor.", "brisk, back to normal, matter-of-fact"),
 ("She found him on the bathroom floor, right next to the toilet.", "serious, like a crime report"),
 ("He almost made it.", "soft, respectful, dead serious"),
 ("This is a true story. A raccoon really did this in Virginia in 2025.", "firm and clear, like a news anchor who still can't believe it"),
 ("A shelter let him sleep it off, then set him free.", "warm, relieved"),
 ("That night, he called his ex again.", "tired, disappointed, as if we all knew it"),
 ("She let it ring.", "dry, flat, final"),
]
VOX = {'vox_dry': 'An American man in his thirties, natural dry conversational voice, deadpan storyteller',
       'vox_buddy': 'A young American man in his twenties, natural casual expressive voice, telling a friend a funny story',
       'vox_doc': 'A middle-aged American man, warm rich documentary narrator with subtle humor, natural and lively'}
t0 = time.time(); w = []
if who.startswith('qwen'):
    import torch
    from qwen_tts import Qwen3TTSModel
    m = Qwen3TTSModel.from_pretrained('Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice', device_map='cpu', dtype=torch.float32)
    for s, tone in L:
        a, sr = m.generate_custom_voice(text=s, language='English', speaker=who.split('_')[1].capitalize(), instruct=f'Natural, realistic storyteller, quick pace. Say it {tone}.'); w.append(np.asarray(a[0], np.float32).squeeze()); print(f'{time.time()-t0:.0f}s', s, flush=True)
else:
    from voxcpm import VoxCPM
    m = VoxCPM.from_pretrained('openbmb/VoxCPM2', load_denoiser=False, optimize=False, device='cpu'); sr = m.tts_model.sample_rate
    ref = f'{out}/{who}-ref.wav'
    a = np.asarray(m.generate(text=f'({VOX[who]})So this is a story about a very bad night. Nobody got hurt, but somebody definitely has to apologize to the people who work there.', cfg_value=2.0, inference_timesteps=10), np.float32).squeeze(); sf.write(ref, a, sr)
    for s, tone in L:
        w.append(np.asarray(m.generate(text=f'({tone})' + s, reference_wav_path=ref, cfg_value=2.0, inference_timesteps=10), np.float32).squeeze()); print(f'{time.time()-t0:.0f}s', s, flush=True)
made = time.time() - t0
def trim(a):
    q = np.where(np.abs(a) > 0.012 * np.abs(a).max())[0]; return a[max(0, q[0] - int(.03 * sr)):q[-1] + int(.08 * sr)]
gap = lambda s: np.zeros(int(s * sr), np.float32); x = []
for i, a in enumerate(w):
    a = trim(a); a = a / max(1e-6, np.sqrt((a ** 2).mean())) * 0.09; sf.write(f'{out}/{who}-{i:02d}.wav', a, sr); x += [a, gap(.75 if i in (4, 7) else .3)]
x = np.clip(np.concatenate(x), -.98, .98); sf.write(f'{out}/{who}.wav', x, sr)
r = dict(who=who, sec=round(len(x) / sr, 1), made=round(made), lines=[])
try:
    from faster_whisper import WhisperModel
    wm = WhisperModel('small.en', device='cpu', compute_type='int8')
    for i, (text, _) in enumerate(L):
        a, r0 = sf.read(f'{out}/{who}-{i:02d}.wav'); seg = list(wm.transcribe(np.interp(np.arange(0, len(a) / r0, 1 / 16000), np.arange(len(a)) / r0, a).astype(np.float32), word_timestamps=True, initial_prompt=text)[0])
        r['lines'].append(dict(text=text, dur=round(len(a) / r0, 3), heard=' '.join(q.text.strip() for q in seg), words=[[w.word.strip(), round(float(w.start), 3), round(float(w.end), 3)] for q in seg for w in q.words]))
except Exception as e: r['error'] = str(e)
json.dump(r, open(f'{out}/{who}.json', 'w')); print(r)
