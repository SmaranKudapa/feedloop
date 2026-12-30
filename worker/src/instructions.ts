import { createHash } from 'node:crypto';
import { db, type Channel } from './db.js';
import { familyFor } from './families.js';
import type { FormatDef } from './formats/index.js';
import { seasonFormat } from './math/season.js';
import { channelDir, putNoteNow } from './vault.js';

/**
 * THE ONE PLACE every agent's instructions are assembled (owner, Dec 8 2026: Feedloop is a dashboard and
 * backend manager for channels that can be completely different; too many places held prompts and they
 * disagreed). Four layers, highest priority first:
 *
 *   1. CHANNEL   the owner's instructions for this channel (channels.style.instructions): house rules every
 *                agent follows + an optional note per agent. Edited on the channel's Settings tab, mirrored
 *                to the vault ("Channel instructions.md"). All taste lives here: how much text, mascot,
 *                colours, "no random events"...
 *   2. FORMAT    the format's own guide (planning) and design (what the reviewer treats as intended).
 *   3. FAMILY    facts about the engine (worker/src/families.ts): what it draws, how its plans are shaped.
 *   4. LEARNED   reviewer lessons, the strategist's playbook, idea themes, the Channel overseer's temporary
 *                recovery plan (channels.style.recovery): never override 1-3.
 *   + SHARED     basics true for every channel (below). Nothing about style or taste may go here.
 *
 * Agents add their own data (references, past videos, numbers) but never their own rules.
 */
export type AgentKey = 'ideator' | 'reviewer' | 'strategist' | 'scout' | 'formatLab' | 'overseer';
export const AGENT_LABEL: Record<AgentKey, string> = { ideator: 'Ideator (plans videos)', reviewer: 'Reviewer (checks videos)', strategist: 'Strategist (reads results)', scout: 'Scout (finds trends)', formatLab: 'Format Lab (invents formats)', overseer: 'Overseers (watch the channel, step in)' };
export interface ChannelInstructions { house: string[]; agents: Partial<Record<AgentKey, string>>; updated_at?: string; mirrored?: string }

/** The house rules as a list. A value saved as text (a JSON list, or one rule per line) counts too: the owner's rules must never be dropped because of how they were stored. */
function houseRules(raw: unknown): string[] {
  let v = raw;
  if (typeof v === 'string') { try { v = JSON.parse(v); } catch { v = String(v).split('\n'); } }
  return (Array.isArray(v) ? v : []).map((r) => String(r).trim()).filter(Boolean);
}

export function instructionsOf(channel: Pick<Channel, 'style'>): ChannelInstructions {
  const raw = ((channel.style as any)?.instructions ?? {}) as Partial<ChannelInstructions>;
  const agents: ChannelInstructions['agents'] = {};
  for (const k of Object.keys(AGENT_LABEL) as AgentKey[]) { const v = String(raw.agents?.[k] ?? '').trim(); if (v) agents[k] = v; }
  return { house: houseRules(raw.house), agents, updated_at: raw.updated_at, mirrored: raw.mirrored };
}

/** The usual length limit; left out for a family whose planner sets its own length (Family.ownLength). */
const LENGTH_CAP = ' durationSec is a hard cap (max 55).';
/** Left out for a family that also makes wide videos (Family.vertical === false). */
const VERTICAL = 'Vertical 1080x1920 short video for YouTube Shorts, TikTok and Instagram Reels.';

/** Basics that are true for every channel, whatever it makes. */
const SHARED: Record<AgentKey, string[]> = {
  ideator: [
    `${VERTICAL}${LENGTH_CAP}`,
    'The hook is the question or promise viewers stay for; it must be clear in the first second.',
    'Never spoil or hint the answer in the hook, title or caption. Title and caption only promise what the video shows.',
    'caption: 1-2 punchy lines, no hashtags. hashtags: 4-6 that fit the channel\'s niche.',
  ],
  reviewer: [
    'A viewer should never be confused or feel cheated. Mark something a blocker only if it would make a viewer scroll away or feel cheated.',
    'Text on screen must be readable, not overlapping and not cut off.',
    'Don\'t invent problems to look thorough, and don\'t flag the same thing twice.',
  ],
  strategist: ['Never claim a pattern the numbers don\'t support; say when a pattern rests on 1-2 videos.'],
  scout: ['Look for what is getting views right now in this channel\'s niche, in the kind of video this channel makes.'],
  formatLab: ['A new format must be genuinely different from the channel\'s current and retired formats, with a question viewers answer in the first second, rising tension and a clear payoff.'],
  overseer: [
    'Work from the numbers and facts given. Say how sure you are; a guess is called a guess.',
    'Write for the owner, who reads this on a phone: plain words, short sentences, no jargon, no ids.',
    'What you change must never contradict the channel rules. If a channel rule itself looks like the cause, say so to the owner instead of working around it.',
  ],
};

