import { readFileSync, writeFileSync } from 'node:fs';
import { createCanvas, loadImage, type SKRSContext2D } from '@napi-rs/canvas';
import { FONT, fillT, measureT } from './textfont.js';

/**
 * Thumbnail of a series part (owner, Dec 10 2026: "the thumbnails for the series should at least say what part/day
 * it is and for what series it is, clearly, so people can easily find the video"). Draws a big "DAY N" and the series
 * name across the top of the picked frame, with the part's title under them. Everything sits in the middle 84% of
 * the width and the upper part of the frame, so it survives the square and 4:5 crops some feeds use.
 */
export interface SeriesThumb { n: number; label: string; title?: string }
const GOLD = '#f2c75c';

function fit(ctx: SKRSContext2D, text: string, weight: number, max: number, width: number, family: string) {
  let size = max;
  ctx.font = `${weight} ${size}px ${family}`;
  while (size > 30 && measureT(ctx, text).width > width) { size -= 4; ctx.font = `${weight} ${size}px ${family}`; }
  return size;
}

/** Splits a name into at most two lines of roughly equal width. */
function twoLines(ctx: SKRSContext2D, text: string, width: number): string[] {
  if (measureT(ctx, text).width <= width) return [text];
  const w = text.split(' ');
  let best = [text], score = Infinity;
  for (let i = 1; i < w.length; i++) {
    const a = w.slice(0, i).join(' '), b = w.slice(i).join(' ');
    const s = Math.max(measureT(ctx, a).width, measureT(ctx, b).width);
    if (s < score) { score = s; best = [a, b]; }
  }
  return best;
}

export async function drawSeriesThumb(framePath: string, out: string, t: SeriesThumb) {
  const img = await loadImage(readFileSync(framePath));
  const W = img.width, H = img.height;
  const c = createCanvas(W, H), ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, W, H);
  const k = W / 1080; // drawn for 1080 wide
  // dark scrim behind the text, fading out halfway down
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.55);
  g.addColorStop(0, 'rgba(8,5,3,0.92)'); g.addColorStop(0.6, 'rgba(8,5,3,0.7)'); g.addColorStop(1, 'rgba(8,5,3,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.55);
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const cx = W / 2, maxW = W * 0.84;
  const glow = (fn: () => void, blur = 24) => { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = blur * k; fn(); ctx.restore(); };
  // DAY N
  const day = `DAY ${t.n}`;
  const ds = fit(ctx, day, 700, 230 * k, maxW, FONT.title);
  let y = 150 * k + ds * 0.8;
  glow(() => { ctx.fillStyle = GOLD; fillT(ctx, day, cx, y); }, 30);
  ctx.lineWidth = Math.max(2, 3 * k); ctx.strokeStyle = 'rgba(80,45,10,0.9)'; ctx.strokeText(day, cx, y);
  // the series name, between two gold rules
  y += 40 * k;
  ctx.font = `700 ${92 * k}px ${FONT.title}`;
  const lines = twoLines(ctx, t.label.toUpperCase(), maxW).map((l) => l.trim());
  const ls = Math.min(...lines.map((l) => fit(ctx, l, 700, 92 * k, maxW, FONT.title)));
  ctx.font = `700 ${ls}px ${FONT.title}`;
  ctx.strokeStyle = GOLD; ctx.lineWidth = Math.max(2, 4 * k);
  ctx.beginPath(); ctx.moveTo(cx - 180 * k, y); ctx.lineTo(cx + 180 * k, y); ctx.stroke();
  for (const l of lines) { y += ls * 1.12; glow(() => { ctx.fillStyle = '#fff6e2'; fillT(ctx, l, cx, y); }); }
  y += ls * 0.42;
  ctx.beginPath(); ctx.moveTo(cx - 180 * k, y); ctx.lineTo(cx + 180 * k, y); ctx.stroke();
  // the part's own title, smaller
  if (t.title) {
    const ts = fit(ctx, t.title, 600, 64 * k, maxW, FONT.italic);
    y += ts * 1.25;
    glow(() => { ctx.fillStyle = GOLD; fillT(ctx, t.title!, cx, y); });
  }
  writeFileSync(out, await c.encode('png'));
}
