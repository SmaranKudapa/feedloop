# How to direct an Ithihasa film

You write one Python file, `film.py`. It stages every shot, from the first frame to the last, with the kit in this folder. You then see what you made (contact sheets, stills, measurements) and fix it until it is at least as good as the film the owner loved: `films/bhim.py` (code) and `reference.jpg` (its pictures). Read `films/bhim.py` once for how rich a shot is. Write yours more readably, with normal line breaks.

## The file
```python
from studio import *          # everything: camera, cast, places, props, animals, text, helpers
import music as mu           # sound, only used in score()

def meet(c, t, d):            # c: canvas, t: seconds into this shot, d: its length
    k = ease(t, 0, d)
    cam = Cam((.6 - .5 * k, 1.35, 3.4 - .5 * k), (0, 1.15, 0), 1.15)      # where we stand, what we look at, lens
    forest(c, cam, t, 'gold')
    pen = Soft(c, (.6, -.8))                                               # light direction
    W = walk(-1.2, 0, 1.2, .9 * t)                                         # .9 metres per second; feet lock to the ground
    WHO['rama'].draw(pen, cam, {**W, 'face': blend('calm', 'awe', ease(t, 1, 1.4)), 'held': held(lambda J: bow(pen, J, 'L'), L=GRIP('bow'))}, t)
    name(c, 'Shri Ram', ease(t, .3, .6) * (1 - ease(t, d - .5, d - .2)))

SHOTS = [(3.2, meet, [(0, .2)]), ...]     # (seconds, function, [(spoken line number, seconds into the shot), ...])

def score(m, S, L):           # m: mixer, S['meet']: when that shot starts, L[i]: (start, end) of spoken line i
    mu.bed(m, S['meet'], S['fight'], 'wonder')
    mu.sting(m, S['fight'] + .8, 'big'); m.fx(mu.twang(), S['fight'] + .8, .6)
```
`FIX = {'Ram': 'Shri Ram'}` (optional) changes how a word is written in the captions.

## Space
Metres. x right, y up, z towards us; ground is y=0. People stand at z about 0, the camera 1 to 5 metres from the people who matter, backgrounds are far behind. A standing adult's head centre is at y 1.36 (radius .13, top of the crown 1.6), mouth 1.28, shoulders 1.11, hips .75; a child's head centre is at 1.05, shoulders .82, hips .56. Feet are at y .05. The frame is `W` x `H`: 1080x1920 for a Short, 1920x1080 for a chapter of a weekly episode (always use W and H, never the numbers): `Cam(pos, at, lens, roll)`, lens 1 = natural, 1.4 = longer, .8 = wide and dramatic. `cam(p)` gives (x, y, pixels per metre, distance) on screen.
In a Short, captions sit at y 1600: keep faces and hands above y 1480. In a wide chapter they sit at y 965: keep faces above y 880. Fill the frame: a figure's head-to-knee usually takes half the height or more; in the wide picture that means the camera stands 1.0 to 2.3 m from the people who matter. Titles and names place themselves.
**One place per scene, decided once.** At the top of the file write down where things are, in metres (`TREE = V(6.7, 0, -.7)`, `MARK = V(1, 0, 0)`), and let every shot look at that same place from somewhere else, as `films/eye.py` does. The camera travels; people and things stay where they are.
The places go all the way round, so the camera may stand anywhere and circle; `palace` is a closed hall 37 m wide (z -15 to 14.8), `cave` a tunnel along z; a city, Lanka and the serpents' palace stand on one side (z about -40), with open sky behind you. `clear=[(x, z, r)]` keeps trees out of where the scene plays.
**Everything is a real shape** (see "Solid" below): who is in front, what a trunk hides and where a shadow falls is worked out for you, point by point. So the order you draw in does not matter, but the place comes FIRST, then the people and things, then light, sparks and words.
Nothing hangs in the air: leaves need a branch, a branch needs a trunk, a trunk stands on the ground (`bigtree`; `perchtree(c, cam, foot, tip, t)` has a bough that ends exactly at `tip`, for whoever sits there). A sitting bird's feet are ON the bough.
Several people in one picture: `together(pen, c, cam, [('rama', pose), ('sita', pose)], t)` draws them; shadows on the ground come by themselves.
Yaw: 0 faces us, + turns to screen right, 1.57 = side view, 3.14 = back.

