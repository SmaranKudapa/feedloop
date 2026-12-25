import { config } from '../config.js';
import type { Channel } from '../db.js';
import { askJSON } from '../llm.js';
import { NAMES } from './names.js';
import type { Story } from './script.js';

/**
 * How to say the names a script uses that names.ts doesn't know yet (owner, Dec 24 2026: names said right, English said
 * normally). Returns English spelling (lower case) -> Devanagari, saved with the video (spec.custom.sounds) so a re-render says
 * them the same way. Any failure returns nothing: the voice then reads the English spelling.
 */
export async function soundsFor(channel: Channel, story: Story, postId: string | null): Promise<Record<string, string>> {
  const words = [...new Set(story.beats.filter((b) => b.lang !== 'hi').flatMap((b) => b.say.match(/[A-Za-z]+/g) ?? []))].filter((w) => w.length > 2 && !NAMES[w.toLowerCase()]);
  if (!words.length) return {};
  try {
    const out = await askJSON<{ names: { word: string; hindi: string }[] }>(
      `These words come from the narration of a story from Hinduism, spoken in English by an Indian narrator:\n${words.join(', ')}\n\nList only the ones that are Indian names or Sanskrit/Hindi words, each with its correct spelling in Devanagari (the original word, not the English letters sounded out). Leave out every ordinary English word, and words that are English by now (Hinduism, Hindu, guru, karma, avatar, Himalayas, India). If there are none, return an empty list.`,
      { type: 'object', required: ['names'], properties: { names: { type: 'array', items: { type: 'object', required: ['word', 'hindi'], properties: { word: { type: 'string' }, hindi: { type: 'string' } } } } } },
      'You know Sanskrit and Hindi spelling exactly.', 1500, { channelId: channel.id, postId, agent: 'ideator' }, { model: config.storyModel });
    const known = new Set(words.map((w) => w.toLowerCase()));
    return Object.fromEntries((out?.names ?? []).filter((x) => known.has(String(x?.word).toLowerCase()) && /^[\u0900-\u097F]+$/.test(String(x?.hindi))).map((x) => [x.word.toLowerCase(), x.hindi]));
  } catch (e) { console.error('name sounds skipped:', e instanceof Error ? e.message : e); return {}; }
}
