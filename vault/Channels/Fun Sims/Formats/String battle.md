---
type: "format"
niche: "2D Simulations"
status: "experimental"
engine: "string_battle"
tags: ["format", "experimental", "countries"]
---
# String battle

**What it is:** 2-12 country flag balls in a round arena, each tied to the ring by a fan of strings in its colour. Bounces tie new strings, touching a rival's string cuts it, no strings = out, last one holding on wins. Ends on the final standings.

**State in Dec 2026:** Added as a built-in engine (`string_battle`) on Dec 7 from Smaran's reference. Starts as an experiment; its first video gets the next automatic slot.

**How our engine plays it:**
- One chip per country under the arena: flag, name, live string count (crossed out when out).
- A fan is swept one string at a time (a quick run of plucks), not all at once.
- Balls speed up steadily; after ~60% of the length bounces stop adding strings, so it resolves on time.
- The engine tries several string counts/seeds headlessly and keeps the one that ends near the planned length with the outs spread out.
- Last 3 strings: ball and chip pulse red.

**What works:** 3-6 countries; underdog vs giants, neighbours, rivals, a region. Distinct bright colours (the colour is the strings).

**Hooks:** [[Hook - Pick your side]], [[Hook - Question in the first second]]

**Reference:** [[1 South American Country vs 5 Western Giants - Who Survives]]
