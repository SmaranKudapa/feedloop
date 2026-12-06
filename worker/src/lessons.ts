import { db, type Channel } from './db.js';
import { getFormat } from './formats/index.js';
import { putNote, vaultNiche } from './vault.js';

/**
 * Lessons: rules learned from reviewing videos (and from the owner). Every idea and every review
 * must follow them, so a mistake found once isn't repeated. Mirrored to the vault as
 * Niches/<niche>/Lessons learned.md.
 */
export interface Lesson { id: string; channel_id: string; format_id: string | null; rule: string; source: 'reviewer' | 'owner'; example: string | null; hits: number }

export async function lessonsFor(channel: Channel, formatId?: string): Promise<Lesson[]> {
  const { data } = await db.from('lessons').select('id,channel_id,format_id,rule,source,example,hits').eq('channel_id', channel.id).eq('active', true).order('hits', { ascending: false }).limit(80);
  return ((data ?? []) as Lesson[]).filter((l) => !formatId || !l.format_id || l.format_id === formatId);
}

export const lessonsText = (ls: Lesson[]) => ls.length
  ? ls.map((l, i) => `${i + 1}. ${l.rule}${l.format_id ? ` [${getFormat(l.format_id)?.label ?? l.format_id} only]` : ''}${l.source === 'owner' ? ' (from the owner, top priority)' : ''}`).join('\n')
  : '(none yet)';

export async function recordLessons(channel: Channel, formatId: string, violated: Lesson[], fresh: { rule: string; applies_to: 'this_format' | 'all'; example?: string }[]) {
  for (const l of violated) await db.from('lessons').update({ hits: l.hits + 1, last_seen_at: new Date().toISOString() }).eq('id', l.id);
  const existing = await lessonsFor(channel);
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 70);
  const seen = new Set(existing.map((l) => norm(l.rule)));
  const add = fresh.filter((f) => f.rule && !seen.has(norm(f.rule))).slice(0, 4);
  if (add.length) await db.from('lessons').insert(add.map((f) => ({ channel_id: channel.id, format_id: f.applies_to === 'all' ? null : formatId, rule: f.rule.slice(0, 400), source: 'reviewer', example: f.example?.slice(0, 300) ?? null })));
  if (add.length || violated.length) await syncLessonsNote(channel).catch(() => false);
  return add.length;
}

export async function syncLessonsNote(channel: Channel) {
  const ls = await lessonsFor(channel);
  const by = new Map<string, Lesson[]>();
  for (const l of ls) { const k = l.format_id ? getFormat(l.format_id)?.label ?? l.format_id : 'All videos'; by.set(k, [...(by.get(k) ?? []), l]); }
  const body = [...by.entries()].map(([k, items]) => `## ${k}\n${items.map((l) => `- ${l.rule}${l.source === 'owner' ? ' **(owner)**' : ''} _(caught ${l.hits}×)_${l.example ? `\n  - e.g. ${l.example}` : ''}`).join('\n')}`).join('\n\n');
  return putNote(`Niches/${vaultNiche(channel)}/Lessons learned.md`,
    `---\ntype: "lessons"\nniche: ${JSON.stringify(vaultNiche(channel))}\nupdated: "${new Date().toISOString().slice(0, 10)}"\ntags: ["lessons", "qa"]\n---\n# Lessons learned (${channel.name})\n\nRules the reviewer agent learned from bad videos, plus your own. The ideator and reviewer follow every one. Edit or delete them on the dashboard (Strategy tab).\n\n${body}\n`,
    `reviewer: update lessons for ${channel.name}`);
}
