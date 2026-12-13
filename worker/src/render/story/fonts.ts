import { GlobalFonts } from '@napi-rs/canvas';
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

// font names and the Devanagari helpers live in textfont.ts (browser-safe); re-exported here for existing imports
export { FONT, hasDeva, devaFont, fillT, measureT } from './textfont.js';
