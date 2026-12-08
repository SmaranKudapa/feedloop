import type { SKRSContext2D } from '@napi-rs/canvas';

/**
 * Tiny math typesetter for Math War ball symbols. Markup: plain text with x^{2} (superscript), F_{n}
 * (subscript), sqrt{x} (radical), frac{a}{b} (fraction). Math convention: single Latin letters are italic,
 * function names (sin, ln, lim...) and digits/operators are upright. Font: DejaVu Serif (on every runner).
 */
export const MATH_FONT = 'DejaVu Serif';
const FUNCS = new Set(['sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'ln', 'log', 'lim', 'mod', 'max', 'min', 'det', 'exp', 'gcd', 'lcm', 'arg', 'sup', 'inf', 'Var', 'P', 'E']);

type Node = { k: 'text'; s: string } | { k: 'sup' | 'sub'; base: Node[]; arg: Node[] } | { k: 'sqrt'; arg: Node[] } | { k: 'frac'; num: Node[]; den: Node[] };
interface Box { w: number; asc: number; desc: number; draw: (ctx: SKRSContext2D, x: number, base: number) => void }

function group(s: string, i: number): [string, number] {
  // s[i] === '{' -> returns inner and index after the matching '}'; otherwise one character
  if (s[i] !== '{') return [s[i] ?? '', i + 1];
  let d = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '{') d++;
    else if (s[j] === '}' && --d === 0) return [s.slice(i + 1, j), j + 1];
  }
  return [s.slice(i + 1), s.length];
}

export function parseMath(s: string): Node[] {
  const out: Node[] = [];
  let buf = '';
  const flush = () => { if (buf) { out.push({ k: 'text', s: buf }); buf = ''; } };
  let i = 0;
  while (i < s.length) {
    if (s.startsWith('sqrt{', i)) { flush(); const [a, j] = group(s, i + 4); out.push({ k: 'sqrt', arg: parseMath(a) }); i = j; continue; }
    if (s.startsWith('frac{', i)) { flush(); const [a, j] = group(s, i + 4); const [b, k] = group(s, j); out.push({ k: 'frac', num: parseMath(a), den: parseMath(b) }); i = k; continue; }
    const c = s[i];
    if (c === '^' || c === '_') {
      // the base is the last character (or last node)
      let base: Node[];
      if (buf) { base = [{ k: 'text', s: buf.slice(-1) }]; buf = buf.slice(0, -1); flush(); }
      else base = out.length ? [out.pop()!] : [];
      const [a, j] = group(s, i + 1);
      out.push({ k: c === '^' ? 'sup' : 'sub', base, arg: parseMath(a) });
      i = j; continue;
    }
    buf += c; i++;
  }
  flush();
  return out;
}

function textBox(ctx: SKRSContext2D, s: string, size: number): Box {
  // split into runs: letters words (function names upright, single letters italic), everything else upright
  const runs: { s: string; italic: boolean }[] = [];
  const re = /[A-Za-z]+|[^A-Za-z]+/g;
  for (const m of s.match(re) ?? []) {
    if (/^[A-Za-z]+$/.test(m)) {
      if (FUNCS.has(m) || m.length > 1) runs.push({ s: m, italic: false });
      else runs.push({ s: m, italic: true });
    } else runs.push({ s: m, italic: false });
  }
  const font = (it: boolean) => `${it ? 'italic ' : ''}bold ${size}px "${MATH_FONT}"`;
  let w = 0;
  const ws = runs.map((r) => { ctx.font = font(r.italic); const x = ctx.measureText(r.s).width + (r.italic ? size * 0.06 : 0); w += x; return x; });
  return {
    w, asc: size * 0.74, desc: size * 0.22,
    draw: (c, x, base) => {
      let px = x;
      runs.forEach((r, i) => { c.font = font(r.italic); c.fillText(r.s, px, base); px += ws[i]; });
    },
  };
}

function row(ctx: SKRSContext2D, nodes: Node[], size: number): Box {
  const boxes = nodes.map((n) => nodeBox(ctx, n, size));
  const w = boxes.reduce((m, b) => m + b.w, 0);
  return {
    w, asc: Math.max(size * 0.7, ...boxes.map((b) => b.asc)), desc: Math.max(size * 0.2, ...boxes.map((b) => b.desc)),
    draw: (c, x, base) => { let px = x; for (const b of boxes) { b.draw(c, px, base); px += b.w; } },
  };
}

