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
import { lessonsFor, lessonsText } from '../lessons.js';
import { isPlanLimit } from '../limits.js';
import { askJSON } from '../llm.js';
import type { SimSpec } from '../render/types.js';
import { activeSeries, attachEpisode, episodesOf, startSeries } from '../series.js';
import { FORMAT_SHORT, planSchema, problems, scriptText, words, type IthihasaPlan } from './plan.js';

/** Channel settings (channels.style.ithihasa): the narrator and the weekly series. day: 0 = Sunday. */
export interface IthihasaSettings { voice?: string; speed?: number; series?: { title: string; day: number; about?: string }[] }
export const settingsOf = (c: Pick<Channel, 'style'>): IthihasaSettings => ((c.style as any)?.ithihasa ?? {}) as IthihasaSettings;
export const planOf = (spec: any): IthihasaPlan | null => spec?.custom?.ithihasa?.plan ?? null;
type Draft = { title: string; hook: string; caption: string; hashtags: string[]; why_viral: string; predicted_score: number; plan: IthihasaPlan };
const weekday = (at: Date, tz: string) => new Date(`${localDay(at, tz)}T12:00:00Z`).getUTCDay();

/** Which weekly series has its day when this post would go out (null = a Short of its own). */
async function dueSeries(channel: Channel, post: Post) {
  const s = settingsOf(channel).series ?? []; if (!s.length || post.origin === 'user') return null;
  const today = s.find((x) => x.day === weekday(new Date(Date.now()), channel.timezone)), slot = await nextSlot(channel, post), due = s.find((x) => x.day === weekday(slot, channel.timezone)) ?? null;
  if (!due || (today && due !== today && +slot - Date.now() > 2 * 86400_000)) return null;
  const open = (await activeSeries(channel)).find((x) => x.kind === 'ithihasa' && x.title === due.title), eps = open ? await episodesOf(open.id) : [];
  return eps.some((e) => e.id !== post.id && e.status !== 'published') ? null : { ...due, id: open?.id, eps }; // the part before this one isn't out yet
}
async function history(channel: Channel, postId: string) {
  const { data } = await db.from('posts').select('title,status,spec,publications(views)').eq('channel_id', channel.id).neq('id', postId).not('spec->custom->ithihasa', 'is', null).order('created_at', { ascending: false }).limit(120);
  return ((data ?? []) as any[]).map((r) => { const p = planOf(r.spec), v = (r.publications ?? []).reduce((m: number, x: any) => m + (x.views ?? 0), 0); return p ? `- "${r.title}": ${p.story} (${p.epic}${r.status === 'published' ? `, ${v} views` : ''})` : ''; }).filter(Boolean);
}

