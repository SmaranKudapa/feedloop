/**
 * How a film is made: what the owner asked for while Hanuman's Leap was made with him (Dec 28 and 29 2026), and the tools it was made with.
 * CRAFT is about directing, TOOLS is about the engine. Rules of taste for one channel live in that channel's instructions (STARTER_RULES fills them once).
 */
import { createRequire } from 'node:module';

/** Written into a new channel's own rules the first time it gets this engine and has none (formats/lifecycle.ts). The owner edits them on the dashboard. */
export const STARTER_RULES = [
  'The artwork tells the story. No narration, no captions. The only words on screen are the title at the start, the names of characters, and sound words like DHOOOM!!',
  'English letters only. No Telugu or Hindi letters.',
  'Each name is written once, big, as part of the picture (carved, on a banner, in flowers, rising with them), never as a small label.',
  'Start with what is wrong: the conflict is seen in the first seconds. Never recap what already happened.',
  'Show, don\'t tell. Faces and bodies act the story out. Poses are grand, with both arms easy to read.',
  'Nobody is ever frozen, least of all when a shot ends: every action is still going when the cut comes.',
  'Hanuman is a happy guy. Never angry, and never a hard toothy grin.',
  'Bodies are possible: necks can be seen, arms bend like arms, the head fits the body. Strong characters are strong everywhere, not only in the arms.',
  'A palm looks like a palm and the back of a hand like the back of a hand.',
  'Whatever somebody holds is really held, in a closed fist or between thumb and fingers. It never floats.',
  'Nothing floats. Land, sea and buildings share one perspective and carry on to the horizon.',
  'In a group everybody is seen; nobody covers anybody else.',
  'Vary the framing: big places with small figures, wide shots, close shots. Never everything close up and packed. The camera moves through the space.',
  'Calm enough to follow: at most 60 seconds, 14 to 20 scenes. Most scenes stay 3 to 5 seconds, so somebody who has never heard the tale sees who is there, what they want and what just happened before the picture changes. Only a hit may be shorter than 2 seconds, and the biggest moments slow down so they land. Tell less, and tell it fully.',
  'Colour is a choice: sad and dark parts lose their colour, victories burst with it.',
  'Impact frames on the real hits only.',
  'The music is South Indian, led by drums, on one steady beat that never breaks. Notes keep the rhythm of the drums. No drum spam.',
  'The urumi groan is smooth, and sounds on the big moments, like somebody growing.',
  'The description (caption) of every video names the characters in it and the famous event by the names people search for, with common other names, the place and the source. First one or two punchy lines, then these names in natural sentences, never a bare list of keywords.',
  'The title of every video names the main character, and the famous event or opponent, by the names people search for, and still makes people curious: "Krishna vs Kaliya Naag: He Jumped Into a River of Poison". At most 70 characters. The names come first.',
];

