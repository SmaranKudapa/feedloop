export function ago(iso: string | null | undefined): string {
  if (!iso) return '-';
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 0) return inFuture(-s);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}
function inFuture(s: number) {
  if (s < 3600) return `in ${Math.max(1, Math.round(s / 60))}m`;
  if (s < 86400) return `in ${Math.round(s / 3600)}h`;
  return `in ${Math.round(s / 86400)}d`;
}

/** Times are shown in your time zone, not the server's (Vercel runs in UTC). */
export const DISPLAY_TZ = process.env.NEXT_PUBLIC_DISPLAY_TZ || 'America/Los_Angeles';

export function clock(iso: string | Date, withDay = false): string {
  return new Date(iso).toLocaleString('en-US', { timeZone: DISPLAY_TZ, ...(withDay ? { weekday: 'short' } : {}), hour: 'numeric', minute: '2-digit' } as Intl.DateTimeFormatOptions);
}

export function when(iso: string | null | undefined, tz: string): string {
  if (!iso) return 'Next free slot';
  return new Date(iso).toLocaleString('en-US', { timeZone: tz, weekday: 'short', hour: 'numeric', minute: '2-digit' });
}

export const compact = (n: number | null | undefined) =>
  n == null ? '-' : new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: n < 10000 ? 1 : 0 }).format(n);

export const full = (n: number | null | undefined) => (n == null ? '-' : n.toLocaleString('en-US'));

export { formatLabel as templateName } from './formats';

export const usd = (n: number | null | undefined, digits?: number) =>
  n == null ? '-' : n === 0 ? '$0' : `$${n.toLocaleString('en-US', { minimumFractionDigits: digits ?? (n < 0.01 ? 4 : n < 1 ? 3 : 2), maximumFractionDigits: digits ?? (n < 0.01 ? 4 : n < 1 ? 3 : 2) })}`;
