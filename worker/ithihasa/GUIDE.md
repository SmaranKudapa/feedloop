# How to direct an Ithihasa film

You write one Python file, `film.py`. It stages every shot, from the first frame to the last, with the kit in this folder. You then see what you made (contact sheets, stills, measurements) and fix it until it is at least as good as the film the owner loved: `films/bhim.py` (code) and `reference.jpg` (its pictures). Read `films/bhim.py` once for how rich a shot is. Write yours more readably, with normal line breaks.

## The file
```python
from studio import *          # everything: camera, cast, places, props, animals, text, helpers

def meet(c, t, d):            # c: canvas, t: seconds into this shot, d: its length
    k = ease(t, 0, d)
    cam = Cam((.6 - .5 * k, 1.35, 3.4 - .5 * k), (0, 1.15, 0), 1.15)      # where we stand, what we look at, lens
    forest(c, cam, t, 'gold')
    pen = Soft(c, (.6, -.8))                                               # light direction
    W = walk(-1.2, 0, 1.2, .9 * t)                                         # .9 metres per second; feet lock to the ground
    shadow(c, cam, W['hip'][0], 0)
    WHO['rama'].draw(pen, cam, {**W, 'face': blend('calm', 'awe', ease(t, 1, 1.4)), 'held': held(lambda J: bow(pen, J, 'L'), L=GRIP('bow'))}, t)
    name(c, 'Shri Ram', ease(t, .3, .6) * (1 - ease(t, d - .5, d - .2)))

SHOTS = [(3.2, meet, [(0, .2)]), ...]     # (seconds, function, [(spoken line number, seconds into the shot), ...])

def score(m, S, L):           # m: mixer, S['meet']: when that shot starts, L[i]: (start, end) of spoken line i
    from music import *
    bed(m, S['meet'], S['fight'], 'wonder')
    sting(m, S['fight'] + .8, 'big'); m.fx(twang(), S['fight'] + .8, .6)
```
`FIX = {'Ram': 'Shri Ram'}` (optional) changes how a word is written in the captions.

## Space
Metres. x right, y up, z towards us; ground is y=0. People stand at z about 0, the camera at z 2 to 5, backgrounds are far behind. A standing adult's head centre is at y 1.36 (radius .13, top of the crown 1.6), mouth 1.28, shoulders 1.11, hips .75; a child's head centre is at 1.05, shoulders .82, hips .56. Feet are at y .05. The frame is 1080x1920: `Cam(pos, at, lens, roll)`, lens 1 = natural, 1.4 = longer, .8 = wide and dramatic. `cam(p)` gives (x, y, pixels per metre, distance) on screen.
Captions sit at y 1600. Keep faces and hands above y 1480. Fill the frame: a figure's head-to-knee usually takes half the height. Titles go at y 270-330.
Yaw: 0 faces us, + turns to screen right, 1.57 = side view, 3.14 = back.

## People
`WHO['hanuman'].draw(pen, cam, pose, t)`; list them with `cast.json`. `person({...})` makes someone new (same fields as cast.json). `soldier(i, 'good'|'evil')`, `vanara_soldier(i)` for crowds (make them once, outside the shot function). `young_bhim`, `young_duryodhana`, `bal_hanuman`: children. Nagas: `naga0..5`, `aryaka`, `vasuki` (they need `tail=slither(x, z)`).
Pose = a dict:
- `hip` place, `yaw`, `lean=(side, forward)`, `twist`, `tilt=rotZ(a)` (whole body), `squash`
- `head=(yaw, pitch, roll)` in world terms (match `yaw` to look ahead), `look=(x, y)` eyes only, `face`: calm happy laugh sly angry roar shock awe asleep sick worry kind smug, or `blend('calm','shock',k)`, or `{**MOOD['angry'], 'mo': .6}` (mo = mouth open; animate it when they speak)
- `handL/handR`, `footL/footR`: places in metres, or `('rel', x, y, z)` relative to the shoulder/hip in arm lengths. L is THEIR left (screen right when they face us). `elbowL=(x,y,z)` which way it bends. Which arm lies in front of the body or of the other arm is worked out from real depth; `frontL=1` / `-1` overrides it, almost never needed.
- `gripL/gripR`: relax open flat fist point claw hold; `wristL`
- `wind=(x,y,z)` moves the sash, `hairwind=(x,y)`, `hairlift` (0..1, under water or falling)
- `held=held(lambda J: item(pen, J, 'R', 'gada', ang), R=GRIP('gada', ang))`, or a list of them. ANYTHING held goes through held(), so the fingers close over it. Two hands on one thing: `held(draw, R=..., L=...)`.
- `upL/upR` place the upper pair of a four-armed god; `heads=0..1` spreads Ravan's other nine; `halo=0..1`; `tailpts=[places]` steers a monkey's tail; `ride=True` for someone standing on something that moves.
Ready poses: `stand(x, z, yaw, h=.75)` (children h=.56), `walk(x0, z0, yaw, metres)`, `steps(a, b, k)`, `pivot(angle)`, `kneel()`, `sit()`, `fly(p, d)`, `archer(pen, x, z, yaw, pull)` (always use it for drawing a bow). Merge: `{**stand(0, 0, .2), 'handR': V(...)}`.
An arm reaches .53 m from the shoulder (y 1.11, x ±.2; a child .37 m from .82), a leg .72 m from the hip (a child .48). Check reach before you place a hand.

