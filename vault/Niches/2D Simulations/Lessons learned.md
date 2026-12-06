---
type: "lessons"
niche: "2D Simulations"
updated: "2026-12-06"
tags: ["lessons", "qa"]
---
# Lessons learned (Fun Sims)

Rules the reviewer agent learned from bad videos, plus your own. The ideator and reviewer follow every one. Edit or delete them on the dashboard (Strategy tab).

## All videos
- Fill the frame. Make competitors and labels large enough to read on a phone, with no big empty areas. _(caught 12×)_
  - e.g. The competitors are tiny in a mostly empty frame. The flags and labels are barely readable on a phone (the France label is microscopic). There are large black empty areas above and below the arena, and the arena shrinks to a small blob.
- Scale competitors so differences are clearly visible and the flags and labels are readable on a phone. Fill the arena. _(caught 10×)_
  - e.g. Country sizes don't match the data. France (68.7M) is a tiny dot, and Germany (83.5M) and Turkey (85.9M) are barely different in size. The flags are small, and the labels are about 6px and unreadable. Frames 5-11 show two small flags in a big empty circle.
- Fill the frame. Make the arena and competitors large, with labels readable on a phone and clearly different sizes that match the data. _(caught 8×)_
  - e.g. The flags are tiny, and the labels (Australia, Italy, Japan) are unreadable on a phone. Most of the frame is empty black space, with the arena in the upper-middle and a large void below it. The size differences are only modest.
- No random mid-video events (no speed-ups, gravity flips, chaos, splits or arena/funnel shrinking twists). The outcome must come from the setup and the real data alone. **(owner)** _(caught 8×)_
  - e.g. Owner feedback on the first videos
- Remove decorative UI that does not help the viewer understand the action. Use the full vertical canvas. _(caught 8×)_
  - e.g. The progress dots and the small emoji mascot at the bottom-left add clutter. They are meaningless to viewers and add to the empty look. The dark top and bottom bars waste space.
- Make the mechanic readable at a glance. The winner must follow visibly from the stat, and the video must show the winning moment before the end card. _(caught 8×)_
  - e.g. The hook says 'survives the drop', but no drop or fall is visible. Both elimination events are unclear, so the result feels arbitrary and not tied to Population. Nothing links the winner to the data. A viewer would expect the biggest country, Turkey, to win.
- Make marbles large enough to read, with visible size differences that match the data. Avoid long stretches of empty track. _(caught 7×)_
  - e.g. Marbles are tiny with micro labels, so they are hard to tell apart. Brazil's marble at 212.8M is barely larger than the others, so the 'size = population' premise is invisible. Large parts of the track are empty dark space with only thin lines and dots.
- Remove mascots and progress UI that don't explain the action. _(caught 7×)_
  - e.g. The emoji with a fuse in the bottom-left corner and the row of progress dots are decorative and unexplained. They add clutter and don't help the viewer understand the action.
- Show every elimination clearly and physically. Keep the pace tight, with no long dead stretches. _(caught 7×)_
  - e.g. Turkey, the biggest country, is eliminated at about frame 4 with only a small red particle puff. The viewer can't see how or why it lost, and it looks like a glitch. Frames 5-11 then show a long, slow, near-static stretch of Germany versus a tiny France. France's elimination is never shown either; t
- Show every elimination physically and clearly on screen, and show the winning moment before the end card. _(caught 7×)_
  - e.g. Turkey disappears between the frame 6 and frame 7 samples with no visible elimination. The counter goes from '3 LEFT' to '2 LEFT' with no clear fall or push-off. Germany's elimination is also never shown. The result jumps straight to the end card.
- Never shrink or alter the arena over time. Use a static arena so the outcome comes from the setup and data alone. _(caught 6×)_
  - e.g. The platform visibly shrinks across the whole video. Frames 5-11 show the circle getting smaller. This is a shrinking-arena mechanic, and the plan calls it the 'drop'. It reads as an arena-shrinking twist, so the outcome doesn't come only from the setup and data.
