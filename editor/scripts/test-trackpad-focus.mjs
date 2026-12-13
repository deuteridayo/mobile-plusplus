import assert from 'node:assert/strict';
import { retainTrackpadFocus } from '../lib/retain-trackpad-focus.ts';

// Exercise the native touch event path, separate from React pointer handlers.
class Element extends EventTarget {
  constructor(parent = null, pad = false) { super(); this.parent = parent; this.pad = pad; this.disabled = false; }
  closest() { return this.pad ? this : this.parent?.closest() ?? null; }
  contains(element) { return element === this || !!element.parent && this.contains(element.parent); }
}
const originalElement = globalThis.Element;
globalThis.Element = Element;
try {
  const dock = new Element(), pad = new Element(dock, true);
  const icon = new Element(pad), button = new Element(dock);
  const cleanup = retainTrackpadFocus(dock);
  function touch(type, target, touches, changedTouches = touches, cancelable = true) {
    const event = new Event(type, {cancelable});
    Object.defineProperties(event, {
      target: {value: target},
      touches: {value: touches.map(identifier => ({identifier}))},
      changedTouches: {value: changedTouches.map(identifier => ({identifier}))},
    });
    dock.dispatchEvent(event);
    return event.defaultPrevented;
  }
  // Preserve focus at both ends of a pad gesture, even after leaving the pad.
  assert.equal(touch('touchstart', icon, [1]), true);
  assert.equal(touch('touchmove', pad, [1]), true);
  assert.equal(touch('touchend', pad, [], [1]), true);
  assert.equal(touch('touchmove', pad, [1]), false);
  // Repeated gestures re-arm correctly; an unrelated finger cannot finish one.
  assert.equal(touch('touchstart', pad, [2]), true);
  assert.equal(touch('touchend', pad, [2], [3]), false);
  assert.equal(touch('touchmove', pad, [2]), true);
  assert.equal(touch('touchcancel', pad, [], [2]), false);
  assert.equal(touch('touchmove', pad, [2]), false);
  assert.equal(touch('touchstart', pad, [4]), true);
  assert.equal(touch('touchend', pad, [], [4]), true);
  // Copy/paste/history buttons still receive native clicks. Outside touches,
  // disabled controls, multi-touch starts and keyboard events stay untouched.
  assert.equal(touch('touchstart', button, [5]), false);
  assert.equal(touch('touchend', button, [], [5]), false);
  assert.equal(touch('touchstart', new Element(null, true), [5]), false);
  pad.disabled = true;
  assert.equal(touch('touchstart', pad, [5]), false);
  pad.disabled = false;
  assert.equal(touch('touchstart', pad, [5, 6]), false);
  const key = new Event('keydown', {cancelable: true});
  dock.dispatchEvent(key); assert.equal(key.defaultPrevented, false);
  assert.equal(touch('touchstart', pad, [7], [7], false), false);
  assert.equal(touch('touchend', pad, [], [7], false), false);
  cleanup();
  assert.equal(touch('touchstart', pad, [8]), false);
  assert.equal(touch('touchmove', pad, [8]), false);
  assert.equal(touch('touchend', pad, [], [8]), false);
  console.log('PASS pad native touch suppression, repeat/cancel, icon buttons, keyboard access, disabled controls and cleanup');
} finally {
  if (originalElement === undefined) delete globalThis.Element;
  else globalThis.Element = originalElement;
}
