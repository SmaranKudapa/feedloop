import { humorText } from './render/news/humor.js';
import { STARTER_RULES } from './katha/craft.js';
import type { Film } from './render/katha/film.js';
import { STARTER_RULES as TOON_RULES } from './toon/craft.js';
import type { Episode } from './render/toon/film.js';
import type { Edit } from './clips/edit.js';
import type { SimSpec } from './render/types.js';

/**
 * Engine families (owner, Dec 8 2026: "Feedloop is a dashboard and backend manager; each channel is heavily
 * customizable"). A family is a kind of video ENGINE: what it can draw, how its plans are shaped, what its
 * last frame looks like. Everything here is a fact about the engine, never a taste: a channel's taste
 * (minimal text, no random events, mascot, colours...) lives in that channel's own instructions
 * (worker/src/instructions.ts), and a format's specifics live in its guide/design (formats/index.ts).
 *
 * Adding a family (e.g. Guru Tales' story engine): add an entry here; channels in that family then get its
 * notes in every agent's instructions, and nothing from the other families.
 */
/** How a story is told, for the ideator and the script editor (story family; what stories a channel tells is its own rules). */
export const STORY_CRAFT = `HOW A STORY IS TOLD (owner, Dec 24 2026):
- CONTEXT FIRST. The viewer has never heard of any of this. After the opening line, the next two beats must make plain, in words: WHERE we are, WHO the hero is (one plain fact: "Krishna was God, born as a cowherd boy"), WHAT is wrong and who it hurts. Only then does anyone act.
- Every big action has its reason said just before it: "the river was still poison, SO he jumped in". Never show someone doing something the viewer can't explain.
- Every time the place changes, the words say so ("under the water", "on the bank"), and the picture shows that place, not the last one. A fight in a river happens in the river.
- Never start with "he" or "she" for someone not yet introduced, and never bring in a new face without saying who they are ("his father", "Kaliya's wife").
- One person wants one thing, and something is in the way. Every beat changes that: it gets worse, it turns, or it is settled. If a beat could be cut and nobody would miss it, cut it.
- Beats are joined by BUT or SO, never by "and then". Something happens, SO they do this, BUT that goes wrong. A list of events is not a story.
- Never raise a danger and solve it in the same breath ("they fell lifeless; with one look he brought them back"). Let the worst moment last a full beat of its own, just before the turn.
- Say who someone is to the hero the first time ("his father Nanda"), and name at most three people besides the hero. Everyone else is "a king", "her brother".
- Each beat is ONE picture that can be drawn: someone doing something to something, somewhere. No beat that only explains, sums up or praises. A fact the story needs is told inside an action.
- Spoken words: short, plain, uneven sentences a person would really say. Concrete things (the bank, the coils, a ring) instead of ideas (destiny, power, devotion). No stock lines ("little did he know", "from that day on", "a true hero").
- ONE LISTEN (owner, Dec 24 2026: "anyone can understand without having to pause and rewatch"). Every line is clear the first time it is heard, by a twelve-year-old who knows nothing about Hinduism. Say things in the order they happened. Everyday words only: a word from the tradition is swapped for a plain one ("demon", "holy man") or explained in the same breath. Always clear who "he", "she" or "it" is; if two people could be meant, say the name. No riddles, no poetic wording, no hints that only pay off later.
- Sentences average 6 to 9 words and never pass 14. One idea each. A pause is worth more than another fact.
- The light turns with the story: change the mood (and time of day) at the worst moment and again at the climax, never one mood all through.
- What the title promises is seen in the very first beat and is the biggest moment again at the climax, larger and longer than anything around it.
- After the climax: one beat for what changed, one for what it means, tied to something we just saw. No list of extra facts at the end.`;

export interface FamilyReview {
  lastFrame: string; // what the final frame is (so an intended ending is never flagged)
  sense: string; // the "it makes sense" check
  notRandom?: string; // things that look like events but are the engine working as designed
  text: string; // what text this engine draws on screen (the channel's rules decide how much is wanted)
  extra?: string; // anything else the reviewer must treat as by design
  script?: string; // what is said and planned to be seen, shot by shot, for videos told in words
}
export interface Family {
  id: string;
  label: string;
  about: string; // one line, for picking a channel's family and for the dashboard
  vaultGroup?: string; // vault/Families/<group>/ notes are read by channels in this family
  ideator: string; // how plans for this engine are shaped and what it draws
  ownLength?: boolean; // its format guide sets the length, so the ideator is not told the shared 55 s cap (instructions.ts)
  formatLab?: string; // what a new format in this family is
  /** House rules a brand-new channel starts with when it gets this engine and has none of its own (formats/lifecycle.ts); from then on they are the owner's. */
  starterRules?: string[];
  review: (spec: SimSpec, o: { leaderboard: boolean }) => FamilyReview;
}

const PLAN_FIELDS_SIM = `- The plan is a spec for a 2D simulation engine: competitors (labels max 10 characters, distinct hex colours that read on the background), palette, params, sound and the format's custom knobs.
- twist: this engine's mid-video twist feature is switched off: always kind "none" with banner "".
- endCard: a short question for the comments; it goes in the CAPTION, not on screen. sound.root: MIDI 55-72.`;

/** Fun Sims creative formats: what their last frame is (formats/index.ts has each one's full design). */
const CREATIVE_END: Record<string, string> = {
  picture_drop: 'the full jar showing the finished hidden picture, with "IT WAS" and the answer in big letters where the hook was',
  escape_multiply: 'a dimmed, nearly empty arena (every ball flew off screen when the last ring broke) with "ESCAPED WITH" and "N BALLS" where the hook was',
  melody_web: 'the finished string-art pattern on the ring, with "THE SONG WAS" and the song title where the hook was',
  sync_wave: 'every ball lined up on the top line, with "100%" and "IN SYNC" where the hook was',
};

/** Crush Labs: looks differ per video (render/crush-look.ts), in every format, invented ones included. */
const CRUSH_LOOKS = 'Every video has its own look on purpose: its colour theme (near-black, deep blue, red, green, purple, pink, gold, grey, light blue, sunset or cream), a faint still backdrop (plain glow, grid, dots, rays, stars, circles or stripes), its ball finish (glossy, hollow bubble (small balls: just a darker centre), dark outline, white core or two-tone) and its ring or wall style (thin, thick, double, dashed or studded). Never flag a look for differing from other videos.';

/** Crush Labs concepts (render/crush-scene.ts): own world, rule and ending; their format design says what those are. */
const CONCEPT_REVIEW: FamilyReview = {
  lastFrame: 'the end of the run, with the final count grown and glowing under the action (no end card)',
  sense: 'what happens follows the rule in the format\'s design from start to finish, balls or blocks are destroyed only where something visibly crushes or hits them, and the final count answers the title\'s question',
  notRandom: 'Machines moving on their rhythm and the format\'s own fixed rule are the engine, not twists.',
  text: 'one live counter under the action, plus a hero tagline in hero videos',
  extra: CRUSH_LOOKS,
};

