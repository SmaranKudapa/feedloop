import { db, type Channel } from '../db.js';

/** Offset (ms) of a time zone from UTC at a given instant. */
function tzOffset(at: number, tz: string) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
    .formatToParts(new Date(at)).map((p) => [p.type, p.value]));
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return asUtc - at;
}

export function localToUtc(y: number, m: number, d: number, hh: number, mm: number, tz: string) {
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

/** The local calendar day (YYYY-MM-DD) of an instant in a time zone. */
export function localDay(at: Date | number | string, tz: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(at));
}

/** Local days (channel time zone) that already have an episode of this series scheduled, posting or posted.
 *  Owner rule (Dec 8 2026): at most ONE post of a given series per day. `except` = the post being slotted. */
export async function seriesDays(channel: Channel, seriesId: string, except?: string): Promise<Set<string>> {
  const { data } = await db.from('posts').select('id,scheduled_for,published_at').eq('series_id', seriesId)
    .in('status', ['scheduled', 'publishing', 'published']);
  const days = new Set<string>();
  for (const r of (data ?? []) as any[]) {
    if (r.id === except) continue;
    const at = r.published_at ?? r.scheduled_for;
    if (at) days.add(localDay(at, channel.timezone));
  }
  return days;
}

/** Paid clips have to be handed in soon after they post, so they only post while the owner is up: between these local
 *  hours (`style.paid_hours`, default 9:00-21:00). */
export function awake(channel: Channel, at: Date | number): boolean {
  const [from, to] = ((channel.style as any)?.paid_hours ?? [9, 21]) as [number, number];
  const h = +new Intl.DateTimeFormat('en-US', { timeZone: channel.timezone, hourCycle: 'h23', hour: '2-digit' }).format(new Date(at));
  return h >= from && h < to;
}
const NOBODY = '00000000-0000-0000-0000-000000000000';
async function isPaid(channel: Channel, postId?: string): Promise<boolean> {
  if ((channel.style as any)?.format_family !== 'clips' || !postId) return false;
  const { data } = await db.from('posts').select('spec').eq('id', postId).maybeSingle();
  return !!(data as any)?.spec?.custom?.clip?.pay;
}

/** Next free posting slot from the channel's post_times (in its own time zone). For a series episode
 *  (`post.series_id`), days that already have an episode of that series are skipped. */
export async function nextSlot(channel: Channel, post?: { id?: string; series_id?: string | null }): Promise<Date> {
  // Moo News: a video that is being changed keeps its time, so nothing else takes it
  const held = (channel.style as any)?.format_family === 'news' ? ['queued', 'ideating', 'rendering'] : [];
  const { data } = await db.from('posts').select('scheduled_for').eq('channel_id', channel.id)
    .in('status', ['scheduled', 'publishing', 'published', ...held]).neq('id', held.length && post?.id ? post.id : NOBODY).gte('scheduled_for', new Date(Date.now() - 86400_000).toISOString());
  const taken = (data ?? []).map((r: any) => new Date(r.scheduled_for).getTime());
  const busyDays = post?.series_id ? await seriesDays(channel, post.series_id, post.id) : new Set<string>();
  const paid = await isPaid(channel, post?.id);
  let times = slotTimes(channel);
  if (paid) {
    const [from, to] = ((channel.style as any)?.paid_hours ?? [9, 21]) as [number, number];
    times = times.filter((t) => +t.slice(0, 2) >= from && +t.slice(0, 2) < to);
    if (!times.length) times = [`${String(Math.floor((from + to) / 2)).padStart(2, '0')}:00`]; // no posting time in those hours
  }
  // a channel that doesn't post every day names its weekdays (style.post_days, 0 = Sunday)
  const d = (channel.style as any)?.post_days, postDays = Array.isArray(d) && d.length ? (d as number[]) : null;
  const now = Date.now();
  const today = localDay(now, channel.timezone).split('-').map(Number);
  for (let day = 0; day < 60; day++) {
    const base = new Date(Date.UTC(today[0], today[1] - 1, today[2] + day));
    if (postDays && !postDays.includes(base.getUTCDay())) continue;
    for (const t of times) {
      const [hh, mm] = t.split(':').map(Number);
      const slot = localToUtc(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), hh, mm, channel.timezone);
      if (slot.getTime() < now + 5 * 60_000) continue;
      if (taken.some((x) => Math.abs(x - slot.getTime()) < 10 * 60_000)) continue;
      if (busyDays.has(localDay(slot, channel.timezone))) continue;
      return slot;
    }
  }
  return new Date(now + 3600_000);
}