- Make the stat-to-size mapping obvious and the winner's cause visible. Flags must be large enough to read, with clearly different sizes. _(caught 6×)_
  - e.g. France is the smallest competitor, and Turkey and Germany are only slightly bigger. The population data (85.9m, 83.5m, 68.7m) does not look like the sizes shown. France wins by being smallest, which contradicts the 'bigger doesn't mean safer' framing and the readable-stat mechanic. Viewers can't tel
- Scale the target shape to fill at least 70% of the frame width or height, with pieces large enough to read on a phone. _(caught 6×)_
  - e.g. The hole (Chile silhouette) is a tiny dark sliver, about 5% of the frame width, in the middle of a huge empty brown board. Most of the frame is empty. The country is unrecognisable and the pieces are only a few pixels across.
- Give pieces and background strong contrast so each placement reads at a glance on a phone. _(caught 5×)_
  - e.g. The pieces are in similar brown tones and nearly match the wood background. Piece boundaries are hard to see, and the pieces show little contrast against the dark hole and the table.
- Remove mascots and progress dots unless they explain the mechanic. _(caught 5×)_
  - e.g. The emoji mascot and the row of progress dots are decorative UI that doesn't explain the action. They clutter the lower frame.
- Keep the arena static and fixed-size for the entire video; never shrink or alter it. _(caught 5×)_
  - e.g. The circular arena visibly shrinks across the whole video, from a large circle to a tiny one. This is the banned arena-shrinking twist, and it is what forces the outcome.
- Show the winner physically crossing the finish before the end card, and make the end card consistent with that shown result. _(caught 5×)_
  - e.g. The end card says England wins, but no frame shows England finishing or escaping. The last frames show only a faint France marble, and the leaderboard is dimmed. The result feels unearned and does not clearly match the 'escape first' hook. The final panel also dims the hook rather than clearing it.
- Keep the arena static and fixed-size for the whole video. Never shrink or alter it. _(caught 4×)_
  - e.g. The circular arena visibly shrinks across the video, from a large ring to a small one. This is the shrinking-platform twist the lessons forbid.
- Show every elimination physically on screen, and make the winner's cause follow visibly from the stat. _(caught 4×)_
  - e.g. The eliminations are not shown. The count jumps from 5 LEFT to 2 LEFT between frames with no visible falls. Then Italy is declared the winner with no cause shown. The 2-left frames show India (largest) with Italy, and then Italy wins. The viewer cannot tell how or why Italy beat India, and it contra
- Scale marbles to a large share of the arena width, with clearly different sizes that follow the data. Make flags and labels readable on a phone. _(caught 4×)_
  - e.g. Marbles are tiny, about 15px in a 240px-wide frame, and the labels are unreadable. The sizes don't visibly differ, so GDP size doesn't map to marble size. The arena is mostly empty dark space, with long stretches showing a single small marble.
- Show the final elimination and the winning moment before the end card, and make sure the end card matches it. _(caught 4×)_
  - e.g. The winning moment is not shown. The video goes from a 2-left frame straight to the end card with Italy. There is no final elimination of India.
- Scale the target shape to fill at least 70% of the frame in both width and height. Use the full vertical canvas. _(caught 4×)_
  - e.g. The map fills only about 70% of the width and about 35% of the height. There are large empty brown areas below it and a dark band at the bottom. The pieces are small for a phone screen.
- Fill the frame with a narrow, tight arena and large competitors, with no long empty stretches. _(caught 3×)_
  - e.g. Most of the frame is empty dark track with a few specks. The arena isn't filled, and in several frames the marbles are scattered, off to the edges, or barely visible.
- Show each elimination and the winner crossing a clear finish line on screen before the end card. Make the end card match what was shown. _(caught 3×)_
  - e.g. Eliminations are not shown clearly. Marbles vanish and the board shows only 3 ranks, so a viewer can't tell who was eliminated or when. There is no visible finish line and no winner crossing it before the end card, which just fades in with ENGLAND.
- Never add speed-up, boost or twist events or banners mid-race; the outcome must come from the setup and data alone. _(caught 3×)_
  - e.g. A 'SPEED UP' banner appears mid-video (frame 5), which signals a random speed-up event. This breaks the lesson that the outcome must come from the setup and data alone.