## Moving truthfully
- Anything that travels along the ground uses `walk(...)` with s = speed * t (stroll .9 m/s, march 1.4, run 3.5 with `L=.9, lift=.22, arms=.4`), or `steps`. Never move `hip` with planted feet far away, never slide feet.
- Horses, deer, elephants, chariots: s must grow by exactly the metres x moves.
- Weight: crouch before a jump, land with bent knees and `dust`, swing past and settle (`back`, `spring`). Heavy things move slowly and shake the camera (`shake`).
- Every figure in frame is alive: breath, weight shift, looks, blinking is automatic. Nobody stands still in a list.
- Faces react. Cut to the reaction.

## Places, animals, effects (all take `c, cam, t`)
worlds.py: `forest ashram palace battlefield shore sea lanka city himalaya cave sky cloudsea` with mood dawn day gold dusk night storm fire; `ground hills peaks tufts bigtree hut thron courtier crowd banner rain petals speedlines`. places.py: `bank` (river camp), `deep` (under water), `nagaloka`, `garden`, `tent`, `fishes`, `bubbles`, `motes`, `glow`, `ray`, `burst`, `splash`, `dust`, `shadow`, `laddu`, `fruit`, `plate`, `pot`. props.py: `item bow arrow flame fire lightning`. beasts.py: `bird` (Jatayu, Garuda: acts with mood, look, neck; carries things with hold and inbeak) `tortoise horse deer chariot chariot_front seabeast arrows`; creatures.py: `elephant herd spirit eyeslit`.
Look at a function's signature before you use it. Draw back to front. You may write your own drawing functions in film.py for anything missing (a bridge of stones, a mountain in a palm, a ring): use `pen.shape(path, colour, linewidth, size)` with `smooth([...])`, `rib(points, radii)`, `oval`, `poly`, so it matches.
Helpers: `ease back eout ein keys lerp blend shake seen(c, a, draw) scaled(c, cam, p, k, draw) fade flash tint noise1`.

## What makes it good
1. The first second shows the most amazing thing in the story, already moving.
2. 10 to 16 shots a minute. Every shot has one clear idea, a reason for its camera, and changes size or angle from the one before: wide, close, from below, from above, over a shoulder.
3. Real spectacle at least three times: scale (tiny hero, huge thing), a camera that travels, light, water, fire, crowds, a transformation. Invent. Go inside a body, into a memory, up into the stars. Colour changes with the feeling.
4. The picture shows what the words say when they say it, and usually more than they say.
5. Comedy is acted: set it up, hold it, pay it off with a face. Gods and saints are never the joke.
6. Impact: hold still for 2 or 3 frames before a blow, then burst, shake, flash, dust.
7. The climax is the longest, biggest shot. The last shot holds the lesson in one image, then something small and human or funny.
8. Nothing broken: no hand near a thing it should hold, no feet floating, no faces behind other people, no limbs through bodies, no empty half of the frame, nobody cut off by accident, no plain background, no jewellery, cloth or weapon lying over the wrong limb.
9. Every person who matters gets `name(...)` the first time, once. The title gets `title(c, ['Two short', 'lines'], a)` in the first shot.

## Sound
`score` covers every second: a `bed` under everything (change mood when the story turns; leave a breath of near silence before the climax), and a noise for everything that happens on screen: footsteps, cloth, blows, water, animals, crowd. music.py has `shankh clang twang whizz thud thunder wind crackle waves cheer roar flap heartbeat footstep hoof shimmer riser hit sting`; sound.py `strings pluck pizz wood bell flute drum tak slide whoosh splash bubble crunch rumble burp trumpet`. Calls: `m.music(sound, when, loudness, pan)`, `m.fx(...)`. Noises .1 to .9. The voice is mixed in for you and the music steps back under it.
