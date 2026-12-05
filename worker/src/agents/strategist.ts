import { db, Run, type Channel } from '../db.js';
import { formatsFor, getFormat } from '../formats/index.js';
import { askJSON } from '../llm.js';
import { vaultNiche, writeNote } from '../vault.js';

/**
 * Strategist: studies which of the channel's own videos did best, works out why, and steers
 * the next ones. Two layers:
 *  1. Numbers: every published video gets a performance score (views adjusted for age, plus
 *     engagement). Each feature (format, hook style, stat, length, twist, posting hour...) gets a
 *     lift = how much better/worse videos with it score than the channel average, shrunk toward 0
 *     when there are few samples.
 *  2. Judgement: Claude reads the table plus the best and worst videos and writes the playbook
 *     (why the winners won, what to repeat, what to drop).
 * Output: format weights (used by the ideator to pick each slot's format), a playbook (fed into
 * every idea), and a dated report note in the Obsidian vault.
 */
interface Row {
  id: string; title: string; hook: string | null; spec: any; idea: any; predicted: number | null; published_at: string;
  views: number; likes: number; comments: number; shares: number; score: number; features: Record<string, string>;
}

const bucket = (n: number, edges: number[], labels: string[]) => labels[edges.findIndex((e) => n < e) === -1 ? labels.length - 1 : edges.findIndex((e) => n < e)];

function features(p: any): Record<string, string> {
  const spec = p.spec ?? {};
  const hook: string = p.hook ?? '';
  const hour = new Date(p.published_at).getUTCHours();
  return {
    format: spec.template ?? 'unknown',
    twist: spec.twist?.kind ?? 'none',
    stat: spec.stat?.key ?? 'none',
    competitors: bucket((spec.competitors ?? []).length, [1, 4, 9, 17], ['0', '1-3', '4-8', '9-16', '17+']),
    length: bucket(Number(spec.durationSec ?? 30), [20, 30, 40], ['<20s', '20-30s', '30-40s', '40s+']),
    hook_question: /\?/.test(hook) ? 'question' : 'statement',
    hook_number: /\d/.test(hook) ? 'has number' : 'no number',
    melody: spec.melody ?? 'none',
    post_hour_utc: bucket(hour, [6, 12, 18], ['00-06', '06-12', '12-18', '18-24']),
  };
}

