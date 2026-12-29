/**
 * One-format channels (e.g. Math War, Guru Tales): the format never changes, so what gets tested is the
 * IDEA. Instead of formats, the channel has idea themes ("Krishna's childhood", "trig vs exponential")
 * that go through the same lifecycle formats use (formats/lifecycle.ts evolve):
 *
 *   experimental -> active -> faded -> retired, with each theme's share of upcoming videos set by results.
 *
 * Every idea is also tagged along a few dimensions picked for the channel (deity, story type, close fight
 * vs blowout...), so the strategist can see which kinds of ideas beat the channel average.
 *
 * The Idea Lab (this file's ideaLab) replaces the Format Lab on these channels: it seeds the first themes
 * and dimensions, then suggests 1-2 new themes to trial when the rotation is thin, views slide, or weekly.
 * It writes no code, so it needs no sandbox.
 *
 * Everything lives in channels.style.ideas, so no table is needed:
 *   { themes: Theme[], dims: Dim[], last_lab_at: number }
 * One-format mode is on when channels.style.single_format holds a format id.
 */
import { db, Run, type Channel } from '../db.js';
import { getFormat } from '../formats/index.js';
import { evolve, needsInvention, type ChannelFormat, type FormatStats } from '../formats/lifecycle.js';
import { askJSON } from '../llm.js';
import { instructionsFor } from '../instructions.js';
import { briefing, loadVault } from '../vault.js';
import { lessonsFor, lessonsText } from '../lessons.js';

export type ThemeStatus = 'experimental' | 'active' | 'faded' | 'retired';
export interface Theme {
  id: string; label: string; brief: string; status: ThemeStatus; weight: number; videos: number;
  avg_views: number | null; lift: number | null; reason: string | null; locked?: boolean; status_since: string;
  /** how many of its videos could be judged (scoring.ts) */
  judged?: number;
  origin: 'lab' | 'owner';
}
export interface Dim { key: string; label: string; values: string[] }
export interface Ideas { themes: Theme[]; dims: Dim[]; last_lab_at?: number }

/** The one format a single-format channel uses, or null for a normal mixed-format channel. */
export const singleFormatId = (channel: Channel): string | null => {
  const v = (channel.style as any)?.single_format;
  return typeof v === 'string' && v ? v : null;
};
export const ideasOf = (channel: Channel): Ideas => {
  const v = (channel.style as any)?.ideas ?? {};
  return { themes: Array.isArray(v.themes) ? v.themes : [], dims: Array.isArray(v.dims) ? v.dims : [], last_lab_at: Number(v.last_lab_at ?? 0) };
};

