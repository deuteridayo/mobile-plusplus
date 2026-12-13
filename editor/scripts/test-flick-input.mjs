import assert from 'node:assert/strict';
import {
  alphabetKeys,
  symbolKeys,
  quoteKey,
  punctuationKey,
  flickDirection,
  flickValue,
} from 'mobile-flick-keyboard';

const values = ['tap', 'left', 'up', 'right', 'down'];
for (const [dx, dy, expected] of [
  [0, 0, 'tap'],
  [12, 8, 'tap'],
  [-25, 0, 'left'],
  [0, -25, 'up'],
  [25, 0, 'right'],
  [0, 25, 'down'],
  [-30, 12, 'left'],
  [10, -30, 'up'],
]) {
  assert.equal(flickValue(values, dx, dy), expected);
}
assert.equal(flickDirection(0, 18), 'down');
assert.equal(flickValue(['a', 'b', 'c'], 30, 0), undefined);
assert.equal(flickValue(values, 121, 0), undefined);
assert.equal(flickValue(values, Number.NaN, 0), undefined);
assert.equal(flickValue(values, Infinity, 0), undefined);
assert.equal(flickValue(values, 3, 3), 'tap');
const letters = alphabetKeys
  .flatMap((k) => k.values)
  .filter((v) => /^[a-z]$/.test(v))
  .sort()
  .join('');
assert.equal(letters, 'abcdefghijklmnopqrstuvwxyz');
const symbols = [
  ...alphabetKeys,
  ...symbolKeys,
  quoteKey,
  punctuationKey,
].flatMap((k) => k.values);
for (const digit of '0123456789') assert.ok(symbols.includes(digit));
for (const token of [
  '(',
  ')',
  '(',
  ')',
  '[',
  ']',
  '<',
  '>',
  ':',
  ',',
  '.',
  '+',
  '-',
  '*',
  '/',
  '%',
  '=',
  '&',
  '|',
  '^',
  '~',
  '!',
  '"',
  "'",
  '\\',
  '#',
  '_',
])
  assert.ok(symbols.includes(token), token);
assert.equal(new Set(symbolKeys.map((k) => k.id)).size, symbolKeys.length);
const five = symbolKeys.find((k) => k.id === '5');
assert.equal(flickValue(five.values, 0, -25), '*');
assert.equal(five.hint.includes('×'), false);
assert.deepEqual(
  symbolKeys.slice(-3).map((k) => k.id),
  ['spacer', '0', 'symbol-punctuation'],
);
console.log(
  'PASS flick dead zone, directions, cancelled/unsupported gestures and full alphabet/digit/C++ symbol coverage',
);
