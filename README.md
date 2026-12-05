# Feedloop

Agentic content engine: agents scout what's working in a niche, read your Obsidian reference vault, make short videos, post them to YouTube Shorts, TikTok and Instagram Reels, and learn from the results. A dashboard shows what every agent is doing and lets you step in. Supports any number of channels; each channel has a niche, and each niche has its own group of references in the vault (plus a Shared group for all niches). The first niche is 2D simulations, but nothing is tied to it.

```
             ┌──────────────── Supabase (Postgres + Storage) ───────────────┐
             │ channels · platform_accounts · refs · posts · publications   │
             │ metrics · agent_runs · agent_events · commands · heartbeats  │
             └───────▲──────────────────────────────────────────▲───────────┘
                     │ service key                              │ service key
   ┌─────────────────┴──────────────┐            ┌──────────────┴─────────────────┐
   │ dashboard/  (Next.js on Vercel)│            │ worker/  (Docker, always on)   │
   │ live pipeline, growth, queue,  │  commands  │ scout → ideator → renderer →   │
   │ approvals, your own briefs,    │ ─────────► │ scheduler → publisher → analyst│
   │ references, OAuth connections  │            │ (loops every 15s, all channels)│
   └────────────────────────────────┘            └────────────────────────────────┘
```

## What each agent does

| Agent | What it does |
|---|---|
| **Scout** (every 6h) | Searches YouTube Shorts from the last 10 days for the channel's niche (Claude writes the search queries once), scores each video on momentum (views/hour), engagement and freshness, and keeps the top 40 as references. Also pulls live stats for YouTube links you add. |
| **Planner** | Keeps about one day of posts in the pipeline for each autopilot channel. |
| **Ideator** | Claude reads your pinned references, the trends, and how the channel's past posts performed, comes up with 3 ideas, scores them and picks the best one. It writes a full simulation spec: template, competitors, colors, hook, twist timing, caption and hashtags. If you wrote a brief, it follows your brief instead. |
| **Renderer** | Runs the simulation deterministically and draws 1080×1920 frames with canvas, generates the sound (each bounce plays the next note of a scale, plus crunches for breaks and knockouts), encodes the video with ffmpeg and uploads it to Supabase Storage. It can also add a spoken hook if you set `OPENAI_API_KEY`. A 30s video renders in about 15s. |
| **Scheduler** | Gives the video the channel's next free posting slot, in the channel's time zone. If you turned on approval, it waits for you first. |
| **Publisher** | Posts the same video to every connected platform through their official APIs (YouTube Data API, TikTok Content Posting API, Instagram API). |
| **Analyst** (every 3h) | Pulls follower counts and per-video stats. These feed the growth charts and the ideator's "what's working" list. |

The first format (2D simulations) has 4 templates: `ring_escape`, `battle_royale`, `growth_bounce` and `territory_war`. Six kinds of mid-video twist work across all of them. To preview them, run `cd worker && npm run render:sample battle_royale`.

## Stepping in

- **Make the next video yourself** (Live tab): write a brief. It goes ahead of the agent's own ideas. You can choose whether it posts at the next slot or as soon as it's ready.
- **References**: paste a link and/or a note. Your references are pinned and shown to the ideator ahead of anything the scout finds. You can also pin trending ones.
- **Queue**: approve, reject, post now, retry or remove any video.
- **Autopilot off**: the agent only makes the videos you ask for. **Pause** stops every agent on that channel.
- **Settings**: change the niche, twist, posts per day, posting times, time zone and the approval requirement.
- **Multiple channels**: create as many as you want. Each one has its own niche, schedule and platform accounts. One worker serves all of them, and you can run more workers if you need more throughput (posts are claimed with row locks).

## The vault (Obsidian)
`vault/` is a normal Obsidian vault inside this repo. Open that folder in Obsidian (Open folder as vault). The Obsidian Git plugin is preconfigured: it pulls when Obsidian opens and commits/pushes your edits every 5 minutes.
- `Shared/`: hooks, principles and platform notes that apply to every niche.
- `Niches/<niche>/`: research, formats, benchmark channels, references and decisions for one niche. A channel uses the vault niche named in its settings (its niche name by default).
- **The agents read it** before every idea (the latest Decision note is treated as the strategy). **They write to it** too: the scout saves fast-rising finds to `References/Trending/`, and references you add on the dashboard become pinned notes.
- The worker and dashboard reach the vault through the GitHub API, so set `GITHUB_TOKEN`: a fine-grained token with Contents read/write on this repo only.

## Setup

### 1. Supabase
1. Create a project. In the SQL editor, run `supabase/migrations/0001_init.sql`. It creates the tables, locks them with RLS so that only the service key can access them, and creates a public `videos` storage bucket.
2. Copy the Project URL and the `service_role` key.

### 2. Dashboard on Vercel
1. Push this repo to GitHub and import it in Vercel with **Root Directory = `dashboard`**.
2. Set the env vars from `dashboard/.env.example`. At minimum you need `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `DASHBOARD_PASSWORD` and `APP_URL` (your Vercel URL).
3. If you open the dashboard with no Supabase env set, it runs in **demo mode** with clearly labeled sample data. Locally: `cd dashboard && npm i && npm run dev`.

### 3. Worker on an always-on server
Rendering needs ffmpeg and a few minutes of CPU, so the worker runs outside Vercel. Use any Docker host (Railway, Render, Fly.io, a VPS) and point it at `worker/Dockerfile`. A small instance with about 1 GB of RAM is enough for one worker. Set the env vars from `worker/.env.example`. To run it locally: `cd worker && npm i && npm run dev` (needs ffmpeg and the Inter font).

### 4. Platform apps (one-time; each needs its own developer account)
In each app, set the redirect URI to `https://YOUR-APP/api/oauth/<platform>/callback`. Put the keys in **both** the dashboard and the worker env. Then use **Accounts → Connect** for each channel.

| Platform | Where | Needs | Before approval |
|---|---|---|---|
| YouTube | Google Cloud console: enable YouTube Data API v3, create an OAuth client (Web) and an API key | scopes `youtube.upload`, `youtube.readonly` | Until Google audits the API project, uploads are forced to **private**. |
| TikTok | developers.tiktok.com: add Login Kit and the Content Posting API with Direct Post turned on | scopes `user.info.basic,user.info.profile,user.info.stats,video.publish,video.upload,video.list` | Until the app passes TikTok's audit, posts are **private** (only you can see them), and the account must be private when posting. |
| Instagram | developers.facebook.com: create an app and add *Instagram API with Instagram Login* | Business or Creator account; `instagram_business_basic`, `instagram_business_content_publish`, `instagram_business_manage_insights` | You need Meta app review before accounts other than your test users can connect. |

Until those reviews go through, the whole pipeline still works end to end. Videos just land as private and you flip them public by hand.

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
vault/                              the Obsidian vault: Shared/, Niches/<niche>/, Templates/
scripts/build_vault.py              regenerates the research notes in the vault
worker/src/platforms/               youtube, tiktok, instagram (publish + stats)
dashboard/app/(app)/                overview, channel tabs: live, queue, references, growth, accounts, settings
dashboard/app/api/oauth/            connect flows for each platform
dashboard/lib/demo.ts               sample data for demo mode
```
