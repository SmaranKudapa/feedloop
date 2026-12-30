/**
 * How a One Million Studios skit is made: what the owner asked for while the first two were made with him (Dec 29 and 30 2026), and the
 * tools they were made with. TEACHING, COMEDY and DIRECTING are the craft, tools() is the engine (scripts/roblox/kit.luau).
 * A channel's taste lives in its own instructions (STARTER_RULES fills them once).
 */
import { REFERENCE, SECONDS, SOUNDS, TONES, TUNES } from '../render/studio/skit.js';

/** Written into a new channel's own rules the first time it gets this engine and has none (formats/lifecycle.ts). The owner edits them on the dashboard. */
export const STARTER_RULES = [
  'Three kinds of videos: simple scripting ideas for beginners, advanced ones for people who already script, and cartoons without any scripting. Try each kind, find out which ones do well, and make more of those. Every skit is animated and recorded inside Roblox Studio and looks like Roblox.',
  'Two characters: Diggy (black suit, metal bucket with blue horns) knows how it works and is a little tired of it; Nooby (yellow, green shirt, red and brown cap) is excited and gets it wrong. Both have the owner\'s own voice.',
  'Show it, don\'t say it: the idea becomes a thing that happens (a RemoteEvent is a pipe you throw messages into). A viewer with the sound off should nearly get it.',
  'Cartoony physics and toon force: stretch, squash, hang in the air before falling, pop-out eyes, long arms, things that swell when something is inside them. Use bounce, elastic and back easing.',
  'Moving parts look right: an arm turns in its shoulder, feet stand on the ground, whatever is held is in a hand.',
  'A scene change is either on purpose or continuous. Best is one unbroken camera that travels.',
  'Simple humor that is understood at once, and a punchline at the end. Nobody explains the joke.',
  'Slightly cinematic light, light music under it, and a sound for everything that moves.',
  'Every word about Roblox is true today, and every line of code on screen works.',
  'Talk like two friends. Short lines, no lecture words, no "in this video".',
  'Nothing cruel, sexual or political, and no real people. Safe for a 10 year old.',
];

export const TEACHING = `HOW A SKIT TEACHES
- ONE idea. The viewer this skit is for (see KIND) understands it, and can say it back afterwards in one sentence.
- Find the machine: what does this idea look like as a real object that DOES it? RemoteEvent = a pipe between two places. Anchored = a part that ignores gravity until you untick it. A loop without a wait = a treadmill that never lets go. leaderstats = a scoreboard the server writes on. The whole skit is that one object, and it behaves exactly like the real thing: what you can do wrong with the code goes wrong with the object. If the object only decorates the words, it is the wrong object.
- Start from something Nooby wants or just did, in his words. Never from a definition. The name of the thing (RemoteEvent, Debounce) is said once, when we already see it.
- Right, then wrong or wrong, then right: Nooby misuses it and the consequence is physical, big and funny. That is the lesson people remember, and usually the punchline.
- Real code is on a card at the top exactly while its thing happens on screen: 2 to 5 cards, one line each, at most 46 characters, each up for at least 1.5 seconds. They come word for word from "program", the complete working scripts, which are checked with Roblox's own API before anything is drawn.
- Nothing about Roblox is guessed. Client and server are never mixed up. If you simplify, it stays true.`;

export const COMEDY = `WHAT IS FUNNY HERE (the owner liked: a coin fountain that pops because the coins were never real, and Nooby hanging in the air until he looks down; Diggy's arm reaching all the way across the stage to knock on the screen; a polite note "1 coin please" and then a gigantic "1,000,000 coins" stuffed into the pipe; Diggy crumpling it without looking; the boxing glove coming back through the pipe and Nooby becoming a star)
- Physical first: the joke is something you see. Words set it up in as few as possible.
- Set up, wait, hit. The wait is half a second of nothing where he notices. Then it goes further than expected.
- Diggy stays calm. Nooby believes in his plan until the last frame.
- Everything has weight and character: a pipe gulps, a sign drops and bounces, the town hops when something heavy lands.
- One running thing that comes back at the end, bigger.
- No memes that will be old in a year, no puns, no "bruh moments", nobody tells the audience it was a joke.`;

