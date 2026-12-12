---
type: "format"
niche: "2D Simulations"
status: "experimental"
engine: "melody_web"
tags: ["format", "experimental", "creative", "music"]
---
# Song string art

**What it is:** a glowing ball darts around a ring in the real rhythm of a famous public-domain song. Each note is a touch on the ring and leaves a coloured string, so the song weaves a string-art pattern. The end names the song.

**State in Dec 2026:** Built-in engine `melody_web`, added Dec 11 (creative formats request). The same melody library as Name that tune, with a much stronger picture. Starts on trial.

**How our engine plays it:** each note moves the ball a fixed share of a lap (default the golden ratio, 0.382) plus a little per pitch, so every song draws its own pattern. String colour = pitch. The ball moves at whatever speed the rhythm needs (not bouncing physics; the reviewer knows this).

**Hooks:** [[Hook - Which song is this]]. Never reveal the song in the title.
