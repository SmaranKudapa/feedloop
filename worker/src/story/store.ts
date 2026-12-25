import { config } from '../config.js';
import { db, type Channel } from '../db.js';
import { askJSON } from '../llm.js';
import type { SimSpec } from '../render/types.js';
import { activeSeries, attachEpisode, canContinue, episodesOf, startSeries } from '../series.js';
import { characterLine, cleanCharacter, SEED_CHARACTERS, slugKey, type CharDesign } from './characters.js';
import { dayLine, openWithDay, sagaOf, SAGAS, type Saga } from './sagas.js';
import { sanitizeStory, storyKeys, type Beat, type Story } from './script.js';
import { soundsFor } from './sounds.js';
import { DEFAULT_FEMALE_VOICE, DEFAULT_VERSE_VOICE, DEFAULT_VOICE, MAX_STORY_SEC } from './voice.js';
import { ASSET_KINDS, cleanAsset, emptyLibrary, libLine, SCENE_OBJECTS, setLibrary, type AssetKind, type Library } from '../render/story/library.js';
import { SCENES, PALETTES } from '../render/story/scenes.js';
import { PROPS } from './script.js';
import { ACTIONS, STANCES } from '../render/story/acting.js';
import { CROWDS } from '../render/story/crowd.js';
import { ITEMS } from './characters.js';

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
Every idea must be this part (vary only the angle and hook). The title is set for you: "${dayLine(nx.n, saga.day)}". The narration opens with that line (added for you), so the first beat you write follows it, with no opening words of its own.`;
}

/**
 * Turns the plan into a renderable story spec: cleans the script against the roster, links saga parts and
 * generic series, labels the part, copies the character designs and the channel's voice settings.
 */
export async function prepareStory(channel: Channel, spec: SimSpec, postId: string): Promise<SimSpec> {
  const custom = (spec.custom ?? {}) as any;
  // the channel's library (plus anything this plan designed) is active while the cast and script are cleaned
  const lib = await loadLibrary(channel);
  for (const k of ASSET_KINDS) for (const a of ((custom.assets?.[k] ?? []) as { key: string }[])) if (!(lib[k] as { key: string }[]).some((x) => x.key === a.key)) { const c = cleanAsset(k, a, [...lib.props.map((p) => p.key), ...((custom.assets?.props ?? []) as { key: string }[]).map((p) => p.key)]); if (c) (lib[k] as any[]).push(c); }
  setLibrary(lib);
  const roster = await loadCharacters(channel);
  const story = sanitizeStory(custom.story, roster);
  if (story.beats.length < 3) throw new Error('The story plan had fewer than 3 usable beats');
  const saga = sagaOf(spec.template);
  const opening = String(((channel.style as any)?.story ?? {}).opening ?? '').trim(); // e.g. "This is the tale of"
  let title: string | undefined; // a series part's title is fixed: "Day N of ..."
  let series: { n: number; label: string; title?: string } | undefined; // for the thumbnail (render/story/thumb.ts)
  if (saga) {
    let s = await sagaSeries(channel, saga);
    const nx = await nextSagaEpisode(channel, saga, postId);
    if (!nx.ok) throw new Error(`${saga.title}: the next part can't be made right now (${nx.why}).`);
    if (!s) s = await startSeries(channel, { kind: 'saga', title: saga.title, format_id: spec.template, total_episodes: saga.episodes.length, data: { saga: saga.id } });
    const n = await attachEpisode(postId, s.id);
    const ep = saga.episodes[n - 1];
    // the verse is always shown and recited exactly as written, whatever the plan did with it
    if (ep?.dev) {
      const vi = story.beats.findIndex((b) => b.lang === 'hi');
      const verseBeat = { ...(vi >= 0 ? story.beats[vi] : story.beats[0]), say: ep.dev, lang: 'hi' as const, text: { kind: 'verse' as const, dev: ep.dev, roman: ep.roman } };
      if (vi >= 0) story.beats[vi] = verseBeat; else story.beats.unshift(verseBeat);
    }
    title = dayLine(n, saga.day);
    await keepOpening(channel, story, opening, title, postId);
    openWithDay(story, title);
    series = { n, label: saga.label, title: ep?.title };
  } else {
    const { data: p } = await db.from('posts').select('series_id,episode').eq('id', postId).maybeSingle();
    if ((p as any)?.series_id) {
      const { data: s } = await db.from('series').select('title,total_episodes').eq('id', (p as any).series_id).maybeSingle();
      if (s) { title = dayLine((p as any).episode, (s as any).title); await keepOpening(channel, story, opening, title, postId); openWithDay(story, title); series = { n: (p as any).episode, label: (s as any).title, title: story.title || undefined }; }
    }
  }
  const { isMythFormat } = await import('../formats/index.js');
  if (!title && isMythFormat(spec.template)) await keepMythOpening(channel, story, opening, postId);
  else if (!title) await keepOpening(channel, story, opening, null, postId);
  const keys = storyKeys(story);
  const cast = roster.filter((c) => keys.includes(c.key));
  const assets = usedAssets(story, cast, lib);
  void bumpUses(channel, assets);
  for (const k of keys) void db.from('story_characters').select('uses').eq('channel_id', channel.id).eq('key', k).maybeSingle().then(({ data }) => data && db.from('story_characters').update({ uses: ((data as any).uses ?? 0) + 1, updated_at: new Date().toISOString() }).eq('channel_id', channel.id).eq('key', k));
  const st = ((channel.style as any)?.story ?? {}) as { voice?: string; verse_voice?: string; female_voice?: string; speed?: number; captions?: boolean };
  story.captions = st.captions !== false; // subtitles on unless the owner turns them off (owner, Dec 9: "make sure there's subtitles")
  const words = story.beats.reduce((m, b) => m + b.say.split(/\s+/).length, 0);
  const sounds = await soundsFor(channel, story, postId);
  return { ...spec, durationSec: Math.round(Math.min(MAX_STORY_SEC, 3 + words / 2.4)), custom: { ...custom, story, cast, assets, sounds, ...(title ? { title } : {}), ...(series ? { series } : {}), voice: { voice: st.voice ?? DEFAULT_VOICE, verse: st.verse_voice ?? DEFAULT_VERSE_VOICE, female: st.female_voice ?? DEFAULT_FEMALE_VOICE, speed: st.speed ?? 0.95 } } };
}

