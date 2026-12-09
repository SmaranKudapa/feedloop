# Working on Feedloop

## Formats and the Reviewer must always agree (Smaran, Dec 8 2026)
Every time a format, engine, renderer, roster or on-screen element changes, update in the SAME change:
1. The format's `guide` (what the ideator plans) and `design` (what the reviewer treats as intended) in
   `worker/src/formats/index.ts`.
2. The family-specific text in `worker/src/agents/reviewer.ts` (last frame, "makes sense", random events,
   allowed text) when the change touches what is on screen or how a video ends.
3. The channel's vault notes (`vault/Channels/<channel>/`) when it changes a house rule.
4. Bump the format's entry in `RENDER_VERSIONS` when the drawing changes.
Then read the guide, design and reviewer text side by side and check that nothing contradicts what the
engine actually draws. A reviewer that calls an intended look a bug pauses the format.
