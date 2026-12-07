import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { config } from '../config.js';
import { db, must, Run, type Channel, type PlatformAccount, type Post } from '../db.js';
import { platforms } from '../platforms/index.js';
import { diagnose, report } from '../health.js';
import { notify } from '../alerts.js';

const warned = new Map<string, number>();

/** scheduled (due) -> publishing -> published | failed. Posts the same video to every connected platform. */
export async function publish(channel: Channel, post: Post, retry = false) {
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
  const claimed = must(await db.from('posts').update({ status: 'publishing', locked_by: config.workerId }).eq('id', post.id).eq('status', retry ? 'published' : 'scheduled').select('id'));
  if (!(claimed as any[]).length) return; // another worker took it

  const run = await Run.start('publisher', channel.id, post.id, `${retry ? 'Retrying' : 'Publishing'} "${post.title}" to ${accounts.map((a) => a.platform).join(', ')}`);
  const dir = join(config.workDir, `pub-${post.id}`);
  mkdirSync(dir, { recursive: true });
  const file = join(dir, 'video.mp4');
  try {
    const res = await fetch(post.video_url!);
    if (!res.ok) throw new Error(`Could not download rendered video (${res.status})`);
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));

    const { data: done } = await db.from('publications').select('platform,status,attempts').eq('post_id', post.id);
    const already = new Set((done ?? []).filter((d: any) => d.status === 'published').map((d: any) => d.platform));
    const tries = new Map((done ?? []).map((d: any) => [d.platform, d.attempts ?? 0]));
    let ok = already.size;
    const links: string[] = [];
    for (const acct of accounts) {
      if (already.has(acct.platform)) continue;
      try {
        const r = await platforms[acct.platform].publish(acct, post, file);
        await db.from('publications').upsert({ post_id: post.id, channel_id: channel.id, platform: acct.platform, external_id: r.externalId, url: r.url, status: 'published', error: null, published_at: new Date().toISOString() }, { onConflict: 'post_id,platform' });
        await run.log(`${acct.platform}: live${r.url ? ` at ${r.url}` : ''}${r.note ? ` (${r.note})` : ''}`, 'info', { url: r.url, external_id: r.externalId, note: r.note });
        void report(`platform:${channel.id}:${acct.platform}`, 'Platforms', 'ok', `${channel.name} · ${acct.platform}: last post went out fine.`, undefined, channel.id);
        links.push(`${({ youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram' } as Record<string, string>)[acct.platform] ?? acct.platform}: ${r.url ?? 'posted'}${r.note ? ` (${r.note})` : ''}`);
        ok++;
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        await db.from('publications').upsert({ post_id: post.id, channel_id: channel.id, platform: acct.platform, status: 'failed', error: msg, attempts: (tries.get(acct.platform) ?? 0) + 1, failed_at: new Date().toISOString() }, { onConflict: 'post_id,platform' });
        await run.log(`${acct.platform}: ${msg}`, 'error');
        const d = diagnose(msg);
        void report(`platform:${channel.id}:${acct.platform}`, 'Platforms', d.status, `${channel.name} · ${acct.platform}: posting failed. ${d.why}. ${msg.slice(0, 250)}`, d.status === 'error' ? d.fix ?? `Reconnect ${acct.platform} on ${channel.name}'s Accounts tab (tokens expire or get revoked). If it keeps failing, check the app's status in the ${acct.platform} developer portal.` : undefined, channel.id);
      }
    }
    const status = ok > 0 ? 'published' : 'failed';
    if (retry) {
      await db.from('posts').update({ status: 'published', locked_by: null }).eq('id', post.id);
      if (links.length) { await run.ok(`Posted to ${links.length} more platform${links.length > 1 ? 's' : ''}`); await notify(`📺 POSTED: ${channel.name}\n\nWhat happened: "${post.title ?? post.hook ?? 'New video'}" went out on a platform that failed earlier.\n\n${links.join('\n')}`); }
      else await run.fail(new Error('Retry failed again'));
      return;
    }
    await db.from('posts').update({ status, published_at: ok ? new Date().toISOString() : null, error: ok ? null : 'Every platform failed - see agent log', locked_by: null }).eq('id', post.id);
    if (ok) await run.ok(`Published to ${ok}/${accounts.length} platforms`); else await run.fail(new Error('Every platform failed'));
    // Telegram ping per published video
    if (links.length) await notify(`📺 POSTED: ${channel.name}\n\nWhat happened: "${post.title ?? post.hook ?? 'New video'}" is live.\n\n${links.join('\n')}`);
  } catch (e) {
    await db.from('posts').update({ status: retry ? 'published' : 'failed', error: e instanceof Error ? e.message : String(e), locked_by: null }).eq('id', post.id);
    await run.fail(e);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
