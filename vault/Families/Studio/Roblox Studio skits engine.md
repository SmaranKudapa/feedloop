# Roblox Studio skits engine

For channels whose videos are cartoons recorded inside Roblox Studio (One Million Studios). Made with Smaran on Dec 29 and 30, 2026.

## How a video is made
0. **Kind**: simple concept, advanced concept, or no scripting at all (Smaran, Dec 30 2026). Each gets the same number of videos until 4 of each were judged by viewers, then its share follows its results, never under 10% (`worker/src/studio/kinds.ts`, Strategy tab).
1. **Topic**: a bank that refills itself from new Roblox features, trending games, what beginners get stuck on, and what did well. Never twice.
2. **The object**: six ideas for a physical thing that works exactly like the topic. The best one becomes the skit.
3. **Script**: checked for length, word for word code cards, and with Roblox's own API (strict Luau).
4. **Voices**: Smaran's cloned voice. Everything after this is timed to it.
5. **Animation**: written beat by beat in Luau and looked at in previews, then watched whole by a "stranger".
6. **Recording**: in Roblox Studio on Smaran's PC (`docs/studio-recorder.md`). Until then the post is waiting.
7. **Finish**: voices, sounds, music, title, captions, code cards. Then the reviewer, then the queue.

## Facts about the engine
- A skit is one ModuleScript that runs with `SkitKit`. The same code makes the preview and the recording.
- Two characters: Diggy (his normal voice) and Nooby (the same voice, pitched up). Laughs, "oof", "ow" and screams are real recordings.
- A line of one or two words has to be one of the real recordings; the clone needs at least three words.
- Studio's recorder stops at 30 seconds, so longer skits are recorded in pieces that overlap and are joined where they match.
- A minimized Studio window records a white picture.
- Reference skit: `worker/scripts/roblox/films/remote_events.json`.
