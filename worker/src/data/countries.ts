import { createRequire } from 'node:module';
import type { Competitor, StatInfo } from '../render/types.js';

const require = createRequire(import.meta.url);
interface WC { name: { common: string }; cca2: string; ccn3: string; area: number; borders: string[]; languages?: Record<string, string>; region: string; landlocked: boolean }
const WORLD: WC[] = require('world-countries');

const SHORT: Record<string, string> = { us: 'USA', gb: 'UK', kr: 'S. Korea', kp: 'N. Korea', ae: 'UAE', cd: 'DR Congo', cf: 'C. Africa', za: 'S. Africa', sa: 'Saudi', nz: 'N. Zealand', ru: 'Russia', cz: 'Czechia', do: 'Dominican R.', ba: 'Bosnia', ps: 'Palestine', tw: 'Taiwan', va: 'Vatican' };
export const shortName = (code: string) => SHORT[code.toLowerCase()] ?? (country(code)?.name.common ?? code.toUpperCase());
export const country = (code: string) => WORLD.find((c) => c.cca2.toLowerCase() === code.toLowerCase());

/** Real stats the data formats can use. Offline ones come from the world-countries dataset; the rest from the World Bank API. */
export const STATS: Record<string, { label: string; unit: string; source: string; offline: boolean; wb?: string }> = {
  area: { label: 'Land area', unit: 'km²', source: 'world-countries dataset (UN / Natural Earth)', offline: true },
  borders: { label: 'Countries it borders', unit: 'neighbours', source: 'world-countries dataset', offline: true },
  languages: { label: 'Official languages', unit: 'languages', source: 'world-countries dataset', offline: true },
  population: { label: 'Population', unit: 'people', source: 'World Bank', offline: false, wb: 'SP.POP.TOTL' },
  gdp: { label: 'GDP', unit: 'USD', source: 'World Bank', offline: false, wb: 'NY.GDP.MKTP.CD' },
};

const wbCache = new Map<string, { value: number; year: string }>();
async function worldBank(indicator: string, code: string) {
  const key = `${indicator}:${code}`;
  if (wbCache.has(key)) return wbCache.get(key)!;
  const r = await fetch(`https://api.worldbank.org/v2/country/${code}/indicator/${indicator}?format=json&mrnev=1`);
  const j: any = await r.json();
  const row = j?.[1]?.[0];
  if (!row || row.value == null) throw new Error(`No World Bank ${indicator} for ${code}`);
  const out = { value: Number(row.value), year: String(row.date) };
  wbCache.set(key, out);
  return out;
}

export const fmt = (n: number, unit: string) => {
  if (unit === 'USD') return n >= 1e12 ? `$${(n / 1e12).toFixed(2)} trillion` : `$${(n / 1e9).toFixed(1)} billion`;
  if (unit === 'people') return n >= 1e9 ? `${(n / 1e9).toFixed(2)} billion` : n >= 1e6 ? `${(n / 1e6).toFixed(1)} million` : n.toLocaleString('en-US');
  // tiny values (e.g. Vatican at 0.44 km²) keep their decimals instead of rounding to "0"
  if (n > 0 && n < 10 && !Number.isInteger(n)) return `${Number(n.toPrecision(2))} ${unit}`;
  return `${Math.round(n).toLocaleString('en-US')} ${unit}`;
};

/** Short form for tight spots: 345.4M, $2.17T, 8.52M km². */
export const compactStat = (n: number, unit: string) => {
  const [v, s] = n >= 1e12 ? [n / 1e12, 'T'] : n >= 1e9 ? [n / 1e9, 'B'] : n >= 1e6 ? [n / 1e6, 'M'] : n >= 1e4 ? [n / 1e3, 'K'] : [n, ''];
  const num = `${s ? (v >= 100 ? v.toFixed(1) : v.toFixed(2)) : Number(v.toPrecision(4))}${s}`;
  return unit === 'USD' ? `$${num}` : unit === 'km²' ? `${num} km²` : num;
};

/**
 * Fills competitor.stat / statText from real data so the physics is honest.
 * Competitors with a country code use the dataset; 'custom' stats must come from the owner's brief.
 */
export async function resolveStats(competitors: Competitor[], stat?: StatInfo): Promise<{ competitors: Competitor[]; stat?: StatInfo }> {
  if (!stat || stat.key === 'custom') {
    return { competitors: competitors.map((c) => ({ ...c, statText: c.stat != null ? `${c.stat.toLocaleString('en-US')}${stat?.unit ? ` ${stat.unit}` : ''}` : undefined })), stat };
  }
  const def = STATS[stat.key];
  if (!def) throw new Error(`Unknown stat ${stat.key}`);
  let year = '';
  const out: Competitor[] = [];
  for (const c of competitors) {
    const wc = c.code ? country(c.code) : undefined;
    if (!wc) throw new Error(`Stat ${stat.key} needs a valid country code for "${c.label}"`);
    let v: number;
    if (stat.key === 'area') v = wc.area;
    else if (stat.key === 'borders') v = wc.borders.length;
    else if (stat.key === 'languages') v = Object.keys(wc.languages ?? {}).length;
    else { const r = await worldBank(def.wb!, wc.cca2); v = r.value; year = r.year; }
    out.push({ ...c, label: c.label || shortName(wc.cca2), stat: v, statText: fmt(v, def.unit) });
  }
  return { competitors: out, stat: { ...stat, label: def.label, unit: def.unit, source: `${def.source}${year ? `, ${year}` : ''}` } };
}
