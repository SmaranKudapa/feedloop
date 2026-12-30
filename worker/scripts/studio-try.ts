/** TEMPORARY (branch studio-try, never merged): makes one skit up to the moment it waits for its recording. */
import { db } from '../src/db.js';
import { produce } from '../src/agents/producer.js';
import { holdPost, isStudioWait } from '../src/studio/record.js';
import { isFilmPause } from '../src/katha/store.js';
const id = process.argv[2];
const { data: post } = await db.from('posts').select('*').eq('id', id).single();
const { data: ch } = await db.from('channels').select('*').eq('id', post.channel_id).single();
if (ch.status !== 'paused') throw new Error('only for the paused channel');
for (let i = 0; i < 6; i++) {
  try { await produce(ch, post); break; } catch (e) {
    console.log('->', (e as Error).message);
    if (isFilmPause(e)) continue;
    if (isStudioWait(e)) { await holdPost(post, (e as Error).message.match(/^"(.+)" is ready/)?.[1]); process.exit(0); }
    await db.from('posts').update({ status: 'rendering', locked_by: 'studio-try', error: null }).eq('id', id); process.exit(1);
  }
}
process.exit(0);
