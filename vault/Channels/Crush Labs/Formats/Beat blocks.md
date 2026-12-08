---
type: "format"
niche: "2D Simulations"
status: "active"
engine: "beat_blocks"
tags: ["format", "active", "crusher"]
---
# Beat blocks

**What it is:** Heavy blocks on thin spokes drift around the ring and slam together on every beat (the slams are the kick drum). Balls between two blocks are crushed (x2).

**State in Dec 2026:** Built-in engine `beat_blocks` (family `crush-sim`), added Dec 7 2026 from Smaran's references. Starts active on Crush Labs.

**How our engine plays it:**
- Starts with one ball (optionally a named hero ball with a tagline under the arena).
- A ball is crushed only when two machine parts (or a part and the rim) squeeze it from opposite sides, so dodging is real chance.
- The engine tries several seeds and machine speeds and keeps the run that explodes at ~86% of the planned length.
- House style from `crush-core.ts`: no top text, no end card, counter under the arena, explosion ending.
- Knobs: custom.blocks 2-4, custom.bpm 90-150, plus the shared ones (multiply, startBalls, ballSize, hero/heroColor/tagline).

**Hooks:** [[Hook - Hero ball tagline]], [[Hook - Guess the count]]

**Reference:** [[One ball - three smashing blocks on the beat]]
