/**
 * Writes Ithihasa's films (family 'ithihasa'): picks a story from the epics, looks it up in the texts, writes several versions,
 * keeps the best, has every claim checked by somebody else, and has a first-time listener say where they got lost.
 * The film itself is made in its own GitHub job (film.ts, scripts/ithihasa-film.ts).
 */
import type { Idea } from '../agents/ideator.js';
import { localDay, nextSlot } from '../agents/schedule.js';
import { config } from '../config.js';
import { db, type Channel, type Post, type Run } from '../db.js';
import { ITHIHASA_FAMILY, getFormat } from '../formats/index.js';
import { instructionsFor } from '../instructions.js';
import { FilmPause } from '../katha/store.js';
import { lessonsFor, lessonsText } from '../lessons.js';
import { report } from '../health.js';
import { isPlanLimit } from '../limits.js';
import { askJSON } from '../llm.js';
import type { SimSpec } from '../render/types.js';
import { activeSeries, attachEpisode, episodesOf, finishSeries, startSeries } from '../series.js';
import { LENGTH, castText, channelFilms, comingUp, continuity, continuityNotes, loadMap, mapText, memoryText, nextPart, recordsOf, writeRecord, type MapPart, type Past, type StoryMap } from './series.js';
import { libraryOf, libraryText } from './library.js';
import { NARRATOR, person, voiceOf, voicesText } from './voices.js';
import { CHAPTER, chapterRange, chaptersFor, FORMAT_EPISODE, FORMAT_SHORT, episodeProblems, episodeSchema, episodeSeconds, episodeText, isEpisode, planSchema, problems, scriptText, words, type IthihasaEpisode, type IthihasaPlan } from './plan.js';

/** Channel settings (channels.style.ithihasa): the narrator and the weekly series. day: 0 = Sunday. long: its parts are 5-6 minute episodes that go out
 *  at episode_time besides the daily Short; otherwise a part takes that day's Short. episodes: false = none are made. */
export interface IthihasaSettings { voice?: string; speed?: number; episodes?: boolean; /** 1 = one episode a week for the whole channel, one long series after the other, in this order; without it every long series has one a week */ episodes_per_week?: number; /** most this channel may use of the Claude plan in 7 days, in the CLI's weight; no new film starts past it */ week_budget?: number; episode_time?: string; series?: { title: string; day: number; about?: string; long?: boolean }[] }
export const settingsOf = (c: Pick<Channel, 'style'>): IthihasaSettings => ((c.style as any)?.ithihasa ?? {}) as IthihasaSettings;
export const planOf = (spec: any): IthihasaPlan | null => spec?.custom?.ithihasa?.plan ?? null;
export const episodeOf = (spec: any): IthihasaEpisode | null => { const p = spec?.custom?.ithihasa?.plan; return isEpisode(p) ? p : null; };
/** A post that is (or will be) a weekly episode, also before it is written. */
export const isEpisodePost = (spec: any): boolean => !!spec?.custom?.ithihasa?.episode;
type Draft = { title: string; hook: string; caption: string; hashtags: string[]; why_viral: string; predicted_score: number; plan: IthihasaPlan };
const weekday = (at: Date, tz: string) => new Date(`${localDay(at, tz)}T12:00:00Z`).getUTCDay();

/** A series that has told its whole map (or was closed by the owner): nothing more is made for it. */
async function finished(channel: Channel, title: string): Promise<boolean> {
  const { data } = await db.from('series').select('id,status').eq('channel_id', channel.id).eq('kind', 'ithihasa').eq('title', title).order('created_at', { ascending: false }).limit(1);
  const row = (data ?? [])[0] as { id: string; status: string } | undefined; if (!row) return false; if (row.status !== 'active') return true;
  const map = loadMap(channel, title); if (!map) return false; const past = await recordsOf(row.id), eps = await episodesOf(row.id);
  if (nextPart(map, past, eps.length)) return false; if (eps.length && eps.every((e) => e.status === 'published')) await finishSeries(row.id); return true;
}
/** Where a series stands: its map, what was told, and the part that comes now. */
async function standing(channel: Channel, title: string, seriesId: string | undefined, made: number, postId: string): Promise<{ map: StoryMap | null; past: Past[]; part: MapPart | null }> {
  const map = loadMap(channel, title), past = await recordsOf(seriesId, postId), part = map ? nextPart(map, past, made) : null;
  if (map && !part) throw new Error(`Every part of "${title}" on its story map has been told. Add parts to vault/Channels/${channel.name}/Story maps/${title}.md to go on.`);
  return { map, past, part };
}
/** Which weekly series has its day when this post would go out (null = a Short of its own). */
async function dueSeries(channel: Channel, post: Post) {
  const s = (settingsOf(channel).series ?? []).filter((x) => !x.long); if (!s.length || post.origin === 'user') return null;
  const today = s.find((x) => x.day === weekday(new Date(Date.now()), channel.timezone)), slot = await nextSlot(channel, post), due = s.find((x) => x.day === weekday(slot, channel.timezone)) ?? null;
  if (!due || (today && due !== today && +slot - Date.now() > 2 * 86400_000)) return null;
  const open = (await activeSeries(channel)).find((x) => x.kind === 'ithihasa' && x.title === due.title), eps = open ? await episodesOf(open.id) : [];
  if (eps.some((e) => e.id !== post.id && e.status !== 'published')) return null; // the part before this one isn't out yet
  if (await finished(channel, due.title)) return null; const rest = eps.filter((e) => e.id !== post.id);
  return { ...due, id: open?.id, eps: rest, ...(await standing(channel, due.title, open?.id, rest.length, post.id)) };
}
async function history(channel: Channel, postId: string) {
  const { data } = await db.from('posts').select('title,status,spec,publications(views)').eq('channel_id', channel.id).neq('id', postId).not('spec->custom->ithihasa', 'is', null).order('created_at', { ascending: false }).limit(120);
  return ((data ?? []) as any[]).map((r) => { const p = planOf(r.spec), v = (r.publications ?? []).reduce((m: number, x: any) => m + (x.views ?? 0), 0); return p ? `- "${r.title}": ${p.story} (${p.epic}${r.status === 'published' ? `, ${v} views` : ''})` : ''; }).filter(Boolean);
}

