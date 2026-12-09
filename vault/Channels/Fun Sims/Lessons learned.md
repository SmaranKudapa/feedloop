---
type: "lessons"
channel: "Fun Sims"
niche: "2D Simulations"
updated: "2026-12-09"
tags: ["lessons", "qa"]
---
# Lessons learned (Fun Sims)

Rules the reviewer agent learned from bad videos, plus your own. The ideator and reviewer follow every one. Edit or delete them on the dashboard (Strategy tab).

## All videos
- No random mid-video events (no speed-ups, gravity flips, chaos, splits or arena/funnel shrinking twists). The outcome must come from the setup and the real data alone. **(owner)** _(caught 13×)_
  - e.g. Owner feedback on the first videos
- Plan a tight layout that fills the vertical frame, with no big empty areas or dead stretches of track. Make competitors large relative to the arena or track width. Flags must be readable on a phone. _(caught 112×)_
  - e.g. merged from earlier reviews
- Scale competitor sizes strongly and visibly by the data, so the winner clearly follows from the stat. Choose a stat and setup where the result never contradicts the title or hook. If the biggest might not win, frame the hook as a question, such as 'Does the biggest population win?'. _(caught 89×)_
  - e.g. merged from earlier reviews
- Make each elimination a large, clear physical fall or exit. Keep survivors from overlapping and keep the pace tight. _(caught 42×)_
  - e.g. merged from earlier reviews
- The title and caption must name only the actual competitors and must not hint at the winner or the underdog outcome. For note_staircase, never put the song name or a strong hint in the title or caption. _(caught 10×)_
  - e.g. merged from earlier reviews
- Title and caption must name only the competitors and must not hint at a giant/tiny or underdog result. Keep the caption to a single call to action. _(caught 9×)_
  - e.g. The title says "Giant-vs-Tiny Marble Race", which hints at the underdog outcome. The caption also repeats itself, with two near-identical "which countries should race next" lines.
- Never put the answer's flag emoji, name or any hint in the title or caption for a guess-the-shape video. _(caught 1×)_
  - e.g. The title "Can 12 Wooden Pieces Fill This Mystery Country? 🇮🇹" ends with the Italian flag emoji. That reveals the answer before the viewer can guess, which defeats the on-screen hook "Which country is this shape?" and the caption's "Did you guess it?"

## Elimination race
- The marble in first place must be on screen the whole time; the camera follows the leader and the leader is never hidden off-screen or behind the leaderboard or hook. **(owner)** _(caught 12×)_
  - e.g. Owner feedback on the first race videos

## Will it fit?
- Zoom the camera on the final piece. Show it dropping in and completing the shape, then hold for a beat before the end card. _(caught 28×)_
  - e.g. merged from earlier reviews
- Scale and center the target shape to fill at least 70% of the frame width or height. Rotate or crop elongated shapes, use the full vertical canvas, and keep the silhouette recognisable at a glance. _(caught 24×)_
  - e.g. merged from earlier reviews
- On the end card, keep the completed shape bright and visible. Place the country label and flag so they don't cover it. _(caught 17×)_
  - e.g. merged from earlier reviews
- Give the hole and the pieces strong, distinct contrast against the wood background and each other, so every placement reads at a glance on a phone. _(caught 16×)_
  - e.g. merged from earlier reviews

## Name that tune
- For note_staircase, never put the song name, a themed emoji or any hint at the song in the title or caption. _(caught 1×)_
  - e.g. The title "Can You Name This Song Before the Last Step? 🎄" has a Christmas tree emoji. That strongly hints the song is a Christmas tune, which spoils the guessing game.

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
- [String battle] The final elimination must be shown as a clear, readable event, and the leader on the live count must not lose without a visible reason. _(seen 1×)_
- [Elimination race] Show the winner crossing the finish line, or the final elimination, on screen before the end card. The marble leaderboard-1st must be visible then (lessons 2 and 5). _(seen 1×)_
- [String battle] After the string-adding cutoff, counts must only fall. Make sure the end state resolves visibly toward the winner. _(seen 1×)_
