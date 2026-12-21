import { db, type Channel } from '../db.js';
import { channelFamily } from '../formats/lifecycle.js';
import { CONCEPT_TAG, CRUSH_FAMILY, getFormat } from '../formats/index.js';
import { AXES, ownColors, themeFits, type Look } from '../render/crush-look.js';
import { MODE_OF } from '../render/crush-core.js';
import type { SimSpec } from '../render/types.js';

/**
 * Crush Labs: no two videos close together should look or read alike (Smaran, Dec 21 2026: "make sure videos don't look
 * too similar to each other, make some different about each one"). Checked in code, not left to the prompt:
 * the look (render/crush-look.ts), the ball size of a format's setup, and the title.
 */
export interface Recent { title: string; spec: SimSpec }

export const wantsVariety = (channel: Channel) => channelFamily(channel) === CRUSH_FAMILY;

/** This channel's latest videos (posted, waiting or being made), newest first. */
export async function recentVideos(channel: Channel, postId: string, limit = 60): Promise<Recent[]> {
  const { data } = await db.from('posts').select('title,spec').eq('channel_id', channel.id).neq('id', postId).not('spec', 'is', null)
    .not('status', 'in', '(failed,rejected)').order('created_at', { ascending: false }).limit(limit);
  return (data ?? []).map((r: any) => ({ title: String(r.title ?? ''), spec: r.spec }));
}

/** One of the options used longest ago (never used counts as oldest). */
function stalest(options: readonly string[], history: (string | undefined)[], rnd: () => number): string {
  const age = (o: string) => { const i = history.indexOf(o); return i < 0 ? Infinity : i; };
  const oldest = Math.max(...options.map(age));
  const ties = options.filter((o) => age(o) === oldest);
  return ties[Math.floor(rnd() * ties.length)];
}

/** The next video's look: on every axis the choice this channel used longest ago. */
export function nextLook(spec: SimSpec, recent: Recent[], rnd = Math.random): Look {
  const looks = recent.map((r) => (r.spec?.custom as any)?.look as Look | undefined);
  const own = ownColors(spec), fits = AXES.theme.filter((id) => themeFits(id, own));
  const pick = (axis: keyof Look, options: readonly string[]) => stalest(options, looks.map((l) => l?.[axis]), rnd);
  return { theme: pick('theme', fits.length ? fits : AXES.theme), backdrop: pick('backdrop', AXES.backdrop), balls: pick('balls', AXES.balls), ring: pick('ring', AXES.ring) };
}

/** Give a planned video its own look and, for ring crushers, a ball size its format's last videos didn't use. */
export function makeDistinct(spec: SimSpec, recent: Recent[], rnd = Math.random): SimSpec {
  const custom: Record<string, unknown> = { ...(spec.custom ?? {}), look: nextLook(spec, recent, rnd) };
  const ring = !getFormat(spec.template)?.tags?.includes(CONCEPT_TAG) && !MODE_OF[spec.template];
  if (ring) {
    const sizes = recent.filter((r) => r.spec?.template === spec.template).slice(0, 3).map((r) => Number((r.spec.custom as any)?.ballSize ?? 8));
    if (sizes.includes(Number(custom.ballSize ?? 8))) {
      const free = [7, 8, 9, 10, 11, 12].filter((s) => !sizes.includes(s));
      custom.ballSize = free[Math.floor(rnd() * free.length)];
    }
  }
  return { ...spec, custom };
}

const words = (t: string) => t.toLowerCase().replace(/['’]s\b/g, '').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
/** Share of words two titles have in common (1 = same words). */
export function titleOverlap(a: string, b: string) {
  const A = new Set(words(a)), B = new Set(words(b));
  if (!A.size || !B.size) return 0;
  let both = 0; for (const w of A) if (B.has(w)) both++;
  return both / (A.size + B.size - both);
}
/** Why a title is too close to a recent one, or null. Same wording, or a third title in a row that starts the same way. */
export function titleClash(title: string, recent: Recent[]): string | null {
  const same = recent.find((r) => titleOverlap(title, r.title) >= 0.55);
  if (same) return `too close to "${same.title}"`;
  const start = (t: string) => words(t).slice(0, 2).join(' ');
  const last = recent.slice(0, 2).map((r) => start(r.title));
  return last.length === 2 && last.every((s) => s === start(title)) ? `third title in a row starting with "${start(title)}"` : null;
}

/** Facts for the ideator's brief: titles it must not repeat, and the setups this format used last. */
export function varietyNote(formatId: string, recent: Recent[]): string {
  if (!recent.length) return '';
  const setups = recent.filter((r) => r.spec?.template === formatId).slice(0, 4)
    .map((r) => { const { look, hero, heroColor, tagline, ...knobs } = (r.spec.custom ?? {}) as Record<string, unknown>; return JSON.stringify(knobs); });
  return ` Every video must differ from the recent ones in its title and its setup. Recent titles (a new title may not reuse their wording or sentence pattern): ${recent.slice(0, 20).map((r) => `"${r.title}"`).join(', ')}.${setups.length ? ` Custom knobs this format used last: ${setups.join(', ')}; pick clearly different values where the format has knobs.` : ''}`;
}
