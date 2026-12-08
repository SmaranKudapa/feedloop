---
type: "format"
niche: "2D Simulations"
status: "active"
engine: "cog_crusher"
tags: ["format", "active", "crusher"]
---
# Cog crusher

**What it is:** A cog rolls around inside a toothed ring gear (gravity on). Both have real teeth: balls settle into the divots between the ring's teeth and are crushed when a cog tooth meshes into their divot. New balls come out of the centre of the ring (Smaran, Dec 7). The cog moves faster and grows only up to half the ring (Dec 7); every crush grows the cog until it fills the ring, then the ring explodes. Counter = balls crushed.

**State in Dec 2026:** Built-in engine `cog_crusher` (family `crush-sim`), added Dec 7 2026 from Smaran's references. Starts active on Crush Labs.

**How our engine plays it:**
- Starts with one ball (optionally a named hero ball with a tagline under the arena).
- A ball is crushed only when two machine parts (or a part and the rim) squeeze it from opposite sides, so dodging is real chance.
- The engine tries several seeds and machine speeds and keeps the run that explodes at ~86% of the planned length.
- House style from `crush-core.ts`: no top text, no end card, counter under the arena, explosion ending.
- Knobs: custom.target 600-3000 (crushes to fill the ring), plus the shared ones (multiply, startBalls, ballSize, hero/heroColor/tagline).

**Hooks:** [[Hook - Hero ball tagline]], [[Hook - Guess the count]]

**Reference:** [[Every Crushed Ball Makes the Cog Bigger - Will It Fit]]