export async function planIthihasa(channel: Channel, post: Post, run: Run, redo?: { idea: Idea; spec: SimSpec; problems: string }): Promise<{ idea: Idea; spec: SimSpec }> {
  if (config.llmProvider !== 'claude-code') throw new Error(`${channel.name} checks its stories in the source texts on the web, which only works through Claude Code (CLAUDE_CODE_OAUTH_TOKEN).`);
  const fmt = getFormat(FORMAT_SHORT), meta = { channelId: channel.id, postId: post.id, agent: 'ideator' as const }, system = `You are the head writer of "${channel.name}" (${channel.niche}). You know the epics from the inside, you check everything, and you write like a great storyteller talking to one friend.`;
  const learned = (channel.style as any)?.strategy?.playbook, rules = `${instructionsFor('ideator', channel, { format: fmt, family: ITHIHASA_FAMILY })}\n\nLEARNED - LESSONS FROM PAST FILMS:\n${lessonsText(await lessonsFor(channel, FORMAT_SHORT))}${learned ? `\n\nLEARNED - PLAYBOOK:\n- Do: ${(learned.do ?? []).join(' | ')}\n- Avoid: ${(learned.dont ?? []).join(' | ')}` : ''}`;
  const before = redo && planOf(redo.spec), told = await history(channel, post.id), series = before ? null : await dueSeries(channel, post), opus = { model: config.storyModel };
  let d: Draft, story = '';
  if (before) d = await askJSON<Draft>(`${rules}\n\nTHIS FILM'S PLAN WAS TURNED DOWN.\nTITLE: ${redo!.idea.title}\nPLAN:\n${JSON.stringify(before)}\n\nPROBLEMS: ${redo!.problems}\n\nReturn the whole plan with every problem fixed.`, planSchema, system, 14000, meta, { ...opus, web: true });
  else {
    const task = post.origin === 'user' && post.prompt ? `THE OWNER WANTS THIS STORY: """${post.prompt}"""` : series ? `TODAY'S FILM IS THE NEXT PART OF THE WEEKLY SERIES "${series.title}"${series.about ? ` (${series.about})` : ''}. Parts so far: ${series.eps.map((e) => `${e.episode}. ${e.title}`).join(' | ') || 'none: this is part 1, start at the beginning'}. Tell the very next moment in order; it must also work for someone who saw none of the others.` : 'Pick one moment from the Ramayana, the Mahabharata or the life of Hanuman.';
    // 1. find it and read it
    const s = await askJSON<{ picks: { story: string; epic: string; why: string }[]; best: number; facts: { fact: string; where: string; url: string; status: string }[]; wrong_popular: string[]; details: string[] }>(
      `${rules}\n\n${task}\n\nALREADY TOLD (never again):\n${told.join('\n') || '(nothing yet)'}\n\nThink of 6 candidate moments (for a series: the next moment, and 2 ways into it). The best ones have: a hero in real trouble at once, a picture nobody can scroll past, a turn nobody expects, room for a real laugh, and a lesson that matters today. Prefer moments most people have NOT heard, or a side of a famous one they never knew. Pick the best.\nThen look it up: open translations of the source text (Valmiki Ramayana: valmikiramayan.net or sacred-texts; Mahabharata: sacred-texts Ganguli; Hanuman Chalisa with a good commentary) and read the passage itself. List 8 to 14 facts with book and chapter and the page you opened, including small concrete details (what was said, held, eaten, how many). Mark each: original, or later telling (which one). List what people usually get wrong about it.`,
      { type: 'object', required: ['picks', 'best', 'facts', 'wrong_popular', 'details'], properties: { picks: { type: 'array', items: { type: 'object', required: ['story', 'epic', 'why'], properties: { story: { type: 'string' }, epic: { type: 'string' }, why: { type: 'string' } } } }, best: { type: 'number', description: 'number of the pick, 1 = first' }, facts: { type: 'array', items: { type: 'object', required: ['fact', 'where', 'url', 'status'], properties: { fact: { type: 'string' }, where: { type: 'string' }, url: { type: 'string' }, status: { type: 'string', enum: ['original', 'later telling'] } } } }, wrong_popular: { type: 'array', items: { type: 'string' } }, details: { type: 'array', items: { type: 'string' }, description: 'odd, human or funny details from the text worth showing' } } }, system, 6000, meta, { ...opus, web: true });
    const pick = s.picks[Math.min(s.picks.length, Math.max(1, Math.round(s.best || 1))) - 1]; if (!pick || s.facts.length < 4) throw new Error('No story with enough checked facts came back.');
    await run.log(`Story: ${pick.story} (${pick.epic})`, 'info', { picks: s.picks, facts: s.facts });
    story = `THE STORY: ${pick.story} (${pick.epic})\nCHECKED FACTS (say and show nothing about the story that contradicts these; claims must come from here):\n${s.facts.map((f) => `- ${f.fact} [${f.where}; ${f.status}; ${f.url}]`).join('\n')}\nUSUALLY TOLD WRONG: ${s.wrong_popular.join(' | ') || '-'}\nDETAILS WORTH SHOWING: ${s.details.join(' | ') || '-'}`;
    // 2. three ways to tell it, and a hard-to-please viewer picks
    const v = await askJSON<{ versions: { angle: string; first_second: string; script: string[]; laugh: string; big: string; end: string }[]; best: number; why: string; sharpen: string[] }>(`${rules}\n\n${story}\n\nWrite 3 complete, very different versions (6 to 12 spoken lines each): another way in, another laugh, another biggest picture. Then read them as somebody scrolling at midnight who leaves the moment they are bored: which one could they not leave, and exactly what would make it better?`,
      { type: 'object', required: ['versions', 'best', 'why', 'sharpen'], properties: { versions: { type: 'array', items: { type: 'object', required: ['angle', 'first_second', 'script', 'laugh', 'big', 'end'], properties: { angle: { type: 'string' }, first_second: { type: 'string' }, script: { type: 'array', items: { type: 'string' } }, laugh: { type: 'string' }, big: { type: 'string' }, end: { type: 'string' } } } }, best: { type: 'number' }, why: { type: 'string' }, sharpen: { type: 'array', items: { type: 'string' } } } }, system, 9000, meta, opus);
    const b = v.versions[Math.min(v.versions.length, Math.max(1, Math.round(v.best || 1))) - 1]; await run.log(`Version: ${b.angle}. ${v.why}`.slice(0, 400), 'info', { versions: v.versions });
    d = await askJSON<Draft>(`${rules}\n\n${story}\n\nTHE VERSION THAT WON:\n${JSON.stringify(b)}\nMAKE IT BETTER: ${v.sharpen.join(' | ')}\n\nWrite the full plan: the lines, and every shot as a director would need it.`, planSchema, system, 14000, meta, opus);
  }
  // 3. somebody else checks the facts, a stranger listens once, and the writer fixes what they found
  for (let round = 0; round < 3; round++) {
    const p = d.plan, bad = problems(p); let notes: string[] = [];
    if (round < 2) {
      const r = await askJSON<{ wrong: { what: string; truth: string; url: string; serious: boolean }[] }>(`Check this script against the source texts. Open the pages (the ones listed and others) with WebFetch and read the passages.\n\nSCRIPT:\n${scriptText(p)}\nLESSON: ${p.lesson}\nSOURCES GIVEN:\n${p.sources.map((x) => `- ${x.claim} [${x.where}; ${x.status}; ${x.url}]`).join('\n')}\n\nList everything that contradicts the text, is invented but told as fact, puts words in the text's mouth, or is a later telling without saying so. Pictures may dramatise (light, scale, camera, a small gag by an onlooker): that is staging, not an error. serious = a devotee or a scholar would be right to complain.`,
        { type: 'object', required: ['wrong'], properties: { wrong: { type: 'array', items: { type: 'object', required: ['what', 'truth', 'url', 'serious'], properties: { what: { type: 'string' }, truth: { type: 'string' }, url: { type: 'string' }, serious: { type: 'boolean' } } } } } }, 'You are a scholar of the epics. You check, you never guess, and you say when a text is silent.', 3000, meta, { ...opus, web: true });
      const l = await askJSON<{ retell: string; lost: { line: number; why: string }[]; funny: boolean; bored_at: string; lesson: string }>(`You know nothing about Hinduism and have never heard this story. You hear it once while scrolling. You see the pictures described in brackets.\n${p.shots.map((s) => `${s.line != null ? `"${p.lines[s.line].text}"` : ''} [${s.see}]`).join('\n')}\n\nRetell it in two plain sentences. List every line where you got lost or a name came from nowhere. Did you laugh? Where did you want to scroll on ("" if nowhere)? What did it teach you?`,
        { type: 'object', required: ['retell', 'lost', 'funny', 'bored_at', 'lesson'], properties: { retell: { type: 'string' }, lost: { type: 'array', items: { type: 'object', required: ['line', 'why'], properties: { line: { type: 'number' }, why: { type: 'string' } } } }, funny: { type: 'boolean' }, bored_at: { type: 'string' }, lesson: { type: 'string' } } }, 'You are an honest, easily bored viewer.', 1500, meta);
      const serious = r.wrong.filter((x) => x.serious); notes = [...r.wrong.map((x) => `${x.serious ? 'WRONG' : 'loose'}: ${x.what}. The text: ${x.truth} (${x.url})`), ...l.lost.map((x) => `a first-time listener got lost: ${x.why}`), ...(l.funny ? [] : ['a first-time listener did not laugh: the funny moment needs a clearer setup and a stronger turn']), ...(l.bored_at ? [`they wanted to scroll on here: ${l.bored_at}`] : [])];
      await run.log(`Fact check: ${serious.length ? `${serious.length} wrong` : 'nothing wrong'}. A first-time listener: ${l.retell}`.slice(0, 500), serious.length ? 'warn' : 'info', { wrong: r.wrong, listener: l });
      if (!serious.length && !bad.length && !l.lost.length && l.funny && !l.bored_at) break;
    } else { if (bad.length) throw new Error(`The plan still has problems: ${bad.join('; ')}`); break; }
    d = await askJSON<Draft>(`${rules}\n\n${story}\n\nYOUR PLAN:\n${JSON.stringify(d)}\n\nPROBLEMS TO FIX (all of them; keep what works):\n- ${[...bad, ...notes].join('\n- ')}\n\nReturn the whole plan.`, planSchema, system, 14000, meta, opus);
  }
  let part: IthihasaPlan['series'] = before?.series ?? null;
  if (series) { const id = series.id ?? (await startSeries(channel, { kind: 'ithihasa', title: series.title, format_id: FORMAT_SHORT })).id; part = { title: series.title, part: await attachEpisode(post.id, id) }; }
  const set = settingsOf(channel), plan: IthihasaPlan = { ...d.plan, series: part }, note = plan.sources.some((s) => s.status === 'later telling') ? '\nSome details come from later tellings.' : '';
  const idea = { title: part ? `${d.title} | ${part.title} ${part.part}`.slice(0, 95) : d.title, concept: plan.story, why_viral: d.why_viral, caption: `${d.caption}${note}`, hashtags: d.hashtags, predicted_score: d.predicted_score, voiceover: '' } as unknown as Idea;
  const spec = { template: FORMAT_SHORT, hook: d.hook, durationSec: Math.round(words(plan) / 2.6 + 18), competitors: [], palette: {}, params: {}, sound: { root: 62 }, twist: { kind: 'none', banner: '' }, seed: Math.floor(Math.random() * 1e9), custom: { title: idea.title, ithihasa: { plan, voice: set.voice ?? 'gentle', speed: set.speed ?? 0.75 } } } as unknown as SimSpec;
  return { idea: { ...idea, spec } as Idea, spec };
}
