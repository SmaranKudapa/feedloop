---
type: "format"
status: "experimental"
origin: "generated"
format_id: "tilt_scale"
channel: "Fun Sims"
niche: "2D Simulations"
tags: ["format", "invented"]
---
# Which side is heavier?

**State:** experimental since 2026-12-21

Two countries drop flag balls, one per million people, onto the two pans of a big balance scale, and viewers pick which side tips down.

## Why
pour_the_pile is the best active format (+22%, n=5): a real stat, two sides, a physical fill. A balance scale keeps that "pick a side, watch it fill" hook but adds a new payoff that people can see at once: the beam slowly tips. Pick-your-side is a proven breakout hook. The beam tilts live, so the lead changes and viewers wait for the last drop. Videos should run 40s+ because that length lifts best. The hook is a plain question about a clear stat, as the strategist advises. The format differs from pour_the_pile because the beam moves and the winner is whichever side ends lower. It also differs from the retired formats.

## Design
SETUP: Vertical 9:16 frame on a dark background (#0f1218). A large balance scale fills the frame. A central pillar and a pivot sit in the middle. A beam is pivoted on top, with a pan hanging at each end. Pans are wide, with short walls, so balls stay in. Two competitor countries are fixed, with left and right sides. Each side has a big flag and country name above its pan, and a faint colour accent. The two sides use clearly different vivid colours. Pip stays in the bottom-left corner. The pivot is a planck.js revolute joint with angular damping, so the beam tilts smoothly. The beam's tilt is real physics: it follows the total weight in each pan.

COMPETITORS: exactly 2 real countries, with a real stat from this list: population, area, gdp. Values come from the data source and are never invented. Each ball is a flag ball. Ball count per side = value divided by a unit, with the unit picked so the larger side gets about 60-90 balls. Each ball has the same mass. The smaller side gets a proportional count, with a minimum of 6 balls. Choose pairs whose values differ by at least 15%, and no near ties. Pairs should be well-known and make the answer non-obvious, for example India vs China population gap or Brazil vs Nigeria and Pakistan. The hook asks about the same stat the balls show.

FLOW: Two spouts above the pans drop balls alternately, left and right, at the same rate of about 3 balls per second per side, until each side has dropped its own count. The side with fewer balls runs out sooner, so the other side keeps adding for several seconds. This produces a late shift in the lead that nobody can know in advance. Early on, the beam hovers near level because both sides add balls at the same rate. After the smaller side's balls run out, the beam tips slowly to the heavier side. The tilt is a pure result of the counts. There are no random events, speed-ups or chaos.

TENSION: Balls are large, so each one visibly moves the beam. The beam creaks and tilts by a few degrees with each ball. A soft tick sounds on each landing, and its pitch rises with the pan's total, so the heavier side sounds higher. The last 5 seconds slow the camera into a slight zoom on the pivot. A low drum swell builds as the final balls fall. Then one beat of silence. The beam settles.

TEXT: Hook at the top: a plain question like "Which has more people: India or Indonesia?" It states the stat and names the countries. No numbers in the hook. One live counter only. It is a small ball count under each pan, which updates as balls land. At the end, the hook fades out fully, then the answer shows: the winner's flag and name with its real value, followed by a short two-line leaderboard of both values. No subtitles, no intro or outro phrases.

END: The heavier pan sinks to the bottom with a clear thud and a bounce, and the lighter pan lifts. Hold for 1.5 s on the settled scale, then fade the scene as the answer card appears. Length 40-45s, with ~34s of dropping and ~6s for the settle and the answer.

LAYOUT: The scale fills at least 75% of the frame width and height. The pans are big enough for 90 balls to stack in 2-3 layers, with no dead space. The camera is fixed, so the whole scale stays in view.

HOOK QUESTION: "Which side tips down?" The viewer picks left or right in the first second.

[Test render](https://gwiqzgkdbaevdiupkmfx.supabase.co/storage/v1/object/public/videos/formats/tilt_scale.mp4)
