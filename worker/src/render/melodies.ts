// Public-domain melodies only (all composed/published well before 1929, or ruled public domain).
// Each note: [pitch, beats]. 'R' = rest. Beats are quarter notes.
export interface Melody { title: string; credit: string; bpm: number; notes: [string, number][]; season?: string }

const q = 1, h = 2, e = 0.5, dq = 1.5, w = 4;

export const MELODIES: Record<string, Melody> = {
  ode_to_joy: {
    title: 'Ode to Joy', credit: 'Beethoven, 1824', bpm: 132,
    notes: [['E4', q], ['E4', q], ['F4', q], ['G4', q], ['G4', q], ['F4', q], ['E4', q], ['D4', q], ['C4', q], ['C4', q], ['D4', q], ['E4', q], ['E4', dq], ['D4', e], ['D4', h],
      ['E4', q], ['E4', q], ['F4', q], ['G4', q], ['G4', q], ['F4', q], ['E4', q], ['D4', q], ['C4', q], ['C4', q], ['D4', q], ['E4', q], ['D4', dq], ['C4', e], ['C4', h]],
  },
  jingle_bells: {
    title: 'Jingle Bells', credit: 'James Lord Pierpont, 1857', bpm: 168, season: 'december',
    notes: [['E4', q], ['E4', q], ['E4', h], ['E4', q], ['E4', q], ['E4', h], ['E4', q], ['G4', q], ['C4', dq], ['D4', e], ['E4', w],
      ['F4', q], ['F4', q], ['F4', dq], ['F4', e], ['F4', q], ['E4', q], ['E4', q], ['E4', e], ['E4', e], ['E4', q], ['D4', q], ['D4', q], ['E4', q], ['D4', h], ['G4', h],
      ['E4', q], ['E4', q], ['E4', h], ['E4', q], ['E4', q], ['E4', h], ['E4', q], ['G4', q], ['C4', dq], ['D4', e], ['E4', w],
      ['F4', q], ['F4', q], ['F4', dq], ['F4', e], ['F4', q], ['E4', q], ['E4', q], ['E4', e], ['E4', e], ['G4', q], ['G4', q], ['F4', q], ['D4', q], ['C4', w]],
  },
  twinkle: {
    title: 'Twinkle, Twinkle, Little Star', credit: 'Traditional (Mozart variations, 1781)', bpm: 120,
    notes: [['C4', q], ['C4', q], ['G4', q], ['G4', q], ['A4', q], ['A4', q], ['G4', h], ['F4', q], ['F4', q], ['E4', q], ['E4', q], ['D4', q], ['D4', q], ['C4', h],
      ['G4', q], ['G4', q], ['F4', q], ['F4', q], ['E4', q], ['E4', q], ['D4', h], ['G4', q], ['G4', q], ['F4', q], ['F4', q], ['E4', q], ['E4', q], ['D4', h],
      ['C4', q], ['C4', q], ['G4', q], ['G4', q], ['A4', q], ['A4', q], ['G4', h], ['F4', q], ['F4', q], ['E4', q], ['E4', q], ['D4', q], ['D4', q], ['C4', h]],
  },
  fur_elise: {
    title: 'Für Elise', credit: 'Beethoven, 1810', bpm: 132,
    notes: [['E5', e], ['D#5', e], ['E5', e], ['D#5', e], ['E5', e], ['B4', e], ['D5', e], ['C5', e], ['A4', dq], ['C4', e], ['E4', e], ['A4', e], ['B4', dq],
      ['E4', e], ['G#4', e], ['B4', e], ['C5', dq], ['E4', e], ['E5', e], ['D#5', e], ['E5', e], ['D#5', e], ['E5', e], ['B4', e], ['D5', e], ['C5', e], ['A4', dq],
      ['C4', e], ['E4', e], ['A4', e], ['B4', dq], ['E4', e], ['C5', e], ['B4', e], ['A4', h]],
  },
  korobeiniki: {
    title: 'Korobeiniki (the Tetris theme)', credit: 'Russian folk song, 1861', bpm: 150,
    notes: [['E5', q], ['B4', e], ['C5', e], ['D5', q], ['C5', e], ['B4', e], ['A4', q], ['A4', e], ['C5', e], ['E5', q], ['D5', e], ['C5', e],
      ['B4', dq], ['C5', e], ['D5', q], ['E5', q], ['C5', q], ['A4', q], ['A4', h],
      ['R', e], ['D5', q], ['F5', e], ['A5', q], ['G5', e], ['F5', e], ['E5', dq], ['C5', e], ['E5', q], ['D5', e], ['C5', e],
      ['B4', q], ['B4', e], ['C5', e], ['D5', q], ['E5', q], ['C5', q], ['A4', q], ['A4', h]],
  },
  mountain_king: {
    title: 'In the Hall of the Mountain King', credit: 'Grieg, 1875', bpm: 120,
    notes: [['B3', e], ['C#4', e], ['D4', e], ['E4', e], ['F#4', e], ['D4', e], ['F#4', q], ['F4', e], ['C#4', e], ['F4', q], ['E4', e], ['C4', e], ['E4', q],
      ['B3', e], ['C#4', e], ['D4', e], ['E4', e], ['F#4', e], ['D4', e], ['F#4', e], ['B4', e], ['A4', e], ['F#4', e], ['D4', e], ['F#4', e], ['A4', h]],
  },
  happy_birthday: {
    title: 'Happy Birthday to You', credit: 'Hill sisters, 1893 (public domain)', bpm: 110,
    notes: [['G4', 0.75], ['G4', 0.25], ['A4', q], ['G4', q], ['C5', q], ['B4', h], ['G4', 0.75], ['G4', 0.25], ['A4', q], ['G4', q], ['D5', q], ['C5', h],
      ['G4', 0.75], ['G4', 0.25], ['G5', q], ['E5', q], ['C5', q], ['B4', q], ['A4', h], ['F5', 0.75], ['F5', 0.25], ['E5', q], ['C5', q], ['D5', q], ['C5', h]],
  },
  merry_christmas: {
    title: 'We Wish You a Merry Christmas', credit: 'English carol, 16th c.', bpm: 150, season: 'december',
    notes: [['D4', q], ['G4', q], ['G4', e], ['A4', e], ['G4', e], ['F#4', e], ['E4', q], ['E4', q], ['E4', q], ['A4', q], ['A4', e], ['B4', e], ['A4', e], ['G4', e],
      ['F#4', q], ['D4', q], ['D4', q], ['B4', q], ['B4', e], ['C5', e], ['B4', e], ['A4', e], ['G4', q], ['E4', q], ['D4', e], ['D4', e], ['E4', q], ['A4', q], ['F#4', q], ['G4', h]],
  },
  deck_the_halls: {
    title: 'Deck the Halls', credit: 'Welsh carol, 16th c.', bpm: 140, season: 'december',
    notes: [['G4', dq], ['F4', e], ['E4', q], ['D4', q], ['C4', q], ['D4', q], ['E4', q], ['C4', q], ['D4', e], ['E4', e], ['F4', e], ['D4', e], ['E4', dq], ['D4', e], ['C4', q], ['B3', q], ['C4', h],
      ['G4', dq], ['F4', e], ['E4', q], ['D4', q], ['C4', q], ['D4', q], ['E4', q], ['C4', q], ['D4', e], ['E4', e], ['F4', e], ['D4', e], ['E4', dq], ['D4', e], ['C4', q], ['B3', q], ['C4', h]],
  },
  frere_jacques: {
    title: 'Frère Jacques', credit: 'French folk song, 18th c.', bpm: 130,
    notes: [['C4', q], ['D4', q], ['E4', q], ['C4', q], ['C4', q], ['D4', q], ['E4', q], ['C4', q], ['E4', q], ['F4', q], ['G4', h], ['E4', q], ['F4', q], ['G4', h],
      ['G4', e], ['A4', e], ['G4', e], ['F4', e], ['E4', q], ['C4', q], ['G4', e], ['A4', e], ['G4', e], ['F4', e], ['E4', q], ['C4', q], ['C4', q], ['G3', q], ['C4', h], ['C4', q], ['G3', q], ['C4', h]],
  },
  mary_lamb: {
    title: 'Mary Had a Little Lamb', credit: 'Traditional, 1830', bpm: 120,
    notes: [['E4', q], ['D4', q], ['C4', q], ['D4', q], ['E4', q], ['E4', q], ['E4', h], ['D4', q], ['D4', q], ['D4', h], ['E4', q], ['G4', q], ['G4', h],
      ['E4', q], ['D4', q], ['C4', q], ['D4', q], ['E4', q], ['E4', q], ['E4', q], ['E4', q], ['D4', q], ['D4', q], ['E4', q], ['D4', q], ['C4', w]],
  },
};

const NAMES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function toMidi(n: string): number | null {
  if (n === 'R') return null;
  const m = n.match(/^([A-G])(#|b)?(\d)$/);
  if (!m) return null;
  return 12 * (Number(m[3]) + 1) + NAMES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