/** Re-reads style first so a concurrent dashboard edit (strictness, schedule...) isn't lost. */
export async function saveIdeas(channel: Channel, ideas: Ideas) {
  const { data } = await db.from('channels').select('style').eq('id', channel.id).single();
  const style = { ...((data as any)?.style ?? channel.style ?? {}), ideas };
  await db.from('channels').update({ style }).eq('id', channel.id);
  channel.style = style;
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'theme';
const nowIso = () => new Date().toISOString();

/** Themes the ideator may use now, with their share (same shape as liveFormats). */
export function liveThemes(ideas: Ideas) {
  const live = ideas.themes.filter((t) => t.status !== 'retired');
  const sum = live.reduce((m, t) => m + (t.weight || 0), 0);
  return live.map((t) => ({ theme: t, weight: sum > 0 ? (t.weight || 0) / sum : 1 / live.length }));
}

/** Format lifecycle rules applied to themes. stats: per theme id, from the strategist. */
export function evolveThemes(themes: Theme[], stats: Map<string, FormatStats>) {
  const rows = themes.map((t) => ({ channel_id: '', format_id: t.id, status: t.status, weight: t.weight, videos: t.videos, avg_views: t.avg_views, lift: t.lift, reason: t.reason, locked: !!t.locked, status_since: t.status_since, updated_at: '' } as ChannelFormat));
  const { next, changes } = evolve(rows, stats);
  const byId = new Map(themes.map((t) => [t.id, t]));
  const label = (id: string) => byId.get(id)?.label ?? id;
  return {
    themes: next.map((r) => ({ ...byId.get(r.format_id)!, judged: stats.get(r.format_id)?.n ?? 0, status: r.status, weight: r.weight, videos: r.videos, avg_views: r.avg_views, lift: r.lift, reason: r.reason, status_since: r.status_since })),
    changes: changes.map((c) => { const [id, rest] = c.split(/:\s(.*)/s); return `${label(id)}: ${rest ?? ''}`; }),
  };
}

/** Should the Idea Lab add a theme now? Same rules as the Format Lab (thin rotation, slide, weekly). */
export const needsThemes = (ideas: Ideas, trendDown: boolean) =>
  needsInvention(ideas.themes.map((t) => ({ status: t.status } as ChannelFormat)), Number(ideas.last_lab_at ?? 0), trendDown)?.replace('formats', 'idea themes') ?? null;

/**
 * Idea Lab: seeds the first themes + tag dimensions for a new one-format channel, or adds 1-2 new themes
 * to trial. Returns the updated ideas (also saved). Never throws on a bad answer: logs and returns as-is.
 */
export async function ideaLab(channel: Channel, reason: string, playbook?: any): Promise<Ideas> {
  const ideas = ideasOf(channel);
  const fmt = getFormat(singleFormatId(channel) ?? '');
  const seeding = ideas.themes.filter((t) => t.status !== 'retired').length === 0;
  const run = await Run.start('inventor', channel.id, null, seeding ? 'Idea Lab: picking the first idea themes for this one-format channel' : `Idea Lab: suggesting a new idea theme (${reason})`);
  try {
    const [vault, { data: refs }, lessons] = await Promise.all([
      loadVault(channel).catch(() => []),
      db.from('refs').select('title,url,notes,views,source,pinned').eq('channel_id', channel.id).eq('active', true).order('pinned', { ascending: false }).order('score', { ascending: false, nullsFirst: false }).limit(25),
      lessonsFor(channel, fmt?.id),
    ]);
    const pct = (x: number | null) => (x == null ? 'no verdict yet' : `${x >= 0 ? '+' : ''}${Math.round(x * 100)}% vs average`);
    const current = ideas.themes.map((t) => `- ${t.label} [${t.status}, ${t.videos} videos, ${pct(t.lift)}]: ${t.brief}${t.reason ? ` (${t.reason})` : ''}`).join('\n');
    const count = seeding ? '5 starting themes' : (ideas.themes.filter((t) => t.status === 'experimental').length ? '1 new theme' : '2 new themes');
    const out = await askJSON<{ themes: { label: string; brief: string; why: string }[]; dims?: Dim[] }>(
      `${instructionsFor('ideator', channel, { format: fmt ?? null })}\n\n${briefing(vault)}\n\nCHANNEL: ${channel.name}\nNICHE: ${channel.niche}\nTWIST: ${channel.twist ?? '(none)'}\n\nTHE ONE FORMAT EVERY VIDEO USES: ${fmt ? `${fmt.label}. ${fmt.guide}` : '(not built yet: think about the niche and twist)'}\n\nThis channel never changes format, so we learn by testing kinds of IDEAS. An idea theme is a family of video ideas the ideator can make many different videos from (e.g. for a mythology channel "Krishna's childhood mischief", for a math fight channel "trig functions vs polynomials"). Each theme should be distinct, specific enough to steer an idea, and broad enough for 10+ different videos.\n\nCURRENT THEMES:\n${current || '(none yet)'}\n\n${playbook ? `STRATEGIST PLAYBOOK:\n- Do: ${(playbook.do ?? []).join(' | ')}\n- Don't: ${(playbook.dont ?? []).join(' | ')}\n- Why winners won: ${(playbook.insights ?? []).join(' | ')}\n\n` : ''}TRENDS AND OWNER REFERENCES:\n${(refs ?? []).map((r: any) => `- ${r.title ?? r.url}${r.views ? ` (${Number(r.views).toLocaleString()} views)` : ''}${r.notes ? ` | owner's note: ${r.notes}` : ''}`).join('\n') || '(none)'}\n\nLEARNED - REVIEWER LESSONS (themes must not need anything these or the channel rules forbid):\n${lessonsText(lessons)}\n\nTASK: propose ${count}. ${seeding ? 'Spread them across clearly different angles so results tell us something.' : 'Make them different from every current theme; lean on what the results and trends say works.'}${ideas.dims.length ? '' : `\nAlso define 3-4 tag DIMENSIONS for this channel (key in snake_case, short label, 3-6 values each) that describe what could make one idea outperform another here (e.g. deity, story type, emotional tone; function family, close fight vs blowout). Every future video gets one value per dimension, so the values must cover any idea.`}`,
      {
        type: 'object', required: ['themes'],
        properties: {
          themes: { type: 'array', items: { type: 'object', required: ['label', 'brief', 'why'], properties: { label: { type: 'string', description: 'max 40 chars' }, brief: { type: 'string', description: '1-2 sentences the ideator follows' }, why: { type: 'string' } } } },
          dims: { type: 'array', items: { type: 'object', required: ['key', 'label', 'values'], properties: { key: { type: 'string' }, label: { type: 'string' }, values: { type: 'array', items: { type: 'string' } } } } },
        },
      },
      'You are a short-form content strategist who designs experiments. Be concrete; avoid generic themes.',
      3000, { channelId: channel.id, agent: 'inventor' },
    );
    const taken = new Set(ideas.themes.map((t) => t.id));
    const added: Theme[] = [];
    for (const t of (out.themes ?? []).slice(0, seeding ? 6 : 2)) {
      if (!t?.label || !t?.brief) continue;
      let id = slug(t.label); while (taken.has(id)) id += '_2';
      taken.add(id);
      added.push({ id, label: t.label.slice(0, 60), brief: t.brief.slice(0, 400), status: seeding ? 'active' : 'experimental', weight: 0, videos: 0, avg_views: null, lift: null, reason: seeding ? `Starting theme: ${t.why}`.slice(0, 300) : `New theme on trial: ${t.why}`.slice(0, 300), status_since: nowIso(), origin: 'lab' });
    }
    const dims = ideas.dims.length ? ideas.dims : (out.dims ?? []).filter((d) => d?.key && d.values?.length >= 2).slice(0, 4)
      .map((d) => ({ key: slug(d.key), label: String(d.label || d.key).slice(0, 30), values: d.values.map((v) => String(v).slice(0, 40)).slice(0, 8) }));
    // shares: reuse the lifecycle's share rules with no new stats
    const merged = evolveThemes([...ideas.themes, ...added], new Map(ideas.themes.map((t) => [t.id, { n: t.lift == null ? 0 : t.judged ?? t.videos, lift: t.lift ?? 0, avgViews: t.avg_views ?? 0, posted: t.videos }]))).themes;
    const next: Ideas = { themes: merged, dims, last_lab_at: Date.now() };
    await saveIdeas(channel, next);
    await run.ok(added.length ? `${seeding ? 'Starting themes' : 'New theme on trial'}: ${added.map((t) => t.label).join(', ')}${dims !== ideas.dims && dims.length ? `. Ideas will be tagged by ${dims.map((d) => d.label).join(', ')}.` : ''}` : 'No usable theme came back; will try again later.', { added, dims });
    return next;
  } catch (e) {
    await run.fail(e);
    return ideas;
  }
}

/**
 * The theme for the next automatic video: a brand-new experiment gets its first video right away; otherwise
 * a weighted pick by share, with themes already waiting or just posted made much less likely (and the one
 * right before skipped), like the ideator does for formats.
 */
export function pickTheme(ideas: Ideas, recent: (string | undefined)[]): Theme | null {
  const live = liveThemes(ideas);
  if (!live.length) return null;
  const used = recent.filter(Boolean) as string[];
  const debut = live.find((x) => x.theme.status === 'experimental' && x.theme.videos === 0 && !used.includes(x.theme.id));
  if (debut) return debut.theme;
  const prev = used[0];
  const varied = live.map((x) => ({ ...x, weight: x.theme.id === prev && live.length > 1 ? 0 : x.weight * 0.15 ** used.filter((t) => t === x.theme.id).length }));
  const pool = varied.some((x) => x.weight > 0) ? varied : live;
  let r = Math.random() * pool.reduce((m, x) => m + x.weight, 0);
  for (const x of pool) { r -= x.weight; if (r <= 0) return x.theme; }
  return pool[0].theme;
}

/** JSON schema for an idea's tags (one value per dimension). */
export const tagsSchema = (dims: Dim[]) => ({
  type: 'object', description: 'One value per dimension, describing this idea',
  properties: Object.fromEntries(dims.map((d) => [d.key, { type: 'string', enum: d.values }])),
  required: dims.map((d) => d.key),
});

export function cleanTags(tags: unknown, dims: Dim[]): Record<string, string> {
  const t = (tags && typeof tags === 'object' ? tags : {}) as Record<string, unknown>;
  return Object.fromEntries(dims.map((d) => [d.key, d.values.includes(String(t[d.key])) ? String(t[d.key]) : 'other']));
}

