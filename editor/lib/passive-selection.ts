import { EditorSelection } from '@codemirror/state';
import {
  EditorView,
  RectangleMarker,
  layer,
  type ViewUpdate,
} from '@codemirror/view';

const changed = (update: ViewUpdate) =>
  update.docChanged ||
  update.selectionSet ||
  update.viewportChanged ||
  update.focusChanged;
// Only draw while blurred. Native caret/selection and IME handling stay intact
// during typing; these non-interactive layers do not focus or edit the document.
export const passiveSelection = [
  layer({
    above: false,
    class: 'cm-passive-selection-layer',
    update: changed,
    markers(view) {
      const range = view.state.selection.main;
      return view.hasFocus || range.empty
        ? []
        : RectangleMarker.forRange(view, 'cm-passive-selection', range);
    },
  }),
  layer({
    above: true,
    class: 'cm-passive-cursor-layer',
    update: changed,
    markers(view) {
      const range = view.state.selection.main;
      return view.hasFocus
        ? []
        : RectangleMarker.forRange(
            view,
            'cm-passive-cursor',
            EditorSelection.cursor(range.head, range.assoc),
          );
    },
  }),
  EditorView.baseTheme({
    '.cm-passive-cursor': {
      position: 'absolute',
      borderLeft: '2px solid #ccf38a',
      pointerEvents: 'none',
    },
    '.cm-passive-selection': {
      position: 'absolute',
      backgroundColor: '#364930',
      pointerEvents: 'none',
    },
    '&.cm-focused .cm-passive-cursor-layer, &.cm-focused .cm-passive-selection-layer':
      { display: 'none' },
  }),
];
