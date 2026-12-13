import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as gesture from '../lib/trackpad-gesture.ts';

const source = readFileSync(new URL('../hooks/use-cursor-trackpad.ts', import.meta.url), 'utf8');
const output = ts.transpileModule(source, { compilerOptions: {
  module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
} }).outputText;

function harness() {
  const effects = [], frames = new Map(), motions = [], previews = [], arrows = [], captures = new Set();
  let frameId = 0;
  const editor = { current: {
    prepareNavigation: () => true,
    navigateContinuously: (...args) => motions.push(args),
    setVirtualCursorPreview: (active) => previews.push(active),
    navigate: (...args) => arrows.push(args),
  } };
  const react = {
    useState: (initial) => [initial, () => {}],
    useRef: (current) => ({ current }),
    useEffect: (effect) => effects.push(effect),
  };
  const loaded = { exports: {} };
  const document = new EventTarget(), window = new EventTarget();
  vm.runInNewContext(`(function(require,module,exports){${output}\n})`, {
    document, window,
    requestAnimationFrame: (callback) => { const id = ++frameId; frames.set(id, callback); return id; },
    cancelAnimationFrame: (id) => frames.delete(id),
  })((spec) => {
    if (spec === 'react') return react;
    if (spec === '@/lib/trackpad-gesture') return gesture;
    throw new Error(spec);
  }, loaded, loaded.exports);
  const handlers = loaded.exports.useCursorTrackpad(editor);
  const cleanups = effects.map((effect) => effect());
  const target = {
    setPointerCapture: (id) => captures.add(id),
    hasPointerCapture: (id) => captures.has(id),
    releasePointerCapture: (id) => captures.delete(id),
  };
  function event(x, y, timeStamp, pointerId = 1) {
    return { screenX: x, screenY: y, timeStamp, pointerId, isPrimary: true,
      button: 0, currentTarget: target, preventDefault() {} };
  }
  return {
    handlers, event, motions, previews, arrows, frames, captures, window, document,
    frame(timestamp) {
      const callbacks = [...frames.values()]; frames.clear();
      callbacks.forEach((callback) => callback(timestamp));
    },
    close() { cleanups.forEach((cleanup) => cleanup?.()); },
  };
}
function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} should equal ${expected}`);
}

// Exercise the real hook: gain depends on input time, not RAF frequency or
// whether the last displacement is flushed by a frame or by pointerup.
for (const extend of [false, true]) {
  for (const [distance, duration, multiplier] of [[10, 1000, 0.6], [100, 100, 1.3]]) {
    for (const samples of [30, 60, 120, 240]) {
      for (const batch of [1, 4, Infinity]) {
        const h = harness();
        h.handlers.start(h.event(0, 0, 0), extend);
        for (let i = 1; i <= samples; i++) {
          const time = duration * i / samples;
          h.handlers.drag(h.event(distance * i / samples, distance * i / samples / 2, time));
          if (i % batch === 0) h.frame(time);
        }
        h.handlers.finish(h.event(distance, distance / 2, duration));
        near(h.motions.reduce((sum, [x]) => sum + x, 0), distance * multiplier);
        near(h.motions.reduce((sum, [, y]) => sum + y, 0), distance / 2 * multiplier);
        assert.ok(h.motions.every((motion) => motion[2] === extend));
        assert.equal(h.frames.size, 0);
        assert.equal(h.captures.size, 0);
        assert.equal(h.previews.at(-1), false);
        h.close();
      }
    }
  }
}
const release = harness();
release.handlers.start(release.event(0, 0, 0), false);
release.handlers.drag(release.event(16, 0, 16));
release.handlers.finish(release.event(32, 0, 32));
near(release.motions[0][0], 41.6);
release.handlers.keyboard({ key: 'ArrowLeft', preventDefault() {} }, true);
assert.deepEqual(release.arrows, [['left', true]], 'physical arrow keys still move one step');
release.close();

for (const cancel of ['pointercancel', 'blur', 'hidden']) {
  const h = harness();
  h.handlers.start(h.event(0, 0, 0), true);
  h.handlers.drag(h.event(16, 0, 16));
  if (cancel === 'pointercancel') h.handlers.finish(h.event(16, 0, 16), true);
  else if (cancel === 'blur') h.window.dispatchEvent(new Event('blur'));
  else { h.document.hidden = true; h.document.dispatchEvent(new Event('visibilitychange')); }
  h.frame(32);
  assert.equal(h.motions.length, 0, 'cancelled pending movement never commits');
  assert.equal(h.frames.size, 0);
  assert.equal(h.previews.at(-1), false);
  h.close();
}
console.log('PASS speed-adjusted move/select pads, RAF batching, pointerup motion, keyboard steps and gesture cancellation');
