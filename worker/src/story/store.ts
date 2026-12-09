import { db, type Channel } from '../db.js';
import type { SimSpec } from '../render/types.js';
import { activeSeries, attachEpisode, canContinue, episodesOf, startSeries } from '../series.js';
import { characterLine, cleanCharacter, SEED_CHARACTERS, slugKey, type CharDesign } from './characters.js';
import { sagaOf, SAGAS, type Saga } from './sagas.js';
import { sanitizeStory, storyKeys } from './script.js';
import { DEFAULT_VERSE_VOICE, DEFAULT_VOICE } from './voice.js';

/**
 * Guru Tales storage (table story_characters, migration 0010) and the rules around a story video:
 * - characters are saved designs; the seed cast is added the first time, new ones the ideator designs are saved
 *   and reused (max 3 per video);
 * - sagas (Hanuman Chalisa, Ramayana, Mahabharata) are series made strictly in order (worker/src/series.ts);
 * - the plan's story is cleaned against the roster, and the designs it uses are copied into the spec so a
 *   re-render always looks the same.
 */
export interface CharRow { key: string; character: CharDesign; uses: number; created_by: string }

/** The channel's characters (seed cast + saved inventions). Falls back to the seed cast if the table is missing. */
export async function loadCharacters(channel: Channel): Promise<CharDesign[]> {
  const { data, error } = await db.from('story_characters').select('key,character,uses,created_by').eq('channel_id', channel.id).eq('active', true);
  if (error) return SEED_CHARACTERS;
  const saved = ((data ?? []) as CharRow[]).map((r) => cleanCharacter(r.character)).filter((c): c is CharDesign => !!c);
  // seed characters added to the code later join the roster too (never overwriting a saved one)
  const missing = SEED_CHARACTERS.filter((s) => !saved.some((c) => c.key === s.key));
  if (missing.length) await db.from('story_characters').upsert(missing.map((c) => ({ channel_id: channel.id, key: c.key, character: c, created_by: 'seed' })), { onConflict: 'channel_id,key', ignoreDuplicates: true });
  return [...saved, ...missing];
}

/** New characters from the plan (custom.newCharacters): cleaned, given unique keys, saved. Returns the spec with keys fixed. */
export async function absorbNewCharacters(channel: Channel, spec: any, log: (m: string) => unknown = () => {}): Promise<any> {
  const list = Array.isArray(spec?.custom?.newCharacters) ? spec.custom.newCharacters.slice(0, 3) : [];
  if (!list.length) return spec;
  const roster = await loadCharacters(channel);
  const rows: { channel_id: string; key: string; character: CharDesign; created_by: string }[] = [];
  for (const raw of list) {
    const c = cleanCharacter(raw);
    if (!c) continue;
    if (roster.some((r) => r.name.toLowerCase() === c.name.toLowerCase())) continue; // already exists: use it
    let key = c.key, k = 2;
    while (roster.some((r) => r.key === key) || rows.some((r) => r.key === key)) key = `${slugKey(c.key).slice(0, 20)}_${k++}`;
    rows.push({ channel_id: channel.id, key, character: { ...c, key }, created_by: 'ideator' });
  }
  if (rows.length) {
    const { error } = await db.from('story_characters').insert(rows);
    if (!error) void log(`New character${rows.length > 1 ? 's' : ''} designed and saved: ${rows.map((r) => r.character.name).join(', ')}`);
  }
  const { newCharacters, ...custom } = spec.custom;
  return { ...spec, custom: { ...custom, newCharactersMade: rows.map((r) => r.key) } };
}

