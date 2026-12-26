import sys, time, json, re, subprocess, os
want = sys.argv[1]
cpu = open('/proc/cpuinfo').read(); name = re.search(r'model name\s*: (.*)', cpu).group(1); flags = set(re.search(r'flags\s*: (.*)', cpu).group(1).split())
import voxcpm.model.voxcpm2 as v2
if 'float32' in want: v2.pick_runtime_dtype = lambda device, dtype: 'float32'
from voxcpm import VoxCPM
import torch, numpy as np, resource
if '4' in want: torch.set_num_threads(4)
t = time.time(); m = VoxCPM.from_pretrained('openbmb/VoxCPM2', load_denoiser=False, optimize=False, device='cpu'); load = time.time() - t
ref = 'worker/assets/voices/gentle.wav'; out = []
for s in ['This king, राम, ruled the city.', "By the river, the king's fire roared."]:
    t = time.time(); a = np.asarray(m.generate(text=s, reference_wav_path=ref, cfg_value=2.0, inference_timesteps=10)); out.append([round(len(a) / m.tts_model.sample_rate, 2), round(time.time() - t, 1), float(np.abs(a).max())])
r = dict(want=want, dtype=str(next(m.tts_model.parameters()).dtype), cpu=name, bf16='avx512_bf16' in flags or 'amx_bf16' in flags, threads=torch.get_num_threads(), load=round(load), clips=out, gb=round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1e6, 1))
print(json.dumps(r)); json.dump(r, open(f'speed/{want}-{os.environ["N"]}.json', 'w'))
