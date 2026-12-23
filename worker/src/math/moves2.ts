import type { Ability, MathBall } from './roster.js';

/**
 * Math War after the restart (owner, Dec 23 2026): every ball has exactly ONE attack, and that attack is what
 * the thing does in math. `what` is the plain-English explanation above the HP bar; `say` is how the ball is
 * named in titles and captions (words, never symbols, so people can search for it).
 * The old two-move roster stays in roster.ts: the season switch (math/season.ts) can go back to it.
 */
type Move = Partial<Ability> & Pick<Ability, 'type' | 'name' | 'what' | 'cd' | 'dmg'>;
export const MOVES2: Record<string, { say: string; move: Move }> = {
  // operators
  plus: { say: 'addition', move: { type: 'shot', name: 'Add one', what: 'every shot is worth 1 more', cd: 1.3, dmg: 2, count: 1, seq: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], hold: true, speed: 750 } },
  minus: { say: 'subtraction', move: { type: 'drain', name: 'Take away', what: 'takes HP away from the enemy', cd: 3.2, dmg: 8, dur: 2 } },
  times: { say: 'multiplication', move: { type: 'shot', name: 'Double', what: 'doubles its shots: 1, 2, 4, 8', cd: 2.2, dmg: 4, count: 1, doubling: true, pattern: 'spread', speed: 700, glyph: '×' } },
  divide: { say: 'division', move: { type: 'shot', name: 'Divide by 2', what: 'every hit cuts HP in half', cd: 4.5, dmg: 6, count: 1, cut: 0.5, size: 16, speed: 800, homing: 0.6, glyph: '÷2' } },
  equals: { say: 'the equals sign', move: { type: 'shot', name: 'Both sides', what: 'hits both sides equally', cd: 2.2, dmg: 6, count: 2, pattern: 'both', speed: 600, size: 12, glyph: '=' } },
  percent: { say: 'percent', move: { type: 'shot', name: '10% off', what: 'takes 10% of the HP you have left', cd: 1.8, dmg: 5, count: 1, cut: 0.1, size: 13, speed: 800, homing: 0.4, glyph: '%' } },
  // functions attack with their own graph
  x_squared: { say: 'x squared', move: { type: 'curve', name: 'Parabola', what: 'attacks with its U-shaped graph', cd: 2.6, dmg: 13, fn: 'parabola', dur: 1.8, width: 16 } },
  x_cubed: { say: 'x cubed', move: { type: 'curve', name: 'Cubic curve', what: 'attacks with its S-shaped graph', cd: 2.6, dmg: 13, fn: 'cubic', dur: 1.8, width: 16 } },
  sqrt: { say: 'the square root', move: { type: 'curve', name: 'Root curve', what: 'attacks with its flattening graph', cd: 2.6, dmg: 13, fn: 'sqrt', dur: 1.8, width: 16 } },
  e_x: { say: 'e to the x', move: { type: 'curve', name: 'Exponential', what: 'attacks with its exploding graph', cd: 2.6, dmg: 14, fn: 'exp', dur: 1.8, width: 16 } },
  ln: { say: 'the natural log', move: { type: 'curve', name: 'Log curve', what: 'attacks with its slow-growing graph', cd: 2.6, dmg: 13, fn: 'log', dur: 1.8, width: 16 } },
  log: { say: 'the logarithm', move: { type: 'curve', name: 'Log curve', what: 'attacks with its slow-growing graph', cd: 2.6, dmg: 13, fn: 'log', dur: 1.8, width: 16 } },
  sin: { say: 'sine', move: { type: 'curve', name: 'Sine wave', what: 'attacks with its wave', cd: 2.6, dmg: 13, fn: 'sin', dur: 1.8, width: 16 } },
  cos: { say: 'cosine', move: { type: 'curve', name: 'Cosine wave', what: 'attacks with its wave', cd: 2.6, dmg: 13, fn: 'cos', dur: 1.8, width: 16 } },
  tan: { say: 'tangent', move: { type: 'curve', name: 'To infinity', what: 'its graph shoots up to infinity', cd: 2.6, dmg: 15, fn: 'tan', dur: 1.6, width: 14 } },
  abs: { say: 'absolute value', move: { type: 'curve', name: 'V graph', what: 'attacks with its V-shaped graph', cd: 2.6, dmg: 13, fn: 'abs', dur: 1.8, width: 18 } },
  reciprocal: { say: '1 over x', move: { type: 'curve', name: 'Hyperbola', what: 'attacks with its two-part graph', cd: 2.6, dmg: 13, fn: 'recip', dur: 1.8, width: 16 } },
  gaussian: { say: 'the bell curve', move: { type: 'curve', name: 'Bell curve', what: 'attacks with its bell-shaped graph', cd: 2.6, dmg: 13, fn: 'gauss', dur: 1.8, width: 18 } },
  step: { say: 'the floor function', move: { type: 'curve', name: 'Staircase', what: 'attacks with its staircase graph', cd: 2.6, dmg: 13, fn: 'step', dur: 1.8, width: 16 } },
  cosh: { say: 'hyperbolic cosine', move: { type: 'curve', name: 'Hanging chain', what: 'attacks with a hanging-chain curve', cd: 2.6, dmg: 13, fn: 'cosh', dur: 1.8, width: 16 } },
  gamma: { say: 'the gamma function', move: { type: 'curve', name: 'Gamma curve', what: 'attacks with its graph', cd: 2.6, dmg: 14, fn: 'gamma', dur: 1.8, width: 16 } },
  laplace: { say: 'the Laplace transform', move: { type: 'curve', name: 'Fading wave', what: 'attacks with a wave that dies out', cd: 2.6, dmg: 13, fn: 'decay', dur: 1.8, width: 16 } },
  fourier: { say: 'the Fourier transform', move: { type: 'curve', name: 'Split to waves', what: 'attacks with 3 sine waves at once', cd: 3, dmg: 10, fn: 'waves', dur: 1.8, width: 10 } },
  phi: { say: 'the golden ratio', move: { type: 'curve', name: 'Golden spiral', what: 'attacks with the golden spiral', cd: 3, dmg: 13, fn: 'spiral', dur: 2, width: 14 } },
  // calculus
  derivative: { say: 'the derivative', move: { type: 'beam', name: 'Tangent line', what: "burns along the enemy's own slope", cd: 3.2, dmg: 8, dur: 1.1, width: 14, aim: 'tangent' } },
  integral: { say: 'the integral', move: { type: 'curve', name: 'Area under', what: 'fills the area under a curve', cd: 3, dmg: 11, fn: 'area', dur: 2, width: 10 } },
  limit: { say: 'the limit', move: { type: 'zone', name: 'Closing in', what: 'gets closer and closer', cd: 3, dmg: 11, on: 'enemy', r: 170, shrink: true, dur: 2.2 } },
  partial: { say: 'the partial derivative', move: { type: 'beam', name: 'One direction', what: 'cuts along one axis at a time', cd: 2.4, dmg: 11, dur: 1, width: 14, aim: 'axis' } },
  nabla: { say: 'the gradient', move: { type: 'shot', name: 'Steepest path', what: 'arrows that steer at the enemy', cd: 2.2, dmg: 5, count: 3, pattern: 'aimed', speed: 700, glyph: '▼', homing: 1 } },
  contour: { say: 'the contour integral', move: { type: 'zone', name: 'Closed loop', what: 'traps the enemy inside a loop', cd: 3.4, dmg: 9, on: 'enemy', r: 135, dur: 2.4, ring: true } },
  delta: { say: 'delta', move: { type: 'teleport', name: 'Point A to B', what: 'jumps from A to B, right through you', cd: 2.6, dmg: 12, mode: 'through' } },
  // numbers and constants
  zero: { say: 'zero', move: { type: 'zone', name: 'Times zero', what: 'wipes out everything around it', cd: 3, dmg: 9, on: 'self', r: 165, dur: 1.8, erase: true } },
  infinity: { say: 'infinity', move: { type: 'orbit', name: 'Endless loop', what: 'two orbs that never stop looping', cd: 6, dmg: 9, count: 2, r: 160, dur: 6, path: 'eight' } },
  pi: { say: 'pi', move: { type: 'orbit', name: 'Full circle', what: '3, 1 and 4 circle around it', cd: 5, dmg: 8, count: 3, r: 110, dur: 4.4, chars: '314' } },
  e: { say: "Euler's number", move: { type: 'shot', name: 'Natural growth', what: 'its shots grow as they fly', cd: 1.9, dmg: 4, count: 2, pattern: 'aimed', speed: 430, size: 9, glyph: 'e', swell: true } },
  i: { say: 'the imaginary number', move: { type: 'rotate', name: 'Quarter turn', what: 'spins the enemy 90° around the graph', cd: 2.8, dmg: 11, deg: 90 } },
  euler_identity: { say: "Euler's identity", move: { type: 'rotate', name: 'Half turn', what: 'spins the enemy 180° around the graph', cd: 3.2, dmg: 12, deg: 180 } },
  sqrt2: { say: 'the square root of 2', move: { type: 'shot', name: 'Endless digits', what: 'fires digits that never repeat', cd: 2.3, dmg: 1.6, count: 6, pattern: 'aimed', speed: 700, seq: [1, 4, 1, 4, 2, 1] } },
  factorial: { say: 'the factorial', move: { type: 'shot', name: 'Factorial burst', what: 'shots worth 1, 2, 6 and 24', cd: 3, dmg: 0.7, count: 4, pattern: 'spread', speed: 650, seq: [1, 2, 6, 24] } },
  prime: { say: 'the prime numbers', move: { type: 'shot', name: 'Primes only', what: 'shots worth 2, 3, 5, 7 and 11', cd: 2.6, dmg: 0.9, count: 5, pattern: 'spread', speed: 650, seq: [2, 3, 5, 7, 11] } },
  mod: { say: 'modulo', move: { type: 'shot', name: 'Wrap around', what: 'its shots exit one side, enter the other', cd: 2, dmg: 5, count: 3, pattern: 'spread', speed: 650, size: 12, wrap: true } },
  gcd: { say: 'the greatest common divisor', move: { type: 'shot', name: 'Boil it down', what: 'shots worth 30, 12 and 6', cd: 2.8, dmg: 0.35, count: 3, pattern: 'aimed', speed: 700, seq: [30, 12, 6] } },
  div_zero: { say: 'dividing by zero', move: { type: 'shot', name: 'Undefined', what: 'nobody knows where its shots go', cd: 2, dmg: 6, count: 5, pattern: 'ring', speed: 700, glyph: '?', bounce: true } },
  zeta: { say: 'the Riemann zeta function', move: { type: 'beam', name: 'Critical line', what: 'lines all its zeros up on one line', cd: 2.8, dmg: 11, dur: 1.2, width: 10, aim: 'vertical', glyph: '0' } },
  // sequences and counting
  fibonacci: { say: 'the Fibonacci sequence', move: { type: 'shot', name: 'Add the last two', what: 'shots worth 1, 1, 2, 3, 5 and 8', cd: 2.4, dmg: 1.1, count: 6, pattern: 'aimed', speed: 700, seq: [1, 1, 2, 3, 5, 8] } },
  sigma: { say: 'the sum', move: { type: 'shot', name: 'Running total', what: 'every shot adds up: 1, 3, 6, 10', cd: 1.9, dmg: 1.4, count: 1, speed: 700, size: 14, seq: [1, 3, 6, 10, 15, 21, 28, 36], hold: true } },
  product: { say: 'the product', move: { type: 'shot', name: 'Multiply it all', what: 'every shot multiplies: 2, 4, 8, 16', cd: 2.2, dmg: 1.6, count: 1, speed: 700, size: 14, seq: [2, 4, 8, 16, 32], hold: true } },
  choose: { say: 'combinations', move: { type: 'shot', name: 'Every combo', what: 'shots worth 1, 5, 10, 10, 5 and 1', cd: 2.8, dmg: 0.7, count: 6, pattern: 'spread', speed: 620, seq: [1, 5, 10, 10, 5, 1] } },
  aleph: { say: 'aleph null', move: { type: 'summon', name: 'Keep counting', what: 'sends 1, 2, 3... one more each time', cd: 4, dmg: 4, count: 2, hp: 6, glyph: '', mode: 'chase', growth: 1 } },
  // geometry
  triangle: { say: 'the triangle', move: { type: 'zone', name: 'Three sides', what: 'closes a triangle around the enemy', cd: 3, dmg: 11, on: 'enemy', r: 220, sides: 3, shrink: true, dur: 2 } },
  pythagoras: { say: 'the Pythagorean theorem', move: { type: 'beam', name: 'Hypotenuse', what: 'hits along the long side', cd: 3, dmg: 9, dur: 1.1, width: 16, aim: 'legs' } },
  theta: { say: 'the angle', move: { type: 'beam', name: 'Open the angle', what: 'sweeps open an angle', cd: 3, dmg: 11, dur: 1.4, width: 12, sweep: 80, wedge: true } },
  // linear algebra
  vector: { say: 'the vector', move: { type: 'dash', name: 'Straight charge', what: 'charges in one direction', cd: 1.9, dmg: 9, mult: 3.4, dur: 0.6 } },
  matrix: { say: 'the matrix', move: { type: 'shot', name: 'Rows & columns', what: 'fires a 3 by 3 block of numbers', cd: 2.6, dmg: 1.8, count: 9, pattern: 'grid', speed: 560, size: 12, seq: [2, 1, 3, 1, 2, 1, 3, 1, 2] } },
  determinant: { say: 'the determinant', move: { type: 'zone', name: 'Stretch the area', what: 'its square keeps getting bigger', cd: 3, dmg: 9, on: 'self', r: 230, sides: 4, expand: true, dur: 2 } },
  dot: { say: 'the dot product', move: { type: 'beam', name: 'Same direction', what: 'hurts more if you move the same way', cd: 2.6, dmg: 12, dur: 1, width: 14, sweep: 15, align: true } },
  cross: { say: 'the cross product', move: { type: 'beam', name: 'Right angle', what: 'strikes at a right angle', cd: 2.6, dmg: 12, dur: 1, width: 14, aim: 'perp' } },
  // statistics, sets, fractals
  mean: { say: 'the average', move: { type: 'zone', name: 'Back to average', what: 'pulls everyone to the middle', cd: 3, dmg: 9, on: 'center', r: 190, dur: 2.2, pull: 1100 } },
  std_dev: { say: 'standard deviation', move: { type: 'shot', name: 'Spread out', what: 'scatters its shots wide', cd: 2, dmg: 5, count: 5, pattern: 'spread', speed: 680, size: 10 } },
  probability: { say: 'probability', move: { type: 'shot', name: 'Roll the dice', what: 'every shot is a random 1 to 6', cd: 1.5, dmg: 1.8, count: 1, speed: 750, size: 14, dice: true } },
  set: { say: 'the empty set', move: { type: 'zone', name: 'The void', what: 'sucks the enemy into nothing', cd: 3.2, dmg: 8, on: 'self', r: 175, dur: 2, pull: 900 } },
  mandelbrot: { say: 'the Mandelbrot set', move: { type: 'shot', name: 'Smaller copies', what: 'splits into smaller copies of itself', cd: 2.4, dmg: 7, count: 1, size: 20, speed: 520, split: 2 } },
};

/** The ball as it fights after the restart: its one move (an invented ball keeps its first move that hurts), no passive. */
export function oneMove(b: MathBall, hurts: (a: Ability) => boolean, clean: (a: unknown) => Ability | null): MathBall {
  const m = MOVES2[b.key];
  const move = m ? clean(m.move) : b.abilities.find(hurts) ?? b.abilities[0];
  return { ...b, say: b.say || m?.say || b.name, abilities: [move!], passive: null };
}
