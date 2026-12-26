/**
 * Keeps track of which posted clip belongs to which paid campaign (table `payouts`, migration 0014), one row per clip and
 * platform. The campaign comes from the clip's own plan (ClipPlan.pay), so it can't get mixed up later. The owner hands
 * clips in on the campaign's site himself; this only tells him what to hand in where, and by when.
 */
import { notify } from '../alerts.js';
import { db, must, type Channel } from '../db.js';
import { report } from '../health.js';
import { clipOf } from '../render/clip.js';
import type { Pay, PaySite } from './footage.js';

export const SITES: Record<PaySite, string> = { 'content-rewards': 'Content Rewards', metaclip: 'MetaClip', other: 'the campaign' };
const DAYS = 14;

/** Content Rewards wants a clip within 30 minutes; so does MetaClip, except for YouTube (checked Dec 23 2026). */
export function submitBy(site: PaySite, platform: string, posted: string): string | null {
  if (site === 'other' || (site === 'metaclip' && platform === 'youtube')) return null;
  return new Date(new Date(posted).getTime() + 30 * 60_000).toISOString();
}

/** Does this campaign pay for this platform? With no rates filled in, every platform counts. */
export const pays = (pay: Pay, platform: string) => !Object.keys(pay.rates).length || Number(pay.rates[platform]) > 0;

type Pub = { post_id: string; platform: string; url: string | null; published_at: string; posts: { title: string | null; spec: any } };

/** Adds every published paid clip that isn't on the list yet and tells the owner. Safe to run again; never throws. True = a message was sent. */
export async function trackPayouts(channel: Channel, postId?: string): Promise<boolean> {
  let told = false;
  try {
    let q = db.from('publications').select('post_id,platform,url,published_at,posts!inner(title,spec)').eq('channel_id', channel.id).eq('status', 'published')
      .gte('published_at', new Date(Date.now() - DAYS * 86400_000).toISOString());
    if (postId) q = q.eq('post_id', postId);
    const rows = (must(await q) as unknown as Pub[]).flatMap((p) => {
      const pay = clipOf(p.posts.spec ?? {})?.pay;
      if (!pay || !pays(pay, p.platform)) return [];
      return [{ channel_id: channel.id, post_id: p.post_id, platform: p.platform, title: p.posts.title, clip_url: p.url, site: pay.site, campaign: pay.campaign, campaign_url: pay.url, rate: pay.rates[p.platform] ?? null, cap: pay.cap, posted_at: p.published_at, submit_by: submitBy(pay.site, p.platform, p.published_at) }];
    });
    if (!rows.length) return false;
    const added = must(await db.from('payouts').upsert(rows, { onConflict: 'post_id,platform', ignoreDuplicates: true }).select('*')) as (typeof rows);
    for (const r of added) {
      // minutes, not a clock time: the channel's time zone is often not the one the owner is in
      const left = r.submit_by ? Math.floor((new Date(r.submit_by).getTime() - Date.now()) / 60_000) : null, late = left != null && left <= 0;
      told = await notify(`💵 SUBMIT THIS CLIP: ${r.campaign}\n\nWhat happened: "${r.title ?? 'A paid clip'}" is live on ${r.platform}.\n\nWhat to do: hand it in on ${SITES[r.site]}${late ? '. Its 30 minutes are over, so check if it is still accepted' : left != null ? ` in the next ${left} minutes` : ''}, then mark it submitted in Feedloop (${channel.name}, References).\n\nClip: ${r.clip_url ?? '(no link)'}\nCampaign: ${r.campaign_url}`, 'paid') || told;
    }
    void report(`payouts:${channel.id}`, 'Payouts', 'ok', `${channel.name}: paid clips are being tracked.`, undefined, channel.id);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String((e as any)?.message ?? e);
    console.error('payout tracking failed', msg);
    void report(`payouts:${channel.id}`, 'Payouts', 'error', `${channel.name}: a paid clip could not be added to the payouts list. ${msg.slice(0, 200)}`, 'It is tried again every run. Until then, find the clip on the Videos tab and submit it yourself.', channel.id);
  }
  return told;
}
