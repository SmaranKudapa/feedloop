import type { Brand } from './types';

const hex = (c: string) => { const m = /^#?([0-9a-f]{6})$/i.exec(c.trim()); const n = parseInt(m?.[1] ?? 'ffc93c', 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const luminance = (c: string) => { const [r, g, b] = hex(c).map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

/** A channel's colours as CSS variables. `--field` is the solid block its name sits on; `--field-ink` is readable on
 *  it (light colours take dark ink, the rest are deepened a little so white text passes contrast). */
export function themeOf(brand: Pick<Brand, 'primary' | 'secondary'>): React.CSSProperties {
  const light = luminance(brand.primary) > 0.36;
  return {
    '--ball': brand.primary, '--ball-dim': `${brand.primary}26`, '--brand-2': brand.secondary,
    '--ball-text': light ? brand.primary : `color-mix(in oklab, ${brand.primary} 62%, white)`,
    '--field': light ? brand.primary : `color-mix(in oklab, ${brand.primary} 84%, black)`,
    '--field-ink': light ? '#17160f' : '#ffffff',
  } as React.CSSProperties;
}

/** The channel's own colour for lines and bars on a panel (--slab), lightened only as far as it needs to be seen there (3:1). */
export function lineColor(primary: string): string {
  const panel = luminance('#1a1d17') + 0.05;
  let c = hex(primary);
  const css = () => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
  while ((luminance(css()) + 0.05) / panel < 3) c = c.map((v) => v + (255 - v) * 0.1);
  return css();
}