/** "Verse 5", when the map counts by verses (Hanuman Chalisa): for the title and the thumbnail. */
const verseOf = (p: MapPart | null | undefined) => p?.text.match(/^(?:Verse \d+|Opening verse \d+|Closing verse)/)?.[0] ?? null;
/** The memory a part was written with, for a part that already has its place. */
async function standingOf(channel: Channel, title: string, postId: string): Promise<{ past: Past[]; part: MapPart | null }> {
  const { data } = await db.from('posts').select('series_id,episode').eq('id', postId).single(), me = data as { series_id: string | null; episode: number | null } | null;
  return { past: (await recordsOf(me?.series_id ?? undefined, postId)).filter((p) => p.record.part < (me?.episode ?? 1e9)), part: null };
}
export async function planIthihasa(channel: Channel, post: Post, run: Run, redo?: { idea: Idea; spec: SimSpec; problems: string }): Promise<{ idea: Idea; spec: SimSpec }> {
  if (isEpisodePost(post.spec)) return planEpisode(channel, post, run);
  if (config.llmProvider !== 'claude-code') throw new Error(`${channel.name} checks its stories in the source texts on the web, which only works through Claude Code (CLAUDE_CODE_OAUTH_TOKEN).`);
  const fmt = getFormat(FORMAT_SHORT), meta = { channelId: channel.id, postId: post.id, agent: 'ideator' as const }, system = `You are the head writer of "${channel.name}" (${channel.niche}). You know the epics from the inside, you check everything, and you write like a great storyteller talking to one friend.`;
  const learned = (channel.style as any)?.strategy?.playbook, rules = `${instructionsFor('ideator', channel, { format: fmt, family: ITHIHASA_FAMILY })}\n\nLEARNED - LESSONS FROM PAST FILMS:\n${lessonsText(await lessonsFor(channel, FORMAT_SHORT))}${learned ? `\n\nLEARNED - PLAYBOOK:\n- Do: ${(learned.do ?? []).join(' | ')}\n- Avoid: ${(learned.dont ?? []).join(' | ')}` : ''}`;
  const before = redo && planOf(redo.spec), told = await history(channel, post.id), films = await channelFilms(channel.id, post.id), known = libraryText(await libraryOf(channel.id)), series = before ? null : await dueSeries(channel, post), opus = { model: config.storyModel };
  let d: Draft, story = '';
  if (before) d = await askJSON<Draft>(`${rules}\n\nTHIS FILM'S PLAN WAS TURNED DOWN.\nTITLE: ${redo!.idea.title}\nPLAN:\n${JSON.stringify(before)}\n\nPROBLEMS: ${redo!.problems}\n\nReturn the whole plan with every problem fixed.`, planSchema, system, 14000, meta, { ...opus, web: true });
  else {
    const task = post.origin === 'user' && post.prompt ? `THE OWNER WANTS THIS STORY: """${post.prompt}"""` : series ? `TODAY'S FILM IS THE NEXT PART OF THE WEEKLY SERIES "${series.title}"${series.about ? ` (${series.about})` : ''}. Parts so far: ${series.eps.map((e) => `${e.episode}. ${e.title}`).join(' | ') || 'none: this is part 1, start at the beginning'}. Tell the very next moment in order; it must also work for someone who saw none of the others.${series.map && series.part ? `\n\n${mapText(series.map, series.part)}\n\n${memoryText(series.past)}\n\nThe part is fixed: all candidates are ways into THIS part.` : ''}` : 'Pick one moment from the Ramayana, the Mahabharata or the life of Hanuman.', soon = series || post.origin === 'user' ? [] : await comingUp(channel, await Promise.all((settingsOf(channel).series ?? []).map(async (x) => ({ title: x.title, id: (await activeSeries(channel)).find((y) => y.kind === 'ithihasa' && y.title === x.title)?.id }))));
    // 1. find it and read it
    const s = await askJSON<{ picks: { story: string; epic: string; why: string }[]; best: number; facts: { fact: string; where: string; url: string; status: string }[]; wrong_popular: string[]; details: string[] }>(
      `${rules}\n\n${task}\n\nALREADY TOLD (never again):\n${told.join('\n') || '(nothing yet)'}${soon.length ? `\nCOMING SOON IN THE WEEKLY SERIES (leave these to them):\n${soon.join('\n')}` : ''}\n\nThink of 6 candidate moments (for a series: the next moment, and 2 ways into it). The best ones have: a hero in real trouble at once, a picture nobody can scroll past, a turn nobody expects, room for a real laugh, and a lesson that matters today. Prefer moments most people have NOT heard, or a side of a famous one they never knew. Pick the best.\nThen look it up: open translations of the source text (Valmiki Ramayana: valmikiramayan.net or sacred-texts; Mahabharata: sacred-texts Ganguli; Hanuman Chalisa with a good commentary) and read the passage itself. List 8 to 14 facts with book and chapter and the page you opened, including small concrete details (what was said, held, eaten, how many). Mark each: original, or later telling (which one). List what people usually get wrong about it.`,
      { type: 'object', required: ['picks', 'best', 'facts', 'wrong_popular', 'details'], properties: { picks: { type: 'array', items: { type: 'object', required: ['story', 'epic', 'why'], properties: { story: { type: 'string' }, epic: { type: 'string' }, why: { type: 'string' } } } }, best: { type: 'number', description: 'number of the pick, 1 = first' }, facts: { type: 'array', items: { type: 'object', required: ['fact', 'where', 'url', 'status'], properties: { fact: { type: 'string' }, where: { type: 'string' }, url: { type: 'string' }, status: { type: 'string', enum: ['original', 'later telling'] } } } }, wrong_popular: { type: 'array', items: { type: 'string' } }, details: { type: 'array', items: { type: 'string' }, description: 'odd, human or funny details from the text worth showing' } } }, system, 6000, meta, { ...opus, web: true });
    const pick = s.picks[Math.min(s.picks.length, Math.max(1, Math.round(s.best || 1))) - 1]; if (!pick || s.facts.length < 4) throw new Error('No story with enough checked facts came back.');
    await run.log(`Story: ${pick.story} (${pick.epic})`, 'info', { picks: s.picks, facts: s.facts });
    story = `${castText(films)}\n\n${known}\n\nTHE STORY: ${pick.story} (${pick.epic})\nCHECKED FACTS (say and show nothing about the story that contradicts these; claims must come from here):\n${s.facts.map((f) => `- ${f.fact} [${f.where}; ${f.status}; ${f.url}]`).join('\n')}\nUSUALLY TOLD WRONG: ${s.wrong_popular.join(' | ') || '-'}\nDETAILS WORTH SHOWING: ${s.details.join(' | ') || '-'}${series?.map && series.part ? `\n\n${mapText(series.map, series.part)}\n\n${memoryText(series.past)}` : ''}`;
    // 2. three ways to tell it, and a hard-to-please viewer picks
    const v = await askJSON<{ versions: { angle: string; first_second: string; script: string[]; laugh: string; big: string; end: string }[]; best: number; why: string; sharpen: string[] }>(`${rules}\n\n${story}\n\nWrite 3 complete, very different versions (6 to 12 spoken lines each): another way in, another laugh, another biggest picture. Then read them as somebody scrolling at midnight who leaves the moment they are bored: which one could they not leave, and exactly what would make it better?`,
      { type: 'object', required: ['versions', 'best', 'why', 'sharpen'], properties: { versions: { type: 'array', items: { type: 'object', required: ['angle', 'first_second', 'script', 'laugh', 'big', 'end'], properties: { angle: { type: 'string' }, first_second: { type: 'string' }, script: { type: 'array', items: { type: 'string' } }, laugh: { type: 'string' }, big: { type: 'string' }, end: { type: 'string' } } } }, best: { type: 'number' }, why: { type: 'string' }, sharpen: { type: 'array', items: { type: 'string' } } } }, system, 9000, meta, opus);
    const b = v.versions[Math.min(v.versions.length, Math.max(1, Math.round(v.best || 1))) - 1]; await run.log(`Version: ${b.angle}. ${v.why}`.slice(0, 400), 'info', { versions: v.versions });
    d = await askJSON<Draft>(`${rules}\n\n${story}\n\nTHE VERSION THAT WON:\n${JSON.stringify(b)}\nMAKE IT BETTER: ${v.sharpen.join(' | ')}\n\nWrite the full plan: the lines, and every shot as a director would need it.`, planSchema, system, 14000, meta, opus);
  }
  // 3. somebody else checks the facts, a stranger listens once, and the writer fixes what they found
  for (let round = 0; round < 5; round++) {
    const p = d.plan, bad = problems(p, round < 2 ? 0 : 0.1); let notes: string[] = [];
    if (round < 2) {
      const r = await askJSON<{ wrong: { what: string; truth: string; url: string; serious: boolean }[] }>(`Check this script against the source texts. Open the pages (the ones listed and others) with WebFetch and read the passages.\n\nSCRIPT:\n${scriptText(p)}\nLESSON: ${p.lesson}\nSOURCES GIVEN:\n${p.sources.map((x) => `- ${x.claim} [${x.where}; ${x.status}; ${x.url}]`).join('\n')}\n\nList everything that contradicts the text, is invented but told as fact, puts words in the text's mouth (characters speak here: a short line that says what the text has them say or clearly mean is fine; an invented oath, teaching, curse, insult or feeling is not), or is a later telling without saying so. Pictures may dramatise (light, scale, camera, a small gag by an onlooker): that is staging, not an error. serious = a devotee or a scholar would be right to complain.`,
        { type: 'object', required: ['wrong'], properties: { wrong: { type: 'array', items: { type: 'object', required: ['what', 'truth', 'url', 'serious'], properties: { what: { type: 'string' }, truth: { type: 'string' }, url: { type: 'string' }, serious: { type: 'boolean' } } } } } }, 'You are a scholar of the epics. You check, you never guess, and you say when a text is silent.', 3000, meta, { ...opus, web: true });
      const l = await askJSON<{ retell: string; lost: { line: number; why: string }[]; funny: boolean; bored_at: string; lesson: string }>(`You know nothing about Hinduism and have never heard this story. You hear it once while scrolling. You see the pictures described in brackets.\n${p.shots.map((s) => `${s.line != null ? `"${p.lines[s.line].text}"` : ''} [${s.see}]`).join('\n')}\n\nRetell it in two plain sentences. List every line where you got lost or a name came from nowhere. Did you laugh? Where did you want to scroll on ("" if nowhere)? What did it teach you?`,
        { type: 'object', required: ['retell', 'lost', 'funny', 'bored_at', 'lesson'], properties: { retell: { type: 'string' }, lost: { type: 'array', items: { type: 'object', required: ['line', 'why'], properties: { line: { type: 'number' }, why: { type: 'string' } } } }, funny: { type: 'boolean' }, bored_at: { type: 'string' }, lesson: { type: 'string' } } }, 'You are an honest, easily bored viewer.', 1500, meta);
      const serious = r.wrong.filter((x) => x.serious); notes = [...r.wrong.map((x) => `${x.serious ? 'WRONG' : 'loose'}: ${x.what}. The text: ${x.truth} (${x.url})`), ...l.lost.map((x) => `a first-time listener got lost: ${x.why}`), ...(l.funny ? [] : ['a first-time listener did not laugh: the funny moment needs a clearer setup and a stronger turn']), ...(l.bored_at ? [`they wanted to scroll on here: ${l.bored_at}`] : [])];
      const k = series ? continuityNotes(await continuity({ series: series.title, script: scriptText(p), map: series.map, part: series.part, past: series.past, meta, model: config.storyModel })) : { serious: [], minor: [] }; notes.push(...k.serious, ...k.minor);
      await run.log(`Fact check: ${serious.length ? `${serious.length} wrong` : 'nothing wrong'}.${series ? ` Continuity: ${k.serious.length ? `${k.serious.length} to mend` : 'holds'}.` : ''} A first-time listener: ${l.retell}`.slice(0, 500), serious.length || k.serious.length ? 'warn' : 'info', { wrong: r.wrong, listener: l, continuity: k });
      if (!serious.length && !k.serious.length && !bad.length && !l.lost.length && l.funny && !l.bored_at) break;
    } else {
      if (!series && films.length) bad.push(...continuityNotes(await continuity({ series: '', script: scriptText(p), map: null, part: null, past: [], films, meta, model: config.storyModel })).serious);
      if (series) bad.push(...continuityNotes(await continuity({ series: series.title, script: scriptText(p), map: series.map, part: series.part, past: series.past, films, meta, model: config.storyModel })).serious);
      if (!bad.length) break; if (round === 4) throw new Error(`The plan still has problems: ${bad.join('; ')}`);
    }
    d = await askJSON<Draft>(`${rules}\n\n${story}\n\nYOUR PLAN:\n${JSON.stringify(d)}\n\nPROBLEMS TO FIX (all of them; keep what works):\n- ${[...bad, ...notes].join('\n- ')}\n\nReturn the whole plan.`, planSchema, system, 14000, meta, opus);
  }
  let part: IthihasaPlan['series'] = before?.series ?? null;
  if (series) { const id = series.id ?? (await startSeries(channel, { kind: 'ithihasa', title: series.title, format_id: FORMAT_SHORT })).id; part = { title: series.title, part: await attachEpisode(post.id, id), ...(verseOf(series.part) ? { label: verseOf(series.part)! } : {}) }; }
  // every film leaves a record: how its people look is remembered for the whole channel, and a part of a series also for the parts after it. A plan that is mended after a review keeps its place.
  const at = part, line = series ?? (at && before ? { title: at.title, ...(await standingOf(channel, at.title, post.id)) } : null);
  const record = await writeRecord({ series: at?.title ?? '', part: at?.part ?? 0, key: at ? line?.part?.key ?? (redo?.spec as any)?.custom?.ithihasa?.record?.key ?? '' : '', title: d.title, script: scriptText(d.plan), past: line?.past ?? [], meta });
  const set = settingsOf(channel), plan: IthihasaPlan = { ...d.plan, series: part }, note = plan.sources.some((s) => s.status === 'later telling') ? '\nSome details come from later tellings.' : '';
  const idea = { title: part ? `${d.title} | ${part.title} ${part.label ?? part.part}`.slice(0, 95) : d.title, concept: plan.story, why_viral: d.why_viral, caption: `${d.caption}${note}`, hashtags: d.hashtags, predicted_score: d.predicted_score, voiceover: '' } as unknown as Idea;
  const spec = { template: FORMAT_SHORT, hook: d.hook, durationSec: Math.round(words(plan) / 2.6 + 18), competitors: [], palette: {}, params: {}, sound: { root: 62 }, twist: { kind: 'none', banner: '' }, seed: Math.floor(Math.random() * 1e9), custom: { title: idea.title, ithihasa: { plan, voice: set.voice ?? 'gentle', speed: set.speed ?? 0.75, record } } } as unknown as SimSpec;
  return { idea: { ...idea, spec } as Idea, spec };
}

