/** Starts one Ithihasa film outside the hourly worker (.github/workflows/ithihasa-try.yml): takes the channel's waiting post, or makes one (a story of its own, no series part), writes the story and hands it to the film job. */
import { db, must, type Channel, type Post } from '../src/db.js';
import { produce } from '../src/agents/producer.js';
import { loadRegistry } from '../src/formats/index.js';
import { ITHIHASA_FAMILY } from '../src/formats/index.js';

const ch = (must(await db.from('channels').select('*')) as Channel[]).find((c) => (c.style as any)?.format_family === ITHIHASA_FAMILY); if (!ch) throw new Error('No channel uses the epic engine.');
await loadRegistry();
const { data } = await db.from('posts').select('*').eq('channel_id', ch.id).eq('status', 'queued').order('created_at').limit(1);
const post = (data?.[0] ?? must(await db.from('posts').insert({ channel_id: ch.id, origin: 'user', status: 'ideating' }).select('*').single())) as Post;
try { await produce(ch, post); console.log('handed over', post.id); process.exit(0); } catch (e) { await db.from('posts').update({ status: 'failed', locked_by: null, error: String(e instanceof Error ? e.message : e).slice(0, 900) }).eq('id', post.id); throw e; }
