import { db, Run, type Channel, type Post } from '../db.js';
import { askJSON } from '../llm.js';
import { briefing, loadVault, syncRefs, vaultNiche } from '../vault.js';
import { country, shortName, STATS } from '../data/countries.js';
import { MELODIES } from '../render/melodies.js';
import type { SimSpec, Template, TwistKind } from '../render/types.js';

const TEMPLATES = `
ring_escape   - balls bounce inside concentric spinning rings, each with a gap; slipping through a gap shatters that ring.
                1 competitor = "can it escape?"; 2-4 = "which breaks the most rings?". params: rings 6-14, gapDeg 30-60,
                spin 0.6-2.0, speed 500-800, growth 0-0.6 (ball grows per bounce). Lasts ~20-40s.
battle_royale - 3-8 labeled balls bump each other; every hit removes HP (shown inside the ball); last one standing wins.
                params: hp 120-260 (higher = longer, 200 is ~25s with 6 balls), speed 500-750, gravity 0-600.
growth_bounce - 1-3 balls grow a little on every wall bounce until the circle is full. "How many bounces to fill it?"
                params: growth 4-10 (lower = longer), speed 700-1000, gravity 900-1600. Lasts ~15-30s.
territory_war - 2-4 teams own colored territory on a grid; each team's balls capture enemy cells. Ends at durationSec,
                winner = most territory. params: grid 18-32, speed 800-1100, power 2-5 (captures before bouncing),
                ballsPerTeam 1-3. Use durationSec 25-35.
--- v1 strategy formats (prefer these; see the vault decision) ---
stat_arena    - DATA SHOWDOWN. 4-30 countries as flag balls on a shrinking platform; each one's SIZE (and mass) is a real stat;
                everyone dashes at rivals (small = quick, big = heavy); fall off = out; last one on wins. Needs competitors with
                "code" (ISO 3166 alpha-2) and stat.key in: ${Object.keys(STATS).join(', ')} (values are fetched for you - never invent numbers).
                Lasts ~20-35s. Upsets happen; say so in the hook.
elimination_race - DATA SHOWDOWN / PICK YOUR SIDE. 6-16 flag marbles race down a long obstacle track (pegs, spinners, funnels,
                bumpers); first to the bottom wins, podium on the end card. Optional stat makes marble size real. ~20-30s.
note_staircase - NAME THAT TUNE. A marble bounces down glowing steps, each step = the next note, in the song's real rhythm.
                Set melody to one of: ${Object.keys(MELODIES).map((k) => `${k} (${MELODIES[k].title}${MELODIES[k].season ? ', ' + MELODIES[k].season : ''})`).join('; ')}.
                The title/caption/hook must NOT reveal the song. competitors: []. Length = the song.
fit_outline   - WILL IT FIT. Wooden pieces slide into a hole shaped like a country; last piece decides it; end card reveals the
                country + flag. outline.country = ISO alpha-2 of a country with a recognisable shape (it, jp, us, br, in, au, gb, fr,
                es, mx, ca, cl, ar, gr, eg, za, kr, ph, nz, no...). competitors = [{label: country name, code, color}]. pieces 8-14,
                params.grid 22-30. The hook asks which country it is; never name it before the end. ~18-24s.
Twist kinds (fires once at twist.atSec, banner text shown big): gravity_flip, speed_up, shrink_arena (ring_escape: rings
reverse), split (every ball clones itself), chaos (random shove + sideways gravity), none.`;

const RULES = `Rendering rules:
- 1080x1920 vertical. hook: max 9 words, the question/stakes viewers must stay for; wrap 1-3 words in *asterisks* to color them.
- For country formats use real country names (short form, max 12 chars) and correct ISO codes; never logos or brands.
- competitor labels: max 10 characters, vivid distinct hex colors that pop on a dark bg. Labels can be anything relevant
  (teams, countries, foods, trends, memes of the week) - this is where trends and the channel twist come in.
- palette: dark bg (#0a-#1a range), light fg, one bright accent.
- twist.atSec should land at ~35-45% of the expected length so viewers who stay get a payoff; banner max 3 words.
- endCard: short comment-bait CTA. sound.root: MIDI 55-72. durationSec is a hard cap (max 55).
- Never spoil the answer (song name, country, winner) in hook, title or caption.
- caption: 1-2 punchy lines, no hashtags. hashtags: 4-6 including #simulation and #satisfying.`;

