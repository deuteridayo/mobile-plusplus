import assert from 'node:assert/strict';
import { startTrackpadGesture, moveTrackpadGesture } from '../lib/trackpad-gesture.ts';
import { EditorState, EditorSelection } from '@codemirror/state';
import { startContinuousNavigation, moveContinuousNavigation, continuousCursorCoords } from '../lib/continuous-navigation.ts';
import { TRACKPAD_SETTINGS } from '../lib/trackpad-settings.mjs';

const gesture = startTrackpadGesture(100, 200, 0);
assert.deepEqual(moveTrackpadGesture(gesture, 100.25, 200.5, 16), {x: .15, y: .3});
assert.deepEqual(moveTrackpadGesture(gesture, 100, 200, 32), {x: -.15, y: -.3});
const sum = {x: 0, y: 0};
for (let i = 1; i <= 40; i++) {
  const delta = moveTrackpadGesture(gesture, 100 + i / 4, 200 + i / 2, 32 + i * 16);
  sum.x += delta.x; sum.y += delta.y;
}
const singleSlow = moveTrackpadGesture(startTrackpadGesture(100,200,32),110,220,672);
near(sum.x, singleSlow.x); near(sum.y, singleSlow.y);
console.log('PASS fractional movement, diagonal motion, reversal and event-rate independence');

