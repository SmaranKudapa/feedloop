import { db, Run, type Channel, type Post } from '../db.js';
import { heroIdeas } from './taglines.js';
import { channelFamily } from '../formats/lifecycle.js';
import { CRUSH_FAMILY, MATH_FAMILY } from '../formats/index.js';
import { absorbNewBalls, mathAvailable, rosterPrompt } from '../math/store.js';
import { seriesPrompt } from '../series.js';
const MODE_FORMATS = ['team_crush', 'last_color_standing'];
import { askJSON } from '../llm.js';
import { briefing, loadVault, syncRefs } from '../vault.js';
import { country, shortName, STATS } from '../data/countries.js';
import { MELODIES } from '../render/melodies.js';
import type { SimSpec, Template, TwistKind } from '../render/types.js';
import { catalog, FORMATS, getFormat, type FormatDef } from '../formats/index.js';
import { debutFormat, liveFormats } from '../formats/lifecycle.js';
import { lessonsFor, lessonsText } from '../lessons.js';
import { cleanTags, ideaLab, ideasOf, liveThemes, pickTheme, singleFormatId, tagsSchema, type Dim, type Theme } from './themes.js';

const RULES = `Rendering rules:
- 1080x1920 vertical. MINIMAL TEXT, and the FORMAT decides exactly what is on screen (its guide says so; the guide wins over anything here). Most formats show only the hook and the answer at the end (Data showdown, Elimination race and String battle end on a full leaderboard of every competitor's place and value: the engine draws it; that is the answer, by the owner's choice). Crush Labs and Math War draw NO hook at all: there the hook is only the title idea.
- hook: max 8 words, the question viewers must stay to see answered; wrap 1-2 words in *asterisks* to color them. No subtitles or explanations anywhere.
- For country formats use real country names (short form, max 12 chars) and correct ISO codes; never logos or brands.
- competitor labels (formats that take competitors): max 10 characters, vivid distinct hex colors that pop on a dark bg. Labels can be anything relevant
  (teams, countries, foods, trends, memes of the week) - this is where trends and the channel twist come in.
- palette: dark bg (#0a-#1a range), light fg, one bright accent.
- NO random mid-video events (owner rule): twist.kind is always "none" and twist.banner is "" (no speed-ups, gravity flips, chaos, splits, shrinking, banners). Tension comes from the setup, the real data and the format's own mechanics.
- endCard: short comment-bait question - it goes in the CAPTION, not on screen. sound.root: MIDI 55-72. durationSec is a hard cap (max 55).
- Never spoil or hint the answer (song name, country, winner) in hook, title or caption - no clues like "boot" for Italy.
- caption: 1-2 punchy lines, no hashtags. hashtags: 4-6 that fit the channel's niche (e.g. #simulation #satisfying, or #math for Math War).`;

const specSchema = (ids: string[]) => ({
  type: 'object',
  properties: {
    template: { type: 'string', enum: ids, description: 'format id' },
    durationSec: { type: 'number' },
    hook: { type: 'string' },
    custom: { type: 'object', description: 'Format-specific knobs, only if the format guide mentions them' },
    competitors: { type: 'array', items: { type: 'object', properties: { label: { type: 'string' }, color: { type: 'string' }, code: { type: 'string', description: 'ISO 3166-1 alpha-2 for countries' }, stat: { type: 'number', description: 'only for stat.key=custom, from the owner brief' } }, required: ['label', 'color'] } },
    stat: { type: 'object', properties: { key: { type: 'string', enum: [...Object.keys(STATS), 'custom'] }, label: { type: 'string' }, unit: { type: 'string' }, source: { type: 'string' } }, required: ['key'] },
    melody: { type: 'string', enum: Object.keys(MELODIES) },
    outline: { type: 'object', properties: { country: { type: 'string' } } },
    pieces: { type: 'number' },
    palette: { type: 'object', properties: { bg: { type: 'string' }, fg: { type: 'string' }, accent: { type: 'string' } }, required: ['bg', 'fg', 'accent'] },
    twist: { type: 'object', properties: { kind: { type: 'string', enum: ['none', 'gravity_flip', 'speed_up', 'shrink_arena', 'split', 'chaos'] }, atSec: { type: 'number' }, banner: { type: 'string' } }, required: ['kind', 'atSec', 'banner'] },
    params: { type: 'object', properties: { rings: { type: 'number' }, gapDeg: { type: 'number' }, spin: { type: 'number' }, gravity: { type: 'number' }, speed: { type: 'number' }, growth: { type: 'number' }, hp: { type: 'number' }, grid: { type: 'number' }, power: { type: 'number' }, ballsPerTeam: { type: 'number' } } },
    endCard: { type: 'string' },
    sound: { type: 'object', properties: { scale: { type: 'string', enum: ['major', 'minor', 'pentatonic', 'blues'] }, root: { type: 'number' } }, required: ['scale', 'root'] },
  },
  required: ['template', 'durationSec', 'hook', 'competitors', 'palette', 'twist', 'params', 'endCard', 'sound'],
});

