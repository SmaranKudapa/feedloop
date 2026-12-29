# Ithihasa 2D films
Painted 2D characters on a real 3D skeleton and camera, drawn with skia-python. Every frame depends only on its time.
- `core.py` camera, colour, paint. `figure.py` any person in any pose, mood and angle. `cast.py` who they are. `places.py` riverbank, open water, Nagaloka.
- `films/<name>.py` shots and running order; `films/<name>_score.py` music and noises on the same clock; `films/<name>_say.json` narration.
- `sound.py` instruments and mix. `voice.ts` speaks the lines (push a branch `ithihasa-voice`; the result lands on `ithihasa-out`).

    pip install skia-python numpy scipy soundfile
    python3 films/bhim.py sheet /tmp/look.jpg 0 53 30        # contact sheet
    python3 films/bhim.py frames /tmp/fr 0 2 & python3 films/bhim.py frames /tmp/fr 1 2 & wait
    python3 films/bhim_score.py <voice dir> /tmp/score.wav && ./finish.sh /tmp/fr /tmp/score.wav out.mp4

Not wired into Feedloop's agents yet. House look: no black outlines, no sound lettering, no impact frames, no shadow puppets (that is Guru Tales).
