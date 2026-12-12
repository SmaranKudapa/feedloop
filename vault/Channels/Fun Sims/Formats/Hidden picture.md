---
type: "format"
niche: "2D Simulations"
status: "experimental"
engine: "picture_drop"
tags: ["format", "experimental", "creative"]
---
# Hidden picture

**What it is:** ~1,500 small balls pour from a sweeping spout into a glass jar. Every ball is already the colour of the spot it will end up in, so a hidden picture builds up from the bottom and is complete when the jar is full. The end names it ("IT WAS ... OCTOPUS").

**State in Dec 2026:** Built-in engine `picture_drop`, added Dec 11 when Smaran asked for creative, non-country formats ("the country aspect is getting old"). Starts on trial.

**How our engine plays it:**
- The engine runs the whole pour once without drawing to learn where each ball lands, then colours every ball from the picture at its final spot. The render repeats the same physics exactly, so the picture forms.
- Pictures are colour emoji from the Noto Color Emoji font (OFL licence), picked by key from the library in `worker/src/render/creative.ts` (`PICTURES`, ~85 pictures). The runner installs `fonts-noto-color-emoji`; a hard QA floor stops a video if the picture didn't draw (missing font).
- Backdrop behind the picture is light, or dark behind a bright picture, so the shape always reads.
- The ideator never reuses a recent picture (like Will it fit? shapes).

**What works (expected):** pictures with a distinctive silhouette and colours (octopus, T-rex, pizza, rainbow). The guess is the hook: "Guess the picture before the jar fills". Never name or hint at the picture in the title.

**Hooks:** [[Hook - Question in the first second]]