const specSchema = {
  type: 'object',
  properties: {
    template: { type: 'string', enum: ['stat_arena', 'elimination_race', 'note_staircase', 'fit_outline', 'ring_escape', 'battle_royale', 'growth_bounce', 'territory_war'] },
    durationSec: { type: 'number' },
    hook: { type: 'string' },
    subtext: { type: 'string' },
    competitors: { type: 'array', items: { type: 'object', properties: { label: { type: 'string' }, color: { type: 'string' }, code: { type: 'string', description: 'ISO 3166-1 alpha-2 for countries' }, stat: { type: 'number', description: 'only for stat.key=custom, from the owner brief' } }, required: ['label', 'color'] } },
    stat: { type: 'object', properties: { key: { type: 'string', enum: [...Object.keys(STATS), 'custom'] }, label: { type: 'string' }, unit: { type: 'string' }, source: { type: 'string' } }, required: ['key'] },
    melody: { type: 'string', enum: Object.keys(MELODIES) },
    outline: { type: 'object', properties: { country: { type: 'string' } } },
    pieces: { type: 'number' },
    palette: { type: 'object', properties: { bg: { type: 'string' }, fg: { type: 'string' }, accent: { type: 'string' } }, required: ['bg', 'fg', 'accent'] },
    twist: { type: 'object', properties: { kind: { type: 'string', enum: ['none', 'gravity_flip', 'speed_up', 'shrink_arena', 'split', 'chaos'] }, atSec: { type: 'number' }, banner: { type: 'string' } }, required: ['kind', 'atSec', 'banner'] },
    params: { type: 'object', properties: { rings: { type: 'number' }, gapDeg: { type: 'number' }, spin: { type: 'number' }, gravity: { type: 'number' }, speed: { type: 'number' }, growth: { type: 'number' }, hp: { type: 'number' }, grid: { type: 'number' }, power: { type: 'number' }, ballsPerTeam: { type: 'number' } } },
    endCard: { type: 'string' },
    sound: { type: 'object', properties: { scale: { type: 'string', enum: ['major', 'minor', 'pentatonic', 'blues'] }, root: { type: 'number' } }, required: ['scale', 'root'] },
  },
  required: ['template', 'durationSec', 'hook', 'competitors', 'palette', 'twist', 'params', 'endCard', 'sound'],
};

const ideaSchema = {
  type: 'object',
  properties: {
    ideas: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Platform title, max 70 chars' },
          concept: { type: 'string' },
          why_viral: { type: 'string', description: 'Which references/trends/past results this builds on and why it should travel' },
          predicted_score: { type: 'number', description: '0-100 predicted viral potential, be calibrated' },
          caption: { type: 'string' },
          hashtags: { type: 'array', items: { type: 'string' } },
          voiceover: { type: 'string', description: 'Optional one-line spoken hook, max 12 words' },
          spec: specSchema,
        },
        required: ['title', 'concept', 'why_viral', 'predicted_score', 'caption', 'hashtags', 'spec'],
      },
    },
  },
  required: ['ideas'],
};

export interface Idea {
  title: string; concept: string; why_viral: string; predicted_score: number;
  caption: string; hashtags: string[]; voiceover?: string; spec: Omit<SimSpec, 'seed'>;
}

async function context(channel: Channel) {
  const [{ data: refs }, { data: past }] = await Promise.all([
    db.from('refs').select('source,platform,url,title,notes,views,velocity,score,pinned').eq('channel_id', channel.id).eq('active', true)
      .order('pinned', { ascending: false }).order('score', { ascending: false, nullsFirst: false }).limit(40),
    db.from('posts').select('id,title,hook,spec,origin,status,publications(platform,views,likes,comments,shares)')
      .eq('channel_id', channel.id).in('status', ['published', 'scheduled', 'awaiting_approval']).order('created_at', { ascending: false }).limit(20),
  ]);
  const userRefs = (refs ?? []).filter((r: any) => r.source === 'user' || r.pinned);
  const agentRefs = (refs ?? []).filter((r: any) => r.source === 'agent' && !r.pinned).slice(0, 20);
  const fmtRef = (r: any) => `- "${r.title ?? r.url}" ${r.views ? `${Number(r.views).toLocaleString()} views` : ''} ${r.velocity ? `${r.velocity}/hr` : ''} ${r.score ? `score ${r.score}` : ''}${r.notes ? `\n  owner's note: ${r.notes}` : ''}`;
  const fmtPast = (p: any) => {
    const views = (p.publications ?? []).reduce((m: number, x: any) => m + (x.views ?? 0), 0);
    return `- [${p.spec?.template ?? '?'}] "${p.title}" -> ${p.status === 'published' ? `${views.toLocaleString()} views` : p.status}`;
  };
  return `CHANNEL: ${channel.name}\nNICHE: ${channel.niche}\nTWIST (what makes us different from every other sim channel): ${channel.twist || '(not set yet - invent a strong one and apply it)'}

REFERENCES THE OWNER ADDED (highest priority - learn from these):
${userRefs.map(fmtRef).join('\n') || '(none)'}

TRENDING NOW (found by the scout, ranked by viral-potential score):
${agentRefs.map(fmtRef).join('\n') || '(none yet)'}

OUR RECENT POSTS (avoid repeating; double down on what got views):
${(past ?? []).map(fmtPast).join('\n') || '(no posts yet)'}`;
}

