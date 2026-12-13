import { EditorSelection } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import { Direction } from '@codemirror/view';
import {
  cursorLineDown,
  cursorLineUp,
  selectLineDown,
  selectLineUp,
} from '@codemirror/commands';

type VirtualColumn = {
  anchor: number;
  head: number;
  column: number;
  doc: unknown;
};
const virtualColumns = new WeakMap<EditorView, VirtualColumn>();

function columnAtHead(view: EditorView, head: number) {
  const line = view.state.doc.lineAt(head);
  return head - line.from;
}
function rememberedColumn(view: EditorView) {
  const range = view.state.selection.main;
  const remembered = virtualColumns.get(view);
  if (
    remembered &&
    remembered.doc === view.state.doc &&
    remembered.anchor === range.anchor &&
    remembered.head === range.head
  )
    return remembered.column;
  return columnAtHead(view, range.head);
}
function rememberColumn(view: EditorView, column: number) {
  const range = view.state.selection.main;
  virtualColumns.set(view, {
    anchor: range.anchor,
    head: range.head,
    column,
    doc: view.state.doc,
  });
}
export function virtualColumnAt(view: EditorView) {
  return rememberedColumn(view);
}
export function resetVirtualColumn(view: EditorView) {
  rememberColumn(view, columnAtHead(view, view.state.selection.main.head));
}

// Keep horizontal motion on its current displayed row, including soft wraps.
// CodeMirror supplies grapheme/bidi-aware movement; keep the wrap-side affinity
// from its boundary so arriving at a wrap does not draw on the following row.
export function moveHorizontallyWithinLine(
  view: EditorView,
  right: boolean,
  extend: boolean,
): boolean {
  if (view.compositionStarted) return false;
  const range = view.state.selection.main;
  const virtualColumn = rememberedColumn(view);
  const start = EditorSelection.cursor(
    range.head,
    range.assoc,
    range.bidiLevel ?? undefined,
  );
  const forward =
    right === (view.textDirectionAt(start.head) === Direction.LTR);
  const line = view.state.doc.lineAt(start.head);
  // Keep walking through the empty area after the end of a short line. The
  // cursor remains at its visible edge, but its intended column is remembered
  // and becomes visible again on a longer line above or below.
  if (right && start.head === line.to) {
    rememberColumn(view, virtualColumn + 1);
    return true;
  }
  if (!right && virtualColumn > start.head - line.from) {
    rememberColumn(view, virtualColumn - 1);
    return true;
  }
  const boundary = view.moveToLineBoundary(start, forward, true);
  if (start.head === boundary.head) {
    rememberColumn(view, start.head - line.from);
    return true;
  }
  let next = view.moveByChar(start, forward);
  if (next.head < line.from || next.head > line.to) return true;
  if (next.head === boundary.head) next = boundary;
  const selection = extend
    ? EditorSelection.range(
        range.anchor,
        next.head,
        next.goalColumn,
        next.bidiLevel ?? undefined,
        next.assoc,
      )
    : next;
  view.dispatch({
    selection: EditorSelection.create([selection]),
    scrollIntoView: true,
    userEvent: 'select',
  });
  rememberColumn(view, columnAtHead(view, next.head));
  return true;
}

export function moveVerticallyWithVirtualColumn(
  view: EditorView,
  up: boolean,
  extend: boolean,
): boolean {
  if (view.compositionStarted) return false;
  const previous = view.state.selection.main;
  const column = rememberedColumn(view);
  const command = up
    ? extend
      ? selectLineUp
      : cursorLineUp
    : extend
      ? selectLineDown
      : cursorLineDown;
  if (!command(view)) return false;
  const moved = view.state.selection.main;
  const previousLine = view.state.doc.lineAt(previous.head);
  const targetLine = view.state.doc.lineAt(moved.head);
  // A long logical line can occupy several displayed rows. In that case
  // CodeMirror already selected the correct wrapped-row position; replacing it
  // with a logical-line column would undo the move and make the caret appear
  // stuck.
  if (targetLine.number === previousLine.number) {
    rememberColumn(view, columnAtHead(view, moved.head));
    return true;
  }
  const head = targetLine.from + Math.min(column, targetLine.length);
  const selection = extend
    ? EditorSelection.range(
        previous.anchor,
        head,
        undefined,
        moved.bidiLevel ?? undefined,
        moved.assoc,
      )
    : EditorSelection.cursor(head, moved.assoc, moved.bidiLevel ?? undefined);
  view.dispatch({
    selection: EditorSelection.create([selection]),
    scrollIntoView: true,
    userEvent: 'select',
  });
  rememberColumn(view, column);
  return true;
}

// Keep the editable DOM focused while operating the touch controls. This keeps
// an already-open mobile keyboard visible and makes input/navigation immediate.
// Leave composition untouched so an unfinished IME conversion cannot be lost.
export function keepEditorFocused(
  view: EditorView,
  action: () => void,
): boolean {
  if (view.compositionStarted) return false;
  if (!view.hasFocus) view.focus();
  action();
  return true;
}
export function prepareNavigation(view: EditorView, extend: boolean): boolean {
  return keepEditorFocused(view, () => {
    let resetColumn = false;
    if (!extend && !view.state.selection.main.empty) {
      const range = view.state.selection.main;
      view.dispatch({
        selection: EditorSelection.create([
          EditorSelection.cursor(
            range.head,
            range.assoc,
            range.bidiLevel ?? undefined,
          ),
        ]),
        scrollIntoView: true,
        userEvent: 'select',
      });
      resetColumn = true;
    }
    const range = view.state.selection.main;
    const remembered = virtualColumns.get(view);
    if (
      resetColumn ||
      !remembered ||
      remembered.doc !== view.state.doc ||
      remembered.anchor !== range.anchor ||
      remembered.head !== range.head
    ) {
      rememberColumn(view, columnAtHead(view, range.head));
    }
  });
}
