import { EditorView, drawSelection } from '@codemirror/view';

export function editorInputMode(customKeyboard: boolean) {
  return [
    EditorView.contentAttributes.of({
      inputmode: customKeyboard ? 'none' : 'text',
      virtualkeyboardpolicy: customKeyboard ? 'manual' : 'auto',
    }),
    // inputmode=none still leaves a browser-drawn caret on contenteditable.
    // Draw from CodeMirror's measured glyph rectangles in flick mode instead
    // of relying on the platform caret's independent baseline/viewport state.
    ...(customKeyboard ? [drawSelection()] : []),
  ];
}
