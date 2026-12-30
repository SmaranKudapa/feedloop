---
type: "family-notes"
family: "ithihasa"
tags: ["engine"]
---
# Ithihasa films engine

Real 3D shapes coloured flat so they look drawn, in one shared depth map, with a camera in space, all in Python (our own renderer, no Blender). The director's handbook is `worker/ithihasa/GUIDE.md`. Every film is its own piece of code, staged by an agent; nothing is assembled from fixed scenes.

- Kit: `cast.py` (about sixty people), `props.py`, `worlds.py`, `places.py`, `beasts.py`, `creatures.py`, `music.py`, `sound.py`, `text.py`, run by `studio.py`.
- `anatomy.py` is the body: it finds elbows, knees and shoulders for any pose within what real joints can do, keeps limbs out of the head and the trunk, and changes smoothly. It needs only numpy and knows nothing about looks, so another engine can copy the file. `moves.py` tests it on 24 actions and thousands of random poses.
- Everything is solid since Dec 29 2026 (Smaran: "make everything 3d, not just the characters"): `scene.py` (shapes, depth map, flat shading, shadows), `solid.py` (all people), `nature3.py`, `places3.py`, `beasts3.py`, `props3.py`. Each has the same function names as its painted twin (`worlds.py`, `places.py`, `beasts.py`, `props.py`), so film code does not change; `SOLID=0` brings the painted look back. Things of a place are built once per film; the film is surveyed first, and nothing tall is ever put where one of its cameras would look through it, so nothing appears or vanishes between shots. Still painted: sky, light, fire sparks, drops, bubbles, elephants of light and water, words.
- Measured in every film: limbs that go where a body cannot, feet and hooves that slide, hands that don't reach, covered faces, stiff figures, jumps between frames, black, flat or frozen pictures, captions over faces, lines that don't fit their shot.
- A film's code runs without network, keys or access to anything else.
- Weak spots: background crowds are simple; two bodies tangled together (wrestling, hugging) need a hand-made pose.