## People
`WHO['hanuman'].draw(pen, cam, pose, t)`; list them with `cast.json`. `person({...})` makes someone new (same fields as cast.json). `soldier(i, 'good'|'evil')`, `vanara_soldier(i)` for crowds (make them once, outside the shot function). `young_bhim`, `young_duryodhana`, `bal_hanuman`: children. Nagas: `naga0..5`, `aryaka`, `vasuki` (they need `tail=slither(x, z)`).
Pose = a dict:
- `hip` place, `yaw`, `lean=(side, forward)`, `twist`, `tilt=rotZ(a)` (whole body), `squash`
- `head=(yaw, pitch, roll)` in world terms (match `yaw` to look ahead), `look=(x, y)` eyes only, `face`: calm happy laugh sly angry roar shock awe asleep sick worry kind smug, or `blend('calm','shock',k)`, or `{**MOOD['angry'], 'mo': .6}` (mo = mouth open; animate it when they speak)
- `handL/handR`, `footL/footR`: places in metres, or `('rel', x, y, z)` relative to the shoulder/hip in arm lengths. L is THEIR left (screen right when they face us). `elbowL=(x,y,z)` which way it bends. Which arm lies in front of the body or of the other arm comes from real depth: put the hand where it truly is.
- `gripL/gripR`: relax open flat fist point claw hold; `wristL`
- `wind=(x,y,z)` moves the sash, `hairwind=(x,y)`, `hairlift` (0..1, under water or falling)
- `held=held(lambda J: item(pen, J, 'R', 'gada', ang), R=GRIP('gada', ang))`, or a list of them. ANYTHING held goes through held(), so the fingers close over it. Two hands on one thing: `held(draw, R=..., L=...)`.
- Bodies and things are solid, and the kit keeps them apart by itself: a long thing in a hand turns round the fist until it clears its owner's arm, head and body (`item(..., free=True)` switches that off), an arrow lies on top of the bow hand, a hand laid on somebody rests on them. `check` measures the rest with the true shapes and says `through`: what goes into whom, how many centimetres, and which way to move it. Do exactly that and look again. `flips` means that the angle you asked for runs through the body: choose one that points clear of it. Only when it is meant (a blow that lands, somebody half risen from the water) give the one who is hit `'through': True`.
- `upL/upR` place the upper pair of a four-armed god; `heads=0..1` spreads Ravan's other nine; `halo=0..1`; `tailpts=[places]` steers a monkey's tail; `ride=True` for someone standing on something that moves.
Ready poses: `stand(x, z, yaw, h=.75)` (children h=.56), `walk(x0, z0, yaw, metres)`, `steps(a, b, k)`, `pivot(angle)`, `kneel()`, `sit()`, `fly(p, d)`, `archer(pen, x, z, yaw, pull)` (always use it for drawing a bow), `namaste(pose, k, where, bow)` (always use it for joined hands: wrap it round standing, kneeling or sitting; k 0..1 brings the palms together; where 0 at the heart, 1 at the brow for a teacher, an elder or a god, 2 above the head in awe; never place two hands by yourself for this). Merge: `{**stand(0, 0, .2), 'handR': V(...)}`.
An arm reaches .53 m from the shoulder (y 1.11, x ±.2; a child .37 m from .82), a leg .72 m from the hip (a child .48). Check reach before you place a hand.
The skeleton (`anatomy.py`) keeps to what a body can do, in any movement: an elbow folds to 144 degrees and swings out of the way of the head and the chest, a hand goes round the body instead of through it, a shoulder turns about 50 degrees back, a neck about 80 degrees to the side (for more, turn the body too), a raised arm lifts its shoulder, knees bend forward and pass each other. The check reports what is left as `body` and `elbow`. So give the hands true places and let the elbows find their own; set `elbowL/R` only when the action needs it.
Think how the thing is really done before you pose it. An archer stands side on to the target with the front arm straight, the string at the jaw and the elbow straight behind (`archer` does all this from the aim direction); a mace swings from the hips; a rope is pulled with the whole weight leaning back.


