import 'server-only';
import { cache } from 'react';
import { connection } from 'next/server';
import { db, isDemo, must } from './db';
import { demo } from './demo';
import { FORMATS } from './formats';
import type { AgentRun, Channel } from './types';

/** Saved by the worker every run (worker/src/changelog.ts) in worker_state `changelog`. */
export interface Changelog {
  synced_at?: string;
  code: { sha: string; at: string; title: string; body: string; files: string[] }[];
  rules: { sha: string; at: string; channel_id: string; added: string[]; removed: string[] }[];
}
export type ChangeKind = 'code' | 'agents' | 'rules';
export interface Change {
  id: string; kind: ChangeKind; at: string; title: string; body: string;
  shared: boolean; // a change to the code every channel runs on, not just this one
  parts: string[]; // which parts of the backend it touched, in plain words
  added: string[]; removed: string[];
  url: string | null;
}

/** Files that belong to one family of videos only. A new family's files count as shared until they're listed here. */
const FAMILY_FILES: [string, RegExp][] = [
  ['ithihasa', /^worker\/(src\/ithihasa\/|ithihasa\/|scripts\/ithihasa-)/],
  ['studio', /^(worker\/(src\/(studio\/|render\/studio\/)|scripts\/roblox\/)|docs\/studio-)/],
  ['toon', /^worker\/(src\/(toon\/|render\/toon\/)|scripts\/toon\/)/],
  ['katha', /^worker\/(src\/(katha\/|render\/katha\/)|scripts\/katha_|assets\/katha\/)/],
  ['news', /^worker\/(src\/(news\/|render\/news\/)|scripts\/tts_(news|moo)|assets\/news\/)/],
  ['story', /^worker\/(src\/(render\/story|story)\/|scripts\/|assets\/(voices|fonts)\/)/],
  ['clips', /^worker\/src\/(clips\/|render\/clip\.)/],
  ['crush-sim', /^worker\/src\/(render\/crush-|formats\/examples\/(crusher|scene)\.)/],
  ['math-duel', /^worker\/src\/(render\/math-|math\/)/],
  ['physics-sim', /^worker\/src\/(render\/(string-battle|creative|melodies|sims|formats)\.|data\/countries\.)/],
];
/** Touched along with almost any engine change, so they say nothing about whose change it is. */
const COMPANION = /^(worker\/(src\/(formats\/(index|api|sim-registry)|families|render\/(types|sample|from-spec))\.ts|package|\.)|supabase\/|\.github\/)/;
const FAMILY_NAMES: [string, RegExp][] = [
  ['ithihasa', /\bithihasa\b/i],
  ['studio', /\b(one million studios|roblox studio skits?)\b/i],
  ['toon', /\b(comic tv|interdimensional comics)\b/i],
  ['katha', /\bkatha films?\b/i],
  ['story', /\bguru tales\b/i], ['news', /\bmoo news\b/i], ['crush-sim', /\bcrush(er)? labs\b/i], ['math-duel', /\bmath war\b/i], ['physics-sim', /\bfun sims\b/i],
];

const familyOf = (c: Pick<Channel, 'style'>) => (c.style as { format_family?: string } | null)?.format_family ?? null;

/** Whose change is it? The channel or format its title names, else the engine files it touched, else everyone's. */
function ownersOf(c: Changelog['code'][number], channels: Pick<Channel, 'id' | 'name' | 'style'>[]): Set<string> | null {
  const title = c.title.replace(/\([^)]*\)/g, ' '); // "(off for Guru Tales)" is an aside, not whose change it is
  const low = title.toLowerCase();
  const prefixes = low.split(':')[0].split(/\s*[+,]\s*/).map((s) => s.trim());
  const families = new Set(FAMILY_NAMES.filter(([, re]) => re.test(title)).map(([f]) => f));
  for (const f of FORMATS) {
    const label = f.label.toLowerCase();
    if (low.includes(':') && prefixes.includes(label) || low.includes(`${label} format`)) families.add(f.family);
  }
  const ids = new Set(channels.filter((ch) => low.includes(ch.name.toLowerCase())).map((ch) => ch.id));
  if (!families.size && !ids.size) {
    for (const file of c.files) {
      if (COMPANION.test(file)) continue;
      const fam = FAMILY_FILES.find(([, re]) => re.test(file))?.[0];
      if (!fam) return null;
      families.add(fam);
    }
    if (!families.size) return null;
  }
  for (const ch of channels) if (families.has(familyOf(ch) ?? '')) ids.add(ch.id);
  return ids;
}

