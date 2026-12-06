import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { config } from '../config.js';
import { db, must, Run, type Channel, type PlatformAccount, type Post } from '../db.js';
import { platforms } from '../platforms/index.js';
import { diagnose, report } from '../health.js';
import { notify } from '../alerts.js';

const warned = new Map<string, number>();

/** scheduled (due) -> publishing -> published | failed. Posts the same video to every connected platform. */
export async function publish(channel: Channel, post: Post) {
  const { data: accts } = await db.from('platform_accounts').select('*').eq('channel_id', channel.id).eq('enabled', true);
  const accounts = (accts ?? []) as PlatformAccount[];
  if (!accounts.length) {
    void report(`connect:${channel.id}`, 'Platforms', 'warn', `${channel.name} has no platforms connected, so finished videos are waiting to post.`, `Open ${channel.name} → Accounts and connect YouTube, TikTok or Instagram.`, channel.id);
    if (Date.now() - (warned.get(channel.id) ?? 0) > 3600_000) {
      warned.set(channel.id, Date.now());
      const run = await Run.start('publisher', channel.id, post.id);
      await run.ok(`"${post.title}" is ready but no platforms are connected. Connect one on the Accounts tab and it will go out.`);
    }
    return;
  }
  void report(`connect:${channel.id}`, 'Platforms', 'ok', `${channel.name}: posting to ${accounts.map((a) => a.platform).join(', ')}.`, undefined, channel.id);
  const claimed = must(await db.from('posts').update({ status: 'publishing', locked_by: config.workerId }).eq('id', post.id).eq('status', 'scheduled').select('id'));
  if (!(claimed as any[]).length) return; // another worker took it

  const run = await Run.start('publisher', channel.id, post.id, `Publishing "${post.title}" to ${accounts.map((a) => a.platform).join(', ')}`);
  const dir = join(config.workDir, `pub-${post.id}`);
  mkdirSync(dir, { recursive: true });
  const file = join(dir, 'video.mp4');
  try {
    const res = await fetch(post.video_url!);
    if (!res.ok) throw new Error(`Could not download rendered video (${res.status})`);
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));

    const { data: done } = await db.from('publications').select('platform').eq('post_id', post.id).eq('status', 'published');
    const already = new Set((done ?? []).map((d: any) => d.platform));
    let ok = already.size;
    const links: string[] = [];
    for (const acct of accounts) {
      if (already.has(acct.platform)) continue;
      try {
        const r = await platforms[acct.platform].publish(acct, post, file);
        await db.from('publications').upsert({ post_id: post.id, channel_id: channel.id, platform: acct.platform, external_id: r.externalId, url: r.url, status: 'published', error: null, published_at: new Date().toISOString() }, { onConflict: 'post_id,platform' });
        await run.log(`${acct.platform}: live${r.url ? ` at ${r.url}` : ''}${r.note ? ` (${r.note})` : ''}`, 'info', { url: r.url, external_id: r.externalId, note: r.note });
        void report(`platform:${channel.id}:${acct.platform}`, 'Platforms', 'ok', `${channel.name} · ${acct.platform}: last post went out fine.`, undefined, channel.id);
        links.push(`${acct.platform}: ${r.url ?? 'posted'}${r.note ? ` (${r.note})` : ''}`);
        ok++;
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        await db.from('publications').upsert({ post_id: post.id, channel_id: channel.id, platform: acct.platform, status: 'failed', error: msg }, { onConflict: 'post_id,platform' });
        await run.log(`${acct.platform}: ${msg}`, 'error');
        const d = diagnose(msg);
        void report(`platform:${channel.id}:${acct.platform}`, 'Platforms', d.status, `${channel.name} · ${acct.platform}: posting failed. ${d.why}. ${msg.slice(0, 250)}`, d.status === 'error' ? `Reconnect ${acct.platform} on ${channel.name}'s Accounts tab (tokens expire or get revoked). If it keeps failing, check the app's status in the ${acct.platform} developer portal.` : undefined, channel.id);
      }
    }
    const status = ok > 0 ? 'published' : 'failed';
    await db.from('posts').update({ status, published_at: ok ? new Date().toISOString() : null, error: ok ? null : 'Every platform failed - see agent log', locked_by: null }).eq('id', post.id);
    if (ok) await run.ok(`Published to ${ok}/${accounts.length} platforms`); else await run.fail(new Error('Every platform failed'));
    // Telegram ping per published video; quiet (no sound) overnight in the channel's time zone
    if (links.length) {
      const hour = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: channel.timezone || 'America/Los_Angeles' }).format(new Date()));
      await notify(`📺 ${channel.name} posted: ${post.title ?? post.hook ?? 'new video'}\n\n${links.join('\n')}`, hour >= 22 || hour < 8);
    }
  } catch (e) {
    await db.from('posts').update({ status: 'failed', error: e instanceof Error ? e.message : String(e), locked_by: null }).eq('id', post.id);
    await run.fail(e);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
