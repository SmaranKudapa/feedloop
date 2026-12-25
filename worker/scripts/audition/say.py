"""Voice audition (temporary branch): the same lines in several free voices. usage: say.py <candidate> <outdir>"""
import json, os, re, subprocess, sys, time
import numpy as np, soundfile as sf
cand, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
REF = f'{ROOT}/assets/voices/storyteller.wav'
LINES = ["This is the tale of a boy who danced on a serpent.", "Krishna was God, born as a cowherd boy in a river village.",
 "The village drank from that river. But a giant serpent, Kaliya, had poisoned it.", "One day, his friends drank the water, and fell lifeless.",
 "One look from Krishna, and they woke. But the river was still poison.", "So, to face Kaliya himself, he jumped in.",
 "In Hinduism, even the one who did wrong is given a way back."]
DESIGN = {
 'deep': "A deep, warm, resonant Indian male storyteller in his fifties with a clear Indian English accent. Slow, intimate, cinematic narration, with gravity, wonder and natural pauses, like the narrator of an epic film.",
 'young': "An Indian man in his thirties with a clear Indian English accent, telling a gripping story to one listener. Warm, vivid and full of suspense, expressive, with natural pauses and emphasis, never like an announcer.",
}
t0 = time.time()
def pcm(f): return np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-']), np.float32)
def ref_text():
    from faster_whisper import WhisperModel
    segs, _ = WhisperModel('small.en', device='cpu', compute_type='int8').transcribe(pcm(REF))
    s = ' '.join(x.text.strip() for x in segs); print('ref says:', s, flush=True); return s
def join(parts, sr, gap=0.42):
    o = []
    for p in parts:
        p = np.asarray(p, dtype=np.float32).squeeze(); i = np.where(np.abs(p) > 0.01 * np.abs(p).max())[0]
        p = p[max(0, i[0] - int(.03 * sr)):i[-1] + int(.08 * sr)]; o += [p, np.zeros(int(gap * sr), np.float32)]
    x = np.concatenate(o); return x / np.abs(x).max() * .89
if cand in ('turbo', 'full'):
    names = json.loads(subprocess.check_output(['npx', 'tsx', '-e', "import {SAY} from './src/story/names.ts'; console.log(JSON.stringify(SAY))"], cwd=ROOT))
    def sp(s): return re.sub(r"[A-Za-z]+", lambda w: names.get(w.group().lower(), w.group()), s)
    if cand == 'turbo':
        from chatterbox.tts_turbo import ChatterboxTurboTTS as M; m = M.from_pretrained(device='cpu'); m.prepare_conditionals(REF); g = lambda s: m.generate(sp(s), temperature=0.8)
    else:
        from chatterbox.tts import ChatterboxTTS as M; m = M.from_pretrained(device='cpu'); m.prepare_conditionals(REF, exaggeration=0.6); g = lambda s: m.generate(sp(s), exaggeration=0.6, cfg_weight=0.35)
    x, sr = join([g(s).squeeze(0).cpu().numpy() for s in LINES], m.sr), m.sr
elif cand.startswith('qwen'):
    import torch
    from qwen_tts import Qwen3TTSModel
    if cand == 'qwen_clone':
        m = Qwen3TTSModel.from_pretrained('Qwen/Qwen3-TTS-12Hz-1.7B-Base', device_map='cpu', dtype=torch.float32)
        p = m.create_voice_clone_prompt(ref_audio=REF, ref_text=ref_text())
        w = []
        for s in LINES: a, sr = m.generate_voice_clone(text=s, language='English', voice_clone_prompt=p); w.append(a[0]); print(f'{time.time()-t0:.0f}s', s, flush=True)
        x = join(w, sr)
    else:
        m = Qwen3TTSModel.from_pretrained('Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign', device_map='cpu', dtype=torch.float32)
        a, sr = m.generate_voice_design(text=' '.join(LINES), language='English', instruct=DESIGN[cand.split('_')[1]]); x = a[0]
else:
    from voxcpm import VoxCPM
    m = VoxCPM.from_pretrained('openbmb/VoxCPM2', load_denoiser=False, optimize=False, device='cpu'); sr = m.tts_model.sample_rate
    if cand == 'vox_clone':
        w = [m.generate(text=s, reference_wav_path=REF, cfg_value=2.0, inference_timesteps=10) for s in LINES]; x = join(w, sr)
    else: x = m.generate(text=f"({DESIGN[cand.split('_')[1]]}){' '.join(LINES)}", cfg_value=2.0, inference_timesteps=10)
x = np.asarray(x, dtype=np.float32).squeeze()
sf.write(f'{out}/{cand}.wav', x, sr)
from faster_whisper import WhisperModel
segs, _ = WhisperModel('small.en', device='cpu', compute_type='int8').transcribe(pcm(f'{out}/{cand}.wav'))
heard = ' '.join(s.text.strip() for s in segs)
json.dump({'cand': cand, 'sr': sr, 'sec': len(x) / sr, 'made_in': time.time() - t0, 'heard': heard}, open(f'{out}/{cand}.json', 'w'))
print(cand, sr, len(x) / sr, f'{time.time()-t0:.0f}s', heard)
