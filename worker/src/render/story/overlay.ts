import type { SKRSContext2D } from '@napi-rs/canvas';
import type { Card } from '../../story/script.js';
import { rgba } from './color.js';
import { FONT } from './fonts.js';

/**
 * On-screen text for Guru Tales, in the reference channels' style: a karaoke caption at the bottom (the word
 * being spoken sits on a gold pill), an italic title during the first beat, and at most one small card per beat.
 * Everything stays inside the platform-safe area (x 90-990, y 200-1680; TikTok's buttons cover the right edge
 * and the bottom).
 */
type Ctx = SKRSContext2D;
const W = 1080;
const CREAM = '#f6e7c4', GOLD = '#e8b84a', INK = '#1d130c';
export const SAFE = { left: 90, right: 960, top: 200, captionY: 1600 };

function wrap(ctx: Ctx, text: string, maxW: number): string[] {
  const words = text.split(/\s+/), lines: string[] = [];
  let cur = '';
  for (const w of words) { const n = cur ? `${cur} ${w}` : w; if (ctx.measureText(n).width > maxW && cur) { lines.push(cur); cur = w; } else cur = n; }
  if (cur) lines.push(cur);
  return lines;
}
function shadowed(ctx: Ctx, fn: () => void, blur = 16) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = blur; ctx.shadowOffsetY = 3; fn(); ctx.restore(); }
function rule(ctx: Ctx, y: number, w: number, a: number) {
  ctx.strokeStyle = rgba(GOLD, 0.7 * a); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(W / 2 - w, y); ctx.lineTo(W / 2 - 14, y); ctx.moveTo(W / 2 + 14, y); ctx.lineTo(W / 2 + w, y); ctx.stroke();
  ctx.fillStyle = rgba(GOLD, a); ctx.beginPath(); ctx.moveTo(W / 2, y - 6); ctx.lineTo(W / 2 + 6, y); ctx.lineTo(W / 2, y + 6); ctx.lineTo(W / 2 - 6, y); ctx.closePath(); ctx.fill();
}

/** Splits a beat's words into short caption phrases (2-5 words, ≤ ~22 characters). */
export function phrases(words: [string, number, number][]): [string, number, number][][] {
  const out: [string, number, number][][] = [];
  let cur: [string, number, number][] = [], len = 0;
  for (const w of words) {
    const L = w[0].length + 1;
    if (cur.length && (len + L > 24 || cur.length >= 5)) { out.push(cur); cur = []; len = 0; }
    cur.push(w); len += L;
    if (/[.!?;:,—]$/.test(w[0]) && cur.length >= 2) { out.push(cur); cur = []; len = 0; }
  }
  if (cur.length) out.push(cur);
  return out;
}

/** The karaoke caption. Returns false if a phrase had to be shrunk to fit (QA). */
export function caption(ctx: Ctx, words: [string, number, number][], t: number): boolean {
  if (!words.length) return true;
  const ph = phrases(words);
  let idx = ph.findIndex((p) => t < p[p.length - 1][2] + 0.15);
  if (idx < 0) idx = ph.length - 1;
  const p = ph[idx];
  if (t < p[0][1] - 0.4 && idx === 0) return true;
  const a = Math.min(1, (t - (p[0][1] - 0.35)) / 0.2) * Math.min(1, (p[p.length - 1][2] + 0.6 - t) / 0.2 + (idx < ph.length - 1 ? 0 : 1));
  if (a <= 0) return true;
  let size = 50;
  ctx.save();
  ctx.textBaseline = 'middle';
  const font = (s: number) => `600 ${s}px ${FONT.title}`;
  ctx.font = font(size);
  const space = 18;
  const total = () => p.reduce((m, w) => m + ctx.measureText(w[0]).width, 0) + space * (p.length - 1);
  let fits = true;
  while (total() > SAFE.right - SAFE.left && size > 30) { size -= 2; ctx.font = font(size); fits = false; }
  let x = W / 2 - total() / 2;
  const y = SAFE.captionY;
  for (const w of p) {
    const ww = ctx.measureText(w[0]).width;
    const on = t >= w[1] - 0.05 && t < w[2] + 0.05;
    if (on) {
      ctx.fillStyle = rgba(GOLD, 0.95 * a);
      const r = size * 0.42, px = 12;
      ctx.beginPath(); ctx.roundRect(x - px, y - size * 0.58, ww + px * 2, size * 1.12, r); ctx.fill();
      ctx.fillStyle = rgba(INK, a); ctx.fillText(w[0], x, y + 2);
    } else {
      shadowed(ctx, () => { ctx.fillStyle = rgba(CREAM, (t > w[2] ? 0.95 : 0.8) * a); ctx.fillText(w[0], x, y + 2); }, 12);
    }
    x += ww + space;
  }
  ctx.restore();
  return fits;
}

