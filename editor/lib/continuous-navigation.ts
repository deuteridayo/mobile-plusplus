import { TRACKPAD_SETTINGS } from './trackpad-settings.mjs';
import { EditorSelection } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';

export type ContinuousNavigation = {
  x: number;
  y: number;
  anchor: number;
  edgeDirection?: -1 | 0 | 1;
  doc: EditorView['state']['doc'];
};
export function startContinuousNavigation(view: EditorView, virtualColumn?: number): ContinuousNavigation | null {
  const range = view.state.selection.main;
  const caret = view.coordsAtPos(range.head, range.assoc || 1);
  if (!caret) return null;
  const box = view.scrollDOM.getBoundingClientRect();
  const line = view.state.doc.lineAt(range.head);
  return {
    x: caret.left - box.left + view.scrollDOM.scrollLeft +
      Math.max(0, (virtualColumn ?? range.head - line.from) - (range.head - line.from)) * view.defaultCharacterWidth,
    y: (caret.top + caret.bottom) / 2 - box.top + view.scrollDOM.scrollTop,
    anchor: range.anchor,
    doc: view.state.doc,
  };
}
export function continuousCursorCoords(view: EditorView, point: ContinuousNavigation) {
  const box = view.scrollDOM.getBoundingClientRect();
  return { x: box.left + point.x - view.scrollDOM.scrollLeft,
    y: box.top + point.y - view.scrollDOM.scrollTop };
}
export function moveContinuousNavigation(
  view: EditorView, point: ContinuousNavigation, dx: number, dy: number, extend: boolean, elapsedMs = 0,
): void {
  if (view.compositionStarted || point.doc !== view.state.doc) return;
  const scroller = view.scrollDOM;
  const box = scroller.getBoundingClientRect();
  const content = view.contentDOM.getBoundingClientRect();
  const left = content.left - box.left + scroller.scrollLeft;
  // Convert velocity-adjusted pad deltas to editor coordinates. Vertical motion
  // remains slower than horizontal motion at every finger speed.
  point.x = Math.max(left, Math.min(scroller.scrollWidth - 1,
    point.x + dx * view.defaultCharacterWidth / TRACKPAD_SETTINGS.horizontalPixelsPerCharacter * TRACKPAD_SETTINGS.sensitivity));
  const margin = Math.min(view.defaultLineHeight, scroller.clientHeight / 2);
  const verticalDelta = dy * view.defaultLineHeight / TRACKPAD_SETTINGS.verticalPixelsPerLine * TRACKPAD_SETTINGS.sensitivity;
  let direction = point.edgeDirection ?? 0;
  // Moving back toward the viewport stops automatic scrolling immediately.
  if (direction * verticalDelta < 0) direction = 0;
  let nextY = point.y;
  if (direction === 0) {
    nextY += verticalDelta;
    const top = scroller.scrollTop + margin;
    const bottom = scroller.scrollTop + scroller.clientHeight - margin;
    if (verticalDelta > 0 && nextY >= bottom) {
      direction = 1;
      nextY = Math.max(point.y, bottom);
    } else if (verticalDelta < 0 && nextY <= top) {
      direction = -1;
      nextY = Math.min(point.y, top);
    }
  }
  // Once armed, scroll at 24 lines/second, independent of finger speed.
  // Cap elapsed time so returning from a suspended frame cannot cause a jump.
  const elapsed = Number.isFinite(elapsedMs) ? Math.max(0, Math.min(50, elapsedMs)) : 0;
  nextY += direction * view.defaultLineHeight * TRACKPAD_SETTINGS.edgeScrollLinesPerSecond * elapsed / 1000;
  point.edgeDirection = direction;
  point.y = Math.max(view.defaultLineHeight / 2, Math.min(
    scroller.scrollHeight - view.defaultLineHeight / 2, nextY));
  // Scroll only the code pane as the continuous point reaches its visible edge.
  if ((direction > 0 || dy > 0) && point.y > scroller.scrollTop + scroller.clientHeight - margin)
    scroller.scrollTop = Math.min(scroller.scrollHeight - scroller.clientHeight,
      point.y - scroller.clientHeight + margin);
  else if ((direction < 0 || dy < 0) && point.y < scroller.scrollTop + margin)
    scroller.scrollTop = Math.max(0, point.y - margin);
  if (point.y <= view.defaultLineHeight / 2 ||
      point.y >= scroller.scrollHeight - view.defaultLineHeight / 2)
    point.edgeDirection = 0;
  const coords = continuousCursorCoords(view, point);
  const head = view.posAtCoords(coords);
  if (head === null) return;
  const anchor = extend ? point.anchor : head;
  const current = view.state.selection.main;
  if (current.head !== head || current.anchor !== anchor)
    view.dispatch({ selection: EditorSelection.single(anchor, head), userEvent: 'select.pointer' });
}