const ideaSchema = (ids: string[], dims: Dim[] = []) => ({
  type: 'object',
  properties: {
    ideas: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Platform title, max 70 chars' },
          concept: { type: 'string' },
          why_viral: { type: 'string', description: 'Which references/trends/past results this builds on and why it should travel' },
          predicted_score: { type: 'number', description: '0-100 predicted viral potential, be calibrated' },
          caption: { type: 'string' },
          hashtags: { type: 'array', items: { type: 'string' } },
          voiceover: { type: 'string', description: 'Optional one-line spoken hook, max 12 words' },
          spec: specSchema(ids),
          ...(dims.length ? { tags: tagsSchema(dims) } : {}),
        },
        required: ['title', 'concept', 'why_viral', 'predicted_score', 'caption', 'hashtags', 'spec', ...(dims.length ? ['tags'] : [])],
      },
    },
  },
  required: ['ideas'],
});

export interface Idea {
  title: string; concept: string; why_viral: string; predicted_score: number;
  caption: string; hashtags: string[]; voiceover?: string; spec: Omit<SimSpec, 'seed'>;
  /** one-format channels: the idea theme it was made for, and one tag per dimension (agents/themes.ts) */
  theme?: string; tags?: Record<string, string>;
}

async function context(channel: Channel) {
  const [{ data: refs }, { data: past }] = await Promise.all([
    db.from('refs').select('source,platform,url,title,notes,views,velocity,score,pinned').eq('channel_id', channel.id).eq('active', true)
      .order('pinned', { ascending: false }).order('score', { ascending: false, nullsFirst: false }).limit(40),
    db.from('posts').select('id,title,hook,spec,origin,status,publications(platform,views,likes,comments,shares)')
      .eq('channel_id', channel.id).in('status', ['published', 'scheduled', 'awaiting_approval']).order('created_at', { ascending: false }).limit(20),
  ]);
  const userRefs = (refs ?? []).filter((r: any) => r.source === 'user' || r.pinned);
  const agentRefs = (refs ?? []).filter((r: any) => r.source === 'agent' && !r.pinned).slice(0, 20);
  const fmtRef = (r: any) => `- "${r.title ?? r.url}" ${r.views ? `${Number(r.views).toLocaleString()} views` : ''} ${r.velocity ? `${r.velocity}/hr` : ''} ${r.score ? `score ${r.score}` : ''}${r.notes ? `\n  owner's note: ${r.notes}` : ''}`;
  const fmtPast = (p: any) => {
    const views = (p.publications ?? []).reduce((m: number, x: any) => m + (x.views ?? 0), 0);
    return `- [${p.spec?.template ?? '?'}] "${p.title}" -> ${p.status === 'published' ? `${views.toLocaleString()} views` : p.status}`;
  };
  // Crush Labs: trending names for hero taglines / team names, and the ones we used lately (don't repeat)
  const hi = heroIdeas(channel);
  const usedNames = (past ?? []).flatMap((p: any) => [p.spec?.custom?.hero, ...(MODE_FORMATS.includes(p.spec?.template) ? (p.spec?.competitors ?? []).map((c: any) => c.label) : [])]).filter(Boolean);
  const names = channelFamily(channel) !== CRUSH_FAMILY ? '' : `\n\nTRENDING NAMES FOR TAGLINES AND TEAMS (found by the scout ${hi ? new Date(hi.at).toISOString().slice(0, 10) : '-'}; pick ones that fit and make sense to viewers today, mix trending with evergreen, never reuse a recent one):\n${hi?.items.map((i) => `- ${i.name} (${i.kind}): ${i.why}`).join('\n') || '(none yet: use names that are clearly trending this week, or evergreen ones like Goku / Prime Messi)'}\nRecently used names (don't repeat): ${[...new Set(usedNames)].slice(0, 20).join(', ') || '(none)'}`;
  const math = channelFamily(channel) === MATH_FAMILY ? `\n\n${await rosterPrompt(channel)}` : '';
  return `CHANNEL: ${channel.name}\nNICHE: ${channel.niche}\nTWIST (what makes us different from every other sim channel): ${channel.twist || '(not set yet - invent a strong one and apply it)'}

REFERENCES THE OWNER ADDED (highest priority - learn from these):
${userRefs.map(fmtRef).join('\n') || '(none)'}

TRENDING NOW (found by the scout, ranked by viral-potential score):
${agentRefs.map(fmtRef).join('\n') || '(none yet)'}

OUR RECENT POSTS (avoid repeating; double down on what got views):
${(past ?? []).map(fmtPast).join('\n') || '(no posts yet)'}${names}${math}`;
}