export function title(ctx: Ctx, text: string, a: number, y = 300) {
  if (a <= 0 || !text) return;
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  let size = 78;
  ctx.font = `italic 600 ${size}px ${FONT.italic}`;
  let lines = wrap(ctx, text, 860);
  while (lines.length > 2 && size > 54) { size -= 4; ctx.font = `italic 600 ${size}px ${FONT.italic}`; lines = wrap(ctx, text, 860); }
  lines.slice(0, 3).forEach((l, i) => shadowed(ctx, () => { ctx.fillStyle = rgba(CREAM, a); ctx.fillText(l, W / 2, y + i * size * 1.02); }, 18));
  rule(ctx, y + (Math.min(lines.length, 3) - 1) * size * 1.02 + 34, 200, a);
  ctx.restore();
}

export function partChip(ctx: Ctx, text: string, a: number) {
  if (!text || a <= 0) return;
  ctx.save(); ctx.textAlign = 'center'; ctx.font = `600 30px ${FONT.title}`;
  const w = ctx.measureText(text).width;
  shadowed(ctx, () => { ctx.fillStyle = rgba(GOLD, 0.95 * a); ctx.fillText(text, W / 2, 166); }, 10);
  ctx.strokeStyle = rgba(GOLD, 0.5 * a); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(W / 2 - w / 2 - 70, 157); ctx.lineTo(W / 2 - w / 2 - 18, 157); ctx.moveTo(W / 2 + w / 2 + 18, 157); ctx.lineTo(W / 2 + w / 2 + 70, 157); ctx.stroke();
  ctx.restore();
}

