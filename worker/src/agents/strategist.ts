import { db, Run, type Channel, patchStyle } from '../db.js';
import { allFormats, getFormat, STUDIO_FAMILY } from '../formats/index.js';
import { channelFamily, channelFormats, evolve, needsConcept, needsInvention, saveRows, type FormatStats } from '../formats/lifecycle.js';
import { askJSON } from '../llm.js';
import { instructionsFor } from '../instructions.js';
import { channelDir, writeNote } from '../vault.js';
import { inventFormat } from './inventor.js';
import { lessonsFor, lessonsText } from '../lessons.js';
import { baselines, countsOf, describe, NOT_SHOWN, reachOf, score as scoreVideo, SETTLE_DAYS, type Perf } from '../scoring.js';
import { kindOf, KINDS, kindShares } from '../studio/kinds.js';
import { openingKind } from '../clips/tries.js';
import { evolveThemes, ideaLab, ideasOf, needsThemes, saveIdeas, singleFormatId, type Dim } from './themes.js';

/**
 * Strategist: studies which of the channel's own videos did best, works out why, and steers the
 * next ones.
 *  1. Scores every published video by what viewers did (didn't swipe away, % watched for its length) against
 *     the channel's typical video, see scoring.ts. Videos YouTube barely showed, or that are too new for
 *     settled numbers, are left out of steps 2-4: they say nothing about their format.
 *  2. Per format: lift vs the channel average -> promotes, fades or retires formats (lifecycle.ts)
 *     and sets each one's share of upcoming videos.
 *  3. Per feature (hook style, stat, length, posting hour...): lift, shrunk for small samples.
 *  4. Claude/GPT explains why the winners won -> playbook fed into every new idea.
 *  5. If the rotation is thin or results are sliding, asks the Format Lab for a new format.
 *
 * One-format channels (style.single_format, see agents/themes.ts): steps 2 and 5 work on idea THEMES
 * instead of formats (the format is fixed), step 3 adds each idea's theme and tags as features, and the
 * Idea Lab replaces the Format Lab.
 */
interface Row { id: string; title: string; hook: string | null; spec: any; predicted: number | null; published_at: string; views: number; likes: number; comments: number; shares: number; score: number; perf: Perf; features: Record<string, string> }

const bucket = (n: number, edges: number[], labels: string[]) => { const i = edges.findIndex((e) => n < e); return labels[i === -1 ? labels.length - 1 : i]; };

/** Hour of day in the channel's own time zone (its posting times are set in that zone). */
const localHour = (iso: string, tz: string) => Number(new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hourCycle: 'h23' }).format(new Date(iso))) % 24;

function features(p: any, dims: Dim[] = [], tz = 'UTC', games = new Map<string, string>()): Record<string, string> {
  const spec = p.spec ?? {};
  const hook: string = p.hook ?? '';
  const ideaFeatures: Record<string, string> = dims.length ? { theme: p.idea?.theme ?? 'none', ...Object.fromEntries(dims.map((d) => [`tag:${d.key}`, p.idea?.tags?.[d.key] ?? 'untagged'])) } : {};
  const clip = spec.custom?.clip as { footage?: string; game?: string; hook?: string; edit?: { captions?: { text: string }[] } } | undefined; // gameplay clips: which game, and how it opens
  return {
    ...ideaFeatures,
    ...(clip ? { game: clip.game ?? games.get(clip.footage ?? '') ?? 'unknown', opening: openingKind(clip.edit?.captions?.[0]?.text ?? clip.hook) } : {}),
    ...(kindOf(spec) ? { kind: kindOf(spec)! } : {}),
    format: spec.template ?? 'unknown',
    twist: spec.twist?.kind ?? 'none',
    stat: spec.stat?.key ?? 'none',
    competitors: bucket((spec.competitors ?? []).length, [1, 4, 9, 17], ['0', '1-3', '4-8', '9-16', '17+']),
    length: bucket(Number(spec.durationSec ?? 30), [20, 30, 40], ['<20s', '20-30s', '30-40s', '40s+']),
    hook_question: /\?/.test(hook) ? 'question' : 'statement',
    hook_number: /\d/.test(hook) ? 'has number' : 'no number',
    melody: spec.melody ?? 'none',
    // local time, so the strategist talks in the same hours as the channel's posting times (not UTC)
    post_time: bucket(localHour(p.published_at, tz), [6, 12, 18], ['night (0-6)', 'morning (6-12)', 'afternoon (12-18)', 'evening (18-24)']),
  };
}