export async function characterPrompt(channel: Channel): Promise<string> {
  const roster = await loadCharacters(channel);
  const groups = new Map<string, CharDesign[]>();
  for (const c of roster) { const g = c.from.startsWith('Mahabharata') ? 'Mahabharata' : c.from; groups.set(g, [...(groups.get(g) ?? []), c]); }
  return `CHARACTERS (saved designs: every video draws the same character the same way; use these keys in cast/focus/event):
${[...groups].map(([g, list]) => `${g}:\n${list.map(characterLine).join('\n')}`).join('\n')}
NEW CHARACTERS: if the story needs someone who isn't listed (and isn't covered by the generic sage / soldier / villager / rakshasa), design them in custom.newCharacters (max 3): {key, name, aliases, from, about, head (human|vanara|bear|elephant|lion|bird|boar), build (slim|regular|broad|female|child|old), height (0.6-2.2), skin, fur?, muzzle?, face {eyes (almond|round|fierce|calm|wise), brows (soft|bold|angry), mustache (none|thin|full|curled), beard (none|short|long|pointed), beardColor, tilak (vaishnava|shaiva|dot|bindi|none), fangs, thirdEye}, hair {style (long|bun|jata|short|wild|braid|bald|tuft), color}, crown {type (tall|mukut|wide|spiky|tiara|helmet|peacock|jata_moon|band|turban|none), color}, outfit {lower, length (ankle|knee|saree|robe), top (bare|blouse|robe|armor), topColor, sash, border, pattern (none|tiger), armor}, jewelry {necklace (collar|mala|garland|rudraksha|none), earrings, armbands, janeu}, extras {arms (2|4), heads, tail, halo, wings, snake, quiver}, hold {r, l, ur, ul} (bow|arrow|gada|trishul|chakra|conch|lotus|flute|axe|sword|spear|vajra|damaru|kamandalu|book|mala|diya|noose|goad|veena|shield)}. Follow traditional iconography (colours, weapons, crowns). They are saved for future videos; then use their key in the script.`;
}

// ---------------------------------------------------------------- sagas
async function sagaSeries(channel: Channel, saga: Saga) {
  return (await activeSeries(channel, 'saga')).find((s) => s.data?.saga === saga.id) ?? null;
}
async function sagaDone(channel: Channel, saga: Saga) {
  const { data } = await db.from('series').select('id').eq('channel_id', channel.id).eq('kind', 'saga').eq('status', 'done').contains('data', { saga: saga.id }).limit(1);
  return !!(data ?? []).length;
}
/** The next part of a saga: its number and brief, or why it can't be made now. */
export async function nextSagaEpisode(channel: Channel, saga: Saga, except?: string): Promise<{ ok: boolean; n: number; why: string }> {
  const s = await sagaSeries(channel, saga);
  if (!s) return (await sagaDone(channel, saga)) ? { ok: false, n: 0, why: 'the whole saga is out' } : { ok: true, n: 1, why: '' };
  const can = await canContinue(channel, s, except);
  const eps = (await episodesOf(s.id)).filter((e) => e.id !== except);
  const n = eps.length + 1;
  if (n > saga.episodes.length) return { ok: false, n, why: 'the whole saga is out' };
  return { ok: can.ok, n, why: can.why };
}

/** Story formats that can run right now: every normal format, and each saga only when its next part can be made. */
export async function storyAvailable(channel: Channel): Promise<Set<string>> {
  const { FORMATS, STORY_FAMILY } = await import('../formats/index.js');
  const ok = new Set<string>();
  for (const f of FORMATS.filter((x) => x.family === STORY_FAMILY)) {
    const saga = sagaOf(f.id);
    if (!saga || (await nextSagaEpisode(channel, saga)).ok) ok.add(f.id);
  }
  return ok;
}

