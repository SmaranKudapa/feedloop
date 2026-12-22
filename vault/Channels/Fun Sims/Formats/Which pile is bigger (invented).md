---
type: "format"
status: "active"
origin: "generated"
format_id: "pour_the_pile"
channel: "Fun Sims"
niche: "2D Simulations"
tags: ["format", "invented"]
---
# Which pile is bigger?

**State:** active (invented 2026-12-14)

Two countries each pour a pile of flag balls, one ball per million people, into twin glass tubes, and viewers pick which tube fills higher.

## Why
Reference breakouts attach physics to a side people belong to ("India + Japan vs ALL of Africa: who has more people?" got 41K views at 1,600/hr). Population is the channel's best stat (+0.25). Closure and fill-level payoffs work (jar fills, drink pouring got 7M). Question hooks with no number do better here. This mechanic is not like stat_arena or the races. It is a quantity comparison with a wait-for-it reveal, and the winner is not obvious when a group sits against one big country. The format is a head-to-head, so viewers pick a side in the first second.

## Design
SETUP: Two tall glass tubes stand side by side and fill the vertical frame. Each tube is labelled at the top only with a large flag. Each tube belongs to one side. A side is either a single country or a group of 2-5 countries, for example India + Japan vs all of Africa's top 5. Group balls use each member's flag. Real population values are fetched. Use stat.key = population. Never invent numbers. One ball stands for a fixed share of people, set so the bigger side makes about 120-200 balls. Round each side's ball count from the data. The ratio must stay between 1.1 and 1.6 so it is close but not tied.

HOOK (top, one line, a question with no number): "Which side has more people?" The hook stays until the answer appears. Pip sits bottom-left. The palette is a dark background, light text and one bright accent. The two tubes use two clearly different vivid colours for the rims and glow.

MECHANICS: Two spouts above the tubes drop balls in alternating pulses, one ball per tube per beat, at the same steady rhythm. The tubes fill together while both still have balls. Every ball lands with a soft pop. The pitch climbs with the fill level of the tube. When the smaller side runs out of balls, its spout stops and the tube freezes. The bigger side keeps pouring alone, and the level slowly pulls above the other. A thin accent line marks the current level of the smaller tube across both tubes. This is the tension: the viewer sees the lead build only in the last seconds. The pour speeds up smoothly and predictably with the same schedule in every video, never randomly. Balls are large, with flags readable on a phone. Tube width is about 40% of the frame each, with no empty bars. The camera stays fixed and frames both full tubes.

LIVE COUNTER: one counter under each tube shows the running ball count. It is the format's single live counter.

ENDING: When the bigger tube finishes, hold on the two levels for 1 beat. The loser's tube dims. The hook fades out completely before the answer appears. The answer is one line, "[Winner side] has more people", then a short leaderboard of both sides with their real population totals, kept short. It does not overlap the tubes. Length is about 22-28s. The outcome comes from the data alone, with no random events.

COMPETITOR RULES: 2 sides. Each side has 1-5 countries given as ISO codes with a bright colour. A plan with more than 5 on a side is sent back and planned again before rendering; countries are never dropped to make it fit. Pick sides where the answer is surprising, such as one big country vs several mid-sized ones, and avoid ties. Title and caption name only the competitors, with one call to action. They never hint at the winner.

[Test render](https://gwiqzgkdbaevdiupkmfx.supabase.co/storage/v1/object/public/videos/formats/pour_the_pile.mp4)
