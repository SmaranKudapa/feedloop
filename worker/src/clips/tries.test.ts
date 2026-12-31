// npx tsx --test src/clips/tries.test.ts: which format and game come next, and the timing of a cold open and an instant replay.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanEdit, END_SEC, timeline } from './edit.js';
import { FAIR_TRIES, gameTurn, openingKind, slotFormat, type Kind } from './tries.js';

const kinds = ['wild', 'cut', 'clutch', 'fail', 'teaser', 'replay'].map((id, i) => ({ id, weight: i ? 0.1 : 0.5 }));
function run(n: number, recent: string[], made: Map<string, number>, from: Kind[] = kinds) {
  for (let i = 0; i < n; i++) { const id = slotFormat(from, recent, made)!; recent.unshift(id); made.set(id, (made.get(id) ?? 0) + 1); }
  return recent.slice(0, n);
}

test('every format gets a fair number of tries, mixed, and new ones do not come in a block', () => {
  const made = new Map([['wild', 18], ['cut', 10], ['clutch', 5], ['fail', 4]]), recent = ['cut', 'wild', 'wild', 'cut', 'fail', 'wild', 'wild', 'cut', 'wild', 'wild'];
  const next = run(48, recent, made);
  for (const k of kinds) assert.ok(made.get(k.id)! >= FAIR_TRIES, `${k.id}: ${made.get(k.id)}`);
  next.forEach((id, i) => i && assert.notEqual(id, next[i - 1]));
  assert.ok(new Set(next.slice(-6)).size >= 4);
});
test('after that, results decide: the best format gets the most, the others still come', () => {
  const next = run(40, [], new Map(kinds.map((k) => [k.id, 20])));
  const n = (id: string) => next.filter((x) => x === id).length;
  assert.ok(n('wild') >= 14 && kinds.every((k) => n(k.id) >= 1), JSON.stringify(kinds.map((k) => [k.id, n(k.id)])));
});
test('a faded format gets no test slots, and one format alone still works', () => {
  assert.ok(!run(12, [], new Map(), [...kinds.slice(0, 2), { id: 'old', weight: 0.02, faded: true }]).includes('old'));
  assert.equal(slotFormat([kinds[0]], ['wild'], new Map()), 'wild');
});
test('games: a new one first, the last one last, a good one a little sooner only with enough judged videos', () => {
  assert.ok(gameTurn(null) > gameTurn(5));
  assert.equal(gameTurn(0, { judged: 9, lift: 1 }), 0);
  assert.ok(gameTurn(4, { judged: 3, lift: 0.2 }) > gameTurn(5));
  assert.equal(gameTurn(4, { judged: 2, lift: 1 }), 4);
});
test('opening lines', () => {
  assert.deepEqual(['who left all this *trash* here?', 'just a normal cleaning job', 'a quiet indoor stroll', 'this Steam game has *junkyard trampolines*', ''].map(openingKind), ['question', 'calm joke', 'calm joke', 'statement', 'none']);
});

const base = { hits: [9], counter: false, hitSound: 'bell' as const, captions: [{ t: 2, text: 'how did we get here', sound: 'none' as const }], skips: [], focus: [] };
test('cold open: the flash comes first, the line is there from the first picture, everything else moves back', () => {
  const tl = timeline(2, 11, cleanEdit({ ...base, teaser: { from: 7.8, to: 8.8 } }, 2, 11), 'Play it');
  assert.ok(Math.abs(tl.frames[0] - 7.8) < 0.01 && Math.abs(tl.frames[30] - 2) < 0.01);
  assert.equal(tl.captions[0].from, 0);
  assert.ok(Math.abs(tl.hits[0] - 8) < 0.1);
  const quiet = timeline(2, 9.2, cleanEdit({ ...base, hits: [], teaser: { from: 7.8, to: 8.8 } }, 2, 9.2), 'Play it');
  assert.ok(quiet.end!.from >= 1 + 6.8 + 0.85, 'the closing line waits until the teased instant was seen');
  assert.ok(tl.cues.some((c) => c.kind === 'whoosh' && Math.abs(c.t - 1) < 0.05));
});
test('a teaser right after the start, or on a hard cut, is dropped', () => {
  assert.equal(cleanEdit({ ...base, teaser: { from: 2.5, to: 3.5 } }, 2, 11).teaser, undefined);
  assert.equal(cleanEdit({ ...base, hardEnd: true, teaser: { from: 8, to: 9 } }, 2, 11).teaser, undefined);
});
test('instant replay: half speed after the end, and the closing line never covers it', () => {
  const e = cleanEdit({ ...base, replay: { from: 8.6, to: 9.6, x: 0.4, y: 0.6 } }, 2, 11);
  const plain = timeline(2, 11, e), paid = timeline(2, 11, e, 'Play it');
  assert.ok(Math.abs(plain.replay!.to - plain.replay!.from - 2) < 0.1);
  assert.ok(paid.end!.from >= paid.replay!.to - 1e-6 && paid.duration - paid.replay!.to >= END_SEC - 1e-6);
});
test('clips without either are timed as before', () => {
  const tl = timeline(2, 11, cleanEdit(base, 2, 11));
  assert.ok(tl.frames[0] === 2 && !tl.teaser && !tl.replay && tl.frames.every((t, i) => !i || t >= tl.frames[i - 1]));
});