## The library

There are no continuity errors on this channel. Every person, place, thing and scene of every finished film is kept as code, under a name, in `library/` (pictures next to it; `library/index.json` lists all of it and how to call it).

    from library import get
    GANGA = get('ganga')                      # the very same Ganga: GANGA.draw(pen, cam, pose, t)
    get('scene f7c5cdb6_ch1 river')(c, t, d)  # that whole shot again, for a look back

- What is in the library is never drawn a second time, not even "nearly the same". `check` finds it (`library`). You may put it in another light, another pose, seen from elsewhere.
- What you draw new and what has a name or could come back, you write once, at the top level, and list in `LIBRARY` (plain values, see `films/eye.py`): people who are not in `WHO`, a place the way this story has it (its walls, colours, trees, seed), a jewel, a weapon, an animal.
- A place is ONE function with fixed values. Every shot there calls it; nothing in it moves, grows or changes colour between shots unless the story does it.
- `NOT_HERE = {'ganga': 'only spoken of'}` for something the script names but the film does not show.

## Moving truthfully
- Anything that travels along the ground uses `walk(...)` with s = speed * t (stroll .9 m/s, march 1.4, run 3.5 with `L=.9, lift=.22, arms=.4`), or `steps`. Never move `hip` with planted feet far away, never slide feet.
- Horses, deer, elephants, chariots: s must grow by exactly the metres x moves.
- Weight: crouch before a jump, land with bent knees and `dust`, swing past and settle (`back`, `spring`). Heavy things move slowly and shake the camera (`shake`).
- Every figure in frame is alive: breath, weight shift, looks, blinking is automatic. Nobody stands still in a list.
- Faces react. Cut to the reaction.

`alive(pose, t, i)` around any standing or sitting pose gives breath, weight and small looks (another i for each person). Use it for everybody who only waits or watches.
- Nobody is stiff. The engine already lets every chest breathe, turns and leans the trunk along with the hands, keeps wrists loose and lets hands, hair and silk trail behind a movement (`'still': True` in a pose switches it off: asleep, dead, a statue). What you add: a hand never travels in a straight line at one speed. `gesture(t, a, b, t0, t1, arc=.10)` pulls back a little, goes quickly in a curve, runs a touch too far and settles; give the two hands different times (0.1 to 0.2 s apart), let the eyes and the head go first, then the chest, then the hand, and let the other arm answer. Between two gestures the body shifts its weight or takes a step (`steps`). Nobody holds one pose for more than about a second and a half unless the stillness means something.
- What hits, hits. The place of a blow is never a guessed height: `at = once('name', lambda: touches('bhim', pose_at_the_hit, above, below, shape=ball))['p']` is where a falling, thrown or flying thing meets the real surface of somebody (skin, hair, crown, armour); without `shape` it is the point of an arrow. `crown_of(who, pose)` gives the middle of the crown and which way the head is turned; what bursts, bursts from there. `tossed(t, at, hit, start, to)` falls exactly onto that point, bounces and lands. Write the pose of whoever is hit as a function of t and call it with the moment of the hit (`looksup` in `films/eye.py`, `dazed` in `films/karna.py`). `check` reports `air hit`: something that turns or stops in the air, or an impact frame where nothing touches. Such a finding is always real; mend it.
- Nothing goes through anything: no arm through a body, no weapon through a wall, no foot in the ground, no cloth through a leg. A `through` finding is mended, also a small one; 'through': True is only for a blow that lands or somebody half in water.