function clamp(n: unknown, lo: number, hi: number, d: number) {
  const x = Number(n);
  return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d;
}

/** Make the model's spec safe to render no matter what it returned. */
export function sanitize(spec: any, seed: number): SimSpec {
  const templates: Template[] = ['stat_arena', 'elimination_race', 'note_staircase', 'fit_outline', 'ring_escape', 'battle_royale', 'growth_bounce', 'territory_war'];
  const template: Template = templates.includes(spec.template) ? spec.template : 'stat_arena';
  const maxComp = ({ territory_war: 4, growth_bounce: 3, ring_escape: 4, battle_royale: 8, stat_arena: 30, elimination_race: 16, note_staircase: 0, fit_outline: 1 } as Record<Template, number>)[template];
  const minComp = ({ battle_royale: 2, territory_war: 2, stat_arena: 3, elimination_race: 3, note_staircase: 0, fit_outline: 1, ring_escape: 1, growth_bounce: 1 } as Record<Template, number>)[template];
  const hex = (c: unknown, d: string) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : d);
  const fallback = ['#ff4d6d', '#4cc9f0', '#ffd166', '#06d6a0', '#b388ff', '#ff9f1c', '#f72585', '#90e0ef'];
  const countryFormat = template === 'stat_arena' || template === 'elimination_race' || template === 'fit_outline';
  let comps = (Array.isArray(spec.competitors) ? spec.competitors : [])
    .map((c: any, i: number) => {
      const wc = typeof c?.code === 'string' ? country(c.code) : undefined;
      return { label: String(c?.label || (wc ? shortName(wc.cca2) : '') || `#${i + 1}`).slice(0, 14), color: hex(c?.color, fallback[i % fallback.length]), code: wc ? wc.cca2.toLowerCase() : undefined, stat: typeof c?.stat === 'number' ? c.stat : undefined };
    })
    .filter((c: any) => !countryFormat || c.code)
    .slice(0, maxComp);
  if (template === 'fit_outline') {
    const wc = country(String(spec.outline?.country ?? comps[0]?.code ?? 'it')) ?? country('it')!;
    comps = [{ label: shortName(wc.cca2).slice(0, 14), color: '#2a9d8f', code: wc.cca2.toLowerCase(), stat: undefined }];
  }
  if (countryFormat && comps.length < minComp) {
    for (const code of ['us', 'br', 'in', 'jp', 'de', 'fr', 'mx', 'ng']) if (comps.length < minComp && !comps.some((c: any) => c.code === code)) comps.push({ label: shortName(code), color: '#888888', code, stat: undefined });
  }
  while (comps.length < minComp) comps.push({ label: `#${comps.length + 1}`, color: fallback[comps.length % fallback.length], code: undefined, stat: undefined });
  const statKey = String(spec.stat?.key ?? '');
  const stat = (template === 'stat_arena' || template === 'elimination_race') && (STATS[statKey] || (statKey === 'custom' && comps.every((c: any) => typeof c.stat === 'number')))
    ? { key: statKey, label: String(spec.stat?.label ?? STATS[statKey]?.label ?? 'Value'), unit: spec.stat?.unit ? String(spec.stat.unit) : undefined, source: String(spec.stat?.source ?? 'owner brief'), effect: 'size' as const }
    : template === 'stat_arena' ? { key: 'area', label: 'Land area', source: '', effect: 'size' as const } : undefined;
  const kinds: TwistKind[] = ['none', 'gravity_flip', 'speed_up', 'shrink_arena', 'split', 'chaos'];
  const p = spec.params ?? {};
  const durationSec = clamp(spec.durationSec, 12, 55, 35);
  return {
    template, seed, durationSec,
    hook: String(spec.hook ?? 'Who wins?').slice(0, 80),
    subtext: spec.subtext ? String(spec.subtext).slice(0, 50) : undefined,
    competitors: comps,
    palette: { bg: hex(spec.palette?.bg, '#0b0b14'), fg: hex(spec.palette?.fg, '#f5f5f7'), accent: hex(spec.palette?.accent, '#b388ff') },
    twist: {
      kind: kinds.includes(spec.twist?.kind) ? spec.twist.kind : 'none',
      atSec: clamp(spec.twist?.atSec, 3, durationSec - 3, 10),
      banner: String(spec.twist?.banner ?? '').slice(0, 24),
    },
    params: {
      rings: clamp(p.rings, 4, 16, 10), gapDeg: clamp(p.gapDeg, 25, 70, 42), spin: clamp(p.spin, 0.3, 2.5, 1.1),
      gravity: p.gravity === undefined ? undefined : clamp(p.gravity, -1600, 1600, 0),
      speed: clamp(p.speed, 300, 1200, template === 'territory_war' ? 950 : 650),
      growth: clamp(p.growth, 0, 12, template === 'growth_bounce' ? 6 : 0),
      hp: clamp(p.hp, 60, 400, 200), grid: Math.round(clamp(p.grid, 14, 36, 24)),
      power: Math.round(clamp(p.power, 1, 6, 3)), ballsPerTeam: Math.round(clamp(p.ballsPerTeam, 1, 3, 2)),
    },
    stat,
    melody: template === 'note_staircase' ? (MELODIES[spec.melody] ? spec.melody : 'ode_to_joy') : undefined,
    outline: template === 'fit_outline' ? { country: comps[0].code! } : undefined,
    pieces: template === 'fit_outline' ? Math.round(clamp(spec.pieces, 6, 16, 11)) : undefined,
    endCard: String(spec.endCard ?? 'Who did you pick? Comment below').slice(0, 44),
    sound: { scale: ['major', 'minor', 'pentatonic', 'blues'].includes(spec.sound?.scale) ? spec.sound.scale : 'pentatonic', root: Math.round(clamp(spec.sound?.root, 50, 76, 62)) },
  };
}

