import type { EditorView } from '@codemirror/view';
import { measureEditorScrollTop } from './editor-scroll';

// Safari can restore scroll offsets before the keyboard/visual viewport settles.
// Re-measure briefly after returning, following the existing selection without
// focusing contenteditable or using DOM scrollIntoView (which pans the whole UI).
export function restoreEditorOnResume(view: EditorView, host: Window = window) {
  const doc = view.dom.ownerDocument;
  let frame: number | null = null;
  let settleUntil = 0;
  let disposed = false;
  let generation = 0;
  const measureKey = {};
  const stop = () => {
    ++generation;
    if (frame !== null) host.cancelAnimationFrame(frame);
    frame = null;
  };
  const settle = () => {
    frame = null;
    if (doc.hidden || disposed) return;
    if (
      view.scrollDOM.clientHeight > 0 &&
      view.dom.getClientRects().length > 0 &&
      !view.compositionStarted
    ) {
      const current = generation;
      view.requestMeasure({
        key: measureKey,
        read: (v) => measureEditorScrollTop(v, v.state.selection.main, {
          y: 'nearest', x: 'nearest', yMargin: 24, xMargin: 5,
        }, true),
        write: (top, v) => {
          if (
            current === generation && !disposed && !doc.hidden &&
            !v.compositionStarted && v.scrollDOM.clientHeight > 0 &&
            v.dom.getClientRects().length > 0 && top !== undefined
          ) v.scrollDOM.scrollTop = top;
        },
      });
    }
    if (host.performance.now() < settleUntil)
      frame = host.requestAnimationFrame(settle);
  };
  const resume = () => {
    stop();
    if (doc.hidden || disposed) return;
    settleUntil = host.performance.now() + 1000;
    frame = host.requestAnimationFrame(settle);
  };
  const visibilityChange = () => {
    if (doc.hidden) stop();
    else resume();
  };
  const options = { passive: true, capture: true };
  // An intentional scroll, selection or edit takes priority over restoration.
  const interactions = ['pointerdown', 'touchstart', 'wheel', 'keydown', 'compositionstart'];
  for (const type of interactions) doc.addEventListener(type, stop, options);
  doc.addEventListener('visibilitychange', visibilityChange);
  host.addEventListener('pageshow', resume);
  host.addEventListener('focus', resume);
  host.addEventListener('pagehide', stop);
  return () => {
    disposed = true;
    stop();
    for (const type of interactions) doc.removeEventListener(type, stop, true);
    doc.removeEventListener('visibilitychange', visibilityChange);
    host.removeEventListener('pageshow', resume);
    host.removeEventListener('focus', resume);
    host.removeEventListener('pagehide', stop);
  };
}
