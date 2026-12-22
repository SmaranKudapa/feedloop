// Run from worker/: npx tsx --test src/text.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanJson, cleanText, cut, dbErrorText } from './text.js';

test('a title cut through an emoji is the bug, and is cleaned', () => {
  const broken = 'Wow 😀'.slice(0, 5);
  assert.match(JSON.stringify(broken), /\\ud83d/); // the escape Postgres refuses
  assert.equal(cleanText(broken), 'Wow \uFFFD');
});

test('lone low surrogate and null characters', () => {
  assert.equal(cleanText('a\ude00b'), 'a\uFFFDb');
  assert.equal(cleanText('\ude00\ud83d'), '\uFFFD\uFFFD');
  assert.equal(cleanText('a\u0000b'), 'ab');
});

test('intact emoji and non-Latin text stay the same', () => {
  for (const s of ['😀🔥', '👨‍👩‍👧 family', '🇺🇸 vs 🇯🇵', 'नमस्ते', '日本語 𠮷', 'مرحبا', '']) assert.equal(cleanText(s), s);
});

test('nested objects, arrays and keys are cleaned; other values are kept', () => {
  const at = new Date(0);
  assert.deepEqual(
    cleanJson({ list: ['ok 😀', { 'k\u0000\ud83d': 'x\ud83d' }], n: 1, no: null, yes: true, at }),
    { list: ['ok 😀', { 'k\uFFFD': 'x\uFFFD' }], n: 1, no: null, yes: true, at },
  );
});

test('cut counts whole characters', () => {
  assert.equal(cut('Wow 😀!', 5), 'Wow 😀');
  assert.equal(cut('😀😀😀', 2), '😀😀');
  assert.equal(cut('short', 200), 'short');
});

test('database errors keep their message and add what Postgres said', () => {
  assert.equal(dbErrorText({ message: 'boom' }), 'boom');
  assert.equal(dbErrorText({ message: 'boom', code: '', details: null, hint: null }), 'boom');
  assert.equal(
    dbErrorText({ message: 'invalid input syntax for type json', code: '22P02', details: 'Unicode low surrogate must follow a high surrogate.', hint: 'h' }),
    'invalid input syntax for type json (code: 22P02; details: Unicode low surrogate must follow a high surrogate.; hint: h)',
  );
  assert.equal(dbErrorText({ message: 'null value', code: '23502', details: 'Failing row contains (1, secret).' }), 'null value (code: 23502)');
});
