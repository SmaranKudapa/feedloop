---
type: "lessons"
channel: "Fun Sims"
niche: "2D Simulations"
updated: "2026-12-10"
tags: ["lessons", "qa"]
---
# Lessons learned (Fun Sims)

Rules the reviewer agent learned from bad videos, plus your own. The ideator and reviewer follow every one. Edit or delete them on the dashboard (Strategy tab).

## All videos
- Plan a tight layout that fills the vertical frame, with no big empty areas or dead stretches of track. Make competitors large relative to the arena or track width, and make flags readable on a phone. _(caught 128×)_
  - e.g. merged from earlier reviews
- Choose a stat and setup where the result never contradicts the title or hook, and scale competitor sizes visibly by the data so the winner clearly follows from the stat. If the biggest might not win, phrase the hook as a question, such as "Does the biggest population win?". _(caught 96×)_
  - e.g. merged from earlier reviews
- In stat_arena and elimination_race, plan each elimination as a large, clear physical fall or exit. Keep survivors from overlapping and keep the pace tight. _(caught 46×)_
  - e.g. merged from earlier reviews
- Title and caption name only the actual competitors, with a single call to action. They must not hint at the winner, a giant/tiny or underdog result, or the answer. For guess-the-shape videos, leave out the answer's flag emoji and name. For note_staircase, leave out the song name and any themed emoji or hint. _(caught 26×)_
  - e.g. merged from earlier reviews
- Title and caption name only the competitors and one call to action. They must not use underdog or giant wording or hint at the answer. _(caught 2×)_
  - e.g. The caption says 'Which country should be the next underdog against the giants?'. This hints at the tiny-versus-giants result and the underdog framing. The hook already says 'tiny vs giants'.
- Caption names only the competitors and has one call to action, with no giant, tiny or underdog wording. _(caught 1×)_
  - e.g. The caption says "Which country should take on the giants next?". That uses giant wording and hints at the tiny-vs-giant underdog result. It also adds a second call to action after "Drop your pick below."

## Will it fit?
- Scale and center the target shape to fill at least 70% of the frame width or height. Rotate or crop elongated shapes so the silhouette is recognisable at a glance. Give the hole and the pieces strong contrast against the wood and each other, so every placement reads on a phone. _(caught 41×)_
  - e.g. merged from earlier reviews
- Zoom the camera on the final piece. Show it dropping in and completing the shape, then hold for a beat before the end card. _(caught 29×)_
  - e.g. merged from earlier reviews
- On the end card, keep the completed shape bright and visible. Place the country label and flag so they don't cover it. _(caught 17×)_
  - e.g. merged from earlier reviews

## Elimination race
- Pick a stat and setup where race placing matches the stat ordering, or make it obvious why the order differs. Otherwise viewers feel cheated by the number column. _(caught 9×)_
  - e.g. merged from earlier reviews
- Choose a stat where the race order matches the stat ordering, or make the reason for the difference obvious. Don't use a stat with many ties (three countries with 1 language). _(caught 5×)_
  - e.g. The final order does not follow the stat. Japan, with 1 language, wins. India (3) is 2nd, France (1) is 3rd, and Zimbabwe (15) is 7th. The value column looks random, and the 1-language marbles (Japan, France, Russia) are spread across 1st, 3rd and 8th. The hook is a question, but nothing explains wh
- Pick a stat and setup where the race placing follows the stat ordering, or make the reason for the difference obvious. Don't run a pure-luck physics race and then show the numbers beside it. _(caught 1×)_
  - e.g. The final leaderboard order (Argentina 2.78M, Brazil 8.5M, India 3.3M, Canada 9.98M, Australia 7.7M, Russia 17.1M) has no relation to the land-area values. The smallest country wins and the biggest is last. The hook is a question, but the value column looks random and the result feels arbitrary.

## Data showdown
- Pick a stat and setup where the winner clearly follows from the data, or where the outcome is plausible. The biggest should usually win, or the hook should clearly frame an upset. _(caught 1×)_
  - e.g. The winner doesn't follow from the stat. Egypt (1,002,450 km²) beats Russia (17M) and Brazil (8.5M), which are visibly much larger and stronger. The leaderboard then lists Egypt 1st, Russia 2nd, Brazil 3rd, with values out of order. This looks like luck or a rigged result, not data-driven.

## Engine problems (need a code fix, the ideator can't avoid them)
- [Data showdown] Data showdown zoom must keep every fighter on the platform inside the frame _(seen 4×)_
- [Elimination race] Make marbles large relative to the track width. Scale their size strongly by the data, and keep the flags and labels readable. _(seen 1×)_
- [Elimination race] The camera must follow the true first-place marble, and the marble shown must match leaderboard rank 1 on every frame. _(seen 1×)_
- [Elimination race] Show the winner crossing a clear finish line, or show the final elimination, before the end card (lessons 5 and 6). _(seen 1×)_
- [Elimination race] End the race right after the winner crosses the line. Don't keep filming trailing marbles, and don't show stray marbles under the winner card. _(seen 1×)_
- [Elimination race] Make competitors large relative to the track width. Scale sizes strongly by the data so the flags are readable and the winner follows from the stat. _(seen 1×)_
- [Elimination race] Keep the first-place marble visibly in frame and clearly identifiable, and make sure the leaderboard matches the marble the camera shows. _(seen 1×)_
- [Elimination race] Always keep the camera framing the actual first-place marble, and keep it out from under the hook text. _(seen 1×)_
- [Data showdown] Show the final elimination as a large, clear fall, and keep the pace tight with no long stalls between eliminations. _(seen 1×)_
- [Data showdown] Show the winning moment cleanly. Don't draw the winner banner over the arena while fighters are still visible. Avoid duplicate sprites. _(seen 1×)_
- [Data showdown] Keep the counter and competitor labels from overlapping: put the counter in a reserved strip outside the platform and fighters, or move or hide the name label when it would collide. _(seen 1×)_
- [String battle] The final elimination must be shown as a clear, readable event, and the leader on the live count must not lose without a visible reason. _(seen 1×)_
- [Elimination race] Show the winner crossing the finish line, or the final elimination, on screen before the end card. The marble leaderboard-1st must be visible then (lessons 2 and 5). _(seen 1×)_
- [String battle] After the string-adding cutoff, counts must only fall. Make sure the end state resolves visibly toward the winner. _(seen 1×)_