export const CRAFT = `HOW A FILM IS DIRECTED (learned shot by shot on HANUMAN'S LEAP, the film the owner loves; every film has to be at least that good)

STORY
- One tale, one person who wants one thing, and it can be followed with the sound off by somebody who has never heard of it. If a shot would need a line of text to be understood, change the shot.
- 50 to 60 seconds, aiming for 60 (150 beats), 14 to 20 shots, at 150 beats a minute (beatFrames 12). Beats, not seconds, are the clock: every cut, hit and growth is on a whole beat.
- PACE (the owner, Dec 31 2026: the first film of this channel had 33 shots of under 2 seconds each and went by too fast for anybody who didn't know the tale). Most shots last 7 to 12 beats (3 to 5 seconds). A shot first shows who is there and where, then its event, then how somebody feels about it: that takes time. Only a hit, a leap or a black flash may last under 5 beats, at most 4 of them in a film. The first time we meet somebody important, the shot is at least 7 beats. When the tale has more events than that allows, leave events out; never squeeze them in. The music and the movement inside a shot stay lively: slow cutting, not slow acting. HANUMAN'S LEAP is cut faster than new films may be: learn its drawing, staging and acting, not its number of shots.
- The shape that worked: the wrong is done (0 to 18 beats, dark, the title over the first picture) > what it cost somebody (8) > our hero, small, and the task (12) > he becomes who he is, in steps, and the breath before (14) > the leap into it (8) > one or two obstacles, each different in kind, place, colour and in how he beats it (20 to 25 each) > the quiet, tender scene the film is really about (12) > the biggest payback (22) > home, everybody together, in full colour (12 to 16).
- Never two shots in a row with the same size of figure, the same angle and the same colour. Never a shot that only repeats what the last one said.
- True to the tale: who is there, who does what, who holds what. Leave out what you are not sure of.

EVERY SHOT ANSWERS: what do we see happen (a verb), what does it make us feel, where is the camera and where does it go, what is still moving when the cut comes.

ACTING
- A shot starts in the middle of an action, never at rest, and its action would finish AFTER the cut. That is what acts are for: {who: [start beat, a beat after the shot ends, what changes in the pose, the face it turns into]}.
- One clear thing per body. Weight first (hips, lean, bend), then arms, then head and face. A push starts from the ground.
- Faces turn from one feeling into another inside the shot. Close on a face only when the face is the event.
- Use the right design for the angle: three quarters by default, start: {who: {hv: 'f'}} to face us, back: 1 from behind, flip: 1 to face left, the sideways flying poses with side: 1, flying: {who: [[-1, 't']]} toward us and 'a' away from us.
- Arms stay readable: away from the body, one leading, one balancing. Behind the body or both across the chest only when the moment needs it (shyness, grief, prayer).

CAMERA AND SPACE
- Most shots are places, not backdrops: look() puts a camera in a world, put() stands things in it at real distances, and moving the camera makes near things slide past far ones. That parallax is what makes it feel like cinema.
- A third of the shots or more: small figures in a big place. At most half closer than the waist.
- Move with purpose: crane down into a scene, rush past an army, orbit a burning city, fall back in front of a leap, look straight down at a shadow in the sea.
- A shot that is only for power (a punch, a face, an entrance) may drop the world for rays or a glow. Not more than one in three.
- One horizon. The sea is one plane (waves()), the ground is one plane (ground(), paving()), everything on it has a shadow (ground0()) or foam (foam()). An island sits in the sea, a rock in the ground, a leaf on a branch. If it is in the air, it flies or falls, and it moves.

WORDS
- word(), word3(), banner(), bloom() for names, sfx() for sounds. A name belongs to the picture: standing in the sea in front of the monster, on a banner beside the prince, in blossom above her, behind him as big as a mountain so he covers it as he grows.
- Sounds are Indian and drawn huge at an angle: DHOOOM!!, DHAK, PHATAAK!!, DHADAAAM!!, DHISHUM!!, KHAP!!, GRABB!!, BHAGA!! At most 8 in a film, on the beat they are heard.

COLOUR
- grade: [how much colour everything keeps, reds and golds, greens and blues, tint, how much tint], 1 = as drawn. Grief [0.35, 0.7, 1.1, "#0c1620", 0.3]. A menace that only leaves red: [0, 1.3, 0]. A burst of joy [1.35, 1.25, 1.3].
- Plan it as a curve: nearly grey at the start, the hero alone in colour when he wakes, everything at the leap, drained again by each menace, full at the end.

HITS
- impacts: 4 to 8 beats in the whole film: a real blow, a door, a reveal. The engine draws six frames of black and white and red by itself, and the music hits there. Put the cut exactly on that beat, or let the blow land on it inside the shot.
- Before the biggest one, silence and black for less than a beat.

MUSIC (you choose, the composer plays)
- One groove from the first beat to the last. music 1 to 4 per shot is only how many players there are: 1 alone and tender, 2 travelling, 3 full, 4 the biggest moments. Change it with the scene, not with every shot.
- swells are the urumi, a smooth groan that slides: grow (up, each time somebody or something gets bigger; one per step, each higher and louder than the last), rise (up: a mouth opens, a fire catches, a bursting out), fall (down: a menace arrives, a grab), tension (up into the hit, ends on the cut). 6 to 12 in a film. The picture has to do on that beat what the sound does.
- raga: mayamalavagowla devotion and drama, shubhapantuvarali grief, kharaharapriya longing, kalyani wonder, mohanam play, hamsadhwani triumph, chakravakam calm. groove: urumi (rolling, heavy) or kuthu (street dance, lighter).`;

