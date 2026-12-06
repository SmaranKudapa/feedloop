import { db } from '../db.js';
import { report } from '../health.js';
import { getFormat, renderVersion } from './index.js';

/** Reason prefix the producer writes when the Reviewer pauses a format for renderer problems. */
export const ENGINE_PAUSE = 'Reviewer: renderer problems';
/** Tag saved in that reason: which render version was paused, so a newer one can bring it back. */
export const engineTag = (formatId: string) => ` [engine ${renderVersion(formatId)}]`;

/**
 * A format paused for renderer problems comes back by itself once its renderer changes: when the
 * render version in formats/index.ts is newer than the one that was paused (or the pause predates
 * these tags). It returns at normal weight and the System health warning clears. If the fix didn't
 * work, the Reviewer pauses it again after two engine-only rejections, as before.
 */
export async function recoverFixedEngines() {
  const { data } = await db.from('channel_formats').select('channel_id,format_id,reason').eq('status', 'faded').like('reason', `${ENGINE_PAUSE}%`);
  for (const r of (data ?? []) as { channel_id: string; format_id: string; reason: string }[]) {
    const paused = /\[engine ([^\]]+)\]/.exec(r.reason)?.[1];
    const now = renderVersion(r.format_id);
    if (paused === now) continue;
    const label = getFormat(r.format_id)?.label ?? r.format_id;
    await db.from('channel_formats').update({ status: 'active', weight: 0.25, reason: `Renderer fixed (${now}); back in rotation. Results decide from here.`, status_since: new Date().toISOString() })
      .eq('channel_id', r.channel_id).eq('format_id', r.format_id).eq('status', 'faded');
    await report(`engine:${r.format_id}`, 'Video engines', 'ok', `${label}: renderer fixed, back in rotation.`);
  }
}
