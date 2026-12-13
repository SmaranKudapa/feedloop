import type { SKRSContext2D } from '@napi-rs/canvas';

/**
 * Font names and the Devanagari-safe text helpers. Kept free of Node imports: the dashboard bundles part of the
 * story engine (the rig viewer, via sets.ts) for the browser, and node:path in fonts.ts broke that build.
 */
/** Font names of the bundled Guru Tales fonts (registered by registerStoryFonts in fonts.ts). */
export const FONT = { title: 'Cinzel', italic: 'Cormorant', deva: 'NotoDeva' };

/**
 * Devanagari in any on-screen text (Dec 13 2026: a "राम" name card came out as empty boxes on YouTube).
 * Cinzel and Cormorant have no Devanagari letters. Here, the workspace has a system font to fall back on, but the
 * GitHub runner has none, so Devanagari drawn in them renders as boxes. Text with Devanagari therefore always
 * switches to the bundled Devanagari font (same weight and size), with no letter spacing (spacing breaks the
 * joined letters and the headline).
 */
const DEVA = /[\u0900-\u097F\uA8E0-\uA8FF\u1CD0-\u1CFF]/;
export const hasDeva = (s: string) => DEVA.test(s);
export function devaFont(ctx: SKRSContext2D, text: string) {
  if (!hasDeva(text)) return;
  // Devanagari letters look smaller than Cinzel capitals at the same size: 20% bigger reads the same
  ctx.font = ctx.font.replace(/(\d+(?:\.\d+)?)px\s+.*$/, (_m, px) => `${Math.round(Number(px) * 1.2)}px ${FONT.deva}`);
  (ctx as any).letterSpacing = '0px';
}
/** fillText that draws Devanagari in the Devanagari font (see devaFont); the font is restored afterwards. */
export function fillT(ctx: SKRSContext2D, text: string, x: number, y: number, maxW?: number) {
  if (!hasDeva(text)) { if (maxW === undefined) ctx.fillText(text, x, y); else ctx.fillText(text, x, y, maxW); return; }
  const font = ctx.font, ls = (ctx as any).letterSpacing;
  devaFont(ctx, text);
  if (maxW === undefined) ctx.fillText(text, x, y); else ctx.fillText(text, x, y, maxW);
  ctx.font = font; (ctx as any).letterSpacing = ls;
}
/** measureText with the same Devanagari switch as fillT, so rules and boxes around the text fit it. */
export function measureT(ctx: SKRSContext2D, text: string) {
  if (!hasDeva(text)) return ctx.measureText(text);
  const font = ctx.font, ls = (ctx as any).letterSpacing;
  devaFont(ctx, text); const m = ctx.measureText(text);
  ctx.font = font; (ctx as any).letterSpacing = ls;
  return m;
}
