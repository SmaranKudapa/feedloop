---
type: "format"
niche: "2D Simulations"
status: "active"
engine: "iris_crusher"
tags: ["format", "active", "crusher"]
---
# Iris crusher

**What it is:** Steel bars on pivots around the ring close like a camera iris every ~3 s (no gravity, since Dec 7). Everything inside is crushed and the next generation (x3) blooms from the centre as it opens. When a generation can't fit, the ring explodes.

**State in Dec 2026:** Built-in engine `iris_crusher` (family `crush-sim`), added Dec 7 2026 from Smaran's references. Starts active on Crush Labs.

**How our engine plays it:**
- Starts with one ball (optionally a named hero ball with a tagline under the arena).
- A ball is crushed only when two machine parts (or a part and the rim) squeeze it from opposite sides, so dodging is real chance.
- The engine tries several seeds and machine speeds and keeps the run that explodes at ~86% of the planned length.
- House style from `crush-core.ts`: no top text, no end card, counter under the arena, explosion ending.
- Knobs: custom.arms 4-8, plus the shared ones (multiply, startBalls, ballSize, hero/heroColor/tagline).

**Hooks:** [[Hook - Hero ball tagline]], [[Hook - Guess the count]]

**Reference:** [[6 Gears Crushing 2,150 Balls Until The Ring Explodes]]
