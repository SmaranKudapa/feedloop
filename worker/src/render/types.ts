export type Template = 'ring_escape' | 'battle_royale' | 'growth_bounce' | 'territory_war';
export type TwistKind = 'none' | 'gravity_flip' | 'speed_up' | 'shrink_arena' | 'split' | 'chaos';

export interface Competitor {
  label: string;
  color: string; // hex
}

/** Everything the renderer needs. Produced by the ideator agent (or by hand). */
export interface SimSpec {
  template: Template;
  seed: number;
  durationSec: number; // hard cap; most sims end on their own
  hook: string; // big question at the top, shown from frame 0
  subtext?: string; // small line under the hook
  competitors: Competitor[]; // 1-8
  palette: { bg: string; fg: string; accent: string };
  twist: { kind: TwistKind; atSec: number; banner: string };
  params: {
    rings?: number; // ring_escape
    gapDeg?: number; // ring_escape
    spin?: number; // ring rotation speed, rad/s
    gravity?: number; // px/s^2
    speed?: number; // initial speed px/s
    growth?: number; // px per bounce (growth_bounce / ring_escape)
    hp?: number; // battle_royale
    grid?: number; // territory_war cells per side
    power?: number; // territory_war: captures before bouncing
    ballsPerTeam?: number; // territory_war
  };
  endCard: string; // e.g. "Who did you pick? Comment below"
  sound: { scale: 'major' | 'minor' | 'pentatonic' | 'blues'; root: number }; // root = MIDI note
}

export interface SoundEvent {
  t: number; // seconds
  kind: 'bounce' | 'break' | 'death' | 'flip' | 'twist' | 'win';
  strength: number; // 0..1
}
