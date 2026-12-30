/**
 * Changing a Moo News video that is already finished (dashboard: Queue, Edit). The owner says it in his own words; the note waits in
 * worker_state "news:edit:<post id>". What he didn't mention stays as it is, and that is not left to the model:
 *  - it only answers with a patch (this field of this shot), and code puts the patch into the finished plan;
 *  - a second pass sees the list of differences that code worked out, checks them against the source, and what nobody asked for is taken out again;
 *  - `verify()` compares every other shot, person and thing with the plan from before.
 * The old video stays on the post until the new one is ready, and comes back when the change fails or would make something false.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import type { Idea } from '../agents/ideator.js';
import { config } from '../config.js';
import { db, type Channel, type Post, type Run } from '../db.js';
import { getFormat, NEWS_FAMILY } from '../formats/index.js';
import { instructionsFor } from '../instructions.js';
import { askJSON } from '../llm.js';
import { check, guessVoice, timeline, type NewsPlan, type Shot } from '../render/news/plan.js';
import { preview } from '../render/news/render.js';
import type { SimSpec } from '../render/types.js';
import { planSchema, vocabulary } from './store.js';

/** The post as it was before the change. Its plan is kept as an earlier version (post_iterations), which is also the "Use this one" in the queue. */
interface Before { status: string; title: string | null; hook: string | null; caption: string | null; hashtags: string[] | null; idea: unknown; predicted_score: number | null; scheduled_for: string | null; reviewed_at: string | null; review: unknown; video_url: string | null; thumbnail_url: string | null; version: string }
/** notes, was: written by the dashboard. ready: the changed plan, so a run that stops while it renders goes on with it. left: what was not done, and why. */
interface EditState { notes: string; was?: string; before?: Before; ready?: { notes: string; title: string; caption: string; plan: NewsPlan; from: (number | null)[]; left: string[] } }

const key = (postId: string) => `news:edit:${postId}`;
const read = async (postId: string) => ((await db.from('worker_state').select('value').eq('key', key(postId)).maybeSingle()).data as any)?.value as EditState | undefined;
const save = async (postId: string, st: EditState) => { const { error } = await db.from('worker_state').upsert({ key: key(postId), value: st, updated_at: new Date().toISOString() }); if (error) throw new Error(`Couldn't save the change: ${error.message}`); };
export const forgetNewsEdit = async (postId: string) => { await db.from('worker_state').delete().eq('key', key(postId)); };
/** What he asked for (the reviewer is told), and what of it could not be done. */
export const newsEdit = async (postId: string) => { const st = await read(postId); return st ? { asked: st.notes, left: st.ready?.left ?? [] } : null; };

/** Nothing went wrong: the change itself can't be made (it would make the video say something false, for example). */
export class NotChanged extends Error { override name = 'NotChanged'; }

// ---------------------------------------------------------------- the patch
type Fields = Record<string, unknown>;
export interface Patch { shots?: { shot: number; set: Fields }[]; add?: { after: number; shot: Fields }[]; remove?: number[]; cast?: { id: string; set: Fields }[]; props?: { id: string; set: Fields }[]; headline?: string; fact?: string; why?: unknown; jokes?: unknown[]; say_as?: unknown[] }
export interface Change { id: string; shot?: number; text: string }
const plain = <T,>(x: T): T => JSON.parse(JSON.stringify(x ?? null));
const same = (a: unknown, b: unknown) => isDeepStrictEqual(plain(a), plain(b));
const merge = (old: Fields, set: Fields) => { const out: Fields = { ...old }; for (const [k, v] of Object.entries(set ?? {})) if (v === null) delete out[k]; else out[k] = v; return out; };
/** Shot fields a patch may touch. Which part of the episode a shot is stays as it is. */
const SHOT_FIELDS = ['gag', 'say', 'tone', 'speed', 'wait', 'hold', 'dur', 'cut', 'card', 'set', 'mood', 'cam', 'cast', 'props', 'acts', 'fx', 'sounds', 'music', 'shows', 'links', 'witness'];

/**
 * Puts a patch into a finished plan. `from[i]` is the shot (from 0) that new shot i was, null for a new one. A shot that takes its people from
 * the shot before gets them written down first, when that one changes: otherwise it would change along with it.
 */
