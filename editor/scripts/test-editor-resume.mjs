import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { EditorState, EditorSelection } from '@codemirror/state';

// Resolve the app's extensionless TS import for Node's native test runner.
const moduleSource = stripTypeScriptTypes(await readFile(
  new URL('../lib/restore-editor-on-resume.ts', import.meta.url), 'utf8',
)).replace("'./editor-scroll'", JSON.stringify(new URL('../lib/editor-scroll.ts', import.meta.url).href));
const { restoreEditorOnResume } = await import(`data:text/javascript,${encodeURIComponent(moduleSource)}`);

const doc = Object.assign(new EventTarget(), { hidden: false });
const frames = new Map();
const measures = new Map();
let time = 0, nextFrame = 0, measurements = 0;
const host = Object.assign(new EventTarget(), {
  performance: { now: () => time },
  requestAnimationFrame: (fn) => { frames.set(++nextFrame, fn); return nextFrame; },
  cancelAnimationFrame: (id) => frames.delete(id),
});
function tick(ms = 16) {
  time += ms;
  const callbacks = [...frames.values()];
  frames.clear();
  for (const callback of callbacks) callback();
  const requests = [...measures.values()];
  measures.clear();
  for (const request of requests) request.write(request.read(view), view);
}
const scroller = {
  scrollTop: 0, clientHeight: 300, scrollHeight: 2000,
  getBoundingClientRect: () => ({ top: 68 }),
};
const state = EditorState.create({
  doc: 'line\n'.repeat(500),
  selection: EditorSelection.range(1000, 1010),
});
let rendered = true, unrenderedCaret = false;
const view = {
  dom: { ownerDocument: doc, getClientRects: () => rendered ? [{}] : [] },
  scrollDOM: scroller, state, compositionStarted: false, destroyed: false,
  requestMeasure(request) { measurements++; measures.set(request.key, request); },
  focus() { throw new Error('Resuming must not focus the editor or reopen the keyboard'); },
  coordsAtPos: () => unrenderedCaret ? null : ({ top: 1568 - scroller.scrollTop, bottom: 1584 - scroller.scrollTop }),
  get documentTop() { return 68 - scroller.scrollTop; },
  lineBlockAt: () => ({top:1500,bottom:1516}),
  dispatch() { throw new Error('Restoring the viewport must not dispatch an editor transaction'); },
};
const cleanup = restoreEditorOnResume(view, host);
assert.equal(frames.size, 0);
doc.hidden = true;
doc.dispatchEvent(new Event('visibilitychange'));
host.dispatchEvent(new Event('focus'));
tick();
assert.equal(measurements, 0);
doc.hidden = false;
doc.dispatchEvent(new Event('visibilitychange'));
tick();
assert.equal(scroller.scrollTop, 1240);
assert.equal(view.state, state);
console.log('PASS background return reveals the existing caret without editing, moving selection or focusing');

// Safari may change keyboard height and restore an old offset on a later frame.
scroller.clientHeight = 200;
scroller.scrollTop = 100;
tick(150);
assert.equal(scroller.scrollTop, 1340);
tick(1100);
assert.equal(frames.size, 0);
console.log('PASS delayed viewport/scroll restoration settles and then stops following');

for (const type of ['pageshow', 'focus']) {
  scroller.scrollTop = 0;
  host.dispatchEvent(new Event(type));
  tick();
  assert.equal(scroller.scrollTop, 1340);
  host.dispatchEvent(new Event('pagehide'));
  assert.equal(frames.size, 0);
}
for (const type of ['pointerdown', 'touchstart', 'wheel', 'keydown', 'compositionstart']) {
  host.dispatchEvent(new Event('focus'));
  doc.dispatchEvent(new Event(type));
  scroller.scrollTop = 40;
  tick();
  assert.equal(scroller.scrollTop, 40);
  assert.equal(frames.size, 0);
}
console.log('PASS pageshow/focus recovery; user scroll, selection and typing take priority');

rendered = false;
host.dispatchEvent(new Event('focus'));
const before = measurements;
tick();
assert.equal(measurements, before);
rendered = true;
view.compositionStarted = true;
tick();
assert.equal(measurements, before);
view.compositionStarted = false;
tick();
assert.ok(measurements > before);
unrenderedCaret = true;
scroller.scrollTop = 0;
tick();
assert.equal(scroller.scrollTop, 1340);
unrenderedCaret = false;
// Cancel even a measurement already queued by CodeMirror before the gesture.
const callbacks = [...frames.values()]; frames.clear();
for (const callback of callbacks) callback();
doc.dispatchEvent(new Event('wheel'));
scroller.scrollTop = 20;
for (const request of measures.values()) request.write(request.read(view), view);
measures.clear();
assert.equal(scroller.scrollTop, 20);
doc.hidden = true;
doc.dispatchEvent(new Event('visibilitychange'));
assert.equal(frames.size, 0);
doc.hidden = false;
host.dispatchEvent(new Event('pageshow'));
cleanup();
for (const type of ['pageshow', 'focus']) host.dispatchEvent(new Event(type));
doc.dispatchEvent(new Event('visibilitychange'));
assert.equal(frames.size, 0);
console.log('PASS hidden editor/IME guards, background cancellation and listener cleanup');
