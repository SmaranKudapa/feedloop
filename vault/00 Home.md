---
type: home
tags: [home]
---
# Feedloop vault

This is the reference library the agents read before making anything. Every channel has a **niche group**, and **Shared** holds what applies to every niche.

## Shared (all niches)
- Hooks: [[Hook - Question in the first second]] · [[Hook - Pick your side]] · [[Hook - Which song is this]] · [[Hook - Will it fit]] · [[Hook - Surprise ending]] · [[Hook - Requested by you]] · [[Hook - Progress counter]] · [[Hook - Real stakes from real data]]
- Principles: [[Retention first]] · [[Loop endings]] · [[Mid-video twist]] · [[Audio is half the video]] · [[Relatability beats abstraction]] · [[Compilations for long-form]] · [[Comment request loop]] · [[Seeded fairness]]
- Platforms: [[YouTube Shorts signals (2026)]] · [[TikTok signals (2026)]] · [[Instagram Reels notes]]

## Niches
- [[2D Simulations]]: research, formats, channels, references, decisions

## How the agents use this
- **Read:** before each idea, the ideator loads the niche's overview, decisions, formats and pinned references, plus everything in Shared.
- **Write:** the scout saves trending finds to `Niches/<niche>/References/Trending/`. References you add on the dashboard land in `Niches/<niche>/References/` with `source: you`.
- **You:** add or edit any note here. Set `pinned: true` in a reference's properties to make sure the ideator always sees it.
- New niche: copy `Templates/Niche.md` into `Niches/<Name>/<Name>.md` and set the channel's vault niche to `<Name>`.