export function applyPatch(before: NewsPlan, patch: Patch): { base: NewsPlan; plan: NewsPlan; from: (number | null)[]; problems: string[] } {
  const base = plain(before), n = base.shots.length, gone = new Set((patch.remove ?? []).map((x) => x - 1).filter((i) => base.shots[i] && base.shots[i].part !== 'reveal')), hit = new Set((patch.shots ?? []).map((x) => x.shot - 1)), added = new Set((patch.add ?? []).map((x) => x.after - 1));
  const seen = timeline(base, base.shots.map((s) => (s.say ? guessVoice(s.say, s.speed) : null)));
  for (let i = 1; i < n; i++) if (hit.has(i - 1) || gone.has(i - 1) || added.has(i - 1)) { const s = base.shots[i]; if (!s.cast && !s.props) s.props = plain(seen.shots[i].props) as Shot['props']; if (!s.cast) s.cast = plain(seen.shots[i].cast) as Shot['cast']; }
  // the places written down go through the checker too, so before and after are compared in the same form
  const kept = plain(check(base).plan), shots: Fields[] = [], from: (number | null)[] = [], put = (after: number) => { for (const a of patch.add ?? []) if (a.after - 1 === after && a.shot) { shots.push(a.shot); from.push(null); } };
  put(-1);
  kept.shots.forEach((s, i) => {
    if (!gone.has(i)) { const set = Object.fromEntries((patch.shots ?? []).filter((x) => x.shot - 1 === i).flatMap((x) => Object.entries(x.set ?? {}).filter(([k]) => SHOT_FIELDS.includes(k)))); shots.push(merge(s as unknown as Fields, set)); from.push(i); }
    put(i);
  });
  const list = (old: { id: string }[], l?: { id: string; set: Fields }[]) => { const out: Fields[] = old.map((x) => merge(x as Fields, Object.assign({}, ...(l ?? []).filter((c) => c.id === x.id).map((c) => c.set)))); for (const c of l ?? []) if (c.id && !old.some((x) => x.id === c.id)) out.push({ ...c.set, id: c.id }); return out.map((x, i) => (old[i] ? { ...x, id: old[i].id } : x)); };
  const raw = { ...kept, ...(patch.headline ? { headline: patch.headline } : {}), ...(patch.fact ? { fact: patch.fact } : {}), ...(patch.why ? { why: patch.why } : {}), ...(patch.jokes ? { jokes: patch.jokes } : {}), ...(patch.say_as ? { say_as: patch.say_as } : {}), cast: list(kept.cast.filter((c) => c.id !== 'moo'), patch.cast), props: list(kept.props ?? [], patch.props), shots };
  const { plan, problems } = check(raw), known = new Set(check(kept).problems.map((p) => p.replace(/\d+(\.\d+)?/g, '#')));
  return { base: kept, plan: plain(plan), from, problems: problems.filter((p) => !known.has(p.replace(/\d+(\.\d+)?/g, '#'))) };
}

