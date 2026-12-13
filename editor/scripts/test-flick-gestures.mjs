import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as flickInput from '../../packages/flick-keyboard/dist/flick-input.js';
import * as keyConfig from '../../packages/flick-keyboard/dist/key-config.js';

// Run the actual React handlers with retained hooks; no screenshots or DOM needed.
let cursor = 0, updates = 0;
const slots = [], effects = [], inputs = [], captures = new Set();
const react = {
  useRef(value) { return slots[cursor++] ??= { current: value }; },
  useState(initial) {
    const index = cursor++;
    if (!(index in slots)) slots[index] = initial;
    return [slots[index], next => {
      const value = typeof next === 'function' ? next(slots[index]) : next;
      if (!Object.is(slots[index], value)) updates++;
      slots[index] = value;
    }];
  },
  useEffect(fn) { const index = cursor++; if (!(index in slots)) { slots[index] = true; effects.push(fn()); } },
};
const document = new EventTarget();
document.hidden = false;
const source = readFileSync(new URL('../../packages/flick-keyboard/src/flick-keyboard.tsx', import.meta.url), 'utf8');
const output = ts.transpileModule(source, { compilerOptions: {
  module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
} }).outputText;
const loaded = { exports: {} };
vm.runInNewContext(`(function(require,module,exports){${output}\n})`, { document, setTimeout, clearTimeout })(spec => {
  if (spec === 'react') return react;
  if (spec === 'react/jsx-runtime') return { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) };
  if (spec === './flick-input.js') return flickInput;
  if (spec === './key-config.js') return keyConfig;
  if (spec === 'lucide-react') return {};
  throw new Error(spec);
}, loaded, loaded.exports);
const target = {
  setPointerCapture(id) { captures.add(id); },
  hasPointerCapture(id) { return captures.has(id); },
  releasePointerCapture(id) { captures.delete(id); },
};
function render(entry = flickInput.alphabetKeys[1]) {
  cursor = 0;
  return loaded.exports.CharacterKey({ entry, onInput: text => inputs.push(text) }).props;
}
function event(pointerId, x = 0, y = 0) {
  return { pointerId, clientX: x, clientY: y, isPrimary: pointerId === 1,
    button: 0, currentTarget: target, preventDefault() {} };
}
let handlers = render();
for (let id = 1; id <= 100; id++) {
  handlers.onPointerDown(event(id));
  handlers = render();
  const before = updates;
  for (let x = 1; x < 10; x++) handlers.onPointerMove(event(id, x));
  assert.equal(updates, before, 'movement within the same candidate must not redraw');
  handlers.onPointerUp(event(id));
  handlers.onLostPointerCapture(event(id));
  handlers = render();
}
assert.equal(inputs.join(''), 'a'.repeat(100));
handlers.onPointerDown(event(101));
handlers.onPointerDown(event(102));
handlers.onPointerUp(event(101, -25));
handlers.onLostPointerCapture(event(101));
handlers.onPointerUp(event(102, 0, -25));
assert.equal(inputs.slice(-2).join(''), 'bc', 'overlapping touches on one key both commit');
handlers.onPointerDown(event(103));
handlers.onPointerCancel(event(103));
handlers.onPointerUp(event(103));
handlers.onPointerDown(event(104));
document.hidden = true;
document.dispatchEvent(new Event('visibilitychange'));
handlers.onPointerUp(event(104));
assert.equal(inputs.length, 102, 'cancelled/hidden gestures never commit');
handlers.onPointerDown(event(105));
handlers.onPointerUp(event(105, 121));
assert.equal(inputs.length, 102, 'out-of-range gesture never commits');
handlers = render();
handlers.onClick({ detail: 0 });
assert.equal(inputs.at(-1), 'a', 'keyboard/accessibility activation remains available');
handlers = render(keyConfig.configuredKey(flickInput.alphabetKeys[1], {
  abc: ['auto', '', 'const', 'return', '🙂'],
}));
handlers.onPointerDown(event(106));
handlers.onPointerUp(event(106));
assert.equal(inputs.at(-1), 'auto', 'custom tap inserts the complete string');
handlers.onPointerDown(event(107));
handlers.onPointerUp(event(107, 0, -25));
assert.equal(inputs.at(-1), 'const', 'custom flick uses the configured direction');
const beforeBlank = inputs.length;
handlers.onPointerDown(event(108));
handlers.onPointerUp(event(108, -25));
assert.equal(inputs.length, beforeBlank, 'blank custom directions do not insert');
effects.forEach(cleanup => cleanup?.());
console.log('PASS 100 rapid taps, unchanged-preview bailout, overlapping touches, capture loss, cancellation and keyboard activation');
