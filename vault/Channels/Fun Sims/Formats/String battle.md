---
type: "format"
niche: "2D Simulations"
status: "active"
engine: "string_battle"
tags: ["format", "experimental", "countries"]
---
# String battle

**What it is:** 2-12 country flag balls in a round arena, each tied to the ring by a fan of strings in its colour. Bounces tie new strings, touching a rival's string cuts it, no strings = out, last one holding on wins. Ends on the final standings.

**State in Dec 2026:** Added as a built-in engine (`string_battle`) on Dec 7 from Smaran's reference. Active in the rotation.

**How our engine plays it:**
- One chip per country under the arena: flag, name, live string count (crossed out when out).
- Every rival string a ball touches (its flag plus its colour ring) is cut on that frame and vanishes at once; Smaran checked this (Dec 7): a string the ball visibly crosses must never survive.
- Opening (Smaran, Dec 7, from "Last Strings Standing"): all balls start together in the middle, each tied by a dense fan (75 strings for up to 4 countries) to its OWN slice of the ring, so the arena opens as n coloured regions.
- The pace comes from ball speed (cuts and bounces both scale with it). Balls speed up steadily; after ~60% of the length bounces stop adding strings, so it resolves on time.
- The engine tries several string counts/seeds headlessly and keeps the one that ends near the planned length with the outs spread out.
- Last 3 strings: ball and chip pulse red.

**What works:** 3-6 countries; one against several, neighbours, rivals, a region. Distinct bright colours (the colour is the strings). Titles name the countries and never call one giant, tiny or an underdog.

**Hooks:** [[Hook - Pick your side]], [[Hook - Question in the first second]]

**Reference:** [[1 South American Country vs 5 Western Giants - Who Survives]]