function nodeBox(ctx: SKRSContext2D, n: Node, size: number): Box {
  switch (n.k) {
    case 'text': return textBox(ctx, n.s, size);
    case 'sup': case 'sub': {
      const b = row(ctx, n.base, size), a = row(ctx, n.arg, size * 0.62);
      const up = n.k === 'sup';
      const shift = up ? -(b.asc * 0.62) : size * 0.24;
      return {
        w: b.w + a.w + size * 0.04,
        asc: up ? Math.max(b.asc, -shift + a.asc) : b.asc,
        desc: up ? b.desc : Math.max(b.desc, shift + a.desc),
        draw: (c, x, base) => { b.draw(c, x, base); a.draw(c, x + b.w + size * 0.04, base + shift); },
      };
    }
    case 'sqrt': {
      const a = row(ctx, n.arg, size);
      const lw = Math.max(2, size * 0.07), hook = size * 0.5, pad = size * 0.08;
      const top = a.asc + pad * 2;
      return {
        w: hook + a.w + pad * 2, asc: top + lw, desc: a.desc,
        draw: (c, x, base) => {
          c.save(); c.lineWidth = lw; c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = c.fillStyle as string;
          c.beginPath();
          c.moveTo(x, base - size * 0.28); c.lineTo(x + hook * 0.3, base - size * 0.36); c.lineTo(x + hook * 0.62, base + a.desc * 0.6);
          c.lineTo(x + hook, base - top); c.lineTo(x + hook + a.w + pad * 2, base - top);
          c.stroke(); c.restore();
          a.draw(c, x + hook + pad, base);
        },
      };
    }
    case 'frac': {
      const s2 = size * 0.66;
      const nu = row(ctx, n.num, s2), de = row(ctx, n.den, s2);
      const w = Math.max(nu.w, de.w) + size * 0.16, axis = size * 0.28, lw = Math.max(2, size * 0.06), gap = size * 0.1;
      return {
        w, asc: axis + gap + nu.desc + nu.asc, desc: -axis + gap + de.asc + de.desc,
        draw: (c, x, base) => {
          nu.draw(c, x + (w - nu.w) / 2, base - axis - gap - nu.desc);
          de.draw(c, x + (w - de.w) / 2, base - axis + gap + de.asc);
          c.fillRect(x, base - axis - lw / 2, w, lw);
        },
      };
    }
  }
}

/** Measures a symbol at a font size. */
export function measureMath(ctx: SKRSContext2D, markup: string, size: number) {
  const b = row(ctx, parseMath(markup), size);
  return { w: b.w, h: b.asc + b.desc, asc: b.asc, desc: b.desc };
}

/** Draws a symbol centred at (x, y), shrinking it to fit maxW. */
export function drawMath(ctx: SKRSContext2D, markup: string, x: number, y: number, size: number, color: string, maxW = Infinity, align: 'center' | 'left' = 'center') {
  let b = row(ctx, parseMath(markup), size);
  const fit = Math.min(1, maxW / Math.max(1, b.w), (maxW * 0.95) / Math.max(1, b.asc + b.desc));
  if (fit < 1) { size *= fit; b = row(ctx, parseMath(markup), size); }
  ctx.save();
  ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const base = y + (b.asc - b.desc) / 2;
  b.draw(ctx, align === 'center' ? x - b.w / 2 : x, base);
  ctx.restore();
  return b.w;
}

const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻', '−': '⁻', n: 'ⁿ', x: 'ˣ', i: 'ⁱ', '(': '⁽', ')': '⁾' };
const SUB: Record<string, string> = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉', n: 'ₙ', x: 'ₓ', i: 'ᵢ', '+': '₊', '-': '₋' };
/** Plain-text version for titles, logs and competitor labels: e^{x} -> eˣ, sqrt{2} -> √2, frac{d}{dx} -> d/dx. */
export function plainMath(markup: string): string {
  const conv = (nodes: Node[]): string => nodes.map((n) => {
    switch (n.k) {
      case 'text': return n.s;
      case 'sqrt': { const a = conv(n.arg); return `√${a.length > 1 ? `(${a})` : a}`; }
      case 'frac': return `${conv(n.num)}/${conv(n.den)}`;
      default: {
        const a = conv(n.arg), map = n.k === 'sup' ? SUP : SUB;
        const u = [...a].every((ch) => map[ch]) ? [...a].map((ch) => map[ch]).join('') : `${n.k === 'sup' ? '^' : '_'}${a.length > 1 ? `(${a})` : a}`;
        return conv(n.base) + u;
      }
    }
  }).join('');
  return conv(parseMath(markup));
}