export const FAMILIES: Record<string, Family> = {
  'physics-sim': {
    id: 'physics-sim', label: '2D physics sims', vaultGroup: 'Sims',
    about: '2D physics simulations: creative satisfying sims (hidden pictures, escapes that multiply, song string art, orbits that line up) plus races, stat fights, songs and "will it fit" puzzles (Fun Sims)',
    ideator: `${PLAN_FIELDS_SIM}
- The engine draws the hook at the top of the screen (max 8 words; wrap 1-2 words in *asterisks* to colour them), the competitors with their labels, and the answer at the end. Data showdown, Elimination race and String battle end on a full leaderboard of every competitor's place and value: the engine draws it, and it is the answer.
- Country formats: real country names (short form, max 12 characters) and correct ISO codes; never logos or brands.
- Creative formats (Hidden picture, Escape & multiply, Song string art, Line them up) have NO competitors (competitors: []), no countries and no stats: the payoff is the guess (the picture, the song) or the wait (the count, the moment they line up). The engine draws the hook at the top, at most one big live counter under the arena, and the answer replacing the hook at the end.`,
    formatLab: 'A format here is a 2D physics simulation (planck.js) built on the engine contract below: either a creative satisfying sim with no competitors and a payoff viewers guess or wait for (a hidden picture, a count, a song, a moment), or a contest between competitors. Data available: public-domain melodies, countries with stats, country outlines.',
    review: (spec, o) => ({
      lastFrame: CREATIVE_END[spec.template] ?? `the end card${o.leaderboard ? ': the final leaderboard' : ''}`,
      sense: CREATIVE_END[spec.template] ? 'what happens matches the hook and the format; the payoff lands (the picture is recognisable, the count or song is right, the balls line up) and the answer at the end matches the plan' : 'what happens matches the hook; the result is clear and consistent with the plan and data; the end card names the right answer',
      text: CREATIVE_END[spec.template] ? 'the hook, at most one big live counter under the arena, and the answer that replaces the hook at the end (there are no competitors or labels in this format)' : `the hook, competitor labels, small counters and the answer${o.leaderboard ? ' (here the answer is the final leaderboard)' : ''}`,
      extra: o.leaderboard ? 'The ending is the owner\'s choice: the winner for a moment, then a FULL LEADERBOARD listing every competitor\'s final place, flag, name and value, shown for a quick 1.5 s at the very end (short on purpose; never flag it as too brief). That leaderboard is the answer, not extra text: never call it too much text, a wall of text, subtitles or a dragged-out ending.' : undefined,
    }),
  },
  'crush-sim': {
    id: 'crush-sim', label: 'Crusher sims', vaultGroup: 'Sims',
    about: 'crushing and smashing sims: balls in a round arena with a steel machine that multiplies them until it explodes, plus other ideas about crushing (a gauntlet of crushers, smashing down through blocks) (Crush Labs)',
    ideator: `${PLAN_FIELDS_SIM}
- This engine draws NO hook on screen and no end card: the hook is only the idea for the title. It draws its own look, different in every video (palette is ignored), a counter under the action, and in hero videos one tagline line.
- Two kinds of formats: CRUSHERS (a machine in the round arena; balls multiply until it explodes) and CONCEPTS (their own world, rule and ending; no arena, no explosion). Titles and captions only promise what that format does.`,
    formatLab: `Two kinds of formats:
- CONCEPT (kind "new_concept"): a NEW KIND of video about crushing, smashing, squeezing or breaking, in the same drawing style but with its own world, rule and ending: not balls multiplying in a ring until it explodes. Think of one simple rule viewers get in a second and a number or outcome they guess and wait for (examples of the size of idea, already built: 100 balls falling through a gauntlet of crushers, a ball smashing down through floors). Vary what matters: what gets crushed, the shape of the world (shaft, belt, tower, tank, maze), whether the count goes up or down, what the end is.
- CRUSHER: one ball in a round arena, a steel machine that squeezes balls on a rhythm, each crushed ball pops into more balls, the arena fills and explodes. "new_engine" = a new crushing MACHINE (shape or motion); "variant" = an existing crusher with fixed custom knobs.
No competitors; optional hero ball + tagline.`,
    review: (spec) => {
      const survival = spec.template === 'last_color_standing', team = spec.template === 'team_crush';
      return {
        lastFrame: survival ? 'the last colour standing: its count glows and grows under the arena'
          : team ? 'just after the explosion: the arena is (nearly) empty because everything flew off screen; under it the winning colour\'s count has grown and glows, the others are dimmed'
            : 'just after the explosion: the arena is (nearly) empty because everything flew off screen, the final count stays under it',
        sense: survival ? 'balls are crushed only where the machine squeezes them and then vanish (nothing multiplies in this mode), colours get wiped out, and the last colour left wins (no explosion in this mode)'
          : team ? 'balls are crushed only where the machine squeezes them and pop into more balls of THEIR OWN colour, the colours race, and when the arena is packed it explodes; the biggest count wins'
            : 'balls get crushed only where the machine squeezes them, crushes multiply the balls, the arena fills up past full and then explodes',
        notRandom: 'The machine moving on its rhythm, crushes multiplying balls, and the ring bulging and reddening as it overfills are the engine, not twists.',
        text: team || survival ? 'one live count per colour under the arena' : 'one live counter under the arena, plus a hero tagline in hero videos',
        extra: CRUSH_LOOKS,
      };
    },
  },
  'math-duel': {
    id: 'math-duel', label: 'Math ball fights', vaultGroup: 'Sims',
    about: 'math balls (functions, constants, operators) battle with abilities based on what they do in math (Math War)',
    ideator: `${PLAN_FIELDS_SIM}
- This engine draws NO hook on screen: the hook is only the idea for the title. Fighters come from the saved roster (custom.fighters); competitors are filled in from them. It draws its own house style (palette is ignored).`,
    formatLab: 'Math War\'s four formats are fixed; the Format Lab does not invent formats for this family.',
    review: (spec) => {
      const tourney = spec.template === 'math_tournament';
      return {
        lastFrame: tourney ? 'the tournament bracket with this match\'s winner moving on' : `the winner screen: the winning ball, "WINS" and its win-loss RECORD${spec.template === 'math_boss' ? '; if the challengers won, all of them side by side (knocked-out ones too: they share the win), "TEAM WINS" and a RECORD under each' : ''}`,
        sense: (Number((spec.custom as any)?.season) >= 2 ? 'each ball has exactly ONE attack, which it repeats (by design), and ' : '') + 'each ball\'s moves visibly fit its math idea (a graph move is the ball\'s own function, possibly negated, flipped, stretched or shifted to reach the enemy: that is correct, never a bug; graphs have no equation label on purpose), hits lower HP, and the winner shown at the end is the ball still standing' + (spec.template === 'math_boss' ? ' (or the whole team of challengers when the boss is out)' : ''),
        notRandom: 'The balls\' own moves are NOT random events: teleports, shrinking ε-zones, pulls and pushes, growing or shrinking balls, walls, minions, orbiting satellites, shields, beams and graph attacks are all abilities of the ball that casts them, and its move name shows when it fires.',
        text: `the fighter header${tourney ? ' with the stage chip' : ''} (icons, names, VS), HP bars with "hp/max" and short move explanations above them, attack-name chips above a ball while it casts, damage numbers, "FIGHT!" at the start and the winner screen with the record. There is no hook text on screen${Number((spec.custom as any)?.season) >= 2 ? '. Symbols are right on the balls, but a TITLE or CAPTION with a math symbol instead of words is a blocker (fix_in: plan)' : ''}`,
      };
    },
  },
  toon: {
    id: 'toon', label: 'Comic TV', vaultGroup: 'Comic TV',
    about: 'comedy shorts that zap through made-up TV channels: a real-looking television and a remote between them, and everything on its screen in a comic-book 3D look with drawn sound words and acted character voices',
    starterRules: TOON_RULES, ownLength: true,
    ideator: `- The plan is an episode (custom.toon) that the episode planner writes: bits, a script, voices described in words, and staging code for every shot (worker/src/toon/). competitors, palette, params, twist and sound are ignored.
- The engine stages people, sets and props in 3D, inks and colours them like a comic, speaks every line with the voice described for that character, moves mouths with it, writes the captions, shows the television, the hand with the remote, the typed number and static at every channel change, keeps a card (Channel, number, kind of show) on the picture, and gives each channel its own music and lettering.`,
    formatLab: 'This family has one fixed format; the Format Lab does not invent formats for it.',
    review: (spec) => {
      const e = (spec.custom as any)?.toon as Episode | undefined, line = (id: string) => { const l = e?.lines.find((x) => x.id === id); return l ? `${l.who}: "${l.text}"` : id; };
      return {
        lastFrame: 'the television in the dark living room with static on it, after the remote typed the first channel again: the video loops into its first frame, the same television (no end card, no fade)',
        sense: 'every channel is a world with one absurd rule that is clear from the first picture, and a teenager who has never seen the channel gets each joke at once; it is instantly clear what kind of show it is; the funny thing is big and readable in the picture when it is supposed to land; people sit on seats, hold what they hold, and stand on the ground; nobody is cut off or hidden behind letters, nobody passes through a thing or another person, and blows land where they are drawn. It has to be FUNNY: an episode where fewer than two of the three channels would make a stranger laugh is a blocker (fix_in: plan), and so is a joke that is only random (impossible is fine, without any logic is not; a joke never needs a message)',
        notRandom: 'Jumping from one show to a completely different one is the format, and a character or thing from an earlier channel turning up in a later one is a planned callback. A channel may be pure absurdity without any message (something impossible happens to an ordinary thing by its own clear logic), and sometimes the channels turn out to be one universe and their characters meet. Worlds that are the opposite of ours, aliens, and toasters, printers or sofas that talk are the point; the hand with the remote is green on purpose.',
        text: 'yellow caption boxes with the spoken words (2 to 5 at a time), one card per channel (Channel, number, kind of show) that is large first and then stays in the top left corner, green digits on the television while the remote types, viewfinder marks (REC and a time), news headlines on a strip, drawn sound words, and words that belong to the scene (a text message, a sign, a page)',
        extra: `The channels, in order: ${(e?.channels ?? []).map((c) => `Channel ${c.no} ${c.name}${c.premise ? ` (${c.premise})` : ''}`).join('; ')}. The style is flat, inked and dotted on purpose.`,
        script: (e?.shots ?? []).map((s) => `${s.id} (Channel ${s.ch}): ${s.see ?? ''}${s.say?.length ? ` | ${s.say.map(line).join(' ')}` : ''}`).join('\n'),
      };
    },
  },
  katha: {
    id: 'katha', label: 'Katha films', vaultGroup: 'Katha films',
    about: 'wordless one-minute films of old Indian tales (Ramayana, Mahabharata, Puranas): bold 2D drawings, a moving camera, drawn sound words, impact frames, South Indian drums, NO narrator (the style of the film Hanuman\'s Leap)',
    starterRules: STARTER_RULES,
    ownLength: true,
    ideator: `- The plan is a film (custom.katha) that the film planner writes: a tale, a storyboard on the beat grid, designs, and drawing code for every shot (worker/src/katha/). competitors, palette, params, twist and sound are ignored.
- The engine draws characters who breathe and keep acting through every cut, hands with a clear palm and back, fists that close round what they hold, a camera in a world with one horizon, hand-cut lettering, impact frames and the colour grade, and it composes the music: one steady drum groove, a melody in the drums' rhythm, hits on the impacts and the urumi groan on the big moments. It has no voice.`,
    formatLab: 'This family has one fixed format; the Format Lab does not invent formats for it.',
    review: (spec) => {
      const f = (spec.custom as any)?.katha as Film | undefined, sec = (b: number) => ((b * (f?.beatFrames ?? 12)) / 30).toFixed(1);
      return {
        lastFrame: 'the end of the last shot, fading to black: a dark last frame is the ending, not a fault',
        sense: 'somebody with the sound off who has never heard the tale can follow who wants what, what is in the way and how it ends; every shot shows one clear event; nobody is drawn wrong: arms bend like arms, necks are there, palms and backs of hands are right, heads fit bodies, a strong body is strong all over; whatever somebody holds is really gripped and nothing floats beside a hand; people, buildings and islands stand on something, and the sea or ground carries on to one horizon; in a group every face can be seen; poses are big and open; Hanuman is happy, never angry and never clenching his teeth; no two shots in a row look the same, and big places with small figures alternate with close pictures; the drawings made for this film are as finished as the characters (outline, shadow side, detail)',
        notRandom: 'Flying rocks, petals, embers, confetti, rays, rings and speed lines belong to what happens in the shot. A few frames in black, white and red are an impact frame.',
        text: 'the title over the first shot, names of characters as big letters in the picture, and drawn sound words; no narration and no captions, on purpose',
        extra: 'Everything in the picture was drawn for this film by its plan, so every drawing, staging, camera or colour problem is fix_in "plan": say which shot (by its id) and what exactly is wrong. The music plays on one steady beat and was measured, so never guess about it.',
        script: f?.shots?.map((s, i) => `${s.id} (${sec(s.at)} to ${sec(f.shots[i + 1]?.at ?? f.beats)} s${f.impacts.includes(s.at) ? ', starts on an impact frame' : ''}): ${s.see ?? ''}`).join('\n'),
      };
    },
  },
  story: {
    id: 'story', label: 'Animated stories', vaultGroup: 'Stories',
    about: 'narrated 2D animated stories with saved, rigged characters that act, clean camera shots, and one narrator voice (Guru Tales)',
    ideator: `- The plan is a narrated SCRIPT for an animation engine: custom.story = {title, beats[]} (see STORY VOCABULARY), plus custom.newCharacters when a character must be designed, custom.newAssets when the story needs any other thing the engine and the STORY LIBRARY don't have yet (a weapon or object, a prop, a place, a colour mood, a pose, an animation, a crowd), and custom.series for a multi-part story. Everything designed is saved to the channel's library and reused by later videos. competitors: []. palette, params, twist and sound are ignored (send defaults).
- Length: the NARRATION sets the video length, not durationSec (ignore the 55 s cap): 7-12 beats, 35-50 s of narration (about 85-120 spoken words in all, at the narrator's pace), so the whole video stays under 60 seconds. A beat lasts exactly as long as its narration; one beat = one picture (the engine cuts once inside a long beat, from the wide picture to the person it is about, so leave the shot wide when the setting matters).
- The engine draws: characters only from the CHARACTERS list (or ones you design), at most 5 in a beat, standing on the ground in the order of their positions (the people who matter in the scene in front, the others of a group of 4+ in a second row behind them), with a held pose, an expression and timed acts that land on a word of the narration; a camera with the beat's clean shot; the scene and mood; up to 3 screen effects, props, one story event and at most one text card per beat. The narrator reads every "say", except a beat with a speaker: that beat is the character's own line, in first person (only the words they say, no "she said"; keep it short and put the narration around it in its own beats). A FEMALE character's line is spoken in the channel's female voice; any other speaker's line is read by the narrator. The speaker's lips move; when the narrator only quotes someone, set speaking: true on them instead.
- Keep it clean and easy to follow (owner, Dec 14 2026): acts only where the narration gives a reason, landing on the word they illustrate (no acting to fill time); a few clean shots (establish a new place, then wide, two, medium, close); everyone who matters stands side by side on the ground, never hidden behind anyone. Close and medium shots show only the focus character. Every setting makes sense: a warrior in his chariot is a chariot prop at his position with riders [warrior, charioteer] (they stand in it), props stand behind people, held objects are a sensible size, nothing floats without a reason.
- Only what really happened (owner, Dec 15 2026): who is where, who rides what, who holds what and who does what must match the source text, beat by beat. Picture each moment as the text tells it before planning it (Krishna is Arjun's charioteer, so in the war he is in Arjun's chariot, not on the ground beside it). Nobody appears in a place they were not, and nobody does what the story does not say. When unsure, show less.
- Signature objects (bow, mace, flute, trident) are in hand only in scenes that call for them: a battle, the moment the object is used or named, or an image it defines (set cast armed: true). The engine draws them only in the beats whose plan arms the character: armed: true, a bow drawn or shot, a weapon raised or thrown, or an arrow, discus or lightning they send. A fight, a strike or a battlefield alone arms nobody (a strike without armed is a bare-handed blow), so set armed in every beat of a scene where they hold it. In a court, a conversation, a prayer or a journey hands are free.
- A strike connects: the attacker steps in, the hand or weapon meets the one named in the act's "to", and they step back to their mark.
- An arrow that hits stays lodged in the body, for the rest of the beat and in every later beat (no blood). Set cast "arrow": false in the first beat where it is gone (healed, pulled out, or the story goes back to an earlier time), and "arrow": true when a later moment returns. The opening beat's arrow goes away by itself when the story moves to another place, or when the same person is hit again later. An arrow that is stopped or flies past: event result "blocked" or "missed" (a target with act block or catch also stops it); it leaves nothing.
- Sides: allies stand together on their side (if A and B fight C, B is beside A, never between A and C; listeners in a group conversation stand together facing the speaker); say who faces or addresses whom with face / act to, and the engine groups the sides and keeps them through the scene. Positions are kept across the video: once a character stands on one side of the screen, plan it on that side in every beat (the engine keeps the left and right you give in "at" and in path x exactly, and only turns a beat round when its plan gives no places), and walking in or out happens on the character's own side. Battles and gatherings get a crowd behind the cast (battlefield scenes always have armies).
- ANYTHING THE STORY NEEDS CAN MOVE (Dec 24 2026): when no act or move shows what happens, give the character or prop a "path": up to 8 stops, each reached on a word, with x, y (height), rot, size and alpha. A body thrown across the sky, a child climbing out of a well, a bird dropping dead, a god sinking into the earth, a wheel rolling away, a chase in circles: all are paths. Never replace an event with someone standing and pointing.
- Water: into the river or sea = a path stop {on: the word, into: 'water'} and nothing else in that stop (the engine finds open water away from the others, arcs them in and splashes). Never aim a jump into water with x and y yourself. water: 'in' puts the whole scene in the water (someone wading, a serpent rising out of it); scene underwater is below the surface.
- A path never ends where another character stands, unless they are meant to touch.
- The first picture of a new place may carry its name once as a small card (text kind "name", e.g. "Yamuna river, Vrindavan") when the words don't name it. At most one per video.
- Babies: give the item a key with "baby" in it (baby_ram); the engine draws the baby itself, carried in both arms, and only takes the colours from your shapes. A mother of twins holds one in each hand in the plan.
- Standing on things: props with riders [character] carry them: a serpent (they stand on its bowed hoods, pose dance to dance there), a lotus, a boulder, a mountain top. A serpent with wraps: character winds its coils around them. Big creatures and things (serpent, mountain, horse, cow, deer) are framed whole: plan them at size 1 and give them the shot.
- Beat 1 opens with an attention-grabbing moment, already in motion (the camera pushes in on it from the first frame; never a still lineup of people just standing there). Its first spoken words follow the channel's opening rule; where a format guide says what beat 1 asks or states, that comes right after those words, in the same beat. A series part's first words are its "Day N of <series>" line, added for you: write its beat 1 to follow that line, with no opening words of your own. The karaoke subtitles of the narration are on unless the channel turned them off.
- Every event the narration names must be SHOWN happening, in detail, with the right objects: if someone carries, grabs, throws, gives or eats something, the cast "holds" it and an act with "obj" does it (Hanuman grabbing the sun and putting it in his mouth = a flying bal_hanuman beside a sun prop, act grab obj sun, then eat obj sun). An arrow that kills must be seen hitting (event arrow from archer to target, in a shot that shows the target), a fall must be in the shot.
- Fast actions are fast: leap (act) + fly_across/fly_in, run (act) with a walk move, dive. A beat in the air never repeats the take-off. Ranged fights (arrow, chakra) are clearest in one wide shot with both people, the arrow flying across. A two, medium or close shot stays as planned: whoever is not in it is off screen, and the arrow comes in or goes out at the edge of the picture on their side. A two shot shows only its two people (focus + with, and anyone between them or speaking).
- Geography: in shore scenes say where the water is ("water": left/right) and stage people on the land side, throwing toward the water side; ranged fights stand apart (the engine leaves room between archer and target).
- Grand views: an establish shot with a marching crowd ("march", and "path" for a column along a road or bridge) for armies, processions and crossings. A new scene can carry a "bridge" (a causeway from the near ground to the horizon); water "back" puts the sea ahead, so a flyover runs along the bridge out to sea.
- Setting areas: a shore scene keeps its water on one side ("water") for all its ground shots; people face where their action goes (a throw "to": "sea" turns them to the water, a lone figure on a shore looks out to sea), and flyers and leapers face the way they travel (across the water when there is water). A scene's "bridge" always runs from the land out into the sea. Nobody turns for no reason: someone who neither speaks, is spoken to, acts, moves nor takes part in the event keeps facing the way they faced in the last beat of the scene, and a stride, leap or flight never turns them round mid-move.
- Powers are shown: act regrow cuts a head off a many-headed demon and grows a new one (the cut lands on the word; pair it with an arrow event); grow / shrink; a leap (act) on its own springs up and away and the camera flies with the leaper, so it is never a jump that just floats.
- Journeys: cross_left / cross_right walk people steadily across the whole beat (a procession, a crossing); the camera follows a crossing focus. One step said = act step (a single stride, the camera follows), not a walk.
- Water from the sky: event torrent (to = a character: a river crashes onto their head, Ganga into Shiva's hair; from = a character: a gentle stream flows out of their hair to the earth).
- Animals, vehicles and creatures are props (newAssets props with moving legs); a beat prop with move left/right (speed walk/run) travels across the shot. A crowd with march "up" rises into the sky one by one (souls freed). Someone struck while flying or floating plunges out of the sky (act fall). An arrow lands on the word where the target recoils or falls (up to about 2 s of flight).
${STORY_CRAFT}
- The title is drawn at the top for the first ~2.5 seconds only; in a series a small label "Day N of <series>" is drawn at the very top and the narration opens with those words (before a recited verse, as its own short beat) and with nothing else before them; a verse beat (lang "hi") shows its Devanagari verse card while the verse is recited.`,
    formatLab: 'A format here is a STORY STRUCTURE for the animation engine (a new kind of question, ordering or angle on the stories), always a "variant" of an existing story format with a new guide. The engine cannot be replaced: never propose a new_engine for this family.',
    review: (spec) => {
      const story = (spec.custom as any)?.story;
      const beats: any[] = Array.isArray(story?.beats) ? story.beats : [];
      const script = beats.length ? ` THE SCRIPT (beat: shot, who, narration): ${beats.map((b, i) => `${i + 1}. [${b.shot}${b.focus ? ` on ${b.focus}` : ''}] ${(b.cast ?? []).map((c: any) => `${c.c}${c.armed ? ' (armed)' : ''}`).join(', ')}: "${String(b.say).slice(0, 140)}"`).join(' | ')}` : '';
      return {
        lastFrame: 'the last beat\'s shot, about a second after the last narrated line',
        sense: 'someone who has never heard the story follows it in one viewing, without pausing (where we are, who the hero is, what is wrong and why they act are said in plain words before the big action), the pictures follow the narration beat by beat (the characters on screen are the ones the narration talks about, doing what it says, and every event it names visibly happens), each character stays on its side of the screen and faces whoever it addresses, allies stand together (nobody stands between two people facing off, listeners stand together facing a speaker), someone who falls or dies lies limp (no arms left raised), weapons stay in the same hand, the story is told clearly, and its ending or answer lands. Check EVERY frame for a clean, sensible picture (owner, Dec 14 2026): nobody overlaps, hides or is squeezed against another person; every person stands on the ground of the scene, or in or on something that carries them (a warrior inside his chariot, behind its front rail; Krishna on the serpent\'s hoods), or wades in water that covers their feet, or is under water (blue-green, with bubbles), or moves through the air because the narration says so; every prop and object makes sense where it is and is a believable size (no chariot read as a platform people stand on, no object covering a face, no giant object in a hand); held things stay in the hand and do not vanish and reappear between frames; nobody acts for no reason; the setting looks good and fits the story; and what is shown matches what the source text says happened (who was there, who rode or drove what, who held what: e.g. Krishna as Arjun\'s charioteer stands in Arjun\'s chariot in the war). A frame that fails any of these is a blocker',
        notRandom: 'Story events in the script (an arrow or discus flying, lightning, a flash, a burst of light, golden blessing light, a column of divine light, a cosmic swirl, flames, petals, a camera kick on impacts) are planned beats, not random events. Characters walking to new marks, turning to each other and gesturing on a word of the narration are the acting; gestures with no reason in the narration are a minor issue.',
        text: 'the title at the top for the first ~2.5 seconds, a small "Day N of ..." series label at the top in series videos (the narration opens by saying it), at most one small card per beat (a source line, a Devanagari verse with its transliteration, a definition, a quote, a rank medallion, a name, a number or a closing question), and the karaoke subtitles of the narration near the bottom (unless the channel turned them off)',
        extra: `The narration's first spoken words follow the channel's opening rule; where a format's design says what the video opens on, asks or states, that comes right after those words, in the same beat (in a series part, after its "Day N of ..." line). By design: long beats cut once to a closer shot of the same moment; scarves and hair trail behind movement; bodies overshoot a little and settle; characters have a bright edge on the sun side and throw a soft slanted shadow; a character may stand or dance on a many-hooded serpent, a lotus, a boulder or a peak, be wound in a serpent's coils, or travel, turn over, grow or fade along a planned path. Fire on the ground burns behind the people, or in its altar when there is one (nobody stands in it), and somebody rising out of the ground or the altar is seen only above it. A baby is carried in both arms, its face showing (twins together). By design: rigged 2D puppet characters with thick ink outlines in three-quarter view; they walk, turn, point, gesture, kneel, strike and bow, and fly lying almost horizontal. The people who matter in a scene stand side by side in front, a body's width apart; in a group of 4 or more, the others stand in a second row behind, in the gaps between them, slightly smaller and a touch soft (intended depth, not a hidden character); a small floating vision may hover behind. Characters hold their weapons or signature objects only in the beats whose plan arms them (marked "armed" in the script below, or they draw, shoot, raise or throw it there): empty hands elsewhere are intended, also in a fight, where a strike is then a bare-handed blow; a weapon missing in one beat of a scene is fixed in the plan (armed: true), not in the engine. A striker steps in close, touches the other one with the blow and steps back: that closeness is intended. An arrow that hit someone stays lodged in their chest in the later beats (shaft and feathers showing, no blood) until the plan clears it: intended, never a leftover. When the same shot is told a second time, the arrow is gone from the change of place in between until it hits again: intended too. In a two, medium or close shot the archer or the target may be off screen: the arrow then comes in or goes out at the edge of the picture. A two shot leaves out the others of the beat. A blessing is one soft ribbon of golden light between two people, or running out of the picture toward someone who is off screen. The camera uses a few clean shots: establishing shots with full figures in a detailed setting, wide shots of everyone, two-shots, medium shots and close-ups of one person, and a slow gentle push toward the focus; the first shot comes in from black already pushing in (it keeps moving through the opening beat), the title shows only for the first ~2.5 seconds, and later holds drift in slowly. Close shots blur the background on purpose (depth of field), the background crowd (armies, sages, devotees) is hazed, and the sets move (lamps swing, flags wave, smoke rises, water rolls, leaves, petals, snow or embers drift). A warrior in a chariot stands inside it: the chariot's gold front wall covers his legs to mid-thigh, its near wheel in front, flag pole behind; a chariot with a charioteer is longer, with the charioteer standing at the front (the yoke end) and the warrior behind him, both inside it, partly overlapping by design; a chariot nobody rides is parked behind the people, beside them. A big object held in both hands (a chariot wheel) is held at the waist, below the face. Someone holding a weapon who folds their hands in namaste keeps the weapon in one hand at their side and raises the free hand alone to the chest. Traditional iconography is intended (blue-skinned Ram, Krishna and Vishnu; four-armed gods; ten-headed Ravan; vanara and bear faces; haloes). A character growing huge, flying or floating is the story. Four-armed gods keep two hands on each side of the body. Arms move like real arms: an arm reaching toward the camera is drawn shorter (foreshortened); a hand at the mouth, chin or face comes up from a low elbow with the forearm in front of the chest; a hand on the chest has its elbow down by the waist; the far forearm shows in front of the body only when the elbow bends to bring the hand across it; an archer's drawing arm is level at the chin with the elbow out behind the shoulder; arms lifting something overhead go up beside or behind the head. Something carried in both hands stays held in front (also while walking, stepping, jumping or roaring: only acts done with it, like lifting, throwing, giving or eating, move those arms); when one hand leaves it, it stays in the other hand; eating from a basket or pot takes one small piece to the mouth and the container stays. Afterimages and white streaks around fast movers (flying, leaping, sprinting) are intended speed effects, as are splashes where things land in water, flashes where they hit, a severed head flying off a many-headed demon and a new head growing in a flash of light. Places, objects, weapons, poses and crowds designed for the channel's story library are drawn from simple shapes with ink outlines; that simpler look is intended.${script}`,
      };
    },
  },
};

