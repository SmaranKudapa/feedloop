/**
 * How an episode of comic TV is made: what the owner asked for while the first ones were made with him (Dec 29 2026), and the tools they were made with.
 * COMEDY and DIRECTING are the craft, TOOLS is the engine (scripts/toon/stage.py). A channel's taste lives in its own instructions (STARTER_RULES fills them once).
 */
import { readFileSync } from 'node:fs';
import { LOOKS, REFERENCE, SKIES } from '../render/toon/film.js';

/** Written into a new channel's own rules the first time it gets this engine and has none (formats/lifecycle.ts). The owner edits them on the dashboard. */
export const STARTER_RULES = [
  'Every video flips through 2 to 4 TV channels from other dimensions (3 is right). Each channel is a different kind of show.',
  'Between two channels there is always a burst of static, and every channel shows its number and name in its own lettering.',
  'Actual humor first, absurdity second. Every joke starts from something everybody has lived through. The absurd part is how seriously television takes it.',
  'Never random. If a thing is only weird and there is no reason to laugh, it goes.',
  'The first second stops the scroll: something loud, physical and instantly readable is already happening.',
  'Everybody in it is completely serious. Nobody winks, nobody explains the joke, nobody says that something is weird.',
  'Few words. Short lines, and a pause before the funny one.',
  'The channels secretly connect: something from an early channel comes back in a later one, and the last moment leads into the first so the video loops.',
  'Every character has a voice of their own that fits them. Voices act; they never just read.',
  'Colourful comic look with drawn sound words, impact frames and cinematic light. Movement carries on over every cut.',
  'Nothing cruel, sexual, political or about real people. No brands. Safe for a 13 year old.',
];

export const COMEDY = `WHAT IS FUNNY HERE (owner, Dec 29 2026: "cut down slightly on the absurdism and use actual humor")
A bit is ONE ordinary problem told as ONE kind of television, played dead straight. The viewer thinks "oh no, that is my dad / my printer / me" and laughs at being caught. Test: can you say the true thing behind it in one plain sentence that starts with "You know how..."? If not, it is only weird: throw it away.
What worked:
- "You know how dads slap their knees and say welp, and then leave two hours later." > a hushed nature documentary: "He has slapped both knees." "This means he is leaving." (He sits back down.) "Two hours later, he has reached the door." "Experts call this... halfway." Then: OH! ONE MORE THING!
- "You know how the printer only fails when you are late, and wants colour for a black page." > an infomercial for the printer that can smell fear. "I'm out of cyan." "But it's black and white!" "Cyan." Then it prints a page that says NO. In cyan.
- "You know how people text on my way from the shower." > a murder trial for it. "Where were you?" "In the shower." GASP. "Where is the jury?" "Five minutes away." Cut to five jurors in five showers, all texting OMW.
How it is built:
- Set up in one line, turn in the next, then one step further than anybody expected (the topper), usually without words. Three beats, then leave. The best laugh is a picture or a sound right after a line, not the line.
- The last word of a line is the funny word. Nothing after it. A pause before it ("Experts call this... halfway.").
- Be exact: cyan, not ink. Both knees, not his legs. Five minutes, not soon.
- The straight face is the joke: the narrator admires, the judge is disgusted, the printer is bored. The people inside are really suffering.
- A small thing treated as huge, or a huge thing treated as nothing. Never both in one bit.
- Fresh every time: not a joke people have seen a hundred times on the internet, no memes, no slang that will be old in a year, no puns, no "sus".
- Different in kind from each other: not three bits about work, not three narrators.
THE WHOLE: three bits of 9 to 16 seconds, 30 to 42 seconds in all. The strongest hook is first and its first second is an action (a slap, a slam, a scream, a door flying open), not somebody starting to talk. The last bit ends a hair before an action that the first frame finishes (a judge says "Welp." and lifts her hands over her knees > THWAP). One thing from bit one or two walks through bit three.`;

export const DIRECTING = `HOW A SHOT IS DIRECTED
- 12 to 16 shots. A shot has one job: a line, a reaction, or a reveal. Reactions are shots of their own.
- Say in "see" what happens, who does it, how big it is in the picture and what the camera does.
- pre = seconds before the first line, gap = between lines, post = after the last one. A laugh needs air: 0.8 to 1.7 after a topper. Everything else is tight (0.1 to 0.3). min = length of a shot without lines.
- whip: [1, 0] blurs sideways over the cut, [0, 1] up or down: when movement carries on into the next shot. Never into a new channel (static does that).
- First words of a shot never start before the picture is understood.
- Faces big: at most a third of the shots show whole bodies. Phones are small: the funny thing fills at least a third of the picture, in the middle, between y 250 and 900 (captions sit at y 1010, the name card at the top during a channel's first 2 seconds).
- Everybody moves all the time (the engine breathes for them, you give them acts). The camera always creeps in, or away, and jolts on a hit.
- Hits: s.impact (a frame of pure ink) only on real blows, at most 3 in an episode and never two within a second (flashing). s.burst and s.sparks for the rest. A drawn word for every sound that matters, on the exact moment you hear it.
- The music stops (s.music) for the line or the look that has to land.`;

