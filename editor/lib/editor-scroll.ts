import type { EditorView } from '@codemirror/view';
import type { SelectionRange } from '@codemirror/state';

type ScrollOptions = { y: string; yMargin: number; x: string; xMargin: number };

// Read geometry separately so resume correction can use CodeMirror's measurement
// phase and cancel a queued write when the user starts interacting.
export function measureEditorScrollTop(
  view: EditorView,
  range: SelectionRange,
  options: ScrollOptions,
  estimateUnrendered = false,
) {
  const scroller = view.scrollDOM;
  if (!scroller.clientHeight) return;
  let caret: { top: number; bottom: number } | null =
    view.coordsAtPos(range.head, range.assoc || 1);
  if (!caret && estimateUnrendered) {
    // A suspended tab can return with the caret outside the rendered viewport.
    // Reveal its estimated line first; the next measure refines the exact row.
    const block = view.lineBlockAt(range.head);
    caret = { top: view.documentTop + block.top, bottom: view.documentTop + block.bottom };
  }
  if (!caret) return;
  const box = scroller.getBoundingClientRect();
  const margin = Math.min(
    Math.max(16, options.yMargin),
    scroller.clientHeight / 4,
  );
  const top = box.top + margin,
    bottom = box.top + scroller.clientHeight - margin;
  let delta = 0;
  if (options.y === 'center')
    delta = (caret.top + caret.bottom - top - bottom) / 2;
  else if (options.y === 'start') delta = caret.top - top;
  else if (options.y === 'end') delta = caret.bottom - bottom;
  else if (caret.top < top) delta = caret.top - top;
  else if (caret.bottom > bottom) delta = caret.bottom - bottom;
  return Math.max(
    0,
    Math.min(
      scroller.scrollHeight - scroller.clientHeight,
      scroller.scrollTop + delta,
    ),
  );
}

// Never delegate caret-following to DOM scrollIntoView: on iOS that can pan
// the visual viewport and move all fixed UI when the keyboard is present.
export function scrollEditorOnly(
  view: EditorView,
  range: SelectionRange,
  options: ScrollOptions,
) {
  const top = measureEditorScrollTop(view, range, options);
  if (top !== undefined) view.scrollDOM.scrollTop = top;
  return true;
}
