---
type: "format"
niche: "2D Simulations"
status: "experimental"
engine: "sync_wave"
tags: ["format", "experimental", "creative", "music"]
---
# Line them up

**What it is:** ~20 balls, each orbiting its own ring, inner ones faster. Each plays its note when it crosses the line at the top, so waves, spirals and lines form while the music shifts. A big "N% IN SYNC" counter climbs and falls; at the end they all line up at once: "100% IN SYNC".

**State in Dec 2026:** Built-in engine `sync_wave`, added Dec 11 (creative formats request), from the polyrhythm / "100% alignment" trend ([[Polyrhythm and alignment]], [[When 24 polygons hit 100% phase alignment]]). Starts on trial.

**How our engine plays it:** pure maths, no physics: ring i runs minLaps + (balls − 1 − i) laps per cycle, so they meet again exactly at the end. Halfway they form a straight line through the middle.

**Hooks:** waiting for the payoff: "Wait for 100%", "They all line up at the end".
