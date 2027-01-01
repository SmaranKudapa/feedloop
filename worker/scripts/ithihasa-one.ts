/** TEMPORARY (never merged): hands one given post to the film job, whatever else is being filmed. FILM_POST: its id. Waits while the Claude plan is at its limit. */
import { db, must, type Channel, type Post } from '../src/db.js';
import { produce } from '../src/agents/producer.js';
import { loadRegistry } from '../src/formats/index.js';
import { isPause } from '../src/katha/store.js';
import { pausedUntil } from '../src/limits.js';
const id = process.env.FILM_POST!, get = async () => must(await db.from('posts').select('*').eq('id', id).single()) as Post;
await loadRegistry(); let post = await get(); if (post.status !== 'queued') { console.log(`"${post.title}" is ${post.status}: nothing to film.`); process.exit(0); }
const T0 = Date.now(), wait = async () => { for (;;) { const p = await pausedUntil(); if (!p || Date.now() - T0 > 330 * 60_000) return; console.log('the Claude plan is at its limit until', p.toISOString()); await new Promise((r) => setTimeout(r, 5 * 60_000)); } };
for (let k = 0; ; k++) { // a long script pauses now and then with its draft saved: go on with it here
  await wait(); post = await get(); const ch = must(await db.from('channels').select('*').eq('id', post.channel_id).single()) as Channel;
  try { await produce(ch, post); console.log('handed over', id); process.exit(0); } catch (e) {
    console.error(e); const calm = isPause(e) && k < 8 && Date.now() - T0 < 280 * 60_000; await db.from('posts').update({ status: 'queued', locked_by: null, error: calm ? null : String(e instanceof Error ? e.message : e).slice(0, 900) }).eq('id', id); if (!calm) process.exit(1);
  }
}