export const DIRECTING = `HOW IT IS STAGED
- ${SECONDS.min} to ${SECONDS.max} seconds, best about 30 to 38. 8 to 12 beats. A beat is one thing that happens. 9 to 14 lines, 45 to 85 words.
- The first second already moves, and shows something you want to know more about.
- One unbroken camera. It whips over (0.3 to 0.4 s, easing QD) or rides along with something that travels (follow). Two camera keys at the same second are a hard cut: only when the cut itself is the joke.
- The picture is 13:10 (it sits in the middle of a black upright frame, title or code above it, captions below it). Whoever acts is big: a character about half the height of the picture. Wide pictures only to show how two places belong together, never longer than 2 seconds.
- The stage is 56 wide (x -28 to 28) and 34 deep, ground at fl, a town and trees behind it (z over 18). The audience is at negative z. +x is on the LEFT of the picture. Characters are 5 studs tall and face the audience at yaw 0; yaw 75 turns them to the right of the picture (towards -x), yaw -75 to the left.
- Two places are at least 20 studs apart, so the way between them is a journey.
- Nothing stands still: breathing is automatic, everything else you animate. Every move has a wind-up, a snap and a settle (BK, EL, BO, squash). Things that appear grow out of nothing with EL or drop with BO, never just switch on. Things that leave are thrown, sucked in or pop.
- Contact is exact: a hand touches what it holds, a fist lands where it lands, and what is hit answers in the same frame (squash, hit, hop, puff, sfx).
- Every movement carries on over the border of a beat: the next beat starts where the last one ended (same position, same yaw), or a character jumps.
- Every visible event has a sound on its exact moment. The music goes quiet for the line or look before the punchline.`;