/** Gameplay clips (render/clip.ts, clips/). */
FAMILIES.clips = {
  id: 'clips', label: 'Gameplay clips', vaultGroup: 'Clips',
  about: 'short vertical clips cut from real gameplay recordings and streams (for example Roblox)',
  ideator: `- The plan is a CUT of a real recording: which moment, where it starts and ends, and how the wide picture becomes vertical. You choose the moment first; then you see it frame by frame and plan the edit.
- Length: 8-45 seconds. Start late: no more build-up than a new viewer needs. End within about a second of the payoff. Only a "Perfectly cut" clip (clip_cut) differs: 4-15 seconds, and it stops dead on the scare or scream, with no counter and nothing after it.
- layout "crop": the picture fills the screen, only about a third of its width shows, centred on focusX. For action that stays in one place.
- layout "tall": nearly half the width over most of the screen, with a blurred strip above (for the hit counter) and below. The best default for fast first-person fights.
- layout "square": the middle ${Math.round((9 / 16) * 100)}% of the width, centred on focusX, over a blurred copy. For action that moves around.
- layout "wide": the whole picture, small, over a blurred copy. Only when both edges matter.
- layout "stack": the player's face camera on top, the game (centred on focusX) under it. Only when the frames show a face camera; give its box in "face".
- The crop stays at focusX unless the edit gives focus points; then it glides between them, so it can follow someone. Don't swing it back and forth.
- What the edit can do (the channel's rules decide how much of it): hits (on each one the picture freezes for an instant, zooms in and flashes, with hitSound; the last hit is the biggest and also booms), counter (one slot per hit at the top, filled as they land, so viewers see how many are still to come), captions (big words that pop in and stay until the next one, at most 2.8 seconds), skips (dead time cut out).
- It can also do freeze zooms (punches): the picture freezes and snaps in on one spot, in grey if you like, while everything goes silent. Point it at the exact face or thing with x and y.
- Comedic timing: the laugh is in the wait. A caption with say "wait" shows the setup, holds a beat (gap), then lands its *starred* last words with the sound ("he said it's *safe*"); "build" brings the words one by one; "flat" is small and deadpan, best right after something loud. One gag at a time, and never explain the joke.
- Sounds: bell (a bright counter bell, a tone higher on every hit), boom (a deep thud), vine (the real vine boom: for a punch, a stare or a punchline; it stops being funny after three or four), whoosh, pop, riser (builds up for a second: start it a second before a hit), scratch (record scratch: wait, what?), crickets (awkward silence), airhorn (mock celebration), trombone (sad fail), none. A caption that starts on a hit gets the hit's sound.
- Keep captions short enough to read before the next one starts. "hook" is only the first caption's idea; the edit writes the final words.
- The credit, a "Paid ad" label on paid clips, and the end line a campaign asks for (last 2.4 seconds, over a darkened picture) are drawn by the engine.
- Never name or describe a real person beyond the credited creator, and never put words in anyone's mouth.`,
  review: (spec) => {
    const c = (spec.custom as { clip?: { layout?: string; credit?: string; hook?: string; endLine?: string; pay?: unknown; edit?: Edit } } | undefined)?.clip;
    return {
      lastFrame: (c?.edit?.hardEnd ? 'the scare, scream or surprise itself, cut off in the middle of it: this sudden stop is the point of the format, never ask for more time or an ending after it' : 'the last frame of the moment, about a second after its payoff (no end card)') + (c?.endLine ? `, darkened, with the line "${c.endLine}" over it` : ''),
      sense: 'someone who never saw the recording understands what is happening, the payoff the title promises is in the clip, and the action stays inside the crop. Check every caption against the frames around it: what it states must be true and appear when it happens (an obvious joke or exaggeration nobody would take as a fact is fine). The opening and what happens after it must give a reason to keep watching to the end; how much text there is is the channel\'s choice, so never ask for more captions',
      notRandom: 'This is real footage: other players, menus and game effects are part of it. A zoom, a white flash or a freeze on a hit, and a jump where dead time was cut out, are the edit. So are a frozen picture that snaps in on a spot (sometimes in grey), and captions that arrive word by word or leave a gap before their last words.' + (c?.edit?.reactions?.length ? ' Face stickers and emoji that slam, slide or shake in, or a cut away to a face filling the screen for a second, are the edit too.' : '') + (c?.edit?.reactions?.length || c?.edit?.punches?.length ? ` Planned in this one: ${[...(c.edit.punches ?? []).map((p) => `freeze zoom at ${p.t}s of the recording`), ...(c.edit.reactions ?? []).map((r) => `${r.face} (${r.at}) at ${r.t}s of the recording`)].join(', ')}.` : ''),
      text: `${c?.credit ? `a small "Clip: ${c.credit}" label low on the left the whole time (the credit the creator is owed: never ask to remove it)` : 'nothing of its own'}${c?.pay ? ', a "Paid ad" label low on the left, above the credit, the whole time (required: never ask to remove it)' : ''}${c?.edit?.captions.length ? `, these timed captions one after another: ${c.edit.captions.map((x) => `"${x.text.replace(/\*/g, '')}"`).join(', ')}` : c?.hook ? `, and the hook "${c.hook}" for the first 3 seconds` : ''}${c?.edit?.counter ? `, a row of ${c.edit.hits.length} round slots at the top that fill with a red cross as each hit lands` : ''}${c?.endLine ? `, and the line "${c.endLine}" over a darkened picture for the last 2.4 seconds (required by the campaign: never ask to remove it)` : ''}. Text inside the game or the stream itself is part of the footage`,
      extra: `The layout is "${c?.layout ?? 'crop'}": ${({ tall: 'the game over most of the screen, its sides cut away, with a blurred strip above and below', square: 'the game in a square over a blurred copy of itself', wide: 'the whole game picture, small, over a blurred copy of itself', stack: 'the player\'s face camera above the game' } as Record<string, string>)[c?.layout ?? ''] ?? 'the game fills the screen, its left and right sides cut away'}. The cut, the crop, the layout, the captions, the hits and the title all come from the plan, so mark their problems fix_in "plan".`,
    };
  },
};

