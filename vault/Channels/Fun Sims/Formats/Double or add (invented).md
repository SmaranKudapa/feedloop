---
type: "format"
status: "experimental"
origin: "generated"
format_id: "double_or_add"
channel: "Fun Sims"
niche: "2D Simulations"
tags: ["format", "invented"]
---
# Double or add?

**State:** experimental since 2027-01-01

Two jars fill with real physics balls, one multiplying and one adding a fixed amount, and you pick which rule reaches 1,000 first.

## Why
These are leads to test, not proof.

- **Trend:** "First to 1000 Balls Wins" (duplication) has 285K views at about 57.6K/hr, one of the two fastest-rising references.
- **Guessing a threshold:** the "Cut a tomato in half... guess which cut" video (437K) shows that doubling intuition makes a strong guess hook.
- **Picking a side:** String battle (lift +0.25) suggests that picking a side in the first second keeps people watching, though its data can't separate the format from the countries.
- **Counting balls:** Escape & multiply has a positive lift (+0.10).
- **What is new:** the contest is between two growth rules. The leader can look certain and still lose. No format on the channel does this.
- **Risk:** the twin-jar layout resembles Which pile is bigger?, which has faded. Here the jars grow visibly in bursts from the first second, there are no countries, and the winner can't be read off a population.

## Design
**Type:** a contest between two growth rules. No countries, no competitors list (competitors: []), no real data.

**Layout (1080x1920)**
- Hook at the top, e.g. "×2 or +90? First to 1,000". The "×2" is in the left jar's colour (cyan) and the "+90" in the right jar's colour (hot pink). These coloured words are the only labels; the jars carry no text.
- Under the hook is the format's one live counter, a single scoreboard strip with two large numbers in the jar colours, e.g. "64 | 541".
- Two tall glass jars sit side by side, each about 480 px wide and 1,100 px tall. Together they fill most of the frame.
- A spout sits above each jar. A bright finish line crosses both jars at the height 1,000 settled balls reach.
- Jar bottoms end above Pip's bottom-left area.
- Background #0d0f1a, light text, yellow accent for the finish line.

**Setup**
- Custom fields: left {op: multiply, factor: 2 or 3}, right {op: add, amount: N}, goal 1000 (allowed 500-1500), tickSec 1.6-2.2, and swapSides (boolean, so the multiplying jar is not always on the left).
- Each jar starts with exactly 1 ball, already falling in frame 1.

**Rule**
- Both jars fire on the same shared beat, every tickSec.
- The multiply jar's total becomes total × factor. The add jar's total becomes total + N.
- The new balls stream from that jar's spout over 70% of the tick, with a small horizontal sweep.
- They are real planck.js circles (radius about 11-12 px, restitution about 0.25) that bounce and pile up. Settled balls may be put to sleep or frozen for performance.
- The scoreboard counts each ball as it leaves the spout, so the number and the stream always match.
- The winner is the first jar whose count reaches the goal. Nothing else changes mid-video: the beat, rules and jar sizes are constant.

**Validation (computed before rendering)**
- Reject any setup where both jars reach the goal on the same tick.
- The winner must win by 1-2 ticks.
- The run must take 8-13 ticks for ×2, or 6-9 ticks for ×3.

**Verified presets (goal 1,000)**
- ×2 vs +90: doubling wins on tick 10. At tick 9 it trails 512 to 811.
- ×2 vs +112: adding wins on tick 9, with doubling at only 512 and one tick from passing the goal.
- ×3 vs +140: tripling wins on tick 7. At tick 6 it trails 729 to 841.
- ×3 vs +190: adding wins on tick 6, with tripling at 729.

Rotate the presets so viewers can't learn that one rule always wins.

**Tension**
- The add jar races ahead at once and climbs in even steps.
- The multiply jar looks hopeless (1, 2, 4, 8, 16), then its bursts become huge waves.
- When either jar passes 70% of the goal, its finish-line segment pulses. This is visual only.

**Ending**
- Spawning is ordered so the winner's 1,000th ball visibly lands at or across the finish line, and the count stops exactly at the goal.
- The loser's spout stops and its number freezes.
- The winning jar flashes and the loser dims.
- The hook fades out fully and is replaced by the answer only, e.g. "×2 WINS" in the winner's colour. Hold it for about 2 s with both jars visible.
- Total length is about 18-28 s.

**Sound**
- A soft thump on every shared beat, rising in pitch each tick.
- Ball clicks whose density follows the number of impacts, capped to avoid noise.
- A separate tone per jar when its burst starts.
- A short chime and a crash swell when the winner crosses the line.

**Hook question:** "Which gets to 1,000 first: ×2 or +90?" The title and caption never reveal or hint at the winner, and use one call to action ("Pick one before the third beat").

[Test render](https://gwiqzgkdbaevdiupkmfx.supabase.co/storage/v1/object/public/videos/formats/double_or_add.mp4)