export const PRECEDENCE = `HOW THESE INSTRUCTIONS FIT TOGETHER (when two disagree, the higher one wins):
1. CHANNEL RULES from the owner
2. the FORMAT's own guide / design
3. the ENGINE notes for this kind of video
4. what was LEARNED (reviewer lessons, the strategist's playbook, a recovery plan): never overrides 1-3
5. the SHARED BASICS`;

/** The owner's rules for this channel, plus the note for this agent. */
export function channelRules(channel: Pick<Channel, 'name' | 'style'>, agent: AgentKey): string {
  const ins = instructionsOf(channel);
  const note = ins.agents[agent];
  return `CHANNEL RULES FOR "${channel.name}" (from the owner, highest priority):\n${ins.house.map((r) => `- ${r}`).join('\n') || '- (none set)'}${note ? `\n\nOWNER'S NOTE FOR THE ${agent === 'formatLab' ? 'FORMAT LAB' : agent.toUpperCase()}:\n${note}` : ''}`;
}

/** The Channel overseer's directions while a channel is losing views or subs (worker/src/overseers/). They expire by themselves. */
export function recoveryNote(channel: Pick<Channel, 'style'>, agent: AgentKey): string {
  const r = (channel.style as any)?.recovery;
  const note = String(r?.notes?.[agent] ?? '').trim();
  return note && Date.parse(r.until) > Date.now() ? `LEARNED - RECOVERY PLAN (from the Channel overseer until ${String(r.until).slice(0, 10)}, because the channel is struggling; follow it over the other learned notes):\n${note}` : '';
}

/** The layered instructions for one agent (format = the format this run is about, if any). */
export function instructionsFor(agent: AgentKey, channel: Pick<Channel, 'name' | 'style'>, o: { format?: FormatDef | null; family?: string | null } = {}): string {
  const fam = familyFor(o.family ?? o.format?.family, channel);
  const fmt = seasonFormat(o.format, channel); // Math War: the guide and design of its current season
  const formatText = !fmt ? '' : agent === 'reviewer'
    ? `FORMAT "${fmt.label}" (by design, never flag): ${fmt.design ?? fmt.pitch}`
    : `FORMAT "${fmt.label}" (${fmt.id}): ${fmt.guide}`;
  const famText = agent === 'ideator' ? fam.ideator : agent === 'formatLab' ? fam.formatLab ?? '' : agent === 'reviewer' || agent === 'strategist' || agent === 'scout' || agent === 'overseer' ? `This channel's videos are made with the "${fam.label}" engine: ${fam.about}.` : '';
  return [
    PRECEDENCE,
    channelRules(channel, agent),
    formatText,
    famText && `ENGINE NOTES (${fam.label}):\n${famText}`,
    recoveryNote(channel, agent),
    `SHARED BASICS:\n${SHARED[agent].map((s) => (fam.ownLength ? s.replace(LENGTH_CAP, '') : s)).filter((s) => s !== VERTICAL || fam.vertical !== false).map((s) => `- ${s}`).join('\n')}`,
  ].filter(Boolean).join('\n\n');
}

/** Mirror the channel's instructions to the vault (Channel instructions.md) when they changed. */
export async function syncInstructionsNote(channel: Channel) {
  const ins = instructionsOf(channel);
  const body = `${ins.house.map((r) => `- ${r}`).join('\n') || '- (none set)'}${(Object.keys(ins.agents) as AgentKey[]).map((k) => `\n\n## ${AGENT_LABEL[k]}\n${ins.agents[k]}`).join('')}`;
  const hash = createHash('sha1').update(body).digest('hex').slice(0, 12);
  if (ins.mirrored === hash) return;
  const ok = await putNoteNow(`${channelDir(channel)}/Channel instructions.md`,
    `---\ntype: "channel-instructions"\nchannel: ${JSON.stringify(channel.name)}\nupdated: "${new Date().toISOString().slice(0, 10)}"\ntags: ["instructions"]\n---\n# Channel instructions (${channel.name})\n\nThe owner's rules for this channel. Every agent follows them first (the reviewer too). **Edit them on the dashboard** (channel → Settings → Channel instructions); this note is a copy and is overwritten.\n\n## House rules\n${body}\n`,
    `instructions: update ${channel.name}`);
  if (ok === false) return;
  const { data } = await db.from('channels').select('style').eq('id', channel.id).single();
  const style = (data as any)?.style ?? {};
  await db.from('channels').update({ style: { ...style, instructions: { ...(style.instructions ?? {}), mirrored: hash } } }).eq('id', channel.id);
}

/** Saves what each agent is told (the channel-level layers) for the dashboard's "What the agents are told". */
export async function savePromptPreview(channel: Channel, formats: FormatDef[]) {
  const value: Record<string, string> = { at: new Date().toISOString() };
  for (const k of Object.keys(AGENT_LABEL) as AgentKey[]) value[k] = instructionsFor(k, channel);
  value.formats = formats.map((f) => seasonFormat(f, channel)).map((f) => `- ${f.label} (${f.id})\n  Plan: ${f.guide}\n  By design: ${f.design ?? '-'}`).join('\n');
  await db.from('worker_state').upsert({ key: `prompts:${channel.id}`, value, updated_at: new Date().toISOString() });
}
