---
type: decision
niche: "2D Simulations"
date: 2026-12-05
status: proposed
tags: [decision]
---
# Video types v1

Built from [[2026-12 What performs in 2D simulations]]. Every format has to answer "why would a stranger care who wins?" before it ships.

## Channel twist: "The real world decides"
Every sim runs on **real data or real audience input, never random labels**:
- Competitors are things people identify with: countries, US states, football clubs, colleges, animals, foods, this week's trending names.
- Their physics comes from a **real stat that's shown on screen** (population, speed, wins, height...). The end card reveals the stat that decided it.
- The **comments pick the next matchup**. The most-liked request gets made and credited on screen ("Requested by @name").
- Results feed a **persistent league table** across videos, so rivalries and lore build up.

## Format mix (agent starts here, then reallocates by performance)
| Share | Format | Hook | Why |
|---|---|---|---|
| 45% | **Data showdown**: elimination race or arena where each competitor's size/speed/mass comes from a real stat | [[Hook - Pick your side]] + [[Hook - Real stakes from real data]] | Country/competitor content is the strongest 2026 lane; real stats are the differentiator ([[Stat-driven tournament]]). |
| 25% | **Name that tune**: marbles on a staircase or bouncing balls play a public-domain melody, with a "which song is this?" hook and the reveal at the end | [[Hook - Which song is this]] | Biggest proven lever ([[Song sync bounce]], [[Musical marble staircase]]). Public-domain melodies only: no copyright strikes. |
| 20% | **Will it fit?**: pieces fill the outline of a recognisable shape (a state, a country, an everyday object) and the last piece decides it | [[Hook - Will it fit]] + [[Hook - Requested by you]] | The newest breakout ([[Perfect fit puzzle]]); outlines of real places tie it to the data theme. |
| 10% | **Wildcard**: the agent tests something new from the scout's trends (rules-per-ball, 1v1 duels, comparisons) | varies | Keeps the channel ahead of saturation. |

## Rules for every video
- The question is on screen at frame 0. Shorts are 15-35s; the twist lands at 35-45% of the runtime; the ending loops back to the opening.
- At most 2-4 sides in shorts (duels beat crowds). Big fields (50-195) are for long-form tournaments with chapters.
- Sound: every collision is a note on a scale or part of the melody. Never silence.
- No logos or copyrighted characters. Flags, names, colours and public-domain music are fine.
- Each short ends with a comment prompt that feeds the next video.

## What this needs from the engine (next build)
- A rigid-body physics engine (planck.js / Box2D) for tracks, obstacles, polygons and stacking.
- New renderers: obstacle elimination race, stat-scaled arena, note staircase, fit-the-outline puzzle.
- A data step: the ideator fetches the real stat with a source and shows it on the end card.
- Comment mining: the analyst reads top comments → request queue → "Requested by" credit.
- League table: results stored per competitor across videos.