const brief = (v: unknown) => { const s = v === undefined || v === null ? '(nothing)' : typeof v === 'string' ? `"${v}"` : JSON.stringify(v); return s.length > 700 ? `${s.slice(0, 700)}…` : s; };
/** Everything that is different, worked out from the two plans (not from what the model says it did). `shot` is the number in the new plan. */
export function changes(base: NewsPlan, plan: NewsPlan, from: (number | null)[]): Change[] {
  const out: Change[] = [];
  for (const k of ['headline', 'fact', 'source', 'when', 'url', 'say_as'] as const) if (!same(base[k], plan[k])) out.push({ id: k, text: `${k === 'fact' ? 'the line under the headline' : k}: ${brief(base[k])} -> ${brief(plan[k])}` });
  for (const k of ['cast', 'props'] as const) for (const x of (plan[k] ?? []) as any[]) { const o = ((base[k] ?? []) as any[]).find((y) => y.id === x.id); if (!same(o, x)) out.push({ id: `${k} ${x.id}`, text: o ? `${x.id}, everywhere it appears: ${Object.keys({ ...o, ...x }).filter((f) => !same(o[f], x[f])).map((f) => `${f} ${brief(o[f])} -> ${brief(x[f])}`).join('; ')}` : `new: ${brief(x)}` }); }
  plan.shots.forEach((s, i) => { const o = from[i] === null ? null : (base.shots[from[i]!] as any); if (!o) out.push({ id: `new shot ${i + 1}`, shot: i + 1, text: brief(s) }); else for (const f of Object.keys({ ...o, ...s })) if (!same(o[f], (s as any)[f])) out.push({ id: `shot ${i + 1} ${f}`, shot: i + 1, text: `${brief(o[f])} -> ${brief((s as any)[f])}` }); });
  base.shots.forEach((s, i) => { if (!from.includes(i)) out.push({ id: `removed shot ${i + 1}`, text: `taken out: ${brief(s.say ?? s.gag ?? s.set)}` }); });
  return out;
}
/** The proof that only the patch changed something. Returns what else did (never the case unless this file or the checker has a mistake). */
export function verify(base: NewsPlan, plan: NewsPlan, from: (number | null)[], patch: Patch): string[] {
  const moved = !!patch.add?.length || !!patch.remove?.length, asked = new Set<string>(['why', 'jokes'].filter((k) => (patch as any)[k]));
  for (const k of ['headline', 'fact', 'say_as'] as const) if (patch[k]) asked.add(k);
  for (const k of ['cast', 'props'] as const) for (const x of patch[k] ?? []) asked.add(`${k} ${x.id}`);
  const ok = (c: Change) => { if (asked.has(c.id) || /^new shot/.test(c.id)) return true; if (/^removed shot (\d+)/.test(c.id)) return !!patch.remove?.includes(Number(c.id.split(' ')[2])); if (!c.shot) return false; const was = from[c.shot - 1]! + 1, f = c.id.split(' ')[2]; if ((patch.shots ?? []).some((x) => x.shot === was && f in (x.set ?? {}))) return true;
    return moved && f === 'hold'; /* the pause after the last line is longer than others, so it changes when another line becomes the last */ };
  const extra = changes(base, plan, from).filter((c) => !ok(c)).map((c) => c.id); if (!patch.why && !same(base.why, plan.why)) extra.push('why'); if (!patch.jokes && !same(base.jokes, plan.jokes)) extra.push('jokes'); if (!same(base.facts, plan.facts)) extra.push('facts');
  return extra;
}
/** Takes changes out of a patch again. */
export function without(patch: Patch, ids: Set<string>, from: (number | null)[]): Patch {
  const p = plain(patch), was = (n: number) => (from[n - 1] ?? -1) + 1;
  for (const id of ids) { const [a, b, c] = id.split(' ');
    if (a === 'shot') for (const x of p.shots ?? []) { if (x.shot === was(Number(b)) && x.set) delete x.set[c]; }
    else if (a === 'cast' || a === 'props') p[a] = (p[a] ?? []).filter((x) => x.id !== id.slice(a.length + 1));
    else if (a === 'removed') p.remove = (p.remove ?? []).filter((x) => x !== Number(c));
    else if (a === 'new') { const nth = from.slice(0, Number(c) - 1).filter((x) => x === null).length, order = [...(p.add ?? [])].sort((x, y) => x.after - y.after); p.add = order.filter((_, i) => i !== nth); }
    else delete (p as any)[a]; }
  p.shots = (p.shots ?? []).filter((x) => Object.keys(x.set ?? {}).length); return p;
}

// ---------------------------------------------------------------- asking for it
const str = { type: 'string' }, num = { type: 'number' }, list = { type: 'array', items: { type: 'object' } };
function editSchema() {
  const shot = (planSchema() as any).properties.shots.items, fields = Object.fromEntries(Object.entries(shot.properties).filter(([k]) => SHOT_FIELDS.includes(k)));
  const byId = { type: 'array', items: { type: 'object', required: ['id', 'set'], properties: { id: str, set: { type: 'object', description: 'only the fields that change; for a new one, all of them' } } } };
  return { type: 'object', required: ['asks', 'shots'], properties: {
    asks: { type: 'array', description: 'every separate thing the owner asked for', items: { type: 'object', required: ['ask', 'can', 'why'], properties: { ask: { ...str, description: 'in his words' }, can: { type: 'string', enum: ['yes', 'false', 'no'], description: 'yes: it is in the patch. false: it would make the video say something the source does not. no: the engine has no way to do it' }, why: { ...str, description: 'for false and no: one plain sentence to the owner, with what the source really says. Empty for yes' } } } },
    shots: { type: 'array', description: 'the shots that change, only the fields that change', items: { type: 'object', required: ['shot', 'set'], properties: { shot: { ...num, description: 'its number in the plan above' }, set: { type: 'object', properties: fields, description: 'each field here replaces the whole old field, so copy over what stays in it. null removes a field' } } } },
    add: { type: 'array', description: 'only when he asked for a new shot or line that fits in none', items: { type: 'object', required: ['after', 'shot'], properties: { after: num, shot } } }, remove: { type: 'array', items: num, description: 'only when he asked for something to be taken out' },
    cast: byId, props: byId, headline: str, fact: str, say_as: list, jokes: { ...list, description: 'only when the big joke itself changed: the whole new list' }, why: { type: 'object', description: 'only when the line that tells the reason changed: {question, answer, line}' },
    title: { ...str, description: 'only when he asked for another title in his note' }, caption: { ...str, description: 'only when he asked for another caption in his note' },
  } };
}
type Answer = Patch & { asks: { ask: string; can: 'yes' | 'false' | 'no'; why: string }[]; title?: string; caption?: string };
interface Audit { unasked: { change: string; why: string }[]; false: { change: string; why: string }[]; missing: { ask: string; why: string }[] }
const auditSchema = { type: 'object', required: ['unasked', 'false', 'missing'], properties: { unasked: { type: 'array', items: { type: 'object', required: ['change', 'why'], properties: { change: { ...str, description: 'the name in square brackets, exactly' }, why: str } } }, false: { type: 'array', items: { type: 'object', required: ['change', 'why'], properties: { change: str, why: { ...str, description: 'one plain sentence for the owner: what the source really says' } } } }, missing: { type: 'array', items: { type: 'object', required: ['ask', 'why'], properties: { ask: { ...str, description: 'in his words, short' }, why: { ...str, description: 'one short plain sentence for the owner: what he will see instead. No names of settings, ids or stills' } } } } } };
const TRUTH = `TRUE MEANS: the newspaper, the "This is a true story" line, the explain shot, the title and the caption say only what the source says. The story part before the newspaper and the joke with the cow at the end may exaggerate with obvious nonsense nobody would take for a fact, but may not state a believable thing that is wrong (another animal, place, person, year, number or reason).`;

