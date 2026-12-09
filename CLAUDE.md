# Working on Feedloop

## Formats and the Reviewer must always agree (Smaran, Dec 8 2026)
Every time a format, engine, renderer, roster or on-screen element changes, update in the SAME change:
1. The format's `guide` (what the ideator plans) and `design` (what the reviewer treats as intended) in
   `worker/src/formats/index.ts`.
2. The family-specific text in `worker/src/agents/reviewer.ts` (last frame, "makes sense", random events,
   allowed text) when the change touches what is on screen or how a video ends.
3. The shared ideator rules (`RULES` in `worker/src/agents/ideator.ts`) when they say anything about what is on
   screen; the format's guide wins, but the rules must not contradict it.
4. The channel's vault notes (`vault/Channels/<channel>/`) when it changes a house rule.
5. Bump the format's entry in `RENDER_VERSIONS` when the drawing changes.
Then read the guide, design and reviewer text side by side and check that nothing contradicts what the
engine actually draws. A reviewer that calls an intended look a bug pauses the format.

After a PR is merged, fixes that only bring the reviewer, ideator rules, format texts and vault back in line
with the formats may be committed straight to `main` (Smaran, Dec 8). Everything else goes through a PR that
Smaran merges.
