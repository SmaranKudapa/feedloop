/**
 * How an episode of comic TV is made: what the owner asked for while the first ones were made with him (Dec 29 2026), and the tools they were made with.
 * COMEDY and DIRECTING are the craft, TOOLS is the engine (scripts/toon/stage.py). A channel's taste lives in its own instructions (STARTER_RULES fills them once).
 */
import { readFileSync } from 'node:fs';
import { LOOKS, REFERENCE, SKIES } from '../render/toon/film.js';

/** Written into a new channel's own rules the first time it gets this engine and has none (formats/lifecycle.ts). The owner edits them on the dashboard. */
export const STARTER_RULES = [
  'Every video zaps through 2 to 4 TV channels from other dimensions (3 is right). Each channel is a different kind of show.',
  'It starts on a real-looking television and zooms into it within the first second. Between two channels we zoom out, a remote comes up, the channel number is typed and OK is pressed.',
  'Every channel says "Channel" and its number (never "CH") and what kind of show it is, big at first and then in the corner the whole time. No funny title.',
  'Only what is on the television is a comic. The television, the room and the remote look real.',
  'Absurdity comes first: worlds completely different from ours, where something impossible or the exact opposite is completely normal. Not things that are only slightly off. No morals or messages needed; irony about life today is a rare extra, at most one channel in a video and often none.',
  'The joke has to be understood at once by a teenager. No jokes about middle-aged life, nothing that needs explaining.',
  'It is instantly clear what kind of show it is: a nature film has a film crew, cameras and microphones in it, news has a desk and headlines.',
  'Absurd is not random: the impossible thing has one clear logic of its own that everybody in it follows. If a thing is only weird and there is no reason to laugh, it goes.',
  'Most channels, at least two of three, are pure absurdity: something impossible happens to an ordinary thing and television treats it as completely normal. The owner\'s favourites: the infomercial for legs with fourteen knees, and the floor that quits its job and walks away. Match that spirit, never repeat them.',
  'Sometimes (about one video in three, never every time) the channels turn out to be one universe: a character or thing from one channel walks into another, an advert sells what the news just reported, or everybody meets in the last channel. It must be a joke that pays off, and each channel still has to be funny without it.',
  'A channel number is used once, ever: never a number that was in an earlier video.',
  'When things touch it has to be right: blows land exactly, things are held, nobody passes through anything.',
  'The first second stops the scroll. Everybody in it is completely serious; nobody winks or explains the joke.',
  'Few words. Short lines, and a pause before the funny one. Every character has a voice of their own that acts.',
  'Colourful comic look with drawn sound words, impact frames and cinematic light. Movement carries on over every cut.',
  'Nothing cruel, sexual, political or about real people. No brands. Safe for a 13 year old.',
];