export async function sagaPrompt(channel: Channel, formatId: string): Promise<string> {
  const saga = sagaOf(formatId);
  if (!saga) return '';
  const nx = await nextSagaEpisode(channel, saga);
  const ep = saga.episodes[nx.n - 1];
  if (!ep) return '';
  const around = saga.episodes.slice(Math.max(0, nx.n - 3), nx.n - 1).map((e, i) => `${nx.n - 2 + i}. ${e.title}`).join(' | ');
  return `THIS VIDEO IS PART ${nx.n} OF ${saga.episodes.length} OF THE "${saga.title.toUpperCase()}" SERIES (made strictly in order; the series label is drawn for you).
${around ? `Previous parts: ${around}\n` : ''}PART ${nx.n}: ${ep.title}
Brief: ${ep.brief}${ep.dev ? `\nVERSE (Devanagari, recite it exactly as written in the first beat with lang "hi" and a verse card {kind:"verse", dev, roman}): ${ep.dev}\nTransliteration: ${ep.roman}\nMeaning: ${ep.meaning}` : ''}
Every idea must be this part (vary only the angle and hook). Title it like "${saga.label} Part ${nx.n}: ${ep.title}".`;
}

/**
 * Turns the plan into a renderable story spec: cleans the script against the roster, links saga parts and
 * generic series, labels the part, copies the character designs and the channel's voice settings.
 */
export async function prepareStory(channel: Channel, spec: SimSpec, postId: string): Promise<SimSpec> {
  const roster = await loadCharacters(channel);
  const custom = (spec.custom ?? {}) as any;
  const story = sanitizeStory(custom.story, roster);
  if (story.beats.length < 3) throw new Error('The story plan had fewer than 3 usable beats');
  const saga = sagaOf(spec.template);
  if (saga) {
    let s = await sagaSeries(channel, saga);
    const nx = await nextSagaEpisode(channel, saga, postId);
    if (!nx.ok) throw new Error(`${saga.title}: the next part can't be made right now (${nx.why}).`);
    if (!s) s = await startSeries(channel, { kind: 'saga', title: saga.title, format_id: spec.template, total_episodes: saga.episodes.length, data: { saga: saga.id } });
    const n = await attachEpisode(postId, s.id);
    story.part = `${saga.label} · Part ${n} of ${saga.episodes.length}`;
    const ep = saga.episodes[n - 1];
    // the verse is always shown and recited exactly as written, whatever the plan did with it
    if (ep?.dev) {
      const vi = story.beats.findIndex((b) => b.lang === 'hi');
      const verseBeat = { ...(vi >= 0 ? story.beats[vi] : story.beats[0]), say: ep.dev, lang: 'hi' as const, text: { kind: 'verse' as const, dev: ep.dev, roman: ep.roman } };
      if (vi >= 0) story.beats[vi] = verseBeat; else story.beats.unshift(verseBeat);
    }
  } else {
    const { data: p } = await db.from('posts').select('series_id,episode').eq('id', postId).maybeSingle();
    if ((p as any)?.series_id) {
      const { data: s } = await db.from('series').select('title,total_episodes').eq('id', (p as any).series_id).maybeSingle();
      if (s) story.part = `${(s as any).title} · Part ${(p as any).episode}${(s as any).total_episodes ? ` of ${(s as any).total_episodes}` : ''}`;
    }
  }
  const keys = storyKeys(story);
  const cast = roster.filter((c) => keys.includes(c.key));
  for (const k of keys) void db.from('story_characters').select('uses').eq('channel_id', channel.id).eq('key', k).maybeSingle().then(({ data }) => data && db.from('story_characters').update({ uses: ((data as any).uses ?? 0) + 1, updated_at: new Date().toISOString() }).eq('channel_id', channel.id).eq('key', k));
  const st = ((channel.style as any)?.story ?? {}) as { voice?: string; verse_voice?: string; speed?: number; captions?: boolean };
  story.captions = st.captions !== false; // subtitles on unless the owner turns them off (owner, Dec 9: "make sure there's subtitles")
  const words = story.beats.reduce((m, b) => m + b.say.split(/\s+/).length, 0);
  return { ...spec, durationSec: Math.round(Math.min(120, 3 + words / 2.4)), custom: { ...custom, story, cast, voice: { voice: st.voice ?? DEFAULT_VOICE, verse: st.verse_voice ?? DEFAULT_VERSE_VOICE, speed: st.speed ?? 0.95 } } };
}

export { SAGAS };