export async function strategize(channel: Channel) {
  const run = await Run.start('strategist', channel.id, null, 'Studying which videos performed best and why');
  try {
    const since = new Date(Date.now() - 90 * 86400_000).toISOString();
    const { data } = await db.from('posts').select('id,title,hook,spec,idea,predicted_score,published_at,publications(views,likes,comments,shares)')
      .eq('channel_id', channel.id).eq('status', 'published').gte('published_at', since);
    const rows: Row[] = (data ?? []).filter((p: any) => p.published_at).map((p: any) => {
      const pubs = p.publications ?? [];
      const sum = (k: string) => pubs.reduce((m: number, x: any) => m + Number(x[k] ?? 0), 0);
      const views = sum('views'), likes = sum('likes'), comments = sum('comments'), shares = sum('shares');
      const ageDays = Math.max(0.5, (Date.now() - new Date(p.published_at).getTime()) / 86400_000);
      // most short-form views land in the first week: compare videos on an estimated 7-day basis
      const views7 = ageDays >= 7 ? views : views * Math.min(3, 7 / ageDays) ** 0.5;
      const engagement = views ? (likes + 3 * comments + 5 * shares) / views : 0;
      const score = Math.log10(1 + views7) + Math.min(0.5, engagement * 5);
      return { id: p.id, title: p.title, hook: p.hook, spec: p.spec, idea: p.idea, predicted: p.predicted_score, published_at: p.published_at, views, likes, comments, shares, score, features: features(p) };
    });

    const formats = formatsFor(channel.style);
    if (rows.length < 3) {
      await run.ok(`Only ${rows.length} published video${rows.length === 1 ? '' : 's'} so far; need 3+ to learn from. Keeping an even format mix.`);
      return;
    }

    const mean = rows.reduce((m, r) => m + r.score, 0) / rows.length;
    const lifts: { feature: string; value: string; n: number; lift: number; avgViews: number }[] = [];
    for (const key of Object.keys(rows[0].features)) {
      const groups = new Map<string, Row[]>();
      for (const r of rows) groups.set(r.features[key], [...(groups.get(r.features[key]) ?? []), r]);
      if (groups.size < 2) continue;
      for (const [value, g] of groups) {
        const raw = g.reduce((m, r) => m + r.score, 0) / g.length - mean;
        lifts.push({ feature: key, value, n: g.length, lift: raw * (g.length / (g.length + 3)), avgViews: Math.round(g.reduce((m, r) => m + r.views, 0) / g.length) });
      }
    }
    lifts.sort((a, b) => b.lift - a.lift);

    // statistical format weights: softmax of format lift, untried formats get an exploration bonus
    const fl = new Map(lifts.filter((l) => l.feature === 'format').map((l) => [l.value, l]));
    const rawW = formats.map((f) => { const l = fl.get(f.id); return { id: f.id, w: Math.exp(3 * (l ? l.lift : 0.15)) }; });
    const total = rawW.reduce((m, x) => m + x.w, 0);
    const statWeights = Object.fromEntries(rawW.map((x) => [x.id, x.w / total]));

    const ranked = [...rows].sort((a, b) => b.score - a.score);
    const fmt = (r: Row) => `- "${r.title}" [${getFormat(r.features.format)?.label ?? r.features.format}] ${r.views.toLocaleString()} views, ${r.likes} likes, ${r.comments} comments, predicted ${r.predicted ?? '?'} | hook: "${r.hook}" | ${Object.entries(r.features).map(([k, v]) => `${k}=${v}`).join(', ')}`;
    const out = await askJSON<{ insights: string[]; do: string[]; dont: string[]; format_weights: Record<string, number>; next_ideas: string[]; confidence: 'low' | 'medium' | 'high' }>(
      `Channel "${channel.name}" (niche: ${channel.niche}). ${rows.length} videos published in the last 90 days, average ${Math.round(rows.reduce((m, r) => m + r.views, 0) / rows.length).toLocaleString()} views.

TOP VIDEOS:
${ranked.slice(0, 6).map(fmt).join('\n')}

BOTTOM VIDEOS:
${ranked.slice(-5).map(fmt).join('\n')}

FEATURE LIFT (score difference vs channel average, shrunk for small samples; positive = performs better):
${lifts.slice(0, 25).map((l) => `${l.feature}=${l.value}: lift ${l.lift.toFixed(2)} (n=${l.n}, avg ${l.avgViews.toLocaleString()} views)`).join('\n')}

FORMATS AVAILABLE: ${formats.map((f) => `${f.id} (${f.label})`).join(', ')}
STATISTICAL WEIGHTS SO FAR: ${JSON.stringify(statWeights)}

Work out WHY the winners won (hook, topic, format, competitors, length, timing...) and what the losers have in common. Be concrete and evidence-based; say when a pattern rests on only 1-2 videos. Then give format weights (sum to 1) that exploit what works but keep >=10% on at least one other format to keep learning, and 3 concrete next video ideas in the winning mould.`,
      {
        type: 'object', required: ['insights', 'do', 'dont', 'format_weights', 'next_ideas', 'confidence'],
        properties: {
          insights: { type: 'array', items: { type: 'string' } }, do: { type: 'array', items: { type: 'string' } }, dont: { type: 'array', items: { type: 'string' } },
          format_weights: { type: 'object', additionalProperties: { type: 'number' } }, next_ideas: { type: 'array', items: { type: 'string' } },
          confidence: { type: 'string', enum: ['low', 'medium', 'high'] },
        },
      },
      'You are a data-driven short-form video strategist. You never claim a pattern the numbers do not support.',
      4000,
      { channelId: channel.id, agent: 'strategist' },
    );

    // blend: lean on the numbers when there is enough data, on judgement when there is little
    const trustStats = Math.min(0.8, rows.length / 30);
    const llmW = out.format_weights ?? {};
    const llmTotal = formats.reduce((m, f) => m + Math.max(0, llmW[f.id] ?? 0), 0) || 1;
    const weights = Object.fromEntries(formats.map((f) => [f.id, trustStats * statWeights[f.id] + (1 - trustStats) * (Math.max(0, llmW[f.id] ?? 0) / llmTotal)]));

    const strategy = {
      weights, updated_at: new Date().toISOString(), sample: rows.length, confidence: out.confidence,
      playbook: { insights: out.insights, do: out.do, dont: out.dont, next_ideas: out.next_ideas },
      top: ranked.slice(0, 5).map((r) => ({ id: r.id, title: r.title, views: r.views, format: r.features.format })),
      lifts: lifts.slice(0, 12),
    };
    await db.from('channels').update({ style: { ...(channel.style ?? {}), strategy } }).eq('id', channel.id);

    const date = new Date().toISOString().slice(0, 10);
    const note = `---\ntype: "strategy-report"\nniche: ${JSON.stringify(vaultNiche(channel))}\nchannel: ${JSON.stringify(channel.name)}\ndate: "${date}"\nsample: ${rows.length}\nconfidence: "${out.confidence}"\ntags: ["strategy"]\n---\n# Strategist report ${date}: ${channel.name}\n\nBased on ${rows.length} published videos. Confidence: ${out.confidence}.\n\n## Why the winners won\n${out.insights.map((x) => `- ${x}`).join('\n')}\n\n## Do more of\n${out.do.map((x) => `- ${x}`).join('\n')}\n\n## Stop doing\n${out.dont.map((x) => `- ${x}`).join('\n')}\n\n## Format mix for the next videos\n${Object.entries(weights).sort((a, b) => b[1] - a[1]).map(([id, w]) => `- ${getFormat(id)?.label ?? id}: ${Math.round(w * 100)}%`).join('\n')}\n\n## Next ideas\n${out.next_ideas.map((x) => `- ${x}`).join('\n')}\n\n## Top videos\n${ranked.slice(0, 5).map((r) => `- ${r.title}: ${r.views.toLocaleString()} views`).join('\n')}\n`;
    await writeNote(`Niches/${vaultNiche(channel)}/Strategy/${date} ${channel.name.replace(/[\\/:*?"<>|#^[\]]/g, '')}.md`, note, `strategist: ${channel.name} ${date}`).catch(() => false);

    const best = Object.entries(weights).sort((a, b) => b[1] - a[1])[0];
    await run.ok(`Learned from ${rows.length} videos. Leaning into ${getFormat(best[0])?.label ?? best[0]} (${Math.round(best[1] * 100)}%). Top insight: ${out.insights[0] ?? 'n/a'}`);
  } catch (e) {
    await run.fail(e);
  }
}
