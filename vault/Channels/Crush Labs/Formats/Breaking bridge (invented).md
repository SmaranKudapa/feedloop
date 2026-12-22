---
type: "format"
status: "experimental"
origin: "generated"
format_id: "bridge_snap"
channel: "Crusher Labs"
niche: "2D crusher simulations"
tags: ["format", "invented"]
---
# Breaking bridge

**State:** experimental since 2026-12-22

Balls pile onto a sagging bridge above a pair of grinding rollers: how many can it hold before it snaps and feeds them all to the teeth?

## Why
The channel needs a concept unlike a ring crusher, the gauntlet (how many survive) or Smash through (how many hits). Here the question is capacity: weight builds up until the structure fails. The evidence is suggestive, not proven. A count-guess reference ("How many do you think there are at the end?") has 3.56M views and "Will it overflow? Every press splits a ball" is at about 2.2K views/hr. The strategist also found a slight edge for "How many balls until..." questions, and here the live counter answers that exactly. The sag, fraying cables and reddening deck show the tension from the first seconds, and the snap into the rollers gives a crushing payoff with a different shape, motion and ending from anything on the channel.

## Design
WORLD (vertical shaft, gravity on, no ring, no hero, competitors: []).
- A chute at top centre.
- A flexible deck spanning between two solid piers at about 45% of the arena height. Tall thin side rails rise from the piers so balls cannot spill over.
- A deep empty drop below the deck.
- At the bottom, two counter-rotating toothed steel rollers spanning the shaft. They turn from frame 0, so the threat is obvious.
- Under the arena, one live counter in the channel's usual spot: the number of balls released onto the bridge. No other text, nothing above the arena, no end card.

SETUP AT FRAME 0. About 8 balls are already resting on the deck, it has a slight sag, and the next balls are mid-air. The counter starts at 8.

DECK. 16-20 linked segments (Verlet / position-based chain, segment ends pinned to the piers). Balls have real collisions with the segments and each other. Their weight visibly bends the deck into a deepening V or U, so they roll toward the low point. Two or three support cables per side run from the deck to the piers, each drawn as several twisted strands.

SEEDED STRENGTH. At the start, the seed picks a hidden capacity T between 90 and 260 balls. Ball radius is set from T so the final pile fills most of the space above the sagged deck, inside the rails (roughly 14-22 px at 1080 wide). The viewer is never shown T or a capacity gauge. The title must not mention it.

RHYTHM. The chute drops balls on a fixed beat (about 0.5 s). The group size steps up on a fixed schedule: 1, then 2, 3, 5 and more. The schedule is solved so that ball number T lands at about 87% of durationSec (26-36 s). Chance only decides where each ball bounces and settles. There are no mid-video events and no twists.

LOAD AND TENSION. load = balls landed / T. All damage is a direct, predictable result of load:
- Sag grows steadily. The deck's stiffness is tuned so that at load 1.0 the lowest point hangs a little above the rollers, and it never touches them.
- Deck segments and cables shift in tint from the theme's steel colour to hot red, starting at the most stretched joint.
- Cable strands snap one at a time at fixed load thresholds: 0.45, 0.62, 0.74, 0.84, 0.91 and 0.96. Each leaves a curled frayed end and makes the deck drop a small jolt.
- From 0.8, hairline cracks spread across the most stretched segment, rivets pop off and the deck trembles with every landing. The camera shakes very slightly.
- The last 10% takes at least 2 s, so viewers can see it is about to go.

SNAP. When ball T lands, the most stretched joint breaks, with no wait and no extra spawn wave.
- One-frame flash, short slow motion (about 0.3 s), then the two deck halves swing down on their piers like trapdoors.
- The whole pile pours as one avalanche into the rollers.
- The chute stops and the counter freezes at T with a single pulse. This is the answer.
- The rollers grab balls and crush them into shards and juice-like particles in the balls' own colours. Teeth visibly bite and compress each ball before it bursts.
- The video ends about 2.8 s after the snap, while the crunching is still going.
- The counter does not count down and the rollers do not spawn balls.

SOUND.
- A soft plink or clack for each landing, pitch dropping as load rises.
- A low creak and groan that swells with load.
- A sharp twang for each strand.
- Ticking cracks past 0.8.
- A huge crack and boom at the snap, then a dense crunch cascade from the rollers.
- A quiet roller hum underneath from the start.

LOOK. Each video takes the engine's theme colours, backdrop and ball finish. Deck style also rotates so videos differ: wooden rope planks, steel chain links, glass slats or riveted girders, with matching pier and rail style. Balls use a small palette from the theme. Inter Black for the counter.

HOOK (title only): "How many balls can this bridge hold?" or "How many balls until the bridge snaps?". The final counter value answers it. Do not name background or ball colours in titles or captions.

[Test render](https://gwiqzgkdbaevdiupkmfx.supabase.co/storage/v1/object/public/videos/formats/bridge_snap.mp4)