function clamp(n: unknown, lo: number, hi: number, d: number) {
  const x = Number(n);
  return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d;
}

/** Make the model's spec safe to render no matter what it returned. */
export function sanitize(spec: any, seed: number, fallbackFormat?: string, defOverride?: FormatDef): SimSpec {
  const def: FormatDef = defOverride ?? getFormat(spec.template) ?? getFormat(fallbackFormat ?? '') ?? FORMATS[0];
  const id = def.id;
  // variants reuse a built-in engine; engine-specific rules below key off the engine
  const template = (def.engine ?? def.id) as Template;
  const maxComp = def.maxCompetitors, minComp = def.minCompetitors;
  const hex = (c: unknown, d: string) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : d);
  const fallback = ['#ff4d6d', '#4cc9f0', '#ffd166', '#06d6a0', '#b388ff', '#ff9f1c', '#f72585', '#90e0ef'];
  const countryFormat = !!def.countries;
  let comps = (Array.isArray(spec.competitors) ? spec.competitors : [])
    .map((c: any, i: number) => {
      const wc = typeof c?.code === 'string' ? country(c.code) : undefined;
      return { label: String(c?.label || (wc ? shortName(wc.cca2) : '') || `#${i + 1}`).slice(0, 14), color: hex(c?.color, fallback[i % fallback.length]), code: wc ? wc.cca2.toLowerCase() : undefined, stat: typeof c?.stat === 'number' ? c.stat : undefined };
    })
    .filter((c: any) => !countryFormat || c.code)
    .slice(0, maxComp);
  if (template === 'fit_outline') {
    const wc = country(String(spec.outline?.country ?? comps[0]?.code ?? 'it')) ?? country('it')!;
    comps = [{ label: shortName(wc.cca2).slice(0, 14), color: '#2a9d8f', code: wc.cca2.toLowerCase(), stat: undefined }];
  }
  if (countryFormat && comps.length < minComp) {
    for (const code of ['us', 'br', 'in', 'jp', 'de', 'fr', 'mx', 'ng']) if (comps.length < minComp && !comps.some((c: any) => c.code === code)) comps.push({ label: shortName(code), color: '#888888', code, stat: undefined });
  }
  while (comps.length < minComp) comps.push({ label: `#${comps.length + 1}`, color: fallback[comps.length % fallback.length], code: undefined, stat: undefined });
  const statKey = String(spec.stat?.key ?? '');
  const stat = (template === 'stat_arena' || template === 'elimination_race') && (STATS[statKey] || (statKey === 'custom' && comps.every((c: any) => typeof c.stat === 'number')))
    ? { key: statKey, label: String(spec.stat?.label ?? STATS[statKey]?.label ?? 'Value'), unit: spec.stat?.unit ? String(spec.stat.unit) : undefined, source: String(spec.stat?.source ?? 'owner brief'), effect: 'size' as const }
    : template === 'stat_arena' ? { key: 'area', label: 'Land area', source: '', effect: 'size' as const } : undefined;
  const p = spec.params ?? {};
  const durationSec = clamp(spec.durationSec, 12, 55, 35);
  const custom = spec.custom && typeof spec.custom === 'object' && JSON.stringify(spec.custom).length < 2000 ? spec.custom : undefined;
  return {
    template: id, seed, durationSec, custom,
    hook: String(spec.hook ?? 'Who wins?').slice(0, 70),
    competitors: comps,
    palette: { bg: hex(spec.palette?.bg, '#0b0b14'), fg: hex(spec.palette?.fg, '#f5f5f7'), accent: hex(spec.palette?.accent, '#b388ff') },
    twist: {
      kind: 'none' as TwistKind, // owner rule: no random mid-video events
      atSec: clamp(spec.twist?.atSec, 3, durationSec - 3, 10),
      banner: String(spec.twist?.banner ?? '').split(/\s+/).slice(0, 2).join(' ').slice(0, 16),
    },
    params: {
      rings: clamp(p.rings, 4, 16, 10), gapDeg: clamp(p.gapDeg, 25, 70, 42), spin: clamp(p.spin, 0.3, 2.5, 1.1),
      gravity: p.gravity === undefined ? undefined : clamp(p.gravity, -1600, 1600, 0),
      speed: clamp(p.speed, 300, 1200, template === 'territory_war' ? 950 : 650),
      growth: clamp(p.growth, 0, 12, template === 'growth_bounce' ? 6 : 0),
      hp: clamp(p.hp, 60, 400, 200), grid: Math.round(clamp(p.grid, 14, 36, 24)),
      power: Math.round(clamp(p.power, 1, 6, 3)), ballsPerTeam: Math.round(clamp(p.ballsPerTeam, 1, 3, 2)),
    },
    stat,
    melody: template === 'note_staircase' ? (MELODIES[spec.melody] ? spec.melody : 'ode_to_joy') : undefined,
    outline: template === 'fit_outline' ? { country: comps[0].code! } : undefined,
    pieces: template === 'fit_outline' ? Math.round(clamp(spec.pieces, 6, 16, 11)) : undefined,
    endCard: (() => { const e = String(spec.endCard ?? 'Who did you pick? Comment below'); return e.length <= 120 ? e : e.slice(0, 120).replace(/\s+\S*$/, '') + '?'; })(),
    sound: { scale: ['major', 'minor', 'pentatonic', 'blues'].includes(spec.sound?.scale) ? spec.sound.scale : 'pentatonic', root: Math.round(clamp(spec.sound?.root, 50, 76, 62)) },
  };
}

