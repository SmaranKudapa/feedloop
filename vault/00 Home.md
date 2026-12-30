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
- [[Crush Labs]]: crusher simulations ("Crusher Labs" on the dashboard)
- [[diggy clips]]: Roblox gameplay clips ("Diggy Clips" on the dashboard)
- Moo News: true stories that sound impossible, as 3D comedy skits
- Paata Katha: wordless one-minute films of old Indian tales
- Interdimensional Comics: absurd comedy shorts, zapping through TV channels
- Guru Tales: Hindu mythology stories (paused)

## Folder layout
```
Shared/                     hooks, principles, platform notes true for every channel
Families/<group>/           notes for one kind of video (e.g. Sims), read only by those channels
Channels/<Channel name>/
  <Channel name>.md         home note: "About this channel" (the agents read it)
  Channel instructions.md   the owner's rules, copied from the dashboard (don't edit here)
  Decisions/                current strategy (newest decision note wins)
  Research/                 what performs in the niche (one note; the agents read its first 2,000 characters)
  Formats/                  video types
  Hooks/                    hooks that only fit this channel
  Benchmarks/               channels worth learning from
  References/               example videos; the scout keeps its best 50 in References/Trending/
  Strategy/                 strategist reports (automatic)
  Lessons learned.md        rules from reviews (automatic)
Templates/New channel/      the folder a new channel starts from
```

## How the agents use this
- **Read:** before each idea, the agents load the channel's folder, Shared and its family's folder under Families/. What reaches their prompt: the channel's home note, its newest decision and research note, formats, hooks and references. Principles and platform notes are for people; a rule the agents must follow belongs in the channel's rules. The channel's rules (dashboard) always win over any note. Notes with `draft: true` are skipped.
- **Write:** the scout saves trending finds to `Channels/<channel>/References/Trending/` and keeps about 50 there: one note per video, ranked by views that count half as much for every week since the video was published. Notes that are pinned, that you added, or where you wrote your own take always stay. A removed video (by the scout or by you) doesn't come back; `seen.json` in that folder lists every video saved there. References you add on the dashboard land in `Channels/<channel>/References/` with `source: you`. Strategy reports and lessons go into the same folder.
- **You:** add or edit any note here. Set `pinned: true` in a reference's properties to make sure the ideator always sees it.

## Adding a channel (for example, Hindu stories)
1. Create the channel on the dashboard (for example "Hindu Stories", niche "2D visual Hindu stories").
2. On its first run the worker copies `Templates/New channel/` into `Channels/Hindu Stories/` and fills in the name.
3. Write the channel's rules on the dashboard (channel → Settings → Channel instructions). Open `Channels/Hindu Stories/Hindu Stories.md` and write the "About this channel" section. Fill in `Decisions/Strategy v1` and `Research/Niche research` too. Remove `draft: true` from each note once it is filled in; the agents skip drafts.

You can also copy the template folder by hand in Obsidian before creating the channel; the worker keeps whatever is already there. The folder name is the channel's name when it was created; renaming the channel later keeps the same folder.
