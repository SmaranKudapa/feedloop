"""How human does a voice sound, 1 to 5 (UTMOS, trained on what people answered; the balacoon/utmos build). Real speech and our good recordings get 4 and
more; a pitched-down or computer-whispered voice gets 1.3, although every word in it is right. The listening check (Ear) can't tell that."""
import os, zipfile
import numpy as np


class Human:
    def __init__(self):
        self.m = None
        try:
            import torch
            from huggingface_hub import hf_hub_download
            p, q = hf_hub_download('balacoon/utmos', 'utmos.jit'), '/tmp/utmos_cpu.jit'
            if not os.path.exists(q):  # it was saved on a graphics card: the same file for a normal machine
                with zipfile.ZipFile(p) as i, zipfile.ZipFile(q + '.part', 'w', zipfile.ZIP_STORED) as o:
                    for f in i.infolist():
                        b = i.read(f); o.writestr(f.filename, b.replace(b'cuda:0', b'cpu') if f.filename.endswith('.py') else b)
                os.replace(q + '.part', q)
            self.torch, self.m = torch, torch.jit.load(q, map_location='cpu')
        except Exception as e:  # without it the line is still spoken
            print('cannot tell how human it sounds:', e, flush=True, file=__import__('sys').stderr)

    def __call__(self, a, sr):
        if self.m is None:
            return None
        y = np.interp(np.arange(0, len(a) / sr, 1 / 16000), np.arange(len(a)) / sr, a); y = np.pad(y / (np.abs(y).max() + 1e-9) * .8, 1600)
        with self.torch.no_grad():
            return float(self.m(self.torch.from_numpy((y * 32767).astype(np.int16)).unsqueeze(0)).squeeze().mean())
