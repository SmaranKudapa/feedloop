import { config } from '../config.js';
import { db, type Channel, type Run } from '../db.js';
import { askJSON } from '../llm.js';
import { cleanJson, cut } from '../text.js';

/**
 * Trending names for Crush Labs taglines ("This green ball is Jensen Huang") and team names (Goku vs Vegeta).
 * Owner, Dec 7: hero taglines should ride what's trending (news, anime, sports, memes) and still make sense.
 *
 * Sources, all free: Google Trends daily searches (US RSS), Google News top stories (RSS) and, with a key, the
 * YouTube "most popular" chart. Claude turns them into names that work on a ball. Saved on the channel as
 * style.hero_ideas = { at, items }, refreshed at most every 12 hours; the ideator reads them.
 */
export interface HeroIdea { name: string; kind: string; why: string }
const EVERY_MS = 12 * 3600_000;

async function rssTitles(url: string, max: number): Promise<string[]> {
  const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (feedloop scout)' }, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`${res.status}`);
  const xml = await res.text();
  return [...xml.matchAll(/<item>[\s\S]*?<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/g)]
    .map((m) => m[1].replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').trim())
    .filter(Boolean).slice(0, max);
}

async function youtubeChart(): Promise<string[]> {
  if (!config.youtubeApiKey) return [];
  const u = new URL('https://www.googleapis.com/youtube/v3/videos');
  Object.entries({ part: 'snippet', chart: 'mostPopular', regionCode: 'US', maxResults: '40', key: config.youtubeApiKey }).forEach(([k, v]) => u.searchParams.set(k, v));
  const res = await fetch(u, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`${res.status}`);
  const j: any = await res.json();
  return (j.items ?? []).map((v: any) => String(v.snippet?.title ?? '')).filter(Boolean);
}

export function heroIdeas(channel: Channel): { at: number; items: HeroIdea[] } | null {
  const h = (channel.style as any)?.hero_ideas;
  return h && Array.isArray(h.items) ? h : null;
}

export async function refreshHeroIdeas(channel: Channel, run: Run, force = false) {
  const cur = heroIdeas(channel);
  if (!force && cur && Date.now() - cur.at < EVERY_MS) return;
  const got: Record<string, string[]> = {};
  const tries: [string, () => Promise<string[]>][] = [
    ['Google Trends (US searches today)', () => rssTitles('https://trends.google.com/trending/rss?geo=US', 30)],
    ['Google News top stories', () => rssTitles('https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en', 30)],
    ['YouTube most popular (US)', youtubeChart],
  ];
  for (const [label, f] of tries) {
    try { const t = await f(); if (t.length) got[label] = t; } catch (e) { await run.log(`Trending names: ${label} unavailable (${e instanceof Error ? e.message : e})`, 'warn'); }
  }
  if (!Object.keys(got).length) return;
  const today = new Date().toISOString().slice(0, 10);
  const out = await askJSON<{ items: HeroIdea[] }>(
    `Today is ${today}. These are what people in the US are searching, reading and watching right now:\n\n${Object.entries(got).map(([k, v]) => `${k}:\n${v.map((x) => `- ${x}`).join('\n')}`).join('\n\n')}\n\n` +
    `Our channel "${channel.name}" makes satisfying crusher simulations: one glowing ball gets a name in a tagline under the arena, e.g. "This green ball is Goku", "This green ball is Jensen Huang", and in team videos the colours get names (Lakers vs Celtics). ` +
    `From the list above, pick 12-16 NAMES that are trending right now and would be fun on a ball that dodges a crusher: people, characters, teams, brands, memes, games, shows. Each must make sense to most viewers today (if a news story made someone famous this week, use them; e.g. "Mateo O. Algo" style meme names only if they are clearly trending). ` +
    `Rules: no politicians or political figures, no victims of tragedies, crimes or disasters, no deaths, nothing sexual or hateful, no private people, no minors. Keep each name short (max 20 characters, how people say it). ` +
    `Add 3-4 evergreen names people always argue about (e.g. Prime Messi, Goku, LeBron) marked kind "evergreen". For each: kind (news, sports, anime, gaming, music, show, meme, brand, evergreen) and why (one short line: why it's trending).`,
    { type: 'object', properties: { items: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, kind: { type: 'string' }, why: { type: 'string' } }, required: ['name', 'kind', 'why'] } } }, required: ['items'] },
    undefined, 2000, { channelId: channel.id, agent: 'scout' },
  );
  const items = cleanJson(out.items ?? []).map((i) => ({ name: cut(String(i.name).trim(), 20), kind: cut(String(i.kind), 12), why: cut(String(i.why), 120) })).filter((i) => i.name).slice(0, 16);
  if (!items.length) return;
  const { data } = await db.from('channels').select('style').eq('id', channel.id).single();
  await db.from('channels').update({ style: { ...((data as any)?.style ?? {}), hero_ideas: { at: Date.now(), items } } }).eq('id', channel.id);
  (channel.style as any).hero_ideas = { at: Date.now(), items };
  await run.log(`Trending names for taglines: ${items.map((i) => i.name).join(', ')}`, 'info', { items, sources: Object.keys(got) });
}