/** Weighted pick by each format's share (set by the strategist from real results). */
function pickFormat(live: { def: FormatDef; weight: number }[]) {
  let r = Math.random() * live.reduce((m, x) => m + x.weight, 0);
  for (const x of live) { r -= x.weight; if (r <= 0) return x.def; }
  return live[0].def;
}

/** Comes up with the next video. If the post has your own prompt, that prompt is the brief. */
export async function ideate(channel: Channel, post: Post): Promise<{ idea: Idea; spec: SimSpec }> {
  const run = await Run.start('ideator', channel.id, post.id, post.origin === 'user' ? `Working from your prompt: "${post.prompt}"` : 'Brainstorming the next video from trends and past results');
  try {
    let live = await liveFormats(channel);
    // Math War: only formats that can run now (a ball debuts in a 1v1 first; a bracket needs 8 debuted balls)
    if (channelFamily(channel) === MATH_FAMILY) { const ok = await mathAvailable(channel); live = live.filter((x) => ok.has(x.def.id)); }
    const formats = live.map((x) => x.def);
    const strategy = (channel.style as any)?.strategy as { weights?: Record<string, number>; playbook?: any } | undefined;
    const vault = await loadVault(channel).catch(async (e) => { await run.log(`Vault unavailable: ${e.message}`, 'warn'); return []; });
    if (vault.length) { await run.log(`Read ${vault.length} vault notes`); void syncRefs(channel, vault).catch(() => {}); }
    const playbook = strategy?.playbook
      ? `STRATEGIST PLAYBOOK (learned from this channel's own results - follow it):\n- Winning patterns: ${(strategy.playbook.do ?? []).join(' | ')}\n- Avoid: ${(strategy.playbook.dont ?? []).join(' | ')}\n- Why winners won: ${(strategy.playbook.insights ?? []).join(' | ')}`
      : '';
    const ctx = `${briefing(vault)}\n\n${playbook}\n\n${await context(channel)}`;
    // variety: balance the line-up. Every waiting video and each of the last few posted ones makes its
    // format much less likely; the format of the video right before this slot is skipped entirely.
    const [{ data: waiting }, { data: posted }] = await Promise.all([
      db.from('posts').select('spec,idea,scheduled_for').eq('channel_id', channel.id).neq('id', post.id).not('spec', 'is', null).in('status', ['ideating', 'rendering', 'scheduled', 'publishing']).order('scheduled_for', { ascending: false, nullsFirst: true }),
      db.from('posts').select('spec,idea').eq('channel_id', channel.id).eq('status', 'published').order('published_at', { ascending: false }).limit(4),
    ]);
    const used = [...(waiting ?? []), ...(posted ?? [])].map((r: any) => r.spec?.template).filter(Boolean) as string[];
    const previous = (waiting ?? []).map((r: any) => r.spec?.template).find(Boolean) ?? (posted ?? []).map((r: any) => r.spec?.template).find(Boolean);
    const varied = live.map((x) => ({ ...x, weight: x.def.id === previous && live.length > 1 ? 0 : x.weight * 0.15 ** used.filter((t) => t === x.def.id).length }));
    // one-format channel: the format is fixed, so pick an idea THEME for this slot instead
    const single = singleFormatId(channel);
    if (single && !live.length) throw new Error(`${channel.name} is set to one format (${single}), but that format isn't available. Pick another on the channel's Settings tab.`);
    let ideas = single ? ideasOf(channel) : null;
    if (ideas && !liveThemes(ideas).length) ideas = await ideaLab(channel, 'first themes', strategy?.playbook);
    const theme: Theme | null = ideas && post.origin !== 'user' ? pickTheme(ideas, [...(waiting ?? []), ...(posted ?? [])].map((r: any) => r.idea?.theme)) : null;
    const dims = ideas?.dims ?? [];
    if (theme) await run.log(`Idea theme for this slot: ${theme.label} (${Math.round((liveThemes(ideas!).find((x) => x.theme.id === theme.id)?.weight ?? 0) * 100)}% share${theme.status === 'experimental' ? ', on trial' : ''})`);
    const debut = post.origin === 'user' || single ? null : await debutFormat(channel, live);
    const target = post.origin === 'user' ? null : debut ?? pickFormat(varied.some((x) => x.weight > 0) ? varied : live);
    if (debut) await run.log(`${debut.label} is a new format with no videos yet, so it gets this slot for its first video.`);
    if (target && used.length) await run.log(`Line-up so far: ${used.map((t) => live.find((x) => x.def.id === t)?.def.label ?? t).join(', ')}. Picked ${target.label} for variety and results.`);
    if (target) await run.log(`Format for this slot: ${target.label} (${Math.round((live.find((x) => x.def === target)?.weight ?? 0) * 100)}% share${live.find((x) => x.def === target)?.row?.status === 'experimental' ? ', experiment' : ''})`);
    const brief = post.origin === 'user'
      ? `The channel owner wrote this brief for the next video. Follow it faithfully; only fill in what it leaves open:\n"""${post.prompt}"""\nReturn 1 idea.`
      : `Come up with 3 different video ideas in the "${target!.id}" format, with different topics and hooks.${theme ? ` All 3 must fit this IDEA THEME: "${theme.label}" - ${theme.brief}` : ''} Lean on the strategist playbook, the trend data and our own best performers, apply the channel twist, and avoid repeating our recent posts. Rank honestly with predicted_score.`;
    const tagNote = dims.length ? `\n\nTAGS: label each idea honestly with one value per dimension (${dims.map((d) => `${d.key}: ${d.values.join(' / ')}`).join('; ')}). The strategist uses them to learn which kinds of ideas do best.` : '';
    const lessons = await lessonsFor(channel, target?.id);
    const seriesNote = target?.series ? `\n\n${await seriesPrompt(channel, target.id)}` : '';
    const out = await askJSON<{ ideas: Idea[] }>(
      `${ctx}\n\nAVAILABLE FORMATS:\n${catalog(formats)}\n\n${RULES}\n\nLESSONS FROM REVIEWING PAST VIDEOS (hard rules - every idea must respect all of them):\n${lessonsText(lessons)}\n\nTASK: ${brief}${tagNote}${seriesNote}`,
      ideaSchema(formats.map((f) => f.id), dims),
      `You are the creative director of "${channel.name}", a faceless short-form channel on TikTok, YouTube Shorts and Instagram Reels (niche: ${channel.niche}). You follow the strategy in the vault and the strategist's playbook. You know what makes viewers stop scrolling (a clear question in the first second), stay (stakes, a close finish, lead changes) and comment (picking a side). Be specific and original.`,
      8000,
      { channelId: channel.id, postId: post.id, agent: 'ideator' },
    );
    if (!out.ideas?.length) throw new Error('No ideas returned');
    const idea = [...out.ideas].sort((a, b) => (b.predicted_score ?? 0) - (a.predicted_score ?? 0))[0];
    if (theme) idea.theme = theme.id;
    if (dims.length) idea.tags = cleanTags(idea.tags, dims); else delete idea.tags;
    if (channelFamily(channel) === MATH_FAMILY) idea.spec = await absorbNewBalls(channel, idea.spec, (m) => run.log(m));
    const spec = sanitize(idea.spec, Math.floor(Math.random() * 1e9), target?.id);
    if (out.ideas.length > 1) await run.log(`Considered: ${out.ideas.map((i) => `"${i.title}" (${i.predicted_score})`).join(', ')}`, 'info', { ideas: out.ideas.map((i) => ({ title: i.title, predicted: i.predicted_score, concept: i.concept, why_viral: i.why_viral, hook: i.spec?.hook, caption: i.caption })) });
    await run.ok(`Picked "${idea.title}" - ${getFormat(spec.template)?.label ?? spec.template}, predicted ${idea.predicted_score}/100. ${idea.why_viral}`, { title: idea.title, concept: idea.concept, why_viral: idea.why_viral, caption: idea.caption, hashtags: idea.hashtags, spec });
    return { idea, spec };
  } catch (e) {
    await run.fail(e);
    throw e;
  }
}

