import type { SKRSContext2D } from '@napi-rs/canvas';

/**
 * Ink outlines (the pata_katha look: every shape has a dark plum outline). inked(ctx) returns a context whose
 * fill() also strokes the same path in ink; glows and soft shading suspend it so only solid shapes get a line.
 */
export const INK = '#24151c';
export const ink = { suspend: 0, width: 3 };
export function noInk<T>(fn: () => T): T { ink.suspend++; try { return fn(); } finally { ink.suspend--; } }
export function inked(ctx: SKRSContext2D): SKRSContext2D {
  return new Proxy(ctx, {
    get(t, p) {
      if (p === 'fill') return (...a: any[]) => {
        (t.fill as any)(...a);
        if (!ink.suspend && typeof a[0] !== 'object') { t.save(); t.strokeStyle = INK; t.lineWidth = ink.width; t.lineJoin = 'round'; t.lineCap = 'round'; t.stroke(); t.restore(); }
      };
      const v = (t as any)[p];
      return typeof v === 'function' ? v.bind(t) : v;
    },
    set(t, p, v) { (t as any)[p] = v; return true; },
  }) as SKRSContext2D;
}
