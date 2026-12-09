---
type: home
tags: [home]
---
# Feedloop vault

This is the reference library the agents read before making anything. Every channel has **its own folder** under `Channels/`. **Shared** holds only what is true for every kind of channel; notes that fit one kind of video live under **Families/** and are read only by channels of that kind. A channel's own rules are edited on the dashboard and copied here as `Channel instructions`.

## Shared (every channel)
- Hooks: [[Hook - Question in the first second]] · [[Hook - Pick your side]] · [[Hook - Requested by you]]
- Principles: [[Retention first]] · [[Loop endings]] · [[Comment request loop]] · [[Series post in order]]

## Families/Sims (physics-sim, crush-sim and math-duel channels only)
- Hooks: [[Hook - Surprise ending]] · [[Hook - Real stakes from real data]]
- Principles: [[No random mid-video events]] · [[Audio is half the video]] · [[Relatability beats abstraction]] · [[Compilations for long-form]]
- Platforms: [[YouTube Shorts signals (2026)]] · [[TikTok signals (2026)]] · [[Instagram Reels notes]]

## Channels
- [[Fun Sims]]: 2D physics sims
- [[Math War]]: math balls fight on a coordinate plane
- [[Crush Labs]]: crusher simulations
- Guru Tales: Hindu mythology stories (being built)

## Folder layout
```
Shared/                     hooks, principles, platform notes true for every channel
Families/<group>/           notes for one kind of video (e.g. Sims), read only by those channels
Channels/<Channel name>/
  <Channel name>.md         home note: "About this channel" (the agents read it)
  Channel instructions.md   the owner's rules, copied from the dashboard (don't edit here)
  Decisions/                current strategy (newest decision note wins)
  Research/                 what performs in the niche
  Formats/                  video types
  Hooks/                    hooks that only fit this channel
  Benchmarks/               channels worth learning from
  References/               example videos; the scout adds to References/Trending/
  Strategy/                 strategist reports (automatic)
  Lessons learned.md        rules from reviews (automatic)
Templates/New channel/      the folder a new channel starts from
```

## How the agents use this
- **Read:** before each idea, the agents load the channel's folder, everything in Shared and its family's folder under Families/. The channel's rules (dashboard) always win over any note. Notes with `draft: true` are skipped.
- **Write:** the scout saves trending finds to `Channels/<channel>/References/Trending/`. References you add on the dashboard land in `Channels/<channel>/References/` with `source: you`. Strategy reports and lessons go into the same folder.
- **You:** add or edit any note here. Set `pinned: true` in a reference's properties to make sure the ideator always sees it.

## Adding a channel (for example, Hindu stories)
1. Create the channel on the dashboard (for example "Hindu Stories", niche "2D visual Hindu stories").
2. On its first run the worker copies `Templates/New channel/` into `Channels/Hindu Stories/` and fills in the name.
3. Write the channel's rules on the dashboard (channel → Settings → Channel instructions). Open `Channels/Hindu Stories/Hindu Stories.md` and write the "About this channel" section. Fill in `Decisions/Strategy v1` and `Research/Niche research` too. Remove `draft: true` from each note once it is filled in; the agents skip drafts.

You can also copy the template folder by hand in Obsidian before creating the channel; the worker keeps whatever is already there. The folder name is the channel's name when it was created; renaming the channel later keeps the same folder.
