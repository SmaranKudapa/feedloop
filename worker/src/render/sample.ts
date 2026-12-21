// npm run render:sample [template]  -> renders a demo video to ./out/sample-<template>/
import { resolveStats } from '../data/countries.js';
import { renderSim } from './render.js';
import type { SimSpec, Template } from './types.js';

const C = (code: string, label: string, color = '#888888') => ({ code, label, color });
const samples = {
  stat_arena: {
    template: 'stat_arena', seed: 5, durationSec: 40,
    hook: 'Biggest country *wins*?',
    competitors: [C('br', 'Brazil'), C('ru', 'Russia'), C('in', 'India'), C('jp', 'Japan'), C('it', 'Italy'), C('ca', 'Canada'), C('ng', 'Nigeria'), C('ch', 'Switzerland'), C('mx', 'Mexico'), C('kr', 'S. Korea'), C('au', 'Australia'), C('gb', 'UK')],
    palette: { bg: '#0d1117', fg: '#f0f3f6', accent: '#ffd166' },
    twist: { kind: 'none', atSec: 0, banner: '' },
    stat: { key: 'area', label: 'Land area', source: '', effect: 'size' },
    params: {}, endCard: 'Which country did you pick?', sound: { scale: 'pentatonic', root: 60 },
  },
  elimination_race: {
    template: 'elimination_race', seed: 9, durationSec: 45,
    hook: 'Which flag finishes *first*?',
    competitors: [C('us', 'USA'), C('br', 'Brazil'), C('fr', 'France'), C('de', 'Germany'), C('jp', 'Japan'), C('in', 'India'), C('mx', 'Mexico'), C('es', 'Spain'), C('kr', 'S. Korea'), C('ar', 'Argentina')],
    palette: { bg: '#0f0f16', fg: '#eef0f5', accent: '#4cc9f0' },
    twist: { kind: 'none', atSec: 0, banner: '' },
    params: {}, endCard: 'Did your country make the podium?', sound: { scale: 'pentatonic', root: 64 },
  },
  note_staircase: {
    template: 'note_staircase', seed: 1, durationSec: 30,
    hook: 'Name this *song*',
    competitors: [], melody: 'jingle_bells',
    palette: { bg: '#0b1020', fg: '#f4f6ff', accent: '#ff6b6b' },
    twist: { kind: 'none', atSec: 0, banner: '' },
    params: {}, endCard: 'Did you get it in time?', sound: { scale: 'major', root: 60 },
  },
  fit_outline: {
    template: 'fit_outline', seed: 4, durationSec: 22,
    hook: 'Which *country* is this?',
    competitors: [C('it', 'Italy', '#2a9d8f')], outline: { country: 'it' }, pieces: 11,
    palette: { bg: '#1a120c', fg: '#fff7ec', accent: '#ffd166' },
    twist: { kind: 'none', atSec: 0, banner: '' },
    params: { grid: 28 }, endCard: 'Guessed it before the end?', sound: { scale: 'major', root: 55 },
  },
  string_battle: {
    template: 'string_battle', seed: 12, durationSec: 32,
    hook: '1 *underdog* vs 5 giants. Who survives?',
    competitors: [C('pe', 'Peru', '#ff3b5c'), C('us', 'USA', '#4cc9f0'), C('fr', 'France', '#b388ff'), C('de', 'Germany', '#ffd166'), C('gb', 'UK', '#06d6a0'), C('it', 'Italy', '#ff9f1c')],
    palette: { bg: '#090a14', fg: '#f1f2fa', accent: '#ff3bd4' },
    twist: { kind: 'none', atSec: 0, banner: '' },
    params: {}, endCard: 'Which country did you pick?', sound: { scale: 'pentatonic', root: 62 },
  },
  ring_escape: {
    template: 'ring_escape', seed: 7, durationSec: 45,
    hook: 'Which ball breaks the *MOST* rings?',
    competitors: [{ label: 'Red', color: '#ff4d6d' }, { label: 'Blue', color: '#4cc9f0' }, { label: 'Gold', color: '#ffd166' }],
    palette: { bg: '#0b0b14', fg: '#f5f5f7', accent: '#b388ff' },
    twist: { kind: 'none', atSec: 0, banner: '' },
    params: { rings: 9, gapDeg: 46, spin: 1.2, speed: 650, growth: 0.15 },
    endCard: 'Who did you pick? Comment below', sound: { scale: 'pentatonic', root: 64 },
  },
  battle_royale: {
    template: 'battle_royale', seed: 21, durationSec: 40,
    hook: 'Planets fight. *Last one standing* wins.',
    competitors: [
      { label: 'Mars', color: '#ff6b35' }, { label: 'Earth', color: '#3a86ff' }, { label: 'Venus', color: '#ffbe0b' },
      { label: 'Neptune', color: '#4361ee' }, { label: 'Saturn', color: '#e9c46a' }, { label: 'Pluto', color: '#c77dff' },
    ],
    palette: { bg: '#0a0f1e', fg: '#e8ecf8', accent: '#00f5d4' },
    twist: { kind: 'none', atSec: 0, banner: '' },
    params: { speed: 620, hp: 200 },
    endCard: 'Called it? Comment your pick', sound: { scale: 'minor', root: 57 },
  },
  growth_bounce: {
    template: 'growth_bounce', seed: 3, durationSec: 40,
    hook: 'It grows *every* bounce. How many to fill it?',
    competitors: [{ label: 'Ball', color: '#06d6a0' }],
    palette: { bg: '#101014', fg: '#fafafa', accent: '#06d6a0' },
    twist: { kind: 'none', atSec: 0, banner: '' },
    params: { growth: 7, speed: 900 },
    endCard: 'Did you guess right?', sound: { scale: 'major', root: 60 },
  },
  territory_war: {
    template: 'territory_war', seed: 11, durationSec: 32,
    hook: 'Cats vs Dogs vs Birds: who takes the *whole* map?',
    competitors: [{ label: 'Cats', color: '#f72585' }, { label: 'Dogs', color: '#4cc9f0' }, { label: 'Birds', color: '#ffd60a' }],
    palette: { bg: '#0d0d12', fg: '#f1f1f1', accent: '#f72585' },
    twist: { kind: 'none', atSec: 0, banner: '' },
    params: { grid: 24, speed: 900 },
    endCard: 'Team Cats, Dogs or Birds?', sound: { scale: 'pentatonic', root: 67 },
  },
  // Fun Sims creative formats (no competitors, no countries)
  picture_drop: {
    template: 'picture_drop', seed: 3, durationSec: 26, hook: 'Guess the *picture* before the jar fills',
    competitors: [], custom: { picture: 'octopus' },
    palette: { bg: '#0b0d16', fg: '#f2f4fb', accent: '#ffd166' }, twist: { kind: 'none', atSec: 0, banner: '' },
    params: {}, endCard: 'How fast did you get it?', sound: { scale: 'pentatonic', root: 62 },
  },
  escape_multiply: {
    template: 'escape_multiply', seed: 8, durationSec: 40, hook: 'Every escape = *2 more balls*',
    competitors: [], custom: { rings: 24, perEscape: 2 }, melody: 'korobeiniki',
    palette: { bg: '#090a12', fg: '#f2f4fb', accent: '#4cc9f0' }, twist: { kind: 'none', atSec: 0, banner: '' },
    params: {}, endCard: 'How many balls did you guess?', sound: { scale: 'pentatonic', root: 64 },
  },
  melody_web: {
    template: 'melody_web', seed: 2, durationSec: 20, hook: 'Name the *song* before the art is done',
    competitors: [], melody: 'fur_elise',
    palette: { bg: '#0a0a12', fg: '#f2f4fb', accent: '#ff6bd6' }, twist: { kind: 'none', atSec: 0, banner: '' },
    params: {}, endCard: 'Did you name it in time?', sound: { scale: 'major', root: 60 },
  },
  sync_wave: {
    template: 'sync_wave', seed: 1, durationSec: 32, hook: 'Wait for them to *line up* again',
    competitors: [], custom: { balls: 20, minLaps: 12 },
    palette: { bg: '#090b12', fg: '#f2f4fb', accent: '#7cf29c' }, twist: { kind: 'none', atSec: 0, banner: '' },
    params: {}, endCard: 'Did you watch till 100%?', sound: { scale: 'pentatonic', root: 62 },
  },
  // Crush Labs (no competitors; nothing drawn above the arena; the hook is the title idea)
  ...crushSample('cog_crusher', 'How many balls until the cog *fits*?'),
  ...crushSample('iris_crusher', 'How many closes until it *explodes*?'),
  ...crushSample('scoop_crusher', 'Can any ball dodge the *scoops*?'),
  ...crushSample('hydraulic_press', 'Will one ball survive the *press*?'),
  ...crushSample('beat_blocks', 'One ball. Turn the *sound* on.'),
  ...crushSample('bracket_pistons', 'Trapped in the box = *crushed*'),
  ...crushSample('hook_trap', 'How long can *Prime Messi* dodge?', { hero: 'Prime Messi', heroColor: '#39ff7a', tagline: 'This green ball is Prime Messi' }),
  ...crushSample('team_crush', 'Goku or Vegeta: who takes over?', { machine: 'beat_blocks' }, [{ label: 'Goku', color: '#ffb627' }, { label: 'Vegeta', color: '#3d8bff' }]),
  ...crushSample('crusher_gauntlet', '100 balls vs 8 crushers. How many survive?'),
  ...crushSample('smash_through', 'How many hits to break out?'),
  ...crushSample('last_color_standing', 'Pick a colour: who survives?', { machine: 'hydraulic_press' }, [{ label: 'Red', color: '#ff3b5c' }, { label: 'Blue', color: '#3d8bff' }, { label: 'Gold', color: '#ffb627' }, { label: 'Green', color: '#2fdc85' }]),
};

