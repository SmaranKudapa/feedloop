---
type: channel-home
channel: "Math War"
niche: "Math ball fights"
tags: [channel]
---
# Math War

## About this channel
Math balls fight on a coordinate plane. Each ball is a thing from math (a function, constant, operator, theorem, set...) and its moves come from what that thing does: eˣ fires a real exponential graph, lim traps you in a shrinking ε-ball, i rotates 90° around the origin, Fibonacci summons 1, 1, 2, 3, 5..., d/dx fires the tangent line. Viewers pick a side in the first second and stay to see who wins.

- **House rules:** see [[Channel instructions]]. They are edited on the dashboard (channel → Settings → Channel instructions); that note is a copy the worker keeps in sync. Don't write rules here, so there is only one place they live.
- How it works (system facts, not rules):
  - Every math ball is saved in the roster (`math_balls`, shown on the Strategy tab). The agents can invent new balls while planning.
  - A tournament is a SERIES: matches post in order, one at a time, never two in a row and at most one per day (worker/src/series.ts). Progress shows on the Strategy tab (Series); each match is tagged "Tournament #N · part X of 7" in the Queue.
  - Debuts, used matchups, records and tournament results are read from the posts themselves, so a removed video doesn't count.
  - Only PUBLISHED videos count: a ball debuts, its win-loss record changes and a tournament moves to the next round only once the video is live. A video that fails to post never counts. Right before posting, a video whose on-screen record or bracket assumed an earlier queued video that then failed is re-rendered (same fight) with the real numbers.
  - Above each HP bar every move is explained in a few words; the firing move lights up and its name pops up above the ball. Every hit has a sound. At the end the loser's bar is empty and the winner's shows its real HP.
  - In a Boss fight the challengers are one team and share the win.
  - Only formats that can actually run are planned. 4 formats, all LOCKED IN (compared by the strategist, never faded or retired); no Format Lab on this channel.
- Look (our own, not the reference's white paper): near-black screen, the arena is dark graph paper with x/y axes and tick numbers, balls are dark discs with a neon rim and the symbol in a math font (DejaVu Serif), header with the fighters and VS, HP bars under the arena with short move explanations above each bar.
- Fights are tuned per video (seed, damage scale, and a quiet handicap of up to +60% damage for the weaker side) so they end by knockout at ~80% of the video, close.
- **Pacing (Jan 1 2027):** HP has to keep moving. When nobody has lost real HP for about a second, the fighters turn toward each other more and more; an aura around a ball waits up to 1.6 s for an enemy to come near before it goes off; and the tuner marks down fights with a calm stretch over 3.5 s. Before this, two close-range balls (zero vs pi, zero vs infinity) could drift for 10-20 s.

- **The restart (Smaran, Dec 23 2026):** when Tournament #2 is over the channel starts again by itself ("season 2" in the code, `worker/src/math/season.ts`; never mentioned to viewers): every ball has exactly ONE attack that is what it does in math (`worker/src/math/moves2.ts`), records go back to 0-0, every ball debuts again, matchups and tournament numbers start over, titles and captions use words instead of math symbols, and the look changes quietly (dark green chalkboard, a second thin ring in each ball). Queued old-style videos are remade.
  - Did it help? The channel's Growth tab compares videos at 7 days old, before and after. Smaran decides after at least 4 weeks and 40 videos.
  - Going back: set `channels.style.math.season.n` to 1. Old moves, look, titles and records return; nothing old is deleted.

**Current decision:** [[Math War Strategy v1]]
**Research:** [[Math War niche research]]
**Lessons from reviews:** [[Lessons learned]] (the worker writes it)

## What's in this folder
- `Decisions/`: the current strategy.
- `Research/`: what the reference channel does and what we do differently.
- `Formats/`: one note per format (all locked in).
- `Hooks/`: title ideas that fit this channel.
- `Benchmarks/`: channels worth learning from.
- `References/`: example videos.
- `Strategy/`: the strategist's dated reports (written automatically).