/** Moo News (render/news/, news/store.ts). */
export const NEWS_CRAFT = `THE ABSURD THING DOES THE WORK (owner, Dec 29 2026, about the monkey at IKEA: "the humor is a little excessive, we need more absurdness and take out some of the jokes, it's just a lot")
- The episode is one picture that sounds made up ("This raccoon broke into a liquor store.") and what happens because of it. The first line is that picture. If something has to be explained before it works, leave it out.
- Then it gets MORE ABSURD, one plain step at a time: two or three things happen, each a bit more impossible than the last and each the next step of the one before, and everybody in the story acts as if it were normal. A monkey walks into IKEA in a coat. A worker asks if he needs help. By noon he works there. By four he is the manager.
- Absurd is what HAPPENS and what we SEE. A joke is something the narrator SAYS about it. Write more of the first and very little of the second. Most lines are plain, short reports of a ridiculous event ("At two, he told a mop he loved it."), with nothing clever in the wording.
- At most three laughs that somebody wrote: one big joke before the newspaper, maybe one small one, and the last line. Everything between them just tells what happened next, so each has room. Two jokes in a row weaken both.
- Cut on sight: comparisons ("he waited like every husband waits"), observations about life, the narrator's own comments, a second punchline after the first, a side character with a joke of their own, a new comic idea halfway. The monkey episode had five ideas (the husband, the cut-off, the lock, the man waiting since March, the cow's candle); one of them was enough.
- One main character who wants one thing, and we are on their side. He is proud, in love or ashamed, and it shows in the picture, not in a remark.
- Specific beats clever. Not "he became emotional" but "he called his ex".
- The one big joke may be played with timing (cut_off, smash_cut, sus_then_normal, quiet_exit, dead_silence, time_card or cartoon), a different kind than in the last episodes, when the story has a moment for it. Never add one just to have it.
- The last line comes back to something we saw (that night he called his ex again).

EASY TO FOLLOW COMES FIRST (owner, Dec 26 2026: the jokes made sense on paper, but the videos were hard to follow)
A joke only lands on a viewer who already knows what is going on. Tell the story the way you would tell it to a friend, and leave room around the joke.
- The first two or three lines set it up, before any joke builds on it: who this is, what they did and what they wanted (or why they thought it would work, when a viewer would ask). Never save the key fact for the newspaper: the reveal only adds where and when, and that it is true.
- Every line follows from the one before it, so a viewer never asks "wait, how did we get here?". Use the small joining words that carry a story (so, but, because, then, that's why). A new place, person or object is introduced in plain words the first time ("The plane stopped in Paris."), never just appears.
- Say who. Name people by what they are ("the driver", "the officer", "his friend") whenever "he" or "they" could mean two people, and in the first line of a new scene.
- One person is one character: the same id, clothes and look for the whole episode (no "man", "man2", "man_suit"). If they change clothes, show them changing.
- One big joke before the newspaper, a second only if it is small and part of the same idea. It gets its setup in full; a joke the story has no time for is cut, not squeezed.
- Fewer, longer shots. About 7 to 9 shots, each one place and one moment (two or three lines in the same place stay in one shot). A cut costs the viewer a second to find the people again.
- Open close. The first shot is the strange thing itself, big in the picture from the first frame (medium or close, camera on one or two things), never a wide view of a place with somebody tiny in it: that is the second in which people scroll on.
- Frame for a phone. The camera is on the one or two people the line is about, and on the thing that makes the joke: medium or close by default, a wide shot only to show where we are or how far apart things are. Their faces have to be big enough to read the feeling.

THE VOICE ACTS (owner, Dec 29 2026: tones that make it funnier and easier to understand). The narrator is an actor who takes a direction for every line ("tone"): the feeling, the speed, and who they sound like, in 4 to 12 plain words ("quiet and slow, like passing on bad news"). It is half of the joke, so write it together with the line, never afterwards.
- The laugh is in the gap between the tone and what is said. The sillier the line, the more seriously it is meant: "He almost made it." is said softly and with respect, like at a funeral. "One was the front half." like a bank clerk confirming a detail. Never a funny voice, a wink, a giggle or an excited shout at a joke: that tells people to laugh, and they don't.
- The narrator believes every word and is on the main character's side: proud when it goes well, worried when it doesn't, a little hurt for them at the end.
- Setup lines are the clear ones: bright, brisk and plain, so nobody misses who and what. The first line sounds like telling a friend something you still can't believe.
- Turn the tone where the joke turns. Two or three lines build in one tone (brighter each time), and the turn drops into another: warm, warmer, tender, then suddenly quiet and tired ("At three, he called his ex."). A turn said in the same tone as its setup is half as funny.
- Before a cut-off the narrator is at their calmest and most confident, completely sure that it is fine. After the chaos they go on as if nothing had happened.
- "He was fine." said flat means he was not. Use one such line where the picture shows the opposite.
- Officials, police and paperwork get the crime report voice; feelings get the honest one. The newspaper line is a news anchor who can't quite believe it, clear and not rushed; the true line after it is warm and plain.
- The last line is the driest of all: short, flat, final.
- Different tones, but one person: no accents, no whispering for a whole line, no shouting, and no line so slow that the video stops.

HOW AN EPISODE IS WRITTEN
- Plain talk. Every line is a full, simple sentence a stranger gets on the first listen, in the order things happened. Say what something is before joking about it. Never "no this, no that" lists, riddles, puns or slang explained.
- Every joke follows from what we just saw. Something exaggerated is fine when it is the next step of what is already happening (he holds it in, SO he swells up, SO the others move their desks away). Random is not funny here: never add a person, animal or object that has no reason to be in this story, and never make "why is he here?" the joke. Test: could a viewer say WHY it is funny in one sentence?
- A joke is a setup and a turn, never only a funny face or a restated line. The setup makes us sure of something; the turn, one picture or two to five words, breaks it, and everything before it suddenly makes sense. The sample jokes are the standard: a pig is questioned like a murder suspect and asks for a lawyer, and on that word a goat in a tie lands beside him. What they share: somebody takes nonsense completely seriously; the picture takes the words literally; the person in it wants something; the turn comes on the last word; then it moves on without comment. Before keeping a joke, put it next to them.
- Give the context. A strange thing without its reason is only strange; with it, it is funny and worth repeating. Say in plain words why they did it or why they thought it would work ("Lemon juice is invisible ink. So he thought it would make him invisible."), early enough that the jokes build on it, and fill in "why" with that line. Whoever has never heard of this must follow all of it, and learn something. A person who matters once (a partner, a friend) either gets an ending or is left out.
- The news itself is the best material. The narrator really tells it: what happened, where, how, and the details people would repeat to a friend (list them in "facts"). Every shot carries the story forward; a shot that is only there for a joke is cut.
- Show what you say. Everything a line names (a second hole, a rope, a crowd, a sign) is in the picture when it is named, where the line says it is and doing what the line says, and "shows" lists it. "At the bottom was another hole" needs that hole on screen. One line that needs two pictures becomes two shots. If something can't be shown, don't say it.
- Every movement has a reason and an object. Whoever pulls, pushes, digs, types, hammers or climbs does it TO something in the shot, within reach, facing it (name it in "on"; a pull gets a rope by itself). Whoever walks goes somewhere. What moves in one shot is where it ended up in the next.
- Write for the ear and keep it moving. One idea per sentence, 4 to 14 words, normal talking speed; 60 to 80 words in the whole episode, 25 to 30 seconds, and at most 28 of them after the newspaper line: when it runs long, cut a joke first, never the step that makes the next one make sense; the only pauses are at a full stop and where a joke lands (hold). A turn ("It was a mattress." "He works there.") gets two sentences or two shots, never one run-on.
- Deadpan. The narrator never knows it is funny. The words stay plain and the feeling is meant honestly (see THE VOICE ACTS) while the picture is ridiculous. They may say outright the ridiculous thing we see ("He took a photo of a lamp."); they never say that it is ridiculous.
- Obvious at once. People half watch, on a phone. A joke that needs a sharp eye, a second look or thinking is not funny yet. (This man can lift a car. This man can not open a jar: everybody gets it.) Three ways, use at least two for every joke: name the thing in plain words ("They looked everywhere. Almost everywhere."); zoom in on it on that word (cam.zoom) and stay for a second; make it the biggest or only thing in the picture. Two tests: with the eyes closed the words alone tell the joke, or with the sound off the pictures alone do. If neither is true, rewrite it. Fill in "see" with the one thing that has to be noticed; how long it is big and uncovered is measured. Obvious means easy to see, never explained.
- Keep it moving. The narrator talks for most of the video and the pictures joke while he talks. A pause for a laugh (a stare, sudden silence, crickets) is a treat: one, two at the very most, each about a second (a joke built on a silence, like the witness or the dead silence, may hold one of them for up to two), plus a short beat on the very last shot. Never two in a row, and never a shot whose only job is to wait.
- Ways to make the picture absurd while the line stays plain (pick one or two for the whole episode): the picture calmly contradicts the line while it is being said · someone in the background is having a much worse time · the reaction is far too big or far too small · it gets one step worse with every line · one word swapped for a plainer one ("borrowed" for stole) · a sign, shirt or box that says one thing too much · a quick cut to the result · the thing from the start coming back at the wrong moment.
- When you do pause: stop the music (music "none") as the line ends, one small sound ("end+0.1"), and straight on. Small sounds of what we see (steps, a ladder put down) may play under the words; loud ones never do, except the one that cuts the narrator off.
- Set up, wait, pay off, all with the same person or thing: plant it early in one short line, forget it, let it come back at the worst moment, and end on it, somewhere it should not be. One such thread is the whole episode; there is no second one.
- Act it out. Everybody in the picture has a feeling you can name, and it changes when something happens, on the word that causes it. The normal reaction is a face, a pose, a gesture (gasp, double_take) or a look. People walk, run, sneak in and pick things up instead of appearing in place. Never move everybody at once when only one of them matters.
- Cartoon physics, like the old chase cartoons, is the spice: at most two shots per episode, at the moments when something physical really happens in the story, and the rest is played straight. The move has to fit the event, and its "why" names that event:
  the ground is gone under someone: coyote · something heavy landed on them, or they landed: flatten, then maybe stars · an explosion: soot · boiling anger held in: steam · the one sight nobody could believe: wild_take (once) · leaving in a panic: zip · something springy got hit: boing.
  No such event, no cartoon move: surprise is a gasp, a walk is a walk. The laugh is in the short wait before it (hang in the air, look down, look at us, drop: a second and a half in all) and the straight face after. Nobody is ever hurt, and they are fine in the next shot.
- Give people a look you recognise at once: hats, glasses and facial hair (a sheriff with a walrus mustache, a waiter with a pencil one, an inspector with a handlebar). About a third to half of the grown men have some, no two in an episode the same, and it stays the same through the whole story.
- Clean. It may SOUND suspicious and turn out innocent; never sexual, cruel, gory or about a real private person. Characters have first names or jobs, never the names in the article.

MIDDLE JOKES (one per episode, a second only if it is small and on the same thread; tag their shots with "gag"). Before you use a kind, read how it is built, follow its beats in order, and check it against how it goes wrong. Pick the kind that fits what happens in the story, never the other way round.
${humorText()}`;

