/**
 * Makes Ithihasa films outside the hourly worker (.github/workflows/ithihasa-try.yml): takes the channel's waiting post, or makes one, and hands it to the film job.
 * TRY=short (default): a Short of its own. TRY=episode: the next part of the first long series, chapter by chapter (every run makes one chapter).
 * TRY=plan: only writes that episode and leaves it in line, so it can be read before anything is filmed.
 */
import { db, must, type Channel, type Post } from '../src/db.js';
import { brandFor } from '../src/brand.js';
import { ideate } from '../src/agents/ideator.js';
import { captionFor, produce } from '../src/agents/producer.js';
import { loadRegistry, ITHIHASA_FAMILY } from '../src/formats/index.js';
import { isFilmPause } from '../src/katha/store.js';
import { filmBusy } from '../src/ithihasa/film.js';
import { episodeSeed, isEpisodePost, settingsOf } from '../src/ithihasa/store.js';

const ch = (must(await db.from('channels').select('*')) as Channel[]).find((c) => (c.style as any)?.format_family === ITHIHASA_FAMILY); if (!ch) throw new Error('No channel uses the Ithihasa engine.');
await loadRegistry(); const only = process.env.TRY === 'plan', episode = only || process.env.TRY === 'episode';
if (!only && await filmBusy()) { console.log('The studio is busy with another film.'); process.exit(0); }
const { data } = await db.from('posts').select('*').eq('channel_id', ch.id).eq('status', 'queued').order('created_at');
const long = (settingsOf(ch).series ?? []).find((s) => s.long); if (episode && !long) throw new Error('No series of this channel is marked long.');
const waiting = ((data ?? []) as Post[]).find((p) => isEpisodePost(p.spec) === episode);
const post = (waiting ?? must(await db.from('posts').insert({ channel_id: ch.id, origin: episode ? 'agent' : 'user', status: 'ideating', ...(episode ? { priority: -1, title: `${long!.title}: next episode`, spec: episodeSeed(long!.title) } : {}) }).select('*').single())) as Post;
if (only && !(post.spec as any)?.custom?.ithihasa?.plan) try {
  // the writer stops after 45 minutes and keeps its draft (FilmPause); here it goes straight on
  let r: Awaited<ReturnType<typeof ideate>> | null = null, now = post; for (let go = 0; !r; go++) try { r = await ideate(ch, now); } catch (e) { if (!isFilmPause(e) || go > 4) throw e; now = must(await db.from('posts').select('*').eq('id', post.id).single()) as Post; }
  const { idea, spec } = r; must(await db.from('posts').update({ status: 'queued', locked_by: null, error: null, title: idea.title, hook: spec.hook, caption: captionFor(idea.caption, spec), hashtags: idea.hashtags, idea: { concept: idea.concept, why_viral: idea.why_viral, format: spec.template }, spec: { ...spec, brand: brandFor(ch) }, predicted_score: idea.predicted_score }).eq('id', post.id)); console.log('written', post.id, idea.title);
} catch (e) { await db.from('posts').update({ status: 'failed', locked_by: null, error: String(e instanceof Error ? e.message : e).slice(0, 900) }).eq('id', post.id); throw e; }
if (only) process.exit(0);
try { await produce(ch, post); console.log('handed over', post.id); process.exit(0); } catch (e) { await db.from('posts').update({ status: 'failed', locked_by: null, error: String(e instanceof Error ? e.message : e).slice(0, 900) }).eq('id', post.id); throw e; }