## Places, animals, effects (all take `c, cam, t`)
worlds.py: `forest ashram palace battlefield shore sea lanka city himalaya cave sky cloudsea` (small, for close scenes; the grand ones are in "Settings worth looking at") with mood dawn day gold dusk night storm fire; `ground hills peaks tufts bigtree hut thron courtier crowd banner rain petals speedlines`. places.py: `bank` (river camp), `deep` (under water), `nagaloka`, `garden`, `tent`, `fishes`, `bubbles`, `motes`, `glow`, `ray`, `burst`, `splash`, `dust`, `laddu`, `fruit`, `plate`, `pot`. props.py: `item bow arrow flame fire lightning`. beasts.py: `bird` (Jatayu, Garuda: acts with mood, look, neck; carries things with hold and inbeak) `tortoise horse deer chariot seabeast arrows`, `snake(pen, cam, places, colour, belly, thickness, mouth, t, mood=)` along any line in space, head last; creatures.py: `elephant herd spirit eyeslit`.
Animals take `turn=` (radians) besides d, to look in any direction. A thing at a place gets it as `cam(place)`: `pot(pen, cam(q), .1 * cam(q)[2])`, `arrow(pen, cam(a), cam(b), S)`. Look at a function's signature before you use it. Anything missing (a bridge of stones, a mountain in a palm, a ring) you build as a solid, see below.
Helpers: `ease back eout ein keys lerp blend shake seen(c, a, draw) scaled(c, cam, p, k, draw) fade flash tint noise1`.

## Solid
Anything that exists in the story's world is a `Body`: shapes in metres, coloured flat. `films/eye.py` builds its wooden bird this way.
```python
from scene import Body, put, once, crv, uni
def raft(c, cam, p, t):
    b = Body(); wood = b.mat('#9a6236'); rope = b.mat('#e8c890', shade=.2)          # a colour; gloss=.8 shines, flat=True has no light on it, cast=False throws no shadow
    for i in range(6): b.capsule([p + V(-1, 0, i * .2), p + V(1, 0, i * .2)], .1, wood)     # places, radius (or one radius per place)
    b.tube(crv([p + V(-.8, .1, 0), p + V(-.8, .16, .5), p + V(-.8, .1, 1)], 5), .02, rope)
    put(c, cam, b, 2., t=t)                                                          # 2.: outline in pixels
```
Makers: `ball(place, axes, radii, m)`, `capsule`, `tube(places, radii, m)`, `loft([(middle, x axis, z axis, half width, half depth), ...], m)`, `lathe(foot, [(radius, height), ...], m)` (pots, domes, pillars), `box(middle, half sizes, m)`, `slab(outline in space, m)`, `ribbon(places, width directions, widths, thickness, m)` (cloth, leaves, feathers), `ring`, `puff(place, radius, m, seed)` (clouds, bushes). `np.eye(3)` are straight axes. `crv(places, n)` makes a smooth line.
- Something that stands still is built once: `rock = once('rock', make_rock)`, then `put(c, cam, rock, 2.)` in every shot. It is then truly the same rock in the same spot in the whole film.
- `pen.shape`, `oval`, `poly` and `c.drawPath` paint flat ON the picture, over everybody. Use them only for what has no body: light, glows, sparks, drops, speed lines, a drawing on a scroll, words. A painted thing among solid ones looks wrong at once and does not hide behind anything. `scene`'s point test for such marks: `from places3 import unseen`; `unseen(cam, place)` is True when something stands in front.
- See-through people and visions go through `seen(c, a, draw)`.
- Continuity: a thing that was in one shot is in the next one at the same place, unless somebody moved it. Keep places and props as constants at the top of the file and draw them with one function per scene (`def grove(c, cam, t): forest(...); perchtree(...); target(...)`) that every shot of the scene calls.

