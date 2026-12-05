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

export function when(iso: string | null | undefined, tz: string): string {
  if (!iso) return 'Next free slot';
  return new Date(iso).toLocaleString('en-US', { timeZone: tz, weekday: 'short', hour: 'numeric', minute: '2-digit' });
}

export const compact = (n: number | null | undefined) =>
  n == null ? '-' : new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: n < 10000 ? 1 : 0 }).format(n);

export const full = (n: number | null | undefined) => (n == null ? '-' : n.toLocaleString('en-US'));

export const templateName = (t?: string) =>
  ({ stat_arena: 'Data showdown', elimination_race: 'Elimination race', note_staircase: 'Name that tune', fit_outline: 'Will it fit?', ring_escape: 'Ring escape', battle_royale: 'Battle royale', growth_bounce: 'Growth bounce', territory_war: 'Territory war' } as Record<string, string>)[t ?? ''] ?? 'Sim';
