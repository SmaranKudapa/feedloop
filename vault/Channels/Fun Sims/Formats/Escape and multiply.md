---
type: "format"
niche: "2D Simulations"
status: "experimental"
engine: "escape_multiply"
tags: ["format", "experimental", "creative"]
---
# Escape and multiply

**What it is:** one ball inside ~24 spinning neon rings, each with a gap. When a ball slips out through the innermost ring's gap, the ring shatters and 2 new balls appear in the middle. A big counter shows the ball count. It ends when the last ring breaks ("ESCAPED WITH 47 BALLS").

**State in Dec 2026:** Built-in engine `escape_multiply`, added Dec 11 (creative formats request). A remake of the retired Ring escape with the "every escape = more balls" rule from the most-viewed sims. Starts on trial.

**How our engine plays it:**
- No gravity, constant ball speed, balls bounce off each other.
- Outer rings have smaller gaps (gap ∝ 1/√radius), which keeps the breaks evenly paced instead of running away as balls multiply.
- The engine times the run: it tries gap sizes headlessly and keeps the one that ends ~3 s before the planned length.
- With a melody set, every bounce plays the next note of a public-domain song.

**Hooks:** the rule plus a count question: "Every escape = 2 more balls. How many at the end?"
