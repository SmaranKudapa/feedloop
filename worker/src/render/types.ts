export type Template = 'ring_escape' | 'battle_royale' | 'growth_bounce' | 'territory_war'
  | 'stat_arena' | 'elimination_race' | 'note_staircase' | 'fit_outline' | 'string_battle'
  | 'cog_crusher' | 'iris_crusher' | 'scoop_crusher' | 'hydraulic_press' | 'beat_blocks' | 'bracket_pistons' | 'hook_trap'
  | 'crusher_gauntlet' | 'smash_through'
  | 'team_crush' | 'last_color_standing' | 'cog_float'
  | 'picture_drop' | 'escape_multiply' | 'melody_web' | 'sync_wave';
export type TwistKind = 'none' | 'gravity_flip' | 'speed_up' | 'shrink_arena' | 'split' | 'chaos';

export interface Competitor {
  label: string;
  color: string; // hex
  code?: string; // ISO 3166-1 alpha-2 -> draws the country flag
  stat?: number; // real value that drives the physics (filled in by the data step)
  statText?: string; // formatted value for the end card, e.g. "8,515,767 km²"
}

/** What a video carries for its channel (worker/src/brand.ts, from channels.style.video): optional jingle and host mascot. */
export interface Brand {
  name: string;
  handle?: string;
  catchphrase: string;
  primary: string;
  secondary: string;
  intro: boolean;
  music?: boolean; // false = no background music (sound effects stay); a channel setting (style.video.music)
  mascot: { enabled: boolean; name: string; color: string };
}

export interface StatInfo {
  key: string; // 'area' | 'population' | 'borders' | 'languages' | 'gdp' | 'custom'
  label: string; // "Land area"
  unit?: string;
  source: string; // shown on the end card
  effect: 'size' | 'mass'; // what the stat controls
}

/** Everything the renderer needs. Produced by the ideator agent (or by hand). */
export interface SimSpec {
  template: Template | (string & {}); // a built-in id or an invented format's id
  seed: number;
  durationSec: number; // hard cap; most sims end on their own
  hook: string; // big question at the top, shown from frame 0
  subtext?: string; // unused: videos keep text to the hook, a short twist word and the answer
  custom?: Record<string, unknown>; // knobs specific to an invented format (its guide says which)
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
  stat?: StatInfo; // data formats
  melody?: string; // note_staircase / melody_web / escape_multiply: key into the melody library
  outline?: { country: string }; // fit_outline: ISO alpha-2 of the shape to fill
  pieces?: number; // fit_outline
  brand?: Brand;
  mascotLines?: { start?: string; twist?: string; end?: string };
  endCard: string; // e.g. "Who did you pick? Comment below"
  ending?: string; // which version of the format's ending this was rendered with (see ENDING_VERSION)
  sound: { scale: 'major' | 'minor' | 'pentatonic' | 'blues'; root: number }; // root = MIDI note
}

export interface SoundEvent {
  t: number; // seconds
  kind: 'bounce' | 'break' | 'death' | 'flip' | 'twist' | 'win' | 'note' | 'thunk' | 'jingle' | 'pop' | 'hit' | 'cast'
    | 'drone' | 'bell' | 'whoosh' | 'boom' | 'shimmer'; // Guru Tales: tanpura drone (dur), temple bell, move, impact, divine shimmer
  strength: number; // 0..1
  midi?: number; // 'note' / 'pop': exact pitch to play
  dur?: number; // 'note': seconds
}