## Settings worth looking at (land.py)
The owner wants every place to be somewhere you would like to walk into (`films/settings.py` is the sample; it is a journey through five of them). The old places are the small ones for close talk; whenever a place matters, take one of these or build your own from the same parts:
`from land import ganges, falls, heights, greathall, warfield` : a royal city on the great river (steps, temples, halls, boats, lamps, its reflection), a glen with waterfalls and a pool, a ledge in the Himalaya above the clouds, the great pillared hall with a mirror floor, the endless field of Kurukshetra. Each docstring says where to stand and look. All moods.
- Four distances in every wide view: something close to the lens (grass, a leaf, a pillar, a shoulder), the people, a middle with life of its own, and a far distance that is a real shape. A flat plain with a small thing in the middle is a mistake. So is a horizon with nothing on it.
- Air lies between the distances: `mist`, `shafts` (light in beams), haze by itself. The light has a direction and a colour that belongs to the feeling, and the hero's side and the enemy's side may have different skies.
- The place lives without the story: birds (`flock`), boats, people who work, cloth in the wind, water, smoke, clouds whose shadows drift over the ground. People belong to it: somebody greets the sun, somebody points at the falls.
- The camera travels through it (`move`): begin low or close behind something, end high and wide, or the other way round. Let the place be seen first without a word for 3 to 6 seconds.
- A forest is never a lawn with a row of equal trees (the grove in `films/eye.py` is too plain, the owner says): make it like the glen in `films/settings.py`: big old trunks and ferns right in front of the lens, mossy rocks, roots, water, shafts of light and mist between the trunks, hills or a fall behind them, birds.
- A place that is special to the story you build yourself: `start(c, cam, t, mood, Turf([...colours], road=[(x, z), ...]), [bodies], land3('name', height), height)` gives painted ground with patches, grass strokes, a road, hills of true height (`height(x, z)` in metres, 0 where people walk) and shadows that climb them; `scatter`, `blades`, `rock3`, `pine3`, `shikhara` (a temple tower), `pavilion`, `boat3`, `cascade` (a waterfall), `cloudlets` (dust, smoke, spray and seas of cloud as ONE cloud, never a heap of balls), `mirrored` (everything drawn so far, reflected in water or a polished floor).

## War and fights (action.py; `films/karna.py` is the sample)
High action, always clear. A fight is a story with turns, told by the camera: who wants what, who is where, what changes.
- First the ground plan, in metres, at the top of the file, and one side of the light for each side of the fight (Karna before the sun, Arjuna before the dark), so nobody ever wonders who is who. The camera may fly through the middle, but left stays left between two cuts.
- Size changes all the time: the whole war from above, one wheel, two faces, the tip of an arrow. Fast shots last 1.5 to 3 seconds; then one long, still one. A battle that is loud all the time is loud nowhere.
- Every great blow has five parts: a breath of stillness or slow motion (`ramp`), the movement, 2 or 3 frames of pure graphic (`impact` with `strikes`: the picture in ink and paper with torn lines), then matter (`sparks`, `debris`, `dustring`, `boom`) with a shaking camera (`quake`, k falling with exp), then a face. One kind per blow, held for its 2 or 3 frames (only the lines move), and at most one blow a second: a flicker can hurt people.
- Speed comes from the world, not from the hero: `streaks`, `zoom`, `blur`, dust behind wheels (`trail3`), the ground rushing past close to the lens, the horizon tilted a little. `chase` flies with an arrow, `flight` is one unbroken camera curve through many places (never let a fast camera stop between two keys). For a long ride let the ground roll: `warfield(..., s=metres driven)` and `chariot(..., s=the same)` near the origin.
- Extras are people. In `legion` everybody within about 9 metres is a whole person of the cast with his own face, beard, build, clothes and weapon (`fighter`), farther ones are simpler but still have faces, and everybody moves at his own time, speed and temper; they keep clear of each other and of your characters. The same for every crowd you draw yourself: courtiers, villagers, guards are people out of `person(...)`, each with another pose and rhythm (`alive(pose, t, i)`), never copies in a row and never faceless shapes. Break the ranks: somebody stumbles, looks round, shouts.
- Armies: `legion(c, cam, rows(x0, x1, z0, z1), 'good' or 'evil', t, mood, yaw, 'run' | 'strike' | 'mix' | 'stand')`; move the places yourself, 3.4 m/s fits their step. `volley` darkens the sky with arrows. Elephants, standards, smoke behind them.
- No blood and no wounds shown: force is shown in earth, iron, wood, light and faces. The dead lie far away or not at all.
- Sound does half of it: hooves and a low rumble under a ride, iron and wood at every contact, and before the greatest moment the music stops and only a heart, the wind and one small noise are left.