- Show every elimination physically and clearly, with a visible fall or exit, and keep the pace tight. _(caught 3×)_
  - e.g. Eliminations are not shown clearly. England disappears between frames 4 and 5 with only a faint particle effect. Argentina and France vanish without a visible fall. The '3 LEFT' count stays up for many frames, so the middle drags.
- Make the stat-to-size mapping obvious, with the stat visible on each competitor, so the winner visibly follows from the data. _(caught 3×)_
  - e.g. Size does not read as population. Argentina (45.9M), France (68.7M) and England (69.5M) are nearly the same tiny size, and the bold size gap to Brazil looks arbitrary. No stat label is shown during play. The winner seems to come from the shrinking edge, not from the stat.
- Make the arena and competitors fill at least 70% of the frame, with flags and labels readable on a phone. _(caught 3×)_
  - e.g. The arena and flags are small. Argentina, France and England are tiny, and their labels are unreadable on a phone. The arena sits in the middle with large empty black areas above and below it, and it shrinks to a small circle.
- Scale marbles to a large share of the arena width, with obvious size differences that follow the data, and flags readable on a phone. _(caught 2×)_
  - e.g. Marbles are tiny dots with microscopic labels. The GDP-to-size mapping can't be seen: England ($4T) and Argentina ($683B) look nearly the same size. The viewer can't tell why Argentina wins.
- Make the track and mechanic readable at a glance, so the winner visibly follows from the stat. Keep leaderboard order consistent with what is on screen. _(caught 2×)_
  - e.g. The mechanic is unclear. The yellow bars, white diagonals, peg fields and funnels look like a random pachinko board. The winner doesn't follow visibly from the stat. The leaderboard changes order with no clear cause. Late frames show Argentina and Brazil alone while England is listed 1st and is off-
- Show the final elimination physically on screen before the end card. _(caught 2×)_
  - e.g. The final elimination of Brazil is never shown. Frames 4–11 show 2 LEFT with both flags still inside the ring, and the end card appears with Brazil still there. There is no winning moment.
- Use a narrow, tight arena and large competitors so the frame is filled and no stretch of track is empty. _(caught 2×)_
  - e.g. Huge empty areas in most frames: a wide dark arena with sparse pegs and one or two tiny marbles. It looks dead and unfinished.
- Make the arena fill at least 70% of the frame, with large competitors and labels readable on a phone. _(caught 2×)_
  - e.g. Competitors are tiny and the flags and labels are unreadable. France, England and Argentina are about the size of a thumbnail, and the Brazil, France and England labels are microscopic. Size differences are not obvious. The ring takes up a small part of the frame, and large empty black areas are lef
- Make the hook large and readable on a phone, and fade or replace it when the answer appears. _(caught 2×)_
  - e.g. The hook text is small and sits in a dark header bar apart from the action. The 'Which country' hook also stays on screen for the whole video, including after the answer is revealed.
- Keep the arena static and fixed-size for the whole video; never shrink it. _(caught 2×)_
  - e.g. The arena shrinks steadily over the video, from a large ring to a small one. This is the shrinking-arena twist the lessons ban.
- Lock the camera on the leader at all times. Keep the first-place marble and the remaining marbles in frame, and never let them get cut off at the edges. _(caught 2×)_
  - e.g. The first-place marble is not reliably on screen. In the last frames England is not visible while the camera shows Argentina or Brazil. In the end card, France is cut off at the right edge. The camera doesn't follow the leader.
- Show the winner crossing a clear finish line, with the camera locked on the leader, before the end card, and make the end card match what was shown. _(caught 2×)_
  - e.g. No frame shows a clear finish line or Argentina physically crossing it. The video jumps from marbles in a pegged track straight to the ARGENTINA end card. In the final frames the leader is a tiny marble at the far left edge, partly cut off.
- Show every elimination as a large, clear physical fall or exit, and keep the survivors from overlapping. _(caught 1×)_
  - e.g. The eliminations are barely visible. Argentina and France vanish in a tiny splash with no clear fall or exit. England overlaps Brazil, and the "Brazil" label is blocked. The viewer can't tell why each one lost.
- Show the winner clearly crossing the finish line, with the camera on the leader, before the end card. The end card must match that shown result. _(caught 1×)_
  - e.g. The winning moment is missing. The race goes to a white finish bar with Brazil and France still on the track, and then the end card says Argentina. The viewer feels cheated.
