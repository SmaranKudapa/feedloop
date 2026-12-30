import type { FormatInfo } from './types';

/** Mirror of the worker's format registry (worker/src/formats). The worker also upserts this into the
 *  `formats` table on boot, so new formats show up here without a dashboard deploy. */
export const FORMATS: FormatInfo[] = [
  { id: 'stat_arena', family: 'physics-sim', label: 'Data showdown', pitch: 'Real things sized by a real stat fight it out. Viewers pick a side.', tags: ['v1'] },
  { id: 'note_staircase', family: 'physics-sim', label: 'Name that tune', pitch: 'A ball plays a famous melody one note per step. Guess the song.', tags: ['v1'] },
  { id: 'fit_outline', family: 'physics-sim', label: 'Will it fit?', pitch: 'Pieces drop into a country outline. Guess the country.', tags: ['v1'] },
  { id: 'elimination_race', family: 'physics-sim', label: 'Elimination race', pitch: 'Named marbles race; the last one out each round is eliminated.', tags: ['v1'] },
  { id: 'string_battle', family: 'physics-sim', label: 'String battle', pitch: 'Flag balls tied to the arena by strings cut each other loose. Last one holding on wins.', tags: ['v1'] },
  { id: 'picture_drop', family: 'physics-sim', label: 'Hidden picture', pitch: 'Balls pour into a jar and form a hidden picture as it fills. Guess it before it is full.', tags: ['v1'] },
  { id: 'escape_multiply', family: 'physics-sim', label: 'Escape & multiply', pitch: 'Balls slip out through spinning rings; every escape breaks the ring and adds more balls.', tags: ['v1'] },
  { id: 'melody_web', family: 'physics-sim', label: 'Song string art', pitch: 'A ball darts around a ring in the rhythm of a famous song, weaving string art. Name the song.', tags: ['v1'] },
  { id: 'sync_wave', family: 'physics-sim', label: 'Line them up', pitch: 'Balls orbit at different speeds, make waves, then all line up at the same moment.', tags: ['v1'] },
  { id: 'crusher_gauntlet', family: 'crush-sim', label: 'Crusher gauntlet', pitch: '100 balls drop through a shaft of crushers, one gate at a time. How many make it?', tags: ['v1', 'crush', 'concept'] },
  { id: 'smash_through', family: 'crush-sim', label: 'Smash through', pitch: 'One steel ball smashes down through rows of blocks; gold blocks add a ball.', tags: ['v1', 'crush', 'concept'] },
  { id: 'cog_crusher', family: 'crush-sim', label: 'Cog crusher', pitch: 'A cog rolls inside a ring gear crushing balls; every crush makes the cog bigger.', tags: ['v1', 'crush'] },
  { id: 'iris_crusher', family: 'crush-sim', label: 'Iris crusher', pitch: 'Bars close like a camera iris and crush everything inside.', tags: ['v1', 'crush'] },
  { id: 'scoop_crusher', family: 'crush-sim', label: 'Scoop crusher', pitch: 'Curved arms spin around a gear and fling balls into the rim.', tags: ['v1', 'crush'] },
  { id: 'hydraulic_press', family: 'crush-sim', label: 'Hydraulic press', pitch: 'Two plates slide in and press together.', tags: ['v1', 'crush'] },
  { id: 'beat_blocks', family: 'crush-sim', label: 'Beat blocks', pitch: 'Blocks on spokes slam shut on every beat.', tags: ['v1', 'crush'] },
  { id: 'bracket_pistons', family: 'crush-sim', label: 'Bracket pistons', pitch: 'Two bracket pistons slam into a box in the middle.', tags: ['v1', 'crush'] },
  { id: 'hook_trap', family: 'crush-sim', label: 'Hook trap', pitch: 'Two L-bars close into a box and squeeze it shut.', tags: ['v1', 'crush'] },
  { id: 'cog_float', family: 'crush-sim', label: 'Floating cog', pitch: 'The cog and ring gear with no gravity.', tags: ['v1', 'crush'] },
  { id: 'team_crush', family: 'crush-sim', label: 'Team crush', pitch: 'Teams multiply in their own colour; most balls when it explodes wins.', tags: ['v1', 'crush'] },
  { id: 'math_duel', family: 'math-duel', label: 'Math duel', pitch: '1v1: two math balls fight with abilities based on what they do in math.', tags: ['v1', 'math'] },
  { id: 'math_boss', family: 'math-duel', label: 'Boss fight', pitch: 'One big boss ball takes on 2-3 challengers at once.', tags: ['v1', 'math'] },
  { id: 'math_ffa', family: 'math-duel', label: 'Free-for-all', pitch: '3-4 math balls, everyone for themselves.', tags: ['v1', 'math'] },
  { id: 'math_tournament', family: 'math-duel', label: 'Tournament', pitch: 'An 8-ball bracket, one match per video.', tags: ['v1', 'math'] },
  { id: 'last_color_standing', family: 'crush-sim', label: 'Last color standing', pitch: 'Starts packed with colours; nothing multiplies; last colour left wins.', tags: ['v1', 'crush'] },
  { id: 'clip_clutch', family: 'clips', label: 'Clutch clip', pitch: 'A win, escape or save that almost didn\'t happen.', tags: ['v1', 'clips'] },
  { id: 'clip_fail', family: 'clips', label: 'Fail clip', pitch: 'It was going well, until it wasn\'t.', tags: ['v1', 'clips'] },
  { id: 'clip_wild', family: 'clips', label: 'Wild moment', pitch: 'Something nobody expected: chaos, a glitch, a big reaction.', tags: ['v1', 'clips'] },
  { id: 'clip_cut', family: 'clips', label: 'Perfectly cut', pitch: 'It cuts off in the middle of the scream.', tags: ['v1', 'clips'] },
  { id: 'toon_tv', family: 'toon', label: 'Comic TV episode', pitch: 'Flipping through TV channels from other dimensions: three absurd worlds where the impossible is completely normal, each a different kind of show.', tags: ['v1', 'toon'] },
  { id: 'katha_film', family: 'katha', label: 'Katha film', pitch: 'One old tale as a fast, wordless one-minute film: grand poses, a moving camera, drawn sounds, impact frames and South Indian drums.', tags: ['v1', 'katha'] },
  { id: 'moo_news', family: 'news', label: 'Moo News episode', pitch: 'A true story that sounds impossible, from the news or from history, told as a skit, then revealed as true.', tags: ['v1', 'news'] },
  { id: 'battle_royale', family: 'physics-sim', label: 'Battle royale', pitch: 'Balls bump and lose health until one is left.', tags: ['legacy'] },
  { id: 'ring_escape', family: 'physics-sim', label: 'Ring escape', pitch: 'Balls break out of spinning rings.', tags: ['legacy'] },
  { id: 'growth_bounce', family: 'physics-sim', label: 'Growth bounce', pitch: 'A ball grows every bounce until it fills the arena.', tags: ['legacy'] },
  { id: 'territory_war', family: 'physics-sim', label: 'Territory war', pitch: 'Teams paint the map by bouncing.', tags: ['legacy'] },
];
export const DEFAULT_FORMATS = FORMATS.filter((f) => f.tags.includes('v1') && f.family === 'physics-sim').map((f) => f.id);
export const formatLabel = (id?: string, list: FormatInfo[] = FORMATS) => list.find((f) => f.id === id)?.label ?? (id ? id.replace(/_/g, ' ') : 'Video');