function crushSample(id: Template, hook: string, custom: Record<string, unknown> = {}, competitors: SimSpec['competitors'] = []): Partial<Record<Template, SimSpec>> {
  return { [id]: { template: id, seed: 5, durationSec: 32, hook, competitors, custom, palette: { bg: '#07080d', fg: '#f4f6ff', accent: '#6bceff' }, twist: { kind: 'none', atSec: 0, banner: '' }, params: {}, endCard: 'Guess the number before it explodes', sound: { scale: 'pentatonic', root: 60 } } };
}

const which = (process.argv[2] as Template) || 'ring_escape';
const t0 = Date.now();
const CRUSH_BRAND = { name: 'Crush Labs', catchphrase: '', primary: '#3d77ff', secondary: '#6bceff', intro: true, mascot: { enabled: false, name: 'Crusher', color: '#3d77ff' } };
const BRAND = { name: 'Fun Sims', catchphrase: 'You pick. Physics decides.', primary: '#ffc93c', secondary: '#ff6b6b', intro: true, mascot: { enabled: true, name: 'Pip', color: '#ffc93c' } };
const spec = { ...(samples as Record<string, SimSpec>)[which], brand: which.includes('crush') || ['hydraulic_press', 'beat_blocks', 'bracket_pistons', 'hook_trap', 'last_color_standing', 'smash_through', 'crusher_gauntlet'].includes(which) ? CRUSH_BRAND : BRAND };
resolveStats(spec.competitors, spec.stat).then(({ competitors, stat }) => renderSim({ ...spec, competitors, stat }, `out/sample-${which}`, { onProgress: (p) => process.stdout.write(`\r${which}: ${p}%  `) })
  ).then((r) => console.log(`\n${r.videoPath}  ${r.durationSec.toFixed(1)}s  winner=${r.winner}  qa=${JSON.stringify(r.qa.map((q) => [q.key, +q.value.toFixed(3)]))}  (${((Date.now() - t0) / 1000).toFixed(0)}s to render)`))
  .catch((e) => { console.error(e); process.exit(1); });