## Ways of looking (cine.py; `films/eye.py` shows most of them in use)
Every shot is a choice of how to look. A `draw` is a function without arguments that paints.
- Cameras: `move(t, (0, pos, at, lens, roll), (2., ...))` travels between places. `orbit(at, r, angle, h, lens)` circles. `dollyzoom(at, r0, r1, k)` stretches the world behind somebody. `above(x, z, h)` looks down, `below(x, z, d)` looks up from the ground, `behind(p, toward)` looks past a shoulder. The place, the people and the props of one picture always use the SAME `cam`; two cameras in one picture make people slide over the ground.
- Several pictures: `panels(c, [draw, draw, draw], t)` cuts the frame with slanted lines, each picture sliding in (zoom=(i, k) lets one take over). `inset(c, (x, y, w, h), draw)` frames a far place or a memory. `through(c, path, draw)` looks through a hole, leaves, a ring.
- Eyes: `eyes(c, open)` is seeing through somebody's eyelids. `into(c, point, k)` falls into a point (an eye, a jewel, a drop). `iris(c, p, r)` closes on one thing. `bars(c, k)` narrows the picture before a face-off.
- How a layer looks: `soft(c, draw, r)` out of focus, `silhouette(c, draw)` a black shape, `tone(c, draw, col, k)` one colour (memory, dream, dread), `mirror(c, y, draw, a, t=t)` the reflection in water, `trail(draw_at, t)` speed.
- Told on something: `scroll(c, draw, k)` an old painted scroll that unrolls, `route(c, points, k)` a journey on a map.
- Into the next shot: `brush(c, k)` a sweep of paint, `whip(c, k, draw)` a whip pan; or match a shape, a movement or a colour across the cut.
These are a start, not a list to tick off. Think of what the moment IS and find the view that makes it felt: the world from inside a conch, an army as ants round a giant's toes, a duel only in shadows on a tent wall, time running backwards, a letter whose words become the battle, a whole journey in one unbroken shot. Build what you need.

## The wide picture (chapters of a weekly episode)
- Use the width. Put the hero on one third and what he faces on the other two. Let a thing cross the whole frame. Show cause and effect, or two places, at the same time. Give the grand scene real distance: tiny people, a horizon, things close to us rushing past.
- Never leave somebody small in the middle of an empty field. Come close, or make the emptiness the point and fill the rest with sky, crowd, weather or light.
- At least five clearly different ways of looking in every chapter, one of them your own invention.
- Chapter 1 opens without a word, for 4 to 5 seconds and no longer, IN THE MIDDLE OF THE ACTION: the most gripping moment of the episode is already going on, with the place and the people who matter in it, the music, and the episode card over nobody's face: `episode(c, 'Mahabharata', 1, ['The Title'], a, t)` writes the series, the episode number and the title in big letters (`opening` in `films/eye.py` shows the card and the travelling camera; that sample still starts calmly, yours doesn't). The first spoken line comes in a later shot. A jump back in time gets `note(c, 'Three days earlier', a)`.
- A cliffhanger: build the last picture up, then cut at its highest point. The music breaks off or holds one note; no fade, no goodbye.
- The characters act it out. A line marked `BHIM SAYS` is spoken in Bhim's own voice while we see him: his mouth moves by itself, in time with the voice, as long as the figure answers to that name: the key in `WHO` does it, and a person you made yourself gets `'is': 'ganga'` in the pose. Your job is the rest of the acting: the face that fits the line, a hand that means it, a look at whoever is spoken to. Talk is filmed like in a film: over the shoulder, then the answer from the other side, both on their own side of the picture, close enough to read a face (head at least a fifth of the picture's height). Cut to the listener for the line that hurts. `'mute': True` keeps a mouth shut.
- Between the lines every action must be readable without any words. Set up, act, react. Give the great moments 5 to 9 seconds.
- Music carries it: change the mood with the story, leave near silence before the biggest moment, and let the last sound ring; it runs on into the next chapter.

