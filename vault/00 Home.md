---
type: home
tags: [home]
---
# Feedloop vault

This is the reference library the agents read before making anything. Every channel has **its own folder** under `Channels/`, and **Shared** holds what applies to every channel.

## Shared (all channels)
- Hooks: [[Hook - Question in the first second]] · [[Hook - Pick your side]] · [[Hook - Surprise ending]] · [[Hook - Requested by you]] · [[Hook - Real stakes from real data]]
- Principles: [[Retention first]] · [[Loop endings]] · [[No random mid-video events]] · [[Audio is half the video]] · [[Relatability beats abstraction]] · [[Compilations for long-form]] · [[Comment request loop]]
- Platforms: [[YouTube Shorts signals (2026)]] · [[TikTok signals (2026)]] · [[Instagram Reels notes]]

## Channels
- [[Fun Sims]]: 2D physics sims (research, formats, hooks, benchmarks, references, decisions, lessons)

## Folder layout
```
Shared/                     hooks, principles, platform notes for every channel
Channels/<Channel name>/
  <Channel name>.md         home note: "About this channel" + house rules (the agents read it)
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
- **Read:** before each idea, the agents load the channel's folder plus everything in Shared. Notes with `draft: true` are skipped.
- **Write:** the scout saves trending finds to `Channels/<channel>/References/Trending/`. References you add on the dashboard land in `Channels/<channel>/References/` with `source: you`. Strategy reports and lessons go into the same folder.
- **You:** add or edit any note here. Set `pinned: true` in a reference's properties to make sure the ideator always sees it.

## Adding a channel (for example, Hindu stories)
1. Create the channel on the dashboard (for example "Hindu Stories", niche "2D visual Hindu stories").
2. On its first run the worker copies `Templates/New channel/` into `Channels/Hindu Stories/` and fills in the name.
3. Open `Channels/Hindu Stories/Hindu Stories.md` and write the "About this channel" section and house rules. Fill in `Decisions/Strategy v1` and `Research/Niche research` too. Remove `draft: true` from each note once it is filled in; the agents skip drafts.

You can also copy the template folder by hand in Obsidian before creating the channel; the worker keeps whatever is already there. The folder name is the channel's name when it was created; renaming the channel later keeps the same folder.
