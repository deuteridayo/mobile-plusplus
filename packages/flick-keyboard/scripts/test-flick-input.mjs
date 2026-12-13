import assert from 'node:assert/strict';
import {
  alphabetKeys,
  symbolKeys,
  quoteKey,
  punctuationKey,
  flickDirection,
  flickValue,
} from '../dist/flick-input.js';
import {
  configuredKey,
  configurableKeys,
  normalizeKeyConfig,
  MAX_FLICK_TEXT_LENGTH,
} from '../dist/key-config.js';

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

const abc = alphabetKeys.find((key) => key.id === 'abc');
const customValues = ['auto', 'bool', '', 'return', '🙂'];
const config = normalizeKeyConfig({ abc: customValues, spacer: ['x', '', '', '', ''], unknown: [] });
assert.deepEqual(Object.keys(config), ['abc']);
assert.notEqual(config.abc, customValues, 'copy values instead of retaining mutable storage input');
const custom = configuredKey(abc, config);
assert.equal(custom.label, 'auto');
assert.equal(custom.hint, 'bool return 🙂');
for (const [dx, dy, expected] of [
  [0, 0, 'auto'], [-25, 0, 'bool'], [0, -25, ''], [25, 0, 'return'], [0, 25, '🙂'],
]) assert.equal(flickValue(custom.values, dx, dy), expected);
assert.deepEqual(abc.values, ['a', 'b', 'c'], 'customization never mutates defaults');
assert.equal(configuredKey(abc, {}), abc);
assert.equal(new Set(configurableKeys.map((key) => key.id)).size, configurableKeys.length);
for (const invalid of [null, 1, [], 'text', { abc: null }, { abc: ['x'] },
  { abc: ['x', 1, '', '', ''] }, { abc: ['x'.repeat(MAX_FLICK_TEXT_LENGTH + 1), '', '', '', ''] }]) {
  assert.deepEqual(normalizeKeyConfig(invalid), {});
}
assert.deepEqual(normalizeKeyConfig({ abc: ['a', 'b', 'c', '', ''] }), {}, 'omit default mappings');
const blank = normalizeKeyConfig({ abc: ['', '', '', '', ''] });
assert.equal(configuredKey(abc, blank).label, '—');
assert.deepEqual(blank.abc, ['', '', '', '', ''], 'a fully disabled key is preserved');
assert.deepEqual(normalizeKeyConfig(JSON.parse(JSON.stringify(config))), config);
console.log('PASS custom tap/flick mappings, snippets, disabled directions, validation, defaults and storage round-trip');