/** One card per beat (rank medallion, citation, verse, definition, quote, name, number, question). */
export function drawCard(ctx: Ctx, c: Card, a: number, t: number, below = 0) {
  if (a <= 0) return;
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const top = 250 + below;
  switch (c.kind) {
    case 'rank': {
      const cy = top + 90, s = 0.85 + 0.15 * Math.min(1, a);
      ctx.translate(W / 2, cy); ctx.scale(s, s);
      ctx.strokeStyle = rgba(GOLD, a); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 82, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = rgba(GOLD, 0.45 * a); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 70, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(15,10,8,0.35)'; ctx.beginPath(); ctx.arc(0, 0, 68, 0, Math.PI * 2); ctx.fill();
      shadowed(ctx, () => { ctx.fillStyle = rgba(CREAM, a); ctx.font = `italic 600 104px ${FONT.italic}`; ctx.fillText(String(c.n), 0, 34); });
      ctx.font = `600 34px ${FONT.title}`;
      if (c.label) shadowed(ctx, () => { ctx.fillStyle = rgba(CREAM, a); (ctx as any).letterSpacing = '6px'; ctx.fillText(c.label.toUpperCase(), 0, 150); });
      break;
    }
    case 'cite': {
      ctx.font = `600 26px ${FONT.title}`; (ctx as any).letterSpacing = '3px';
      const w = Math.min(820, ctx.measureText(c.text.toUpperCase()).width);
      shadowed(ctx, () => { ctx.fillStyle = rgba(CREAM, 0.92 * a); ctx.fillText(c.text.toUpperCase(), W / 2, top + 40, 820); }, 10);
      ctx.strokeStyle = rgba(GOLD, 0.6 * a); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(W / 2 - w / 2 - 60, top + 31); ctx.lineTo(W / 2 - w / 2 - 16, top + 31); ctx.moveTo(W / 2 + w / 2 + 16, top + 31); ctx.lineTo(W / 2 + w / 2 + 60, top + 31); ctx.stroke();
      break;
    }
    case 'verse': {
      ctx.font = `600 62px ${FONT.deva}`;
      const halves = c.dev.split(/[।|]/).map((s) => s.replace(/॥.*$/, '').trim()).filter(Boolean);
      const lines = halves.length >= 2 ? halves.slice(0, 2) : wrap(ctx, c.dev, 880).slice(0, 2);
      let size = 62;
      while (lines.some((l) => ctx.measureText(l).width > 880) && size > 40) { size -= 2; ctx.font = `600 ${size}px ${FONT.deva}`; }
      lines.forEach((l, i) => shadowed(ctx, () => { ctx.fillStyle = rgba(CREAM, a); ctx.fillText(l + (i === lines.length - 1 ? ' ॥' : ' ।'), W / 2, top + 70 + i * size * 1.35); }, 18));
      if (c.roman) {
        ctx.font = `italic 500 38px ${FONT.italic}`;
        const rl = wrap(ctx, c.roman, 880).slice(0, 2);
        rl.forEach((l, i) => shadowed(ctx, () => { ctx.fillStyle = rgba(GOLD, 0.95 * a); ctx.fillText(l, W / 2, top + 70 + lines.length * size * 1.35 + 20 + i * 44); }, 10));
      }
      break;
    }
    case 'define': {
      ctx.font = `italic 600 50px ${FONT.italic}`;
      const tw = ctx.measureText(c.term).width;
      ctx.font = `500 28px ${FONT.title}`;
      const mw = ctx.measureText(`= ${c.meaning}`).width;
      const bw = Math.min(900, Math.max(tw, mw) + 90), bh = 128;
      ctx.fillStyle = `rgba(14,10,8,${0.62 * a})`; ctx.strokeStyle = rgba(GOLD, 0.7 * a); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(W / 2 - bw / 2, top, bw, bh, 18); ctx.fill(); ctx.stroke();
      ctx.font = `italic 600 50px ${FONT.italic}`; ctx.fillStyle = rgba(CREAM, a); ctx.fillText(c.term, W / 2, top + 58);
      ctx.font = `500 28px ${FONT.title}`; ctx.fillStyle = rgba(GOLD, a); ctx.fillText(`= ${c.meaning}`, W / 2, top + 102, bw - 40);
      break;
    }
    case 'quote': {
      ctx.font = `italic 600 52px ${FONT.italic}`;
      const lines = wrap(ctx, `“${c.text}”`, 860).slice(0, 3);
      lines.forEach((l, i) => shadowed(ctx, () => { ctx.fillStyle = rgba(CREAM, a); ctx.fillText(l, W / 2, top + 50 + i * 58); }, 16));
      break;
    }
    case 'name': {
      ctx.font = `600 40px ${FONT.title}`; (ctx as any).letterSpacing = '8px';
      shadowed(ctx, () => { ctx.fillStyle = rgba(CREAM, a); ctx.fillText(c.text.toUpperCase(), W / 2, top + 60); });
      rule(ctx, top + 92, 120, a);
      break;
    }
    case 'number': {
      ctx.font = `italic 700 120px ${FONT.italic}`;
      shadowed(ctx, () => { ctx.fillStyle = rgba(CREAM, a); ctx.fillText(c.value, W / 2, top + 110); }, 20);
      ctx.font = `600 30px ${FONT.title}`; (ctx as any).letterSpacing = '4px';
      shadowed(ctx, () => { ctx.fillStyle = rgba(GOLD, a); ctx.fillText(c.label.toUpperCase(), W / 2, top + 160, 880); }, 10);
      break;
    }
    case 'question': {
      ctx.font = `italic 600 72px ${FONT.italic}`;
      const lines = wrap(ctx, c.text, 860).slice(0, 2);
      lines.forEach((l, i) => shadowed(ctx, () => { ctx.fillStyle = rgba(CREAM, a); ctx.fillText(l, W / 2, top + 60 + i * 74); }, 18));
      const yy = top + 60 + (lines.length - 1) * 74 + 34;
      rule(ctx, yy, 200, a);
      if (c.sub) { ctx.font = `600 28px ${FONT.title}`; (ctx as any).letterSpacing = '4px'; shadowed(ctx, () => { ctx.fillStyle = rgba(CREAM, 0.9 * a); ctx.fillText(c.sub!.toUpperCase(), W / 2, yy + 54, 880); }, 10); }
      break;
    }
  }
  ctx.restore();
}
