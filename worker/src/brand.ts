import type { Channel } from './db.js';
import type { Brand } from './render/types.js';

/**
 * What a channel's VIDEOS carry besides the format itself (owner, Dec 8 2026): an optional host mascot in the
 * corner, an optional jingle, and background music (on unless music: false; sound effects always stay). Stored in channels.style.video, separate from the dashboard look
 * (style.brand = colours + mascot shown on the dashboard only, edited on Settings). Off unless set.
 * Changing a channel's video extras is a channel rule: keep its Channel instructions in step.
 */
export interface VideoExtras { jingle?: boolean; music?: boolean; host?: { name?: string; primary?: string; secondary?: string } | null; accent?: string; reactions?: string; captions?: number } // for clips: the mascot face set they may use (clips/reactions.ts), and the most captions one may have

export function videoExtras(channel: Pick<Channel, 'style'>): VideoExtras {
  return ((channel.style as any)?.video ?? {}) as VideoExtras;
}

export function brandFor(channel: Pick<Channel, 'name' | 'style'>): Brand {
  const v = videoExtras(channel);
  const primary = v.host?.primary || '#ffc93c';
  return {
    name: channel.name,
    catchphrase: '',
    primary,
    secondary: v.host?.secondary || v.accent || '#ff6b6b',
    intro: v.jingle === true,
    music: v.music !== false,
    mascot: { enabled: !!v.host, name: v.host?.name || '', color: primary },
  };
}
