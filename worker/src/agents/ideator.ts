import { db, Run, type Channel, type Post } from '../db.js';
import { heroIdeas } from './taglines.js';
import { screenCastPrompt } from './screen-cast.js';
import { channelFamily } from '../formats/lifecycle.js';
import { CLIP_FAMILY, KATHA_FAMILY, CRUSH_FAMILY, MATH_FAMILY, NEWS_FAMILY, STORY_FAMILY, STUDIO_FAMILY, ITHIHASA_FAMILY, TOON_FAMILY } from '../formats/index.js';
import { absorbNewAssets, absorbNewCharacters, characterPrompt, libraryPrompt, loadCharacters, sagaPrompt, storyAvailable, useChannelLibrary } from '../story/store.js';
import { editStory } from '../story/editor.js';
import { storySchema, storyVocabulary } from '../story/script.js';
import { absorbNewBalls, loadRoster, mathAvailable, rosterPrompt } from '../math/store.js';
import { plainEnglish, seasonFormat, seasonOf, symbolsIn } from '../math/season.js';
import { isNoFootage, planClip } from '../clips/store.js';
import { isPlanLimit } from '../limits.js';
import { planNews } from '../news/store.js';
import { planIthihasa } from '../ithihasa/store.js';
import { askedFor } from '../katha/edits.js';
import { isFilmPause, planFilm } from '../katha/store.js';
import { planToon } from '../toon/store.js';
import { kindFits, kindOf, KIND_IDS, pickKind, type Kind } from '../studio/kinds.js';
import { planStudio } from '../studio/store.js';
import { isStudioWait, readKey } from '../studio/record.js';
import { seriesPrompt } from '../series.js';
import { instructionsFor } from '../instructions.js';
const MODE_FORMATS = ['team_crush', 'last_color_standing'];
import { askJSON } from '../llm.js';
import { config } from '../config.js';
import { briefing, loadVault, syncRefs } from '../vault.js';
import { country, shortName, STATS } from '../data/countries.js';
import { MELODIES } from '../render/melodies.js';
import { PICTURES } from '../render/creative.js';
import type { SimSpec, Template, TwistKind } from '../render/types.js';
import { catalog, FORMATS, getFormat, sidesProblem, type FormatDef } from '../formats/index.js';
import { debutFormat, liveFormats } from '../formats/lifecycle.js';
import { lessonsFor, lessonsText } from '../lessons.js';
import { makeDistinct, recentVideos, titleClash, varietyNote, wantsVariety, type Recent } from './variety.js';
import { cleanTags, ideaLab, ideasOf, liveThemes, pickTheme, singleFormatId, tagsSchema, type Dim, type Theme } from './themes.js';
import { readableShape } from '../render/assets.js';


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

/** Story engine plans: the same spec, with the script in custom.story (the only part the engine reads). */
const storySpecSchema = (ids: string[]) => {
  const base = specSchema(ids) as any;
  return { ...base, properties: { ...base.properties, custom: { type: 'object', properties: {
    story: storySchema(),
    newCharacters: { type: 'array', description: 'only characters the CHARACTERS list lacks (max 3), designed as described there', items: { type: 'object' } },
    newAssets: { type: 'object', description: 'anything else the story needs that the vocabulary and library lack, designed as described in STORY LIBRARY (saved for reuse)', properties: { items: { type: 'array', items: { type: 'object' } }, props: { type: 'array', items: { type: 'object' } }, scenes: { type: 'array', items: { type: 'object' } }, moods: { type: 'array', items: { type: 'object' } }, poses: { type: 'array', items: { type: 'object' } }, acts: { type: 'array', items: { type: 'object' } }, crowds: { type: 'array', items: { type: 'object' } } } },
    series: { type: 'object', description: 'only for a multi-part story: {title, parts (2-8)} to start one, or {continue: true} for the next part of the running series' },
  }, required: ['story'] } }, required: [...base.required, 'custom'] };
};