/** The script the reviewer compares with the frames: the line of every shot and what the plan says is on screen with it. */
function newsScript(p: any): string {
  if (!Array.isArray(p?.shots)) return ''; const kind = new Map<string, string>([...(p.cast ?? []), ...(p.props ?? [])].map((x: any) => [x.id, x.parts ? 'built' : x.kind]));
  let cast: any[] = [], props: any[] = [];
  return p.shots.map((s: any, i: number) => { if (s.props) props = s.props; else if (s.cast) props = []; if (s.cast) cast = s.cast; const toons = (s.acts ?? []).filter((a: any) => TOON_MOVES.includes(a.do) && a.why).map((a: any) => `${a.who} ${a.do} (because ${a.why})`);
    return s.card ? `${i + 1}. [black card] "${s.card}"` : `${i + 1}. [${s.part}, ${s.set}] ${s.say ? `"${String(s.say).replace(/\*/g, '')}"${s.cut ? ' (cut off on purpose)' : ''}` : '(no line)'}${s.part === 'reveal' ? ' | newspaper' : ` | on screen: ${[...cast, ...props].map((c) => `${c.id} (${kind.get(c.id) ?? '?'})`).join(', ') || 'nobody'}`}${toons.length ? ` | cartoon move: ${toons.join('; ')}` : ''}`; }).join('\n');
}
/** What the writer meant: the reason the viewer has to hear, and the jokes as setup and turn. */
const newsIntent = (p: any) => `${p?.why?.answer ? `\nThe reason a viewer must understand: ${p.why.answer} (said in: "${String(p.why.line).replace(/\*/g, '')}")` : ''}${p?.jokes?.length ? `\nThe middle jokes as meant: ${p.jokes.map((j: any) => `${j.kind}: ${j.setup} -> ${j.turn}`).join(' | ')}\nHow these kinds work (judge each joke in the video by this; name the beat that is missing or mistimed):\n${humorText([...new Set<string>(p.jokes.map((j: any) => j.kind))])}` : ''}`;
const TOON_MOVES = ['coyote', 'zip', 'flatten', 'boing', 'wild_take', 'steam', 'stars', 'soot'];

