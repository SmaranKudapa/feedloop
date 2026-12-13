import { GlobalFonts, type SKRSContext2D } from '@napi-rs/canvas';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Guru Tales fonts, bundled in worker/assets/fonts (SIL Open Font License): titles, italics, Devanagari verses. */
let done = false;
export function registerStoryFonts() {
  if (done) return;
  const dir = join(resolve(dirname(fileURLToPath(import.meta.url)), '../../..'), 'assets/fonts');
  GlobalFonts.registerFromPath(join(dir, 'Cinzel.ttf'), 'Cinzel');
  GlobalFonts.registerFromPath(join(dir, 'CormorantGaramond-Italic.ttf'), 'Cormorant');
  GlobalFonts.registerFromPath(join(dir, 'NotoSerifDevanagari.ttf'), 'NotoDeva');
  done = true;
}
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