/** Makes the change, or throws NotChanged when nothing of it can be done. */
async function change(channel: Channel, post: Post, before: NewsPlan, notes: string, run: Run): Promise<NonNullable<EditState['ready']>> {
  const meta = { channelId: channel.id, postId: post.id, agent: 'ideator' as const }, dir = mkdtempSync(join(tmpdir(), 'news-edit-')), caption = String(post.caption ?? ''), system = `You make changes to finished videos of "${channel.name}" for its owner. You do exactly what he asks and touch nothing else.`;
  const start = `${instructionsFor('ideator', channel, { format: getFormat('moo_news'), family: NEWS_FAMILY })}\n\n${vocabulary()}\n\nA FINISHED VIDEO\nTITLE: ${post.title}\nCAPTION: ${caption}\nSource: ${before.url ?? before.source}\nPLAN (shots are numbered from 1):\n${JSON.stringify({ ...before, cast: before.cast.filter((c) => c.id !== 'moo'), shots: before.shots.map((s, i) => ({ shot: i + 1, ...s })) })}\n\nTHE OWNER WATCHED IT AND WANTS THIS CHANGED:\n"""${notes}"""\n\nReturn only a patch: the fields that have to change for this, and no others. He likes everything he didn't mention, so don't improve, shorten or correct anything else, also when a rule above would. If a line changes, change with it only what hangs on its words in the same shot (tone, shows, and "at" words in cam, acts, sounds and fx). A thing that looks different in one shot only is a new thing with a new id in that shot; changing cast or props changes it in every shot.\n${TRUTH} Open the source when you are not sure. If something he asks for would make the video say something false, leave it out of the patch, set can: "false" and say what the source says. Do the rest of what he asked.`;
  try {
    let fb = '', was: Set<string> | null = null, a!: Answer, r!: ReturnType<typeof applyPatch>, audit: Audit = { unasked: [], false: [], missing: [] }, patch!: Patch;
    for (let k = 0; k < 3; k++) {
      a = await askJSON<Answer>(`${start}${fb}`, editSchema(), system, 14000, meta, { model: config.storyModel, web: true });
      patch = { shots: a.shots, add: a.add, remove: a.remove, cast: a.cast, props: a.props, headline: a.headline, fact: a.fact, why: a.why, jokes: a.jokes, say_as: a.say_as };
      if (!(a.asks ?? []).some((x) => x.can === 'yes')) throw new NotChanged((a.asks ?? []).map((x) => x.why).filter(Boolean).join(' ') || 'It could not be done with this video.');
      r = applyPatch(before, patch); const list = changes(r.base, r.plan, r.from), words = [...(a.title && a.title !== post.title ? [`[title] "${post.title}" -> "${a.title}"`] : []), ...(a.caption && a.caption !== caption ? [`[caption] "${caption}" -> "${a.caption}"`] : [])];
      if (!list.length && !words.length) { fb = '\n\nYOUR LAST PATCH CHANGED NOTHING. Look again at what he asked for.'; if (k === 2) throw new NotChanged('No way was found to make this change.'); continue; }
      // what the stage measures now and didn't before, and pictures of the shots that are different
      const parts = new Set(list.filter((c) => /^(cast|props) /.test(c.id)).map((c) => c.id.split(' ').slice(1).join(' '))), look = r.plan.shots.map((s, i) => i).filter((i) => list.some((c) => c.shot === i + 1) || [...(r.plan.shots[i].cast ?? []), ...(r.plan.shots[i].props ?? [])].some((x) => parts.has(x.id)));
      const pics = look.length ? await preview(r.plan, join(dir, `b${k}`), look) : { sheets: [], notes: [] as string[] }, old = look.length ? (was ??= new Set((await preview(r.base, join(dir, 'before'), [])).notes.map((n) => n.replace(/^shot [\d, ]+: /, '')))) : new Set<string>(), measured = pics.notes.filter((n) => !old.has(n.replace(/^shot [\d, ]+: /, '')) && look.some((i) => new RegExp(`^shot [\\d, ]*\\b${i + 1}\\b`).test(n)));
      audit = await askJSON<Audit>(`The owner of a comedy news channel watched a finished video and asked for this:\n"""${notes}"""\n\nThe true story: ${before.headline}. ${before.fact}. ${(before.facts ?? []).join(' | ')}\nWhy: ${before.why?.answer ?? ''}\nSource: ${before.url ?? before.source}\nWho and what is in it: ${[...r.plan.cast, ...(r.plan.props ?? [])].map((x) => `${x.id} (${x.kind ?? 'own shape'}${(x as any).text ? `, reads "${(x as any).text}"` : ''})`).join(', ')}\nThe narration now:\n${r.plan.shots.map((s, i) => `${i + 1}. [${s.part}] ${s.say ?? '(nobody speaks)'}`).join('\n')}\n\nThis is every difference between the video from before and the new one:\n${[...words, ...list.map((c) => `[${c.id}] ${c.text}`)].join('\n')}\n${a.asks.filter((x) => x.can !== 'yes').map((x) => `\nAlready refused, so not missing: "${x.ask}" (${x.why})`).join('')}\n\n1. unasked: differences that neither he asked for nor his change needs. Changing a line needs its tone, "shows" and the words that moves, zooms and sounds wait for; anything else he didn't mention is unasked.\n2. false: ${TRUTH} List only differences that break this; open the source if you are not sure.\n3. missing: what he asked for that isn't in the differences${pics.sheets.length ? ', or that you can\'t see in the pictures (stills of the shots that are different, in order, one or two each)' : ''}.\nEmpty lists when all is well.`, auditSchema, 'You check changes to finished videos. You are exact, and you never list something out of taste.', 3000, meta, { images: pics.sheets, web: true });
      const extra = verify(r.base, r.plan, r.from, patch); if (extra.length) throw new Error(`The change also touched ${extra.join(', ')}, which you didn't ask for.`);
      const wrong = [...(audit.unasked ?? []).map((x) => `[${x.change}] he didn't ask for this, take it out: ${x.why}`), ...(audit.false ?? []).map((x) => `[${x.change}] would be false: ${x.why}`), ...(audit.missing ?? []).map((x) => `"${x.ask}" is missing: ${x.why}`), ...r.problems.filter((p) => { const n = Number(p.match(/^shot (\d+)/)?.[1]); return !n || look.includes(n - 1); }), ...measured];
      await run.log(`Change ${k + 1}: ${[...words, ...list.map((c) => c.id)].join(', ').slice(0, 500)}${wrong.length ? `. To fix: ${wrong.join(' | ').slice(0, 900)}` : '. All of it was asked for, and it is true.'}`, 'info', { asks: a.asks, patch, audit });
      if (!wrong.length) break; fb = `\n\nYOUR LAST PATCH:\n${JSON.stringify(a)}\n\nWHAT IS WRONG WITH IT:\n- ${wrong.join('\n- ')}\n\nReturn the whole patch again with this fixed. It is applied to the plan above, not to your last one. Pictures or rules that already had a problem before the change are not your job.`;
    }
    // what is still not asked for or not true after three tries is taken out here
    const name = (s: string) => s.replace(/^\[|\]$/g, '').trim(), bad = new Set((audit.false ?? []).map((x) => name(x.change))), drop = new Set([...bad, ...(audit.unasked ?? []).map((x) => name(x.change))]);
    for (const id of bad) if (/^shot \d+ /.test(id)) for (const c of changes(r.base, r.plan, r.from)) if (c.id.split(' ').slice(0, 2).join(' ') === id.split(' ').slice(0, 2).join(' ')) drop.add(c.id); // a line that isn't true goes with its whole shot
    if (drop.size) { patch = without(patch, drop, r.from); r = applyPatch(before, patch); const extra = verify(r.base, r.plan, r.from, patch); if (extra.length) throw new Error(`The change also touched ${extra.join(', ')}, which you didn't ask for.`); }
    const title = a.title && !drop.has('title') ? a.title.slice(0, 90) : String(post.title ?? ''), text = a.caption && !drop.has('caption') ? a.caption : caption, left = [...a.asks.filter((x) => x.can !== 'yes').map((x) => x.why), ...(audit.false ?? []).map((x) => x.why), ...(audit.missing ?? []).map((x) => `"${x.ask}" didn't fully work: ${x.why}`)].filter(Boolean);
    if (!changes(r.base, r.plan, r.from).length && title === post.title && text === caption) throw new NotChanged(left.join(' ') || 'No way was found to make this change.');
    return { notes, title, caption: text, plan: r.plan, from: r.from, left };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/** The owner's change to this post, when he asked for one (called first by planNews). */
export async function planEdit(channel: Channel, post: Post, run: Run): Promise<{ idea: Idea; spec: SimSpec } | null> {
  const st = await read(post.id); if (!st?.notes) return null;
  if (!st.before) {
    const { data } = await db.from('posts').select('*').eq('id', post.id).single(), p = data as any; if (!p?.spec?.custom?.news?.shots?.length || !p.video_url) { await forgetNewsEdit(post.id); return null; }
    const { count } = await db.from('post_iterations').select('id', { count: 'exact', head: true }).eq('post_id', post.id);
    const { data: v, error } = await db.from('post_iterations').insert({ post_id: post.id, attempt: (count ?? 0) + 1, video_url: p.video_url, thumbnail_url: p.thumbnail_url, spec: p.spec, score: p.review?.score ?? null, issues: [] }).select('id').single();
    if (error) throw new Error(`Couldn't keep the version from before the change: ${error.message}`);
    st.before = { status: st.was ?? 'scheduled', title: p.title, hook: p.hook, caption: p.caption, hashtags: p.hashtags, idea: p.idea, predicted_score: p.predicted_score, scheduled_for: p.scheduled_for, reviewed_at: p.reviewed_at, review: p.review, video_url: p.video_url, thumbnail_url: p.thumbnail_url, version: (v as any).id }; await save(post.id, st);
  }
  const { data: v } = await db.from('post_iterations').select('spec').eq('id', st.before.version).single(), spec = (v as any)?.spec as SimSpec | undefined, plan = (spec?.custom as any)?.news as NewsPlan | undefined; if (!spec || !plan) throw new Error('The plan of this video is gone.');
  if (st.ready?.notes !== st.notes) { st.ready = await change(channel, post, plain(check(plan).plan), st.notes, run); await save(post.id, st); }
  const r = st.ready!, old = (post.idea ?? {}) as any;
  return { idea: { title: r.title, concept: old.concept ?? '', why_viral: old.why_viral ?? '', predicted_score: post.predicted_score ?? 50, caption: r.caption, hashtags: post.hashtags ?? [] } as unknown as Idea, spec: { ...spec, custom: { ...(spec.custom as any), news: r.plan, from: r.from, edited: true } } };
}

/** The change didn't work out: the video from before is back, at its time, with the reason. False when this post has no change open. */
export async function undoNewsEdit(postId: string, e: unknown): Promise<boolean> {
  const b = (await read(postId))?.before; if (!b) return false;
  const { data } = await db.from('post_iterations').select('spec').eq('id', b.version).single(), spec = (data as any)?.spec; if (!spec) return false;
  const { version, ...row } = b, why = e instanceof Error ? e.message : String(e), later = b.scheduled_for && Date.parse(b.scheduled_for) > Date.now();
  const { error } = await db.from('posts').update({ ...row, spec, scheduled_for: later ? b.scheduled_for : null, locked_by: null, error: `${e instanceof NotChanged ? 'Not changed.' : "Your change didn't work out, so this is the video from before."} ${why}`.slice(0, 600) }).eq('id', postId); if (error) return false;
  await db.from('post_iterations').delete().eq('id', version); await forgetNewsEdit(postId); return true;
}