/** Comes up with the next video. If the post has your own prompt, that prompt is the brief. */
export async function ideate(channel: Channel, post: Post): Promise<{ idea: Idea; spec: SimSpec }> {
  const run = await Run.start('ideator', channel.id, post.id, post.origin === 'user' ? `Working from your prompt: "${post.prompt}"` : 'Brainstorming the next video from trends and past results');
  try {
    const vault = await loadVault(vaultNiche(channel)).catch(async (e) => { await run.log(`Vault unavailable: ${e.message}`, 'warn'); return []; });
    if (vault.length) { await run.log(`Read ${vault.length} vault notes`); void syncRefs(channel, vault).catch(() => {}); }
    const ctx = `${briefing(vault)}\n\n${await context(channel)}`;
    const brief = post.origin === 'user'
      ? `The channel owner wrote this brief for the next video. Follow it faithfully; only fill in what it leaves open:\n"""${post.prompt}"""\nReturn 1 idea.`
      : `Come up with 3 different video ideas, each using the template that fits it best. Lean on the trend data and our own best performers, apply the channel twist, and avoid repeating our recent posts. Rank honestly with predicted_score.`;
    const out = await askJSON<{ ideas: Idea[] }>(
      `${ctx}\n\nAVAILABLE SIMULATION TEMPLATES:${TEMPLATES}\n\n${RULES}\n\nTASK: ${brief}`,
      ideaSchema,
      'You are the creative director of a faceless short-form channel on TikTok, YouTube Shorts and Instagram Reels. You follow the strategy in the vault. You know what makes viewers stop scrolling (a clear question in the first second), stay (stakes, a mid-video twist) and comment (picking a side). Be specific and original.',
      8000,
    );
    if (!out.ideas?.length) throw new Error('No ideas returned');
    const idea = [...out.ideas].sort((a, b) => (b.predicted_score ?? 0) - (a.predicted_score ?? 0))[0];
    const spec = sanitize(idea.spec, Math.floor(Math.random() * 1e9));
    if (out.ideas.length > 1) await run.log(`Considered: ${out.ideas.map((i) => `"${i.title}" (${i.predicted_score})`).join(', ')}`);
    await run.ok(`Picked "${idea.title}" - ${spec.template}, predicted ${idea.predicted_score}/100. ${idea.why_viral}`);
    return { idea, spec };
  } catch (e) {
    await run.fail(e);
    throw e;
  }
}
