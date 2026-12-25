// npx tsx src/render/story/propsheet.ts [out.png]: every built-in prop on one sheet
import { createCanvas } from '@napi-rs/canvas';
import { writeFileSync } from 'node:fs';
import { PROPS, type Prop } from '../../story/script.js';
import { drawProp, propHeight } from './props.js';
import { PALETTES } from './scenes.js';
import { registerStoryFonts } from './fonts.js';
registerStoryFonts();
const keys = Object.keys(PROPS) as Prop[], cell = 340, cols = 6;
const c = createCanvas(cols * cell, Math.ceil(keys.length / cols) * cell), x = c.getContext('2d');
x.fillStyle = '#b9a184'; x.fillRect(0, 0, c.width, c.height);
keys.forEach((k, i) => {
  const s = Math.min(0.5, 260 / Math.max(420, propHeight(k)));
  x.save(); x.translate((i % cols) * cell + cell / 2, Math.floor(i / cols) * cell + cell - 34); x.scale(s, s); drawProp(x, k, PALETTES.day ?? Object.values(PALETTES)[0], 1); x.restore();
  x.fillStyle = '#201510'; x.font = '16px sans-serif'; x.textAlign = 'center'; x.fillText(`${k} ${propHeight(k)}`, (i % cols) * cell + cell / 2, Math.floor(i / cols) * cell + cell - 8);
});
writeFileSync(process.argv[2] ?? 'out/props.png', c.toBuffer('image/png'));