const PARTS: [string, RegExp][] = [
  ['Voice', /story\/voice|worker\/scripts\/|assets\/voices/],
  ['Video engine', /src\/render\/|src\/formats\/examples|src\/story\/|src\/math\/|assets\/fonts|src\/data\//],
  ['Formats', /src\/formats\/|src\/families/],
  ['Scout', /agents\/(scout|trends|screen-cast)|src\/monid/],
  ['Ideator', /agents\/(ideator|variety|taglines)/],
  ['Format Lab', /agents\/(inventor|themes)/],
  ['Strategist', /agents\/strategist|src\/scoring/],
  ['Reviewer', /agents\/reviewer|src\/lessons/],
  ['Posting', /agents\/(publisher|schedule)|src\/(platforms|series)/],
  ['Stats', /agents\/analyst/],
  ['Alerts', /src\/(alerts|health)/],
  ['Storage', /src\/cleanup/],
  ['Agent instructions', /src\/instructions/],
  ['Database', /^supabase\//],
];
const partsOf = (files: string[]) => {
  const hit = new Set(files.map((f) => PARTS.find(([, re]) => re.test(f))?.[0]).filter((p): p is string => !!p));
  const list = PARTS.map(([p]) => p).filter((p) => hit.has(p));
  return list.length ? list : ['Worker'];
};

/** Commit messages are wrapped at ~80 characters; join those lines, but keep paragraphs and lists. */
const reflow = (s: string) => s.replace(/([^\n])\n(?!\n|\s*[-*•]|\s*\d+[.)])/g, '$1 ');

/** What the agents changed by themselves: Format Lab runs that ended in a new, fixed or retired format. */
function fromRun(r: Pick<AgentRun, 'id' | 'summary' | 'started_at' | 'finished_at'>): Change | null {
  const s = r.summary ?? '';
  const base = { id: r.id, kind: 'agents' as const, at: r.finished_at ?? r.started_at, shared: false, parts: ['Formats'], added: [], removed: [], url: null };
  let m = s.match(/^New format [“"](.+?)[”"] ([\s\S]*)$/);
  if (m) return { ...base, title: `New format invented: ${m[1]}`, body: `It ${m[2]}` };
  m = s.match(/^Fixed (.+?) \(try \d+\): ([\s\S]*)$/);
  if (m) return { ...base, title: `${m[1]}: the agents fixed its video engine`, body: m[2] };
  if (s.startsWith('Retired:')) return { ...base, title: 'Format retired: its video engine couldn’t be fixed', body: s.replace(/^Retired:\s*/, '') };
  return null;
}

/** Every change behind each channel, newest first. Loaded once per page view. */
export const getChanges = cache(async (): Promise<{ syncedAt: string | null; of: (channelId: string) => Change[] }> => {
  await connection();
  let log: Changelog, runs: AgentRun[], channels: Pick<Channel, 'id' | 'name' | 'style'>[];
  if (isDemo) {
    const s = demo();
    log = s.changelog; channels = s.channels;
    runs = s.runs.filter((r) => r.agent === 'inventor' && r.status === 'succeeded');
  } else {
    const [state, r, ch] = await Promise.all([
      db().from('worker_state').select('value').eq('key', 'changelog').maybeSingle(),
      db().from('agent_runs').select('id,channel_id,summary,started_at,finished_at').eq('agent', 'inventor').eq('status', 'succeeded')
        .or('summary.like.New format*,summary.like.Fixed*,summary.like.Retired*').order('started_at', { ascending: false }).limit(300),
      db().from('channels').select('id,name,style'),
    ]);
    const v = (must(state) as { value?: Partial<Changelog> } | null)?.value;
    log = { synced_at: v?.synced_at, code: v?.code ?? [], rules: v?.rules ?? [] };
    runs = must(r) as AgentRun[]; channels = must(ch) as Channel[];
  }
  const repo = process.env.GITHUB_REPO || 'SmaranKudapa/feedloop';
  const code = log.code.map((c) => {
    const pr = c.title.match(/\s*\(#(\d+)\)$/);
    const owners = ownersOf(c, channels);
    const change: Change = {
      id: c.sha, kind: 'code', at: c.at, title: pr ? c.title.slice(0, pr.index) : c.title, body: reflow(c.body), shared: !owners, parts: partsOf(c.files), added: [], removed: [],
      url: pr ? `https://github.com/${repo}/pull/${pr[1]}` : `https://github.com/${repo}/commit/${c.sha}`,
    };
    return { owners, change };
  });
  return {
    syncedAt: log.synced_at ?? null,
    of: (id) => [
      ...code.filter((c) => !c.owners || c.owners.has(id)).map((c) => c.change),
      ...log.rules.filter((r) => r.channel_id === id && (r.added.length || r.removed.length)).map((r): Change => ({
        id: r.sha, kind: 'rules', at: r.at, title: 'Channel instructions changed', body: '', shared: false, parts: ['Agent instructions'], added: r.added, removed: r.removed, url: null,
      })),
      ...runs.filter((r) => r.channel_id === id).map(fromRun).filter((c): c is Change => !!c),
    ].sort((a, b) => +new Date(b.at) - +new Date(a.at)),
  };
});