- Use only a static, readable obstacle layout with no unexplained objects or events appearing mid-race. _(caught 1×)_
  - e.g. Yellow circles and blobs appear mid-video (frame 8) and the obstacles change between sections. These look like random events or chaos objects, and nothing explains them.
- Fill the vertical canvas with a large arena and competitors, and make flags and labels readable on a phone. _(caught 1×)_
  - e.g. The arena circle fills only about 70% of the frame width and sits in the upper-middle. Huge black areas sit above and below it. The flags are tiny: Argentina, France and England are only a few pixels wide, with unreadable labels.
- Make the winner follow visibly from the stat mapping. Don't present a result that contradicts the displayed data without a visible cause. _(caught 1×)_
  - e.g. France wins even though Brazil is much bigger by population (212.8M vs 68.7M) and England is slightly larger than France (69.5M vs 68.7M). The result doesn't follow from the stat, so viewers feel cheated and the data and winner are inconsistent. Argentina and England are eliminated early, but nothin
- Remove mascots and progress UI that don't explain the mechanic, and make the mechanic readable at a glance. _(caught 1×)_
  - e.g. The mascot emoji and the "N LEFT" counter don't explain the action. The platform isn't clearly shown shrinking or tilting, so the mechanic ('the drop') is unreadable.
- Show the stat value on each competitor and scale sizes so the differences are obvious. _(caught 1×)_
  - e.g. Argentina, France and England are almost the same tiny size. Brazil is bigger, but the size gap between the other three doesn't clearly show the population data. Population numbers aren't shown on the competitors during play.

## Will it fit?
- Keep the completed result visible on the end card, and don't stack labels over the key visual. _(caught 5×)_
  - e.g. The end card dims everything. The flag and the AUSTRALIA label sit over the map, so the finished shape is hidden. The hook text is also greyed out but still visible.
- Zoom the camera on the final piece and show it dropping in and completing the shape clearly before the end card. _(caught 5×)_
  - e.g. The final piece lands at around frame 11 and the end card follows immediately. The last piece closing the hole is small, far from the camera, and never shown up close. The 'last piece decides it' payoff is weak.
- Show the decisive final action large and clear, with the camera close on it, before the end card. _(caught 4×)_
  - e.g. The puzzle mechanic is not readable. Pieces appear as specks and fill the hole gradually, with no visible 'last piece decides it' moment. One piece drifts in from the bottom late in the video. The fit or no-fit result is not legible.
- Zoom the camera on the last piece and show it dropping in and completing the shape for a beat before the end card. _(caught 4×)_
  - e.g. The final piece is small and far from the camera (frames 10-11). The last frame before the end card still shows a dark gap. The shape never visibly completes before the dim end card, so the 'last piece decides it' payoff is missing.
- Keep the completed shape bright and visible on the end card, with the label placed so it doesn't cover the key visual. _(caught 4×)_
  - e.g. The end card dims the map and stacks a big flag and 'AUSTRALIA' over the middle of the silhouette. The completed shape is barely visible, so the result isn't shown.
- Give the target hole and the pieces strong contrast with the background, so the silhouette and every placement read at a glance. _(caught 3×)_
  - e.g. The silhouette is near-black on brown, and the placed pieces are brown on brown. The shape and each placement are hard to read on a phone. Japan's thin, elongated shape is only vaguely recognisable.
- Scale the target shape to fill at least 70% of the visible play area, and fit the orientation or crop to elongated shapes. _(caught 3×)_
  - e.g. The map fills only part of the arena. There are big empty areas to the left, below and above it, plus dark bars at the top and bottom. The shape is not scaled to 70% or more of the frame.
- Zoom the camera on the last piece and hold on it dropping in and completing the shape for a beat before the end card. _(caught 3×)_
  - e.g. The last piece is not shown dropping in with a close-up. The final frames show a small piece sliding in with no camera zoom. The 'last piece decides it' moment is weak. The tiny final gap near the bottom left is hard to notice, and it looks like the video jumps straight to the end card.
- Keep the completed shape bright on the end card, and place the label where it does not cover the key visual. _(caught 3×)_
  - e.g. The end card dims the whole completed shape to a dark overlay. The 'JAPAN' label and flag sit directly over the middle of the map. The hook text is also greyed out. The finished result is not bright or clearly visible.
