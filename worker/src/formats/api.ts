/**
 * Everything an AI-written format may use. Generated renderers receive this object instead of
 * importing modules, so they run in the sandbox with no access to the rest of the worker.
 * `builtins` lets a self-repair patch (formats/engine-repair.ts) subclass a built-in engine and
 * override only the methods it fixes; the patch still runs in the sandbox, never in the worker.
 */
import planck from 'planck';
import { BattleRoyale, CX, CY, GrowthBounce, H, hexA, R, RingEscape, Rng, Sim, TerritoryWar, W } from '../render/sims.js';
import { EliminationRace, FitOutline, flagBall, leaderboardOutro, leaderboardTicks, NoteStaircase, StatArena, statRadii, textFit } from '../render/formats.js';
import { StringBattle } from '../render/string-battle.js';
import { countryOutline, flagImage } from '../render/assets.js';
import { MELODIES, toMidi } from '../render/melodies.js';

const builtins = { stat_arena: StatArena, elimination_race: EliminationRace, note_staircase: NoteStaircase, fit_outline: FitOutline, string_battle: StringBattle, ring_escape: RingEscape, battle_royale: BattleRoyale, growth_bounce: GrowthBounce, territory_war: TerritoryWar };

export const api = { Sim, Rng, W, H, CX, CY, R, TAU: Math.PI * 2, hexA, planck, flagBall, flagImage, statRadii, textFit, MELODIES, toMidi, builtins, leaderboardOutro, leaderboardTicks, countryOutline };
export type FormatApi = typeof api;
