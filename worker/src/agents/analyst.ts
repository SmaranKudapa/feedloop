import { diagnose, report } from '../health.js';
import { db, Run, type Channel, type PlatformAccount } from '../db.js';
import { platforms } from '../platforms/index.js';

/** Pulls follower counts and per-video stats from every platform -> growth charts + feedback for the ideator. */
export async function analyze(channel: Channel) {
  const { data: accts } = await db.from('platform_accounts').select('*').eq('channel_id', channel.id).eq('enabled', true);
  if (!accts?.length) return;
  const run = await Run.start('analyst', channel.id, null, 'Pulling growth and video stats');
  const lines: string[] = [];
  try {
    for (const acct of accts as PlatformAccount[]) {
      try {
        const { data: pubs } = await db.from('publications').select('id,external_id').eq('channel_id', channel.id).eq('platform', acct.platform)
          .eq('status', 'published').gte('published_at', new Date(Date.now() - 30 * 86400_000).toISOString());
        const ids = (pubs ?? []).map((p: any) => p.external_id).filter(Boolean);
        const s = await platforms[acct.platform].stats(acct, ids);
        await db.from('metrics').insert({ channel_id: channel.id, platform: acct.platform, followers: s.followers, total_views: s.totalViews });
        for (const p of pubs ?? []) {
          const v = s.videos[(p as any).external_id];
          if (v) await db.from('publications').update({ ...v, stats_at: new Date().toISOString() }).eq('id', (p as any).id);
        }
        if (acct.platform === 'youtube') {
          const scope = /insufficient|scope|permission|forbidden|403/i.test(s.qualityError ?? '');
          void report(`quality:${channel.id}:${acct.platform}`, 'Platforms', s.qualityError ? 'warn' : 'ok',
            s.qualityError ? `${channel.name} · YouTube: couldn't read retention, shares and subs gained, so new videos can't be scored and formats keep their current shares. ${s.qualityError.slice(0, 200)}`
              : `${channel.name} · YouTube: retention, shares and subs gained are coming in.`,
            s.qualityError ? (diagnose(s.qualityError).fix ?? (scope ? `Reconnect YouTube on ${channel.name}'s Accounts tab to allow the analytics permission.` : 'Usually clears on the next run.')) : undefined, channel.id);
        }
        lines.push(`${acct.platform}: ${s.followers.toLocaleString()} followers${s.qualityError ? ' (no retention data)' : ''}`);
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        await run.log(`${acct.platform}: ${msg}`, 'warn');
        const d = diagnose(msg);
        void report(`platform:${channel.id}:${acct.platform}`, 'Platforms', d.status, `${channel.name} · ${acct.platform}: couldn't read stats. ${d.why}. ${msg.slice(0, 200)}`, d.status === 'error' ? `Reconnect ${acct.platform} on ${channel.name}'s Accounts tab.` : undefined, channel.id);
      }
    }
    await run.ok(lines.join(' · ') || 'No stats available yet');
  } catch (e) {
    await run.fail(e);
  }
}