FAMILIES.news = {
  id: 'news', label: '3D news skits', vaultGroup: 'News',
  about: 'true stories that sound impossible, from the news or from history, told as funny 3D skits with blocky characters and animals, one narrator, and a newspaper page that reveals the story is true (Moo News)',
  ideator: `${NEWS_CRAFT}

WHAT THE ENGINE DOES BY ITSELF
- It speaks every "say" in the channel's narrator voice, acted the way that shot's "tone" asks, and writes it on screen two or three words at a time (starred words big and yellow). It draws the newspaper in the reveal shot from headline, fact and source, and starts that line with "This is a true story.", so write only what comes after it: where and when, in at most 13 words (for an old story, the year). One explain shot after it shows and says how it really went; like the newspaper and the reveal line, it is exactly true. The caption gets its "Source: ..." line by itself.
- The channel's cow (id "moo") stands in the background of every shot, or looks in through a window. It has to be in the ending as well: put "moo" in that shot's own cast list.
- The camera always frames whoever is in cam.on, with their feet (or waist, in a close shot) just above the caption, so they fill the picture; captions sit in the lower third (under the newspaper in the reveal), so nothing important goes there. Captions show the line two or three words at a time, the coming words faint until they are said.
- It refuses a plan whose first shot is wide, with more than 10 shots, more than 88 spoken words, a line without a tone, nearly the same tone everywhere, more than 2 kinds of middle joke, the reason said after the jokes start, or a story shot whose camera is on more than 3 things (background_guy and quiet_exit shots may show the whole room), and it gives the plan's narration alone to a first-time listener who reports every line where they got lost.
- It measures every shot: whether what a line names can be seen, whether people stand inside each other, whether anything hangs in the air, whether a tagged joke is really built, whether somebody says why, and whether a cartoon move has its cause. A plan that fails goes back to you.`,
  review: (spec) => ({
    script: newsScript((spec.custom as any)?.news) + newsIntent((spec.custom as any)?.news),
    lastFrame: 'the last joke, with the cow in the picture (no end card)',
    sense: 'a viewer who knows nothing understands what is going on in every shot (it is a major problem, never minor, when a line skips a step so the viewer asks how we got here, a "he" or "they" could be two people, a person or place appears without being introduced, the key fact is first heard at the newspaper, the same person looks different from one shot to the next, or the people a line is about, or the strange thing in the very first shot, are too small to read on a phone), each joke follows from what was just shown, the newspaper and the reveal line say what the story was about, and the ending refers back to something seen before, a stranger could retell what really happened afterwards, the viewer is told WHY they did it or why they thought it would work (if nobody says it, that is a major problem), the middle has one real joke (two at most) with a visible setup and a turn that somebody half watching on a phone gets at once (if it hangs on a detail that is small, covered or never named, say so), and the rest is plain telling of absurd events that grow step by step; plain lines between the jokes are intended, never ask for more jokes. Too many jokes is a major problem: more than three written laughs in the whole video, comparisons or comments by the narrator, side characters with their own joke, or a second comic idea (name the ones to cut), nothing hangs in the air that should stand, be held or fly, and nobody and nothing appears that has no reason to be in this story. Compare the SCRIPT under THIS VIDEO with the frames, shot by shot: what a line names is on screen and doing what the line says (a missing thing is a blocker), nobody pulls, pushes or works on thin air, and each cartoon move fits what just happened to that character. Whether the exaggerated part before the newspaper could really happen does not matter',
    notRandom: 'Characters swelling, squashing and stretching when they land, waving arms while they fall, sinking into the ground, being launched or dropping in, a camera shake on a bang, a fast zoom onto the thing that makes a joke, smoke, papers and confetti are planned moments. An animal or a thing behaving and feeling like a person (a raccoon phoning his ex, telling a mop he loves it) is the exaggeration this channel is made of, as long as it belongs to the one comic idea of the episode. So is cartoon physics, in at most two shots and only after an event that causes it: hanging in the air before a fall, being flattened and springing back, eyes and jaw popping out, a stretched neck, spinning legs, steam from the ears, stars around a head, a body black with soot. A short still moment (at most two, plus the last shot) is a pause for a joke; more or longer ones are a problem. The camera punches in at most once in a shot.',
    text: 'the narration two or three words at a time in the lower third, the coming words faint until they are said (a word the narrator is cut off in is shown whole with a "-" and stays up to a second into the next shot, on purpose), the newspaper in the reveal shot, black cards with a few words, words on signs, screens, shirts and boxes that belong to the scene, and small comic marks above a head (!, ?, ..., a heart, zzz, a red anger mark)',
    extra: 'By design: simple blocky people with big round eyes, with bending elbows and knees and faces that change a lot (huge eyes, red or blue tint, sweat, streams of tears), blocky animals, thick simple shapes; places are simple sets (a bathroom, a zoo path with enclosures, a corner shop, a street...), a black and white cow with a red tie standing in the background or at a window in most shots (the channel\'s running joke), which may walk away. Props that belong to a scene appear when the scene starts. The caption ends with a "Source: ..." line on purpose. Ropes are drawn from a pair of hands to what they pull. The staging, camera, jokes, props and lines all come from the plan, so mark their problems fix_in "plan"; only a broken drawing is "engine".',
  }),
};