const ideaSchema = (ids: string[], dims: Dim[] = [], storyPlans = false) => ({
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
          spec: storyPlans ? storySpecSchema(ids) : specSchema(ids),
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

async function context(channel: Channel, recent: Recent[] = []) {
  const [{ data: refs }, { data: past }] = await Promise.all([
    db.from('refs').select('source,platform,url,title,notes,views,velocity,score,pinned').eq('channel_id', channel.id).eq('active', true)
      .order('pinned', { ascending: false }).order('score', { ascending: false, nullsFirst: false }).limit(40),
    db.from('posts').select('id,title,hook,spec,origin,status,perf,publications(platform,views,likes,comments,shares)')
      .eq('channel_id', channel.id).in('status', ['published', 'scheduled', 'awaiting_approval']).order('created_at', { ascending: false }).limit(20),
  ]);
  const userRefs = (refs ?? []).filter((r: any) => r.source === 'user' || r.pinned);
  const agentRefs = (refs ?? []).filter((r: any) => r.source === 'agent' && !r.pinned).slice(0, 20);
  const fmtRef = (r: any) => `- "${r.title ?? r.url}" ${r.views ? `${Number(r.views).toLocaleString()} views` : ''} ${r.velocity ? `${r.velocity}/hr` : ''} ${r.score ? `score ${r.score}` : ''}${r.notes ? `\n  owner's note: ${r.notes}` : ''}`;
  // what viewers did, not views: a video YouTube barely showed, or a new one, is no reason to drop its idea (scoring.ts)
  const result = (p: any, views: number) => p.perf?.verdict === 'judged' ? `${Math.round((p.perf.signals?.stayed?.value ?? 0) * 100)}% didn't swipe away, ${Math.round((p.perf.signals?.retention?.value ?? 0) * 100)}% watched${p.perf.beats != null ? `; better than ${p.perf.beats}% of our videos` : ''} (${views.toLocaleString()} views)`
    : p.perf?.verdict === 'not_shown' ? 'YouTube barely showed it: says nothing about the idea' : 'too new to judge';
  const fmtPast = (p: any) => {
    const views = (p.publications ?? []).reduce((m: number, x: any) => m + (x.views ?? 0), 0);
    // titles often hide the subject ("Mystery Country"), so name it here or the model can't see a repeat
    const subject = p.spec?.outline?.country ? ` (shape: ${shortName(p.spec.outline.country)})`
      : (p.spec?.competitors ?? []).length ? ` (${(p.spec.competitors as any[]).map((c) => c.label).filter(Boolean).slice(0, 8).join(', ')})` : '';
    return `- [${p.spec?.template ?? '?'}] "${p.title}"${subject} -> ${p.status === 'published' ? result(p, views) : p.status}`;
  };
  // Crush Labs: trending names for hero taglines / team names, and the ones we used lately (don't repeat)
  const hi = heroIdeas(channel);
  const usedNames = (past ?? []).flatMap((p: any) => [p.spec?.custom?.hero, ...(MODE_FORMATS.includes(p.spec?.template) ? (p.spec?.competitors ?? []).map((c: any) => c.label) : [])]).filter(Boolean);
  const names = channelFamily(channel) !== CRUSH_FAMILY ? '' : `\n\nTRENDING NAMES FOR TAGLINES AND TEAMS (found by the scout ${hi ? new Date(hi.at).toISOString().slice(0, 10) : '-'}; pick ones that fit and make sense to viewers today, mix trending with evergreen, never reuse a recent one):\n${hi?.items.map((i) => `- ${i.name} (${i.kind}): ${i.why}`).join('\n') || '(none yet: use names that are clearly trending this week, or evergreen ones like Goku / Prime Messi)'}\nRecently used names (don't repeat): ${[...new Set(usedNames)].slice(0, 20).join(', ') || '(none)'}${screenCastPrompt(channel, recent)}`;
  const math = channelFamily(channel) === MATH_FAMILY ? `\n\n${await rosterPrompt(channel)}` : '';
  // story channels: the library becomes active first, so the vocabulary and schema include everything made before
  const story = channelFamily(channel) === STORY_FAMILY ? `\n\n${await libraryPrompt(channel)}\n\n${await characterPrompt(channel)}\n\n${storyVocabulary()}` : '';
  return `CHANNEL: ${channel.name}\nNICHE: ${channel.niche}\nTWIST (what makes this channel different): ${channel.twist || '(not set yet - invent a strong one and apply it)'}

REFERENCES THE OWNER ADDED (highest priority - learn from these):
${userRefs.map(fmtRef).join('\n') || '(none)'}

TRENDING NOW (found by the scout, ranked by viral-potential score):
${agentRefs.map(fmtRef).join('\n') || '(none yet)'}

OUR RECENT POSTS (avoid repeating; double down on what viewers stayed for):
${(past ?? []).map(fmtPast).join('\n') || '(no posts yet)'}${names}${math}${story}`;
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
  const statKey = String(def.stat ?? spec.stat?.key ?? '');
  // invented country formats that compare a real stat: the numbers come from the data source, never from the plan
  const inventedData = def.kind === 'generated' && countryFormat && !!STATS[statKey];
  const stat = (template === 'stat_arena' || template === 'elimination_race' || inventedData) && (STATS[statKey] || (statKey === 'custom' && comps.every((c: any) => typeof c.stat === 'number')))
    ? { key: statKey, label: String(spec.stat?.label ?? STATS[statKey]?.label ?? 'Value'), unit: spec.stat?.unit ? String(spec.stat.unit) : undefined, source: String(spec.stat?.source ?? 'owner brief'), effect: 'size' as const }
    : template === 'stat_arena' ? { key: 'area', label: 'Land area', source: '', effect: 'size' as const } : undefined;
  const p = spec.params ?? {};
  const storyPlan = def.family === STORY_FAMILY;
  const durationSec = storyPlan ? 60 : clamp(spec.durationSec, 12, 55, 35); // story: the narration sets the real length (story/store.ts)
  const custom = spec.custom && typeof spec.custom === 'object' && JSON.stringify(spec.custom).length < (storyPlan ? 90000 : 2000) ? spec.custom : undefined;
  return {
    template: id, seed, durationSec, custom,
    hook: String(spec.hook ?? 'Who wins?').slice(0, 70),
    competitors: comps,
    palette: { bg: hex(spec.palette?.bg, '#0b0b14'), fg: hex(spec.palette?.fg, '#f5f5f7'), accent: hex(spec.palette?.accent, '#b388ff') },
    twist: {
      kind: 'none' as TwistKind, // Sims family: plans never carry a twist (families.ts PLAN_FIELDS_SIM); a channel that wants twists needs an engine/family that supports them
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
    melody: template === 'note_staircase' || template === 'melody_web' ? (MELODIES[spec.melody] ? spec.melody : 'ode_to_joy') : template === 'escape_multiply' && MELODIES[spec.melody] ? spec.melody : undefined,
    outline: template === 'fit_outline' ? { country: comps[0].code! } : undefined,
    pieces: template === 'fit_outline' ? Math.round(clamp(spec.pieces, 6, 16, 11)) : undefined,
    endCard: (() => { const e = String(spec.endCard ?? 'Who did you pick? Comment below'); return e.length <= 120 ? e : e.slice(0, 120).replace(/\s+\S*$/, '') + '?'; })(),
    sound: { scale: ['major', 'minor', 'pentatonic', 'blues'].includes(spec.sound?.scale) ? spec.sound.scale : 'pentatonic', root: Math.round(clamp(spec.sound?.root, 50, 76, 62)) },
  };
}

/** Recognisable country shapes for Will it fit?, in the order a fallback tries them. */
export const FIT_SHAPES = ['jp', 'us', 'br', 'in', 'au', 'gb', 'fr', 'es', 'mx', 'ca', 'ar', 'gr', 'eg', 'za', 'kr', 'ph', 'nz', 'it', 'de', 'tr', 'ie', 'is', 'pt', 'th', 'se', 'fi', 'ua', 'pe', 'co', 'ma', 'ng', 'cn', 'id', 'sa', 'ir', 'pl'];

/** Countries used by this channel's Will it fit? videos (anything not failed), newest first, distinct. */
async function recentShapes(channel: Channel, postId: string): Promise<string[]> {
  const { data } = await db.from('posts').select('spec').eq('channel_id', channel.id).neq('id', postId).not('spec', 'is', null)
    .neq('status', 'failed').order('created_at', { ascending: false }).limit(200);
  const codes = (data ?? []).filter((r: any) => (getFormat(r.spec?.template)?.engine ?? r.spec?.template) === 'fit_outline')
    .map((r: any) => String(r.spec?.outline?.country ?? r.spec?.competitors?.[0]?.code ?? '').toLowerCase()).filter(Boolean);
  // once most shapes are used, let the oldest ones come back
  return [...new Set(codes)].slice(0, Math.max(1, FIT_SHAPES.length - 10));
}

/** Pictures used by this channel's Hidden picture videos (anything not failed), newest first, distinct. */
async function recentPictures(channel: Channel, postId: string): Promise<string[]> {
  const { data } = await db.from('posts').select('spec').eq('channel_id', channel.id).neq('id', postId).not('spec', 'is', null)
    .neq('status', 'failed').order('created_at', { ascending: false }).limit(200);
  const keys = (data ?? []).filter((r: any) => (getFormat(r.spec?.template)?.engine ?? r.spec?.template) === 'picture_drop')
    .map((r: any) => String(r.spec?.custom?.picture ?? '')).filter(Boolean);
  // once most pictures are used, let the oldest ones come back
  return [...new Set(keys)].slice(0, Math.max(1, Object.keys(PICTURES).length - 15));
}

/** Point an idea at another country, and fix any text that named the old one. */
function swapShape(idea: Idea, from: string, to: string): Idea {
  const oldName = from && country(from) ? shortName(from) : '', newName = shortName(to);
  const esc = oldName.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&');
  const fix = (t: string) => (oldName ? t.replace(new RegExp('\\b' + esc + '\\b', 'gi'), newName) : t);
  const spec: any = { ...idea.spec, outline: { country: to }, competitors: [{ label: newName, code: to, color: '#2a9d8f' }] };
  return { ...idea, title: fix(idea.title), concept: fix(idea.concept), caption: fix(idea.caption), hashtags: (idea.hashtags ?? []).map(fix), spec };
}

/** Weighted pick by each format's share (set by the strategist from real results). */
function pickFormat(live: { def: FormatDef; weight: number }[]) {
  let r = Math.random() * live.reduce((m, x) => m + x.weight, 0);
  for (const x of live) { r -= x.weight; if (r <= 0) return x.def; }
  return live[0].def;
}

/** Math War after its restart: whatever the planner wrote, titles, captions and hooks go out in words, not symbols. */
async function inWords(channel: Channel, idea: Idea, log: (m: string) => Promise<unknown>): Promise<Idea> {
  if (channelFamily(channel) !== MATH_FAMILY || seasonOf(channel) < 2) return idea;
  const balls = (await loadRoster(channel)).map((r) => r.ball), say = (t: unknown) => plainEnglish(String(t ?? ''), balls);
  const sp: any = idea.spec ?? {};
  const out = { ...idea, title: say(idea.title), caption: say(idea.caption), spec: { ...sp, hook: say(sp.hook), ...(sp.endCard ? { endCard: say(sp.endCard) } : {}) } } as Idea;
  if (out.title !== idea.title) await log(`Title in plain English: "${idea.title}" -> "${out.title}"`);
  const left = symbolsIn(`${out.title} ${out.caption}`);
  if (left.length) await log(`Math symbols still in the title or caption: ${left.join(' ')}`);
  return out;
}

/** The owner is asked for footage once per channel, in System health (clips/store.ts watchFootage). */
const WAITS_FOR_FOOTAGE = 'No unused moment is left, so this video waits for new footage.';

/** Comes up with the next video. If the post has your own prompt, that prompt is the brief. */
export async function ideate(channel: Channel, post: Post): Promise<{ idea: Idea; spec: SimSpec }> {
  const run = await Run.start('ideator', channel.id, post.id, post.origin === 'user' ? `Working from your prompt: "${post.prompt}"` : 'Brainstorming the next video from trends and past results');
  try {
    // clips are planned from footage, not from an idea (clips/store.ts)
    if (channelFamily(channel) === CLIP_FAMILY) {
      const r = await planClip(channel, post, run);
      await run.ok(`Picked "${r.idea.title}", predicted ${r.idea.predicted_score}/100. ${r.idea.why_viral}`, { title: r.idea.title, concept: r.idea.concept, caption: r.idea.caption, spec: r.spec });
      return r;
    }
    // katha films are directed shot by shot, over several runs when needed (katha/store.ts)
    if (channelFamily(channel) === KATHA_FAMILY) {
      const asked = await askedFor(post.id), r = await planFilm(channel, post, run);
      if (asked) { await run.ok(`Changed "${r.idea.title}" the way you asked: "${asked}"`, { title: r.idea.title, caption: r.idea.caption }); return r; }
      await run.ok(`Finished directing "${r.idea.title}", predicted ${r.idea.predicted_score}/100. ${r.idea.why_viral}`, { title: r.idea.title, concept: r.idea.concept, caption: r.idea.caption });
      return r;
    }
    // comic TV: bits, script, then every shot staged and looked at, over several runs when needed (toon/store.ts)
    if (channelFamily(channel) === TOON_FAMILY) {
      const r = await planToon(channel, post, run);
      await run.ok(`Finished staging "${r.idea.title}", predicted ${r.idea.predicted_score}/100. ${r.idea.why_viral}`, { title: r.idea.title, concept: r.idea.concept, caption: r.idea.caption });
      return r;
    }
    // One Million Studios: a topic, the animation, then it waits for its recording in Roblox Studio (studio/store.ts). A skit that is under way keeps its format
    if (channelFamily(channel) === STUDIO_FAMILY) {
      const own = (await liveFormats(channel)).filter((x) => x.def.family === STUDIO_FAMILY); if (!own.length) throw new Error(`${channel.name} has no skit formats yet.`);
      const saved = await readKey<{ format?: string; kind?: Kind }>(`studio:post:${post.id}`), begun = saved?.format, { data: before } = await db.from('worker_state').select('key,value').like('key', 'studio:post:%').neq('key', `studio:post:${post.id}`).order('updated_at', { ascending: false }).limit(20), { data: recent } = await db.from('posts').select('id,spec').eq('channel_id', channel.id).neq('id', post.id).not('spec', 'is', null).not('status', 'in', '(failed,rejected)').order('created_at', { ascending: false }).limit(60);
      // the kind first (simple, advanced, no scripting: studio/kinds.ts), then a format that fits it
      const made = [...(before ?? []).filter((r: any) => !(recent ?? []).some((p: any) => r.key.endsWith(p.id))).map((r: any) => r.value?.kind), ...(recent ?? []).map((r: any) => kindOf(r.spec))].filter(Boolean) as Kind[];
      const kind = saved?.kind ?? pickKind((channel.style as any)?.strategy?.kinds, made, KIND_IDS.filter((k) => own.some((x) => kindFits(k, x.def)))), fit = own.filter((x) => kindFits(kind, x.def));
      const used = [...(before ?? []).map((r: any) => r.value?.format), ...(recent ?? []).slice(0, 4).map((r: any) => r.spec?.template)].filter(Boolean) as string[], varied = fit.map((x) => ({ ...x, weight: x.def.id === used[0] && fit.length > 1 ? 0 : x.weight * 0.4 ** used.filter((t) => t === x.def.id).length }));
      const def = (begun ? getFormat(begun) : undefined) ?? pickFormat(varied.some((x) => x.weight > 0) ? varied : fit), r = await planStudio(channel, post, run, def, own.map((x) => x.def), kind);
      await run.ok(`"${r.idea.title}" was recorded in Roblox Studio. Finishing it.`, { title: r.idea.title, concept: r.idea.concept, caption: r.idea.caption });
      return r;
    }
    // Moo News is planned from a real story found on the web (news/store.ts)
    if (channelFamily(channel) === NEWS_FAMILY) {
      const r = await planNews(channel, post, run);
      if ((r.spec.custom as any)?.edited) { await run.ok(`Changed "${r.idea.title}" the way you asked`, { title: r.idea.title, caption: r.idea.caption }); return r; }
      await run.ok(`Wrote "${r.idea.title}", predicted ${r.idea.predicted_score}/100. ${r.idea.why_viral}`, { title: r.idea.title, concept: r.idea.concept, caption: r.idea.caption, spec: r.spec });
      return r;
    }
    // Ithihasa is written from the source texts (ithihasa/store.ts)
    if (channelFamily(channel) === ITHIHASA_FAMILY) {
      const r = await planIthihasa(channel, post, run);
      await run.ok(`Wrote "${r.idea.title}", predicted ${r.idea.predicted_score}/100. ${r.idea.why_viral}`, { title: r.idea.title, concept: r.idea.concept, caption: r.idea.caption, spec: r.spec });
      return r;
    }
    let live = await liveFormats(channel);
    // Math War: only formats that can run now (a ball debuts in a 1v1 first; a bracket needs 8 debuted balls)
    if (channelFamily(channel) === MATH_FAMILY) { const ok = await mathAvailable(channel); live = live.filter((x) => ok.has(x.def.id)).map((x) => ({ ...x, def: seasonFormat(x.def, channel) })); }
    // Guru Tales: a saga is only offered when its next part can be made (in order, never back to back)
    const storyCh = channelFamily(channel) === STORY_FAMILY;
    if (storyCh) { const ok = await storyAvailable(channel); live = live.filter((x) => ok.has(x.def.id) || x.def.family !== STORY_FAMILY || x.def.kind === 'variant'); }
    if (!live.length && !singleFormatId(channel)) throw new Error(`${channel.name} has no video formats yet (it needs its own video engine before it can make videos).`);
    const formats = live.map((x) => x.def);
    const strategy = (channel.style as any)?.strategy as { weights?: Record<string, number>; playbook?: any } | undefined;
    const vault = await loadVault(channel).catch(async (e) => { await run.log(`Vault unavailable: ${e.message}`, 'warn'); return []; });
    if (vault.length) { await run.log(`Read ${vault.length} vault notes`); void syncRefs(channel, vault).catch(() => {}); }
    const playbook = strategy?.playbook
      ? `LEARNED - STRATEGIST PLAYBOOK (from this channel's own results; follow it unless the rules above say otherwise):\n- Winning patterns: ${(strategy.playbook.do ?? []).join(' | ')}\n- Avoid: ${(strategy.playbook.dont ?? []).join(' | ')}\n- Why winners won: ${(strategy.playbook.insights ?? []).join(' | ')}`
      : '';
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
    // Will it fit?: the hidden country is the whole video, so a shape is never used twice in a row of recent videos
    const fitTarget = !!target && (target.engine ?? target.id) === 'fit_outline';
    const usedShapes = fitTarget ? await recentShapes(channel, post.id) : [];
    // Hidden picture: same rule, the hidden picture is never one a recent video used
    const picTarget = !!target && (target.engine ?? target.id) === 'picture_drop';
    const usedPics = picTarget ? await recentPictures(channel, post.id) : [];
    // Crush Labs: every video gets its own look, setup and title (agents/variety.ts)
    const recent = wantsVariety(channel) ? await recentVideos(channel, post.id) : [];
    const differ = target ? varietyNote(target.id, recent) : '';
    const shapeNote = (usedPics.length ? ` Pictures we already used (NEVER pick these again; each idea must use a different one): ${usedPics.join(', ')}.` : '') + (usedShapes.length ? ` Country shapes we already used (NEVER pick these again; each idea must use a different country from this list and from each other): ${usedShapes.map((c) => shortName(c)).join(', ')}.` : '');
    const brief = post.origin === 'user'
      ? `The channel owner wrote this brief for the next video. Follow it faithfully; only fill in what it leaves open:\n"""${post.prompt}"""\nReturn 1 idea.`
      : `Come up with ${storyCh ? 2 : 3} different video ideas in the "${target!.id}" format, with different topics and hooks.${theme ? ` All of them must fit this IDEA THEME: "${theme.label}" - ${theme.brief}` : ''} Lean on the strategist playbook, the trend data and our own best performers, apply the channel twist, and avoid repeating our recent posts.${shapeNote}${differ} Rank honestly with predicted_score.`;
    const tagNote = dims.length ? `\n\nTAGS: label each idea honestly with one value per dimension (${dims.map((d) => `${d.key}: ${d.values.join(' / ')}`).join('; ')}). The strategist uses them to learn which kinds of ideas do best.` : '';
    const lessons = await lessonsFor(channel, target?.id);
    const seriesNote = (target?.series ? `\n\n${await seriesPrompt(channel, target.id)}` : '') + (storyCh && target ? (await sagaPrompt(channel, target.id)).replace(/^/, '\n\n') : '');
    // one place for every rule: channel > format > engine > learned > shared (worker/src/instructions.ts)
    const rules = instructionsFor('ideator', channel, { format: target, family: channelFamily(channel) });
    const plan = async (extra = '') => askJSON<{ ideas: Idea[] }>(
      `${rules}\n\nLEARNED - LESSONS FROM REVIEWING PAST VIDEOS (every idea must respect them, unless a channel rule says otherwise):\n${lessonsText(lessons)}\n\n${playbook}\n\n${briefing(vault, live)}\n\n${await context(channel, recent)}\n\nAVAILABLE FORMATS:\n${catalog(formats)}\n\nTASK: ${brief}${extra}${tagNote}${seriesNote}`,
      ideaSchema(formats.map((f) => f.id), dims, storyCh),
      `You are the creative director of "${channel.name}", a short-form video channel on YouTube Shorts, TikTok and Instagram Reels (niche: ${channel.niche}). You follow the channel's rules first, then the format, then what was learned. Be specific and original.`,
      storyCh ? 16000 : 8000,
      { channelId: channel.id, postId: post.id, agent: 'ideator' },
      storyCh ? { model: config.storyModel } : {},
    );
    let out = await plan();
    if (!out.ideas?.length) throw new Error('No ideas returned');
    // the owner's own brief may ask for any title; everything else must not read like a recent video
    const clash = (i: Idea) => (recent.length && post.origin !== 'user' ? titleClash(String(i.title ?? ''), recent) : null);
    if (out.ideas.every(clash)) {
      const why = out.ideas.map((i) => `"${i.title}" (${clash(i)})`).join('; ');
      await run.log(`Every title was too close to a recent video, so planning again: ${why}`);
      const again = await plan(` These titles were rejected as repeats, so come up with different ones: ${why}.`);
      if (again.ideas?.length) out = again;
    }
    // too many competitors on a side: never cut the list (the title, hook and totals would be wrong), plan again instead
    const crowded = (i: Idea) => sidesProblem(i.spec, target?.id);
    const crowdedList = () => out.ideas.filter(crowded).map((i) => `"${i.title}" (${crowded(i)})`).join('; ');
    if (out.ideas.every(crowded)) {
      const why = crowdedList();
      await run.log(`Every plan had too many competitors on a side, so planning again: ${why}`);
      const again = await plan(` These plans were rejected: ${why}. Stay within that limit even if the brief asks for more, and make the title, hook, caption and competitors all name the same sides.`);
      if (again.ideas?.length) out = again;
      if (out.ideas.every(crowded)) throw new Error(`Every plan still had too many competitors on a side: ${crowdedList()}`);
    }
    if (out.ideas.some(crowded)) await run.log(`Skipped, too many competitors on a side: ${crowdedList()}`);
    const ranked = out.ideas.filter((i) => !crowded(i)).sort((a, b) => Number(!!clash(a)) - Number(!!clash(b)) || (b.predicted_score ?? 0) - (a.predicted_score ?? 0));
    let idea = ranked[0];
    if (clash(idea)) await run.log(`"${idea.title}" is still ${clash(idea)}; using it anyway.`, 'warn');
    if (fitTarget) {
      const shapeOf = (i: Idea) => String((i.spec as any)?.outline?.country ?? (i.spec as any)?.competitors?.[0]?.code ?? '').toLowerCase();
      const fresh = ranked.find((i) => country(shapeOf(i)) && !usedShapes.includes(shapeOf(i)) && readableShape(shapeOf(i)));
      if (fresh) {
        if (fresh !== idea) await run.log(`Skipped "${idea.title}": ${shortName(shapeOf(idea)) || 'that country'} was already used for a Will it fit? video, or is too thin to read on a phone.`);
        idea = fresh;
      } else {
        const from = shapeOf(idea), to = FIT_SHAPES.find((c) => !usedShapes.includes(c)) ?? FIT_SHAPES[Math.floor(Math.random() * FIT_SHAPES.length)];
        idea = swapShape(idea, from, to);
        await run.log(`Every idea had a used or too thin country shape (${shortName(from) || from}), so this one uses ${shortName(to)} instead.`);
      }
    }
    if (picTarget) {
      const picOf = (i: Idea) => String((i.spec as any)?.custom?.picture ?? '');
      const fresh = ranked.find((i) => PICTURES[picOf(i)] && !usedPics.includes(picOf(i)));
      if (fresh) {
        if (fresh !== idea) await run.log(`Skipped "${idea.title}": its hidden picture (${picOf(idea) || 'none'}) was already used or isn't in the library.`);
        idea = fresh;
      } else {
        const free = Object.keys(PICTURES).filter((k) => !usedPics.includes(k));
        const to = free[Math.floor(Math.random() * free.length)] ?? 'pizza', from = picOf(idea);
        const sp: any = idea.spec ?? {};
        idea = { ...idea, spec: { ...sp, custom: { ...(sp.custom ?? {}), picture: to, answer: undefined } } };
        await run.log(`Every idea reused a hidden picture (${from || 'none'}), so this one hides ${to} instead.`);
      }
    }
    if (theme) idea.theme = theme.id;
    if (dims.length) idea.tags = cleanTags(idea.tags, dims); else delete idea.tags;
    if (channelFamily(channel) === MATH_FAMILY) idea.spec = await absorbNewBalls(channel, idea.spec, (m) => run.log(m));
    idea = await inWords(channel, idea, (m) => run.log(m));
    if (storyCh) { idea.spec = await absorbNewAssets(channel, idea.spec, post.id, (m) => run.log(m)); idea.spec = await absorbNewCharacters(channel, idea.spec, (m) => run.log(m)); }
    // the script editor reads every story before it is rendered (story/editor.ts); new characters and assets are active by now
    if (storyCh && (idea.spec as any)?.custom?.story) { const sp: any = idea.spec; idea.spec = { ...sp, custom: { ...sp.custom, story: await editStory(channel, sp.custom.story, idea.title, await loadCharacters(channel), target ?? getFormat(sp.template), post.id, (m) => run.log(m)) } }; }
    let spec = sanitize(idea.spec, Math.floor(Math.random() * 1e9), target?.id);
    if (wantsVariety(channel)) {
      spec = makeDistinct(spec, recent);
      await run.log(`Look for this video: ${Object.values((spec.custom as any).look).join(', ')}`);
    }
    if (out.ideas.length > 1) await run.log(`Considered: ${out.ideas.map((i) => `"${i.title}" (${i.predicted_score})`).join(', ')}`, 'info', { ideas: out.ideas.map((i) => ({ title: i.title, predicted: i.predicted_score, concept: i.concept, why_viral: i.why_viral, hook: i.spec?.hook, caption: i.caption })) });
    await run.ok(`Picked "${idea.title}" - ${getFormat(spec.template)?.label ?? spec.template}, predicted ${idea.predicted_score}/100. ${idea.why_viral}`, { title: idea.title, concept: idea.concept, why_viral: idea.why_viral, caption: idea.caption, hashtags: idea.hashtags, spec });
    return { idea, spec };
  } catch (e) {
    if (isNoFootage(e)) await run.ok(WAITS_FOR_FOOTAGE);
    else if (isFilmPause(e) || isStudioWait(e) || (e as any)?.name === 'NotChanged' /* the owner is told why (news/edits.ts) */) await run.ok((e as Error).message); else await run.fail(e);
    throw e;
  }
}

/** Fix a plan the reviewer rejected: same video idea, changed so every problem is gone. */
export async function revise(channel: Channel, post: Post, idea: Idea, spec: SimSpec, verdict: { issues: { problem: string; rule: string; severity: string }[]; fix: string }): Promise<{ idea: Idea; spec: SimSpec }> {
  const run = await Run.start('ideator', channel.id, post.id, 'Fixing the plan using the reviewer\'s notes');
  try {
    const def = getFormat(spec.template) ?? FORMATS[0];
    if (def.family === CLIP_FAMILY) {
      const r = await planClip(channel, post, run, { idea, spec, problems: `${verdict.issues.map((i) => i.problem).join('; ')}. Suggested fix: ${verdict.fix || '(none)'}` });
      await run.ok(`New cut: "${r.idea.title}"`, { title: r.idea.title, caption: r.idea.caption, spec: r.spec });
      return r;
    }
    if (def.family === KATHA_FAMILY) {
      const r = await planFilm(channel, post, run, { idea, spec, problems: `${verdict.issues.map((i) => i.problem).join('; ')}. Suggested fix: ${verdict.fix || '(none)'}` });
      await run.ok(`Redrew the shots the reviewer turned down in "${r.idea.title}"`, { title: r.idea.title, caption: r.idea.caption });
      return r;
    }
    if (def.family === STUDIO_FAMILY) return await planStudio(channel, post, run, def, [def], kindOf(spec) ?? 'simple', { idea, spec, problems: `${verdict.issues.map((i) => i.problem).join('; ')}. Suggested fix: ${verdict.fix || '(none)'}` });
    if (def.family === TOON_FAMILY) {
      const r = await planToon(channel, post, run, { idea, spec, problems: `${verdict.issues.map((i) => i.problem).join('; ')}. Suggested fix: ${verdict.fix || '(none)'}` });
      await run.ok(`Fixed the shots the reviewer turned down in "${r.idea.title}"`, { title: r.idea.title, caption: r.idea.caption });
      return r;
    }
    if (def.family === NEWS_FAMILY) {
      const r = await planNews(channel, post, run, { idea, spec, problems: `${verdict.issues.map((i) => i.problem).join('; ')}. Suggested fix: ${verdict.fix || '(none)'}` });
      await run.ok(`Rewrote "${r.idea.title}"`, { title: r.idea.title, caption: r.idea.caption, spec: r.spec });
      return r;
    }
    const storyPlan = def.family === STORY_FAMILY;
    const lessons = await lessonsFor(channel, def.id);
    const { brand, ...plain } = spec as any;
    if (storyPlan) await useChannelLibrary(channel);
    if (storyPlan && plain.custom) plain.custom = { story: plain.custom.story, series: plain.custom.series }; // the saved designs and voice are re-attached after
    if (plain.custom?.balls) plain.custom = { ...plain.custom, balls: undefined, bracket: undefined }; // math: the roster keys are enough
    const out = await askJSON<{ title: string; caption: string; spec: Omit<SimSpec, 'seed'>; changes: string }>(
      `${instructionsFor('ideator', channel, { format: def, family: channelFamily(channel) })}\n\nThis video was rendered and REJECTED by the reviewer.\n\nORIGINAL TITLE: ${idea.title}\nCAPTION: ${idea.caption}\nSPEC:\n${JSON.stringify(plain, null, 1)}\n\nREVIEWER PROBLEMS:\n${verdict.issues.map((i) => `- [${i.severity}] ${i.problem}`).join('\n')}\nREVIEWER'S SUGGESTED FIX: ${verdict.fix || '(none)'}\n\nLEARNED - LESSONS (must respect, unless a channel rule says otherwise):\n${lessonsText(lessons)}\n\n${storyPlan ? `${await libraryPrompt(channel)}\n\n${await characterPrompt(channel)}\n\n${storyVocabulary()}\n\n` : ''}Return a corrected title, caption and full spec (same format "${def.id}") that removes every problem. Change only what is needed; if the problem comes from the competitors, data or length, change those. Explain the changes in one line.`,
      { type: 'object', required: ['title', 'caption', 'spec', 'changes'], properties: { title: { type: 'string' }, caption: { type: 'string' }, changes: { type: 'string' }, spec: storyPlan ? storySpecSchema([def.id]) : specSchema([def.id]) } },
      `You are the creative director of "${channel.name}" fixing a video after QA. The channel rules come first. Be precise.`, storyPlan ? 12000 : 6000, { channelId: channel.id, postId: post.id, agent: 'ideator' },
      storyPlan ? { model: config.storyModel } : {},
    );
    Object.assign(out, (({ title, caption, spec }) => ({ title, caption, spec }))(await inWords(channel, { ...idea, title: out.title || idea.title, caption: out.caption || idea.caption, spec: out.spec as any }, (m) => run.log(m))));
    const crowded = sidesProblem({ ...out.spec, template: def.id });
    if (crowded) throw new Error(`The fixed plan has ${crowded}; keeping the earlier plan`);
    let fixed = sanitize({ ...out.spec, template: def.id },Math.floor(Math.random() * 1e9), def.id);
    if (storyPlan) { fixed = await absorbNewAssets(channel, fixed, post.id, (m) => run.log(m)); fixed = await absorbNewCharacters(channel, fixed, (m) => run.log(m)); }
    // a fixed plan keeps the look it was given
    const look = (spec.custom as any)?.look;
    if (look) fixed = { ...fixed, custom: { ...(fixed.custom ?? {}), look } };
    await run.ok(`Revised: ${out.changes}`, { title: out.title, caption: out.caption, spec: fixed });
    return { idea: { ...idea, title: out.title || idea.title, caption: out.caption || idea.caption, spec: fixed }, spec: fixed };
  } catch (e) {
    if (isStudioWait(e)) { await run.ok(`Fixed it. ${(e as Error).message}`); throw e; }
    if (isNoFootage(e)) { await run.ok(WAITS_FOR_FOOTAGE); throw e; } // the turned-down clip is never rendered again instead
    await run.fail(e);
    if (getFormat(spec.template)?.family === STUDIO_FAMILY) throw e; // without a new recording the same video would only be turned down again
    if (isPlanLimit(e) && [KATHA_FAMILY, TOON_FAMILY].includes(getFormat(spec.template)?.family ?? '')) throw e; // the same film again would only be turned down again
    // fall back to a fresh seed of the same plan, which changes the physics outcome
    return { idea, spec: { ...spec, seed: Math.floor(Math.random() * 1e9) } };
  }
}
