---
type: "lessons"
channel: "Fun Sims"
niche: "2D Simulations"
updated: "2027-01-02"
tags: ["lessons", "qa"]
---
# Lessons learned (Fun Sims)

Rules the reviewer agent learned from bad videos, plus your own. The ideator and reviewer follow every one. Edit or delete them on the dashboard (Strategy tab).

## All videos
- In data formats, pick a stat with clearly distinct values (no ties or near-ties) so placings are easy to read. _(caught 223×)_
  - e.g. merged from earlier reviews
- Plan a tight vertical layout with no dead space or empty track stretches. Within each format's sizing rules, make competitors large enough for flags to read on a phone. _(caught 209×)_
  - e.g. merged from earlier reviews
- In titles and captions, name only actual competitors and use one call to action. Never hint at the winner or answer, including through giant, tiny or underdog wording. For guess-the-shape videos, leave out the answer's name and flag emoji. _(caught 121×)_
  - e.g. merged from earlier reviews
- Make hooks, titles and captions accurate: name the same stat the data uses and don't claim anything the video contradicts. If the biggest value might not win, ask it as a question or clearly frame an upset. For Escape & multiply, don't pair the ring total with a claim that every ring adds balls (the last one adds none). _(caught 106×)_
  - e.g. merged from earlier reviews
- Compare each title with the last 14 days and change its sentence structure and angle, not just synonyms. Don't reuse a recent template, such as "country list: Pick ..." for the same region or the piece-count and "wooden pieces / country" wording of Will it fit?. _(caught 9×)_
  - e.g. merged from earlier reviews
- Never reuse a melody used in any format in the last 14 days, especially for guess-the-song videos. _(caught 2×)_
  - e.g. merged from earlier reviews
- Sanity-check dataset values against common knowledge before using them, and never count territories such as Hong Kong or Macau as bordering countries. _(caught 1×)_
  - e.g. The final leaderboard shows China bordering 16 countries; the accepted figure is 14, level with Russia. The 16 appears to come from the dataset counting Hong Kong and Macau as separate countries. China's ball is also sized on that wrong number.

## Elimination race
- Race placings should match the stat order, or the reason for any difference must be obvious. A pure-luck physics race never shows a value column. _(caught 121×)_
  - e.g. merged from earlier reviews
- Pick a seed where the lead changes several times and a rival stays visibly beside the leader, able to pass, until the last obstacle. Reject seeds where one marble pulls away early. _(caught 17×)_
  - e.g. merged from earlier reviews

## Will it fit?
- Center the shape at 70% or more of frame width or height, rotating or cropping elongated shapes so they read at a glance. Keep hole, pieces and wood high-contrast. After the final-piece zoom, hold a beat, then show the finished shape bright and uncovered by the flag or name. _(caught 96×)_
  - e.g. merged from earlier reviews

## Data showdown
- Choose a tightly paced setup where each elimination is a large, clear fall off the edge and survivors don't bunch into an unreadable overlap. _(caught 49×)_
  - e.g. merged from earlier reviews

## Song string art
- A guess-the-song hook must say on screen that the viewer is naming a song or tune, for example "How many notes to name this song?". _(caught 1×)_
  - e.g. The hook "How many notes do you need?" is an unfinished question: need for what? The first frames show only a ball in an empty ring, and nothing on screen mentions a song or naming until "THE SONG WAS" at the very end. The title has "to Name It", but the on-screen hook drops it. The recovery plan re
- Pick a melody that no format has used in the last 14 days. _(caught 1×)_
  - e.g. The melody is korobeiniki, already used on 2026-12-26 (Song string art), 2026-12-29 (Escape & multiply) and 2026-12-30 (Song string art). The end card reveals the same answer again, so regular viewers have nothing to guess. The recovery plan says to send back any repeated melody.

## Engine problems (need a code fix, the ideator can't avoid them)
- [Data showdown] Data showdown zoom must keep every fighter on the platform inside the frame _(seen 4×)_
- [Will it fit?] Scale and center the target shape to fill at least 70% of the frame. Rotate elongated shapes so they are recognisable, and use a coarse enough grid that the outline reads (e.g. Chile laid on its side, or choose a more recognisable country). _(seen 2×)_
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
- [String battle] After the string-adding cutoff, counts must only fall. Make sure the end state resolves visibly toward the winner. _(seen 1×)_
- [Escape & multiply] If the hook asks viewers to guess something, the final answer card must reveal every part of it. Either add the song title to the answer or drop the song question from the hook. _(seen 1×)_
- [Will it fit?] Give the hole and pieces strong contrast against the wood and each other, and make pieces large enough to read on a phone. _(seen 1×)_
- [Elimination race] Cut to the winner card within about a second of the first marble crossing the finish, instead of following the trailing marbles. _(seen 1×)_
- [Will it fit?] Plan a tight vertical layout with no large empty areas, and make the pieces large. _(seen 1×)_
- [Which side is heavier?] Scale the arena to fill the vertical frame, with larger pans and balls, so there is no big dead area and the flags are readable on a phone. _(seen 1×)_
- [Which side is heavier?] Anchor Pip to the true bottom-left corner of the frame, clear of the arena, counters and leaderboard. _(seen 1×)_
- [Which side is heavier?] Scale the balance scene to fill the vertical frame, with larger pans and balls, so no big empty areas remain. _(seen 1×)_
- [Elimination race] Show the winner moment as soon as first place crosses a visible finish line, then cut or heavily shorten the remaining finishers and go to the full leaderboard. _(seen 1×)_
- [Elimination race] Cut to the winner card right when the first marble crosses the finish (or within about 1 s), then show the full standings. Compute the remaining places off screen instead of filming them. _(seen 1×)_
- [Elimination race] When the first marble crosses the line, hold the camera on it and show the winner card at once, then cut to the full leaderboard; fill the remaining places from the simulation without filming the stragglers. _(seen 1×)_
- [Elimination race] Show the winner crossing the finish line, or the final elimination, on screen before the end card. The marble leaderboard-1st must be visible then (lessons 2 and 5). _(seen 1×)_
- [String battle] In String battle, stop the last two balls settling into repeating orbits that never touch each other's strings: after strings stop being added, vary the bounces deterministically or steer the paths so cuts keep happening, and reject any run where no string is cut for more than about 4 s. _(seen 1×)_
- [Elimination race] Make marbles large relative to the track width. Scale their size strongly by the data, and keep the flags and labels readable. _(seen 1×)_