export async function strategize(channel: Channel) {
  const run = await Run.start('strategist', channel.id, null, 'Studying which videos performed best and why');
  try {
    const since = new Date(Date.now() - 90 * 86400_000).toISOString();
    const single = singleFormatId(channel);
    let ideas = single ? ideasOf(channel) : null;
    const dims = ideas?.dims ?? [];
    const { data } = await db.from('posts').select('id,title,hook,idea,spec,predicted_score,published_at,publications(platform,views,likes,comments,shares,engaged_views,avg_view_pct,avg_view_sec,subs_gained)')
      .eq('channel_id', channel.id).eq('status', 'published').gte('published_at', since);
    const posts = (data ?? []).filter((p: any) => p.published_at).map((p: any) => ({ p, c: countsOf(p.publications ?? [], p.spec?.durationSec), age: (Date.now() - new Date(p.published_at).getTime()) / 86400_000 }));
    // a clip uploaded by hand has no footage row; an empty id would make the whole lookup fail
    const ids = [...new Set(posts.map(({ p }) => p.spec?.custom?.clip).filter((c: any) => c?.footage && !c.game).map((c: any) => c.footage as string))];
    const { data: filmed, error: lost } = ids.length ? await db.from('footage').select('id,game').in('id', ids) : { data: [], error: null };
    if (lost) await run.log(`Couldn't look up which game each clip shows: ${lost.message}`, 'warn');
    const games = new Map((filmed ?? []).filter((f: any) => f.game).map((f: any) => [f.id as string, f.game as string]));
    const base = baselines(posts);
    const scored = posts.map((x) => ({ ...x, reach: reachOf(x.c, x.age) }));
    const reaches = scored.filter((x) => x.age > 1).map((x) => x.reach).sort((a, b) => a - b);
    const medianReach = reaches.length >= 3 ? reaches[reaches.length >> 1] : null;
    const rows: Row[] = scored.map(({ p, c, age }) => {
      const perf = scoreVideo(c, age, base, medianReach);
      return { id: p.id, title: p.title, hook: p.hook, spec: p.spec, predicted: p.predicted_score, published_at: p.published_at, views: c.views, likes: c.likes, comments: c.comments, shares: c.shares ?? 0, score: perf.score, perf, features: features(p, dims, channel.timezone || 'UTC', games) };
    });
    // only videos viewers have judged teach us something; the rest are counted, not scored
    const judged = rows.filter((r) => r.perf.verdict === 'judged');
    // save each video's verdict for the dashboard; beats = % of the channel's judged videos it did better than
    for (const r of rows) {
      const beats = r.perf.verdict === 'judged' && judged.length >= 5 ? Math.round((100 * judged.filter((x) => x.score < r.score).length) / (judged.length - 1)) : null;
      const perf = { verdict: r.perf.verdict, beats, score: +r.perf.score.toFixed(3), reach: +r.perf.reach.toFixed(3), quality: +r.perf.quality.toFixed(3), potential: r.perf.potential, signals: Object.fromEntries(Object.entries(r.perf.signals).map(([k, v]) => [k, { value: +v.value.toFixed(5), vs: +v.vs.toFixed(3) }])), at: new Date().toISOString() };
      await db.from('posts').update({ perf }).eq('id', r.id);
    }
    // videos younger than a day haven't had a fair chance yet
    const mature = rows.filter((r) => Date.now() - new Date(r.published_at).getTime() > 86400_000);
    const notShown = rows.filter((r) => r.perf.verdict === 'not_shown').length, settling = rows.filter((r) => r.perf.verdict === 'too_new').length;
    const mean = judged.length ? judged.reduce((m, r) => m + r.score, 0) / judged.length : 0;
    // n = judged videos (what the verdict rests on), posted = all of them; lift = score vs the channel, shrunk for small samples
    const statsBy = (key: string) => {
      const out = new Map<string, FormatStats>();
      for (const r of mature) {
        const id = r.features[key]; if (!id || (key === 'theme' && id === 'none')) continue;
        const s = out.get(id) ?? { n: 0, lift: 0, avgViews: 0, posted: 0 };
        s.posted++; s.avgViews += r.views;
        if (r.perf.verdict === 'judged') { s.n++; s.lift += r.score; }
        out.set(id, s);
      }
      for (const s of out.values()) { s.lift = s.n ? ((s.lift / s.n) - mean) * (s.n / (s.n + 2)) : 0; s.avgViews = Math.round(s.avgViews / s.posted); }
      return out;
    };

    // ---- formats: promote / fade / retire, set shares
    const fstats = statsBy('format');
    const current = await channelFormats(channel);
    // one-format channel: the format never changes (channelFormats keeps it on); themes evolve instead
    const { next, changes: formatChanges } = single ? { next: current.map((r) => { const s = fstats.get(r.format_id); return s ? { ...r, videos: s.posted, avg_views: s.avgViews, lift: s.n ? s.lift : null } : r; }), changes: [] as string[] } : evolve(current, fstats);
    await saveRows(next);
    for (const c of formatChanges) await run.log(`Format ${c}`, 'info', next.find((r) => c.startsWith(r.format_id + ':')));
    let changes = formatChanges;
    if (ideas?.themes.length) {
      const ev = evolveThemes(ideas.themes, statsBy('theme'));
      ideas = { ...ideas, themes: ev.themes };
      await saveIdeas(channel, ideas);
      changes = ev.changes.map((c) => `theme ${c}`);
      for (const c of changes) await run.log(`Idea ${c}`);
    }

    // One Million Studios: simple, advanced or no scripting (studio/kinds.ts); the ideator picks the kind before the format
    const kinds = channelFamily(channel) === STUDIO_FAMILY ? kindShares(statsBy('kind')) : undefined;
    if (kinds) await run.log(`Kinds: ${kinds.map((k) => `${KINDS[k.kind].label} ${Math.round(k.share * 100)}% (${k.judged} judged${k.lift == null ? '' : `, ${Math.round(k.lift * 100)}% vs average`})`).join(', ')}${kinds[0].trial ? '. Still trying each equally.' : ''}`, 'info', { kinds });

    // gameplay clips: how each game and each kind of opening line does; clips/store.ts brings a good game back sooner
    const compare = (key: string) => [...statsBy(key)].map(([value, x]) => ({ value, posted: x.posted, judged: x.n, lift: +x.lift.toFixed(3) })).sort((a, b) => b.lift - a.lift);
    const clips = rows.some((r) => r.features.game) ? { games: compare('game').filter((x) => x.value !== 'unknown').map(({ value, ...x }) => ({ game: value, ...x })), openings: compare('opening') } : {};
    if (clips.games) for (const [name, list] of [['Games', clips.games.map((g) => ({ ...g, value: g.game }))], ['Openings', clips.openings!]] as const) {
      await run.log(`${name}: ${list.map((x) => `${x.value} ${x.judged ? `${x.lift >= 0 ? '+' : ''}${Math.round(x.lift * 100)}% vs average (${x.judged} judged)` : `not judged yet (${x.posted} posted)`}`).join(', ')}`);
    }

    // ---- features
    const lifts: { feature: string; value: string; n: number; lift: number; avgViews: number }[] = [];
    if (judged.length >= 3) for (const key of Object.keys(judged[0].features)) {
      const groups = new Map<string, Row[]>();
      for (const r of judged) groups.set(r.features[key], [...(groups.get(r.features[key]) ?? []), r]);
      if (groups.size < 2) continue;
      for (const [value, g] of groups) {
        const raw = g.reduce((m, r) => m + r.score, 0) / g.length - mean;
        lifts.push({ feature: key, value, n: g.length, lift: raw * (g.length / (g.length + 3)), avgViews: Math.round(g.reduce((m, r) => m + r.views, 0) / g.length) });
      }
    }
    lifts.sort((a, b) => b.lift - a.lift);

    // ---- trend: views, last 7 days vs the 7 before (a channel-level check: every video counts, shown or not)
    const wk = (from: number, to: number) => { const g = mature.filter((r) => { const a = (Date.now() - new Date(r.published_at).getTime()) / 86400_000; return a >= from && a < to; }); return g.length >= 3 ? g.reduce((m, r) => m + r.perf.reach, 0) / g.length : null; };
    const recent = wk(1, 8), before = wk(8, 15);
    const trendDown = recent != null && before != null && recent < before - 0.15;

    // ---- explain (needs a few videos)
    const weights = Object.fromEntries(next.filter((r) => r.weight > 0).map((r) => [r.format_id, r.weight]));
    const prev = (channel.style as any)?.strategy ?? {};
    let playbook = prev.playbook ?? null, confidence = prev.confidence ?? 'low';
    if (judged.length >= 3) {
      const ranked = [...judged].sort((a, b) => b.score - a.score);
      const fmt = (r: Row) => `- "${r.title}" [${getFormat(r.features.format)?.label ?? r.features.format}] ${r.views.toLocaleString()} views, ${r.likes} likes, ${r.comments} comments${describe(r.perf) ? `, ${describe(r.perf)}` : ''} | quality ${r.perf.quality >= 0 ? '+' : ''}${r.perf.quality.toFixed(2)} | hook: "${r.hook}" | ${Object.entries(r.features).map(([k, v]) => `${k}=${v}`).join(', ')}`;
      const reviewed = lessonsText(await lessonsFor(channel));
      const gems = judged.filter((r) => r.perf.potential).sort((a, b) => b.perf.quality - a.perf.quality).slice(0, 5);
      const out = await askJSON<{ insights: string[]; do: string[]; dont: string[]; next_ideas: string[]; confidence: 'low' | 'medium' | 'high' }>(
        `${instructionsFor('strategist', channel)}\n\nChannel "${channel.name}" (niche: ${channel.niche}). ${judged.length} videos judged from the last 90 days. Left out because they say nothing about their format, topic or hook: ${notShown} that YouTube barely showed (under ${NOT_SHOWN} views) and ${settling} under ${SETTLE_DAYS} days old (YouTube's swipe and retention numbers need that long to settle).${notShown > judged.length ? ' Most of this channel\'s videos were never really shown: that is a channel-level problem the overseer handles, not a verdict on the ideas.' : ''}\n\nTOP VIDEOS:\n${ranked.slice(0, 6).map(fmt).join('\n')}\n\nBOTTOM VIDEOS:\n${ranked.slice(-5).map(fmt).join('\n')}\n\n${gems.length ? `HIGH POTENTIAL (fewer views than usual, but viewers reacted far better than typical; the idea works, it needs another shot, e.g. a stronger hook or better posting time):\n${gems.map(fmt).join('\n')}\n\n` : ''}Videos are ranked by quality: the share of viewers who didn't swipe away (counts double) and the % watched compared with videos of similar length. 0 = typical for this channel, +1 = clearly better than usual. Views don't count, because on this kind of channel they depend mostly on how many people YouTube tested the video on. Subs, shares and likes per video are too few to rank on; mention them only when many videos agree.\n\nFEATURE LIFT (quality vs channel average, shrunk for small samples; under about 0.1 is noise):\n${lifts.slice(0, 25).map((l) => `${l.feature}=${l.value}: ${l.lift.toFixed(2)} (n=${l.n}, avg ${l.avgViews.toLocaleString()} views)`).join('\n')}\n\n${ideas ? `This channel uses ONE format (${getFormat(single!)?.label ?? single}); ideas are what we test. IDEA THEME STATUS:\n${ideas.themes.filter((t) => t.status !== 'retired' || t.videos).map((t) => `${t.label}: ${t.status}, ${t.videos} videos, lift ${t.lift?.toFixed(2) ?? 'not judged yet'}`).join('\n')}\nFeatures named tag:* and theme are the idea's own labels. Focus on what kind of idea (topic, story, angle, hook) wins.` : `FORMAT STATUS:\n${next.filter((r) => r.status !== 'retired' || r.videos).map((r) => `${r.format_id}: ${r.status}, ${r.videos} videos, lift ${r.lift?.toFixed(2) ?? 'not judged yet'}`).join('\n')}`}\n\nPOSTING TIMES: the owner sets them on the Settings tab (now ${(channel.post_times ?? []).join(', ') || 'default'} ${channel.timezone}); post_time above is in that same time zone. The ideator can't choose a time, so put any timing finding in insights (in ${channel.timezone} hours, never UTC), not in next_ideas.\n\nExplain WHY the winners won (topic, hook, competitors, length, timing...) and what the losers share. Be concrete; say when a pattern rests on 1-2 videos. Give do/don't rules for the next ideas and 3 concrete next ideas in the winning mould. Your do/don't and ideas must never contradict the CHANNEL RULES above or the lessons below; you don't need to repeat the channel rules.\n\nLEARNED - LESSONS FROM THE REVIEWER:\n${reviewed}`,
        { type: 'object', required: ['insights', 'do', 'dont', 'next_ideas', 'confidence'], properties: { insights: { type: 'array', items: { type: 'string' } }, do: { type: 'array', items: { type: 'string' } }, dont: { type: 'array', items: { type: 'string' } }, next_ideas: { type: 'array', items: { type: 'string' } }, confidence: { type: 'string', enum: ['low', 'medium', 'high'] } } },
        'You are a data-driven short-form video strategist. You never claim a pattern the numbers do not support.',
        3000, { channelId: channel.id, agent: 'strategist' },
      );
      playbook = { insights: out.insights, do: out.do, dont: out.dont, next_ideas: out.next_ideas };
      confidence = out.confidence;
      const date = new Date().toISOString().slice(0, 10);
      const note = `---\ntype: "strategy-report"\nniche: ${JSON.stringify(channel.niche)}\nchannel: ${JSON.stringify(channel.name)}\ndate: "${date}"\nsample: ${judged.length}\ntags: ["strategy"]\n---\n# Strategist report ${date}: ${channel.name}\n\n## Why the winners won\n${out.insights.map((x) => `- ${x}`).join('\n')}\n\n## Do more of\n${out.do.map((x) => `- ${x}`).join('\n')}\n\n## Stop doing\n${out.dont.map((x) => `- ${x}`).join('\n')}\n\n${ideas ? `## Idea themes\n${ideas.themes.filter((t) => t.status !== 'retired').map((t) => `- ${t.label}: ${t.status}, ${Math.round(t.weight * 100)}% of videos${t.reason ? ` (${t.reason})` : ''}`).join('\n')}` : `## Formats\n${next.filter((r) => r.status !== 'retired').map((r) => `- ${getFormat(r.format_id)?.label ?? r.format_id}: ${r.status}, ${Math.round(r.weight * 100)}% of videos${r.reason ? ` (${r.reason})` : ''}`).join('\n')}`}\n${changes.length ? `\nChanges: ${changes.join('; ')}\n` : ''}\n## Next ideas\n${out.next_ideas.map((x) => `- ${x}`).join('\n')}\n`;
      await writeNote(`${channelDir(channel)}/Strategy/${date} ${channel.name.replace(/[\\/:*?"<>|#^[\]]/g, '')}.md`, note, `strategist: ${channel.name} ${date}`).catch(() => false);
    }
    const strategy = { ...prev, ...(kinds ? { kinds } : {}), ...clips, weights, updated_at: new Date().toISOString(), sample: judged.length, not_shown: notShown, settling, confidence, playbook, lifts: lifts.slice(0, 12), top: [...judged].sort((a, b) => b.score - a.score).slice(0, 5).map((r) => ({ id: r.id, title: r.title, views: r.views, format: r.features.format, quality: +r.perf.quality.toFixed(2) })),
      potential: judged.filter((r) => r.perf.potential).sort((a, b) => b.perf.quality - a.perf.quality).slice(0, 5).map((r) => ({ id: r.id, title: r.title, views: r.views, format: r.features.format, quality: +r.perf.quality.toFixed(2), why: describe(r.perf) })) };
    await patchStyle(channel.id, { strategy });

    const best = next.filter((r) => r.weight > 0).sort((a, b) => b.weight - a.weight)[0];
    await run.ok(judged.length
      ? `Learned from ${judged.length} videos${notShown ? ` (${notShown} left out: YouTube barely showed them)` : ''}. Biggest share: ${getFormat(best?.format_id ?? '')?.label ?? '-'} (${Math.round((best?.weight ?? 0) * 100)}%).${changes.length ? ` Changes: ${changes.join('; ')}.` : ''}`
      : `${notShown ? `Nothing to learn from yet: YouTube barely showed ${notShown} videos.` : 'No videos old enough to judge yet.'} ${next.filter((r) => r.status !== 'retired').length} formats in rotation.`,
      { formats: next.filter((r) => r.status !== 'retired').map((r) => ({ format: getFormat(r.format_id)?.label ?? r.format_id, status: r.status, share: `${Math.round(r.weight * 100)}%`, videos: r.videos, vs_average: r.lift == null ? 'not judged yet' : `${Math.round(r.lift * 100)}%`, reason: r.reason })), playbook, feature_lifts: lifts.slice(0, 12), trend: { last_week: recent, week_before: before } });

    // ---- keep the rotation fresh
    if (single) {
      // one format: the Idea Lab adds idea themes instead of the Format Lab inventing formats
      const whyT = ideas && needsThemes(ideas, trendDown);
      if (whyT || !ideas?.themes.length) await ideaLab({ ...channel, style: { ...(channel.style ?? {}), strategy } } as Channel, whyT || 'first themes', playbook);
      return;
    }
    const lastInv = Number(prev.last_invention_at ?? 0);
    const concept = needsConcept(channel, next);
    const why = concept ?? needsInvention(next, lastInv, trendDown);
    if (why) {
      await patchStyle(channel.id, { strategy: { ...strategy, last_invention_at: Date.now() } });
      const ok = await inventFormat({ ...channel, style: { ...(channel.style ?? {}), strategy } } as Channel, why, playbook, allFormats().length);
      // a failed invention is retried with a fresh idea about a day later instead of waiting a week
      if (!ok) await patchStyle(channel.id, { strategy: { ...strategy, last_invention_at: Date.now() - 6 * 86400_000 } });
    }
  } catch (e) {
    await run.fail(e);
  }
}
