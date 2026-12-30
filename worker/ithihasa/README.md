# Ithihasa's film kit
Real 3D shapes in one depth map, coloured flat so they look drawn (`scene.py`, `solid.py`, `nature3.py`, `places3.py`, `beasts3.py`, `props3.py`); skia-python paints sky, light and words. The older painted twins stay behind the same function names (`SOLID=0` shows them). Every frame depends only on its time. `GUIDE.md` is the handbook for whoever stages a film (the director agent, scripts/ithihasa-film.ts). How the channel works: `vault/Channels/Ithihasa/How this channel works.md`.

- `studio.py` one import for a film, helpers, and the runner (contact sheets, stills, checks, frames, score)
- `cast.py` + `cast.json` everyone, built on `epic.py` (the approved look), `toon.py` (rig, hands, grips) and `figure.py` (skeleton, moods); `props.py` weapons, bows, fire, lightning
- `worlds.py`, `places.py` places; `beasts.py`, `creatures.py` animals, spirits, and `walk()`; `text.py` the Guru Tales captions, title and name cards
- `poses.py` everyone in eight hard poses: look at it after any change to the figures
- `music.py`, `sound.py` music by mood, instruments, noises, mix; `voice.ts` the narrator
- `films/cover_stay.py`, `films/cover_bhim.py`, `films/cover_verse.py` three sample thumbnails and `reference-cover.jpg` their pictures: the bar for every thumbnail (`cover(...)` in `text.py` writes the big words)
- `films/bhim.py` the film the owner approved (Dec 29 2026) and `reference.jpg` its pictures: the bar for every other film

      pip install skia-python numpy scipy soundfile pillow numba opencv-python-headless
      SAY=<voice dir> python3 studio.py film.py shots /tmp/look