/** Fix a plan the reviewer rejected: same video idea, changed so every problem is gone. */
export async function revise(channel: Channel, post: Post, idea: Idea, spec: SimSpec, verdict: { issues: { problem: string; rule: string; severity: string }[]; fix: string }): Promise<{ idea: Idea; spec: SimSpec }> {
  const run = await Run.start('ideator', channel.id, post.id, 'Fixing the plan using the reviewer\'s notes');
  try {
    const def = getFormat(spec.template) ?? FORMATS[0];
    const lessons = await lessonsFor(channel, def.id);
    const { brand, ...plain } = spec as any;
    if (plain.custom?.balls) plain.custom = { ...plain.custom, balls: undefined, bracket: undefined }; // math: the roster keys are enough
    const out = await askJSON<{ title: string; caption: string; spec: Omit<SimSpec, 'seed'>; changes: string }>(
      `This video was rendered and REJECTED by the reviewer.\n\nFORMAT: ${def.id} - ${def.label}. ${def.guide}\n\nORIGINAL TITLE: ${idea.title}\nCAPTION: ${idea.caption}\nSPEC:\n${JSON.stringify(plain, null, 1)}\n\nREVIEWER PROBLEMS:\n${verdict.issues.map((i) => `- [${i.severity}] ${i.problem}`).join('\n')}\nREVIEWER'S SUGGESTED FIX: ${verdict.fix || '(none)'}\n\nALL LESSONS (must respect):\n${lessonsText(lessons)}\n\n${RULES}\n\nReturn a corrected title, caption and full spec (same format "${def.id}") that removes every problem. Change only what is needed; if the problem comes from the competitors, data or length, change those. Explain the changes in one line.`,
      { type: 'object', required: ['title', 'caption', 'spec', 'changes'], properties: { title: { type: 'string' }, caption: { type: 'string' }, changes: { type: 'string' }, spec: specSchema([def.id]) } },
      'You are the creative director fixing a video after QA. Be precise.', 6000, { channelId: channel.id, postId: post.id, agent: 'ideator' },
    );
    const fixed = sanitize({ ...out.spec, template: def.id }, Math.floor(Math.random() * 1e9), def.id);
    await run.ok(`Revised: ${out.changes}`, { title: out.title, caption: out.caption, spec: fixed });
    return { idea: { ...idea, title: out.title || idea.title, caption: out.caption || idea.caption, spec: fixed }, spec: fixed };
  } catch (e) {
    await run.fail(e);
    // fall back to a fresh seed of the same plan, which changes the physics outcome
    return { idea, spec: { ...spec, seed: Math.floor(Math.random() * 1e9) } };
  }
}
