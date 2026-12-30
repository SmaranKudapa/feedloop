# Footage agent

Finds more footage for Diggy Clips by itself. It is a scheduled task in Claude ("Feedloop footage agent"), not part of the
worker, because BloxClips' file host refuses Feedloop's servers and the campaign briefs need the owner's sign-in. It uses the
owner's Chrome, so it only works while his PC is on.

- **When:** every day. It stops right away while there is footage for 7 days or more (7 × videos a day).
- **Where:** Content Rewards (search "roblox"). MetaClip's game campaigns want your own gameplay (checked Dec 26 2026), so it only looks there for ones that hand out footage.
- **May join by itself** (owner, Dec 26 2026): free Roblox campaigns on Content Rewards that provide footage and take YouTube. It never submits clips, never pays, never connects accounts.
- **Only provided footage:** files from the campaign's own footage page. Never YouTube, never other clippers' videos.
- **Skips** campaigns that need something Feedloop can't do: a new themed account, a voiceover, a pinned comment, own gameplay.
- **Adds** each clip as a `footage` row (permission `campaign`, paid, with the campaign's rules, caption line and end line). Files are shrunk and kept in Drive folders "Feedloop footage - <game>".
- **Cleans up:** when a campaign is out of budget or closed, its unused clips are set to `removed`, so nothing is posted for a campaign that no longer pays.
