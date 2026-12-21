import { db, type Channel } from './db.js';
import { getFormat } from './formats/index.js';
import { channelRules } from './instructions.js';
import { channelDir, putNote } from './vault.js';

/**
 * Lessons: rules learned from reviewing videos (and from the owner). Every idea and every review
 * must follow them, so a mistake found once isn't repeated. Mirrored to the vault as
 * Channels/<channel>/Lessons learned.md.
 */
export interface Lesson { id: string; channel_id: string; format_id: string | null; rule: string; source: 'reviewer' | 'owner'; example: string | null; hits: number; kind?: 'rule' | 'engine' | 'allow' }

export async function lessonsFor(channel: Channel, formatId?: string): Promise<Lesson[]> {
  const { data } = await db.from('lessons').select('id,channel_id,format_id,rule,source,example,hits,kind').eq('channel_id', channel.id).eq('active', true).eq('kind', 'rule').order('source').order('hits', { ascending: false }).limit(40);
  return ((data ?? []) as Lesson[]).filter((l) => !formatId || !l.format_id || l.format_id === formatId);
}

export const lessonsText = (ls: Lesson[]) => ls.length
  ? ls.map((l, i) => `${i + 1}. ${l.rule}${l.format_id ? ` [${getFormat(l.format_id)?.label ?? l.format_id} only]` : ''}${l.source === 'owner' ? ' (from the owner, top priority)' : ''}`).join('\n')
  : '(none yet)';

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);

/**
 * Plan issues become (at most one new) rule; engine issues are filed separately for a code fix and
 * are never shown to the ideator (no plan can fix them). Too many rules get merged automatically.
 */
/** Things the owner said are fine (from "Not a problem" / "Use this one"): the reviewer must not flag them. */
export async function allowsFor(channel: Channel, formatId?: string): Promise<Lesson[]> {
  const { data } = await db.from('lessons').select('id,channel_id,format_id,rule,source,example,hits,kind').eq('channel_id', channel.id).eq('active', true).eq('kind', 'allow').limit(40);
  return ((data ?? []) as Lesson[]).filter((l) => !formatId || !l.format_id || l.format_id === formatId);
}

/** Renderer problems seen across all formats: guidance for whoever writes a new engine. */
export async function engineLessonsText(channel: Channel): Promise<string> {
  const { data } = await db.from('lessons').select('format_id,rule,hits').eq('channel_id', channel.id).eq('kind', 'engine').order('hits', { ascending: false }).limit(25);
  return (data ?? []).map((l: any) => `- ${l.rule} (seen in ${l.format_id})`).join('\n');
}

export async function recordLessons(channel: Channel, formatId: string, violated: Lesson[], fresh: { rule: string; applies_to: 'this_format' | 'all'; example?: string; fix_in?: 'plan' | 'engine'; severity?: string }[]) {
  for (const l of violated) await db.from('lessons').update({ hits: l.hits + 1, last_seen_at: new Date().toISOString() }).eq('id', l.id);
  const existing = await lessonsFor(channel);
  const seen = new Set(existing.map((l) => norm(l.rule)));
  const plan = fresh.filter((f) => f.rule && f.fix_in !== 'engine' && f.severity !== 'minor' && !seen.has(norm(f.rule))).slice(0, 1);
  if (plan.length) await db.from('lessons').insert(plan.map((f) => ({ channel_id: channel.id, format_id: f.applies_to === 'all' ? null : formatId, rule: f.rule.slice(0, 400), source: 'reviewer', kind: 'rule', example: f.example?.slice(0, 300) ?? null })));
  // engine problems: one row per distinct problem per format, counted
  const { data: eng } = await db.from('lessons').select('id,rule,hits').eq('channel_id', channel.id).eq('kind', 'engine').eq('format_id', formatId).eq('active', true);
  for (const f of fresh.filter((x) => x.fix_in === 'engine' && x.severity !== 'minor')) {
    const hit = (eng ?? []).find((e: any) => norm(e.rule) === norm(f.rule));
    if (hit) await db.from('lessons').update({ hits: (hit as any).hits + 1, last_seen_at: new Date().toISOString() }).eq('id', (hit as any).id);
    else await db.from('lessons').insert({ channel_id: channel.id, format_id: formatId, rule: f.rule.slice(0, 400), source: 'reviewer', kind: 'engine', example: f.example?.slice(0, 300) ?? null });
  }
  if ((await lessonsFor(channel)).filter((l) => l.source === 'reviewer').length > 15) await consolidate(channel).catch(() => {});
  if (plan.length || violated.length) await syncLessonsNote(channel).catch(() => false);
  return plan.length;
}