/** One Million Studios (render/studio/, studio/store.ts): Roblox scripting skits, the owner's NAS Group shorts in 3D (Dec 26 2026). */
export const STUDIO_CRAFT = `HOW A SKIT TEACHES (from the owner's best explainer, "RemoteEvents & RemoteFunctions EXPLAINED", Dec 26 2026)
- Start from something real Noob wants to make, in his words ("how do I make a button that gives me a coin?"), never from a definition.
- ONE idea per line, in words a 12-year-old who has opened Studio twice understands. Everyday words; a Roblox name (RemoteEvent, LocalScript) is said once, then shown.
- Each idea becomes a thing on the board the moment it is said: the item appears on the word that names it, and a red arrow shows which way the message goes.
- The exact code appears only when it is named, as one short line in a code card, and it is real: copied from the complete scripts in "program", which are checked before anything is drawn.
- Noob's questions are the ones a beginner really asks ("but how do they talk to each other?"), and his joke restates the idea in his own words, so a viewer can check they got it.
- Diggy is a little tired of explaining but always helps; Noob is excited and a bit lost. Lines are short and spoken, like two friends: contractions, no lecture words.
- End on Noob's payoff line (what he will make now), then the closing words. 45 to 58 seconds, 95 to 150 spoken words.
- Never wrong: every claim about Roblox is true today (check the Creator Hub docs when unsure), every API name exists, and the code would work if pasted into Studio.`;
const STUDIO_VOCAB = `THE PLAN (custom.studio)
- title: at most 5 words for the top of the first shot ("Remote Events EXPLAINED!"). topic: the concept. facts: 2-4 things a viewer learns, plain and true.
- lines: 8-16, each {who: "diggy"|"noob", say, set, diggy?, noob?, face?, add?, arrows?, remove?, clear?, glow?, pop?, code?, hold?}.
  say: what is said, at most 18 words; it is also the caption. Write Roblox names the way they are written (RemoteEvent, FireServer); the voice reads them naturally.
  set (a new set is a cut): lobby (both, two-shot), close_noob, close_diggy (close-ups for reactions and jokes), board (the whiteboard, both in front of it), board_close (closer on the newest item), board_angle (the board from the side), wide (high wide shot).
  diggy / noob: what each does during the line: ${['idle', 'talk', 'point', 'point_board', 'wave', 'facepalm', 'shrug', 'think', 'cheer', 'throw', 'nod', 'shake_head', 'cross_arms', 'scratch_head', 'jump', 'clap', 'type', 'shock'].join(', ')} (the speaker talks by default).
  face: {diggy?, noob?}: smile, grin, annoyed, worried, shock, smug, sad, sleepy.
  add (board sets only): items pinned to the whiteboard [{id, kind, label?, at: [column 0-4, row 0-3], throw?}]. kind: a Studio class (Script, LocalScript, ModuleScript, RemoteEvent, RemoteFunction, BindableEvent, Part, Model, Folder, Player, Humanoid, Tool, Sound, ScreenGui, TextButton, TextLabel, Frame, IntValue, StringValue, BoolValue, Attachment, ProximityPrompt, ClickDetector, Camera, ReplicatedStorage, ServerScriptService, ServerStorage, StarterGui, StarterPlayer, Workspace, DataStore) drawn as its Explorer entry, or button (label = its text), coin, text (label = a few words), number, check, cross, question, server, client. An item lands on the word in "say" that names it. throw: Diggy throws it onto the board. Leave a free column between two items in one row.
  arrows: red arrows between two items already on the board [{from, to, label?, curve?}], drawn after the line's items. remove / clear take items off. glow lights items up while the line is said.
  pop (shots without the board): up to 3 items, each shown as a picture on a small board on a stick that drops in from the top beside the speaker.
  code: {top?, bottom?, key?, wrong?}: one line of code in the black bar above (top) and/or below (bottom) the picture; it stays for the rest of the shot; key = the word coloured red as the point. Every snippet must be in "program" (calls may leave out their arguments), except a card marked wrong ("top" or "bottom"): broken code on purpose, drawn with a red frame.
  hold: silence after the line (0.15 normally, up to 1 for a "can you spot it?" beat).
- end: the closing words ("follow to become a better scripter!").
- program: the COMPLETE scripts the snippets come from [{name, kind: Script|LocalScript|ModuleScript, parent (where it lives, e.g. ServerScriptService), code}]. Modern Luau that runs today: game:GetService, WaitForChild with a type cast (:: RemoteEvent), task.wait, typed parameters. It is type-checked in strict mode with Roblox's API before the video is made; any error stops the video.`;
const studioScript = (p: any) => (Array.isArray(p?.lines) ? p.lines.map((l: any, i: number) => `${i + 1}. [${l.set}] ${l.who === 'noob' ? 'Noob' : 'Diggy'}: "${l.say}"${l.add?.length ? ` | board +${l.add.map((a: any) => a.label ?? a.kind).join(', ')}` : ''}${l.arrows?.length ? ` | arrows ${l.arrows.map((a: any) => `${a.from}->${a.to}`).join(', ')}` : ''}${l.code ? ` | code: ${[l.code.top, l.code.bottom].filter(Boolean).join(' / ')}${l.code.wrong ? ' (one card is the bug, on purpose)' : ''}` : ''}${l.pop?.length ? ` | pops ${l.pop.map((x: any) => x.label ?? x.kind).join(', ')}` : ''}`).join('\n') : '');

