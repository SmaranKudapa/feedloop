---
type: channel-home
channel: "Crush Labs"
niche: "2D Simulations"
tags: [channel]
---
# Crush Labs

## About this channel
Satisfying crusher simulations. Every video starts with ONE ball in a round arena with a steel machine (a press, an iris, scoops, slamming blocks, pistons, a growing cog). Balls squeezed by the machine are crushed and pop into more balls in the next colour, so growth is exponential: a lone ball dodging becomes thousands, the arena packs full, strains red and explodes. Viewers stay to see when it bursts (and whether the hero ball survives).

- Niche: 2D Simulations (crusher / multiplying balls)
- House rules (Smaran, Dec 7 2026):
  - Keep it minimal: NO text above the arena and NO end card. The only on-screen text is the small live counter under the arena ("N BALLS" / "N CRUSHED"), plus one tagline line in hero videos.
  - Every format must look like the same channel: one background, one neon ring, one font (Inter Black), the same glossy balls and generation colours, steel machine parts, the same counter spot and the same explosion. The house style lives in the engine (`worker/src/render/crush-core.ts`), not in each format.
  - Relatable taglines work (the "This green ball is Messi Prime" reference has 248K likes): hero mode names the first ball with a meme, athlete era or relatable phrase. Still keep it simple.
  - No mascot on this channel. No intro/outro catchphrase. No random mid-video events: the machine moves on a fixed rhythm and chance decides who gets caught.
  - Experiment with as many kinds of crushers as possible (the point of the references is new machines, not copies). The Format Lab invents new crushers in the same house style.
- The ending is always the explosion; the video ends ~1.8 s later. It only explodes when overstuffed to 125% coverage: the balls pack past full, squeeze into each other and the ring bulges and reddens until it overflows, then it explodes INSTANTLY (Smaran, Dec 7: "the most satisfaction to viewers").
- Spawned balls always fly off in random directions (Smaran, Dec 7).
- Machines move faster than the balls (scoop arms especially); the cog grows only up to half the ring.
- Hero ball + trending tagline is a keeper (Smaran: "very smart, keep that up"). Names ride what's trending AND make sense: "The green ball is Goku", "...is Jensen Huang" when he's in the news, "...is Mateo O. Algo" when that meme is everywhere. The scout collects trending names twice a day (Google Trends, Google News, YouTube chart); the ideator picks from them and never repeats a recent one. No politicians, no tragedy victims.
- Variety: besides the multiply crushers there are game modes on any machine: **Team crush** (red vs blue, colours race to take over) and **Last color standing** (starts packed, nothing multiplies, last colour wins).

**Current decision:** [[Strategy v1]]
**Research:** [[Niche research]]
**Lessons from reviews:** [[Lessons learned]] (the worker writes it)

## What's in this folder
- `Decisions/`: the current strategy. The newest decision note (by `date`) is what the agents follow.
- `Research/`: what performs in this niche.
- `Formats/`: one note per crusher.
- `Hooks/`: hooks and taglines that fit this channel.
- `Benchmarks/`: channels worth learning from.
- `References/`: example videos. Smaran's are pinned; the scout adds trending finds to `References/Trending/`.
- `Strategy/`: the strategist's dated reports (written automatically).
