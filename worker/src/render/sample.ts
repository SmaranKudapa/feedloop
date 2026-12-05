// npm run render:sample [template]  -> renders a demo video to ./out/sample-<template>/
import { resolveStats } from '../data/countries.js';
import { renderSim } from './render.js';
import type { SimSpec, Template } from './types.js';

const C = (code: string, label: string, color = '#888888') => ({ code, label, color });
const samples: Record<Template, SimSpec> = {
  stat_arena: {
    template: 'stat_arena', seed: 5, durationSec: 40,
    hook: 'Every country is sized by its *real* land area. Who stays on?',
    subtext: 'Small = fast. Big = heavy.',
    competitors: [C('br', 'Brazil'), C('ru', 'Russia'), C('in', 'India'), C('jp', 'Japan'), C('it', 'Italy'), C('ca', 'Canada'), C('ng', 'Nigeria'), C('ch', 'Switzerland'), C('mx', 'Mexico'), C('kr', 'S. Korea'), C('au', 'Australia'), C('gb', 'UK')],
    palette: { bg: '#0d1117', fg: '#f0f3f6', accent: '#ffd166' },
    twist: { kind: 'shrink_arena', atSec: 12, banner: 'Platform shrinks!' },
    stat: { key: 'area', label: 'Land area', source: '', effect: 'size' },
    params: {}, endCard: 'Which country did you pick?', sound: { scale: 'pentatonic', root: 60 },
  },
  elimination_race: {
    template: 'elimination_race', seed: 9, durationSec: 45,
    hook: '10 countries. One track. Who reaches the *bottom* first?',
    competitors: [C('us', 'USA'), C('br', 'Brazil'), C('fr', 'France'), C('de', 'Germany'), C('jp', 'Japan'), C('in', 'India'), C('mx', 'Mexico'), C('es', 'Spain'), C('kr', 'S. Korea'), C('ar', 'Argentina')],
    palette: { bg: '#0f0f16', fg: '#eef0f5', accent: '#4cc9f0' },
    twist: { kind: 'speed_up', atSec: 14, banner: 'Spinners x2!' },
    params: {}, endCard: 'Did your country make the podium?', sound: { scale: 'pentatonic', root: 64 },
  },
  note_staircase: {
    template: 'note_staircase', seed: 1, durationSec: 30,
    hook: 'Which song is this? Guess *before* the end', subtext: 'Every step is one note',
    competitors: [], melody: 'jingle_bells',
    palette: { bg: '#0b1020', fg: '#f4f6ff', accent: '#ff6b6b' },
    twist: { kind: 'none', atSec: 10, banner: '' },
    params: {}, endCard: 'Did you get it in time?', sound: { scale: 'major', root: 60 },
  },
  fit_outline: {
    template: 'fit_outline', seed: 4, durationSec: 22,
    hook: 'Which country is this hole? Will the *last* piece fit?',
    competitors: [C('it', 'Italy', '#2a9d8f')], outline: { country: 'it' }, pieces: 11,
    palette: { bg: '#1a120c', fg: '#fff7ec', accent: '#ffd166' },
    twist: { kind: 'none', atSec: 10, banner: '' },
    params: { grid: 28 }, endCard: 'Guessed it before the end?', sound: { scale: 'major', root: 55 },
  },
  ring_escape: {
    template: 'ring_escape', seed: 7, durationSec: 45,
    hook: 'Which ball breaks the *MOST* rings?', subtext: 'Pick one before it starts',
    competitors: [{ label: 'Red', color: '#ff4d6d' }, { label: 'Blue', color: '#4cc9f0' }, { label: 'Gold', color: '#ffd166' }],
    palette: { bg: '#0b0b14', fg: '#f5f5f7', accent: '#b388ff' },
    twist: { kind: 'shrink_arena', atSec: 9, banner: 'Rings reverse!' },
    params: { rings: 9, gapDeg: 46, spin: 1.2, speed: 650, growth: 0.15 },
    endCard: 'Who did you pick? Comment below', sound: { scale: 'pentatonic', root: 64 },
  },
  battle_royale: {
    template: 'battle_royale', seed: 21, durationSec: 40,
    hook: 'Planets fight. *Last one standing* wins.', subtext: 'The arena shrinks at 9s',
    competitors: [
      { label: 'Mars', color: '#ff6b35' }, { label: 'Earth', color: '#3a86ff' }, { label: 'Venus', color: '#ffbe0b' },
      { label: 'Neptune', color: '#4361ee' }, { label: 'Saturn', color: '#e9c46a' }, { label: 'Pluto', color: '#c77dff' },
    ],
    palette: { bg: '#0a0f1e', fg: '#e8ecf8', accent: '#00f5d4' },
    twist: { kind: 'shrink_arena', atSec: 9, banner: 'Arena shrinks!' },
    params: { speed: 620, hp: 200 },
    endCard: 'Called it? Comment your pick', sound: { scale: 'minor', root: 57 },
  },
  growth_bounce: {
    template: 'growth_bounce', seed: 3, durationSec: 40,
    hook: 'It grows *every* bounce. How many to fill it?', subtext: 'Guess in the comments',
    competitors: [{ label: 'Ball', color: '#06d6a0' }],
    palette: { bg: '#101014', fg: '#fafafa', accent: '#06d6a0' },
    twist: { kind: 'speed_up', atSec: 12, banner: 'Speed x1.5' },
    params: { growth: 7, speed: 900 },
    endCard: 'Did you guess right?', sound: { scale: 'major', root: 60 },
  },
  territory_war: {
    template: 'territory_war', seed: 11, durationSec: 32,
    hook: 'Cats vs Dogs vs Birds: who takes the *whole* map?',
    competitors: [{ label: 'Cats', color: '#f72585' }, { label: 'Dogs', color: '#4cc9f0' }, { label: 'Birds', color: '#ffd60a' }],
    palette: { bg: '#0d0d12', fg: '#f1f1f1', accent: '#f72585' },
    twist: { kind: 'split', atSec: 14, banner: 'Everyone splits!' },
    params: { grid: 24, speed: 900 },
    endCard: 'Team Cats, Dogs or Birds?', sound: { scale: 'pentatonic', root: 67 },
  },
};

const which = (process.argv[2] as Template) || 'ring_escape';
const t0 = Date.now();
const BRAND = { name: 'Fun Sims', catchphrase: 'You pick. Physics decides.', primary: '#ffc93c', secondary: '#ff6b6b', intro: true, mascot: { enabled: true, name: 'Pip', color: '#ffc93c' } };
const LINES: Partial<Record<Template, SimSpec['mascotLines']>> = {
  stat_arena: { start: 'Pick a country!', twist: 'It\'s shrinking!', end: 'Did you call it?' },
  note_staircase: { start: 'Guess the song!', end: 'Got it?' },
  fit_outline: { start: 'Which country?', end: 'Knew it!' },
  elimination_race: { start: 'Pick a marble!', twist: 'Faster!', end: 'Podium?' },
};
const spec = { ...samples[which], brand: BRAND, mascotLines: LINES[which] };
resolveStats(spec.competitors, spec.stat).then(({ competitors, stat }) => renderSim({ ...spec, competitors, stat }, `out/sample-${which}`, { onProgress: (p) => process.stdout.write(`\r${which}: ${p}%  `) })
  ).then((r) => console.log(`\n${r.videoPath}  ${r.durationSec.toFixed(1)}s  winner=${r.winner}  (${((Date.now() - t0) / 1000).toFixed(0)}s to render)`))
  .catch((e) => { console.error(e); process.exit(1); });
