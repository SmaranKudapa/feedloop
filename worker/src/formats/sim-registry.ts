import { EliminationRace, FitOutline, NoteStaircase, StatArena } from '../render/formats.js';
import { BattleRoyale, GrowthBounce, RingEscape, Sim, TerritoryWar } from '../render/sims.js';
import { StringBattle } from '../render/string-battle.js';
import { CRUSH_ENGINES, makeCrush } from '../render/crush-machines.js';
import { makeScene, SCENE_ENGINES } from '../render/crush-scene.js';
import { MODE_OF } from '../render/crush-core.js';
import type { SimSpec } from '../render/types.js';
import { makeMath } from '../render/math-duel.js';
import { EscapeMultiply, MelodyWeb, PictureDrop, SyncWave } from '../render/creative.js';

export function createSim(spec: SimSpec): Sim {
  switch (spec.template) {
    case 'stat_arena': return new StatArena(spec);
    case 'elimination_race': return new EliminationRace(spec);
    case 'note_staircase': return new NoteStaircase(spec);
    case 'fit_outline': return new FitOutline(spec);
    case 'string_battle': return new StringBattle(spec);
    case 'ring_escape': return new RingEscape(spec);
    case 'battle_royale': return new BattleRoyale(spec);
    case 'growth_bounce': return new GrowthBounce(spec);
    case 'territory_war': return new TerritoryWar(spec);
    case 'picture_drop': return new PictureDrop(spec);
    case 'escape_multiply': return new EscapeMultiply(spec);
    case 'melody_web': return new MelodyWeb(spec);
    case 'sync_wave': return new SyncWave(spec);
    case 'math_duel': case 'math_boss': case 'math_ffa': case 'math_tournament': return makeMath(spec);
    default:
      if (CRUSH_ENGINES[spec.template] || MODE_OF[spec.template]) return makeCrush(spec);
      if (SCENE_ENGINES[spec.template]) return makeScene(spec);
      throw new Error(`Unknown template ${(spec as SimSpec).template}`);
  }
}