export const COMEDY = `WHAT IS FUNNY HERE (owner, Dec 29 2026: "a little more absurd ... completely different from reality but funny because of irony or absurdism", "it doesn't have to all be morals ... i wanna see more absurdism", "the dad leaving joke isn't apparent, don't do middle age jokes")
A bit is a world with ONE rule that is completely wrong, told as ONE kind of television, dead straight. There are two sorts. PURE ABSURDITY, which is most of them (at least two of three, often all): something impossible happens to an ordinary thing, with a clear logic of its own, and television treats it as completely normal; no moral, no message, no "it is really about". IRONY, a rare extra (at most one per episode): under the wrong rule lies something true about how we live now (phones, attention, buying, agreeing to things, being alone, wanting to be liked), and nobody ever says that. Test 1: can you say the wrong rule in one plain sentence? Test 2: irony: can you say the true thing in one plain sentence? Pure absurdity: does the impossible thing go one step further by its own logic each time? Test 3: would a fourteen year old laugh without knowing anything? If one fails, throw it away.
What worked:
- PURE ABSURDITY, what most bits should be like (owner: "the knees one was funny, and the floor that walked away"): an infomercial for legs with fourteen knees, sold with total sincerity to somebody who has far too few. The floor quits its job, gets up and walks away, and the people are left hanging over the problem.
- IRONY, the rare extra. Rule: aliens film wild humans. Truth: we never look up from our phones. > A man walks into a lamp post, BONK, and goes on scrolling. Three aliens in explorer hats whisper behind a bush with a camera and a furry microphone: "They feed on the glowing rectangle." "Oh no. His battery died." He looks up for the first time and yells at the sun: "Who left that on?" "Such simple creatures." Bzzt: all the aliens look at their own phones. The whisperer walks off. BONK.
- IRONY. Rule: a man has read the terms and conditions, and that is a catastrophe. Truth: nobody knows what they agreed to. > "Sir! What did we all agree to?" "We belong... to a toaster." It lands on the news desk with a crown on. "Kneel." "And now, the weather. Golden brown." Ding, and the newsreader catches the toast on a plate, as a waiter.
- IRONY. Rule: a game show where you win ten million for sitting alone with your thoughts. Truth: nobody can. > "Easy." A little winged version of himself pops up at his ear: "Remember when you waved back at that guy? He wasn't waving at you." The chair shoots through the roof. "One second! A new record!"
How it is built:
- The wrong rule is clear in the first picture. Then one step further, then one step nobody expected (the topper), usually without words. The best laugh is a picture or a sound right after a line.
- Logic beats weirdness: once legs can have fourteen knees, everything that follows is sensible (fourteen knee pads, stairs, sitting down). The impossible thing has wishes, a job, a bad day. Turn it round at the end.
- The last word of a line is the funny word. Nothing after it.
- The straight face is the joke: the salesman is proud, the narrator admires, the toaster is bored with power.
- Fresh every time: no memes, no slang that will be old in a year, no puns.
- Different in kind from each other: not three bits about phones, not three narrators.
ONE UNIVERSE: now and then (about one episode in three) the channels turn out to be the same world: somebody walks out of one show into another, an advert sells what the news just reported, or everybody meets in the last channel. Plan it from the start, let it pay off as the biggest laugh, and keep every bit funny without it. Every channel is still seen only once, in one piece: people cross over, the remote never goes back. In the other episodes at most a small thing comes back, or nothing.
THE WHOLE: three bits of 10 to 15 seconds, 45 to 60 seconds in all with the television (it takes about 2 seconds per switch). The first picture is seen small on the television and has to be readable there: one figure, one thing about to happen, in the middle. It happens when we arrive, about 0.95 s in. The film ends on the television, typing the first channel again: that is the loop, and the engine does it: end the last bit on its laugh, never on something that has to lead back to the start.`;

export const DIRECTING = `HOW A SHOT IS DIRECTED
- 12 to 16 shots. A shot has one job: a line, a reaction, or a reveal. Reactions are shots of their own.
- Say in "see" what happens, who does it, how big it is in the picture and what the camera does.
- pre = seconds before the first line, gap = between lines, post = after the last one. A laugh needs air: 0.8 to 1.7 after a topper. Everything else is tight (0.1 to 0.3). min = length of a shot without lines.
- whip: [1, 0] blurs sideways over the cut, [0, 1] up or down: when movement carries on into the next shot. Never into a new channel (the remote does that).
- First words of a shot never start before the picture is understood.
- Faces big: at most a third of the shots show whole bodies. Phones are small: the funny thing fills at least a third of the picture, in the middle, between y 250 and 900 (captions sit at y 1010; the channel's card fills the top down to y 300 for its first 3 seconds and then sits in the top left corner, x under 350, y under 190: keep that corner free).
- Everybody moves all the time (the engine breathes for them, you give them acts). The camera always creeps in, or away, and jolts on a hit.
- Hits: s.impact (a frame of pure ink) only on real blows, at most 4 in an episode and never two within a second (flashing). s.burst and s.sparks for the rest. A drawn word for every sound that matters, on the exact moment you hear it.
- THE TELEVISION: the first shot starts small on the set and we are inside after 0.88 s, so its first act lands at .95. The last shot of every channel lives on for about 1.7 s after s.cut, small on the set behind the remote: s.dur includes that, so hang the last joke on s.end(..) and keep everybody acting until s.dur.
- CONTACT: find out where a body really is with where(..) and let the blow land there; what is hit answers (rattle, jump, the camera). s.touch(a, b) only for what is meant to be into each other (somebody on a chair). "passes through" in the notes means exactly that: move them apart.
- The kind of show has to be seen, not only read: a film crew with a camera and a boom, a desk with a banner, a stage with a board.
- The music stops (s.music) for the line or the look that has to land.`;