/** What a post carries before its episode is written. */
export const episodeSeed = (series: string) => ({ template: FORMAT_EPISODE, hook: '', durationSec: 330, competitors: [], palette: {}, params: {}, sound: { root: 62 }, twist: { kind: 'none', banner: '' }, seed: 1, custom: { ithihasa: { episode: true, series } } });
/**
 * Weekly episodes run on their own track, so the daily Short never waits for them: as soon as the last part of a long series is out (or uploaded),
 * the next part is put in line. Its chapters are filmed one by one whenever the studio is free.
 */
export async function startEpisodes(channel: Channel): Promise<number> {
  const set = settingsOf(channel); if (set.episodes === false || !channel.autopilot || (channel as any).status !== 'active') return 0; let n = 0;
  let long = (set.series ?? []).filter((x) => x.long); for (const x of [...long]) if (await finished(channel, x.title)) long = long.filter((y) => y !== x);
  if (!long.length) return 0;
  // An episode that failed waits for the owner; it is never written a second time by itself (every try is a lot of the Claude plan).
  const { data: rows, error } = await db.from('posts').select('id,title,status,spec,updated_at').eq('channel_id', channel.id).in('status', ['queued', 'ideating', 'rendering', 'scheduled', 'publishing', 'failed']); if (error) return 0;
  const all = ((rows ?? []) as unknown as (Post & { updated_at: string })[]).filter((p) => isEpisodePost(p.spec)), failed = all.filter((p) => p.status === 'failed'), written = failed.find((p) => (p.spec as any).custom.ithihasa.plan), age = (p: any) => Date.now() - Date.parse(p.updated_at);
  const lately = failed.filter((p) => age(p) < 7 * 86400_000), waits = written ?? (lately.length >= 3 ? lately[0] : undefined);
  void report(`episode:${channel.id}`, 'Weekly episode', waits ? 'warn' : 'ok', waits ? `${channel.name}: the episode "${waits.title}" is stuck, so no new one is started.` : `${channel.name}: the weekly episodes are on track.`, waits ? 'Open it in the Queue: press Retry to go on with it, or delete it to have this part written again.' : undefined, channel.id);
  if (waits || lately.some((p) => age(p) < 12 * 3600_000)) return 0;
  // one is made at a time; one finished episode may wait for its Sunday, so there is a week in hand
  const open_ = all.filter((p) => p.status !== 'failed'); if (set.episodes_per_week === 1) { if (open_.some((p) => p.status !== 'scheduled') || open_.length > 1) return 0; long = [long[0]]; } // the first series that still has parts: the epics don't alternate (owner, Dec 30 2026)
  for (const s of long) {
    const open = (await activeSeries(channel)).find((x) => x.kind === 'ithihasa' && x.title === s.title), eps = open ? await episodesOf(open.id) : [];
    if (eps.some((e) => !['published', 'scheduled'].includes(e.status))) continue;
    // a part that is written but not linked yet, or waiting to be written
    const { data } = await db.from('posts').select('id,spec').eq('channel_id', channel.id).in('status', ['queued', 'ideating', 'rendering']); if ((data ?? []).some((p: any) => isEpisodePost(p.spec) && p.spec.custom.ithihasa.series === s.title)) continue;
    await db.from('posts').insert({ channel_id: channel.id, origin: 'agent', priority: -1, title: `${s.title}: next episode`, spec: episodeSeed(s.title) }); n++;
  }
  return n;
}

