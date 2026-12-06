import { db, type Channel } from '../db.js';

/** Offset (ms) of a time zone from UTC at a given instant. */
function tzOffset(at: number, tz: string) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
    .formatToParts(new Date(at)).map((p) => [p.type, p.value]));
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return asUtc - at;
}

function localToUtc(y: number, m: number, d: number, hh: number, mm: number, tz: string) {
  const guess = Date.UTC(y, m, d, hh, mm);
  return new Date(guess - tzOffset(guess - tzOffset(guess, tz), tz));
}

/** The channel's daily posting times, one per video. If there are fewer times than videos per day,
 *  the missing ones are spread through the gaps between 08:00 and 23:00 so every video gets a slot. */
export function slotTimes(channel: Pick<Channel, 'post_times' | 'posts_per_day'>): string[] {
  const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); };
  const fmt = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const mins = [...new Set((channel.post_times?.length ? channel.post_times : ['09:00', '17:30']).map(toMin))].sort((a, b) => a - b);
  const want = Math.max(1, channel.posts_per_day);
  while (mins.length < want) {
    // put the next time in the middle of the biggest gap (within 08:00-23:00)
    const pts = [8 * 60, ...mins.filter((m) => m >= 8 * 60 && m <= 23 * 60), 23 * 60];
    let best = 0, at = 12 * 60;
    for (let i = 0; i < pts.length - 1; i++) if (pts[i + 1] - pts[i] > best) { best = pts[i + 1] - pts[i]; at = Math.round((pts[i] + pts[i + 1]) / 2 / 15) * 15; }
    if (mins.includes(at)) at += 15;
    mins.push(at); mins.sort((a, b) => a - b);
  }
  return mins.slice(0, want).map(fmt);
}

/** Next free posting slot from the channel's post_times (in its own time zone). */
export async function nextSlot(channel: Channel): Promise<Date> {
  const { data } = await db.from('posts').select('scheduled_for').eq('channel_id', channel.id)
    .in('status', ['scheduled', 'publishing', 'published']).gte('scheduled_for', new Date(Date.now() - 86400_000).toISOString());
  const taken = (data ?? []).map((r: any) => new Date(r.scheduled_for).getTime());
  const times = slotTimes(channel);
  const now = Date.now();
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: channel.timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now)).split('-').map(Number);
  for (let day = 0; day < 60; day++) {
    const base = new Date(Date.UTC(today[0], today[1] - 1, today[2] + day));
    for (const t of times) {
      const [hh, mm] = t.split(':').map(Number);
      const slot = localToUtc(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), hh, mm, channel.timezone);
      if (slot.getTime() < now + 5 * 60_000) continue;
      if (taken.some((x) => Math.abs(x - slot.getTime()) < 10 * 60_000)) continue;
      return slot;
    }
  }
  return new Date(now + 3600_000);
}