// ---------------------------------------------------------------- opening words
/**
 * Myth vs scripture videos open on their question (owner, Dec 14 2026: 'start the video with "Did [this] (really
 * happen)?"'), e.g. "Did Hanuman ji really open his chest?", instead of the channel's usual opening words. No AI: when
 * the title is that question, it becomes the first words, replacing a first sentence that opened like a plain tale.
 * Returns whether the first narrated line now opens with "Did".
 */
export function mythOpening(story: Story, opening = 'This is the tale of'): boolean {
  const i = story.beats.findIndex((b) => b.lang !== 'hi' && !b.speaker);
  if (i < 0) return false;
  const b = story.beats[i];
  if (/^\W*did\b/i.test(b.say)) return true;
  const q = story.title.trim();
  if (!/^did\b[^?]*\?$/i.test(q)) return false;
  const sentences = b.say.match(/[^.!?]+[.!?]+|[^.!?]+$/g)?.map((x) => x.trim()) ?? [b.say];
  const rest = opening && sentences.length > 1 && opensWith(sentences[0], opening.replace(/[.\s]+$/, '')) ? sentences.slice(1).join(' ') : b.say;
  story.beats[i] = { ...b, say: `${q} ${rest}`.slice(0, 320) };
  return true;
}

/** The myth opening for a new plan: from the title when it is the question, else Claude rewrites the first line. */
async function keepMythOpening(channel: Channel, story: Story, opening: string, postId: string, log: (m: string) => unknown = console.log) {
  if (mythOpening(story, opening)) { log('Opening words: myth video opens on its "Did ...?" question'); return; }
  const i = story.beats.findIndex((b) => b.lang !== 'hi' && !b.speaker);
  if (i < 0) return;
  const b = story.beats[i];
  const actWords = b.cast.flatMap((c) => (c.act ?? []).map((a) => a.on)).filter(Boolean) as string[];
  try {
    const r = await askJSON<{ say: string }>(`This short video checks a popular belief against the scriptures. Rewrite its FIRST narrated line so it opens with the belief as a question that starts with "Did" and asks whether it really happened, e.g. "Did Hanuman ji really open his chest to show Ram inside?", then hooks into the next line. Video title: ${story.title}\nCurrent first line: "${b.say}"\nNext line: "${story.beats[i + 1]?.say ?? ''}"\nPlain English a 12-year-old follows, max 26 words, same facts.${actWords.length ? ` Keep these words in it (actions land on them): ${actWords.join(', ')}.` : ''} Return only the new line.`,
      { type: 'object', required: ['say'], properties: { say: { type: 'string' } } }, 'You fix one line of narration in a short story video. Change as little as possible.', 400, { channelId: channel.id, postId, agent: 'ideator' }, { model: config.storyModel });
    const say = String(r?.say ?? '').trim().replace(/\s+/g, ' ');
    if (/^\W*did\b/i.test(say)) { story.beats[i] = { ...b, say }; log(`Opening words: myth line rewritten to "${say}"`); }
  } catch (e) { log(`Opening words: couldn't rewrite the myth line (${e instanceof Error ? e.message : e})`); }
}
const opensWith = (say: string, words: string) => say.trim().replace(/^["'\u201c\u2018]+/, '').toLowerCase().startsWith(words.toLowerCase());
const SMALL = /^(the|a|an|how|why|what|when|where|who|one|two|three|this|that)\b/i;

/**
 * The channel's opening words (style.story.opening; Guru Tales: "This is the tale of", owner Dec 11 2026). A
 * stand-alone story's narration must start with them; a series part opens with its "Day N of ..." line instead
 * (sagas.ts) and must not repeat them. When the plan got this wrong, only the first narrated line is rewritten
 * (or, if beat 1 is a character's line or a verse, a short narrated line is put before it on the same picture).
 */
export async function keepOpening(channel: Channel, story: Story, opening: string, dayLineText: string | null, postId: string, log: (m: string) => unknown = console.log) {
  const words = opening.trim().replace(/[.\s]+$/, '');
  if (!words || !story.beats.length) return;
  const i = story.beats.findIndex((b) => b.lang !== 'hi' && !b.speaker);
  const b = i >= 0 ? story.beats[i] : undefined;
  const actWords = (b?.cast ?? []).flatMap((c) => (c.act ?? []).map((a: any) => a.on)).filter(Boolean) as string[];
  const ask = async (task: string) => {
    try {
      const r = await askJSON<{ say: string }>(`${task}\n\nVideo title: ${story.title}\nThe narration, beat by beat:\n${story.beats.slice(0, 4).map((x, k) => `${k + 1}. ${x.speaker ? `[${x.speaker} speaks] ` : ''}${x.say}`).join('\n')}\n\nPlain English a 12-year-old follows, short (max 22 words), same meaning and facts.${actWords.length ? ` Keep these words in it (actions land on them): ${actWords.join(', ')}.` : ''} Return only the new line.`,
        { type: 'object', required: ['say'], properties: { say: { type: 'string' } } }, 'You fix one line of narration in a short story video. Change as little as possible.', 400, { channelId: channel.id, postId, agent: 'ideator' }, { model: config.storyModel });
      return String(r?.say ?? '').trim().replace(/\s+/g, ' ');
    } catch (e) { log(`Opening words: couldn't rewrite the first line (${e instanceof Error ? e.message : e})`); return ''; }
  };
  if (dayLineText) {
    // a series part: "Day N of ..." is said first, so its own first line must not open like a stand-alone story
    if (!b || i > 1 || !opensWith(b.say, words)) return;
    const say = await ask(`This video is a part of a series. Its narration opens with "${dayLineText}." and then this line: "${b.say}". Rewrite that line so it follows "${dayLineText}." naturally and does NOT start with "${words}".`);
    if (say && !opensWith(say, words)) { story.beats[i] = { ...b, say }; log(`Opening words: series part line rewritten to "${say}"`); }
    return;
  }
  if (b && i === 0 && opensWith(b.say, words)) return;
  if (b && i === 0) {
    const say = await ask(`Rewrite the FIRST line so it begins with exactly "${words} ..." (the channel opens every stand-alone story this way), e.g. "${words} a boy who took the universe back in three steps." It must still hook (one quick, gripping idea) and lead into the next line. Current first line: "${b.say}"`);
    if (say && opensWith(say, words)) { story.beats[0] = { ...b, say }; log(`Opening words: first line rewritten to "${say}"`); return; }
    const t = story.title.trim();
    if (t && !t.endsWith('?')) { story.beats[0] = { ...b, say: `${words} ${SMALL.test(t) ? t[0].toLowerCase() + t.slice(1) : t}. ${b.say}` }; log('Opening words: added from the title'); return; }
    log(`Opening words: the first line still doesn't start with "${words}"`);
    return;
  }
  // beat 1 is a character's line or a verse: a short narrated opening goes before it, on the same picture, nobody acting
  const b0 = story.beats[0];
  const say = await ask(`Beat 1 is not narration (a character speaks or a verse is recited). Write ONE short narrated line to come before it that begins with exactly "${words} ..." and says what the story is about.`);
  if (say && opensWith(say, words)) {
    const lead: Beat = { ...b0, say, lang: 'en', speaker: undefined, text: undefined, event: undefined, fx: [], props: b0.props.filter((p) => !p.move), cast: b0.cast.map((c) => ({ ...c, act: [], move: undefined, speaking: false })) };
    story.beats.unshift(lead);
    log(`Opening words: added a narrated first line "${say}"`);
  }
}

// ---------------------------------------------------------------- the story library (migration 0011)
/** Keys the engine has built in, per kind (a designed asset never shadows one of these). */
function builtinKeys(): Record<AssetKind, Set<string>> {
  setLibrary(null);
  return { items: new Set(ITEMS), props: new Set(Object.keys(PROPS)), scenes: new Set(Object.keys(SCENES)), moods: new Set(Object.keys(PALETTES)), poses: new Set(STANCES), acts: new Set(Object.keys(ACTIONS)), crowds: new Set(Object.keys(CROWDS)) };
}

/** The channel's saved library (everything earlier stories designed), cleaned again on the way in. */
export async function loadLibrary(channel: Channel): Promise<Library> {
  const lib = emptyLibrary();
  const { data, error } = await db.from('story_assets').select('kind,key,asset').eq('channel_id', channel.id).eq('active', true);
  if (error || !data) return lib;
  const rows = data as { kind: AssetKind; key: string; asset: any }[];
  const propKeys = rows.filter((r) => r.kind === 'props').map((r) => r.key);
  for (const r of rows) { if (!ASSET_KINDS.includes(r.kind)) continue; const a = cleanAsset(r.kind, { ...r.asset, key: r.key }, propKeys); if (a) (lib[r.kind] as any[]).push(a); }
  return lib;
}

/** Make the channel's library the active one (vocabularies, schema, sanitizer and drawing all see it). */
export async function useChannelLibrary(channel: Channel) { const lib = await loadLibrary(channel); setLibrary(lib); return lib; }

/**
 * New assets from the plan (custom.newAssets: {items, props, scenes, moods, poses, acts, crowds}): validated,
 * given keys that don't clash, saved for the channel and made active. An asset whose key is already in the
 * library is reused as it is (the library never gets two versions of one thing).
 */
export async function absorbNewAssets(channel: Channel, spec: any, postId: string | null, log: (m: string) => unknown = () => {}): Promise<any> {
  const raw = spec?.custom?.newAssets;
  const lib = await loadLibrary(channel);
  if (!raw || typeof raw !== 'object') { setLibrary(lib); return spec; }
  const builtin = builtinKeys();
  const rows: { channel_id: string; kind: AssetKind; key: string; asset: any; created_by: string; created_post: string | null }[] = [];
  let total = 0;
  for (const kind of ASSET_KINDS) { // props first, so a new scene can place a new prop
    const list = Array.isArray(raw[kind]) ? raw[kind].slice(0, 4) : [];
    for (const r of list) {
      if (total >= 12) break;
      const propKeys = [...lib.props.map((p) => p.key), ...rows.filter((x) => x.kind === 'props').map((x) => x.key)];
      const a = cleanAsset(kind, r, propKeys);
      if (!a || builtin[kind].has(a.key) || (lib[kind] as any[]).some((x) => x.key === a.key)) continue;
      rows.push({ channel_id: channel.id, kind, key: a.key, asset: a, created_by: 'ideator', created_post: postId });
      (lib[kind] as any[]).push(a);
      total++;
    }
  }
  if (rows.length) {
    const { error } = await db.from('story_assets').upsert(rows, { onConflict: 'channel_id,kind,key', ignoreDuplicates: true });
    if (!error) void log(`New story assets made and saved for reuse: ${rows.map((r) => `${r.kind.replace(/s$/, '')} "${r.key}"`).join(', ')}`);
    else void log(`Couldn't save the new story assets (${error.message}); this video still uses them`);
  }
  setLibrary(lib);
  const { newAssets, ...custom } = spec.custom;
  return { ...spec, custom: { ...custom, newAssetsMade: rows.map((r) => `${r.kind}:${r.key}`), assets: lib } };
}

/** What the planner is told about the library: what exists (reuse it) and how to design something new. */
export async function libraryPrompt(channel: Channel): Promise<string> {
  const lib = await useChannelLibrary(channel);
  const have = ASSET_KINDS.filter((k) => lib[k].length).map((k) => `- ${k}: ${(lib[k] as { key: string; about: string }[]).map(libLine).join('; ')}`).join('\n');
  return `STORY LIBRARY (things designed for earlier videos; they are listed in the vocabulary too: reuse them by key):
${have || '(empty so far)'}
MAKE ANYTHING THE STORY NEEDS, and do not hold back: if the story needs something neither the built-in vocabulary nor the library has (a weapon or object, an animal or creature, a vehicle, a prop, a place, a colour mood, a pose, an animation, a crowd), or something that would make a moment more detailed and true to the narration, design it in custom.newAssets and use its key in the script. It is saved and reused by later videos, so make it general and well made (max 4 per kind, 12 in all). Formats (world units: an adult is 900 tall, y is up = negative, ground y = 0):
- items [{key, about, hand: "right" (weapons) | "left", glow?: "#hex", shapes}]: gripped at (0,0), pointing up (a sword is ~350 long, a mace ~450).
- props [{key, about, shapes}]: standing on the ground at (0,0) (a boulder ~300 wide, a temple bell ~200, a bridge stone ~500). Animals and creatures are props too (a horse ~700 long and ~650 tall at the head, Nandi the bull, a deer, a serpent, an eagle): draw them side-on FACING RIGHT, with legs, tail, wings or head as separate shapes that move (anim sway with the pivot px,py at the hip or shoulder), so a beat prop with move: left/right walks or gallops across the shot.
- shapes: up to 48 of {t: "rect" (x,y,w,h,rot?) | "ellipse" (x,y,rx,ry,rot?) | "poly" (pts [[x,y],...], open?) | "line" (pts, width) | "glow" (x,y,r,fill) | "flame" (x,y,r), fill: "#hex" | "gold" | "accent" | "light" | "near" | "mid" | "far" | "ground" | "none", line?: colour (outlines are inked automatically), anim?: {spin (turns/s), sway (radians; negative = opposite phase, e.g. alternate legs), bob (units), flicker, px, py (pivot)}}. Draw back to front; build silhouettes from a few big shapes, then details.
- scenes [{key, about, kind: outdoor|interior|sky|cave, ground: "#hex", floor: plain|tiles|path|water|sand|snow|grass, backdrop: hills|peaks|sea|forest|clouds|city|none, wall?: {color, windows} (palace-like back wall), particles?: leaf|petal|snow|ember|dust|firefly|spray|none, bridge?: {x, w, color: "#hex", mark?: short text carved on the blocks} (a causeway or road from the near ground to the horizon: a bridge over the sea, a royal road; with water on one side put x on the water side, e.g. 1500), objects: up to 48 of {o, x (-6000..6000), z (depth -1500..14000; the cast stands at 0-1500, so keep the middle clear there), s (scale), flip}}] where o is a built-in piece (${SCENE_OBJECTS.join(', ')}) or a library/new prop key.
- moods [{key, about, skyTop, skyBot, far, mid, near, ground, light, accent, fog (all "#hex"), sun: sun|moon|none}].
- poses [{key, about, near, far, seat?: stand|sit|kneel, crouch? (0-0.6), lean? (-0.4..0.5), chest? (bend, -0.3..0.7), head? {tilt, nod, turn}, pitch? (0-1, tip to horizontal), lie? (0-1)}]: an arm is {a (shoulder angle from straight down, + toward the way they face, 0..3.1), e (elbow bend, + bends forward), hand} or {to: sternum|heart|chin|mouth|face|brow|hip|belly|shoulder_opp|elbow_opp|front_low|front_mid, hand, dx?, dy?} (the hand placed on the body). near = the arm toward the camera, far = the arm on the side they face. hand: relaxed|open|fist|point|grip|palm|flat|count1|count2|count3|mudra.
- acts [{key, about, keys: [[t, pose], ...] (t in seconds around the word it lands on: wind-up keys before 0, the hit at 0, the hold after; a pose has the same fields as above plus expr and mouth), end (seconds when it blends back; omit with "hold": true to keep the final pose), hit?: impact|roar|bless|arrow|throw}].
- crowds [{key, about, base: vanaras|soldiers|rakshasas|sages|devotees|villagers|devas|kauravas|pandavas, skin?, cloth?, weapon?: spear|club|staff|bow|none, float?}].`;
}

/** The library assets a story actually uses (copied into the spec so a re-render always looks the same). */
function usedAssets(story: ReturnType<typeof sanitizeStory>, cast: CharDesign[], lib: Library): Library {
  const used = emptyLibrary();
  const want = { scenes: new Set<string>(), moods: new Set<string>(), props: new Set<string>(), poses: new Set<string>(), acts: new Set<string>(), crowds: new Set<string>(), items: new Set<string>() };
  for (const b of story.beats) {
    want.scenes.add(b.scene); want.moods.add(b.mood);
    b.props.forEach((p) => want.props.add(p.p));
    b.cast.forEach((c) => { if (c.pose) want.poses.add(c.pose); c.act?.forEach((a) => { want.acts.add(a.do); if (a.obj) { want.items.add(a.obj); want.props.add(a.obj); } }); c.holds?.forEach((h) => { want.items.add(h.o); want.props.add(h.o); }); Object.values(c.hold ?? {}).forEach((i) => i && want.items.add(i)); });
    Object.values(b.crowd ?? {}).forEach((k) => k && want.crowds.add(k));
  }
  for (const c of cast) Object.values(c.hold ?? {}).forEach((i) => i && want.items.add(i));
  for (const sc of lib.scenes) if (want.scenes.has(sc.key)) sc.objects.forEach((o) => want.props.add(o.o));
  for (const k of ASSET_KINDS) (used[k] as any[]) = (lib[k] as { key: string }[]).filter((a) => (want as any)[k].has(a.key));
  return used;
}
async function bumpUses(channel: Channel, lib: Library) {
  for (const k of ASSET_KINDS) for (const a of lib[k] as { key: string }[]) {
    const { data } = await db.from('story_assets').select('uses').eq('channel_id', channel.id).eq('kind', k).eq('key', a.key).maybeSingle();
    if (data) await db.from('story_assets').update({ uses: ((data as any).uses ?? 0) + 1 }).eq('channel_id', channel.id).eq('kind', k).eq('key', a.key);
  }
}

export { SAGAS };