/** Writes one weekly episode: what happens next in the series, read in the texts, broken into chapters, written chapter by chapter, checked, and sharpened. */
async function planEpisode(channel: Channel, post: Post, run: Run): Promise<{ idea: Idea; spec: SimSpec }> {
  const T0 = Date.now();
  if (config.llmProvider !== 'claude-code') throw new Error(`${channel.name} checks its stories in the source texts on the web, which only works through Claude Code (CLAUDE_CODE_OAUTH_TOKEN).`);
  const want = (post.spec as any).custom.ithihasa as { series: string }, set = settingsOf(channel), s = (set.series ?? []).find((x) => x.title === want.series); if (!s) throw new Error(`The series "${want.series}" is not in the channel's settings any more.`);
  const open = (await activeSeries(channel)).find((x) => x.kind === 'ithihasa' && x.title === s.title), eps = open ? await episodesOf(open.id) : [], told = await history(channel, post.id);
  const { data: lastRow } = eps.length ? await db.from('posts').select('spec').eq('id', eps[eps.length - 1].id).maybeSingle() : { data: null }, last = episodeOf((lastRow as any)?.spec), here = await standing(channel, s.title, open?.id, eps.filter((e) => e.id !== post.id).length, post.id);
  const fmt = getFormat(FORMAT_EPISODE), meta = { channelId: channel.id, postId: post.id, agent: 'ideator' as const }, opus = { model: config.storyModel }, system = `You are the showrunner of "${channel.name}", a weekly animated series that tells the epics grandly, truly and with humour. You know the texts from the inside, you check everything, and you think in pictures first and words last.`;
  const rules = `${instructionsFor('ideator', channel, { format: fmt, family: ITHIHASA_FAMILY })}\n\nLEARNED - LESSONS FROM PAST FILMS:\n${lessonsText(await lessonsFor(channel, FORMAT_EPISODE))}`;
  const films = await channelFilms(channel.id, post.id), known = libraryText(await libraryOf(channel.id));
  // an episode's script is a lot of work: what was written so far is kept with the post and gone on with
  type EDraft = Omit<Draft, 'plan'> & { plan: IthihasaEpisode }; const minutes = here.part?.length ?? LENGTH.usual, count = chaptersFor(minutes), range = chapterRange(minutes, count), tag = (d: EDraft) => { d.plan.kind = 'episode'; d.plan.minutes = minutes; return d; }; const kept = (post.spec as any).custom.ithihasa.draft as { story: string; d: EDraft; round: number } | undefined;
  const keep = async (d: EDraft, round: number) => { await db.from('posts').update({ spec: { ...(post.spec as any), custom: { ithihasa: { ...want, draft: { story, d, round } } } } }).eq('id', post.id); };
  let story = kept?.story ?? '', b: { angle: string } | undefined, sharpen: string[] = [];
  if (!kept) {
  // 1. what this episode is about, read in the text
  const f = await askJSON<{ span: string; why: string; hero: string; facts: { fact: string; where: string; url: string; status: string }[]; wrong_popular: string[]; details: string[]; visuals: string[] }>(
    `${rules}\n\nWRITE THE NEXT EPISODE OF THE WEEKLY SERIES "${s.title}"${s.about ? ` (${s.about})` : ''}.\nParts so far: ${eps.map((e) => `${e.episode}. ${e.title}`).join(' | ') || 'none: this is episode 1. Begin where the story truly begins, but with a scene that grabs somebody who knows nothing.'}${last ? `\nThe last one ended on: ${last.ends_on}. It promised: ${last.next}` : ''}\nALREADY TOLD IN SHORTS (may be touched, never retold the same way):\n${told.slice(0, 40).join('\n') || '(nothing yet)'}${post.prompt ? `\n\nASKED FOR THIS EPISODE: """${post.prompt}"""` : ''}${here.map && here.part ? `\n\n${mapText(here.map, here.part)}\n\n${memoryText(here.past)}\n\nThe map decides which stretch this episode covers: exactly that part, all of it, nothing of the next. Your job is to find its hero and its shape:` : `\n\n${memoryText(here.past)}\n\nDecide which stretch of the story this episode covers: the very next one in order, enough story for ${minutes} rich minutes,`} with one hero who wants one thing, trouble that keeps growing, and one scene that deserves to be enormous. It has to work for somebody who saw no other part: whoever comes back is reminded in a few words or one picture, never with a long recap.\nThen read that stretch yourself in translations of the source text (Valmiki Ramayana: valmikiramayan.net or sacred-texts; Mahabharata: sacred-texts Ganguli): open the pages. List ${minutes >= 8 ? '24 to 45' : '16 to 30'} facts with book and chapter and the page you opened: what happens in which order, what is said, held, worn, eaten, how many, how long. Mark each original or later telling (which one). List what is usually told wrong, the odd, human or funny details worth showing, and pictures in the text itself that nobody has ever animated.`,
    { type: 'object', required: ['span', 'why', 'hero', 'facts', 'wrong_popular', 'details', 'visuals'], properties: { span: { type: 'string' }, why: { type: 'string' }, hero: { type: 'string' }, facts: { type: 'array', items: { type: 'object', required: ['fact', 'where', 'url', 'status'], properties: { fact: { type: 'string' }, where: { type: 'string' }, url: { type: 'string' }, status: { type: 'string', enum: ['original', 'later telling'] } } } }, wrong_popular: { type: 'array', items: { type: 'string' } }, details: { type: 'array', items: { type: 'string' } }, visuals: { type: 'array', items: { type: 'string' } } } }, system, 9000, meta, { ...opus, web: true });
  if (f.facts.length < 10) throw new Error('Not enough checked facts for an episode came back.');
  await run.log(`Episode: ${f.span}`.slice(0, 400), 'info', { facts: f.facts });
  story = `THIS EPISODE COVERS: ${f.span}\nHERO: ${f.hero}\nCHECKED FACTS (nothing said or shown may contradict these; claims must come from here):\n${f.facts.map((x) => `- ${x.fact} [${x.where}; ${x.status}; ${x.url}]`).join('\n')}\nUSUALLY TOLD WRONG: ${f.wrong_popular.join(' | ') || '-'}\nDETAILS WORTH SHOWING: ${f.details.join(' | ') || '-'}\nPICTURES IN THE TEXT: ${f.visuals.join(' | ') || '-'}\n\n${here.map && here.part ? `${mapText(here.map, here.part)}\n\n` : ''}${memoryText(here.past)}\n\n${castText(films)}\n\n${known}`;
  // 2. three ways to build it; the best is made better
  const v = await askJSON<{ versions: { angle: string; cold_open: string; chapters: { title: string; happens: string; view: string; ends: string }[]; set_piece: string; comedy: string; motif: string; lesson: string }[]; best: number; why: string; sharpen: string[] }>(
    `${rules}\n\n${story}\n\nBuild 3 very different versions of this episode, ${minutes} minutes long, each with exactly ${count} chapters of ${range.min} to ${range.max} seconds. Another way in, another running joke, another returning object, another grand scene, another bold way of looking for each chapter (the picture is wide: use it).\nHOW IT KEEPS PEOPLE WATCHING:
- It starts in the middle of the action. The very first picture (4 to 5 seconds, no words, the title card over it) is already the moment nobody can click away from; the next shots push it further and stop at its worst point. Within 20 seconds a stranger knows who is in trouble and what could happen.
- When that moment comes from later in the story, we then go back (a small note: "Three days earlier") and see how it came to this; the story reaches it again in the second half, from another side, goes past it, and it turns out differently than we thought. When it is where the story begins, it simply goes on.
- If the last part stopped on a cliffhanger, its answer comes in the first third.
- Something changes at least every 20 seconds: a turn, a new place, a new view, a laugh, a discovery. No chapter only explains.
- Every chapter ends on a question whose answer is the first thing in the next one, and opens a bigger one.
- With ${minutes} minutes there is room: more detail from the text, more of what people do with their hands and faces, a second strand that crosses the first. Never the same thing twice, never waiting.
- The end: this episode's own question is answered, its joke, object and lesson are paid off. On a cliffhanger a new danger or discovery then opens in the last 5 to 10 seconds, and the picture cuts at the highest point. On a hook the last picture asks for the next part. Only an ending that is meant as a rest may breathe out.
The shape: that first moment; who and why; trouble that grows and turns at least twice; a quiet moment before the storm; the grand scene, longer and larger than anything before it; and the end, as the map says.\nThen judge them as somebody who clicked by accident and leaves at the first dull moment: which one could they not leave, where would they still leave, and what would fix it?`,
    { type: 'object', required: ['versions', 'best', 'why', 'sharpen'], properties: { versions: { type: 'array', items: { type: 'object', required: ['angle', 'cold_open', 'chapters', 'set_piece', 'comedy', 'motif', 'lesson'], properties: { angle: { type: 'string' }, cold_open: { type: 'string' }, chapters: { type: 'array', items: { type: 'object', required: ['title', 'happens', 'view', 'ends'], properties: { title: { type: 'string' }, happens: { type: 'string' }, view: { type: 'string' }, ends: { type: 'string' } } } }, set_piece: { type: 'string' }, comedy: { type: 'string' }, motif: { type: 'string' }, lesson: { type: 'string' } } } }, best: { type: 'number' }, why: { type: 'string' }, sharpen: { type: 'array', items: { type: 'string' } } } }, system, 14000, meta, opus);
  b = v.versions[Math.min(v.versions.length, Math.max(1, Math.round(v.best || 1))) - 1]; await run.log(`Version: ${b.angle}. ${v.why}`.slice(0, 400), 'info', { versions: v.versions }); sharpen = v.sharpen;
  }
  // 3. the whole plan, every shot
  const before = films.flatMap((p) => p.record.voices ?? []).filter((x, i, a) => a.findIndex((y) => person(y.who) === person(x.who)) === i);
  const limits = `Per chapter: ${CHAPTER.shots[0]}-${CHAPTER.shots[1]} shots, ${CHAPTER.lines[0]}-${CHAPTER.lines[1]} spoken lines, ${CHAPTER.words[0]}-${CHAPTER.words[1]} words; lines are numbered from 0 inside each chapter. Exactly ${count} chapters, each with enough happening for ${range.min} to ${range.max} seconds of film. Over the whole episode at most ${Math.round(minutes * 60 * CHAPTER.talk * 2.6)} words are spoken, at most ${Math.round(minutes * 60 * CHAPTER.told * 2.6)} of them by the narrator. THE CHARACTERS ACT IT OUT: in every chapter people talk to each other in their own voices, men and women: they want something from each other, they plead, tease, threaten, lie, go silent. Short lines, one thought each, a line answers the line before it (a shot each, so we see who speaks and who listens). The narrator bridges a jump in time or place and says the lesson once near the end; whatever a character can say or a picture can show is not his. The great moments still have no words at all.
WHAT THEY SAY stays true: where the text gives somebody's words, the line says the same thing, shorter; where it is silent they may only say what clearly follows from what they do there. No oath, promise, curse, blessing or teaching that the text does not have, no slang from today, and gods and sages never joke at their own cost. Name in "sources" where the important lines come from.
${voicesText(before)}
 Shot 1 of chapter 1 is the opening: no line, 4 to 5 seconds, in the middle of the action, with the place and the characters who matter in it, the title card (series, episode number, title; the studio adds it, and it is shown nowhere else). "hook" is the job of shot 2 of chapter 1, "ending" of the last shot of the last chapter; the lesson comes before it, never after a cliffhanger.`;
  let d = kept ? tag(kept.d) : tag(await askJSON<EDraft>(`${rules}\n\n${story}\n\nTHE VERSION THAT WON:\n${JSON.stringify(b)}\nMAKE IT BETTER: ${sharpen.join(' | ')}\n\nWrite the full plan: every chapter, every line, every shot as a director would need it. ${limits}`, episodeSchema, system, 60000, meta, opus));
  // 4. a scholar checks it, a stranger watches it once, somebody holds it against the map and the memory, the showrunner fixes it
  const held = async (p: IthihasaEpisode) => continuityNotes(await continuity({ series: s.title, script: episodeText(p), map: here.map, part: here.part, past: here.past, films, meta, model: config.storyModel }));
  for (let round = kept?.round ?? 0; round < 7; round++) {
    await keep(d, Math.min(round, 5)); if (Date.now() - T0 > 45 * 60_000) throw new FilmPause(`the script of "${d.title}"`); /* the hourly run has an end: the next one goes on with the draft */ const p = d.plan, bad = episodeProblems(p, round < 2 ? 0 : 0.1); let notes: string[] = [];
    if (round < 3) {
      const r = await askJSON<{ wrong: { what: string; truth: string; url: string; serious: boolean }[] }>(`Check this script against the source texts. Open the pages (the ones listed and others) with WebFetch and read the passages.\n\n${episodeText(p)}\nLESSON: ${p.lesson}\nSOURCES GIVEN:\n${p.sources.map((x) => `- ${x.claim} [${x.where}; ${x.status}; ${x.url}]`).join('\n')}\n\nList everything that contradicts the text, is invented but told as fact, puts words in the text's mouth (characters speak here: a short line that says what the text has them say or clearly mean is fine; an invented oath, teaching, curse, insult or feeling is not), happens in the wrong order, or is a later telling without saying so. Pictures may dramatise (light, scale, camera, a small gag by an onlooker): that is staging, not an error. serious = a devotee or a scholar would be right to complain.`,
        { type: 'object', required: ['wrong'], properties: { wrong: { type: 'array', items: { type: 'object', required: ['what', 'truth', 'url', 'serious'], properties: { what: { type: 'string' }, truth: { type: 'string' }, url: { type: 'string' }, serious: { type: 'boolean' } } } } } }, 'You are a scholar of the epics. You check, you never guess, and you say when a text is silent.', 5000, meta, { ...opus, web: true });
      const l = await askJSON<{ retell: string; lost: string[]; laughed: string[]; left: { chapter: number; why: string }[]; same: string[]; lesson: string; stay: boolean; stay_why: string; next: boolean }>(`You know nothing about Hinduism and clicked on this by accident. You watch it once; pictures are described after the spoken words, and a name in capitals says who speaks (otherwise it is the narrator).\n\n${episodeText(p)}\n\nRetell it in four plain sentences. Where did you get lost, or did a name come from nowhere? What made you really laugh (empty if nothing)? In which chapters would you have left, and why (empty if none)? Which two shots or views felt like the same thing twice? What did it teach you? stay: after the first 20 seconds, with your thumb on the next video, do you honestly keep watching (stay_why: what holds you, or what is missing)? next: at the end, do you press on the next episode?`,
        { type: 'object', required: ['retell', 'lost', 'laughed', 'left', 'same', 'lesson', 'stay', 'stay_why', 'next'], properties: { stay: { type: 'boolean' }, stay_why: { type: 'string' }, next: { type: 'boolean' }, retell: { type: 'string' }, lost: { type: 'array', items: { type: 'string' } }, laughed: { type: 'array', items: { type: 'string' } }, left: { type: 'array', items: { type: 'object', required: ['chapter', 'why'], properties: { chapter: { type: 'number' }, why: { type: 'string' } } } }, same: { type: 'array', items: { type: 'string' } }, lesson: { type: 'string' } } }, 'You are an honest, easily bored viewer.', 2500, meta);
      const serious = r.wrong.filter((x) => x.serious); notes = [...r.wrong.map((x) => `${x.serious ? 'WRONG' : 'loose'}: ${x.what}. The text: ${x.truth} (${x.url})`), ...l.lost.map((x) => `a first-time viewer got lost: ${x}`), ...(l.laughed.length ? [] : ['a first-time viewer never laughed: the comedy needs clearer setups and stronger turns']), ...(l.stay ? [] : [`they would click away within the first 20 seconds: ${l.stay_why}. The opening needs a stronger moment, already going on`]), ...(l.next || !/^(cliffhanger|hook)/i.test(here.part?.ends || 'hook') ? [] : ['at the end they would not press on the next episode: the last picture must open something they need to know']), ...l.left.map((x) => `they would have left in chapter ${x.chapter}: ${x.why}`), ...l.same.map((x) => `felt the same twice: ${x}`)]; const k = await held(p); notes.push(...k.serious, ...k.minor);
      await run.log(`Fact check: ${serious.length ? `${serious.length} wrong` : 'nothing wrong'}. Continuity: ${k.serious.length ? `${k.serious.length} to mend` : 'holds'}. A first-time viewer: ${l.retell}`.slice(0, 500), serious.length || k.serious.length ? 'warn' : 'info', { wrong: r.wrong, viewer: l, continuity: k });
      if (!serious.length && !k.serious.length && !bad.length && l.stay && (round === 2 || (!l.lost.length && l.laughed.length && !l.left.length))) break;
    } else { bad.push(...(await held(p)).serious); if (!bad.length) break; if (round === 6) throw new Error(`The episode's plan still has problems: ${bad.join('; ')}`); }
    d = tag(await askJSON<EDraft>(`${rules}\n\n${story}\n\nYOUR PLAN:\n${JSON.stringify(d)}\n\nPROBLEMS TO FIX (all of them; keep what works):\n- ${[...bad, ...notes].join('\n- ')}\n\n${limits}\n\nReturn the whole plan.`, episodeSchema, system, 60000, meta, opus));
  }
  const id = open?.id ?? (await startSeries(channel, { kind: 'ithihasa', title: s.title, format_id: FORMAT_EPISODE })).id, part = await attachEpisode(post.id, id), plan: IthihasaEpisode = { ...d.plan, kind: 'episode', series: { title: s.title, part } };
  // who speaks with which voice, fixed here: the cast and earlier parts win over what the script chose
  plan.speakers = [...new Set(plan.chapters.flatMap((c) => c.lines.map((l) => person(l.who))))].filter((x) => x !== NARRATOR).map((who) => ({ who, voice: voiceOf(who, d.plan.speakers, before) ?? 'steady' }));
  const record = await writeRecord({ series: s.title, part, key: here.part?.key ?? '', title: d.title, script: `${episodeText(plan)}\nLook: ${plan.look}\nReturning object: ${plan.motif}\nThe next part answers: ${plan.next}`, past: here.past, meta });
  const later = plan.sources.some((x) => x.status === 'later telling') ? '\nSome details come from later tellings.' : '', title = `${d.title} | ${s.title} Ep. ${part}`.slice(0, 98);
  const idea = { title, concept: plan.story, why_viral: d.why_viral, caption: `${d.caption}${later}`, hashtags: d.hashtags, predicted_score: d.predicted_score, voiceover: '' } as unknown as Idea;
  const spec = { template: FORMAT_EPISODE, hook: d.hook, durationSec: Math.round(episodeSeconds(plan)), competitors: [], palette: {}, params: {}, sound: { root: 62 }, twist: { kind: 'none', banner: '' }, seed: Math.floor(Math.random() * 1e9), custom: { title, ithihasa: { episode: true, series: s.title, plan, voice: set.voice ?? 'gentle', speed: set.speed ?? 0.75, chapters: plan.chapters.map(() => ({})), record: { ...record, voices: plan.speakers } } } } as unknown as SimSpec;
  return { idea: { ...idea, spec } as Idea, spec };
}
