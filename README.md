# Feedloop

Agentic content engine: agents scout what's working in a niche, learn from which of your own videos did best, read your Obsidian reference vault, make short videos, post them to YouTube Shorts, TikTok and Instagram Reels, and learn from the results. A dashboard shows what every agent is doing and lets you step in. Supports any number of channels; each channel has a niche and its own folder in the vault (plus a Shared folder for all channels). The first niche is 2D simulations, but nothing is tied to it.

![Feedloop home: every channel with its views, followers and streak](docs/screenshots/home.png)

| | |
|---|---|
| ![A channel's HQ: controls and the production line](docs/screenshots/channel.png)<br>**HQ:** each channel's controls and the videos being made | ![Posted videos with views per platform](docs/screenshots/videos.png)<br>**Videos:** everything posted, with views per platform |
| ![Formats with their share of videos and results](docs/screenshots/strategy.png)<br>**Strategy:** formats grow or fade based on results | ![Follower growth per platform](docs/screenshots/growth.png)<br>**Growth:** followers and views per platform |

![Overseers: problems found and what is being done](docs/screenshots/overseers.png)<br>**Overseers:** agents that watch every channel, explain problems and fix them

<sub>Screenshots of the real dashboard with sample channels and made-up numbers.</sub>

```
             ┌──────────────── Supabase (Postgres + Storage) ───────────────┐
             │ channels · platform_accounts · refs · posts · publications   │
             │ metrics · agent_runs · agent_events · commands · heartbeats  │
             └───────▲──────────────────────────────────────────▲───────────┘
                     │ service key                              │ service key
   ┌─────────────────┴──────────────┐            ┌──────────────┴─────────────────┐
   │ dashboard/  (Next.js on Vercel)│            │ worker/  (Docker, always on)   │
   │ HQ (quests, agents, log),      │  commands  │ scout → strategist → ideator → │
   │ videos, strategy, costs, queue,│ ─────────► │ renderer → publisher → analyst │
   │ brand kit, references, OAuth   │            │ (loops, or --once on a cron)   │
   └────────────────────────────────┘            └────────────────────────────────┘
```

## What each agent does

| Agent | What it does |
|---|---|
| **Scout** (every 6h) | Searches YouTube Shorts from the last 10 days for the channel's niche (Claude writes the search queries once), scores each video on momentum (views/hour), engagement and freshness, and keeps the top 40 as references. Also pulls live stats for YouTube links you add. |
| **Planner** | Keeps about one day of posts in the pipeline for each autopilot channel. |
| **Ideator** | Picks this slot's format by its share, then the LLM reads your pinned references, the trends, the strategist's playbook and past results, comes up with 3 ideas, scores them and picks the best one. It writes the full spec: competitors, colors, hook, twist timing, caption and hashtags. If you wrote a brief, it follows your brief instead. |
| **Renderer** | Runs the simulation deterministically and draws 1080×1920 frames with canvas, generates the sound (each bounce plays the next note of a scale, plus crunches for breaks and knockouts), encodes the video with ffmpeg and uploads it to Supabase Storage. It can also add a spoken hook if you set `OPENAI_API_KEY`. A 30s video renders in about 15s. |
| **Scheduler** | Gives the video the channel's next free posting slot, in the channel's time zone. |
| **Publisher** | Posts the same video to every connected platform through their official APIs (YouTube Data API, TikTok Content Posting API, Instagram API). |
| **Analyst** (every 3h) | Pulls follower counts and per-video stats. These feed the growth charts and the strategist. |
| **Strategist** (daily, or "Run strategist") | Scores every published video by what viewers did: how many didn't swipe away, and how much they watched compared with videos of similar length, against the channel's typical video (see `worker/src/scoring.ts`). Videos YouTube barely showed (under 100 views) or under 4 days old are left out, because they say nothing about their format. Then it flags low-view videos people loved as *high potential*, promotes, fades or retires formats from their results, measures which features go with higher scores (hook style, stat, number of competitors, length, song, posting hour), then has the LLM explain *why* the winners won. The playbook (do / don't / next ideas) goes into every new idea; a dated report goes to `vault/Channels/<channel>/Strategy/`. |
| **Format Lab** (when needed, or "Invent a format") | Invents new formats so the channel never gets stuck: either a remix of an existing engine or a brand-new renderer written as code. New code is tested in a sandbox (must finish in 15-45s, move, make sound, render fast, and pass a visual review of sample frames; up to 3 attempts with the errors fed back), then enters the rotation as an experiment. |

### Overseers
Four agents above all channels (`worker/src/overseers/`, dashboard page **Overseers**, migration `0013_overseers.sql`). Looking is free number checks every run; Claude is asked only when something is wrong.
- **Channel overseer**: views far below the channel's usual, videos not shown at all, or views without subscribers. It messages you with what could be wrong, steps in after 3 more days (up to 3 small changes you can undo, from the fixed list in `actions.ts`), checks only the videos posted since, and hands over after 3 tries.
- **Engine overseer**: a format self-repair gave up on or that keeps breaking, renders that keep crashing.
- **Workflow overseer**: agents that keep failing or stopped, stuck videos, an empty queue, and once a week per channel whether the agents' instructions contradict each other.
- **Merge overseer**: puts the others' code fixes live without you, and takes them out again when they break something.

How a code fix goes live (jobs of `worker.yml`, `worker/src/overseers/fixes.ts` and `merges.ts`), one at a time:
1. **fix, propose**: Claude writes it, it is tested on the videos that failed, and opened as a pull request. Fixes can't touch the overseers, the workflow, keys, platforms or the database code.
2. **check**: merged into the newest main in a sandbox: types, start-up, its tests, and when it can change drawings one real video of every built-in format before and after (stories can't be rendered there). Then a second Claude that didn't write it looks for harm. Refused: closed with the reason, and one better version is tried.
3. **merge**: exactly the commit that was checked.
4. **watch**: for two days new errors, paused formats, failing videos and new problems are compared with before. If the fix caused one, **undo** reverts it. If the very first run after a merge crashes, it is reverted at once, without needing the worker.

Switch off "Merge by itself" on the Overseers page to approve fixes yourself. To let the jobs open pull requests, allow it once in the repo's Settings → Actions → General → "Allow GitHub Actions to create and approve pull requests" (without it you get a link that opens the pull request in one tap).

Every morning on the first run from 8 AM (dashboard time zone) a **summary** goes to Telegram (`worker/src/digest.ts`, no AI). Its first emoji is Feedloop's overall status: 🔴 broken or waiting for you, 🟠 running with an issue, 🟢 all good; the others appear only when they apply: 📈📉 views well above or below usual, 🚀 a channel doing exceptionally well, 🔻 a channel going wrong, ⏸️ Claude plan used up, 👉 needs you, ⚠️ issues, ✅ something solved, 🛠️ code, engine, format or rule changes. Below: views, followers and videos of the last 24 hours, issues, what got solved, and the changes.

Videos keep text to the hook, a 1-2 word twist banner and the answer. The question and the data source go in the caption. The channel's signature is the host mascot (Pip) reacting in the corner plus a jingle; no logos or slogans on screen.

## Formats: created, tested, faded and retired automatically
A video type is a **format**: an id, a guide for the ideator, competitor limits and a `render()` function. The ideator, strategist, dashboard and cost tracking only see that interface, so a format can be anything that writes an mp4.

Each channel has its own lifecycle per format (`channel_formats`), shown on the **Strategy** tab:
- **Testing**: a new format gets ~12% of videos (max 2 experiments at once). After 4 videos it becomes **Active** if it's at or above the channel average, otherwise it's **Retired**.
- **Active**: shares are split by performance. If one falls clearly below average (6+ videos, -20%) it starts **Fading out**: its share shrinks every day, and after 7 days still below average it's retired. If it recovers it goes back to active.
- The **Format Lab** invents a new one whenever fewer than 4 formats are in rotation, views trend down, or a week passes without an experiment.
- You can override any of it (Retire / Try again), but you don't have to. **Retire for good** is final: the database refuses to bring that format back on that channel, whoever asks.

Where formats come from: built-ins in `worker/src/formats/index.ts`, remixes and AI-written engines in the `formats` table. AI-written engines run in a child process with no secrets in its environment, Node's permission model (it can't read the worker's files, `.git` or anything outside its job folder, and can't start programs), and a time limit.

A new **niche** is just a new channel with a different niche name. Its vault folder `vault/Channels/<channel>/` is created from `vault/Templates/New channel/` on its first run. Each channel uses one family of built-in formats (`channels.style.format_family`, picked automatically by the worker: from the built-in formats the channel already uses, or by Claude from the niche for a new channel; it is not a setting). `physics-sim` (Fun Sims): Data showdown, Name that tune, Will it fit?, Elimination race, String battle (plus 4 older ones). `crush-sim` (Crush Labs): Cog crusher, Iris crusher, Scoop crusher, Hydraulic press, Beat blocks, Bracket pistons, Hook trap. All crushers share one engine and house style (`worker/src/render/crush-core.ts`); each machine is only its moving steel parts (`crush-machines.ts`), and the Format Lab invents new crushers the same way. `clips` (gameplay clips): Clutch clip, Fail clip, Wild moment (see below). `katha` (katha films): one format, an old Indian tale as a wordless one-minute film in the style of *Hanuman's Leap*, directed shot by shot by Claude and drawn in a sandbox (`worker/src/katha/`, `worker/src/render/katha/`; the reference film is `render/katha/films/hanumans-leap.js`, render it with `cd worker && npm run katha:sample -- /tmp/katha`, or only look at its shots with `npm run katha:sample -- look`). `news` (Moo News): one format, real strange news told as a 3D skit (`worker/src/news/`, `worker/src/render/news/`; it needs Chrome, which GitHub's runner has, and web search through Claude Code). Try a plan with `cd worker && npm run news:sample -- src/news/samples/the-witness.json /tmp/out`. Preview any format with `cd worker && npm run render:sample stat_arena` (or `hook_trap`, etc.).

### Gameplay clips
A `clips` channel cuts its videos from recordings instead of drawing them (`worker/src/clips/`, `worker/src/render/clip.ts`).
1. **Add footage** on the channel's References tab: a link to the video file (Google Drive, Dropbox, direct link) and why you may use it: a clipping campaign, the creator's written yes, a CC BY license, or your own recording. Anything without a permission and a credit is refused, by the dashboard, the worker and the database. Links to video pages (YouTube, Twitch...) are refused too: those sites don't allow downloading. A file of 8 to 30 seconds is used as one ready-made clip. If a campaign wants a closing line ("Play X on Roblox"), put it in "Show at the end of every clip".
2. The worker finds **moments** where the sound jumps above what is usual for that part of the recording, and drops black or frozen ones (no AI).
3. The ideator looks at frames of the best unused moments, picks one, and plans the cut, the vertical layout and the title. The renderer makes it 1080x1920 with the creator's credit on screen. A moment is never used twice.
4. The caption always gets the credit, your own caption line, and starts with #ad when you're paid for the clips.

**Editing.** Claude picks a moment, then goes through it frame by frame and edits it: timed captions, a bell, zoom and freeze on every hit, a counter of the hits still to come, dead time cut out. How much of that a channel wants is a channel rule (Settings → Instructions).

**Paid campaigns.** Footage from a paid campaign also has its site, campaign name, rate per platform and cap. That is saved inside every clip cut from it, so each video always knows which campaign it belongs to. When such a clip posts, it carries a "Paid ad" label, `#ad` and YouTube's paid promotion label, and gets a row in `payouts` for every platform the campaign pays for. You get a Telegram message (Home → Telegram alerts has a switch for it, and one for ordinary posts) with the clip's link, the campaign's link and the time limit. You submit it on the campaign's site and withdraw the money yourself; the Payouts list on the References tab keeps, per campaign, what still has to be submitted, what is approved and what you received. Paid clips only post between 9:00 and 21:00 (`style.paid_hours`), so you're up to submit them.

Try it on a file: `cd worker && npm run clips:sample recording.mp4`. The idea of cutting on sound comes from [Clipify](https://github.com/louisedesadeleer/clipify) (MIT); no code is copied from it.

## Stepping in

- **Make the next video yourself** (HQ tab): write a brief. It goes ahead of the agent's own ideas. You can choose whether it posts at the next slot or as soon as it's ready.
- **References**: paste a link and/or a note. Your references are pinned and shown to the ideator ahead of anything the scout finds. You can also pin trending ones.
- **Queue**: post now, don't post, retry or remove any video. There is no approval step: videos post at their slot.
- **Autopilot off**: the agent only makes the videos you ask for. **Pause** stops every agent on that channel.
- **Posting schedule** (HQ and Settings): videos per day, the times they go out, time zone.
- **Multiple channels**: create as many as you want. Each one has its own niche, schedule and platform accounts. One worker serves all of them, and you can run more workers if you need more throughput (posts are claimed with row locks).

## The vault (Obsidian)
`vault/` is a normal Obsidian vault inside this repo. Open that folder in Obsidian (Open folder as vault). The Obsidian Git plugin is preconfigured: it pulls when Obsidian opens and commits/pushes your edits every 5 minutes.
- `Shared/`: hooks, principles and platform notes that apply to every channel.
- `Channels/<channel>/`: everything for one channel: a home note ("About this channel" and house rules), decisions, research, formats, channel-only hooks, benchmark channels, references, strategy reports and lessons. The folder is the channel's name at creation (stored as `style.vault_folder`, so renaming keeps it).
- `Templates/New channel/`: the folder a new channel starts from. The worker copies it into `Channels/<channel>/` the first time it reads the vault for a channel with no home note. Template notes marked `draft: true` are ignored until you fill them in.
- **The agents read it** before every idea (the latest Decision note is treated as the strategy). **They write to it** too: the scout saves fast-rising finds to `References/Trending/` and keeps about 50 per channel (the rule is at the top of `worker/src/trending.ts`; try it on a folder with `cd worker && npm run vault:trim -- ../vault`), and references you add on the dashboard become pinned notes.
- The worker and dashboard reach the vault through the GitHub API, so set `GITHUB_TOKEN`: a fine-grained token with Contents read/write on this repo only.

## Setup

### 1. Supabase
1. Create a project. In the SQL editor, run `supabase/migrations/0001_init.sql`. It creates the tables, locks them with RLS so that only the service key can access them, and creates a public `videos` storage bucket.
2. Copy the Project URL and the `service_role` key.

### 2. Dashboard on Vercel
1. Push this repo to GitHub and import it in Vercel with **Root Directory = `dashboard`**.
2. Set the env vars from `dashboard/.env.example`. At minimum you need `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `DASHBOARD_PASSWORD` and `APP_URL` (your Vercel URL).
3. If you open the dashboard with no Supabase env set, it runs in **demo mode** with clearly labeled sample data. Locally: `cd dashboard && npm i && npm run dev`.

### 3. Worker
The agents' thinking (ideas, strategy, inventing formats) runs on **your Claude subscription** through Claude Code: run `claude setup-token` on your computer and save the token as `CLAUDE_CODE_OAUTH_TOKEN`. It uses your plan's usage limits, not API credits. (`OPENAI_API_KEY` or `ANTHROPIC_API_KEY` also work, billed per use.) Rendering is plain CPU work and never uses an LLM.

Rendering needs ffmpeg and a few minutes of CPU, so the worker runs outside Vercel. Two options:
- **Free: GitHub Actions.** `.github/workflows/worker.yml` runs the worker every hour with `--once` (it does everything that's due, then exits). In the repo's Settings → Secrets and variables → Actions, add the secrets listed at the top of that file and a variable `FEEDLOOP_ENABLED` = `true`. Commands from the dashboard (Scout now, Post now…) then wait until the next run; use "Run workflow" on the Actions tab to go immediately.
- **Always on (~$5/month):** any Docker host (Railway Hobby, Render, Fly.io, a VPS) pointed at `worker/Dockerfile`. A small instance with about 1 GB of RAM is enough for one worker. Set the env vars from `worker/.env.example`. To run it locally: `cd worker && npm i && npm run dev` (needs ffmpeg and the Inter font).

### 4. Platform apps (one-time; each needs its own developer account)
In each app, set the redirect URI to `https://YOUR-APP/api/oauth/<platform>/callback`. Put the keys in **both** the dashboard and the worker env. Then use **Accounts → Connect** for each channel.

| Platform | Where | Needs | Before approval |
|---|---|---|---|
| YouTube | Google Cloud console: enable YouTube Data API v3, create an OAuth client (Web) and an API key | scopes `youtube.upload`, `youtube.readonly` | Until Google audits the API project, uploads are forced to **private**. |
| TikTok | developers.tiktok.com: add Login Kit and the Content Posting API with Direct Post turned on | scopes `user.info.basic,user.info.profile,user.info.stats,video.publish,video.upload,video.list` | Until the app passes TikTok's audit, posts are **private** (only you can see them), and the account must be private when posting. |
| Instagram | developers.facebook.com: create an app and add *Instagram API with Instagram Login* | Business or Creator account; `instagram_business_basic`, `instagram_business_content_publish`, `instagram_business_manage_insights` | You need Meta app review before accounts other than your test users can connect. |

Until those reviews go through, the whole pipeline still works end to end. Videos just land as private and you flip them public by hand.

## Costs
The worker logs every Claude call (real token counts), every render (seconds of CPU) and every upload (MB) to the `costs` table. The dashboard's **Costs** page (all channels) and each channel's **Costs** tab show spend per day, per channel, per video and per 1,000 views. Prices are in `worker/src/costs.ts`. Set `HOSTING_USD_PER_MONTH` on the dashboard if you pay for an always-on worker so projections include it.

## Things to know
- **No scraping.** The scout uses official APIs only. Scraping TikTok and Instagram breaks their terms and gets the accounts that post the videos banned. YouTube's public data is the best open trend signal. Each extra source is a function in `worker/src/agents/scout.ts` that returns rows in the same shape.
- **Costs.** You pay for Claude API tokens on each ideation (one call per video, plus one call per channel to write the search queries), your worker host, and Supabase once you outgrow its free tier. The YouTube API quota (10k units/day) covers about 15 scout runs a day.
- **Security.** The service key lives only on the server and the worker. The dashboard is protected by `DASHBOARD_PASSWORD`, and every server action re-checks the session. OAuth state is signed so a callback can't be pointed at another channel.
- **Model.** The worker defaults to `claude-sonnet-5-5`. You can change it with `ANTHROPIC_MODEL`.

## Layout
```
supabase/migrations/0001_init.sql   schema, RLS, storage bucket, claim_next_post()
worker/src/index.ts                 main loop: commands, scout/analyst cadence, planner, publish, produce
worker/src/agents/                  scout, ideator, producer (render + upload), schedule, publisher, analyst
worker/src/render/                  first format: 2D sims (physics + drawing, synth audio, ffmpeg)
worker/src/vault.ts                 reads/writes the Obsidian vault through the GitHub API
worker/src/trending.ts              which of the scout's notes stay in References/Trending/
vault/                              the Obsidian vault: Shared/, Channels/<channel>/, Templates/New channel/
scripts/build_vault.py              regenerates the research notes in the vault
worker/src/platforms/               youtube, tiktok, instagram (publish + stats)
dashboard/app/(app)/                overview, channel tabs: live, queue, references, growth, accounts, settings
dashboard/app/api/oauth/            connect flows for each platform
dashboard/lib/demo.ts               sample data for demo mode
```
