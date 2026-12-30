/**
 * What the skits are about, found over time (owner, Dec 27 2026: "the topics should also be generated over time"): a bank in worker_state, refilled from
 * what is new in Roblox, what trends there, what beginners get stuck on, and how this channel's videos and the old NAS Group shorts did. Never twice.
 */
import { db, type Channel, type Run } from '../db.js';
import type { FormatDef } from '../formats/index.js';
import { instructionsFor } from '../instructions.js';
import { askJSON } from '../llm.js';
import { KINDS, KIND_IDS, kindFits, type Kind } from './kinds.js';
import { readKey, writeKey } from './record.js';

export interface Topic { topic: string; kind?: Kind; format: string; hook: string; why: string; source?: string; added?: string }
const norm = (s: string) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** Made with the owner before the channel was in Feedloop: posted by hand, never made again. */
const BY_HAND = ['RemoteEvents', 'Anchored'];

export async function history(channel: Channel, postId: string) {
  const { data } = await db.from('posts').select('title,spec,idea,status,publications(views)').eq('channel_id', channel.id).neq('id', postId).not('spec->custom->studio', 'is', null).order('created_at', { ascending: false }).limit(300);
  const rows = (data ?? []) as any[], topicOf = (r: any) => r.spec?.custom?.studio?.film?.topic ?? '';
  return { topics: new Set([...BY_HAND, ...rows.map(topicOf)].map(norm).filter(Boolean)), recent: rows.slice(0, 14).map((r) => `- "${r.title}" (${r.spec?.template}, topic: ${topicOf(r)}; the picture: ${r.idea?.concept ?? '?'})${r.status === 'published' ? `: ${(r.publications ?? []).reduce((m: number, x: any) => m + (x.views ?? 0), 0)} views` : ` (${r.status})`}`) };
}

const topicKind = (t: Topic): Kind => t.kind ?? (t.format === 'studio_story' ? 'cartoon' : 'simple');
export async function nextTopic(channel: Channel, kind: Kind, def: FormatDef, formats: FormatDef[], used: Awaited<ReturnType<typeof history>>, postId: string, run: Run): Promise<Topic> {
  const key = `studio:topics:${channel.id}`; let bank = ((await readKey<{ topics: Topic[] }>(key))?.topics ?? []).filter((t) => t?.topic && !used.topics.has(norm(t.topic))); const right = (t: Topic) => topicKind(t) === kind, fits = (t: Topic) => right(t) && t.format === def.id;
  if (!bank.some(fits) || bank.filter(right).length < 2) {
    const today = new Date().toISOString().slice(0, 10), str = { type: 'string' };
    const out = await askJSON<{ topics: Topic[] }>(
      `${instructionsFor('scout', channel)}\n\nToday is ${today}. Find 18 topics for "${channel.name}", a YouTube Shorts channel with cartoony animations made in Roblox Studio (niche: ${channel.niche}).\n\nTHREE KINDS (6 topics of each; every topic belongs clearly to one):\n${KIND_IDS.map((k) => `- ${k} (${KINDS[k].label}): ${KINDS[k].topic}`).join('\n')}\n\nWHERE TOPICS COME FROM (search the web; open the pages):\n- What is new for creators in the last two months: DevForum announcements, Creator Hub release notes, new APIs and Studio features. A new thing explained early is the biggest win (the best videos of the old channel: "how to change your game to R6" right after the update, 273K views, and "add ANY avatar" with a new plugin, 315K).\n- Mechanics from games that are trending on Roblox right now.\n- What beginners get stuck on, and what experienced scripters argue about or get wrong (DevForum Scripting Support, Community Tutorials, r/robloxgamedev).\n- What Roblox players joke and complain about right now (for the kind without scripting).\n- Classics that did well on the old NAS Group shorts: all types of scripts (88K), morph pad (103K), talking NPC (63K), kick a player (47K), loading screen (35K), currency GUI (34K), RemoteEvents (32K), stamina bar (31K), raycasting (28K), leaderstats (28K), kill brick (28K).\nA good topic is ONE idea that can be shown as a physical thing going right and then hilariously wrong in 35 seconds. A topic without scripting is a funny situation, in one line.\n\nOUR VIDEOS SO FAR (never repeat a topic; lean towards what got views):\n${used.recent.join('\n') || '(none yet)'}\nAlso done already: ${BY_HAND.join(', ')}\n\nFORMATS (give each topic the one it fits; spread them over all; the kind "cartoon" only goes with a format without a lesson, the others never do):\n${formats.map((f) => `- ${f.id} (${f.label}): ${f.pitch}`).join('\n')}`,
      { type: 'object', required: ['topics'], properties: { topics: { type: 'array', items: { type: 'object', required: ['topic', 'kind', 'format', 'hook', 'why'], properties: { topic: { ...str, description: 'the idea, a few words' }, kind: { type: 'string', enum: KIND_IDS }, format: { type: 'string', enum: formats.map((f) => f.id) }, hook: { ...str, description: 'what Nooby wants or just did, one line' }, why: { ...str, description: 'why people want this now' }, source: { ...str, description: 'the page, or "classic"' } } } } } },
      `You find video topics for "${channel.name}". You never invent a Roblox feature or API; you check it on the web.`, 4000, { channelId: channel.id, postId, agent: 'ideator' }, { web: true });
    const fresh = (out.topics ?? []).filter((t) => t?.topic && formats.some((f) => f.id === t.format && kindFits(topicKind(t), f)) && !used.topics.has(norm(t.topic)) && !bank.some((b) => norm(b.topic) === norm(t.topic))).map((t) => ({ ...t, added: today }));
    bank = [...bank, ...fresh].slice(-60); await run.log(`Found ${fresh.length} new topics: ${fresh.slice(0, 6).map((t) => t.topic).join(', ')}${fresh.length > 6 ? '...' : ''}`, 'info', { topics: fresh });
  }
  const pick = bank.find(fits) ?? bank.find(right); if (!pick) throw new Error('No fresh topic was found for this skit; trying again on the next run.');
  await writeKey(key, { topics: bank.filter((t) => t !== pick) }); return pick;
}