export const tools = () => `THE ENGINE'S TOOLS. A shot's code is the body of a Python function shot(s). No imports, no files, no underscores names. Everything below is in scope, with math, random, Vector, and noise. Metres, z up, people face -y (us). The camera stands at negative y. t = seconds since the shot began.
TIME: s.dur; s.at('line id', word number = 0) when that word is said; s.end('line id'). Hang every act on these, never on numbers you guessed: the voices decide how long a line is.
CAMERA (once per shot, at the end): s.camera([(t, where, looks at, tilt degrees, ease)], lens, shake=0, hits=[(t, .1 to .4)]). lens 20 wide, 28 normal, 50 close; the picture is upright 9:16, so from 2.7 m with lens 28 a standing person (1.72 tall, eyes at 1.56) fills it, from 1.0 m a face does. Eye height 1.4; low (0.6) makes things mighty.
PEOPLE: a = actor('name', skin=, top=, trim=, pants=, shoes=, hair='bowl' | 'quiff' | 'bun' | 'tufts' (bald on top) | 'bob' | None, hairc=, eyes=1 | 2 | 3, stache=True, tie=colour, nose=.024, bare=True (then towel(a)), smile=[(from, to)]).
- act(a, t, pose, face, loc=(x, y, z), turn=degrees (+ to the right), look=(x, z) -1 to 1, hair=0..1 lifts a bob, and joints by name: hip torso head shL elL wrL shR elR wrR thL knL ftL thR knR ftR = (x, y, z) degrees). Every call is a key; the engine moves smoothly between keys. Give the same loc and turn again when they stay.
- poses: stand sit slump arms_up shrug hips beg point run. faces: neutral happy smug sad panic scream angry dead shock tired stern closed worried.
- head x + looks down, z + turns to our right; torso x + leans to us. The L arm is on OUR RIGHT. shL x -90 = arm forward, -160 up; shL y -90 / shR y +90 = arm out to the side; elL x -90 bends it up.
- sitting: a seat at height h needs loc z = h - .88 (couch h .52, chair h .48).
- hand(a, 'L' | 'R', from, to, point or function of t, elbow direction) puts a palm exactly somewhere (a cup, a knee, somebody's face). on_head(a, side) is a point on their own head. Whatever is held is held with this.
- s.talk(a, 'line id') moves their mouth with the voice. Always for whoever is seen speaking.
- beard(a, colour, long) cap(a) foam(a) towel(a) sweat(a, from, to) crowd(n, x0, x1, y, seed, sit=, face=) (a list of people). Anything can be parented: par=a['head'], a['torso'], a['elR'], a['wrR'], a['root'].
MOVING THINGS: move(thing, 'location' | 'rotation' (degrees) | 'scale', [(t, value)], ease 's' | 'line' | 'hold'); jump(thing, [times], height).
PLACES: floor(colour, second colour for tiles, tile size); room(wall, stripe, floor, floor2, width, back (y of the wall), height, skirting); lights('warm' | 'day' | 'office' | 'court' | 'night' | 'show') once per shot; spot(at). Without a room the sky shows: ${SKIES.join(' ')} (set per channel, or per shot with sky).
PROPS: couch(loc, body, cushion, turn) monster_couch (eyes and teeth) lamp(loc, colour) table(loc, w, d, h, colour) chair(loc, turn, colour) frame(loc, w, h, colour, inside) window(loc) plant(loc, size) mug(loc) d = door(loc, colour) (move(d, 'rotation', [(t, (0, 0, 80))]) opens it) clock(loc, hour, minute, size) phone(loc, 'TWO\\nLINES', None, size 1 real, 7 giant, turn) shower(loc) bench(loc) (a judge's) gavel(par) P = printer(loc) (a face: lids(P, t, open 0..1, look x, z), P['b'] its body, P['page'] slides out) puff(point, size, seed) a cloud, Knees('name') legs with any number of knees.
YOUR OWN PROPS (make the thing the joke is about, with care: at least 5 parts, a clear silhouette): prop(loc, turn) gives an empty to hang parts on; box(centre, size, colour, par, rot) rod(a, b, radius, colour, par, radius 2) ball(centre, radius, colour, par, squash) letters('TEXT', size, colour, loc, (90, 0, 0), par); b = Bag().box(..).cyl(a, b, r0, r1).ball(..).loft([(z, rx, ry, cx, cy), ...]) then b.make('name', m_['colour'], par). A thing with a face gets white eyes with 'void' pupils and lids.
COLOURS: white black gold red teal teal2 orange yellow navy blue green green2 cream brown grey dark brick sand sand2 mint lime sky cyan lemon peach tan pinkc maroon steel hairb hairo hairw glow glowc void beige. Strong colours, dark against light: a white thing on a white wall disappears.
DRAWN ON THE PICTURE (720 x 1280, or near=(x, y, z) a point of the scene): s.word('THWAP!', t, x=, y=, w=width, colour='yellow' | 'red' | 'cyan' | 'green' | 'white', tilt=, dur=, small=True (rounder, quieter), shake=, rise=); s.impact(t, 'bw' | 'yel' | 'red' | 'cy', near=); s.burst(t, near=, r=); s.sparks(t, near=); s.focus(from, to, x, y, strong) lines towards something; s.rush(from, to) things rushing past.
SOUND: s.sfx('name', t, gain, pan): boom hit slap crunch snap pop boing whoosh whip creak growl ding bell click tick gasp laugh groan aww boo squeak sniff splash shower rattle stamp typing gavel drumroll tada womp sting crickets scratch steps run door crash buzz vibrate heartbeat printer paper tear gulp siren fall rise wind. s.music(from, to, level) turns the music down to level (0 = silence).
The static, the name cards, the captions and the music are added by the engine: never draw them yourself.
CHANNEL LOOKS (lettering and music of a channel, each only once per episode): ${LOOKS.join(', ')}.
VOICES: cast = one description per character: sex, age, accent, what the voice is like (low, thin, gravelly, breathy), who they are, their mood. tone = how this one line is acted. The more exact, the better they act. Write numbers and signs as words. "say" only when a word would be read wrong.`;

export const reference = () => readFileSync(REFERENCE, 'utf8');