const require = createRequire(import.meta.url);
/** The tools, with the names that exist right now read from the engine itself. */
export function tools(): string {
  const K = require('../render/katha/engine/actors.cjs') as { P: Record<string, unknown>; CAST: Record<string, Record<string, unknown>>; EX: Record<string, unknown> };
  return `THE ENGINE'S TOOLS (plain JavaScript; a shot's code is the body of draw(k, t, b): k = 0 to 1 through the shot, t = seconds since the film began, b = beats since the shot began). 1080 x 1920, x to the right, y down. c is the canvas (a normal 2D context). Everything here is already in scope: no imports, no async, no Math.random (use rng(seed)), no time but t. Keep state out: the same k, t, b must always draw the same picture, because frames are drawn in several places at once.
NUMBERS: lerp(a, b, k), clamp(x, a = 0, b = 1), eo(k) fast then slow, ei(k) slow then fast, back(k) overshoots, rng(seed) returns r() 0 to 1, W, H, B (seconds a beat lasts).
INKS: INK, BONE, RED, GOLD, DEEP, VIV (seven bright colours). K.mixc(a, b, k), K.dk(col, k) darker, K.lt(col, k) lighter. Colours are '#rrggbb'.
SHAPES: K.poly(c, points), K.sm(c, points) smooth closed shape; then K.fs(c, fill, outline width, outline colour) fills and inks it. K.disc(c, x, y, r, col), K.glow(c, x, y, r, col, strength), line(c, width, col, () => { c.moveTo..; c.lineTo.. }), contour(c, width, col, () => ...) draws a rim round everything inside. Everything solid has a thick dark outline and one hard shadow side (fill the shadow part with K.dk).

A CAMERA IN A WORLD (units: a person is about 1000 tall; Y up, ground and sea level = 0, Z away from us)
- look({ x, y, z, pitch, yaw, f }) first. y = eye height, pitch + looks down, f = lens (700 wide, 1100 normal). Animate them with k.
- sky(top, bottom); far(yaw, height, () => ...) something so far it never gets nearer (sun, moon), drawn around 0, 0.
- ground(col, horizonCol, 'grass' | 'rock' | 'none', { line, cell, dot }); paving(lineCol, dx, dz, width); floor(col).
- waves(t, sea, foam, horizonCol, { glint: yaw of the light, from: z where the sea starts, back: how far behind the camera it goes (looking down) }). foam(X, Z, width, t) where something stands in it.
- put(X, Y, Z, () => ..., bias) stands a drawing at a place: inside, 0, 0 is its foot and 1 unit = 1 world unit. ground0(X, Z, width) its shadow. flush() draws everything put so far, far to near: call it before you draw over them, and always at the end. proj(X, Y, Z) gives [x, y, scale, depth].
- seaAt(horizonY, y, t, sea, foam, fog, 'back' | 'front', { cy, glint }) a sea for a picture without look(): 'back' behind what stands in it, 'front' over its foot.
- sprite(key, w, h, () => ...) draws once and keeps it (origin bottom middle), stamp(sprite, scale) puts it down: for anything repeated or detailed.
PLACES AND THINGS: tree(0..2, blossoms 0/1), tower(0..2, 'n' | 'fire') for stamp(); column(X, Z, h, col); cliff(x, y, s); lankaIsle(t, yaw, scale, seed, col, rock); pushpaka(t) a flying palace to put() somebody in; spiral(x, y, coils, s, col) a coiled tail as a seat; jaws(gap, dark) inside a mouth; K.surasa(c, x, y, s, open 0..1, t) a sea demon's face; K.claw(c, x, y, s, closed 0..1); K.lanka(c, y, t, col, windows); K.sun(c, x, y, r, t); K.curl(c, x, y, s, col, line) a cloud; K.flame(c, x, y, s, t, seed); K.spray(c, x, y, seed, n, k, speed, col); rocks(t, n, x, y, speed, seed, size) flying; mandala(x, y, t, b).
PICTURES WITHOUT A WORLD: K.lamp(c, inner, outer, x, y, r) light, rays(x, y, n, seed, cols, r0), ring(x, y, r, width, col, squash), night(), paper(), stars(n), petals(t, n, vx, vy, size), confetti(t, n), embers(t, n).
LETTERS: word(s, x, y, size, { k: 0..1 letters drop in, max: width, tall, col, slab: depth, out, ow }), word3(s, X, Y, Z, size, {...}) the same standing in the world, banner(x, y, w, h, t, col, s, k 0..1 unrolls), bloom(s, t, k) in flowers, sfx(s, x, y, size, angle, beats since it hit, col, { grow: 1, max: width }).

PEOPLE
fig(c, who, pose, t, { x, y, s, flip, back, rot, ex, rim, rib, wind, item, notail, line }): x, y = the ground under them, s = size (1 = about 1000 tall), ex = face, rim = light round them (BONE, GOLD, '#fff'), rib = how long the sash flies, wind = its direction in radians. H_(pose, t, {...}) is fig for hanuman. hot(pose, t, {...}, size) the same with his tail on fire. Give t * 0.5 for calm and t * 1.6 for a fight.
- who: ${Object.entries(K.CAST).map(([k, v]) => `${k} (${v.head}${v.buff ? ', very strong' : ''}${v.saree ? ', saree' : ''})`).join(', ')}. New people go into the film's cast: {key: {head: 'human' | 'female' | 'vanara' | 'bear', skin, hair, crown: 'mukut' | 'tall' | 'wide' | 'low' | 'tiara' | 'spikes', lower: cloth colour, sash: colour, w: width 0.8 to 1.4, buff: 1 strong, kind: 1 never looks angry, saree: 1, blouse: colour, wild: colour of a mane, fang: 1, tail: 1, fur, muzzle, armor: 1, garland: 1, stache: 1, tilak: 'bars'}}. Examples: ${JSON.stringify(Object.fromEntries(['hanuman', 'rama', 'sita', 'lankini'].map((k) => [k, K.CAST[k]])))}
- faces: ${Object.keys(K.EX).join(', ')}.
- poses (P.name or 'name'): ${Object.keys(K.P).join(', ')}. bare(pose) is the pose without what it holds.
- your own pose: { ...P.idle, changes }. L = the arm and leg nearest us (their right), R = the far ones. L, R = [angle from hanging straight down, elbow bend, size toward us]: 0 down, 90 forward, 180 straight up, -90 behind. Or Lt, Rt = [x, y] to put that hand at a point (feet at 0, 0, head about -950). gL, gR = hand: open, palm, relax, fist, claw, point, pray, front (a fist at the camera). sL, sR = 'p' we see the palm, 'b' the back (left out, the engine works it out). FL, FR = feet [x, y (0 ground, minus up), size]. hx, hy = hips (standing hy about -440, kneeling -262, sitting -110). lean, bend, head in radians, + forward. A size over 2 on a hand throws it at the camera. side: 1 = seen from the side. tail: [[x, y], [x, y], [x, y]].
- lerpPose(a, b, k) between two poses.
- holding: item: { hand: 'L' | 'R', f: K.gada | K.bow | yourDrawing(c), s: size } with wa: its angle in the pose; the fist closes round it and the wrist turns to it. Small things: { hand, in: 1, f: () => draw it around 0, 0 about 40 wide } sits between thumb and fingers. Handing over: they touch, then the item moves from one fig's item to the other's on that beat. K.ACT.hands.who = [near hand, far hand] after fig, in the figure's own coordinates.
- your own drawings (animals, demons, chariots, weapons) are functions in helpers, drawn around their foot at 0, 0, with outline, shadow side and something that moves with t. Draw them as carefully as the engine's own.

A SHOT: { id, at: beat it starts on, code, cam: "[zoom, dx, dy, tilt]" of the finished picture as an expression of k and b (zoom 0.9 to 1.3, tilt up to 0.12), shake: [at start, at end] in pixels (0 to 6 calm, 60 to 70 a blow), flash: 0 to 0.7 white at the start, grade, soft: 1 no pulse on the beat, start: {who: pose changes from the first frame}, acts: {who: [...]}, flying: {who: [[from beat, 't' | 'a' | '']]}, sway: {who: [[field, index or null, speed, size, delay]]} extra life for a long shot, raw: 1 no light or colour added (black), impactY: height of an impact frame's centre }.`;
}
