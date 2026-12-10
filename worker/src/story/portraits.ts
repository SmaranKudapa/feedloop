import { createHash } from 'node:crypto';
import { db, type Channel } from '../db.js';
import { renderClickAnim, renderHoverAnim, renderPortrait } from '../render/story/portrait.js';
import { cleanCharacter, type CharDesign } from './characters.js';
import { loadCharacters, useChannelLibrary } from './store.js';

/** Character portraits for the dashboard, kept in the videos bucket under characters/ (render/story/portrait.ts draws them). */
// bump the 'a3' when the drawing or the hover/click animations change, so every portrait is redrawn once
const hashOf = (d: CharDesign) => createHash('sha1').update('a3' + JSON.stringify(d)).digest('hex').slice(0, 10);

/** Makes sure every character of a story channel has an up-to-date portrait. Returns how many were drawn. */
export async function syncPortraits(channel: Channel, max = 90): Promise<number> {
  await loadCharacters(channel); // adds the seed cast the first time
  await useChannelLibrary(channel); // designs may hold library items
  const { data, error } = await db.from('story_characters').select('key,character,portrait_url').eq('channel_id', channel.id).eq('active', true);
  if (error) return 0; // portrait_url column missing (migration 0012 not applied yet)
  let n = 0;
  for (const r of (data ?? []) as { key: string; character: unknown; portrait_url: string | null }[]) {
    if (n >= max) break;
    const d = cleanCharacter(r.character);
    if (!d) continue;
    const v = hashOf(d);
    if (r.portrait_url?.endsWith(`?v=${v}`)) continue;
    const key = `characters/${channel.id}/${r.key}.png`;
    // the hover animation sits next to the portrait with the same name (.webp), so the dashboard finds it from the URL
    const anim = await db.storage.from('videos').upload(key.replace(/\.png$/, '.webp'), renderHoverAnim(d), { contentType: 'image/webp', upsert: true });
    if (anim.error) throw new Error(`Animation upload failed: ${anim.error.message}`);
    // and the click animation (plays once) as <key>-tap.webp
    const tap = await db.storage.from('videos').upload(key.replace(/\.png$/, '-tap.webp'), renderClickAnim(d), { contentType: 'image/webp', upsert: true });
    if (tap.error) throw new Error(`Animation upload failed: ${tap.error.message}`);
    const up = await db.storage.from('videos').upload(key, renderPortrait(d), { contentType: 'image/png', upsert: true });
    if (up.error) throw new Error(`Portrait upload failed: ${up.error.message}`);
    const url = `${db.storage.from('videos').getPublicUrl(key).data.publicUrl}?v=${v}`;
    await db.from('story_characters').update({ portrait_url: url }).eq('channel_id', channel.id).eq('key', r.key);
    n++;
  }
  return n;
}
