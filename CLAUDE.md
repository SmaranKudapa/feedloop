# Working on Feedloop

## Feedloop manages channels that can be completely different (Smaran, Dec 8 2026)
Feedloop is a dashboard and backend manager. Channels share NO taste: one may be a faceless sim, another a
narrated story. Every agent prompt is built in ONE place, `instructionsFor()` in `worker/src/instructions.ts`,
from four layers (highest wins):
1. CHANNEL: the owner's rules, `channels.style.instructions` (house rules + a note per agent). Edited on the
   dashboard (channel → Settings → Channel instructions), mirrored to `vault/Channels/<channel>/Channel instructions.md`.
2. FORMAT: the format's `guide` / `design` (`worker/src/formats/index.ts`).
3. FAMILY: engine facts for one kind of video (`worker/src/families.ts`; vault notes in `vault/Families/<group>/`).
4. LEARNED: reviewer lessons, strategist playbook, idea themes. Never override 1-3.
Plus SHARED basics (in instructions.ts) that are true for every channel.
Rules for changes:
- No content preference (how much text, mascot, "no random events", look, tone) in shared code, the SHARED
  basics or `vault/Shared/`. It belongs to a channel's instructions, or to a family if it is a fact about that engine.
- Never add a new hard-coded prompt block in an agent. Add it to the right layer and let `instructionsFor()` place it.
- A new kind of channel needs a family in `families.ts` (until then the channel is `none` and makes no videos).
- Owner rules typed on the Strategy tab go into the channel's instructions, not into lessons.
- `style.brand` is the dashboard look only (colours + mascot on the dashboard). What a video carries for its
  channel (host mascot in the corner, jingle) is `style.video` (`worker/src/brand.ts`); keep it in step with the
  channel's instructions.
- Agents' prompts are previewed on the dashboard (Settings → What the agents are told; `worker_state` `prompts:<channel id>`).

## Formats and the Reviewer must always agree (Smaran, Dec 8 2026)
Every time a format, engine, renderer, roster or on-screen element changes, update in the SAME change:
1. The format's `guide` (what the ideator plans) and `design` (what the reviewer treats as intended) in
   `worker/src/formats/index.ts`.
2. The family's text in `worker/src/families.ts` (ideator plan fields; reviewer last frame, "makes sense",
   random events, allowed text) when the change touches what is on screen or how a video ends.
3. The channel's instructions (dashboard, `channels.style.instructions`) when the change touches a channel rule;
   the SHARED basics in `worker/src/instructions.ts` must never say anything about what is on screen.
4. The channel's vault notes (`vault/Channels/<channel>/`) when it changes how the channel works (rules
   themselves live only in the channel instructions).
5. Bump the format's entry in `RENDER_VERSIONS` when the drawing changes.
6. Invented formats live in the `formats` table, not in code: when their engine is repaired or changed, update the
   row's `guide` and `recipe.design` (what the finished engine really draws and how it ends) too. They get the engine
   notes of the channel's family (`familyFor()` in `families.ts`).
Then read the guide, design and reviewer text side by side and check that nothing contradicts what the
engine actually draws. A reviewer that calls an intended look a bug pauses the format.

After a PR is merged, fixes that only bring the reviewer, ideator rules, format texts and vault back in line
with the formats may be committed straight to `main` (Smaran, Dec 8). Everything else goes through a PR that
Smaran merges, except the overseers' own fixes (`overseer/*` branches): they merge by themselves after the check in
`worker/scripts/overseer-guard.ts` and are watched and undone by the Merge overseer (Smaran, Dec 21 2026). Never let
such a fix change the overseers, the workflow, or what the check allows (`worker/src/overseers/paths.ts`).