function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} should equal ${expected}`);
}
for (const [speed, multiplier] of [[10, 0.6], [80, 0.6], [200, 0.6], [220, 0.67],
  [240, 0.74], [250, 0.775], [280, 0.88], [300, 0.95], [350, 1.125], [400, 1.3], [1600, 1.3]]) {
  const distance = speed / 10;
  const g = startTrackpadGesture(0, 0, 0);
  const delta = moveTrackpadGesture(g, distance, 0, 100);
  const actual = delta.x / distance;
  near(actual, multiplier);
}
for (const distance of [10, 200, 800]) {
  const single = moveTrackpadGesture(startTrackpadGesture(0, 0, 0), distance, distance / 2, 1000);
  for (const samples of [30, 60, 120, 240]) {
    const g = startTrackpadGesture(0, 0, 0), total = {x: 0, y: 0};
    for (let i = 1; i <= samples; i++) {
      const delta = moveTrackpadGesture(g, distance * i / samples, distance * i / samples / 2, 1000 * i / samples);
      total.x += delta.x; total.y += delta.y;
    }
    near(total.x, single.x); near(total.y, single.y);
  }
}
const timing = startTrackpadGesture(0, 0, 0);
for (const samples of [60, 120, 240]) {
  const rounded = startTrackpadGesture(0, 0, 0);
  let distance = 0;
  for (let i = 1; i <= samples; i++) {
    distance += moveTrackpadGesture(rounded, Math.round(10 * i / samples), 0, 1000 * i / samples).x;
  }
  near(distance, 6);
}
near(moveTrackpadGesture(timing, 16, 0, 16).x, 20.8);
near(moveTrackpadGesture(timing, 0, 0, 32).x, -20.8);
assert.deepEqual(moveTrackpadGesture(timing, 0, 0, 1032), {x: 0, y: 0}, 'holding still never causes drift');
near(moveTrackpadGesture(timing, 1, 0, 1132).x, 0.6);
for (const timestamp of [1132, 1100, Number.NaN, Infinity]) {
  const delta = moveTrackpadGesture(timing, timing.x + 1, timing.y + 1, timestamp);
  assert.ok(Number.isFinite(delta.x) && [0.6, 1.3].includes(delta.x));
}
assert.deepEqual(moveTrackpadGesture(timing, Number.NaN, Infinity, 1200), {x: 0, y: 0});
console.log('PASS linear gain (0.6 at/below 200px/s, 1.3 at/above 400px/s), 30–240Hz sampling and invalid timestamps');

const source = 'abcdefghij\nxy\nabcdefghij';
const scroller = {scrollTop:0,scrollLeft:0,clientHeight:60,scrollHeight:60,scrollWidth:200,
  getBoundingClientRect:()=>({left:0,top:0})};
const view = {
  state: EditorState.create({doc: source, selection: EditorSelection.cursor(5)}),
  compositionStarted:false,scrollDOM:scroller,contentDOM:{getBoundingClientRect:()=>({left:0})},
  defaultCharacterWidth:10,defaultLineHeight:20,
  coordsAtPos:()=>({left:50,top:0,bottom:20}),
  posAtCoords({x,y}) {
    const line=this.state.doc.line(Math.max(1,Math.min(this.state.doc.lines,Math.floor((y+scroller.scrollTop)/20)+1)));
    return line.from + Math.max(0,Math.min(line.length,Math.round(x/10)));
  },
  dispatch(transaction){this.state=this.state.update(transaction).state;}
};
let point = startContinuousNavigation(view);
for (const [distance, duration, multiplier] of [[1, 100, 0.6], [8, 8, 1.3]]) {
  for (const extend of [false, true]) {
    view.state = EditorState.create({doc: source, selection: EditorSelection.cursor(5)});
    const p = startContinuousNavigation(view);
    const delta = moveTrackpadGesture(startTrackpadGesture(0, 0, 0), distance, distance, duration);
    moveContinuousNavigation(view, p, delta.x, delta.y, extend);
    near(p.x - 50, distance * multiplier * view.defaultCharacterWidth /
      TRACKPAD_SETTINGS.horizontalPixelsPerCharacter * TRACKPAD_SETTINGS.sensitivity);
    near(p.y - 10, distance * multiplier * view.defaultLineHeight /
      TRACKPAD_SETTINGS.verticalPixelsPerLine * TRACKPAD_SETTINGS.sensitivity);
    if (extend) assert.equal(view.state.selection.main.anchor, 5);
  }
}
view.state = EditorState.create({doc: source, selection: EditorSelection.cursor(5)});
point = startContinuousNavigation(view);
moveContinuousNavigation(view, point, .25, .25, false);
assert.deepEqual(continuousCursorCoords(view, point), {x:50.45,y:10.36});
assert.equal(view.state.selection.main.head, 5, 'marker moves before reaching the next character');
moveContinuousNavigation(view, point, -.25, -.25, false);
moveContinuousNavigation(view, point, 0, 10 / .9, true);
assert.equal(view.state.selection.main.anchor, 5);
assert.equal(view.state.selection.main.head, 13, 'short line clamps the real selection');
moveContinuousNavigation(view, point, 0, 10 / .9, true);
assert.equal(view.state.selection.main.anchor, 5);
assert.equal(view.state.selection.main.head, 19, 'continuous x survives short lines');
moveContinuousNavigation(view, point, 2.5 / .9, -20 / .9, true);
assert.equal(view.state.selection.main.anchor, 5);
assert.equal(point.x, 55, 'diagonal travel updates the horizontal position');
moveContinuousNavigation(view, point, 0, -20 / .9, true, 50);
assert.equal(view.state.selection.main.head, 6, 'upward edge scrolling preserves the horizontal position');
assert.equal(view.state.doc.toString(), source);
view.compositionStarted = true;
const before={...point};
moveContinuousNavigation(view, point, 10, 10, true);
assert.deepEqual(point,before);
view.compositionStarted = false;
moveContinuousNavigation(view, point, 100000, 100000, false);
assert.ok(point.x < scroller.scrollWidth && point.y < scroller.scrollHeight);
assert.equal(view.state.selection.main.empty,true);
console.log('PASS continuous marker, fixed selection anchor, short lines, diagonal travel, IME guard and document bounds');

view.state = EditorState.create({doc: Array(100).fill('abcdefghij').join('\n'), selection: EditorSelection.cursor(5)});
scroller.scrollHeight = 2000;
point = startContinuousNavigation(view);
moveContinuousNavigation(view, point, 0, 60, true, 50);
assert.ok(scroller.scrollTop > 0, 'dragging beyond the viewport scrolls the code pane');
assert.equal(view.state.selection.main.anchor, 5);
const firstY = point.y;
for (let i = 0; i < 20; i++) moveContinuousNavigation(view, point, 0, 0, true, 50);
assert.equal(point.y - firstY, 20 * 24, 'holding at the edge scrolls exactly 24 lines per second');
assert.equal(view.state.selection.main.anchor, 5, 'automatic scrolling retains the selection anchor');
moveContinuousNavigation(view, point, 0, -1, true, 16);
assert.equal(point.edgeDirection, 0, 'moving back stops automatic scrolling immediately');
const stoppedY = point.y;
moveContinuousNavigation(view, point, 0, 0, true, 50);
assert.equal(point.y, stoppedY, 'automatic scrolling stays stopped');
moveContinuousNavigation(view, point, 0, -10000, true, 50);
for (let i = 0; i < 30; i++) moveContinuousNavigation(view, point, 0, 0, true, 50);
assert.equal(scroller.scrollTop, 0);
assert.equal(view.state.selection.main.anchor, 5);
console.log('PASS constant edge scrolling at 24 lines/second, fixed anchor, reversal and document bounds');
