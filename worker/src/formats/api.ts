/**
 * Everything an AI-written format may use. Generated renderers receive this object instead of
 * importing modules, so they run in the sandbox with no access to the rest of the worker.
 */
import planck from 'planck';
import { CX, CY, H, hexA, R, Rng, Sim, W } from '../render/sims.js';
import { flagBall, statRadii, textFit } from '../render/formats.js';
import { flagImage } from '../render/assets.js';
import { MELODIES, toMidi } from '../render/melodies.js';

export const api = { Sim, Rng, W, H, CX, CY, R, TAU: Math.PI * 2, hexA, planck, flagBall, flagImage, statRadii, textFit, MELODIES, toMidi };
export type FormatApi = typeof api;
