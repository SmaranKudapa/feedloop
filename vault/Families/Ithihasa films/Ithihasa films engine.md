---
type: "family-notes"
family: "ithihasa"
tags: ["engine"]
---
# Ithihasa films engine

2D figures on real 3D skeletons, a camera in space, drawn with skia in Python. The director's handbook is `worker/ithihasa/GUIDE.md`. Every film is its own piece of code, staged by an agent; nothing is assembled from fixed scenes.

- Kit: `cast.py` (about sixty people), `props.py`, `worlds.py`, `places.py`, `beasts.py`, `creatures.py`, `music.py`, `sound.py`, `text.py`, run by `studio.py`.
- `anatomy.py` is the body: it finds elbows, knees and shoulders for any pose within what real joints can do, keeps limbs out of the head and the trunk, and changes smoothly. It needs only numpy and knows nothing about looks, so another engine can copy the file. `moves.py` tests it on 24 actions and thousands of random poses.
- `solid.py` (SOLID=1) draws the same people as true 3D shapes painted flat, with the drawn face laid on the head: what is in front is decided point by point. The film code does not change. Not yet done for women, vanaras, nagas, children in short clothes, Ravan's ten heads and four-armed gods: those stay drawn.
- Measured in every film: limbs that go where a body cannot, feet and hooves that slide, hands that don't reach, covered faces, stiff figures, jumps between frames, black, flat or frozen pictures, captions over faces, lines that don't fit their shot.
- A film's code runs without network, keys or access to anything else.
- Weak spots: background crowds are simple; two bodies tangled together (wrestling, hugging) need a hand-made pose.