- Make sure the silhouette is recognisable at a glance. Fit the camera or orientation to elongated shapes so the whole shape fills the frame. _(caught 2×)_
  - e.g. The hook asks 'Which country is this?', but a thin vertical line can't be guessed. Chile's long thin shape needs a zoom or rotation to read as a country. The video is unguessable and gives no payoff.
- Scale and center the target shape to fill at least 70% of the play area, rotating or cropping elongated shapes, and don't leave dead zones or dark bars. _(caught 2×)_
  - e.g. The Japan silhouette fills well under 70% of the frame width and height. It is pushed to the right and leaves big empty brown areas on the left and bottom. Black bars at the top and bottom waste more canvas.
- Zoom the camera on the final piece and hold on it dropping in and completing the shape before the end card. Use high-contrast pieces against the background. _(caught 2×)_
  - e.g. The dark brown pieces on the brown wood board have weak contrast. The final piece is a thin strip at the bottom left and is hard to see. The camera never zooms in on it, so the viewer can't tell the hole was completed, and the last piece doesn't clearly decide the result.
- Keep the completed shape bright on the end card and place the label so it doesn't cover the key visual. _(caught 2×)_
  - e.g. The end card dims the completed shape almost to black and puts the flag and 'JAPAN' label over the middle of the map. The finished shape is barely visible.
- Give pieces strong, distinct color contrast against the background and the hole so every placement reads at a glance on a phone. _(caught 1×)_
  - e.g. Wooden pieces are tan and brown on a brown wood background, and the hole is near-black. Pieces blend into the background and into each other, so each placement is hard to read.
- Rotate or crop elongated shapes and scale them to at least 70% of the play area. Use the full vertical canvas with no dead bars. _(caught 1×)_
  - e.g. The Japan silhouette is thin and diagonal. It fills only about half of the play area, with large empty brown areas on the left and top. Dark bars at the top and bottom waste canvas.
- Zoom the camera on the last piece. Show it dropping in and completing the shape, and hold for a beat before the end card. _(caught 1×)_
  - e.g. The final piece is never shown dropping in and completing the shape. In the last frames it sits at the bottom edge, then the end card appears. The decisive moment has no zoomed-in camera and no hold.
- Keep the completed shape bright on the end card. Put the label where it does not cover the key visual, and replace the hook with the answer. _(caught 1×)_
  - e.g. The end card dims the whole shape to dark brown. The flag and 'JAPAN' sit on top of the shape, and the hook text is greyed out and still showing. The completed shape is not bright or clear.

## Elimination race
- The marble in first place must be on screen the whole time; the camera follows the leader and the leader is never hidden off-screen or behind the leaderboard or hook. **(owner)** _(caught 5×)_
  - e.g. Owner feedback on the first race videos
- Keep the camera locked on the leader and all remaining marbles in frame; show every competitor in the leaderboard. _(caught 4×)_
  - e.g. The first-place marble is often missing or not clearly shown. Frames 6-12 show only one tiny marble, and the leaderboard has three entries while four nations compete. Brazil is missing from the later leaderboards, and it is unclear whether marbles were eliminated or left off-screen. The camera does 
- Show all competitors in the leaderboard, and show every elimination physically and clearly, with leaderboard order matching the screen. _(caught 2×)_
  - e.g. The leaderboard lists only 3 of the 4 competitors. England is missing in some frames, and the order changes between frames without matching what is on screen. England also appears to vanish without a clear physical elimination.
- Always list every competitor in the leaderboard, and show each elimination physically on screen with the order matching the screen. _(caught 1×)_
  - e.g. The leaderboard lists only 3 of the 4 competitors. In the final frames Brazil is still on the track but isn't listed. Eliminations aren't shown clearly, and marbles often vanish or sit off-screen.

## Data showdown
- Keep the arena static and fixed-size for the whole video; the outcome must come from the setup and data alone. _(caught 2×)_
  - e.g. The circular arena visibly shrinks from about 80% of the frame width to about 40% over the video. This is the arena-shrinking twist the owner banned, and it is the format's core mechanic.