export const tools = () => `THE ENGINE'S TOOLS. A shot's code is the body of a Python function shot(s). No imports, no files, no underscores names. Everything below is in scope, with math, random, Vector, and noise. Metres, z up, people face -y (us). The camera stands at negative y. t = seconds since the shot began.
TIME: s.dur; s.at('line id', word number = 0) when that word is said; s.end('line id'). Hang every act on these, never on numbers you guessed: the voices decide how long a line is.
CAMERA (once per shot, at the end): s.camera([(t, where, looks at, tilt degrees, ease)], lens, shake=0, hits=[(t, .1 to .4)]). lens 20 wide, 28 normal, 50 close; the picture is upright 9:16, so from 2.7 m with lens 28 a standing person (1.72 tall, eyes at 1.56) fills it, from 1.0 m a face does. Eye height 1.4; low (0.6) makes things mighty.
PEOPLE: a = actor('name', skin=, top=, trim=, pants=, shoes=, hair='short' | 'quiff' | 'messy' | 'curly' | 'bun' | 'bob' | 'long' | 'tufts' (bald on top) | None, hairc=, eyes=1 | 2 | 3, stache=True, tie=colour, nose=.024, bare=True (then towel(a)), smile=[(from, to)]).
- act(a, t, pose, face, loc=(x, y, z), turn=degrees (+ to the right), look=(x, z) -1 to 1, and joints by name: hip torso head shL elL wrL shR elR wrR thL knL ftL thR knR ftR = (x, y, z) degrees). Every call is a key; the engine moves smoothly between keys. Give the same loc and turn again when they stay.
- poses: stand sit slump arms_up shrug hips beg point run. faces: neutral happy smug sad panic scream angry dead shock tired stern closed worried.
- head x + looks down, z + turns to our right; torso x + leans to us. The L arm is on OUR RIGHT. shL x -90 = arm forward, -160 up; shL y -90 / shR y +90 = arm out to the side; elL x -90 bends it up.
- sitting: a seat at height h needs loc z = h - .88 (couch h .52, chair h .48).
- hand(a, 'L' | 'R', from, to, point or function of t, elbow direction) puts a palm exactly somewhere (a cup, a knee, somebody's face). on_head(a, side) is a point on their own head. Whatever is held is held with this.
- walk(a, from, to, p0, p1, face, turn=None, lean=6, arms=True) steps that fit the distance; texting(a, from, to, side) a phone in the hand, returns (phone, light), dim(light, [(t, energy)]); where(a, 'head', (0, -.17, .14), t) = the tip of the nose in the world at t; mic(a, 'R', from, to, where the fist is, colour, at=whose mouth) a microphone that points at a mouth.
- alien('name', hat=True, skin='lime', eyes=3) with antennae and an explorer's hat; safari(a) antennae(a).
- s.talk(a, 'line id') moves their mouth with the voice. Always for whoever is seen speaking.
- beard(a, colour, long) cap(a) foam(a) towel(a) sweat(a, from, to) crowd(n, x0, x1, y, seed, sit=, face=) (a list of people). Anything can be parented: par=a['head'], a['torso'], a['elR'], a['wrR'], a['root'].
MOVING THINGS: move(thing, 'location' | 'rotation' (degrees) | 'scale', [(t, value)], ease 's' | 'line' | 'hold'); jump(thing, [times], height).
PLACES: floor(colour, second colour for tiles, tile size); room(wall, stripe, floor, floor2, width, back (y of the wall), height, skirting); lights('warm' | 'day' | 'office' | 'court' | 'night' | 'show') once per shot; spot(at). Without a room the sky shows: ${SKIES.join(' ')} (set per channel, or per shot with sky).
PROPS: couch(loc, body, cushion, turn) monster_couch (eyes and teeth) lamp(loc, colour) table(loc, w, d, h, colour) chair(loc, turn, colour) frame(loc, w, h, colour, inside) window(loc) plant(loc, size) mug(loc) d = door(loc, colour) (move(d, 'rotation', [(t, (0, 0, 80))]) opens it) clock(loc, hour, minute, size) phone(loc, 'TWO\\nLINES', None, size 1 real, 7 giant, turn) shower(loc) bench(loc) (a judge's) gavel(par) street() (a park path, y -1.2 to 1) tree(loc, size) bush(loc, w, h, seed) lamp_post(loc) (radius .05; rattle(thing, t) shakes it) film_camera(loc, turn, h) boom_mic(from, to) desk(loc, w, h, colour, top, 'NEWS') scoreboard('10', loc, size) paper_hill(loc, w, h) sheets(from, to) pages in the wind confetti(from, to) T_ = toaster(loc, colour) (lids(T_, ..), T_['mouth'] scale z, T_['slices'], T_['crown'], T_['lever']) P = printer(loc) (a face: lids(P, t, open 0..1, look x, z), P['b'] its body, P['page'] slides out) puff(point, size, seed) a cloud, Knees('name') legs with any number of knees.
YOUR OWN PROPS (make the thing the joke is about, with care: at least 5 parts, a clear silhouette): prop(loc, turn) gives an empty to hang parts on; box(centre, size, colour, par, rot) rod(a, b, radius, colour, par, radius 2) ball(centre, radius, colour, par, squash) letters('TEXT', size, colour, loc, (90, 0, 0), par); b = Bag().box(..).cyl(a, b, r0, r1).ball(..).loft([(z, rx, ry, cx, cy), ...]) then b.make('name', m_['colour'], par). A thing with a face gets white eyes with 'void' pupils and lids.
COLOURS: white black gold red teal teal2 orange yellow navy blue green green2 cream brown grey dark brick sand sand2 mint lime sky cyan lemon peach tan pinkc maroon steel hairb hairo hairw glow glowc void beige. Strong colours, dark against light: a white thing on a white wall disappears.
DRAWN ON THE PICTURE (720 x 1280, or near=(x, y, z) a point of the scene): s.word('THWAP!', t, x=, y=, w=width, colour='yellow' | 'red' | 'cyan' | 'green' | 'white', tilt=, dur=, small=True (rounder, quieter), shake=, rise=); s.impact(t, 'bw' | 'yel' | 'red' | 'cy', near=); s.burst(t, near=, r=); s.sparks(t, near=); s.focus(from, to, x, y, strong) lines towards something; s.rush(from, to) things rushing past; s.finder(from, to) what a camera sees (corners, REC, time); s.banner('HEADLINE', from, to, 'BREAKING NEWS') the strip under the news.
SOUND: s.sfx('name', t, gain, pan): boom hit slap crunch snap pop boing whoosh whip creak growl ding bell click tick gasp laugh groan aww boo squeak sniff splash shower rattle stamp typing gavel drumroll tada womp sting crickets scratch steps run door crash buzz vibrate heartbeat printer paper tear gulp siren fall rise wind. s.music(from, to, level) turns the music down to level (0 = silence).
The television, the remote, the static, the channel cards, the captions and the music are added by the engine: never draw them yourself.
CHANNEL LOOKS (lettering and music of a channel, each only once per episode): ${LOOKS.join(', ')}.
VOICES: cast = one description per character: sex, age, accent, what the voice is like (low, thin, gravelly, breathy), who they are, their mood. tone = how this one line is acted. The more exact, the better they act. Write numbers and signs as words. "say" only when a word would be read wrong.`;

export const reference = () => readFileSync(REFERENCE, 'utf8');