const kinds = Object.entries(SOUNDS).map(([k, v]) => `${k}: ${v}`).join('. ');
export const tools = () => `THE KIT. A skit is Luau: SETUP (runs once: makes the props, camera, sounds, cards; its locals are there in every beat), ALWAYS (runs every frame, before the beat: what is there the whole time) and BEATS (each the body of function(t, n, d) for its seconds). t = seconds since the skit began, always. The timetable below says exactly when every line and word is spoken: use those numbers.
Never use game, workspace, script, Instance, require, task, wait, print, or loops that don't end. Everything you need is already a local: V (Vector3.new) CF (CFrame.new) A (CFrame.Angles, radians) C (Color3.fromRGB) r (degrees to radians) sin cos exp abs pi. fl = the ground's height.
TIME: ez(t, a, b, style, direction) goes 0 to 1 between second a and b. Styles QD (soft) BK (overshoots) EL (springs) BO (bounces) SI (gentle); direction OUT (default), IN, IO. on(t, a, b, in, out) goes up at a and down again at b. squash(t, at, amount, wobble speed, how fast it dies) a wobble after a hit. lp(a, b, q) mixes. cl(x) keeps 0..1. at("r3") the second a line starts, at("r3", 4) its 4th word, fin("r3") its end.
PROPS (make them in SETUP, never in a beat): mk(V(size), C(colour), "block" | "ball" | "cyl", "neon")  a cyl lies along x. put(part, CFrame, V(size)) places it in this frame. WHAT IS NOT PUT IN A FRAME IS NOT THERE, so there is no hiding. rod(part, from, to, thickness) stretches a cyl between two points. part.Color and part.Transparency can change any time. For many of a kind: a table and a for loop.
board(width, height, C(background), "words", C(letters), letter size) returns part, label: a sign whose front faces the audience (100 letter size is 1 stud high). text(label, "...") changes it; <font size="70" color="#9fa3ad">..</font> and \\n work. Emoji don't.
face() in SETUP makes a pair of eyes; putFace(eyes, CF of the surface (looking to -z), half the gap, size, how far they pop out 0..1.2, look x, look y, dizzy) gives any object a face.
CHARACTERS: in every beat you change the tables n (Nooby) and d (Diggy); they start fresh each frame, standing at their home and breathing.
- pos = V(x, fl, z), yaw, lean (+ back, - forward, degrees), tilt (sideways), h and w (1 = normal; squash: h down, w up), rot = a CFrame for tumbling through the air.
- ra la rl ll = right/left arm/leg {swing, out, length, thickness}. swing 90 = straight forward, 180 = straight up, out 90 = straight to the side. length 1.5 reaches further, 13 across the stage. The RIGHT arm is on their own right: on the LEFT of the picture when they face us.
- head = {nod (+ looks up, - looks down), turn, tilt}, neck = studs it stretches, hw and hh = head width and height.
- Nooby only: pop = eyes pop out 0..1, lx ly = where they look, spin = true dizzy, mouth = 0..1 open. gone = true when somebody is away.
- They talk by themselves when a line is said.
- later(function() ... end) runs after they were posed: there hand("n", "R") is the CFrame of a hand, headOf("d") of a head. Put held things there.
- home("n", x, z, yaw) in SETUP: where they stand when a beat doesn't say.
CAMERA (SETUP): cam{{second, x,y,z of the camera, x,y,z it looks at, lens, easing}, ...}: it moves from key to key without a stop. Lens 54 with the camera 12 to 14 studs in front (z about -12.5) and y about 4 shows a character from head to toe; 52 at 9.5 studs is close. follow(from, to, function(t) return V(...) end): between those seconds it rides along beside that point (put a key at both ends).
EFFECTS (SETUP): hit(second, .1 to 1) shakes the camera; puff(second, x, y, z, size .3 to 1.5, seconds, true = a ball instead of along the ground); hop(second, height) the whole town hops, only for the heaviest hit.
SOUND (SETUP): sfx(second, "name", loudness 1 = normal, arg). ${kinds}. quiet(from, to, 0) stops the music.
CODE CARDS (SETUP): card(from, to, "RemoteEvent:FireServer(1)", "LocalScript"): the line and which script it is in.
The title, the captions, the voices and the music are added by the engine: never build them.
The set: a blue stage (x -28..28, z -15..19, top at fl), a yellow fence at z 18.5, houses and trees behind it. Keep what you build between z -6 and z 8.`;

export const reference = () => JSON.stringify({ ...REFERENCE, setup: undefined, always: undefined, beats: undefined }) + `\n---- SETUP\n${REFERENCE.setup}\n---- ALWAYS\n${REFERENCE.always}\n${REFERENCE.beats.map((b) => `---- BEAT ${b.id} (${b.from} to ${b.to})\n${b.code}`).join('\n')}`;
export const VOICES = `THE VOICES (the owner's own voice, cloned; it copies the mood of a recording, so pick the right one):
- Diggy (who "d"): ${TONES.d.join(', ')}. Nooby (who "n"): ${TONES.n.join(', ')}.
- Lines of one or two words come out badly, so they are real recordings: only "What?" (tone real:what), "What?!" (real:what2), "Huh?" (real:huh), "Ow." (real:ow), "Yes! Let's go!" (real:yes), all Nooby. Every other line has at least 3 words. Laughs, "oof" and screams are sounds (nooby_...), not lines.
- At most 14 words a line. Roblox names as they are written (RemoteEvent, task.wait).
- gap = silence before the line in seconds: .15 to .35 when they just talk, .6 to 2.5 when something has to happen first. The things people see need time: the reference has 24 seconds of talking and silence for its 33 seconds.
Tunes: ${TUNES.join(', ')} (tiptoe for sneaky ones).`;
