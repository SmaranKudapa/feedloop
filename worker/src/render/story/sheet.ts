// npm run story:sheet [out.png] [keys...]  -> draws the Guru Tales cast (or the given characters) on one sheet
import { createCanvas } from '@napi-rs/canvas';
import { writeFileSync } from 'node:fs';
import { SEED_CHARACTERS, type CharDesign } from '../../story/characters.js';
import { registerStoryFonts } from './fonts.js';
import { drawCharacter, bodyHeight, type Pose, type Expr } from './puppet.js';

export function castSheet(chars: CharDesign[], opts: { cols?: number; cell?: number; pose?: Pose; expr?: Expr; t?: number } = {}) {
  registerStoryFonts();
  const cols = opts.cols ?? Math.min(6, chars.length), cell = opts.cell ?? 300, rows = Math.ceil(chars.length / cols);
  const ch = Math.round(cell * 1.75);
  const c = createCanvas(cols * cell, rows * ch), ctx = c.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, 0, c.height);
  bg.addColorStop(0, '#3a2a22'); bg.addColorStop(1, '#16100e');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, c.width, c.height);
  chars.forEach((d, i) => {
    const x = (i % cols) * cell + cell / 2, y = Math.floor(i / cols) * ch + ch - 70;
    const s = Math.min((ch - 150) / Math.max(bodyHeight(d) + (d.extras?.heads ?? 1 > 1 ? 0 : 0) + 260, 1), (cell * 0.95) / 520);
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    drawCharacter(ctx, d, { pose: opts.pose ?? 'stand', expr: opts.expr ?? 'neutral', t: opts.t ?? 0.5, phase: i * 0.7 });
    ctx.restore();
    ctx.fillStyle = '#f3dca8'; ctx.textAlign = 'center'; ctx.font = '600 22px Cinzel';
    ctx.fillText(d.name.toUpperCase(), x, y + 36);
    ctx.fillStyle = 'rgba(243,220,168,0.55)'; ctx.font = '400 15px Cinzel'; ctx.fillText(d.key, x, y + 58);
  });
  return c;
}

if (process.argv[1]?.endsWith('sheet.ts')) {
  const [out = 'out/cast.png', ...keys] = process.argv.slice(2);
  const pick = keys.length ? SEED_CHARACTERS.filter((c) => keys.includes(c.key)) : SEED_CHARACTERS;
  writeFileSync(out, castSheet(pick).toBuffer('image/png'));
  console.log(`${out}: ${pick.length} characters`);
}
