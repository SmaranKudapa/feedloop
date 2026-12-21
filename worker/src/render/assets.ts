import { loadImage, type Image } from '@napi-rs/canvas';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { feature } from 'topojson-client';
import type { SimSpec } from './types.js';

const require = createRequire(import.meta.url);
const flagDir = require.resolve('flag-icons/package.json').replace(/package\.json$/, 'flags/1x1/');
const flags = new Map<string, Image>();

/** Flags must be decoded before the (synchronous) frame loop starts. */
export async function preloadAssets(spec: SimSpec) {
  for (const c of spec.competitors) {
    const code = c.code?.toLowerCase();
    if (!code || flags.has(code)) continue;
    const path = `${flagDir}${code}.svg`;
    if (existsSync(path)) flags.set(code, await loadImage(readFileSync(path)));
  }
}
export const flagImage = (code?: string) => (code ? flags.get(code.toLowerCase()) : undefined);

// ---------- country outlines (Natural Earth via world-atlas, public domain) ----------
type Ring = [number, number][];
let atlas: any;
const WORLD: { cca2: string; ccn3: string }[] = require('world-countries');

/** Largest landmass of a country as a projected ring (equal-ish area), normalised to a unit box. */
export function countryOutline(code: string): Ring {
  if (!atlas) atlas = JSON.parse(readFileSync(require.resolve('world-atlas/countries-50m.json'), 'utf8'));
  const ccn3 = WORLD.find((c) => c.cca2.toLowerCase() === code.toLowerCase())?.ccn3;
  const geo: any = feature(atlas, atlas.objects.countries);
  const f = geo.features.find((x: any) => String(x.id).padStart(3, '0') === ccn3);
  if (!f) throw new Error(`No outline for ${code}`);
  const polys: number[][][][] = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  let best: number[][] = [], bestArea = 0;
  for (const p of polys) {
    const ring = p[0];
    let a = 0;
    for (let i = 0; i < ring.length; i++) { const [x1, y1] = ring[i], [x2, y2] = ring[(i + 1) % ring.length]; a += x1 * y2 - x2 * y1; }
    if (Math.abs(a) > bestArea) { bestArea = Math.abs(a); best = ring; }
  }
  const lat0 = best.reduce((m, p) => m + p[1], 0) / best.length;
  const k = Math.cos((lat0 * Math.PI) / 180);
  const pts: Ring = best.map(([lon, lat]) => [lon * k, -lat]);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs), minY = Math.min(...ys), span = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY);
  return pts.map(([x, y]) => [(x - minX) / span, (y - minY) / span]);
}

/** Area of an outline (1 = the whole unit box). */
export const outlineArea = (ring: Ring) => Math.abs(ring.reduce((a, [x, y], i) => { const [x2, y2] = ring[(i + 1) % ring.length]; return a + x * y2 - x2 * y; }, 0)) / 2;

/** Will it fit?: false for a country so long and thin (Chile, Cuba, Norway, Vietnam) that it can't fill a phone screen. */
export function readableShape(code: string): boolean {
  try {
    const ring = countryOutline(code), w = Math.max(...ring.map((p) => p[0])), h = Math.max(...ring.map((p) => p[1]));
    return outlineArea(ring) * Math.min(960 / w, 880 / h) ** 2 > 120_000;
  } catch { return false; } // no outline at all
}

export function pointInRing(x: number, y: number, ring: Ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