## What makes it good
1. In a Short the first second shows the most amazing thing in the story, already moving. In an episode the wordless opening already is that moment, and the next shots push it further.
2. 10 to 16 shots a minute. Every shot has one clear idea, a reason for its camera, and changes size or angle from the one before: wide, close, from below, from above, over a shoulder.
3. Real spectacle at least three times: scale (tiny hero, huge thing), a camera that travels, light, water, fire, crowds, a transformation. Invent. Go inside a body, into a memory, up into the stars. Colour changes with the feeling.
4. The picture shows what the words say when they say it, and usually more than they say.
5. Comedy is acted: set it up, hold it, pay it off with a face. Gods and saints are never the joke.
6. Impact: hold still for 2 or 3 frames before a blow, then burst, shake, flash, dust.
7. The climax is the longest, biggest shot. The last shot holds the lesson in one image, then something small and human or funny. (An episode that ends on a cliffhanger or a hook has its lesson before that, and cuts at the highest point.)
8. Nothing broken: no hand near a thing it should hold, no feet floating, no faces behind other people, no limbs through bodies, no empty half of the frame, nobody cut off by accident, no plain background, no jewellery, cloth or weapon lying over the wrong limb, nothing of the world painted flat.
9. Every person who matters gets `name(...)` the first time, once. The title gets `title(c, ['Two short', 'lines'], a)` in the first shot of a Short, once; chapter 1 of an episode has `episode(...)` instead. The name is written like a name: 'Arjuna', never in capitals. Every place that is new, every jump in time and every other caption is `where(c, 'KURUKSHETRA', a)` or `where(c, ['Kurukshetra', 'the seventeenth day'], a)`: at the top in the middle, in capitals, about 2.5 seconds, never at the same time as a name. Nothing is ever written in a corner: nobody sees it there.

## Thumbnails
A thumbnail is a file with one-second shots and no words spoken, drawn with the same kit: `films/cover_stay.py` (wide) and `films/cover_bhim.py` (tall), pictures in `reference-cover.jpg`. It is staged for itself, never a frame of the film.
- One face, one feeling, one huge thing. Come close: camera 1.0 to 1.5 m from the face, lens 1.1 to 1.3. Let the danger or the wonder run out of the frame; it looks bigger when we don't see all of it.
- `cover(c, ['it was', 'poison'], 'bottom', key='poison')` writes the big words: one to three short lines, `key` is the word in gold (`keycol` changes it), the third value says which part of the picture is free ('left', 'bottom left', 'top' ...). On an episode the words are always the series and the number, `cover(c, ['Mahabharata', 'Episode 1'], 'bottom left', key='Episode')`, on a Hanuman Chalisa Short the series and the verse, `cover(c, ['Hanuman', 'Chalisa', 'Verse 18'], 'bottom', key='Verse')` (`films/cover_verse.py`), so the picture has to do all the work; on any other Short one to four curious words. Never use it inside a film.
- The figure stands out from what is behind it: `tone(c, lambda: place(...), colour, k, bright)` darkens and tints the place, then `glow` and `ray` behind the main thing. Two or three colours in all.
- A big snake, beast or giant enters from a corner, with its start outside the picture. Turn it until its head is seen from the side or from the front, never from the top.
- Faces at full strength (`{**MOOD['angry'], 'mo': .9}`), eyes open, hands visible and doing one clear thing.
- Look at it small. If you can't tell what it is, take something away.

