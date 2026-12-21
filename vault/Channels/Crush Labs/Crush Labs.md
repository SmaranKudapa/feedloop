---
type: channel-home
channel: "Crush Labs"
niche: "2D Simulations"
tags: [channel]
---
# Crush Labs

## About this channel
Satisfying crushing and smashing simulations, of two kinds.

**Concepts** have their own world, rule and ending in the same drawing style, e.g. [[Crusher gauntlet]] and [[Smash through]]; the Format Lab keeps inventing new ones.

**Ring crushers:** every video starts with ONE ball in a round arena with a steel machine (a press, an iris, scoops, slamming blocks, pistons, a growing cog). Balls squeezed by the machine are crushed and pop into more balls in the next colour, so growth is exponential: a lone ball dodging becomes thousands, the arena packs full, strains red and explodes. Viewers stay to see when it bursts (and whether the hero ball survives).

- Niche: 2D Simulations (crusher / multiplying balls)
- **House rules:** see [[Channel instructions]]. They are edited on the dashboard (channel → Settings → Channel instructions); that note is a copy the worker keeps in sync. Don't write rules here, so there is only one place they live.
- Hero names come from what's trending (the scout collects names twice a day from Google Trends, Google News and the YouTube chart); hero ball + trending tagline is a keeper (Smaran: "very smart, keep that up").
- Once a day the scout also looks up new movies, shows and trailers on the web: who is in them, and for released ones who died and who survived (a fate counts only with two sources). The ideator gets the ones not used lately, died and survived taking turns (`worker/src/agents/screen-cast.ts`).
- Variety: besides the multiply crushers there are game modes on any machine: **Team crush** (red vs blue, colours race to take over) and **Last color standing** (starts packed, nothing multiplies, last colour wins).

**Current decision:** [[Strategy v2]] (adds to [[Strategy v1]])
**Research:** [[Niche research]]
**Lessons from reviews:** [[Lessons learned]] (the worker writes it)

## What's in this folder
- `Decisions/`: the current strategy. The newest decision note (by `date`) is what the agents follow.
- `Research/`: what performs in this niche.
- `Formats/`: one note per format.
- `Hooks/`: hooks and taglines that fit this channel.
- `Benchmarks/`: channels worth learning from.
- `References/`: example videos. Smaran's are pinned; the scout adds trending finds to `References/Trending/`.
- `Strategy/`: the strategist's dated reports (written automatically).
