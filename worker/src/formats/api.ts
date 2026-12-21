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
import { AR, AY, CrushSim, gear, HOUSE, rod, steelCap, steelPath } from '../render/crush-core.js';
import { CRUSH_ENGINES } from '../render/crush-machines.js';
import { CrushScene, SCENE_ENGINES } from '../render/crush-scene.js';
import { EscapeMultiply, MelodyWeb, PictureDrop, SyncWave } from '../render/creative.js';

const builtins = { stat_arena: StatArena, elimination_race: EliminationRace, note_staircase: NoteStaircase, fit_outline: FitOutline, string_battle: StringBattle, ring_escape: RingEscape, battle_royale: BattleRoyale, growth_bounce: GrowthBounce, territory_war: TerritoryWar, picture_drop: PictureDrop, escape_multiply: EscapeMultiply, melody_web: MelodyWeb, sync_wave: SyncWave, ...CRUSH_ENGINES, ...SCENE_ENGINES };

export const api = { Sim, Rng, W, H, CX, CY, R, TAU: Math.PI * 2, hexA, planck, flagBall, flagImage, statRadii, textFit, MELODIES, toMidi, builtins, leaderboardOutro, leaderboardTicks, countryOutline,
  // Crush Labs: subclass CrushSim and only move steel parts (see CRUSH_CONTRACT in agents/inventor.ts)
  // Crush Labs concepts: subclass CrushScene for a new idea in the house look (see SCENE_CONTRACT there)
  CrushScene, CrushSim, AR, AY, HOUSE, steelCap, steelPath, rod, gear };
export type FormatApi = typeof api;