FAMILIES.studio = {
  id: 'studio', label: 'Roblox scripting skits', vaultGroup: 'Studio',
  about: 'Roblox Studio scripting explained as 3D skits that look like Roblox: Diggy teaches Noob at a whiteboard, with real, checked Luau code on screen (One Million Studios)',
  ideator: `${STUDIO_CRAFT}

WHAT THE ENGINE DOES BY ITSELF
- Diggy speaks in the owner's cloned voice and Noob in the owner's cloned Nooby voice; every line is shown as a caption under the picture, blue for Diggy, yellow for Noob.
- It draws the title above the picture in the first shot only, the closing words over the last shot, the whiteboard and everything on it, and the code cards in the black bars.
- It type-checks "program" with Roblox's API (strict Luau) and draws nothing if it fails.

${STUDIO_VOCAB}`,
  formatLab: `A format here is a new SHAPE of scripting skit on the same engine (two characters, the whiteboard, code cards): a new way to teach or test one Roblox scripting or Studio skill, e.g. "Noob tries, Diggy fixes", "Myth or fact", "Explain it in 3 words", "Speedrun: make it in 30 seconds", "Rate my script". It is a variant: a guide that says how the lines go (who wants what, what the board shows, where the code appears, how it ends) and how long it runs.`,
  review: (spec) => ({
    script: studioScript((spec.custom as any)?.studio),
    lastFrame: 'the last shot with big white closing words over it ("follow to become a better scripter!" or the plan\'s own)',
    sense: 'a beginner who has barely opened Studio understands what each line says and why it matters, everything a line names is on the board or in a code card when it is named, the arrows point the way the message goes, Noob\'s question is a real beginner question, his joke restates the idea correctly, every statement about Roblox is true, and the code on screen matches what the line says',
    notRandom: 'Items popping onto the board or being thrown on by Diggy, signs on sticks dropping in from the top and swinging, code cards sliding in, cuts between close-ups and the board, characters bouncing when they talk, and the closing words zooming in are the engine.',
    text: 'the title above the picture in the first shot, the caption under the picture (exactly the words being said, blue for Diggy, yellow for Noob), Studio-style item names, button text and short words on the whiteboard, one line of code per card in the black bars, a red "BUG" tag over a card that is broken on purpose, and the closing words over the last shot',
    extra: 'By design: blocky Roblox R6 characters without elbows or knees, the classic smiley face (Noob) and "^ ^" eyes (Diggy), a blue studded platform, bright Roblox colours, the picture in a letterbox band on black. The code on screen is one line of a longer script on purpose.',
  }),
};

/** Channels whose kind of video has no engine yet. */
export const NO_FAMILY: Family = {
  id: 'none', label: 'No engine yet',
  about: 'none of these fits: the channel needs its own video engine',
  ideator: '- This channel has no video engine yet; plans follow the format guide exactly.',
  review: () => ({ lastFrame: 'the final frame', sense: 'what happens matches the plan and the title; the result or payoff is clear', text: 'whatever the format and the channel rules call for' }),
};

/** Review facts for one format. Crush Labs concepts (tag 'concept', built in or invented) don't end in the ring explosion. */
export const reviewFor = (fam: Family, tags: string[] | undefined, spec: SimSpec, o: { leaderboard: boolean }): FamilyReview =>
  tags?.includes('concept') ? CONCEPT_REVIEW : fam.review(spec, o);

export const familyOf = (id: string | null | undefined): Family => (id && FAMILIES[id]) || NO_FAMILY;

/** The engine family behind a format. Invented formats are saved with family 'generated' (their code is their own, but it is
 *  built on the channel's engine), so they get the notes of the channel's family. */
export const familyFor = (family: string | null | undefined, channel: { style: unknown }): Family =>
  (family && FAMILIES[family]) || familyOf((channel.style as { format_family?: string } | null)?.format_family);