## Sound
`score` covers every second: a `bed` under everything (change mood when the story turns; leave a breath of near silence before the climax), and a noise for everything that happens on screen: footsteps, cloth, blows, water, animals, crowd. music.py has `shankh clang twang whizz thud thunder wind crackle waves cheer roar flap heartbeat footstep hoof shimmer riser hit sting`; sound.py `strings pluck pizz wood bell flute drum tak slide whoosh splash bubble crunch rumble burp trumpet`. Calls: `m.music(sound, when, loudness, pan)`, `m.fx(...)`. Noises .1 to .9. The voice is mixed in for you and the music steps back under it.
The soundtracks are composed pieces, each in a raga that carries its feeling, played by recorded instruments (bamboo flute, sitar, shehnai, tabla, bowed strings, conch, temple bells). `mu.bed(m, from, to, name)`: `introduction` (the title, the start of a series); `village` (home, childhood, everyday life); `playful` (games, tricks, monkeys); `practice` (training, school, clever work); `love` (falling in love, tenderness); `lullaby` (a mother and a child, sleep); `wedding` (weddings, births, festivals); `devotion` (prayer, Hanuman, the Chalisa); `court` (a palace, a king decides); `river` (Ganga, the sea, rain); `wonder` (gods, heaven, miracles); `night` (a dark forest, secrets); `exile` (a journey, leaving home); `hope` (light after darkness, help arrives); `grief` (death, goodbye); `despair` (no way out, guilt); `tension` (the dice, a trap, a secret); `demon` (Ravana, a monster, evil comes in); `vow` (an oath, a sacrifice, fate); `rage` (anger, injustice, revenge); `duel` (one against one, a chase); `war` (armies, a great battle); `victory` (triumph, the hero returns); `comedy` (jokes, eating, failing); `lesson` (the moral, the last picture); `cliffhanger` (the last 8 to 15 seconds before a cut). Choose by what the hero feels, not by what is on screen, and let it turn when the story turns: a Short uses 2 or 3 of them, a chapter 2 to 4, each long enough to say something (at least 7 seconds, better 12 to 30). MUSIC FLOWS, it is never a row of snippets: one piece ends (it comes home by itself on its last full bar), then the film breathes, then the next one begins where the story turns, never in the middle of a line. Between them leave stretches with only the place, `mu.air(m, from, to, 'forest')` (also village night river palace mountain battlefield rain fire), and the noises of what happens; a third of the film without music is normal, and the tensest moments are often the silent ones. Let `air` also run softly under the music, so that nothing changes abruptly when it stops. `score` in `films/eye.py` shows it: the opening piece, then only birds and a voice, the training piece, then a heartbeat and wind, the shot, birds again, and the lesson. The same feeling later in the film gets the same piece again, so people recognise it. `introduction`, `victory` and `lesson` share the tune of the channel: title, triumph, moral. Leave silence too: before a blow, after a loss.
Where nobody speaks, sounds and music tell the story: hear every step, breath, cloth, wood and bird, and let the music come forward.

## The lesson: a flat, graphic picture
The owner loves the last shot of `films/eye.py` (`last`): while the lesson is told, the picture leaves the solid world and turns into bold flat 2D. A black figure in front of a huge sun (`silhouette`, `sky` with a big low `sun`), its reflection (`mirror`), a paper cut in two or three colours, a painted `scroll`, one shape that turns into another. Few things, big, still or moving slowly, one clear idea that shows what the lesson means. Another idea in every film; it may also come for one breath earlier, where a character understands something. Here painting flat is right.

## What went wrong in earlier films: check for it before you answer
- A cut never rewinds. What falls, flies or runs is at the same height or further in the next shot, over the same ground, under the same sky. `check` lists what jumps ("after the cut from ..."): mend it unless time passes there.
- Whoever hangs upside down holds on visibly: toes or feet curled over the front of the branch. Their beard and cloth fall by themselves (the kit does it); keep hands away from the mouth and beard unless they do something there, and then show the mouth.
- The shadow of a thing on snow is as pale as the other shadows there, never a strong blue.
- One new person at a time. A name card only for somebody the words name or whose part is plain from the picture; a vision shows only the people the words speak of.
- A push-in never ends on a picture nobody can read (a wing, leaves): cut before.
- Something held in a beak or mouth is seen between its two halves, also from the front.
- Giants keep their real size from frame to frame; wings do not shrink to fold. What lands presses down: the bough dips.
- A head that matters is never in front of an animal, an eye or a splash of the same size: leave air round the silhouette.
