"""Generates the Feedloop Obsidian vault (vault/) from structured research data.
Re-runnable: it only writes notes, never deletes ones you added by hand."""
import json, os, re, textwrap

ROOT = os.path.join(os.path.dirname(__file__), "..", "vault")
NICHE = "2D Simulations"
CHANNEL = "Fun Sims"
N = f"Channels/{CHANNEL}"
# hooks and principles that only fit this channel live in its folder, the rest in Shared/
CHANNEL_ONLY = {"Which song is this", "Will it fit", "Progress counter", "Seeded fairness"}

def slug(s):
    s = re.sub(r"[\\/:*?\"<>|#^\[\]]", "", s)
    return re.sub(r"\s+", " ", s).strip()[:90]

def write(path, body, overwrite=True):
    full = os.path.join(ROOT, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    if not overwrite and os.path.exists(full):
        return
    with open(full, "w", encoding="utf-8") as f:
        f.write(textwrap.dedent(body).lstrip())

def fm(d):
    lines = ["---"]
    for k, v in d.items():
        if v is None:
            continue
        if isinstance(v, list):
            lines.append(f"{k}: [{', '.join(json.dumps(x) for x in v)}]")
        else:
            lines.append(f"{k}: {json.dumps(v)}")
    lines.append("---\n")
    return "\n".join(lines)

# ---------------------------------------------------------------- hooks (shared)
HOOKS = {
    "Question in the first second": "Put the stakes on screen at frame 0 as a question the viewer must stay to answer (Will it escape? Who wins? Will it fit?). Shorts are judged on the first 1-2 seconds of hold.",
    "Pick your side": "Give viewers an identity to root for (their country, team, colour, character). Comments fill with people declaring sides, which is the cheapest engagement signal there is.",
    "Which song is this": "The motion plays a recognisable melody note by note. Recognition is a dopamine hit and the comments become a guessing game.",
    "Surprise ending": "Titles and captions promise the ending is unexpected ('What was that ending?!'). Works only if the sim genuinely delivers a twist in the last seconds.",
    "Will it fit": "Closure tension: pieces fill a hole or outline and the last piece decides it. The brain wants the gap closed.",
    "Requested by you": "Frame the video as an answer to a viewer request ('You asked for the coconut!'). Rewards commenters and invites more requests.",
    "Progress counter": "A visible number climbing toward a goal (rings broken, % filled, bounces) gives the viewer a reason to wait for 100%.",
    "Real stakes from real data": "Tie the sim's rules to a real statistic (population, speed, wins) and reveal the stat at the end, so the result feels like it means something.",
}
for h, body in HOOKS.items():
    where, scope = (f"{N}/Hooks", "channel") if h in CHANNEL_ONLY else ("Shared/Hooks", "shared")
    write(f"{where}/Hook - {h}.md", fm({"type": "hook", "scope": scope, "tags": ["hook"]}) + f"# Hook: {h}\n\n{body}\n\nUsed by: see backlinks.\n")

PRINCIPLES = {
    "Retention first": "Both YouTube Shorts and TikTok rank primarily on whether people keep watching: swipe-away in the first seconds, completion, then rewatches. Likes and comments multiply good retention; they don't replace it.",
    "Loop endings": "Rewatches count as a strong positive signal. End on a beat that connects back to the opening (the board resets, the question reappears) so the replay feels intentional.",
    "Mid-video twist": "A rule change around 35-45% of the runtime re-hooks viewers who are about to swipe. It must be visible and announced (banner + sound).",
    "Audio is half the video": "Collision sounds mapped to a musical scale (pentatonic never clashes) made the 2023-24 ball trend. Silence or generic music loses the ASMR effect.",
    "Relatability beats abstraction": "Abstract coloured balls are saturated in 2026: new channels in that lane post daily and their medians sit in the tens of thousands. Breakouts attach the physics to something viewers already care about: a country, a song, a team, a familiar object.",
    "Compilations for long-form": "Long-form sim channels that break out bundle many one-rule sims ('And 11 more...') or run a full tournament with chapters. Single standalone sims stall as long-form.",
    "Comment request loop": "Pin a comment asking what to do next, read the replies, make the most-liked request and credit it on screen. It turns one video into a series with built-in demand.",
    "Seeded fairness": "Country/competitor channels increasingly publish the random seed or say results are unscripted. Viewers argue less about rigging and more about their pick.",
}
for p, body in PRINCIPLES.items():
    where, scope = (f"{N}/Principles", "channel") if p in CHANNEL_ONLY else ("Shared/Principles", "shared")
    write(f"{where}/{p}.md", fm({"type": "principle", "scope": scope, "tags": ["principle"]}) + f"# {p}\n\n{body}\n")

PLATFORM = {
    "YouTube Shorts signals (2026)": "First-2-second hold, view-through rate and loops drive distribution. Every replay counts as a view since March 2025, so loopable endings inflate both views and the ranking signal. Shorts under ~30s with very high completion get pushed hardest.",
    "TikTok signals (2026)": "Rewatch/loop rate, completion, shares (external shares weigh most) and meaningful comments. Follower count matters little; small accounts can go viral on one upload. Comment CTAs raise comment rates several-fold.",
    "Instagram Reels notes": "In one creator's coding-sims experiment (Green Code), Instagram unexpectedly outperformed TikTok for views and followers, and maze/algorithm clips beat ball sims there. Worth posting everywhere and letting the analyst compare.",
}
for p, body in PLATFORM.items():
    write(f"Shared/Platforms/{p}.md", fm({"type": "platform", "scope": "shared", "tags": ["platform"]}) + f"# {p}\n\n{body}\n")

# ---------------------------------------------------------------- formats (niche)
FORMATS = {
    "Ball escape rings": ("Balls bounce inside spinning rings with gaps; escaping shatters the ring.", ["Question in the first second", "Progress counter"], "saturated", "The 2024 'Will the ball escape?' meme. Huge then, crowded now."),
    "Multiplying balls": ("Every collision or bounce spawns another ball until the screen fills.", ["Progress counter", "Requested by you"], "saturated", "Still lands 100K-500K when the container is a recognisable shape (emoji objects)."),
    "Grow until full": ("A ball grows each bounce until it fills the container.", ["Progress counter", "Question in the first second"], "saturated", "Peaked with song-sync versions in late 2023."),
    "Song sync bounce": ("Each collision plays the next note of a melody.", ["Which song is this"], "evergreen", "The single biggest lever historically (tens of millions). Melody recognition is the hook, not the physics."),
    "Musical marble staircase": ("Marbles roll down steps; each step is a note, so the run plays a song or chord.", ["Which song is this"], "rising", "14M on an Aug 2026 short; several new channels built on it."),
    "Perfect fit puzzle": ("Pieces slide or flip into a shaped hole until it is exactly filled.", ["Will it fit"], "rising", "SatisfyingShortly's breakout in Nov 2026: one short hit 16.7M within a week."),
    "Shape fill marble machine": ("Thousands of marbles travel a machine and fill shapes, often backing up in reverse.", ["Progress counter"], "niche", "Long-form ambient format with chapters."),
    "Colour duel rage mode": ("Two named colours fight with HP; 'rage mode' escalates speed.", ["Pick your side", "Surprise ending"], "active", "Roughly 0.5M-1.2M per short for a 2026 channel."),
    "Battle royale arena": ("Many labelled competitors bump/fight until one survives.", ["Pick your side", "Question in the first second"], "active", "Works when competitors mean something to viewers."),
    "Elimination marble race": ("Marbles race obstacle stages; last places are eliminated each round.", ["Pick your side", "Progress counter"], "evergreen", "MIKAN's survival race reached 43M; country versions dominate 2026 uploads."),
    "Country tournament": ("Countries as flag balls/marbles/squares compete in elimination rounds.", ["Pick your side", "Real stakes from real data"], "crowded-but-strong", "Many new 2026 channels. Differentiators seen: population-scaled sizes, stat cards, revenge rounds, published seeds, leagues."),
    "Stat-driven tournament": ("Each competitor's physics is set by a real statistic, revealed at the end.", ["Real stakes from real data", "Pick your side"], "emerging", "Ground Truth (4 stats per country) and Flagfall (size = population) point at it; few channels do it rigorously."),
    "Persistent marble league": ("Recurring named competitors with standings across episodes (lore).", ["Pick your side"], "evergreen", "Jelle's Marble Runs built a 1.4M-sub brand on personified marbles and seasons."),
    "Rules-per-ball chaos": ("Each ball has a different rule (one ignores gravity, one teleports, one grows).", ["Pick your side", "Surprise ending"], "experimental", "Strong concept, under-exploited."),
    "Territory takeover": ("Teams capture grid cells (pong-wars style) until one owns the map.", ["Pick your side", "Progress counter"], "experimental", "Low 2026 numbers so far; better with recognisable teams."),
    "Chaos and pendulums": ("Double pendulums, butterfly effect, many near-identical starts diverging.", ["Surprise ending"], "niche", "Educational appeal; modest Shorts numbers."),
    "Polyrhythm and alignment": ("Many orbits/polygons hit phase alignment at a teased timestamp.", ["Progress counter"], "niche", "Tens of thousands; nice audio."),
    "Evolution and life sims": ("Creatures evolve or colonies emerge over time.", ["Real stakes from real data"], "long-form", "Primer's natural-selection video has 15M+; mostly long-form explainers."),
    "Algorithm visualisers": ("Mazes, sorting, pathfinding, AI learning shown visually.", ["Progress counter", "Surprise ending"], "niche", "Code Bullet-style AI learning has a big audience; maze clips did best in one cross-platform test."),
    "Speed and size comparisons": ("Characters or objects ranked by racing/size in one engine.", ["Pick your side"], "viral-adjacent", "Aug 2026 'fastest cartoon characters' comparison spawned a TikTok meme; rankings channels pull hundreds of millions weekly."),
}
for f, (what, hooks, status, note) in FORMATS.items():
    write(f"{N}/Formats/{f}.md", fm({"type": "format", "niche": NICHE, "status": status, "tags": ["format", status]}) +
          f"# {f}\n\n**What it is:** {what}\n\n**State in Dec 2026:** {note}\n\n**Hooks:** " + ", ".join(f"[[Hook - {h}]]" for h in hooks) + "\n\nReferences: see backlinks.\n")

# ---------------------------------------------------------------- channels
CHANNELS = {
    "satisfying.ba11s": ("Originator of the song-sync bouncing ball wave (Kerosene, late 2023).", "https://www.youtube.com/@satisfying.ba11s"),
    "CodeCraftedPhysics": ("~476K subs / ~327M views (Nov 2026). Ring escapes, rule-per-ball, surprise-ending titles.", "https://www.youtube.com/@codecraftedphysics"),
    "FuncFlow": ("~123K subs, ~125M views from only 55 videos (Oct 2026). Early ball-trend channel.", "https://www.youtube.com/@funcflow"),
    "Satisfying Physics Simulation": ("~13K subs, ~36M views (Dec 2026), ~9M views/28d. Emoji-shaped containers and viewer requests; recent median ~46K.", "https://www.youtube.com/@satisfyingphysicssimulation"),
    "SatisfyingShortly": ("Started Oct 23 2026; ~96M views by Dec 4. Perfect-fit wood puzzles and musical marble steps; 6-second shorts.", "https://www.youtube.com/@satisfyingshortly"),
    "Satisfying 2D Sims": ("Started Jul 2026; ~50M views, ~409K views/day. One ball, one rule, every bounce a note.", "https://www.youtube.com/@satisfying2dsims"),
    "Satisfying 3D Sims": ("Started Mar 2026; ~112M views total but recent short median ~10K: volume without differentiation decays.", "https://www.youtube.com/@satisfying3dsims"),
    "Marks Marble Racing": ("Algodoo country/meme races (countries vs Sprunki vs Italian brainrot). Median ~22K, peaks ~330K.", "https://www.youtube.com/channel/UC_AZXYsNBNIbjGMJy7yBXKA"),
    "MIKAN": ("Algodoo survival marble races with 24 colours; one race at 43M views.", "https://www.youtube.com/results?search_query=MIKAN+marble+race+algodoo"),
    "Veltrix Player": ("2026 colour duels with 'rage mode'; ~0.5-1.2M per short.", "https://www.youtube.com/results?search_query=Veltrix+Player"),
    "Marble Run Freedom": ("Started Mar 2026; ~1.31B views, 474K subs. Marble runs with named 'performer' marbles.", "https://www.youtube.com/@marblerunfreedom"),
    "Jelle's Marble Runs": ("Personified marbles, Marble League seasons; ~1.44M subs, ~198M views.", "https://www.youtube.com/@JellesMarbleRuns"),
    "Sim Curious": ("Long-form compilations; breakouts come from 'And 11 more' bundle titles.", "https://www.youtube.com/@simcurious4k"),
    "Primer": ("Evolution simulation explainers; natural selection video 15M+.", "https://www.youtube.com/@PrimerBlobs"),
    "Code Bullet": ("AI-learns-to-X programming entertainment; ~3.5M subs.", "https://www.youtube.com/@CodeBullet"),
    "Flagfall": ("2026 country physics battles; countries sized by population, revenge round.", "https://www.youtube.com/results?search_query=Flagfall+countries"),
    "SimuArena": ("2026 100-country marble tournaments with 10 obstacle rounds.", "https://www.youtube.com/results?search_query=SimuArena"),
    "Race Roulette": ("2026 195-nation elimination races; ships a free playable game.", "https://www.youtube.com/results?search_query=Race+Roulette+marble"),
    "Ground Truth": ("2026 stat-driven country tug-of-war tournaments.", "https://www.youtube.com/results?search_query=Ground+Truth+tug+of+war+countries"),
    "Alfa Square": ("2026 country square battles with weapons and simple AI.", "https://www.youtube.com/@alfasquare2"),
    "Apex Marbles": ("2026 country marble league with published seeds and divisions.", "https://www.youtube.com/results?search_query=Apex+Marble+Nations"),
}
for c, (desc, url) in CHANNELS.items():
    write(f"{N}/Benchmarks/{slug(c)}.md", fm({"type": "channel", "niche": NICHE, "url": url, "tags": ["channel"]}) + f"# {c}\n\n{desc}\n\n[Open channel]({url})\n\nVideos: see backlinks.\n")

# ---------------------------------------------------------------- references
# (title, channel, url, views, published, formats, hooks, why)
REFS = [
    ("Crazy melody bouncing ball (Kerosene)", "satisfying.ba11s", "https://www.youtube.com/shorts/rgjeRfHFjms", 38277311, "2023-11-29", ["Song sync bounce"], ["Which song is this"], "Each bounce played the next note of a song people knew. The physics was simple; the melody did the work."),
    ("I know this from somewhere", "satisfying.ba11s", "https://www.youtube.com/watch?v=PN3d6AsYTag", 18000000, "2024-01-28", ["Grow until full", "Song sync bounce"], ["Which song is this"], "Title is a recognition tease; growing ball + shrinking border adds a progress bar."),
    ("Is this what I think it is?", "satisfying.ba11s", "https://www.youtube.com/shorts/fTXWXFvAmzg", 13979692, "2023-12-18", ["Grow until full", "Song sync bounce"], ["Which song is this", "Progress counter"], "Same recognition tease, ball fills the circle."),
    ("A new ball is created whenever there's a collision", None, "https://www.youtube.com/shorts/0nXnjwigGco", 12566732, "2023-11-29", ["Multiplying balls"], ["Progress counter"], "Exponential growth and a 'my computer can't handle it' frame."),
    ("Every time the balls collide, they become bigger", None, "https://www.youtube.com/shorts/6vuMKtj_Qps", 12078879, "2024-02-24", ["Grow until full"], ["Progress counter"], "Clear one-line rule stated in the title."),
    ("Simulation runs until all the balls disappear", None, "https://www.youtube.com/shorts/oWo2-8K_zWg", 2925219, "2024-01-07", ["Multiplying balls"], ["Progress counter"], "Countdown-to-zero framing."),
    ("It went crazy at the end", None, "https://www.youtube.com/shorts/rrwzkIHUWM0", 320377, "2024-01-19", ["Ball escape rings"], ["Surprise ending"], "Ending-promise title; much smaller without a strong payoff."),
    ("Will the ball manage to escape this time?", "CodeCraftedPhysics", "https://knowyourmeme.com/memes/will-the-ball-escape-ball-bouncing-brainrot", 4400000, "2024-01-26", ["Ball escape rings"], ["Question in the first second"], "Regenerating ring layers; the defining 'will it escape' upload (4.4M in 3 months)."),
    ("What was that ending?!", "CodeCraftedPhysics", "https://vidanalyze.com/channel/codecraftedphysics/videos", 1700000, None, ["Ball escape rings"], ["Surprise ending"], "The channel's top tracked video is an ending tease."),
    ("Red ignores gravity, green jumps, blue grows", "CodeCraftedPhysics", "https://vidanalyze.com/channel/codecraftedphysics/videos", 76200, None, ["Rules-per-ball chaos"], ["Pick your side"], "Every ball has its own rule: instant side-picking."),
    ("Billiards ball battle pool race", None, "https://www.youtube.com/shorts/QPPdJkpZLec", 15289373, "2022-07-14", ["Elimination marble race"], ["Pick your side"], "Numbered balls everyone recognises, racing."),
    ("Escape from the Rolling MIKAN - Survival Marble Race", "MIKAN", "https://www.youtube.com/watch?v=MmA-WBjfTlI", 43399512, None, ["Elimination marble race"], ["Pick your side"], "24 colours, last place out each race; a persistent survival series."),
    ("Block Destruction 2 - Marble Race in Algodoo", "MIKAN", "https://www.youtube.com/watch?v=sri2COs8mrA", 2800000, "2021-03-15", ["Elimination marble race"], ["Pick your side"], "'Who will win?' with a standing elimination rule across episodes."),
    ("RAGE MODE: Hot Pink vs Electric Green", "Veltrix Player", "https://www.youtube.com/watch?v=N4jp5pxUBJY", 1200000, "2026-03-22", ["Colour duel rage mode"], ["Pick your side", "Surprise ending"], "Two named colours, escalating speed, 'insane ending' promise, 'who did you think would win' CTA."),
    ("NEON YELLOW vs NEON BLUE rage mode", "Veltrix Player", "https://www.youtube.com/watch?v=Wz0U-E8sU_0", 957300, "2026-04-07", ["Colour duel rage mode"], ["Pick your side"], "Repeatable duel template."),
    ("FREE FOR ALL CHAOS - every ball fights", "Veltrix Player", "https://www.youtube.com/watch?v=wjNMIIYL9hg", 528600, "2026-04-07", ["Battle royale arena"], ["Pick your side"], "Free-for-all did about half the duels: fewer, clearer sides win."),
    ("The Lucky Yellow Marble", "DoodleChaos", "https://www.youtube.com/watch?v=ytV76_ZWprQ", 9300000, None, ["Shape fill marble machine"], ["Pick your side"], "Follow ONE marble through contraptions: a protagonist beats a crowd."),
    ("8 Marbles Playing One Song", "Satisfying 3D Sims", "https://www.youtube.com/shorts/KZ4b7fi6_P8", 14002946, "2026-08-19", ["Musical marble staircase"], ["Which song is this"], "Stacked marbles on a pentatonic staircase play a chord; 14M in under 4 months."),
    ("Four long rose-wood tables slide in until the hole is gone", "SatisfyingShortly", "https://vidiq.com/youtube-stats/channel/@satisfyingshortly/videos/", 16678137, "2026-11-28", ["Perfect fit puzzle"], ["Will it fit"], "6-second closure loop with realistic wood material. 16.7M in a week."),
    ("Eight rose-wood tables flip into the hole and fit perfectly", "SatisfyingShortly", "https://vidiq.com/youtube-stats/channel/@satisfyingshortly/videos/", 5446376, "2026-11-29", ["Perfect fit puzzle"], ["Will it fit"], "Same template, flipping variant."),
    ("A pinwheel of four tables slides over rose-wood", "SatisfyingShortly", "https://vidiq.com/youtube-stats/channel/@satisfyingshortly/videos/", 4826507, "2026-11-27", ["Perfect fit puzzle"], ["Will it fit"], "Pinwheel geometry adds a 'how will it close' moment."),
    ("These marbles have eight parts to play", "SatisfyingShortly", "https://vidiq.com/youtube-stats/channel/@satisfyingshortly/videos/", 2973434, "2026-11-17", ["Musical marble staircase"], ["Which song is this"], "Music + marbles on the same channel's second pillar."),
    ("8 marbles coil round the cup", "SatisfyingShortly", "https://vidiq.com/youtube-stats/channel/@satisfyingshortly/videos/", 1529386, "2026-11-27", ["Musical marble staircase"], ["Which song is this"], "Spiral track variant."),
    ("Multiplying balls inside a crystal ball (wait for the mosaic wave)", "Satisfying Physics Simulation", "https://vidiq.com/youtube-stats/channel/@satisfyingphysicssimulation/videos/", 1557176, "2026-10-23", ["Multiplying balls"], ["Progress counter"], "Recognisable container shape + a promised visual payoff ('wait for the wave')."),
    ("Multiplying balls inside a sandwich", "Satisfying Physics Simulation", "https://vidiq.com/youtube-stats/channel/@satisfyingphysicssimulation/videos/", 524813, "2026-11-15", ["Multiplying balls"], ["Progress counter"], "Everyday object outlines outperform abstract shapes on this channel."),
    ("You asked for the coconut! (every bounce = 2 balls)", "Satisfying Physics Simulation", "https://vidiq.com/youtube-stats/channel/@satisfyingphysicssimulation/videos/", 127216, "2026-11-27", ["Multiplying balls"], ["Requested by you"], "Request framing; the 'Request: pineapple' sibling did 164K."),
    ("Every bounce paints the tiles - which colour wins?", "Satisfying Physics Simulation", "https://vidiq.com/youtube-stats/channel/@satisfyingphysicssimulation/videos/", 5229, "2026-12-04", ["Territory takeover"], ["Pick your side"], "Abstract colour territory without meaning: weak start."),
    ("When 24 polygons hit 100% phase alignment", "Satisfying Physics Simulation", "https://vidiq.com/youtube-stats/channel/@satisfyingphysicssimulation/videos/", 30450, "2026-11-13", ["Polyrhythm and alignment"], ["Progress counter"], "Teased timestamp; niche numbers."),
    ("World Marble Run Race - 243 Countries", "Marks Marble Racing", "https://vidiq.com/youtube-stats/channel/UC_AZXYsNBNIbjGMJy7yBXKA/videos/", 336455, "2025-10-04", ["Country tournament"], ["Pick your side"], "Every country present = everyone has a side; the channel's top video."),
    ("SPRUNKI Tug of War Marble Race - Who Will Win", "Marks Marble Racing", "https://vidiq.com/youtube-stats/channel/UC_AZXYsNBNIbjGMJy7yBXKA/videos/", 322033, "2025-06-14", ["Battle royale arena"], ["Pick your side"], "Meme characters as competitors rode a kids' trend."),
    ("100 Meter Stickman Race - 60 Countries", "Marks Marble Racing", "https://vidiq.com/youtube-stats/channel/UC_AZXYsNBNIbjGMJy7yBXKA/videos/", 235476, "2025-05-03", ["Country tournament"], ["Pick your side"], "Swapping marbles for stickmen kept it fresh."),
    ("50 Stickman Countries Marble Race in Algodoo", None, "https://www.youtube.com/watch?v=6yzZOaM9mAw", 962712, "2026-10-15", ["Country tournament"], ["Pick your side"], "Comments are a wall of people naming their country and timestamping its moments."),
    ("If your flag has THIS, the floor opens - 179 countries, 1 left", "Flags United", "https://www.youtube.com/results?search_query=If+Your+Flag+Has+THIS+the+Floor+Opens", 315000, None, ["Country tournament"], ["Pick your side", "Real stakes from real data"], "Elimination by a real attribute of the flag: viewers check their own flag."),
    ("I threw 195 countries into ONE arena (sized by population)", "Flagfall", "https://clipzag.com/watch?v=Ep07SYlvop8", None, "2026-11-09", ["Stat-driven tournament", "Country tournament"], ["Real stakes from real data", "Pick your side"], "Size = population makes the physics argue a real point; 'pause and find your country' opener; revenge round."),
    ("Square Battle: 50 countries, knife to rocket launcher", "Alfa Square", "https://clipzag.com/watch?v=5tGzKPcJkHY", None, "2026-11-19", ["Battle royale arena", "Country tournament"], ["Pick your side"], "Simple per-square AI (seek weapon, flee, hide) makes fights read as decisions."),
    ("100 Countries Marble Race - only 1 wins the crown", "SimuArena", "https://clipzag.com/watch?v=OdNYNLP7pYw", None, "2026-11-30", ["Elimination marble race", "Country tournament"], ["Pick your side", "Progress counter"], "10 named obstacle rounds with a last-chance drum."),
    ("195 Nations Elimination Marble Race", "Race Roulette", "https://clipzag.com/watch?v=FMhAdDNSSR8", None, "2026-10-29", ["Elimination marble race", "Country tournament"], ["Pick your side"], "Ships a free playable version and a secret code at the end."),
    ("Every country plays tug of war over lava - only 1 survives", "Ground Truth", "https://clipzag.com/watch?v=cPXbPAoe-iQ", None, "2026-12-02", ["Stat-driven tournament"], ["Real stakes from real data", "Pick your side"], "Four stats per country; upsets come from one extreme stat; real fact lines on stat cards."),
    ("32 Countries Marble Race: Group of Death", "Apex Marbles", "https://clipzag.com/watch?v=muAW1KJcotg", None, "2026-10-18", ["Persistent marble league", "Country tournament"], ["Pick your side"], "League tables, divisions and a published seed for provable fairness."),
    ("Ronaldo vs Mbappé vs Benzema - goals vs Barcelona", "Football Battle", "https://vidiq.com/youtube-stats/channel/@battlesfc/", 3710000, "2026-10-26", ["Speed and size comparisons"], ["Pick your side"], "Not a sim, but proof: famous names head-to-head = 21M views in a channel's first month."),
    ("Fastest Running Cartoon Characters Ever (3D comparison)", "RED SIDE", "https://meme.com/memes/fastest-running-cartoon-characters-ever-fastest-hussers", 1300000, "2026-08-14", ["Speed and size comparisons"], ["Pick your side"], "70 familiar characters in one physics engine; spawned a TikTok edit meme (one edit 800K+ likes)."),
    ("Marble Run - Miracle Freedom Ball Run 5", "Marble Run Freedom", "https://vidiq.com/youtube-stats/channel/@marblerunfreedom/videos/", 761135, "2026-11-11", ["Persistent marble league"], ["Pick your side"], "Named marble 'performers' give runs characters; channel median ~105K."),
    ("Marble Run ASMR - HABA wave slope & PopTube", "Marble Run ONE", "https://vidiq.com/youtube-stats/channel/@marblerunone/videos/", 10300568, "2026-05-27", ["Shape fill marble machine"], ["Progress counter"], "Real-world marble ASMR still competes: sound design and tactile materials."),
    ("16 most satisfying simulations (every bounce plays a note)", "Marble Ricochet", "https://clipzag.com/watch?v=JfR3tjHY5L8", None, "2026-10-19", ["Song sync bounce"], ["Which song is this"], "Long-form compilation using only public-domain melodies (Tetris, Für Elise, Ode to Joy)."),
    ("Can a cross become a perfect wheel? And 11 more", "Sim Curious", "https://outlierkit.com/channel/simcurious4k", 191000, None, ["Speed and size comparisons"], ["Progress counter"], "106x the channel's typical video, thanks to the compilation title."),
    ("Simulating Natural Selection", "Primer", "https://rosetta.to/u/primerblobs/simulating-natural-selection", 15400000, None, ["Evolution and life sims"], ["Real stakes from real data"], "Cute blobs + a real question about evolution; evergreen long-form."),
    ("Simulating an Ant Colony for 30 Days", "TerraGreen", "https://pt.sudovanilla.org/hashtag/ant time lapse", 8300000, None, ["Evolution and life sims"], ["Progress counter"], "Time-boxed emergence ('30 days')."),
    ("Coding Adventure: Ant and Slime Simulations", "Sebastian Lague", "https://rosetta.to/u/sebastianlague/coding-adventure-ant-and-slime-simulations", 2200000, None, ["Evolution and life sims", "Algorithm visualisers"], ["Progress counter"], "Beautiful emergent visuals with a maker narrative."),
    ("My most complex marble machine: everything fills in reverse", "Satisfying 2D Motion", "https://clipzag.com/watch?v=av3_0YINQNw", None, "2026-11-21", ["Shape fill marble machine"], ["Progress counter"], "18K marbles, chaptered milestones as each shape fills."),
]
for (title, ch, url, views, pub, formats, hooks, why) in REFS:
    name = slug(title)
    body = fm({"type": "reference", "niche": NICHE, "source": "research", "url": url, "channel": ch, "views": views,
               "published": pub, "formats": formats, "hooks": hooks, "pinned": views is not None and views >= 5_000_000,
               "tags": ["reference"] + [re.sub(r"\W+", "-", f.lower()) for f in formats]})
    body += f"# {title}\n\n"
    body += f"- **Channel:** {'[[' + slug(ch) + ']]' if ch in CHANNELS else (ch or 'unknown')}\n"
    body += f"- **Views:** {views:,}\n" if views else "- **Views:** not captured\n"
    if pub: body += f"- **Published:** {pub}\n"
    body += f"- **Format:** " + ", ".join(f"[[{f}]]" for f in formats) + "\n"
    body += f"- **Hooks:** " + ", ".join(f"[[Hook - {h}]]" for h in hooks) + "\n"
    body += f"- **Link:** {url}\n\n## Why it works\n{why}\n"
    write(f"{N}/References/{name}.md", body)

print(f"wrote {len(REFS)} references, {len(FORMATS)} formats, {len(CHANNELS)} channels, {len(HOOKS)} hooks")
