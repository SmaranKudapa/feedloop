import type { Channel } from './db.js';
import type { Brand } from './render/types.js';

/** A channel's identity on every video. Edit it on the dashboard (Settings -> Brand kit).
 *  Defaults are blank on purpose (owner, Dec 8): no mascot, catchphrase or jingle unless the channel sets one. */
export function brandFor(channel: Pick<Channel, 'name' | 'style'>): Brand {
  const b = ((channel.style as any)?.brand ?? {}) as Partial<Brand>;
  return {
    name: b.name || channel.name,
    handle: b.handle || undefined,
    catchphrase: b.catchphrase ?? '',
    primary: b.primary || '#ffc93c',
    secondary: b.secondary || '#ff6b6b',
    intro: b.intro ?? false,
    mascot: { enabled: b.mascot?.enabled ?? false, name: b.mascot?.name || '', color: b.mascot?.color || b.primary || '#ffc93c' },
  };
}