/** Merge overlapping reviewer rules into a short list (owner rules are never touched). */
export async function consolidate(channel: Channel) {
  const all = await lessonsFor(channel);
  const mine = all.filter((l) => l.source === 'reviewer');
  if (mine.length <= 12) return;
  const { askJSON } = await import('./llm.js');
  const { data: own } = await db.from('channel_formats').select('format_id').eq('channel_id', channel.id).neq('status', 'retired');
  const formats = ((own ?? []) as { format_id: string }[]).map((r) => getFormat(r.format_id)).filter((f) => !!f?.design);
  const out = await askJSON<{ rules: { rule: string; format_id: string | null; merged: number[] }[] }>(
    `These rules were written by a video reviewer for channel "${channel.name}". Many overlap. Merge them into at most 10 clear, non-overlapping rules about how to PLAN videos (competitor choice, data, hooks, length, captions, clarity). Drop rules that contradict the channel rules, the owner's rules or a format's by-design mechanics.

${channelRules(channel, 'reviewer')}

OWNER RULES (keep intact, don't repeat):
${all.filter((l) => l.source === 'owner').map((l) => `- ${l.rule}`).join('\n')}

BY-DESIGN MECHANICS:
${formats.map((f) => `- ${f!.id}: ${f!.design}`).join('\n')}

REVIEWER RULES (numbered):
${mine.map((l, i) => `${i + 1}. [${l.format_id ?? 'all'}] ${l.rule} (caught ${l.hits}x)`).join('\n')}`,
    { type: 'object', required: ['rules'], properties: { rules: { type: 'array', items: { type: 'object', required: ['rule', 'format_id', 'merged'], properties: { rule: { type: 'string' }, format_id: { type: ['string', 'null'], description: 'format id, or null for all formats' }, merged: { type: 'array', items: { type: 'number' } } } } } } },
    'You edit style guides: short, specific, non-redundant.', 3000, { channelId: channel.id, agent: 'reviewer' },
  );
  if (!out.rules?.length) return;
  await db.from('lessons').update({ active: false }).in('id', mine.map((l) => l.id));
  await db.from('lessons').insert(out.rules.slice(0, 10).map((r) => ({
    channel_id: channel.id, format_id: r.format_id || null, rule: r.rule.slice(0, 400), source: 'reviewer', kind: 'rule',
    hits: (r.merged ?? []).reduce((s, n) => s + (mine[n - 1]?.hits ?? 0), 0) || 1, example: 'merged from earlier reviews',
  })));
}

export async function syncLessonsNote(channel: Channel) {
  const ls = await lessonsFor(channel);
  const by = new Map<string, Lesson[]>();
  for (const l of ls) { const k = l.format_id ? getFormat(l.format_id)?.label ?? l.format_id : 'All videos'; by.set(k, [...(by.get(k) ?? []), l]); }
  const { data: eng } = await db.from('lessons').select('format_id,rule,hits').eq('channel_id', channel.id).eq('kind', 'engine').eq('active', true).order('hits', { ascending: false });
  const engine = (eng ?? []).length ? `\n\n## Engine problems (need a code fix, the ideator can't avoid them)\n${(eng ?? []).map((e: any) => `- [${getFormat(e.format_id)?.label ?? e.format_id}] ${e.rule} _(seen ${e.hits}×)_`).join('\n')}` : '';
  const body = [...by.entries()].map(([k, items]) => `## ${k}\n${items.map((l) => `- ${l.rule}${l.source === 'owner' ? ' **(owner)**' : ''} _(caught ${l.hits}×)_${l.example ? `\n  - e.g. ${l.example}` : ''}`).join('\n')}`).join('\n\n');
  return putNote(`${channelDir(channel)}/Lessons learned.md`,
    `---\ntype: "lessons"\nchannel: ${JSON.stringify(channel.name)}\nniche: ${JSON.stringify(channel.niche)}\nupdated: "${new Date().toISOString().slice(0, 10)}"\ntags: ["lessons", "qa"]\n---\n# Lessons learned (${channel.name})\n\nRules the reviewer agent learned from bad videos, plus your own. The ideator and reviewer follow every one. Edit or delete them on the dashboard (Strategy tab).\n\n${body}${engine}\n`,
    `reviewer: update lessons for ${channel.name}`);
}
