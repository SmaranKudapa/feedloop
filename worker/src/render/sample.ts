// npm run render:sample [template]  -> renders a demo video to ./out/sample-<template>/
import { renderSim } from './render.js';
import type { SimSpec, Template } from './types.js';

const samples: Record<Template, SimSpec> = {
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
renderSim(samples[which], `out/sample-${which}`, { onProgress: (p) => process.stdout.write(`\r${which}: ${p}%  `) })
  .then((r) => console.log(`\n${r.videoPath}  ${r.durationSec.toFixed(1)}s  winner=${r.winner}  (${((Date.now() - t0) / 1000).toFixed(0)}s to render)`))
  .catch((e) => { console.error(e); process.exit(1); });
