---
type: family
family: "studio"
tags: [family, engine]
---
# Roblox scripting skits engine

Turns a written plan into a Roblox-looking 3D skit (`worker/src/render/studio/`, planning in `worker/src/studio/store.ts`, family `studio` in `worker/src/families.ts`). Made for One Million Studios (the owner's old NAS Group channel), from his own best explainer, "RemoteEvents & RemoteFunctions EXPLAINED in 60 seconds!" (Dec 26 2026). Facts about what it does, not taste: the channel's taste lives in its Channel instructions.

- Two characters: Diggy (black suit, red tie, metal bucket helmet with blue horns, "^ ^" eyes) explains; Noob (yellow head and arms, green shirt, blue legs, red cap, classic smile) asks and jokes. Both are Roblox R6 rigs: no elbows or knees, 18 moves, 8 faces, a mouth that moves on the words.
- Voices: both are the owner's own voice, cloned zero-shot with Chatterbox Turbo (MIT) from his RemoteEvents short (`worker/assets/voices/diggy.wav`, `nooby.wav`, 19 s each, cleaned). Nooby is his voice with a filter; he said cloning it is fine (Dec 26 2026). Free, on the worker's CPU.
- Picture: black frame, the 3D scene in a letterbox band (16:9 for the lobby and close-ups, taller for the whiteboard), the title above it in the first shot only, captions under it (exactly what is said, blue for Diggy, yellow for Noob), white code cards sliding into the black bars, and the closing words over the last shot.
- Sets: lobby, close_noob, close_diggy, board, board_close, board_angle, wide. A new set is a cut. The world is a blue studded platform on a green baseplate with block towers and block trees.
- The whiteboard is a live picture: Studio-style items (an icon and the class name, drawn by the engine, not Roblox's own icons), buttons, coins, words, checks and crosses land on the word that names them, or Diggy throws them on; red arrows show which way the message goes.
- Code: every plan carries "program", the complete scripts its snippets come from. They are type-checked in strict mode with Roblox's API by luau-lsp (MIT) before anything is drawn; any error stops the video. Every snippet has to be found in the program, except a card marked "wrong" (the bug in Spot the bug), drawn with a red frame.
- Topics are found over time: a bank in `worker_state` (`studio-topics:<channel id>`), refilled from Roblox's announcements and Creator Hub updates, trending games, beginner questions, and the old shorts' best topics. A topic is never used twice.
- Formats: Concept explained, X vs Y, Spot the bug, How to make it. The Format Lab invents more as variants (a new shape of skit on the same stage); the strategist keeps what works.
- Before rendering, every line is drawn once and the writer looks at the pictures and fixes the plan.
- Sound: the voices, a quiet music bed under the whole video that ducks under the voices, pops when things land, a whoosh when a code card slides in. All made in code, nothing to license.
- Pop-ups: outside the board shots, each pop item is a picture on a small board with a wooden stick, dropped in from the top of the picture beside the speaker; it swings, settles and stays for that shot (his request, Dec 27). Placed in screen space so it never covers a face.
- Roblox look (his ask, Dec 27: "even closer to looking like roblox"): matte SmoothPlastic-style colours, the round default Roblox head with the face wrapped on it, Diggy's eyes just under a metal bucket with blue bands, Noob's red cap reads ROBLOX, flat grass, haze, round trees, a cream studded rim with yellow blocks, a striped pillar, and a whiteboard with a white frame and wooden poles, all matched to his RemoteEvents short.
